#!/usr/bin/env bash
set -euo pipefail
[[ "${KH11_AUTORIZACION_LAB:-}" == si ]] || { printf 'Falta autorización expresa para inicializar esquemas en el laboratorio.\n' >&2; exit 2; }
project=kh11_gate_lab
runner_f=kh11-formacion-bilateral
runner_r=kh11-reservas-bilateral
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
form_repo=$(cd -- "$script_dir/../../.." && pwd)
res_repo="$(dirname "$form_repo")/app_reservas"
compose_file="$script_dir/docker-compose.aislamiento.yml"
form_sha=4339c5cc294634fbfbd919c6afb366d87c07b448
res_sha=663a82d453acd92f88fde7f4ae9ace4a480b5ad7
form_image=sha256:888f20cd920645c5a066bea440661037575b82251e82dc93ee2840cc187082e0
web_image=sha256:0fc2c5250b4c2608e814a1a8954332d5c7b9a016cd6c1bfe842240e66642a214
if [[ -n "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" || -n "$(docker ps -aq --filter "name=^/${runner_f}$")" || -n "$(docker ps -aq --filter "name=^/${runner_r}$")" ]]; then
 printf 'ERROR: nombre de laboratorio ocupado; no se modificó.\n' >&2; exit 1
fi
[[ "$(git -C "$form_repo" rev-parse HEAD)" == "$form_sha" && "$(git -C "$res_repo" rev-parse HEAD)" == "$res_sha" ]] || { printf 'ERROR: cambió una línea base.\n' >&2; exit 1; }
umask 077
scratch=$(mktemp -d /tmp/kh11-bilateral-XXXXXX)
chmod 755 "$scratch"
cleanup() {
 docker rm -f "$runner_f" "$runner_r" >/dev/null 2>&1 || true
 docker compose -p "$project" -f "$compose_file" down --volumes --timeout 3 >/dev/null 2>&1 || true
 rm -rf -- "$scratch"
}
trap cleanup EXIT
mkdir -p "$scratch/formacion/node_modules" "$scratch/reservas/node_modules" "$scratch/reservas/strapi/node_modules" "$scratch/reservas/strapi/public/uploads" "$scratch/form-vite" "$scratch/form-astro" "$scratch/res-vite" "$scratch/res-astro"
git -C "$form_repo" archive "$form_sha" | tar -xf - -C "$scratch/formacion"
git -C "$res_repo" archive "$res_sha" | tar -xf - -C "$scratch/reservas"
python3 - "$form_repo" "$form_image" <<'PY'
import hashlib,subprocess,sys
from pathlib import Path
root=Path(sys.argv[1]); names=subprocess.check_output(['git','ls-files','-z','strapi/src','strapi/config'],cwd=root).decode().split('\0')
local={n[7:]:hashlib.sha256((root/n).read_bytes()).hexdigest() for n in names if n and (root/n).is_file()}
raw=subprocess.check_output(['docker','run','--rm','--network','none','--entrypoint','sh',sys.argv[2],'-c','cd /app && find src config -type f -exec sha256sum {} +'],text=True)
other={line.split('  ',1)[1]:line.split('  ',1)[0] for line in raw.splitlines() if '  ' in line}
assert local==other; print(f'PASS: {len(local)} archivos Strapi de Formación coinciden con la imagen del laboratorio')
PY
timeout --kill-after=5s 180s docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 2 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,size=192m -e HOME=/tmp -e NODE_ENV=production -e APP_URL=http://127.0.0.1:15600 -e ASTRO_TELEMETRY_DISABLED=1 -v "$scratch/formacion:/workspace:rw" -v "$form_repo/node_modules:/workspace/node_modules:ro" -v "$scratch/form-vite:/workspace/node_modules/.vite:rw" -v "$scratch/form-astro:/workspace/node_modules/.astro:rw" -w /workspace --entrypoint /bin/sh "$web_image" -c 'npm run build' >/dev/null
timeout --kill-after=5s 180s docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 2 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,size=192m -e HOME=/tmp -e NODE_ENV=production -e APP_URL=http://127.0.0.1:15626 -e ASTRO_TELEMETRY_DISABLED=1 -v "$scratch/reservas:/workspace:rw" -v "$res_repo/node_modules:/workspace/node_modules:ro" -v "$res_repo/strapi/node_modules:/workspace/strapi/node_modules:ro" -v "$scratch/res-vite:/workspace/node_modules/.vite:rw" -v "$scratch/res-astro:/workspace/node_modules/.astro:rw" -w /workspace --entrypoint /bin/sh node:22-alpine -c 'npm run build && ./strapi/node_modules/.bin/tsc -p strapi/tsconfig.json' >/dev/null
printf 'PASS: builds de ambas aplicaciones y Strapi de Reservas sin red\n'
cp "$script_dir/runner-formacion.cjs" "$scratch/formacion/kh11-formacion-runner.cjs"
cp "$script_dir/runner-reservas-servicio.cjs" "$scratch/reservas/kh11-reservas-runner.cjs"
python3 - "$scratch/fixture.env" <<'PY'
import secrets,sys
from pathlib import Path
p=Path(sys.argv[1]); p.write_text(''.join(f'{k}={secrets.token_hex(32)}\n' for k in ('KH11_LAB_HMAC','KH11_LAB_SSO','KH11_LAB_SYNC'))); p.chmod(0o600)
PY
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
print('PASS: aislamiento bilateral comprobado antes de iniciar aplicaciones')
PY
for spec in "$form_db:15432:kh11_formacion_test" "$res_db:15433:kh11_reservas_test"; do
 IFS=: read -r container port database <<< "$spec"; ready=0
 for attempt in $(seq 1 50); do
  if docker logs "$container" 2>&1 | grep -q 'PostgreSQL init process complete' && [[ "$(docker exec "$container" psql -X -qAt -h 127.0.0.1 -p "$port" -U kh11_test -d "$database" -c 'SELECT current_database()' 2>/dev/null)" == "$database" ]]; then ready=1; break; fi
  sleep 1
 done
 [[ "$ready" == 1 ]] || { printf 'ERROR: una base sintética no inició.\n' >&2; exit 1; }
done
docker run -d --name "$runner_r" --network "container:$anchor" --read-only --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 1.5 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=192m --env-file "$scratch/fixture.env" -e HOME=/tmp -e KH11_LAB_DATABASE=kh11_reservas_test -v "$scratch/reservas:/workspace:rw" -v "$res_repo/node_modules:/workspace/node_modules:ro" -v "$res_repo/strapi/node_modules:/workspace/strapi/node_modules:ro" -w /workspace --entrypoint node node:22-alpine /workspace/kh11-reservas-runner.cjs >/dev/null
ready=0
for attempt in $(seq 1 100); do
 if docker logs "$runner_r" 2>&1 | grep -q '^READY-KH11-RESERVAS$'; then ready=1; break; fi
 if [[ "$(docker inspect --format '{{.State.Running}}' "$runner_r" 2>/dev/null || true)" != true ]]; then break; fi
 sleep 1
done
if [[ "$ready" != 1 ]]; then
 printf 'ERROR: Reservas sintético no inició.\n' >&2
 docker logs "$runner_r" 2>&1 | rg '^ERROR de laboratorio:' | tail -3 >&2 || true
 exit 1
fi
printf 'PASS: Reservas Astro y Strapi sintéticos en ejecución\n'
docker run --rm --name "$runner_f" --network "container:$anchor" --read-only --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 1.5 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=192m --tmpfs /app/public/uploads:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=32m --tmpfs /app/private-files:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=32m --tmpfs /app/database:rw,nosuid,nodev,uid="$(id -u)",gid="$(id -g)",size=8m --env-file "$scratch/fixture.env" -e HOME=/tmp -e KH11_LAB_DATABASE=kh11_formacion_test -e KH11_LAB_REAL_RESERVAS=si -v "$scratch/formacion:/workspace:rw" -v "$form_repo/node_modules:/workspace/node_modules:ro" -w /workspace --entrypoint node "$form_image" /workspace/kh11-formacion-runner.cjs
