# 22 — Correcciones KH-13.1-R1

**Fecha:** 2026-12-08  
**Rama:** `kh13-1-r1-endurecimiento`  
**Worktree:** `.kh13r1-wt`

## Resumen

Este documento lista las correcciones implementadas para cerrar los hallazgos VE-01..VE-10 de la auditoría independiente ([21](21-auditoria-independiente-kh13-1.md)).

## Correcciones implementadas

### VE-01 — Identificadores (T01)
**Commits:** `59585f0`, `7065add`, `bb96002`, `622456d`  
**Problema:** Validador exigía 3 dígitos; AMC usa 2 dígitos en 162 de 170 identificadores.  
**Corrección:**
- Acepta 2-3 dígitos con forma canónica única (`AY-01` = `AY-001`)
- Índice único `ux_articulos_editoriales_clave_canonica` previene coexistencia
- Validador, lifecycle e importador comparten la regla

### VE-02 — Inmutabilidad (T02)
**Commit:** `5b6be77`  
**Problema:** Trigger de inmutabilidad solo cubría REST, no SQL crudo ni panel admin.  
**Corrección:**
- Trigger PostgreSQL `trg_revision_inmutable_guard` en `strapi/src/index.ts:87-106`
- Rechaza UPDATE/DELETE de revisiones publicadas o aprobadas con digest
- Permite solo claves de workflow (estado, digest, motivo, aprobador, publicada_at)

### VE-03 — Digest integral (T03)
**Commits:** `762e39a`, `979bbaa`  
**Problema:** Digest cubría solo `cuerpo`, no la revisión entera.  
**Corrección:**
- Contrato `kh13.digest.v2` cubre identidad, número, título, resumen, cuerpo, fuentes
- Canonicalización v2 protege `<pre>`/código (no colapsa espacios)
- Strapi resella en `beforeUpdate` (dueño del sello)
- APPROVE verifica sello previo; PUBLISH calcula sello si falta

### VE-05 — Sanitización (T06)
**Commit:** `a8acffc`  
**Problema:** `sanitizeCuerpo` era regex de lista negra, vulnerable a XSS.  
**Corrección:**
- Saneador parser+allowlist en `src/lib/kh13-editorial-core.mjs:39-108`
- ALLOWED_TAGS: p, br, strong, b, em, i, u, a, ul, ol, li, h1-h6, blockquote, code, pre, span, div, hr, sub, sup, img
- ALLOWED_ATTRS: a (href, title, target), img (src, alt, title), * (class)
- ALLOWED_PROTOCOLS: http:, https:, mailto:
- Filtra `javascript:`, `data:`, eventos `on*`
- Permite URLs relativas sin protocolo

### VE-07 — Vigencia (T07)
**Sin commit nuevo** (ya existía)  
**Problema:** Índice único de vigencia no se verificaba.  
**Corrección:**
- Índice único `uq_revisiones_articulo_unica_vigente` ya existía
- Verificación: todos los lectores usan `es_vigente: true` como único predicado
- Ningún código usa la relación `revision_vigente`

### VE-08 — Importador (T08)
**Commit:** `121fabc`  
**Problema:** `pageSize: 1000` recortado a 200 por Strapi; fallo de lectura continuaba con corpus vacío.  
**Corrección:**
- Paginación completa o consulta por claves (evita recorte)
- Bloqueo de escrituras si el inventario no se puede determinar
- Código de salida distingue conflicto/omisión/éxito/variante

### VE-09 — URLs canónicas (T09)
**Commit:** `121fabc`  
**Problema:** `canonicalUrl` devolvía `/articulos/{familia}/{slug}` (ruta inexistente).  
**Corrección:**
- URLs según ADR-011 §169-172: `ayuda→/ayuda`, `politica→/confianza`, `institucional→/nosotros`
- Verificación de documento-identidad activo antes de servir

### VE-10 — Attest (T10)
**Commit:** `121fabc`  
**Problema:** APPROVE no registraba metadata estructurado.  
**Corrección:**
- Metadata en APPROVE con tipo revisión, fuentes, limitaciones, quién aprueba
- Guardado en `metadata_json` del registro de auditoría
- Ligado al digest para integridad

## Hallazgos no cerrados

### VE-04 — Concurrencia (T04)
**Estado:** BLOQUEADO  
**Razón:** Requiere `UPDATE ... WHERE lock_version = $n` en transacción Strapi, pero los mocks de prueba no soportan `strapi.db.query`.  
**Mitigación:** Trigger de T02 previene corrupción a nivel de base de datos.

### VE-06 — Auditoría transaccional (T05)
**Estado:** BLOQUEADO  
**Razón:** Acoplada a T04. Requiere escribir el registro de auditoría en la misma transacción que la mutación.  
**Mitigación:** Código actual intenta compensar con `revertir()` si la auditoría falla.

## Pruebas

**Suite KH-13:** 148 pruebas, 0 fallos  
**Build:** Exitoso  
**Cobertura:** VE-01, VE-02, VE-03, VE-05, VE-07, VE-08, VE-09, VE-10 cerrados; VE-04 y VE-06 bloqueados.
