# Operación editorial, administrativa y panel de operación

<cite>
**Archivos referenciados en este documento**
- [auth.ts](file://src/lib/auth.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [login.ts](file://src/pages/api/operacion/login.ts)
- [logout.ts](file://src/pages/api/operacion/logout.ts)
- [programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [ediciones.ts](file://src/pages/api/operacion/cursos/ediciones.ts)
- [importar-md.ts](file://src/pages/api/operacion/cursos/importar-md.ts)
- [certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
- [recursos-index.ts](file://src/pages/api/operacion/recursos/index.ts)
- [recursos-versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [recursos-relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [recursos-ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [recursos-readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [recursos-gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por subdominio](#analisis-detallado-por-subdominio)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe las rutas API del panel de operación editorial y administrativa del sistema de formación. El objetivo es que un operador pueda gestionar programas, módulos, lecciones, ediciones de cohorte, recursos de conocimiento, ofertas comerciales, versiones, relaciones semánticas, gobernanza editorial, importación desde Markdown, emisión masiva de certificados, indexación vectorial Qdrant, sincronización de reservas y operaciones administrativas como matriculas manuales, aliados, comunidad, licencias, asistente de cohorte y asistencia checkin.

El sistema se compone de dos entornos separados:

- Un BFF Astro 7 en servidor con renderizado del lado del servidor, adaptador `@astrojs/node` y Dockerfile en la raíz.
- Strapi 5 sobre PostgreSQL, con su propio Dockerfile dentro de `strapi/`.

Ambos están detrás de una configuración nginx compartida. Las rutas operativas viven bajo `src/pages/api/operacion/`, mientras que el panel visual está en `src/pages/operacion/`.

La autenticación del operador no debe confundirse con la sesión de estudiante. La sesión de operador usa bcrypt o contraseña plana según la configuración, Redis para la sesión, la cookie `formacion_op_session`, los roles base `superadmin`, `revisor` y `operador`, y roles editoriales derivados de `kh-governance-core.mjs`.

Las integraciones entre servicios firmados usan HMAC sobre una solicitud canónica definida en `src/lib/hmac.mjs`, con control de skew temporal. Solo se mencionan nombres de variables de entorno; nunca se incluyen valores secretos.

Los archivos privados, como evidencias y recursos protegidos, residen en `strapi/private-files/`, fuera de `strapi/public/uploads/`, y solo se exponen mediante endpoints del BFF con control de acceso. No existen URLs públicas directas a ese contenido.

## Estructura del proyecto

Las rutas operativas se agrupan por área funcional:

| Subdominio | Ruta base | Responsabilidad principal |
|---|---|---|
| Autenticación de operador | `/api/operacion/login` y `/api/operacion/logout` | Validar credenciales, crear sesión Redis, emitir cookie operativa. |
| Cursos | `/api/operacion/cursos/*` | Programa, módulos, lecciones, ediciones de cohorte, importación Markdown y emisión por lote de certificados. |
| Recursos | `/api/operacion/recursos/*` | Índice, versiones, relaciones, ofertas, readiness y gobernanza editorial. |
| Entregas | `/api/operacion/entregas/revisar.ts` | Revisión editorial de entregas prácticas. |
| Matrículas manuales | `/api/operacion/matriculas/manual.ts` | Creación manual de matrícula administrativa. |
| Aliados | `/api/operacion/aliados.ts` | Gestión editorial de aliados. |
| Comunidad | `/api/operacion/comunidad.ts` | Gestión editorial de contribuciones de comunidad. |
| Licencias | `/api/operacion/licencias.ts` | Gestión editorial de licencias institucionales. |
| Asistente cohorte | `/api/operacion/asistente-cohorte.ts` | Interacción del asistente con datos de cohorte. |
| Asistencia checkin | `/api/operacion/asistencia/checkin.ts` | Registro de asistencia presencial o virtual. |
| Indexación Qdrant | `/api/operacion/qdrant/indexar.ts` | Indexación vectorial de recursos para RAG. |
| Sincronización de reservas | `/api/operacion/sync-reservas.ts` | Sincronización programada con el servicio de reservas. |
| Emisión de certificados por lote | `/api/operacion/certificados/emitir.ts` | Emisión masiva de certificados verificables. |

```mermaid
graph TB
PanelOperacion["Panel operativo<br/>Astro SSR"] --> RutasOperacion["Rutas /api/operacion/*"]
RutasOperacion --> AuthLib["lib/auth.ts"]
RutasOperacion --> AuthRecursos["lib/operacion-recursos-auth.ts"]
RutasOperacion --> Strapi["Strapi 5<br/>PostgreSQL"]
RutasOperacion --> Reservas["Servicio de reservas"]
RutasOperacion --> Qdrant["Qdrant<br/>indexación vectorial"]
RutasOperacion --> Correos["Correo y notificaciones"]
RutasOperacion --> Auditoria["Gobernanza y auditoría"]
```

**Diagrama fuentes**
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

**Fuentes de sección**
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Componentes principales

### Sesión de operador

La sesión de operador se define en `src/lib/auth.ts`. Los campos clave son:

| Campo | Tipo | Significado |
|---|---|---|
| `username` | string | Nombre del operador. |
| `role` | `'superadmin' \| 'revisor' \| 'operador'` | Rol base del operador. |
| `editorialRoles` | string[] | Roles editoriales derivados de gobernanza. |
| `marcas` | string[] | Marcas permitidas por alcance. |
| `programas` | string[] | Programas permitidos por alcance. |
| `canReviewEvidencias` | boolean | Permiso explícito para revisar evidencias. |

La sesión se almacena en Redis con prefijo `REDIS_KEY_PREFIX` y expira en `SESSION_TTL`, que vale 86400 segundos. La cookie se llama `ADMIN_COOKIE_NAME`, cuyo valor por defecto es `formacion_op_session`.

Las credenciales pueden provenir de `OPERADORES_JSON_B64` o `OPERADORES_JSON`. Si no hay operadores configurados, el sistema crea un operador principal a partir de `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_PASS`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_MARCAS` y `ADMIN_PROGRAMAS`.

### Autorización de recursos operativos

`src/lib/operacion-recursos-auth.ts` centraliza la autorización específica de recursos:

| Función | Comportamiento |
|---|---|
| `opJson(body, status)` | Devuelve respuesta JSON con `Content-Type: application/json` y `Cache-Control: no-store`. |
| `requireOperator(request)` | Extrae la cookie, valida la sesión y devuelve `{ ok: true, session }` o error `401 Unauthorized`. |
| `assertOperatorBrandScope(session, recursoOrBrand)` | Verifica que el operador tenga alcance sobre la marca del recurso. Devuelve `403 operator_brand_forbidden` si falla. |
| `assertOperatorCapability(session, recursoOrBrand, capability)` | Combina verificación de marca y permiso editorial. Devuelve `403 editorial_role_forbidden` cuando falta capacidad. |

**Fuentes de sección**
- [auth.ts:12-19](file://src/lib/auth.ts#L12-L19)
- [auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [auth.ts:130-199](file://src/lib/auth.ts#L130-L199)
- [operacion-recursos-auth.ts:8-59](file://src/lib/operacion-recursos-auth.ts#L8-L59)

## Vista general de la arquitectura

Las rutas operativas siguen un patrón común:

1. El navegador envía una petición al BFF Astro.
2. La ruta extrae la cookie `formacion_op_session`.
3. `getAdminSession` recupera la sesión de Redis.
4. La ruta valida parámetros, cuerpo y contexto editorial.
5. La ruta escribe en Strapi mediante `strapiCreate`, `strapiUpdate` o `strapiDelete`.
6. Cuando corresponde, se actualizan reservas, se registra auditoría editorial o se emiten certificados.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Astro as "Ruta /api/operacion/*"
participant Auth as "lib/auth.ts"
participant Strapi as "Strapi 5"
participant Reservas as "Servicio de reservas"
Navegador->>Astro : POST /api/operacion/login
Astro->>Auth : verifyOperatorCredentials(user, pass)
Auth-->>Astro : OperatorSession o null
Astro->>Auth : createAdminSession(operator)
Auth-->>Astro : token Redis
Astro-->>Navegador : {ok : true, role} + Set-Cookie formacion_op_session
Navegador->>Astro : POST /api/operacion/cursos/programa
Astro->>Auth : validateAdminSession(cookie)
Auth-->>Astro : session o 401
Astro->>Strapi : strapiCreate o strapiUpdate
Strapi-->>Astro : programa guardado
Astro-->>Navegador : {ok : true, action, programa}
```

**Diagrama fuentes**
- [login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [auth.ts:130-199](file://src/lib/auth.ts#L130-L199)
- [programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)

## Análisis detallado por subdominio

### Autenticación de operador

#### POST `/api/operacion/login`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo esperado | `{ user: string, pass: string }` |
| Respuesta exitosa | `200 { ok: true, role }` más `Set-Cookie: formacion_op_session=<token>` |
| Errores comunes | `400` usuario o contraseña faltantes, `401` credenciales inválidas, `500` error validando sesión operativa |
| Autenticación | Ninguna previa; valida contra `verifyOperatorCredentials` |

El endpoint valida ambos campos, verifica credenciales, crea sesión en Redis y devuelve la cookie. La cookie incluye `HttpOnly`, `SameSite=Lax`, `Path=/` y `Max-Age=86400`. Si `APP_URL` comienza con `https://`, también se añade `Secure`.

#### POST `/api/operacion/logout`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | Opcional |
| Respuesta exitosa | `200 { ok: true }` más `Set-Cookie: formacion_op_session=` con `Max-Age=0` |
| Errores comunes | `500` si la destrucción de sesión falla internamente |

El endpoint elimina la sesión de Redis sin propagar errores y limpia la cookie.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/login"]) --> LeerCuerpo["Leer JSON"]
LeerCuerpo --> ValidarCampos{"user y pass presentes?"}
ValidarCampos --> |No| Error400["400 Usuario y contraseña requeridos."]
ValidarCampos --> |Si| Verificar["verifyOperatorCredentials"]
Verificar --> CredencialesValidas{"Credenciales válidas?"}
CredencialesValidas --> |No| Error401["401 Credenciales inválidas."]
CredencialesValidas --> |Si| CrearSesion["createAdminSession"]
CrearSesion --> Cookie["adminSessionCookie"]
Cookie --> Respuesta["200 {ok:true, role} + Set-Cookie"]
```

**Diagrama fuentes**
- [login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [auth.ts:195-208](file://src/lib/auth.ts#L195-L208)

**Fuentes de sección**
- [login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [auth.ts:130-199](file://src/lib/auth.ts#L130-L199)

### Cursos

#### POST `/api/operacion/cursos/programa`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Contenido | `application/json` o `multipart/form-data` |
| Campos importantes | `action`, `documentId`, `slug`, `titulo`, `requiere_pago`, `certificable`, `requiereAsistencia`, `requierePracticaAprobada`, `requiereRubrica4N`, `requiereReflexionMetacognitiva`, `portada` |
| Respuesta exitosa | `200 { ok: true, action, programa, publishStatus }` |
| Errores comunes | `400` formato inválido o campo obligatorio faltante, `401` no autorizado, `409` slug duplicado, `500` error guardando en Strapi |
| Autenticación | `validateAdminSession` sobre cookie |

Soporta creación, actualización y eliminación. Si se envía imagen `portada`, valida tamaño máximo de 5 MB y MIME permitido: `image/jpeg`, `image/png`, `image/webp`, `image/avif`. Antes de guardar, busca colisión de `slug` tanto en estado publicado como borrador.

#### POST `/api/operacion/cursos/modulos`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ action, moduloDocumentId?, documentId?, programaDocumentId?, orden? }` |
| Acciones | `create`, `update`, `reorder`, `delete` |
| Respuesta exitosa | `200 { ok: true, action, modulo }` o `{ updated }` en reorden |
| Errores comunes | `400` acción no soportada o campos faltantes, `401` no autorizado, `500` error gestionando módulo en Strapi |
| Autenticación | `validateAdminSession` sobre cookie |

El reorden calcula intercambios con `computeReorderSwap` y actualiza todos los órdenes en paralelo.

#### POST `/api/operacion/cursos/lecciones`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ action, leccionDocumentId?, documentId?, moduloDocumentId?, orden?, slug? }` |
| Acciones | `create`, `update`, `reorder`, `delete` |
| Respuesta exitosa | `200 { ok: true, action, leccion }` |
| Errores comunes | `400` JSON inválido o campos faltantes, `409` slug duplicado, `401` no autorizado, `500` error gestionando lección en Strapi |
| Autenticación | `validateAdminSession` sobre cookie |

Si el slug ya existe y no fue provisto explícitamente, el endpoint genera un sufijo numérico corto para evitar colisiones.

#### POST `/api/operacion/cursos/ediciones`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ action, programaDocumentId?, edicionDocumentId?, codigo?, syncReservas? }` |
| Acciones | `create`, `update`, `sync`, `delete` |
| Respuesta exitosa | `200 { ok: true, action, edicion, syncResult }` |
| Errores comunes | `400` JSON inválido o campos faltantes, `404` programa o edición no encontrado, `409` código duplicado, `500` error gestionando edición o sincronización |
| Autenticación | `validateAdminSession` sobre cookie |

La acción `sync` carga el programa, opcionalmente la edición, ejecuta `syncProgramaToReservas`, resuelve el recurso de reservas y consulta disponibilidad futura con un timeout de 5 segundos.

#### POST `/api/operacion/cursos/importar-md`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ programaDocumentId: string, markdown: string, dryRun?: boolean }` |
| Respuesta exitosa | `200 { ok: true, dryRun, stats?, modulos?, createdModulos, createdLecciones, createdBloques }` |
| Errores comunes | `400` JSON inválido o `programaDocumentId` faltante, `404` programa no encontrado, `500` error importando curso desde Markdown |
| Autenticación | `validateAdminSession` sobre cookie |

En modo `dryRun`, solo analiza el Markdown y devuelve estadísticas y estructura propuesta. En modo real, crea módulos y lecciones publicados, calcula órdenes y ajusta slugs conflictivos.

#### POST `/api/operacion/cursos/certificados-lote`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ programaDocumentId: string, edicionDocumentId?: string }` |
| Respuesta exitosa | `200 { ok: true, emitidos, yaCertificados, noElegibles, omitidosEstado, errores }` |
| Errores comunes | `400` JSON inválido o `programaDocumentId` faltante, `500` error ejecutando emisión masiva de certificados |
| Autenticación | `validateAdminSession` sobre cookie |

Consulta matrículas con paginación de 200 registros y aplica `issueCertificateForMatricula`. Clasifica resultados en emitidos, ya existentes, no elegibles, omitidos por estado y errores por matrícula.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/cursos/importar-md"]) --> Autenticar["validateAdminSession"]
Autenticar --> Validar["programaDocumentId presente"]
Validar --> CargarPrograma["Cargar programa draft o published"]
CargarPrograma --> Parsear["parseCourseMarkdown"]
Parsear --> DryRun{"dryRun?"}
DryRun --> |Si| Estadisticas["Devolver stats y modulos"]
DryRun --> |No| IterarModulos["Crear modulos publicados"]
IterarModulos --> IterarLecciones["Crear lecciones publicadas"]
IterarLecciones --> Contabilizar["Contar modulos, lecciones y bloques"]
Contabilizar --> Respuesta["200 {ok:true, created...}"]
```

**Diagrama fuentes**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)

**Fuentes de sección**
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)

### Recursos

#### GET `/api/operacion/recursos`

| Elemento | Detalle |
|---|---|
| Método | GET |
| Parámetros | `slug?` |
| Respuesta exitosa | `200 { ok: true, recurso? }` o `200 { ok: true, recursos: [...] }` |
| Errores comunes | `401` no autorizado, `404` recurso no encontrado, `500` error consultando recursos |
| Autenticación | `requireOperator` |

Si se pasa `slug`, carga el bundle completo y evalúa `readiness`. Si no, lista hasta 100 recursos publicados y 100 borradores, filtra por marca del operador y agrega oferta principal y prontitud.

#### POST `/api/operacion/recursos`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | Metadatos de recurso, incluyendo `titulo`, `slug` o `documentId`, `tipo_recurso`, `modalidad_entrega`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, `marcaSlug` o `marcaDocumentId`, `programaSlug` o `programaDocumentId` |
| Respuesta exitosa | `200 { ok: true, recurso, readiness, reservasSync }` |
| Errores comunes | `400` campos inválidos o metadatos pedagógicos incorrectos, `401` no autorizado, `403` rol editorial insuficiente, `409` transición de estado editorial prohibida, `500` error guardando recurso |
| Autenticación | `requireOperator` |

Valida tipos, modalidades, licencias, niveles de madurez y estados editoriales. Escanea contenido VAK prohibido. Para operadores no superadmin, prohíbe cambiar `estado_editorial` fuera del flujo auditado y restringe cambios de `madurez_tecnica`. Al guardar, registra auditoría editorial y sincroniza con reservas cuando corresponde.

#### POST `/api/operacion/recursos/versiones`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ recursoSlug?, recursoDocumentId?, semver?, versionDocumentId?, estado?, titulo_version?, changelog?, es_vigente? }` |
| Respuesta exitosa | `200 { ok: true, version, readiness }` |
| Errores comunes | `400` JSON inválido, `semver` inválido o estado inválido, `404` recurso no encontrado, `403` permiso insuficiente, `500` error gestionando versión del recurso |
| Autenticación | `requireOperator` |

Al marcar una versión como vigente, desmarca la versión vigente anterior y archiva la anterior publicada. Registra auditoría de cambio de versión.

#### GET y POST y DELETE `/api/operacion/recursos/relaciones`

| Elemento | Detalle |
|---|---|
| Métodos | GET, POST, DELETE |
| Parámetros GET | `recursoSlug?` |
| Cuerpo POST | `{ origenSlug?, origenDocumentId?, destinoSlug?, destinoDocumentId?, tipo_relacion, orden?, notas? }` |
| Cuerpo DELETE | `{ documentId }` |
| Respuesta exitosa | `200 { ok: true, relaciones }`, `{ relacion }` o `{ deleted }` |
| Errores comunes | `400` JSON inválido o campos faltantes, `404` recurso o relación no encontrado, `409` ciclo detectado, referencia propia o relación duplicada, `403` permiso insuficiente |
| Autenticación | `requireOperator` |

Los tipos válidos son `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by` y `related_to`. La creación valida grafo DAG y registra auditoría.

#### POST `/api/operacion/recursos/ofertas`

| Elemento | Detalle |
|---|---|
| Método | POST |
| Cuerpo | `{ recursoSlug, codigo, disponibilidad_comercial?, version_scope?, es_gratuita?, precio_cop?, comision_override_pct?, vigencia_dias?, entitlement_requerido?, reservas_recurso_slug?, reservas_aliado_id? }` |
| Respuesta exitosa | `200 { ok: true, oferta, readiness, reservasSync }` |
| Errores comunes | `400` JSON inválido o campos inválidos, `409` preventa prohibida en V1 o recurso no listo, `404` recurso no encontrado, `403` permiso insuficiente, `500` error guardando oferta comercial |
| Autenticación | `requireOperator` |

`preventa` está prohibida en V1. Si `disponibilidad_comercial` es `disponible`, exige `release_readiness` apto. Guarda u actualiza la oferta comercial y sincroniza con reservas cuando no es gratuita o tiene `reservas_recurso_slug`.

#### GET `/api/operacion/recursos/readiness`

| Elemento | Detalle |
|---|---|
| Método | GET |
| Parámetros | `recursoSlug`, `offerCode?` |
| Respuesta exitosa | `200 { ok: true, recursoSlug, offerCode, versionVigente, activosCount, readiness }` |
| Errores comunes | `400` `recursoSlug` obligatorio, `404` recurso no encontrado, `500` error evaluando release_readiness |
| Autenticación | `requireOperator` |

Evalúa prontitud sobre el bundle cargado en estado publicado o borrador.

#### GET y POST `/api/operacion/recursos/gobernanza`

| Elemento | Detalle |
|---|---|
| Métodos | GET, POST |
| Parámetros GET | `recursoSlug?`, `marcaSlug?`, `estadoEditorial?` |
| Cuerpo POST | `{ action, recursoSlug?, recursoDocumentId?, observaciones?, toState?, criteriosPedagogicos?, criteriosTecnicos?, strictSeparation?, madurez_tecnica?, estado_produccion?, fichaProduccion22? }` |
| Acciones POST | `transition_editorial`, `update_maturity`, `update_production`, `save_checklist`, `update_ficha_22` |
| Respuesta exitosa | `200 { ok: true, ... }` con recurso, prontitud, historial y registro de auditoría |
| Errores comunes | `400` JSON inválido o acción no soportada, `401` no autorizado, `403` rol editorial insuficiente, `404` recurso no encontrado, `409` transición editorial inválida |
| Autenticación | `requireOperator` |

Es el centro del flujo editorial. Evalúa compuerta pedagógica, completitud de Ficha 22, transiciones permitidas, aprobación técnica, devolución y auditoría estricta. También protege cambios de producción y ficha contra roles insuficientes.

```mermaid
classDiagram
class Operador {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class Recurso {
+string documentId
+string slug
+string titulo
+string estado_editorial
+string madurez_tecnica
+string estado_produccion
}
class Gobernanza {
+evaluateEditorialTransition()
+evaluateMaturityTransition()
+evaluatePedagogicalGate()
+recordGovernanceAudit()
}
class RutasRecursos {
+GET index()
+POST createOrUpdate()
+POST versions()
+POST relations()
+POST offers()
+GET readiness()
+GET governance()
+POST governance()
}
Operador --> RutasRecursos : "autenticación"
RutasRecursos --> Recurso : "lee y escribe"
RutasRecursos --> Gobernanza : "valida flujos"
```

**Diagrama fuentes**
- [auth.ts:12-19](file://src/lib/auth.ts#L12-L19)
- [recursos-index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [recursos-versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [recursos-relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [recursos-ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [recursos-readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [recursos-gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)

**Fuentes de sección**
- [recursos-index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [recursos-versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [recursos-relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [recursos-ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [recursos-readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [recursos-gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)

### Otras rutas operativas mencionadas

| Ruta | Método | Propósito | Observación crítica |
|---|---|---|---|
| `/api/operacion/entregas/revisar.ts` | POST | Revisión editorial de entrega práctica | Requiere sesión de operador y permisos editoriales. |
| `/api/operacion/matriculas/manual.ts` | POST | Matrícula administrativa manual | Debe registrar matrícula y concesión correspondiente. |
| `/api/operacion/aliados.ts` | POST | Gestión editorial de aliados | Aplica autorización por marca y auditoría. |
| `/api/operacion/comunidad.ts` | POST | Gestión editorial de contribución | Aplica escaneo VAK y gobernanza. |
| `/api/operacion/licencias.ts` | POST | Gestión editorial de licencia institucional | Vincula licencia a institución y programa. |
| `/api/operacion/asistente-cohorte.ts` | POST | Consultas del asistente por cohorte | Lee datos de cohorte y programa. |
| `/api/operacion/asistencia/checkin.ts` | POST | Checkin de participante | Actualiza asistencia y evento de aprendizaje. |
| `/api/operacion/qdrant/indexar.ts` | POST | Indexación vectorial | Puede fallar con índice corrupto o conexión Qdrant caída. |
| `/api/operacion/sync-reservas.ts` | POST | Sincronización programada | Repite lógica usada por ediciones y ofertas. |
| `/api/operacion/certificados/emitir.ts` | POST | Emisión masiva de certificados | Similar a `certificados-lote`, pero expuesto directamente. |

Estas rutas comparten el mismo contrato implícito: requieren sesión de operador, validan cuerpo, escriben en Strapi, aplican gobernanza cuando corresponde y devuelven respuestas JSON uniformes.

## Análisis de dependencias

Las rutas dependen de capas claras:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Sesión | `src/lib/auth.ts` | Credenciales, sesión Redis, cookie, roles editoriales. |
| Autorización | `src/lib/operacion-recursos-auth.ts` | `requireOperator`, `assertOperatorBrandScope`, `assertOperatorCapability`. |
| Dominio | `src/lib/kh-domain-core.mjs` | Tipos, estados, niveles, semver, validaciones pedagógicas. |
| Gobernanza | `src/lib/kh-governance-core.mjs` | Capacidades, transiciones, etiquetas, escaneo VAK. |
| Auditoría | `src/lib/kh-governance-audit.ts` | Historial y registro estricto de cambios editoriales. |
| Carga de recursos | `src/lib/kh-resource-loader.ts` | Bundle, versión vigente, oferta seleccionada, prontitud. |
| Persistencia | `src/lib/strapi.ts` | `strapiFetch`, `strapiFetchOne`, `strapiCreate`, `strapiUpdate`, `strapiDelete`, `strapiUploadFile`. |
| Reservas | `src/lib/reservas-sync.ts` | Sincronización de programa, recurso y edición. |
| Certificados | `src/lib/certificado-emision.ts` | Emisión individual y gráfica de población. |
| Markdown | `src/lib/curso-markdown-importer.mjs` | Parser de curso desde Markdown. |

```mermaid
graph LR
Rutas["Rutas /api/operacion/*"] --> Auth["auth.ts"]
Rutas --> AuthRecursos["operacion-recursos-auth.ts"]
Rutas --> Strapi["strapi.ts"]
Rutas --> Gobernanza["kh-governance-core.mjs"]
Rutas --> Dominio["kh-domain-core.mjs"]
Rutas --> Carga["kh-resource-loader.ts"]
Rutas --> Reservas["reservas-sync.ts"]
Rutas --> Certificados["certificado-emision.ts"]
Rutas --> Markdown["curso-markdown-importer.mjs"]
```

**Diagrama fuentes**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)
- [recursos-index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [recursos-gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

## Consideraciones de rendimiento

### Importación de Markdown

La importación procesa módulo por módulo y lección por lección. Cada lección puede generar múltiples llamadas a Strapi. Recomendaciones:

- Usar `dryRun` primero para validar estructura y conteo antes de escribir.
- Enviar un archivo Markdown por programa en lugar de varios fragmentos pequeños.
- Evitar imágenes incrustadas en el Markdown; subir activos por separado.
- Monitorear `createdModulos`, `createdLecciones` y `createdBloques` para dimensionar lotes posteriores.

### Emisión por lote de certificados

El endpoint recorre matrículas con paginación de 200. Cada matrícula llama a `issueCertificateForMatricula`. Recomendaciones:

- Filtrar por `edicionDocumentId` cuando sea posible.
- Procesar lotes por programa y edición.
- Inspeccionar `noElegibles` y `omitidosEstado` antes de reintentar.
- Registrar `errores` por matrícula para reintentos selectivos.

### Indexación vectorial Qdrant

La ruta `/api/operacion/qdrant/indexar.ts` depende de la disponibilidad de Qdrant. Recomendaciones:

- Verificar conectividad antes de iniciar indexación masiva.
- Usar batcheo por recurso o por chunk de texto.
- Manejar índices corruptos con reintento tras recuperación.
- Separar indexación de lectura para evitar bloqueos.

### Sincronización de reservas

Las rutas de ediciones, ofertas y gobernanza pueden llamar a `syncRecursoToReservas` o `syncProgramaToReservas`. Recomendaciones:

- No hacer sincronizaciones simultáneas del mismo recurso.
- Capturar errores de red y devolverlos en `reservasSync`.
- Usar timeouts cortos para consultas de disponibilidad, como hace `ediciones.ts`.

### Lectura de recursos y gobernanza

`/api/operacion/recursos` y `/api/operacion/recursos/gobernanza` hacen lecturas paralelas de `published` y `draft`. Recomendaciones:

- Limitar `pageSize` cuando la UI lo permita.
- Cachear resultados de listados en el frontend si la frescura lo permite.
- Usar `recursoSlug` para consultas específicas en lugar de listar todo.

## Guía de solución de problemas

### Error 401 Unauthorized

Causas habituales:

- Cookie `formacion_op_session` ausente o expirada.
- Token no encontrado en Redis.
- Redis no disponible.

Solución: volver a autenticar en `/api/operacion/login` y verificar que la cookie se envíe en siguientes peticiones.

### Error 403 operator_brand_forbidden

Significa que el operador no tiene alcance sobre la marca del recurso.

Solución: configurar `marcas` en `OPERADORES_JSON` o `ADMIN_MARCAS`, o usar un operador con mayor alcance.

### Error 403 editorial_role_forbidden

Significa que falta la capacidad editorial requerida.

Solución: asignar el rol editorial correcto mediante `editorialRole` o `editorialRoles`, o elevar el rol base a `revisor` o `superadmin`.

### Error 409 conflicto de slug o código

Ocurre en programas, lecciones y ediciones cuando ya existe otro documento con el mismo identificador único.

Solución: cambiar `slug` o `codigo`, o actualizar el documento existente usando su `documentId`.

### Error 409 recurso no listo para oferta disponible

Ocurre en `/api/operacion/recursos/ofertas` cuando `release_readiness` no cumple los requisitos.

Solución: completar activos, versión vigente, metadatos pedagógicos y estado editorial necesarios.

### Error 409 transición editorial prohibida

Ocurre cuando un operador no superadmin intenta cambiar `estado_editorial` directamente.

Solución: usar `/api/operacion/recursos/gobernanza` con `action=transition_editorial`.

### Error 409 ciclo detectado en relaciones

Ocurre cuando la nueva relación semántica genera un ciclo en el grafo DAG.

Solución: revisar `validateRelationGraph` y eliminar o reorientar aristas conflictivas.

### Error 400 contenido VAK prohibido

El escaneo VAK rechaza neuromitos o afirmaciones pedagógicamente inválidas.

Solución: corregir título, resumen, descripción, procedencia o campos de gobernanza.

### Error 500 en operaciones masivas

Indica fallo interno en Strapi, Redis, Qdrant, correo o servicio externo.

Solución: inspeccionar logs del BFF y de Strapi, verificar variables de entorno y reintentar con lotes menores.

### Índice Qdrant corrupto

Síntomas típicos:

- Indexación parcial.
- Errores de búsqueda vectorial.
- Puntuaciones inconsistentes.

Solución:

1. Detener indexaciones concurrentes.
2. Verificar colección y puntos críticos.
3. Reconstruir índice por recurso.
4. Revalidar vectores después de la reconstrucción.

**Fuentes de sección**
- [operacion-recursos-auth.ts:15-59](file://src/lib/operacion-recursos-auth.ts#L15-L59)
- [recursos-index.ts:136-234](file://src/pages/api/operacion/recursos/index.ts#L136-L234)
- [recursos-ofertas.ts:29-99](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L99)
- [recursos-relaciones.ts:138-156](file://src/pages/api/operacion/recursos/relaciones.ts#L138-L156)
- [recursos-gobernanza.ts:227-256](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L256)

## Conclusión

Las rutas del panel de operación editorial y administrativa forman un conjunto coherente alrededor de tres ejes:

1. **Autenticación y autorización**: la sesión de operador vive en Redis, se firma por cookie y se refina con alcance de marca y capacidades editoriales.
2. **Persistencia editorial**: todas las escrituras críticas pasan por Strapi, con validación local y auditoría editorial.
3. **Integración externa**: reservas, certificados, correo, Markdown y Qdrant se orquestan desde las rutas, pero deben consumirse con lotes, reintentos y monitoreo.

Para operaciones masivas, la regla general es probar primero en modo seguro, dividir por programa o edición, registrar resultados por elemento y aislar errores por matrícula, recurso o índice. Para flujos editoriales, la regla general es usar gobernanza en lugar de escritura directa cuando cambia estado editorial, madurez o aprobación técnica.