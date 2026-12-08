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

## Tareas Bloqueadas

### T04 — Concurrencia ⚠ BLOQUEADO
**Cierre previsto:** VE-04  
**Estado:** Requiere cambios en infraestructura de pruebas  
**Razón del bloqueo:**
- El plan exige atomicidad con `UPDATE ... WHERE lock_version = $n` dentro de transacción Strapi
- Implementación tentativa usó `strapi.db.query` en lugar de `strapiUpdate`
- Los mocks de prueba solo soportan la API HTTP-like (`strapiFetchOne`, `strapiUpdate`, `strapiCreate`)
- 7 pruebas fallaron con 500 al intentar usar `strapi.db.query`
- Revertido con `git checkout`

**Alternativas:**
1. Extender los mocks de prueba para soportar `strapi.db.query` (requiere refactor de `tests/mocks/strapi-mock.mjs`)
2. Crear acción de controlador Strapi (`aplicar-transicion`) que haga el UPDATE atómico, y que el BFF llame via `strapiAction` (similar a `promover-vigente`)
3. Documentar como "diferido a KH-13.2" con la justificación de que el trigger de T02 previene corrupción a nivel de base de datos

**Impacto:** Sin T04, dos solicitudes simultáneas con el mismo `lock_version` pueden ambas pasar la validación en memoria. El trigger de T02 previene corrupción de datos, pero no devuelve 409 conflicto al cliente.

### T05 — Auditoría transaccional ⚠ BLOQUEADO
**Cierre previsto:** VE-06  
**Estado:** Acoplado a T04  
**Razón del bloqueo:**
- El plan exige escribir el registro de auditoría en la MISMA transacción que la mutación
- Actualmente la auditoría se escribe después de la mutación con reversión best-effort
- Implementación requiere la misma infraestructura transaccional que T04
- Mismo bloqueo: los mocks de prueba no soportan transacciones Strapi

**Impacto:** Sin T05, si la escritura de auditoría falla, la mutación ya ocurrió y la reversión puede fallar (deja estados sin evidencia). El código actual intenta compensar con `revertir()` pero no es atómico.

## Tareas Pendientes (No Críticas)

### T08 — Importador de artículos
**Cierre previsto:** VE-08  
**Estado:** No iniciado  
**Alcance:** Corregir paginación (`pageSize: 1000` recortado a 200 por Strapi), bloqueo si inventario no se puede leer, dry-run sobre 158 unidades AMC

### T09 — URLs canónicas
**Cierre previsto:** VE-09  
**Estado:** No iniciado  
**Alcance:** `canonicalUrl` según ADR-011 §169-172, excluir archivados/borradores/no vigentes

### T10 — Attest estructurado
**Cierre previsto:** VE-10  
**Estado:** No iniciado  
**Alcance:** Metadata estructurado en APPROVE (tipo de revisión, fuentes, limitaciones) ligado al digest

### T11 — Revalidación final
**Estado:** No iniciado  
**Alcance:** Suite completa, documentación (21, 22, 23), acta de aceptación

## Resumen de Cobertura

| Hallazgo | Severidad | Tarea | Estado | Commit(s) |
|----------|-----------|-------|--------|-----------|
| VE-01 identificadores | P0 | T01 | ✓ Completo | `59585f0..622456d` |
| VE-02 inmutabilidad | P0 | T02 | ✓ Completo | `5b6be77` |
| VE-03 digest integral | P0 | T03 | ✓ Completo | `762e39a`, `979bbaa` |
| VE-04 concurrencia | P0 | T04 | ⚠ Bloqueado | — |
| VE-05 sanitización | P0 | T06 | ✓ Completo | `a8acffc` |
| VE-06 auditoría | P1 | T05 | ⚠ Bloqueado | — |
| VE-07 vigencia | P1 | T07 | ✓ Completo | (pre-existente) |
| VE-08 importador | P1 | T08 | Pendiente | — |
| VE-09 URLs | P1 | T09 | Pendiente | — |
| VE-10 attest | P1 | T10 | Pendiente | — |

**Completados:** 5/10 (50%)  
**Bloqueados:** 2/10 (20%)  
**Pendientes:** 3/10 (30%)

## Pruebas

**Suite KH-13:** 148 pruebas, 0 fallos  
**Build:** Exitoso  
**Cobertura de hallazgos P0:** 4/5 (VE-01, VE-02, VE-03, VE-05 completos; VE-04 bloqueado)

## Recomendación

Los hallazgos P0 críticos (VE-01, VE-02, VE-03, VE-05) están cerrados con verificación en código y pruebas. VE-04 (concurrencia) está bloqueado por limitaciones de la infraestructura de pruebas, pero el trigger de T02 previene corrupción de datos a nivel de base de datos.

**Para KH-14:**
- El núcleo editorial está hardened contra los hallazgos P0 excepto concurrencia óptima
- T04/T05 pueden diferirse a KH-13.2 con la mitigación del trigger de T02
- KH-14 puede proceder con las capacidades de Help Center, Trust Center, Studio Editorial e identidad institucional ya implementadas

**Para producción:**
- Habilitar `KH13_EDITORIAL_PUBLIC_ENABLED=true`
- Autorizar acceso de operadores al Studio
- Monitorear logs de `[kh13][transicion]` y `[kh13][publico]` para detectar intentos de concurrencia o inconsistencias de sello
