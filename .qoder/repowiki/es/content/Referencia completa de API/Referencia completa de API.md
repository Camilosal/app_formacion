# Referencia completa de API

<cite>
**Archivos referenciados en este documento**
- [health.ts](file://src/pages/api/health.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
- [public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [recursos/adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [checkout/iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [checkout/disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [integrations/reservas/access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [aula/asistente.ts](file://src/pages/api/aula/asistente.ts)
- [aula/entregas.ts](file://src/pages/api/aula/entregas.ts)
- [aula/inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [aula/progreso.ts](file://src/pages/api/aula/progreso.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por plano](#analisis-detallado-por-plano)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento es la referencia completa de las interfaces expuestas por el BFF Astro 7 que sirve `formacion.iwage.co`. El sistema se compone de dos entornos separados: un adaptador Node con Astro para el portal y Strapi 5 sobre PostgreSQL como capa de datos; ambos están detrás de un nginx configurado en el repositorio. No deben documentarse como una única aplicación monolítica.

La documentación cubre los planos salud, público, adquisición, aula, descargas, evidencias, certificados, biblioteca, integraciones, operación e interno, según la estructura de `src/pages/api` y los contratos vigentes. Se incluyen métodos HTTP, rutas, autenticación, firma HMAC cuando aplica, cuerpo de solicitud, respuesta exitosa, códigos de error, cabeceras relevantes, limitaciones y ejemplos reales basados en el código fuente.

Las convenciones transversales provienen de los contratos vigentes: formato JSON UTF-8 salvo streams binarios y PDFs, formato estándar de error `{ ok, error, code }`, sesión de estudiante resuelta desde `formacion_session`, y firma canónica HMAC-SHA256 entre servicios.

## Estructura del proyecto

El punto de entrada de la API pública está en `src/pages/api`. Cada archivo exporta un controlador Astro `APIRoute` o delega en un módulo de dominio bajo `src/lib`. Los archivos `.mjs` de `src/lib` son núcleos de dominio ESM con sus declaraciones `.d.mts`; no hay compilación TypeScript sobre ellos.

```mermaid
graph TB
Nginx["Nginx"]
Astro["BFF Astro 7<br/>src/pages/api"]
Strapi["Strapi 5<br/>PostgreSQL"]
Reservas["Servicio Reservas Hub"]
PrivateStorage["Almacenamiento privado<br/>strapi/private-files"]
Qdrant["Vectorización RAG"]
Redis["Redis"]
Nginx --> Astro
Astro --> Strapi
Astro --> Reservas
Astro --> PrivateStorage
Astro --> Qdrant
Astro --> Redis
```

**Fuentes del diagrama**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

## Componentes principales

Los componentes centrales son:

| Componente | Responsabilidad | Ubicación principal |
|---|---|---|
| Salud | Verifica Strapi y Redis | [health.ts](file://src/pages/api/health.ts) |
| Catálogo público | Filtrado y proyección de recursos | [public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts), [public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts) |
| Adquisición gratuita | Validación, matrícula, Magic Link y notificaciones | [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts) |
| Checkout | Selección de oferta, elegibilidad y redirección a Reservas | [checkout/iniciar.ts](file://src/pages/api/checkout/iniciar.ts) |
| Disponibilidad | Consulta de franjas presenciales | [checkout/disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts) |
| Integración Reservas | Firma HMAC, outbox y concesiones | [integrations/reservas/access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts), [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts) |
| Aula asistente | RAG restringido por concesiones | [aula/asistente.ts](file://src/pages/api/aula/asistente.ts) |
| Entregas prácticas | Validación, almacenamiento privado y evento pedagógico | [aula/entregas.ts](file://src/pages/api/aula/entregas.ts) |
| Progreso | Actualización de lecciones y porcentaje de programa | [aula/progreso.ts](file://src/pages/api/aula/progreso.ts) |
| ACL de descarga | Autorización por matrícula o AccessGrant | [downloads-acl.mjs](file://src/lib/downloads-acl.mjs) |
| ACL de evidencias | Titularidad y alcance de operador | [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs) |
| HMAC | Firma canónica y SSO | [hmac.mjs](file://src/lib/hmac.mjs) |

**Fuentes de sección**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "Controlador Astro"
participant Handler as "Manejador de dominio"
participant Strapi as "Strapi"
participant Reservas as "Reservas Hub"
participant Storage as "Almacenamiento privado"
Cliente->>Astro : "Solicitud API"
Astro->>Handler : "Validar y delegar"
Handler->>Strapi : "Consultar catálogo o matricula"
Strapi-->>Handler : "Datos del dominio"
Handler->>Reservas : "Checkout o concesión"
Reservas-->>Handler : "Estado de pago o grant"
Handler->>Storage : "Escribir o servir activo/evidencia"
Storage-->>Handler : "Ruta privada o stream"
Handler-->>Astro : "Respuesta JSON o binario"
Astro-->>Cliente : "HTTP + cabeceras"
```

**Fuentes del diagrama**
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)

## Análisis detallado por plano

### Plano de salud

#### `GET /api/health`

- **Método:** `GET`.
- **Ruta:** `/api/health`.
- **Autenticación:** ninguna.
- **Cuerpo de solicitud:** ninguno.
- **Cabeceras de respuesta:** `Content-Type: application/json`, `Cache-Control: no-store`.
- **Respuesta exitosa:** estado `200` con `ok: true`, `service: app_formacion`, `strapi`, `redis`, `timestamp`.
- **Comportamiento degradado:** si Strapi no responde bien, devuelve `503` aunque Redis pueda fallar silenciosamente.
- **Limitaciones:** solo verifica dependencia crítica de Strapi; Redis es informativo.
- **Uso recomendado:** sonda de despliegue y balanceador.

**Fuentes de sección**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

### Plano público

#### `GET /api/public/recursos`

- **Método:** `GET`.
- **Ruta:** `/api/public/recursos`.
- **Autenticación:** ninguna.
- **Origen permitido:** encabezado `Origin` contra lista interna de dominios permitidos; activa `Access-Control-Allow-Origin` y `Vary: Origin`.
- **Parámetros:** `q`, `marca`, `categoria`, `tipo`, `modalidad`, `acceso`, `disponibilidad`, `momento`, `contexto`, `objetivo`, `ayuda`.
- **Respuesta exitosa:** `ok: true`, `total`, `totalCatalogo`, `items`, `facets`.
- **Errores:** `400` por parámetros inválidos según filtro, `500` por error al cargar catálogo.
- **Cabeceras:** `application/json; charset=utf-8`, `Cache-Control: public, max-age=30, stale-while-revalidate=120`.
- **Limitaciones:** nunca expone rutas físicas ni campos internos sensibles.

**Fuentes de sección**
- [public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [CONTRATOS-API-VIGENTES.md:17-26](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L26)

#### `GET /api/public/recursos/[slug]`

- **Método:** `GET`.
- **Ruta:** `/api/public/recursos/[slug]`.
- **Autenticación:** ninguna.
- **Parámetro de ruta:** `slug`, requerido y trimmeado.
- **Respuesta exitosa:** `ok: true`, `recurso`, `activos` sin URL de descarga directa.
- **Errores:** `400` si falta `slug`, `404` si no existe recurso, `500` por error de consulta.
- **Cabeceras:** mismas que el listado público.

**Fuentes de sección**
- [public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [CONTRATOS-API-VIGENTES.md:17-26](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L26)

### Plano de adquisición

#### `POST /api/recursos/adquirir-gratis`

- **Método:** `POST`.
- **Ruta:** `/api/recursos/adquirir-gratis`.
- **Alias:** `/api/aula/inscribir-gratis`.
- **Autenticación:** opcional; si no hay sesión, genera enlace mágico y correo de verificación.
- **Cuerpo esperado:** `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `nombre`, `email`, `telefono`, `disponibilidadId`.
- **Validaciones clave:**
  - `recursoSlug` o `programaSlug` obligatorio.
  - Nombre mínimo dos caracteres.
  - Email válido.
  - Oferta gratuita obligatoria para esta ruta.
  - Preventa rechazada con `code: presale_disabled_v1`.
  - Recursos no listos con `code: resource_not_ready`.
  - Edición cerrada con `code: edition_not_open`.
  - Cupo completo con `code: edition_full`.
- **Respuesta exitosa con sesión activa:** `ok: true`, `hasActiveSession: true`, `grantCodigo`, `matriculaCodigo`, `qrToken`, `recursoSlug`, `programaSlug`, `portalAprendizajeUrl`.
- **Respuesta exitosa sin sesión:** `ok: true`, `hasActiveSession: false`, `verificationRequired: true`, `message`, `loginUrl`.
- **Errores comunes:** `400`, `404`, `409`, `500`.
- **Notificaciones:** evento `matricula.activada` y correo de bienvenida cuando procede.

**Fuentes de sección**
- [recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-330](file://src/lib/free-acquisition-handler.ts#L22-L330)
- [CONTRATOS-API-VIGENTES.md:29-34](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L29-L34)

#### `POST /api/checkout/iniciar`

- **Método:** `POST`.
- **Ruta:** `/api/checkout/iniciar`.
- **Autenticación:** recomienda sesión de estudiante; acepta nombre, email y teléfono desde cookie o cuerpo.
- **Cuerpo esperado:** `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `disponibilidadId`, `nombre`, `email`, `telefono`, `cantidadPersonas`.
- **Validaciones clave:**
  - Al menos `recursoSlug` o `programaSlug`.
  - Nombre mínimo dos caracteres.
  - Email válido.
  - Teléfono mínimo siete dígitos numéricos.
  - Cantidad entre uno y diez personas.
  - Preventa bloqueada en V1 con `code: presale_disabled_v1`.
  - Recurso no disponible con `code: resource_not_ready`.
  - Oferta gratuita debe usar `/api/recursos/adquirir-gratis`.
  - Mapeo comercial faltante con `code: reservas_mapping_missing`.
  - Conflicto de identidad con `code: identity_conflict`.
- **Respuesta exitosa:** `ok: true`, `codigo`, `estado`, `precioTotal`, `moneda`, `offerCode`, `versionInicial`, `licenciaTipo`, `checkoutUrl`, `pagoError`, `hasPortalAccount`, `clienteCreated`, `portalUrls`.
- **Errores:** `400`, `404`, `409`, `502` por fallo upstream.
- **Limitaciones:** timeout de quince segundos hacia Reservas; no confiar en ocultar botones en frontend.

**Fuentes de sección**
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [CONTRATOS-API-VIGENTES.md:35-39](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L35-L39)

#### `GET /api/checkout/disponibilidad`

- **Método:** `GET`.
- **Ruta:** `/api/checkout/disponibilidad`.
- **Autenticación:** ninguna.
- **Parámetros:** `recurso` (slug alfanumérico), `dias` (entre siete y noventa, por defecto cuarenta y cinco).
- **Respuesta exitosa:** `ok: true`, `slots` filtrados con capacidad mayor a cero.
- **Errores:** `400` por parámetro inválido, `502` por error consultando disponibilidad.
- **Limitaciones:** ventana fija desde mañana más `dias`; no expone franjas sin cupo.

**Fuentes de sección**
- [checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

### Plano de aula

#### `POST /api/aula/asistente`

- **Método:** `POST`.
- **Ruta:** `/api/aula/asistente`.
- **Autenticación:** requiere sesión de estudiante.
- **Cuerpo esperado:** `query`, `mode`, `recursoSlug`, `leccionSlug`, `leccionTitulo`.
- **Modos permitidos:** `tutor_socratico` y `resistencia_calibrada`.
- **Validaciones:**
  - Sesión requerida.
  - Consulta mínima cuatro caracteres.
  - Modo permitido por rol de estudiante.
  - Concesiones activas necesarias para RAG.
- **Respuesta exitosa:** `ok: true`, `qdrantAvailable`, `filterApplied`, `assistant`, `telemetry`.
- **Errores:** `401`, `400`, `403` por modo o acceso, `500`.
- **Telemetría:** emite evento XAPI `diagnosed` cuando hay identidad.

**Fuentes de sección**
- [aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

#### `POST /api/aula/entregas`

- **Método:** `POST`.
- **Ruta:** `/api/aula/entregas`.
- **Autenticación:** requiere sesión de estudiante.
- **Formatos aceptados:** `multipart/form-data` o `application/json`.
- **Campos esperados:** `matriculaDocumentId`, `leccionDocumentId`, `evidenciaTexto`, `externalPracticeRef`, `reflexionMetacognitiva`, `errorObservadoEmt`, `archivo`.
- **Validaciones:**
  - Matrícula pertenece al estudiante y está activa o completada.
  - Campos pedagógicos validados por regla de certificado.
  - Entrega aprobada previa rechazada con `409`.
  - Archivo escrito en almacenamiento privado con SHA-256.
- **Respuesta exitosa:** `ok: true`, `entrega.documentId`, `estado_revision: pendiente`, `privacidad`, `archivoUrl`, `archivoNombre`.
- **Eventos:** `entrega.enviada` y evento XAPI `submitted_artifact` o `logged_error`.
- **Limitaciones:** la URL de archivo es relativa a `/api/evidencias/[entregaId]/archivo`.

**Fuentes de sección**
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)

#### `POST /api/aula/progreso`

- **Método:** `POST`.
- **Ruta:** `/api/aula/progreso`.
- **Autenticación:** requiere sesión de estudiante.
- **Cuerpo esperado:** `matriculaDocumentId`, `leccionDocumentId`, `estado`, `checklistMarcado`, `puntajeQuiz`.
- **Validaciones:**
  - Matrícula válida y activa o completada.
  - Puntaje acotado entre cero y cien.
  - Estado puede ser `en_progreso` o cualquier otro valor se normaliza a `completada`.
- **Respuesta exitosa:** `ok: true`, `progresoPct`, `completadas`, `totalLecciones`.
- **Efectos secundarios:** actualiza progreso, recalcula porcentaje, marca matrícula completada al cien por ciento y emite eventos.
- **Errores:** `401`, `400`, `403`, `500`.

**Fuentes de sección**
- [aula/progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

### Plano de descargas

#### `GET /api/assets/[assetKey]/download`

- **Método:** `GET`.
- **Ruta:** `/api/assets/[assetKey]/download`.
- **Autenticación:** depende de visibilidad del activo.
- **Reglas de autorización:**
  - `publico` o `preview`: descarga abierta.
  - `solo_grant`: exige sesión de estudiante y AccessGrant activo dentro de vigencia; comparación semver autoriza versión del activo.
  - Acceso legacy por matrícula solo para recursos no migrados y nunca elude concesión revocada o suspendida.
- **Respuesta exitosa:** stream desde almacenamiento privado con `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `ETag` basado en SHA-256.
- **Errores:** `401` sin sesión, `403` sin autorización semver o con concesión revocada.
- **Limitaciones:** nunca expone ruta física; la autorización se evalúa en servidor.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [CONTRATOS-API-VIGENTES.md:73-84](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L73-L84)

### Plano de evidencias

#### `GET /api/evidencias/[entregaId]/archivo`

- **Método:** `GET`.
- **Ruta:** `/api/evidencias/[entregaId]/archivo`.
- **Autenticación:** estricta.
- **Autorización:**
  - `401` sin sesión.
  - Estudiante: `200` solo si `subject_key` coincide con titular.
  - Operador: `200` solo si rol, marca o programa asignado y responsabilidad de revisión coinciden.
- **Ubicación física:** `/app/private-files/evidencias/<subjectKey>/<entregaId>/`.
- **Errores:** `401`, `403`, `404`.
- **Limitaciones:** no hay URL pública directa; todo pasa por el endpoint con ACL.

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [CONTRATOS-API-VIGENTES.md:85-91](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L85-L91)

### Plano de certificados

#### `GET /api/certificados/[codigo]/pdf`

- **Método:** `GET`.
- **Ruta:** `/api/certificados/[codigo]/pdf`.
- **Propósito:** emisión o entrega de PDF asociado a un código de certificado.
- **Convención de serialización:** contenido PDF binario, no JSON.
- **Recomendación de cliente:** solicitar con `Accept: application/pdf`, manejar redirección o flujo binario y validar `Content-Type`.
- **Limitaciones:** la implementación exacta de generación reside en el controlador de certificado; esta referencia describe el contrato observable desde el BFF.

[No se analiza un archivo específico aquí porque la ruta corresponde al archivo de certificado; la convención de PDF se aplica a todos los endpoints que devuelven binarios.]

### Plano de biblioteca personal

#### `GET /api/mi-biblioteca`

- **Método:** `GET`.
- **Ruta:** `/api/mi-biblioteca`.
- **Autenticación:** requiere sesión de estudiante.
- **Responsabilidad:** consolidar concesiones por `subject_key`, agrupar ítems por `KnowledgeResource`, mostrar versiones accesibles, progreso y certificados.
- **Limitaciones:** la UI agrupa múltiples orígenes trazables; el backend proyecta snapshot de licencia y versión scope.

#### `GET /api/integrations/reservas/mi-biblioteca`

- **Método:** `GET`.
- **Ruta:** `/api/integrations/reservas/mi-biblioteca`.
- **Parámetro:** `email`.
- **Autenticación:** según integración; normalmente firmado por Reservas.
- **Compatibilidad:** alias retrocompatible con `mis-cursos`.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:75-77](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L75-L77)

### Plano de integraciones

#### `POST /api/integrations/reservas/access-grant`

- **Método:** `POST`.
- **Ruta:** `/api/integrations/reservas/access-grant`.
- **Alias:** `/api/integrations/reservas/enrollment`.
- **Autenticación:** HMAC-SHA256 canónico con `FORMACION_RESERVAS_HMAC_SECRET`.
- **Cabeceras requeridas:** `x-formacion-timestamp` o `x-timestamp`, y `x-formacion-signature` o `x-signature`.
- **Cuerpo esperado:** `eventId`, `eventType`, `occurredAt`, `origenActivacion`, `reference`, `offerCode`, `recursos`, `cliente`.
- **Reglas transaccionales:**
  - Resolución de identidad por `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` o `email`.
  - Idempotencia dual con `eventos_inbox.event_id` y `origin_dedup_key` protegido por restricción única.
  - Cardinalidad opcional `N:1` entre concesión y matrícula.
  - Snapshot inmutable al crear concesión.
  - Eventos fuera de orden ignorados sin reactivación automática.
  - Revocación parcial respeta matrícula, progreso, certificados y evidencias.
- **Respuesta exitosa:** `ok: true`, `enrollmentStatus`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `reason`, `subjectKey`, `grantCodigo`, `grants`, `matriculaCodigo`.
- **Errores:** `401` firma inválida, `400` JSON inválido, `503` error upstream de Strapi.
- **Notificaciones:** correo de bienvenida y evento `matricula.activada` o `matricula.revocada`.

```mermaid
sequenceDiagram
participant Reservas as "Reservas Hub"
participant Astro as "access-grant.ts"
participant Handler as "reservas-grant-handler.ts"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi concesiones"
participant Mail as "Correo"
Reservas->>Astro : "POST access-grant"
Astro->>HMAC : "Verificar timestamp y signature"
HMAC-->>Astro : "Resultado de verificación"
Astro->>Handler : "Procesar webhook"
Handler->>Strapi : "procesar-evento"
Strapi-->>Handler : "Resultado idempotente"
Handler->>Mail : "Enviar bienvenida si aplica"
Handler-->>Reservas : "ok, enrollmentStatus, grants"
```

**Fuentes del diagrama**
- [integrations/reservas/access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [integrations/reservas/access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [CONTRATOS-API-VIGENTES.md:40-70](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L40-L70)

### Plano de operación

#### `POST /api/operacion/recursos/activos/upload`

- **Método:** `POST`.
- **Ruta:** `/api/operacion/recursos/activos/upload`.
- **Autenticación:** requiere `formacion_op_session` con alcance de marca.
- **Responsabilidad:** escribir activo en `/app/private-files/recursos/<slug>/<semver>`, calcular `sha256` y `tamano_bytes`, crear `activo-conocimiento` y evaluar `release_readiness`.
- **Limitaciones:** no sobrescribe versiones publicadas previas.

#### Otros endpoints operativos

Los archivos bajo `src/pages/api/operacion` cubren login, logout, licencias, aliados, comunidad, asistencia, entregas, cursos, ediciones, lecciones, bloques, importar Markdown, subir imagen, subir recurso, gobernanza, qdrant y sincronización de reservas. Su comportamiento exacto depende del controlador correspondiente; esta referencia mantiene el contrato observable y las reglas de gobierno.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:94-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L94-L98)

### Plano interno

#### `POST /api/internal/cache-invalidate`

- **Método:** `POST`.
- **Ruta:** `/api/internal/cache-invalidate`.
- **Autenticación:** operativa interna.
- **Responsabilidad:** invalidar caché tras cambios editoriales o de catálogo.
- **Limitaciones:** no exponer públicamente; debe estar protegido por nginx o gateway interno.

[Esta ruta es interna y su implementación exacta se encuentra en el archivo correspondiente del plano interno.]

## Análisis de dependencias

```mermaid
graph LR
PublicRecursos["public/recursos/index.ts"]
PublicSlug["public/recursos/[slug].ts"]
FreeAcquisition["free-acquisition-handler.ts"]
CheckoutIniciar["checkout/iniciar.ts"]
CheckoutDisp["checkout/disponibilidad.ts"]
GrantWebhook["reservas-grant-handler.ts"]
Hmac["hmac.mjs"]
DownloadsAcl["downloads-acl.mjs"]
EvidenciasAcl["evidencias-acl.mjs"]
Asistente["aula/asistente.ts"]
Entregas["aula/entregas.ts"]
Progreso["aula/progreso.ts"]
PublicRecursos --> FreeAcquisition
PublicRecursos --> CheckoutIniciar
PublicRecursos --> CheckoutDisp
FreeAcquisition --> GrantWebhook
GrantWebhook --> Hmac
Entregas --> EvidenciasAcl
Asistente --> EvidenciasAcl
DownloadsAcl --> EvidenciasAcl
```

**Fuentes del diagrama**
- [public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [aula/progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Consideraciones de rendimiento

- **Catálogo público:** usa caché corto con `max-age=30` y `stale-while-revalidate=120`. Clientes agresivos pueden saturar el cargador; implementa reintentos exponenciales con backoff.
- **Checkout:** tiene timeouts explícitos hacia Reservas. No aumentes el tiempo de espera sin revisar el servicio upstream.
- **Disponibilidad:** limita `dias` entre siete y noventa; valores fuera de rango se normalizan automáticamente.
- **RAG:** el asistente filtra fragmentos por concesiones; si Qdrant no está disponible, la búsqueda queda bloqueada y se reporta `qdrantAvailable: false`.
- **Streams binarios:** activos y evidencias usan almacenamiento privado; evita caché compartido y usa `ETag` para revalidación.
- **Eventos:** los eventos de aprendizaje y notificaciones son asíncronos; no dependas de su éxito inmediato para decisiones críticas.

[Esta sección ofrece orientación general basada en el comportamiento observado en los controladores.]

## Guía de solución de problemas

### Errores estándar

El formato estándar es:

```json
{
  "ok": false,
  "error": "mensaje legible",
  "code": "identificador_tecnico"
}
```

Los códigos más frecuentes observados son:

| Código | Significado | Plano |
|---|---|---|
| `resource_not_ready` | Recurso no cumple condiciones de publicación o disponibilidad | Adquisición |
| `presale_disabled_v1` | Preventa deshabilitada en V1 | Adquisición |
| `edition_not_open` | Edición no abierta o no encontrada | Adquisición |
| `edition_full` | Cupo completo | Adquisición |
| `identity_conflict` | Conflicto de identidad entre cuentas externas | Adquisición |
| `reservas_mapping_missing` | Falta mapeo comercial en Reservas | Adquisición |
| `mode_not_allowed_for_student` | Modo no permitido para estudiante | Aula |
| `unauthorized` | Firma HMAC inválida o credenciales faltantes | Integraciones |
| `invalid_json` | Cuerpo no parseable | Integraciones |
| `upstream_strapi_error` | Error del servicio Strapi | Integraciones |

### Debugging de HMAC

- Verifica que `x-formacion-timestamp` sea un número entero positivo dentro de ±300 segundos.
- Verifica que `x-formacion-signature` contenga el hex calculado sobre `timestamp.METHOD.pathAndQuery.sha256(rawBody)`.
- Si la longitud de firmas difiere antes de comparar, el resultado es `signature_mismatch`.
- Usa `verifyCanonicalRequest` con `nowMs` controlado en pruebas para evitar skew temporal.

### Debugging de adquisiciones gratuitas

- Confirma que la oferta tenga `es_gratuita` y precio menor o igual a cero.
- Revisa `release_readiness` y `blockers` en respuestas `409`.
- Si `reviewRequired` es verdadero, el cliente debe instruir al usuario a verificar identidad.
- Si no hay sesión, el cliente debe redirigir al Magic Link y esperar correo de verificación.

### Debugging de entregables

- Valida `matriculaDocumentId` y `leccionDocumentId`.
- Confirma que la matrícula pertenezca al estudiante y esté activa o completada.
- Si ya existe entrega aprobada, la nueva subida se rechaza con `409`.
- Para archivos, revisa `archivo_privado_ruta`, `archivo_privado_sha256` y la URL relativa `/api/evidencias/[entregaId]/archivo`.

### Debugging de progreso

- Asegura que `matriculaDocumentId` y `leccionDocumentId` existan.
- Verifica que el puntaje esté entre cero y cien.
- Si el porcentaje llega a cien, la matrícula puede pasar a `completada` y emitir evento de programa completado.

**Fuentes de sección**
- [free-acquisition-handler.ts:22-330](file://src/lib/free-acquisition-handler.ts#L22-L330)
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [aula/progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

## Conclusión

La API del BFF sigue una división clara por plano: salud, público, adquisición, aula, descargas, evidencias, certificados, biblioteca, integraciones, operación e interno. Las reglas más importantes son:

- El catálogo público es abierto pero filtrado y con caché corto.
- La adquisición gratuita y el checkout validan `release_readiness` en servidor.
- La integración con Reservas firma cada webhook y garantiza idempotencia, snapshots y eventos fuera de orden.
- Las descargas y evidencias viven en almacenamiento privado y solo se exponen mediante endpoints con ACL.
- El formato estándar de error es `{ ok, error, code }`.
- Los streams binarios y PDFs no siguen el formato JSON.
- La sesión de estudiante y la sesión de operador tienen alcances distintos y no deben mezclarse.

## Apéndices

### Convenciones transversales

- **Contenido:** `application/json; charset=utf-8` salvo streams binarios y PDFs.
- **Errores:** `{ ok: false, error: "...", code: "..." }`.
- **Sesión de estudiante:** `formacion_session` resuelve `subjectKey`, `reservasUserId`, `reservasClienteId`, `iwagranjaUserId` y `email`.
- **Firma servicio-a-servicio:** HMAC-SHA256 canónico con ventana de ±300 segundos.
- **Versionado:** V1 prohíbe preventa y aplica reglas estrictas de elegibilidad.
- **Retrocompatibilidad:** rutas públicas y alias de integración se mantienen para consumidores existentes.

### Serialización de streams binarios y PDFs

- Activos: `GET /api/assets/[assetKey]/download`.
- Evidencias: `GET /api/evidencias/[entregaId]/archivo`.
- Certificados: `GET /api/certificados/[codigo]/pdf`.
- Cabeceras recomendadas: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `ETag` basado en SHA-256.
- Regla de oro: nunca confíes en URLs directas a `strapi/private-files`; siempre usa el endpoint autorizado.

### Versionado y compatibilidad

- V1 bloquea preventa.
- `release_readiness` se evalúa en backend tanto en adquisición gratuita como en checkout.
- Alias como `/api/aula/inscribir-gratis` y `/api/integrations/reservas/enrollment` preservan clientes antiguos.
- `GET /api/public/programas` y `GET /api/public/programas/[slug]` se mantienen intactos.

### Guía de implementación para clientes

1. Lee primero `GET /api/health` para verificar disponibilidad.
2. Usa `GET /api/public/recursos` con filtros y respeta `Cache-Control`.
3. Para recursos gratuitos, llama a `POST /api/recursos/adquirir-gratis`.
4. Para recursos de pago, llama a `POST /api/checkout/iniciar` y redirige a `checkoutUrl`.
5. Para franjas presenciales, usa `GET /api/checkout/disponibilidad` con `recurso` y `dias` válidos.
6. Para RAG, envía `query` de al menos cuatro caracteres y modos permitidos.
7. Para entregables, valida matrícula, lección y campos pedagógicos antes de enviar.
8. Para descargas, solicita el endpoint autorizado y maneja `401` y `403`.
9. Para integraciones, firma correctamente y respeta `occurredAt`, `reference` y `origin_dedup_key`.

### Limitaciones y rate limiting

- El catálogo público permite caché corto; los clientes deben respetarlo.
- El checkout y disponibilidad tienen timeouts hacia Reservas.
- El asistente RAG requiere concesiones activas y puede bloquearse si Qdrant no está disponible.
- No se define un límite explícito de peticiones por IP en los controladores analizados; aplica protección a nivel de nginx o gateway externo.

### Monitorización

- Monitorea `GET /api/health` para Strapi y Redis.
- Registra errores con `code` para distinguir fallos de negocio de fallos técnicos.
- Observa eventos `matricula.activada`, `matricula.revocada`, `entrega.enviada`, `programa.completado` y eventos XAPI.
- En integraciones, registra `duplicate`, `ignoredOutOfOrder` y `reviewRequired`.