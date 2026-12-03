# Identidad, sesión de operador y autenticación de estudiante

<cite>
**Archivos referenciados en este documento**
- [magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [ir-portal.ts](file://src/pages/api/auth/ir-portal.ts)
- [logout.ts](file://src/pages/api/auth/logout.ts)
- [login.ts](file://src/pages/api/operacion/login.ts)
- [logout.ts](file://src/pages/api/operacion/logout.ts)
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [magic.astro](file://src/pages/auth/magic.astro)
- [sso.astro](file://src/pages/auth/sso.astro)
- [hmac.test.mjs](file://tests/hmac.test.mjs)
- [portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con identidad](#estructura-del-proyecto-relacionada-con-identidad)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#análisis-detallado-por-endpoint)
6. [Sesión de operador](#sesión-de-operador)
7. [Sesión de estudiante](#sesión-de-studiante)
8. [Capas de autorización](#capas-de-autorización)
9. [Firma HMAC, skew temporal y sanitización](#firma-hmac-skew-temporal-y-sanitización)
10. [Análisis de dependencias](#análisis-de-dependencias)
11. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
12. [Guía de solución de problemas](#guía-de-solución-de-problemas)
13. [Recomendaciones de seguridad](#recomendaciones-de-seguridad)
14. [Conclusión](#conclusión)

## Introducción

Este documento describe las rutas API relacionadas con identidad, sesiones y autenticación del BFF Astro 7 que sirve el portal `formacion.iwage.co`. El sistema tiene dos planos de identidad claramente separados:

- **Plano de estudiante**: acceso al portal de aprendizaje mediante correo electrónico, enlace mágico o inicio de sesión único firmado con HMAC.
- **Plano de operador**: acceso al panel de operación mediante usuario, contraseña verificada con bcrypt y sesión almacenada en Redis bajo la cookie `formacion_op_session`.

El código no debe interpretarse como un único servicio monolítico. El BFF es una capa de adaptación sobre Strapi 5 y otros servicios externos; además, los archivos privados de evidencias y recursos no tienen URLs públicas directas y solo se exponen mediante endpoints controlados por ACL.

## Estructura del proyecto relacionada con identidad

La autenticación está distribuida entre tres capas:

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Rutas API de estudiante | `src/pages/api/auth/*` | Solicitar enlaces mágicos, redirigir a reservas y cerrar sesión de estudiante |
| Rutas API de operador | `src/pages/api/operacion/*` | Iniciar y cerrar sesión operativa |
| Páginas de autenticación | `src/pages/auth/*` | Consumir magic link y SSO, establecer cookies |
| Librerías de identidad | `src/lib/auth.ts`, `src/lib/portal-auth.ts` | Sesiones, tokens, upsert de estudiante, firma HMAC |
| Autorización | `src/lib/operacion-recursos-auth.ts` | Validar rol de operador y alcance editorial |
| Utilidades criptográficas | `src/lib/hmac.mjs` | Firma canónica, firma SSO, verificación de tiempo y sanitización |

```mermaid
graph TB
Cliente["Cliente o aplicación externa"] --> ApiEstudiante["API de estudiante<br/>/api/auth/*"]
Cliente --> ApiOperador["API de operador<br/>/api/operacion/*"]
ApiEstudiante --> PortalAuth["portal-auth.ts"]
ApiOperador --> AuthLib["auth.ts"]
PortalAuth --> Hmac["hmac.mjs"]
PortalAuth --> Redis["Redis"]
AuthLib --> Redis
PortalAuth --> Strapi["Strapi estudiantes"]
AuthLib --> Governance["kh-governance-core.mjs"]
PortalAuth --> Reservas["Servicio de reservas"]
```

**Diagrama fuentes**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)

## Componentes principales

### magic-request.ts

Es el punto de entrada para solicitar un enlace mágico sin contraseña. Recibe un JSON con `email` y opcionalmente `redirectTo`, valida el correo, aplica un límite de tasa por correo usando Redis, genera un token mágico, envía el correo y devuelve un mensaje informativo.

| Aspecto | Detalle |
|---|---|
| Método HTTP | POST |
| Ruta | `/api/auth/magic-request` |
| Cabecera requerida | `Content-Type: application/json` |
| Cuerpo esperado | `{ email: string }`, `redirectTo?: string` |
| Respuesta exitosa | `{ ok: true, message: string }` |
| Código 400 | Correo inválido |
| Código 500 | Error interno al procesar la solicitud |
| Autenticación | No requiere sesión previa |

El correo se normaliza a minúsculas y se trima antes de validarse. Si Redis está disponible, la clave `frm:magic_rate:${email}` cuenta las solicitudes cada 300 segundos y permite hasta cinco intentos visibles. Después del límite, la respuesta sigue siendo exitosa pero no revela si el correo existe.

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)

### ir-portal.ts

Redirige al flujo de reservas según si el cliente ya tiene cuenta. Crea o actualiza el estudiante en Strapi y responde con las URL de login o registro.

| Aspecto | Detalle |
|---|---|
| Método HTTP | POST |
| Ruta | `/api/auth/ir-portal` |
| Cuerpo esperado | `{ email: string, nombre?: string }` |
| Respuesta exitosa | `{ ok: true, hasPortalAccount: boolean, clienteCreated: boolean, targetUrl: string, loginUrl: string, registroUrl: string }` |
| Código 400 | JSON inválido o correo inválido |
| Autenticación | No requiere sesión previa |

Si `nombre` tiene menos de dos caracteres, el extremo deriva un nombre a partir del correo. La respuesta indica cuál de las URL debe usarse según `hasPortalAccount`.

**Fuentes de sección**
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)

### logout.ts (estudiante)

Cierra la sesión de estudiante eliminando la sesión de Redis y devolviendo una cookie expirada.

| Aspecto | Detalle |
|---|---|
| Método HTTP | POST |
| Ruta | `/api/auth/logout` |
| Autenticación | Requiere cookie `formacion_session` |
| Respuesta exitosa | `{ ok: true }` |
| Cookie afectada | `formacion_session` |

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)

### operacion/login.ts

Inicia la sesión de operador. Valida usuario y contraseña, verifica credenciales contra operadores configurados o variables de entorno, crea la sesión en Redis y establece la cookie `formacion_op_session`.

| Aspecto | Detalle |
|---|---|
| Método HTTP | POST |
| Ruta | `/api/operacion/login` |
| Cuerpo esperado | `{ user: string, pass: string }` |
| Respuesta exitosa | `{ ok: true, role: string }` |
| Código 400 | Faltan usuario o contraseña |
| Código 401 | Credenciales inválidas |
| Código 500 | Error validando sesión operativa |
| Autenticación | No requiere sesión previa |

**Fuentes de sección**
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [auth.ts:104-144](file://src/lib/auth.ts#L104-L144)

### operacion/logout.ts

Cierra la sesión de operador destruyendo la sesión de Redis y limpiando la cookie `formacion_op_session`.

| Aspecto | Detalle |
|---|---|
| Método HTTP | POST |
| Ruta | `/api/operacion/logout` |
| Autenticación | Requiere cookie `formacion_op_session` |
| Respuesta exitosa | `{ ok: true }` |
| Cookie afectada | `formacion_op_session` |

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [auth.ts:187-208](file://src/lib/auth.ts#L187-L208)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant ApiMagic as "POST /api/auth/magic-request"
participant PortalAuth as "portal-auth.ts"
participant Redis as "Redis"
participant Correo as "Envío de correo"
Navegador->>ApiMagic : "{ email, redirectTo }"
ApiMagic->>ApiMagic : "Validar correo y limitar tasa"
ApiMagic->>PortalAuth : "createMagicLinkToken()"
PortalAuth->>Redis : "Almacenar token mágico con TTL"
PortalAuth-->>ApiMagic : "{ magicUrl }"
ApiMagic->>Correo : "Enviar enlace"
ApiMagic-->>Navegador : "{ ok : true, message }"
```

**Diagrama fuentes**
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)

```mermaid
sequenceDiagram
participant Operador as "Panel de operación"
participant Login as "POST /api/operacion/login"
participant AuthLib as "auth.ts"
participant Redis as "Redis"
Operador->>Login : "{ user, pass }"
Login->>AuthLib : "verifyOperatorCredentials(user, pass)"
AuthLib->>AuthLib : "Comparar con bcrypt o texto plano"
AuthLib->>Redis : "Crear sesión admin_session"
AuthLib-->>Login : "Token de sesión"
Login-->>Operador : "{ ok : true, role }"
Login-->>Operador : "Set-Cookie formacion_op_session"
```

**Diagrama fuentes**
- [login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [auth.ts:104-144](file://src/lib/auth.ts#L104-L144)

## Análisis detallado por endpoint

### Endpoint: POST /api/auth/magic-request

**Propósito.** Permitir que un estudiante inicie sesión sin contraseña mediante un enlace enviado por correo.

**Parámetros del cuerpo.**

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `email` | `string` | Sí | Se trim y convierte a minúsculas. Debe coincidir con un patrón básico de correo. |
| `redirectTo` | `string` | No | Se sanitiza con `sanitizeRedirectPath`. El valor por defecto es `/mi-aprendizaje`. |

**Respuestas exitosas.**

| Estado | Cuerpo | Significado |
|---|---|---|
| 200 | `{ ok: true, message: string }` | El correo fue aceptado y se intentó enviar el enlace. |
| 200 | `{ ok: true, message: string }` tras límite de tasa | El correo puede ser válido, pero la solicitud fue limitada por Redis. |

**Códigos de error habituales.**

| Estado | Cuerpo | Causa |
|---|---|---|
| 400 | `{ ok: false, error: 'Ingresa un correo electrónico válido.' }` | Falta correo o no coincide con el patrón esperado. |
| 500 | `{ ok: false, error: 'No se pudo procesar la solicitud.' }` | Excepción interna. |

**Flujo de procesamiento.**

```mermaid
flowchart TD
Inicio["Entrada POST /api/auth/magic-request"] --> Leer["Leer JSON"]
Leer --> Normalizar["Normalizar email y sanitize redirectTo"]
Normalizar --> Validar{"Correo válido?"}
Validar --> |No| Error400["Devolver 400 con error de correo"]
Validar --> |Sí| RedisTasa["Incrementar frm:magic_rate:email"]
RedisTasa --> Limite{"Más de 5 intentos en 300 s?"}
Limite --> |Sí| RespuestaLimitada["Devolver mensaje genérico exitoso"]
Limite --> |No| Token["Crear token mágico en Redis"]
Token --> Enviar["Enviar correo"]
Enviar --> RespuestaOk["Devolver 200 con mensaje informativo"]
```

**Diagrama fuentes**
- [magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)

**Ejemplo real de solicitud.**

```http
POST /api/auth/magic-request
Content-Type: application/json

{
  "email": "alumno@ejemplo.co",
  "redirectTo": "/mi-aprendizaje"
}
```

**Ejemplo real de respuesta exitosa.**

```json
{
  "ok": true,
  "message": "Te enviamos un enlace directo sin contraseña a tu correo. Revisa tu bandeja de entrada."
}
```

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)

### Endpoint: POST /api/auth/ir-portal

**Propósito.** Preparar la redirección al portal de reservas y crear o actualizar el estudiante localmente.

**Parámetros del cuerpo.**

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `email` | `string` | Sí | Se trim y convierte a minúsculas. Debe coincidir con el patrón de correo. |
| `nombre` | `string` | No | Si tiene menos de dos caracteres, se deriva del correo. |

**Respuestas exitosas.**

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica éxito del proceso. |
| `hasPortalAccount` | `boolean` | Indica si el cliente ya tiene cuenta en reservas. |
| `clienteCreated` | `boolean` | Indica si se creó un nuevo cliente en reservas. |
| `targetUrl` | `string` | URL recomendada: login o registro. |
| `loginUrl` | `string` | URL de inicio de sesión en reservas. |
| `registroUrl` | `string` | URL de registro en reservas. |

**Códigos de error habituales.**

| Estado | Cuerpo | Causa |
|---|---|---|
| 400 | `{ ok: false, error: 'JSON inválido' }` | El cuerpo no es JSON válido. |
| 400 | `{ ok: false, error: 'Ingresa un correo electrónico válido.' }` | Correo inválido. |

**Ejemplo real de solicitud.**

```http
POST /api/auth/ir-portal
Content-Type: application/json

{
  "email": "cliente@ejemplo.co",
  "nombre": "Ana"
}
```

**Ejemplo real de respuesta exitosa.**

```json
{
  "ok": true,
  "hasPortalAccount": false,
  "clienteCreated": true,
  "targetUrl": "https://reservas.ejemplo.co/registro?email=cliente%40ejemplo.co&nombre=Ana&volver=%2Fmi-cuenta%2Faprendizaje",
  "loginUrl": "https://reservas.ejemplo.co/login?email=cliente%40ejemplo.co",
  "registroUrl": "https://reservas.ejemplo.co/registro?email=cliente%40ejemplo.co&nombre=Ana&volver=%2Fmi-cuenta%2Faprendizaje"
}
```

**Fuentes de sección**
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)

### Endpoint: POST /api/auth/logout

**Propósito.** Invalidar la sesión de estudiante y limpiar su cookie.

**Autenticación.** Requiere la cookie `formacion_session`.

**Respuesta exitosa.**

```json
{
  "ok": true
}
```

**Comportamiento adicional.** La cookie se borra estableciendo `Max-Age=0` y manteniendo `HttpOnly` y `SameSite=Lax`.

**Ejemplo real de solicitud.**

```http
POST /api/auth/logout
Cookie: formacion_session=<token>
```

**Ejemplo real de respuesta.**

```json
{
  "ok": true
}
```

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)

### Endpoint: POST /api/operacion/login

**Propósito.** Autenticar a un operador y devolver su rol junto con la cookie operativa.

**Parámetros del cuerpo.**

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `user` | `string` | Sí | Se trim. Debe coincidir con un operador configurado. |
| `pass` | `string` | Sí | Contraseña en texto plano enviada por la ruta. La comparación segura ocurre en `auth.ts`. |

**Respuestas exitosas.**

| Estado | Cuerpo | Descripción |
|---|---|---|
| 200 | `{ ok: true, role: string }` | Operador autenticado. |
| 200 | — | Se establece `Set-Cookie: formacion_op_session=<token>` |

**Códigos de error habituales.**

| Estado | Cuerpo | Causa |
|---|---|---|
| 400 | `{ ok: false, error: 'Usuario y contraseña requeridos.' }` | Falta `user` o `pass`. |
| 401 | `{ ok: false, error: 'Credenciales inválidas.' }` | Usuario no encontrado o contraseña incorrecta. |
| 500 | `{ ok: false, error: 'Error validando sesión operativa.' }` | Excepción interna. |

**Ejemplo real de solicitud.**

```http
POST /api/operacion/login
Content-Type: application/json

{
  "user": "admin",
  "pass": "<contraseña>"
}
```

**Ejemplo real de respuesta exitosa.**

```json
{
  "ok": true,
  "role": "superadmin"
}
```

**Fuentes de sección**
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [auth.ts:104-144](file://src/lib/auth.ts#L104-L144)

### Endpoint: POST /api/operacion/logout

**Propósito.** Invalidar la sesión de operador y limpiar su cookie.

**Autenticación.** Requiere la cookie `formacion_op_session`.

**Respuesta exitosa.**

```json
{
  "ok": true
}
```

**Comportamiento adicional.** La sesión se elimina de Redis y la cookie `formacion_op_session` se limpia con `Max-Age=0`.

**Ejemplo real de solicitud.**

```http
POST /api/operacion/logout
Cookie: formacion_op_session=<token>
```

**Ejemplo real de respuesta.**

```json
{
  "ok": true
}
```

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [auth.ts:187-208](file://src/lib/auth.ts#L187-L208)

## Sesión de operador

La sesión de operador se basa en:

- Usuario y contraseña configurados mediante `OPERADORES_JSON_B64`, `OPERADORES_JSON` o variables de entorno de administrador.
- Verificación con `bcrypt` cuando existe `passwordHash`, o comparación directa cuando existe `passwordPlain`.
- Almacenamiento de sesión en Redis bajo la clave `admin_session:<token>`.
- Cookie `formacion_op_session` con `HttpOnly`, `SameSite=Lax`, `Path=/` y duración de 24 horas.
- Roles base `superadmin`, `revisor` u `operador`.
- Roles editoriales derivados de `kh-governance-core.mjs`.

```mermaid
classDiagram
class OperatorSession {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class AuthLibrary {
+verifyOperatorCredentials(user, pass) OperatorSession
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+destroyAdminSession(token) void
+adminSessionCookie(token) string
+clearAdminCookie() string
}
class Redis {
+set(key, value, EX, ttl) Promise
+get(key) Promise
+del(key) Promise
}
AuthLibrary --> OperatorSession : "devuelve"
AuthLibrary --> Redis : "almacena admin_session"
```

**Diagrama fuentes**
- [auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [auth.ts:104-208](file://src/lib/auth.ts#L104-L208)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Sesión de estudiante

La sesión de estudiante se gestiona en `portal-auth.ts` y se apoya en:

- Tokens aleatorios generados con `nanoid(48)`.
- Redis bajo la clave `session:<token>`.
- Cookie `formacion_session` configurable mediante `PORTAL_COOKIE_NAME`.
- Duración de siete días para la sesión activa.
- Enlace mágico con TTL de 900 segundos y uso único.
- SSO HMAC firmado con `hmac.mjs`, nonce anti-replay y sanitización de redirección.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant MagicPage as "GET /auth/magic"
participant PortalAuth as "portal-auth.ts"
participant Redis as "Redis"
participant Strapi as "Strapi estudiantes"
Estudiante->>MagicPage : "?token=<token>"
MagicPage->>PortalAuth : "consumeMagicLinkToken(token)"
PortalAuth->>Redis : "Obtener y eliminar magic : <token>"
PortalAuth->>Strapi : "upsertEstudiante(email, nombre)"
Strapi-->>PortalAuth : "Documento estudiante"
PortalAuth->>Redis : "Crear session : <token>"
PortalAuth-->>MagicPage : "{ sessionToken, redirectTo }"
MagicPage-->>Estudiante : "302 con Set-Cookie formacion_session"
```

**Diagrama fuentes**
- [magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)

**Fuentes de sección**
- [portal-auth.ts:10-48](file://src/lib/portal-auth.ts#L10-L48)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)

## Capas de autorización

### portal-auth.ts

Esta librería centraliza la identidad de estudiante:

- Extracción del token desde la cabecera `cookie`.
- Creación y borrado de sesión de estudiante.
- Upsert de estudiante con resolución de identidad por `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y correo.
- Generación y consumo de magic link.
- Consumo de SSO firmado con HMAC.
- Autoconcesión controlada desde IwaGranja.
- Redirección segura mediante `sanitizeRedirectPath`.

```mermaid
flowchart TD
Entrada["consumeSsoLogin(input)"] --> Secret["Resolver secret por source"]
Secret --> Verificar["verifySsoPayload(secret, payload, signature)"]
Verificar --> Ok{"Firma válida?"}
Ok --> |No| Rechazar["Devolver reason SSO"]
Ok --> |Sí| Nonce["Verificar nonce único en Redis"]
Nonce --> Upsert["upsertEstudiante(...)"]
Upsert --> Redirect["sanitizeRedirectPath(...)"]
Redirect --> Sesión["createPortalSession(...)"]
Sesión --> Result["Devolver sessionToken, opSessionToken, redirectTo"]
```

**Diagrama fuentes**
- [portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)

**Fuentes de sección**
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

### operacion-recursos-auth.ts

Esta capa protege los recursos operativos:

- `requireOperator(request)` extrae y valida la sesión de operador.
- `assertOperatorBrandScope(session, recursoOrBrand)` rechaza accesos fuera de la marca permitida.
- `assertOperatorCapability(session, recursoOrBrand, capability)` valida el rol editorial derivado de `kh-governance-core.mjs`.

```mermaid
flowchart TD
Request["Request operativo"] --> Require["requireOperator()"]
Require --> Session{"Sesión válida?"}
Session --> |No| Unauthorized["401 Unauthorized"]
Session --> |Sí| Brand["assertOperatorBrandScope()"]
Brand --> Scope{"Marca permitida?"}
Scope --> |No| ForbiddenBrand["403 operator_brand_forbidden"]
Scope --> |Sí| Capability["assertOperatorCapability()"]
Capability --> Allowed{"Capacidad editorial permitida?"}
Allowed --> |No| ForbiddenRole["403 editorial_role_forbidden"]
Allowed --> |Sí| Acceso["Proceder con recurso"]
```

**Diagrama fuentes**
- [operacion-recursos-auth.ts:15-59](file://src/lib/operacion-recursos-auth.ts#L15-L59)

**Fuentes de sección**
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

## Firma HMAC, skew temporal y sanitización

La firma HMAC se implementa en `hmac.mjs` y cubre dos casos:

1. **Petición canónica**: método, ruta, consulta, cuerpo y timestamp firmados con SHA-256.
2. **SSO firmado**: carga útil codificada en base64url y firma compartida por secreto.

El skew temporal máximo por defecto es de 300 segundos. El SSO añade:

- Límite de `exp` superior a 300 segundos.
- Validación estricta de `email`, `nonce`, `source` y campos opcionales.
- Sanitización de `redirectTo`.
- Prevención de replay mediante nonce único en Redis.

```mermaid
flowchart TD
Payload["Payload SSO"] --> Base64["Base64url(payload)"]
Base64 --> Firma["HMAC-SHA256(secret, base64url)"]
Firma --> Envio["source, payload, sig"]
Envio --> Verificar["verifySsoPayload()"]
Verificar --> Tiempo{"exp dentro de ventana?"}
Tiempo --> |No| Rechazo["sso_expired o sso_ttl_too_long"]
Tiempo --> |Sí| Reclamaciones["Extraer y sanitizar reclamaciones"]
Reclamaciones --> Nonce["Nonce único en Redis"]
Nonce --> Aceptado["ok: true, claims"]
```

**Diagrama fuentes**
- [hmac.mjs:58-122](file://src/lib/hmac.mjs#L58-L122)
- [portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Análisis de dependencias

```mermaid
graph LR
MagicRequest["magic-request.ts"] --> PortalAuth["portal-auth.ts"]
IrPortal["ir-portal.ts"] --> PortalAuth
LogoutEstudiante["auth/logout.ts"] --> PortalAuth
MagicAstro["auth/magic.astro"] --> PortalAuth
SsoAstro["auth/sso.astro"] --> PortalAuth
PortalAuth --> Hmac["hmac.mjs"]
PortalAuth --> Redis["redis.ts"]
PortalAuth --> Strapi["strapi.ts"]
PortalAuth --> Reservas["reservas-sync.ts"]
LoginOperador["operacion/login.ts"] --> AuthLib["auth.ts"]
LogoutOperador["operacion/logout.ts"] --> AuthLib
AuthLib --> Governance["kh-governance-core.mjs"]
AuthLib --> Redis
RecursosAuth["operacion-recursos-auth.ts"] --> AuthLib
RecursosAuth --> Governance
```

**Diagrama fuentes**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

## Consideraciones de rendimiento

- Las sesiones de estudiante y operador se almacenan en Redis, lo que evita lecturas repetitivas a Strapi durante la validación de sesión.
- El magic link usa `getdel` cuando está disponible para garantizar uso único sin necesidad de una transacción compleja.
- El límite de tasa de magic link usa una única clave por correo con TTL de 300 segundos.
- El nonce SSO usa `NX` para adquirir un único intento por nonce en 120 segundos.
- Las respuestas incluyen `Cache-Control: no-store` para evitar caché de respuestas sensibles.
- El upsert de estudiante hace consultas paralelas por múltiples identificadores y resuelve conflictos antes de escribir.

[No se añaden fuentes específicas porque esta sección resume comportamientos generales ya documentados en las secciones anteriores.]

## Guía de solución de problemas

### Credenciales de operador inválidas

**Síntoma.** El endpoint `/api/operacion/login` devuelve `401` con `Credenciales inválidas.`.

**Causas probables.**

- El usuario no está presente en `OPERADORES_JSON_B64`, `OPERADORES_JSON` ni en la configuración de administrador.
- El hash bcrypt no coincide.
- La contraseña en texto plano no coincide.
- El rol base no es uno de `superadmin`, `revisor` u `operador`.

**Acción recomendada.** Verificar `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS` y `ADMIN_PROGRAMAS`.

**Fuentes de sección**
- [login.ts:15-33](file://src/pages/api/operacion/login.ts#L15-L33)
- [auth.ts:45-124](file://src/lib/auth.ts#L45-L124)

### Token mágico expirado o ya usado

**Síntoma.** La página `/auth/magic?token=...` redirige a `/auth/login?error=expired_or_used`.

**Causas probables.**

- El token superó los 900 segundos.
- El token ya fue consumido.
- Redis no estaba disponible al intentar consumir el token.

**Acción recomendada.** Solicitar un nuevo magic link. No reutilizar el mismo token.

**Fuentes de sección**
- [magic.astro:4-19](file://src/pages/auth/magic.astro#L4-L19)
- [portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)

### Firma HMAC rechazada

**Síntoma.** El SSO devuelve `invalid_signature`, `signature_mismatch`, `missing_credentials` o `timestamp_expired`.

**Causas probables.**

- El secreto de firma no coincide entre emisor y receptor.
- El encabezado de timestamp está fuera de ±300 segundos.
- El cuerpo canónico cambió después de firmar.
- El método o la ruta cambiaron.
- El payload SSO expiró o excede 300 segundos de vida máxima.

**Acción recomendada.** Comparar secretos por `FORMACION_RESERVAS_SSO_SECRET` o `FORMACION_IWAGRANJA_SSO_SECRET`, sincronizar relojes y verificar el canonical request completo.

**Fuentes de sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [hmac.mjs:64-122](file://src/lib/hmac.mjs#L64-L122)
- [portal-auth.ts:223-248](file://src/lib/portal-auth.ts#L223-L248)

### Nonce inválido o replay detectado

**Síntoma.** El SSO devuelve `invalid_claims` o `sso_replay_detected`.

**Causas probables.**

- El campo `nonce` falta, es menor de ocho caracteres o no es cadena.
- El mismo nonce se reutilizó dentro de 120 segundos.
- El correo no contiene `@` o no es cadena.

**Acción recomendada.** Generar un nonce único por intento y respetar la ventana de tiempo.

**Fuentes de sección**
- [hmac.mjs:98-102](file://src/lib/hmac.mjs#L98-L102)
- [portal-auth.ts:250-259](file://src/lib/portal-auth.ts#L250-L259)

### Redirección insegura rechazada

**Síntoma.** `redirectTo` vuelve a `/mi-aprendizaje` aunque se envió otra ruta.

**Causas probables.**

- La ruta no comienza con `/`.
- La ruta comienza con `//`.
- La ruta contiene `\`.
- La ruta era una URL absoluta como `https://evil.com`.

**Acción recomendada.** Usar rutas relativas válidas y confiar en `sanitizeRedirectPath`.

**Fuentes de sección**
- [hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)
- [portal-auth.ts:158-167](file://src/lib/portal-auth.ts#L158-L167)
- [portal-auth.ts:212-220](file://src/lib/portal-auth.ts#L212-L220)

## Recomendaciones de seguridad

1. **No exponer secretos en logs ni respuestas.** Los secretos deben estar únicamente en variables de entorno como `ADMIN_PASS_HASH`, `OPERADORES_JSON_B64`, `FORMACION_RESERVAS_SSO_SECRET` y `FORMACION_IWAGRANJA_SSO_SECRET`.
2. **Preferir bcrypt.** Cuando sea posible, usar `passwordHash` en lugar de `passwordPlain`.
3. **Mantener cookies seguras.** Las cookies `formacion_op_session` y `formacion_session` usan `HttpOnly`, `SameSite=Lax` y `Secure` cuando `APP_URL` comienza con `https://`.
4. **No confiar en la dirección de redirección.** Siempre pasar `redirectTo` por `sanitizeRedirectPath`.
5. **Usar ventanas temporales estrechas.** Mantener el skew en ±300 segundos y evitar payloads SSO con `exp` mayor a 300 segundos.
6. **Evitar reutilización de nonces.** Cada intento SSO debe tener un nonce único protegido por Redis.
7. **No exponer contenido privado directamente.** Las evidencias y recursos viven en `strapi/private-files/` y solo deben accederse mediante endpoints controlados por ACL.
8. **Separar planos de identidad.** Nunca mezclar la cookie `formacion_op_session` con la sesión de estudiante.
9. **Limitar tasas de magic link.** El límite de cinco intentos por correo en 300 segundos reduce ataques de enumeración.
10. **Validar roles editoriales con gobernanza.** Las capacidades operativas deben validarse con `kh-governance-core.mjs` y no solo con el rol base.

[No se añaden fuentes específicas porque esta sección resume buenas prácticas derivadas de la implementación ya documentada.]

## Conclusión

Las rutas de identidad están diseñadas con dos planos claros:

- El plano de estudiante usa correo, magic link y SSO firmado con HMAC, almacenamiento de sesión en Redis, cookie `formacion_session` y sanitización de redirección.
- El plano de operador usa bcrypt, Redis, cookie `formacion_op_session`, roles base `superadmin/revisor/operador` y roles editoriales derivados de `kh-governance-core.mjs`.

Los puntos críticos son la firma HMAC con skew temporal, la prevención de replay mediante nonce, la protección de magic links de un solo uso, la validación estricta de redirección y la separación explícita entre autorización de operador y autorización de estudiante. Las pruebas existentes cubren firma canónica, firma SSO, rechazo de replay y uso único del magic link, lo que confirma que estos controles son parte del contrato funcional del sistema.