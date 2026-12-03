# Identidad, autenticación y sesiones de operador y estudiante

<cite>
**Archivos referenciados en este documento**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/pages/api/auth/magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [src/pages/api/auth/logout.ts](file://src/pages/api/auth/logout.ts)
- [src/pages/api/auth/ir-portal.ts](file://src/pages/api/auth/ir-portal.ts)
- [src/pages/auth/login.astro](file://src/pages/auth/login.astro)
- [src/pages/auth/magic.astro](file://src/pages/auth/magic.astro)
- [src/pages/auth/sso.astro](file://src/pages/auth/sso.astro)
- [nginx.conf](file://nginx.conf)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
- [tests/portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este sistema separa dos planos de identidad que no deben mezclarse:

- **Sesión de operador**: acceso al panel de operación con `bcrypt`, usuario administrador configurable, roles operativos `superadmin`, `revisor` y `operador`, roles editoriales derivados de `kh-governance-core`, cookie `formacion_op_session`, tiempo de vida de 86 400 segundos y almacenamiento de sesión en Redis.
- **Acceso de estudiante**: login directo, enlace mágico y SSO firmado con HMAC, sanitización de redirección y protección contra replay mediante nonce.

El BFF Astro 7 sirve el portal de formación y delega la persistencia de estudiantes a Strapi sobre PostgreSQL. Las sesiones se almacenan en Redis cuando está disponible, pero la capa de Redis tiene degradación silenciosa para no bloquear flujos críticos.

## Estructura del proyecto

La autenticación opera en tres capas:

1. **Rutas API de Astro**: endpoints de `/api/operacion/*` para operadores y `/api/auth/*` para estudiantes.
2. **Páginas de autenticación**: `login.astro`, `magic.astro` y `sso.astro` gestionan la experiencia del navegador.
3. **Bibliotecas internas**: `auth.ts` para operadores, `portal-auth.ts` para estudiantes, `hmac.mjs` para firmas canónicas y `redis.ts` para almacenamiento temporal.

```mermaid
graph TB
Nginx["Nginx<br/>rate limit y cabeceras de seguridad"] --> Astro["BFF Astro SSR"]
Astro --> OperacionLogin["API operacion/login.ts"]
Astro --> OperacionLogout["API operacion/logout.ts"]
Astro --> MagicRequest["API auth/magic-request.ts"]
Astro --> MagicPage["Página auth/magic.astro"]
Astro --> SsoPage["Página auth/sso.astro"]
Astro --> PortalAuth["lib/portal-auth.ts"]
Astro --> AuthLib["lib/auth.ts"]
AuthLib --> Redis["Redis<br/>frm:*"]
PortalAuth --> Redis
PortalAuth --> Strapi["Strapi /estudiantes"]
PortalAuth --> Hmac["lib/hmac.mjs"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Componentes principales

### Plan de operador

| Elemento | Comportamiento | Ubicación |
|---|---|---|
| Usuario administrador | Se lee desde `ADMIN_USER`; si no existe en la lista configurada, se añade como respaldo | [src/lib/auth.ts:9-10](file://src/lib/auth.ts#L9-L10), [src/lib/auth.ts:82-99](file://src/lib/auth.ts#L82-L99) |
| Contraseña | Puede ser hash bcrypt o texto plano; bcrypt es el camino preferido | [src/lib/auth.ts:109-113](file://src/lib/auth.ts#L109-L113) |
| Lista de operadores | `OPERADORES_JSON_B64` o `OPERADORES_JSON` | [src/lib/auth.ts:45-80](file://src/lib/auth.ts#L45-L80) |
| Roles operativos | `superadmin`, `revisor`, `operador` | [src/lib/auth.ts:39-43](file://src/lib/auth.ts#L39-L43) |
| Roles editoriales | Normalizados por `normalizeEditorialRoles` y base derivada por `deriveBaseRoleFromEditorialRoles` | [src/lib/auth.ts:57-64](file://src/lib/auth.ts#L57-L64), [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251) |
| Sesión | Token aleatorio almacenado en Redis bajo prefijo `frm:` | [src/lib/auth.ts:130-144](file://src/lib/auth.ts#L130-L144) |
| Cookie | `formacion_op_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, TTL 86 400 segundos | [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208) |
| Logout | Borra token de Redis y limpia cookie | [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20) |

### Plan de estudiante

| Elemento | Comportamiento | Ubicación |
|---|---|---|
| Login directo | Valida correo, crea o actualiza cliente en Reservas y estudiante en Strapi | [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57) |
| Enlace mágico | Token único de 15 minutos, un solo uso, rate limit por correo | [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49), [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221) |
| SSO | Firma HMAC, expiración corta, nonce anti-replay y sanitización de redirección | [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347), [src/lib/hmac.mjs:58-131](file://src/lib/hmac.mjs#L58-L131) |
| Sesión de estudiante | Token de 7 días en Redis | [src/lib/portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13), [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145) |
| Cookie de estudiante | `formacion_session`, `HttpOnly`, `SameSite=Lax`, `Path=/` | [src/lib/portal-auth.ts:41-48](file://src/lib/portal-auth.ts#L41-L48) |
| Logout | Elimina sesión de Redis y limpia cookie | [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20) |

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/pages/api/auth/ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Astro as "Ruta API Astro"
participant Auth as "lib/auth.ts"
participant Portal as "lib/portal-auth.ts"
participant Redis as "Redis frm : *"
participant Strapi as "Strapi /estudiantes"
participant Hmac as "lib/hmac.mjs"
Navegador->>Astro : POST /api/operacion/login
Astro->>Auth : verifyOperatorCredentials(user, pass)
Auth->>Auth : bcrypt.compare o comparación directa
Auth-->>Astro : OperatorSession o null
Astro->>Redis : set admin_session : token con TTL 86400
Redis-->>Astro : ok
Astro-->>Navegador : Set-Cookie formacion_op_session
Navegador->>Astro : GET /auth/magic?token=...
Astro->>Portal : consumeMagicLinkToken(token)
Portal->>Redis : getdel magic : token
Portal->>Strapi : upsertEstudiante(email)
Portal->>Redis : set session : token con TTL 7 días
Portal-->>Astro : sessionToken y redirectTo
Astro-->>Navegador : 302 con Set-Cookie formacion_session
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:104-144](file://src/lib/auth.ts#L104-L144)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Análisis detallado por componente

### Autenticación de operador

El flujo comienza en la ruta de inicio de sesión operativa. El endpoint valida usuario y contraseña, verifica credenciales contra la configuración de operadores o el respaldo administrador, crea una sesión en Redis y devuelve la cookie `formacion_op_session`.

```mermaid
flowchart TD
Inicio["POST /api/operacion/login"] --> LeerCuerpo["Leer user y pass"]
LeerCuerpo --> ValidarCampos{"¿Usuario y contraseña presentes?"}
ValidarCampos --> |No| Error400["Respuesta 400: campos requeridos"]
ValidarCampos --> |Sí| Verificar["verifyOperatorCredentials"]
Verificar --> CredencialOk{"¿Credencial válida?"}
CredencialOk --> |No| Error401["Respuesta 401: credenciales inválidas"]
CredencialOk --> |Sí| CrearSesion["createAdminSession"]
CrearSesion --> GuardarRedis["Guardar en Redis con TTL 86400"]
GuardarRedis --> DevolverCookie["Set-Cookie formacion_op_session"]
DevolverCookie --> Fin["Respuesta 200 con role"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:104-144](file://src/lib/auth.ts#L104-L144)

#### Modelo de sesión de operador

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
+validateAdminSession(token) boolean
+destroyAdminSession(token) void
+adminSessionCookie(token) string
+clearAdminCookie() string
}
class GovernanceCore {
+normalizeEditorialRoles(config) string[]
+deriveBaseRoleFromEditorialRoles(editorialRoles, baseRole) string
}
class RedisClient {
+set(key, value, EX, ttl) Promise
+get(key) Promise
+del(key) Promise
}
AuthLibrary --> OperatorSession : "devuelve"
AuthLibrary --> GovernanceCore : "normaliza roles editoriales"
AuthLibrary --> RedisClient : "almacena sesión"
```

**Fuentes del diagrama**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:104-209](file://src/lib/auth.ts#L104-L209)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

#### Roles editoriales derivados

Los roles editoriales provienen de `kh-governance-core`. La normalización acepta `role`, `editorialRole` y `editorialRoles`, aplica validación estricta y mantiene compatibilidad retroactiva con los roles V1. La función derivada convierte un conjunto de roles editoriales en el rol operativo base más restrictivo aplicable.

**Fuentes de sección**
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

### Acceso de estudiante

#### Enlace mágico

El endpoint `/api/auth/magic-request` valida el correo, aplica rate limit por correo en Redis, genera un token único de 15 minutos y envía el enlace. La página `/auth/magic` consume el token una sola vez, actualiza o crea el estudiante y establece la cookie de sesión de estudiante.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant MagicApi as "API auth/magic-request.ts"
participant Redis as "Redis frm : *"
participant Email as "Envío de correo"
participant MagicPage as "Página auth/magic.astro"
participant PortalAuth as "lib/portal-auth.ts"
participant Strapi as "Strapi /estudiantes"
Navegador->>MagicApi : POST email y redirectTo
MagicApi->>Redis : incr frm : magic_rate : email
MagicApi->>PortalAuth : createMagicLinkToken
PortalAuth->>Redis : set magic : token con TTL 900
PortalAuth-->>MagicApi : magicUrl
MagicApi->>Email : sendMagicLinkEmail
Email-->>Navegador : Correo con enlace
Navegador->>MagicPage : GET /auth/magic?token=...
MagicPage->>PortalAuth : consumeMagicLinkToken
PortalAuth->>Redis : getdel magic : token
PortalAuth->>Strapi : upsertEstudiante
PortalAuth->>Redis : set session : token con TTL 7 días
PortalAuth-->>MagicPage : sessionToken y redirectTo
MagicPage-->>Navegador : 302 con Set-Cookie formacion_session
```

**Fuentes del diagrama**
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)

#### SSO firmado

El SSO firma un payload JSON codificado en base64url y calcula una firma HMAC. La verificación incluye:

- Parámetros obligatorios.
- Longitud de firma segura.
- Expiración corta.
- Tolerancia máxima de 300 segundos para el SSO interno.
- Validación de `email`, `nonce` mínimo de 8 caracteres.
- Protección contra replay mediante clave única por origen y nonce en Redis.

```mermaid
flowchart TD
Entrada["consumeSsoLogin(source, encodedPayload, signature)"] --> Secret["Resolver FORMACION_RESERVAS_SSO_SECRET o FORMACION_IWAGRANJA_SSO_SECRET"]
Secret --> Verificar["verifySsoPayload"]
Verificar --> Ok{"¿Verificación exitosa?"}
Ok --> |No| Rechazar["ok=false con reason"]
Ok --> |Sí| Nonce["Clave sso:nonce:source:nonce con NX"]
Nonce --> Adquirido{"¿Nonce adquirido?"}
Adquirido --> |No| Replay["reason=sso_replay_detected"]
Adquirido --> |Sí| Estudiante["upsertEstudiante"]
Estudiante --> Redirigir["sanitizeRedirectPath"]
Redirigir --> Sesion["createPortalSession"]
Sesion --> Resultado["sessionToken, opSessionToken opcional, redirectTo"]
```

**Fuentes del diagrama**
- [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [src/lib/hmac.mjs:58-131](file://src/lib/hmac.mjs#L58-L131)

### hmac.mjs como firma canónica

La firma canónica construye el mensaje como:

`timestamp.METHOD.pathAndQuery.sha256(rawBody)`

La verificación rechaza solicitudes fuera de la ventana de skew de ±300 segundos, compara longitudes antes de comparar bytes y usa comparación segura contra timing attacks.

```mermaid
flowchart TD
Mensaje["buildCanonicalMessage(timestamp, method, pathAndQuery, rawBody)"] --> Concatenar["timestamp + '.' + METHOD.toUpperCase() + '.' + pathAndQuery + '.' + sha256Hex(rawBody)"]
Concatenar --> Firmar["HMAC-SHA256(secret, mensaje)"]
Firmar --> Resultado["{ timestamp, signature, message }"]
Verificar["verifyCanonicalRequest"] --> ChequearCabeceras{"¿secret, timestampHeader y signatureHeader presentes?"}
ChequearCabeceras --> |No| Falta["reason=missing_credentials"]
ChequearCabeceras --> |Sí| Tiempo{"¿Diferencia absoluta <= 300 segundos?"}
Tiempo --> |No| Expirado["reason=timestamp_expired"]
Tiempo --> |Sí| Recalcular["Recomputar HMAC del mensaje canónico"]
Recalcular --> Comparar["timingSafeEqual(provided, expected)"]
Comparar --> Coincide{"¿Iguales?"}
Coincide --> |No| Mismatch["reason=signature_mismatch"]
Coincide --> |Sí| Ok["ok=true"]
```

**Fuentes del diagrama**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Sanitización de redirección y nonce

La sanitización rechaza rutas absolutas, cadenas que comienzan con `//` o que contienen `\`, y devuelve la ruta de respaldo `/mi-aprendizaje`. El nonce protege contra reutilización del mismo enlace SSO dentro de su ventana de validez.

**Fuentes de sección**
- [src/lib/hmac.mjs:124-131](file://src/lib/hmac.mjs#L124-L131)
- [src/lib/portal-auth.ts:250-259](file://src/lib/portal-auth.ts#L250-L259)

### Cookies, headers y respuestas de logout

| Escenario | Header o cookie | Respuesta |
|---|---|---|
| Login de operador | `Set-Cookie: formacion_op_session=<token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400` | `{ ok: true, role }` |
| Login de estudiante vía magic link | `Set-Cookie: formacion_session=<token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` | `302` con `Location` y `Cache-Control: no-store` |
| Login SSO | `Set-Cookie: formacion_session` y opcionalmente `Set-Cookie: formacion_op_session` | `302` con `Location` |
| Logout de estudiante | `Set-Cookie: formacion_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` | `{ ok: true }` |
| Logout de operador | `Set-Cookie: formacion_op_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` | `{ ok: true }` |

Las respuestas de logout eliminan primero la sesión de Redis cuando es posible y luego limpian la cookie.

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

### Seguridad, rotación de credenciales y limpieza de sesiones

- **bcrypt**: las contraseñas de operador deben guardarse como hash bcrypt. Si existe `passwordHash`, se usa `bcrypt.compare`; si solo hay `passwordPlain`, se hace comparación directa.
- **Rotación de credenciales**: actualiza `OPERADORES_JSON_B64` o `OPERADORES_JSON` con el nuevo hash. No se recomienda mantener `ADMIN_PASS` en producción cuando `ADMIN_PASS_HASH` está disponible.
- **TTL de sesiones**: operador 86 400 segundos; estudiante 7 días; enlace mágico 900 segundos; nonce SSO 120 segundos.
- **Limpieza de sesiones**: las funciones `destroyAdminSession` y `destroyPortalSession` borran la clave de Redis correspondiente.
- **Protección perimetral**: Nginx bloquea `/private-files`, `/app/private-files` y `/uploads/privado`, y aplica rate limit específico para `/api/auth/magic-request`.
- **Cookies seguras**: ambas cookies usan `HttpOnly` y `SameSite=Lax`; la bandera `Secure` se activa cuando `APP_URL` comienza con `https://`.

**Fuentes de sección**
- [src/lib/auth.ts:104-144](file://src/lib/auth.ts#L104-L144)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)
- [src/lib/portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)
- [nginx.conf:111-122](file://nginx.conf#L111-L122)

## Análisis de dependencias

```mermaid
graph LR
Auth["lib/auth.ts"] --> Redis["lib/redis.ts"]
Auth --> Governance["lib/kh-governance-core.mjs"]
Portal["lib/portal-auth.ts"] --> Redis
Portal --> Hmac["lib/hmac.mjs"]
Portal --> Strapi["strapi.ts"]
MagicRequest["api/auth/magic-request.ts"] --> Portal
MagicRequest --> Hmac
MagicPage["pages/auth/magic.astro"] --> Portal
SsoPage["pages/auth/sso.astro"] --> Portal
SsoPage --> Auth
OperacionLogin["api/operacion/login.ts"] --> Auth
OperacionLogout["api/operacion/logout.ts"] --> Auth
PortalLogout["api/auth/logout.ts"] --> Portal
```

**Fuentes del diagrama**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:1-260](file://src/lib/kh-governance-core.mjs#L1-L260)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/auth/logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Consideraciones de rendimiento

- **Redis perezoso**: el cliente se conecta con `lazyConnect` y reintenta hasta cinco veces antes de marcar conexión fallida.
- **Degradación silenciosa**: los errores de Redis no propagan fallos críticos en lectura de sesión; `getAdminSession` y `getPortalSession` devuelven `null` cuando Redis no está disponible.
- **Escaneo de patrones**: `cacheInvalidatePattern` usa `scanStream` con cuenta limitada para evitar bloqueos prolongados.
- **Rate limit de magic link**: Nginx limita `/api/auth/magic-request` a 20 solicitudes por minuto con ráfaga controlada.
- **TTL adecuados**: usar TTL cortos para enlaces mágicos y nonces reduce la superficie de ataque sin afectar la experiencia habitual.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

### Errores comunes de sesión expirada

| Síntoma | Causa probable | Acción |
|---|---|---|
| `timestamp_expired` | Diferencia mayor a ±300 segundos entre emisor y receptor | Sincronizar relojes o ajustar `maxSkewSeconds` con criterio de seguridad |
| `signature_mismatch` | Cuerpo modificado, método o ruta incorrectos | Reenviar `rawBody`, `method` y `pathAndQuery` idénticos |
| `invalid_signature` | Firma SSO truncada o codificada diferente | Usar base64url tanto en firma como en payload |
| `sso_expired` | Campo `exp` ya pasado | Generar nuevo payload con exp corto |
| `sso_replay_detected` | Mismo nonce reutilizado | Generar nonce único por intento |
| `expired_or_used` | Enlace mágico consumido o expirado | Solicitar un nuevo enlace mágico |
| `redis_unavailable` | Redis caído o URL incorrecta | Verificar `REDIS_URL` y estado del servicio |

### Problemas de Redis

- Verificar `REDIS_URL` y `REDIS_KEY_PREFIX`.
- Confirmar que `pingRedis()` responde `PONG`.
- Revisar que las claves de sesión usen el prefijo correcto: `frm:admin_session:<token>` y `frm:session:<token>`.
- Recordar que la aplicación puede funcionar sin Redis en modo degradado, pero las sesiones no persistirán entre procesos.

### Cookies mal configuradas

- Asegurar `HttpOnly` y `SameSite=Lax`.
- Activar `Secure` cuando `APP_URL` comience con `https://`.
- Verificar `Max-Age`: 86 400 para operador, 604 800 para estudiante, 0 para borrado.
- Confirmar que el logout devuelve `Set-Cookie` con valor vacío y `Max-Age=0`.

**Fuentes de sección**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/hmac.mjs:64-122](file://src/lib/hmac.mjs#L64-L122)
- [src/lib/portal-auth.ts:127-145](file://src/lib/portal-auth.ts#L127-L145)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)
- [src/lib/redis.ts:10-45](file://src/lib/redis.ts#L10-L45)
- [src/lib/auth.ts:195-208](file://src/lib/auth.ts#L195-L208)
- [tests/hmac.test.mjs:11-98](file://tests/hmac.test.mjs#L11-L98)
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

## Conclusión

El sistema separa claramente dos identidades:

- El **operador** usa `bcrypt`, roles operativos y editoriales derivados de `kh-governance-core`, cookie `formacion_op_session` y sesión de 86 400 segundos en Redis.
- El **estudiante** usa login directo, enlace mágico de un solo uso y SSO firmado con HMAC, sanitización de redirección y protección contra replay con nonce.

La firma canónica `timestamp.METHOD.pathAndQuery.sha256(rawBody)` con skew ±300 segundos es el contrato compartido entre reservas y SSO. Para operaciones seguras, rota credenciales por hash bcrypt, mantiene TTL conservadores, elimina sesiones al hacer logout y valida Redis, cookies y cabeceras HMAC antes de conceder acceso.

[Esta sección resume hallazgos sin analizar archivos específicos]