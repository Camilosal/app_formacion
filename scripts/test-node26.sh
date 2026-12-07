#!/usr/bin/env bash
# KH-14.2 I0.6 (P2): ejecuta la regresión con el mismo Node de producción.
# package.json declara engines.node >=26.0.0 y el Dockerfile usa node:26-alpine, pero el anfitrión
# corre Node 22 (riesgo R-I05-03). Este envoltorio no cambia el runtime del anfitrión: levanta el
# contenedor con el node_modules ya instalado (el lockfile trae variantes gnu y musl para arm64).
#
# Uso:
#   bash scripts/test-node26.sh                 # suites que no necesitan navegador
#   bash scripts/test-node26.sh -- build        # cualquier comando dentro del contenedor
#   NODE26_IMAGE=sha256:... bash scripts/test-node26.sh
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
image=${NODE26_IMAGE:-node:26-alpine}
uid=$(id -u); gid=$(id -g)

# Suites que requieren un navegador real. Dentro del contenedor no hay Chromium (el anfitrión lo tiene
# en /usr/bin/google-chrome, vinculado a glibc y a las librerías gráficas del anfitrión), así que estas
# cuatro se ejecutan contra el staging aislado, cuyo servidor SSR sí corre Node 26 (ver PM-11 I0.6).
browser_suites=(
  tests/e2e-portal-ux-playwright.test.mjs
  tests/e2e-studio-playwright.test.mjs
  tests/kh11-r1-adenda-playwright.test.mjs
  tests/kh12-routes-playwright.test.mjs
)

docker image inspect "$image" --format '{{.Id}}' >/dev/null 2>&1 || {
  printf 'Falta la imagen %s en el host. Se requiere sin descarga (producción usa la misma).\n' "$image" >&2
  exit 1
}

# En un worktree, node_modules es un enlace simbólico al árbol principal. Dentro del contenedor ese
# destino (/…/app_formacion/node_modules) no existe, así que se monta la ruta resuelta en
# /node_modules para que el enlace resuelva. Las cachés de Vite y Astro van en tmpfs para no dejar
# artefactos construidos bajo musl en el node_modules que usa el anfitrión (glibc).
nm_real=$(readlink -f "$root/node_modules")
mounts=(-v "$root:/app" -w /app)
if [[ -L "$root/node_modules" ]]; then
  mounts+=(-v "$nm_real:/node_modules:ro" --tmpfs "/node_modules/.vite:rw,uid=$uid,gid=$gid" \
    --tmpfs "/node_modules/.astro:rw,uid=$uid,gid=$gid")
else
  mounts+=(--tmpfs "/app/node_modules/.vite:rw,uid=$uid,gid=$gid" \
    --tmpfs "/app/node_modules/.astro:rw,uid=$uid,gid=$gid")
fi

run() { docker run --rm --network none --user "$uid:$gid" -e HOME=/tmp -e ASTRO_TELEMETRY_DISABLED=1 \
  "${mounts[@]}" "$image" "$@"; }

if [[ "${1:-}" == "--" ]]; then
  shift
  run "$@"
  # Sin este `exit`, el modo libre caía a la corrida de pruebas: después del comando pedido se
  # lanzaba también `node --test` sobre las 92 suites.
  exit $?
fi

targets=()
for f in "$root"/tests/*.test.mjs; do
  rel=${f#"$root"/}
  skip=0
  for b in "${browser_suites[@]}"; do [[ "$rel" == "$b" ]] && skip=1 && break; done
  [[ "$skip" == 1 ]] || targets+=("$rel")
done

printf 'Imagen: %s · Node: ' "$image"
run node -v
printf 'Suites incluidas: %s · excluidas por navegador: %s\n' "${#targets[@]}" "${#browser_suites[@]}"
printf 'Comando: node --test %s…\n' "${targets[0]}"

run node --test "${targets[@]}"
