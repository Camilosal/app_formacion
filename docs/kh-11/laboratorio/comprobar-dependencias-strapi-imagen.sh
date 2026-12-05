#!/usr/bin/env bash
# Inspecciona una imagen candidata sin red ni montajes; no inicia Strapi.
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo=$(cd -- "$script_dir/../../.." && pwd)
image=sha256:888f20cd920645c5a066bea440661037575b82251e82dc93ee2840cc187082e0
host_lock_hash=$(sha256sum "$repo/strapi/package-lock.json" | cut -d ' ' -f 1)

result=$(docker run --rm -i --network none --read-only \
  --cap-drop ALL --security-opt no-new-privileges \
  --memory 384m --cpus 0.5 --pids-limit 64 --user 65534:65534 \
  --entrypoint node "$image" - <<'NODE'
const fs = require('node:fs');
const crypto = require('node:crypto');

const raw = fs.readFileSync('/app/package-lock.json');
const lock = JSON.parse(raw).packages;
const installed = JSON.parse(fs.readFileSync('/app/node_modules/.package-lock.json')).packages;
const installedKeys = Object.keys(installed);
const missing = Object.keys(lock).filter((key) => key && !Object.hasOwn(installed, key));
const extra = installedKeys.filter((key) => !Object.hasOwn(lock, key));
const mismatch = installedKeys.filter((key) => lock[key] &&
  ['version', 'integrity'].some((field) => lock[key][field] !== installed[key][field]));
const missingRequired = missing.filter((key) => !lock[key].optional && !lock[key].dev);
let invalidManifests = 0;
for (const [key, metadata] of Object.entries(installed)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(`/app/${key}/package.json`));
    if (metadata.version && manifest.version !== metadata.version) invalidManifests++;
  } catch {
    invalidManifests++;
  }
}
console.log(JSON.stringify({
  sha256_lock: crypto.createHash('sha256').update(raw).digest('hex'),
  instalados: installedKeys.length,
  adicionales_no_lock: extra.length,
  faltantes_obligatorios: missingRequired.length,
  faltantes_dev: missing.filter((key) => !lock[key].optional && lock[key].dev).length,
  faltantes_opcionales: missing.filter((key) => lock[key].optional).length,
  metadatos_distintos: mismatch.length,
  manifiestos_invalidos: invalidManifests,
}, null, 2));
if (extra.length || missingRequired.length || mismatch.length || invalidManifests) process.exitCode = 1;
NODE
)

printf '%s\n' "$result"
image_lock_hash=$(printf '%s' "$result" | node -e "let s=''; process.stdin.on('data', c => s += c); process.stdin.on('end', () => console.log(JSON.parse(s).sha256_lock));")
if [[ "$host_lock_hash" != "$image_lock_hash" ]]; then
  printf '%s\n' 'FAIL: el lockfile de la imagen difiere del checkout de Formación.' >&2
  exit 1
fi
printf '%s\n' 'PASS: el lockfile de la imagen candidata coincide con el checkout.'
printf '%s\n' 'Límite: no se verifica contenido ni procedencia y no se demuestra identidad con el Strapi activo.'
