# Registro editorial

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)
- [registro-editorial.ts (controlador)](file://strapi/src/api/registro-editorial/controllers/registro-editorial.ts)
- [registro-editorial.ts (servicio)](file://strapi/src/api/registro-editorial/services/registro-editorial.ts)
- [registro-editorial.ts (rutas)](file://strapi/src/api/registro-editorial/routes/registro-editorial.ts)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
- [recurso-conocimiento schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [activos/upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [index.ts (recursos)](file://src/pages/api/operacion/recursos/index.ts)
- [aliados.ts](file://src/pages/api/operacion/aliados.ts)
- [comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [ediciones.ts](file://src/pages/api/operacion/recursos/ediciones.ts)
- [kh-schemas-strapi.test.mjs](file://tests/kh-schemas-strapi.test.mjs)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

El content-type `registro-editorial` es la bitácora append-only que registra cada cambio editorial, aprobación, transición de estado, cambio de madurez, actualización de versión, oferta, relación, activo, marca de origen y contribución comunitaria. Su propósito no es almacenar el recurso de conocimiento, sino registrar **qué cambió, sobre qué entidad, quién lo hizo, cuándo y con qué observación**, para cumplir los gates KH-01 a KH-09, especialmente KH-07, que exige trazabilidad editorial, compuerta pedagógica y auditoría inmutable.

El sistema se ejecuta como dos despliegues separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. El registro editorial vive en Strapi como colección sin borradores ni publicación, mientras que el flujo editorial se orquesta desde el BFF mediante `/api/operacion/recursos/gobernanza`.

## Estructura del proyecto

La implementación del registro editorial se divide en tres capas dentro de Strapi y una capa de integración en el BFF:

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Esquema | `strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json` | Define campos, enumeración de acciones, relaciones y atributos auditables |
| Controlador | `strapi/src/api/registro-editorial/controllers/registro-editorial.ts` | Delegado al controlador genérico de Strapi |
| Servicio | `strapi/src/api/registro-editorial/services/registro-editorial.ts` | Delegado al servicio genérico de Strapi |
| Rutas | `strapi/src/api/registro-editorial/routes/registro-editorial.ts` | Delegado al router genérico de Strapi |
| Integración BFF | `src/lib/kh-governance-audit.ts` | Construye payload, escribe y filtra registros |
| Orquestador editorial | `src/pages/api/operacion/recursos/gobernanza.ts` | Ejecuta transiciones y emite auditoría |
| Relaciones | `strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json` | Vincula recurso con sus registros editoriales |

```mermaid
graph TB
Operador["Operador autenticado"] --> BFF["BFF Astro<br/>/api/operacion/recursos/gobernanza"]
BFF --> Auditoria["kh-governance-audit.ts"]
Auditoria --> Strapi["Strapi 5<br/>registros-editoriales"]
BFF --> Recurso["recurso-conocimiento"]
Recurso --> Relacion["oneToMany registros_editoriales"]
Strapi --> BaseDatos["PostgreSQL<br/>registros_editoriales"]
```

**Fuentes del diagrama**
- [gobernanza.ts:191-361](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L361)
- [kh-governance-audit.ts:33-86](file://src/lib/kh-governance-audit.ts#L33-L86)
- [recurso-conocimiento schema.json:214-219](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L214-L219)

**Fuentes de sección**
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [registro-editorial.ts (controlador):1-4](file://strapi/src/api/registro-editorial/controllers/registro-editorial.ts#L1-L4)
- [registro-editorial.ts (servicio):1-4](file://strapi/src/api/registro-editorial/services/registro-editorial.ts#L1-L4)
- [registro-editorial.ts (rutas):1-4](file://strapi/src/api/registro-editorial/routes/registro-editorial.ts#L1-L4)

## Componentes principales

### Content-type `registro-editorial`

El esquema define una colección aditiva sin `draftAndPublish`, lo que significa que cada fila es permanente y no puede convertirse en borrador ni publicarse como contenido editorial. Los campos más relevantes son:

| Campo | Tipo | Obligatorio | Propósito |
|---|---|---:|---|
| `event_key` | string | Sí | Identificador único del evento; garantiza idempotencia a nivel de registro |
| `recurso` | manyToOne | No | Relación directa con `recurso-conocimiento` |
| `recurso_slug` | string | Sí | Slug legible del recurso afectado |
| `recurso_titulo` | string | No | Título en el momento del evento |
| `marca_slug` | string | No | Marca asociada al registro |
| `accion` | enumeration | Sí | Acción editorial registrada |
| `actor_username` | string | Sí | Usuario operador |
| `actor_role` | string | Sí | Rol base del operador |
| `editorial_role` | string | No | Rol editorial derivado |
| `estado_editorial_anterior` | string | No | Estado antes del cambio |
| `estado_editorial_nuevo` | string | No | Estado después del cambio |
| `madurez_anterior` | string | No | Madurez técnica antes |
| `madurez_nueva` | string | No | Madurez técnica después |
| `estado_produccion_anterior` | string | No | Estado de producción antes |
| `estado_produccion_nuevo` | string | No | Estado de producción después |
| `observaciones` | text | No | Motivo o nota humana |
| `snapshot_compuerta_json` | json | No | Compuerta pedagógica en el momento del evento |
| `metadata_json` | json | No | Metadatos técnicos del evento |
| `ocurrido_at` | datetime | Sí | Marca temporal del evento |

Las acciones soportadas incluyen creación, actualización de ficha, transición editorial, aprobaciones técnica y pedagógica, publicación, devolución, cambios de madurez, producción, versión, oferta, relación, archivo, retiro, edición de evento, cambios de confianza aliada, curaduría de marca y moderación comunitaria.

**Fuentes de sección**
- [schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)
- [kh-schemas-strapi.test.mjs:104-116](file://tests/kh-schemas-strapi.test.mjs#L104-L116)

### Módulo de auditoría editorial

`kh-governance-audit.ts` expone dos funciones clave:

- `recordGovernanceAudit`: construye el payload mediante `buildGovernanceAuditPayload`, lo envía a Strapi y devuelve `{ ok, record }` o `{ ok, error }`. Cuando `strict` es `true`, propaga el error; cuando es `false`, lo convierte en respuesta silenciosa.
- `listGovernanceAudit`: aplica filtros por `recursoSlug`, `recursoDocumentId`, `marcaSlug` y `accion`, ordena por `ocurrido_at:desc` y `createdAt:desc`, limita el tamaño de página a un máximo de 200 y aplica `operatorMatchesResourceBrand` para restringir resultados según la sesión del operador.

**Fuentes de sección**
- [kh-governance-audit.ts:33-86](file://src/lib/kh-governance-audit.ts#L33-L86)

### Endpoint `/api/operacion/recursos/gobernanza`

Este endpoint es el centro del flujo editorial:

- `GET` carga el recurso editable, evalúa la compuerta pedagógica, la Ficha 22, la preparación del bundle, las transiciones permitidas y el historial editorial.
- `POST` procesa acciones como `transition_editorial`, `update_maturity`, `update_production`, `save_checklist` y `update_ficha_22`. Cada acción valida permisos, actualiza `recurso-conocimiento` y emite un registro editorial con `strict: true`.

**Fuentes de sección**
- [gobernanza.ts:42-189](file://src/pages/api/operacion/recursos/gobernanza.ts#L42-L189)
- [gobernanza.ts:191-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L599)

## Vista general de la arquitectura

El registro editorial no es un endpoint independiente consumido directamente por el cliente. En su lugar, es un destino append-only escrito por el BFF tras validar gobernanza, roles, marcas y compuertas pedagógicas.

```mermaid
sequenceDiagram
participant Cliente as "Cliente operativo"
participant BFF as "BFF /api/operacion/recursos/gobernanza"
participant Core as "kh-governance-core.mjs"
participant Audit as "kh-governance-audit.ts"
participant Strapi as "Strapi registros-editoriales"
participant DB as "PostgreSQL"
Cliente->>BFF : POST action + recursoSlug/documentId
BFF->>Core : evaluateEditorialTransition / evaluateMaturityTransition
Core-->>BFF : resultado de validación
BFF->>Strapi : actualizar recurso-conocimiento
BFF->>Audit : recordGovernanceAudit(payload, strict=true)
Audit->>Strapi : crear registro append-only
Strapi->>DB : INSERT registros_editoriales
DB-->>Strapi : registro creado
Strapi-->>Audit : record.data
Audit-->>BFF : { ok, record }
BFF-->>Cliente : { ok, action, recurso, auditRecord }
```

**Fuentes del diagrama**
- [gobernanza.ts:227-361](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L361)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

## Análisis detallado por componente

### Flujo de transición editorial

La transición editorial es el caso más completo porque combina estado editorial, compuerta pedagógica, aprobación técnica, persistencia en Strapi y escritura de auditoría.

```mermaid
flowchart TD
Inicio(["POST transition_editorial"]) --> Cargar["Cargar bundle editable"]
Cargar --> ValidarScope{"¿Operador tiene scope de marca?"}
ValidarScope --> |No| Rechazar["Devolver error de alcance"]
ValidarScope --> |Sí| Evaluar["evaluateEditorialTransition"]
Evaluar --> TransicionOk{"¿Transición válida?"}
TransicionOk --> |No| RechazarTransicion["Devolver código y gate"]
TransicionOk --> |Sí| ActualizarGob["Actualizar gobernanza_json"]
ActualizarGob --> Persistir["strapiUpdate recurso-conocimiento"]
Persistir --> Registrar["recordGovernanceAudit strict=true"]
Registrar --> Refresh["loadEditableResourceBundle"]
Refresh --> Oferta["selectOfferForRequest"]
Oferta --> Reservas["syncRecursoToReservas si aplica"]
Reservas --> Respuesta["ok, action, recurso, auditRecord"]
```

**Fuentes del diagrama**
- [gobernanza.ts:227-361](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L361)

**Fuentes de sección**
- [gobernanza.ts:227-361](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L361)

### Cambio de madurez técnica

El cambio de madurez no modifica el estado editorial, pero sí registra `cambio_madurez` con valores anteriores y nuevos. Requiere el permiso `UPDATE_MATURITY`.

**Fuentes de sección**
- [gobernanza.ts:364-421](file://src/pages/api/operacion/recursos/gobernanza.ts#L364-L421)

### Cambio de estado de producción

`update_production` requiere `UPDATE_PRODUCTION_STATE`, valida contra `PRODUCTION_STATES` y registra `cambio_produccion` con estados anterior y nuevo.

**Fuentes de sección**
- [gobernanza.ts:423-454](file://src/pages/api/operacion/recursos/gobernanza.ts#L423-L454)

### Actualización de Ficha 22 y checklist

Las acciones `save_checklist` y `update_ficha_22` aplican controles por rol: edición de Ficha 22, aprobación pedagógica y aprobación técnica. También escanean patrones VAK prohibidos y registran `actualizacion_ficha` o `aprobacion_pedagogica` según corresponda.

**Fuentes de sección**
- [gobernanza.ts:456-592](file://src/pages/api/operacion/recursos/gobernanza.ts#L456-L592)

### Versiones de recurso

La gestión de versiones registra `cambio_version` con semver, estado de versión, vigencia y metadatos. Se usa tanto en creación como en actualización de versión.

**Fuentes de sección**
- [versiones.ts:108-116](file://src/pages/api/operacion/recursos/versiones.ts#L108-L116)

### Ofertas comerciales

Los cambios de oferta registran `cambio_oferta` con código, disponibilidad, scope de versión, precio COP y si es gratuita. Si la oferta está vinculada a reservas, también intenta sincronizarse.

**Fuentes de sección**
- [ofertas.ts:120-128](file://src/pages/api/operacion/recursos/ofertas.ts#L120-L128)

### Activos privados

La subida de activos registra `cambio_version` con asset key, nombre de archivo, SHA-256 y visibilidad. El activo se guarda en almacenamiento privado y solo se expone mediante endpoints con ACL.

**Fuentes de sección**
- [activos/upload.ts:142-150](file://src/pages/api/operacion/recursos/activos/upload.ts#L142-L150)

### Creación y actualización de recursos

La creación registra `creacion_recurso` y la actualización registra `actualizacion_ficha`. Ambos incluyen estados editorial, madurez y producción anteriores y nuevos.

**Fuentes de sección**
- [index.ts (recursos):281-295](file://src/pages/api/operacion/recursos/index.ts#L281-L295)

### Ediciones de cohortes

Las ediciones registran `edicion_evento` en creación, eliminación y sincronización. La sincronización incluye capacidad, participantes y slots.

**Fuentes de sección**
- [ediciones.ts:223-229](file://src/pages/api/operacion/recursos/ediciones.ts#L223-L229)
- [ediciones.ts:314-320](file://src/pages/api/operacion/recursos/ediciones.ts#L314-L320)

### Marcas de origen y aliados

Los cambios de confianza aliada y curaduría de marca registran `cambio_confianza_aliado` o `cambio_curaduria_marca` con estados anteriores y nuevos.

**Fuentes de sección**
- [aliados.ts:119-138](file://src/pages/api/operacion/aliados.ts#L119-L138)
- [aliados.ts:156-162](file://src/pages/api/operacion/aliados.ts#L156-L162)

### Contribuciones comunitarias

La moderación de contribuciones registra `moderacion_comunidad` con consentimiento vigente, estado anterior, estado nuevo y rol participante.

**Fuentes de sección**
- [comunidad.ts:101-108](file://src/pages/api/operacion/comunidad.ts#L101-L108)

### Modelo entidad-relación

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
uuid documentId PK
string slug UK
string titulo
string estado_editorial
string madurez_tecnica
string estado_produccion
json gobernanza_json
}
REGISTRO_EDITORIAL {
string event_key PK
string recurso_slug
string recurso_titulo
string marca_slug
enum accion
string actor_username
string actor_role
string editorial_role
string estado_editorial_anterior
string estado_editorial_nuevo
string madurez_anterior
string madurez_nueva
string estado_produccion_anterior
string estado_produccion_nuevo
text observaciones
json snapshot_compuerta_json
json metadata_json
datetime ocurrido_at
}
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "registros_editoriales"
```

**Fuentes del diagrama**
- [recurso-conocimiento schema.json:214-219](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L214-L219)
- [schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)

## Análisis de dependencias

El registro editorial depende de varios módulos del dominio editorial:

| Dependencia | Uso |
|---|---|
| `kh-governance-core.mjs` | Roles editoriales, capacidades, compuerta pedagógica, estados y niveles de madurez |
| `kh-resource-loader.ts` | Carga del bundle editable y selección de oferta |
| `strapi.ts` | `strapiCreate`, `strapiFetch`, `strapiUpdate` |
| `auth.ts` | Sesión de operador y roles editoriales |
| `kh-governance-audit.ts` | Construcción y escritura de auditoría |

```mermaid
graph LR
Gobernanza["gobernanza.ts"] --> Core["kh-governance-core.mjs"]
Gobernanza --> Audit["kh-governance-audit.ts"]
Audit --> Strapi["strapi.ts"]
Audit --> Auth["auth.ts"]
Gobernanza --> Loader["kh-resource-loader.ts"]
Gobernanza --> Strapi
```

**Fuentes del diagrama**
- [gobernanza.ts:1-31](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L31)
- [kh-governance-audit.ts:1-5](file://src/lib/kh-governance-audit.ts#L1-L5)

**Fuentes de sección**
- [kh-governance-core.mjs:1-61](file://src/lib/kh-governance-core.mjs#L1-L61)
- [kh-governance-core.mjs:207-260](file://src/lib/kh-governance-core.mjs#L207-L260)

## Consideraciones de rendimiento

- `listGovernanceAudit` limita el tamaño de página a un máximo de 200 y aplica filtros antes de consultar Strapi.
- El historial se ordena por `ocurrido_at:desc` y `createdAt:desc`, lo que favorece consultas recientes.
- Las operaciones críticas usan `strict: true`, por lo que un fallo en la escritura de auditoría hace fallar toda la operación editorial. Esto protege la consistencia entre recurso y bitácora.
- La evaluación de compuerta pedagógica y Ficha 22 se realiza antes de escribir, evitando auditorías de operaciones inválidas.
- La sincronización con reservas ocurre después de la actualización y su fallo no revierte el recurso, pero queda registrado como error parcial.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

### Registros incompletos

Si un registro existe pero le faltan campos como `recurso_slug`, `accion`, `actor_username` o `ocurrido_at`, revisa el punto donde se llama a `recordGovernanceAudit`. Los campos obligatorios están definidos en el esquema y deben construirse antes de escribir.

**Fuentes de sección**
- [schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)

### Acciones sin operador

Si `actor_username` o `actor_role` están vacíos, verifica que la sesión del operador esté disponible antes de construir el payload. El endpoint `gobernanza.ts` obtiene la sesión mediante `requireOperator` y la pasa como `operatorSession`.

**Fuentes de sección**
- [gobernanza.ts:191-225](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L225)

### Trazas inconsistentes tras rollback

Como la escritura de auditoría usa `strict: true`, cualquier error en `strapiCreate` propaga la excepción y la operación editorial falla. Si hay un rollback posterior, debe asegurarse de que no queden recursos actualizados sin registro correspondiente. La recomendación es mantener la secuencia: validar → actualizar recurso → registrar auditoría → responder.

**Fuentes de sección**
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [gobernanza.ts:322-339](file://src/pages/api/operacion/recursos/gobernanza.ts#L322-L339)

### Historial filtrado incorrectamente

Si `listGovernanceAudit` devuelve menos registros de los esperados, revisa los filtros por `recursoSlug`, `recursoDocumentId`, `marcaSlug` y `accion`, así como la aplicación de `operatorMatchesResourceBrand`.

**Fuentes de sección**
- [kh-governance-audit.ts:49-86](file://src/lib/kh-governance-audit.ts#L49-L86)

### Acciones no reconocidas

Si una acción no está en la enumeración del esquema, Strapi rechazará la escritura. Asegúrate de usar uno de los valores declarados en `accion.enum`.

**Fuentes de sección**
- [schema.json:35-58](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L35-L58)

## Conclusión

El content-type `registro-editorial` es la columna vertebral de la auditoría editorial del sistema. No almacena contenido público, sino evidencia verificable de cada cambio editorial, técnico, comercial y comunitario. Su diseño append-only, su enumeración explícita de acciones, su relación con `recurso-conocimiento` y su integración estricta con `/api/operacion/recursos/gobernanza` hacen posible cumplir los gates KH-01 a KH-09 con trazabilidad reproducible. Para mantenerlo confiable, los llamados deben incluir siempre recurso, operador, acción, timestamp y observación, y las operaciones críticas deben usar `strict: true` para evitar auditorías huérfanas.

[Esta sección resume hallazgos y no analiza archivos específicos]

## Apéndices

### Ejemplo conceptual de payload JSON

A continuación se describe la estructura conceptual de un payload emitido por `recordGovernanceAudit`. No se reproduce contenido real del repositorio; solo se indica la forma esperada.

| Campo | Descripción |
|---|---|
| `recurso` | Objeto con `documentId`, `slug`, `titulo`, `marca`, etc. |
| `operatorSession` | Sesión del operador con `username`, `role`, `marcas` |
| `accion` | Valor de la enumeración `accion` |
| `estadoEditorialAnterior` | Estado editorial antes del cambio |
| `estadoEditorialNuevo` | Estado editorial después del cambio |
| `madurezAnterior` | Nivel de madurez antes |
| `madurezNueva` | Nivel de madurez después |
| `estadoProduccionAnterior` | Estado de producción antes |
| `estadoProduccionNuevo` | Estado de producción después |
| `observaciones` | Nota humana opcional |
| `snapshotCompuerta` | Compuerta pedagógica en el momento del evento |
| `metadata` | Metadatos técnicos opcionales |

### Reglas de inmutabilidad

- `draftAndPublish` es `false`.
- `event_key` es único.
- La escritura se hace mediante `create`, no `update`.
- Las operaciones editoriales usan `strict: true`.
- El historial se ordena por tiempo descendente.

### Retención de auditoría

El esquema no define políticas de retención automática. La retención debe gestionarse a nivel de base de datos o mediante procesos externos. Dado que la colección es append-only, la estrategia recomendada es conservar todos los registros y aplicar retención por ventana temporal o por marca, respetando la integridad de la traza.

### Cumplimiento de gates KH-01 a KH-09

| Gate | Relación con registro editorial |
|---|---|
| KH-01 | Identidad y acceso del operador |
| KH-02 | Concesiones múltiples y versiones |
| KH-03 | Modelos y contratos API |
| KH-04 | Catálogo y colecciones |
| KH-05 | Evidencias y entregas |
| KH-06 | Cohortes y concesiones |
| KH-07 | Gobernanza editorial, compuerta pedagógica y bitácora append-only |
| KH-08 | Proyectos personales, hitos y portafolio |
| KH-09 | Aliados, licencias, comunidad curada y Open Badges |

KH-07 es el gate central para este documento, ya que define la colección `registro-editorial`, la enumeración de acciones y la integración con la compuerta pedagógica.

**Fuentes de sección**
- [kh-schemas-strapi.test.mjs:104-116](file://tests/kh-schemas-strapi.test.mjs#L104-L116)
- [kh-schemas-strapi.test.mjs:161-163](file://tests/kh-schemas-strapi.test.mjs#L161-L163)