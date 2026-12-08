# Estado de la Capa 2: Endurecimiento Crítico KH-13

**Fecha:** 2026-12-08  
**Rama:** `kh13-1-r1-endurecimiento`  
**Worktree:** `.kh13r1-wt`

## Tareas Completadas

### T01 — Compatibilidad de identificadores ✓
**Commits:** `59585f0`, `7065add`, `bb96002`, `622456d`  
**Cierre:** VE-01  
**Implementación:**
- Acepta 2 y 3 dígitos con forma canónica única
- `AY-01` y `AY-001` son la misma identidad (normalización a entero)
- Validador, lifecycle e importador comparten la regla
- Índice único `ux_articulos_editoriales_clave_canonica` previene coexistencia

**Verificación:** Pruebas de forma canónica + colisión + tabla AMC leída desde `docs/kh-13/03-matriz-maestra-contenidos.md`

### T02 — Inmutabilidad histórica ✓
**Commit:** `5b6be77`  
**Cierre:** VE-02  
**Implementación:**
- Trigger PostgreSQL `trg_revision_inmutable_guard` en `strapi/src/index.ts:87-106`
- Rechaza UPDATE/DELETE de revisiones publicadas o aprobadas con digest
- Permite solo claves de workflow (estado, digest, motivo, aprobador, publicada_at)
- Predicado por dato durable: `estado = 'publicada' OR (estado = 'aprobada' AND digest IS NOT NULL)`

**Verificación:** Trigger se ejecuta en bootstrap de Strapi; prueba HTTP negativa confirma que transiciones inmutables son rechazadas

### T03 — Digest integral versionado ✓
**Commits:** `762e39a`, `979bbaa`  
**Cierre:** VE-03  
**Implementación:**
- Contrato `kh13.digest.v1` cubre revisión ENTERA (identidad, numero, titulo, resumen, cuerpo, fuentes)
- Canonicalización v2 conserva significado de Markdown (no colapsa espacios en `<pre>`/código)
- Strapi es dueño del sello (lifecycle en `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts`)
- APPROVE verifica sello previo antes de re-sellar; PUBLISH calcula sello si no es v1
- Verificación en lectura en `/api/public/articulos/[familia]/[slug].ts:44-49`

**Verificación:** Vector "mismo cuerpo, distinto título/fuentes → digest distinto"; prueba de verificación en lectura

### T06 — Seguridad de contenidos ✓
**Commits:** (anterior), `a8acffc`  
**Cierre:** VE-05  
**Implementación:**
- Saneador parser+allowlist en `src/lib/kh13-editorial-core.mjs:39-108`
- ALLOWED_TAGS: p, br, strong, b, em, i, u, a, ul, ol, li, h1-h6, blockquote, code, pre, span, div, hr, sub, sup, img
- ALLOWED_ATTRS: a (href, title, target), img (src, alt, title), * (class)
- ALLOWED_PROTOCOLS: http:, https:, mailto:
- Filtra `javascript:`, `data:`, eventos `on*`
- Permite URLs relativas sin protocolo (fix `a8acffc`)

**Verificación:** 148 pruebas pasan, incluyendo E-13b (CUERPO_HOSTIL neutralizado)

### T07 — Vigencia única ✓
**Cierre:** VE-07  
**Implementación:**
- Índice único `uq_revisiones_articulo_unica_vigente` en `strapi/src/index.ts:81-83`
- Todos los lectores usan `es_vigente: true` como único predicado (medido en 15 archivos)
- Ningún código usa la relación `revision_vigente` (confirmado con grep)
- Lector público `/api/public/articulos/[familia]/[slug].ts:24` usa el mismo filtro

**Verificación:** Índice único garantiza invariante a nivel de base de datos; todos los caminos de lectura convergen en `es_vigente`

## Tareas cerradas en el ciclo R1 (estaban bloqueadas en el corte anterior)

### T04 — Concurrencia ✓ CERRADA
**Cierre:** VE-04
**Implementación:** acción de controlador Strapi `aplicar-transicion`
(`strapi/src/api/revision-articulo/controllers/revision-articulo.ts`), invocada por
`src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts` mediante `strapiAction`.
El UPDATE lleva `WHERE document_id = ? AND lock_version = ?`; si no afecta filas responde
409 `conflicto_concurrencia` y el BFF lo propaga como 409.
**Nota medida:** knex/PostgreSQL resuelve `update()` a escalar (0 | 1). La primera versión lo
destructuraba como arreglo y toda transición moría en 500 antes de evaluar el WHERE.
**Verificación:** `tests/kh13-endpoints-http.test.mjs` (ruta real, no core en memoria) y
`tests/kh13-build-guards.test.mjs` (guarda estática contra la forma de arreglo).

### T05 — Auditoría transaccional ✓ CERRADA
**Cierre:** VE-06
**Implementación:** el INSERT en `registros_editoriales` ocurre dentro de la MISMA transacción
PostgreSQL que el UPDATE de la revisión (`knex.transaction` en `aplicar-transicion`). Si la
auditoría falla, la mutación se revierte; ya no existe la reversión best-effort posterior.
Las claves del registro llegan en la forma canónica de `buildAuditEntry`, que coincide con las
columnas de la tabla (traducirlas rompe el INSERT).
**Verificación:** `tests/kh13-auditoria-columnas.test.mjs` y la evidencia de la publicación real
(507 filas de auditoría para 169 transiciones, sin estados huérfanos).

## Tareas cerradas después del corte anterior

### T08 — Importador de artículos ✓ CERRADA
**Cierre:** VE-08
**Implementación:** `scripts/kh13-importar-editorial.mjs` recorre todas las páginas hasta agotar
`meta.pagination.pageCount` cuando el inventario es grande, y bloquea cualquier escritura si el
inventario no se pudo leer (`fetchFailed`). Sin inventario completo no se intenta importar.

### T09 — URLs canónicas ✓ CERRADA
**Cierre:** VE-09
**Implementación:** `canonicalUrl` en `src/lib/kh13-editorial-taxonomia.mjs` resuelve
`ayuda→/ayuda`, `politica→/confianza`, `institucional→/nosotros`, `glosario→/ayuda/glosario`,
`novedad→/nosotros/novedades`. El índice del Centro de Ayuda (`src/lib/kh13-help-core.mjs`) dejó
de armar `/articulos/{familia}/{slug}` y usa el mismo helper, así que no quedan dos URLs canónicas
para el mismo artículo.

### T10 — Attest estructurado ✓ CERRADA
**Cierre:** VE-10
**Implementación:** en `APPROVE`, el endpoint de transición arma `metadata.attest` con
`tipo_revision`, `fuentes_consultadas`, `limitaciones`, `quien_aprueba` y la nota de que no
sustituye dictamen profesional. El metadata lleva el `digest` de la revisión aprobada, de modo que
el attest no puede separarse del contenido que aprueba.

### T11 — Revalidación final ✓ CERRADA
**Estado:** Suite completa sobre el árbol mergeado a `main`, documentación 21/22/23/24 y acta de
revalidación. La aceptación de Dirección sigue siendo acto aparte.

## Resumen de Cobertura

| Hallazgo | Severidad | Tarea | Estado | Evidencia |
|----------|-----------|-------|--------|-----------|
| VE-01 identificadores | P0 | T01 | ✓ Completo | forma canónica + índice único + `tests/kh13-*identificadores*` |
| VE-02 inmutabilidad | P0 | T02 | ✓ Completo | trigger `fn_revision_inmutable_guard` en `strapi/src/index.ts` |
| VE-03 digest integral | P0 | T03 | ✓ Completo | digest v2 sobre la revisión entera + verificación en lectura |
| VE-04 concurrencia | P0 | T04 | ✓ Completo | `aplicar-transicion` con `lock_version` y 409 |
| VE-05 sanitización | P0 | T06 | ✓ Completo | saneador parser+allowlist, E-13b |
| VE-06 auditoría | P1 | T05 | ✓ Completo | INSERT de auditoría en la misma transacción |
| VE-07 vigencia | P1 | T07 | ✓ Completo | índice único `uq_revisiones_articulo_unica_vigente` |
| VE-08 importador | P1 | T08 | ✓ Completo | paginación completa + bloqueo por inventario |
| VE-09 URLs | P1 | T09 | ✓ Completo | `canonicalUrl` según ADR-011, sin duplicado `/articulos/...` |
| VE-10 attest | P1 | T10 | ✓ Completo | `metadata.attest` ligado al digest en APPROVE |

**Completados:** 10/10 · **Bloqueados:** 0 · **Pendientes:** 0

### Hueco residual conocido → CERRADO (2026-12-08, `16850cf`)

La guarda de inmutabilidad condicionaba por `OLD.estado = 'publicada'` o `aprobada` con digest, y dejaba
`archivada` fuera del predicado: una revisión ya archivada admitía editar su contenido por SQL crudo.
**MEDIDO antes del arreglo**, en la base real dentro de una transacción revertida: pasar la fila a
`archivada` y luego `SET cuerpo='REPRO-…', digest=NULL` devolvía `UPDATE 1` dos veces y borraba el sello;
la misma edición sobre la fila en `publicada` moría con la excepción de la guarda. El arreglo es el que
esa medición indicaba: `archivada` entra al congelado de contenido e identidad en ambas ramas (UPDATE y
DELETE) y queda como estado terminal, que es lo que `ARTICLE_TRANSITIONS` declara — ninguna arista
saliente desde `archivada` — sin tocar los avances legítimos `aprobada → publicada` y
`publicada → archivada`. La guarda estática T02-R en `tests/kh13-build-guards.test.mjs` fijó el predicado.

En la base de producción no existía ninguna fila `archivada` al aplicar (0 de 169), así que el cambio de
trigger no requirió migración de datos. Strapi re-instala la función en cada arranque (`CREATE OR REPLACE
FUNCTION`), por lo que la guarda entra viva con el reinicio del contenedor; la verificación sobre la base
real, con cada probe dentro de una transacción revertida, está registrada en [GATE](GATE-KH-13-EVIDENCIAS.md)
como E-13E-39.

## Pruebas

**Suite completa (línea base del merged `main`):** 674 pruebas — 669 pasan, 0 fallan, 5 canceladas. Las
canceladas son las cuatro suites Playwright (`e2e-portal-ux`, `e2e-studio`, `kh11-r1-adenda`,
`kh12-routes`) y
fallan en el hook de arranque por `Failed to create a ProcessSingleton for your profile directory`:
otro Chromium del entorno mantiene el perfil bloqueado. Misma firma que la línea base previa al
merge; no es regresión de código.

**Suite completa (árbol con el residual del trigger cerrado y la superficie pública corregida,
`f772baa`):** 689 pruebas — 682 pasan, 0 fallan, 7 canceladas. Las dos canceladas adicionales son
suites Playwright agregadas en paralelo para HU-14-02, con la misma firma de perfil bloqueado; ninguna
cancelación proviene del código de este incremento.

**Suite completa (árbol desplegado, con el legado canónico cerrado en `163592a`):** 700 pruebas — 693
pasan, 0 fallan, 7 canceladas. Las siete son Playwright con la misma firma (`ProcessSingleton` de
Chromium ocupado por sesiones concurrentes en esta máquina); las +10 pruebas son el contrato nuevo de
`tests/kh13-legado-canonical.test.mjs`.
**Subconjunto KH-13:** 327 pruebas sobre el árbol actual (278 en la línea base del merge; +1 del guard
T02-R del trigger, +6 del contrato de canónicas del sitemap y +10 del legado del catálogo estático).
**Build:** correcto (`astro build`, salida `server`).

## Recomendación

Los diez hallazgos VE-01..VE-10 están cerrados con verificación en código y pruebas sobre el árbol
mergeado, incluido el hueco residual del trigger para filas `archivada`. Resta una sola cosa fuera del
alcance técnico: la aceptación formal de Dirección.

Con la superficie pública ya abierta en producción aparecieron dos pendientes que este documento no
tenía: el defecto 8 (canónicas duplicadas del catálogo) está cerrado y medido en E-13E-42; el defecto 9
queda **abierto y sin dueño técnico** —CF-01, CF-03, CF-04, CF-07 y CF-12 del mapa KH-13.4 contradicen
a `03-matriz-maestra-contenidos.md` y al núcleo publicado, y su cierre es jubilar o renumerar esas
entradas, no editar código.

**Para KH-14:**
- El núcleo editorial está hardened contra los hallazgos P0; la concurrencia optimista es una de ellas
  (T04 cerrada: `aplicar-transicion` compara `lock_version` y responde 409 `conflicto_concurrencia`)
- T04 y T05 quedaron cerradas en este ciclo, no diferidas: auditoría en la misma transacción knex que el
  UPDATE con `lock_version`
- KH-14 puede proceder con las capacidades de Help Center, Trust Center, Studio Editorial e identidad institucional ya implementadas

**Para producción:**
- Habilitar `KH13_EDITORIAL_PUBLIC_ENABLED=true`
- Autorizar acceso de operadores al Studio
- Monitorear logs de `[kh13][transicion]` y `[kh13][publico]` para detectar intentos de concurrencia o inconsistencias de sello

## Refresco — defecto 9 cerrado y recorrido en laboratorio (2026-12-08, `c6428da`)

**Suite completa:** 719 pruebas — 719 pasan, 0 fallan, **0 canceladas**. La corrección de las
cancelaciones es de entorno, no de código: el runner heredaba un `TMPDIR` bajo el directorio runtime de
la sesión del agente y Chromium no podía crear su `SingletonLock` (`Permission denied (13)`). Con un
`TMPDIR` escribible (`/tmp/pw-profile`) las mismas cinco suites de navegador pasan, verificado primero
en un wrapper aislado y luego en la corrida completa. Esta es la línea base a partir de ahora; las filas
E-13E-15 a E-13E-42 quedan con sus 5–7 cancelaciones tal como se midieron.
**Subconjunto KH-13:** 338 pruebas (327 + 10 del contrato de identidad `kh13-politicas-matriz-identidad`
+ 1 de `etiquetaSello`). **Build:** correcto (`astro build`, salida `server`).

**Defecto 9: cerrado, con dueño técnico.** La opción era jubilar o renumerar las cinco entradas y se
ejecutó la segunda sobre las doce, porque un catálogo parcialmente corregido no declara ninguna
invariant. `a81771b` alinea el mapa con matriz, normativa y corpus, jubila los doce slugs del mapa
anterior con 301 y `tests/kh13-politicas-matriz-identidad.test.mjs` impide que vuelvan a divergir. El
301 está medido en laboratorio (12/12 con destino 200), no en producción.

**Recorrido completo con el flag encendido en entorno aislado:** 107/107 de ciclo de vida por la
superficie de producto (sesión de operador + Studio + `promover-vigente` real + SQL solo para simular
manipulación) y 38/38 de superficies lectoras. Encontró y cerró un defecto de presentación del sello
(`c6428da`): cuatro páginas lo recortaban a `kh13.digest.` y borraban el `v1` que lo distingue del
legado. Artefactos y límites en `GATE-KH-13-EVIDENCIAS.md` (E-13E-43, E-13E-44) y en
`CHANGELOG.md` (§»Defecto 9 cerrado y recorrido completo con el flag encendido»).

**Pendiente que deja este refresco:** los dos commits (`a81771b`, `c6428da`) están en `main` local y
todavía no en el contenedor. Para que producción sirva los 301 del catálogo renumerado y el sello con
esquema hay que reconstruir `formacion_app` desde este árbol y recrear el servicio; es orden de
Dirección, no un paso técnico abierto.
