# ADR-004 (Revisado KH-00R.1): URLs Canónicas, Fuente Maestra Documental, Rollback Sin Pérdida y Reconciliación

- **Estado:** Aprobado (alcance exclusivo: staging — 2026-11-28)
- **Fecha:** 2026-11-27
- **Reemplaza/Amplía:** [`./v1-kh00/ADR-004-estrategia-urls-canonicas-y-compatibilidad.md`](./v1-kh00/ADR-004-estrategia-urls-canonicas-y-compatibilidad.md)

## Contexto

Además de preservar las 43 URLs públicas `/p/<slug>` y los contratos consumidos por `app_iwage` y `app_reservas`, `KH-00R.1` (`AJ-03`, `AJ-13`) exige definir una única fuente editable del Plan Maestro y consolidar reglas inequívocas de migración por lotes, rollback antes y después de tener adquisiciones reales, y procesamiento de eventos fuera de orden.

## Decisión Propuesta

1. **URLs canónicas y compatibilidad:**
   - `/p/<slug>` se conserva como URL canónica de ficha para todo `KnowledgeResource`.
   - Alias opcional `/r/<slug>` responde `301` hacia `/p/<slug>`.
   - Se preservan `/explorar`, `/marca/[marca]`, `/aula/[programa]/[leccion]`, `/mi-aprendizaje`, `/verificar/[codigo]` y los contratos legacy de lectura/integración durante la transición.
   - Se retira `<a href="/admin">` del footer público en `src/components/PortalLayout.astro:132` (tras `D-07`).

2. **Fuente maestra documental única (`AJ-03`):**
   - Ubicación canónica única editable del Plan Maestro: `data/app_formacion/docs/kh-00/PLAN-MAESTRO.md`.
   - `data/app_formacion/docs/Plan Maestro de Iwagé Conocimiento.md` se mantiene únicamente como referencia hacia la ubicación canónica, evitando dos copias editables divergentes.

3. **Estrategia de migración y rollback diferenciada (`AJ-13`):**
   - **Antes de generar adquisiciones reales (entorno staging o ventana con 0 transacciones reales):** se permiten ensayos completos de rollback usando backups `pg_dump -Fc`, restauraciones, migraciones por lote, comparación de inventarios, validación de integridad y scripts idempotentes con `--dry-run`.
   - **Después de generar adquisiciones reales:** **prohibido** usar restauraciones destructivas de base de datos anteriores al corte como procedimiento ordinario de rollback. Procedimiento obligatorio en 7 pasos:
     1. Suspender nuevas operaciones comerciales afectadas si existe riesgo.
     2. Revertir la versión de código (`formacion_web` / `reservas_web` según corresponda).
     3. Conservar íntegros todos los registros transaccionales y `AccessGrant` válidos.
     4. Mantener compatibles las 6 tablas aditivas nuevas.
     5. Reconciliar eventos pendientes desde `app_reservas.pago_eventos` / `pagos`.
     6. Recuperar el servicio en producción.
     7. Validar derechos y operaciones posteriores al corte.
   - Una restauración integral ante desastre físico deberá contar con un procedimiento de replay de transacciones posteriores desde `app_reservas` y pasarela Wompi.

4. **Auditoría obligatoria por lote de backfill (`AJ-13`):**
   - Cada ejecución de `seed-kh-backfill.mjs` registrará: `batch_id`, `script_version`, `executed_at`, `source_count`, `id_mapping_table`, `created_count`, `updated_count`, `exceptions`, `validation_result` y `rollback_procedure`.
   - **Criterio de cobertura:** `43/43` significa que los 43 registros originales fueron contabilizados y migrados o resueltos mediante una decisión explícita (ej. si `D-01` consolida el duplicado de Marca Personal, existirán 43 correspondencias trazables hacia 42 recursos canónicos).

5. **Outbox durable P0 y eventos fuera de orden (`AJ-13`):**
   - En `KH-03` se implementa persistencia en `pago_eventos`, reintentos con backoff, visibilidad operativa de pendientes, registro de errores persistentes y reenvío manual controlado.
   - **Regla anti-regresión por desorden:** si un evento `enrollment.paid` / `grant.activated` llega tarde después de un `refunded` / `cancelled` para la misma `origin_dedup_key` o transacción, el consumidor **no** debe reactivar automáticamente la concesión revocada.

## Consecuencias

- Cero pérdida de ingresos o derechos adquiridos durante incidentes post-corte.
- Trazabilidad completa de cada lote de migración y ausencia de duplicidad documental del Plan Maestro.
