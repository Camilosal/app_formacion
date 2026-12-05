#!/usr/bin/env bash
set -euo pipefail
# Ejecuta migraciones EXISTENTES de Reservas únicamente en PostgreSQL sintético sin red.
# Requiere autorización expresa; nunca monta volúmenes, secretos o bases productivas.
[[ "${KH11_AUTORIZACION_LAB:-}" == si ]] || { printf 'Falta autorización expresa para inicializar esquemas en el laboratorio.\n' >&2; exit 2; }
project=kh11_gate_lab
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
formacion_dir=$(cd -- "$script_dir/../../.." && pwd)
reservas_dir="$(dirname "$formacion_dir")/app_reservas"
compose_file="$script_dir/docker-compose.aislamiento.yml"
commit=663a82d453acd92f88fde7f4ae9ace4a480b5ad7
if [[ -n "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" ]]; then
  printf 'ERROR: el proyecto de laboratorio ya existe; no se modificó.\n' >&2; exit 1
fi
[[ "$(git -C "$reservas_dir" rev-parse HEAD)" == "$commit" ]] || { printf 'ERROR: el checkout de Reservas cambió.\n' >&2; exit 1; }
scratch=$(mktemp -d /tmp/kh11-regresion-reservas-XXXXXX)
chmod 755 "$scratch"
cleanup() {
  docker compose -p "$project" -f "$compose_file" down --volumes --timeout 3 >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT
git -C "$reservas_dir" archive "$commit" | tar -xf - -C "$scratch"
mkdir -p "$scratch/node_modules" "$scratch/strapi/node_modules" "$scratch/strapi/public/uploads"
docker compose -p "$project" -f "$compose_file" up -d --no-build --pull never >/dev/null
anchor=$(docker compose -p "$project" -f "$compose_file" ps -q ancla)
res_db=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_db)
form_db=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_db)
res_redis=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_redis)
form_redis=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_redis)
python3 - "$anchor" "$res_db" "$form_db" "$res_redis" "$form_redis" <<'PY'
import json, subprocess, sys
assert all(sys.argv[1:])
items=json.loads(subprocess.check_output(['docker','inspect',*sys.argv[1:]]))
a=items[0]
assert a['HostConfig']['NetworkMode']=='none' and not a['Mounts'] and not a['HostConfig'].get('PortBindings')
for obj in items[1:]:
 mode=obj['HostConfig']['NetworkMode']
 assert mode.startswith('container:') and a['Id'].startswith(mode.removeprefix('container:'))
 assert all(m['Type']=='tmpfs' for m in (obj.get('Mounts') or []))
 assert not obj['HostConfig'].get('Binds') and not obj['HostConfig'].get('PortBindings')
print('PASS: aislamiento de red, montajes y puertos comprobado antes de Strapi')
PY
# No basta con pg_isready: durante initdb puede responder un servidor provisional.
ready=0
for attempt in $(seq 1 45); do
  if docker logs "$res_db" 2>&1 | grep -q 'PostgreSQL init process complete' && \
     [[ "$(docker exec "$res_db" psql -X -qAt -h 127.0.0.1 -p 15433 -U kh11_test -d kh11_reservas_test -c 'SELECT current_database()' 2>/dev/null)" == kh11_reservas_test ]]; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || { printf 'ERROR: base sintética no disponible.\n' >&2; exit 1; }
runner=(docker run --rm --network "container:$anchor" --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 1.5 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,size=192m -e HOME=/tmp -e NODE_ENV=test -e STRAPI_TELEMETRY_DISABLED=true -e RESERVAS_TEST_DATABASE_URL=postgresql://kh11_test@127.0.0.1:15433/kh11_reservas_test -v "$scratch:/workspace:rw" -v "$reservas_dir/node_modules:/workspace/node_modules:ro" -v "$reservas_dir/strapi/node_modules:/workspace/strapi/node_modules:ro" -w /workspace --entrypoint /bin/sh node:22-alpine)
"${runner[@]}" -c './strapi/node_modules/.bin/tsc -p strapi/tsconfig.json'
printf 'PASS: compilación aislada de Strapi de Reservas\n'
"${runner[@]}" -c 'node --test --test-reporter=tap --test-timeout=120000 tests/pago-evento-postgres.test.mjs'
cp "$script_dir/runner-strapi-real.cjs" "$scratch/kh11-runner.cjs"
"${runner[@]}" -c 'node /workspace/kh11-runner.cjs'
