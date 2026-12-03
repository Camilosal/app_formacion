# Informe de Cierre — EPIC KH-00R.1 (Plan Maestro v0.2.1)

**Fecha:** 27 de noviembre de 2026  
**Clasificación Final:** **`APTO CON CONDICIONES`** *(Documentación consistente y sin contradicciones conocidas; requiere aprobaciones explícitas de dirección para ejecutar `KH-01` en staging).*

---

## 1. Resumen Ejecutivo

Se ejecutó el cierre documental **KH-00R.1** sobre la documentación de **Iwagé Conocimiento** (`data/app_formacion/docs/kh-00/`), resolviendo todas las inconsistencias residuales identificadas entre el Plan Maestro v0.2.0, los 5 ADRs revisados, el roadmap, el backlog de `KH-01`, el vocabulario, los contratos API y los documentos históricos de `KH-00`. El Plan Maestro quedó consolidado en una única fuente editable en versión **0.2.1** ([`PLAN-MAESTRO.md`](./PLAN-MAESTRO.md)), con **cero modificaciones productivas**.

## 2. Ajustes Aplicados

Se aplicaron documentalmente los **14 ajustes (`AJ-01` a `AJ-14`)**, detallados con trazabilidad y evidencia en [`MATRIZ-AJUSTES-KH00R1.md`](./MATRIZ-AJUSTES-KH00R1.md):
- Modelo unificado en **6 colecciones aditivas + 11 conservadas** con 8 invariantes (`AJ-01`).
- Cardinalidad estricta **`N:1` opcional** (`AccessGrant -> matricula`), `subject_key`, resolución de conflictos de identidad e idempotencia dual con `recurso_id` `UNIQUE` (`AJ-02`).
- Jerarquía documental de 6 niveles, fuente única `docs/kh-00/PLAN-MAESTRO.md` y advertencia histórica en los 12 archivos `KH-00` (`AJ-03`).
- Orden obligatorio de ejecución en `KH-01`: `KH-01.4 -> KH-01.1 -> KH-01.2 -> KH-01.3 -> KH-01.5 -> GATE-KH-01` (`AJ-04`).
- Aprobación escalonada por gates y separación staging vs producción (`AJ-05`).
- `release_readiness` calculada en backend y `preventa` deshabilitada en V1 (`AJ-06`).
- Precisión semver de `minor_updates`, separación de `time_boxed`, snapshot inmutable y reglas de versiones archivadas (`AJ-07`).
- Aislamiento integral de staging en 13 componentes (`AJ-08`), estrategia de pruebas `23 base + nuevas` (`AJ-09`), matriz perimetral y delimitación de evidencias por rol/marca/titularidad (`AJ-10`), `Gate V2 = KH-05 + KH-06 + KH-07` (`AJ-11`), ficha estándar de 22 campos sin doble conteo de 43 registros (`AJ-12`), rollback diferenciado pre/post adquisiciones reales con manejo de eventos fuera de orden (`AJ-13`) y consistencia cruzada (`AJ-14`).

## 3. Documentos Modificados

- [`PLAN-MAESTRO.md`](./PLAN-MAESTRO.md) *(convertido de symlink a archivo maestro único v0.2.1)*
- [`../Plan Maestro de Iwagé Conocimiento.md`](../Plan%20Maestro%20de%20Iwag%C3%A9%20Conocimiento.md) *(convertido en referencia ligera hacia la fuente única)*
- [`CHANGELOG.md`](./CHANGELOG.md), [`ROADMAP.md`](./ROADMAP.md), [`BACKLOG-KH-01-DETALLADO.md`](./BACKLOG-KH-01-DETALLADO.md), [`MATRIZ-BACKLOG-RECONCILIADO.md`](./MATRIZ-BACKLOG-RECONCILIADO.md), [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md), [`INVENTARIO-ACTIVOS-PENDIENTES.md`](./INVENTARIO-ACTIVOS-PENDIENTES.md), [`VOCABULARIO-Y-ESTADOS.md`](./VOCABULARIO-Y-ESTADOS.md), [`README.md`](./README.md)
- [`adr/ADR-001`](./adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md) a [`adr/ADR-005`](./adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md)
- **12 archivos históricos de KH-00 (`01-`..`07-` y `adr/v1-kh00/ADR-001..005`):** únicamente inserción de la advertencia histórica visible al encabezado, conservando intacto el contenido original.

## 4. Documentos Creados

1. [`INDICE-DOCUMENTACION-VIGENTE.md`](./INDICE-DOCUMENTACION-VIGENTE.md)
2. [`MATRIZ-AJUSTES-KH00R1.md`](./MATRIZ-AJUSTES-KH00R1.md)
3. [`CONTRATOS-API-VIGENTES.md`](./CONTRATOS-API-VIGENTES.md)
4. [`GATE-ENTRADA-KH01.md`](./GATE-ENTRADA-KH01.md)
5. [`INFORME-CIERRE-KH00R1.md`](./INFORME-CIERRE-KH00R1.md)

## 5. Decisiones Propuestas

- Todos los ADR (`ADR-001` a `ADR-005`) se mantienen en estado **`Propuesto (revisado KH-00R.1 — pendiente aprobación explícita)`**.
- Recomendaciones técnicas formuladas para `D-01` a `D-07` en [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md).

## 6. Decisiones y Autorizaciones Pendientes de Aprobación

- **Para Gate Entrada `KH-01` (staging):** `D-07`, `A-01`, `A-02`, `A-03`, `A-04`, `A-06` (**Node 26 Active LTS**), `ADR-003` y `ADR-005`.
- **Para Gate `KH-02`:** `D-01`, `D-02`, `D-05`, `ADR-001`..`ADR-005`.
- **Para Gate `KH-03`:** `D-03`, `D-04`, `D-05` en contratos y `ADR-002`.
- **Para Gate `KH-04`:** `A-05` (entrega de los 2 PDFs reales del piloto).
- **Para Gate Certificación:** `D-06`.

## 7. Inconsistencias Resueltas

- Discrepancia "5 colecciones" vs "6 colecciones" -> unificado en **6 colecciones aditivas + 11 conservadas**.
- Ambigüedad `1:1 o N:1` entre `AccessGrant` y `matricula` -> fijado en **`N:1` opcional**.
- Doble copia editable del Plan Maestro -> unificado en `docs/kh-00/PLAN-MAESTRO.md`.
- Desorden entre ID `KH-01.4` (staging) y `KH-01.1..01.3` -> fijada precedencia obligatoria de `KH-01.4`.
- Criterio de pruebas `23/23` -> precisado como **mínimo de regresión + pruebas nuevas por épica**.
- Doble conteo potencial en inventario (`ep-guia-acabados-barnizado`) -> conciliado exactamente en `2 + 15 + 7 + 19 = 43`.
- Aprobación global previa a `KH-01` vs escalonada -> alineado en todos los documentos al modelo escalonado por gate (`AJ-05`).
- `Gate V2` -> explicitado que requiere `KH-05 + KH-06 + KH-07`.

## 8. Riesgos Residuales

- Exposición actual en producción de `/uploads/*` sin ACL para futuras subidas y ausencia de mount `/app/private-files` en `formacion_app` hasta ejecutar `KH-01`.
- Existencia de `0` binarios descargables reales en `formacion.files` hasta avanzar el frente paralelo de activos (mitigado por `release_readiness` que impide vender mientras falten activos).
- `dispatchFormacionEnrollment` sin persistencia durable en producción hasta ejecutar `KH-03.5` (mitigado manteniendo bloqueadas nuevas adquisiciones comerciales hasta cerrar `KH-01` y `KH-03`).

## 9. Dependencias Pendientes

- Aprobación explícita de dirección del `GATE-ENTRADA-KH01`.
- Provisión de los 2 PDFs reales del Piloto Vertical (`A-05`) antes de `Gate Entrada KH-04`.

## 10. Resultado de Validación Documental

Verificado automáticamente sobre toda la carpeta `docs/`:
- `0` menciones residuales a `"5 colecciones"` o `"1:1 o N:1"` en documentos normativos vigentes.
- `12/12` documentos históricos con la advertencia de `AJ-03` y contenido original preservado.
- `37/37` historias (`KH-001`–`KH-037`) trazadas en `MATRIZ-BACKLOG-RECONCILIADO.md`.
- `14/14` ajustes (`AJ-01`–`AJ-14`) registrados en `MATRIZ-AJUSTES-KH00R1.md` sin usar estado `Implementado`.
- `0` enlaces Markdown rotos, `0` diagramas `gantt`, `0` secretos y `0` cambios en código productivo.

## 11. Estado del Gate de Entrada `KH-01`

**`PENDIENTE DE APROBACIÓN EXPLÍCITA`** — Ver checklist completo en [`GATE-ENTRADA-KH01.md`](./GATE-ENTRADA-KH01.md).

## 12. Próxima Tarea Autorizable

Una vez aprobados por dirección `D-07`, `A-01`..`A-04`, `A-06`, `ADR-003` y `ADR-005`, la próxima tarea autorizable es **`KH-01.4` (Creación y validación del entorno aislado `formacion_staging` sobre Node.js 26 Active LTS `node:26-alpine`, backups y ejecución base de pruebas en contenedor)**, seguida en estricto orden por `KH-01.1 -> KH-01.2 -> KH-01.3 -> KH-01.5 -> GATE-KH-01`.
