# Autenticación y sesiones de operador

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/pages/operacion/login.astro](file://src/pages/operacion/login.astro)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la autenticación operativa](#estructura-del-proyecto-relacionada-con-la-autenticación-operativa)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe la autenticación operativa del panel editorial. El flujo está diseñado para diferenciar claramente dos planos:

- **Sesión de operador**: credenciales locales, cookie `formacion_op_session`, almacenamiento de sesión en Redis y roles editoriales derivados de `kh-governance-core.mjs`.
- **Acceso de estudiante**: flujos de `src/pages/auth` como login, magic y sso.

El endpoint principal es `POST /api/operacion/login`. Valida las credenciales con `verifyOperatorCredentials`, crea una sesión con `createAdminSession`, devuelve el rol operativo en el cuerpo JSON y establece la cookie `formacion_op_session`. El frontend `src/pages/operacion/login.astro` envía el formulario, maneja errores 400 y 401, redirige a `/operacion` cuando hay éxito y valida la sesión antes de renderizar el panel.

Las variables de entorno relevantes son `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_PASS`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `OPERADORES_JSON_B64`, `OPERADORES_JSON`, `ADMIN_COOKIE_NAME`, `REDIS_URL`, `REDIS_KEY_PREFIX` y `APP_URL`. No se deben exponer secretos; solo sus nombres.

## Estructura del proyecto relacionada con la autenticación operativa

La autenticación operativa vive principalmente en tres capas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Ruta API | `src/pages/api/operacion/login.ts` | Recibe `user` y `pass`, valida, crea sesión y emite `Set-Cookie`. |
| Lógica de sesión | `src/lib/auth.ts` | Credenciales, token, Redis, cookie, roles editoriales y cierre de sesión. |
| Frontend | `src/pages/operacion/login.astro` | Formulario, llamada a la API y redirección tras éxito. |
| Almacenamiento | `src/lib/redis.ts` | Cliente Redis, prefijo de clave y degradación silenciosa. |
| Gobierno editorial | `src/lib/kh-governance-core.mjs` | Roles editoriales, derivación de rol base y capacidades. |

```mermaid
graph TB
Navegador["Navegador<br/>src/pages/operacion/login.astro"] --> API["Ruta API<br/>src/pages/api/operacion/login.ts"]
API --> Auth["Lógica de sesión<br/>src/lib/auth.ts"]
Auth --> Redis["Redis<br/>src/lib/redis.ts"]
Auth --> Gobernanza["Gobierno editorial<br/>src/lib/kh-governance-core.mjs"]
API --> Cookie["Cookie formacion_op_session"]
Cookie --> Navegador
```

**Fuentes del diagrama**
- [src/pages/operacion/login.astro:47-67](file://src/pages/operacion/login.astro#L47-L67)
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-208](file://src/lib/auth.ts#L104-L208)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:1-800](file://src/lib/kh-governance-core.mjs#L1-L800)

## Componentes principales

### Endpoint `POST /api/operacion/login`

La ruta acepta un cuerpo JSON con los campos `user` y `pass`. Si falta alguno, responde `400`. Si las credenciales no coinciden, responde `401`. Si todo es válido, responde `200` con `{ ok: true, role }` y añade `Set-Cookie: formacion_op_session=...`. Cualquier error inesperado responde `500`.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/login"]) --> Parsear["Parsear JSON<br/>user y pass"]
Parsear --> ValidarCampos{"¿Ambos campos presentes?"}
ValidarCampos --> |No| Error400["400<br/>Usuario y contraseña requeridos."]
ValidarCampos --> |Sí| Verificar["verifyOperatorCredentials(user, pass)"]
Verificar --> CredencialesOk{"¿Credenciales válidas?"}
CredencialesOk --> |No| Error401["401<br/>Credenciales inválidas."]
CredencialesOk --> |Sí| CrearSesion["createAdminSession(operator)"]
CrearSesion --> GuardarRedis["Guardar en Redis con TTL de 24 horas"]
GuardarRedis --> Respuesta200["200<br/>ok:true, role<br/>Set-Cookie: formacion_op_session"]
Inicio --> Excepción["Excepción no controlada"]
Excepción --> Error500["500<br/>Error validando sesión operativa."]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)

### Validación con `verifyOperatorCredentials`

La función busca al operador por nombre de usuario. La configuración puede venir de `OPERADORES_JSON_B64` o `OPERADORES_JSON`. Si no hay operadores configurados, se construye un operador principal desde `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_PASS`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS` y `ADMIN_CAN_REVIEW_EVIDENCIAS`.

La validación de contraseña prioriza `passwordHash` con bcrypt. Si solo existe `passwordPlain`, hace comparación directa. Cuando las credenciales son válidas, devuelve un objeto `OperatorSession` con `username`, `role`, `editorialRoles`, `marcas`, `programas` y `canReviewEvidencias`.

```mermaid
flowchart TD
Buscar["Buscar operador por username"] --> Encontrado{"¿Operador encontrado?"}
Encontrado --> |No| Rechazar["Retornar null"]
Encontrado --> |Sí| Hash{"¿Existe passwordHash?"}
Hash --> |Sí| Bcrypt["bcrypt.compare(pass, hash)"]
Hash --> |No| Plano{"¿Existe passwordPlain?"}
Plano --> |Sí| CompararPlano["Comparar texto plano"]
Plano --> |No| Rechazar
Bcrypt --> Válido{"¿Contraseña válida?"}
CompararPlano --> Válido
Válido --> |No| Rechazar
Válido --> |Sí| Devolver["Devolver OperatorSession"]
```

**Fuentes del diagrama**
- [src/lib/auth.ts:45-124](file://src/lib/auth.ts#L45-L124)

**Fuentes de sección**
- [src/lib/auth.ts:45-124](file://src/lib/auth.ts#L45-L124)

### Creación de sesión con `createAdminSession`

`createAdminSession` genera un token con `nanoid(48)`. Si Redis está disponible, guarda el payload completo de `OperatorSession` bajo la clave `${REDIS_KEY_PREFIX}admin_session:${token}` con `EX SESSION_TTL`. El valor de `SESSION_TTL` es `86_400`, equivalente a 24 horas.

Si Redis no está disponible, la función no lanza error; simplemente retorna el token sin persistencia. Esto permite que la aplicación funcione en modo degradado, pero significa que la sesión no sobrevive a reinicios ni se comparte entre procesos sin Redis.

```mermaid
sequenceDiagram
participant Frontend as "Frontend operacion/login.astro"
participant API as "API operacion/login.ts"
participant Auth as "lib/auth.ts"
participant Redis as "lib/redis.ts"
Frontend->>API : POST /api/operacion/login
API->>Auth : verifyOperatorCredentials(user, pass)
Auth-->>API : OperatorSession o null
API->>Auth : createAdminSession(operator)
Auth->>Redis : set admin_session : token con TTL 86400
Redis-->>Auth : ok o degradación silenciosa
Auth-->>API : token
API-->>Frontend : 200 con role y Set-Cookie
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:23-29](file://src/pages/api/operacion/login.ts#L23-L29)
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)

**Fuentes de sección**
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Cookie `formacion_op_session`

La cookie se construye con `adminSessionCookie(token)`. Sus atributos son:

| Atributo | Valor | Comportamiento |
|---|---|---|
| Nombre | `formacion_op_session` | Se sobrescribe con `ADMIN_COOKIE_NAME`. |
| HttpOnly | Sí | El navegador no expone la cookie a JavaScript. |
| SameSite | `Lax` | Funciona en navegación top-level y GET; no es estricto. |
| Path | `/` | Disponible en toda la aplicación. |
| Max-Age | `86400` | Coincide con el TTL de la sesión en Redis. |
| Secure | Condicional | Solo si `APP_URL` comienza con `https://`. |

La función `clearAdminCookie()` produce la misma cookie con `Max-Age=0` para eliminarla durante el logout.

```mermaid
flowchart TD
Token["Token de sesión"] --> CookieFn["adminSessionCookie(token)"]
CookieFn --> SecureCheck{"¿APP_URL empieza con https://?"}
SecureCheck --> |Sí| SecureAttr["Añadir ; Secure"]
SecureCheck --> |No| SinSecure["Sin atributo Secure"]
SecureAttr --> Resultado["formacion_op_session=token; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400; Secure"]
SinSecure --> Resultado
```

**Fuentes del diagrama**
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)

**Fuentes de sección**
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)

### Almacenamiento en Redis

`src/lib/redis.ts` expone `getRedis()`, que reutiliza un único cliente. Si la conexión falla más de cinco intentos, marca `connectionFailed = true` y devuelve `null`. Los eventos de error del cliente se capturan sin propagarse, lo que produce degradación silenciosa.

Las claves de sesión usan el patrón `${REDIS_KEY_PREFIX}admin_session:${token}`. En staging, `REDIS_KEY_PREFIX` puede ser `frm_stg:` y `REDIS_URL` apunta a `redis://formacion_staging_redis:6379/1`.

```mermaid
stateDiagram-v2
[*] --> Inicializado
Inicializado --> Conectado : "getRedis() exitoso"
Inicializado --> Fallido : "excepción al crear cliente"
Conectado --> Conectado : "ping ok"
Conectado --> Fallido : "error persistente > 5 intentos"
Fallido --> Fallido : "se mantiene degradado"
```

**Fuentes del diagrama**
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [docker-compose.staging.yml:118-119](file://docker-compose.staging.yml#L118-L119)

### Roles superadmin, revisor, operador y roles editoriales derivados

Los roles operativos son `superadmin`, `revisor` y `operador`. `parseOperatorRole` normaliza el rol y, por defecto, asigna `superadmin` cuando el valor no es válido.

Los roles editoriales provienen de `kh-governance-core.mjs`:

- `EDITORIAL_ROLES` incluye `superadmin`, `director_marca`, `autor_productor`, `coautor`, `revisor_tecnico`, `revisor_editorial`, `curador_catalogo`, `facilitador_mediador` y `auditor_lectura`.
- `normalizeEditorialRoles` acepta `role`, `editorialRole` o `editorialRoles`.
- Si no hay roles editoriales explícitos, aplica compatibilidad inversa:
  - `superadmin` → `superadmin`.
  - `revisor` → `revisor_tecnico` y `revisor_editorial`.
  - `operador` → `autor_productor` y `facilitador_mediador`.
- `deriveBaseRoleFromEditorialRoles` convierte roles editoriales en rol base:
  - `superadmin` → `superadmin`.
  - `director_marca`, `revisor_tecnico` o `revisor_editorial` → `revisor`.
  - Resto → `operador`.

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
class GovernanceCore {
+EDITORIAL_ROLES
+normalizeEditorialRoles(input) string[]
+deriveBaseRoleFromEditorialRoles(editorialRoles, currentBaseRole) string
+hasOperatorCapability(session, capability, recurso) boolean
}
class AuthService {
+verifyOperatorCredentials(user, pass) OperatorSession
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+destroyAdminSession(token) void
+adminSessionCookie(token) string
+clearAdminCookie() string
}
AuthService --> OperatorSession : "crea y valida"
AuthService --> GovernanceCore : "normaliza y deriva roles"
```

**Fuentes del diagrama**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:104-185](file://src/lib/auth.ts#L104-L185)
- [src/lib/kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

**Fuentes de sección**
- [src/lib/auth.ts:39-43](file://src/lib/auth.ts#L39-L43)
- [src/lib/auth.ts:57-64](file://src/lib/auth.ts#L57-L64)
- [src/lib/kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

### Logout y cierre de sesión

`POST /api/operacion/logout.ts` extrae el token desde la cabecera `cookie`, destruye la sesión en Redis con `destroyAdminSession(token)` y elimina la cookie con `clearAdminCookie()`. El intento de destrucción se protege con `.catch(() => {})`, por lo que un fallo en Redis no impide devolver `200` con `{ ok: true }`.

Esto es importante: el cierre de sesión es amable con el cliente, pero puede dejar entradas huérfanas en Redis si el servicio Redis está caído.

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant API as "API operacion/logout.ts"
participant Auth as "lib/auth.ts"
participant Redis as "lib/redis.ts"
Frontend->>API : POST /api/operacion/logout
API->>Auth : getAdminSessionToken(cookie)
API->>Auth : destroyAdminSession(token)
Auth->>Redis : del admin_session : token
Redis-->>Auth : ok o error silencioso
API-->>Frontend : 200 con ok : true y Set-Cookie eliminado
```

**Fuentes del diagrama**
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)

**Fuentes de sección**
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)

### Consumo del frontend `src/pages/operacion/login.astro`

El archivo `login.astro` realiza tres tareas:

1. Extrae el token con `getAdminSessionToken(Astro.request.headers.get('cookie'))`.
2. Si `validateAdminSession(token)` es verdadero, redirige a `/operacion`.
3. Renderiza un formulario con campos `user` y `pass`.

Al enviar, el script inline previene el envío tradicional, serializa `{ user, pass }`, llama a `POST /api/operacion/login` con `Content-Type: application/json` y:

- Redirige a `/operacion` si `res.ok` es verdadero.
- Muestra `json.error` en el elemento `#op-error` si la respuesta no es exitosa.

El frontend no lee directamente `Set-Cookie`; depende del navegador para almacenarlo y reenviarlo en solicitudes posteriores.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Astro as "login.astro"
participant API as "API operacion/login.ts"
Usuario->>Astro : Abre /operacion/login
Astro->>Astro : validateAdminSession(cookie)
Astro->>Astro : Renderizar formulario
Usuario->>Astro : Enviar user y pass
Astro->>API : POST /api/operacion/login
API-->>Astro : 200 con ok : true y Set-Cookie
Astro->>Astro : window.location.href = '/operacion'
API-->>Astro : 400 o 401
Astro->>Astro : Mostrar json.error en #op-error
```

**Fuentes del diagrama**
- [src/pages/operacion/login.astro:3-8](file://src/pages/operacion/login.astro#L3-L8)
- [src/pages/operacion/login.astro:25-67](file://src/pages/operacion/login.astro#L25-L67)
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)

**Fuentes de sección**
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "BFF Astro SSR"
LoginPage["Página /operacion/login.astro"]
LoginAPI["Ruta /api/operacion/login.ts"]
LogoutAPI["Ruta /api/operacion/logout.ts"]
AuthLib["lib/auth.ts"]
RedisLib["lib/redis.ts"]
GovLib["lib/kh-governance-core.mjs"]
end
subgraph "Infraestructura"
Redis["Redis<br/>REDIS_URL<br/>REDIS_KEY_PREFIX"]
Nginx["nginx.conf"]
end
LoginPage --> LoginAPI
LoginAPI --> AuthLib
LogoutAPI --> AuthLib
AuthLib --> RedisLib
AuthLib --> GovLib
RedisLib --> Redis
LoginPage --> Nginx
LoginAPI --> Nginx
LogoutAPI --> Nginx
```

**Fuentes del diagrama**
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:1-800](file://src/lib/kh-governance-core.mjs#L1-L800)

## Análisis detallado por componente

### Flujo de credenciales inválidas

Cuando `user` o `pass` faltan, la API responde `400`. Cuando `verifyOperatorCredentials` devuelve `null`, responde `401`. El frontend muestra el mensaje de error en lugar de redirigir.

| Caso | Cuerpo esperado | Estado | Respuesta |
|---|---|---|---|
| Campos faltantes | `{ user: "" }` o `{ pass: "" }` | `400` | `{ ok: false, error: "Usuario y contraseña requeridos." }` |
| Usuario inexistente | `{ user: "otro", pass: "clave" }` | `401` | `{ ok: false, error: "Credenciales inválidas." }` |
| Contraseña incorrecta | `{ user: "admin", pass: "mal" }` | `401` | `{ ok: false, error: "Credenciales inválidas." }` |
| Éxito | `{ user: "admin", pass: "correcto" }` | `200` | `{ ok: true, role: "superadmin" }` |
| Redis caído | Cualquiera | `200` | `{ ok: true, role }` |
| Excepción interna | Cualquiera | `500` | `{ ok: false, error: "Error validando sesión operativa." }` |

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:15-32](file://src/pages/api/operacion/login.ts#L15-L32)
- [src/lib/auth.ts:104-124](file://src/lib/auth.ts#L104-L124)

### Ejemplo de cuerpo JSON

El frontend envía:

```json
{
  "user": "admin",
  "pass": "contraseña"
}
```

La cabecera debe incluir:

```
Content-Type: application/json
```

La respuesta exitosa incluye:

```
Content-Type: application/json
Cache-Control: no-store
Set-Cookie: formacion_op_session=<token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400; Secure
```

El campo `role` refleja el rol operativo calculado por `parseOperatorRole` y, cuando corresponde, por `deriveBaseRoleFromEditorialRoles`.

**Fuentes de sección**
- [src/pages/operacion/login.astro:53-58](file://src/pages/operacion/login.astro#L53-L58)
- [src/pages/api/operacion/login.ts:9-13](file://src/pages/api/operacion/login.ts#L9-L13)
- [src/pages/api/operacion/login.ts:28-29](file://src/pages/api/operacion/login.ts#L28-L29)
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)

### Diferencias entre sesión de operador y sesión de estudiante

| Aspecto | Sesión de operador | Sesión de estudiante |
|---|---|---|
| Ubicación del flujo | `src/pages/api/operacion` y `src/lib/auth.ts` | `src/pages/auth` |
| Identidad | Operador local o `OPERADORES_JSON` | Estudiante mediante login, magic link o SSO |
| Cookie | `formacion_op_session` | Cookie diferente definida en `portal-auth.ts` |
| Almacenamiento | `admin_session:<token>` en Redis | `session:<token>` u otras claves mágicas |
| Roles | `superadmin`, `revisor`, `operador` y roles editoriales | Acceso de estudiante, no roles editoriales |
| TTL | `86_400` segundos | `86_400 * 7` segundos en `portal-auth.ts` |
| Uso | Panel editorial y operaciones internas | Portal de aprendizaje |

Es fundamental no mezclar ambas sesiones. Un token de estudiante no activa permisos editoriales, y un token de operador no implica acceso automático como estudiante.

**Fuentes de sección**
- [src/lib/auth.ts:6-7](file://src/lib/auth.ts#L6-L7)
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/portal-auth.ts:10](file://src/lib/portal-auth.ts#L10)
- [src/lib/portal-auth.ts:123](file://src/lib/portal-auth.ts#L123)

## Análisis de dependencias

```mermaid
graph LR
LoginAPI["operacion/login.ts"] --> Auth["auth.ts"]
LogoutAPI["operacion/logout.ts"] --> Auth
LoginAstro["operacion/login.astro"] --> Auth
Auth --> Redis["redis.ts"]
Auth --> Govern["kh-governance-core.mjs"]
Redis --> RedisService["Servidor Redis"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-6](file://src/pages/api/operacion/login.ts#L1-L6)
- [src/pages/api/operacion/logout.ts:1-6](file://src/pages/api/operacion/logout.ts#L1-L6)
- [src/pages/operacion/login.astro:1-8](file://src/pages/operacion/login.astro#L1-L8)
- [src/lib/auth.ts:1-4](file://src/lib/auth.ts#L1-L4)
- [src/lib/redis.ts:1-4](file://src/lib/redis.ts#L1-L4)

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Consideraciones de rendimiento

- **TTL de 24 horas**: `SESSION_TTL = 86_400` limita la duración de la sesión. Redis expira automáticamente la clave, pero el cierre manual con `destroyAdminSession` es necesario para invalidar inmediatamente.
- **Redis opcional**: `getRedis()` puede devolver `null`. `createAdminSession` sigue funcionando sin Redis, pero la sesión no se persiste. `getAdminSession` también devuelve `null` si Redis no está disponible.
- **Degradación silenciosa**: Los errores de Redis no propagan excepciones. Esto mejora la resiliencia, pero dificulta detectar fallos sin métricas externas.
- **Prefijo de clave**: `REDIS_KEY_PREFIX` aísla entornos. En staging, usa `frm_stg:` para evitar colisiones con producción.
- **Token corto y estable**: `nanoid(48)` genera tokens únicos sin exponer información sensible en el token mismo.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Redis no disponible

**Síntomas:**

- Login devuelve `200` con `ok: true`, pero la sesión no persiste.
- `getAdminSession` devuelve `null` en solicitudes posteriores.
- No hay errores visibles en la respuesta HTTP.

**Causa:**

`getRedis()` marca `connectionFailed = true` después de múltiples intentos fallidos y devuelve `null`. Los eventos de error del cliente Redis se consumen silenciosamente.

**Solución:**

1. Verificar `REDIS_URL`.
2. Verificar `REDIS_KEY_PREFIX`.
3. Confirmar conectividad TCP al host Redis.
4. Revisar logs externos del contenedor Redis.
5. Usar `pingRedis()` para diagnóstico externo.

**Fuentes de sección**
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

### Cookies sin `SameSite` o atributos seguros

**Síntomas:**

- El navegador rechaza la cookie en HTTPS.
- El navegador rechaza la cookie en contextos cross-site.
- El navegador rechaza la cookie porque falta `Secure` en HTTPS.

**Comportamiento actual:**

- `SameSite=Lax` siempre está presente.
- `HttpOnly` siempre está presente.
- `Secure` solo se añade si `APP_URL` comienza con `https://`.

**Solución:**

1. Configurar `APP_URL=https://formacion.iwage.co`.
2. Mantener `SameSite=Lax` para navegación top-level.
3. Evitar cambiar a `None` sin HTTPS, ya que los navegadores modernos requieren `Secure`.
4. Recordar que `clearAdminCookie()` no añade `Secure`; si el entorno requiere cookies seguras, verificar el comportamiento del navegador al eliminar cookies en HTTPS.

**Fuentes de sección**
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)

### Errores 400, 401 y 500

| Código | Causa | Acción |
|---|---|---|
| `400` | Falta `user` o `pass` | Enviar ambos campos como strings. |
| `401` | Usuario inexistente o contraseña incorrecta | Verificar `OPERADORES_JSON`, `ADMIN_USER` y `ADMIN_PASS_HASH`. |
| `500` | Excepción no controlada | Revisar logs del proceso Node y validar `OPERADORES_JSON_B64`. |

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:15-32](file://src/pages/api/operacion/login.ts#L15-L32)

### Logout no elimina la sesión en Redis

**Síntoma:**

La API devuelve `200`, pero la sesión sigue activa en Redis.

**Causa:**

`destroyAdminSession` protege el fallo con `.catch(() => {})`. Si Redis está caído, el token permanece en memoria temporalmente hasta su expiración por TTL.

**Solución:**

1. Preferir `POST /api/operacion/logout` antes de cerrar la pestaña.
2. Monitorear Redis para detectar claves `admin_session:*` huérfanas.
3. Considerar limpieza periódica basada en TTL si la infraestructura lo permite.

**Fuentes de sección**
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)
- [src/lib/auth.ts:187-193](file://src/lib/auth.ts#L187-L193)

### Roles editoriales no aplicados

**Síntoma:**

Un operador tiene rol `operador`, pero no puede ejecutar acciones reservadas a `revisor` o `superadmin`.

**Causa:**

`normalizeEditorialRoles` solo acepta valores dentro de `EDITORIAL_ROLES`. Valores desconocidos se ignoran. La compatibilidad inversa solo aplica cuando no hay roles editoriales explícitos.

**Solución:**

1. Usar `role`, `editorialRole` o `editorialRoles` con valores permitidos.
2. Verificar `deriveBaseRoleFromEditorialRoles`.
3. Confirmar que `operatorMatchesResourceBrand` o `hasOperatorCapability` coincidan con `marcas` y `programas`.

**Fuentes de sección**
- [src/lib/kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)

## Conclusión

La autenticación operativa del panel editorial combina tres capas claras:

- Una ruta API mínima que valida credenciales, crea sesión y emite `Set-Cookie`.
- Una biblioteca de sesión que gestiona bcrypt, Redis, TTL, cookie y roles editoriales.
- Un frontend que envía el formulario, maneja errores y redirige tras éxito.

El diseño prioriza resiliencia frente a Redis, pero esa misma resiliencia exige monitoreo externo. Las diferencias entre sesión de operador y sesión de estudiante están bien separadas por rutas, cookies, claves de Redis y roles. Para producción, configurar `APP_URL` con HTTPS, usar `ADMIN_PASS_HASH`, definir `REDIS_KEY_PREFIX` por entorno y validar `OPERADORES_JSON` garantiza un comportamiento predecible.

[Esta sección resume hallazgos sin analizar archivos específicos.]