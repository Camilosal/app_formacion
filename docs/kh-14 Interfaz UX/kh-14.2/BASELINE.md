# BASELINE.md — I0-00 KH-14.2 (línea base técnica, funcional, visual y de rendimiento)

**Iwagé Conocimiento · 2026-12-07 · Autorización expresa del promotor (AUT-I0-14.2, entorno aislado, sin modificación de producción)**

- Commit exacto de trabajo: `ce872ee3be071393f94f407091f963aee7e9233a` (contiene el cierre I0.2 de KH-14.1 y la documentación normalizada de `81999ca`).
- Aislamiento: worktree detached `git worktree add --detach .kh142-wt ce872ee` (fuera del árbol principal; no se alteró la rama de trabajo).
- Referencias: PM-06 §Línea base I0; precede y amplía `../I0-00-BASELINE.md` (ejecutado en `119a9e1`).

## 0. Estado del entorno al fijar el candidato

| Elemento | Valor |
|---|---|
| HEAD al iniciar | `ce872ee` = `origin/main` |
| Commits desde `81999ca` (fuente del paquete PM) | `119a9e1` (docs KH-13) y `ce872ee` (cierre KH-14.1). Solo documentación; sin cambios de código ni lockfiles |
| Commits desde `6d4c6f8` (auditoría estática original) | 8 archivos tocados en `src/ tests/ scripts/`: gate KH-13 (`staging.sh`, `verify-kh13-staging.mjs`), endpoint `operacion/editorial/articulos/[clave]/revisiones.ts`, `kh13-verify-gate.test.mjs` y scripts kh11-staging. **Ninguna ruta UX del portal cambió** → hallazgos estáticos de KH-14.1 siguen vigentes |
| Cambios concurrentes KH-13 al fijar el candidato | Al iniciar la sesión había dos archivos sucios sin comitear (`docker-compose.staging.yml` +flag KH13_EDITORIAL_PUBLIC_ENABLED explícito, `scripts/kh11-staging/README.md`). **Durante esta línea base la sesión KH-13 los comiteó**: `2f22827` (compose + runbook), `777e8d7` y `2911ac2` (docs del runbook). Ninguno toca `src/`, `tests/` ni lockfiles → el baseline en `ce872ee` sigue válido; el árbol principal quedó 3 commits adelante, sin mezcla con los artefactos de este ciclo (PMR-01 observado en vivo) |
| Node | v22.23.4 (package.json declara `engines.node >=26.0.0`; discrepancia preexistente documentada en I0.2) |
| npm | 10.9.9 |
| `package-lock.json` SHA-256 | `7855f86dbe1205058b442686be4de8d6fb3f6da7c7622f5ba266aa4fc04048bd` (idéntico a I0.2 → sin deriva de dependencias) |
| `strapi/package-lock.json` SHA-256 | `4982f16583d3cd51f227308b17fee675358ae3b793bbd48e89667aae91b70a52` (idéntico) |
| Contenedores de servicio usados (solo lectura GET) | `formacion_strapi` (127.0.0.1:1341) como fuente de contenido; `redis_app` (sesiones efímeras del preview); `reservas_web` NO fue llamado con escrituras |
| Staging (`docker-compose.staging.yml`) | No levantado en esta sesión; contenedores `formacion_staging_*` ausentes |

## 1. Inventario real (PM-06: "no afirmar 90 suites exactas sin inventario")

| Concepto | Declarado en PM-01 | Real en `ce872ee` |
|---|---|---|
| Archivos `tests/*.test.mjs` | ~90 | **93** |
| Specs Playwright `tests/e2e/` | — | 10 specs + `helpers.ts` (3 proyectos: desktop 1440, tablet 768, mobile 360) |
| Componentes `src/components/**/*.astro` | 26 | **47** |
| Content-types Strapi (`strapi/src/api`) | 36 | **36** ✓ |
| Verificadores `scripts/verify-kh*.mjs` | — | **10** |
| Superficies S01–S17 | 17 | 17 rutas/estados identificados en REC-02 |

## 2. Comandos y destinos verificados ANTES de ejecutar (PM-06 / PMR-02)

| Comando | Destino real | Decisión |
|---|---|---|
| `npm run build` | Local (astro build + copy-katex) | Ejecutado |
| `npm test` = `node --test tests/*.test.mjs` | Local con mocks/fixtures; `e2e-integrations.test.mjs` requiere SMTP real + API Reservas (fallo esperado en aislamiento) | Ejecutado |
| `npx playwright test` | `E2E_BASE_URL` apuntado al preview local `:4499` (dist del worktree). Specs sin POST/fetch propios; login operador usa credenciales locales del proceso. **No se usó la cuenta de estudiante real ni tokens de sesión de usuarios** | Ejecutado (ver §4) |
| `node scripts/verify-kh*-staging.mjs` | Requieren contenedores de staging + env files; destino no disponible | **NOT_RUN** (no se lanzó glob contra producción — PM-06) |
| Wompi | Sandbox declarado en compose de staging; entorno no levantado | **NOT_RUN** |

Desviación registrada: el proceso preview local lee contenido de `formacion_strapi` (instancia activa en este host) solo mediante GET, y sus secretos se inyectaron desde el contenedor sin registrarlos en ningún artefacto. No hay entorno staging aislado operativo; para GI05 en adelante se recomienda levantar `docker-compose.staging.yml` y repetir el baseline contra datos de prueba.

## 3. Línea base técnica

| Check | Estado | Evidencia |
|---|---|---|
| Build Astro (`npm run build`) | **PASS** | exit 0, 22.7 s; `/tmp/kh142-build.log`; dist del worktree sirvió las 17 superficies |
| Lockfiles sin deriva vs I0.2 | **PASS** | SHA-256 idénticos (§0) |
| Worktree limpio atribuible | **PASS** | `git status` solo symlinks de node_modules; diff principal vs HEAD registrado (§0) |

## 4. Línea base funcional

### 4.1 Suite `node --test` (unitarias/integración/contrato)

**418 tests · 417 PASS · 1 FAIL** (2 m 27 s; `/tmp/kh142-test.log`). Reproduce exactamente el resultado de I0.2 en `119a9e1`; el fallo no es regresión:

| Test fallido | Causa | Clasificación |
|---|---|---|
| `tests/e2e-integrations.test.mjs` → "debe entregar el correo real de bienvenida al comprador" | Requiere SMTP real + API Reservas credenciales; no alcanzable en laboratorio aislado | **FAIL-entorno (preexistente)**; cubrible solo en staging con credenciales → pendiente de corrida en GI* |

Cobertura de contratos (V16): las suites kh12-routes*, portal-auth, downloads-acl, entregas-validation, evidencias-acl, kh13-*, kh11-*, hmac, private-storage **pasaron** → los contratos auth/ACL/pagos/rutas/editorial/evidencia están verdes en capa unitaria-contrato.

### 4.2 Suite Playwright (navegador, 3 viewports, preview local)

**120 corridas · 85 PASS · 13 FAIL · 22 SKIP** (6.0 m; `/tmp/kh142-playwright.log`). Fallos deterministas (mismo fallo en los 3 viewports): 5 defectos distintos:

| ID defecto | Spec | Síntoma | Severidad propuesta | Disposición |
|---|---|---|---|---|
| D-01 | `explorar-filters.spec.ts:72` | 1 tarjeta fuera de grupo de categoría (35 vs 34): hay un recurso cuyo estado no cae en ningún grupo del catálogo vivo (lectura GET de 2026-12-07) | P3 | Aceptar en baseline; fixture de datos en GI2 (EP-05) |
| D-02 | `ficha-verificacion.spec.ts:48` | El texto "v1.0.0" titular una tarjeta fuera de las de versiones/procedencia en `/p/cafe-cata-calibracion-taza` (SLUG fijo de la spec; confirmado en la página viva) | P3 | Deriva del contenido de esa ficha; refrescar dato o relajar aserción en el incremento de saneamiento |
| D-03 | `ficha-verificacion.spec.ts:75` | Tarjeta con encabezado vacío y sin icono de línea en esa misma ficha viva | P3 | Igual D-02 |
| D-04 | `ficha-verificacion.spec.ts:129` (solo desktop) | `main .ui-button-ghost` ya no existe en la ficha (0 ocurrencias en producción): el selector quedó obsoleto tras el cambio deliberado de compartir a botón simple (la spec hermana `ficha-compartir` pasa) | P3 | Decidir intención (UI nueva manda) y actualizar la spec; no es un defecto de producto |
| D-05 | `operations-flows.spec.ts:40` | axe: `/operacion/recursos` viola `aria-allowed-attr`, `aria-required-children` | **P2 (a11y real en UI operativa)** | Ingresar como deuda en EP-14; gate GI* lo exige verde antes de tocar operacion |

22 SKIP: flujos de estudiante (requieren `E2E_STORAGE_STATE` con sesión de cuenta de prueba — no existe) y hero-contrast en tablet/móvil (condicionado por spec). **NOT_RUN efectivo**: V06 runtime, V08/V09 con sesión, V13, V15, V17/V18 parciales pedagógicas en runtime autenticado.

## 5. Línea base visual (17 superficies × 4 anchos cuando accesibles)

Evidencia: `baseline-capturas.json` (sha256 `be99532525445e25…`, vuelto a verificar tras el traslado) + 45 PNG en `capturas/` (21 MB). Desde el 2026-12-10 residen en
`/home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-2/evidencia/` (antes `.tmp-kh14-2/`, que era scratch ignorado); no se versionan por peso y por contener datos de producción. Ver `_archivo-evidencia/INDICE.txt`.

| Superficie | 320 | 390 | 768 | 1280 | Nota |
|---|---|---|---|---|---|
| S01 `/` | PASS | PASS | PASS | PASS | |
| S02 `/explorar` | PASS | PASS | PASS | PASS | |
| S03 `/rutas` | PASS | PASS | PASS | PASS | |
| S04 `/p/meli-trazabilidad-cosecha-miel` | PASS | PASS | PASS | PASS | slug resuelto desde catálogo |
| S05 `/rutas/implementar-mi-meliponario` | PASS | PASS | PASS | PASS | re-corrida tras bug de placeholder del script |
| S06 `/aula/*` | BLOQUEO | — | — | — | GET sin sesión → redirect 200 a `/explorar` (el aula gatea por redirección, no por 401) |
| S07 `/mi-aprendizaje/proyectos` | BLOQUEO | — | — | — | 302 → SSO `reservas.iwage.co/mi-cuenta/login?volver=…` |
| S08 evidencia/bitácora | NA | NA | NA | NA | integrada en aula + API; sin ruta propia |
| S09 `/mi-aprendizaje/acompanamiento` | BLOQUEO | — | — | — | 302 → SSO con `volver` correcto |
| S10 `/comunidad` | PASS | PASS | PASS | PASS | |
| S11 `/portafolio` | PASS | PASS | PASS | PASS | |
| S12 `/auth/login` | PASS | PASS | PASS | PASS | landing SSO sin auto-redirect |
| S13 checkout (diálogo) | NA | NA | NA | NA | requiere sesión + carrito; sin cuenta de prueba |
| S14 `/mi-aprendizaje` | BLOQUEO | — | — | — | 302 → SSO |
| S15 `/operacion/login` | PASS | PASS | PASS | PASS | página pública de acceso operador; interior = autenticado (cubierto por suite §4.2) |
| S16 estado transversal (`/404`) | PASS | PASS | PASS | PASS | 42 KB, página de no-encontrado consistente |
| S17 `/mi-aprendizaje/licencias` | BLOQUEO | — | — | — | 302 → SSO |

Estados autenticados de estudiante (S06–S07–S09/S13/S14/S17 interior): **NOT_RUN** — PM-06 los exige "con cuenta de prueba"; se crea en GI05/I3. Los gates de sesión funcionan (no hay fuga de superficie autenticada).

## 6. Rendimiento (laboratorio; sin telemetría de campo autorizada)

Perfil: Chrome local (google-chrome), sin throttling de red, servidor SSR en el mismo host, mediana de 3 corridas, dispersión = max−min. **p75 de campo = NA** (no hay CWV de campo autorizados; Swetrix no cubre este portal).

| Superficie | Ancho | LCP mediana | DCL | TTFB | KB transferidos (mediana) | Dispersión LCP |
|---|---|---|---|---|---|---|
| S01 | 390 | 2304 ms | 2026 | 931 | 243 | 1300 |
| S01 | 1280 | 1584 ms | 1230 | 683 | 292 | 316 |
| S02 | 390 | 1252 ms | 1405 | 613 | 328 | 180 |
| S02 | 1280 | 1512 ms | 1583 | 759 | 568 | 292 |
| S03 | 390 | 752 ms | 427 | 147 | 262 | 220 |
| S04 | 390 | 3004 ms | 2435 | 1464 | 449 | 1944 |
| S10 | 390 | 956 ms | 794 | 433 | 70 | 44 |
| S11 | 390 | 740 ms | 458 | 90 | 90 | 116 |
| S12 | 390 | 680 ms | 366 | 42 | 73 | 216 |

Lecturas honestas: (1) fichas e inicio superan 2.5 s de LCP **en laboratorio local** — el coste dominante es TTFB SSR contra Strapi sin caché (calentamiento); en campo con nginx+CDN puede diferir, y la ausencia de campo se registra, no se infiere. (2) Presupuesto PM-06 "no empeorar vs baseline": estos valores quedan como referencia base para EP-14. (3) Pesos totales modestos (70–570 KB).

## 7. Accesibilidad (laboratorio axe + suite e2e)

| Superficie | Violaciones axe | Detalle |
|---|---|---|
| S01, S02, S03, S04, S10, S11, S12, S15, S16 | **0** | spot-check S01: 35 reglas passed — resultado creíble |
| S05 `/rutas/implementar-mi-meliponario` | 1 | `label-content-name-mismatch:serious` (D-06, P2, a11y) |
| `/operacion/recursos` (autenticado) | 2 tipos | `aria-allowed-attr`, `aria-required-children` (D-05, P2) |

WCAG 2.2 AA **no se declara cumplido**: falta auditoría manual con teclado/lector de pantalla (V10) y estados autenticados. Estos datos son complemento automatizado, conforme a PM-06.

## 8. Resumen PASS / FAIL / NOT_RUN / NA por capa PM-06

| Capa | PASS | FAIL | NOT_RUN | NA |
|---|---|---|---|---|
| Técnica (build, lockfiles, aislamiento) | 3 | 0 | 0 | 0 |
| Funcional unitaria/contrato (418) | 417 | 1 (entorno externo, preexistente) | 0 | 0 |
| Funcional navegador (120) | 85 | 13 (5 defectos D-01…D-05) | 22 skips (cuenta de prueba) | 0 |
| Verificadores staging `verify-kh*` + Wompi | 0 | 0 | 11+flujos de pago | 0 |
| Visual (17 superficies) | 10 superficies × 4 anchos | 0 | 5 superficies autenticadas | 2 (S08, S13) |
| Rendimiento | 18 mediciones laboratorio | 0 | campo p75 | NA sin telemetría |
| a11y automatizada | 9 superficies limpias | 2 superf. con violaciones (D-05, D-06) | auditoría manual WCAG | — |

Ningún PASS se declaró por ausencia de ejecución (PM-00 condiciones).

## 9. Reproducibilidad

```bash
git worktree add --detach .kh142-wt ce872ee
cd .kh142-wt && ln -s ../node_modules node_modules
npm run build && npm test                     # logs: kh142-build.log / kh142-test.log
# Los dos auxiliares se archivaron con el resto de la evidencia (2026-12-10):
# estan en /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-2/. Copielos a la ruta relativa
# que esperan, o ejecutelos desde el archivo: capture-baseline.mjs recrea .tmp-kh14-2/evidencia/
# (ruta absoluta embebida en el script), pero run-preview-4499.sh exige el worktree .kh142-wt.
bash /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-2/run-preview-4499.sh &   # preview del dist del worktree
E2E_BASE_URL=http://127.0.0.1:4499 PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/google-chrome npx playwright test
node /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-2/capture-baseline.mjs    # capturas + rendimiento + axe
```

## 10. Decisión de aceptación

El promotor firma en PM-00: AUT-I0-14.2 ejecutada conforme; fallos existentes clasificados (D-01…D-06, 1 test de entorno); datos no consultados listados (staging, Wompi, sesiones de estudiante, campo p75); excepciones con responsable y franja. **Propuesta: BASELINE.md ACEPTADO como condición de evidencia del PASS de G014-1** (formalizando el cierre documental de `ce872ee`).

> **Addendum 2026-12-07 (post-registro, no reescribe lo anterior):** el incremento **I0-R Saneamiento** (opción A autorizada por el promotor) resolvió D-01…D-06 con causa raíz verificada: D-05/D-06 eran defectos reales de a11y (fix en `src/`), D-01…D-04 aserciones obsoletas frente al diseño vigente (fix en specs). En particular D-06 se precisó: el nodo violador era el botón "Ver detalle del paso N" (glifo ⓘ como texto visible), no el campo "nombre" del checkout. Suite tras I0-R: 98 PASS / 0 FAIL / 22 SKIP; contratos 418/418. Detalle en `ACTA-I0-R.md`.
>
> **Addendum 2 — reclasificación del "FAIL-entorno" de `e2e-integrations.test.mjs` (D-07, 2026-12-07):** la causa consignada arriba ("requiere SMTP real + API Reservas") es **incorrecta**: la suite corre contra un harness totalmente aislado que simula Strapi, Redis, Qdrant y SMTP (`tests/helpers/e2e-isolated-harness.mjs`). La causa raíz verificada es una **carrera de tiempo bajo carga**: `createMagicLinkToken` lanza si el Redis en memoria aún no conecta (política de 5 reintentos de `src/lib/redis.ts`), el handler del correo degrada a `console.warn` devolviendo 200, y la spec espera el mensaje con un `setTimeout` fijo de 150 ms. Clasificación correcta: **test flaky bajo concurrencia (D-07)**, no dependencia de entorno. Evidencia actual: 3/3 corridas aisladas PASS y `npm test` completo **422/422 PASS / 0 FAIL** (422: KH-13 sumó 4 contratos tras el baseline) (`/tmp/kh14r-e2e-ind-*.log`, `/tmp/kh14r-nptest-full2.log`); el fallo de I0.2/baseline no se reproduce en host ocioso. Endurecimiento **autorizado por el promotor y aplicado (D-07)**: la espera fija de 150 ms se reemplazó por sondeo a condición con deadline de 5 s, la ventana del chequeo negativo de idempotencia pasó de 80 a 500 ms, y el harness expone `serverLogs` (stdout+stderr del proceso SSR) para que el degradado silencioso del correo falle con la causa real visible en vez de "falta el correo". Verificación: 3/3 corridas aisladas PASS y **2×422/422 PASS** en `npm test` completo bajo concurrencia (`/tmp/kh14r-d07-*.log`). La inyección de Redis muerto confirma además que ese escenario muere antes, en el `before()` (login 500), modo distinto y ya cubierto por su propia aserción.
