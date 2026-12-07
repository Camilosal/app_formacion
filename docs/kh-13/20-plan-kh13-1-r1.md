# 20-plan — KH-13.1-R1 · endurecimiento del núcleo editorial

- **Especificación de origen:** instrucción de Dirección del 2026-12-07 («KH-13.1-R1 — Endurecimiento del núcleo editorial», 11 actividades R1-01…R1-11) y el informe de la auditoría independiente con los hallazgos **VE-01…VE-10** (attachment de Dirección, transcrito y verificado en [21](21-auditoria-independiente-kh13-1.md)).
- **Línea base declarada por el spec:** Formación `c5926c9`, Portal-Reservas `10b1815`. **Medido:** `main` está en `4fa4442` y la única diferencia sobre rutas del núcleo editorial entre `c5926c9..main` son tres documentos de KH-13; ningún archivo de `src/` ni `strapi/` del núcleo cambió. KH-14.2 tocó `src/` de otras superficies. Trabajar desde `main` es equivalente al baseline de la auditoría para este ámbito y evita un fork muerto.
- **Autoridad rectora:** [ADR-011](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md) (no se modifica), [11-diseno](11-diseno-kh13-1-nucleo-editorial.md), [09-diseno-tecnico-minimo](09-diseno-tecnico-minimo.md).
- **Workspace:** rama `kh13-1-r1-endurecimiento` en worktree `.kh13r1-wt` (convención del repo, `node_modules` enlazado). Nada se pushea; nada se despliega.
- **Método:** Spec-Driven Development con ledger en `.superpowers/sdd/20-plan-kh13-1-r1/progress.md`. Un implementador nuevo por tarea, revisión de tarea al terminar (spec + calidad), revisión final de rama completa. Los controllers no editan código de implementación.

## 1. Restricciones vinculantes

1. No rediseñar el núcleo completo: solo cerrar hallazgos y sus causas raíz.
2. No modificar ADR-009 ni ADR-010. ADR-011 se lee, no se edita.
3. No implementar KH-13.4 ni KH-13.5 por anticipado (ni el histórico de versiones de política como superficie, ni licencias).
4. No alterar el inventario documental existente: los identificados de la Matriz Maestra se preservan, no se renumeran.
5. **No modificar producción**: ni base de datos, ni contenedores, ni variables de entorno, ni imágenes. Todo laboratorio es efímero (`postgres:16-alpine`, tmpfs, `--network none`, sin volúmenes).
6. No abrir `KH13_EDITORIAL_PUBLIC_ENABLED`. No habilitar cobro. No certificar cumplimiento normativo.
7. No declarar pruebas aprobadas cuando estén bloqueadas o canceladas: se registran como bloqueadas, con motivo.
8. No modificar retrospectivamente evidencias publicadas (append-only desde E-13E-35).
9. Los archivos de otros ciclos (`scripts/kh11-staging/README.md`, `.kh1405-wt/`, `.kh1406-wt/`, `.tmp-kh14-*`) no se tocan.

## 2. Resoluciones del controller (reglas de juego para los despachos)

| # | Decisión | Razón | Coste si es errónea |
|---|---|---|---|
| A | Entregables en `21/22/23`, no en `16/17/18` | `16-registro-firmas`, `17-acta-aceptacion-alcance` y `18-acta-go-produccion` existen y están citados por actas firmadas; renumerarlos alteraría el inventario documental (restricción 4) | baja: renombrar es un commit |
| B | El trabajo va en worktree aislado `.kh13r1-wt` desde `main` | Hay otro ciclo activo en el árbol principal; el árbol está sucio con `scripts/kh11-staging/README.md` | baja |
| C | Dependencia nueva `sanitize-html` (versión exacta, fijada) instalada **solo dentro del worktree** con `node_modules` real propio | El auditor pide un sanitizador mantenido basado en parser + allowlist; el árbol no tiene `parse5`/`htmlparser2`/`dompurify` y `sanitizeRichHtml` propio sigue siendo regex. Instalar en `node_modules` compartido tocaría a los otros ciclos: con `node_modules` directorio real en el worktree, la resolución sube al padre para todo lo demás y solo añade el paquete nuevo | media: hay que declararla bien en `package.json` + lockfile antes de cualquier build |
| D | El digest canónico **vive en Strapi** y el BFF mantiene una copia con prueba de paridad | La autoridad de sellado tiene que estar en el dominio que escribe (incluye Admin y rutas core). El repo ya duplica predicados entre `src/lib` y `strapi/src/api` | media: deriva silenciosa si falta la prueba de paridad |
| E | «Sellada para siempre» se modela con dato durable, no con el estado actual: `digest IS NOT NULL OR fue_publicada = true`, con columna aditiva `fue_publicada` | VE-02 exige que la inmutabilidad no dependa del estado actual; `archivada` hoy desprotege la fila. Un flag aditivo es la única señal durable sin reconstruir historia | media: migración aditiva + backfill cero-filas en producción |
| F | La atomicidad se consigue dentro de PostgreSQL, en una acción de controlador de Strapi (`aplicar-transicion`, `guardar-borrador`), no en el BFF | El BFF solo puede hacer read-modify-write por HTTP; el `promover-vigente` existente ya demuestra la transacción con `SELECT … FOR UPDATE` | media: reescribe la ruta de transición |
| G | La auditoría se escribe **en la misma transacción** que la mutación | VE-06; elimina la saga de compensación que hoy deja estados sin evidencia | media |
| H | `es_vigente` es la autoridad de vigencia; la relación `revision_vigente` se retira del esquema con migración aditiva controlada (o se documenta como no mantenida si la migración no procede) | VE-07 / RH-13-12; hoy ningún lector la usa (medido: solo aparece en el schema y en una aserción de que la tabla existe) | baja |
| I | URLs canónicas: `ayuda→/ayuda`, `politica→/confianza`, `institucional→/nosotros` (ADR-011 §169-172); `glosario→/ayuda/glosario` y `novedad→/nosotros/novedades` son **provisionales** y quedan marcados como decisión para KH-13.2/KH-13.6 | ADR-011 no define destino para esas dos familias; inventarlas sin etiqueta sería una decisión de arquitectura de información no autorizada | baja |
| J | El contrato interno de lectura sigue siendo `/api/public/articulos/{familia}/{slug}` | Lo pide explícitamente VE-09 | nula |

## 3. Trazabilidad hallazgo → tarea → evidencia

| VE | Severidad | Tarea | Cierre demostrado con |
|---|---|---|---|
| VE-01 identificadores | P0 | T01 | prueba negativa `AY-01`/`AY-001` y colisión; inventario AMC real |
| VE-02 inmutabilidad archivadas | P0 | T02 | prueba HTTP + trigger en PG real que rechaza UPDATE/DELETE de fila sellada |
| VE-03 digest integral | P0 (antes de 13.4) | T03 | vector de título/fuentes/numero cambiados con mismo cuerpo → digest distinto; verificación en lectura |
| VE-04 concurrencia | P0 | T04 | dos solicitudes simultáneas sobre la misma revisión: una gana, la otra 409, medido en PG real |
| VE-05 sanitización | P0 | T06 | corpus de vectores XSS (anidamiento, `svg`, `srcdoc`, `meta refresh`, codificados) en lector y preview |
| VE-06 auditoría | P1 | T05 | eventos de creación/edición/transición presentes; fallo de auditoría = transacción revertida atómicamente |
| VE-07 vigencia | P1 | T07 | inventario de dependencias + una sola fuente leída por todos los caminos |
| VE-08 importador | P1 | T08 | dry-run sobre el inventario real completo; bloqueo si el inventario no se puede leer |
| VE-09 URLs | P1 | T09 | canónicas reconciliadas; archivados/borradores/no vigentes y documentos inactivos excluidos |
| VE-10 attest | P1 | T10 | attest estructurado en APPROVE, dentro del digest y del registro; no se presenta como dictamen |

## 4. Tareas

### Task 1 — R1-01 Compatibilidad de identificadores
- **Hecho medido:** `src/lib/kh13-editorial-taxonomia.mjs:15` exige `^([A-Z]{2,3})-(\d{3})$`; la AMC usa principalmente dos dígitos (170 identificadores distintos contados: 99 `AY-NN`, 8 `AY-NNN`, 35 `GLO-NN`, 16 `INS-NN`, 12 `CF-NN`).
- **Cambiar:** aceptar 2 y 3 dígitos con **forma canónica única** (claves externas se conservan tal como están en la AMC; la comparación canónica normaliza a entero, de modo que `AY-01` y `AY-001` son **la misma identidad**, no dos). Invalidar explícitamente la coexistencia de ambas variantes en el inventario. Validador, `lifecycles` de Strapi e importador deben compartir la regla. Prohibido renumerar documentos originales.
- **Archivos:** `src/lib/kh13-editorial-taxonomia.mjs`, `src/lib/kh13-editorial-taxonomia.d.mts` si existe, `strapi/src/api/*/content-types/*/lifecycles.ts` (donde se valida clave), `scripts/kh13-importar-editorial.mjs`, `tests/kh13-editorial-taxonomia.test.mjs`, `tests/kh13-editorial-core.test.mjs`.
- **Verificación:** prueba de forma canónica + colisión + tabla de la AMC leída desde `docs/kh-13/03-matriz-maestra-contenidos.md` (no desde fixtures).

### Task 2 — R1-02 Inmutabilidad histórica
- **Hecho medido:** `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts:26-32` (`isInmutable`) no contempla `archivada`; `:12-19` permite mutar `estado` en una fila inmutable, lo que hace el guard eludible en dos peticiones (`transicion.ts:79-94` depende de ese comportamiento); `registro-editorial` no tiene `lifecycles`; los routers core exponen CRUD completo; no hay `CHECK` ni trigger.
- **Cambiar:** predicado por dato durable (regla E) en las dos copias; `beforeUpdate`/`beforeDelete` bloquean contenido en fila sellada por cualquier vía (REST core, Admin, script); **trigger PostgreSQL** aditivo como último recurso para los caminos que usan knex directo; quitar `estado` del allowlist de claves mutables y sustituirlo por la acción de transición autorizada (regla F); `lifecycles` de `registro-editorial` que imponga append-only.
- **Archivos:** `lifecycles.ts` de las tres colecciones, `strapi/src/index.ts` (DDL aditivo), `src/lib/kh13-editorial-core.mjs:131-137`, `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts` (dejar de apoyarse en el allowlist), tests.
- **Verificación:** HTTP negativo + ejecución en PG real (update, delete y el ataque de dos peticiones).

### Task 3 — R1-03 Digest integral versionado
- **Hecho medido:** `kh13-editorial-core.mjs:49-56` canonaliza con `/\s+/g → ' '` y hashea **solo `cuerpo`**; `fuentes_json` entra crudo a la fila (`…/revisiones.ts:76`); nada recalcula el digest al leer; el hash se expone en la proyección pública (`[slug].ts:36`).
- **Cambiar:** contrato `kh13.digest.v1`: objeto canónico con `version_canonicalizacion: 1`, identidad del artículo (`clave`), `numero`, `titulo`, `resumen`, `cuerpo`, `fuentes` ordenadas por clave canónica; canonicación que **conserva** el significado de Markdown (nada de colapsar espacios dentro de `<pre>`/código/tablas: normalizar saltos `\r\n`→`\n` y espacios finales de línea, no el flujo completo). Compatibilidad: v0 se reconoce como `legacy` y nunca se equipara a v1; regla de trazabilidad entre hashes anterior y nuevo documentada. Verificación en lectura en la proyección y en Studio.
- **Archivos:** `src/lib/kh13-editorial-core.mjs`, `strapi/src/lib/kh13-digest.ts` (nuevo, dueño según regla D), `transicion.ts`, `src/pages/api/public/articulos/[familia]/[slug].ts`, tests de paridad app/Strapi.
- **Verificación:** vector «mismo cuerpo, distinto título/numero/fuentes → digest distinto»; prueba de que un documento con cuerpo en bloque conserva digest estable tras normalizar.

### Task 4 — R1-04 Concurrencia
- **Hecho medido:** `checkConcurrency` (`:73-80`) compara en memoria y luego `strapiUpdate` manda un PUT incondicional (`transicion.ts:33/62/72`, `revisiones/[id].ts:19/24/26`); dos lecturas del mismo `lock_version` ambas pasan. El único punto atómico es `controllers/revision-articulo.ts:26-44` (knex + `FOR UPDATE`), que además no sube `lock_version`.
- **Cambiar:** primitiva transaccional en Strapi (regla F): `UPDATE … SET … , lock_version = lock_version + 1 WHERE document_id = $x AND lock_version = $n AND estado = $esperado` dentro de una transacción, con `rowCount = 0 → 409 conflicto_concurrencia`; cubrir edición, envío, aprobación, publicación, archivo y la compensación. La promoción `promover-vigente` sube `lock_version` y participa de la misma transacción.
- **Archivos:** `strapi/src/api/revision-articulo/controllers/revision-articulo.ts`, `src/pages/api/operacion/editorial/revisiones/[id].ts`, `…/transicion.ts`, `src/lib/kh13-editorial-core.mjs`, tests.
- **Verificación:** prueba de dos solicitudes simultáneas sobre la misma revisión contra PG real, y la misma sobre Strapi si el laboratorio lo permite; si no, decir «bloqueado» con el motivo.

### Task 5 — R1-06 Auditoría
- **Hecho medido:** `creacion_articulo` nunca se emite (`articulos.ts:37`); las ediciones de borrador no se auditan; la auditoría se escribe **después** de la mutación y por otra llamada (`transicion.ts:72 → :117`) con reversión de dos escrituras (`:79-94`) y `catch(() => {})` en la compensación (`:105`).
- **Cambiar:** escribir el registro dentro de la transacción de la tarea T04 (regla G); emitir `creacion_articulo`, `creacion_revision`, `edicion_revision` y cada transición; si falla la auditoría, la mutación no existe (sin compensación best-effort).
- **Archivos:** controller de Strapi, `transicion.ts`, `articulos.ts`, `…/revisiones.ts`, `kh13-editorial-core.mjs:178-193`, `registro-editorial` schema/lifecycles, tests.
- **Verificación:** inyección de fallo en la escritura del registro → la revisión queda intacta y el cliente recibe error; matriz de eventos cubiertos.

### Task 6 — R1-05 Seguridad de contenidos
- **Hecho medido:** `sanitizeCuerpo` son 4 regex de lista negra (`:35-47`); no pasa por Sanitize en `articulos.ts`, `fuentes_json`, el importador ni los routers core; la salida pública devuelve `cuerpo` verbatim (`[slug].ts:35`); `ArticleView.astro:20` hace `set:html` con la garantía escrita en un comentario (componente hoy muerto, sin página Studio).
- **Cambiar:** sanitización **parser + allowlist** (regla C) con la lista explícita de etiquetas/atributos/protocolos; definición única del allowlist compartida app/Strapi con prueba de paridad; aplicar al guardar (Strapi) **y** validar la salida final antes de renderizar (defensa en profundidad en lector y preview); regla explícita para Markdown→HTML (sanitizar después de convertir); `fuentes_json` también se sanea o se restringe a tipos y URLs de una allowlist.
- **Archivos:** `src/lib/kh13-sanitizar.mjs` (nuevo), `kh13-editorial-core.mjs`, `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts`, `ArticleView.astro`, `src/pages/api/public/articulos/[familia]/[slug].ts`, `package.json`/lockfile (app y strapi), tests.
- **Verificación:** corpus de vectores con los casos que la regex deja pasar; prueba de que el doble paso (escribir → leer) es idempotente.

### Task 7 — R1-07 Vigencia (RH-13-12)
- **Cambiar:** inventario de dependencias de `revision_vigente` (medido: ningún lector), decisión de regla H, migración aditiva si procede, y una sola pregunta «¿cuál es la vigente?» respondida por un único camino con el invariante `uq_revisiones_articulo_unica_vigente` como autoridad.
- **Archivos:** `articulo-editorial/content-types/articulo-editorial/schema.json`, `controllers/revision-articulo.ts`, `scripts/verify-kh13-staging.mjs:154`, `kh13-editorial-core.mjs:201`, tests.
- **Verificación:** prueba de que la discrepancia `es_vigente`/`estado` ya no es alcanzable, o de que el lector usa un único predicado.

### Task 8 — R1-08 Importación
- **Hecho medido:** `scripts/kh13-importar-editorial.mjs:36-48` — lectura con `pageSize: 1000` que Strapi recorta a `maxLimit` 200, y fallo de lectura que continúa con corpus vacío (aviso, no bloqueo).
- **Cambiar:** paginación completa o consulta por claves; **bloqueo de escrituras** si el inventario no se puede determinar (dry-run puede seguir avisando); distinguir conflicto / omisión / éxito efectivo en el informe y en el código de salida; dry-run con las **158 unidades** previstas y verificación de los candidatos adicionales sin publicar nada.
- **Verificación:** dry-run real contra el inventario de la AMC, con el recuento medido de identificadores y el cuadre contra las 158 unidades declaradas.

### Task 9 — R1-09 Proyección pública
- **Cambiar:** `canonicalUrl` (hoy `/articulos/{familia}/{slug}`, ruta que no existe) según regla I; excluir archivados, borradores y revisiones no vigentes; comprobar que el documento-identidad sigue activo antes de servir (VE-09); mantener `/api/public/...` como contrato interno. Sin navegación de los tres centros.
- **Verificación:** prueba de que un artículo inactivo o una revisión archivada dan 404, y de que la canónica publicada es la del centro correspondiente.

### Task 10 — R1-10 Gobernanza: attest estructurado
- **Cambiar:** en APPROVE, un attest estructurado (tipo de revisión: técnica / pedagógica / editorial / consulta jurídica; fuentes consultadas; limitaciones; quién aprueba) guardado dentro del `metadata_json` del registro y **ligado al digest** (T03). Sin identidades nuevas por rol: un solo revisor, con el attest expresando el apoyo recibido. Documentar que no sustituye un dictamen profesional.
- **Verificación:** prueba de que APPROVE sin attest es rechazado o registrado como incompleto según lo que diga el diseño aprobado, y de que el attest queda atado al digest.

### Task 11 — R1-11 Revalidación y cierre documental
- Ejecutar la suite completa y las pruebas negativas nuevas de cada hallazgo.
- PostgreSQL real y endpoints HTTP con prioridad para concurrencia, inmutabilidad y auditoría.
- Actualización desde esquema histórico **pre-KH-13.1** sobre base sintética poblada, incluidas tablas relacionales.
- Escribir [21](21-auditoria-independiente-kh13-1.md), [22](22-correcciones-kh13-1-r1.md) y [23](23-acta-revalidacion-kh13-1.md); anexar evidencias E-13E-35 en adelante; actualizar `CHANGELOG.md` y el registro de decisiones RH-13 pendientes y VE-01…VE-10; recomendación de entrada a KH-13.2.

## 5. Puertas de verificación

1. Por tarea: `node --test tests/kh13-*.test.mjs` en verde con la prueba negativa del hallazgo que cierra.
2. Por tarea que toque persistencia: ejecución en laboratorio PG real, con salida y límites registrados.
3. Antes del acta: suite completa del repo, `npm run build`, guarda del registro de evidencias, y revisión final de rama completa.
4. Nada se despliega ni se pushea: el ciclo termina con commits exactos y la recomendación, y se detiene antes de cualquier acción sobre producción.
