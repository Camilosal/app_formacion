# PM-11 — Registro de ejecución (capa fechada)

**Iwagé Conocimiento · 2026-12-07.** Registro del estado real de ejecución de las historias y de los prerequisitos autorizados. No reescribe el paquete v0.1.0: conforme a **AJ-08** (ACTA-I0, aceptado por el promotor), `PM-03-Backlog.csv` conserva la columna `estado` como propuesta y el estado de ejecución vive aquí y en las actas fechadas.

Cada fila cita commit, evidencia y limitación. Ninguna historia se marca como ejecutada sin evidencia archivada en `evidencias/`.

## 1. Historias de la franja I0 y del incremento I0.5

| Historia | Estado | Fecha | Base / rama | Evidencia | Limitación registrada |
|---|---|---|---|---|---|
| HU-00-01 Congelar línea base y aislar KH-13 | **Ejecutada — aceptada por el promotor** | 2026-12-07 | `ce872ee` (worktree detached `.kh142-wt`) | `BASELINE.md` §0 y §3; `evidencias/i0-00/` | El árbol principal avanzó después con trabajo KH-13; el baseline queda fijado a `ce872ee` y su validez se reafirmó en `ff20fec` |
| HU-00-02 Baseline de contratos y compilación | **Ejecutada — aceptada** | 2026-12-07 | `ce872ee` | `evidencias/i0-00/contratos-2026-12-07.txt` (418 tests · 417 PASS · 1 FAIL) y `build-2026-12-07.txt` | El FAIL único se reclasificó como **D-07** (test frágil bajo concurrencia, no dependencia de entorno) y quedó endurecido en `ff20fec` |
| HU-00-03 Baseline de interfaces y métricas | **Ejecutada — aceptada con cobertura parcial** | 2026-12-07 | `ce872ee` | `evidencias/i0-00/playwright-2026-12-07.txt` (85 PASS / 13 FAIL / 22 SKIP) y `skips-cuenta-estudiante-2026-12-07.txt` | 5 superficies autenticadas y V06 runtime quedaban **NOT_RUN**; V06 se cubre en I0.5 (§3, P3). Las 22 SKIP de navegador persisten → BH-I05-01 |
| I0-R Saneamiento D-01…D-07 | **Ejecutado — aceptado** («los ajustes D-01 a D-07 publicados hasta el commit `ff20fec`») | 2026-12-07 | base `2e2286c`, rama `kh14.2-i0r`, merge → `ff20fec` | `ACTA-I0-R.md`; `evidencias/i0-r/` (98 PASS / 0 FAIL / 22 SKIP; 422/422 contratos; D-07 x3 aisladas + inyección Redis muerto) | Los 22 SKIP siguen por falta de pila de staging con cuenta de prueba, no por regresión |
| HU-01-01 Contrato único de viabilidad de inicio | **Ejecutada — pendiente de aceptación** | 2026-12-07 | `ff20fec` → rama `kh14.2-i05` | `src/lib/kh12-routes-core.mjs` (`evaluateRouteLaunchReadiness`); `tests/kh14-i05-route-readiness.test.mjs` (7 unidades de la regla + 3 guardas anti-rollback, 15/15); `evidencias/i0.5/hu01-hu02-unidades-2026-12-07.txt` | Regla única: UI y API consumen la misma función; no se duplica la evaluación editorial existente |
| HU-01-02 Gate server-side antes de crear proyecto | **Ejecutada — pendiente de aceptación** | 2026-12-07 | idem | `src/pages/api/mi-aprendizaje/rutas.ts` (409 `ped01_readiness_required` previo a cualquier escritura); 5 pruebas de endpoint (401 antes que 409, negativa, idempotencia, carrera, no re-gate) + runtime 9/9; `evidencias/i0.5/v06-runtime-2026-12-07.txt` | Atomicidad total entre instancias difiere: requiere restricción única en Strapi → R-I05-02 / BH-I05-02 |
| HU-01-03 Interfaz mínima de bloqueo y alternativas | **Ejecutada — pendiente de aceptación** | 2026-12-07 | idem | `src/pages/rutas/[slug].astro` (panel `role="alert"` con motivos y alternativas, botón deshabilitado con `aria-describedby`, `aria-live` en el aviso; y el 409 post-render deja la acción inhabilitada con foco en el aviso). Navegador + axe 4 anchos en `evidencias/i0.5/hu03-navegador-axe-2026-12-07.txt` (0 violaciones) | Solo se comunicó el bloqueo: sin tokens, sin componentes IDS, sin nuevos estados visuales |

## 2. Documentación del incremento I0-R (req. 2 de la autorización)

- **Qué fue:** saneamiento acotado a D-01…D-07 del `BASELINE.md`, con causa raíz verificada por defecto (`ACTA-I0-R.md` §1).
- **Producto tocado:** 2 cambios mínimos de a11y (`role="tab"` en el tablist de filtros; SVG `aria-hidden` en lugar del glifo ⓘ). El resto son specs de prueba y el endurecimiento D-07 del harness.
- **Resultado de suite tras I0-R:** navegador 98 PASS / 0 FAIL / 22 SKIP; contratos 418/418 y luego 422/422 (KH-13 sumó 4 contratos); axe 0 violaciones en `/operacion/recursos` y en S05.
- **Reclasificación formal (D-07):** el «FAIL-entorno» de `e2e-integrations.test.mjs` consignado en `BASELINE.md` §4.1 era incorrecto; la suite corre contra un harness que simula Strapi, Redis, Qdrant y SMTP. Causa raíz real: lectura con espera fija bajo concurrencia + degradado silencioso del correo. Endurecido en `ff20fec`.
- **Límite respetado:** I0-R no tocó `strapi/`, lockfiles, `nginx/`, `docker-compose*` ni desplegó producción.

## 3. Prerequisitos P1…P6 de la autorización I0.5

| # | Mandato del promotor | Resultado | Evidencia |
|---|---|---|---|
| P1 | Fijar el commit exacto de intervención y aislar KH-13 | Base fijada en **`ff20fecae4aaff4ebbe46b617a3501e28f16a2ab`**; trabajo en worktree `.kh1405-wt`, rama `kh14.2-i05`. La concurrencia KH-13 quedó fuera: sus commits posteriores (`d765e17…`, 7 sin publicar al iniciar; **11 ya publicados en `origin/main` = `c5926c9`** al momento del push, más 3 aún locales) tocan solo `docs/kh-13/` y `tests/kh13-evidence-table.test.mjs`, con intersección **vacía** respecto del diff de I0.5; `git merge-base origin/main kh14.2-i05` = `ff20fec`. El archivo sucio `scripts/kh11-staging/README.md` no fue tocado ni commiteado por esta sesión | `git log --oneline ff20fec..main`, `git diff --name-only`, addendum de traslape en `evidencias/i0.5/diff-atribuible-2026-12-07.txt`, §1 de ACTA-I0.5 |
| P2 | Actualizar el registro HU-00-01…HU-00-03 y documentar I0-R | Este documento (§1 y §2) + puntero en `README.md` + actas `ACTA-I0-KH14-2.md` / `ACTA-I0-R.md` / `ACTA-I0.5.md` | `PM-11-Registro-Ejecucion.md`, `ACTA-I0.5.md` |
| P3 | Entorno de **staging aislado** con datos de prueba y **cuenta de estudiante** | Entorno aislado operativo: servidor SSR real (`dist/server/entry.mjs` del worktree) contra mocks de Strapi, Redis, SMTP y Qdrant, con 3 rutas de prueba sembradas (viable, bloqueada por estado, bloqueada por disponibilidad) y **cuenta de estudiante real** creada por magic link (correo capturado en SMTP simulado → token consumido → cookie `formacion_session`). 9/9 pruebas runtime PASS | `tests/kh14-i05-v06-runtime.test.mjs`, `evidencias/i0.5/v06-runtime-2026-12-07.txt` |
| P4 | Verificar la discrepancia Node ejecutada vs declarada | **Confirmada.** Host: Node `v22.23.4`, npm `10.9.9`. Declarado en `package.json`: `engines.node >=26.0.0`. Contenedor desplegado (`formacion_web`): Node `v26.14.0`, npm `11.21.3`; `Dockerfile` usa `node:26-alpine` en build y producción. Todo el runtime de I0.5 se ejecutó en el host con Node 22 | `evidencias/i0.5/entorno-node-2026-12-07.txt`; riesgo **R-I05-03** en PM-08 |
| P5 | Archivar las evidencias necesarias de la línea base | `evidencias/i0-00/` (build, contratos, navegador, listado de los 22 SKIP), `evidencias/i0-r/` (playwright, 422 contratos, corridas aisladas D-07, inyección Redis muerto) y `evidencias/i0.5/` (unidades, runtime V06, contratos ADR-010, regresión x4, navegador+axe, guardas anti-rollback, entorno Node, diff, playwright). Índice con SHA-256 y comando de origen en `evidencias/README.md`. Los scripts que produjeron la capa de navegador y el archivado quedaron versionados en `evidencias/i0.5/scripts/` (`a11y-i05.mjs`, `diag-race-i05.mjs`, `gen-evidencias-i05.sh`); el lanzador del preview no se versiona porque lee variables vivas del contenedor de producción | `evidencias/`, `evidencias/i0.5/scripts/README.md` |
| P6 | Registrar el riesgo residual del correo de bienvenida sin Redis | Registrado como **R-I05-01** en PM-08 (addendum I0.5), **sin ampliar el alcance**: no se implementó cola de reintento ni persistencia del despacho | `PM-08-Riesgos-Decisiones.md` addendum |

**Límite honesto de P3:** las 22 SKIP de la suite Playwright de navegador siguen **NOT_RUN**. Desbloquearlas exige sesión de estudiante contra la pila `docker-compose.staging.yml` con datos de prueba; hacerlo contra `formacion_strapi` (instancia viva de este host) escribiría datos de producción, lo que la autorización no cubre. Queda como **BH-I05-01** con responsable y franja. El requisito bloqueante de GI05 (V06 runtime con cuenta de estudiante) sí está cubierto por el entorno aislado del harness.

## 4. Delta de backlog propuesto (no se editó el CSV v0.1.0)

| ID | Propuesta | Origen | Franja sugerida | Rol |
|---|---|---|---|---|
| BH-I05-01 | Levantar la pila `docker-compose.staging.yml` con datos congelados y cuenta de estudiante; reejecutar los 22 SKIP y los verificadores `verify-kh*` + Wompi sandbox | AJ-09a/b, límite de P3 | GI2 | QA + Operación |
| BH-I05-02 | Restricción única `(subject_key, ruta_conocimiento)` en `proyectos-usuario` para cerrar la ventana de carrera entre instancias del gate | Riesgo R-I05-02; requiere decisión de modelo de datos **no autorizada en I0.5** | I1 o franja propia | Dominio + Técnica |
| BH-I05-03 | Endurecer `e2e-portal-ux-playwright.test.mjs:210`: leer el aviso de portapapeles con sondeo a condición en lugar de lectura inmediata tras handler `async` | **D-08 (R-I05-04)** observado en la 2.ª regresión de I0.5 (443/444; 2/2 PASS aislado). Misma clase que D-07 | I1 | QA |
| BH-I05-04 | Alinear el runtime de pruebas con `engines` (Node >=26) o ajustar la declaración | P4 / R-I05-03 | I1 | Operación + Técnica |
| BH-I05-05 | Decidir política de reintento/persistencia del correo de bienvenida bajo indisponibilidad de Redis | P6 / R-I05-01 | Por definir | Dominio + Operación |

## 5. Gate y publicación

- **GI05:** propuesta **PASS con limitaciones** en `ACTA-I0.5.md` §9. Requiere firma del promotor (Técnica + QA + promotor, PM-09).
- **Publicación:** empujado a la rama `kh14.2-i05` (`origin`) en commits sobre la base autorizada: `5c080e3` código+pruebas, `2367390` documento+evidencias, `e71f5cb` precisión de publicación, `3d51239` scripts de evidencia y este ajuste. **No** se fusionó ni empujó `main`: al publicar tenía 3 commits de KH-13 sin emitir (`43a3b53`, `0678b7a`, `a81a3da`) y la sesión concurrente lo dejó en **5** (`a124e66`, `1675439`) mientras se ejecutaba este incremento; empujarlos publicaría trabajo ajeno al ciclo. `origin/main` avanzó a `c5926c9` durante la ejecución, sin traslape de archivos con este diff (§3, P1); integrar queda a decisión del promotor. Ver ACTA-I0.5 §8.
- **Producción:** no desplegada ni tocada.
