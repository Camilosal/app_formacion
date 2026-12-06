# Especificación Técnica — KH-12 Fase 2C (`KH-12.7`): Integración Activa con Tiendas del Ecosistema

- **Fecha:** 2026-12-06
- **Proyectos:** `app_formacion` + `app_reservas`
- **Referencia arquitectónica:** [`ADR-010`](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) (`D-KH12-03`, `D-KH12-04`), [`00-plan-maestro-epicas-backlog-kh12.md`](./00-plan-maestro-epicas-backlog-kh12.md).

---

## 1. Resiliencia y caché distribuida de tiendas (`KH-12.7.1`)

- **`app_formacion/src/lib/kh12-routes-loader.ts`**:
  - `fetchReservasEcosystemCatalog()` consulta `GET /api/recursos?solo_elegibles_rutas=true` en `app_reservas` (timeout `5000ms`), almacenando caché fresca en memoria (`60s`) y en Redis (`frm:kh12:reservas_catalog_v1`, `90s`), más respaldo *stale-while-revalidate* (`frm:kh12:reservas_catalog_stale_v1`, `1800s`).
  - Ante caída o timeout de `app_reservas`, degrada con `degraded: true`, `staleFallback: true/false` y devuelve HTTP `200` sin interrumpir `/rutas/[slug]` ni `/mi-aprendizaje`.
- **`app_formacion/src/lib/kh12-routes-core.mjs` y `src/pages/rutas/[slug].astro`**:
  - Hidrata `precioReferenciaCop`, `monedaReferencia`, `disponibleTienda`, `estadoSincronizacionOrigen` y enlaces salientes con trazabilidad completa (`utm_source=formacion`, `utm_medium=ruta`, `ruta_slug`, `nodo_codigo`).

---

## 2. Webhook HMAC idempotente desde `app_reservas` (`KH-12.7.2`)

- **Contrato `kh12.store-sync.v1`:**
  - Firmado con `FORMACION_RESERVAS_HMAC_SECRET` (`signFormacionCanonical` / `verifyCanonicalRequest` usando headers `X-Formacion-Timestamp` y `X-Formacion-Signature`, ventana `+-300s`).
  - Identificador determinista `rsv_store_${sha256(['kh12-store-sync-v1', ordenCodigo || reservaCodigo, recursoSlug, estadoDestino])}`.
  - Mapeo de estados:
    - `bien_fisico_tienda` (`2a`): `payment.approved` / `order.confirmed` → `adquirido`.
    - `servicio_fisico_tienda` (`2b`): `payment.approved` / `order.confirmed` / `reservation.confirmed` → `reservado`; `reservation.completed` → `realizado`.
- **Emisores en `app_reservas`:**
  - `src/lib/kh12-store-sync-core.mjs` y `src/lib/kh12-store-webhook.ts`.
  - Conectado de forma no bloqueante en `src/pages/api/ordenes/index.ts`, `src/pages/api/pagos/webhook.ts` y `src/pages/api/admin/reservas/[id]/estado.ts`.
- **Receptor en `app_formacion`:**
  - `src/pages/api/integrations/reservas/route-node-sync.ts` y `src/lib/kh12-store-sync-core.mjs`.
  - Idempotente vía Redis (`frm:kh12:store_sync_evt:<eventId>`, `SET NX EX 604800`) y verificación por `event_id` en `proyecto.metadata_json.nodos_externos`.
  - Correlaciona al titular (`reservasUserId` / `reservasClienteId` / `email`) y actualiza únicamente `metadata_json.nodos_externos[nodoCodigo]`, preservando intacta la compuerta `PED-01` (nunca marca hitos ni `cierre_logro`).
