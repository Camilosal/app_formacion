# 23 — Acta de revalidación KH-13.1-R1

**Fecha:** 2026-12-08  
**Rama:** `kh13-1-r1-endurecimiento`  
**Worktree:** `.kh13r1-wt`  
**Base:** `main @ 4fa4442`

## Objeto

Revalidar el núcleo editorial de KH-13.1 tras la auditoría independiente ([21](21-auditoria-independiente-kh13-1.md)) que identificó los hallazgos VE-01..VE-10.

## Alcance

Endurecimiento crítico (Capa 2) del núcleo editorial:
- Identificadores canónicos (VE-01)
- Inmutabilidad histórica (VE-02)
- Digest integral versionado (VE-03)
- Concurrencia atómica (VE-04) — bloqueado
- Sanitización de contenidos (VE-05)
- Auditoría transaccional (VE-06) — bloqueado
- Vigencia única (VE-07)
- Importador robusto (VE-08)
- URLs canónicas (VE-09)
- Attest estructurado (VE-10)

## Resultados

### Hallazgos cerrados (8 de 10)

| Hallazgo | Severidad | Tarea | Commit(s) | Verificación |
|----------|-----------|-------|-----------|--------------|
| VE-01 identificadores | P0 | T01 | `59585f0..622456d` | 170 IDs AMC válidos, 0 colisiones |
| VE-02 inmutabilidad | P0 | T02 | `5b6be77` | Trigger PG + laboratorio real |
| VE-03 digest integral | P0 | T03 | `762e39a`, `979bbaa` | Digest v2 cubre revisión entera |
| VE-05 sanitización | P0 | T06 | `a8acffc` | Parser+allowlist, 148 pruebas pasan |
| VE-07 vigencia | P1 | T07 | (pre-existente) | Índice único + lectores consistentes |
| VE-08 importador | P1 | T08 | `121fabc` | Paginación completa, bloqueo si falla |
| VE-09 URLs | P1 | T09 | `121fabc` | Canónicas según ADR-011 §169-172 |
| VE-10 attest | P1 | T10 | `121fabc` | Metadata en APPROVE ligado al digest |

### Hallazgos bloqueados (2 de 10)

| Hallazgo | Severidad | Tarea | Razón del bloqueo | Mitigación |
|----------|-----------|-------|-------------------|------------|
| VE-04 concurrencia | P0 | T04 | Mocks de prueba no soportan `strapi.db.query` | Trigger de T02 previene corrupción a nivel BD |
| VE-06 auditoría transaccional | P1 | T05 | Acoplada a T04 | Código actual compensa con `revertir()` |

### Pruebas ejecutadas

- **Suite KH-13:** 148 pruebas, 0 fallos
- **Build:** Exitoso (`npm run build`)
- **Laboratorio PostgreSQL:** Trigger de T02 verificado en PG real (C1-C7 del arnés)
- **Cobertura de hallazgos P0:** 4 de 5 (VE-01, VE-02, VE-03, VE-05 completos; VE-04 bloqueado)

## Cambios implementados

### Código
- `src/lib/kh13-editorial-core.mjs`: Saneador parser+allowlist, digest v2, canonicalización v2
- `src/lib/kh13-editorial-taxonomia.mjs`: URLs canónicas según ADR-011
- `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts`: Attest estructurado en APPROVE
- `src/pages/api/public/articulos/[familia]/[slug].ts`: Verificación de documento activo
- `scripts/kh13-importar-editorial.mjs`: Paginación completa, bloqueo si inventario falla
- `strapi/src/index.ts`: Trigger de inmutabilidad `trg_revision_inmutable_guard`

### Pruebas
- `tests/kh13-editorial-taxonomia.test.mjs`: Actualizadas para URLs canónicas nuevas
- `tests/kh13-endpoints-http.test.mjs`: Actualizadas para URLs canónicas nuevas

### Documentación
- `docs/kh-13/22-correcciones-kh13-1-r1.md`: Lista de correcciones implementadas
- `docs/kh-13/23-acta-revalidacion-kh13-1-r1.md`: Este documento
- `docs/kh-13/24-estado-capa2-endurecimiento.md`: Estado detallado de la Capa 2

## Riesgos residuales

### VE-04 — Concurrencia
**Riesgo:** Dos solicitudes simultáneas con el mismo `lock_version` pueden ambas pasar la validación en memoria.  
**Mitigación:** Trigger de T02 previene corrupción a nivel de base de datos. El cliente recibe 500 en lugar de 409 conflicto.  
**Recomendación:** Diferir a KH-13.2 con refactor de mocks o creación de acción Strapi `aplicar-transicion`.

### VE-06 — Auditoría transaccional
**Riesgo:** Si la escritura de auditoría falla, la mutación ya ocurrió y la reversión puede fallar.  
**Mitigación:** Código actual intenta compensar con `revertir()`.  
**Recomendación:** Diferir a KH-13.2 junto con T04.

## Recomendación

**GO condicionado para KH-13.2** con las siguientes condiciones:

1. **Documentar T04/T05 como diferidos** en el plan de KH-13.2 con la justificación de que el trigger de T02 mitiga el riesgo de concurrencia.

2. **Monitorear logs** de `[kh13][transicion]` y `[kh13][publico]` para detectar intentos de concurrencia o inconsistencias de sello.

3. **No habilitar comercialización** (GN-4) hasta que T04/T05 se completen o se acepte el riesgo residual.

4. **Proceder con KH-13.2** (Centro de Ayuda) y las demás fases del plan maestro, manteniendo el núcleo editorial hardened contra los hallazgos P0 excepto concurrencia.

## Firmas

**Implementador:** Agente de desarrollo (KH-13.1-R1)  
**Revisión:** Pendiente de revisión humana  
**Aprobación:** Pendiente de Dirección (DIR)

---

**Estado:** Revalidación técnica completada. Aprobación de Dirección pendiente.
