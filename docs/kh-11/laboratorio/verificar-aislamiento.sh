#!/usr/bin/env bash
set -euo pipefail
# Solo crea/elimina su propio proyecto efímero. No usa red, volúmenes ni credenciales productivos.
project=kh11_gate_lab
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
compose_file="$script_dir/docker-compose.aislamiento.yml"
if [[ -n "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" ]]; then
  printf 'ERROR: el nombre del proyecto ya está en uso; no se modificó.\n' >&2
  exit 1
fi
cleanup() { docker compose -p "$project" -f "$compose_file" down --volumes --timeout 3 >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker compose -p "$project" -f "$compose_file" up -d --no-build --pull never >/dev/null
anchor=$(docker compose -p "$project" -f "$compose_file" ps -q ancla)
form_db=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_db)
res_db=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_db)
form_redis=$(docker compose -p "$project" -f "$compose_file" ps -q formacion_redis)
res_redis=$(docker compose -p "$project" -f "$compose_file" ps -q reservas_redis)
[[ -n "$anchor" && -n "$form_db" && -n "$res_db" && -n "$form_redis" && -n "$res_redis" ]]
for spec in "$form_db:15432:kh11_formacion_test" "$res_db:15433:kh11_reservas_test"; do
  IFS=: read -r container port database <<< "$spec"
  ready=0
  for attempt in $(seq 1 45); do
    if docker logs "$container" 2>&1 | grep -q 'PostgreSQL init process complete' && docker exec "$container" psql -X -q -h 127.0.0.1 -p "$port" -U kh11_test -d "$database" -c 'SELECT 1' >/dev/null 2>&1; then ready=1; break; fi
    sleep 1
  done
  [[ "$ready" == 1 ]] || { printf 'ERROR: una base de laboratorio no inició.\n' >&2; exit 1; }
done
[[ "$(docker exec "$form_redis" redis-cli -h 127.0.0.1 -p 16379 ping)" == PONG ]]
[[ "$(docker exec "$res_redis" redis-cli -h 127.0.0.1 -p 16380 ping)" == PONG ]]
python3 - "$anchor" "$form_db" "$res_db" "$form_redis" "$res_redis" <<'PY'
import json, subprocess, sys
anchor, *others = sys.argv[1:]
items = json.loads(subprocess.check_output(['docker', 'inspect', anchor, *others]))
a = items[0]
assert a['HostConfig']['NetworkMode'] == 'none'
assert not a['Mounts'] and not a['HostConfig'].get('PortBindings')
for obj in items[1:]:
    mode = obj['HostConfig']['NetworkMode']
    mounts = obj.get('Mounts') or []
    valid = (mode.startswith('container:') and a['Id'].startswith(mode.removeprefix('container:')) and
             all(m['Type'] == 'tmpfs' for m in mounts) and not obj['HostConfig'].get('Binds') and
             not obj['HostConfig'].get('PortBindings'))
    if not valid:
        print('ERROR:', obj['Name'], 'modo de red=', mode.split(':', 1)[0],
              'tipos de montaje=', [m['Type'] for m in mounts],
              'binds=', bool(obj['HostConfig'].get('Binds')), 'puertos=', bool(obj['HostConfig'].get('PortBindings')))
        raise SystemExit(1)
print('PASS: sin red externa, bind mounts, volúmenes ni puertos publicados')
PY
printf 'PASS: dos PostgreSQL y dos Redis sintéticos responden dentro del laboratorio\n'
target_args=()
for item in sostenibilidad_db:5432 redis_app:6379 formacion_web:80 reservas_web:4326; do
  IFS=: read -r name port <<< "$item"
  ip=$(docker inspect --format '{{with index .NetworkSettings.Networks "negocio_negocio_default"}}{{.IPAddress}}{{end}}' "$name")
  [[ -n "$ip" ]] || { printf 'ERROR: no se pudo localizar %s para la prueba negativa.\n' "$name" >&2; exit 1; }
  target_args+=("$name,$ip,$port")
done
docker exec "$anchor" node -e '
const net = require("node:net");
const os = require("node:os");
const nonLoopback = Object.values(os.networkInterfaces()).flat().filter(x => x && !x.internal);
if (nonLoopback.length) { console.error("ERROR: existe interfaz externa"); process.exit(1); }
(async () => {
  for (const arg of process.argv.slice(1)) {
    const [name, host, port] = arg.split(",");
    const outcome = await new Promise(resolve => {
      const socket = net.createConnection({host, port:Number(port)});
      socket.setTimeout(1500);
      socket.once("connect", () => { socket.destroy(); resolve("reachable"); });
      socket.once("timeout", () => { socket.destroy(); resolve("timeout"); });
      socket.once("error", error => resolve(error.code || "error"));
    });
    if (!["ENETUNREACH", "EHOSTUNREACH"].includes(outcome)) {
      console.error(`ERROR o inconcluso: ${name} (${outcome})`); process.exit(1);
    }
    console.log(`PASS: ${name} no enrutable desde el laboratorio (${outcome})`);
  }
})().catch(() => process.exit(1));
' "${target_args[@]}"
printf 'PASS: ninguna aplicación ni migración de Strapi ejecutada\n'
