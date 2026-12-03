# Biblioteca consolidada y colecciones de usuario

<cite>
**Archivos referenciados en este documento**
- [mi-biblioteca.ts](file://src/pages/api/mi-biblioteca.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
- [schema.json de coleccion-usuario](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json)
- [schema.json de concesion-acceso](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json de matricula](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json de progreso-leccion](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json de recurso-conocimiento](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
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
9. [Conclusiones](#conclusiones)

## Introducción

Este documento describe cómo funciona la biblioteca consolidada del estudiante y sus colecciones personales dentro del sistema de formación. El objetivo es explicar, sin asumir conocimiento previo avanzado, cómo el endpoint `Mi Biblioteca` resuelve al estudiante, consulta concesiones activas o completadas, deduplica recursos por versión y semver, proyecta programas, ediciones, versiones, ofertas y estados editoriales, y cómo las colecciones personales se gestionan de forma segura.

El sistema tiene dos planos separados:

- Un BFF Astro 7 en SSR que sirve el portal y expone los endpoints de API.
- Un Strapi 5 sobre PostgreSQL con content-types como `concesion-acceso`, `matricula`, `progreso-leccion`, `recurso-conocimiento` y `coleccion-usuario`.

La biblioteca no expone datos sensibles. En su lugar, consolida un objeto ligero por recurso, incluye metadatos útiles para la interfaz, indica si hay actualización disponible y agrega una agenda personal derivada de los ítems. Las colecciones son privadas, vinculadas a `subject_key`, validan propiedad y no otorgan acceso protegido por sí mismas.

## Estructura del proyecto

Los archivos relevantes para esta documentación están organizados así:

| Archivo | Responsabilidad principal |
|---|---|
| `src/pages/api/mi-biblioteca.ts` | Endpoint GET que valida sesión y delega en el loader. |
| `src/lib/mi-biblioteca-loader.ts` | Consolidador de identidad, concesiones, matrícula, progreso, versiones y activos descargables. |
| `src/pages/api/mi-biblioteca/colecciones.ts` | Endpoint GET y POST para gestionar colecciones personales del estudiante. |
| `src/lib/kh-collections-core.mjs` | Validación de nombre, slug, propiedad y serialización de colecciones. |
| `strapi/src/api/coleccion-usuario/.../schema.json` | Modelo de colección personal vinculado a `subject_key`. |
| `strapi/src/api/concesion-acceso/.../schema.json` | Modelo de derecho de acceso con snapshot, versión y matrícula opcional. |
| `strapi/src/api/matricula/.../schema.json` | Modelo de inscripción con estado, progreso y relación con concesiones. |
| `strapi/src/api/progreso-leccion/.../schema.json` | Modelo de avance por lección y matrícula. |
| `strapi/src/api/recurso-conocimiento/.../schema.json` | Modelo canónico del recurso con versiones, ofertas y estados editoriales. |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> ApiBiblioteca["Endpoint Mi Biblioteca<br/>GET /api/mi-biblioteca"]
ApiColecciones["Endpoint Colecciones<br/>GET/POST /api/mi-biblioteca/colecciones"] --> CoreColecciones["Validación y serialización<br/>kh-collections-core.mjs"]
ApiBiblioteca --> Loader["Consolidador<br/>mi-biblioteca-loader.ts"]
Loader --> StrapiConcesiones["Strapi concesiones-acceso"]
Loader --> StrapiEstudiantes["Strapi estudiantes"]
Loader --> StrapiActivos["Strapi activos-conocimiento"]
ApiColecciones --> StrapiColecciones["Strapi colecciones-usuario"]
ApiColecciones --> StrapiRecursos["Strapi recursos-conocimiento"]
StrapiConcesiones --> ModeloConcesion["Modelo concesion-acceso"]
StrapiColecciones --> ModeloColeccion["Modelo coleccion-usuario"]
StrapiRecursos --> ModeloRecurso["Modelo recurso-conocimiento"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)
- [colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

**Fuentes de sección**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)

## Componentes principales

### Endpoint `Mi Biblioteca`

El endpoint recibe una cookie de sesión del portal, valida que exista sesión de estudiante y llama al consolidador con `subjectKey`, `estudianteDocumentId` y `email`. Si no hay sesión, devuelve `auth_required`. Si el loader falla, devuelve un error genérico sin exponer detalles internos.

Las respuestas usan `Content-Type: application/json` y `Cache-Control: private, no-store`, lo cual indica que cada respuesta es específica del usuario y no debe cachearse públicamente.

**Fuentes de sección**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)

### Consolidador `mi-biblioteca-loader.ts`

El consolidador realiza el trabajo pesado:

1. Resuelve al estudiante por `documentId`, `subject_key` o email.
2. Construye un filtro de concesiones por `subject_key` o por `documentId` del estudiante.
3. Carga concesiones con relaciones hacia recurso, edición, matrícula y versiones.
4. Agrupa concesiones por `recurso.documentId`.
5. Marca `accesoVigente` cuando la concesión está activa ahora.
6. Registra orígenes de acceso, incluyendo `version_scope`, `version_inicial`, licencia snapshot, fechas y slot comercial.
7. Proyecta matrícula, edición, QR y asistencia confirmada.
8. Evalúa versiones accesibles mediante `evaluateVersionAccess`.
9. Busca activos descargables solo por `asset_key`, nunca ruta física privada.
10. Calcula última versión publicada, versión más reciente accesible y si hay actualización disponible.
11. Elimina campos internos `_rawGrants` y `_versions` antes de devolver.
12. Agrega agenda personal derivada de los ítems.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

### Endpoint de colecciones personales

El endpoint de colecciones gestiona favoritos y colecciones privadas:

- **GET**: devuelve colecciones del estudiante, slugs guardados y slugs favoritos.
- **POST**: soporta `toggle_favorite`, `create_collection`, `add_resource`, `remove_resource` y `delete_collection`.

Cada acción valida sesión, resuelve `subject_key`, verifica propiedad sobre la colección y actualiza colecciones después del cambio. La colección Favoritos se crea automáticamente si no existe y no puede eliminarse.

**Fuentes de sección**
- [colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

## Vista general de la arquitectura

La biblioteca consolidada actúa como capa de presentación autorizada entre el cliente y Strapi. No expone concesiones crudas ni rutas privadas. En su lugar, proyecta un modelo orientado a la experiencia del estudiante.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant ApiBiblioteca as "API Mi Biblioteca"
participant Loader as "Consolidador"
participant Strapi as "Strapi"
participant Modelo as "Modelos Strapi"
Navegador->>ApiBiblioteca : "GET /api/mi-biblioteca"
ApiBiblioteca->>ApiBiblioteca : "Validar sesión de estudiante"
ApiBiblioteca->>Loader : "loadPersonalLibraryByIdentity(subjectKey, documentId, email)"
Loader->>Strapi : "Consultar estudiante"
Strapi-->>Loader : "Estudiante o nulo"
Loader->>Strapi : "Consultar concesiones con populate"
Strapi-->>Loader : "Concesiones, recurso, versión, matrícula, edición"
Loader->>Loader : "Deduplicar por recurso y evaluar versiones"
Loader->>Strapi : "Consultar activos descargables por asset_key"
Strapi-->>Loader : "Activos permitidos"
Loader-->>ApiBiblioteca : "Ítems consolidados y agenda"
ApiBiblioteca-->>Navegador : "Respuesta JSON privada"
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

## Análisis detallado por componente

### Resolución de identidad y subject_key

El loader intenta resolver al estudiante en tres órdenes:

1. `documentId` explícito.
2. `subject_key`.
3. Email normalizado a minúsculas.

Si no encuentra estudiante, devuelve un resultado vacío con `subjectKey: null`, `items: []` y `grantsCount: 0`. Esto evita errores en cascada y permite que la interfaz muestre una biblioteca vacía en lugar de fallar silenciosamente.

Cuando el estudiante existe, el filtro de concesiones prefiere `subject_key`. Si no hay `subject_key`, usa `estudiante.documentId`. Esta decisión protege contra casos donde un mismo correo tenga múltiples identidades históricas.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:15-47](file://src/lib/mi-biblioteca-loader.ts#L15-L47)

### Consulta de concesiones activas o completadas

La carga de concesiones usa un filtro por `subject_key` o por estudiante, orden descendente por `otorgado_at` y paginación de 100 registros. Cada concesión se expande con:

- `recurso` con marca, portada, programa de aprendizaje y versiones.
- `edicion`.
- `matricula` con certificado y edición.

El código evalúa si la concesión está actualmente activa usando `isGrantCurrentlyActive`. Luego registra un origen por concesión, incluyendo estado, fecha, oferta, versión inicial, `version_scope`, licencia snapshot y metadatos comerciales opcionales.

No se filtran explícitamente solo concesiones activas o completadas en la consulta; el filtro se aplica por identidad y luego por vigencia lógica. Por tanto, la interpretación correcta es que el endpoint consolida todas las concesiones encontradas para la identidad y marca cuáles están vigentes ahora.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:48-63](file://src/lib/mi-biblioteca-loader.ts#L48-L63)
- [mi-biblioteca-loader.ts:114-185](file://src/lib/mi-biblioteca-loader.ts#L114-L185)

### Deduplicación por recurso, version_scope y semver

La deduplicación ocurre por `recurso.documentId`. Para cada recurso único, el loader:

- Crea un registro base con título, resumen, portada, categoría, tipo de recurso, presentación, modalidad, licencia, marca, programa y estado inicial.
- Acumula todos los orígenes de concesión en `origenes`.
- Mantiene `_rawGrants` y `_versions` internamente durante el procesamiento.
- Después de procesar todas las concesiones, elimina esos campos internos antes de devolver.

Esto significa que varias concesiones al mismo recurso no duplican el ítem visible. En su lugar, el ítem acumula múltiples orígenes y el campo `accesoVigente` se vuelve verdadero si alguna concesión está activa ahora.

Para versiones, el loader evalúa cada versión con `evaluateVersionAccess`, considerando `targetSemver`, `versionEstado`, la concesión y el tiempo actual. Solo las versiones permitidas aparecen en `versionesAccibles`.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:64-112](file://src/lib/mi-biblioteca-loader.ts#L64-L112)
- [mi-biblioteca-loader.ts:187-253](file://src/lib/mi-biblioteca-loader.ts#L187-L253)

### Proyección de programas, ediciones, versiones, ofertas y estados editoriales

| Elemento | Origen | Observación |
|---|---|---|
| Programa | `recurso.programa_aprendizaje.slug` | Se proyecta como `programaSlug`; la categoría se resuelve desde `resolveProgramaCategoria`. |
| Edición | `grant.edicion` o `grant.matricula.edicion` | Se proyecta con código, título, tipo, modalidad, estado, fechas, ubicación, instructor, QR y agenda. |
| Matrícula | `grant.matricula` | Se proyecta código, estado, progreso, certificado y edición. |
| Versiones | `recurso.versiones` | Se filtran por acceso y se ordenan por semver descendente. |
| Ofertas | Relación `ofertas` en `recurso-conocimiento` | La concesión conserva `oferta_codigo` y `licencia_snapshot`, pero la lista completa de ofertas no se expande directamente en el loader. |
| Estado editorial | Campo `estado_editorial` en `recurso-conocimiento` | El campo existe en el modelo; el loader proyecta metadatos del recurso, pero no sobrescribe el estado editorial. |

La portada se resuelve con `resolveProgramaCover`, priorizando la portada del recurso y luego la del programa de aprendizaje. La presentación se clasifica con `classifyResourcePresentation` según `tipo_recurso`.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:73-110](file://src/lib/mi-biblioteca-loader.ts#L73-L110)
- [mi-biblioteca-loader.ts:141-182](file://src/lib/mi-biblioteca-loader.ts#L141-L182)
- [schema.json de recurso-conocimiento:106-131](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L106-L131)

### Gestión de activos descargables y privacidad

El loader busca activos con `activo: true` y orden ascendente por `orden`. Para cada activo, proyecta:

- `asset_key`.
- Título, formato, rol entregable, visibilidad.
- Nombre de archivo y tamaño.
- SHA256.
- `downloadUrl` solo cuando el driver es `private_fs`, apuntando a `/api/assets/{asset_key}/download`.
- `urlExterna` solo cuando la visibilidad no es `solo_grant` y el driver es `external_url`.

El comentario interno indica explícitamente que solo se usa `asset_key` y nunca la ruta física privada. Esto cumple con la política de que los activos privados viven fuera de `strapi/public/uploads/` y solo se exponen mediante endpoints con ACL.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:187-229](file://src/lib/mi-biblioteca-loader.ts#L187-L229)

### Detección de actualización disponible

El loader calcula:

- `ultimaVersionPublicada`: la versión publicada más reciente ordenada por semver descendente.
- `latestAccessibleSemver`: la versión más reciente permitida por concesión.
- `actualizacionDisponible`: verdadero si hay acceso vigente, hay versión publicada y esa versión es mayor que la versión accesible.

Esta lógica permite mostrar al estudiante que puede actualizar a una versión más nueva sin conceder acceso automático a ella.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:231-247](file://src/lib/mi-biblioteca-loader.ts#L231-L247)

### Ejemplos de respuestas filtradas

#### Respuesta por programa

Un estudiante con concesiones a varios recursos puede ver agrupados los recursos pertenecientes a un programa. El campo `programaSlug` permite al frontend filtrar la lista. Si un recurso no tiene programa asociado, el campo queda como `null`.

#### Respuesta por estado de acceso

`accesoVigente` refleja si alguna concesión está activa ahora. Los orígenes individuales conservan `estado`, `activoVigente`, `expiraAt` y `revocadoAt`, lo que permite mostrar detalles finos como “expirado” o “revocado”.

#### Respuesta con versión fija

Si una concesión tiene `version_scope: fixed_version` y `version_inicial`, solo esa versión o las evaluadas como permitidas aparecerán en `versionesAccibles`.

#### Respuesta con actualizaciones menores

Si `version_scope` permite actualizaciones menores y hay una versión publicada más reciente que la accesible, `actualizacionDisponible` será verdadero.

#### Caso con múltiples concesiones al mismo recurso

Si un estudiante recibió dos concesiones al mismo recurso, el loader crea un solo ítem y empuja ambos orígenes en `origenes`. El campo `accesoVigente` se establece a verdadero si cualquiera de las concesiones está activa. Los campos `qrToken` y `asistenciaConfirmadaAt` toman el primer valor disponible, pero los orígenes conservan toda la historia.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:64-112](file://src/lib/mi-biblioteca-loader.ts#L64-L112)
- [mi-biblioteca-loader.ts:114-185](file://src/lib/mi-biblioteca-loader.ts#L114-L185)
- [mi-biblioteca-loader.ts:231-253](file://src/lib/mi-biblioteca-loader.ts#L231-L253)

### Relaciones con modelos de Strapi

```mermaid
erDiagram
ESTUDIANTE {
string documentId PK
string subject_key
string email
}
CONCESION_ACCESO {
string codigo UK
string subject_key
string estado
string version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
}
MATRICULA {
string codigo UK
string estado
int progreso_pct
}
PROGRESO_LECCION {
string estado
int puntaje_quiz
int tiempo_segundos
}
RECURSO_CONOCIMIENTO {
string titulo
string slug
string tipo_recurso
string estado_editorial
}
COLECCION_USUARIO {
string nombre
string slug
string subject_key
boolean es_favoritos
}
ESTUDIANTE ||--o{ CONCESION_ACCESO : "tiene"
ESTUDIANTE ||--o{ MATRICULA : "inscrito_en"
MATRICULA ||--o{ PROGRESO_LECCION : "registra_avance"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "otorga_acceso"
COLECCION_USUARIO ||--o{ RECURSO_CONOCIMIENTO : "guarda_referencia"
ESTUDIANTE ||--o{ COLECCION_USUARIO : "pertenece_a"
```

**Fuentes del diagrama**
- [schema.json de concesion-acceso:13-135](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L13-L135)
- [schema.json de matricula:13-107](file://strapi/src/api/matricula/content-types/matricula/schema.json#L13-L107)
- [schema.json de progreso-leccion:13-47](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L13-L47)
- [schema.json de recurso-conocimiento:13-232](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L13-L232)
- [schema.json de coleccion-usuario:13-48](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L13-L48)

### Flujo de gestión de colecciones

```mermaid
flowchart TD
Inicio["Petición POST /api/mi-biblioteca/colecciones"] --> ValidarSesion["Validar sesión de estudiante"]
ValidarSesion --> ResolverIdentidad["Resolver subject_key y estudianteDocumentId"]
ResolverIdentidad --> Accion{"¿Qué acción?"}
Accion --> |"toggle_favorite"| BuscarRecurso["Buscar recurso publicado por slug"]
BuscarRecurso --> Favoritos["Crear o buscar colección Favoritos"]
Favoritos --> ActualizarFavoritos["Agregar o quitar recurso"]
Accion --> |"create_collection"| ValidarNombre["Validar nombre y slug"]
ValidarNombre --> CrearColeccion["Crear colección privada"]
Accion --> |"add_resource o remove_resource"| VerificarPropiedad["Verificar propiedad sobre colección"]
VerificarPropiedad --> ActualizarColeccion["Actualizar lista de recursos"]
Accion --> |"delete_collection"| ProtegerFavoritos["Proteger colección Favoritos"]
ProtegerFavoritos --> EliminarColeccion["Eliminar colección propia"]
ActualizarFavoritos --> DevolverColecciones["Devolver colecciones actualizadas"]
CrearColeccion --> DevolverColecciones
ActualizarColeccion --> DevolverColecciones
EliminarColeccion --> DevolverColecciones
```

**Fuentes del diagrama**
- [colecciones.ts:123-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L267)
- [kh-collections-core.mjs:19-34](file://src/lib/kh-collections-core.mjs#L19-L34)

## Análisis de dependencias

El consolidador depende de módulos de dominio y catálogo:

- `categorias-marketplace.mjs` para categoría y portada.
- `kh-catalog-core.mjs` para clasificación de presentación.
- `kh-domain-core.mjs` para comparación de semver y evaluación de acceso por versión.
- `kh-events-core.mjs` para construir agenda personal.
- `kh-grant-core.mjs` para verificar vigencia de concesión.
- `strapi.ts` para consultas a Strapi.

Las colecciones dependen de `kh-collections-core.mjs` para validación y serialización, y de funciones CRUD de Strapi para crear, leer, actualizar y eliminar colecciones.

```mermaid
graph LR
Loader["mi-biblioteca-loader.ts"] --> Catalog["kh-catalog-core.mjs"]
Loader --> Domain["kh-domain-core.mjs"]
Loader --> Events["kh-events-core.mjs"]
Loader --> Grant["kh-grant-core.mjs"]
Loader --> Categorias["categorias-marketplace.mjs"]
Loader --> Strapi["strapi.ts"]
Colecciones["colecciones.ts"] --> CoreColecciones["kh-collections-core.mjs"]
Colecciones --> Strapi
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:1-6](file://src/lib/mi-biblioteca-loader.ts#L1-L6)
- [colecciones.ts:1-11](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L11)

**Fuentes de sección**
- [mi-biblioteca-loader.ts:1-6](file://src/lib/mi-biblioteca-loader.ts#L1-L6)
- [colecciones.ts:1-11](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L11)

## Consideraciones de rendimiento

### Consultas agrupadas

El loader agrupa concesiones por `recurso.documentId` usando un `Map`. Esto reduce la complejidad de visualización y evita duplicados en la respuesta final. La consulta inicial de concesiones usa `populate` para traer recurso, versión, matrícula y edición en una sola llamada, reduciendo llamadas adicionales a Strapi.

### Caché de concesiones

El endpoint establece `Cache-Control: private, no-store`. Esto significa que la caché pública no debe almacenar la respuesta. Sin embargo, el loader podría beneficiarse de una caché interna por `subject_key` o por `estudianteDocumentId` si la misma identidad se consulta varias veces en un mismo proceso. Actualmente, no hay caché explícita implementada en el loader.

### Manejo de duplicados

La deduplicación por recurso es robusta porque el mapa se construye sobre `documentId`. Los orígenes múltiples se preservan en `origenes`, lo que permite auditoría y UI detallada sin duplicar tarjetas de recurso.

### Privacidad de datos personales

El endpoint no expone:

- Contraseñas.
- Tokens internos.
- Rutas físicas de activos privados.
- Campos internos como `_rawGrants` o `_versions`.

Solo se proyectan campos necesarios para la experiencia del estudiante y la operación pedagógica.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:64-112](file://src/lib/mi-biblioteca-loader.ts#L64-L112)
- [mi-biblioteca-loader.ts:249-253](file://src/lib/mi-biblioteca-loader.ts#L249-L253)
- [mi-biblioteca.ts:6-10](file://src/pages/api/mi-biblioteca.ts#L6-L10)

## Guía de solución de problemas

### No hay sesión de estudiante

**Síntoma:** respuesta con `ok: false`, `error: 'Autenticación requerida'` y `code: 'auth_required'`.

**Causa:** `getPortalSession` no encontró sesión válida.

**Solución:** Iniciar sesión por `login`, `magic` o `sso` antes de llamar al endpoint. Verificar que la cookie de sesión esté presente.

**Fuentes de sección**
- [mi-biblioteca.ts:12-15](file://src/pages/api/mi-biblioteca.ts#L12-L15)
- [colecciones.ts:87-90](file://src/pages/api/mi-biblioteca/colecciones.ts#L87-L90)

### `subject_key` ausente

**Síntoma:** respuesta con `subjectKey: null` y `items: []`.

**Causa:** No se encontró estudiante por `documentId`, `subject_key` o email.

**Solución:** Verificar que el estudiante exista en Strapi y que la sesión contenga al menos uno de los identificadores esperados.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:35-41](file://src/lib/mi-biblioteca-loader.ts#L35-L41)

### Concesión expirada

**Síntoma:** recurso aparece en la biblioteca, pero `accesoVigente` es falso y `versionesAccibles` puede estar vacío.

**Causa:** `isGrantCurrentlyActive` devuelve falso o `evaluateVersionAccess` niega acceso por fecha o estado.

**Solución:** Renovar la concesión, ampliar `expira_at` o emitir una nueva concesión con `version_scope` adecuado.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:114-116](file://src/lib/mi-biblioteca-loader.ts#L114-L116)
- [mi-biblioteca-loader.ts:191-200](file://src/lib/mi-biblioteca-loader.ts#L191-L200)

### Versión no autorizada

**Síntoma:** recurso visible, pero `versionesAccibles` no incluye la versión esperada.

**Causa:** `evaluateVersionAccess` rechazó la versión por `semver`, `versionEstado` o `version_scope`.

**Solución:** Ajustar `version_scope`, permitir la versión en la concesión o publicar una versión compatible.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:191-200](file://src/lib/mi-biblioteca-loader.ts#L191-L200)

### Colección no encontrada o prohibida

**Síntoma:** respuesta con `not_found` o `forbidden`.

**Causa:** `collectionDocumentId` inválido o `validateCollectionOwnership` falla porque `subject_key` no coincide.

**Solución:** Usar un `collectionDocumentId` válido y asegurarse de que la colección pertenezca al estudiante actual.

**Fuentes de sección**
- [colecciones.ts:211-220](file://src/pages/api/mi-biblioteca/colecciones.ts#L211-L220)
- [kh-collections-core.mjs:31-34](file://src/lib/kh-collections-core.mjs#L31-L34)

### Intento de eliminar Favoritos

**Síntoma:** respuesta con `cannot_delete_favorites`.

**Causa:** La colección tiene `es_favoritos` o `slug === FAVORITES_COLLECTION_SLUG`.

**Solución:** Eliminar recursos individuales desde la colección Favoritos en lugar de borrar la colección.

**Fuentes de sección**
- [colecciones.ts:254-256](file://src/pages/api/mi-biblioteca/colecciones.ts#L254-L256)

## Conclusiones

La biblioteca consolidada del estudiante es una capa de presentación autorizada que transforma concesiones, matrícula, progreso, versiones y activos en una vista útil y segura. Sus puntos fuertes son:

- Resolución flexible de identidad por `documentId`, `subject_key` o email.
- Deduplicación por recurso con historial completo en `origenes`.
- Evaluación precisa de vigencia y acceso por versión.
- Proyección limpia de programa, edición, matrícula, versión y metadatos editoriales.
- Protección de activos privados mediante `asset_key` y descarga controlada.
- Colecciones personales validadas por `subject_key` y propiedad explícita.

Los riesgos operativos más importantes son:

- Dependencia de `subject_key` para aislamiento correcto.
- Necesidad de mantener `version_scope` y `version_inicial` consistentes con las políticas de actualización.
- Ausencia de caché explícita de concesiones por identidad.
- Riesgo de confundir colección personal con derecho de acceso; las colecciones no otorgan acceso protegido.

Para escalar, conviene considerar caché por identidad, índices compuestos en Strapi para `subject_key` y `recurso`, y pruebas específicas para escenarios de múltiples concesiones al mismo recurso y cambios de semver.