# Sesión de operador, roles editoriales y panel de operación

<cite>
**Archivos referenciados en este documento**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/pages/operacion/login.astro](file://src/pages/operacion/login.astro)
- [src/components/OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/components/PortalLayout.astro](file://src/components/PortalLayout.astro)
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Alcance y separación del plano de operador](#alcance-y-separacion-del-plano-de-operador)
3. [Estructura del proyecto relacionada con la sesión operativa](#estructura-del-proyecto-relacionada-con-la-sesion-operativa)
4. [Componentes principales](#componentes-principales)
5. [Vista general de la arquitectura de la sesión](#vista-general-de-la-arquitectura-de-la-sesion)
6. [Análisis detallado por componente](#analisis-detallado-por-componente)
7. [Análisis de dependencias](#analisis-de-dependencias)
8. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
9. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
10. [Rotación de credenciales y limpieza de sesiones](#rotacion-de-credenciales-y-limpieza-de-sesiones)
11. [Prácticas recomendadas para staging y producción](#practicas-recomendadas-para-staging-y-produccion)
12. [Conclusión](#conclusion)

## Introducción

La sesión de operador es un plano de acceso interno del BFF Astro que protege el área `/operacion`. No debe confundirse con el acceso de estudiante, que se gestiona desde las páginas de autenticación pública como `src/pages/auth`. El objetivo de esta sesión es permitir que personal editorial e institucional realice tareas operativas: gestión de cursos, lecciones, cohortes, asistencia, entregas prácticas, emisión de certificados, gobernanza editorial y recursos.

El flujo se apoya en tres mecanismos:

- Validación de usuario y contraseña mediante `bcryptjs` o comparación directa cuando solo existe una contraseña plana.
- Almacenamiento de la sesión en Redis bajo la clave `formacion_op_session`, con un tiempo de vida de 86400 segundos.
- Resolución de roles editoriales derivados de `kh-governance-core.mjs`, que transforma valores simples como `superadmin`, `revisor` u `operador` en un conjunto de roles editoriales y capacidades normativas.

Este documento explica cómo funciona cada parte, cómo consumen la sesión las páginas y rutas protegidas, qué ocurre ante errores y cómo mantener el sistema seguro en entornos reales.

## Alcance y separación del plano de operador

La sesión de operador cumple reglas claras:

| Aspecto | Comportamiento esperado |
|---|---|
| Punto de entrada | Página `/operacion/login` y endpoint `/api/operacion/login`. |
| Usuario canónico | Variable `ADMIN_USER`, cuyo valor predeterminado es `admin`. |
| Contraseña segura | Variable `ADMIN_PASS_HASH`; si no existe, el sistema puede usar `ADMIN_PASS` como respaldo. |
| Almacenamiento | Clave Redis `frm:admin_session:<token>` con TTL de 86400 segundos. |
| Cookie | Nombre `formacion_op_session`, ruta `/`, `HttpOnly`, `SameSite=Lax`. |
| Roles base | `superadmin`, `revisor`, `operador`. |
| Roles editoriales | Resueltos por `normalizeEditorialRoles` y usados por `kh-governance-core.mjs`. |
| Separación | No interactúa con el flujo de estudiante ni con SSO público. |

Esto significa que cualquier persona que acceda a `/operacion` debe tener una cookie válida y una sesión activa en Redis. Si falta alguna de estas condiciones, el sistema debe negar el acceso antes de exponer contenido operativo.

**Fuentes de sección**
- [src/lib/auth.ts:6-11](file://src/lib/auth.ts#L6-L11)
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/pages/operacion/login.astro:1-9](file://src/pages/operacion/login.astro#L1-L9)

## Estructura del proyecto relacionada con la sesión operativa

La sesión operativa involucra archivos del BFF Astro, componentes de interfaz y utilidades de dominio:

```mermaid
graph TB
LoginAstro["Página /operacion/login"] --> ApiLogin["Endpoint /api/operacion/login"]
ApiLogin --> AuthLib["lib/auth.ts"]
AuthLib --> RedisLib["lib/redis.ts"]
AuthLib --> GovernanceCore["lib/kh-governance-core.mjs"]
Sidebar["Componente OperacionSidebar.astro"] --> ApiLogout["Endpoint /api/operacion/logout"]
ApiLogout --> AuthLib
PortalLayout["Componente PortalLayout.astro"] --> AuthLib
Dashboard["Página /operacion/index.astro"] --> AuthLib
```

**Fuentes del diagrama**
- [src/pages/operacion/login.astro:1-9](file://src/pages/operacion/login.astro#L1-L9)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/components/OperacionSidebar.astro:343-427](file://src/components/OperacionSidebar.astro#L343-L427)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)

**Fuentes de sección**
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/components/OperacionSidebar.astro:1-430](file://src/components/OperacionSidebar.astro#L1-L430)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)

## Componentes principales

### Módulo de autenticación de operador

El archivo `src/lib/auth.ts` concentra la lógica central:

- Define la estructura `OperatorSession` con campos como `username`, `role`, `editorialRoles`, `marcas`, `programas` y `canReviewEvidencias`.
- Lee las variables de entorno `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_COOKIE_NAME` y `OPERADORES_JSON_B64`.
- Carga operadores desde `OPERADORES_JSON_B64` o `OPERADORES_JSON`.
- Valida contraseñas con `bcryptjs` cuando existe un hash, o con comparación directa cuando existe texto plano.
- Crea, valida y destruye sesiones en Redis.
- Genera y limpia la cookie `formacion_op_session`.

### Endpoint de inicio de sesión

El archivo `src/pages/api/operacion/login.ts` expone un POST que:

- Recibe `user` y `pass` como JSON.
- Rechaza solicitudes sin ambos campos con estado 400.
- Llama a `verifyOperatorCredentials`.
- Si las credenciales son inválidas, responde con estado 401.
- Si son válidas, crea una sesión y devuelve `Set-Cookie` con el token.

### Endpoint de cierre de sesión

El archivo `src/pages/api/operacion/logout.ts` expone un POST que:

- Extrae el token de la cookie `formacion_op_session`.
- Intenta destruir la sesión en Redis.
- Limpia la cookie.
- Responde `{ ok: true }` incluso si la destrucción falla silenciosamente.

### Página de login operativo

El archivo `src/pages/operacion/login.astro` muestra el formulario y envía los datos a `/api/operacion/login`. Si ya existe una sesión válida, redirige a `/operacion`.

### Barra lateral operativa

El archivo `src/components/OperacionSidebar.astro` incluye un botón “Cerrar sesión operativa” que llama a `/api/operacion/logout` y redirige a `/operacion/login`.

### Layout del portal

El archivo `src/components/PortalLayout.astro` importa funciones de `auth.ts` y valida la sesión antes de renderizar el portal operativo.

### Página principal del panel

El archivo `src/pages/operacion/index.astro` extrae el token de la cookie y valida la sesión antes de mostrar el tablero operativo.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/components/OperacionSidebar.astro:343-427](file://src/components/OperacionSidebar.astro#L343-L427)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)

## Vista general de la arquitectura de la sesión

El siguiente diagrama muestra el ciclo completo: desde el navegador hasta Redis, pasando por el endpoint de login, la biblioteca de autenticación y la resolución de roles editoriales.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant PaginaLogin as "Página /operacion/login"
participant ApiLogin as "Endpoint /api/operacion/login"
participant Auth as "lib/auth.ts"
participant Governance as "lib/kh-governance-core.mjs"
participant Redis as "Redis"
Navegador->>PaginaLogin : "Abre /operacion/login"
PaginaLogin->>ApiLogin : "POST /api/operacion/login con user y pass"
ApiLogin->>Auth : "verifyOperatorCredentials(user, pass)"
Auth->>Governance : "normalizeEditorialRoles(role)"
Governance-->>Auth : "editorialRoles[]"
Auth->>Redis : "createAdminSession(operator)"
Redis-->>Auth : "token guardado con TTL 86400"
Auth-->>ApiLogin : "operator"
ApiLogin-->>Navegador : "JSON { ok : true, role } + Set-Cookie formacion_op_session"
```

**Fuentes del diagrama**
- [src/pages/operacion/login.astro:47-67](file://src/pages/operacion/login.astro#L47-L67)
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/redis.ts:58-66](file://src/lib/redis.ts#L58-L66)

## Análisis detallado por componente

### Flujo de inicio de sesión

El flujo comienza cuando el usuario introduce un usuario y una contraseña en la página `/operacion/login`. El formulario envía un JSON al endpoint `/api/operacion/login`. El endpoint valida que existan ambos campos, luego verifica las credenciales y finalmente crea la sesión.

```mermaid
flowchart TD
Inicio["Solicitud POST /api/operacion/login"] --> LeerBody["Leer user y pass"]
LeerBody --> CamposValidos{"¿Ambos campos presentes?"}
CamposValidos --> |No| Error400["Respuesta 400: usuario y contraseña requeridos"]
CamposValidos --> |Si| VerificarCredenciales["verifyOperatorCredentials"]
VerificarCredenciales --> CredencialesValidas{"¿Credenciales válidas?"}
CredencialesValidas --> |No| Error401["Respuesta 401: credenciales inválidas"]
CredencialesValidas --> |Si| CrearSesion["createAdminSession"]
CrearSesion --> GuardarRedis["Guardar token en Redis con TTL 86400"]
GuardarRedis --> RespuestaOk["Respuesta 200 con Set-Cookie formacion_op_session"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/lib/redis.ts:58-66](file://src/lib/redis.ts#L58-L66)

**Fuentes de sección**
- [src/pages/operacion/login.astro:47-67](file://src/pages/operacion/login.astro#L47-L67)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)

### Validación con bcryptjs y respaldo de contraseña plana

La validación sigue un orden claro:

1. Busca un operador por `username`.
2. Si existe `passwordHash`, usa `bcrypt.compare`.
3. Si no existe hash pero existe `passwordPlain`, hace comparación directa.
4. Si ninguna condición coincide, devuelve `null`.

Esto permite dos modos:

- Producción: `ADMIN_PASS_HASH` contiene un hash generado por `bcryptjs`.
- Entornos locales o legacy: `ADMIN_PASS` puede usarse como respaldo cuando no hay hash configurado.

```mermaid
flowchart TD
BuscarOperador["Buscar operador por username"] --> TieneHash{"¿Existe passwordHash?"}
TieneHash --> |Si| CompararBcrypt["bcrypt.compare(pass, passwordHash)"]
TieneHash --> |No| TienePlano{"¿Existe passwordPlain?"}
TienePlano --> |Si| CompararDirecto["pass === passwordPlain"]
TienePlano --> |No| Rechazar["Devolver null"]
CompararBcrypt --> Validar{"¿Coincide?"}
CompararDirecto --> Validar
Validar --> |Si| DevolverSesion["Devolver OperatorSession"]
Validar --> |No| Rechazar
```

**Fuentes del diagrama**
- [src/lib/auth.ts:104-128](file://src/lib/auth.ts#L104-L128)

**Fuentes de sección**
- [src/lib/auth.ts:104-128](file://src/lib/auth.ts#L104-L128)

### Carga de OPERADORES_JSON_B64 y asignación de roles

El sistema acepta operadores desde `OPERADORES_JSON_B64` o `OPERATORS_JSON`. El formato soporta:

- `username`: identificador único.
- `role`: `superadmin`, `revisor` u `operador`.
- `editorialRole` o `editorial_role`: cadena separada por comas.
- `editorialRoles` o `editorial_roles`: arreglo de roles editoriales.
- `marcas` y `programas`: listas filtradas por marca o programa.
- `canReviewEvidencias`: permiso explícito para revisión de evidencias.
- `passwordHash` o `password`: credencial por operador.

Cuando `role` está presente, el sistema calcula primero `baseRole` y luego resuelve `effectiveRole` usando `deriveBaseRoleFromEditorialRoles`. Si no hay `role`, el rol efectivo se deriva exclusivamente de los roles editoriales.

```mermaid
flowchart TD
LeerEnv["Leer OPERADORES_JSON_B64 u OPERATORS_JSON"] --> Parsear["Parsear JSON o Base64"]
Parsear --> Iterar["Iterar operadores"]
Iterar --> Normalizar["normalizeEditorialRoles"]
Normalizar --> CalcularRol{"¿Existe role?"}
CalcularRol --> |Si| BaseRole["parseOperatorRole(baseRole)"]
CalcularRol --> |No| Derivar["deriveBaseRoleFromEditorialRoles"]
BaseRole --> EffectiveRole["effectiveRole = role o derivado"]
Derivar --> EffectiveRole
EffectiveRole --> GuardarOperador["Agregar a lista de operadores"]
```

**Fuentes del diagrama**
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

**Fuentes de sección**
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

### Resolución de roles editoriales derivados de kh-governance-core.mjs

El módulo `kh-governance-core.mjs` define:

- `EDITORIAL_ROLES`: lista normativa de nueve roles editoriales.
- `EDITORIAL_ROLE_LABELS`: etiquetas legibles para la interfaz.
- `ROLE_CAPABILITIES_MATRIX`: mapa de capacidades por rol.
- `normalizeEditorialRoles`: normaliza `role`, `editorialRole` y `editorialRoles`.
- `deriveBaseRoleFromEditorialRoles`: convierte roles editoriales en `superadmin`, `revisor` u `operador`.
- `hasOperatorCapability`: verifica capacidad por rol y alcance por marca o programa.

La función `normalizeEditorialRoles` incluye un comportamiento retrocompatible estricto:

| Valor base | Roles editoriales derivados |
|---|---|
| `superadmin` | `superadmin` |
| `revisor` | `revisor_tecnico`, `revisor_editorial` |
| `operador` | `autor_productor`, `facilitador_mediador` |

Esto garantiza compatibilidad con sesiones anteriores mientras se avanza hacia roles editoriales más precisos.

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
class KhGovernanceCore {
+normalizeEditorialRoles(session) string[]
+deriveBaseRoleFromEditorialRoles(editorialRoles, currentBaseRole) string
+hasOperatorCapability(session, capability, recurso) boolean
}
class AuthModule {
+verifyOperatorCredentials(user, pass) OperatorSession
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+validateAdminSession(token) boolean
+destroyAdminSession(token) void
}
AuthModule --> OperatorSession : "crea y lee"
AuthModule --> KhGovernanceCore : "resuelve roles editoriales"
```

**Fuentes del diagrama**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:104-185](file://src/lib/auth.ts#L104-L185)
- [src/lib/kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/kh-governance-core.mjs:284-293](file://src/lib/kh-governance-core.mjs#L284-L293)

**Fuentes de sección**
- [src/lib/kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)
- [src/lib/kh-governance-core.mjs:284-293](file://src/lib/kh-governance-core.mjs#L284-L293)

### Escritura de la cookie formacion_op_session en Redis con TTL 86400

La sesión se escribe en Redis con la clave `frm:admin_session:<token>` y un TTL de 86400 segundos. La cookie se genera con:

- Nombre: `formacion_op_session`.
- Ruta: `/`.
- `HttpOnly`: sí.
- `SameSite`: `Lax`.
- `Max-Age`: 86400.
- `Secure`: solo si `APP_URL` comienza con `https://`.

Si Redis no está disponible, `createAdminSession` guarda el token en memoria local y lo devuelve, pero `getAdminSession` devuelve `null` porque no puede leerlo después. Esto implica que, sin Redis, la sesión puede fallar en solicitudes posteriores.

```mermaid
flowchart TD
Token["Generar token nanoid(48)"] --> RedisDisponible{"¿Redis disponible?"}
RedisDisponible --> |Si| EscribirTTL["Escribir frm:admin_session:token con TTL 86400"]
RedisDisponible --> |No| TokenSolo["Devolver token sin persistencia"]
EscribirTTL --> Cookie["adminSessionCookie(token)"]
TokenSolo --> Cookie
Cookie --> Respuesta["Set-Cookie formacion_op_session"]
```

**Fuentes del diagrama**
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)
- [src/lib/redis.ts:58-66](file://src/lib/redis.ts#L58-L66)

**Fuentes de sección**
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Lectura posterior por rutas protegidas

Las páginas operativas y las rutas `api/operacion/*` deben leer la cookie y validar la sesión antes de procesar datos sensibles. Los patrones observados incluyen:

- Extraer el token con `getAdminSessionToken(cookieHeader)`.
- Validar con `validateAdminSession(token)`.
- Opcionalmente cargar la sesión completa con `getAdminSession(token)` para acceder a `role`, `editorialRoles`, `marcas` y `programas`.

Ejemplos visibles en el código:

- `src/pages/operacion/index.astro` valida la sesión antes de renderizar el dashboard.
- `src/components/PortalLayout.astro` valida la sesión antes de renderizar el layout.
- Páginas como `src/pages/operacion/asistencia.astro` y `src/pages/operacion/cursos/[slug].astro` aplican la misma validación.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant PaginaProtegida as "Página /operacion/*"
participant Auth as "lib/auth.ts"
participant Redis as "Redis"
Navegador->>PaginaProtegida : "GET /operacion con Cookie formacion_op_session"
PaginaProtegida->>Auth : "getAdminSessionToken(cookie)"
Auth-->>PaginaProtegida : "token"
PaginaProtegida->>Auth : "validateAdminSession(token)"
Auth->>Redis : "get admin_session : token"
Redis-->>Auth : "payload o null"
Auth-->>PaginaProtegida : "true o false"
PaginaProtegida-->>Navegador : "Panel operativo o redirección"
```

**Fuentes del diagrama**
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/lib/auth.ts:147-185](file://src/lib/auth.ts#L147-L185)

**Fuentes de sección**
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/lib/auth.ts:147-185](file://src/lib/auth.ts#L147-L185)

### Invalidación en logout

El cierre de sesión realiza tres acciones:

1. Extrae el token de la cookie.
2. Intenta eliminar la clave de Redis.
3. Limpia la cookie enviando `Max-Age=0`.

Si la eliminación en Redis falla, el endpoint aún responde con éxito, porque la llamada está protegida por `.catch(() => {})`. Esto es intencional: el cierre debe ser amigable incluso si Redis no responde.

```mermaid
flowchart TD
Request["POST /api/operacion/logout"] --> ExtraerToken["Extraer token de Cookie formacion_op_session"]
ExtraerToken --> DestruirSesion["destroyAdminSession(token)"]
DestruirSesion --> LimpiarCookie["clearAdminCookie()"]
LimpiarCookie --> RespuestaOk["Respuesta { ok: true }"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)

**Fuentes de sección**
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/components/OperacionSidebar.astro:424-427](file://src/components/OperacionSidebar.astro#L424-L427)

### Qué ocurre cuando Redis no responde

El módulo `redis.ts` implementa degradación silenciosa:

- `getRedis()` mantiene un estado `connectionFailed`.
- Si las reintentos superan cinco intentos, desactiva el cliente.
- `pingRedis()` devuelve `false` cuando no hay conexión.
- `cacheGet`, `cacheSet` y `cacheInvalidatePattern` devuelven valores neutros sin propagar errores.

Para la sesión operativa, esto tiene consecuencias importantes:

- `createAdminSession` puede devolver un token sin escribirlo en Redis.
- `getAdminSession` devuelve `null` cuando no puede leer Redis.
- `validateAdminSession` devuelve `false`.
- Las rutas protegidas pueden rechazar solicitudes válidas si Redis está caído.

Por tanto, Redis no es opcional para la sesión operativa; su caída degrada la funcionalidad a denegación de acceso.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/auth.ts:130-185](file://src/lib/auth.ts#L130-L185)

## Análisis de dependencias

El siguiente diagrama muestra las dependencias directas entre los módulos involucrados en la sesión operativa.

```mermaid
graph TB
Auth["lib/auth.ts"] --> Redis["lib/redis.ts"]
Auth --> Governance["lib/kh-governance-core.mjs"]
ApiLogin["pages/api/operacion/login.ts"] --> Auth
ApiLogout["pages/api/operacion/logout.ts"] --> Auth
LoginAstro["pages/operacion/login.astro"] --> Auth
Sidebar["components/OperacionSidebar.astro"] --> ApiLogout
PortalLayout["components/PortalLayout.astro"] --> Auth
Dashboard["pages/operacion/index.astro"] --> Auth
```

**Fuentes del diagrama**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/operacion/login.astro:1-9](file://src/pages/operacion/login.astro#L1-L9)
- [src/components/OperacionSidebar.astro:343-427](file://src/components/OperacionSidebar.astro#L343-L427)
- [src/components/PortalLayout.astro:1-30](file://src/components/PortalLayout.astro#L1-L30)
- [src/pages/operacion/index.astro:1-9](file://src/pages/operacion/index.astro#L1-L9)

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/kh-governance-core.mjs:207-251](file://src/lib/kh-governance-core.mjs#L207-L251)

## Consideraciones de rendimiento

La sesión operativa tiene características de rendimiento relevantes:

| Operación | Complejidad típica | Observación |
|---|---|---|
| `getConfiguredOperators` | Constante por proceso | Se ejecuta por solicitud y parsea `OPERADORES_JSON_B64`. |
| `verifyOperatorCredentials` | Lineal sobre operadores configurados | Depende del número de entradas en `OPERADORES_JSON_B64`. |
| `bcrypt.compare` | Costoso | Debe usarse con hashes seguros en producción. |
| `createAdminSession` | Constante | Un write en Redis con TTL. |
| `getAdminSession` | Constante | Un read en Redis con prefijo `frm:`. |
| `normalizeEditorialRoles` | Constante pequeña | Normaliza pocos campos por sesión. |

Recomendaciones:

- Mantener `OPERADORES_JSON_B64` pequeño y estable.
- Evitar cambios frecuentes de operadores en producción.
- Preferir `ADMIN_PASS_HASH` sobre `ADMIN_PASS` en producción.
- Monitorear la disponibilidad de Redis, porque su caída invalida sesiones activas.
- No almacenar secretos planos en logs ni respuestas.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Credenciales inválidas

Si `user` o `pass` están vacíos, el endpoint responde con estado 400 y el mensaje `Usuario y contraseña requeridos.`. Si el usuario existe pero la contraseña no coincide, responde con estado 401 y el mensaje `Credenciales inválidas.`.

Ejemplo de respuesta de error:

```json
{
  "ok": false,
  "error": "Credenciales inválidas."
}
```

### Rol insuficiente

Un rol insuficiente no suele aparecer directamente en el login, sino en operaciones editoriales. Por ejemplo, `evaluateEditorialTransition` devuelve códigos como `editorial_role_forbidden` o `maturity_role_forbidden` cuando el operador no tiene la capacidad requerida.

Ejemplo conceptual de respuesta de autorización fallida:

```json
{
  "ok": false,
  "status": 403,
  "code": "editorial_role_forbidden",
  "error": "Tu rol editorial no puede ejecutar la transición solicitada."
}
```

### Sesión expirada

Si la cookie `formacion_op_session` existe pero la clave `frm:admin_session:<token>` ya no está en Redis, `getAdminSession` devuelve `null` y `validateAdminSession` devuelve `false`. Las páginas protegidas deben redirigir a `/operacion/login`.

### Redis no responde

Si Redis no responde:

- `pingRedis()` devuelve `false`.
- `getRedis()` puede devolver `null`.
- `getAdminSession` devuelve `null`.
- Las rutas protegidas niegan acceso.
- El login puede crear un token sin persistencia, pero la siguiente solicitud fallará.

### Cookies sin SameSite o dominio incorrecto

La cookie se genera con `SameSite=Lax` y `Path=/`. Si el navegador bloquea la cookie, revisa:

- Que la solicitud sea del mismo sitio o use `SameSite=None` con `Secure`.
- Que `APP_URL` empiece con `https://` para activar `Secure`.
- Que el dominio coincida con el dominio real del despliegue.
- Que nginx no elimine o modifique la cabecera `Set-Cookie`.

### Problemas comunes de configuración

| Síntoma | Causa probable | Acción |
|---|---|---|
| Login siempre falla | `ADMIN_PASS_HASH` vacío y `ADMIN_PASS` incorrecto | Configurar `ADMIN_PASS_HASH` con un hash bcrypt válido. |
| Todos los usuarios son `superadmin` | `role` inválido en `OPERADORES_JSON_B64` | Usar `superadmin`, `revisor` u `operador`. |
| Roles editoriales vacíos | Falta `editorialRole` o `editorialRoles` | Incluir al menos uno de los campos esperados. |
| Sesión no sobrevive al recargar | Redis caído o clave mal formada | Verificar `REDIS_URL` y prefijo `REDIS_KEY_PREFIX`. |
| Logout no elimina sesión | Redis caído | El endpoint responde `ok: true`, pero la sesión puede quedar huérfana. |

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:15-33](file://src/pages/api/operacion/login.ts#L15-L33)
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)
- [src/lib/auth.ts:104-208](file://src/lib/auth.ts#L104-L208)
- [src/lib/redis.ts:36-84](file://src/lib/redis.ts#L36-L84)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)

## Rotación de credenciales y limpieza de sesiones

### Rotación de ADMIN_PASS_HASH

La rotación debe seguir estos pasos:

1. Generar un nuevo hash bcrypt para la nueva contraseña.
2. Actualizar `ADMIN_PASS_HASH` en el entorno.
3. Asegurar que `ADMIN_USER` permanezca estable.
4. Notificar a los operadores que deben volver a iniciar sesión.
5. Verificar que `/api/operacion/login` responda correctamente con la nueva contraseña.
6. Confirmar que la cookie `formacion_op_session` se actualiza tras el nuevo login.

Si se usa `OPERADORES_JSON_B64`, también se pueden actualizar `passwordHash` por operador individual. En ese caso, la prioridad es:

1. `passwordHash` del operador.
2. `passwordPlain` del operador.
3. `ADMIN_PASS_HASH` global.
4. `ADMIN_PASS` como último respaldo.

### Limpieza de claves de sesión

Las claves de sesión viven en Redis con prefijo `frm:`. Para limpiar sesiones:

- Eliminar manualmente `frm:admin_session:*` si se requiere revocación inmediata.
- Esperar el TTL de 86400 segundos para expiración natural.
- Llamar a `/api/operacion/logout` para invalidar la sesión activa.
- Recordar que la limpieza manual no borra cookies antiguas en el navegador; el navegador debe recibir `Max-Age=0`.

### Revocación selectiva

Si un operador debe perder acceso inmediatamente:

- Eliminar su entrada de `OPERADORES_JSON_B64`.
- O cambiar su `passwordHash` a un valor inválido.
- O borrar su clave `frm:admin_session:<token>` en Redis.

**Fuentes de sección**
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)
- [src/lib/redis.ts:58-66](file://src/lib/redis.ts#L58-L66)

## Prácticas recomendadas para staging y producción

### Producción

- Configurar `ADMIN_PASS_HASH` con un hash bcrypt generado fuera del código.
- No usar `ADMIN_PASS` como contraseña principal.
- Activar HTTPS para que `Secure` se aplique automáticamente.
- Usar un `REDIS_URL` estable y monitoreado.
- Definir `REDIS_KEY_PREFIX` de forma consistente entre entornos.
- Limitar el acceso a `/operacion` por IP o proxy si es posible.
- Registrar accesos fallidos sin exponer contraseñas.
- Revisar regularmente las sesiones activas en Redis.

### Staging

- Permitir `ADMIN_PASS` temporalmente solo para pruebas rápidas.
- Usar un Redis aislado para evitar contaminación con producción.
- Simular errores de Redis para verificar degradación.
- Probar rotación de credenciales antes de promover a producción.
- Validar que `SameSite=Lax` funcione en el dominio de staging.
- Documentar las cuentas de prueba y eliminarlas al cerrar la rama.

### Seguridad adicional

- Nunca incluir `ADMIN_PASS_HASH` en repositorios públicos.
- Nunca exponer `formacion_op_session` en logs.
- No confiar únicamente en la cookie; validar siempre en el servidor.
- Aplicar políticas de expiración corta para operadores temporales.
- Separar permisos editoriales de permisos operativos mediante `editorialRoles`.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Conclusión

La sesión de operador del BFF Astro es un mecanismo independiente del acceso de estudiante y está diseñado exclusivamente para personal editorial e institucional que accede a `/operacion`. Su seguridad depende de tres pilares:

1. Validación estricta de credenciales con `bcryptjs` y respaldo controlado por `ADMIN_PASS_HASH` o `ADMIN_PASS`.
2. Persistencia de sesión en Redis con nombre de cookie `formacion_op_session` y TTL de 86400 segundos.
3. Resolución precisa de roles editoriales mediante `kh-governance-core.mjs`, que transforma valores simples en un conjunto normativo de capacidades.

El flujo completo va desde `/operacion/login` hasta `/api/operacion/login`, pasando por `lib/auth.ts`, `lib/redis.ts` y `lib/kh-governance-core.mjs`. Las páginas protegidas y las rutas `api/operacion/*` consumen la sesión leyendo la cookie y validándola contra Redis. El cierre de sesión invalida la clave de Redis y limpia la cookie, aunque tolera fallos silenciosos para no romper la experiencia del operador.

Los riesgos principales son la dependencia de Redis, la configuración de cookies y la calidad de las credenciales. Con `ADMIN_PASS_HASH`, Redis estable, HTTPS activo y roles editoriales bien definidos, el panel operativo puede operar de forma segura tanto en staging como en producción.