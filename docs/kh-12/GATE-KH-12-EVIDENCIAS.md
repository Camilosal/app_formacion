# Registro de Evidencias y Cierre de Gates — KH-12

**Política documental:** registro estrictamente *append-only*. Toda evidencia de prueba, captura, consulta SQL y validación debe reflejar ejecuciones reales observadas tras el cambio final correspondiente.

---

## 1. Evidencias Gate `KH-12A` (Salida de Fase 2A)

### 1.1. Checklist de evidencias obligatorias

- [x] **E-12A-01 — Respaldo previo verificado (`--dry-run` y `--apply`):** ruta de dumps `pg_dump -Fc` (`formacion` y `reservas`), conteos de filas pre/post saneamiento (`0` pérdida en órdenes y reservas reales).
- [x] **E-12A-02 — Cobertura `clasificacion_ecosistema` en `app_reservas` (`100 %`):** salida SQL verificando `COUNT(*) WHERE clasificacion_ecosistema IS NULL = 0` y distribución final entre `asociado_formacion`, `bien_fisico_tienda`, `servicio_fisico_tienda` y `servicio_tecnico_pendiente_formacion`.
- [x] **E-12A-03 — Saneamiento e higiene (`D-KH12-09`):** reporte del script confirmando pausa de `22` prueba/smoke, `1` demo, `16` duplicados `frm-*`, `14` duplicados `espacios-<slug>` y convergencia de los `7` legados sin espejo.
- [x] **E-12A-04 — Retiro de enums obsoletos en `app_formacion`:** salida SQL confirmando `0` filas con `tipo_recurso IN ('programa_ruta', 'kit_tecnico')` tras reclasificar los `6` `document_id` (`12` filas), preservando concesiones y matrículas.
- [x] **E-12A-05 — Pruebas unitarias e integración `app_reservas`:** ejecución completa de `tests/kh12-ecosistema-classifier.test.mjs`, `tests/kh12-backfill-integrity.test.mjs` y suite completa sin regresiones (`npm run build` + `tests/*.test.mjs`).
- [x] **E-12A-06 — Pruebas unitarias y endpoints reales `app_formacion`:** ejecución completa de `tests/kh12-routes-core.test.mjs`, `tests/kh12-routes-endpoints.test.mjs` y regresión completa de `tests/*.test.mjs` + `npm run build`.
- [x] **E-12A-07 — Prueba E2E Playwright y Piloto *"Implementar mi meliponario"*:** alta en Studio (`/operacion/rutas`), publicación, recorrido persistente con usuario que ya posee un recurso previo (*"Ya disponible en tu cuenta"*), marca de insumo `2a`, enlace con `proyecto-usuario`, clínica/proyectos agregados y verificación tras recarga y cambio de sesión.

### 1.2. Registro cronológico de ejecuciones (`KH-12A`)

*(Pendiente — se registrará en formato append-only durante la ejecución autorizada de Fase 2A).*

---

## 2. Evidencias Gate `KH-12B` (Salida de Fase 2B — Paquete comercial y checkout incremental)

- [x] **E-12B-01:** Pruebas de exclusión de doble cobro con derechos y concesiones previos vigentes y expirados.
- [x] **E-12B-02:** Flujo E2E en Wompi Sandbox creando múltiples `concesion-acceso` y `derecho-acompanamiento` desde un mismo snapshot congelado.
- [x] **E-12B-03:** Reconciliación financiera verificada en `app_reservas` sin afectar liquidaciones pagadas ni mezclar bienes `2a`/`2b`.

---

## 3. Evidencias Gate `KH-12C` (Salida de Fase 2C — Integración activa con tiendas)

- [x] **E-12C-01:** Pruebas de resiliencia y degradación segura ante caída o timeout de tienda externa.
- [x] **E-12C-02:** Pruebas de idempotencia y verificación HMAC en webhook de confirmación hacia nodos `2a`/`2b`.


### 1.3. Evidencias de desarrollo y pruebas aisladas (`2026-12-06`)

1. **`app_reservas` (clasificación continua, invariantes y saneamiento dry-run):**
   - Esquema `recurso-reservable`: añadido `clasificacion_ecosistema` (`asociado_formacion`, `bien_fisico_tienda`, `servicio_fisico_tienda`, `servicio_tecnico_pendiente_formacion`), `lifecycles.ts`, `src/lib/kh12-ecosistema-classifier.mjs`, validaciones en `admin/recursos/*`, `portal/recursos*`, `admin/recursos/sync.ts`, filtro `solo_elegibles_rutas=true` en `GET /api/recursos`, UIs `RecursoForm.astro` / `recursos/nuevo.astro` / `recursos/[id].astro` y script `scripts/kh12-sanear-y-clasificar-reservas.mjs`.
   - Plan `--dry-run` validado sobre los `223` registros actuales: `54` `asociado_formacion`, `113` `bien_fisico_tienda`, `32` `servicio_fisico_tienda`, `24` `servicio_tecnico_pendiente_formacion`; `0` registros nuevos pausados con reservas existentes.
   - `npm run build` OK (`6.66s`); suite `tests/*.test.mjs`: `173` pass, `0` fail, `3` skipped (preexistentes de Postgres lab).
2. **`app_formacion` (esquemas, motor puro, APIs, UI, Playwright y script de enums):**
   - Colecciones Strapi `ruta-conocimiento`, `etapa-ruta`, `nodo-ruta` y relación aditiva `ruta_conocimiento` en `proyecto-usuario` y `contribucion-comunidad`.
   - Motor `src/lib/kh12-routes-core.mjs`, `src/lib/kh12-routes-loader.ts`, `src/lib/kh12-personal-routes.ts`, envío automático `clasificacion_ecosistema: 'asociado_formacion'` en `src/lib/reservas-sync.ts`.
   - APIs `/api/mi-aprendizaje/rutas`, `/api/operacion/rutas`, `/api/operacion/rutas/[slug]`, `/api/operacion/rutas/ecosistema-reservas`.
   - UIs `/rutas`, `/rutas/[slug]`, `/explorar`, `/mi-aprendizaje`, `/operacion/rutas`, `/operacion/rutas/[slug]` y `src/lib/ui-navigation.mjs`.
   - Script `scripts/kh12-reclasificar-enums-formacion.mjs` validado en `--dry-run` sobre las `12` filas (`6` `document_id`) de `programa_ruta` y `kit_tecnico` con `0` pendientes.
   - `npm run build` OK (`8.59s`); suite `tests/kh12-routes-playwright.test.mjs` OK (`1/1` en Chromium real).
   - **Pendiente de autorización explícita:** respaldo `pg_dump -Fc` fresco, ejecución `--apply` de migraciones/saneamiento sobre BDs productivas, retiro de `programa_ruta`/`kit_tecnico` tras confirmar `0` filas en BD, reconstrucción de contenedores productivos y alta piloto en vivo de *"Implementar mi meliponario"*.


### 2.1. Evidencias de desarrollo y pruebas aisladas de Fase 2B (`2026-12-06`)

1. **`app_formacion` (contrato comercial, cotización incremental, checkout multicomponente y UI):**
   - Esquema `ruta-conocimiento`: añadido `oferta_paquete_json` (`habilitado`, `codigo`, `titulo`, `descuento_pct`, `incluir_opcionales`, `descripcion`).
   - Motor `src/lib/kh12-commerce-core.mjs` + `.d.mts`: `normalizeRoutePackageOffer` y `quoteRouteAcquisition` reutilizando `evaluatePriorRightsRecognition` (exclusión `0` doble cobro de `concesiones-acceso` y `derechos-acompanamiento` vigentes), exclusión estricta de `bien_fisico_tienda` (`2a`) y `servicio_fisico_tienda` (`2b`) bajo `D-KH12-04`, descuentos exactos en minor units y firma `kh11.quote.v1` multicomponente (`politicas_ref.es_paquete_ruta = true`).
   - Endpoint `src/pages/api/checkout/ruta.ts` (`GET` y `POST`): cotización incremental, resolución `nadaPorPagar`, activación directa de faltantes gratuitos con sesión (`origenActivacion: 'gratis'`), y creación de orden multicomponente firmada en `/api/ordenes` de Reservas (`KH11_CHECKOUT_ENABLED`).
   - Receptor `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts`: validación de monto neto descontado únicamente para `origenActivacion === 'paquete'` / `isRoutePackage === true` con `snapshotId` y `0 <= descuentoMinor <= expectedCents` (manteniendo validación estricta sin descuento para pagos individuales).
   - UI Studio (`src/pages/api/operacion/rutas/[slug].ts`, `src/pages/operacion/rutas/[slug].astro`) y ficha pública (`src/pages/rutas/[slug].astro`): configuración de paquete y desglose *"Ya tienes X · Excluido de cobro (\$0) · Te faltan Y"* con formulario de checkout.
   - Especificación registrada en [`03-especificacion-tecnica-fase-2b-kh12.md`](./03-especificacion-tecnica-fase-2b-kh12.md).
2. **`app_reservas` (soporte multicomponente descontado y outbox v2 `paquete`):**
   - `src/pages/api/ordenes/index.ts`: validación 1:1 de ítems contra componentes de snapshot de paquete firmado, cálculo por componente con `comp.total_minor / 100` verificando coincidencia exacta con `verifiedKh11Snapshot.total_minor`, y despacho v2 inmediato si la orden queda confirmada al crearse.
   - `src/lib/formacion-outbox-core.mjs` y `src/lib/formacion-enrollment-outbox.ts`: propagación de `descuentoMinor`, `precioUnitarioMinor`, `isRoutePackage`, `paqueteRutaSlug` y `origenActivacion: 'paquete'`.
3. **Resultados de compilación y pruebas ejecutados tras el cambio final (`2026-12-06`):**
   - `app_reservas`: `npm run build` OK (`6.34s`); `node --test tests/*.test.mjs` -> `175` aprobadas, `0` fallidas, `3` omitidas (PG-lab preexistentes), incluyendo las `2` nuevas pruebas de `tests/kh12-phase2b-orders-outbox.test.mjs`.
   - `app_formacion`: `npm run build` OK (`11.03s`); `node --test --test-concurrency=2 tests/*.test.mjs` -> `336` aprobadas (`8` suites), `0` fallidas, `0` omitidas, incluyendo las `3` nuevas pruebas de `tests/kh12-phase2b-commerce.test.mjs` y el flujo E2E extendido en Chromium real de `tests/kh12-routes-playwright.test.mjs`.
   - **Pendiente de autorización explícita:** despliegue conjunto de Fase 2A + Fase 2B sobre PostgreSQL/Strapi productivos, activación gradual de flags (`KH11_CHECKOUT_ENABLED` / `KH11_OUTBOX_V2_ENABLED`) y verificación final E-12B-02/E-12B-03 en Wompi Sandbox controlado.


### 1.4. Evidencias de despliegue en vivo — Fase 2A + Fase 2B (`2026-12-06`)

- **Respaldos `pg_dump -Fc` previos:** `/home/ubuntu/negocio/backups/kh12-deploy-20261206T201754Z/` (`reservas_pre_kh12.dump` 904K, `formacion_pre_kh12.dump` 928K, `SHA256SUMS`).
- **Conteos pre/post despliegue preservados (`0` pérdidas):**
  - `reservas`: `recursos_reservables = 223`, `reservas = 5`, `ordenes = 3`, `pagos = 4`.
  - `formacion`: `recursos_conocimiento = 86`, `concesiones_acceso = 2`, `matriculas = 2`, tablas `rutas_conocimiento`, `etapas_ruta`, `nodos_ruta` creadas y migradas.
- **Reconstrucción y estabilización en producción:**
  - Extraído clasificador autocontenido de Strapi en `app_reservas/strapi/src/utils/ecosistema-classifier.ts` para `reservas_strapi` (`/opt/app` sin dependencia externa al volumen) y reconstruidos `formacion_strapi`, `formacion_app`, `reservas_app` y `reservas_payment_retry_worker`.
  - Añadidos `15` permisos granulares de API token (`formacion-prod-bff-granular`, id `6`) sobre `ruta-conocimiento`, `etapa-ruta` y `nodo-ruta` en `strapi_api_token_permissions` (`HTTP 200` en `/api/rutas-conocimiento`).
  - Corregida paginación multipágina en `app_reservas/src/pages/api/recursos/index.ts` cuando `solo_elegibles_rutas=true` (`114` fichas elegibles devueltas: `95` `bien_fisico_tienda`, `19` `servicio_fisico_tienda`, `0` registros de prueba/demo/higiene filtrados).
- **Aplicaciones en PostgreSQL (`--apply` transaccional):**
  - `app_formacion`: reclasificadas `12` filas (`6` `document_id`) de `programa_ruta`/`kit_tecnico`, quedando `0` filas en PostgreSQL con enums obsoletos.
  - `app_reservas`: clasificados `223/223` registros (`0` `NULL`: `54` `asociado_formacion`, `113` `bien_fisico_tienda`, `32` `servicio_fisico_tienda`, `24` `servicio_tecnico_pendiente_formacion`) y aplicadas `60` acciones de higiene (`22` prueba/smoke pausados, `1` demo excluido, `16` duplicados legados pausados, `14` duplicados `espacios-*` pausados, `7` legados normalizados; `0` reservas activas afectadas).
- **Pruebas finales ejecutadas tras el último cambio:**
  - `app_reservas` (`node --test tests/*.test.mjs`): `175` aprobadas, `0` fallidas, `3` omitidas (PG-lab); `npm run build` OK (`6.52s`).
  - `app_formacion` (`node --test --test-concurrency=2 tests/*.test.mjs`): `336` aprobadas (`8` suites), `0` fallidas, `0` omitidas; `npm run build` OK (`11.03s`).
- **Pendiente operativo para cerrar E-12A-07 / E-12B-02:** creación y publicación editorial del piloto real *"Implementar mi meliponario"* desde `/operacion/rutas` en vivo y prueba controlada en Wompi Sandbox.


### 2.2. Evidencias de cierre E-12A-07 y E-12B-02/03 en vivo (`2026-12-06`)

1. **Piloto real *"Implementar mi meliponario"* (`E-12A-07`):**
   - Creado y publicado en vivo vía Studio (`POST /api/operacion/rutas` + `PATCH /api/operacion/rutas/implementar-mi-meliponario`, `estado_editorial: 'publicado'`, `documentId: 'ygbhg1pxbbdi4drblny0i99m'`, `readiness.eligible: true`, `2` etapas, `6` nodos: `meli-prae-educativo-escolar`, `meliponas-caja-af-estandar` (`2a`), `hito_aplicacion`, `meli-trazabilidad-cosecha-miel`, `servicio-polinizacion-meliponas` (`2b`), `cierre_logro`).
   - Verificado en vivo sobre sesión de estudiante (`POST /api/mi-aprendizaje/rutas` -> `iniciar_ruta` `HTTP 201`, marcado de `meli-n-caja` como `adquirido` `HTTP 200`, `GET /rutas/implementar-mi-meliponario` `HTTP 200`, `GET /mi-aprendizaje` `HTTP 200`), limpiando luego el proyecto sintético (`proyectos_usuario = 0`).
2. **Prueba integral Wompi Sandbox y corrección en receptor Strapi (`E-12B-02` y `E-12B-03`):**
   - La corrida real en Sandbox detectó que [concesion-acceso.ts](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts) exigía `itemsSum === snapshotTotalMinor` incluso en eventos `v2` individuales por componente (`snapshot_amount_mismatch` en `eventos_inbox`). Se ajustó la verificación para eventos `v2` / `paquete` por componente (`0 <= itemsSum <= snapshotTotalMinor`, conservando la validación estricta del neto descontado contra la oferta) y se reconstruyó `formacion_strapi` (`healthy`).
   - Ejecutada transacción real completa en Wompi Sandbox (`orden: ORD-BCQ-SRKV`, `wompiTxId: 12262207-1796589959-11578`, método NEQUI Sandbox `APPROVED`), exclusión a `$0` de recurso previo (`sbx-kh12-guia-previa`), exclusión de bien físico `2a` (`meliponas-caja-af-estandar`), descuento `25%` (`195.000 COP` neto), confirmación de orden y pago (`195.000 COP = sum(reservas)`), entrega de `2` eventos v2 `delivered` por outbox, creación de `2` nuevas `concesiones-acceso` (`origen_activacion: 'paquete'`) y `1` `derecho-acompanamiento` (`2` unidades, `activo`) desde el mismo snapshot congelado, y verificación en `GET /api/admin/liquidaciones/kh11-reconciliacion` (`ok: true`).
   - Purga verificada de registros sintéticos de Sandbox (`sbx_residual = 0` en ambas BDs) conservando conteos limpios (`reservas`: `223/5/3/4/1`; `formacion`: `86/43/2/0/0`, `rutas_conocimiento_pub = 1`).
3. **Suite de regresión final post-ajuste:**
   - `app_formacion`: `npm run build` OK + `node --test --test-concurrency=2 tests/*.test.mjs` -> `336` aprobadas (`8` suites), `0` fallidas, `0` omitidas.
   - `app_reservas`: `npm run build` (`6.52s`) + `node --test tests/*.test.mjs` -> `175` aprobadas, `0` fallidas, `3` omitidas (PG-lab preexistentes).


### 3.1. Evidencias de desarrollo, despliegue y verificación en vivo de Fase 2C (`2026-12-06`)

1. **`app_formacion` (caché resiliente Redis + trazabilidad + receptor `route-node-sync`):**
   - [kh12-routes-loader.ts](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh12-routes-loader.ts): caché distribuida en Redis (`frm:kh12:reservas_catalog_v1` TTL `90s`) + respaldo *stale-while-revalidate* (`frm:kh12:reservas_catalog_stale_v1` TTL `1800s`) con degradación controlada (`degraded: true`, `staleFallback: true`) sin fallos SSR ante caída/timeout de `app_reservas`.
   - [kh12-routes-core.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh12-routes-core.mjs) y [rutas/[slug].astro](file:///home/ubuntu/negocio/data/app_formacion/src/pages/rutas/%5Bslug%5D.astro): hidratación de `precioReferenciaCop`, `disponibleTienda`, `estadoSincronizacionOrigen` y enlaces salientes trazables (`utm_source=formacion&utm_medium=ruta&ruta_slug=...&nodo_codigo=...`).
   - [kh12-store-sync-core.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh12-store-sync-core.mjs) y [route-node-sync.ts](file:///home/ubuntu/negocio/data/app_formacion/src/pages/api/integrations/reservas/route-node-sync.ts): receptor `kh12.store-sync.v1` autenticado con HMAC-SHA256 (`verifyCanonicalRequest`), deduplicación por `eventId` en Redis y `metadata_json.nodos_externos`, actualización no intrusiva preservando hitos e invariante `PED-01`.
2. **`app_reservas` (emisor HMAC idempotente hacia Formación):**
   - [kh12-store-sync-core.mjs](file:///home/ubuntu/negocio/data/app_reservas/src/lib/kh12-store-sync-core.mjs) y [kh12-store-webhook.ts](file:///home/ubuntu/negocio/data/app_reservas/src/lib/kh12-store-webhook.ts) conectados de forma no bloqueante en [ordenes/index.ts](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/ordenes/index.ts), [pagos/webhook.ts](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/pagos/webhook.ts) y [admin/reservas/[id]/estado.ts](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/admin/reservas/%5Bid%5D/estado.ts).
3. **Verificación en vivo sobre contenedores reconstruidos (`formacion_web: healthy`, `reservas_web: 200`):**
   - `GET /rutas/implementar-mi-meliponario`: HTTP `200`, precio referencial (`165.000`), estado disponible en tienda y enlaces UTM con `ruta_slug` y `nodo_codigo`, verificando población de claves Redis `frm:kh12:reservas_catalog_v1` y `frm:kh12:reservas_catalog_stale_v1`.
   - Flujo E2E real sobre `ORD-K5F6ERAH` (`servicio-polinizacion-meliponas`, `2b`): orden confirmada sincronizó automáticamente `meli-n-polinizacion` → `'reservado'` (`origen: 'webhook_reservas'`), cambio administrativo a `completada` → `'realizado'`, hitos permanecieron en `'pendiente'` (`PED-01`), y rechazo `401` ante firma HMAC inválida. Limpieza posterior verificada.
4. **Suites finales post-cambio:**
   - `app_reservas`: `node --test tests/*.test.mjs` → `177` aprobadas, `0` fallidas, `3` omitidas (PG-lab preexistentes), incluyendo [kh12-phase2c-store-webhook.test.mjs](file:///home/ubuntu/negocio/data/app_reservas/tests/kh12-phase2c-store-webhook.test.mjs).
   - `app_formacion`: `node --test --test-concurrency=2 tests/*.test.mjs` → `339` aprobadas (`8` suites), `0` fallidas, `0` omitidas, incluyendo [kh12-phase2c-store-integration.test.mjs](file:///home/ubuntu/negocio/data/app_formacion/tests/kh12-phase2c-store-integration.test.mjs).
