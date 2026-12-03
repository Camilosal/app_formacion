# Entidad recurso-conocimiento: identidad editorial y taxonomía

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/controllers/recurso-conocimiento.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/services/recurso-conocimiento.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/routes/recurso-conocimiento.ts)
- [version-recurso schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [index.ts (operacion/recursos)](file://src/pages/api/operacion/recursos/index.ts)
- [index.ts (public/recursos)](file://src/pages/api/public/recursos/index.ts)
- [slug.ts (public/recursos)](file://src/pages/api/public/recursos/[slug].ts)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [strapi.ts](file://src/lib/strapi.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el recurso](#estructura-del-proyecto-relacionada-con-el-recurso)
3. [Propósito de la entidad recurso-conocimiento](#proposito-de-la-entidad-recurso-conocimiento)
4. [Campos editoriales obligatorios y taxonomía](#campos-editoriales-obligatorios-y-taxonomia)
5. [Estado editorial, estado de producción y madurez técnica](#estado-editorial-estado-de-produccion-y-madurez-tecnica)
6. [Relación con programa-aprendizaje y marca](#relacion-con-programa-aprendizaje-y-marca)
7. [Diferencia entre recurso y versión](#diferencia-entre-recurso-y-versión)
8. [Proyección pública a través de /api/public/recursos](#proyección-pública-a-través-de-apipublicrecursos)
9. [Gestión desde /api/operacion/recursos](#gestión-desde-apioperacionrecursos)
10. [Reglas de validación y lifecycles](#reglas-de-validación-y-lifecycles)
11. [Índices recomendados sobre campos consultados frecuentemente](#índices-recomendados-sobre-campos-consultados-frecuentemente)
12. [Errores comunes al crear recursos incompletos o sin estado editorial válido](#errores-comunes-al-crear-recursos-incompletos-o-sin-estado-editorial-válido)
13. [Diagramas de arquitectura y flujo](#diagramas-de-arquitectura-y-flujo)
14. [Conclusión](#conclusión)

## Introducción

`recurso-conocimiento` es la entidad central que representa la **identidad editorial canónica** de un contenido de Iwagé Conocimiento. No es una versión, ni una oferta comercial, ni una edición de cohorte; es el registro estable que agrupa título, slug, taxonomía, licenciamiento, procedencia, estados editoriales y relaciones con versiones, ofertas, ediciones, concesiones, productores y registros editoriales.

El content-type está habilitado con `draftAndPublish`, lo que permite mantener dos ejemplares por documento: uno en borrador y otro publicado. Sin embargo, la publicación visible al catálogo público no depende únicamente del estado Strapi; también requiere un `estado_editorial` permitido y una marca activa según las reglas implementadas en el cargador de catálogo público.

Este documento explica cómo se modela el recurso, qué campos son obligatorios, cómo se relaciona con su versión vigente, cómo se expone públicamente y cómo los operadores lo gestionan desde el endpoint operativo protegido.

## Estructura del proyecto relacionada con el recurso

La entidad vive dentro del plano Strapi, pero su ciclo completo cruza varios módulos del BFF Astro:

- El schema define el content-type `recurso-conocimiento`.
- Los controladores, servicios y rutas usan las fábricas genéricas de Strapi.
- El lifecycle aplica validación pedagógica antes de crear o actualizar.
- El endpoint operativo `/api/operacion/recursos` valida, autoriza, persiste y audita.
- El endpoint público `/api/public/recursos` proyecta solo recursos editables y visibles.
- El cargador de catálogo carga recursos, versiones, ofertas, ediciones y relaciones.

```mermaid
graph TB
strapi_schema["Strapi<br/>content-type recurso-conocimiento"]
strapi_routes["Rutas y controladores genéricos"]
lifecycle["Lifecycle<br/>validación pedagógica"]
operacion_api["BFF<br/>/api/operacion/recursos"]
public_api["BFF<br/>/api/public/recursos"]
catalog_loader["Cargador de catálogo público"]
resource_loader["Cargador de paquete de recurso"]
governance_audit["Auditoría editorial"]
reservas_sync["Sincronización con Reservas"]
strapi_schema --> strapi_routes
strapi_schema --> lifecycle
operacion_api --> strapi_routes
operacion_api --> governance_audit
operacion_api --> resource_loader
operacion_api --> reservas_sync
public_api --> catalog_loader
catalog_loader --> resource_loader
resource_loader --> strapi_routes
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [index.ts (operacion/recursos):1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [index.ts (public/recursos):1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/controllers/recurso-conocimiento.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/services/recurso-conocimiento.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/routes/recurso-conocimiento.ts)

## Propósito de la entidad recurso-conocimiento

El propósito principal de `recurso-conocimiento` es ser la **identidad editorial independiente de su versión**. Esto significa que:

- El recurso puede existir como borrador o como publicado.
- El recurso tiene un `slug` canónico usado para URLs públicas.
- El recurso agrupa metadatos editoriales, taxonómicos y de procedencia.
- El recurso no debe usarse como clave de acceso a entregables; esa responsabilidad corresponde a las concesiones y a las versiones semánticas.
- El recurso puede tener múltiples versiones mediante la relación `versiones`.
- El recurso puede estar asociado a un programa de aprendizaje mediante `programa_aprendizaje`.
- El recurso puede pertenecer a una marca mediante `marca`.

El campo `documentId` devuelto por Strapi es el identificador interno del documento, pero el slug es el identificador canónico expuesto al catálogo público y a las operaciones operativas.

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)

## Campos editoriales obligatorios y taxonomía

Los campos más relevantes para la identidad editorial son:

| Campo | Tipo | Obligatorio | Observación |
|---|---|---|---|
| `titulo` | string | Sí | Campo base para generar el slug. |
| `slug` | uid | Sí | Derivado de `titulo` cuando no se proporciona explícitamente. |
| `subtitulo` | string | No | Texto secundario opcional. |
| `resumen` | text | No | Descripción corta. |
| `descripcion` | richtext | No | Contenido enriquecido. |
| `portada` | media | No | Imagen única permitida. |
| `tipo_recurso` | enumeration | Sí | Define la naturaleza del recurso. |
| `modalidad_entrega` | enumeration | Sí | Define cómo se entrega el recurso. |
| `nivel` | enumeration | No | Valor predeterminado `todos`. |
| `categoria_slug` | enumeration | No | Categoría temática. |
| `etiquetas_json` | json | No | Etiquetas libres. |
| `licencia_tipo` | enumeration | No | Licencia editorial. |
| `madurez_tecnica` | enumeration | No | Nivel de madurez técnica. |
| `estado_editorial` | enumeration | No | Predeterminado `borrador`. |
| `estado_produccion` | enumeration | No | Estado del proceso productivo. |
| `procedencia_json` | json | No | Origen y procedencia. |
| `metadatos_legacy_json` | json | No | Metadatos heredados. |
| `momentos_necesidad` | json | No | Momentos de necesidad pedagógica. |
| `contextos_uso` | json | No | Contextos de uso. |
| `objetivos_aplicacion_json` | json | No | Objetivos aplicados. |
| `competencias_tags_json` | json | No | Competencias asociadas. |
| `modalidad_ayuda_inmediata` | enumeration | No | Ayuda inmediata. |

Las enumeraciones están alineadas con los valores definidos en el dominio:

- Tipos de recurso: `curso`, `programa_ruta`, `microleccion`, `guia`, `protocolo`, `formato`, `plano`, `kit_tecnico`, `taller`, `evento`, `actividad`.
- Modalidades de entrega: `descargable`, `asincrono`, `presencial`, `hibrido`, `sincronico`, `interactivo`.
- Niveles: `basico`, `intermedio`, `avanzado`, `todos`.
- Categorías: agroecología, arquitectura, café, turismo, tierras y tecnología.
- Licencias: abiertas CC BY, CC BY NC SA, uso personal no redistribuible, uso comercial por proyecto e institucional.
- Madurez técnica: experimental, preliminar, revisado, validado, consolidado.
- Ayuda inmediata: ficha visual, checklist interactivo, microvideo 90s, guía diagnóstico, consulta WhatsApp, QR estación y no aplica.

**Fuentes de sección**
- [schema.json:13-162](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L13-L162)
- [kh-domain-core.mjs:3-62](file://src/lib/kh-domain-core.mjs#L3-L62)

## Estado editorial, estado de producción y madurez técnica

El `estado_editorial` describe el ciclo editorial del recurso:

- `borrador`: creación o trabajo en curso.
- `revision_tecnica`: revisión técnica pendiente.
- `revision_editorial`: revisión editorial pendiente.
- `publicado`: recurso visible y listo para proyección pública.
- `en_actualizacion`: recurso activo pero en actualización.
- `archivado`: recurso archivado.
- `retirado`: recurso retirado.

El `estado_produccion` describe el proceso productivo y puede tomar valores como `identificado`, `en_recuperacion`, `en_produccion`, `en_revision_tecnica`, `en_revision_editorial`, `preparado`, `publicado`, `en_actualizacion` y `retirado`.

La `madurez_tecnica` describe el nivel técnico del recurso y es sensible a permisos editoriales. Un operador sin capacidad `UPDATE_MATURITY` no puede cambiar la madurez técnica si ya existe un valor anterior.

La evaluación de disponibilidad de lanzamiento incluye bloqueadores como recurso no publicado, licencia no definida, ausencia de versión vigente publicada, ausencia de oferta comercial, disponibilidad comercial incorrecta y activos privados faltantes para tipos descargables.

```mermaid
flowchart TD
inicio["Inicio del recurso"] --> borrador["estado_editorial = borrador"]
borrador --> revision_tecnica["revision_tecnica"]
revision_tecnica --> revision_editorial["revision_editorial"]
revision_editorial --> publicado["publicado"]
publicado --> en_actualizacion["en_actualizacion"]
en_actualizacion --> publicado
en_actualizacion --> archivado["archivado"]
publicado --> archivado
publicado --> retirado["retirado"]
archivado --> retirado
```

**Fuentes del diagrama**
- [schema.json:106-132](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L106-L132)
- [kh-domain-core.mjs:26-35](file://src/lib/kh-domain-core.mjs#L26-L35)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

**Fuentes de sección**
- [schema.json:106-132](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L106-L132)
- [kh-domain-core.mjs:26-35](file://src/lib/kh-domain-core.mjs#L26-L35)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

## Relación con programa-aprendizaje y marca

El recurso mantiene tres relaciones importantes:

1. `marca`: relación manyToOne con `marca-origen`.
2. `programa_aprendizaje`: relación oneToOne con `programa`.
3. `versiones`: relación oneToMany con `version-recurso`.

Además, el recurso tiene relaciones salientes y entrantes mediante `relaciones_salientes` y `relaciones_entrantes`, ambas apuntando a `relacion-recurso`.

La relación con `programa_aprendizaje` es relevante porque el cargador de catálogo público puede cargar ediciones tanto por recurso como por programa. Cuando un recurso pertenece a un programa, las ediciones del programa también pueden asociarse al recurso.

La relación con `marca` es relevante para el alcance del operador. Si la marca no es pública, el recurso no se proyecta en el catálogo público.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string titulo
string slug
string tipo_recurso
string modalidad_entrega
string estado_editorial
string licencia_tipo
string madurez_tecnica
string estado_produccion
}
MARCA_ORIGEN {
string slug
string nombre
boolean activa
}
PROGRAMA {
string slug
string titulo
}
VERSION_RECURSO {
string semver
string titulo_version
string estado
boolean es_vigente
}
RELACION_RECURSO {
string tipo_relacion
}
OFERTA_COMERCIAL {
string codigo
string disponibilidad_comercial
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene"
RECURSO_CONOCIMIENTO }o--|| MARCA_ORIGEN : "pertenece"
RECURSO_CONOCIMIENTO ||--|| PROGRAMA : "puede pertenecer a"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "ofertas"
```

**Fuentes del diagrama**
- [schema.json:163-231](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L163-L231)
- [version-recurso schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)

**Fuentes de sección**
- [schema.json:163-231](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L163-L231)
- [kh-catalog-loader.ts:82-124](file://src/lib/kh-catalog-loader.ts#L82-L124)

## Diferencia entre recurso y versión

Esta distinción es fundamental:

| Aspecto | Recurso | Versión |
|---|---|---|
| Identidad | `slug` y `titulo` | `semver` |
| Ciclo | Borrador y publicado | Borrador, publicada, archivada |
| Cambios | Metadatos editoriales y taxonomía | Entregables inmutables |
| Clave de acceso | No debe usarse como clave de acceso | Semver vinculado a concesiones |
| Vigencia | Representa la identidad editorial | Representa una entrega concreta |
| Relación | oneToMany hacia versiones | manyToOne hacia recurso |
| Activos | Asociados indirectamente | Directamente asociados |

La versión contiene `semver`, `titulo_version`, `changelog`, `estado`, `es_vigente`, fechas de publicación y archivo, motivo de retiro por seguridad, metadatos JSON y activos. La versión vigente se selecciona buscando primero una versión marcada como vigente y publicada; si no existe, se busca cualquier versión vigente; finalmente, se toma la primera versión disponible.

El recurso no debe usarse como clave de acceso porque el acceso real depende de:

- Una concesión activa.
- El estado de la versión.
- El scope de versión (`fixed_version`, `minor_updates`, `all_versions`, `time_boxed`).
- La fecha de expiración de la concesión.

**Fuentes de sección**
- [version-recurso schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-catalog-loader.ts:89-95](file://src/lib/kh-catalog-loader.ts#L89-L95)
- [kh-catalog-loader.ts:230-236](file://src/lib/kh-catalog-loader.ts#L230-L236)

## Proyección pública a través de /api/public/recursos

El endpoint público `/api/public/recursos` no expone directamente el content-type de Strapi. En su lugar:

1. Llama a `loadPublicCatalog()`.
2. Carga recursos publicados, versiones, ofertas, ediciones, relaciones y marcas activas.
3. Filtra recursos cuyo `estado_editorial` sea `publicado` o `en_actualizacion`.
4. Filtra recursos cuya marca no sea pública.
5. Proyecta cada recurso mediante `projectPublicResource()`.
6. Devuelve `items`, `facets`, `total` y `totalCatalogo`.

El endpoint acepta parámetros de búsqueda como `q`, `marca`, `categoria`, `tipo`, `modalidad`, `acceso`, `disponibilidad`, `momento`, `contexto`, `objetivo` y `ayuda`.

El endpoint de detalle `/api/public/recursos/[slug]` devuelve el recurso detallado, sus activos seguros y un error `not_found` cuando no existe.

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant PublicAPI as "/api/public/recursos"
participant CatalogLoader as "loadPublicCatalog"
participant Strapi as "Strapi"
participant Filter as "filterPublicResources"
Cliente->>PublicAPI : GET /api/public/recursos?tipo=...
PublicAPI->>CatalogLoader : loadPublicCatalog()
CatalogLoader->>Strapi : recursos, versiones, ofertas, ediciones, relaciones, marcas
Strapi-->>CatalogLoader : datos crudos
CatalogLoader->>Filter : filtrar por estado editorial y marca pública
Filter-->>CatalogLoader : items proyectados
CatalogLoader-->>PublicAPI : items y facets
PublicAPI-->>Cliente : JSON con ok, total, items y facets
```

**Fuentes del diagrama**
- [index.ts (public/recursos):1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

**Fuentes de sección**
- [index.ts (public/recursos):1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [slug.ts (public/recursos):1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

## Gestión desde /api/operacion/recursos

El endpoint operativo `/api/operacion/recursos` es el punto de entrada autorizado para crear o actualizar recursos. Su comportamiento principal es:

1. Autenticar al operador mediante `requireOperator()`.
2. Validar campos obligatorios como `titulo` y `slug` o `documentId`.
3. Validar `tipo_recurso`, `modalidad_entrega`, `licencia_tipo`, `madurez_tecnica` y `estado_editorial`.
4. Ejecutar `validatePedagogicalMetadata()`.
5. Escanear contenido prohibido VAK mediante `scanForbiddenVakContent()`.
6. Resolver `marcaDocumentId` o `marcaSlug`.
7. Verificar alcance de marca y capacidades editoriales.
8. Permitir transiciones de `estado_editorial` solo por el flujo auditado.
9. Persistir mediante `strapiCreate()` o `strapiUpdate()`.
10. Registrar auditoría editorial.
11. Recargar el paquete de recurso y evaluar disponibilidad.
12. Sincronizar con Reservas cuando corresponda.

Si un operador no es superadmin y cambia `estado_editorial`, el endpoint responde con código `editorial_workflow_required`. Si intenta cambiar `madurez_tecnica` sin permiso, responde con `maturity_role_forbidden`.

```mermaid
flowchart TD
inicio["POST /api/operacion/recursos"] --> auth["Autenticar operador"]
auth --> validarBody["Validar cuerpo JSON"]
validarBody --> validarTaxonomia["Validar tipo_recurso y modalidad_entrega"]
validarTaxonomia --> validarLicencia["Validar licencia_tipo"]
validarLicencia --> validarMadurez["Validar madurez_tecnica"]
validarMadurez --> validarEstado["Validar estado_editorial"]
validarEstado --> validarPedagogico["validatePedagogicalMetadata"]
validarPedagogico --> escanearVAK["scanForbiddenVakContent"]
escanearVAK --> resolverMarca["Resolver marcaDocumentId o marcaSlug"]
resolverMarca --> verificarCapacidad["Verificar alcance y capacidad editorial"]
verificarCapacidad --> persistir["strapiCreate o strapiUpdate"]
persistir --> registrarAuditoria["recordGovernanceAudit"]
registrarAuditoria --> recargarPaquete["loadKnowledgeResourceBundle"]
recargarPaquete --> evaluarDisponibilidad["evaluateBundleReadiness"]
evaluarDisponibilidad --> sincronizarReservas["syncRecursoToReservas"]
sincronizarReservas --> respuesta["opJson con recurso, readiness y reservasSync"]
```

**Fuentes del diagrama**
- [index.ts (operacion/recursos):115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [kh-resource-loader.ts:152-164](file://src/lib/kh-resource-loader.ts#L152-L164)

**Fuentes de sección**
- [index.ts (operacion/recursos):1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Reglas de validación y lifecycles

El lifecycle de `recurso-conocimiento` aplica `validatePedagogicalPayload` antes de crear y antes de actualizar. Esta validación asegura que los metadatos pedagógicos cumplan con las expectativas del modelo pedagógico antes de llegar a Strapi.

Además, el endpoint operativo aplica varias capas de validación:

- Campos obligatorios.
- Enumeraciones válidas.
- Metadatos pedagógicos.
- Contenido VAK prohibido.
- Alcance de marca.
- Capacidad editorial.
- Flujo de estado editorial.
- Auditoría editorial.

Los errores devueltos incluyen mensajes claros y códigos como `vak_forbidden`, `editorial_workflow_required` y `maturity_role_forbidden`.

**Fuentes de sección**
- [lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [index.ts (operacion/recursos):136-172](file://src/pages/api/operacion/recursos/index.ts#L136-L172)
- [index.ts (operacion/recursos):207-234](file://src/pages/api/operacion/recursos/index.ts#L207-L234)

## Índices recomendados sobre campos consultados frecuentemente

Aunque el schema no declara índices manualmente, las consultas frecuentes sugieren los siguientes campos como candidatos para indexación en PostgreSQL:

| Campo | Motivo de índice | Frecuencia de uso |
|---|---|---|
| `slug` | Búsqueda canónica por URL pública | Muy alta |
| `estado_editorial` | Filtrado por estado editorial | Alta |
| `status` | Borrador vs publicado | Muy alta |
| `marca.documentId` | Resolución de marca | Media |
| `programa_aprendizaje.documentId` | Resolución de programa | Media |
| `documentId` | Lectura directa por ID | Alta |
| `updatedAt` | Ordenamiento en listas operativas | Alta |
| `createdAt` | Ordenamiento de versiones | Media |
| `recurso.documentId` | Relación con versiones | Muy alta |
| `es_vigente` | Selección de versión vigente | Alta |

Las consultas más costosas son aquellas que combinan `status`, `estado_editorial`, filtros por `marca` y `programa_aprendizaje`, además de las cargas masivas del catálogo público.

**Fuentes de sección**
- [kh-catalog-loader.ts:24-57](file://src/lib/kh-catalog-loader.ts#L24-L57)
- [kh-catalog-loader.ts:171-228](file://src/lib/kh-catalog-loader.ts#L171-L228)
- [kh-resource-loader.ts:66-92](file://src/lib/kh-resource-loader.ts#L66-L92)

## Errores comunes al crear recursos incompletos o sin estado editorial válido

Los errores más frecuentes son:

| Error | Causa | Solución |
|---|---|---|
| `titulo y slug (o documentId) son requeridos` | Falta `titulo` o ambos identificadores | Enviar `titulo` y `slug`, o `documentId`. |
| `tipo_recurso inválido` | Valor fuera de `RESOURCE_TYPES` | Usar un tipo reconocido. |
| `modalidad_entrega inválida` | Valor fuera de `DELIVERY_MODALITIES` | Usar una modalidad válida. |
| `licencia_tipo inválida` | Valor fuera del conjunto permitido | Usar una licencia declarada. |
| `madurez_tecnica inválida` | Valor fuera de `MATURITY_LEVELS` | Usar un nivel válido. |
| `estado_editorial inválido` | Valor fuera de `EDITORIAL_STATES` | Usar un estado editorial válido. |
| `Contenido VAK / neuromito prohibido` | Contenido rechazado por política pedagógica | Eliminar o reformular el contenido. |
| `editorial_workflow_required` | Cambio de estado editorial fuera del flujo auditado | Usar `/api/operacion/recursos/gobernanza`. |
| `maturity_role_forbidden` | Intento de cambiar madurez sin permiso | Solicitar aprobación técnica. |
| `operator_brand_forbidden` | Operador sin alcance sobre la marca | Usar un rol con alcance correcto. |
| `editorial_role_forbidden` | Rol editorial insuficiente | Revisar roles editoriales. |
| `Recurso no encontrado` | Slug o documentId inexistentes | Verificar el recurso antes de operar. |
| `slug requerido` | Endpoint público sin slug | Incluir slug en la URL pública. |

Un recurso incompleto puede guardarse como borrador, pero no aparecerá en el catálogo público si su `estado_editorial` no es `publicado` o `en_actualizacion`, o si su marca no es pública.

**Fuentes de sección**
- [index.ts (operacion/recursos):136-172](file://src/pages/api/operacion/recursos/index.ts#L136-L172)
- [index.ts (operacion/recursos):207-234](file://src/pages/api/operacion/recursos/index.ts#L207-L234)
- [slug.ts (public/recursos):24-40](file://src/pages/api/public/recursos/[slug].ts#L24-L40)
- [kh-catalog-loader.ts:82-87](file://src/lib/kh-catalog-loader.ts#L82-L87)

## Diagramas de arquitectura y flujo

### Arquitectura de la entidad recurso-conocimiento

```mermaid
classDiagram
class RecursoConocimiento {
+string titulo
+string slug
+string tipo_recurso
+string modalidad_entrega
+string estado_editorial
+string licencia_tipo
+string madurez_tecnica
+string estado_produccion
+relation marca
+relation programa_aprendizaje
+relation versiones
+relation ofertas
+relation concesiones
+relation ediciones
+relation relaciones_salientes
+relation relaciones_entrantes
+relation registros_editoriales
+relation productores
+relation contribuciones
}
class VersionRecurso {
+string semver
+string titulo_version
+string estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
+relation activos
+relation concesiones_iniciales
}
class MarcaOrigen {
+string slug
+string nombre
}
class Programa {
+string slug
+string titulo
}
RecursoConocimiento --> VersionRecurso : "oneToMany"
RecursoConocimiento --> MarcaOrigen : "manyToOne"
RecursoConocimiento --> Programa : "oneToOne"
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [version-recurso schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)

### Flujo de creación y publicación de un recurso

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant OperacionAPI as "/api/operacion/recursos"
participant Auth as "operacion-recursos-auth"
participant Strapi as "Strapi"
participant Audit as "kh-governance-audit"
participant Loader as "kh-resource-loader"
participant Reservas as "Reservas"
Operador->>OperacionAPI : POST recurso
OperacionAPI->>Auth : requireOperator()
Auth-->>OperacionAPI : session
OperacionAPI->>OperacionAPI : validar taxonomía y estado
OperacionAPI->>Strapi : strapiCreate o strapiUpdate
Strapi-->>OperacionAPI : recurso guardado
OperacionAPI->>Audit : recordGovernanceAudit()
Audit-->>OperacionAPI : registro editorial
OperacionAPI->>Loader : loadKnowledgeResourceBundle()
Loader-->>OperacionAPI : bundle
OperacionAPI->>Reservas : syncRecursoToReservas()
Reservas-->>OperacionAPI : resultado de sincronización
OperacionAPI-->>Operador : recurso, readiness, reservasSync
```

**Fuentes del diagrama**
- [index.ts (operacion/recursos):115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)

## Conclusión

`recurso-conocimiento` es la identidad editorial estable de Iwagé Conocimiento. Su propósito no es almacenar versiones, sino agrupar título, slug, taxonomía, licenciamiento, procedencia, estados editoriales y relaciones. La versión semántica es responsable de la inmutabilidad de los entregables y del acceso basado en concesiones.

El recurso debe crearse y actualizarse exclusivamente por `/api/operacion/recursos`, donde se aplican validaciones pedagógicas, políticas VAK, alcance de marca, capacidades editoriales y auditoría. El catálogo público `/api/public/recursos` solo proyecta recursos con estado editorial permitido y marca pública.

Para evitar errores, los operadores deben enviar campos completos, usar valores válidos de enumeraciones, respetar el flujo de estado editorial y comprender que el recurso no es la clave de acceso a los activos. La clave de acceso correcta combina la versión semántica, la concesión activa y el scope de versión definido por la oferta comercial.