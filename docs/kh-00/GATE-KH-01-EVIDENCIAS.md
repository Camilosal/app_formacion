# Informe de Evidencias y Cierre — `GATE-KH-01` (`AJ-09`)

- **Fecha:** `2026-11-28`
- **Commit base de referencia:** `3fd9271` (worktree con implementación `KH-01` sobre línea base `v0.2.1` / `0.2.2-kh01`)
- **Entorno evaluado:** `formacion_staging` (integralmente aislado en red `formacion_staging_net`, puerto loopback `127.0.0.1:4338` / Strapi `127.0.0.1:1351` / Sink `127.0.0.1:8029`)
- **Runtime verificado:** **Node.js `v26.13.1` Active LTS (`node:26-alpine`)** en `formacion_staging_app` y `formacion_staging_strapi`
- **Veredicto `GATE-KH-01`:** **`APROBADO EN STAGING`** *(Habilita inicio de `KH-02` en staging tras aprobar sus requisitos de entrada `D-01`, `D-02`, `D-05`, `ADR-001..005`. **NO autoriza despliegue a producción.**)*

---

## 1. Resumen Ejecutivo por Historia (`KH-01`)

| Orden | Historia | Alcance ejecutado | Resultado |
|---:|---|---|---|
| 1 | **`KH-01.4`** | Stack `formacion_staging` aislado en 13 componentes (`AJ-08`), upgrade a `node:26-alpine`, `pg_dump`/`pg_restore`, sink SMTP/n8n/Reservas, línea base `npm test` y `npm audit` | **`Aprobada`** |
| 2 | **`KH-01.1`** | Volumen aislado `formacion_staging_private_files:/app/private-files`, helper `private-storage.mjs` (`lstat`/realpath/MIME/sha256) y endpoint `GET /api/descargas/[leccionId]/[bloqueIndex]` | **`Aprobada`** |
| 3 | **`KH-01.2`** | Cierre de bypass ACL en `subir-recurso.ts` (0 archivos en `/public/uploads`), validación `ruta_privada` en `bloques-builder-core.mjs` y UI del constructor de lecciones | **`Aprobada`** |
| 4 | **`KH-01.3`** | Extensión aditiva de `entrega-practica/schema.json`, escritura en `/app/private-files/evidencias/<subjectKey>/<entregaId>/`, `GET /api/evidencias/[entregaId]/archivo`, ACL granular `AJ-10` en `evidencias-acl.mjs`, `entregas.astro` y `revisar.ts` | **`Aprobada`** |
| 5 | **`KH-01.5`** | Inspección previa Admin/BFF, bloqueo `403` en `nginx.conf` (`/users-permissions`, `/content-type-builder`, `/private-files`, `/app/private-files`), retiro `href="/admin"` y ocultamiento `/operacion` en `PortalLayout.astro` (`D-07`), meta `noindex`, y API Token granular `custom` con expiración 90d | **`Aprobada`** |
| 6 | **`GATE-KH-01`** | Verificación integral de pruebas unitarias, E2E en vivo, aislamiento e integridad intacta de producción | **`Aprobado (Staging)`** |

---

## 2. Evidencias de Pruebas Ejecutadas (`AJ-09`)

### 2.1 Suite Unitaria y de Contratos en Contenedor Node 26 Active LTS

- **Comando ejecutado:**
  `docker run --rm -v /home/ubuntu/negocio/data/app_formacion/strapi/src:/app/strapi/src:ro formacion_staging_test sh -c 'node -v && npm test'`
- **Runtime:** `v26.13.1`
- **Resultado:** **`36` casos ejecutados, `36` aprobados, `0` fallidos, `0` omitidos** (en `15` archivos `tests/*.test.mjs`; duración `11.17 s`).
  - Incluye el mínimo obligatorio de regresión (**`32` casos originales en `13` archivos**) — resolviendo el fallo histórico `5/13` del host al ejecutar dentro de contenedor con dependencias reales.
  - Incluye los casos nuevos/ampliados de `KH-01`:
    - `tests/private-storage.test.mjs`: escritura segura, verificación `sha256`/MIME y rechazo `403` ante `../`, `\`, `\0`, rutas absolutas y symlinks.
    - `tests/evidencias-acl.test.mjs`: `resolveSubjectKey` sin correo y matriz completa `401`/`403`/`200` (titular, otro estudiante, operador sin permiso, revisor de otra marca, revisor por marca/programa, superadmin).
    - `tests/portal-layout-security.test.mjs`: ausencia de `href="/admin"`, enlace `/operacion` condicionado a `isOperator` y meta `noindex` en staging.
    - `tests/nginx-config.test.mjs`: bloqueo `403` de `/uploads/privado`, `/private-files`, `/app/private-files`, `/users-permissions`, `/content-type-builder`.
    - `tests/bloques-builder.test.mjs`: rechazo de `ruta_privada` con traversal `../`.

### 2.2 Verificación End-to-End en Vivo sobre `formacion_staging`

- **Comando ejecutado:** `node scripts/verify-kh01-staging.mjs` (contra `http://127.0.0.1:4338`, `http://127.0.0.1:1351`, `http://127.0.0.1:8029`)
- **Resultado:** **`5/5` grupos E2E aprobados, `0` fallidos, `0` omitidos**:
  1. **`KH-01.4-health`**: `GET /api/health` -> `200 OK` (`strapi: true`, `redis: true`), cabecera `X-Robots-Tag: noindex, nofollow, noarchive`.
  2. **`KH-01.4-smtp`**: `POST /api/auth/magic-request` -> capturado por `formacion_staging_sink` (`count=1`) sin entrega externa real.
  3. **`KH-01.1+KH-01.2`**: `POST /api/operacion/cursos/lecciones/subir-recurso` guardó PDF sintético en `/app/private-files/recursos/...` con `sha256` verificable; `/app/public/uploads` permaneció en **`0` archivos**; bloqueo de traversal en `bloques` (`400`) y en endpoint descarga (`403`); acceso directo HTTP a `/private-files/*`, `/app/private-files/*` y `/uploads/privado/*` devolvió `403`; `GET /api/descargas/[leccionId]/0` respondió `401` anónimo, `403` sin matrícula, `200` (`Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `sha256` idéntico) con matrícula activa.
  4. **`KH-01.3`**: `POST /api/aula/entregas` escribió archivo en `/app/private-files/evidencias/est_<docId>/<entregaId>/...` con `privacidad: privada_titular` y **`0` archivos** en `/public/uploads`; webhook `entrega.enviada` capturado en `formacion_staging_sink`; `GET /api/evidencias/[entregaId]/archivo` respondió:
     - `401` sin sesión
     - `403` otro estudiante no titular
     - `403` operador `op_sin_evidencias` (`canReviewEvidencias: false`)
     - `403` revisor de otra marca (`rev_espacios` frente a programa de `iwage_granja`)
     - `200` estudiante titular (con `Cache-Control: private, no-store` y `sha256` exacto)
     - `200` revisor autorizado de marca (`rev_granja`)
     - `200` superadmin (`stg_admin`)
     - `POST /api/operacion/entregas/revisar` rechazó `403` para revisor de otra marca (`rev_espacios`) y permitió `200` a `rev_granja`.
  5. **`KH-01.5`**: `GET /users-permissions/roles` -> `403`; `GET /content-type-builder/content-types` -> `403`; `GET /admin` -> `200`; `GET /explorar` (anónimo) -> sin `href="/admin"`, sin `href="/operacion"` en `<nav>` y con `<meta name="robots" content="noindex, nofollow" />`; `GET /operacion` autenticado -> `200` y footer libre de `/admin`.

### 2.3 Verificación de Aislamiento, Respaldo/Restore y Token Granular

- **Aislamiento de red/volúmenes (`AJ-08`):** Sonda TCP desde `formacion_staging_app` confirmó inalcanzables (`TIMEOUT`) `sostenibilidad_db:5432`, `redis_app:6379`, `reservas_app:4326`, `n8n:5678` y `formacion_web:80`. Sonda de escritura en `/app/private-files/.probe-staging` dentro de staging confirmó aislamiento frente a `./strapi/private-files` de producción.
- **Backup & Restore PostgreSQL (`KH-01.4`):** `pg_dump -U formacion_stg_user -Fc formacion_staging` y `pg_restore` sobre BD temporal `formacion_staging_restore_test` completados con paridad **`74` tablas originales = `74` tablas restauradas** (`DROP DATABASE` y limpieza de `.dump` posteriores).
- **Token granular Strapi (`A-04`):** `strapi/scripts/provision-staging-token.js` revocó `full-access` y creó `formacion-staging-bff-granular` (`type: custom`, `kind: content-api`, `lifespan: 7776000000` [90 días], `expiresAt: 2027-02-26T21:54:34.470Z`, `permissionsCount: 50`, `has_expiry: t`). Verificado en live HTTP: `GET /api/programas` -> `200`, `GET /api/users-permissions/roles` -> `403`, `GET /api/content-type-builder/content-types` -> `403`.
- **Inspección Admin / Cloudflare Access (`AJ-10`):** El panel `/admin` sirve sobre `/admin`, `/content-manager`, `/upload`, `/i18n` y `/email`, y no depende de exponer `/users-permissions` ni `/content-type-builder` al exterior. No existe contenedor local `cloudflared` dentro del daemon Docker evaluado (el túnel opera fuera de la composición local); antes del futuro pase a producción se recomienda anteponer una política de **Cloudflare Access** sobre `/admin*`.
- **Producción intacta:** Contenedores productivos `formacion_web` (`Up 33 hours`) y `formacion_strapi` (`Up 3 days`) no fueron reconstruidos ni reiniciados; `/home/ubuntu/negocio/docker-compose.yml` (salvo cambios preexistentes ajenos a `formacion`) y `.env` no fueron tocados, y no se creó ningún `.env` local dentro de `app_formacion`.

---

## 3. Auditoría de Dependencias (`npm audit --omit=dev`) y Riesgos Residuales

1. **Dependencias `app_formacion` (runtime producción):** `1` vulnerabilidad de severidad **baja (`low`)** en `katex` (`0.11.0 - 0.18.1`, requiere actualización mayor a `0.19.1` con cambio potencialmente incompatible; sin vulnerabilidades medias, altas ni críticas).
2. **Dependencias `strapi/` (`@strapi/strapi@5.63.0`):** `29` vulnerabilidades (`6 moderate`, `23 high`) transitivas dentro del árbol oficial de `@strapi/strapi@5.63.0` (`@hono/node-server`, `glob`, `minimatch`, `react-router`, `zod`, etc.), varias ligadas a actualizaciones mayores forzadas del core de Strapi. Se mantiene mitigación perimetral bloqueando `/users-permissions` y `/content-type-builder` en Nginx y aislando Strapi detrás de BFF/token granular; se recomienda evaluar parches menores de `@strapi/strapi` v5.x antes de `KH-05`/producción.
3. **Espacio en disco del host (`/`):** Al cierre del Gate el sistema de archivos raíz reportó `8.9 GB` libres (`96%` de `194 GB`). Se debe vigilar y liberar espacio en el servidor antes de ejecutar builds de próximas épicas.
4. **Activos legacy antes de `KH-02`/`KH-03`:** En `GET /api/descargas/[leccionId]/[bloqueIndex]` y `GET /api/evidencias/[entregaId]/archivo` se mantuvo lectura fallback controlada para registros previos que aún apunten a `archivo.url`, evitando romper datos existentes hasta ejecutar el backfill y limpieza en `KH-02`/`KH-03`.
5. **Pase a producción (`AJ-05`):** Los cambios implementados y verificados operan en `formacion_staging`. Su eventual despliegue a `formacion_web`/`formacion_strapi` requiere orden explícita de liberación productiva e inventario de rollback, además de rotar el token de producción hacia uno granular equivalente.
