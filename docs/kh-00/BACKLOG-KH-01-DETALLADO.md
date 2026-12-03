# Backlog Detallado — Épica KH-01 (Staging Aislado, Seguridad, Almacenamiento Privado y Evidencias)

**Prioridad:** P0 (Bloqueante)  
**Restricción de salida:** **No se puede iniciar `KH-02` ni habilitar nuevas adquisiciones comerciales** hasta aprobar todas las historias y el `GATE-KH-01`.

> **Advertencia sobre identificadores (`AJ-04`):** Los códigos `KH-01.1`..`KH-01.5` se conservan para trazabilidad, pero **NO** representan el orden de ejecución. Ningún cambio técnico de `KH-01` puede preceder a la disponibilidad y validación de staging (`KH-01.4`).

---

## 1. Orden Obligatorio de Ejecución y Dependencias (`AJ-04`)

| Orden | Historia | Actividad | Depende de |
|---:|---|---|---|
| **1** | **`KH-01.4`** | Entorno `formacion_staging` aislado, upgrade a Node 26 Active LTS (`node:26-alpine`), respaldos y línea base de pruebas | **Gate Entrada KH-01** (`D-07`, `A-01`..`A-04`, `A-06`, `ADR-003`, `ADR-005`) |
| **2** | **`KH-01.1`** | Montaje de `/app/private-files` en `formacion_app` y lectura segura | `KH-01.4` |
| **3** | **`KH-01.2`** | Cierre de bypass ACL en `/uploads` y protección de activos descargables | `KH-01.1` |
| **4** | **`KH-01.3`** | Protección de evidencias privadas estudiantiles (`entregas-practicas`) | `KH-01.1` y política compatible con `KH-01.2` |
| **5** | **`KH-01.5`** | Seguridad perimetral Nginx, retiro footer `/admin` y token granular Strapi | `KH-01.4` (+ regresión flujos afectados) |
| **6** | **`GATE-KH-01`** | Validación integral de salida de `KH-01` | `KH-01.1`, `KH-01.2`, `KH-01.3`, `KH-01.4`, `KH-01.5` |

---

## 2. Especificación por Historia (en Orden de Ejecución)

### Orden 1: `KH-01.4` — Entorno `formacion_staging` integralmente aislado, upgrade a Node 26 Active LTS (`node:26-alpine`), respaldos y línea base de pruebas
- **Contexto:** Actualmente los `Dockerfile` ejecutan `node:22-alpine` (`strapi/package.json` limita `engines.node` a `<=22.x.x`), mientras que la versión Active LTS vigente por seguridad es **Node.js 26 Active LTS** (`node:26-alpine`, compatible con `astro 7.4.13` y `@strapi/strapi 5.63.0` cuyo lockfile declara `>=22.0.0 <=26.x.x`). Además `npm test` en host falla en `5/13` archivos por falta de dependencias locales y no existe entorno `staging`.
- **Archivos / Configuración:** `docker-compose.staging.yml` (bajo `A-02`), `Dockerfile`, `strapi/Dockerfile`, `package.json`, `strapi/package.json` (bajo `A-06`), `tests/*.test.mjs`.
- **Requisitos de aislamiento integral (`AJ-08`):** Runtime **`node:26-alpine` (Node 26 Active LTS)**, PostgreSQL (`formacion_staging` con usuario propio sin acceso a `formacion`), Strapi (`formacion_staging_strapi` y tokens propios), Astro (`formacion_staging_app`), Redis (aislamiento verificable), sesiones/cookies/secretos independientes, volúmenes (`staging-private-files`, `staging-uploads`) separados, Wompi sandbox, SMTP capturado/controlado, n8n aislado, SSO de prueba, acceso restringido (`noindex`), logs sin secretos y datos sintéticos/anonimizados.
- **Criterios de aceptación:**
  - Contenedores `formacion_staging_app` y `formacion_staging_strapi` construidos y validados sobre **`node:26-alpine` (Node.js 26 Active LTS)** sin errores de módulos nativos ni warnings de `engines`, junto con auditoría `npm audit`.
  - Pruebas negativas verifican que staging **no puede** leer ni escribir en BD, volúmenes, órdenes, cobros, sesiones ni comunicaciones productivas.
  - Ejecución en contenedor **Node 26 Active LTS** aprueba **el mínimo de regresión (23 casos originales en 13 archivos) más todas las pruebas nuevas** de aislamiento/backup (`AJ-09`).
  - `pg_dump -Fc` y `pg_restore` probados con éxito sobre `formacion_staging`.

### Orden 2: `KH-01.1` — Montaje de `/app/private-files` en `formacion_app` y validación de lectura segura
- **Dependencia:** `KH-01.4`.
- **Problema AS-IS:** `docker-compose.yml` monta `./data/app_formacion/strapi/private-files:/app/private-files` solo en `formacion_strapi`, no en `formacion_app`, provocando `404` en `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts`.
- **Archivos:** `docker-compose.yml` (y staging), `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts`, `src/lib/downloads-acl.mjs`.
- **Criterios de aceptación:**
  - `formacion_staging_app` monta el volumen privado con permisos correctos para el usuario `astro`.
  - Prueba de integración confirma descarga `200` (`Cache-Control: private, no-store`) y rechazo `403` ante path traversal (`../`).

### Orden 3: `KH-01.2` — Cierre del bypass ACL en `/uploads` y política de almacenamiento privado
- **Dependencia:** `KH-01.1`.
- **Problema AS-IS:** `src/pages/api/operacion/cursos/lecciones/subir-recurso.ts` sube descargables vía `strapiUploadFile()` a `/public/uploads/*`, servidos directamente por `nginx.conf` sin ACL.
- **Archivos:** `src/pages/api/operacion/cursos/lecciones/subir-recurso.ts`, `nginx.conf`, `src/lib/strapi.ts`.
- **Criterios de aceptación:**
  - Los activos descargables protegidos se guardan únicamente en `/app/private-files/recursos/` (nunca en `/public/uploads`).
  - Petición directa HTTP a rutas privadas retorna `403` o `404`; `/uploads` queda reservado exclusivamente a portadas e imágenes públicas.

### Orden 4: `KH-01.3` — Protección de evidencias privadas estudiantiles (`entregas-practicas`)
- **Dependencia:** `KH-01.1` y política compatible con `KH-01.2`.
- **Problema AS-IS:** `src/pages/api/aula/entregas.ts:88-90` sube evidencias de estudiantes mediante `strapiUploadFile(file)` a `/public/uploads` sin protección.
- **Archivos:** `src/pages/api/aula/entregas.ts`, nuevo `src/pages/api/evidencias/[entregaId]/archivo.ts`.
- **Reglas de permiso (`AJ-10`):** Un operador autenticado **no** recibe acceso automático a todas las evidencias de todos los estudiantes; se valida **titularidad (`subject_key`)**, **rol**, **marca o programa asignado** y **responsabilidad de revisión**.
- **Criterios de aceptación:**
  - Archivos de `POST /api/aula/entregas` se escriben en `/app/private-files/evidencias/<subjectKey>/<entregaId>/`.
  - `GET /api/evidencias/[entregaId]/archivo` responde `401` sin sesión, `403` para otro estudiante o para un operador sin marca/programa asignado, y `200` únicamente para el titular o revisor autorizado.

### Orden 5: `KH-01.5` — Seguridad perimetral Nginx, retiro footer `/admin` y API token granular Strapi
- **Dependencia:** `KH-01.4`.
- **Problema AS-IS:** `nginx.conf:64` expone `/users-permissions`; `PortalLayout.astro:132` enlaza `<a href="/admin">CMS Strapi</a>`; `formacion-web-token` es `full-access` sin expiración.
- **Archivos:** `nginx.conf`, `src/components/PortalLayout.astro`, Strapi API Tokens (staging).
- **Requisitos previos (`AJ-10`):** Antes de bloquear rutas en Nginx, inspeccionar dependencias reales de `/admin`, plugins Strapi, BFF Astro y `/operacion`; evaluar Cloudflare Access u opción existente. El token granular debe tener permisos mínimos, sin acceso a configuración global, con expiración/rotación, revocable y gestionado fuera del repo. Retirar `/admin` del footer (sujeto a `D-07`) y ocultar `/operacion` a no operadores (sin tratar esto como único control de seguridad).
- **Criterios de aceptación:**
  - `/users-permissions` y `/content-type-builder` bloqueados al exterior sin romper Strapi Admin, BFF ni Studio (regresión probada).
  - Footer público sin enlace `/admin`.
  - `formacion_staging_app` operando 100% con token granular con expiración.

---

## 3. `GATE-KH-01` — Validación Integral de Cierre (`AJ-04`, `AJ-09`)

El cierre de `KH-01` exige aprobar todas las historias anteriores y entregar un **informe de pruebas con el formato obligatorio (`AJ-09`)**:
- Commit/versión evaluada, entorno (`formacion_staging`), comando ejecutado, casos ejecutados, aprobados, fallidos, omitidos con justificación, evidencias relevantes y riesgos residuales.
- **Criterio de aprobación:** mínimo de regresión (`23` casos base en 13 archivos) + **todas** las pruebas nuevas de aislamiento, seguridad de activos/evidencias, perímetro Nginx y restore aprobadas, sin fallos críticos ni bloqueantes.
- **Nota:** La aprobación de `GATE-KH-01` habilita **`KH-02` en staging**; cualquier paso a producción requiere autorización separada de despliegue (`AJ-05`).
