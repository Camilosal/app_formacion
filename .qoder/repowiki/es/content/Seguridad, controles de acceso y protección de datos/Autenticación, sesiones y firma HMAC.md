# Autenticación, sesiones y firma HMAC

<cite>
**Archivos referenciados en este documento**
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/pages/api/auth/magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [src/pages/api/auth/ir-portal.ts](file://src/pages/api/auth/ir-portal.ts)
- [src/pages/api/auth/logout.ts](file://src/pages/api/auth/logout.ts)
- [src/pages/auth/login.astro](file://src/pages/auth/login.astro)
- [src/pages/auth/magic.astro](file://src/pages/auth/magic.astro)
- [src/pages/auth/sso.astro](file://src/pages/auth/sso.astro)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
- [tests/portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
- [nginx/security-headers.conf](file://nginx/security-headers.conf)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la identidad](#estructura-del-proyecto-relacionada-con-la-identidad)
3. [Planos de identidad separados](#planos-de-identidad-separados)
4. [Sesión de operador: bcrypt, Redis y roles editoriales](#sesion-de-operador-bcrypt-redis-y-roles-editoriales)
5. [Acceso de estudiante: login, magic link y SSO](#acceso-de-estudiante-login-magic-link-y-sso)
6. [Flujo completo de las rutas de autenticación](#flujo-completo-de-las-rutas-de-autenticacion)
7. [Firma canónica HMAC](#firma-canonica-hmac)
8. [Diagrama de arquitectura de identidad](#diagrama-de-arquitectura-de-identidad)
9. [Análisis de dependencias](#analisis-de-dependencias)
10. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
11. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
12. [Conclusión](#conclusion)

## Introducción

Este documento describe cómo el BFF Astro 7 gestiona dos planos de identidad independientes:

- El plano de **operador**, usado por el panel de operación, con credenciales basadas en `bcrypt`, sesión almacenada en Redis bajo la cookie `formacion_op_session`, roles base `superadmin`, `revisor` y `operador`, y roles editoriales derivados de `kh-governance-core.mjs`.
- El plano de **estudiante**, gestionado desde `src/pages/auth`, con acceso mediante formulario de correo, enlace mágico y SSO firmado con HMAC entre servicios como Reservas e IwaGranja.

La integración entre servicios se protege con una firma canónica implementada en `src/lib/hmac.mjs`. Las variables de entorno que participan son nombres como `REDIS_URL`, `REDIS_KEY_PREFIX`, `ADMIN_COOKIE_NAME`, `PORTAL_COOKIE_NAME`, `APP_URL`, `FORMACION_RESERVAS_SSO_SECRET`, `FORMACION_IWAGRANJA_SSO_SECRET`, `OPERADORES_JSON_B64`, `OPERADORES_JSON`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`, `IWAGRANJA_INCLUDED_SLUGS` y `STRAPI_URL`. No se incluyen valores secretos ni claves reales.

El sistema no debe entenderse como un único servicio monolítico: es un BFF Astro detrás de nginx, junto a un Strapi 5 sobre PostgreSQL, según la convención declarada del proyecto.

## Estructura del proyecto relacionada con la identidad

Los archivos relevantes para este documento están organizados por capa:

| Capa | Responsabilidad principal | Archivos clave |
|---|---|---|
| Firma y seguridad | Firma canónica, verificación HMAC, sanitización de redirección y validación SSO | `src/lib/hmac.mjs` |
| Operador | Credenciales, sesión de operador, cookie `formacion_op_session` y roles editoriales | `src/lib/auth.ts`, `src/lib/kh-governance-core.mjs` |
| Estudiante | Sesión de estudiante, enlace mágico, SSO y resolución de identidad | `src/lib/portal-auth.ts` |
| Almacenamiento temporal | Cliente Redis con prefijo de clave y degradación silenciosa | `src/lib/redis.ts` |
| Rutas API de autenticación | Magic request, entrada al portal de usuario y cierre de sesión | `src/pages/api/auth/magic-request.ts`, `src/pages/api/auth/ir-portal.ts`, `src/pages/api/auth/logout.ts` |
| Páginas de autenticación | Login, magic link y SSO | `src/pages/auth/login.astro`, `src/pages/auth/magic.astro`, `src/pages/auth/sso.astro` |
| Pruebas | Comportamiento esperado de HMAC, magic link y SSO anti-replay | `tests/hmac.test.mjs`, `tests/portal-auth.test.mjs` |
| Cabeceras de servidor | Protección perimetral aplicada por nginx | `nginx/security-headers.conf` |

```mermaid
graph TB
Nginx["Nginx<br/>cabeceras de seguridad"] --> Bff["BFF Astro 7"]
Bff --> AuthApi["API de autenticación"]
Bff --> MagicPage["Página mágica"]
Bff --> SsoPage["Página SSO"]
AuthApi --> PortalAuth["Portal auth"]
AuthApi --> Hmac["HMAC canónico"]
PortalAuth --> Redis["Redis"]
PortalAuth --> Strapi["Strapi estudiantes"]
PortalAuth --> Reservas["Reservas"]
PortalAuth --> Iwagranja["IwaGranja"]
OperatorAuth["Autenticación de operador"] --> Redis
OperatorAuth --> Governance["Gobernanza editorial"]
```

**Fuentes del diagrama**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

## Planos de identidad separados

El sistema mantiene dos identidades que no deben mezclarse:

| Aspecto | Operador | Estudiante |
|---|---|---|
| Origen | Panel de operación y SSO aliado desde Reservas | Formulario de correo, enlace mágico y SSO firmado |
| Identificador principal | Usuario de operador | Correo electrónico y documento de estudiante en Strapi |
| Sesión | `formacion_op_session` | `formacion_session` |
| Almacenamiento | Redis con prefijo `frm:` | Redis con prefijo `frm:` |
| Roles base | `superadmin`, `revisor`, `operador` | Ninguno; los permisos provienen de concesiones y entitlements |
| Roles editoriales | Derivados de `kh-governance-core.mjs` | No aplica directamente |
| Expiración típica | 24 horas | 7 días |
| Enlace mágico | No aplica | Sí |
| SSO | Solo cuando un aliado accede a `/operacion` | Sí, desde Reservas e IwaGranja |

Esta separación evita que un token de estudiante otorgue acceso administrativo y que un token de operador se use como identidad de aprendizaje.

**Fuentes de sección**
- [src/lib/auth.ts:6-20](file://src/lib/auth.ts#L6-L20)
- [src/lib/auth.ts:130-209](file://src/lib/auth.ts#L130-L209)
- [src/lib/portal-auth.ts:10-48](file://src/lib/portal-auth.ts#L10-L48)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/kh-governance-core.mjs:16-41](file://src/lib/kh-governance-core.mjs#L16-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

## Sesión de operador: bcrypt, Redis y roles editoriales

### Modelo de sesión

La sesión de operador contiene:

- `username`: nombre de usuario.
- `role`: rol base `superadmin`, `revisor` u `operador`.
- `editorialRoles`: lista derivada de `normalizeEditorialRoles`.
- `marcas`: marcas autorizadas.
- `programas`: programas autorizados.
- `canReviewEvidencias`: permiso explícito para revisión de evidencias.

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
class AuthModule {
+verifyOperatorCredentials(user, pass) OperatorSession
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+validateAdminSession(token) boolean
+destroyAdminSession(token) void
+getAdminSessionToken(cookieHeader) string
+adminSessionCookie(token) string
+clearAdminCookie() string
}
class GovernanceCore {
+normalizeEditorialRoles(input) string[]
+deriveBaseRoleFromEditorialRoles(editorialRoles, currentBaseRole) string
}
class RedisClient {
+getRedis() Redis
+cacheSet(key, value, ttlSeconds) void
+cacheGet(key) any
}
AuthModule --> OperatorSession : "crea y valida"
AuthModule --> RedisClient : "almacena sesión"
AuthModule --> GovernanceCore : "deriva roles editoriales"
```

**Fuentes del diagrama**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:104-209](file://src/lib/auth.ts#L104-L209)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/redis.ts:10-84](file://src/lib/redis.ts#L10-L84)

### Validación de credenciales

Las credenciales pueden provenir de:

1. Un hash `bcrypt` almacenado en `passwordHash`.
2. Una contraseña en texto plano solo si no existe `passwordHash`.
3. El usuario administrador definido por `ADMIN_USER` y `ADMIN_PASS_HASH`.

Si no hay Redis disponible, la función sigue existiendo, pero la creación o lectura de sesión depende de Redis. La conexión fallida marca el cliente como no disponible para evitar reintentos agresivos.

### Roles editoriales

Los roles editoriales se normalizan con `normalizeEditorialRoles`. Los valores válidos incluyen `superadmin`, `director_marca`, `autor_productor`, `coautor`, `revisor_tecnico`, `revisor_editorial`, `curador_catalogo`, `facilitador_mediador` y `auditor_lectura`. Si no se proporcionan roles editoriales explícitos, el sistema hace un fallback compatible con versiones anteriores:

- `superadmin` → `superadmin`.
- `revisor` → `revisor_tecnico` y `revisor_editorial`.
- `operador` → `autor_productor` y `facilitador_mediador`.

El rol base final se calcula con `deriveBaseRoleFromEditorialRoles`:

- Si incluye `superadmin`, el rol base es `superadmin`.
- Si incluye `director_marca`, `revisor_tecnico` o `revisor_editorial`, el rol base es `revisor`.
- En cualquier otro caso, el rol base es `operador`.

### Cookie y expiración

La cookie de operador se llama `formacion_op_session` por defecto y puede sobrescribirse con `ADMIN_COOKIE_NAME`. Su duración es de 24 horas. La cookie usa `HttpOnly`, `SameSite=Lax`, `Path=/` y añade `Secure` cuando `APP_URL` comienza con `https://`.

**Fuentes de sección**
- [src/lib/auth.ts:1-24](file://src/lib/auth.ts#L1-L24)
- [src/lib/auth.ts:26-43](file://src/lib/auth.ts#L26-L43)
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [src/lib/auth.ts:130-209](file://src/lib/auth.ts#L130-L209)
- [src/lib/redis.ts:1-34](file://src/lib/redis.ts#L1-L34)
- [src/lib/kh-governance-core.mjs:16-41](file://src/lib/kh-governance-core.mjs#L16-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

## Acceso de estudiante: login, magic link y SSO

### Página de login

La página `src/pages/auth/login.astro` muestra dos opciones:

1. Ir al portal de usuarios de Reservas.
2. Enviar un correo electrónico para verificar si ya existe una cuenta o crear un perfil de cliente.

El formulario envía `nombre` y `email` a `/api/auth/ir-portal`. Si ya existe una sesión activa, la página redirige a la URL de aprendizaje.

### Ruta `/api/auth/ir-portal`

Esta ruta:

1. Parsea el JSON de la solicitud.
2. Valida el correo electrónico.
3. Normaliza el nombre.
4. Asegura el cliente en Reservas mediante `ensureClienteEnReservas`.
5. Crea o actualiza el estudiante en Strapi mediante `upsertEstudiante`.
6. Construye las URLs de inicio de sesión o registro en Reservas.
7. Devuelve `targetUrl`, `loginUrl` y `registroUrl`.

No crea una sesión local aquí; delega el flujo real al portal de Reservas.

### Enlace mágico

El flujo tiene tres partes:

1. `POST /api/auth/magic-request` valida el correo, aplica límite de tasa por correo en Redis y envía el correo.
2. `createMagicLinkToken` guarda un token efímero en Redis con expiración de 15 minutos.
3. `src/pages/auth/magic.astro` consume el token, crea la sesión de estudiante y redirige.

El token es de un solo uso. La prueba verifica que el segundo consumo devuelva `expired_or_used`.

### SSO firmado

El SSO recibe tres parámetros:

- `source`: origen del servicio firmante.
- `payload`: carga útil codificada en base64url.
- `sig`: firma HMAC.

`consumeSsoLogin` realiza varias validaciones antes de crear sesión:

1. Selección de secreto según `source`.
2. Verificación HMAC de la carga útil.
3. Validación de `exp`, longitud mínima de `nonce`, formato de `email` y estructura del objeto.
4. Prevención de replay mediante clave única `sso:nonce:{source}:{nonce}` con TTL de 120 segundos.
5. Resolución o creación del estudiante.
6. Sanitización de `redirectTo`.
7. Autoconcesión controlada cuando `source === 'iwagranja'`.
8. Creación opcional de sesión de operador cuando un aliado de Reservas solicita acceso a `/operacion`.

```mermaid
sequenceDiagram
participant Browser as "Navegador"
participant SsoPage as "src/pages/auth/sso.astro"
participant PortalAuth as "portal-auth.ts"
participant Hmac as "hmac.mjs"
participant Redis as "Redis"
participant Strapi as "Strapi estudiantes"
participant Reservas as "Reservas"
Browser->>SsoPage : GET /auth/sso?source&payload&sig
SsoPage->>PortalAuth : consumeSsoLogin(source, payload, sig)
PortalAuth->>Hmac : verifySsoPayload(secret, encodedPayload, signature)
Hmac-->>PortalAuth : claims o razón de fallo
PortalAuth->>Redis : set NX sso : nonce : {source} : {nonce}
Redis-->>PortalAuth : éxito o replay detectado
PortalAuth->>Strapi : upsertEstudiante(email, nombre, ids, entitlements)
Strapi-->>PortalAuth : estudiante resuelto
PortalAuth->>PortalAuth : sanitizeRedirectPath(claims.redirectTo)
PortalAuth->>Reservas : consulta marcas aliado cuando aplica
Reservas-->>PortalAuth : acceso permitido o denegado
PortalAuth->>Redis : createPortalSession(session)
PortalAuth-->>SsoPage : sessionToken, opSessionToken, redirectTo
SsoPage-->>Browser : 302 con cookies formacion_session y formacion_op_session
```

**Fuentes del diagrama**
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [src/lib/hmac.mjs:58-122](file://src/lib/hmac.mjs#L58-L122)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)

**Fuentes de sección**
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

## Flujo completo de las rutas de autenticación

### `POST /api/auth/magic-request`

Entrada:

- `email`: correo electrónico.
- `redirectTo`: destino opcional.

Procesamiento:

1. Parsea el cuerpo JSON.
2. Normaliza el correo a minúsculas y lo valida con expresión regular.
3. Sanitiza `redirectTo` con `sanitizeRedirectPath`.
4. Aplica límite de tasa por correo usando la clave `frm:magic_rate:{email}` durante 300 segundos.
5. Si supera cinco intentos, devuelve respuesta positiva sin enviar correo.
6. Genera el token mágico y envía el correo.
7. Devuelve mensaje genérico para no revelar existencia exacta del correo.

Salida:

- Éxito: `{ ok: true, message }`.
- Error de entrada: `{ ok: false, error }` con código 400.
- Error interno: `{ ok: false, error }` con código 500.

```mermaid
flowchart TD
Inicio["POST /api/auth/magic-request"] --> Parsear["Parsear JSON"]
Parsear --> ValidarEmail{"Correo válido?"}
ValidarEmail --> |No| ErrorEntrada["Devolver error 400"]
ValidarEmail --> |Sí| SanitizarRedireccion["Sanitizar redirectTo"]
SanitizarRedireccion --> LimiteTasa["Incrementar frm:magic_rate:email"]
LimiteTasa --> ExcedeLimite{"Más de 5 intentos en 300 segundos?"}
ExcedeLimite --> |Sí| RespuestaSilenciosa["Devolver mensaje genérico sin correo"]
ExcedeLimite --> |No| CrearToken["Crear token mágico con expiración 15 minutos"]
CrearToken --> EnviarCorreo["Enviar correo mágico"]
EnviarCorreo --> RespuestaExito["Devolver ok true"]
ErrorEntrada --> Fin["Fin"]
RespuestaSilenciosa --> Fin
RespuestaExito --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/lib/hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### `POST /api/auth/ir-portal`

Entrada:

- `email`: correo electrónico obligatorio.
- `nombre`: nombre opcional.

Procesamiento:

1. Parsea el JSON.
2. Valida el correo.
3. Usa el nombre recibido o extrae la parte antes de `@`.
4. Llama a `ensureClienteEnReservas`.
5. Llama a `upsertEstudiante`.
6. Construye URLs de Reservas.
7. Devuelve `targetUrl`, `loginUrl` y `registroUrl`.

Salida:

- Éxito: `{ ok: true, hasPortalAccount, clienteCreated, targetUrl, loginUrl, registroUrl }`.
- Entrada inválida: `{ ok: false, error: 'JSON inválido' }` con código 400.
- Correo inválido: `{ ok: false, error: 'Ingresa un correo electrónico válido.' }` con código 400.

### `POST /api/auth/logout`

Procesamiento:

1. Extrae el token de sesión de estudiante desde la cabecera `cookie`.
2. Destruye la sesión en Redis.
3. Limpia la cookie `formacion_session`.
4. Devuelve `{ ok: true }`.

Si la destrucción falla, el endpoint igual responde con éxito porque la limpieza de la cookie ya invalida el acceso inmediato desde el navegador.

```mermaid
sequenceDiagram
participant Browser as "Navegador"
participant Logout as "POST /api/auth/logout"
participant PortalAuth as "portal-auth.ts"
participant Redis as "Redis"
Browser->>Logout : POST con cookie formacion_session
Logout->>PortalAuth : getPortalSessionToken(cookie)
PortalAuth-->>Logout : token
Logout->>PortalAuth : destroyPortalSession(token)
PortalAuth->>Redis : del frm : session : {token}
Logout->>Browser : Set-Cookie formacion_session vacía
Logout-->>Browser : { ok : true }
```

**Fuentes del diagrama**
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/lib/portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [src/lib/portal-auth.ts:139-145](file://src/lib/portal-auth.ts#L139-L145)

**Fuentes de sección**
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

## Firma canónica HMAC

### Componentes de la firma

La implementación expone funciones claras para firmar y verificar tanto peticiones integradas como tokens SSO:

| Función | Propósito | Salida relevante |
|---|---|---|
| `sha256Hex(rawBody)` | Hash del cuerpo crudo | Hexadecimal SHA-256 |
| `buildCanonicalMessage({ timestamp, method, pathAndQuery, rawBody })` | Construye el mensaje canónico | Cadena separada por puntos |
| `signCanonicalRequest({ secret, timestamp, method, pathAndQuery, rawBody })` | Firma una petición | `{ timestamp, signature, message }` |
| `verifyCanonicalRequest({ secret, timestampHeader, signatureHeader, method, pathAndQuery, rawBody, nowMs, maxSkewSeconds })` | Verifica firma y ventana temporal | `{ ok, reason? }` |
| `signSsoPayload({ secret, payload })` | Firma carga útil SSO | `{ payload, sig }` |
| `verifySsoPayload({ secret, encodedPayload, signature, nowMs })` | Verifica SSO, expiración y reclamaciones | `{ ok, claims?, reason? }` |
| `sanitizeRedirectPath(rawPath, fallback)` | Sanitiza redirección | Ruta relativa segura o valor por defecto |

### Mensaje canónico

El mensaje canónico tiene esta forma:

`timestamp.METHOD.pathAndQuery.sha256(rawBody)`

Donde:

- `timestamp` es un número entero de segundos.
- `METHOD` se convierte a mayúsculas y usa `POST` como valor por defecto.
- `pathAndQuery` es la ruta completa con query string.
- `rawBody` se convierte a cadena UTF-8 antes del hash.

### Ventana temporal y skew

La verificación rechaza:

- Falta de `secret`, `timestampHeader` o `signatureHeader`.
- Timestamp no numérico o menor o igual a cero.
- Diferencia absoluta mayor a `maxSkewSeconds`, cuyo valor por defecto es `300` segundos.
- Longitud diferente entre firma esperada y recibida.
- Comparación insegura de firmas.

La comparación usa `timingSafeEqual`, lo cual reduce riesgo de ataques de timing.

### SSO

La verificación SSO añade:

- Validación de presencia de `encodedPayload` y `signature`.
- Firma HMAC sobre la cadena base64url.
- Análisis seguro del JSON.
- Validación de `exp` contra `nowSec`.
- Límite máximo de 300 segundos adicionales sobre el tiempo actual.
- Normalización de `email` a minúsculas y eliminación de espacios.
- Validación de `nonce` con longitud mínima de ocho caracteres.
- Campos opcionales como `nombre`, `source`, `reservasUserId`, `reservasClienteId`, `iwagranjaUserId`, `rol`, `aliadoId` y `entitlements`.
- Valor por defecto de `redirectTo` igual a `/mi-aprendizaje`.

### Sanitización de redirección

`sanitizeRedirectPath` devuelve el valor por defecto cuando:

- El valor no es una cadena.
- No comienza con `/`.
- Comienza con `//`.
- Contiene `\`.

Esto previene redirecciones absolutas, protocolos externos y rutas relativas maliciosas.

```mermaid
flowchart TD
Entrada["verifyCanonicalRequest"] --> ChequearCredenciales{"secret, timestampHeader y signatureHeader presentes?"}
ChequearCredenciales --> |No| FaltaCredenciales["ok: false, reason: missing_credentials"]
ChequearCredenciales --> |Sí| ChequearTimestamp{"Timestamp numérico y positivo?"}
ChequearTimestamp --> |No| Invalido["ok: false, reason: invalid_timestamp"]
ChequearTimestamp --> |Sí| Ventona{"Diferencia absoluta dentro de ±300 segundos?"}
Ventona --> |No| Expirado["ok: false, reason: timestamp_expired"]
Ventona --> |Sí| CalcularEsperada["Calcular firma canónica"]
CalcularEsperada --> CompararLongitud{"Longitudes iguales?"}
CompararLongitud --> |No| Mismatch["ok: false, reason: signature_mismatch"]
CompararLongitud --> |Sí| TimingSafe{"timingSafeEqual coincide?"}
TimingSafe --> |No| Mismatch
TimingSafe --> |Sí| Ok["ok: true"]
```

**Fuentes del diagrama**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [tests/hmac.test.mjs:11-98](file://tests/hmac.test.mjs#L11-L98)

## Diagrama de arquitectura de identidad

```mermaid
graph TB
subgraph "Capa de presentación"
Login["src/pages/auth/login.astro"]
Magic["src/pages/auth/magic.astro"]
Sso["src/pages/auth/sso.astro"]
end
subgraph "Rutas API"
MagicRequest["src/pages/api/auth/magic-request.ts"]
IrPortal["src/pages/api/auth/ir-portal.ts"]
Logout["src/pages/api/auth/logout.ts"]
end
subgraph "Capa de identidad"
PortalAuth["src/lib/portal-auth.ts"]
OperatorAuth["src/lib/auth.ts"]
Hmac["src/lib/hmac.mjs"]
Governance["src/lib/kh-governance-core.mjs"]
end
subgraph "Almacenamiento y servicios"
Redis["src/lib/redis.ts"]
Strapi["Strapi estudiantes"]
Reservas["Reservas"]
Iwagranja["IwaGranja"]
end
Login --> IrPortal
Login --> MagicRequest
MagicRequest --> PortalAuth
MagicRequest --> Redis
IrPortal --> PortalAuth
IrPortal --> Reservas
Logout --> PortalAuth
Sso --> PortalAuth
PortalAuth --> Hmac
PortalAuth --> Redis
PortalAuth --> Strapi
OperatorAuth --> Redis
OperatorAuth --> Governance
Hmac --> Redis
```

**Fuentes del diagrama**
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/kh-governance-core.mjs:1-260](file://src/lib/kh-governance-core.mjs#L1-L260)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Análisis de dependencias

### Acoplamiento interno

- `src/pages/api/auth/magic-request.ts` depende de `portal-auth`, `correo` y `hmac`.
- `src/pages/api/auth/ir-portal.ts` depende de `portal-auth` y `reservas-sync`.
- `src/pages/api/auth/logout.ts` depende de `portal-auth`.
- `src/lib/portal-auth.ts` depende de `auth`, `kh-aliados-core.mjs`, `redis`, `strapi`, `hmac`, `notificar`, `kh-grant-core.mjs` y Strapi.
- `src/lib/auth.ts` depende de `bcryptjs`, `nanoid`, `redis` y `kh-governance-core.mjs`.
- `src/lib/hmac.mjs` depende únicamente de `node:crypto`.

### Dependencias externas críticas

| Dependencia | Uso | Riesgo si falla |
|---|---|---|
| Redis | Sesiones, magic links, nonce SSO y límites de tasa | Degradación silenciosa; algunas operaciones lanzan error explícito |
| Strapi | Lectura y escritura de estudiantes | Bloqueo de creación o actualización de identidad |
| Servicio de correo | Envío de enlaces mágicos | El endpoint sigue respondiendo con éxito genérico |
| Reservas | Cliente, login y registro | Redirección a URL válida, pero sin cuenta local inmediata |
| IwaGranja | SSO y autoconcesión | SSO puede fallar sin conceder acceso automático |

### Posibles ciclos

No hay import circular evidente entre los módulos analizados. `portal-auth` importa `auth`, pero `auth` no importa `portal-auth`.

```mermaid
graph LR
MagicRequest["magic-request.ts"] --> PortalAuth["portal-auth.ts"]
MagicRequest --> Hmac["hmac.mjs"]
IrPortal["ir-portal.ts"] --> PortalAuth
Logout["logout.ts"] --> PortalAuth
PortalAuth --> Auth["auth.ts"]
PortalAuth --> Redis["redis.ts"]
PortalAuth --> Strapi["strapi"]
PortalAuth --> Reservas["reservas-sync"]
PortalAuth --> Hmac
Auth --> Governance["kh-governance-core.mjs"]
Auth --> Redis
```

**Fuentes del diagrama**
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:1-260](file://src/lib/kh-governance-core.mjs#L1-L260)

**Fuentes de sección**
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:1-260](file://src/lib/kh-governance-core.mjs#L1-L260)

## Consideraciones de rendimiento

- La firma HMAC usa SHA-256 y `timingSafeEqual`. Es adecuada para solicitudes entrantes, pero no debe aplicarse a cuerpos muy grandes sin límite previo.
- El límite de tasa de magic link usa un contador por correo con TTL de 300 segundos. Esto reduce fuerza bruta sin bloquear completamente el servicio.
- La sesión de estudiante dura siete días en Redis; la de operador, veinticuatro horas.
- Redis intenta reconectar hasta cinco veces con estrategia exponencial limitada a dos segundos. Después, marca la conexión como fallida y devuelve `null`.
- La búsqueda de estudiante en `upsertEstudiante` hace cuatro consultas paralelas a Strapi. Esto mejora latencia, pero aumenta carga en Strapi.
- La autoconcesión desde IwaGranja recorre slugs permitidos y puede llamar a acciones de Strapi y notificaciones. Debe monitorearse en entornos con muchos slugs automáticos.

[No se requieren fuentes porque esta sección ofrece orientación general basada en el comportamiento ya documentado]

## Guía de solución de problemas

### Errores comunes de SSO

| Código o razón | Significado | Acción recomendada |
|---|---|---|
| `missing_sso_params` | Faltan `secret`, `encodedPayload` o `signature` | Revisar parámetros de la URL firmada |
| `invalid_signature` | Firma no coincide o longitud incorrecta | Verificar secreto por `source` y algoritmo HMAC |
| `malformed_payload` | JSON inválido o no es un objeto | Revisar codificación base64url y estructura |
| `sso_expired` | `exp` menor que el tiempo actual | Renovar firma antes de usar el enlace |
| `sso_ttl_too_long` | `exp - nowSec > 300` | Reducir vida útil del token |
| `invalid_claims` | Email vacío, sin `@`, o `nonce` menor a ocho caracteres | Validar antes de firmar |
| `sso_replay_detected` | Nonce ya consumido en 120 segundos | Generar nuevo nonce por cada intento |

### Errores de magia link

| Razón | Significado | Acción recomendada |
|---|---|---|
| `invalid_token` | Token vacío o menor a 24 caracteres | Regenerar enlace |
| `redis_unavailable` | Redis no conectado | Verificar `REDIS_URL` y disponibilidad |
| `expired_or_used` | Token consumido o expirado | Solicitar un nuevo enlace |

### Errores de operador

| Problema | Causa probable | Solución |
|---|---|---|
| Credenciales rechazadas | `passwordHash` no coincide o usuario no existe | Verificar `OPERADORES_JSON_B64`, `OPERADORES_JSON`, `ADMIN_USER` y `ADMIN_PASS_HASH` |
| Sesión no persiste | Redis no disponible | Verificar `REDIS_URL` y `REDIS_KEY_PREFIX` |
| Rol editorial inesperado | `normalizeEditorialRoles` recibió valores desconocidos | Usar roles definidos en `EDITORIAL_ROLES` |
| Cookie no segura | `APP_URL` no empieza con `https://` | Configurar `APP_URL` correctamente en producción |

### Mitigación de ataques

| Amenaza | Mecanismo existente | Mejora recomendada |
|---|---|---|
| Fuerza bruta en magic link | Límite de cinco intentos por correo en 300 segundos | Añadir bloqueo progresivo, IP scope y auditoría |
| Replay SSO | Nonce único con TTL de 120 segundos | Monitorear colisiones y registrar eventos sin datos sensibles |
| Redirección insegura | `sanitizeRedirectPath` | Mantener lista blanca de dominios permitidos si el negocio lo requiere |
| Firmas viejas | Skew ±300 segundos | Ajustar reloj NTP y reducir skew si el contrato lo permite |
| Tokens largos | `exp` limitado a 300 segundos adicionales | Aplicar política de rotación de secretos por servicio |
| Logs con credenciales | Logging genérico en errores | Nunca registrar `signature`, `payload`, `ADMIN_PASS_HASH` ni contenido de correo |

**Fuentes de sección**
- [src/lib/hmac.mjs:21-122](file://src/lib/hmac.mjs#L21-L122)
- [src/lib/portal-auth.ts:147-347](file://src/lib/portal-auth.ts#L147-L347)
- [src/lib/auth.ts:104-209](file://src/lib/auth.ts#L104-L209)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [tests/hmac.test.mjs:11-98](file://tests/hmac.test.mjs#L11-L98)
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

## Conclusión

El sistema separa claramente dos planos de identidad. El operador usa `bcrypt`, Redis y roles editoriales derivados de gobernanza. El estudiante usa correo, enlace mágico y SSO firmado. La firma canónica centraliza la seguridad de integración con `timestamp`, `METHOD`, `pathAndQuery`, `rawBody`, `sha256`, skew de ±300 segundos y sanitización de redirección.

Para mantener este modelo seguro, se recomienda:

1. Rotar `FORMACION_RESERVAS_SSO_SECRET` y `FORMACION_IWAGRANJA_SSO_SECRET` por servicio y entorno.
2. Almacenar secretos en un gestor externo y nunca en logs.
3. Mantener `sanitizeRedirectPath` como único punto de confianza para destinos.
4. Ampliar pruebas de regresión para casos de skew negativo, payloads vacíos, nonces duplicados y redirecciones relativas maliciosas.
5. Monitorizar Redis, Strapi, envío de correo y llamadas a Reservas e IwaGranja.
6. Revisar periódicamente la política de skew, TTL de magic link, nonce SSO y expiración de sesiones.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar archivos específicos]