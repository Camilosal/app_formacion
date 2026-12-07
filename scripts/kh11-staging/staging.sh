#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
form_root=$(cd -- "$script_dir/../.." && pwd)
res_root="$(dirname "$form_root")/app_reservas"
runtime="/tmp/kh11-staging-$(id -u)"
project=kh11_staging
# Candidatos KH-13.1, atribuibles por tag (kh13-candidato/*) además de por ID:
# form_image = strapi construido en 17c3f8f (blob strapi/ idéntico al checkout; lockfile 4982f165… pasa la guarda :147)
# web_image  = app/BFF construido en 840e2e7 (sirve como toolchain; el código ejecutado sale del snapshot)
form_image=sha256:3535d56593fa6c8d6053df49cb477e5361364e3f3b4d7c48a7d3ac51a432409d
web_image=sha256:5f4b8767d3575fd07ef320368c58bbd5ccf6ce7e17bdf065c6af6d5a82132858
# KH-14.2 I0.6: el laboratorio decidía con `rg`, y no todo anfitrión lo tiene instalado (este no).
# Los tres modos usados — `-Fxq` (línea exacta), `-Fq` (subcadena literal) y un BRE anclado al inicio —
# tienen la misma semántica en grep GNU, así que se resuelve un único buscador y el arranque ya no
# depende de una herramienta opcional. Con rg presente, el comportamiento es el de siempre.
if command -v rg >/dev/null 2>&1; then
  textmatch() { rg "$@"; }
else
  # Se-bufferiza la entrada antes de buscar: `grep -q` termina al primer match y, bajo `pipefail`,
  # un SIGPIPE sobre `docker logs` devolvería no-encontrado a wait_ready — el mismo modo de fallo que
  # la nota de abajo documenta para rg ausente, pero silencioso.
  textmatch() { local data; data=$(cat); grep "$@" <<<"$data"; }
fi
proxy_pid=''
created_runtime=0
project_started=0
finished=0

compose() {
  KH11_STAGING_RUNTIME="$runtime" KH11_STAGING_UID="$(id -u)" KH11_STAGING_GID="$(id -g)" \
    KH11_STAGING_FORM_ROOT="$form_root" KH11_STAGING_RES_ROOT="$res_root" \
    docker compose --project-directory "$script_dir" --env-file "$runtime/empty.env" \
      -p "$project" -f "$script_dir/docker-compose.yml" "$@"
}

stop_proxy() {
  if [[ -S "$runtime/tmux.sock" ]]; then tmux -S "$runtime/tmux.sock" kill-server 2>/dev/null || true; fi
  local pid=''
  [[ -f "$runtime/proxy.pid" ]] && read -r pid < "$runtime/proxy.pid"
  if [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] && \
    tr '\0' '\n' < "/proc/$pid/cmdline" | textmatch -Fxq "$script_dir/proxy.cjs"; then
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
    if [[ -r "/proc/$pid/cmdline" ]] && tr '\0' '\n' < "/proc/$pid/cmdline" | textmatch -Fxq "$script_dir/proxy.cjs"; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
  fi
}

cleanup_failed_start() {
  if [[ "$finished" == 1 || "$created_runtime" != 1 ]]; then return; fi
  stop_proxy
  if [[ "$project_started" == 1 ]]; then compose down --timeout 5 >/dev/null 2>&1 || true; fi
  if [[ "$runtime" == "/tmp/kh11-staging-$(id -u)" && -f "$runtime/.owned-kh11-staging" ]] && \
    [[ "$(cat "$runtime/.owned-kh11-staging")" == "kh11-staging:$(id -u):$form_root" ]]; then
    rm -rf -- "$runtime"
  fi
}

require_owned_runtime() {
  [[ -d "$runtime" && ! -L "$runtime" && -f "$runtime/.owned-kh11-staging" && -f "$runtime/empty.env" ]] || {
    printf '%s\n' 'No se encontró un staging KH-11 propio en ejecución.' >&2; exit 1;
  }
  [[ "$(stat -c %u "$runtime")" == "$(id -u)" ]] || { printf '%s\n' 'El directorio de staging tiene otro propietario.' >&2; exit 1; }
  [[ "$(cat "$runtime/.owned-kh11-staging")" == "kh11-staging:$(id -u):$form_root" ]] || { printf '%s\n' 'La marca del staging no coincide con este checkout.' >&2; exit 1; }
}

run_build() {
  local label=$1 log=$2
  shift 2
  printf 'Preparando %s…\n' "$label"
  if ! "$@" >"$log" 2>&1; then
    printf 'ERROR: no se pudo preparar %s. Últimas líneas del log local:\n' "$label" >&2
    tail -n 20 "$log" >&2 || true
    return 1
  fi
}

wait_ready() {
  local service=$1 marker=$2 id
  id=$(compose ps -q "$service")
  [[ -n "$id" ]] || return 1
  for _ in $(seq 1 120); do
    if docker logs "$id" 2>&1 | textmatch -Fq "$marker"; then return 0; fi
    [[ "$(docker inspect --format '{{.State.Running}}' "$id" 2>/dev/null || true)" == true ]] || break
    sleep 1
  done
  printf 'ERROR: %s no alcanzó el estado listo.\n' "$service" >&2
  docker logs "$id" 2>&1 | textmatch '^ERROR de staging:' | tail -3 >&2 || true
  return 1
}

start() {
  [[ ! -e "$runtime" && ! -L "$runtime" ]] || { printf '%s\n' 'Ya existe un directorio de staging; usa status o down.' >&2; exit 1; }
  [[ -z "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" ]] || {
    printf '%s\n' 'El proyecto Docker de staging ya existe; no se modificó.' >&2; exit 1;
  }
  [[ -z "$(docker volume ls -q --filter "label=com.docker.compose.project=$project")" ]] || {
    printf '%s\n' 'Hay volúmenes preexistentes con el nombre del proyecto; no se modificaron.' >&2; exit 1;
  }
  [[ -z "$(docker network ls -q --filter "label=com.docker.compose.project=$project")" ]] || {
    printf '%s\n' 'Hay redes preexistentes con el nombre del proyecto; no se modificaron.' >&2; exit 1;
  }
  for repo in "$form_root" "$res_root"; do
    [[ "$(git -C "$repo" branch --show-current)" == main ]] || { printf '%s\n' 'Los checkouts deben estar en main.' >&2; exit 1; }
  done
  # wait_ready y stop_proxy decidían con rg. Sin rg en el PATH, `docker logs | rg -Fq` devuelve no-encontrado
  # siempre: la corrida espera los 120 s, declara "no alcanzó el estado listo" a un laboratorio que sí
  # arrancó bien y se lo lleva el trap de limpieza. KH-14.2 I0.6 resuelve el buscador arriba (rg o grep),
  # así que la guarda deja de exigir una herramienta opcional y comprueba que el elegido exista.
  printf '%s\n' 'x' | textmatch -Fxq x >/dev/null 2>&1 || { printf '%s\n' 'Ni rg ni grep disponibles: wait_ready no puede leer el marcador de listo.' >&2; exit 1; }
  for image in "$form_image" "$web_image" node:22-alpine postgres:16-alpine redis:7-alpine; do
    docker image inspect "$image" --format '{{.Id}}' >/dev/null 2>&1 || { printf 'Falta una imagen local requerida: %s\n' "$image" >&2; exit 1; }
  done
  [[ "$(df -Pk /tmp | awk 'NR==2 {print $4}')" -ge 8388608 ]] || { printf '%s\n' 'Se requieren al menos 8 GiB libres en /tmp.' >&2; exit 1; }
  python3 - <<'PY'
import socket
for port in (4338, 4339, 4348):
    with socket.socket() as sock:
        try: sock.bind(('127.0.0.1', port))
        except OSError as exc: raise SystemExit(f'Puerto local {port} no disponible: {exc}')
PY
  umask 077
  mkdir -m 700 "$runtime"
  created_runtime=1
  printf 'kh11-staging:%s:%s\n' "$(id -u)" "$form_root" > "$runtime/.owned-kh11-staging"
  : > "$runtime/empty.env"
  trap cleanup_failed_start EXIT
  mkdir -p "$runtime/formacion" "$runtime/reservas" "$runtime/form-vite" "$runtime/form-astro" "$runtime/res-vite" "$runtime/res-astro"
  python3 "$script_dir/snapshot.py" "$form_root" "$runtime/formacion"
  python3 "$script_dir/snapshot.py" "$res_root" "$runtime/reservas"
  mkdir -p "$runtime/formacion/node_modules" "$runtime/reservas/node_modules" "$runtime/reservas/strapi/node_modules" \
    "$runtime/reservas/strapi/public/uploads" "$runtime/formacion/strapi/public/uploads"
  ln -s /app/node_modules "$runtime/formacion/strapi/node_modules"
  python3 - "$runtime/fixture.env" <<'PY'
from pathlib import Path
import secrets, sys
path = Path(sys.argv[1])
names = ('KH11_LAB_HMAC', 'KH11_LAB_SSO', 'KH11_LAB_SYNC', 'KH11_LAB_ADMIN_PASS')
path.write_text(''.join(f'{name}={secrets.token_hex(32)}\n' for name in names))
path.chmod(0o600)
PY
  {
    printf 'Formación main: '; git -C "$form_root" rev-parse HEAD
    printf 'Reservas main: '; git -C "$res_root" rev-parse HEAD
    printf '%s\n' 'El snapshot incluye archivos de trabajo no ignorados y omite datos privados.'
  } > "$runtime/linea-base.txt"
  compose config --quiet
  local uid gid form_lock
  uid=$(id -u); gid=$(id -g)
  form_lock=$(sha256sum "$runtime/formacion/strapi/package-lock.json" | cut -d ' ' -f 1)
  run_build 'Astro de Formación' "$runtime/build-formacion.log" \
    timeout --kill-after=5s 180s docker run --rm --pull never --network none --cap-drop ALL --security-opt no-new-privileges \
      --memory 2g --cpus 2 --user "$uid:$gid" --tmpfs /tmp:rw,nosuid,nodev,size=192m \
      -e HOME=/tmp -e NODE_ENV=production -e APP_URL=http://127.0.0.1:4338 -e ASTRO_TELEMETRY_DISABLED=1 \
      -v "$runtime/formacion:/workspace:rw" -v "$form_root/node_modules:/workspace/node_modules:ro" \
      -v "$runtime/form-vite:/workspace/node_modules/.vite:rw" -v "$runtime/form-astro:/workspace/node_modules/.astro:rw" \
      -w /workspace --entrypoint /bin/sh "$web_image" -c 'npm run build'
  run_build 'Strapi de Formación' "$runtime/build-formacion-strapi.log" \
    timeout --kill-after=5s 180s docker run --rm --pull never --network none --cap-drop ALL --security-opt no-new-privileges \
      --memory 2g --cpus 2 --user "$uid:$gid" --tmpfs /tmp:rw,nosuid,nodev,size=192m \
      -e HOME=/tmp -e KH11_EXPECTED_LOCK_SHA="$form_lock" -v "$runtime/formacion:/workspace:rw" \
      -w /workspace/strapi --entrypoint /bin/sh "$form_image" -c '
        set -eu
        test "$(sha256sum /app/package-lock.json | cut -d " " -f 1)" = "$KH11_EXPECTED_LOCK_SHA" || { echo "El lockfile exige actualizar la imagen candidata." >&2; exit 1; }
        ./node_modules/.bin/tsc -p tsconfig.json
        find src -type f -name "*.json" -exec sh -c '\''dest="dist/$1"; mkdir -p "$(dirname "$dest")"; cp "$1" "$dest"'\'' _ {} \;
      '
  run_build 'Astro y Strapi de Reservas' "$runtime/build-reservas.log" \
    timeout --kill-after=5s 180s docker run --rm --pull never --network none --cap-drop ALL --security-opt no-new-privileges \
      --memory 2g --cpus 2 --user "$uid:$gid" --tmpfs /tmp:rw,nosuid,nodev,size=192m \
      -e HOME=/tmp -e NODE_ENV=production -e APP_URL=http://127.0.0.1:4339 -e ASTRO_TELEMETRY_DISABLED=1 \
      -v "$runtime/reservas:/workspace:rw" -v "$res_root/node_modules:/workspace/node_modules:ro" \
      -v "$res_root/strapi/node_modules:/workspace/strapi/node_modules:ro" \
      -v "$runtime/res-vite:/workspace/node_modules/.vite:rw" -v "$runtime/res-astro:/workspace/node_modules/.astro:rw" \
      -w /workspace --entrypoint /bin/sh node:22-alpine -c 'npm run build && ./strapi/node_modules/.bin/tsc -p strapi/tsconfig.json'
  printf '%s\n' 'Iniciando la infraestructura sintética aislada…'
  project_started=1
  compose up -d --no-build --pull never ancla formacion_db reservas_db formacion_redis reservas_redis >/dev/null
  local anchor form_db res_db
  anchor=$(compose ps -q ancla); form_db=$(compose ps -q formacion_db); res_db=$(compose ps -q reservas_db)
  [[ -n "$anchor" && -n "$form_db" && -n "$res_db" ]]
  [[ "$(docker inspect --format '{{.HostConfig.NetworkMode}}' "$anchor")" == none ]] || { printf '%s\n' 'El ancla no está aislada.' >&2; exit 1; }
  docker exec "$anchor" node -e '
    const os=require("node:os"),net=require("node:net");
    const list=Object.values(os.networkInterfaces()).flat().filter(Boolean);
    if(!list.length||list.some(x=>!x.internal))process.exit(1);
    const s=net.connect(443,"192.0.2.1");
    s.setTimeout(1500);s.on("connect",()=>process.exit(1));s.on("timeout",()=>process.exit(1));
    s.on("error",e=>process.exit(["ENETUNREACH","EHOSTUNREACH"].includes(e.code)?0:1));
  ' || { printf '%s\n' 'No se pudo demostrar el aislamiento de red.' >&2; exit 1; }
  for spec in "$form_db:15432:kh11_formacion_test" "$res_db:15433:kh11_reservas_test"; do
    IFS=: read -r container port database <<< "$spec"
    local ready=0
    for _ in $(seq 1 60); do
      if docker exec "$container" pg_isready -h 127.0.0.1 -p "$port" -U kh11_test -d "$database" >/dev/null 2>&1; then ready=1; break; fi
      sleep 1
    done
    [[ "$ready" == 1 ]] || { printf '%s\n' 'Una base sintética no respondió.' >&2; exit 1; }
  done
  compose up -d --no-deps --no-build --pull never reservas >/dev/null
  wait_ready reservas READY-KH11-RESERVAS
  compose up -d --no-deps --no-build --pull never formacion >/dev/null
  wait_ready formacion READY-KH11-FORMACION
  tmux -S "$runtime/tmux.sock" new-session -d -s kh11-proxy "node '$script_dir/proxy.cjs' '$runtime' '$anchor' >'$runtime/proxy.log' 2>&1"
  proxy_pid=$(tmux -S "$runtime/tmux.sock" display-message -p -t kh11-proxy '#{pane_pid}')
  printf '%s\n' "$proxy_pid" > "$runtime/proxy.pid"
  for _ in $(seq 1 50); do [[ -f "$runtime/proxy.ready" ]] && break; kill -0 "$proxy_pid" 2>/dev/null || break; sleep 0.1; done
  [[ -f "$runtime/proxy.ready" ]] || { printf '%s\n' 'No se pudo iniciar el acceso local.' >&2; exit 1; }
  curl -fsS --max-time 20 http://127.0.0.1:4338/api/health > "$runtime/health.json"
  python3 - "$runtime/health.json" <<'PY'
import json,sys
health=json.load(open(sys.argv[1]))
if health.get('strapi') is not True or health.get('redis') is not True:
    raise SystemExit('Formación no tiene sus dependencias sintéticas listas')
PY
  curl -fsS --max-time 20 http://127.0.0.1:4339/ -o /dev/null
  finished=1
  printf '%s\n' 'Staging listo: Formación http://127.0.0.1:4338 y Reservas http://127.0.0.1:4339'
  printf '%s\n' 'Datos sintéticos en memoria; se eliminan al detener el staging.'
  printf 'Usuario de operación: kh11-operador. Contraseña: consulta el archivo protegido %s/fixture.env\n' "$runtime"
}

case "${1:-}" in
  up) start ;;
  status)
    require_owned_runtime
    compose ps
    printf '\nLínea base:\n'; cat "$runtime/linea-base.txt"
    ;;
  down)
    require_owned_runtime
    stop_proxy
    compose down --timeout 5
    if [[ "$runtime" == "/tmp/kh11-staging-$(id -u)" && -f "$runtime/.owned-kh11-staging" ]] && \
      [[ "$(cat "$runtime/.owned-kh11-staging")" == "kh11-staging:$(id -u):$form_root" ]]; then rm -rf -- "$runtime"; fi
    printf '%s\n' 'Staging detenido; sus datos sintéticos temporales fueron eliminados.'
    ;;
  *) printf 'Uso: bash %s {up|status|down}\n' "$0" >&2; exit 2 ;;
esac
