# Informe de Evidencias y Cierre — `GATE-KH-03` (`AJ-09`)

- **Fecha:** `2026-11-28` / `2026-11-29`
- **Entorno evaluado:** `formacion_staging` (`formacion_staging_db`, `formacion_staging_redis`, `formacion_staging_sink`, `formacion_staging_strapi`, `formacion_staging_app` en `Node.js v26.13.1 Active LTS`) + código/pruebas unitarias de outbox en `app_reservas`
- **Veredicto `GATE-KH-03`:** **`APROBADO EN STAGING CON CONDICIÓN DE CAPACIDAD Y SANDBOX REAL`** *(Habilita continuar hacia `Gate Entrada KH-04` únicamente en staging una vez aprobados los activos reales `A-05` y atendida la recomendación de almacenamiento. **NO autoriza despliegue productivo ni habilita ventas reales.**)*
- **Actualización `GATE-KH-03` (`2026-11-29`):** **`VALIDADO INTEGRALMENTE EN STAGING CON RESERVAS_STAGING + WOMPI SANDBOX REAL`** *(Ver Sección 6: capacidad recuperada a `23 GB` libres / `89%`, stack `reservas_staging` operativo con Pasarela Wompi Sandbox real, outbox PostgreSQL verificado y UI headless Chromium `4/4`. Se mantiene `Gate Entrada KH-04` bloqueado exclusivamente por `A-05` —entrega de los 2 PDFs reales— y **producción 100% intacta/no autorizada**.)*

---

## 1. Precondición Operativa Obligatoria: Auditoría de Capacidad del Servidor

### 1.1 Mediciones Verificadas (Antes, Durante y Cierre de `KH-03`)
- **Sistema de archivos raíz (`/dev/sda1`, capacidad total `194 GB` en disco `/dev/sda` de `200 GB` sin partición libre):**
  - Al inicio de `KH-03`: **`13 GB` libres (`94%` usado)**.
  - Previo al rebuild principal (`KH-03`): **`12 GB` libres** (`12.808.028 KB`), verificando umbral operativo `>= 11 GB`.
  - Tras dos rebuilds incrementales (`strapi` + `app`): pico temporal de **`10 GB` libres (`95%` usado)**; al cierre final tras limpieza dangling y ejecución de pruebas: **`12 GB` libres (`94%` usado, `182 GB` utilizados)**.
- **Limpieza segura ejecutada (sin tocar imágenes activas, volúmenes, respaldos ni archivos de otros proyectos o producción):**
  - `docker builder prune -f --filter until=1h` -> **`0 B`** liberados (la caché compartida figuró como activa/reciente).
  - `docker image prune -f` -> **`0 B`** adicionales.
- **Desglose `docker system df` al cierre:**
  - `Images`: `43` totales (`39` activas), `40.31 GB` (`923.3 MB` reclamables, 2%).
  - `Containers`: `60` (`2.29 GB`).
  - `Local Volumes`: `25` (`12` activos), `1.868 GB` (`383 MB` reclamables, 20%).
  - `Build Cache`: `27` entradas (`9` activas), `3.88 GB` (`0 B` auto-reclamables).
  - Respaldo previo a `KH-03`: `/tmp/formacion_staging_pre_kh03.sql` (`1.2 MB`).
  - Configuración host observada: `/etc/systemd/journald.conf.d/50-cap.conf` ya limita journald (`SystemMaxUse=500M`, `SystemMaxFileSize=50M`); `/etc/docker/daemon.json` únicamente configura `builder.gc.defaultKeepStorage: 5GB` (sin `log-opts` globales aún).

### 1.2 Decisión Aplicada y Recomendación Obligatoria de Infraestructura
1. **Decisión de contención durante `KH-03`:** Por estar debajo de la referencia objetivo de `20–30 GB` libres, **se bloqueó intencionalmente levantar un nuevo stack completo `reservas_staging` (`app` + `strapi` + `pgdata`)** y se ejecutaron exclusivamente builds incrementales de `formacion_staging` y simulación determinista de Reservas en `formacion_staging_sink`.
2. **Acciones recomendadas antes de `KH-04`/cargas pesadas de binarios:**
   - **Ampliación de disco raíz o volumen dedicado Docker/privado en `>= +50 GB`** (objetivo permanente `>= 25–30 GB` libres).
   - **Rotación de logs Docker en `/etc/docker/daemon.json`** (con autorización de ventana de mantenimiento, nunca en caliente sin aprobación): `"log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "3" }`.
   - **Alertas de capacidad:** programar monitoreo en `80%` (`warning`), `85%` (`high`) y `90%` (`critical`).
   - **Auditoría con propietarios de otros frentes en el servidor:** revisar `/tmp/iwagranja-*` (`~2.4 GB` acumulados) e imágenes huérfanas de otros proyectos (`iwage-candidato`, `negocio-cafeteria_app`).

---

## 2. Estado de Pasarela Wompi Sandbox e Integración Real con `app_reservas`

- **Verificación de entorno (sin exponer secretos):** en `/home/ubuntu/negocio/.env`, `WOMPI_PUBLIC_KEY` (`pub_test_***`) y `WOMPI_PRIVATE_KEY` (`prv_test_***`) corresponden al modo **`SANDBOX(test)`**.
- **Estado honesto de validación:**
  - Las modificaciones de código del outbox durable P0 (`pago_eventos` con `target_app`, `enqueue-formacion`, `claim-due`, `complete-delivery`, `reintentar-resultados.ts`, `outbox-formacion.ts`, `reintentar-formacion-manual.ts` y `assertFormacionResourceEligibleForCheckout` en `ordenes/index.ts` y `reservas/index.ts`) quedaron implementadas y cubiertas por pruebas unitarias y de contrato.
  - **No se declara validada la transacción en vivo contra un servidor Wompi sandbox ni contra `reservas_web` productivo:** debido a la restricción de capacidad en disco (`10–13 GB` libres) no se levantó una instancia aislada completa `reservas_staging`, y la política prohíbe operar contra producción (`reservas_web`/`reservas_strapi`).
  - La validación ejecutada en vivo sobre `formacion_staging` utiliza contratos HMAC-SHA256 reales de `/api/integrations/reservas/access-grant`, `/api/checkout/iniciar` y el simulador determinista `scripts/staging-sink.mjs`.

---

## 3. Decisiones Aplicadas y Capacidades Implementadas (`KH-03`)

1. **Aprobaciones registradas (`DECISIONES-Y-AUTORIZACIONES-KH01.md`):** `D-03`, `D-04`, ratificación de `D-05` y cierre del `Gate de Entrada KH-03` (solo staging).
2. **Transacción `AccessGrant`, identidad e idempotencia dual (`5.1`, `AJ-02`, `AJ-13`):**
   - `POST /api/concesiones-acceso/procesar-evento` (`strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts` + `routes/custom-concesion-acceso.ts`, permiso 81 en `provision-staging-token.js`).
   - Resolución estricta de identidad (`reservas_user_id -> reservas_cliente_id -> iwagranja_user_id -> email`) con bloqueo sin fusión en `revision` ante conflictos (`src/lib/kh-grant-core.mjs`, `src/lib/portal-auth.ts`).
   - Idempotencia dual (`eventos_inbox.event_id` UNIQUE + `concesiones_acceso.origin_dedup_key` UNIQUE), relación `N:1` opcional con `matricula` sin resetear progreso, snapshot inmutable de licencia/versión/oferta y bloqueo a eventos tardíos fuera de orden (`ignorado_fuera_de_orden` / tombstone `revocado`).
   - Alcance explícito configurable para BioCorral (`D-03`, `IWAGRANJA_INCLUDED_SLUGS`) en `consumeSsoLogin` y `procesarEvento`; expiración sin revocar derechos independientes.
   - Reembolso `D-04`: revocación inmediata de futuras descargas/actualizaciones preservando otras concesiones vigentes, progreso, certificados, evidencias e historial comercial.
3. **Comercio, `release_readiness` y endpoints (`5.2`, `5.3`, `5.8`):**
   - `src/lib/kh-resource-loader.ts`, `POST /api/checkout/iniciar`, `POST /api/recursos/adquirir-gratis`, `POST /api/aula/inscribir-gratis`, `src/lib/reservas-sync.ts`: resolución exclusiva en backend de oferta, precio COP, moneda, licencia y versión; bloqueo de `preventa` (`409 presale_disabled_v1`); bloqueo de recursos sin binarios reales/no listos (`409 resource_not_ready`); validación de monto/moneda en eventos `pago_reservas`.
   - Adquisición gratuita no autenticada sin emitir cookie de sesión (`Set-Cookie` ausente) ni filtrar PII existente, enviando Magic Link SMTP al sink.
   - Mapeo real verificado de ediciones en `scripts/seed-kh-backfill.mjs` y `formacion_staging_db`: `CAFE-2026-12 -> cafe-cata-calibracion-taza-cafe-2026-12` y `NAT-2026-12 -> nat-diseno-experiencias-bosque-niebla-nat-2026-12` (`MELI-2026-11 -> finalizada`). Todas las **43 ofertas migradas permanecen `pausada`**.
4. **Descarga segura por `assetKey` y biblioteca consolidada (`5.4`):**
   - `GET /api/assets/[assetKey]/download` con `Cache-Control: private, no-store`, `ETag: "<sha256>"`, verificación SHA-256 en lectura desde `/app/private-files/recursos/`, evaluación semver `version_scope` (incluyendo archivadas históricas vs bloqueadas por retiro/borrador) y `401`/`403` sin filtrar rutas físicas.
   - Endurecimiento de `GET /api/descargas/[leccionId]/[bloqueIndex]` impidiendo que una matrícula legacy eluda un `AccessGrant` revocado/expirado en recursos migrados.
   - `GET /api/mi-biblioteca` y `GET /api/integrations/reservas/mi-biblioteca` consolidando múltiples orígenes por `subject_key`.
5. **Publicación operativa mínima `KH-03.4` (`5.5`):**
   - APIs autenticadas por rol/marca bajo `src/pages/api/operacion/recursos/` (`index.ts`, `versiones.ts`, `activos/upload.ts`, `ofertas.ts`, `readiness.ts`, `concesiones.ts`) + UI mínima `/operacion/recursos`.
6. **Outbox durable P0 en `app_reservas` (`5.6`, `KH-03.5`):**
   - `pago_eventos` extendida con `target_app` (`iwagranja` | `formacion`), `POST /pago-eventos/enqueue-formacion`, `GET /pago-eventos/formacion/outbox`, enrutamiento en `reintentar-resultados.ts` bajo lock Redis, endpoints operativos `GET /api/pagos/outbox-formacion` y `POST /api/pagos/reintentar-formacion-manual`, y guardrails `assertFormacionResourceEligibleForCheckout` en `ordenes/index.ts` y `reservas/index.ts`.

---

## 4. Evidencias de Pruebas Ejecutadas

### 4.1 Pruebas Unitarias y de Contrato
- **`app_formacion` (`formacion_staging_test` en `Node.js v26.13.1`):**
  - Resultado: **`49/49` aprobadas, `0` fallos, `0` omitidas** (`43` pruebas previas de `KH-01`/`KH-02` intactas + `6` bloques nuevos en [`tests/kh03-domain-and-outbox.test.mjs`](../../tests/kh03-domain-and-outbox.test.mjs) cubriendo las 6 categorías exigidas y los 9 escenarios de fallo/outbox).
- **`app_reservas` (`node:26-alpine`):**
  - Resultado: **`2/2` suites aprobadas, `0` fallos** en [`../../app_reservas/tests/formacion-outbox-kh03.test.mjs`](../../../app_reservas/tests/formacion-outbox-kh03.test.mjs) (`extractFormacionTarget`, `assertFormacionResourceEligibleForCheckout`, `buildOutboxEventForFormacion` y `deliverFormacionOutboxPayload` ante caída `503` y recuperación HMAC).

### 4.2 Verificación E2E en Vivo en `formacion_staging`
- **[`scripts/verify-kh03-staging.mjs`](../../scripts/verify-kh03-staging.mjs) -> `6/6` bloques aprobados:**
  1. `5.3-5.8`: Slugs verificados `CAFE-2026-12` y `NAT-2026-12`; `43` ofertas migradas `pausada` rechazan checkout con `409 resource_not_ready`.
  2. `KH-03.4-recurso-A`: Control cruzado de marca (`rev_granja` `403` en `espacios_plus`), creación del **Recurso sintético A** (gratuito, `abierta_cc_by_nc_sa`, con programa sintético `N:1`), bloqueo de oferta `409` sin archivo, rechazo de `preventa` (`409`), subida privada con SHA-256 y activación tras pasar `release_readiness`.
  3. `5.1-5.4-recurso-A`: Adquisición gratuita no autenticada sin cookie `Set-Cookie` ni fuga PII + correo capturado en sink SMTP + bloqueo `401` anónimo + descarga `200` autenticada con verificación exacta SHA-256 y `ETag`.
  4. `5.2-D04-D05-AJ13`: Creación del **Recurso sintético B** (pago sandbox `COP 25.000`, `uso_personal_no_redistribuible`, sin matrícula), checkout ignorando precio manipulado (`25000`), rechazo por divergencia de monto en webhook (`payment_amount_or_currency_mismatch`), compra válida sin matrícula, versionado `1.0.0` (archivada accesible) -> `1.1.0` (`minor_updates` `200`) -> `2.0.0` (`403`) -> `2.1.0` (`borrador` `403`), reembolso `D-04` (`403` inmediato), pago tardío `AJ-13` (`ignoredOutOfOrder=true`) y nueva compra independiente (`200` en `2.0.0`).
  5. `D03-identidad`: Conflicto `reservas_user_id_mismatch` en revisión sin fusionar, activación restringida `D-03` (`escuela-operacion-iwagranja`), rechazo `iwagranja_subscription_not_included` en recurso B, y expiración de suscripción sin afectar la compra independiente de recurso B.
  6. `5.4-biblioteca`: Relación `N:1` de múltiples concesiones en Recurso A, revocación parcial conservando acceso por la segunda concesión, revocación total bloqueando también la descarga legacy por matrícula (`403`), y respuesta consolidada en `/api/mi-biblioteca` y `/api/integrations/reservas/mi-biblioteca` sin rutas físicas expuestas.
- **Resiliencia ante reinicio (`formacion_staging_app`):** `docker restart formacion_staging_app` -> `health=200` y catálogo/concesiones persistentes en PostgreSQL.
- **Regresiones:**
  - `node scripts/verify-kh02-staging.mjs`: **`4/4` grupos aprobados** (sobre línea base limpia de 43 programas antes de crear fixtures KH-03).
  - `node scripts/verify-kh01-staging.mjs`: **`5/5` grupos aprobados** tras reconstrucción y `verify-kh03-staging.mjs`.
- **Producción 100% intacta:** `formacion_web`, `formacion_strapi`, `reservas_web`, `reservas_strapi` y `reservas_sync_cron` sin reinicios ni cambios; `sostenibilidad_db.formacion` con `0` tablas `recursos_conocimiento`.

---

## 5. Riesgos Residuales y Plan de Reversión (`staging`)

1. **Capacidad de disco (`12 GB` libres, `94%`):** imprescindible ejecutar ampliación `>= +50 GB` antes de levantar `reservas_staging` o cargar archivos de las Olas 1–3 (`KH-04`).
2. **Prueba en vivo con `reservas_staging` + Wompi sandbox real pendiente:** debe ejecutarse antes de autorizar cualquier pase a producción, una vez resuelta la ampliación de almacenamiento.
3. **43 recursos migrados en estado `pausada` y sin binarios reales:** continúan protegidos por `release_readiness` hasta la entrega de los PDFs reales en `KH-04` (`A-05`).
4. **Rollback en staging:** restaurar `/tmp/formacion_staging_pre_kh03.sql` en `formacion_staging_db` y revertir los archivos modificados vía git si se requiriera retroceder al cierre exacto de `KH-02`.

---

## 6. Ampliación de Evidencias — Validación en Vivo con `reservas_staging` + Wompi Sandbox Real (`2026-11-29`)

### 6.1 Recuperación de Capacidad y Despliegue Aislado de `reservas_staging`
- **Espacio en `/dev/sda1` (`194 GB`):** tras limpieza autorizada de entornos temporales cerrados, volúmenes huérfanos, caché Docker y copias de IDEs no usadas, el disco pasó de `12 GB` libres (`94%`) a `27 GB` libres (`87%`); tras construir e inicializar el stack `reservas_staging` y reconstruir `formacion_staging`, cerró en **`23 GB` libres (`89%` usado, `172 GB` ocupados)**.
- **Entorno `reservas_staging` desplegado y conectado ([`app_reservas/docker-compose.staging.yml`](../../../app_reservas/docker-compose.staging.yml)):**
  - Contenedores aislados: `reservas_staging_db`, `reservas_staging_redis`, `reservas_staging_strapi` (`127.0.0.1:1352`), `reservas_staging_app` (`127.0.0.1:4339`, llaves reales **Wompi Sandbox** `https://sandbox.wompi.co/v1` `pub_test_*` / `prv_test_*` desde `/home/ubuntu/negocio/.env` y SMTP dirigido a `formacion_staging_sink`) y `reservas_staging_retry_worker`.
  - Token granular Strapi provisionado por [`app_reservas/strapi/scripts/provision-staging-token.js`](../../../app_reservas/strapi/scripts/provision-staging-token.js) (`reservas-staging-bff-granular`, `65` permisos, expiración 90 días).
  - Variables efímeras exclusivamente en `/tmp/formacion-staging.env` y `/tmp/reservas-staging.env` (`0600`), verificando `0` archivos `.env` creados en los repositorios.
  - `formacion_staging_app` y `formacion_staging_strapi` enlazados contra `http://reservas_staging_app:4326` / `http://127.0.0.1:4339`.

### 6.2 Correcciones Identificadas y Aplicadas Durante la Integración Real
1. **[`app_reservas/src/pages/api/pagos/webhook.ts`](../../../app_reservas/src/pages/api/pagos/webhook.ts):** `dispatchFormacionPaid` pasó a `async` con `await` para garantizar persistencia en outbox `pago_eventos` antes de responder el webhook, enviando además `amountInCents`, `currency`, `paymentDocumentId` y `environment`.
2. **[`app_reservas/src/pages/api/admin/pagos/[id]/reembolsar.ts`](../../../app_reservas/src/pages/api/admin/pagos/%5Bid%5D/reembolsar.ts) y [`admin/reservas/[id]/reembolsar.ts`](../../../app_reservas/src/pages/api/admin/reservas/%5Bid%5D/reembolsar.ts):** corregido error HTTP 400 Strapi v5 (`Invalid key [object Object]`) reemplazando objeto `populate` por arreglo plano `string[]`, e incorporados `amountInCents`, `currency`, `paymentDocumentId` y `environment` en `enrollment.refunded`.
3. **[`app_reservas/src/pages/api/admin/recursos/sync.ts`](../../../app_reservas/src/pages/api/admin/recursos/sync.ts):** preservación real de `activo` y `estado_publicacion` recibidos en sincronización para evitar exposición en `/api/recursos` de recursos pausados en Formación.
4. **[`app_formacion/src/pages/api/operacion/recursos/ofertas.ts`](../../src/pages/api/operacion/recursos/ofertas.ts) e [`index.ts`](../../src/pages/api/operacion/recursos/index.ts):** agregada sincronización automática *best-effort* (`syncRecursoToReservas`) al guardar ofertas de pago/slugs de Reservas o actualizar recursos con oferta vinculada en `KH-03.4`.

### 6.3 Resultados Ejecutados Tras la Última Edición de Código
- **Unitarias `app_formacion` (en contenedor staging Node LTS):** **`49/49` aprobadas, `0` fallos, `0` omitidas** (incluyendo `tests/nginx-config.test.mjs`, `tests/kh03-domain-and-outbox.test.mjs`, `tests/kh-domain-core.test.mjs`, `tests/kh-schemas-strapi.test.mjs`, `tests/private-storage.test.mjs` y `tests/evidencias-acl.test.mjs`).
- **Unitarias `app_reservas` (`node:22-alpine`, 15 suites de pagos/outbox/sync/migraciones):** **`64/64` aprobadas, `0` fallos, `0` omitidas** (incluyendo pruebas #3 y #4 en `tests/formacion-outbox-kh03.test.mjs`, `wompi-pagos.test.mjs`, `wompi-webhook-verification.test.mjs`, `wompi-voided-review.test.mjs`, `wompi-webhook-retry-boundary.test.mjs`, `wompi-iwg-outbox.test.mjs`, `wompi-unique-index-migration.test.mjs`, `payment-intents.test.mjs`, `payment-index-preflight.test.mjs`, `admin-recursos-sync.test.mjs`, `iwagranja-reconciliation.test.mjs`, `payment-reconciliation-report.test.mjs`, `cors.test.mjs` y `redis-retry.test.mjs`).
- **Integración real PostgreSQL + Strapi (`app_reservas/tests/pago-evento-postgres.test.mjs`):** **`1/1` aprobada (`fail 0`)** contra base temporal aislada `reservas_test_kh03` (eliminada tras concluir), validando migraciones de unicidad, bootstrap Strapi, atomicidad y orden FIFO del outbox durable.
- **E2E en vivo Formación <-> Reservas <-> Wompi Sandbox ([`scripts/verify-live-reservas-wompi-staging.mjs`](../../scripts/verify-live-reservas-wompi-staging.mjs)) -> `6/6` bloques aprobados (`ok: true`):**
  1. `sync-guardrails`: sincronización real a `reservas_staging` (`frm-stg-wompi-live-1795926293922`) y bloqueo `409` en recurso pausado / ausente de `/api/recursos`.
  2. `wompi-declined`: transacción real Wompi Sandbox `12262207-1795926329-77590` (`DECLINED`) -> `pago=rechazado`, `orden=expirada`, descarga `403`.
  3. `wompi-approved-outbox-recovery`: transacción real Wompi Sandbox `12262207-1795926339-82377` (`APPROVED`) con `formacion_staging_app` detenido durante el webhook -> outbox `pago_eventos` (`pending -> delivered`) recuperado y descarga `200` con verificación `ETag`/`SHA-256`; además `reservas_staging_retry_worker` confirmó ejecución autónoma sin fallos (`inspeccionados=1 entregados=1 fallidos=0`).
  4. `wompi-void-d04-refund`: anulación real `POST /v1/transactions/:id/void` en Wompi Sandbox (`12262207-1795926339-82377 -> VOIDED`), evento `grant.revoked` entregado vía outbox y bloqueo inmediato `403` (`D-04`).
  5. `manual-resend-audit`: `401` *fail-closed* sin token y reenvío manual idempotente `200` (`res_d75f34bb98c90c1a07ae033789f0ad0ec1c671afcd1f5abaa8b9a8079260232e`) conservando revocación `403`.
  6. `smtp-capture`: `3` correos capturados en `formacion_staging_sink` entre Reservas y Formación.
- **E2E `KH-03` contra `reservas_staging` real ([`scripts/verify-kh03-staging.mjs`](../../scripts/verify-kh03-staging.mjs)) -> `6/6` aprobados.**
- **Regresión `KH-01` ([`scripts/verify-kh01-staging.mjs`](../../scripts/verify-kh01-staging.mjs)) -> `5/5` aprobados.**
- **Verificación UI headless Chromium (`playwright` + `/snap/bin/chromium`) -> `4/4` suites UI aprobadas (`0` `pageerror`, `0` `console.error`, `0` HTTP `>= 500`):**
  1. `formacion-public`: `/`, `/explorar`, `/p/ep-guia-acabados-barnizado`, `/p/cafe-cata-calibracion` (`200`, footer sin `/admin`, anónimo sin enlaces `/operacion`).
  2. `formacion-operacion`: login `stg_admin` en `/operacion/login` y tabla `#tbody-recursos` en `/operacion/recursos` renderizando `50` filas.
  3. `formacion-sso-student`: redirección SSO HMAC `/auth/sso` aterrizando en `/mi-aprendizaje` autenticado.
  4. `reservas-ui`: `/confirmacion/ORD-JGCHFYCF`, `/rastrear`, `/pagos` (`Pagos Wompi` con transacciones reales sandbox), `/pagos/revisiones` y `/ordenes` (`200`). *(Hallazgo menor: `<input type="email">` en `mi-cuenta/login.astro` bloquea en formulario HTML usuarios superadmin sin `@` pese a que `POST /api/portal/auth/login` los autentica; conviene usar credenciales formato correo en UI o `type="text"` en ese campo).*
- **Producción intacta:** `formacion_web`, `formacion_strapi`, `reservas_web`, `reservas_strapi` y `reservas_sync_cron` sin cambios ni reinicios; `sostenibilidad_db.formacion` con `0` tablas `recursos_conocimiento`.

### 6.4 Condición Vigente para `KH-04` y Producción
- Con esta ampliación quedan satisfechos en `staging` los requisitos técnicos de `KH-03` y `KH-03.4`.
- **`KH-04` permanece en Gate de Entrada pendiente exclusivamente de la autorización `A-05` y entrega de los 2 archivos PDF reales del piloto** (`tierras-protocolo-vap-propietarios` y `ep-guia-acabados-barnizado`).
- **Producción permanece 100% sin despliegue ni autorización.**

### 6.5 Cierre Técnico Complementario — Reinicio de Servicios y Clasificación de Pendientes (`2026-11-29`)
- **Capacidad actual del servidor tras builds de cierre:** **`20 GB` libres (`91%` usado)** en `/dev/sda1`.
- **Pasarela utilizada:** **Wompi Sandbox real** (`https://sandbox.wompi.co/v1`), verificado con tarjetas oficiales de prueba (`DECLINED`, `APPROVED` y anulación real `POST /v1/transactions/:id/void -> VOIDED`), no solo mocks locales.
- **Persistencia y recuperación ante reinicio de servicios:** ejecutado flujo con `formacion_staging_app` detenido (`ORD-VEJCUEEH`, transacción Wompi `12262207-1795931120-55471`), verificando `delivery_status = 'pending'` en `pago_eventos` antes y después de ejecutar `docker restart reservas_staging_strapi reservas_staging_app reservas_staging_retry_worker`; al iniciar `formacion_staging_app`, el evento sobrevivió el reinicio y se recuperó a `delivered` con `AccessGrant` activo.
- **Atomicidad, concurrencia y fallos parciales:** validados en [`pago-evento-postgres.test.mjs`](../../../app_reservas/tests/pago-evento-postgres.test.mjs) (`1/1` sobre Strapi + PostgreSQL real con migraciones internas de índices únicos) y en las 16 suites unitarias de `app_reservas` (`66/66`).
- **Ofertas originales y producción:** verificado por consulta SQL que **`43/43` ofertas migradas originales permanecen `pausada`**; `sostenibilidad_db.formacion` mantiene `0` tablas `recursos_conocimiento` y todos los contenedores productivos continúan intactos.
- **Clasificación de pendientes:**
  - *Bloqueadores técnicos de implementación en staging:* **ninguno restante** (integración con Wompi Sandbox, outbox durable tras reinicio, PostgreSQL y UI verificados).
  - *Bloqueadores de liberación comercial / piloto real:* entrega e ingesta de los **2 activos PDF reales (`A-05`)** desde el Frente B (`MPEC-Iwagé v1.0.0`), resolución de **`D-06`** en certificables y aprobación explícita independiente para pase a producción (`AJ-05`).
