# KH-13.0-E — Brief de soporte de decisión: condiciones pendientes del gate

**Propósito:** dar a Dirección (solopreneur, titular de todos los roles) fundamento para decidir con rigor las condiciones del [gate de entrada](GATE-ENTRADA-KH13.md) que siguen abiertas y que **no** quedan eximidas por la aprobación de desarrollo de KH-13.1 (E-13E-12). No es un acta de cierre: cada bloque presenta evidencia, decisión requerida, opciones con trade-offs y recomendación.

**Método:** inspección **read-only** del 2026-12-07. Sin compras, sin mutar producción, sin migraciones ni seeds. Fuentes: [06 entorno efectivo](06-reconciliacion-entorno-efectivo.md), [10 línea base](10-linea-base-regresion.md), [08 controles](08-reconciliacion-controles-normativos.md), código de `app_formacion` y `app_reservas`, `git log` y `docker images`.

**Alcance de KH-13.1 (recordatorio):** trabajo **aditivo** (2 colecciones nuevas + endpoints nuevos + lector gated por flag default off). No modifica flujos comerciales, de contratación ni enums legacy. Esto acota qué condiciones son realmente bloqueantes para *este* ciclo.

---

## Condición 4 — Línea base y laboratorio seguro

**Evidencia:** [10](10-linea-base-regresion.md) reporta builds PASS y regresión unitaria/HTTP aislada PASS; **BLOCKED**: 4 suites de navegador (`e2e-portal-ux-playwright`, `e2e-studio-playwright`, `kh11-r1-adenda-playwright`, `kh12-routes-playwright`) y 2 escenarios Strapi/PostgreSQL bilaterales. La imagen aislada no trae Chromium compatible.

**Decisión requerida:** ¿qué línea base es *proporcional* al flujo que KH-13.1 va a tocar?

| Opción | Trade-off |
|---|---|
| **A (recomendada)** — Para este ciclo, línea base proporcional = unitarias + HTTP aisladas ya PASS, **más** las nuevas pruebas KH-13 (TDD) y la regresión de gobernanza (`kh07-governance-audit`, `kh10-roles-reflejo`) porque añadimos roles a `EDITORIAL_ROLES`. Registrar las 4 suites de navegador y los 2 escenarios Strapi/PG como **defecto aceptado diferido**, ya que KH-13.1 no modifica esos flujos (navegador/Studio existente, outbox bilateral). | Cubre lo que de verdad se toca; no bloquea el núcleo por deuda de laboratorio ajena. Exige registrar el diferimiento con responsable y fecha. |
| B — Montar ya el laboratorio de navegador aislado (Chromium en imagen) y los 2 escenarios Strapi/PG antes de codificar. | Cierra la condición 4 completa, pero retrasa KH-13.1 por trabajo de QA no proporcional al cambio aditivo. |
| C — Ignorar y codificar sin registrar nada. | Incumple el gate ("registrar defectos aceptados antes de modificar un flujo afectado"). Descartada. |

**Recomendación:** A. Añadir al spec la lista de suites diferidas como "defecto aceptado" con fecha y responsable (tú). Las suites de navegador se vuelven bloqueantes en KH-13.7.02 (UX de Studio) y KH-13.8 (navegación/accesibilidad), no ahora.

---

## Condición 5 — Procedencia de imágenes y continuidad KH-11/KH-12

**Evidencia:** último commit de **código** `ce0d287` (2026-12-06 22:02:21 UTC). HEAD actual `c23fc5c` (2026-12-07 00:00:01) = solo cambios qoder/wiki/docs (sin código nuevo). Imagen `negocio-formacion_app:latest` = `24123d2c93f3`, creada ~2h antes de esta inspección y ~35s **antes** que `ce0d287`; sin etiqueta `org.opencontainers.image.revision`; SHA de `dist/server/entry.mjs` de la imagen ≠ `dist` local. Es decir: **no se puede atribuir la imagen desplegada a un commit con certeza.**

**Decisión requerida:** cómo tratar la procedencia antes de *cambiar* algo en producción.

| Opción | Trade-off |
|---|---|
| **A (recomendada)** — No tocar producción en este ciclo (KH-13.1 es desarrollo local/staging). Dejar registrado que la procedencia imagen↔commit **no está acreditada** y que, antes de cualquier despliegue futuro, se hará rebuild desde un commit conocido con `ARG GIT_SHA` + etiqueta OCI de revisión, verificando el SHA de `dist`. | No bloquea el desarrollo; convierte la procedencia en prerrequisito explícito de despliegue (que igual requiere GN-2/GN-3 y tu autorización). |
| B — Acreditar ahora la procedencia: rebuild + re-tag de las imágenes en producción con etiquetas OCI. | Cierra la condición, pero implica tocar/reconstruir el entorno productivo, lo cual requiere autorización explícita + backup previo (fuera del alcance de desarrollo). |
| C — Aceptar las imágenes actuales como válidas sin más. | Contradice la evidencia (ambigüedad temporal + `dist` distinto). Descartada. |

**Recomendación:** A. La procedencia es un prerrequisito de *despliegue*, no de *desarrollo*. Registrar la discrepancia y el criterio de rebuild-atribuible para cuando autorices un despliegue.

---

## Condición 6 — Riesgo de checkout Wompi Sandbox

**Evidencia:** en `app_reservas/src/lib/wompi.ts`, `isWompiOnlineEnabled()` = `process.env.WOMPI_ONLINE_ENABLED !== 'false'` → **activo por defecto**. Lo consumen `api/ordenes/index.ts`, `api/pagos/intentos.ts`, `api/reservas/index.ts` para `metodo_pago === 'online'`. Clave pública Wompi de tipo **test** (sandbox) según [06](06-reconciliacion-entorno-efectivo.md). El recon no pudo determinar si el checkout es alcanzable públicamente.

**Decisión requerida:** qué mitigación aplica, sin efectuar compra.

| Opción | Trade-off |
|---|---|
| **A (recomendada)** — Tratarlo como **fuera del alcance de KH-13.1** (es un flujo de Reservas, no del núcleo editorial). Levantar una tarea separada de verificación: (1) confirmar si las rutas de checkout son públicas o están tras auth/portal, (2) confirmar que la clave es test y no hay clave prod, (3) decidir si se fija `WOMPI_ONLINE_ENABLED=false` en producción hasta GN-4. **Cualquier cambio de env en producción requiere tu autorización explícita + backup previo.** | No mezcla un riesgo de pagos con el núcleo editorial; deja la decisión de pagos donde corresponde (GN-4). No toco producción sin tu OK. |
| B — Apagar ya `WOMPI_ONLINE_ENABLED=false` en producción como medida cautelosa. | Reduce exposición inmediatamente, pero es un cambio en producción que requiere autorización + backup, y puede romper pruebas sandbox en curso. |
| C — No hacer nada y no registrar. | Deja un interruptor de pago activo sin decisión documentada. Descartada. |

**Recomendación:** A. Puedo, si me autorizas, hacer la **verificación read-only** de exposición del checkout (leer rutas/middleware, sin compra) y traer la evidencia para que decidas entre fijar el flag o no. No modifico producción sin autorización expresa y backup.

---

## Condición 7 — Respaldo, restauración y rollback

**Evidencia:** KH-13.1 es aditivo: crea `articulo-editorial`, `revision-articulo`, extiende el enum de `registro-editorial`, añade roles a `EDITORIAL_ROLES`. No toca datos comerciales, compras, casos, evidencias ni ledger.

**Decisión requerida:** cómo revertir KH-13.1 y qué datos conservar.

| Opción | Trade-off |
|---|---|
| **A (recomendada)** — Rollback de aplicación = retirar los endpoints/lector (o dejar flag off) y revertir el commit; las colecciones nuevas pueden permanecer vacías sin afectar nada (rollback de esquema solo si se autoriza, drop aditivo reversible). Los únicos datos nuevos son borradores editoriales (baja criticidad, sin obligaciones legales ni compras). Definir RPO/RTO laxos para borradores; **no** aplica a compras/casos/evidencias porque KH-13.1 no los toca. Ensayar restauración con datos sintéticos en laboratorio. | Proporcional al riesgo real (datos nuevos no críticos). Preserva por construcción todo lo existente al no modificarlo. |
| B — Montar ya el procedimiento completo de backup/restauración bilateral (Formación+Reservas) con RPO/RTO formales. | Necesario para GN-4/despliegue comercial, desproporcionado para un núcleo aditivo de borradores. |

**Recomendación:** A para este ciclo. El backup/restauración formal y el rollback que preserve compras/casos/ledger se exige en el gate de *despliegue comercial* (GN-4), no en el desarrollo del núcleo.

---

## Condición 8 y decisiones DN — Controles normativos por fase

**Evidencia:** [08](08-reconciliacion-controles-normativos.md) lista 64 controles (MCN) sin dictamen jurídico ni responsables asignados. DN-01..14 pendientes. KH-13.1 **no publica** (flag off), **no procesa** datos de interesados externos, **no comercia**: solo crea borradores privados con ACL.

**Decisión requerida:** qué controles/DN son aplicables *a este ciclo* vs diferidos a GN-3/GN-4.

| Opción | Trade-off |
|---|---|
| **A (recomendada)** — Para KH-13.1 aplicar solo el subconjunto técnico ya cubierto por el diseño: minimización de datos, ACL por defecto, `no-store` en privado, saneamiento de contenido, auditoría append-only, no-indexación de borradores. **Diferir explícitamente** el dictamen de los 64 controles y las DN comerciales/de publicación a GN-3 (informativo) y GN-4 (comercial), registrando el diferimiento con responsable y motivo. | Permite desarrollar el núcleo sin inventar conformidad normativa; la existencia de código no cierra un control (principio del gate). |
| B — Exigir el dictamen completo de los 64 controles y todas las DN antes de codificar. | Bloquea el desarrollo con trabajo jurídico que en su mayoría no aplica a un núcleo privado sin publicación. |

**Recomendación:** A. Como titular único, decides aplicar el subconjunto técnico ahora y diferir el resto a los gates de lanzamiento, dejándolo registrado (no es "aprobar porque sí": es acotar qué controles son pertinentes a un núcleo aditivo no publicado).

---

## Resumen de recomendaciones para tu decisión

| Condición | Recomendación | ¿Bloquea codificar KH-13.1? |
|---|---|---|
| 4 — Laboratorio | Línea base proporcional + registrar suites diferidas como defecto aceptado | No (con registro) |
| 5 — Procedencia | No tocar prod; rebuild-atribuible como prerrequisito de despliegue | No |
| 6 — Wompi | Fuera de alcance KH-13.1; verificación read-only opcional; decisión de flag en GN-4 | No |
| 7 — Rollback | Rollback aditivo simple; backup formal exigible en GN-4 | No |
| 8 — Controles/DN | Subconjunto técnico ahora; dictamen completo diferido a GN-3/GN-4 | No |

**Conclusión de soporte:** ninguna de las cinco condiciones abiertas **bloquea el desarrollo aditivo** de KH-13.1, siempre que se **registren los diferimientos** con responsable (tú) y motivo. Sí son bloqueantes para **desplegar/publicar/comerciar** (GN-2/3/4), que están explícitamente fuera de este ciclo.

---

## Decisiones de Dirección (2026-12-07)

Firmadas por el titular de gate ([15-acta §8](15-acta-designacion-titulares-kh13.md), DA-08 cerrado). Sustituyen el estado abierto de las tres condiciones; las recomendaciones de arriba quedan como fundamento, no como pendiente.

| Condición | Decisión | Fundamento | Límite que queda escrito |
|---|---|---|---|
| 6 — Wompi Sandbox | **Se conserva el interruptor** (opción A, sin apagar producción) | Con credencial `pub_test_` el enrutamiento es a `sandbox.wompi.co` (`app_reservas/src/lib/wompi.ts:71-77`) y `isWompiOnlineEnabled()` sigue activo por defecto (`:93-95`): probar el flujo no mueve dinero real, que es la naturaleza del sandbox | Si se publica una clave `pub_prod_` sin fijar `WOMPI_ONLINE_ENABLED=false`, el cobro real queda habilitado **por omisión**. Por eso el encendido comercial es autorización expresa de GN-4 con respaldo previo, no una consecuencia de este ciclo |
| 7 — Rollback | **Opción A, tema cerrado** | KH-13.1 es aditivo: flag off o revert de commit; las colecciones nuevas quedan vacías sin tocar datos ajenos; el drop de esquema exige autorización aparte | RPO/RTO laxos solo para borradores. El procedimiento bilateral con prueba de restauración que preserve compras, casos, evidencias y ledger se exige en GN-4 |
| 8 — Controles/DN | **Opción A, tema cerrado** | Aplica el subconjunto técnico del diseño (ACL default-deny, `no-store`, saneamiento, auditoría append-only, minimización, no-indexar borradores); el entorno de pruebas debe operar como el real | Diferir el dictamen de los 64 controles y las DN a GN-3/GN-4 **no** es conformidad. Mientras el flag público esté off no hay publicación ni cobro; la competencia habilitada de JUR/DAT/FIN sigue pendiente y por eso GN-0 y GN-4 no se cierran con esta decisión |

**Efecto:** Cond.4 sigue siendo un **diferimiento justificado, no un cierre** (§15 del diseño: línea base proporcional en PASS, con 5 pruebas de navegador y los escenarios Strapi/PG bilaterales como defecto aceptado); Cond.5 quedó **acreditada con el límite (i)** (E-13E-18); Cond.6/7/8 quedan decididas por esta tabla. Lo que sigue abierto ya no es una decisión de desarrollo sino de lanzamiento: GN-0 (identidad jurídica y tratamientos reales), GN-2 duro, GN-3 (contenido y divulgación) y GN-4 (comercio), cada uno con su autorización expresa.

