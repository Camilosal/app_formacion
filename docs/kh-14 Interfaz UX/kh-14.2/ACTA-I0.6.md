# ACTA-I0.6 · KH-14.2 — Estabilización técnica final (P1…P7)

Plantilla de acta por franja de `PM-09-Gates-Actas.md`. Toda afirmación apunta a un archivo de
`evidencias/i0.6/` reproducible con el comando indicado. Acta breve por mandato expreso: «No abras
nuevos frentes ni generes documentación extensa».

## 0. Identificación

- **Gate evaluado:** GI06 (Técnica + QA + promotor, PM-09).
- **Fecha:** 2026-12-07.
- **Responsable de ejecución:** sesión KH-14.2. **Aprobador:** el promotor (§7).
- **Autorización vigente:** «Antes de iniciar I1, ejecuta un incremento acotado I0.6 — Estabilización
  técnica final», con los siete mandatos de §1, manteniendo la recuperación del correo de bienvenida
  como pendiente obligatorio, sin producción y sin abrir I1.
- **Base y aislamiento:** worktree `.kh1406-wt`, rama **`kh14.2-i06`** creada sobre `69d4432` (el merge
  de I0.5 en `main` local). Tip de la rama: `572d5d7`. Commits del incremento: `5d235e7` (P2),
  `4b84d63` (P3), `294f88d`+`dbcc555`+`60e3691`+`572d5d7` (P4/P5), `fcf2b55` (P6).
- **Diff atribuible:** `git diff --stat 69d4432..572d5d7` = **12 archivos, +731 / −42**. Solo dos son
  código servido (`src/lib/kh-projects-core.mjs`, `src/pages/api/mi-aprendizaje/rutas.ts`).
- **Decisiones previas incorporadas:** unicidad = «A + B aplicada ahora»; integración = merge a `main`
  local y publicar **solo ramas**; `staging.sh` con fallback `rg`/`grep`.

## 1. Mandatos del promotor y resultado

| # | Mandato | Resultado | Evidencia |
|---|---|---|---|
| 1 | Integrar I0.5 preservando KH-13 | **PASS.** I0.5 en `main` por `69d4432`; I0.6 por `e3e0d46`, `c3955b7`, `ba64f42` (merges progresivos, obligados por el bind-mount `:ro` de `formacion.cjs` desde el checkout dueño del laboratorio). KH-13 intacto: `main` siguió avanzando solo por su ciclo (`a5e0822`, `ba96547`, `4844a9d`) y su README sucio no se tocó ni se comiteó | `regresion-final-…` §4; `PM-11` §6 P1 |
| 2 | Alinear el entorno de pruebas con Node 26 | **PASS.** `scripts/test-node26.sh` (Node 26, `--network none`, uid/gid del anfitrión) y `NODE26_IMAGE` para correr contra la imagen que sí se despliega. Referencia: **447/447/0 fail/0 skip/0 cancel** con Node v26.14.0 | `node26-regresion-2026-12-07.txt` |
| 3 | Corregir la inestabilidad D-08 | **PASS con prueba de que la prueba puede fallar.** `4b84d63` (espera a condición) + sonda determinista de 600 ms: pre-fix `not ok` (`actual: ''`), post-fix `ok`, mismo fixture. 4 corridas del anfitrión 452/452 con `# skipped 0` | `d08-sonda-2026-12-07.txt` |
| 4 | Staging aislado + fixtures reproducibles + cuenta de estudiante | **PASS.** Pila kh11-staging (ancla `network_mode: none`, Postgres en tmpfs, loopback 4338/4339/4348). Viaje de estudiante sembrado **dentro del arranque**; la sesión solo se escribe si `/mi-aprendizaje` responde 200 con la tarjeta «Retomar lección» | `staging-aislado-estudiante-2026-12-07.txt` |
| 5 | Ejecutar las 22 pruebas omitidas y los verificadores aplicables | **PASS parcial, con corrección factual.** Las 3 que eran deuda real corrieron en los 3 viewports (**9 passed, 29.6 s**); la suite completa reprodujo **98/0/22** contra el `dist` de I0.6. Verificadores `verify-kh*`: **NA** con causa medida cada uno → BH-I06-01 | `skips-y-verificadores-2026-12-07.txt` |
| 6 | Resolver la duplicación entre instancias, verificando datos/unicidad/migración/rollback y presentando cambios de modelo | **PASS en las bases existentes + 1 aprobación pendiente.** Datos previos: 0 filas, 0 duplicados. Código derivado + endpoint idempotente + índice único parcial aplicado en producción, con dry-run, positivo, negativo real, no-idempotencia deliberada y rollback; repetido sobre esquema recién sincronizado. **No se aplicó** el aprovisionamiento en el bootstrap de Strapi → R-I06-01 / BH-I06-02 | `unicidad-proyecto-ruta-2026-12-07.txt` |
| 7 | Regresión completa y protección de viabilidad intacta | **PASS.** Contenedor 447/447, anfitrión 452/452 ×4, navegador 98/0/22, y puertas medidas una por una: route-readiness **15/15**, v06-runtime **9/9**, project-uniqueness **4/4** | `regresion-final-2026-12-07.txt` |

## 2. Números, con el entorno que los produjo

| Capa | Resultado | Entorno exacto |
|---|---|---|
| Contratos en contenedor | 447 tests · 447 PASS · 0 FAIL · 0 SKIP · 0 CANCEL · 45.6 s | `negocio-formacion_app:latest` (Node v26.14.0, Poppler presente), `dist` reconstruido |
| Contratos en contenedor genérico | 447 · 446 PASS · **1 SKIP** | `node:26-alpine`: falta `pdftoppm`; el skip se autodeclara con causa y remedio |
| Contratos en el anfitrión | 452 · 452 PASS · 0 SKIP, **cuatro** veces (109/114/96/111 s) y una quinta tras el cierre documental | Node v22.23.4. La diferencia 452−447 = 5 son las suites de navegador excluidas del contenedor |
| Navegador | 120 · **98 PASS · 0 FAIL · 22 SKIP** (5.7 m) | preview 4502 sobre el `dist` de I0.6, Strapi de producción en **solo lectura**, Chromium del sistema |
| Estudiante en laboratorio | **9 passed (29.6 s)** | kh11-staging :4338 con sesión real mint-then-verified |
| Puertas de viabilidad | 15/15 · 9/9 · 4/4 | medidas individualmente sobre el árbol final |

## 3. Lo que esta acta NO afirma

- **No hay despliegue.** Ni producción ni staging: `formacion_web` sigue con su imagen previa. I1 no se
  inició.
- **La unicidad no se probó con dos réplicas SSR reales en producción.** Se probó en la capa donde
  nace la duplicación: la restricción rechaza el segundo insert (`duplicate key value …`) y el endpoint
  responde idempotente en vez de 500. Eso cierra R-I05-02 en la base; la verificación end-to-end con
  dos instancias desplegadas pertenece al ciclo de despliegue.
- **Los verificadores `verify-kh*` no corrieron** (NA, no PASS). Su ausencia no debe leerse como
  staging validado: PMR-02.
- **La suite completa no cabe en el laboratorio**: 18 ✓ / 33 ✘ por timeout antes de interrumpirla,
  porque las specs de catálogo buscan fichas reales que allí no se siembran. Medido y archivado como
  límite, no como resultado.
- **El correo de bienvenida sin Redis sigue sin resolver** (§5).

## 4. Correcciones al registro anterior

1. La puerta de viabilidad de rutas son **15** controles, no 20. Donde el registro dijo 20/20, lo medido
   es 15/15.
2. «22 pruebas omitidas» era impreciso: **19** son saltos por viewport que ya estaban verdes en el
   proyecto que les corresponde; **3** (flujo de estudiante del tablero) eran deuda real y son las que
   I0.6 desbloquea.
3. El listado archivado de I0-00 referencia `learning-flows.spec.ts:19:1`; el archivo actual tiene ese
   caso en `:23:1` tras el cambio de I0.6. Mismo test, línea desplazada.

## 5. Pendientes obligatorios y aprobaciones

| ID | Naturaleza | Estado |
|---|---|---|
| **BH-I05-05 / R-I05-01** | **Recuperación del correo de bienvenida** sin Redis | **Pendiente obligatorio antes del lanzamiento comercial.** I0.6 no lo tocó, por mandato expreso de la autorización |
| **BH-I06-02 / R-I06-01** | Añadir `ux_proyectos_usuario_sujeto_ruta_activo` al bootstrap de Strapi (`strapi/src/index.ts`) | **Presentado, no aplicado.** Es modificación del aprovisionamiento del modelo de datos y la autorización exigía presentarla antes. El texto SQL está listo en `scripts/kh1406-unicidad-proyecto-ruta.sql`. Sin él, las bases nuevas nacen sin la garantía y arrancan «sanos» igual |
| **BH-I06-01** | Prerequisitos para los verificadores `verify-kh*` (token REST, `OPERATOR_USERS`, sink n8n) | **Abierta.** Crearlos dentro de I0.6 habría sido un frente nuevo y con riesgo de colisión sobre el laboratorio compartido con KH-13 |

## 6. Estado del entorno al cierre

- **Laboratorio kh11-staging derribado** tras capturar su evidencia: `staging.sh down` → 7 contenedores
  retirados y «Staging detenido; sus datos sintéticos temporales fueron eliminados»
  (`/tmp/kh1406-lab-down.log`). El directorio de secretos `/tmp/kh11-staging-<uid>` desapareció con él.
  Volver a levantarlo es un comando: `bash scripts/kh11-staging/staging.sh up`, y el viaje del
  estudiante se re-siembra solo.
- **Previews de este incremento detenidos** (puertos 4501 y 4502 sin escuchar). Los procesos
  `entry.mjs` que permanecen en el host pertenecen a otras sesiones o contenedores (entorno de
  procesos no legible desde esta cuenta) y **no se tocaron**.
- **Pila de producción intacta y sana:** `formacion_web` y `formacion_strapi` `Up (healthy)`. Strapi solo
  recibió `GET`; la única escritura persistente de I0.6 es el índice de unicidad, con su evidencia.

## 7. Propuesta de cierre GI06 y firmas

**Propuesta: GI06 = PASS con tres puntos abiertos, ninguno convertido en deuda oculta dentro del incremento.**

- Se cumplen las condiciones de PM-09: autorización expresa, base fijada, diff atribuible, regresión
  completa en el runtime declarado, pruebas positivas **y negativas** (el índice rechaza de verdad, la
  sonda de D-08 puede poner en rojo la suite), rollback del artefacto de migración ensayado, y cada
  NOT_RUN/NA registrado como tal — no como PASS.
- Las limitaciones quedan en §3 y §5.
- **I1 permanece bloqueado hasta que el promotor firme esta acta** y decida sobre BH-I06-02 (aprobar o
  rechazar el aprovisionamiento del índice en el bootstrap) y sobre emitir `main`. Lo emitido hasta
  ahora, medido tras el push: la rama `origin/kh14.2-i06` = **`1e01968`** (los commits de cierre son
  `04111da` paquete, `ca5088b` refs medidas, `1e01968` nota del laboratorio y el que fija esta línea);
  `main` local va **32** commits por delante de `origin/main` (`c5926c9`, intacto) y **no** se empujó —
  merges locales `4fa4442` y `854e01c`—, en su mayoría documentación de KH-13 que su ciclo aún no emite.
  Al empujar la rama llegaron además **7** commits de documentación KH-13 ya mencionados en `PM-11` §7:
  publicar una rama no los fusiona a `main`, pero los hace visibles en el remoto.

| Rol | Nombre | Decisión | Fecha |
|---|---|---|---|
| Técnica KH-12 | (sesión KH-14.2) | PASS con puntos abiertos propuesto | 2026-12-07 |
| QA | pendiente de firma | — | — |
| Promotor | pendiente de firma | — | — |

Ciclo detenido aquí: no se inicia I1 ni se despliega producción hasta la revisión del promotor.
