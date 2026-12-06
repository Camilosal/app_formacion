# 19 — Correcciones implementadas KH-11.10-R1

**Fecha (UTC):** `2026-12-06`  
**Repositorios modificados:**
- `app_reservas`: commit `e4164a4e44f09941de23d4823041fcd34a680ce1` (`e4164a4`)
- `app_formacion`: commit de cierre de esta orden en `main`

---

## 1. Detalle técnico de correcciones por actividad (R1-02 a R1-09)

### R1-02 y R1-07 — Autorización y privacidad de expedientes (`app_formacion`)
- [`src/pages/api/operacion/recursos/expedientes.ts`](../../src/pages/api/operacion/recursos/expedientes.ts):
  - En `POST action === 'preparar'`, el servidor exige `reserva_ref` y consulta la reserva efectiva mediante [`callReservasPrepaidBooking`](../../src/lib/kh11-reservas-client.ts).
  - A partir de la reserva real resuelve `derecho-acompanamiento` (`derecho.documentId`, `recurso.documentId`, `beneficiario_subject_key`) y verifica coincidencia estricta entre reserva y derecho (`409 entitlement_reservation_mismatch`).
  - Resuelve la `habilitacion-especialista` activa elegible por `prestador_operativo_id`, servicio y modalidad para derivar `authoritativeSpecialistKey`.
  - Rechaza con `403` cualquier discrepancia o intento de reasignación declarado en el cliente (`expediente_beneficiary_mismatch`, `expediente_reassignment_forbidden`, `expediente_entitlement_mismatch`, `expediente_resource_mismatch`).
  - Verifica titularidad real de `proyecto_usuario`, `hito_proyecto` y evidencias referenciadas (`entregas-practicas`, `contribuciones-comunidad`) contra el beneficiario autorizado, tanto en `preparar` como en `cerrar`.
- [`src/lib/kh11-expediente-core.mjs`](../../src/lib/kh11-expediente-core.mjs) y [`.d.mts`](../../src/lib/kh11-expediente-core.d.mts):
  - Rechaza `grabacion_habilitada: true` durante el piloto con `422 recording_disabled_in_pilot` salvo `KH11_RECORDING_PILOT_ENABLED === 'true'` con consentimiento verificable confirmado.
  - Valida que toda evidencia autorizada que declare `beneficiarioSubjectKey` coincida con el titular del expediente y conserva el bloqueo `indexable_rag: false`, rutas privadas `/api/` y separación de los 3 canales de notas (`administrativa`, `compartida`, `restringida`).

### R1-03 y R1-04 — Autorización de agenda y política de cancelación (`app_formacion` y `app_reservas`)
- **En `app_reservas`:**
  - [`strapi/src/api/reserva-acompanamiento/controllers/reserva-acompanamiento.ts`](../../../app_reservas/strapi/src/api/reserva-acompanamiento/controllers/reserva-acompanamiento.ts):
    - `verifyReservationOwnership(rec, body)` en `consultarOperacion`, `reprogramar`, `cancelar` y `registrarPrestacion`: rechaza con `403` si `beneficiarioSubjectKey` (`reservation_ownership_mismatch`) o `derechoId` (`reservation_entitlement_mismatch`) difieren de la reserva persistida.
    - `consultarOperacion` admite consulta por `operacionId` o por `codigo` (sin crear tombstone cuando falta `operacionId` o `cerrarSiAusente !== true`).
    - `reprogramar` exige fecha futura (`422 booking_in_past`) y duración exacta contra `expectedDurationMin` o la duración contratada original (`422 invalid_booking_duration`).
    - `cancelar` implementa replay idempotente cuando `current.estado === estadoDestino`, devolviendo `200 idempotentReplay: true` sin incrementar `version_monotonica`.
  - [`src/pages/api/integrations/formacion/reservas-prepagadas.ts`](../../../app_reservas/src/pages/api/integrations/formacion/reservas-prepagadas.ts): valida tempranamente referencias obligatorias para `consultar`, `reprogramar` y `cancelar`.
- **En `app_formacion`:**
  - [`src/lib/kh11-reservas-client.ts`](../../src/lib/kh11-reservas-client.ts): cliente HMAC unificado para comunicación bilateral.
  - [`src/pages/api/mi-aprendizaje/acompanamiento.ts`](../../src/pages/api/mi-aprendizaje/acompanamiento.ts):
    - Valida estado `'activo'` y ventana `vigencia_desde`/`vigencia_hasta` del derecho antes de `reservar` o `reprogramar`.
    - Valida en `reservar` y `reprogramar`: fecha futura, duración exacta contratada (`duracion_minutos`), modalidad permitida del recurso, habilitación activa del especialista (`evaluateHabilitacionEligibility`) y pertenencia a `bloques_disponibilidad` en la zona horaria IANA del especialista.
    - Exige pertenencia previa al derecho antes de `reconciliar` (`hasHoldInMovements` -> `403 operation_not_owned_by_entitlement`), `reprogramar` y `cancelar` (`inspectReservationCommitment` -> `403 reservation_not_owned_by_entitlement`), y envía siempre `derechoId` y `beneficiarioSubjectKey` a Reservas.
    - En `cancelar` (**R1-04**), consulta la reserva persistida en Reservas, toma exclusivamente `persisted.inicio_iso` y calcula `hoursBeforeStart` contra `Date.now()` del servidor, ignorando cualquier fecha u horas declaradas por el cliente; si falla el movimiento posterior en el ledger responde `202 pending_reconciliation` (nunca `200`).

### R1-05 — Integridad unitaria del ledger (`app_formacion`)
- [`src/lib/kh11-entitlements-core.mjs`](../../src/lib/kh11-entitlements-core.mjs) y [`strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts`](../../strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts):
  - `validateMovementCorrelation` vincula `comprometer` y `liberar` con la retención específica (`baseOperacionId` / `${base}:hold`) e impide liberar o comprometer unidades retenidas por otra operación paralela (`hold_reference_not_found`, `hold_already_settled`).
  - Vincula `consumir`, `penalizar` y `restituir` a un compromiso abierto específico identificado por `reserva_ref` (`commitment_reference_required`, `commitment_reference_not_found`, `commitment_already_settled`), eliminando en Strapi el fallback silencioso hacia `unidades_retenidas` o `unidades_disponibles` salvo `administrativeOverride: true`.
  - Mantiene `pg_advisory_xact_lock`, bloqueo `FOR UPDATE` sobre `derechos_acompanamiento`, `idempotency_key` + `payload_hash` y verificación de invariante contable.

### R1-06 — Endurecimiento de Saga y recuperación (`app_formacion`)
- [`src/lib/kh11-booking-saga.mjs`](../../src/lib/kh11-booking-saga.mjs):
  - `executePrepaidBookingSaga` envuelve `commitUnitFn` y `releaseUnitFn` con manejo explícito de excepciones y verificación `!res?.ok`; si falla el commit posterior a reserva confirmada o el release posterior a rechazo definitivo, preserva estado `pending_reconciliation` y `requiresReconciliation: true`.
  - `reconcileUncertainBooking` aplica la misma comprobación durable y conserva `pending_reconciliation` ante fallo de ledger.

### R1-08 — Contrato de extensibilidad (`app_formacion`)
- [`src/lib/kh11-extensibility-contract.mjs`](../../src/lib/kh11-extensibility-contract.mjs) y [`src/lib/kh11-mi-acompanamiento-core.mjs`](../../src/lib/kh11-mi-acompanamiento-core.mjs):
  - Reconcilian concesiones con `estado` canónico `'activo'` (conservando compatibilidad con fixtures `'activa'`) y fecha de expiración `expira_at ?? vigencia_hasta ?? expira_en`.
  - `evaluatePriorRightsRecognition` asigna y descuenta cuantitativamente `unidadesRequeridas` por nodo desde `remainingUnitsByRight` sin doble asignación entre nodos; ante cobertura parcial reporta `unidadesReconocidas`, `unidadesFaltantes` y `motivo: 'unidades_insuficientes'` sin excluir de cobro el nodo incompleto.
  - No se implementó orquestador de Fase 2 (`DP-013`/`DP-014` siguen diferidos).

---

## 2. Excepciones y deudas P1 explícitamente registradas

1. **Despliegue productivo pendiente de autorización separada:** los cambios R1 en `app_reservas` (`e4164a4`) y `app_formacion` están verificados y compilados localmente/en pruebas aisladas; producción conserva `formacion_web` (`5a762f1`) y `reservas_web` (`e376a07`) hasta autorización explícita de reconstrucción.
2. **Pruebas `payments/intents` contra PostgreSQL real omitidas en suite local (`3` de `169` en `app_reservas`):** permanecen marcadas `skip` cuando no se ejecuta contra un contenedor PostgreSQL de laboratorio (ya cubiertas históricamente en laboratorio EF-PG).
3. **Comercialización pública y Wompi Sandbox:** se mantiene `WOMPI_ONLINE_ENABLED` bajo llaves `test` sin comercialización pública ni compras reales, fuera de alcance de R1.
4. **Orquestador de rutas compuestas de Fase 2 (`DP-013`) e Iwagé Conecta:** diferidos fuera del alcance de Fase 1.


---

## 3. Adenda KH-11.10-R1 (R1-11 a R1-14) — Reconciliación bilateral complementaria

### R1-11 — Disponibilidad efectiva del prestador y cobertura real de conflictos
- **Validación completa de agenda (`app_formacion` y `app_reservas`):**
  - `src/pages/api/mi-aprendizaje/acompanamiento.ts` valida habilitación activa para recurso y modalidad, duración exacta contratada (`duracion_minutos`), vigencia del derecho, bloqueos explícitos (`capacidad_json.bloqueos` → `422 specialist_blocked_slot`), excepciones por fecha (`capacidad_json.excepciones` → `422 outside_specialist_availability`) y franjas semanales en zona horaria IANA.
  - En `app_reservas` (`reserva-acompanamiento.ts`), `findOverlappingActiveReservation` sustituyó la consulta limitada a `limit: 500` por paginación iterativa acotada temporalmente con margen `MAX_PROVIDER_BUFFER_MS` (`240 min`) y bloqueo transaccional `pg_advisory_xact_lock` por `prestador_operativo_id`.
- **Cobertura documentada frente a verticales legacy e Iwagé Conecta:**
  - Los conflictos transversales cubren **todas** las reservas activas (`confirmada`, `reprogramada`) de `reservas_acompanamiento` sin distinción de recurso, SKU o marca que compartan `prestador_operativo_id`.
  - Las reservas históricas de alojamientos y experiencias en la colección legacy `reservas` (`disponibilidades` / `ocuparSlot` en `app_reservas/src/lib/disponibilidad.ts`) se indexan por `recurso_reservable` sin vínculo uniforme a `prestador_operativo_id`. La unificación transversal entre verticales queda preparada como frontera de integración futura para **Iwagé Conecta** mediante el identificador canónico `prestador_operativo_id` y el contrato de capacidad, **sin implementar Iwagé Conecta en esta fase**.

### R1-12 — Eventos durables del ciclo de prestación
- **Emisión transaccional en Reservas:** [`reserva-acompanamiento.ts`](../../../app_reservas/strapi/src/api/reserva-acompanamiento/controllers/reserva-acompanamiento.ts) persiste eventos `kh11.booking-event.v1` en `eventos_outbox_json` dentro de la misma transacción DB para los 7 hitos: `reserva.confirmada`, `reserva.reprogramada`, `reserva.cancelada_beneficiario`, `reserva.cancelada_especialista`, `reserva.no_show`, `reserva.prestada` y `reserva.sustituida`, conservando `reservationCodigo`, `derechoId`, `beneficiarioSubjectKey`, `operacionId`, `prestacionId` y `versionMonotonica`.
- **Despacho y recepción idempotente:** [`kh11-booking-events-dispatcher.mjs`](../../../app_reservas/src/lib/kh11-booking-events-dispatcher.mjs) envía HMAC hacia [`POST /api/integrations/reservas/booking-event`](../../src/pages/api/integrations/reservas/booking-event.ts), marcando `delivered` solo tras confirmar HTTP `2xx` + `{ ok: true }`. En Formación, el receptor verifica firma, titularidad, idempotencia (`evt_<eventId>`) y monotonía antes de actualizar el ledger (`consumir`/`restituir`/`penalizar`/`comprometer`) y proyectar el estado en `expedientes-acompanamiento` sin emitir competencia por mera asistencia.

### R1-13 — Persistencia y recuperación de sesiones en Mi Acompañamiento y Studio
- [`kh11-sessions-projection.ts`](../../src/lib/kh11-sessions-projection.ts) consolida la lista viva de reservas desde Reservas (`action: 'listar'`), los derechos/retenciones pendientes en Formación y los acuerdos compartidos de `expedientes-acompanamiento`, conectándose tanto en `/mi-aprendizaje/acompanamiento` (`GET` API + SSR) como en `/operacion/acompanamientos`.
- Permite al especialista visualizar sus reservas asignadas antes de crear expediente y crearlo en línea con notas compartidas vs. restringidas separadas; preserva visibilidad tras recarga/re-login/reinicio del servidor y expone estado recuperable visible (`syncStatus: 'degraded'`) ante fallos de consulta a Reservas.

### R1-14 — Reconciliación financiera persistente
- Esquema aditivo en `reserva-acompanamiento` (`orden_id`, `linea_id`, `componente_id`, `aliado_reservas_id`, `autor_id`, `unidad_consumida`, `fecha_compra_iso`, `prestada_at`, `periodo_liquidable`, `politica_economica_json`, `atribucion_economica_json`).
- [`kh11-reconciliacion.ts`](../../../app_reservas/src/pages/api/admin/liquidaciones/kh11-reconciliacion.ts) falla explícitamente con `502 finance_upstream_query_failed` si Strapi falla, excluye pendientes, diferencia compra/reserva/prestación/período, distingue `simulacion`, `autorizacion`, `ejecucion` y `conciliacion` en devoluciones parciales e implementa `action: 'liquidar'` idempotente preservando liquidaciones pagadas intactas.
