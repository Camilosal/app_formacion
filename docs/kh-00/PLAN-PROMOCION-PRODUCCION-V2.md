# Plan de Promoción Controlada a Producción — Gate V2 (`KH-05 + KH-06 + KH-07`)

**Fecha de elaboración:** 2026-12-01  
**Fecha de ejecución controlada:** 2026-12-01 (`21:22–22:27 UTC`)  
**Estado:** `EJECUTADO EN PRODUCCIÓN (SIN VENTAS REALES — Gate V2 activo en formacion + app_reservas)`  
**Ámbito:** Promoción incremental desde **V1 productivo** (desplegado `2026-11-29`) hacia **V2 (`KH-05 + KH-06 + KH-07`)** sobre `formacion_web`, `formacion_strapi`, `reservas_web` y `reservas_payment_retry_worker`.  
**Regla de seguridad:** Ejecutado tras autorización expresa en chat (manteniendo cuenta `superadmin` base, sin activar ventas reales ni llaves Live de Wompi).

---

## 1. Diagnóstico Verificado del Estado Actual (Producción vs. Staging V2)

Inspección directa ejecutada sobre `sostenibilidad_db` (base `formacion` y `reservas`) y contenedores activos:

| Componente | Estado actual en Producción | Delta requerido para V2 (`KH-05` + `KH-06` + `KH-07`) |
|---|---|---|
| **`formacion_strapi`** (`127.0.0.1:1341`) | Desplegado con **V1 (`KH-01`–`KH-04`)**, Node `26`, `43` `recursos_conocimiento`, `43` `versiones_recurso`, `43` `ofertas_comerciales` (`pausada`), `1` `relaciones_recurso`, `0` activos/estudiantes/matrículas/concesiones/certificados | **Rebuild + esquema aditivo:** columnas `KH-05` (`entrega-practica`, `certificado`, `programa`, `campo-10-pasos`), columnas/relación/controlador `KH-06` (`edicion-cohorte`, `concesion-acceso`), nueva colección `registro-editorial` (`registros_editoriales`) + `gobernanza_json` (`KH-07`) |
| **Token granular Strapi** (`formacion-prod-bff-granular`, id `4`) | Vigente hasta `2027-02-27`, **`86` permisos `custom`** (V1) | **Rotación obligatoria post-rebuild Strapi** mediante `provision-staging-token.js` (`TOKEN_NAME=formacion-prod-bff-granular`) para subir a **`89` permisos** (`find`, `findOne`, `create` sobre `registro-editorial`) y actualizar `STRAPI_FORMACION_TOKEN` en `.env` |
| **`formacion_web`** (`127.0.0.1:4328`) | Imagen `negocio-formacion_app` V1 (`Up 2 days`), `/app/private-files` montado (`chown 1001:1001`, `chmod 750`), `OPERADORES_JSON` parametrizado en `docker-compose.yml` | **Rebuild imagen Astro SSR:** Studio modular + Rúbrica 4N + `D-06` (`KH-05`), `EventEdition` directa + `.ics` + check-in QR (`KH-06`), Gobernanza 9 roles + Compuerta Pedagógica `KH-PED-016` + auditoría (`KH-07`) |
| **Datos `formacion`** | `D-06` sin conciliar en BD productiva; 8 rutas IwaGranja aún sin enlaces `part_of` | **Reconciliación `KH-05`:** ejecutar `scripts/reconcile-kh05.mjs` (`--dry-run` primero + ejecución auditada) tras aprobar `D-06` híbrida y `D-PED-04` para producción |
| **`reservas_web` (`127.0.0.1:4326`) + `reservas_payment_retry_worker`** | Corriendo V1 (`Up 2 days`, perfil `billing`, `pago_eventos` presente en BD `reservas`) | **Rebuild controlado:** incluye cambios `KH-06` (`disponibilidad.ts`, `formacion-outbox-core.mjs`, `formacion-enrollment-outbox.ts`, `mi-cuenta/aprendizaje.astro`). *Advertencia:* el árbol actual `app_reservas/src` incluye además modificaciones del `2026-11-29` en páginas de `mi-cuenta` y APIs de portal; verificar suite completa de `app_reservas` en Docker antes de reconstruir |
| **`reservas_strapi`** (`127.0.0.1:1339`) | `Up 7 days` (`node:20-alpine`) | **Sin cambios requeridos** para Gate V2 |
| **Disco `/dev/sda1`** | `194G` total, **`12–14 GB` libres (`94%` usado)**; Build Cache `5.288 GB` | **Riesgo operativo alto durante rebuilds Docker:** detener `formacion_staging_*` y liberar cache de build o ampliar disco antes de compilar imágenes productivas |

---

## 2. Prerrequisitos y Decisiones Previas Obligatorias (`AJ-05`)

Ningún paso sobre contenedores o bases productivas debe ejecutarse sin confirmar formalmente los siguientes puntos:

1. **Aprobación explícita de dirección para Gate V2 en producción (`AJ-05`):**
   - Aprobación de pase técnico **sin activar ventas reales** (`43/43` ofertas permanecen `pausada`, Wompi permanece en Sandbox hasta entrega real `A-05` y autorización comercial separada).
2. **Ratificación para producción de decisiones V2 (ya aprobadas y verificadas en staging):**
   - **`D-06` (Opción Híbrida):** retirar `certificable` en 3 descargables (`cafe-metodos-extraccion-origen`, `meli-prae-educativo-escolar`, `tierras-protocolo-vap-propietarios`), ajustar horas en rutas cortas (`1h`), consolidar las 8 cápsulas `iwg-ruta-* -> escuela-operacion-iwagranja` (`part_of`) y registrar `minutos_practica_campo` en cursos/talleres.
   - **`D-PED-04`:** activar rúbrica LTEM de 4 niveles y reflexión individual para certificados.
   - **`KH-PED-016`:** activar Compuerta Editorial Pedagógica (8 criterios anti-VAK) y trazabilidad `registros_editoriales`.
3. **Congelamiento y verificación previa de `app_reservas`:**
   - Revisar que el working tree completo de `data/app_reservas/` (incluidos los cambios de portal del `2026-11-29` además de `KH-06`) pase su compilación y suite de pruebas en entorno Node equivalente antes de reconstruir `reservas_web` / `reservas_payment_retry_worker`.
4. **Definición opcional de operadores por marca (`FORMACION_OPERADORES_JSON`):**
   - Definir si producción arranca inicialmente con la cuenta `superadmin` actual (`FORMACION_ADMIN_USER`) o si se carga desde el día 1 la matriz `FORMACION_OPERADORES_JSON` con los roles editoriales reales por marca (`director_marca`, `autor_productor`, `revisor_tecnico`, `revisor_editorial`, `auditor_lectura`, etc.).
5. **Seguridad perimetral administrativa recomendada (residual `GATE-KH-04`):**
   - Restringir `/admin` y rutas Strapi admin detrás de Cloudflare Access (Zero Trust) o allowlist de IP antes de habilitar operación distribuida multi-marca.

---

## 3. Fases de Ejecución Controlada (Runbook Paso a Paso)

### Fase 0 — Capacidad de Disco y Ventana de Mantenimiento
1. Verificar estado de salud inicial:
   - `curl --noproxy '*' -sf http://127.0.0.1:4328/api/health` (`formacion_web`)
   - `curl --noproxy '*' -sf http://127.0.0.1:4326/api/health` (`reservas_web`, si aplica)
2. Verificar espacio libre (`df -h /`) y detener temporalmente el stack staging (**sin `down -v`**, conservando volúmenes):
   ```bash
   cd /home/ubuntu/negocio/data/app_formacion
   docker compose --env-file /tmp/formacion-staging.env -f docker-compose.staging.yml stop
   ```
3. Si el espacio libre en `/` sigue por debajo de **`15 GB`**, podar imágenes huérfanas y build cache de staging previa confirmación (`docker image prune -f && docker builder prune -f --filter "until=2h"`) o ampliar el volumen raíz al umbral recomendado (`>= 25–30 GB` libres).

### Fase 1 — Respaldos Obligatorios Pre-Cambio (RPO = 0)
Crear carpeta de respaldo protegida (siguiendo el patrón usado en `pre-kh-v1-20261129`):
```bash
BK="/home/ubuntu/negocio/backups/pre-kh-v2-$(date +%Y%m%d%H%M)"
mkdir -p "$BK" && chmod 700 "$BK"
docker exec sostenibilidad_db pg_dump -U admin -Fc formacion > "$BK/formacion.dump"
docker exec sostenibilidad_db pg_dump -U admin -Fc reservas  > "$BK/reservas.dump"
cp /home/ubuntu/negocio/docker-compose.yml "$BK/docker-compose.yml.bak"
cp /home/ubuntu/negocio/.env "$BK/.env.bak" && chmod 600 "$BK/.env.bak"
tar -czf "$BK/formacion_private_uploads.tar.gz" -C /home/ubuntu/negocio/data/app_formacion/strapi public/uploads private-files
ls -lh "$BK"
```
Validar que ambos dumps tienen tamaño válido (`> 350 KB` en `formacion.dump` y `> 750 KB` en `reservas.dump`) antes de continuar.

### Fase 2 — Migración Aditiva de `formacion_strapi` y Rotación del Token Granular
1. Reconstruir y reiniciar **`formacion_strapi`**:
   ```bash
   cd /home/ubuntu/negocio
   docker compose up -d --build formacion_strapi
   ```
   Esperar healthcheck `_health` (`200 OK`) y comprobar en logs que Strapi creó/actualizó aditivamente las columnas de `KH-05`/`KH-06`/`KH-07` y la tabla `registros_editoriales` sin errores.
2. Verificar estructura nueva en PostgreSQL (`sostenibilidad_db` DB `formacion`):
   - Presencia de `registros_editoriales`, `recursos_conocimiento.gobernanza_json`, `concesiones_acceso.qr_token`, `ediciones_cohortes.agenda_sesiones_json`, `entregas_practicas.rubrica_evaluacion_json`, `certificados.horas_digitales_minutos`, `programas.minutos_practica_campo`.
   - Verificar que `recursos_conocimiento` conserva intactos los **`43`** registros publicados y `ofertas_comerciales` las **`43`** ofertas en `pausada`.
3. Rotar el token granular productivo (`89` permisos `custom`, manteniendo `expira_at` a 90d y **cero** `full-access`):
   ```bash
   docker exec formacion_strapi env TOKEN_NAME=formacion-prod-bff-granular \
     TOKEN_DESCRIPTION="Token granular KH-V2 producción (append-only registro-editorial)" \
     node /app/scripts/provision-staging-token.js > /tmp/prod-v2-token.txt
   ```
   Extraer `TOKEN_GENERADO:...` de `/tmp/prod-v2-token.txt`, actualizar **únicamente** la clave `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env` (preservando intacto el resto del archivo, validando conteo de líneas) y eliminar inmediatamente `/tmp/prod-v2-token.txt`.
4. *(Si dirección aprobó roles multi-marca iniciales)*: añadir/actualizar `FORMACION_OPERADORES_JSON` en `.env` (o mantener el superadmin base temporalmente mientras se asignan cuentas por marca).

### Fase 3 — Reconciliación Auditable `KH-05` (`D-06` + `part_of` IwaGranja)
1. Ejecutar primero ensayo sin escritura (`--dry-run`) contra `formacion_strapi` productivo (`127.0.0.1:1341`):
   ```bash
   cd /home/ubuntu/negocio/data/app_formacion
   STRAPI_URL="http://127.0.0.1:1341" STRAPI_TOKEN="<TOKEN_V2>" \
     node scripts/reconcile-kh05.mjs --dry-run --report "$BK/reconcile-kh05-dryrun.json"
   ```
   Verificar `validation: PASS_KH05_RECONCILED`, `totalEvaluados: 20`, `descargablesNoCertificables: 3`, `microRutasConsolidadas: 8`, `cursosYTalleresConciliados: 9`, `relacionesNuevas: 8`.
2. Ejecutar aplicación real e idempotencia:
   ```bash
   STRAPI_URL="http://127.0.0.1:1341" STRAPI_TOKEN="<TOKEN_V2>" \
     node scripts/reconcile-kh05.mjs --report "$BK/reconcile-kh05-applied.json"
   STRAPI_URL="http://127.0.0.1:1341" STRAPI_TOKEN="<TOKEN_V2>" \
     node scripts/reconcile-kh05.mjs --dry-run
   ```
   Confirmar que la segunda pasada reporta `updatedPrograms: 0`, `createdRelations: 0`.

### Fase 4 — Despliegue de Aplicaciones (`formacion_app`, `reservas_app`, `reservas_payment_retry_worker`)
1. Confirmar que `app_reservas` superó build y pruebas completas en Docker antes de reconstruir servicios productivos.
2. Reconstruir y levantar `formacion_app` (`formacion_web`):
   ```bash
   cd /home/ubuntu/negocio
   docker compose up -d --build formacion_app
   ```
3. Reconstruir y levantar `reservas_app` (`reservas_web`) y `reservas_payment_retry_worker` (perfil `billing`):
   ```bash
   cd /home/ubuntu/negocio
   docker compose --profile billing up -d --build reservas_app reservas_payment_retry_worker
   ```
4. Verificar que los permisos del volumen `/app/private-files` en `formacion_web` sigan en `1001:1001` (`chmod 750`) sin pérdida de archivos ni permisos.

---

## 4. Batería de Verificación Post-Pase en Producción (Solo Lectura y Negativos)

Ejecutar con `curl --noproxy '*'` evitando crear datos basura ni activar compras reales:

| Check | Endpoint / Verificación | Resultado esperado |
|---|---|---|
| **PROD-V2-1 (Salud)** | `GET http://127.0.0.1:4328/api/health` y `http://127.0.0.1:4326/api/...` | `200 OK`, `strapi: true`, `redis: true`, `reservas_payment_retry_worker` arriba |
| **PROD-V2-2 (Catálogo & Privacidad)** | `GET http://127.0.0.1:4328/api/public/recursos` | `200 OK`, **`43`** recursos publicados (`0` borradores/archivados), **`adquiribles = 0`** (`43/43` ofertas siguen `pausada`), rutas `iwg-ruta-*` con relaciones `part_of` hacia `escuela-operacion-iwagranja` |
| **PROD-V2-3 (Sin `noindex` + Higiene V2)** | `curl -I http://127.0.0.1:4328/` y `/explorar` | Sin `X-Robots-Tag: noindex`, cero enlace público `/admin`, `/p/iwg-ruta-cuidado-agua` accesible (`200`), checkout piloto sigue rechazando `409 resource_not_ready` |
| **PROD-V2-4 (Perímetro & RBAC)** | Rutas `/users-permissions`, `/content-type-builder`, `/uploads/privado/x.pdf`, `/operacion/gobernanza` (anónimo), `/api/operacion/recursos/gobernanza` (anónimo), `/api/agenda/CON-TEST.ics` (anónimo) | `403` en bloqueos Nginx; `302 -> /operacion/login` en UI operativa; **`401 Unauthorized`** en endpoints privados `.ics` y `/gobernanza` |
| **PROD-V2-5 (Certificación `D-06` y BD)** | `psql` sobre `formacion` en `sostenibilidad_db` | `0` programas certificables con desfase horario (`D-06`), tabla `registros_editoriales` existente (`0` errores), `prod_estudiantes=0`, `prod_concesiones=0`, `prod_certificados=0` |
| **PROD-V2-6 (Disponibilidad `app_reservas`)** | `GET http://127.0.0.1:4326/api/disponibilidad?...` con fechas | `200 OK` sin errores de rango `fecha_desde`/`fecha_hasta` ni logs de error en `reservas_payment_retry_worker` |

*(No crear recursos sintéticos de prueba ni cuentas estudiantiles ficticias en producción; si se requiere una validación funcional completa, ejecutarla previamente en `formacion_staging`).*

---

## 5. Estrategia de Reversión (Rollback Diferenciado `ADR-004` / `AJ-13`)

### Escenario A — Antes de cualquier adquisición o matrícula real (Estado actual `prod_estudiantes=0`)
Si aparece una anomalía crítica durante la ventana de despliegue V2:
1. Detener `formacion_web` y `formacion_strapi` (y `reservas_web` / `reservas_payment_retry_worker` si aplica).
2. Restaurar bases y configuración exactas desde `"$BK"`:
   ```bash
   docker exec -i sostenibilidad_db pg_restore -U admin -d formacion --clean --if-exists < "$BK/formacion.dump"
   docker exec -i sostenibilidad_db pg_restore -U admin -d reservas  --clean --if-exists < "$BK/reservas.dump"
   cp "$BK/.env.bak" /home/ubuntu/negocio/.env
   cp "$BK/docker-compose.yml.bak" /home/ubuntu/negocio/docker-compose.yml
   ```
3. Revertir código/checkout al commit previo de V1 y reconstruir `formacion_strapi`, `formacion_app`, `reservas_app` y `reservas_payment_retry_worker`.

### Escenario B — Si ya existieran adquisiciones, concesiones o registros editoriales reales (`post-corte`)
Conforme a **`ADR-004` (`AJ-13`)**, queda **prohibida** la restauración destructiva (`pg_restore --clean`):
1. Pausar todas las ofertas afectadas (`disponibilidad_comercial = 'pausada'`) sin revocar ni borrar `concesiones_acceso`, `matriculas`, `certificados`, `registros_editoriales` ni `pago_eventos`.
2. Revertir únicamente código de `formacion_app` / `reservas_app` preservando las tablas y columnas aditivas V2 intactas en PostgreSQL.
3. Reconciliar pagos/eventos pendientes desde `app_reservas.pago_eventos` hacia `/api/integrations/reservas/access-grant`.

---

## 6. Post-Pase y Ruta Siguiente

1. Una vez validados los checks `PROD-V2-1..6` en verde, levantar reporte de cierre productivo y limpiar únicamente imágenes huérfanas (`docker image prune -f`) vigilando que `/dev/sda1` conserve margen operativo saludable.
2. **Habilitación comercial real (hito separado):** seguirá bloqueada hasta que ingresen los activos PDF reales del frente **`A-05`** (`tierras-protocolo-vap-propietarios`, `ep-guia-acabados-barnizado`), pasen la **Compuerta Pedagógica `KH-PED-016` (8/8)** en `/operacion/gobernanza`, superen `release_readiness` y dirección apruebe llaves Wompi Live.

---

## 7. Acta de Ejecución Controlada V2 en Producción (`2026-12-01`)

### 7.1 Validación Previa del Delta `app_reservas` y Espacio en Disco
- **Alineación de suite UI en `app_reservas`:** verificadas las vistas del rediseño `/mi-cuenta` del `2026-11-29` (`src/pages/mi-cuenta/index.astro`, `src/lib/portal-ui.ts`, `src/pages/mi-cuenta/recursos.astro`) y actualizadas las 3 aserciones regex desactualizadas en [`tests/experiencias-hospedajes-fase2.test.mjs`](../../../app_reservas/tests/experiencias-hospedajes-fase2.test.mjs) y [`tests/portal-ui.test.mjs`](../../../app_reservas/tests/portal-ui.test.mjs).
- **Build y suite completa `app_reservas` (Node 22 + PostgreSQL temporal efímero + `strapi/node_modules`):** `npm run build` compiló sin errores y `node --test-force-exit --test tests/*.test.mjs` (`33` archivos) obtuvo **`120` PASS, `0` FAIL, `1` SKIP** (`ok 52` Strapi/Postgres outbox y `ok 66` concurrencia Postgres aprobaron en real; únicamente `ok 67` quedó `# SKIP` por no requerir instancia Strapi externa dedicada).
- **Gestión de disco (`/dev/sda1`):** detenidos los 5 contenedores de `formacion_staging` (conservando sus volúmenes y dumps intactos) y podada la caché/imágenes dangling entre compilaciones, elevando y sosteniendo el espacio libre final en **`16G` libres (`93%` usado sobre `194G`)**.

### 7.2 Respaldos, Migración, Rotación de Token y Reconciliación Aplicadas
- **Respaldo previo en `/home/ubuntu/negocio/backups/pre-kh-v2-202612012122/` (`chmod 700`):**
  - `formacion.dump` (`533K`), `reservas.dump` (`812K`), `docker-compose.yml.bak` (`65K`), `.env.bak` (`21154` bytes, `chmod 600`) y `formacion_private_uploads.tar.gz`.
- **`formacion_strapi` y PostgreSQL (`formacion`):** reconstruido y levantado saludable; verificadas **`16`** nuevas columnas V2 (`KH-05`/`KH-06`/`KH-07`) y nueva tabla `registros_editoriales` preservando los `43` recursos publicados.
- **Token granular rotado (`A-04` / `KH-07`):** generado **`formacion-prod-bff-granular` (`id=5`, `89` permisos `custom`, expiración `2027-03-01`)** añadiendo permisos append-only `find`/`findOne`/`create` sobre `registro-editorial` y actualizado exclusivamente `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env` (`401` líneas preservadas intactas).
- **Operadores:** se mantiene el superadmin base (`FORMACION_ADMIN_USER`) según autorización explícita (`FORMACION_OPERADORES_JSON` sin activar aún).
- **Reconciliación `reconcile-kh05.mjs` en producción (`http://127.0.0.1:1341`):**
  - Reportes guardados en `$BK/reconcile-kh05-dryrun.json` y `$BK/reconcile-kh05-applied.json`.
  - Aplicada `D-06` híbrida (`totalEvaluados: 20`, `descargablesNoCertificables: 3`, `microRutasConsolidadas: 8`, `cursosYTalleresConciliados: 9`, `relacionesNuevas: 8` `part_of` hacia `escuela-operacion-iwagranja`, `PASS_KH05_RECONCILED`); segunda pasada `--dry-run` confirmó **`0` cambios** (`updated_programs: 0`, `relacionesNuevas: 0`).
- **Contenedores productivos reconstruidos y activos:** `formacion_strapi`, `formacion_web` (`STRAPI_TOKEN=true`, `NODE_ENV=production`, `/app/private-files` `astro:astro` `0750`), `reservas_web` y `reservas_payment_retry_worker`.

### 7.3 Verificación Post-Pase (`PROD-V2-1..6`) — Todo PASS
- **`PROD-V2-1`:** `http://127.0.0.1:4328/api/health` -> `200` (`{"ok":true,"service":"app_formacion","strapi":true,"redis":true}`); `http://127.0.0.1:4326/api/recursos` -> `200`; `reservas_payment_retry_worker` activo (`[Pago reintentos] inspeccionados=0 entregados=0 fallidos=0 en_revision=0 agotados=0 omitidos=0`).
- **`PROD-V2-2`:** `GET /api/public/recursos` -> `200`, `total = 43`, **`adquiribles = 0`** (`43/43` ofertas en `pausada`); `iwg-ruta-manejo-bienestar` expone relación saliente `part_of -> escuela-operacion-iwagranja`.
- **`PROD-V2-3`:** `GET /` (`200`, sin `X-Robots-Tag: noindex`, sin `/admin`), `GET /p/iwg-ruta-manejo-bienestar` (`200`), `GET /go/ep-guia-acabados-barnizado` (`302`), y `POST /api/checkout/iniciar` sobre `ep-guia-acabados-barnizado` rechazado con **`409 resource_not_ready`** (`['licencia_no_definida','oferta_pausada','sin_activos_privados_reales']`).
- **`PROD-V2-4`:** Nginx `403` en `/users-permissions`, `/content-type-builder`, `/uploads/privado/x.pdf`, `/private-files/x.pdf`; `/operacion/gobernanza` anónimo -> `302`; `/api/operacion/recursos/gobernanza` y `/api/agenda/CON-TEST.ics` anónimos -> **`401`**.
- **`PROD-V2-5` (BD `formacion` en `sostenibilidad_db`):** `recs=43`, `ofertas_pausadas=43`, `rel_part_of=8`, `regs_ed=0`, `est=0`, `con=0`, `cert=0`; `escuela-operacion-iwagranja` (`4h`, `204 min` práctica), `taller-meliponicultura-basica` (`14h`, `495 min` práctica), `iwg-ruta-manejo-bienestar` (`certificable=false`), `tierras-protocolo-vap-propietarios` (`certificable=false`).
- **`PROD-V2-6` (`reservas_web`):** `GET http://127.0.0.1:4326/api/disponibilidad?recurso=taller-meliponicultura-basica&desde=2026-12-10&hasta=2026-12-31` -> **`200 OK`**.

