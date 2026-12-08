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

| ID | Propuesta | Origen | Franja sugerida | Rol | Estado tras I0.6 |
|---|---|---|---|---|---|
| BH-I05-01 | Levantar la pila `docker-compose.staging.yml` con datos congelados y cuenta de estudiante; reejecutar los 22 SKIP y los verificadores `verify-kh*` + Wompi sandbox | AJ-09a/b, límite de P3 | GI2 | QA + Operación | **Parcial**: las 3 SKIP que eran deuda real corrieron en el laboratorio kh11-staging (§6, P5); los verificadores siguen sin prerequisitos → BH-I06-01. Corrección factual: 19 de las 22 eran saltos por viewport ya verdes en otro proyecto |
| BH-I05-02 | Restricción única `(subject_key, ruta_conocimiento)` en `proyectos-usuario` para cerrar la ventana de carrera entre instancias del gate | Riesgo R-I05-02; requiere decisión de modelo de datos **no autorizada en I0.5** | I1 o franja propia | Dominio + Técnica | **Cerrada con aprobación expresa** («A + B aplicada ahora»): código derivado + índice único parcial aplicado en producción y validado en laboratorio (§6, P6). Aprovisionamiento en entornos nuevos queda en BH-I06-02 |
| BH-I05-03 | Endurecer `e2e-portal-ux-playwright.test.mjs:210`: leer el aviso de portapapeles con sondeo a condición en lugar de lectura inmediata tras handler `async` | **D-08 (R-I05-04)** observado en la 2.ª regresión de I0.5 (443/444; 2/2 PASS aislado). Misma clase que D-07 | I1 | QA | **Cerrada** en `4b84d63` con sonda determinista que prueba que el verde puede fallar (§6, P3) |
| BH-I05-04 | Alinear el runtime de pruebas con `engines` (Node >=26) o ajustar la declaración | P4 / R-I05-03 | I1 | Operación + Técnica | **Cerrada** vía `scripts/test-node26.sh`: la regresión corre en Node 26 sin tocar el runtime del anfitrión (§6, P2) |
| BH-I05-05 | Decidir política de reintento/persistencia del correo de bienvenida bajo indisponibilidad de Redis | P6 / R-I05-01 | Por definir | Dominio + Operación | **Sigue abierta y bloqueante de lanzamiento comercial.** I0.6 no la tocó: la autorización ordena mantenerla como pendiente obligatorio |
| BH-I06-01 | Aprovisionar en el laboratorio kh11-staging los prerequisitos que exigen los verificadores `verify-kh*` (`STAGING_STRAPI_TOKEN`, `OPERATOR_USERS`, sink n8n) o declarar que esos verificadores pertenecen al ciclo de staging real | §6, P5 — medido, no supuesto: 18 ✓ / 33 ✘ por tiempo de espera y `401` en `loginOperator` | I1 o despliegue de staging | Operación + QA | **Abierta.** Crearla dentro de I0.6 habría sido un frente nuevo y con colisión sobre el laboratorio compartido con KH-13 |
| BH-I06-02 | Añadir `ux_proyectos_usuario_sujeto_ruta_activo` al bootstrap de Strapi (`strapi/src/index.ts`) para que un entorno reconstruido nazca con la garantía | Riesgo **R-I06-01**; es modificación del aprovisionamiento del modelo de datos | I1 | Dominio + Técnica | **Pendiente de aprobación del promotor** — no aplicada, por mandato de la autorización (§6, P6) |

## 5. Gate y publicación

- **GI05:** propuesta **PASS con limitaciones** en `ACTA-I0.5.md` §9. Requiere firma del promotor (Técnica + QA + promotor, PM-09).
- **Publicación:** empujado a la rama `kh14.2-i05` (`origin`) en commits sobre la base autorizada: `5c080e3` código+pruebas, `2367390` documento+evidencias, `e71f5cb` precisión de publicación, `3d51239` scripts de evidencia y este ajuste. **No** se fusionó ni empujó `main`: al publicar tenía 3 commits de KH-13 sin emitir (`43a3b53`, `0678b7a`, `a81a3da`) y la sesión concurrente lo dejó en **5** (`a124e66`, `1675439`) mientras se ejecutaba este incremento; empujarlos publicaría trabajo ajeno al ciclo. `origin/main` avanzó a `c5926c9` durante la ejecución, sin traslape de archivos con este diff (§3, P1); integrar queda a decisión del promotor. Ver ACTA-I0.5 §8.
- **Producción:** no desplegada ni tocada.

## 6. Prerequisitos P1…P7 de la autorización I0.6

I0.6 no abre historias nuevas: es estabilización. Cada fila enlaza su evidencia; nada se da por hecho sin medición.

| # | Mandato del promotor | Resultado | Evidencia |
|---|---|---|---|
| P1 | Integrar I0.5 de forma controlada preservando KH-13 | **Integrado en `main` local.** I0.5 por `69d4432` (`Merge branch 'kh14.2-i05'`); I0.6 por tres merges progresivos (`e3e0d46`, `c3955b7`, `ba64f42`) porque `scripts/kh11-staging/formacion.cjs` se monta `:ro` desde el checkout principal como `/runner.cjs` y el laboratorio necesita leer el seed corregido donde realmente se ejecuta. KH-13 intacto: `main` siguió avanzando solo por su ciclo (`a5e0822`, `ba96547`, `4844a9d`) y su `scripts/kh11-staging/README.md` sucio nunca se stagió ni commiteó aquí | `git log --graph`, §4 de `evidencias/i0.6/regresion-final-2026-12-07.txt` |
| P2 | Alinear el entorno de pruebas con Node 26 | **Cerrado** con `scripts/test-node26.sh`: contenedor fijo `node:26-alpine`, `--network none`, uid/gid del anfitrión, `NODE26_IMAGE` para correr contra la imagen que sí se despliega. Referencia de I0.6: **447 tests / 447 PASS / 0 FAIL / 0 SKIP / 0 CANCEL** dentro de `negocio-formacion_app:latest` (Node v26.14.0). El único skip bajo `node:26-alpine` (`recurso-showcase-media`, falta `pdftoppm`) está documentado con causa y remedio | `evidencias/i0.6/node26-regresion-2026-12-07.txt` |
| P3 | Corregir la inestabilidad D-08 | **Corregido** en `4b84d63` (espera a condición en lugar de lectura inmediata) y **demostrado** con sonda determinista: inyectar 600 ms a `navigator.clipboard.writeText` pone en rojo el código pre-fix (`actual: ''`) y deja en verde el post-fix sobre el mismo fixture. Cuatro corridas completas del anfitrión: 452/452, `# skipped 0` | `evidencias/i0.6/d08-sonda-2026-12-07.txt`, `regresion-final-…` §1 |
| P4 | Staging aislado + fixtures reproducibles + cuenta de estudiante | **Operativo** sobre la pila kh11-staging (`network_mode: none`, Postgres en tmpfs, puertos loopback 4338/4339/4348). El viaje del estudiante se siembra **dentro del arranque** (`seedStudentJourney`, idempotente con `findMany` + `status:'published'`), y `scripts/kh1406-lab-estudiante.mjs` solo escribe el estado de Playwright **después** de verificar `/mi-aprendizaje:200+retomar`. Dos defectos reales delatados por el entorno y corregidos en commits aparte (`60e3691`, `572d5d7`) | `evidencias/i0.6/staging-aislado-estudiante-2026-12-07.txt` |
| P5 | Ejecutar las 22 pruebas de navegador omitidas y los verificadores de staging aplicables | **Ejecutadas las 3 que eran deuda real** (flujo de estudiante del tablero) en desktop/tablet/móvil: **9 passed (29.6 s)**. Suite completa contra el `dist` de I0.6: **98 PASS / 0 FAIL / 22 SKIP**, idéntica al baseline aceptado. Verificadores `verify-kh*`: **NO APLICA** con causa medida por cada uno (sin `STAGING_STRAPI_TOKEN`, sin `OPERATOR_USERS` → `401`, sin sink n8n, `verify-kh13` exige `STAGING_APP_CONTAINER` declarado y pertenece al gate de KH-13). Corrección factual: 19 de las 22 eran saltos por viewport ya verdes en otro proyecto | `evidencias/i0.6/skips-y-verificadores-2026-12-07.txt` |
| P6 | Resolver la duplicación de proyectos entre instancias, verificando antes datos, unicidad, migración y rollback | **Resuelto sobre las bases existentes** con la aprobación expresa «A + B aplicada ahora»: `deriveRouteProjectCode` (clave determinista) + endpoint idempotente + índice único parcial `ux_proyectos_usuario_sujeto_ruta_activo` aplicado en producción. Datos previos: `proyectos_usuario` **vacía** (0 filas, 0 duplicados). Controles: dry-run con `ROLLBACK`, positivo, negativo real (`duplicate key …`), no-idempotencia deliberada, rollback = quitar la restricción, y todo repetido contra esquema recién sincronizado por Strapi en el laboratorio. Deriva medida y reparada: `proyectos_usuario_id_seq` 19→23→**19** | `evidencias/i0.6/unicidad-proyecto-ruta-2026-12-07.txt`, `scripts/kh1406-unicidad-proyecto-ruta.sql` |
| P7 | Regresión completa y protección de viabilidad de rutas intacta | **Medida sobre el árbol final**: contenedor 447/447, anfitrión 452/452 ×4 (más una 5.ª corrida con este cierre documental ya en el árbol, exit 0), navegador 98/0/22, y las puertas una por una — `kh14-i05-route-readiness` **15/15**, `kh14-i05-v06-runtime` **9/9**, `kh14-i06-project-uniqueness` **4/4**. Diff propio de I0.6: 12 archivos, +731/−42, con dos archivos de código servido (por eso exigir `npm run build` antes de la corrida) | `evidencias/i0.6/regresion-final-2026-12-07.txt` |

**Diferencia de criterio con I0.5, registrada:** I0.5 decidió no versionar el lanzador del preview
porque lee variables vivas del contenedor de producción (§3, P5). I0.6 sí lo versiona
(`evidencias/i0.6/scripts/run-preview-4502.sh`): el archivo no contiene credenciales —las lee en tiempo
de ejecución— y sin él la corrida de navegador no es reproducible desde la rama. El coste conocido es
que apunta a rutas de este host.

**Lo que I0.6 deja abierto, dicho sin adornos:**

1. **R-I06-01 / BH-I06-02** — el índice nuevo no está en el bootstrap de Strapi, así que un entorno
   reconstruido nacería sin la garantía y arrancaría «sano» igual (el bootstrap envuelve su DDL en
   `try/catch` que solo avisa). Añadirlo es modificación del aprovisionamiento y la autorización pedía
   presentarla antes de aplicarla: **no aplicada**.
2. **BH-I06-01** — los verificadores de staging requieren prerequisitos que este host no tiene.
3. **R-I05-01 / BH-I05-05** — la recuperación del correo de bienvenida sin Redis sigue **pendiente
   obligatorio antes del lanzamiento comercial**. I0.6 no la tocó por mandato explícito.
4. El laboratorio kh11-staging se **derribó al cerrar** (`staging.sh down`, 7 contenedores retirados y
   datos sintéticos eliminados): no queda estado de prueba residente en el host. Reponerlo es un
   comando (`staging.sh up`) y el viaje del estudiante se re-siembra solo, pero mientras esté abajo la
   sesión de estudiante no es repetible.

## 7. Gate I0.6 y publicación

- **GI06:** propuesta **PASS con los tres puntos abiertos de §6** en `ACTA-I0.6.md`. Requiere la firma
  del promotor (Técnica + QA + promotor, PM-09) antes de abrir I1.
- **Publicación:** se empuja **solo la rama** `kh14.2-i06` (`kh14.2-i05` ya está en `origin`). `main`
  **no** se empujó: al cierre va **32** commits por delante de `origin/main` (medido tras el merge
  `854e01c`; la cifra sube con cada commit del ciclo KH-13), en su mayoría documentación de KH-13 que
  su propio ciclo aún no emite; empujar `main` publicaría trabajo ajeno a esta autorización. La
  integración local ya está hecha (§6, P1) y queda a decisión del promotor emitir `main`.
- **Emitido, con las refs medidas tras el push:** `origin/kh14.2-i06` = **`1e01968`** (nueva rama remota;
  el paquete de cierre son `04111da`, `ca5088b`, `1e01968` y el commit que fija esta línea). Merge local
  en `main` = **`4fa4442`** y **`854e01c`** (`--no-ff`; el primero solo toca `docs/kh-14 Interfaz UX/kh-14.2/`,
  el segundo añade la nota de no-reinicibilidad a `scripts/kh11-staging/README.md`); `origin/main` sigue
  en **`c5926c9`**, sin empujar. Ningún párrafo de este registro puede citarse a sí mismo: el tip final
  empujado se comprueba con `git rev-parse --short origin/kh14.2-i06`.
- **Hallazgo huérfano cerrado:** §3 (P1) de I0.5 registró `scripts/kh11-staging/README.md` como archivo
  sucio «no tocado ni commiteado por esta sesión». En I0.6 su contenido —la nota sobre por qué un
  servicio del laboratorio no es reiniciable tal cual— se versionó byte a byte en `1e01968` y se fusionó
  en `854e01c`, de modo que el cierre no deja hallazgos viviendo solo en el árbol de trabajo.
- **Aviso que este cierre no puede omitir:** `kh14.2-i06` arranca sobre `69d4432`, que ya estaba sobre
  `main`. Al empujar la rama, `git rev-list --count origin/main..kh14.2-i06` = **23** commits llegan al
  remoto, y **7** de ellos son documentación de KH-13 (`43a3b53`, `0678b7a`, `a81a3da`, `a124e66`,
  `1675439`, `545e132`, `97f7450`) que su ciclo aún no había emitido — verificados uno a uno filtrando
  sus nombres de archivo: ninguno toca otra ruta que `docs/kh-13/` o `tests/kh13-`. Publicar una rama no los fusiona
  a `main`, pero los hace visibles en el remoto. Es consecuencia de la decisión del promotor («integrar
  a `main` local, empujar solo las ramas»), no una extralimitación de este incremento: se registra aquí
  y en el acta para que la aceptación de I0.6 sea informada sobre ese efecto. Si no resulta aceptable,
  las alternativas son reescribir la base de la rama sobre `origin/kh14.2-i05` o retirar el ref remoto;
  ambas requieren instrucción expresa porque reescriben o borran trabajo publicado.
- **Producción:** no desplegada. Strapi de producción solo recibió `GET`; la única escritura es el
  índice de P6, controlada y reversible, con su evidencia.

## 8. Franja I5 — HU-15-01 validación integral y cobertura final (2026-12-08)

| Historia | Estado | Fecha | Base / rama | Evidencia | Limitación registrada |
|---|---|---|---|---|---|
| HU-15-01 Validación integral y cobertura final | **En implementación — matriz + guardas automatizadas; gate G014-4 Condicional** | 2026-12-08 | `main` (HEAD al capturar `fafac265`; HU-14-02 cerrado en `5218406`) | `evidencias/i5/matriz-validacion.csv` (V01–V18 · 10 PASS + 8 PARCIAL); `tests/hu15-01-cobertura-validacion.test.mjs` (8 guardas antifabricación); `evidencias/i5/regresion-2026-12-08.txt` (708 pruebas · 0 fallos · 0 omitidas) y `build-2026-12-08.txt` (exit 0); `evidencias/i5/README.md` (índice SHA-256) | No se añade código de producto ni subsistema (mandato I1→I5). Quedan **NOT_RUN explícitos** por ser inherentemente humanos y no sustituibles en laboratorio: prueba con usuario (V01/V07), auditoría WCAG con lector/teclado/zoom/reflow (V10), regresión en vivo staging/Wompi (V09/V16), RUM p75 en campo (V11) y motor persistido K11 (V17/V18, diferido por DEC-EXP). G014-4 pasa a PASS solo al ejecutar o excluir formalmente esos tramos |

**Reproducibilidad:** `bash "docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5/scripts/gen-evidencias-i5.sh"` regenera
build + suite en serie y reescribe los logs fechados y el índice. La suite se ejecuta en serie a propósito: en
paralelo, sobre 4 núcleos, el arranque simultáneo de varios SSR + Chromium provoca timeouts de `waitForServer`
que no son defectos de código.

**Contención concurrente registrada:** durante esta corrida `main` recibió commits de una sesión paralela de
KH-13 (`fafac265`); el árbol llevaba además cambios KH-13 sin comitear ajenos a HU-15-01. El commit de esta
historia incluye **solo** sus rutas (`evidencias/i5/*`, `tests/hu15-01-*.test.mjs` y los documentos de
trazabilidad/gate/backlog); no se mezcló trabajo KH-13 ajeno.
