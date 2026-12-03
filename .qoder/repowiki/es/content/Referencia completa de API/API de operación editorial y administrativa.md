# API de operación editorial y administrativa

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/lib/kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [src/lib/kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
- [src/lib/kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [src/lib/kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [src/pages/api/operacion/sync-reservas.ts](file://src/pages/api/operacion/sync-reservas.ts)
- [src/pages/api/operacion/aliados.ts](file://src/pages/api/operacion/aliados.ts)
- [src/pages/api/operacion/comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [src/pages/api/operacion/licencias.ts](file://src/pages/api/operacion/licencias.ts)
- [src/pages/api/operacion/asistente-cohorte.ts](file://src/pages/api/operacion/asistente-cohorte.ts)
- [src/pages/api/operacion/cursos/programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [src/pages/api/operacion/cursos/modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [src/pages/api/operacion/cursos/lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por área operativa](#analisis-detallado-por-area-operativa)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe el conjunto de APIs operativas expuestas por el BFF Astro 7 que sirve el portal `formacion.iwage.co`. El sistema tiene dos entornos de ejecución separados:

- Un adaptador Node de Astro 7 con servidor SSR.
- Strapi 5 sobre PostgreSQL.

Ambos están detrás de un nginx configurado en el repositorio. No deben documentarse como una única aplicación.

Las operaciones editoriales y administrativas se agrupan en rutas bajo `src/pages/api/operacion`. Cada endpoint requiere autenticación mediante la cookie `formacion_op_session`, validada contra Redis, y aplica alcance de marca o programa según la sesión del operador. Los permisos editoriales derivados de `kh-governance-core` determinan qué transiciones, recursos y marcas puede operar cada rol.

Los roles operativos declarados son:

| Rol operativo | Alcance editorial implícito | Uso esperado |
|---|---|---|
| `superadmin` | Acceso transversal a todas las marcas y programas. Puede curar alianzas, licencias institucionales y publicar cambios críticos. | Administración central, auditoría y gobernanza. |
| `revisor` | Revisión técnica y editorial. Puede aprobar flujos editoriales y actualizar madurez técnica cuando los permisos editoriales lo permiten. | Revisores técnicos, revisores editoriales y coordinadores Hub. |
| `operador` | Operación limitada a marcas o programas explícitos en su sesión. Produce activos, gestiona ediciones y participa en el flujo editorial básico. | Productores, curadores y facilitadores autorizados. |

La sesión también incluye campos editoriales derivados: `editorialRoles`, `marcas`, `programas` y `canReviewEvidencias`. Estos valores provienen de `OPERADORES_JSON_B64` o `OPERADORES_JSON`, más el operador principal definido por `ADMIN_USER`, `ADMIN_PASS_HASH` o `ADMIN_PASS`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS` y `ADMIN_CAN_REVIEW_EVIDENCIAS`.

## Estructura del proyecto

El punto de entrada de esta documentación es el directorio `src/pages/api/operacion`. Las rutas se organizan por área funcional:

```mermaid
graph TB
BFF["BFF Astro 7<br/>SSR y endpoints /api"] --> Auth["Autenticación<br/>login y logout"]
BFF --> Aliados["Aliados y productores"]
BFF --> Comunidad["Comunidad y moderación"]
BFF --> Licencias["Licencias institucionales"]
BFF --> Cursos["Programa, módulos y lecciones"]
BFF --> Asistente["Asistente de cohorte"]
BFF --> SyncReservas["Sincronización con reservas"]
BFF --> Gobernanza["Gobernanza y auditoría"]
Auth --> Redis["Redis<br/>formacion_op_session"]
BFF --> Strapi["Strapi 5<br/>PostgreSQL"]
BFF --> Qdrant["Qdrant<br/>indexación vectorial"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [src/pages/api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/pages/api/operacion/asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Componentes centrales

### Autenticación de operador

El login acepta un cuerpo JSON con `user` y `pass`. Si faltan, devuelve `400`. Si las credenciales no coinciden, devuelve `401`. Si son válidas, crea una sesión en Redis y establece la cookie `formacion_op_session`. El logout destruye la sesión y limpia la cookie.

La sesión almacena:

| Campo | Tipo | Significado |
|---|---|---|
| `username` | cadena | Identificador del operador. |
| `role` | `superadmin \| revisor \| operador` | Rol operativo base. |
| `editorialRoles` | cadena[] | Roles editoriales normalizados por `kh-governance-core`. |
| `marcas` | cadena[] | Marcas permitidas. `*` permite todas. |
| `programas` | cadena[] | Programas o recursos permitidos. `*` permite todos. |
| `canReviewEvidencias` | booleano | Permite revisión de evidencias cuando está habilitado. |

La cookie usa `HttpOnly`, `SameSite=Lax`, `Path=/` y un tiempo de vida de 86 400 segundos. En entornos HTTPS, la cookie se marca `Secure`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente operativo"
participant Login as "POST /api/operacion/login"
participant Auth as "lib/auth.ts"
participant Redis as "Redis"
participant Respuesta as "Respuesta JSON"
Cliente->>Login : "user y pass"
Login->>Auth : "verifyOperatorCredentials(user, pass)"
Auth->>Auth : "parse OPERADORES_JSON o ADMIN_*"
Auth-->>Login : "OperatorSession o null"
Login->>Auth : "createAdminSession(operator)"
Auth->>Redis : "almacenar token con TTL 24 horas"
Redis-->>Auth : "ok"
Auth-->>Login : "token"
Login-->>Cliente : "ok=true, role, Set-Cookie formacion_op_session"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/lib/auth.ts:195-208](file://src/lib/auth.ts#L195-L208)

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Sincronización con reservas

`POST /api/operacion/sync-reservas` ejecuta `syncAllFormacionToReservas`. Requiere uno de estos mecanismos:

1. Sesión de operador válida en `formacion_op_session`.
2. Encabezado `x-sync-token` igual al valor de `RESERVAS_SYNC_TOKEN`.

La comparación del token usa `timingSafeEqual` para evitar fugas temporales. Si falla cualquiera de los dos, devuelve `401`. La respuesta exitosa usa `200`; errores parciales pueden usar `207`.

```mermaid
flowchart TD
Inicio["POST /api/operacion/sync-reservas"] --> LeerCookie["Leer formacion_op_session"]
LeerCookie --> ValidarSesion{"¿Sesión válida?"}
ValidarSesion --> |No| LeerToken["Leer x-sync-token"]
LeerToken --> CompararToken{"Coincide con RESERVAS_SYNC_TOKEN?"}
CompararToken --> |No| Rechazar["401 Unauthorized"]
CompararToken --> |Si| Ejecutar["syncAllFormacionToReservas()"]
ValidarSesion --> |Si| Ejecutar
Ejecutar --> Exitoso{"¿Éxito parcial o total?"}
Exitoso --> |Sí| RetornoOk["200 u 207 con ok"]
Exitoso --> |No| RetornoError["500 con error"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/sync-reservas.ts:6-35](file://src/pages/api/operacion/sync-reservas.ts#L6-L35)

**Fuentes de sección**
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)

### Aliados

`GET /api/operacion/aliados` carga marcas, productores y, solo para `superadmin`, licencias institucionales. Cada elemento se filtra por `operatorMatchesResourceBrand`.

`POST /api/operacion/aliados` soporta acciones:

| Acción | Requisito | Comportamiento |
|---|---|---|
| `upsert_marca_aliado` | `superadmin` | Crea o actualiza `marcas-origen` y registra auditoría editorial. |
| `set_confianza` | `superadmin` | Actualiza `nivel_confianza` y `estado_curaduria`. |
| `upsert_productor` | Marca autorizada | Crea o actualiza `perfiles-productores`. |
| `link_recurso_productores` | Capacidad `edit_resource_draft` | Vincula productores a un recurso publicado o borrador. |

Las acciones de curaduría registran auditoría mediante `recordGovernanceAudit` con acción `cambio_curaduria_marca` o `cambio_confianza_aliado`.

**Fuentes de sección**
- [src/pages/api/operacion/aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [src/lib/kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)

### Comunidad

`GET /api/operacion/comunidad` lista contribuciones filtradas por `estado_moderacion`. Solo muestra elementos cuyo recurso pertenece a la marca o programa del operador.

`POST /api/operacion/comunidad` modera una contribución por `codigo`. Si el nuevo estado es `publicada` o `resuelta`, exige consentimiento vigente. La actualización registra auditoría con acción `moderacion_comunidad`.

**Fuentes de sección**
- [src/pages/api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [src/lib/kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)

### Licencias institucionales

`GET /api/operacion/licencias` requiere `superadmin` o `revisor`. Devuelve licencias, matriculas y certificados consolidados en resúmenes por licencia.

`POST /api/operacion/licencias` requiere `superadmin` y soporta:

| Acción | Entrada clave | Salida relevante |
|---|---|---|
| `create_licencia` | `organizacion_nombre`, `tipo_entidad`, `recursoSlugs`, `cupo_maximo` | Licencia creada y código de redención único. |
| `set_estado` | `codigo`, `estado` | Estado actualizado. |
| `assign_seat` | `codigo`, `email`, `nombre` | Activación de asiento y concesión. |
| `revoke_seat` | `codigo`, `email` | Revocación de asiento y evento `grant.revoked`. |

El código de redención se almacena como hash SHA-256 con prefijo `inst-v1:`. La respuesta advierte guardar el código original porque solo su hash queda persistente.

**Fuentes de sección**
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### Asistente de cohorte

`POST /api/operacion/asistente-cohorte` recibe `programaSlug`, `recursoSlug` y `query`. Filtra entregas y recursos por alcance editorial. Luego calcula diagnósticos de cohortes y, si hay chunks autorizados en Qdrant, construye una respuesta copiloto aumentada sin calificación automática.

La respuesta indica:

| Campo | Significado |
|---|---|
| `mode` | Modo de asistencia. |
| `nonResolutive` | La respuesta no resuelve matrícula ni entrega. |
| `autoGradingDisabled` | No evalúa automáticamente. |
| `qdrantAvailable` | Indica disponibilidad del índice vectorial autorizado. |
| `diagnostics` | Diagnóstico agregado de cohortes. |
| `assistant` | Respuesta generada a partir de chunks autorizados. |

**Fuentes de sección**
- [src/pages/api/operacion/asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)

### Cursos: programa, módulos y lecciones

#### Programa

`POST /api/operacion/cursos/programa` valida sesión de administrador, acepta `application/json` o `multipart/form-data`, sube portada JPG/PNG/WEBP/AVIF hasta 5 MB, valida el payload, verifica colisión de slug entre versión publicada y borrador, y luego crea o actualiza `programas`.

#### Módulos

`POST /api/operacion/cursos/modulos` soporta `create`, `update`, `reorder` y `delete`. El reordenamiento calcula intercambios y actualiza varios módulos en paralelo.

#### Lecciones

`POST /api/operacion/cursos/lecciones` soporta `create`, `update`, `reorder` y `delete`. Si el slug ya existe y no fue provisto explícitamente, se genera un sufijo temporal corto.

Estos tres endpoints usan `getAdminSessionToken` y `validateAdminSession` directamente, en lugar de `requireOperator`. Esto refleja un patrón histórico donde el Studio de cursos opera con la sesión administrativa directa.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)

## Vista general de la arquitectura

```mermaid
graph TB
Operador["Operador humano"] --> Nginx["nginx.conf"]
Nginx --> Astro["BFF Astro 7"]
Astro --> AuthCore["lib/auth.ts"]
Astro --> Governance["kh-governance-core.mjs"]
Astro --> Aliados["operacion/aliados.ts"]
Astro --> Comunidad["operacion/comunidad.ts"]
Astro --> Licencias["operacion/licencias.ts"]
Astro --> Cursos["operacion/cursos/*"]
Astro --> Asistente["operacion/asistente-cohorte.ts"]
Astro --> Sync["operacion/sync-reservas.ts"]
AuthCore --> Redis["Redis"]
Governance --> Audit["kh-governance-audit.ts"]
Audit --> Strapi["Strapi 5"]
Aliados --> Strapi
Comunidad --> Strapi
Licencias --> Strapi
Cursos --> Strapi
Asistente --> Strapi
Asistente --> Qdrant["Qdrant"]
Sync --> Reservas["app_reservas"]
```

**Fuentes del diagrama**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-823](file://src/lib/kh-governance-core.mjs#L1-L823)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)
- [src/pages/api/operacion/aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [src/pages/api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/pages/api/operacion/asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)

## Análisis detallado por área operativa

### Área de autenticación

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `POST` | `/api/operacion/login` | Ninguna | `{ user, pass }` | `{ ok, role }` + `Set-Cookie formacion_op_session` | `400` usuario o contraseña faltantes; `401` credenciales inválidas; `500` error interno. |
| `POST` | `/api/operacion/logout` | Cookie `formacion_op_session` | Ninguno | `{ ok: true }` + cookie vacía | `200` incluso si la sesión ya no existe. |

La cookie se define por `ADMIN_COOKIE_NAME`, con valor predeterminado `formacion_op_session`. El nombre debe coincidir con el cliente operativo.

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Área de sincronización con reservas

| Método | Ruta | Autenticación | Encabezados | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|---|
| `POST` | `/api/operacion/sync-reservas` | Sesión `formacion_op_session` **o** `x-sync-token` | `x-sync-token` | Ninguno | `{ ok, ... }` con `200` o `207` | `401` si falta ambos factores; `500` si falla la sincronización. |

Precaución: en producción, `RESERVAS_SYNC_TOKEN` debe tratarse como secreto. No expongas el encabezado en logs ni en URLs compartidas.

**Fuentes de sección**
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)

### Área de aliados

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `GET` | `/api/operacion/aliados` | `formacion_op_session` | Ninguno | `{ ok, isSuperadmin, marcas, productores, licencias }` | `401` sin sesión; `500` error de carga. |
| `POST` | `/api/operacion/aliados` | `formacion_op_session` | `{ action, ... }` | `{ ok, marca, productor, linkedCount }` | `400` JSON inválido o campo requerido; `403` superadmin requerido; `404` marca o recurso no encontrado. |

Acciones críticas:

- `upsert_marca_aliado`: escritura en `marcas-origen`.
- `set_confianza`: cambio de confianza y curaduría.
- `upsert_productor`: escritura en `perfiles-productores`.
- `link_recurso_productores`: modificación de relación editorial.

**Fuentes de sección**
- [src/pages/api/operacion/aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [src/lib/kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)

### Área de comunidad

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `GET` | `/api/operacion/comunidad?estado=...` | `formacion_op_session` | Filtro opcional por `estado` | `{ ok, items }` | `401` sin sesión; `500` error de listado. |
| `POST` | `/api/operacion/comunidad` | `formacion_op_session` | `{ codigo, estado_moderacion?, rol_participante? }` | `{ ok, item }` | `400` JSON inválido o valores inválidos; `404` contribución no encontrada; `409` consentimiento revocado o faltante. |

La publicación o resolución de una contribución requiere `consentimiento_publicacion_at` vigente y sin revocación posterior.

**Fuentes de sección**
- [src/pages/api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [src/lib/kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)

### Área de licencias

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `GET` | `/api/operacion/licencias` | `superadmin` o `revisor` | Ninguno | `{ ok, licencias }` | `403` operador insuficiente; `500` error de consulta. |
| `POST` | `/api/operacion/licencias` | `superadmin` | `{ action, ... }` | `{ ok, licencia, cuposUsados, idempotent, codigo_redencion_unico }` | `400` JSON inválido o campo requerido; `403` rol insuficiente; `404` licencia no encontrada; `409` cupo excedido o licencia inactiva. |

Acciones críticas:

- `create_licencia`: creación de convenio institucional y almacenamiento seguro del código de redención como hash.
- `set_estado`: pausa, expiración o revocación del convenio.
- `assign_seat`: activación de asiento y emisión de concesión.
- `revoke_seat`: revocación de asiento y notificación de revocación.

**Fuentes de sección**
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### Área de asistente de cohorte

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `POST` | `/api/operacion/asistente-cohorte` | `formacion_op_session` | `{ programaSlug?, recursoSlug?, query? }` | `{ ok, mode, nonResolutive, autoGradingDisabled, qdrantAvailable, diagnostics, assistant }` | `400` JSON inválido; `500` error de diagnóstico o búsqueda. |

La respuesta no califica entregas ni modifica matrículas. Es una herramienta de diagnóstico y copiloto aumentado sobre chunks autorizados.

**Fuentes de sección**
- [src/pages/api/operacion/asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)

### Área de cursos

#### Programa

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `POST` | `/api/operacion/cursos/programa` | `formacion_op_session` | JSON o `multipart/form-data` con `action`, `documentId?`, `slug`, `portada?` | `{ ok, action, programa, publishStatus, deleted }` | `400` formato inválido o imagen rechazada; `401` sin sesión; `409` slug duplicado; `500` error de Strapi. |

#### Módulos

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `POST` | `/api/operacion/cursos/modulos` | `formacion_op_session` | `{ action, moduloDocumentId?, programaDocumentId?, orden?, direction? }` | `{ ok, action, modulo, updated }` | `400` campos faltantes o acción desconocida; `401` sin sesión; `500` error de Strapi. |

#### Lecciones

| Método | Ruta | Autenticación | Cuerpo | Respuesta | Errores comunes |
|---|---|---|---|---|---|
| `POST` | `/api/operacion/cursos/lecciones` | `formacion_op_session` | `{ action, leccionDocumentId?, moduloDocumentId?, slug?, orden?, direction? }` | `{ ok, action, leccion, updated }` | `400` campos faltantes o acción desconocida; `401` sin sesión; `409` slug duplicado; `500` error de Strapi. |

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)

### Área de gobernanza y auditoría

La gobernanza editorial se define en `kh-governance-core.mjs`. Los puntos relevantes para operaciones son:

- `EDITORIAL_ROLES`: nueve roles editoriales.
- `GOVERNANCE_CAPABILITIES`: capacidades como `edit_resource_draft`, `operate_editions`, `approve_technical_review`, `approve_pedagogical_gate_and_publish`, `archive_resource`, `retire_resource`, `update_maturity`, `update_production_state`.
- `ROLE_CAPABILITIES_MATRIX`: asignación de capacidades por rol.
- `normalizeEditorialRoles`: convierte `role`, `editorialRole` y `editorialRoles` en un conjunto válido.
- `deriveBaseRoleFromEditorialRoles`: determina `superadmin`, `revisor` u `operador` desde roles editoriales.
- `operatorMatchesResourceBrand`: valida alcance por marca o programa.
- `hasOperatorCapability`: valida capacidad editorial sobre un recurso.
- `evaluateEditorialTransition`: valida transición editorial completa.
- `evaluateMaturityTransition`: valida actualización independiente de madurez técnica.
- `buildGovernanceAuditPayload`: construye registro de auditoría.

`kh-governance-audit.ts` expone:

- `loadEditableResourceBundle`: carga paquete publicado o borrador según última actualización.
- `recordGovernanceAudit`: escribe en `registros-editoriales`.
- `listGovernanceAudit`: lista auditorías filtradas por recurso, marca o acción.

```mermaid
flowchart TD
Operador["Operador con sesión"] --> Capacidad{"¿Tiene capacidad editorial?"}
Capacidad --> |No| Rechazo["403 editorial_role_forbidden"]
Capacidad --> |Si| Marca{"¿Alcance de marca o programa?"}
Marca --> |No| RechazoMarca["403 operator_brand_forbidden"]
Marca --> |Si| Transicion{"¿Transición válida?"}
Transicion --> |No| RechazoTransicion["409 invalid_editorial_transition"]
Transicion --> |Si| Observaciones{"¿Requiere observaciones?"}
Observaciones --> |Sí y faltan| RechazoObs["400 observations_required"]
Observaciones --> |No| Compuerta{"¿Requiere compuerta pedagógica?"}
Compuerta --> |Sí y falla| RechazoGate["409 pedagogical_gate_failed"]
Compuerta --> |No| Aprobacion{"¿Requiere aprobación técnica?"}
Aprobacion --> |Sí y faltan criterios| RechazoTec["409 technical_criteria_required"]
Aprobacion --> |No| Exito["Transición aprobada"]
```

**Fuentes del diagrama**
- [src/lib/kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [src/lib/kh-governance-audit.ts:33-87](file://src/lib/kh-governance-audit.ts#L33-L87)

**Fuentes de sección**
- [src/lib/kh-governance-core.mjs:1-823](file://src/lib/kh-governance-core.mjs#L1-L823)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Análisis de dependencias

```mermaid
graph LR
Login["operacion/login.ts"] --> Auth["lib/auth.ts"]
Logout["operacion/logout.ts"] --> Auth
Auth --> Governance["kh-governance-core.mjs"]
Aliados["operacion/aliados.ts"] --> Governance
Aliados --> Audit["kh-governance-audit.ts"]
Comunidad["operacion/comunidad.ts"] --> Governance
Comunidad --> Audit
Licencias["operacion/licencias.ts"] --> LicenciasCore["kh-licencias-core.mjs"]
Licencias --> AliadosCore["kh-aliados-core.mjs"]
Asistente["operacion/asistente-cohorte.ts"] --> Governance
Sync["operacion/sync-reservas.ts"] --> Auth
CursosPrograma["cursos/programa.ts"] --> Auth
CursosModulos["cursos/modulos.ts"] --> Auth
CursosLecciones["cursos/lecciones.ts"] --> Auth
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-823](file://src/lib/kh-governance-core.mjs#L1-L823)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)
- [src/pages/api/operacion/aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [src/pages/api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/pages/api/operacion/asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita. Evita omitir `pagination.pageSize` en endpoints nuevos.
- `Promise.all` se usa para cargar datos independientes en aliados, licencias y asistentes. Úsalo con cuidado cuando las llamadas dependen unas de otras.
- La sesión de operador vive en Redis con TTL de 24 horas. Si Redis falla, `getAdminSession` devuelve `null` y la mayoría de endpoints devuelven `401`.
- La indexación Qdrant es opcional. El asistente de cohorte responde con `qdrantAvailable` y sigue funcionando con diagnóstico local.
- Las imágenes de portada tienen límite de 5 MB y tipos restringidos. Valida antes de subir a Strapi.
- Las auditorías editoriales se escriben en Strapi. Si fallan en modo estricto, la operación puede fallar; en modo no estricto, se registra un error suave.

## Guía de solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| `401 Unauthorized` en `/api/operacion/login` | `user` o `pass` faltantes | Enviar cuerpo JSON con ambos campos. |
| `401 Credenciales inválidas` | Usuario no existe o contraseña incorrecta | Verificar `OPERADORES_JSON_B64`, `OPERADORES_JSON`, `ADMIN_USER` y `ADMIN_PASS_HASH`. |
| `401` en endpoints protegidos | Cookie `formacion_op_session` ausente o expirada | Volver a hacer `POST /api/operacion/login`. |
| `403 operator_brand_forbidden` | El operador no tiene alcance sobre la marca o programa | Configurar `marcas` o `programas` en la sesión del operador. |
| `403 editorial_role_forbidden` | Falta capacidad editorial | Asignar `editorialRoles` válidos. |
| `409 pedagogical_gate_failed` | Compuerta pedagógica incompleta | Completar criterios pedagógicos antes de publicar. |
| `409 institutional_quota_exceeded` | Cupo máximo alcanzado | Ampliar `cupo_maximo` o revocar asientos inactivos. |
| `409 consent_revoked_or_missing` | Publicar sin consentimiento vigente | Solicitar consentimiento antes de publicar o resolver. |
| `500 Error guardando el curso en Strapi` | Error de conexión o validación de Strapi | Revisar logs de Strapi y configuración de entorno. |

**Fuentes de sección**
- [src/lib/auth.ts:104-209](file://src/lib/auth.ts#L104-L209)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [src/pages/api/operacion/licencias.ts:159-250](file://src/pages/api/operacion/licencias.ts#L159-L250)
- [src/pages/api/operacion/comunidad.ts:79-117](file://src/pages/api/operacion/comunidad.ts#L79-L117)

## Conclusión

El conjunto de APIs operativas combina tres capas claras:

1. Autenticación por cookie `formacion_op_session` respaldada por Redis.
2. Autorización por marca, programa y capacidades editoriales derivadas de `kh-governance-core`.
3. Persistencia en Strapi con auditoría editorial en `registros-editoriales`.

Las áreas documentadas cubren autenticación, sincronización con reservas, aliados, comunidad, licencias, asistente de cohorte, cursos (programa, módulos, lecciones), gobernanza y auditoría. Las rutas de importación Markdown, certificación por lote, entregas, matrículas manuales e indexación Qdrant siguen el mismo patrón: validar sesión, aplicar alcance editorial, validar entrada, escribir en Strapi y registrar auditoría cuando corresponde.

## Apéndices

### Precauciones de escritura en producción

- Nunca confíes únicamente en el frontend para validar permisos editoriales.
- Trata `RESERVAS_SYNC_TOKEN` como secreto.
- Guarda el código de redención institucional inmediatamente después de crear la licencia; solo su hash queda almacenado.
- Limita `upsert_marca_aliado` y `set_confianza` a `superadmin`.
- Usa `revoke_seat` con cuidado: revoca acceso y emite evento `grant.revoked`.
- Registra observaciones cuando la transición editorial lo requiera.
- Mantén `marcas` y `programas` en la sesión del operador alineados con la realidad de Iwagé Conocimiento.

### Guía de auditoría operativa

Cada acción crítica debe dejar rastro en `registros-editoriales`. Los campos mínimos incluyen:

| Campo | Descripción |
|---|---|
| `recurso_slug` | Identificador canónico del recurso o marca afectada. |
| `marca_slug` | Marca editorial asociada. |
| `accion` | Acción editorial registrada. |
| `usuario` | Operador que ejecutó la acción. |
| `observaciones` | Motivo técnico o editorial. |
| `metadata` | Datos estructurados de la operación. |
| `ocurrido_at` | Instante ISO de la operación. |

Para consultar auditorías, usa `listGovernanceAudit` con filtros por `recursoSlug`, `recursoDocumentId`, `marcaSlug` o `accion`. Los resultados se filtran nuevamente por `operatorMatchesResourceBrand` para respetar el alcance del operador consultador.

**Fuentes de sección**
- [src/lib/kh-governance-audit.ts:33-87](file://src/lib/kh-governance-audit.ts#L33-L87)
- [src/lib/kh-governance-core.mjs:782-823](file://src/lib/kh-governance-core.mjs#L782-L823)