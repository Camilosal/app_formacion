# Especificación Técnica — KH-12 Fase 2B (`KH-12.6`): Paquete Comercial de Ruta y Checkout Incremental sin Doble Cobro

- **Fecha:** 2026-12-06
- **Proyecto:** `app_formacion` + `app_reservas`
- **Referencia arquitectónica:** [`ADR-010`](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) (`D-KH12-04`, `D-KH12-07`), [`00-plan-maestro-epicas-backlog-kh12.md`](./00-plan-maestro-epicas-backlog-kh12.md).

---

## 1. Propósito y fronteras de Fase 2B

Habilitar la adquisición comercial opcional de una **Ruta de Conocimiento Aplicado** como **paquete incremental** garantizando:
1. **Cero doble cobro:** todo `recurso_interno` o `acompanamiento` ya cubierto por una `concesion-acceso` o un `derecho-acompanamiento` vigente del usuario se excluye del cobro (`$0`), reutilizando `evaluatePriorRightsRecognition` (`kh11-extensibility-contract.mjs`).
2. **Separación estricta de tienda física (`D-KH12-04`):** los nodos `bien_fisico_tienda` (`2a`) y `servicio_fisico_tienda` (`2b`) se informan en el desglose como ítems gestionados por separado en tienda/Reservas y nunca entran al cálculo comercial ni al descuento del paquete educativo.
3. **Resolución de monto cero y descuentos multicomponente firmados:**
   - Si no faltan recursos de conocimiento: respuesta idempotente `nadaPorPagar: true`.
   - Si solo faltan recursos gratuitos y hay sesión autenticada: activación directa vía `concesiones-acceso/procesar-evento` (`origenActivacion: 'gratis'`).
   - Si faltan recursos pagos: generación de snapshot `kh11.quote.v1` firmado con HMAC (`politicas_ref.es_paquete_ruta = true`) procesado por `/api/ordenes` en `app_reservas` y despachado al finalizar el pago como eventos v2 deterministas con `origenActivacion: 'paquete'`.

---

## 2. Cambios por repositorio

### 2.1 `app_formacion`
- **`strapi/src/api/ruta-conocimiento/content-types/ruta-conocimiento/schema.json`**: atributo aditivo `oferta_paquete_json` (`habilitado`, `codigo`, `titulo`, `descuento_pct`, `incluir_opcionales`, `descripcion`).
- **`src/lib/kh12-commerce-core.mjs` + `.d.mts`**:
  - `normalizeRoutePackageOffer(raw, ruta)`
  - `quoteRouteAcquisition(...)`: integra `evaluatePriorRightsRecognition`, `evaluateReleaseReadiness`, `resolveOfferReservasSlug` y `buildAcquisitionQuoteSnapshot` + `signAcquisitionSnapshot`. Calcula descuentos exactos por componente en unidades menores compatibles con COP enteros.
- **`src/pages/api/checkout/ruta.ts`**:
  - `GET`: cotización incremental autenticada o anónima (`previewQuote`).
  - `POST`: validación de habilitación del paquete, ruta gratuita sin pasarela, o emisión de snapshot firmado hacia `${RESERVAS_API}/api/ordenes` (`KH11_CHECKOUT_ENABLED`).
- **`strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts`**: validación de monto neto descontado únicamente cuando `isActivation`, `origenActivacion === 'paquete'` (o `isRoutePackage === true`), `snapshotId` presente y `0 <= descuentoMinor <= expectedCents`.
- **UI Studio y pública**:
  - `src/pages/api/operacion/rutas/[slug].ts` y `src/pages/operacion/rutas/[slug].astro`: edición de `oferta_paquete_json`.
  - `src/pages/rutas/[slug].astro`: tarjeta lateral *"Paquete incremental"* con desglose de derechos previos excluidos (`$0`), faltantes, ahorros y formulario de checkout.

### 2.2 `app_reservas`
- **`src/pages/api/ordenes/index.ts`**: cuando `verifiedKh11Snapshot` corresponde a un paquete KH-12 (`politicas_ref.es_paquete_ruta`), exige correspondencia 1:1 de los ítems contra `snapshot.lineas[].componentes[]`, calcula el precio de cada línea desde `comp.total_minor / 100` y valida `orderCents === verifiedKh11Snapshot.total_minor`. En órdenes confirmadas inmediatas con `KH11_OUTBOX_V2_ENABLED`, despacha `dispatchFormacionSnapshotEvents`.
- **`src/lib/formacion-outbox-core.mjs` & `src/lib/formacion-enrollment-outbox.ts`**: preserva `descuentoMinor`, `precioUnitarioMinor`, `isRoutePackage`, `paqueteRutaSlug`, `paqueteCodigo` y asigna `origenActivacion = 'paquete'` en eventos v2 derivados de snapshots de ruta.
