# Acta de Despliegue KH-11 en Producción (Piloto Controlado con Wompi Sandbox)

**Fecha (UTC):** `2026-12-06`  
**Commits desplegados:**
- `app_formacion`: `f1e02cdb1dbbd61019f8c994122ce587a3e92553` (`f1e02cd`, incluye permisos KH-11 en bootstrap de Strapi para token API custom) + esta acta
- `app_reservas`: `e376a07d55853572879eca042421606b5a2d6d37` (`e376a07`)

---

## 1. Respaldo fresco pre-despliegue y preparación

- Stack temporal `kh11_staging` detenido y retirado antes de la compilación (`7` contenedores eliminados).
- Respaldo protegido tomado en [`/home/ubuntu/negocio/backups/kh11-prod-deploy-20261206T024011Z`](file:///home/ubuntu/negocio/backups/kh11-prod-deploy-20261206T024011Z) (`0700` / `0600`) con manifiesto [`MANIFIESTO.json`](file:///home/ubuntu/negocio/backups/kh11-prod-deploy-20261206T024011Z/MANIFIESTO.json):
  - `formacion.dump`: `846602` bytes (`2026-12-06T02:40:11Z`–`02:40:12Z`), SHA-256 `7d78138a79bda6227309ab3972c49f7802a25fe8847ccb0a10974cd33d2047d8`, TOC `1540` líneas.
  - `reservas.dump`: `914703` bytes (`2026-12-06T02:40:12Z`–`02:40:13Z`), SHA-256 `c69e3fba981e2ad0af64a252187e2892b234998c2ec57c7f9766c69325b3d280`, TOC `807` líneas.

---

## 2. Configuración y banderas activadas (bajo autorización explícita)

Cableado aditivo en `/home/ubuntu/negocio/docker-compose.yml` y `/home/ubuntu/negocio/.env` (`COMPOSE_CLEAN_AND_VALID`):
- `KH11_CHECKOUT_ENABLED=true`
- `KH11_OUTBOX_V2_ENABLED=true`
- `KH11_BOOKING_ENABLED=true`
- `KH11_MEETING_BASE_URL=https://meet.jit.si`

> **Advertencia operativa vigente:** `WOMPI_ONLINE_ENABLED=true` permanece respaldado por credenciales de **Wompi Sandbox** (`pub_test_*` / `prv_test_*`). Mientras sigan vigentes llaves `test`, no se deben publicar ofertas comerciales pagadas al público general ni anunciar cobros reales de producción.

---

## 3. Despliegue ordenado de servicios y verificación de base de datos

| Servicio / Contenedor | Imagen / Versión | Estado verificado | Resultado esquema / BD |
|---|---|---|---|
| `formacion_strapi` | Strapi `5.63.0` (`f1e02cd`) | `healthy` (`127.0.0.1:1341`) | `127 -> 141` tablas (`+4` colecciones KH-11 + `10 *_lnk`), `2` columnas nuevas (`acompanamiento_json`, `prestador_operativo_id`), `22` permisos concedidos al token BFF granular (`id=6`), `0` filas perdidas en tablas heredadas. |
| `reservas_strapi` | Strapi `5.51.0` (`node:20-alpine`) | `HTTP 204` en `/_health` (`127.0.0.1:1339`) | `66 -> 66` tablas, diff `0` contra baseline pre-despliegue, `KH11_MEETING_BASE_URL=https://meet.jit.si` cargado. |
| `reservas_web` + `reservas_payment_retry_worker` | Build `app_reservas` (`e376a07`) | Arriba (`127.0.0.1:4326`) | Redis conectado, 3 flags KH-11 en `true`, `WOMPI_ONLINE_ENABLED=true`. |
| `formacion_web` | Build `app_formacion` (`APP_GIT_SHA=f1e02cd...`) | `healthy` (`127.0.0.1:4328`) | 3 flags KH-11 en `true`, `KH11_MEETING_BASE_URL=https://meet.jit.si`. |

---

## 4. Verificaciones funcionales no destructivas post-despliegue (solo lectura / auth)

- `GET http://127.0.0.1:4328/api/health` → **`200`** (`strapi: true`, `redis: true`).
- `GET http://127.0.0.1:4328/` → **`200`**.
- `GET http://127.0.0.1:4328/mi-aprendizaje/acompanamiento` (anónimo) → **`302`** (redirección a autenticación).
- `GET http://127.0.0.1:4328/api/mi-aprendizaje/acompanamiento` (anónimo) → **`401`**.
- `POST http://127.0.0.1:4328/api/integrations/reservas/quote-snapshot` (sin firma HMAC) → **`401`**.
- `GET http://127.0.0.1:4326/` → **`302`** → follow **`200`**.
- `POST http://127.0.0.1:4326/api/integrations/formacion/reservas-prepagadas` (sin firma HMAC) → **`401`**.
- `GET http://127.0.0.1:4326/api/admin/liquidaciones/kh11-reconciliacion` (anónimo) → **`401`**.
- Token BFF real de `formacion_web` (`STRAPI_FORMACION_TOKEN`) contra `http://127.0.0.1:1341/api/{derechos-acompanamiento,habilitaciones-especialistas,expedientes-acompanamiento,movimientos-derechos}?pagination[pageSize]=1` → **`200`** en los 4 endpoints.
- Verificación final de conteos en `formacion` y `reservas` (`sostenibilidad_db`) sin diferencias ni pérdida de datos (`FORMACION_FINAL_STABLE`, `RESERVAS_FINAL_STABLE`).
