# 01. Inventario Técnico AS-IS (`app_formacion`)

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

**Alcance:** Inspección verificada sobre código fuente, configuración Docker/Nginx, PostgreSQL (`formacion`, `reservas`, `espacios_plus`, `marca_personal`, `iwage`) y contenedores activos en el host al 2026-11-27.

---

## 1. Repositorios, Servicios y Dependencias del Ecosistema

El portal `https://formacion.iwage.co` no opera aislado; forma parte del monorepo operativo en `/home/ubuntu/negocio` (`docker-compose.yml` raíz) y se articula con 5 aplicaciones y 3 servicios de infraestructura compartida:

| Servicio / Carpeta | Contenedor Docker | Puerto Host -> Contenedor | Rol frente a `app_formacion` |
|---|---|---|---|
| `data/app_formacion/` | `formacion_web` (`formacion_app`) | `127.0.0.1:4328 -> 80` (Nginx interno -> Astro `:4328`) | BFF SSR + Proxy inverso + Portales públicos, aula y estudio operativo |
| `data/app_formacion/strapi/` | `formacion_strapi` | `127.0.0.1:1341 -> 1337` | CMS Strapi v5, API REST de dominio formativo y Admin Panel `/admin` |
| `sostenibilidad_db` (Postgres 16) | `sostenibilidad_db` | `127.0.0.1:5432 -> 5432` | Base de datos `formacion` (además de `reservas`, `iwage`, `espacios_plus`, `marca_personal`, etc.) |
| `redis` (`redis:7-alpine`) | `redis_app` | `127.0.0.1:6379 -> 6379` | Sesiones (`frm:session:*`, `frm:admin_session:*`), Magic Links (`frm:magic:*`), nonces SSO (`frm:sso:nonce:*`), rate limit y caché (`frm:public:*`) |
| `data/app_reservas/` | `reservas_web` (`reservas_app`) + `reservas_strapi` | `4326`, `1339 -> 1337` | **Única pasarela de comercio y reservas** (Wompi), agenda de cupos/disponibilidad y **Portal único de usuario (`Mi Cuenta`)** |
| `data/app_iwage/` | `iwage_web` + `iwage_strapi` | `4321 -> 80`, `1338 -> 1337` | Vitrina de marcas (`granja`, `meliponas`, `naturaleza`, `cafe`, `hospeda`, `tierras`); consume `GET /api/public/programas` vía `src/lib/formacion-hub.ts` |
| `data/app_gallinero/` | `iwagranja-*` | `3100` (staging) / prod | App operativa IwaGranja; genera enlaces SSO firmados hacia `formacion.iwage.co/auth/sso` vía `src/lib/formacion-sso.ts` |
| `data/app_espacios_plus/` | `espacios_plus_web` + `espacios_plus_strapi` | `4323 -> 80`, `1340 -> 1337` | Origen histórico de los 14 recursos descargables (`recursos`) importados por `seed-pilotos-fase1.mjs` |
| `data/app_marca_personal/` | `marca_personal_web` + `marca_personal_strapi` | `3004 -> 80`, `1337 -> 1337` | Origen histórico de los 9 productos digitales (`producto_digitales`) importados por `seed-pilotos-fase1.mjs` |
| `n8n` | `n8n_app` | `127.0.0.1:5678 -> 5678` | Receptor de webhooks salientes HMAC desde `app_formacion` (`docs/n8n-workflow-formacion-crm.json`) |

---

## 2. Stack Tecnológico Real Verificado

### 2.1 Frontend y BFF (`data/app_formacion/package.json`)
- **Runtime:** Node.js `>=22.12.0` (container `node:22-alpine`).
- **Framework web:** `astro` `^7.1.3` en modo `output: 'server'` con `@astrojs/node` `^11.0.2` (`mode: 'standalone'`), `security.checkOrigin: false`.
- **UI & Estilos:** `@astrojs/react` `^4.2.0` + `react` / `react-dom` `^19.0.0`, `tailwindcss` `^4.3.3` (`@tailwindcss/vite`).
- **Persistencia/Caché/Sesiones:** `ioredis` `^5.4.2`.
- **Utilidades de dominio:**
  - `pdf-lib` `^1.17.1` y `qrcode` `^1.5.4` (generación de certificados PDF y QR de asistencia/verificación).
  - `katex` `^0.16.21` (fórmulas matemáticas en contenido enriquecido; script `prebuild: node scripts/copy-katex.mjs`).
  - `bcryptjs` `^3.0.3` (verificación de contraseña de operador).
  - `nanoid` `^5.0.0` (tokens de sesión y magic links).
  - `nodemailer` `^10.6.0` (envío de Magic Links y correos de bienvenida de matrícula).

### 2.2 CMS y Persistencia (`data/app_formacion/strapi/package.json`)
- **CMS:** `@strapi/strapi` `^5.0.0` + `@strapi/plugin-users-permissions` `^5.0.0`.
- **Base de datos:** PostgreSQL 16 (`pg` `^8.12.0`), base `formacion` en `sostenibilidad_db`, pool min `2` / max `10`.
- **Configuración REST (`strapi/config/api.ts`):** `defaultLimit: 50`, `maxLimit: 200`, `withCount: true`.
- **Límites de carga (`strapi/config/middlewares.ts`):** `formLimit: 100mb`, `jsonLimit: 10mb`, `maxFileSize: 100MB`.

---

## 3. Configuración de Despliegue, Red y Seguridad (Nginx + Docker)

### 3.1 Contenedores y Volúmenes (`docker-compose.yml`, líneas 1819-1906)
- **`formacion_strapi`**:
  - Límite de memoria: `1536M`.
  - Healthcheck: `http://127.0.0.1:1337/_health` cada 10s.
  - Volúmenes montados:
    - `./data/app_formacion/strapi/public/uploads:/app/public/uploads`
    - `./data/app_formacion/strapi/private-files:/app/private-files`
- **`formacion_app` (`container_name: formacion_web`)**:
  - Límite de memoria: `512M`.
  - Healthcheck: `http://127.0.0.1/api/health` cada 30s.
  - **Arranque (`Dockerfile`):** levanta `node ./dist/server/entry.mjs` como usuario `astro` en `127.0.0.1:4328` y ejecuta `nginx -g "daemon off;"` en puerto `80`.
  - **Hallazgo crítico:** `formacion_app` **NO monta** `./data/app_formacion/strapi/private-files:/app/private-files` en `docker-compose.yml`, aunque `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` intenta leer archivos de `path.resolve('/app/private-files')`.

### 3.2 Reglas de Enrutamiento Nginx (`data/app_formacion/nginx.conf`)
- `CF-Connecting-IP` configurado como `real_ip_header` para redes locales/Docker.
- Rate limits: `general` (`300r/m`, burst `60`) y `auth_magic` (`20r/m`, burst `10` en `= /api/auth/magic-request`).
- `location ^~ /uploads/privado` -> retorna `403`.
- `location ^~ /uploads` -> proxy directo a `http://formacion_strapi:1337` con `Cache-Control: public, immutable` (30d). **Riesgo:** todo archivo subido por `/api/upload` termina aquí sin validación de matrícula.
- `location ^~ /admin` y `~ ^/(content-manager|content-type-builder|upload|users-permissions|i18n|email)(/|$)` -> proxy directo a `formacion_strapi:1337` (`client_max_body_size 100m`). **Nota:** `/admin` omite `security-headers.conf` para evitar doble CSP; `/users-permissions` queda expuesto públicamente a través del dominio.
- `location /` -> proxy a `astro_backend` (`127.0.0.1:4328`, `client_max_body_size 15m`) con `nginx/security-headers.conf` (HSTS 2 años, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, CSP con `frame-src` permitido para `reservas.iwage.co`, YouTube, Vimeo y Bunny `iframe.mediadelivery.net`).

### 3.3 Variables de Entorno Utilizadas (Solo Nombres, Sin Secretos)
- **URLs e Infraestructura:** `APP_URL`, `STRAPI_URL`, `STRAPI_TOKEN` (`STRAPI_FORMACION_TOKEN`), `REDIS_URL`, `RESERVAS_API_URL`, `RESERVAS_PUBLIC_URL`, `HOST`, `PORT`, `NODE_ENV`.
- **Seguridad e Integraciones:** `RESERVAS_SYNC_TOKEN`, `FORMACION_CACHE_SECRET`, `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`, `FORMACION_IWAGRANJA_SSO_SECRET`, `FORMACION_N8N_WEBHOOK_URL` (`N8N_FORMACION_WEBHOOK_URL`), `ADMIN_USER`, `ADMIN_PASS_HASH`.
- **Strapi:** `DATABASE_CLIENT`, `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`, `FORMACION_CACHE_URL`.
- **Correo:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

---

## 4. Inventario de Rutas, Endpoints, Componentes y Librerías en Astro

### 4.1 Páginas SSR (`src/pages/**/*.astro` — 17 páginas)
| Ruta | Archivo | Propósito y Control de Acceso |
|---|---|---|
| `/` | `src/pages/index.astro` | Portada del Hub: catálogo destacado, 6 categorías marketplace y sellos de marca (Público) |
| `/explorar` | `src/pages/explorar.astro` | Explorador filtrable por categoría, marca, modalidad, nivel y gratis/pago (Público) |
| `/marca/[marca]` | `src/pages/marca/[marca].astro` | Vitrina con tematización dinámica por `marca-origen` (`tema_json`) (Público) |
| `/p/[slug]` | `src/pages/p/[slug].astro` | Ficha de programa: temario, ediciones, slots de disponibilidad desde Reservas, checkout o inscripción gratis; permite preview draft a operador |
| `/aula/[programa]/[leccion]` | `src/pages/aula/[programa]/[leccion].astro` | Aula interactiva: renderiza Dynamic Zone (7 tipos de bloque), progreso, checklist, quiz y entregas. Acceso si `matricula` activa/completada, `es_preview_gratis` o sesión operador |
| `/mi-aprendizaje` | `src/pages/mi-aprendizaje/index.astro` | Panel del estudiante en Formación: matrículas, barras de progreso, QR de asistencia y enlaces a certificados PDF (Requiere `formacion_session`) |
| `/auth/login` | `src/pages/auth/login.astro` | Portal de entrada unificado: redirige/vincula a `reservas.iwage.co/mi-cuenta` (Mi Cuenta único del ecosistema) |
| `/auth/magic` | `src/pages/auth/magic.astro` | Consumidor de Magic Link (`GETDEL` un solo uso en Redis) -> crea `formacion_session` |
| `/auth/sso` | `src/pages/auth/sso.astro` | Consumidor de SSO HMAC (`source=reservas` o `iwagranja`) -> anti-replay nonce -> auto-matrícula IwaGranja -> `formacion_session` |
| `/verificar/[codigo]` | `src/pages/verificar/[codigo].astro` | Verificación pública de autenticidad de certificado por código y estado de revocación |
| `/operacion/login` | `src/pages/operacion/login.astro` | Login administrativo de operadores (`ADMIN_USER` + `ADMIN_PASS_HASH` bcrypt) |
| `/operacion` | `src/pages/operacion/index.astro` | Dashboard operativo (Requiere `formacion_op_session`) |
| `/operacion/cursos` | `src/pages/operacion/cursos/index.astro` | Listado y creación de programas en Studio |
| `/operacion/cursos/[slug]` | `src/pages/operacion/cursos/[slug].astro` | Studio editorial completo (monolito de **104.8 KB**): edita programa, módulos, lecciones, ediciones, importador MD, certificados en lote |
| `/operacion/cursos/[slug]/lecciones/[leccionId]` | `src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro` | Editor visual de bloques (Dynamic Zone) por lección |
| `/operacion/matriculas` | `src/pages/operacion/matriculas.astro` | Gestión de matrículas, emisión manual (becas), consulta `evento-inbox` y botón de sync Reservas |
| `/operacion/entregas` | `src/pages/operacion/entregas.astro` | Bandeja de revisión/aprobación de entregas prácticas |
| `/operacion/asistencia` | `src/pages/operacion/asistencia.astro` | Check-in presencial por código/QR de matrícula |

### 4.2 Endpoints API (`src/pages/api/**/*.ts` — 32 endpoints)

| Grupo | Endpoint | Método | Autenticación / Protección |
|---|---|---|---|
| **Salud / Caché** | `/api/health` | `GET` | Público (verifica Strapi `/_health` + ping Redis) |
| | `/api/internal/cache-invalidate` | `POST` | Bearer `FORMACION_CACHE_SECRET` |
| **Catálogo Público** | `/api/public/programas` | `GET` | Público + CORS whitelist (`*.iwage.co`, `espaciosplus.com`, `camilosaldarriaga.com`, localhost) + Caché Redis 60s/300s |
| | `/api/public/programas/[slug]` | `GET` | Público + CORS whitelist + Caché Redis 300s |
| **Auth / Portal** | `/api/auth/magic-request` | `POST` | Público + rate limit Nginx `20r/m` + Redis `5/300s` por email |
| | `/api/auth/ir-portal` | `POST` | Público: asegura cliente en Reservas (`X-Sync-Token`) y devuelve `loginUrl`/`registroUrl` de Mi Cuenta |
| | `/api/auth/logout` | `POST` | Limpia `formacion_session` en Redis y cookie |
| **Checkout / Inscripción** | `/api/checkout/disponibilidad` | `GET` | Público -> proxy a `reservas_app/api/disponibilidad` |
| | `/api/checkout/iniciar` | `POST` | Público -> asegura cliente en Reservas y crea reserva (`/api/reservas`) u orden (`/api/ordenes`) con Wompi |
| | `/api/aula/inscribir-gratis` | `POST` | Público (si email/nombre válido) o con `formacion_session` -> activa matrícula gratis vía Strapi `activar-desde-evento` |
| **Aula / Descargas / Certs** | `/api/aula/progreso` | `POST` | Cookie `formacion_session` -> verifica pertenencia de matrícula y recalcula `progreso_pct` |
| | `/api/aula/entregas` | `POST` | Cookie `formacion_session` -> sube archivo vía `strapiUploadFile` y crea/actualiza `entrega-practica` |
| | `/api/descargas/[leccionId]/[bloqueIndex]` | `GET` | `formacion_op_session` o (`formacion_session` + matrícula `activa`/`completada` salvo `requiere_matricula=false`) |
| | `/api/certificados/[codigo]/pdf` | `GET` | Público por código no revocado (genera PDF on-the-fly con `pdf-lib` + QR) |
| **Integración Reservas** | `/api/integrations/reservas/enrollment` | `POST` | HMAC-SHA256 canónico (`FORMACION_RESERVAS_HMAC_SECRET`, ±300s) -> llama Strapi `matriculas/activar-desde-evento` |
| | `/api/integrations/reservas/mis-cursos` | `GET` | HMAC-SHA256 canónico -> retorna `matriculas` y `recomendados` por email |
| **Operación / Studio** | `/api/operacion/login`, `/logout` | `POST` | Credenciales operador (`ADMIN_USER` / `ADMIN_PASS_HASH`) -> cookie `formacion_op_session` |
| | `/api/operacion/sync-reservas` | `POST` | `formacion_op_session` o `X-Sync-Token` -> `syncAllFormacionToReservas()` |
| | `/api/operacion/matriculas/manual` | `POST` | `formacion_op_session` -> matrícula manual (`beca_admin`) + welcome mail |
| | `/api/operacion/asistencia/checkin` | `POST` | `formacion_op_session` -> confirma asistencia por `qr_token` o `codigo` |
| | `/api/operacion/entregas/revisar` | `POST` | `formacion_op_session` -> cambia estado de entrega práctica |
| | `/api/operacion/certificados/emitir` | `POST` | `formacion_op_session` -> emite certificado verificable con hash de integridad |
| | `/api/operacion/cursos/programa` | `POST/PUT/DELETE` | `formacion_op_session` -> CRUD programa en Strapi |
| | `/api/operacion/cursos/modulos` | `POST/PUT/DELETE` | `formacion_op_session` -> CRUD/reordenamiento módulo |
| | `/api/operacion/cursos/lecciones` | `POST/PUT/DELETE` | `formacion_op_session` -> CRUD/reordenamiento lección |
| | `/api/operacion/cursos/lecciones/bloques` | `PUT` | `formacion_op_session` -> guarda Dynamic Zone de bloques |
| | `/api/operacion/cursos/lecciones/subir-imagen` | `POST` | `formacion_op_session` -> sube imagen (`<=8MB`) a Strapi `/api/upload` |
| | `/api/operacion/cursos/lecciones/subir-recurso` | `POST` | `formacion_op_session` -> sube archivo (`<=15MB`, `.pdf,.dxf,.zip,.xlsx,.csv,.docx,.txt,...`) a Strapi `/api/upload` (**expuesto en `/uploads`**) |
| | `/api/operacion/cursos/ediciones` | `POST/PUT` | `formacion_op_session` -> CRUD edición/cohorte |
| | `/api/operacion/cursos/importar-md` | `POST` | `formacion_op_session` -> parser Markdown a programa/módulos/lecciones |
| | `/api/operacion/cursos/certificados-lote` | `POST` | `formacion_op_session` -> emisión masiva de certificados elegibles |

### 4.3 Componentes UI (`src/components/`) y Librerías (`src/lib/`)
- **Componentes Astro (4):** `PortalLayout.astro`, `OperacionSidebar.astro`, `HelpSectionCard.astro`, `FieldLabel.astro`.
- **Librerías Core (`src/lib/` — 17 módulos + `.d.mts`):**
  - Autenticación y seguridad: `auth.ts`, `portal-auth.ts`, `hmac.mjs`, `downloads-acl.mjs`.
  - Integración y datos: `strapi.ts`, `redis.ts`, `reservas-sync.ts`, `correo.ts`, `notificar.ts`, `notificar-core.mjs`.
  - Dominio editorial y classroom: `categorias-marketplace.mjs`, `tema-marca.ts`, `cursos-studio-core.mjs`, `bloques-builder-core.mjs`, `curso-markdown-importer.mjs`, `rich-text-core.mjs`, `entregas-core.mjs`, `certificados-core.mjs`, `operacion-help.mjs`.

---

## 5. Modelo Strapi v5, Permisos, Lifecycles y Tokens

### 5.1 Collection Types (`strapi/src/api/`)
1. `marca-origen` (`marcas_origen`, `draftAndPublish: true`): `nombre`, `slug`, `dominio_publico`, `descripcion`, `logo`, `tema_json`, `webhook_url`, `activa`, `programas (1:N)`.
2. `programa` (`programas`, `draftAndPublish: true`): `titulo`, `slug`, `subtitulo`, `descripcion_corta`, `descripcion`, `portada`, `marca (N:1)`, `modalidad` (`microleccion_ruta`, `curso_asincrono`, `taller_presencial`, `cohorte_hibrida`, `guia_kit`), `nivel`, `nivel_acceso` (`L0_esencial`..`L5_cohorte`), `requiere_pago`, `precio_cop`, `moneda`, `reservas_recurso_slug`, `entitlement_requerido`, `fuente_externa_tipo`, `fuente_externa_id`, `url_vitrina_origen`, `certificable`, `horas_certificadas`, `reglas_certificado_json`, `modulos (1:N)`, `ediciones (1:N)`, `matriculas (1:N)`.
3. `modulo` (`modulos`, `draftAndPublish: true`): `titulo`, `descripcion`, `orden`, `programa (N:1)`, `lecciones (1:N)`.
4. `leccion` (`lecciones`, `draftAndPublish: true`): `titulo`, `slug`, `orden`, `duracion_minutos`, `nivel_acceso`, `es_preview_gratis`, `external_lesson_key`, `modulo (N:1)`, `bloques (Dynamic Zone)`.
5. `edicion-cohorte` (`ediciones_cohortes`, `draftAndPublish: true`): `codigo`, `titulo`, `programa (N:1)`, `fecha_inicio`, `fecha_fin`, `horario_texto`, `ubicacion_o_url`, `cupo_maximo`, `instructor_nombre`, `reservas_aliado_id`, `reservas_recurso_slug`, `estado` (`abierta`, `llena`, `en_curso`, `finalizada`, `cancelada`), `matriculas (1:N)`.
6. `estudiante` (`estudiantes`, `draftAndPublish: false`): `nombre`, `email (unique)`, `telefono`, `documento_tipo`, `documento_numero`, `reservas_cliente_id`, `iwagranja_user_id`, `twenty_contact_id`, `entitlements_json`, `metadata`, `matriculas (1:N)`.
7. `matricula` (`matriculas`, `draftAndPublish: false`): `codigo (unique)`, `estudiante (N:1)`, `programa (N:1)`, `edicion (N:1)`, `estado` (`pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision`), `origen_activacion` (`gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin`), `referencia_externa`, `progreso_pct`, `asistencia_confirmada_at`, `completada_at`, `qr_token (unique)`, `metadata`, `progresos (1:N)`, `entregas (1:N)`, `certificado (1:1)`.
8. `progreso-leccion` (`progresos_lecciones`, `draftAndPublish: false`): `matricula (N:1)`, `leccion (N:1)`, `estado` (`no_iniciada`, `en_progreso`, `completada`), `checklist_marcado_json`, `puntaje_quiz`, `tiempo_segundos`, `completada_at`.
9. `entrega-practica` (`entregas_practicas`, `draftAndPublish: false`): `matricula (N:1)`, `leccion (N:1)`, `origen` (`aula`, `iwagranja_app`, `presencial`), `evidencia_texto`, `archivo (media)`, `external_practice_ref`, `estado_revision` (`pendiente`, `aprobada`, `ajustes_solicitados`), `feedback_instructor`, `revisado_at`.
10. `certificado` (`certificados`, `draftAndPublish: false`): `codigo_verificacion (unique)`, `matricula (1:1)`, `nombre_titular_snapshot`, `titulo_programa_snapshot`, `marca_snapshot`, `horas_certificadas`, `emitido_at`, `revocado_at`, `hash_integridad`.
11. `evento-inbox` (`eventos_inbox`, `draftAndPublish: false`): `event_id (unique)`, `origen` (`reservas`, `iwagranja`, `admin`), `tipo_evento`, `referencia`, `estado` (`procesado`, `ignorado_duplicado`, `revision`, `fallido`), `payload_resumen_json`, `procesado_at`, `error`.

### 5.2 Componentes Dynamic Zone (`strapi/src/components/leccion/`)
1. `leccion.texto-enriquecido` (`titulo`, `contenido`)
2. `leccion.video-externo` (`titulo`, `proveedor`, `video_id`, `duracion_seg`, `transcripcion`)
3. `leccion.recurso-descargable` (`titulo`, `descripcion`, `archivo`, `ruta_privada`, `tipo_archivo`, `requiere_matricula`)
4. `leccion.checklist` (`titulo`, `items_json`)
5. `leccion.quiz` (`titulo`, `puntaje_minimo`, `preguntas_json`)
6. `leccion.campo-10-pasos` (`lesson_key`, `purposes_json`, `species_json`, `block1_field_question`..`block10_editorial_meta_json` — paridad 1:1 con `app_gallinero/src/lib/school-curriculum.ts`)
7. `leccion.referencia-externa` (`titulo`, `fuente`, `url`, `resumen`)

### 5.3 Controladores Custom, Lifecycles y Permisos
- **Controlador custom:** `POST /api/matriculas/activar-desde-evento` (`strapi/src/api/matricula/controllers/matricula.ts`), ejecutado dentro de `strapi.db.transaction`: garantiza idempotencia por `evento-inbox.event_id`, hace upsert de `estudiante` por `email ($eqi)`, resuelve `programa` (published) y `edicion`, y activa (`enrollment.paid`) o revoca/marca en revisión si ya existe certificado (`enrollment.refunded`/`cancelled`).
- **Lifecycles:** `marca-origen`, `programa`, `modulo`, `leccion`, `edicion-cohorte` ejecutan `notificarInvalidacionCache()` hacia `http://formacion_app:80/api/internal/cache-invalidate` en `afterCreate/afterUpdate/afterDelete`.
- **Permisos `up_permissions`:** El rol `Public` solo tiene 8 acciones de `plugin::users-permissions.auth.*` (ningún permiso de lectura sobre `api::*`). El rol `Authenticated` tiene 5 acciones de `users-permissions`.
- **API Tokens (`strapi_api_tokens`):** Existen 3 tokens (`Read Only`, `Full Access`, y `formacion-web-token` de tipo `full-access` sin `expires_at`, usado activamente por `formacion_app`).

---

## 6. Análisis de Operación Actual (Auth, Mi Cuenta, Pagos, Progreso y Descargas)

1. **Autenticación y Sesión:**
   - **Sin contraseñas en `app_formacion`:** La identidad de usuario final es administrada por `app_reservas` (`users-permissions` en `reservas_strapi` + `clientes`).
   - **SSO Firmado:** `app_reservas` (`/api/portal/sso-formacion`) y `app_gallinero` (`/api/escuela/sso`) firman un payload base64url (expiración 60s, `nonce` de 12 bytes) con `FORMACION_RESERVAS_SSO_SECRET` / `FORMACION_IWAGRANJA_SSO_SECRET`. `/auth/sso` valida la firma, bloquea replay vía `SET frm:sso:nonce:<source>:<nonce> 1 EX 120 NX`, sincroniza/crea el `estudiante` en Strapi, si `source=iwagranja` auto-matricula en `escuela-operacion-iwagranja` (y ruta destino si aplica), y emite cookie `formacion_session` (`HttpOnly`, `SameSite=Lax`, TTL 7 días en Redis).
   - **Magic Link:** `/api/auth/magic-request` genera token `nanoid(48)` en Redis (`TTL 900s`) y envía correo vía SMTP (`nodemailer`); `/auth/magic` consume atópicamente con `GETDEL`.
2. **Mi Cuenta Unificado:**
   - En `reservas.iwage.co/mi-cuenta/aprendizaje` (`app_reservas/src/pages/mi-cuenta/aprendizaje.astro`), Reservas consulta en tiempo real `GET /api/integrations/reservas/mis-cursos?email=...` (firmado HMAC), cruza con sus `reservas` y `ordenes` locales, y ofrece apertura al aula con 1 clic vía `/api/portal/sso-formacion`.
   - En `formacion.iwage.co/mi-aprendizaje`, Formación consulta sus `matriculas` locales en Strapi y renderiza QRs y certificados PDF.
3. **Pagos, Órdenes y Reservas:**
   - Todo cobro de programa pago o taller presencial pasa por `POST /api/checkout/iniciar`, que asegura al `cliente` en Reservas (`/api/clientes/asegurar-formacion`) y crea una `reserva` (`POST /api/reservas` para `taller_presencial`/`cohorte_hibrida`) o una `orden` (`POST /api/ordenes` para `curso_asincrono`/`guia_kit`/`microleccion_ruta`), devolviendo `checkout_url` de Wompi.
   - Al confirmarse el pago (webhook Wompi en `app_reservas/src/pages/api/pagos/webhook.ts`, o confirmación/reembolso admin), Reservas dispara `dispatchFormacionEnrollment()` (máximo 2 intentos en memoria) hacia `POST /api/integrations/reservas/enrollment`.
4. **Progreso, Entregas y Certificados:**
   - `POST /api/aula/progreso` registra `progreso-leccion`, checklists y puntaje de quiz, recalculando `matricula.progreso_pct` y marcando `completada` al llegar a 100%.
   - `POST /api/aula/entregas` sube evidencias y crea/actualiza `entrega-practica`.
   - `POST /api/operacion/certificados/emitir` evalúa reglas en `reglas_certificado_json`, genera código único y `hash_integridad`, y crea el snapshot inmutable en `certificados`.
5. **Descarga de Archivos (`src/pages/api/descargas/[leccionId]/[bloqueIndex].ts`):**
   - Valida acceso vía `downloads-acl.mjs` (`requiere_matricula=false` o matrícula `activa`/`completada` o sesión operador).
   - **Brecha crítica 1:** El endpoint busca los bloques por índice posicional `bloqueIndex` dentro del array `leccion.bloques`, lo cual es frágil ante cualquier reordenamiento editorial en Studio.
   - **Brecha crítica 2:** Si usa `bloque.ruta_privada`, intenta leer de `/app/private-files`, directorio que **no existe montado** en el contenedor `formacion_web`.
   - **Brecha crítica 3:** Si usa `bloque.archivo.url`, hace proxy desde `formacion_strapi/uploads/...`, pero Nginx expone `/uploads/` públicamente sin pasar por Astro ni validar ACL.

---

## 7. Estado de la Suite de Pruebas Existente

Al ejecutar `npm test` (`node --test tests/*.test.mjs`) en `/home/ubuntu/negocio/data/app_formacion` (host sin `node_modules` locales):
- **Total archivos de test:** 13 archivos (`23` casos reportados).
- **Resultado observado en host:** **18 pasan, 5 fallan** por ausencia de `node_modules` en el host (`katex`, `pdf-lib` y `vite` faltantes en `/home/ubuntu/negocio/data/app_formacion/node_modules`, ya que `npm install` se ejecuta dentro del `Dockerfile` en etapa de build).
- **Tests que pasaron en host:** `campo-10-pasos-schema.test.mjs`, `cursos-studio-core.test.mjs`, `downloads-acl.test.mjs`, `entregas-validation.test.mjs`, `hmac.test.mjs`, `nginx-config.test.mjs`, `notificar-core.test.mjs`, `operacion-help.test.mjs`.
- **Tests bloqueados en host por dependencias de imagen Docker:** `bloques-builder.test.mjs` (`katex`), `certificates.test.mjs` (`pdf-lib`), `curso-markdown-importer.test.mjs` (`pdf-lib`), `portal-auth.test.mjs` (`vite`), `rich-text-core.test.mjs` (`katex`).
