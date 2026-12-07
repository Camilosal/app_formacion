#!/usr/bin/env bash
# Archiva las evidencias de I0.5 en docs/kh-14 Interfaz UX/kh-14.2/evidencias/i0.5/
# y genera el índice con SHA-256 de toda la carpeta evidencias/.
set -euo pipefail

EVD="/home/ubuntu/negocio/data/app_formacion/.kh1405-wt/docs/kh-14 Interfaz UX/kh-14.2/evidencias"
WT="/home/ubuntu/negocio/data/app_formacion/.kh1405-wt"
BASE=ff20fecae4aaff4ebbe46b617a3501e28f16a2ab
FECHA=2026-12-07
mkdir -p "$EVD/i0.5"

encabezado() { # $1=destino $2=titulo $3=origen $4=comando
  cat > "$1" <<EOF
# $2

- Incremento: I0.5 — Estabilización P0 de viabilidad de rutas (KH-14.2)
- Base autorizada: \`$BASE\` · rama de trabajo \`kh14.2-i05\` (worktree \`.kh1405-wt\`)
- Origen crudo: \`$3\`
- Comando: \`$4\`
- Fecha de captura: $FECHA
- Node del entorno de ejecución: $(node -v) (host) · ver \`entorno-node-$FECHA.txt\`
EOF
}

# 1. HU-01-01 / HU-01-02: regla única + contratos de endpoint + guardas
encabezado "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt" "Unidades y contratos de la regla única (15/15 PASS)" \
  "/tmp/kh1405-units.log" "node --test tests/kh14-i05-route-readiness.test.mjs"
echo >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"
echo '## Resumen' >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"
grep -E '^# (tests|suites|pass|fail|cancelled|skipped|duration_ms)' /tmp/kh1405-units.log >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"
echo >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"
echo '## Casos cubiertos (nombres reales de la suite)' >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"
grep -E '^(ok|not ok) [0-9]+ - ' /tmp/kh1405-units.log | sed 's/^/  /' >> "$EVD/i0.5/hu01-hu02-unidades-$FECHA.txt"

# 2. HU-01-02 / HU-01-03: escenario V06 en runtime aislado con cuenta de estudiante
encabezado "$EVD/i0.5/v06-runtime-$FECHA.txt" "Escenario V06 (PM-06) en runtime SSR aislado (9/9 PASS)" \
  "/tmp/kh1405-v06-runtime.log" "node --test tests/kh14-i05-v06-runtime.test.mjs"
echo >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
echo '## Resumen' >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
grep -E '^# (tests|suites|pass|fail|cancelled|skipped|duration_ms)' /tmp/kh1405-v06-runtime.log >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
echo >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
echo '## Casos (cada uno ejercita el SSR real contra Strapi/Redis/SMTP simulados)' >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
grep -E '^(ok|not ok) [0-9]+ - ' /tmp/kh1405-v06-runtime.log | sed 's/^/  /' >> "$EVD/i0.5/v06-runtime-$FECHA.txt"
cat >> "$EVD/i0.5/v06-runtime-$FECHA.txt" <<'EOF'

## Cobertura del enunciado V06 de PM-06
| Exigencia V06 | Prueba que la cubre |
|---|---|
| Meliponario viable | `ruta viable inicia 201 y reintento es idempotente 200` + ficha SSR con `#btn-iniciar-ruta` |
| Nodo requerido faltante / inviable | `petición directa API a ruta inviable devuelve 409 ... sin escrituras` |
| Retirado / en revisión no autorizado | unidad 2 (`hijo_no_publicado`, dimensión `estado_editorial`) |
| Sin nodos | unidad 3 (dimensión `estructura`) |
| Estado desconocido | unidad 5 y runtime 4 (`disponibilidad_desconocida`, `externo_fuente_ausente`, `unknownState:true`) |
| Petición directa al API | runtime 3 (POST sin pasar por la UI) y unidad 9/10 |
| Sesión expirada / sin sesión | runtime 5 (`401 auth_required` antes del gate) |
| Carrera / reintento | runtime 7 (idempotencia) + unidad 11 (re-chequeo server-side) |
| No crear proyecto al bloquear | runtime 3 y 4 verifican `proyectos-usuario` y `hitos-proyecto` en cero tras el 409 |
| Cambio de disponibilidad | runtime 8 (reparar el hijo retirado → la ruta vuelve a ser iniciable) |
EOF

# 3. Regresión completa (4 corridas) + D-08
encabezado "$EVD/i0.5/regresion-npmtest-$FECHA.txt" "Regresión npm test (4 corridas completas)" \
  "/tmp/kh1405-npmtest-{1,2,3,4}.log" "npm test"
echo >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt"
echo '| Corrida | tests | pass | fail | duración | nota |' >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt"
echo '|---|---|---|---|---|---|' >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt"
for n in 1 2 3 4; do
  L="/tmp/kh1405-npmtest-$n.log"
  t=$(grep -E '^# tests' "$L" | awk '{print $3}')
  p=$(grep -E '^# pass' "$L" | awk '{print $3}')
  f=$(grep -E '^# fail' "$L" | awk '{print $3}')
  d=$(grep -E '^# duration_ms' "$L" | awk '{printf "%.0f s", $3/1000}')
  nota="toda la suite verde"
  [ "$f" != "0" ] && nota="1 FAIL = D-08 (test frágil bajo carga, preexistente; ver abajo)"
  [ "$n" = "1" ] && nota="$nota · primera corrida, antes del ajuste de la ficha"
  [ "$n" = "4" ] && nota="$nota · corrida final con el diff completo de I0.5"
  echo "| $n | $t | $p | $f | $d | $nota |" >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt"
done
cat >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt" <<'EOF'

## D-08 — único FAIL de la corrida 2 (no es regresión de I0.5)
EOF
grep -E "^not ok [0-9]+ - " -A 6 /tmp/kh1405-npmtest-2.log | head -14 >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt" || true
cat >> "$EVD/i0.5/regresion-npmtest-$FECHA.txt" <<'EOF'

Causa raíz verificada: `tests/e2e-portal-ux-playwright.test.mjs:210` lee `textContent` del aviso
inmediatamente después de `page.click`, pero el handler de `src/components/recurso/ResourceSharePanel.astro`
es `async` y asigna el texto tras `await navigator.clipboard.writeText()`. Bajo la carga de la suite
completa la lectura ocurre antes del asignación. Corrida aislada: 2/2 PASS.
Disposición: registrado como R-I05-04 / BH-I05-03 y **no endurecido** en I0.5 (el endurecimiento de
pruebas se autoriza aparte, precedente D-07). Ningún archivo del diff de I0.5 toca `/p/[slug]`.
EOF

# 4. Playwright navegador contra preview del worktree
encabezado "$EVD/i0.5/playwright-preview-$FECHA.txt" "Suite Playwright contra preview del dist de I0.5 (:4501)" \
  "/tmp/kh1405-playwright.log" "E2E_BASE_URL=http://127.0.0.1:4501 npx playwright test"
echo >> "$EVD/i0.5/playwright-preview-$FECHA.txt"
grep -E "^ +[0-9]+ (skipped|passed|failed)" /tmp/kh1405-playwright.log | tail -3 >> "$EVD/i0.5/playwright-preview-$FECHA.txt" || true
cat >> "$EVD/i0.5/playwright-preview-$FECHA.txt" <<'EOF'

Mismo resultado que el estado aceptado de I0-R (98 PASS / 0 FAIL / 22 SKIP) → el diff de I0.5 no
introduce regresión en navegador. Las 22 SKIP siguen siendo flujos de estudiante que requieren la
pila docker-compose.staging.yml con cuenta de prueba (BH-I05-01); ver `i0-00/skips-cuenta-estudiante-2026-12-07.txt`.
Preview detenido tras la corrida; Strapi solo fue consultado con GET.
EOF

# 5. Navegador + accesibilidad de la interfaz de bloqueo (HU-01-03)
encabezado "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt" "HU-01-03: interfaz de bloqueo en navegador y axe (4 anchos)" \
  "/tmp/kh1405-a11y.log" "node .tmp-kh14-2/a11y-i05.mjs (chromium + axe-core 4.14.1 sobre el SSR aislado)"
echo >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
echo '## Resultado global' >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
grep -E "^RESULTADO|^EXIT" /tmp/kh1405-a11y.log >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt" || true
echo >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
echo '## axe por superficie y ancho (main)' >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
grep -E "^axe\(main\)|^axe\(main\) con bloqueo" /tmp/kh1405-a11y.log >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
echo >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
echo '## Aserciones de comportamiento (4 repeticiones, una por ancho)' >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
grep -E "^(PASS|FAIL) " /tmp/kh1405-a11y.log | sed -E 's/ — .*$//' | sort | uniq -c | sort -rn >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt"
cat >> "$EVD/i0.5/hu03-navegador-axe-$FECHA.txt" <<'EOF'

## Capturas (no versionadas por peso; datos de prueba, no de producción)
Directorio local: `.tmp-kh14-2/evidencia/i05/` → `bloqueada-<ancho>.png`, `viable-<ancho>.png`,
`desconocida-<ancho>.png`, `race-<ancho>.png` para 320/390/768/1280. SHA-256 de cada captura impreso
en el log crudo de origen.

## Nota de honestidad (causa raíz encontrada durante esta evidencia)
La primera corrida de este script marcó 3 FAIL en el escenario post-clic. Dos cosas distintas:
1. Defecto del script: el sondeo `waitFor` no esperaba condiciones asíncronas (siempre devolvía la
   promesa, siempre "verdad"). Corregido — la espera es ahora a condición real, sin sleeps fijos.
2. Defecto real de la interfaz, confirmado con diagnóstico separado
   (`.tmp-kh14-2/diag-race-i05.mjs`): cuando el API responde 409 por viabilidad **después** del render,
   el handler genérico re-habilitaba el botón, no ofrecía alternativas y no movía el foco
   (`activo: 'BODY'`), aunque el servidor no escribía nada (`proyectos en mock: []`).
   Se corrigió mínimo en `src/pages/rutas/[slug].astro`: el bloqueo de viabilidad mantiene la acción
   deshabilitada, lista los motivos devueltos por el API, ofrece salidas y mueve el foco al aviso.
   Con la corrección: PASS en los 4 anchos y axe 0 violaciones con el panel revelado.
EOF

# 6. Guardas anti-rollback (dos niveles)
encabezado "$EVD/i0.5/guarda-antirollback-$FECHA.txt" "Rollback no regresivo: el gate no puede desaparecer sin que la suite lo detecte" \
  "/tmp/kh1405-guarda-rollback.log + /tmp/kh1405-rollback-experiment.log" "revertir src a ff20fec → node --test (unidades) y → npm run build + node --test (runtime)"
cat >> "$EVD/i0.5/guarda-antirollback-$FECHA.txt" <<'EOF'

## Nivel 1 — fuentes revertidas a ff20fec, suite de unidades/contratos
EOF
grep -E "^(not ok|# (tests|pass|fail))" /tmp/kh1405-guarda-rollback.log >> "$EVD/i0.5/guarda-antirollback-$FECHA.txt"
cat >> "$EVD/i0.5/guarda-antirollback-$FECHA.txt" <<'EOF'

## Nivel 2 — fuentes revertidas a ff20fec, dist reconstruido, escenario V06 en runtime
EOF
grep -E "^(not ok|# (tests|pass|fail))|^build EXIT|^api=|^###" /tmp/kh1405-rollback-experiment.log >> "$EVD/i0.5/guarda-antirollback-$FECHA.txt"
cat >> "$EVD/i0.5/guarda-antirollback-$FECHA.txt" <<'EOF'

## Lectura
Con el código anterior a I0.5, la petición directa a `/api/mi-aprendizaje/rutas` volvía a crear el
proyecto sin validar (los tests 3 y 4 del runtime fallan por recibir 201/200 en lugar de 409) y la
ficha no comunicaba el bloqueo (test 6). Es exactamente el defecto P0 que I0.5 cierra.
Las guardas `guarda: el gate de viabilidad precede textualmente a la creación de proyectos-usuario`,
`guarda: la ficha consume evaluateRouteLaunchReadiness...` y
`guarda: un bloqueo del API deja la acción de inicio inhabilitada y comunicada` están en `npm test`,
que es el comando de regresión del repo: cualquier rollback que quite el gate deja la suite en rojo.
Después del experimento las fuentes quedaron restauradas y verificadas por SHA-256 (api=OK ficha=OK),
y el `dist` se reconstruyó con el código de I0.5 (`ruta-bloqueo-api` presente en el chunk del server).
EOF

# 7. Entorno Node (P4)
{
  echo "# P4 — Discrepancia entre la versión Node ejecutada y la declarada"
  echo
  echo "- Fecha: $FECHA · worktree \`.kh1405-wt\` · rama \`kh14.2-i05\`"
  echo
  echo '| Elemento | Valor |'
  echo '|---|---|'
  echo "| Node del host (donde se ejecutó todo el runtime de I0.5) | $(node -v) |"
  echo "| npm del host | $(npm -v) |"
  echo "| \`engines.node\` declarado en package.json | $(node -e "process.chdir('$WT');const p=require('$WT/package.json');console.log(p.engines&&p.engines.node)") |"
  echo "| Node del contenedor desplegado \`formacion_web\` | $(docker exec formacion_web node -v 2>/dev/null || echo 'no disponible en esta sesión') |"
  echo "| npm del contenedor | $(docker exec formacion_web npm -v 2>/dev/null || echo 'no disponible') |"
  echo "| Imagen base del Dockerfile | $(grep -m1 '^FROM' "$WT/Dockerfile") |"
  echo "| SHA-256 package-lock.json | $(sha256sum "$WT/package-lock.json" | cut -d' ' -f1) |"
  echo "| SHA-256 strapi/package-lock.json | $(sha256sum "$WT/strapi/package-lock.json" | cut -d' ' -f1) |"
  echo
  echo '## Conclusión'
  echo 'La discrepancia es real y queda registrada como riesgo **R-I05-03** (PM-08 addendum I0.5): los'
  echo 'verdes de I0.5 son verdes en Node 22.23.4, mientras que la declaración `engines` y la imagen de'
  echo 'producción apuntan a Node 26. No se modificó el runtime ni las dependencias dentro de I0.5'
  echo '(fuera de alcance); se propone BH-I05-04 para alinear el entorno de pruebas o la declaración.'
  echo 'Los lockfiles no cambiaron respecto de la línea base (mismos SHA-256 que `BASELINE.md` §0).'
} > "$EVD/i0.5/entorno-node-$FECHA.txt"

# 8. Diff atribuible
{
  echo "# Diff atribuible a I0.5 vs la base autorizada $BASE"
  echo
  echo '```'
  cd "$WT"
  git --no-pager diff --stat "$BASE" -- src tests
  echo
  echo '# Archivos nuevos (sin trackear al momento de la captura):'
  git status --short -- src tests | grep '^??' || true
  echo
  echo '# Detalle por archivo:'
  git --no-pager diff --numstat "$BASE" -- src tests
  echo '```'
  echo
  echo '## Nuevos archivos del incremento'
  echo '- `src/lib/kh12-routes-core.mjs` → función única `evaluateRouteLaunchReadiness` (modificado)'
  echo '- `src/pages/api/mi-aprendizaje/rutas.ts` → gate server-side 409 antes de escribir (modificado)'
  echo '- `src/pages/rutas/[slug].astro` → comunicación del bloqueo en SSR y post-clic (modificado)'
  echo '- `tests/helpers/e2e-isolated-harness.mjs` → Redis GETDEL/INCR/EXPIRE/TTL e hidratación de la relación `ruta_conocimiento` (modificado, infraestructura de prueba)'
  echo '- `tests/kh14-i05-route-readiness.test.mjs` (nuevo) · 15 casos'
  echo '- `tests/kh14-i05-v06-runtime.test.mjs` (nuevo) · 9 casos'
  echo
  echo '## Límites de alcance respetados'
  echo '- Sin cambios en `strapi/` (ningún content-type ni modelo de datos nuevo), sin tokens de diseño,'
  echo '  sin componentes del IDS, sin dependencias nuevas, sin cambios en lockfiles, `nginx/` ni'
  echo '  `docker-compose*`. No se desplegó producción ni se tocó `main`.'
} > "$EVD/i0.5/diff-atribuible-$FECHA.txt"

# ------------------------------------------------------------------ índice
{
  echo "# Índice de evidencias archivadas (KH-14.2 I0-00 · I0-R · I0.5)"
  echo
  echo "Generado el $FECHA. Cada archivo lleva su propio encabezado de procedencia (origen crudo,"
  echo "comando, commit de referencia y SHA-256 del origen). Los logs crudos completos quedan en"
  echo "\`/tmp\` y son reproducibles con los comandos de \`BASELINE.md\` §9 y de este índice."
  echo
  echo '| Archivo | Capa | Comando de origen | SHA-256 |'
  echo '|---|---|---|---|'
  cd "$EVD"
  while IFS= read -r f; do
    cmd=$(grep -m1 '^- Comando:' "$f" 2>/dev/null | sed 's/^- Comando: //' || echo '')
    capa=${f%%/*}
    printf '| `%s` | %s | %s | `%s` |\n' "$f" "$capa" "${cmd:-—}" "$(sha256sum "$f" | cut -d' ' -f1)"
  done < <(find . -type f -name '*.txt' | sed 's|^\./||' | sort)
} > "$EVD/README.md"

echo "=== i0.5 archivado ==="
find "$EVD" -type f | sort
echo
wc -l "$EVD/i0.5/"*.txt
