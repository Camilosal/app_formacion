# Plan de Promoción Controlada a Producción — Gate V3 (`KH-08 + KH-09`)

**Fecha de elaboración:** `2026-12-02`  
**Estado:** `PENDIENTE AUTORIZACIÓN EXPLÍCITA (Pre-Ejecución)`  
**Ámbito:** Promoción incremental del **Núcleo V3 Hub (`KH-08` + `KH-09`)** desde **Gate V2 productivo** hacia **Gate V3** sobre `formacion_strapi`, `reservas_strapi`, `formacion_web`, `reservas_web` y `reservas_payment_retry_worker`, conectado al servicio `qdrant` existente.  
**Regla de seguridad:** Ninguna mutación sobre `/home/ubuntu/negocio/docker-compose.yml`, `/home/ubuntu/negocio/.env`, bases de datos `sostenibilidad_db` ni contenedores productivos sin autorización explícita en chat (`AJ-05` + `GEMINI.md`). Sin activar ventas reales ni llaves Live de Wompi.

---

## 1. Diagnóstico Verificado del Estado Productivo vs. Staging V3

Inspección directa ejecutada sobre `sostenibilidad_db` (`formacion` y `reservas`), `docker-compose.yml`, `.env` y repositorios locales:

| Componente | Estado actual en Producción | Delta requerido para V3 (`KH-08 + KH-09`) |
|---|---|---|
| **`formacion_strapi`** (`127.0.0.1:1341`) | Corriendo V2 (`Up 6 hours (healthy)`); `recursos_conocimiento = 86` filas (`43` publicados), `ofertas_comerciales = 43` (`pausada`), `estudiantes = 1`, `matriculas = 0`, `certificados = 0`, `concesiones_acceso = 0`, `registros_editoriales = 1` | **Rebuild aditivo:** +`6` colecciones (`proyecto-usuario`, `hito-proyecto`, `evento-aprendizaje`, `perfil-productor`, `licencia-institucional`, `contribucion-comunidad`), extensiones en `entrega-practica`, `marca-origen`, `oferta-comercial`, `recurso-conocimiento`, `registro-editorial` y `certificado`, más `11` índices totales en `src/index.ts` |
| **Token granular Strapi Formación** (`formacion-prod-bff-granular`, id `5`) | Vigente con **`89` permisos `custom`** (V2) | **Rotación obligatoria post-rebuild:** ejecutar `provision-staging-token.js` con `TOKEN_NAME=formacion-prod-bff-granular` para escalar a **`116` permisos `custom`** (`KH-08` + `KH-09`, cero `full-access`, `90d`) y actualizar únicamente `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env` |
| **`formacion_web`** (`127.0.0.1:4328`) | Corriendo V2 (`Up 6 hours (healthy)`); red `negocio_default`, **sin** `QDRANT_URL`/`QDRANT_COLLECTION` definidos aún | **Ajuste `docker-compose.yml` + Rebuild Astro SSR:** inyectar `QDRANT_URL=http://qdrant:6333`, **`QDRANT_COLLECTION=kh09_prod_conocimiento`** *(evita caer en el fallback `kh09_staging_conocimiento`)* y opcionales `QDRANT_API_KEY`, `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN` vacíos; compilar `KH-08` + `KH-09` preservando `/app/private-files` `1001:1001` (`0750`) |
| **`reservas_strapi`** (`127.0.0.1:1339`) | Corriendo `node:20-alpine` (`Up 7 days`) con volumen `./data/app_reservas/strapi:/opt/app` (`npm run develop`) | **Reinicio controlado:** al reiniciar `reservas_strapi`, sincroniza aditivamente las extensiones ya presentes en disco para `recurso-reservable` (`formacion_aliado` + `comision_override_pct`) y `liquidacion-aliado` (`total_ordenes`, `bruto_reservas`, `bruto_ordenes`, `desglose_json`); `liquidaciones_aliados = 0` actualmente |
| **`reservas_web` (`127.0.0.1:4326`) + `reservas_payment_retry_worker`** | Corriendo V2 (`Up 6 hours`) | **Rebuild controlado:** incluye `liquidaciones-core.mjs` (`fallbackPeriodo`, tasas mixtas `reservas + ordenes` con override), portal `/mi-cuenta/liquidaciones`, `/aliados`, puente SSO `rol=aliado` + `aliadoId` y `/api/admin/recursos/sync` |
| **`qdrant`** (`qdrant:6333`) | `Up 12 hours` en red `negocio_default` (`kh09_staging_conocimiento` con `10` pts de staging) | **Sin cambios al contenedor `qdrant`;** producción creará de forma aislada la colección `kh09_prod_conocimiento` bajo demanda al indexar |
| **`gallinero_web`** (`Up 2 days`, `d12709a`) y **`espacios_plus_web`** (`Up 2 weeks`) | Corriendo versiones previas a `KH-08.3`; **sus árboles locales acumulan WIP fuera de V3** (`app_gallinero`: `drizzle/0023..0029` + R8; `app_espacios_plus`: cotizaciones/Odoo/BoM + schema `cotizacion-configurada`) | **Excluidos de este pase V3 Hub (`Núcleo`):** reconstruir ambos árboles ahora arrastraría migraciones SQL/Odoo no vinculadas a KH-08/09. Los puentes `KH-08.3` se promoverán en sus ventanas propias una vez cerrados sus gates independientes |
| **Disco `/dev/sda1`** | `194G` total, **`14G` libres (`94%` usado)** con `formacion_staging_*` levantado | **Detener temporalmente `formacion_staging_*`** (sin `down -v`) y podar imágenes/caché huérfanas antes del build para operar sobre margen seguro |

---

## 2. Validaciones Previas Ejecutadas (Preflight Verde)

1. **`app_formacion`:**
   - Runtime + montajes (`strapi/`, `nginx.conf`): **`76/76` PASS** (`7908.74ms`).
   - `tests/portal-auth.test.mjs` (`vite` en etapa `build`): **`1/1` PASS**.
   - Staging E2E `KH-09`: `verify-kh09-staging.mjs` **`6/6` PASS** + `5` capturas Chromium reales + regresiones `verify-kh01` (`5/5`), `verify-kh05` (`4/4`), `verify-kh06` (`4/4`), `verify-kh07` (`4/4`), `verify-kh08` (`4/4`).
2. **`app_reservas` (`node v22.23.4` + PostgreSQL 16 temporal aislado):**
   - Corregido fallback `fallbackPeriodo` en [`src/lib/liquidaciones-core.mjs`](../../../app_reservas/src/lib/liquidaciones-core.mjs) e import en [`tests/experiencias-hospedajes-fase3.test.mjs`](../../../app_reservas/tests/experiencias-hospedajes-fase3.test.mjs).
   - **Suite completa `tests/*.test.mjs` (`124` tests):** **`123` PASS, `0` FAIL, `1` SKIP** (`67215.59ms`; único `# SKIP`: subprueba aislada contra Strapi externo en `payment-intents-api-postgres.test.mjs`). **`pago-evento-postgres`** y carrera PostgreSQL aprobaron en real.
   - **`npm run build` (`astro build`):** `exit 0` (`11.09s`).

---

## 3. Autorizaciones Requeridas Antes de Ejecutar (`AJ-05` + `GEMINI.md`)

1. **Alcance del despliegue:** aprobar promoción del **Núcleo V3 Hub** (`formacion_strapi`, `reservas_strapi`, `formacion_app`, `reservas_app`, `reservas_payment_retry_worker`) **excluyendo** `gallinero_app` y `espacios_plus_app` por sus WIP ajenos a V3, y manteniendo `43/43` ofertas en `pausada` (Wompi Sandbox, `0` ventas reales).
2. **Cambios exactos en infraestructura:**
   - En `/home/ubuntu/negocio/docker-compose.yml` (`formacion_app`): añadir `QDRANT_URL=http://qdrant:6333`, `QDRANT_COLLECTION=kh09_prod_conocimiento`, `QDRANT_API_KEY=${QDRANT_API_KEY:-}`, `HOME_ASSISTANT_URL=${HOME_ASSISTANT_URL:-}` y `HOME_ASSISTANT_TOKEN=${HOME_ASSISTANT_TOKEN:-}`.
   - En `/home/ubuntu/negocio/.env`: rotar únicamente `STRAPI_FORMACION_TOKEN` (`89 -> 116` permisos `custom`).
3. **Operadores multi-marca y Home Assistant:** confirmar si se mantiene el `FORMACION_ADMIN_USER` base temporalmente (sin definir `FORMACION_OPERADORES_JSON` aún) y si `HOME_ASSISTANT_URL/TOKEN` quedan sin configurar (degradación silenciosa solo lectura).
4. **Mantenimiento staging y disco:** autorizar detención temporal de `formacion_staging_*` (conservando volúmenes) y poda de caché/imágenes huérfanas previa a backups/rebuilds.

---

## 4. Runbook de Ejecución Controlada (Post-Autorización)

### Fase 0 — Capacidad de Disco y Salud Inicial
1. Verificar `http://127.0.0.1:4328/api/health`, `http://127.0.0.1:4326/api/recursos`, `http://127.0.0.1:6333/collections`.
2. Detener `formacion_staging` conservando volúmenes y podar imágenes/caché huérfanas:
   ```bash
   cd /home/ubuntu/negocio/data/app_formacion
   docker compose --env-file /tmp/formacion-staging.env -f docker-compose.staging.yml stop
   docker image prune -f && docker builder prune -f --filter "until=2h"
   df -h /
   ```

### Fase 1 — Respaldos Obligatorios Pre-Cambio (`RPO = 0`)
```bash
BK="/home/ubuntu/negocio/backups/pre-kh-v3-$(date +%Y%m%d%H%M)"
mkdir -p "$BK" && chmod 700 "$BK"
docker exec sostenibilidad_db pg_dump -U admin -Fc formacion > "$BK/formacion.dump"
docker exec sostenibilidad_db pg_dump -U admin -Fc reservas  > "$BK/reservas.dump"
cp /home/ubuntu/negocio/docker-compose.yml "$BK/docker-compose.yml.bak"
cp /home/ubuntu/negocio/.env "$BK/.env.bak" && chmod 600 "$BK/.env.bak"
tar -czf "$BK/formacion_private_uploads.tar.gz" -C /home/ubuntu/negocio/data/app_formacion/strapi public/uploads private-files
ls -lh "$BK"
```

### Fase 2 — Migración Aditiva de `formacion_strapi`, `reservas_strapi` y Token Granular
1. Reconstruir y levantar `formacion_strapi` y reiniciar `reservas_strapi`:
   ```bash
   cd /home/ubuntu/negocio
   docker compose up -d --build formacion_strapi
   docker compose restart reservas_strapi
   ```
2. Verificar tablas/columnas en `sostenibilidad_db`:
   - `formacion`: `proyectos_usuario`, `hitos_proyecto`, `eventos_aprendizaje`, `perfiles_productores`, `licencias_institucionales`, `contribuciones_comunidad`, columnas en `certificados` (`open_badge_*`), `marcas_origen` (`tipo_marca`, `nivel_confianza`, `estado_curaduria`, `reservas_aliado_id`), `ofertas_comerciales` (`reservas_aliado_id`, `comision_override_pct`), y conservación intacta de `43` recursos publicados y `43` ofertas `pausada`.
   - `reservas`: columnas en `recursos_reservables` (`comision_override_pct`) y `liquidaciones_aliados` (`total_ordenes`, `bruto_reservas`, `bruto_ordenes`, `desglose_json`).
3. Rotar `STRAPI_FORMACION_TOKEN` (`116` permisos `custom`, cero `full-access`):
   ```bash
   docker exec formacion_strapi env TOKEN_NAME=formacion-prod-bff-granular \
     TOKEN_DESCRIPTION="Token granular KH-V3 producción (116 permisos)" \
     node /app/scripts/provision-staging-token.js > /tmp/prod-v3-token.txt
   ```
   Actualizar **únicamente** `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env`, verificar conteo de líneas y eliminar `/tmp/prod-v3-token.txt`.

### Fase 3 — Configuración Qdrant y Rebuild de Apps Productivas
1. Inyectar en `/home/ubuntu/negocio/docker-compose.yml` bajo `formacion_app.environment`:
   - `QDRANT_URL=http://qdrant:6333`
   - `QDRANT_COLLECTION=kh09_prod_conocimiento`
   - `QDRANT_API_KEY=${QDRANT_API_KEY:-}`
   - `HOME_ASSISTANT_URL=${HOME_ASSISTANT_URL:-}`
   - `HOME_ASSISTANT_TOKEN=${HOME_ASSISTANT_TOKEN:-}`
2. Reconstruir servicios productivos (conservando perfil `billing`):
   ```bash
   cd /home/ubuntu/negocio
   docker compose up -d --build formacion_app
   docker compose --profile billing up -d --build reservas_app reservas_payment_retry_worker
   ```
3. Confirmar en `formacion_web` que `/app/private-files` mantiene propietario `1001:1001` (`chmod 750`) y conectividad HTTP `200` hacia `http://qdrant:6333/collections`.

---

## 5. Batería de Verificación Post-Pase (`PROD-V3-1..7`, Solo Lectura / Negativos)

| Check | Verificación | Resultado esperado |
|---|---|---|
| **`PROD-V3-1` (Salud & Conectividad)** | `GET :4328/api/health`, `GET :4326/api/recursos`, `docker exec formacion_web` -> `qdrant:6333/collections` | `200 OK`, `strapi: true`, `redis: true`, `reservas_payment_retry_worker` arriba, Qdrant `200 OK` |
| **`PROD-V3-2` (Catálogo & Ofertas V1–V3)** | `GET :4328/api/public/recursos` + `GET :4328/comunidad` | `43` recursos publicados intactos, `adquiribles = 0` (`43/43` en `pausada`), `/comunidad` `200 OK` sin PII |
| **`PROD-V3-3` (Perímetro & Guardrails V3)** | Anónimos a `/api/operacion/aliados`, `/api/operacion/licencias`, `/api/operacion/qdrant/indexar`, `/api/operacion/asistente-cohorte`, `/api/aula/asistente`, `/api/mi-aprendizaje/licencias`, `/api/mi-aprendizaje/telemetria` y `/api/operacion/comunidad` | **`401 Unauthorized`** en todos; `403` Nginx en `/users-permissions`, `/content-type-builder`, `/uploads/privado/x.pdf`, `/private-files/x.pdf`; `302` en rutas SSR `/operacion/*` |
| **`PROD-V3-4` (Aislamiento Qdrant)** | Verificar colección productiva configurada (`kh09_prod_conocimiento`, separada de `kh09_staging_conocimiento`) | Sin mezcla con datos de staging |
| **`PROD-V3-5` (Open Badges & Verificador)** | Consulta `GET :4328/api/public/certificados/NO-EXISTE/badge.json` y `/verificar/NO-EXISTE` | `404` JSON limpio / página de verificación `200` sin errores `500` |
| **`PROD-V3-6` (Higiene SEO & UI)** | `curl -I http://127.0.0.1:4328/` y `/explorar` | Sin `X-Robots-Tag: noindex`, sin enlaces `/admin` |
| **`PROD-V3-7` (BD Productiva Intacta)** | `psql` sobre `formacion` y `reservas` en `sostenibilidad_db` | `43` publicados, `43` ofertas pausadas, `0` matrículas/certificados/licencias ficticias creadas |

---

## 6. Estrategia de Reversión (Rollback `ADR-004` / `AJ-13`)

- **Escenario A (`matriculas = 0`, `concesiones = 0`, `certificados = 0` antes de operación real):** detener servicios (`formacion_app`, `formacion_strapi`, `reservas_app`, `reservas_payment_retry_worker`), restaurar `$BK/formacion.dump`, `$BK/reservas.dump`, `.env` y `docker-compose.yml`, y reconstruir desde V2 (`PLAN-PROMOCION-PRODUCCION-V2.md`).
- **Escenario B (post-corte con registros reales):** prohibido `pg_restore --clean`; pausar ofertas, preservar tablas aditivas V3 intactas y revertir únicamente código de apps manteniendo el outbox `pago_eventos`.

---

## 7. Acta de Ejecución Controlada V3 en Producción (`2026-12-02`)

### 7.1 Respaldos, Migración Aditiva, Token y Configuración (`Núcleo V3 Hub`)
- **Staging detenido y backups `RPO=0`:** detenidos los 5 contenedores de `formacion_staging` (conservando sus volúmenes) y generados respaldos en `/home/ubuntu/negocio/backups/pre-kh-v3-202612020456/` (`formacion.dump` `560K`, `reservas.dump` `823K`, `docker-compose.yml.bak` `65K`, `.env.bak` `21K` `0600`, `formacion_private_uploads.tar.gz`).
- **`formacion_strapi` y `reservas_strapi`:** reconstruido `formacion_strapi` (`healthy`) verificando en `sostenibilidad_db` (`formacion`) las 7 tablas (`contribuciones_comunidad`, `eventos_aprendizaje`, `hitos_proyecto`, `licencias_institucionales`, `perfiles_productores`, `proyectos_usuario`, `registros_editoriales`) y columnas OB3/marcas/ofertas; sincronizadas en `reservas` las columnas `recursos_reservables.comision_override_pct` y `liquidaciones_aliados.{bruto_ordenes, bruto_reservas, desglose_json, total_ordenes}`.
- **Fix arranque `reservas_strapi` (`docker-compose.yml:1388`):** durante el reinicio de `reservas_strapi`, `npm install` incondicional quedó bloqueado >25 min sobre `node:20-alpine` (`preferred-pm@5.0.0` / `idealTree`). Con autorización explícita en chat, se condicionó el `command` de `reservas_strapi` a `[ -x node_modules/.bin/strapi ] || npm install --no-audit --no-fund`, tras lo cual `strapi develop` (`5.51.0`) compiló TS (`28.2s`) y levantó con `/admin/init` -> **`200 OK`**.
- **Token granular (`A-04`) y Qdrant aislado:** rotado **`formacion-prod-bff-granular` (`id=6`, `116` permisos `custom`, expiración `2027-03-02T05:25:51.331Z`)** actualizando únicamente `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env` (`401` líneas intactas). Añadidas en `docker-compose.yml` bajo `formacion_app`: `QDRANT_URL=http://qdrant:6333`, **`QDRANT_COLLECTION=kh09_prod_conocimiento`** y variables vacías opcionales para `QDRANT_API_KEY` y `HOME_ASSISTANT_*`.
- **Contenedores productivos reconstruidos y activos:** `formacion_strapi`, `reservas_strapi`, `formacion_web` (`/app/private-files` `astro:astro` `0750`), `reservas_web` y `reservas_payment_retry_worker`. `gallinero_web` y `espacios_plus_web` permanecen aislados sin cambios conforme al alcance aprobado.

### 7.2 Verificación Post-Pase (`PROD-V3-1..7`) — Verde
- **`PROD-V3-1`:** `http://127.0.0.1:4328/api/health` -> `200` (`{"ok":true,"service":"app_formacion","strapi":true,"redis":true}`); `formacion_web` -> `http://qdrant:6333/collections` `200 OK`; `http://127.0.0.1:1339/admin/init` (`reservas_strapi`) -> `200`; `http://127.0.0.1:4326/api/recursos` -> `200` (`100` recursos); `GET /api/disponibilidad?recurso=taller-meliponicultura-basica&desde=2026-12-10&hasta=2026-12-31` -> `200`; `GET /aliados` -> `302 -> /mi-cuenta/login`; `GET /mi-cuenta/liquidaciones` anónimo -> `302`; `reservas_payment_retry_worker` tras el arranque de Strapi -> `2026-12-02T05:52:55Z [Pago reintentos] inspeccionados=0 entregados=0 fallidos=0 en_revision=0 agotados=0 omitidos=0`.
- **`PROD-V3-2`:** `GET :4328/api/public/recursos` -> `200`, `total = 43`, **`adquiribles = 0`**; `/comunidad` `200`, `/portafolio` `200`, `/api/comunidad` `200` (`items: []`).
- **`PROD-V3-3`:** `9/9` endpoints privados V3/V2 devolvieron **`401`** anónimo (`/api/operacion/aliados`, `/api/operacion/licencias`, `/api/operacion/qdrant/indexar`, `/api/operacion/asistente-cohorte`, `/api/aula/asistente`, `/api/mi-aprendizaje/licencias`, `/api/mi-aprendizaje/telemetria`, `/api/operacion/comunidad`, `/api/mi-aprendizaje/proyectos`); `4/4` Nginx **`403`** (`/users-permissions`, `/content-type-builder`, `/uploads/privado/x.pdf`, `/private-files/x.pdf`); `5/5` rutas SSR operativas/privadas **`302`**.
- **`PROD-V3-4`:** `formacion_web` configurado con `QDRANT_URL=http://qdrant:6333` y **`QDRANT_COLLECTION=kh09_prod_conocimiento`** (aislado de `kh09_staging_conocimiento`).
- **`PROD-V3-5` & `PROD-V3-6`:** `GET /api/public/certificados/NO-EXISTE/badge.json` -> `404`, `/verificar/NO-EXISTE` -> `200`, `/` -> `200` sin `X-Robots-Tag: noindex` y `0` enlaces `/admin`.
- **`PROD-V3-7` & Disco:** `sostenibilidad_db` (`formacion`: `recs_pub=43`, `ofertas_pausadas=43`, `estudiantes=1`, `matriculas=0`, `concesiones=0`, `certificados=0`, `licencias_inst=0`, `contribuciones=0`; `reservas`: `aliados=2`, `reservas=4`, `ordenes=2`, `liquidaciones=0`). Tras podar `2.674GB` de build cache (`docker builder prune -f`), `/dev/sda1` queda en **`11G` libres (`95%` usado)**.
