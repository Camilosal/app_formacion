# API de adquisición gratuita, checkout y elegibilidad

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/recursos/adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [src/pages/api/aula/inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [src/lib/free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [src/pages/api/checkout/iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [src/pages/api/checkout/disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [src/lib/kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [src/lib/reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con las rutas](#estructura-del-proyecto-relacionada-con-las-rutas)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#analisis-detallado-por-endpoint)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento e idempotencia](#consideraciones-de-rendimiento-e-idempotencia)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apendices)

## Introducción

Este documento describe tres puntos de entrada expuestos por el BFF Astro:

- `POST /api/recursos/adquirir-gratis`.
- El alias `POST /api/aula/inscribir-gratis`, que reutiliza la misma lógica interna.
- `POST /api/checkout/iniciar`.
- `GET /api/checkout/disponibilidad`.

El objetivo es documentar el cuerpo esperado, la autenticación opcional, la validación backend de `release_readiness`, los errores `409 Conflict` con códigos como `resource_not_ready` y `presale_disabled_v1`, el aseguramiento de cliente en Reservas, el retorno de un `AccessGrant` implícito a través de campos como `grantCodigo` o `matriculaCodigo`, y el significado de `hasActiveSession: false` cuando se requiere Magic Link o Mi Cuenta.

El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 en modo SSR, adaptador `@astrojs/node`, con Dockerfile en la raíz.
- Strapi 5 sobre PostgreSQL, bajo `strapi/Dockerfile`.

Ambos están detrás de `nginx.conf`. No deben describirse como una única aplicación monolítica.

Las convenciones importantes son:

- Los núcleos de dominio viven en `src/lib` como módulos ESM `.mjs` con su declaración TypeScript `.d.mts`.
- Hay dos planos de autenticación distintos: sesión de operador y acceso de estudiante.
- La integración entre servicios firma peticiones canónicas mediante HMAC.
- Las pruebas usan `npm test`, equivalente a `node --test tests/*.test.mjs`.

**Fuentes de sección**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [src/pages/api/checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [src/pages/api/checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

## Estructura del proyecto relacionada con las rutas

Las rutas se exponen como archivos dentro de `src/pages/api`. Cada archivo exporta un controlador Astro y delega la lógica real a librerías internas.

```mermaid
graph TB
Browser["Navegador o cliente"] --> AdquirirGratis["POST /api/recursos/adquirir-gratis"]
Browser --> InscribirGratis["POST /api/aula/inscribir-gratis"]
Browser --> CheckoutIniciar["POST /api/checkout/iniciar"]
Browser --> CheckoutDisponibilidad["GET /api/checkout/disponibilidad"]
AdquirirGratis --> HandlerGratis["handleFreeAcquisition"]
InscribirGratis --> HandlerGratis
HandlerGratis --> ResourceLoader["kh-resource-loader"]
HandlerGratis --> PortalAuth["portal-auth"]
HandlerGratis --> ReservasSync["reservas-sync"]
HandlerGratis --> Strapi["Strapi concesiones-acceso"]
CheckoutIniciar --> ResourceLoader
CheckoutIniciar --> PortalAuth
CheckoutIniciar --> ReservasSync
CheckoutIniciar --> ReservasApi["Servicio Reservas Hub"]
CheckoutDisponibilidad --> ReservasApi
```

**Fuentes de diagrama**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [src/pages/api/checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [src/pages/api/checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)
- [src/lib/free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

**Fuentes de sección**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [src/pages/api/checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [src/pages/api/checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

## Componentes principales

### Controladores de ruta

| Ruta | Método | Responsabilidad principal | Reutilización |
|---|---:|---|---|
| `/api/recursos/adquirir-gratis` | POST | Delegar al manejador de adquisición gratuita. | Comparte `handleFreeAcquisition`. |
| `/api/aula/inscribir-gratis` | POST | Alias funcional para inscripción gratuita desde el aula. | Comparte `handleFreeAcquisition`. |
| `/api/checkout/iniciar` | POST | Validar datos, resolver oferta, verificar disponibilidad, asegurar cliente y redirigir al pago. | Lógica propia. |
| `/api/checkout/disponibilidad` | GET | Consultar franjas horarias con capacidad disponible en Reservas. | Lógica propia. |

Los dos primeros archivos son finos: reciben la petición y devuelven directamente el resultado de `handleFreeAcquisition`. Esto reduce duplicación y asegura que tanto la ruta pública como la ruta del aula compartan reglas de negocio.

**Fuentes de sección**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

### Manejador de adquisición gratuita

`handleFreeAcquisition` es el núcleo compartido. Realiza:

1. Parseo seguro del JSON.
2. Extracción y limpieza de `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo` y `disponibilidadId`.
3. Resolución de sesión opcional.
4. Carga del paquete de recurso o programa.
5. Selección de oferta.
6. Verificación de preventa.
7. Evaluación de `release_readiness`.
8. Validación de edición abierta.
9. Comprobación de cupo máximo.
10. Aseguramiento de cliente en Reservas.
11. Reserva opcional de franja presencial.
12. Activación de concesión o matrícula.
13. Envío de correo y generación de Magic Link si no hay sesión activa.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Cargador de recursos y ofertas

`loadKnowledgeResourceBundle` resuelve recurso, versión vigente, activos, ofertas comerciales y ediciones. `selectOfferForRequest` aplica prioridad explícita por código de oferta, luego por código de edición, luego preferencia gratuita y finalmente oferta disponible. `evaluateBundleReadiness` delega en `evaluateReleaseReadiness` del núcleo de dominio.

**Fuentes de sección**
- [src/lib/kh-resource-loader.ts:14-164](file://src/lib/kh-resource-loader.ts#L14-L164)

### Sincronización con Reservas

`ensureClienteEnReservas` crea o recupera el cliente comercial antes de iniciar cualquier flujo de pago o reserva. `resolveReservasRecursoSlug` determina el slug comercial usado por Reservas. `mapMarcaToClienteOrigen` traduce la marca del recurso al origen comercial esperado.

**Fuentes de sección**
- [src/lib/reservas-sync.ts:37-110](file://src/lib/reservas-sync.ts#L37-L110)

### Autenticación de portal

`getPortalSession` lee la sesión desde Redis. `upsertEstudiante` resuelve identidad cruzada entre email, usuario de Reservas, cliente de Reservas y usuario IwaGranja. `createMagicLinkToken` genera un enlace temporal sin crear sesión inmediata. `IdentityConflictError` indica conflicto de identidad.

**Fuentes de sección**
- [src/lib/portal-auth.ts:27-33](file://src/lib/portal-auth.ts#L27-L33)
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/portal-auth.ts:117-168](file://src/lib/portal-auth.ts#L117-L168)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant FormacionBFF as "BFF Astro"
participant Strapi as "Strapi"
participant Reservas as "Servicio Reservas Hub"
participant Email as "Servicio de correo"
Frontend->>FormacionBFF : "POST adquirir-gratis o iniciar checkout"
FormacionBFF->>Strapi : "Cargar recurso, versiones, ofertas y ediciones"
Strapi-->>FormacionBFF : "Paquete de recurso"
FormacionBFF->>FormacionBFF : "Validar release_readiness y oferta"
FormacionBFF->>Reservas : "Asegurar cliente comercial"
Reservas-->>FormacionBFF : "clienteId y hasPortalAccount"
alt "Recurso gratuito"
FormacionBFF->>Strapi : "Activar concesión o matrícula"
Strapi-->>FormacionBFF : "grantCodigo o matriculaCodigo"
FormacionBFF->>Email : "Enviar correo con Magic Link si no hay sesión"
FormacionBFF-->>Frontend : "hasActiveSession true o false"
else "Recurso de pago"
FormacionBFF->>Reservas : "Iniciar orden o reserva"
Reservas-->>FormacionBFF : "URL de pago o error"
FormacionBFF-->>Frontend : "Datos del checkout"
end
```

**Fuentes de diagrama**
- [src/lib/free-acquisition-handler.ts:170-325](file://src/lib/free-acquisition-handler.ts#L170-L325)
- [src/pages/api/checkout/iniciar.ts:146-248](file://src/pages/api/checkout/iniciar.ts#L146-L248)
- [src/lib/reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)
- [src/lib/portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)

## Análisis detallado por endpoint

### POST /api/recursos/adquirir-gratis

#### Propósito

Permitir la adquisición gratuita de un recurso o programa. También acepta `programaSlug` como alternativa a `recursoSlug`.

#### Cuerpo de solicitud

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `recursoSlug` | string | Sí, salvo `programaSlug` | Slug canónico del recurso. |
| `programaSlug` | string | Sí, salvo `recursoSlug` | Slug del programa de aprendizaje. |
| `offerCode` | string | No | Código explícito de oferta comercial. |
| `edicionCodigo` | string | No | Código de edición; se normaliza a mayúsculas internamente. |
| `disponibilidadId` | string | No | Franja horaria reservada para eventos presenciales. |
| `nombre` | string | No | Se prefiere el nombre de la sesión activa. |
| `email` | string | No | Se prefiere el email de la sesión activa. |
| `telefono` | string | No | Teléfono o WhatsApp opcional. |

#### Autenticación

Es opcional. Si existe cookie de sesión de portal, el backend prioriza `nombre` y `email` de la sesión. Si no hay sesión, el frontend debe enviar `nombre` y `email`.

#### Flujo clave

1. Validar JSON y extraer campos.
2. Validar nombre mínimo y formato de email.
3. Cargar paquete de recurso o programa.
4. Seleccionar oferta con preferencia gratuita cuando no se especifica `offerCode`.
5. Rechazar preventa con `code: "presale_disabled_v1"` y estado `409`.
6. Evaluar `release_readiness`; rechazar con `code: "resource_not_ready"` y estado `409`.
7. Validar que la oferta sea gratuita.
8. Validar edición abierta y cupo máximo.
9. Asegurar cliente en Reservas.
10. Reservar franja si `disponibilidadId` está presente.
11. Activar concesión o matrícula.
12. Devolver `hasActiveSession: true` si hay sesión.
13. Generar Magic Link y correo si no hay sesión activa.

#### Respuesta exitosa con sesión activa

```json
{
  "ok": true,
  "hasActiveSession": true,
  "grantCodigo": "string",
  "matriculaCodigo": "string",
  "qrToken": "string",
  "edicionCodigo": "string",
  "reservaCodigo": "string",
  "recursoSlug": "string",
  "programaSlug": "string",
  "portalAprendizajeUrl": "string"
}
```

#### Respuesta exitosa sin sesión activa

```json
{
  "ok": true,
  "hasActiveSession": false,
  "verificationRequired": true,
  "recursoSlug": "string",
  "programaSlug": "string",
  "message": "Solicitud procesada. Revisa tu correo para verificar tu identidad y acceder a tu biblioteca.",
  "loginUrl": "string"
}
```

#### Ejemplo real de llamada

```http
POST /api/recursos/adquirir-gratis
Content-Type: application/json

{
  "recursoSlug": "mi-recurso",
  "offerCode": "GRATIS-2026",
  "edicionCodigo": "COHORTE-A",
  "disponibilidadId": "slot-uuid",
  "nombre": "Ana López",
  "email": "ana@ejemplo.co",
  "telefono": "3001234567"
}
```

#### Errores relevantes

| Estado | Código | Significado | Acción recomendada |
|---:|---|---|---|
| `400` | Ausente | JSON inválido, nombre corto o email inválido. | Corregir cuerpo y reintentar. |
| `404` | Ausente | Recurso no encontrado. | Verificar `recursoSlug` o `programaSlug`. |
| `409` | `presale_disabled_v1` | Preventa deshabilitada en esta versión. | No permitir compra ni inscripción gratuita. |
| `409` | `resource_not_ready` | El recurso no cumple condiciones de publicación. | Mostrar bloqueadores y estado visible. |
| `409` | `offer_requires_payment` | La oferta requiere pago. | Redirigir a `/api/checkout/iniciar`. |
| `409` | `edition_not_open` | La edición no está abierta o no hay edición para evento. | Seleccionar otra edición o esperar apertura. |
| `409` | `edition_full` | Cupo máximo alcanzado. | Informar al usuario y no reintentar inmediatamente. |
| `409` | `slot_unavailable` | Franja ya ocupada. | Solicitar nueva disponibilidad. |
| `409` | `review_required` | Identidad o revisión manual requerida. | Guiar al usuario hacia verificación. |
| `500` | Ausente | Error interno del manejador. | Registrar log y reintentar con backoff. |

**Fuentes de sección**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### POST /api/aula/inscribir-gratis

#### Propósito

Alias funcional para inscripción gratuita desde el aula. No implementa lógica propia; delega en `handleFreeAcquisition`.

#### Implicación importante

Cualquier cambio en `/api/recursos/adquirir-gratis` afecta también a `/api/aula/inscribir-gratis`. Por eso, la documentación de cuerpo, validación y errores es idéntica a la ruta de adquisición gratuita.

**Fuentes de sección**
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### POST /api/checkout/iniciar

#### Propósito

Iniciar el flujo de pago para recursos no gratuitos. Valida datos, carga paquete, selecciona oferta, verifica elegibilidad, asegura cliente en Reservas y envía la solicitud al servicio de Reservas.

#### Cuerpo de solicitud

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `recursoSlug` | string | Sí, salvo `programaSlug` | Slug canónico del recurso. |
| `programaSlug` | string | Sí, salvo `recursoSlug` | Slug del programa de aprendizaje. |
| `offerCode` | string | No | Código explícito de oferta comercial. |
| `edicionCodigo` | string | No | Código de edición. |
| `disponibilidadId` | string | No | Requerido para flujos presenciales. |
| `nombre` | string | No | Se prefiere el nombre de la sesión activa. |
| `email` | string | No | Se prefiere el email de la sesión activa. |
| `telefono` | string | No | Teléfono o WhatsApp. |
| `cantidadPersonas` | number | No | Se normaliza entre `1` y `10`. |

#### Autenticación

La sesión de portal es opcional pero recomendada. Si existe, el backend usa `nombre` y `email` de la sesión y puede reutilizar identidades de Reservas.

#### Flujo clave

1. Parsear JSON.
2. Leer sesión opcional.
3. Limpiar y validar campos.
4. Cargar paquete de recurso o programa.
5. Seleccionar oferta exclusivamente en backend.
6. Rechazar preventa con `code: "presale_disabled_v1"` y estado `409`.
7. Evaluar `release_readiness`; rechazar con `code: "resource_not_ready"` y estado `409`.
8. Rechazar ofertas gratuitas con `code: "free_offer_use_direct_endpoint"`.
9. Validar edición abierta.
10. Determinar si requiere franja presencial.
11. Resolver slug comercial en Reservas.
12. Asegurar cliente en Reservas.
13. Actualizar o crear estudiante con resolución de identidad.
14. Llamar a Reservas para orden o reserva.
15. Retornar URL de pago o error propagado.

#### Respuesta exitosa

```json
{
  "ok": true,
  "codigo": "string",
  "estado": "string",
  "precioTotal": 120000,
  "moneda": "COP",
  "offerCode": "PAGO-2026",
  "versionInicial": "1.0.0",
  "licenciaTipo": "string",
  "checkoutUrl": "https://pasarela/ejemplo",
  "pagoError": null,
  "hasPortalAccount": true,
  "clienteCreated": false,
  "portalUrls": {
    "aprendizajeUrl": "string",
    "loginUrl": "string",
    "registroUrl": "string"
  }
}
```

#### Respuesta de error por elegibilidad

```json
{
  "ok": false,
  "code": "resource_not_ready",
  "error": "Este recurso no está disponible para adquisición en este momento.",
  "blockers": ["activo_faltante"],
  "estadoDisponibilidadVisible": "temporalmente_no_disponible"
}
```

#### Respuesta de error por preventa

```json
{
  "ok": false,
  "code": "presale_disabled_v1",
  "error": "La preventa no está habilitada en esta versión."
}
```

#### Ejemplo real de llamada

```http
POST /api/checkout/iniciar
Content-Type: application/json

{
  "recursoSlug": "diplomado-productividad",
  "offerCode": "DIPL-2026",
  "edicionCodigo": "COHORTE-B",
  "disponibilidadId": "slot-presencial-uuid",
  "nombre": "Carlos Mejía",
  "email": "carlos@empresa.co",
  "telefono": "3119876543",
  "cantidadPersonas": 2
}
```

#### Errores relevantes

| Estado | Código | Significado | Acción recomendada |
|---:|---|---|---|
| `400` | Ausente | JSON inválido, nombre corto, email inválido, teléfono corto, edición no válida o falta disponibilidad presencial. | Corregir cuerpo. |
| `400` | `free_offer_use_direct_endpoint` | El recurso es gratuito. | Usar `/api/recursos/adquirir-gratis`. |
| `404` | Ausente | Recurso no encontrado. | Verificar slugs. |
| `409` | `presale_disabled_v1` | Preventa deshabilitada. | Bloquear UI. |
| `409` | `resource_not_ready` | Recurso no apto para adquisición. | Mostrar bloqueadores. |
| `409` | `reservas_mapping_missing` | Falta mapeo comercial en Reservas. | Notificar operación. |
| `409` | `identity_conflict` | Conflicto de identidad detectado. | Revisar email y cuentas vinculadas. |
| `502` | Ausente | Error consultando recurso o conectando con Reservas. | Reintentar con backoff. |

**Fuentes de sección**
- [src/pages/api/checkout/iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [src/lib/kh-resource-loader.ts:123-164](file://src/lib/kh-resource-loader.ts#L123-L164)
- [src/lib/reservas-sync.ts:93-110](file://src/lib/reservas-sync.ts#L93-L110)
- [src/lib/portal-auth.ts:27-33](file://src/lib/portal-auth.ts#L27-L33)

### GET /api/checkout/disponibilidad

#### Propósito

Consultar franjas horarias con capacidad disponible para un recurso comercial.

#### Parámetros de consulta

| Parámetro | Tipo | Obligatorio | Valor por defecto | Descripción |
|---|---|---:|---:|---|
| `recurso` | string | Sí | — | Slug alfanumérico con guiones. |
| `dias` | number | No | `45` | Ventana de búsqueda entre `7` y `90` días. |

#### Reglas de ventana

El endpoint calcula `desde` como mañana y `hasta` como mañana más el número de días solicitado. Los valores fuera del rango permitido se ajustan automáticamente.

#### Respuesta exitosa

```json
{
  "ok": true,
  "slots": [
    {
      "id": "slot-uuid",
      "capacidad_disponible": 3,
      "fecha_hora": "2026-06-15T09:00:00Z"
    }
  ]
}
```

#### Respuesta de error

```json
{
  "ok": false,
  "error": "Parámetro recurso inválido o ausente."
}
```

#### Ejemplo real de llamada

```http
GET /api/checkout/disponibilidad?recurso=frm-diplomado-productividad&dias=30
```

#### Errores relevantes

| Estado | Significado | Acción recomendada |
|---:|---|---|
| `400` | Faltar o invalidar `recurso`. | Validar slug antes de llamar. |
| `502` | Error consultando disponibilidad. | Reintentar con límite. |

**Fuentes de sección**
- [src/pages/api/checkout/disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

## Análisis de dependencias

```mermaid
graph LR
AdquirirGratis["adquirir-gratis.ts"] --> HandlerGratis["free-acquisition-handler.ts"]
InscribirGratis["inscribir-gratis.ts"] --> HandlerGratis
HandlerGratis --> ResourceLoader["kh-resource-loader.ts"]
HandlerGratis --> PortalAuth["portal-auth.ts"]
HandlerGratis --> ReservasSync["reservas-sync.ts"]
HandlerGratis --> Strapi["Strapi concesiones-acceso"]
CheckoutIniciar["checkout/iniciar.ts"] --> ResourceLoader
CheckoutIniciar --> PortalAuth
CheckoutIniciar --> ReservasSync
CheckoutIniciar --> ReservasHub["Servicio Reservas Hub"]
CheckoutDisponibilidad["checkout/disponibilidad.ts"] --> ReservasHub
```

**Fuentes de diagrama**
- [src/pages/api/recursos/adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [src/pages/api/checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [src/pages/api/checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)
- [src/lib/free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

### Relaciones entre componentes

| Componente | Dependencia directa | Responsabilidad crítica |
|---|---|---|
| `adquirir-gratis.ts` | `free-acquisition-handler.ts` | Enrutamiento público. |
| `inscribir-gratis.ts` | `free-acquisition-handler.ts` | Alias de aula. |
| `free-acquisition-handler.ts` | `kh-resource-loader.ts`, `portal-auth.ts`, `reservas-sync.ts`, Strapi | Negocio completo de inscripción gratuita. |
| `checkout/iniciar.ts` | `kh-resource-loader.ts`, `portal-auth.ts`, `reservas-sync.ts`, Reservas Hub | Inicio de pago. |
| `checkout/disponibilidad.ts` | Reservas Hub | Consulta de franjas. |
| `kh-resource-loader.ts` | Strapi, núcleo de dominio | Paquete de recurso y evaluación de elegibilidad. |
| `reservas-sync.ts` | Reservas Hub, Strapi | Cliente comercial, slug comercial y sincronización. |
| `portal-auth.ts` | Redis, Strapi | Sesión, estudiante, Magic Link y conflicto de identidad. |

**Fuentes de sección**
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Consideraciones de rendimiento e idempotencia

### Idempotencia

El código no expone un campo `idempotencyKey` en estos endpoints. Por lo tanto:

- No confíes en que el frontend pueda reenviar la misma petición sin riesgo de duplicación.
- Para flujos gratuitos, el backend intenta evitar duplicados mediante el evento interno y el estado de concesión o matrícula.
- Para flujos de pago, el servicio Reservas Hub es responsable final de la orden o reserva.
- El frontend debe mostrar estado de carga y evitar doble clic agresivo.
- Si necesitas idempotencia explícita, añade un identificador único por intento en el frontend y maneja respuestas duplicadas o parciales según el estado devuelto.

### Rendimiento

- `loadKnowledgeResourceBundle` hace llamadas paralelas a versiones, ofertas y ediciones.
- `upsertEstudiante` hace cuatro búsquedas en paralelo para resolver identidad.
- Los tiempos de espera son explícitos:
  - `checkout/iniciar` tarda hasta 15 segundos en la llamada a Reservas.
  - `checkout/disponibilidad` tarda hasta 8 segundos.
  - `ensureClienteEnReservas` tarda hasta 8 segundos.
- Las respuestas incluyen `Cache-Control: no-store`. No caches silenciosos.

### Prevención de confiar únicamente en el frontend

El frontend nunca debe decidir si un recurso es gratuito, si está listo o si puede comprarse. El backend:

- Resuelve la oferta.
- Verifica `release_readiness`.
- Rechaza preventa.
- Valida edición y cupo.
- Asegura cliente en Reservas.
- Activa concesión o matrícula.
- Decide si requiere Magic Link.

El frontend solo debe interpretar estados y mensajes.

**Fuentes de sección**
- [src/lib/kh-resource-loader.ts:66-92](file://src/lib/kh-resource-loader.ts#L66-L92)
- [src/lib/portal-auth.ts:63-82](file://src/lib/portal-auth.ts#L63-L82)
- [src/pages/api/checkout/iniciar.ts:212-251](file://src/pages/api/checkout/iniciar.ts#L212-L251)
- [src/pages/api/checkout/disponibilidad.ts:30-47](file://src/pages/api/checkout/disponibilidad.ts#L30-L47)
- [src/lib/reservas-sync.ts:51-79](file://src/lib/reservas-sync.ts#L51-L79)

## Guía de solución de problemas

### Problema: el usuario recibe `resource_not_ready`

Causas probables:

- Versión vigente no publicada.
- Activo faltante.
- Oferta no disponible.
- Edición cerrada o inexistente.

Acciones:

1. Revisar `blockers`.
2. Revisar `estadoDisponibilidadVisible`.
3. Publicar versión vigente y activos.
4. Habilitar oferta comercial.
5. Abrir edición si corresponde.

**Fuentes de sección**
- [src/lib/kh-resource-loader.ts:152-164](file://src/lib/kh-resource-loader.ts#L152-L164)
- [src/lib/free-acquisition-handler.ts:88-100](file://src/lib/free-acquisition-handler.ts#L88-L100)
- [src/pages/api/checkout/iniciar.ts:90-102](file://src/pages/api/checkout/iniciar.ts#L90-L102)

### Problema: el usuario recibe `presale_disabled_v1`

Causa: la oferta tiene `disponibilidad_comercial === 'preventa'` y la versión actual no permite preventa.

Acciones:

- No permitir UI de compra ni inscripción.
- Mostrar mensaje claro.
- Esperar a que la oferta pase a `disponible`.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:77-86](file://src/lib/free-acquisition-handler.ts#L77-L86)
- [src/pages/api/checkout/iniciar.ts:79-88](file://src/pages/api/checkout/iniciar.ts#L79-L88)

### Problema: `hasActiveSession: false` tras inscripción gratuita

Significado: la concesión o matrícula se registró, pero el usuario no tenía sesión activa. El sistema generó un enlace mágico y envió correo.

Acciones:

- Pedir al usuario revisar su correo.
- Redirigir a `loginUrl` o al enlace mágico.
- No asumir acceso inmediato.
- No filtrar PII adicional en el frontend.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:298-325](file://src/lib/free-acquisition-handler.ts#L298-L325)
- [src/lib/portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)

### Problema: `identity_conflict`

Causa: el email o identificador externo apunta a estudiantes diferentes.

Acciones:

- No crear cuenta duplicada.
- Revisar `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y email.
- Coordinar con operación si el conflicto es legítimo.

**Fuentes de sección**
- [src/lib/portal-auth.ts:27-33](file://src/lib/portal-auth.ts#L27-L33)
- [src/lib/portal-auth.ts:76-86](file://src/lib/portal-auth.ts#L76-L86)
- [src/pages/api/checkout/iniciar.ts:154-165](file://src/pages/api/checkout/iniciar.ts#L154-L165)

### Problema: `edition_full`

Causa: el número de concesiones activas alcanzó `cupo_maximo`.

Acciones:

- No reintentar inmediatamente.
- Informar al usuario.
- Revisar cupo en Strapi.
- Considerar ampliar edición o cerrar inscripción.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)

### Problema: `slot_unavailable`

Causa: la franja ya fue reservada o quedó sin capacidad.

Acciones:

- Volver a consultar `/api/checkout/disponibilidad`.
- Permitir seleccionar otra franja.
- No asumir que el ID sigue válido.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:181-218](file://src/lib/free-acquisition-handler.ts#L181-L218)

### Problema: fallo en correo de bienvenida

El manejador registra advertencia pero no revierte la concesión.

Acciones:

- Revisar configuración de correo.
- Reenviar correo manualmente si es necesario.
- Confirmar que la concesión o matrícula sí se creó.

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:305-315](file://src/lib/free-acquisition-handler.ts#L305-L315)
- [src/lib/reservas-grant-handler.ts:67-83](file://src/lib/reservas-grant-handler.ts#L67-L83)

## Conclusión

Los tres endpoints comparten un principio claro: el backend es la autoridad sobre elegibilidad, oferta, edición, disponibilidad y acceso. El frontend interpreta estados y guía al usuario, pero no decide permisos.

Para flujos gratuitos, la respuesta puede contener `grantCodigo`, `matriculaCodigo` o `qrToken`. Cuando no hay sesión activa, `hasActiveSession: false` indica que se requiere verificación por Magic Link o inicio de sesión en Mi Cuenta.

Para flujos de pago, `checkout/iniciar` valida `release_readiness`, rechaza preventa, asegura cliente en Reservas y devuelve URL de pago o error estructurado. `checkout/disponibilidad` filtra franjas sin capacidad disponible.

La implementación correcta exige tratar `409` como señal de negocio, no como error genérico, y nunca confiar en decisiones tomadas únicamente en el frontend.

## Apéndices

### Diagrama de flujo de adquisición gratuita

```mermaid
flowchart TD
Inicio["Entrada handleFreeAcquisition"] --> Parsear["Parsear JSON"]
Parsear --> ValidarCampos["Validar recursoSlug o programaSlug"]
ValidarCampos --> CargarPaquete["Cargar paquete de recurso o programa"]
CargarPaquete --> SeleccionarOferta["Seleccionar oferta"]
SeleccionarOferta --> Preventa{"Preventa?"}
Preventa --> |Sí| ErrorPreventa["409 presale_disabled_v1"]
Preventa --> |No| Readiness{"release_readiness elegible?"}
Readiness --> |No| ErrorReady["409 resource_not_ready"]
Readiness --> |Sí| Gratuita{"Oferta gratuita?"}
Gratuita --> |No| ErrorPago["409 offer_requires_payment"]
Gratuita --> |Sí| Edicion{"Edición abierta y cupo disponible?"}
Edicion --> |No| ErrorEdicion["409 edition_not_open o edition_full"]
Edicion --> |Sí| Cliente["Asegurar cliente en Reservas"]
Cliente --> Franja{"Hay disponibilidadId?"}
Franja --> |Sí| Reservar["Reservar franja en Reservas"]
Franja --> |No| Activar["Activar concesión o matrícula"]
Reservar --> Activar
Activar --> Sesion{"¿Sesión activa?"}
Sesion --> |Sí| ExitosoActivo["hasActiveSession true"]
Sesion --> |No| MagicLink["Generar Magic Link y correo"]
MagicLink --> ExitosoVerificacion["hasActiveSession false"]
```

**Fuentes de diagrama**
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Modelo de datos implícito del AccessGrant

```mermaid
erDiagram
ESTUDIANTE {
string documentId PK
string email UK
string nombre
string subject_key
string reservas_user_id
string reservas_cliente_id
string iwagranja_user_id
json entitlements_json
}
CONCESION_ACCESO {
string grantCodigo PK
string student_email
string recurso_slug
string oferta_codigo
string edicion_codigo
string edicion_document_id
string slot
string qrToken
string estado
}
MATRICULA {
string matriculaCodigo PK
string student_email
string recurso_slug
string oferta_codigo
string edicion_codigo
string estado
}
RECURSO_CONOCIMIENTO {
string documentId PK
string slug
string titulo
string licencia_tipo
}
OFERTA_COMERCIAL {
string codigo PK
boolean es_gratuita
number precio_cop
string moneda
string disponibilidad_comercial
}
EDICION_COHORTE {
string documentId PK
string codigo
string estado
number cupo_maximo
}
ESTUDIANTE ||--o{ CONCESION_ACCESO : "activa"
ESTUDIANTE ||--o{ MATRICULA : "activa"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "tiene"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "publica"
```

**Fuentes de diagrama**
- [src/lib/portal-auth.ts:15-25](file://src/lib/portal-auth.ts#L15-L25)
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/free-acquisition-handler.ts:220-248](file://src/lib/free-acquisition-handler.ts#L220-L248)
- [src/lib/kh-resource-loader.ts:4-12](file://src/lib/kh-resource-loader.ts#L4-L12)

### Guía rápida de implementación

| Escenario | Endpoint | Validación crítica | Respuesta esperada |
|---|---|---|---|
| Recurso gratuito con sesión | `POST /api/recursos/adquirir-gratis` | `release_readiness`, edición abierta, cupo | `hasActiveSession: true`, `grantCodigo` o `matriculaCodigo` |
| Recurso gratuito sin sesión | `POST /api/recursos/adquirir-gratis` | Mismo flujo | `hasActiveSession: false`, `verificationRequired: true`, `loginUrl` |
| Recurso de pago | `POST /api/checkout/iniciar` | `release_readiness`, oferta no gratuita, disponibilidad | `checkoutUrl` o error estructurado |
| Franja presencial | `GET /api/checkout/disponibilidad` | Slug válido, ventana de días | `slots` con capacidad mayor a cero |
| Preventa | Cualquier endpoint de adquisición | `disponibilidad_comercial` | `409 presale_disabled_v1` |
| Recurso no publicado | Cualquier endpoint de adquisición | `evaluateBundleReadiness` | `409 resource_not_ready` |

[No se añaden fuentes específicas porque esta tabla resume comportamientos ya analizados en secciones anteriores.]