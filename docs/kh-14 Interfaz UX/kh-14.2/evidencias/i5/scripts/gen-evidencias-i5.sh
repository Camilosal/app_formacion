#!/usr/bin/env bash
# KH-14.2 · HU-15-01 — Regenera la evidencia de la validación integral (gate G014-4).
#
# Reproducible y atribuible: build limpio + suite completa EN SERIE (evita la contención de
# arranque paralelo en equipos con pocos núcleos), y archiva logs fechados con su procedencia
# (SHA, comando, entorno, conteos) además del índice SHA-256 de la carpeta. Mismo idioma que
# evidencias/i0.5/scripts/gen-evidencias-i05.sh. No toca producción ni staging: SSR aislado.
set -euo pipefail

RAIZ="/home/ubuntu/negocio/data/app_formacion"
EVD="$RAIZ/docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5"
SCRATCH="$RAIZ/.tmp-hu1501"
FECHA="$(date -u +%Y-%m-%d)"
HEAD="$(git -C "$RAIZ" rev-parse HEAD)"

mkdir -p "$EVD" "$SCRATCH"

encabezado() { # $1=destino $2=titulo $3=comando
  cat > "$1" <<EOF
# $2

- Incremento: I5 — Validación integral y cobertura final (KH-14.2 · HU-15-01 → gate G014-4)
- SHA de referencia (HEAD al capturar): \`$HEAD\`
- Comando: \`$3\`
- Fecha (UTC): $FECHA
- Entorno: Node $(node -v) · npm $(npm -v) · nproc $(nproc)
- Árbol de trabajo: puede contener cambios ajenos sin comitear de otra sesión; este registro
  documenta el estado OBSERVADO de la suite sobre el árbol, no una línea base limpia.
EOF
}

# 1. Build (SSR compilado + estáticos). Si falla, el script aborta (set -e) y deja el log.
encabezado "$EVD/build-$FECHA.txt" "Build de producción local (npm run build)" "npm run build"
echo >> "$EVD/build-$FECHA.txt"
( cd "$RAIZ" && npm run build > "$SCRATCH/build.log" 2>&1 ) && BUILD_EXIT=0 || BUILD_EXIT=$?
echo "BUILD EXIT=$BUILD_EXIT" >> "$EVD/build-$FECHA.txt"
grep -Ei 'error|warn|✓ built|built in|astro build' "$SCRATCH/build.log" | tail -n 20 >> "$EVD/build-$FECHA.txt" || true
test -f "$RAIZ/dist/server/entry.mjs" && echo "entry.mjs: OK" >> "$EVD/build-$FECHA.txt" || echo "entry.mjs: FALTA" >> "$EVD/build-$FECHA.txt"

# 2. Suite completa EN SERIE sobre el SSR compilado (los ficheros de navegador se ejecutan; no se omiten).
encabezado "$EVD/regresion-$FECHA.txt" "Regresión completa npm test en serie (node --test --test-concurrency=1)" \
  "node --test --test-concurrency=1 tests/*.test.mjs"
echo >> "$EVD/regresion-$FECHA.txt"
( cd "$RAIZ" && node --test --test-concurrency=1 tests/*.test.mjs > "$SCRATCH/suite.log" 2>&1 ) && SUITE_EXIT=0 || SUITE_EXIT=$?
echo "SUITE EXIT=$SUITE_EXIT" >> "$EVD/regresion-$FECHA.txt"
echo >> "$EVD/regresion-$FECHA.txt"
echo '## Resumen (node --test)' >> "$EVD/regresion-$FECHA.txt"
grep -E '^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)' "$SCRATCH/suite.log" >> "$EVD/regresion-$FECHA.txt"
echo >> "$EVD/regresion-$FECHA.txt"
echo '## Casos de HU-15-01 y HU-14-02 en esta corrida' >> "$EVD/regresion-$FECHA.txt"
grep -E '^(ok|not ok) [0-9]+ - HU-1[45]-0[12]' "$SCRATCH/suite.log" | sed 's/^/  /' >> "$EVD/regresion-$FECHA.txt" || true
echo >> "$EVD/regresion-$FECHA.txt"
echo '## Fallos (debe estar vacío para que G014-4 pueda pasar de NOT_RUN)' >> "$EVD/regresion-$FECHA.txt"
grep -E '^not ok ' "$SCRATCH/suite.log" >> "$EVD/regresion-$FECHA.txt" || echo '  (sin fallos)' >> "$EVD/regresion-$FECHA.txt"

# 2b. Barrido axe V10 sobre superficies del portal (harness aislado, solo lectura, requiere chrome
#     lanzable). No-fatal: bajo `nohup` el snap chrome puede rechazar snap-confine; en ese caso se
#     registra el fallo y el resto de la evidencia sigue generándose (no aborta con set -e).
mkdir -p "$SCRATCH/tmp"
( cd "$RAIZ" && OUT="$EVD" TMPDIR="$SCRATCH/tmp" node "$EVD/scripts/a11y-v10.mjs" > "$SCRATCH/v10-axe.log" 2>&1 ) && AXE_EXIT=0 || AXE_EXIT=$?
if test -f "$EVD/v10-axe-resumen.txt"; then
  cp "$EVD/v10-axe-resumen.txt" "$EVD/v10-axe-$FECHA.txt"
  test -f "$EVD/v10-axe-detalle.json" && cp "$EVD/v10-axe-detalle.json" "$EVD/v10-axe-detalle-$FECHA.json"
  echo "  barrido axe V10: OK (EXIT=$AXE_EXIT)"
else
  { encabezado "$EVD/v10-axe-$FECHA.txt" "Barrido axe V10 — NO EJECUTADO" "node \"$EVD/scripts/a11y-v10.mjs\""; echo; echo "AXE EXIT=$AXE_EXIT — chrome no lanzable en este modo (snap-confine). Reintentar en foreground."; } || true
  echo "  barrido axe V10: omitido (EXIT=$AXE_EXIT)"
fi

# 3. Copia fechada de la matriz + lectura de conteos por estado (la canónica es matriz-validacion.csv).
cp "$EVD/matriz-validacion.csv" "$EVD/matriz-validacion-$FECHA.csv"
{
  encabezado "$EVD/resumen-matriz-$FECHA.txt" "Resumen de la matriz de validación por estado" \
    "awk -F',' 'NR>1{print \$5}' matriz-validacion.csv | sort | uniq -c"
  echo >> "$EVD/resumen-matriz-$FECHA.txt"
  echo '| estado | escenarios |' >> "$EVD/resumen-matriz-$FECHA.txt"
  echo '|---|---|' >> "$EVD/resumen-matriz-$FECHA.txt"
  awk -F',' 'NR>1{c[$5]++} END{for(k in c) printf "| %s | %d |\n", k, c[k]}' "$EVD/matriz-validacion.csv" | sort >> "$EVD/resumen-matriz-$FECHA.txt"
}

# 4. Índice con SHA-256 de todo evidencias/i5 (procedencia firmada).
{
  echo "# Índice de evidencias I5 — HU-15-01 (validación integral)"
  echo
  echo "Generado el $FECHA sobre HEAD \`$HEAD\`. La matriz canónica audita contra el filesystem el"
  echo "test \`tests/hu15-01-cobertura-validacion.test.mjs\` (8 guardas antifabricación, corren siempre)."
  echo "Regla normativa aplicada (PM-09): NOT_RUN y NA no son PASS; los escenarios con parte manual"
  echo "quedan en PARCIAL y su evidencia humana es residual del gate G014-4."
  echo
  echo '| archivo | sha256 |'
  echo '|---|---|'
  cd "$EVD"
  while IFS= read -r f; do
    printf '| `%s` | `%s` |\n' "$f" "$(sha256sum "$f" | cut -d' ' -f1)"
  done < <(find . -maxdepth 1 -type f \( -name '*.txt' -o -name '*.csv' -o -name '*.json' \) | sed 's|^\./||' | sort)
} > "$EVD/README.md"

echo "=== i5 archivado (build EXIT=$BUILD_EXIT · suite EXIT=$SUITE_EXIT) ==="
find "$EVD" -maxdepth 1 -type f | sort
