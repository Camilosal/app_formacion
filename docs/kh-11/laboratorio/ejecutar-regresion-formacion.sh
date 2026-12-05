#!/usr/bin/env bash
set -euo pipefail
[[ "${KH11_AUTORIZACION_LAB:-}" == si ]] || { printf 'Falta autorización expresa para inicializar esquemas en el laboratorio.\n' >&2; exit 2; }
project=kh11_gate_lab
run_name=kh11-formacion-regresion-sintetica
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo=$(cd -- "$script_dir/../../.." && pwd)
compose_file="$script_dir/docker-compose.aislamiento.yml"
commit=4339c5cc294634fbfbd919c6afb366d87c07b448
strapi_image=sha256:888f20cd920645c5a066bea440661037575b82251e82dc93ee2840cc187082e0
web_image=sha256:0fc2c5250b4c2608e814a1a8954332d5c7b9a016cd6c1bfe842240e66642a214
if [[ -n "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" || -n "$(docker ps -aq --filter "name=^/${run_name}$")" ]]; then
  printf 'ERROR: nombre de laboratorio ocupado; no se modificó.\n' >&2; exit 1
fi
[[ "$(git -C "$repo" rev-parse HEAD)" == "$commit" ]] || { printf 'ERROR: cambió el checkout de Formación.\n' >&2; exit 1; }
scratch=$(mktemp -d /tmp/kh11-regresion-formacion-XXXXXX)
cache_vite=$(mktemp -d /tmp/kh11-vite-formacion-XXXXXX)
cache_astro=$(mktemp -d /tmp/kh11-astro-formacion-XXXXXX)
chmod 755 "$scratch" "$cache_vite" "$cache_astro"
cleanup() {
  docker rm -f "$run_name" >/dev/null 2>&1 || true
  docker compose -p "$project" -f "$compose_file" down --volumes --timeout 3 >/dev/null 2>&1 || true
  rm -rf -- "$scratch" "$cache_vite" "$cache_astro"
}
trap cleanup EXIT
git -C "$repo" archive "$commit" | tar -xf - -C "$scratch"
mkdir -p "$scratch/node_modules"
python3 - "$repo" "$strapi_image" <<'PY'
import hashlib,subprocess,sys
from pathlib import Path
root=Path(sys.argv[1]); image=sys.argv[2]
names=subprocess.check_output(['git','ls-files','-z','strapi/src','strapi/config'],cwd=root).decode().split('\0')
local={n[7:]:hashlib.sha256((root/n).read_bytes()).hexdigest() for n in names if n and (root/n).is_file()}
raw=subprocess.check_output(['docker','run','--rm','--network','none','--entrypoint','sh',image,'-c','cd /app && find src config -type f -exec sha256sum {} +'],text=True)
other={line.split('  ',1)[1]:line.split('  ',1)[0] for line in raw.splitlines() if '  ' in line}
assert local==other, 'El código Strapi de la imagen no coincide con el checkout inspeccionado'
print(f'PASS: {len(local)} archivos Strapi coinciden con la imagen disponible')
PY
timeout --kill-after=5s 180s docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --memory 2048m --cpus 2 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,size=192m -e HOME=/tmp -e NODE_ENV=production -e APP_URL=http://127.0.0.1:15600 -e ASTRO_TELEMETRY_DISABLED=1 -e PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 -v "$scratch:/workspace:rw" -v "$repo/node_modules:/workspace/node_modules:ro" -v "$cache_vite:/workspace/node_modules/.vite:rw" -v "$cache_astro:/workspace/node_modules/.astro:rw" -w /workspace --entrypoint /bin/sh "$web_image" -c 'npm run build' >/dev/null
printf 'PASS: build Astro de Formación sin red\n'
cp "$script_dir/runner-formacion.cjs" "$scratch/kh11-formacion-runner.cjs"
docker compose -p "$project" -f "$compose_file" up -d --no-build --pull never >/dev/null
anchor=$(docker compose -p "$project" -f "$compose_file" ps -q ancla)
form_db=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_db)
res_db=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_db)
form_redis=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_redis)
res_redis=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_redis)
python3 - "$anchor" "$form_db" "$res_db" "$form_redis" "$res_redis" <<'PY'
import json,subprocess,sys
assert all(sys.argv[1:]); objs=json.loads(subprocess.check_output(['docker','inspect',*sys.argv[1:]])); a=objs[0]
assert a['HostConfig']['NetworkMode']=='none' and not a['Mounts'] and not a['HostConfig'].get('PortBindings')
for o in objs[1:]:
 mode=o['HostConfig']['NetworkMode']; assert mode.startswith('container:') and a['Id'].startswith(mode.removeprefix('container:'))
 assert all(m['Type']=='tmpfs' for m in (o.get('Mounts') or [])) and not o['HostConfig'].get('Binds') and not o['HostConfig'].get('PortBindings')
print('PASS: aislamiento de red, montajes y puertos comprobado antes de Strapi')
PY
ready=0
for attempt in $(seq 1 45); do
  if docker logs "$form_db" 2>&1 | grep -q 'PostgreSQL init process complete' && \
     [[ "$(docker exec "$form_db" psql -X -qAt -h 127.0.0.1 -p 15432 -U kh11_test -d kh11_formacion_test -c 'SELECT current_database()' 2>/dev/null)" == kh11_formacion_test ]]; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || { printf 'ERROR: base sintética no disponible.\n' >&2; exit 1; }
docker run --rm --name "$run_name" --network "container:$anchor" --read-only --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 1.5 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=192m --tmpfs /app/public/uploads:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=32m --tmpfs /app/private-files:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=32m --tmpfs /app/database:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=8m -e HOME=/tmp -e KH11_LAB_DATABASE=kh11_formacion_test -v "$scratch:/workspace:rw" -v "$repo/node_modules:/workspace/node_modules:ro" -w /workspace --entrypoint node "$strapi_image" /workspace/kh11-formacion-runner.cjs
