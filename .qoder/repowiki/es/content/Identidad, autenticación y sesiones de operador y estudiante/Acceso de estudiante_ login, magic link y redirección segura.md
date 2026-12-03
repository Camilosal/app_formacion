# Acceso de estudiante: login, magic link y redirección segura

<cite>
**Archivos referenciados en este documento**
- [login.astro](file://src/pages/auth/login.astro)
- [magic.astro](file://src/pages/auth/magic.astro)
- [magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [ir-portal.ts](file://src/pages/api/auth/ir-portal.ts)
- [logout.ts](file://src/pages/api/auth/logout.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [correo.ts](file://src/lib/correo.ts)
- [redis.ts](file://src/lib/redis.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el acceso de estudiante](#estructura-del-proyecto-relacionada-con-el-acceso-de-estudiante)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento explica el flujo de acceso de estudiante en el portal de formación. El sistema no es una sola aplicación; está compuesto por un BFF Astro 7 en servidor (SSR), un Strapi 5 sobre PostgreSQL y nginx como proxy inverso. La sesión de operador y la sesión de estudiante son planos de autenticación separados. Este documento se enfoca exclusivamente en el plano de estudiante, que incluye:

- Página `login.astro` como punto de entrada visible para el usuario.
- Endpoint `/api/auth/magic-request` para generar un enlace mágico sin contraseña.
- Página `magic.astro` para consumir ese enlace y crear la sesión de estudiante.
- Endpoint `/api/auth/ir-portal` para verificar correo y redirigir al portal de Reservas.
- Protección de rutas mediante `portal-auth.ts`.
- Revocación de sesión mediante `logout.ts`.
- Sanitización de redirecciones para evitar open redirect.
- Manejo de tokens expirados, Redis no disponible, errores de Strapi y correos no entregados.

El objetivo es que tanto lectores técnicos como no técnicos entiendan qué ocurre cuando un estudiante intenta entrar al portal, cómo se protege su sesión y qué respuestas puede recibir en cada paso.

## Estructura del proyecto relacionada con el acceso de estudiante

Los archivos clave están organizados por capa:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Página de entrada | [login.astro](file://src/pages/auth/login.astro) | Muestra formulario, detecta sesión existente y envía datos a `/api/auth/ir-portal`. |
| API de verificación | [ir-portal.ts](file://src/pages/api/auth/ir-portal.ts) | Valida correo, asegura cliente en Reservas, actualiza estudiante y devuelve URL destino. |
| API de magic link | [magic-request.ts](file://src/pages/api/auth/magic-request.ts) | Valida correo, aplica límite de frecuencia, genera token mágico y envía correo. |
| Página de consumo | [magic.astro](file://src/pages/auth/magic.astro) | Consume token, crea sesión de estudiante y redirige con cookie. |
| Lógica de sesión | [portal-auth.ts](file://src/lib/portal-auth.ts) | Crea, lee, destruye sesiones y tokens mágicos en Redis; resuelve identidad de estudiante. |
| Seguridad de redirección | [hmac.mjs](file://src/lib/hmac.mjs) | Sanitiza rutas y valida cargas firmadas SSO. |
| Correo | [correo.ts](file://src/lib/correo.ts) | Envía el mensaje con el enlace mágico. |
| Almacenamiento temporal | [redis.ts](file://src/lib/redis.ts) | Cliente Redis con degradación silenciosa. |
| Integración con Reservas | [reservas-sync.ts](file://src/lib/reservas-sync.ts) | Construye URLs del portal y asegura cliente en Reservas. |

```mermaid
graph TB
Usuario["Usuario navegador"] --> Login["login.astro"]
Login --> IrPortal["/api/auth/ir-portal.ts"]
IrPortal --> Reservas["Servicio Reservas"]
Login --> MagicRequest["/api/auth/magic-request.ts"]
MagicRequest --> Redis["Redis"]
MagicRequest --> Correo["correo.ts"]
Correo --> Bandeja["Bandeja de correo del estudiante"]
Bandeja --> MagicPage["magic.astro"]
MagicPage --> PortalAuth["portal-auth.ts"]
PortalAuth --> Redis
PortalAuth --> Strapi["Strapi estudiantes"]
MagicPage --> Navegador["Navegador con cookie formacion_session"]
Navegador --> MiAprendizaje["/mi-aprendizaje"]
```

**Fuentes del diagrama**
- [login.astro:124-166](file://src/pages/auth/login.astro#L124-L166)
- [ir-portal.ts:7-56](file://src/pages/api/auth/ir-portal.ts#L7-L56)
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)
- [magic.astro:1-20](file://src/pages/auth/magic.astro#L1-L20)
- [portal-auth.ts:117-220](file://src/lib/portal-auth.ts#L117-L220)
- [reservas-sync.ts:14-35](file://src/lib/reservas-sync.ts#L14-L35)

**Fuentes de sección**
- [login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [correo.ts:1-105](file://src/lib/correo.ts#L1-L105)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Componentes principales

### login.astro

Es la página pública donde el estudiante inicia el proceso. Realiza tres acciones importantes:

1. Comprueba si ya existe una sesión de estudiante válida. Si existe, redirige a la URL de aprendizaje del portal de Reservas.
2. Muestra mensajes de error derivados de accesos rápidos SSO, como enlaces expirados, reutilizados o inválidos.
3. Envía los datos del formulario a `/api/auth/ir-portal` y redirige según la respuesta JSON.

La página no maneja contraseñas. Su propósito es decidir entre ir directamente al portal de Reservas o solicitar un enlace mágico.

**Fuentes de sección**
- [login.astro:6-13](file://src/pages/auth/login.astro#L6-L13)
- [login.astro:15-25](file://src/pages/auth/login.astro#L15-L25)
- [login.astro:124-166](file://src/pages/auth/login.astro#L124-L166)

### /api/auth/ir-portal.ts

Este endpoint responde al formulario de `login.astro`. Sus responsabilidades son:

- Validar que el cuerpo sea JSON válido.
- Normalizar correo y nombre.
- Validar formato de correo.
- Llamar a `ensureClienteEnReservas` para asegurar un cliente en el servicio de Reservas.
- Llamar a `upsertEstudiante` para crear o actualizar el registro de estudiante en Strapi.
- Devolver `targetUrl`, `loginUrl` y `registroUrl` construidas con `buildReservasPortalUrls`.

No establece sesión de estudiante. Solo prepara al usuario para el siguiente paso: iniciar sesión o registrarse en el portal de Reservas.

**Fuentes de sección**
- [ir-portal.ts:7-56](file://src/pages/api/auth/ir-portal.ts#L7-L56)
- [reservas-sync.ts:14-35](file://src/lib/reservas-sync.ts#L14-L35)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

### /api/auth/magic-request.ts

Este endpoint genera el enlace mágico. El flujo es:

1. Parsear el JSON de la solicitud.
2. Extraer y normalizar `email`.
3. Sanitizar `redirectTo` con `sanitizeRedirectPath`.
4. Aplicar límite de frecuencia por correo usando Redis.
5. Generar token mágico con `createMagicLinkToken`.
6. Enviar correo con `sendMagicLinkEmail`.
7. Devolver respuesta exitosa aunque el correo falle, porque el enlace ya fue generado.

Las cabeceras incluyen `Content-Type: application/json` y `Cache-Control: no-store`.

**Fuentes de sección**
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)

### magic.astro

Esta página consume el token enviado por correo. Procesa:

- Extracción del parámetro `token`.
- Consumo del token con `consumeMagicLinkToken`.
- Redirección a `/auth/login?error=...` si falla.
- Respuesta HTTP 302 con `Location`, `Set-Cookie` y `Cache-Control: no-store` si tiene éxito.

La cookie se llama `formacion_session` por defecto y usa `HttpOnly`, `SameSite=Lax` y `Path=/`.

**Fuentes de sección**
- [magic.astro:1-20](file://src/pages/auth/magic.astro#L1-L20)
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)

### logout.ts

Revoca la sesión de estudiante:

- Extrae el token de la cookie.
- Destruye la sesión en Redis.
- Limpia la cookie.
- Devuelve `{ ok: true }`.

Es importante notar que la destrucción de sesión se hace con `.catch(() => {})`, por lo que un fallo en Redis no impide limpiar la cookie.

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [portal-auth.ts:139-145](file://src/lib/portal-auth.ts#L139-L145)

### portal-auth.ts

Es el núcleo del acceso de estudiante. Define:

- Duración de sesión: siete días.
- Duración del token mágico: quince minutos.
- Nombre de cookie configurable con `PORTAL_COOKIE_NAME`.
- Funciones para extraer, firmar y limpiar la cookie.
- Resolución de identidad de estudiante mediante `upsertEstudiante`.
- Creación, lectura y destrucción de sesión en Redis.
- Generación y consumo de token mágico.
- Consumidor SSO con anti-replay y autoconcesión controlada desde IwaGranja.

La estructura de sesión incluye campos como `estudianteDocumentId`, `email`, `nombre`, `entitlements` y `source`.

**Fuentes de sección**
- [portal-auth.ts:10-25](file://src/lib/portal-auth.ts#L10-L25)
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)
- [portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)

## Vista general de la arquitectura

El acceso de estudiante sigue un flujo secuencial entre el navegador, Astro, Redis, Strapi, correo y el servicio de Reservas.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Login as "login.astro"
participant IrPortal as "/api/auth/ir-portal.ts"
participant MagicReq as "/api/auth/magic-request.ts"
participant Redis as "Redis"
participant Strapi as "Strapi"
participant Correo as "correo.ts"
participant Magic as "magic.astro"
participant Auth as "portal-auth.ts"
Navegador->>Login : GET /auth/login
Login->>Auth : getPortalSession(token)
Auth-->>Login : Sesión o null
Login->>IrPortal : POST { email, nombre }
IrPortal->>Strapi : upsertEstudiante
Strapi-->>IrPortal : Estudiante
IrPortal-->>Login : { targetUrl, loginUrl, registroUrl }
Login->>MagicReq : POST { email }
MagicReq->>Redis : Limite de frecuencia
MagicReq->>Auth : createMagicLinkToken
Auth->>Redis : Guardar magic : token
MagicReq->>Correo : sendMagicLinkEmail
Correo-->>MagicReq : Enviado o fallido
MagicReq-->>Login : { ok, message }
Navegador->>Magic : GET /auth/magic?token=...
Magic->>Auth : consumeMagicLinkToken
Auth->>Redis : Eliminar magic : token
Auth->>Strapi : upsertEstudiante
Auth->>Redis : Guardar session : token
Auth-->>Magic : { sessionToken, redirectTo }
Magic-->>Navegador : 302 + Set-Cookie formacion_session
```

**Fuentes del diagrama**
- [login.astro:6-13](file://src/pages/auth/login.astro#L6-L13)
- [login.astro:124-166](file://src/pages/auth/login.astro#L124-L166)
- [ir-portal.ts:7-56](file://src/pages/api/auth/ir-portal.ts#L7-L56)
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [magic.astro:1-20](file://src/pages/auth/magic.astro#L1-L20)
- [portal-auth.ts:117-220](file://src/lib/portal-auth.ts#L117-L220)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)

## Análisis detallado por componente

### Flujo de login y verificación con ir-portal

El formulario de `login.astro` envía `nombre` y `email` a `/api/auth/ir-portal`. El endpoint valida el correo, construye un nombre por defecto a partir del correo si falta, asegura un cliente en Reservas y actualiza el estudiante en Strapi. Luego construye las URLs del portal de Reservas y devuelve `targetUrl`.

Si el cliente ya tiene cuenta en Reservas, `targetUrl` apunta a inicio de sesión. Si no tiene cuenta, apunta a registro. Esto permite diferenciar claramente el flujo de estudiante del flujo de operador, que usa credenciales bcrypt, roles editoriales y cookie `formacion_op_session`.

```mermaid
flowchart TD
Inicio["Solicitud POST /api/auth/ir-portal"] --> Parsear["Parsear JSON"]
Parsear --> ValidarJson{"JSON válido?"}
ValidarJson --> |No| ErrorJson["{ ok: false, error: 'JSON inválido' }"]
ValidarJson --> |Sí| Normalizar["Normalizar email y nombre"]
Normalizar --> ValidarEmail{"Correo válido?"}
ValidarEmail --> |No| ErrorEmail["{ ok: false, error: 'Ingresa un correo electrónico válido.' }"]
ValidarEmail --> |Sí| AsegurarCliente["ensureClienteEnReservas"]
AsegurarCliente --> UpsertEstudiante["upsertEstudiante"]
UpsertEstudiante --> ConstruirUrls["buildReservasPortalUrls"]
ConstruirUrls --> Respuesta["{ ok: true, targetUrl, loginUrl, registroUrl }"]
```

**Fuentes del diagrama**
- [ir-portal.ts:7-56](file://src/pages/api/auth/ir-portal.ts#L7-L56)
- [reservas-sync.ts:14-35](file://src/lib/reservas-sync.ts#L14-L35)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

**Fuentes de sección**
- [login.astro:124-166](file://src/pages/auth/login.astro#L124-L166)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)

### Flujo de magic link

El endpoint `/api/auth/magic-request` acepta `email` y opcionalmente `redirectTo`. Usa Redis para limitar solicitudes por correo. Por defecto, permite cinco intentos por ventana de cinco minutos. Después del límite, devuelve una respuesta exitosa pero no envía más correos.

El token mágico vive en Redis con TTL de 15 minutos. La URL final se construye con `APP_URL` y termina en `/auth/magic?token=...`.

La página `magic.astro` consume el token una sola vez. Si Redis no está disponible, devuelve razón `redis_unavailable`. Si el token expira o ya se usó, devuelve `expired_or_used`.

```mermaid
flowchart TD
Request["POST /api/auth/magic-request"] --> Body["Leer body.email y body.redirectTo"]
Body --> Sanitizar["sanitizeRedirectPath"]
Sanitizar --> EmailValido{"Email válido?"}
EmailValido --> |No| Error400["{ ok: false, error: 'Ingresa un correo electrónico válido.' }"]
EmailValido --> |Sí| RedisRate["getRedis() y limite por correo"]
RedisRate --> RateExcedido{"Más de 5 intentos?"}
RateExcedido --> |Sí| OkSilencioso["{ ok: true, message: 'Si el correo es válido...' }"]
RateExcedido --> |No| CreateToken["createMagicLinkToken"]
CreateToken --> SendMail["sendMagicLinkEmail"]
SendMail --> RespuestaOk["{ ok: true, message: 'Te enviamos un enlace directo...' }"]
```

**Fuentes del diagrama**
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)

### Consumo del token y creación de sesión

`consumeMagicLinkToken` realiza varias validaciones antes de crear la sesión:

1. Token vacío o menor a 24 caracteres: `invalid_token`.
2. Redis no disponible: `redis_unavailable`.
3. Token no encontrado o ya consumido: `expired_or_used`.
4. Actualizar o crear estudiante.
5. Crear sesión en Redis con duración de siete días.
6. Sanitizar `redirectTo` nuevamente antes de devolverlo.

La página `magic.astro` establece la cookie `formacion_session` y redirige a `result.redirectTo` o a `/mi-aprendizaje`.

```mermaid
flowchart TD
Token["Token de query string"] --> Longitud{"Longitud >= 24?"}
Longitud --> |No| Invalido["{ ok: false, reason: 'invalid_token' }"]
Longitud --> |Sí| RedisCheck{"Redis disponible?"}
RedisCheck --> |No| RedisError["{ ok: false, reason: 'redis_unavailable' }"]
RedisCheck --> |Sí| GetDel["getdel o get+del"]
GetDel --> Encontrado{"Token encontrado?"}
Encontrado --> |No| Expirado["{ ok: false, reason: 'expired_or_used' }"]
Encontrado --> |Sí| Upsert["upsertEstudiante"]
Upsert --> Session["createPortalSession"]
Session --> Redirect["sanitizeRedirectPath"]
Redirect --> Resultado["{ ok: true, sessionToken, redirectTo }"]
```

**Fuentes del diagrama**
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)
- [magic.astro:1-20](file://src/pages/auth/magic.astro#L1-L20)

**Fuentes de sección**
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)
- [magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)

### Protección de rutas de estudiante

La protección de rutas de estudiante depende de `getPortalSession` y `getPortalSessionToken` de `portal-auth.ts`. El patrón usado en `login.astro` es:

1. Leer la cabecera `cookie`.
2. Extraer el token con `getPortalSessionToken`.
3. Consultar Redis con `getPortalSession`.
4. Si hay sesión, redirigir a la URL protegida.
5. Si no hay sesión, mostrar la página de login.

Esto diferencia claramente el acceso de estudiante del acceso de operador. La sesión de operador usa bcrypt, roles editoriales y cookie `formacion_op_session`. La sesión de estudiante usa un token aleatorio almacenado en Redis y cookie `formacion_session`.

**Fuentes de sección**
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)
- [login.astro:6-13](file://src/pages/auth/login.astro#L6-L13)

### Revocación de sesión

`logout.ts` implementa cierre de sesión seguro para estudiante:

- Extrae el token de la cookie.
- Intenta destruir la sesión en Redis.
- Limpia la cookie con `clearPortalSessionCookie`.
- Devuelve `{ ok: true }`.

El bloqueo de Redis no bloquea la limpieza de cookie. Esto evita dejar al usuario con una cookie activa después de cerrar sesión.

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [portal-auth.ts:139-145](file://src/lib/portal-auth.ts#L139-L145)
- [portal-auth.ts:46-48](file://src/lib/portal-auth.ts#L46-L48)

### Sanitización de redirección y prevención de open redirect

La función `sanitizeRedirectPath` rechaza valores que:

- No son cadenas.
- No comienzan con `/`.
- Comienzan con `//`.
- Contienen `\`.

Si el valor es inválido, devuelve el valor por defecto, que por defecto es `/mi-aprendizaje`. Esta función se usa en:

- `/api/auth/magic-request`.
- `createMagicLinkToken`.
- `consumeMagicLinkToken`.
- `consumeSsoLogin`.

Esto previene redirecciones abiertas hacia dominios externos o protocolos peligrosos.

```mermaid
flowchart TD
Entrada["Valor rawPath"] --> Tipo{"¿Es cadena?"}
Tipo --> |No| Fallback["Devolver fallback"]
Tipo --> |Sí| Trim["Trim y validar prefijo"]
Trim --> Prefijo{"Comienza con '/'?"}
Prefijo --> |No| Fallback
Prefijo --> |Sí| DobleBarra{"Comienza con '//'?"}
DobleBarra --> |Sí| Fallback
DobleBarra --> |No| Backslash{"Contiene '\\'?"}
Backslash --> |Sí| Fallback
Backslash --> |No| Permitido["Devolver rawPath"]
```

**Fuentes del diagrama**
- [hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)

**Fuentes de sección**
- [hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)
- [magic-request.ts:17](file://src/pages/api/auth/magic-request.ts#L17)
- [portal-auth.ts:158](file://src/lib/portal-auth.ts#L158)
- [portal-auth.ts:219](file://src/lib/portal-auth.ts#L219)
- [portal-auth.ts:270](file://src/lib/portal-auth.ts#L270)

### Ejemplos de solicitudes y respuestas

#### Solicitud al endpoint de magic link

Método: `POST`  
Ruta: `/api/auth/magic-request`  
Cabeceras recomendadas:

| Cabecera | Valor |
|---|---|
| `Content-Type` | `application/json` |
| `Accept` | `application/json` |

Cuerpo esperado:

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `email` | `string` | Sí | Correo electrónico del estudiante. Se normaliza a minúsculas y se valida con expresión regular. |
| `redirectTo` | `string` | No | Ruta interna permitida. Se sanitiza con `sanitizeRedirectPath`. |

Respuesta exitosa:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica que la solicitud se procesó correctamente. |
| `message` | `string` | Mensaje informativo sobre el enlace mágico. |

Respuesta de error:

| Código | Cuerpo | Significado |
|---|---|---|
| `400` | `{ ok: false, error: 'Ingresa un correo electrónico válido.' }` | Correo inválido o faltante. |
| `500` | `{ ok: false, error: 'No se pudo procesar la solicitud.' }` | Excepción no manejada. |

Nota importante: el límite de frecuencia devuelve `{ ok: true }` incluso cuando no se envía correo. Esto significa que el cliente debe interpretar `ok: true` como “el proceso se aceptó”, no necesariamente como “el correo fue enviado”.

#### Respuesta de ir-portal

Método: `POST`  
Ruta: `/api/auth/ir-portal`  
Cuerpo esperado:

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `email` | `string` | Sí | Correo electrónico. |
| `nombre` | `string` | No | Nombre completo. Si falta o tiene menos de dos caracteres, se deriva del correo. |

Respuesta exitosa:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica éxito. |
| `hasPortalAccount` | `boolean` | Indica si el cliente ya tiene cuenta en Reservas. |
| `clienteCreated` | `boolean` | Indica si se creó un nuevo cliente. |
| `targetUrl` | `string` | URL destino: login o registro en Reservas. |
| `loginUrl` | `string` | URL canónica de inicio de sesión en Reservas. |
| `registroUrl` | `string` | URL canónica de registro en Reservas. |

#### Cabeceras de redirección

La página `magic.astro` devuelve:

| Cabecera | Valor |
|---|---|
| `Location` | `result.redirectTo` o `/mi-aprendizaje` |
| `Set-Cookie` | `formacion_session=<token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` |
| `Cache-Control` | `no-store` |

La cookie solo se marca `Secure` cuando `APP_URL` comienza con `https://`.

**Fuentes de sección**
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [ir-portal.ts:7-56](file://src/pages/api/auth/ir-portal.ts#L7-L56)
- [magic.astro:12-19](file://src/pages/auth/magic.astro#L12-L19)
- [portal-auth.ts:41-44](file://src/lib/portal-auth.ts#L41-L44)

### Estados de respuesta y manejo de errores

| Estado | Origen | Significado | Acción recomendada |
|---|---|---|---|
| `invalid_token` | `consumeMagicLinkToken` | Token vacío o menor a 24 caracteres. | Redirigir a `/auth/login?error=invalid_token`. |
| `redis_unavailable` | `consumeMagicLinkToken` | Redis no responde. | Mostrar error genérico y permitir reintento. |
| `expired_or_used` | `consumeMagicLinkToken` | Token expirado o ya consumido. | Pedir un nuevo magic link. |
| `smtp_unconfigured` | `sendMagicLinkEmail` | SMTP no configurado. | Registrar log y continuar; el usuario puede pedir otro enlace. |
| `identity_conflict` | `upsertEstudiante` | Conflictos entre `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email`. | Registrar evento y notificar operación. |
| `missing_credentials` | HMAC | Falta secreto, timestamp o firma. | No exponer detalles al cliente externo. |
| `timestamp_expired` | HMAC | Desviación temporal mayor a 300 segundos. | Sincronizar relojes o ajustar skew. |
| `signature_mismatch` | HMAC | Firma no coincide. | Revisar canonical request y secreto. |
| `sso_expired` | `verifySsoPayload` | `exp` menor que tiempo actual. | Solicitar nuevo payload firmado. |
| `sso_ttl_too_long` | `verifySsoPayload` | `exp - now > 300`. | Restringir vida útil del payload SSO. |
| `sso_replay_detected` | `consumeSsoLogin` | Nonce ya adquirido. | Rechazar replay. |

Los errores de Strapi no se propagan directamente al cliente en los puntos analizados. Las llamadas a Strapi usan `.catch()` o devuelven estructuras controladas, por lo que el cliente recibe respuestas genéricas como `ok: false` o mensajes internos.

**Fuentes de sección**
- [portal-auth.ts:27-33](file://src/lib/portal-auth.ts#L27-L33)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)
- [portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [hmac.mjs:64-122](file://src/lib/hmac.mjs#L64-L122)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)

### Diferencias entre entorno local, staging y producción

| Aspecto | Local | Staging | Producción |
|---|---|---|---|
| `APP_URL` | Puede ser `http://localhost:...` | Debe apuntar a dominio de staging | Debe usar `https://` |
| Cookie `Secure` | Se omite si `APP_URL` no empieza con `https://` | Debe activarse | Debe activarse |
| `REDIS_URL` | Conexión a Redis local o contenedor | Conexión a Redis aislado | Conexión a Redis de producción |
| `REDIS_KEY_PREFIX` | Prefijo compartido o aislado | Prefijo aislado | Prefijo único por entorno |
| SMTP | Puede estar desconfigurado | Configurado para pruebas | Configurado para entrega real |
| `RESERVAS_API_URL` | Apunta a instancia local o de prueba | Apunta a staging | Apunta a producción |
| `RESERVAS_PUBLIC_URL` | URL pública de prueba | URL pública de staging | URL pública de producción |
| `SYNC_TOKEN` | Puede faltar | Necesario para sincronización | Obligatorio |
| `FORMACION_RESERVAS_SSO_SECRET` | Opcional | Necesario para SSO desde Reservas | Obligatorio |
| `FORMACION_IWAGRANJA_SSO_SECRET` | Opcional | Necesario para SSO desde IwaGranja | Obligatorio |

Cuando `APP_URL` no comienza con `https://`, la cookie no obtiene la bandera `Secure`. En producción, esto debe corregirse configurando `APP_URL` con HTTPS.

**Fuentes de sección**
- [portal-auth.ts:10-14](file://src/lib/portal-auth.ts#L10-L14)
- [portal-auth.ts:41-44](file://src/lib/portal-auth.ts#L41-L44)
- [redis.ts:3-4](file://src/lib/redis.ts#L3-L4)
- [reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [correo.ts:3-7](file://src/lib/correo.ts#L3-L7)

## Análisis de dependencias

```mermaid
graph LR
Login["login.astro"] --> PortalAuth["portal-auth.ts"]
Login --> ReservasSync["reservas-sync.ts"]
MagicRequest["magic-request.ts"] --> PortalAuth
MagicRequest --> Correo["correo.ts"]
MagicRequest --> Redis["redis.ts"]
MagicRequest --> Hmac["hmac.mjs"]
IrPortal["ir-portal.ts"] --> PortalAuth
IrPortal --> ReservasSync
Magic["magic.astro"] --> PortalAuth
Logout["logout.ts"] --> PortalAuth
PortalAuth --> Redis
PortalAuth --> Strapi["strapi.ts"]
PortalAuth --> Hmac
PortalAuth --> Notificar["notificar.ts"]
PortalAuth --> Grant["kh-grant-core.mjs"]
PortalAuth --> Aliados["kh-aliados-core.mjs"]
```

**Fuentes del diagrama**
- [login.astro:1-5](file://src/pages/auth/login.astro#L1-L5)
- [magic-request.ts:1-5](file://src/pages/api/auth/magic-request.ts#L1-L5)
- [ir-portal.ts:1-3](file://src/pages/api/auth/ir-portal.ts#L1-L3)
- [magic.astro:1-2](file://src/pages/auth/magic.astro#L1-L2)
- [logout.ts:1-6](file://src/pages/api/auth/logout.ts#L1-L6)
- [portal-auth.ts:1-9](file://src/lib/portal-auth.ts#L1-L9)

### Acoplamiento y cohesión

- `portal-auth.ts` es el módulo más acoplado. Depende de Redis, Strapi, HMAC, notificaciones, concesiones y aliados.
- `magic-request.ts` y `ir-portal.ts` son endpoints finitos y bien delimitados.
- `correo.ts` es independiente y degrade silenciosamente si SMTP no está configurado.
- `redis.ts` centraliza conexión, prefix y utilidades de caché.
- `reservas-sync.ts` encapsula construcción de URLs y sincronización con Reservas.

No se observan ciclos directos evidentes entre los archivos analizados. La dependencia principal fluye desde páginas y endpoints hacia `portal-auth.ts` y sus utilidades.

**Fuentes de sección**
- [portal-auth.ts:1-9](file://src/lib/portal-auth.ts#L1-L9)
- [magic-request.ts:1-5](file://src/pages/api/auth/magic-request.ts#L1-L5)
- [ir-portal.ts:1-3](file://src/pages/api/auth/ir-portal.ts#L1-L3)
- [correo.ts:1-7](file://src/lib/correo.ts#L1-L7)
- [redis.ts:1-8](file://src/lib/redis.ts#L1-L8)
- [reservas-sync.ts:1-12](file://src/lib/reservas-sync.ts#L1-L12)

## Consideraciones de rendimiento

- El límite de frecuencia en `/api/auth/magic-request` usa Redis con clave `frm:magic_rate:<email>` y TTL de 300 segundos. Limita a cinco intentos por ventana.
- El token mágico tiene TTL de 900 segundos.
- La sesión de estudiante tiene TTL de 604800 segundos.
- `getRedis()` usa `lazyConnect` y reintentos escalonados. Si falla tras varios intentos, marca `connectionFailed` y devuelve `null`.
- `consumeMagicLinkToken` prefiere `getdel` y cae a `get` más `del` si el cliente no lo soporta.
- Las llamadas a Strapi y Reservas tienen timeouts implícitos o explícitos según el contexto.
- El correo no bloquea la respuesta exitosa del magic link si falla.

Recomendaciones adicionales:

- Monitorear fallos de Redis, ya que la ausencia de Redis invalida magic link y sesiones.
- Medir latencia de `ensureClienteEnReservas`, que tiene timeout de 8000 ms.
- Evitar exponer mensajes internos de Strapi al cliente público.
- Usar `Cache-Control: no-store` en respuestas sensibles, como ya hacen los endpoints analizados.

[No se requieren fuentes porque esta sección ofrece orientación general basada en comportamientos ya documentados]

## Guía de solución de problemas

### Token expirado o ya usado

Síntoma: `magic.astro` redirige a `/auth/login?error=expired_or_used`.

Causas probables:

- El usuario tardó más de 15 minutos en hacer clic.
- El mismo token se consumió dos veces.
- Redis eliminó la clave por TTL o reinicio.

Acción:

- Pedir un nuevo magic link.
- Verificar logs de Redis.
- Confirmar que `consumeMagicLinkToken` usa eliminación atómica.

**Fuentes de sección**
- [magic.astro:7-10](file://src/pages/auth/magic.astro#L7-L10)
- [portal-auth.ts:190-210](file://src/lib/portal-auth.ts#L190-L210)

### Redis no disponible

Síntoma: `reason: redis_unavailable`.

Causas probables:

- `REDIS_URL` incorrecta.
- Redis caído.
- Prefijo de clave diferente entre servicios.

Acción:

- Verificar `REDIS_URL` y `REDIS_KEY_PREFIX`.
- Ejecutar `pingRedis` para diagnóstico.
- Confirmar que `getRedis()` no marca `connectionFailed`.

**Fuentes de sección**
- [portal-auth.ts:117-137](file://src/lib/portal-auth.ts#L117-L137)
- [portal-auth.ts:194-197](file://src/lib/portal-auth.ts#L194-L197)
- [redis.ts:10-34](file://src/lib/redis.ts#L10-L34)

### Correo no entregado

Síntoma: El usuario solicita magic link, pero no recibe correo.

Causas probables:

- SMTP no configurado.
- Credenciales incorrectas.
- Servidor de correo rechazó el mensaje.
- Límite de frecuencia alcanzado.

Acción:

- Verificar `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
- Confirmar que `sendMagicLinkEmail` devuelve `sent: false` con razón `smtp_unconfigured`.
- Recordar que `/api/auth/magic-request` puede devolver `ok: true` sin haber enviado correo tras superar el límite.

**Fuentes de sección**
- [correo.ts:3-19](file://src/lib/correo.ts#L3-L19)
- [correo.ts:29-61](file://src/lib/correo.ts#L29-L61)
- [magic-request.ts:23-44](file://src/pages/api/auth/magic-request.ts#L23-L44)

### Open redirect rechazado

Síntoma: El usuario envía `redirectTo=https://evil.com` o `redirectTo=//evil.com`.

Resultado: La ruta se reemplaza por `/mi-aprendizaje`.

Acción:

- No confiar en `redirectTo` del cliente.
- Usar siempre `sanitizeRedirectPath`.
- Registrar intentos sospechosos si se requiere auditoría.

**Fuentes de sección**
- [hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)
- [magic-request.ts:17](file://src/pages/api/auth/magic-request.ts#L17)
- [portal-auth.ts:158](file://src/lib/portal-auth.ts#L158)
- [portal-auth.ts:219](file://src/lib/portal-auth.ts#L219)

### Sesión caducada

Síntoma: El usuario accede a una ruta protegida y pierde la sesión.

Causas probables:

- TTL de siete días expirado.
- Redis reiniciado sin persistencia.
- Cookie borrada por navegador o política `SameSite`.
- `APP_URL` cambió y la cookie ya no se envía.

Acción:

- Revalidar `getPortalSession`.
- Verificar `Max-Age` y `Secure`.
- Forzar reintento desde `/auth/login`.

**Fuentes de sección**
- [portal-auth.ts:10-14](file://src/lib/portal-auth.ts#L10-L14)
- [portal-auth.ts:41-48](file://src/lib/portal-auth.ts#L41-L48)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)

### Errores de Strapi

Síntoma: Operaciones de estudiante fallan silenciosamente o devuelven error genérico.

Causas probables:

- Estrategia de `catch` oculta el error original.
- Filtro de email o identificador no coincide.
- Conflicto de identidad.

Acción:

- Revisar logs del servidor.
- Verificar content-type `estudiantes`.
- Validar `resolveIdentityCandidate`.
- No exponer mensajes internos de Strapi al cliente público.

**Fuentes de sección**
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [portal-auth.ts:213](file://src/lib/portal-auth.ts#L213)

### Diferencias entre entorno local, staging y producción

Problema común: la cookie no se envía en HTTPS o viceversa.

Acción:

- Configurar `APP_URL` con protocolo correcto.
- Verificar bandera `Secure`.
- Confirmar `RESERVAS_PUBLIC_URL` apunta al dominio correcto.
- Validar `SYNC_TOKEN` en staging y producción.

**Fuentes de sección**
- [portal-auth.ts:41-44](file://src/lib/portal-auth.ts#L41-L44)
- [reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)

## Conclusión

El acceso de estudiante se apoya en un flujo claro y separado del acceso de operador:

- `login.astro` es la puerta de entrada visible.
- `/api/auth/ir-portal` prepara al estudiante en Reservas y Strapi, pero no crea sesión.
- `/api/auth/magic-request` genera un enlace mágico con límite de frecuencia y correo opcional.
- `magic.astro` consume el token, crea sesión en Redis y establece la cookie `formacion_session`.
- `portal-auth.ts` centraliza sesión, identidad, tokens y protección.
- `logout.ts` revoca sesión y limpia cookie.
- `sanitizeRedirectPath` protege contra open redirect.
- Los errores de Redis, correo y Strapi se manejan con degradación controlada.

Para mantener seguridad, se recomienda:

- Forzar HTTPS en producción.
- Validar siempre `redirectTo`.
- Monitorear Redis y SMTP.
- No exponer mensajes internos de Strapi.
- Separar claramente sesiones de estudiante y operador.
- Documentar cambios en variables de entorno por entorno.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar archivos específicos]