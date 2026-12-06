# Informe de Evidencias y Entrega Técnica — `GATE-KH-04` (`staging`)

- **Fecha:** `2026-11-29`
- **Entorno evaluado:** `formacion_staging` (`127.0.0.1:4338` / Strapi `127.0.0.1:1351`) integrado con `reservas_staging` (`127.0.0.1:4339` / Strapi `127.0.0.1:1352` / **Wompi Sandbox** `https://sandbox.wompi.co/v1`)
- **Alcance ejecutado:** Experiencias públicas y personales de **`KH-04.1` a `KH-04.5`** en staging con recursos sintéticos, integración bidireccional en Mi Cuenta de Reservas y cierre técnico complementario de `KH-03`. **NO autoriza despliegue en producción ni habilita ventas reales.**

---

## 1. Diferenciación Formal de Gates

1. **`GATE-KH-04` técnico en staging:** **`IMPLEMENTADO Y VALIDADO EN STAGING`** *(software funcional, recorrido vertical completo de 9 pasos, pruebas unitarias/integración/E2E y 7 capturas reales listos para revisión de dirección)*.
2. **Validación del piloto con productos reales (`KH-04.4` / `A-05`):** **`PENDIENTE DEL FRENTE B (MPEC-Iwagé v1.0.0)`** — `tierras-protocolo-vap-propietarios` y `ep-guia-acabados-barnizado` permanecen bloqueados por `release_readiness` (`409 resource_not_ready`, aviso visible *Próximamente*, sin CTA de compra ni sustitución por PDFs sintéticos).
3. **Gate de liberación V1 a producción (`AJ-05`):** **`NO AUTORIZADO`** — sujeto a validación previa del piloto real `A-05`, resolución de `D-06` en certificables y aprobación expresa de pase a producción.

---

## 2. Funcionalidades Implementadas (`KH-04`)

### 2.1 Marketplace y Catálogo Público (`KH-04.1`)
- Proyección de catálogo sobre `KnowledgeResource` desde las 6 colecciones de `KH-02` sin inventar metadatos para registros vacíos (`43` ofertas migradas permanecen `pausada` y muestran estado no elegible sin CTA de compra).
- **Filtros implementados en `/` y `/explorar`:** búsqueda `q`, marca, temática/categoría, tipo de recurso (`guia`, `protocolo`, `formato`, `plano`, `kit_tecnico`, `curso`, `programa_ruta`, `microleccion`, `taller`, `evento`, `actividad`), modalidad, condición de acceso (`gratuito`, `pago`, `suscripcion`, `en_preparacion`), disponibilidad, momentos de necesidad, contextos de utilización y objetivos de aplicación (las facetas pedagógicas se muestran únicamente si existen valores reales).
- **Seguridad:** filtrado de ofertas `preventa`, ocultación estricta de `ruta_privada` y `origin_dedup_key`, y cálculo exclusivo en backend (`evaluateReleaseReadiness`).

### 2.2 Fichas Adaptativas y Ayudas Inmediatas (`KH-04.3`, `KH-PED-01` V1, `ADR-004`)
- Conserva `/p/[slug]` como ruta canónica y adapta su estructura según `presentacion`:
  - **Descargables (`guia`, `protocolo`, `formato`, `plano`, `kit_tecnico`):** propuesta de valor, autoría/marca, público objetivo, resultados esperados, entregables (formato y tamaño sin rutas privadas), versión vigente, notas de cambio, licencia, política de actualización (`D-05`), requisitos/limitaciones, metadatos aplicados reales y **bloque QR contextual (`/go/[slug]` -> `/p/[slug]?origen=qr`)**. Nunca muestra temarios académicos ficticios.
  - **Académicos (`curso`, `programa_ruta`, `microleccion`):** agrega estructura de módulos y lecciones sin perder entregables ni relaciones.
  - **Eventos / Talleres (`taller`, `evento`, `actividad`):** muestra fechas/ediciones abiertas y selector de cupos presenciales.
  - **No elegibles (`!adquirible`):** suprime botones y formularios de adquisición mostrando el motivo editorial (*Próximamente* / *En preparación* / *Temporalmente no disponible*).

### 2.3 Mi Biblioteca Unificada y Coherencia Transversal (`KH-04.2`)
- **`/mi-aprendizaje` (Formación) y redirección `/mis-cursos` -> `/mi-aprendizaje`:**
  - Consolida `AccessGrant` (`loadPersonalLibraryByIdentity`) junto a matrículas legacy no duplicadas.
  - Diferencia derechos vigentes vs historial (revocados por reembolso `D-04` o expirados), origen de activación (`Compra en Reservas`, `Acceso gratuito`, `Suscripción BioCorral`, `Beca / Cortesía`, `Bono`, `Paquete`), filtro por tipo de conocimiento, cobertura de versiones (`versionesAccesibles`), aviso de nueva versión publicada (`actualizacionDisponible`), descarga segura (`/api/assets/[assetKey]/download`), continuación al aula y certificados PDF.
- **Coherencia en `app_reservas` (`/mi-cuenta/aprendizaje`):**
  - Nueva función HMAC `fetchMiBibliotecaFormacion` consumiendo `GET /api/integrations/reservas/mi-biblioteca`, desplegando la sección **Mi Biblioteca de Conocimiento** (vigentes, historial, versiones autorizadas y acceso SSO 1-clic a Formación), con degradación controlada HTTP `200` si Formación está temporalmente inaccesible.

### 2.4 Favoritos y Colecciones Privadas (`KH-04.5`)
- Nueva colección Strapi `coleccion-usuario` (`colecciones_usuario`) con índice único `(subject_key, slug)`.
- API privada `GET/POST /api/mi-biblioteca/colecciones` restringida por `subject_key` (`401` anónimos, `403` entre usuarios distintos).
- Permite guardar en `Favoritos`, crear colecciones privadas personalizadas, asociar/retirar recursos y eliminar colecciones personalizadas; **nunca modifica `concesiones-acceso` ni `matriculas`**, validando `403` al intentar descargar un recurso guardado sin derecho vigente.

---

## 3. Rutas, Endpoints y Componentes Creados o Modificados

### `app_formacion`
- **Strapi:**
  - [`strapi/src/api/coleccion-usuario/`](../../strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json) (`schema.json`, controlador, router y servicio estándar v5)
  - [`strapi/src/index.ts`](../../strapi/src/index.ts) (índice `ux_colecciones_usuario_subject_slug`)
  - [`strapi/scripts/provision-staging-token.js`](../../strapi/scripts/provision-staging-token.js) (`86` permisos granulares incluyendo `coleccion-usuario`)
- **Núcleo y loaders:**
  - [`src/lib/kh-catalog-core.mjs`](../../src/lib/kh-catalog-core.mjs) y [`.d.mts`](../../src/lib/kh-catalog-core.d.mts)
  - [`src/lib/kh-catalog-loader.ts`](../../src/lib/kh-catalog-loader.ts)
  - [`src/lib/kh-collections-core.mjs`](../../src/lib/kh-collections-core.mjs) y [`.d.mts`](../../src/lib/kh-collections-core.d.mts)
  - [`src/lib/mi-biblioteca-loader.ts`](../../src/lib/mi-biblioteca-loader.ts) (extensión aditiva)
- **Endpoints:**
  - [`src/pages/api/public/recursos/index.ts`](../../src/pages/api/public/recursos/index.ts) (`GET /api/public/recursos`)
  - [`src/pages/api/public/recursos/[slug].ts`](../../src/pages/api/public/recursos/%5Bslug%5D.ts) (`GET /api/public/recursos/[slug]`)
  - [`src/pages/api/mi-biblioteca/colecciones.ts`](../../src/pages/api/mi-biblioteca/colecciones.ts) (`GET`/`POST /api/mi-biblioteca/colecciones`)
  - [`src/pages/api/operacion/recursos/index.ts`](../../src/pages/api/operacion/recursos/index.ts) (persistencia de metadatos `D-PED-02` y auto-sync *best-effort*)
- **Componentes y páginas UI:**
  - [`src/components/recurso/AvailabilityBadge.astro`](../../src/components/recurso/AvailabilityBadge.astro)
  - [`src/components/recurso/ResourceCard.astro`](../../src/components/recurso/ResourceCard.astro)
  - `src/components/recurso/AdaptiveResourceDetail.astro` (evidencia de la época del gate; el componente se retiró después en `98b1774` y la ficha se sirve desde `src/pages/p/[slug].astro`)
  - [`src/components/PortalLayout.astro`](../../src/components/PortalLayout.astro)
  - [`src/pages/index.astro`](../../src/pages/index.astro), [`src/pages/explorar.astro`](../../src/pages/explorar.astro), [`src/pages/p/[slug].astro`](../../src/pages/p/%5Bslug%5D.astro), [`src/pages/mi-aprendizaje/index.astro`](../../src/pages/mi-aprendizaje/index.astro), [`src/pages/mis-cursos.astro`](../../src/pages/mis-cursos.astro), [`src/pages/go/[slug].astro`](../../src/pages/go/%5Bslug%5D.astro)

### `app_reservas`
- [`src/lib/formacion-enrollment-outbox.ts`](../../../app_reservas/src/lib/formacion-enrollment-outbox.ts) (`fetchMiBibliotecaFormacion` + helper `callFormacionSignedGet`)
- [`src/pages/mi-cuenta/aprendizaje.astro`](../../../app_reservas/src/pages/mi-cuenta/aprendizaje.astro) (sección unificada *Mi Biblioteca de Conocimiento*)

---

## 4. Capturas Reales para Revisión de Dirección

Generadas con Playwright + Chromium headless sobre el entorno vivo de staging en `/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh04/` (directorio de trabajo efímero de la herramienta de ejecución: no se versiona en el repositorio; se conserva el listado de capturas como evidencia):
1. `01-home-desktop.png` (`1280x800` — portada catálogo y temáticas)
2. `02-home-mobile.png` (`390x844` — navegación mobile-first sin desbordamiento horizontal)
3. `03-explorar-filtros.png` (`1280x800` — filtros por marca, tipo, acceso, disponibilidad y facetas reales)
4. `04-ficha-descargable.png` (ficha técnica descargable con entregables, licencia, política de versiones y QR `/go/[slug]`)
5. `05-ficha-en-preparacion.png` (`/p/ep-guia-acabados-barnizado` en estado *Próximamente* sin botón de compra)
6. `06-mi-biblioteca-formacion.png` (`/mi-aprendizaje` mostrando compra + descarga gratuita, versiones `v1.0.0`/`v1.1.0` y pestañas)
7. `07-mi-cuenta-aprendizaje-reservas.png` (`/mi-cuenta/aprendizaje` en `app_reservas` mostrando `Mi Biblioteca de Conocimiento` unificada)

---

## 5. Resultados de Recorrido Integral, Pruebas y Regresiones (Ejecutadas Tras la Última Edición)

- **[`scripts/verify-kh04-staging.mjs`](../../scripts/verify-kh04-staging.mjs) -> `5/5` bloques aprobados (`ok: true`):**
  1. `KH-04-API-guardrails`: catálogo público, filtros por momento/contexto/disponibilidad, retrocompatibilidad `/api/public/programas` y `/mis-cursos`, redirección QR `/go/<slug>`, bloqueo `409` en `ep-guia-acabados-barnizado` y recurso en preparación sobre `/api/checkout/iniciar` y `/api/recursos/adquirir-gratis`, y bloqueo `401` anónimo.
  2. `KH-04.5-colecciones`: favoritos y colección privada por `subject_key`, rechazo `403` entre usuarios distintos y rechazo `403` al intentar descargar sin compra.
  3. `KH-04-vertical-compra`: compra real en Wompi Sandbox (`ORD-ASEBIJID`) -> `AccessGrant` -> descarga `v1.0.0` (`SHA-256`) -> publicación posterior `v1.1.0` -> descarga `v1.1.0` (`SHA-256`) bajo `minor_updates` (`AJ-07`), junto a adquisición de protocolo gratuito.
  4. `KH-04-UI-Playwright`: 7 capturas reales, móvil `390x844` sin overflow, estado vacío validado en segundo usuario, `Mi Biblioteca de Conocimiento` renderizada en Reservas, checks básicos de accesibilidad (`lang="es"`, `<main>`, `<h1>`, `alt`), `0` errores JS y `0` HTTP `>= 500`.
  5. `KH-04-reembolso-preservacion`: pasos 8–9 del recorrido vertical — reembolso `D-04` vía Wompi `/void` revocó descarga de guía paga (`403`, movida a historial) preservando el acceso y descarga `200` del protocolo gratuito.
- **Prueba de reinicio y degradación controlada (`verify-restart-outbox-staging.mjs`):** con `formacion_staging_app` detenido, `/mi-cuenta/aprendizaje` en Reservas respondió HTTP `200` degradado; el evento `ORD-VEJCUEEH` (`12262207-1795931120-55471`) permaneció `pending` tras ejecutar `docker restart reservas_staging_strapi reservas_staging_app reservas_staging_retry_worker` y se recuperó a `delivered` con `AccessGrant` activo al levantar Formación.
- **Unitarias `app_formacion` (en contenedor staging Node LTS):** **`52/52` aprobadas, `0` fallos** (incluyendo 3 casos nuevos en [`tests/kh04-catalog-collections-ui.test.mjs`](../../tests/kh04-catalog-collections-ui.test.mjs)).
- **Unitarias `app_reservas` (`node:22-alpine`, 16 suites de pagos/outbox/biblioteca):** **`66/66` aprobadas, `0` fallos** (incluyendo 2 casos nuevos en [`../../../app_reservas/tests/formacion-mi-biblioteca.test.mjs`](../../../app_reservas/tests/formacion-mi-biblioteca.test.mjs); suites no relacionadas con Formación como alojamientos/VAP no formaron parte de esta corrida).
- **Integración PostgreSQL + Strapi (`pago-evento-postgres.test.mjs`):** **`1/1` aprobada (`fail 0`)** en base temporal aislada `reservas_test_kh03` (eliminada al salir).
- **Regresiones E2E staging:**
  - `verify-kh01-staging.mjs`: **`5/5` aprobados**.
  - `verify-kh03-staging.mjs`: **`6/6` aprobados (`ok: true`)**.
  - `verify-live-reservas-wompi-staging.mjs`: **`6/6` aprobados (`ok: true`, transacciones Wompi Sandbox `12262207-1795931425-63078` y `12262207-1795931436-72845`)**.
  - Verificación `KH-02`: **`43/43` ofertas migradas originales permanecen `pausada`** en `formacion_staging_db`.

---

## 6. Capacidad del Servidor, Producción y Riesgos Residuales

- **Capacidad de disco (`/dev/sda1` `194G`):** **`20 GB` libres (`91%` usado, `175 GB` ocupados)** tras todas las reconstrucciones de `KH-04`; contenedores `formacion_staging_*` y `reservas_staging_*` todos operativos (`healthy`).
- **Producción 100% intacta:** `formacion_web`, `formacion_strapi`, `reservas_web`, `reservas_strapi` y `reservas_sync_cron` sin cambios ni reinicios; `sostenibilidad_db.formacion` con `0` tablas `recursos_conocimiento`; ningún `.env` creado en los repositorios.
- **Riesgos residuales / pendientes fuera de implementación `KH-04`:**
  1. Entrega e ingesta MPEC-Iwagé v1.0.0 (`A-05`) desde el Frente B para los 2 PDFs reales del piloto.
  2. Resolución de `D-06` (conciliación horaria en certificables) previa a la liberación comercial V1 / `KH-05`.
  3. Monitoreo preventivo del almacenamiento (`/dev/sda1` al `91%`): depurar imágenes antiguas de build o ampliar almacenamiento antes de almacenar cargas pesadas de binarios en `KH-04` piloto real / `KH-05`.

---

## 7. Cierre Operativo V1: Revisión UX, Análisis `D-06`, Recepción MPEC y Preparación de Pase Productivo (`2026-11-29`)

### 7.1 Acceso Seguro al Staging y Capturas UX para Revisión de Dirección
- **Enlace seguro sin exposición pública (solo loopback `127.0.0.1` + `X-Robots-Tag: noindex, nofollow`):**
  - Port forwarding vía SSH local para revisión directa desde estación autorizada:
    `ssh -L 4338:127.0.0.1:4338 -L 4339:127.0.0.1:4339 -L 8029:127.0.0.1:8029 <usuario>@<servidor>`
  - **Formación Staging:** `http://127.0.0.1:4338` (`/`, `/explorar`, `/p/<slug>`, `/mi-aprendizaje`, `/operacion`)
  - **Reservas Staging:** `http://127.0.0.1:4339` (`/mi-cuenta/aprendizaje`, `/pagos`, `/confirmacion/<codigo>`)
  - **Sink SMTP aislado:** `http://127.0.0.1:8029` (sin envíos reales a internet).
  - *Nota operativa:* los puertos `1351` (`formacion_staging_strapi`) y `1352` (`reservas_staging_strapi`) también permanecen vinculados exclusivamente a `127.0.0.1`.
- **Revisión visual directa de las 7 capturas PNG (`screenshots-kh04/`):** verificadas `01-home-desktop.png` a `07-mi-cuenta-aprendizaje-reservas.png`; `0` defectos funcionales, visuales, de contraste o de desbordamiento móvil (`390x844`), manteniendo el comportamiento limpio sin enlaces `/admin` ni `/operacion` en público (`D-07`).

### 7.2 Recepción Preparada de los 2 Productos Reales MPEC (`A-05`)
- **Estado actual verificado en `formacion_staging_db`:**
  1. `ep-guia-acabados-barnizado` (`guia`, `descargable`): ficha publicada, `estado_produccion=identificado`, `licencia_tipo=null`, oferta `OF-ep-guia-acabados-barnizado-1` (`$25.000 COP`, `minor_updates`, **`pausada`**).
  2. `tierras-protocolo-vap-propietarios` (`protocolo`, `descargable`): ficha publicada, `estado_produccion=identificado`, `licencia_tipo=null`, oferta `OF-tierras-protocolo-vap-propietarios-1` (gratuita `$0 COP`, `minor_updates`, **`pausada`**).
  - Ambos permanecen protegidos por `release_readiness` (`409 resource_not_ready`, aviso *Próximamente*, sin botón de compra ni sustitución por archivos sintéticos).
- **Procedimiento de ingesta al recibir los 2 PDFs aprobados desde el Frente B (`MPEC-Iwagé v1.0.0`):**
  1. Registrar `licencia_tipo`, `procedencia_json`, `estado_produccion='publicado'` y metadatos reales `D-PED-02` vía `POST /api/operacion/recursos`.
  2. Publicar versión `1.0.0` en `POST /api/operacion/recursos/versiones`.
  3. Cargar los 2 binarios PDF reales con cálculo `SHA-256` automático en `POST /api/operacion/recursos/activos/upload` (almacenamiento bajo `/app/private-files/recursos/`).
  4. Verificar `release_readiness.eligible === true`, cambiar `disponibilidad_comercial = 'disponible'` en `POST /api/operacion/recursos/ofertas` (con auto-sync hacia Reservas) y ejecutar en staging el recorrido vertical piloto real (`A-05`).

### 7.3 Análisis de Recursos Afectados por `D-06` (Conciliación Horaria)
- La consulta sobre `formacion_staging_db` confirma exactamente **20 registros publicados** con `certificable = true` y brecha entre `horas_certificadas` declaradas y suma real de `duracion_minutos` en sus lecciones:
  - **17 programas académicos/presenciales** (`cafe-cata-calibracion-taza`, `escuela-operacion-iwagranja`, `hosp-estandar-operacion-turistica-rural`, `hosp-modelo-renta-corta-finca`, 8 microlecciones `iwg-ruta-*`, `meli-trazabilidad-cosecha-miel`, `nat-anfitrion-turismo-regenerativo`, `nat-diseno-experiencias-bosque-niebla`, `taller-meliponicultura-basica`, `tierras-debida-diligencia-compra-rural`) y **2 descargables no piloto** (`cafe-metodos-extraccion-origen` `2h vs 35 min`, `meli-prae-educativo-escolar` `2h vs 45 min`): todos tienen sus ofertas en estado **`pausada`**, por lo que **pueden permanecer deshabilitados en V1 sin impedir la liberación de descargables**.
  - **1 descargable piloto afectado (`tierras-protocolo-vap-propietarios`):** su programa legacy vinculado conserva `certificable = true` y `horas_certificadas = 2` frente a `35 min` (`0.58 h`), oferta actualmente **`pausada`**. Aunque `AdaptiveResourceDetail.astro` ya oculta horas certificadas en fichas descargables, antes de activar su oferta se recomienda poner `certificable = false` y `horas_certificadas = null` en su ficha legacy (o resolver `D-06`).
  - **`ep-guia-acabados-barnizado`:** **no está afectado por `D-06`**.

### 7.4 Riesgos de Seguridad Residuales, Capacidad, Respaldo y Plan de Pase Productivo (`AJ-05`)
- **Bloqueadores técnicos previos a un despliegue productivo (no ejecutados; requieren autorización expresa):**
  1. **Volumen y permisos de `/app/private-files`:** en [`/home/ubuntu/negocio/docker-compose.yml`](../../../../docker-compose.yml#L1867-L1907), `formacion_app` (`formacion_web`) aún no monta `./data/app_formacion/strapi/private-files:/app/private-files` (que además pertenece hoy a `root:root` con `0755`, mientras Astro corre con UID/GID `1001:1001`). Requiere agregar el volumen a `formacion_app` y aplicar `chown -R 1001:1001` / `chmod 750`.
  2. **Worker autónomo y variables en producción:** activar el servicio `reservas_payment_retry_worker` (`profiles: ["billing"]` en [docker-compose.yml](../../../../docker-compose.yml#L1534-L1544)) con `IWAGRANJA_PAYMENT_OUTBOX_SECRET`, agregar `OPERADORES_JSON`, `IWAGRANJA_INCLUDED_SLUGS` y `PRIVATE_FILES_DIR` a `formacion_app`, y rotar tokens granulares (`86` permisos en `formacion_strapi`; permisos `pago-evento` en `STRAPI_RESERVAS_TOKEN`).
  3. **Protección administrativa perimetral:** [`nginx.conf`](../../nginx.conf#L43-L100) bloquea con `403` `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files` y `/app/private-files`; como control residual recomendado antes de abrir ventas en producción, restringir `/admin` y rutas Strapi admin mediante **Cloudflare Access (Zero Trust)** o lista blanca de IP.
  4. **Hallazgo menor UI en Reservas:** `app_reservas/src/pages/mi-cuenta/login.astro` usa `<input type="email">`, por lo que cuentas admin sin `@` solo autentican vía `POST /api/portal/auth/login` en API hasta ajustar el campo o usar usuario formato email.
  5. **Llaves Wompi:** `/home/ubuntu/negocio/.env` opera actualmente en Sandbox (`pub_test_*` / `prv_test_*`); la habilitación comercial real requerirá llaves `pub_prod_*` / `prv_prod_*` y secretos productivos de Wompi.
- **Capacidad de disco y respaldo verificados:**
  - `/dev/sda1`: **`20 GB` libres (`91%`)**. Se recomienda retirar los stacks temporales de staging tras la revisión de dirección antes de reconstruir imágenes productivas.
  - Bases productivas actuales en `sostenibilidad_db`: **`formacion = 15 MB`** y **`reservas = 19 MB`** (respaldo binario comprimido `pg_dump -Fc` `< 5 MB`, ejecución `< 2 s`).
- **Runbook de pase productivo y rollback preparado (esperando autorización expresa `AJ-05`):**
  1. **Respaldo obligatorio previo:** ejecutar `pg_dump -Fc` de `formacion` y `reservas` + archivo comprimido de `app_formacion/strapi/public/uploads` y `private-files`.
  2. **Migración controlada sin activar ventas:** aplicar cambios aprobados en `docker-compose.yml` y `.env`; reconstruir `reservas_strapi` + `reservas_web` + activar `reservas_payment_retry_worker`; reconstruir `formacion_strapi` (creando las colecciones `KH-02` + `coleccion-usuario` e índices); rotar tokens granulares; ejecutar `scripts/seed-kh-backfill.mjs` (`--dry-run` primero y luego lote auditado, **conservando pausadas las 43 ofertas no validadas**); reconstruir `formacion_web`.
  3. **Verificación post-pase:** comprobar `/api/health`, `/api/public/recursos`, bloqueo `403` en rutas protegidas, catálogo pausado rechazando `409` en `/api/checkout/iniciar`, y SSO desde `https://reservas.iwage.co/mi-cuenta/aprendizaje`.
  4. **Criterio de rollback sin pérdida (`ADR-004`):** ante cualquier anomalía crítica tras el pase, detener el tráfico de modificación, restaurar con `pg_restore --clean` los dumps previos de `formacion`/`reservas` (`< 5 MB`), revertir contenedores a la imagen/commit anterior y mantener todas las ofertas nuevas/migradas en estado `pausada`.

---

## 8. Acta de Lanzamiento Técnico V1 en Producción (Sin Ventas Reales — `2026-11-29`)

### 8.1 Respaldos Previos y Cambios Aplicados
- **Respaldo previo en `/home/ubuntu/negocio/backups/pre-kh-v1-20261129/` (`chmod 700`):**
  - `formacion.dump` (`378 KB`), `reservas.dump` (`790 KB`), `docker-compose.yml.bak`, `.env.bak` (`chmod 600`) y `formacion_public_uploads.tar.gz`.
- **Contenedores de staging pausados temporalmente sin pérdida:** se ejecutó `docker stop` (sin borrar volúmenes) sobre `formacion_staging_*` y `reservas_staging_*` durante el pase productivo.
- **Infraestructura y seguridad aplicadas en producción:**
  - [`/home/ubuntu/negocio/docker-compose.yml`](../../../../docker-compose.yml#L1867-L1907): montado `./data/app_formacion/strapi/private-files:/app/private-files` en `formacion_app` (`formacion_web`), añadidos `PRIVATE_FILES_DIR=/app/private-files`, `IWAGRANJA_INCLUDED_SLUGS` y `OPERADORES_JSON`. Permisos de `private-files` ajustados a `1001:1001` (`chmod 750`).
  - **Token granular productivo (`A-04`):** emitido `formacion-prod-bff-granular` (`id=4`, `86` permisos `custom`, expiración `2027-02-27`) mediante [`provision-staging-token.js`](../../strapi/scripts/provision-staging-token.js) parametrizado por `TOKEN_NAME` y actualizado `STRAPI_FORMACION_TOKEN` en `/home/ubuntu/negocio/.env` (`399` líneas preservadas intactas).
  - **Servicios reconstruidos y activos:** `reservas_web`, `reservas_payment_retry_worker` (`--profile billing`), `formacion_strapi` (Node 26 LTS con las 6 colecciones `KH-02` + `colecciones_usuario` + 6 índices únicos) y `formacion_web` (Node 26 LTS + `nginx.conf` endurecido).

### 8.2 Backfill y Verificación Post-Despliegue en Producción (`PASS`)
- **Backfill ejecutado (`batch_id: kh02_20261129072023`, `--dry-run` previo + ejecución real + `--sanitize-editions`):**
  - **`43/43` recursos, versiones y ofertas creados** (`PASS_43_OF_43_TRACED`, `1` relación `D-01`), con **`43/43` ofertas en estado `pausada`**.
  - Ediciones saneadas: `CAFE-2026-12 -> cafe-cata-calibracion-taza-cafe-2026-12`, `NAT-2026-12 -> nat-diseno-experiencias-bosque-niebla-nat-2026-12`, `MELI-2026-11 -> finalizada`.
- **Smoke tests en producción (`127.0.0.1:4328` y `127.0.0.1:4326`, solo lectura / negativos):**
  - `PROD-1`: `/api/health` -> `200`, `strapi: true`, `redis: true`.
  - `PROD-2`: `/api/public/recursos` -> `200`, `total=43`, `adquiribles=0`, `0` fugas de `private-files` u `origin_dedup_key`.
  - `PROD-3`: Perímetro Nginx `403` (`/users-permissions`, `/content-type-builder`, `/uploads/privado/test.pdf`, `/private-files/test.pdf`) y `401` anónimo en `/api/mi-biblioteca/colecciones`.
  - `PROD-4`: `/`, `/explorar`, fichas piloto (`ep-guia-acabados-barnizado`, `tierras-protocolo-vap-propietarios` en `200` sin botón ni modal de compra), `/mis-cursos` (`302 -> /mi-aprendizaje`), `/go/ep-guia-acabados-barnizado` (`302 -> /p/ep-guia-acabados-barnizado?origen=qr`), sin `X-Robots-Tag: noindex`, sin `/admin` ni `/operacion` en público.
  - `PROD-5`: `POST /api/checkout/iniciar` sobre `ep-guia-acabados-barnizado` -> **`409 resource_not_ready`**.
  - `PROD-6`: `reservas_web /api/recursos` -> `200`; `reservas_payment_retry_worker` sano (`inspeccionados=0 entregados=0 fallidos=0`).
  - **Disco final `/dev/sda1`:** **`21 GB` libres (`90%` usado)** tras `docker image prune -f`.
- **Ventas reales:** deshabilitadas (Wompi en Sandbox en `.env`, `43/43` ofertas en `pausada`), pendiente entrega `A-05` del Frente B y autorización comercial expresa.

### 8.3 Evaluación de Necesidad de Staging para `A-05`, `Gate V2` y `V3`
1. **Recepción de `A-05` (piloto real MPEC) y `Gate V2` (`KH-05` Academia/D-06, `KH-06` Eventos/Agenda, `KH-07` Gobernanza):** **Sí, staging sigue siendo necesario** conforme a `AJ-05`/`AJ-08` antes de pasar a producción cambios de esquema Strapi (`programa`, `edicion-cohorte`, rúbricas, asistencias QR) o habilitar las primeras ofertas reales con Wompi.
2. **Para `V3` (`KH-08` Proyectos/Evidencias, `KH-09` Analítica/Comunidad/Phygital):** **Sí, imprescindible**, dado que introduce nuevas colecciones privadas y flujos avanzados que no deben validarse sobre la BD productiva.
3. **Estrategia operativa en este servidor (`21 GB` libres al `90%`):**
   - Mantener los contenedores `formacion_staging` y `reservas_staging` **detenidos (con sus volúmenes conservados)** cuando no se estén probando cambios, ahorrando RAM/CPU.
   - Reanudarlos (`docker start`) puntualmente al recibir los 2 PDFs reales de `A-05` o al abrir `KH-05`/`KH-06`, y planificar ampliación de disco/volumen antes de `V2`/`V3` para sostener el umbral recomendado de `>= 25–30 GB` libres.
