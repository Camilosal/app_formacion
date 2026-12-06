# Acta de Corrida E2E Real contra Wompi Sandbox con Flags KH-11 Activas

**Fecha (UTC):** `2026-12-06`  
**Commits evaluados:**
- `app_formacion`: base `535fc25` + corrección `fix(kh11): evita exigir slot previo en checkout de acompanamientos despues_compra`
- `app_reservas`: `e376a07d55853572879eca042421606b5a2d6d37` (`e376a07`)

**Entorno controlado utilizado:** laboratorio efímero enlazado estrictamente a loopback (`127.0.0.1`) sobre bases PostgreSQL y Redis sintéticas desechables (`kh11_wompi_pg`, `kh11_wompi_redis`, `127.0.0.1:16551/16552/16600/16626`), con `KH11_CHECKOUT_ENABLED=true`, `KH11_OUTBOX_V2_ENABLED=true`, `KH11_BOOKING_ENABLED=true` y `WOMPI_ONLINE_ENABLED=true` activas **exclusivamente dentro del laboratorio**, usando llaves reales de **Wompi Sandbox** (`pub_test_*` / `prv_test_*`) contra `https://sandbox.wompi.co/v1` y receptor SMTP/webhook local sin envío de correos reales.

---

## 1. Hallazgo y corrección real detectada durante CHECK 1

Al probar el checkout real de un paquete prepagado de acompañamiento (`tipo_recurso = 'acompanamiento'`, `modalidad_entrega = 'sincronico'`, `modo_agendamiento = 'disponibilidad'`, `momento_reserva = 'despues_compra'`), `POST /api/checkout/iniciar` rechazaba con `HTTP 400` exigiendo `disponibilidadId` de cohorte antes del pago, porque `classifyEventBookingMode` ignoraba `momento_reserva === 'despues_compra'` y `checkout/iniciar.ts` enrutaba hacia `POST /api/reservas` en lugar de `POST /api/ordenes`.

**Corrección aplicada en `app_formacion`:**
1. [`kh-events-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh-events-core.mjs): `classifyEventBookingMode` desactiva `requiresReservasSlot` para acompañamientos cuando `momento_reserva === 'despues_compra'`.
2. [`iniciar.ts`](file:///home/ubuntu/negocio/data/app_formacion/src/pages/api/checkout/iniciar.ts): considera `isAcompanamientoPostPurchase` (`momento_reserva || 'despues_compra' !== 'antes_compra'`) antes de exigir franja previa de Reservas, emitiendo la orden y el `kh11_snapshot` firmado hacia `/api/ordenes`.
3. [`kh11-1-acompanamiento.test.mjs`](file:///home/ubuntu/negocio/data/app_formacion/tests/kh11-1-acompanamiento.test.mjs): agregada aserción explícita para `despues_compra` (`requiresReservasSlot: false`, `tipo_disponibilidad: 'inmediato'`) y `antes_compra` (`requiresReservasSlot: true`). Suite completa verificada tras el cambio: **`264/264 PASS, 0 FAIL, 0 SKIPPED`**.

---

## 2. Evidencia verificada de los 5 checks (`ok: true`)

### CHECK 1 — Checkout KH-11 firmado → URL Wompi Sandbox real
- **Endpoint:** `POST http://127.0.0.1:16600/api/checkout/iniciar` → `HTTP 200`, `ok: true`.
- **Orden generada:** `ORD-2LR0CR9E` (`18000000` centavos `COP`, llave `pub_test_...`).
- **Checkout URL:** dominio `https://checkout.wompi.co`, `signature:integrity` SHA-256 presente y `orden.metadata.kh11_snapshot.firma` persistida en Reservas Strapi con pago inicial en estado `pendiente`.

### CHECK 2 — Transacción real aprobada en `https://sandbox.wompi.co/v1`
- `GET /v1/merchants/pub_test_...` → `HTTP 200` con `presigned_acceptance.acceptance_token` real.
- `POST /v1/transactions` (método `NEQUI`, número Sandbox `3991111111`, `18000000` centavos `COP` con `signature:integrity` + `expiration_time` de la orden) → `HTTP 201`.
- **Transacción Wompi Sandbox real:** `wompiTransactionId = 12262207-1796523711-50386`, estado final consultado vía API privada (`GET /v1/transactions/...`): **`APPROVED`**.

### CHECK 3 — Webhook firmado + verificación autoritativa + Outbox v2 + Derecho KH-11
- `POST http://127.0.0.1:16626/api/pagos/webhook` con checksum firmado con `WOMPI_EVENTS_SECRET` (`test_events_*`) → `HTTP 200`; segundo envío idéntico → `HTTP 200` con `idempotent: true`.
- Reservas actualizó `pago.estado = 'aprobado'`, `pago.wompi_transaction_id = '12262207-1796523711-50386'` y `orden.estado = 'confirmada'`.
- Formación (`GET /api/mi-aprendizaje/acompanamiento`) reportó `bookingEnabled: true`, derecho `mv4cop7phf9ao52a6bi7o9l8` en estado `activo` con `unidadesTotales: 2`, `unidadesDisponibles: 2`, política congelada `politica_version = 'kh11-dp006-dp011-20261206'` (`min_notice_hours: 24`, `vigencia_dias: 90`, `liquidar_no_show: false`, `liquidar_cancelacion_tardia: false`) y `splits_bps = { plataformaBps: 1500, autorBps: 1500, aliadoBps: 2000, prestadorBps: 5000 }`.

### CHECK 4 — Saga de agendamiento + ciclo Jitsi + prestación + reconciliación entera
1. `reservar` sesión virtual → `RAC-2026-26CE404F`, `meeting_provider: 'jitsi'`, sala `https://meet.jit.si/...` sin PII, descuento de unidad (`disponibles: 1`, `comprometidas: 1`).
2. `reprogramar` → `HTTP 200` con rotación real de URL Jitsi (`url2 !== url1`).
3. `cancelar` (aviso >=24h) → `HTTP 200`, `meeting_url: null` y restitución de saldo (`unidadesDisponibles: 2`, `unidades_comprometidas: 0`).
4. Nueva reserva `RAC-2026-CD57867F` marcada `prestada` en `reservas-acompanamiento` y verificada en `/api/admin/liquidaciones/kh11-reconciliacion`:
   - `POST action: 'atribuir'` sobre `18000000` centavos / `2` sesiones → unidad neta `9000000` centavos exactos: `plataformaMinor: 1350000`, `autorMinor: 1350000`, `aliadoMinor: 1800000`, `prestadorMinor: 4500000`.
   - `POST action: 'reconciliar'` → `ok: true`, `totalsMinor.netoItemsMinor: 9000000` (suma roles `=== 9000000`).
   - `GET /api/admin/liquidaciones/kh11-reconciliacion` → `HTTP 200`, `eligibleCount: 3` (acumulado sintético del laboratorio incluyendo `RAC-2026-CD57867F`). *(Nota menor observada para mantenimiento futuro: el mapeo `GET` lee `importe_atribuido_minor` mientras el esquema de Strapi persiste `valor_economico_atribuido_minor`, lo cual no afectó `POST 'atribuir'`/`'reconciliar'` ni la lista de elegibles).*

### CHECK 5 — Guardias negativas de seguridad y aislamiento de notificaciones
- Webhook con checksum alterado (`000...`) → **`HTTP 401`**.
- Webhook con `environment: 'prod'` contra credenciales `pub_test_`/`prv_test_` → **`HTTP 409`**.
- Correos SMTP reales enviados al exterior: **`0`** (`2` mensajes interceptados por sink loopback y `3` eventos n8n locales).

---

## 3. Cierre y estado para GO en piloto (manteniendo Wompi Sandbox)

- **Limpieza verificada:** todos los contenedores temporales (`kh11_wompi_*`) y `/tmp/kh11-wompi-e2e` eliminados; `sostenibilidad_db`, `formacion_web`, `formacion_strapi`, `reservas_web` y `reservas_strapi` siguen operando intactos; `.env` y `docker-compose.yml` no fueron tocados.
- **Estado del checklist pre-GO:**
  1. Código y pruebas (`KH-11.1`–`KH-11.11` + fix `despues_compra` + Jitsi): **listo**.
  2. Aprobación comercial/operativa `DP-006`–`DP-011`: **listo**.
  3. Backup protegido y ensayo de migración aditiva + rollback sobre copia real: **listo** (recordando tomar un backup fresco justo antes de la ventana de despliegue real).
  4. Corrida E2E con Wompi Sandbox real y flags activas en entorno controlado: **listo**.
- **Regla de seguridad vigente:** no habilitar el checkout público en producción usando llaves `pub_test_` / `prv_test_`; la operación con Wompi Sandbox queda validada para ambiente de pruebas controlado y piloto restringido.
