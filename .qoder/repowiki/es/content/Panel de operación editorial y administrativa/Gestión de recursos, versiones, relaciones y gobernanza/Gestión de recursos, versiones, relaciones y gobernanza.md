# Gestión de recursos, versiones, relaciones y gobernanza

<cite>
**Archivos referenciados en este documento**
- [index.ts](file://src/pages/api/operacion/recursos/index.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [ediciones.ts](file://src/pages/api/operacion/recursos/ediciones.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe el flujo editorial de los recursos de conocimiento: creación de fichas, gestión de versiones semánticas, construcción de un grafo de relaciones dirigido sin ciclos, definición de ofertas comerciales, evaluación de `release_readiness`, edición de cohortes y transiciones editoriales auditadas.

El sistema opera sobre dos entornos separados:

- Un BFF Astro 7 en servidor que expone las rutas operativas bajo `src/pages/api/operacion/recursos`.
- Un Strapi 5 con PostgreSQL que persiste `recursos-conocimiento`, `versiones-recurso`, `relaciones-recurso`, `ofertas-comerciales` y `ediciones-cohortes`.

Los archivos `.mjs` de `src/lib` son núcleos de dominio ESM sin compilación TypeScript previa. Los controladores operativos validan entradas, aplican políticas de gobernanza, actualizan Strapi y registran auditoría antes de devolver respuestas JSON estructuradas.

## Estructura del proyecto

Las rutas operativas se agrupan por recurso y acción:

| Ruta | Responsabilidad principal |
|---|---|
| `GET /POST /api/operacion/recursos` | Lectura consolidada y creación o actualización de ficha de recurso. |
| `POST /api/operacion/recursos/versiones` | Crear o actualizar versión semántica y gestionar vigencia. |
| `GET /POST /DELETE /api/operacion/recursos/relaciones` | Consultar, crear y eliminar relaciones semánticas con validación DAG. |
| `POST /api/operacion/recursos/ofertas` | Crear o actualizar oferta comercial y bloquear preventa V1. |
| `GET /api/operacion/recursos/readiness` | Evaluar `release_readiness` para un recurso y oferta. |
| `GET /POST /api/operacion/recursos/ediciones` | Gestionar ediciones de cohorte y sincronización opcional con reservas. |
| `GET /POST /api/operacion/recursos/gobernanza` | Tablero editorial, transiciones de estado, madurez técnica y ficha pedagógica. |

```mermaid
graph TB
Operador["Operador autorizado"] --> APIRecursos["Ruta /api/operacion/recursos"]
Operador --> APIVersiones["Ruta /api/operacion/recursos/versiones"]
Operador --> APIRelaciones["Ruta /api/operacion/recursos/relaciones"]
Operador --> APIOfertas["Ruta /api/operacion/recursos/ofertas"]
Operador --> APIReadiness["Ruta /api/operacion/recursos/readiness"]
Operador --> APIEdiciones["Ruta /api/operacion/recursos/ediciones"]
Operador --> APIGobernanza["Ruta /api/operacion/recursos/gobernanza"]
APIRecursos --> Dominio["kh-domain-core.mjs"]
APIVersiones --> Dominio
APIRelaciones --> Dominio
APIOfertas --> Dominio
APIReadiness --> Dominio
APIEdiciones --> Dominio
APIGobernanza --> Dominio
APIRecursos --> Catalogo["kh-catalog-core.mjs"]
APIVersiones --> Catalogo
APIRelaciones --> Catalogo
APIOfertas --> Catalogo
APIReadiness --> Catalogo
APIEdiciones --> Catalogo
APIGobernanza --> Catalogo
APIRecursos --> Strapi["Strapi 5"]
APIVersiones --> Strapi
APIRelaciones --> Strapi
APIOfertas --> Strapi
APIEdiciones --> Strapi
APIGobernanza --> Strapi
```

**Fuentes del diagrama**
- [index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [ediciones.ts:1-329](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L329)
- [gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)

**Fuentes de la sección**
- [index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)

## Componentes principales

### Núcleo de dominio

`kh-domain-core.mjs` define los valores permitidos y las reglas puras del modelo editorial:

| Elemento | Propósito |
|---|---|
| `RESOURCE_TYPES` | Tipos permitidos de recurso de conocimiento. |
| `DELIVERY_MODALITIES` | Modalidades de entrega admitidas. |
| `MATURITY_LEVELS` | Niveles de madurez técnica. |
| `EDITORIAL_STATES` | Estados editoriales del recurso. |
| `VERSION_SCOPES` | Alcances de versión comercial. |
| `BASE_VERSION_SCOPES` | Alcances base excluidos de `time_boxed`. |
| `RELATION_TYPES` | Tipos de relación entre recursos. |
| `DAG_RELATION_TYPES` | Relaciones que deben mantener un grafo acíclico. |
| `parseSemver` | Valida formato `MAJOR.MINOR.PATCH`. |
| `compareSemver` | Compara dos versiones semánticas. |
| `defaultVersionScopeForResourceType` | Define alcance por defecto según tipo de recurso. |
| `evaluateVersionAccess` | Aplica política de acceso según `grant.version_scope`. |
| `validateRelationGraph` | Rechaza autoreferencia, duplicados y ciclos DAG. |
| `evaluateReleaseReadiness` | Calcula bloqueadores y estado visible de disponibilidad. |
| `validatePedagogicalMetadata` | Bloquea campos VAK prohibidos y valida catálogos pedagógicos. |

**Fuentes de la sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

### Proyección pública del catálogo

`kh-catalog-core.mjs` transforma datos internos de Strapi en un contrato público seguro:

- Filtra ofertas con `preventa`.
- Selecciona oferta principal.
- Calcula `release_readiness` por recurso y por oferta.
- Ordena versiones publicadas por semver descendente.
- Deriva etiquetas legibles para tipo, modalidad, licencia, madurez, alcance y disponibilidad.
- Construye facetas estrictas a partir de datos existentes.
- Filtra recursos proyectados por parámetros reales del catálogo.

**Fuentes de la sección**
- [kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant API as "Controlador operativo"
participant Dominio as "kh-domain-core.mjs"
participant Catalogo as "kh-catalog-core.mjs"
participant Strapi as "Strapi 5"
participant Auditoria as "Registro de gobernanza"
Operador->>API : "Petición operativa"
API->>API : "Autenticación y capacidades"
API->>Dominio : "Validar semver, estados, alcances o grafo"
Dominio-->>API : "Resultado booleano o error"
API->>Strapi : "Crear, actualizar o consultar colección"
Strapi-->>API : "Documento persistente"
API->>Catalogo : "Proyectar bundle o vista pública"
Catalogo-->>API : "Contrato público seguro"
API->>Auditoria : "Registrar operación editorial"
API-->>Operador : "Respuesta JSON con ok, datos y readiness"
```

**Fuentes del diagrama**
- [index.ts:115-321](file://src/pages/api/operacion/recursos/index.ts#L115-L321)
- [versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)
- [relaciones.ts:83-179](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L179)
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [gobernanza.ts:191-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L599)

## Análisis detallado por componente

### index.ts: ficha de recurso

#### GET

- Requiere sesión de operador.
- Si se pasa `slug`, carga primero el bundle publicado y luego el borrador.
- Devuelve `404` si no encuentra el recurso.
- Aplica restricción por marca del operador.
- Selecciona oferta principal.
- Calcula `readiness`.
- La lista combina recursos publicados y borradores agrupados por `documentId`, ordenando por `updatedAt` descendente.

#### POST

- Valida título, slug o `documentId`.
- Valida `tipo_recurso`, `modalidad_entrega`, `licencia_tipo`, `madurez_tecnica` y `estado_editorial`.
- Ejecuta `validatePedagogicalMetadata`.
- Escanea contenido VAK prohibido.
- Resuelve `marcaDocumentId` o `marcaSlug`.
- Verifica capacidad `EDIT_RESOURCE_DRAFT`.
- No permite cambiar `estado_editorial` fuera del flujo de gobernanza salvo `superadmin`.
- Decide entre `strapiCreate` y `strapiUpdate`.
- Publica o mantiene como borrador según el estado editorial o el campo `publicar`.
- Registra auditoría editorial.
- Recalcula `readiness`.
- Sincroniza con reservas cuando hay oferta de pago o `reservas_recurso_slug`.

```mermaid
flowchart TD
Inicio["Entrada POST"] --> Parsear["Parsear cuerpo JSON"]
Parsear --> ValidarCampos["Validar campos obligatorios y catálogos"]
ValidarCampos --> Pedagogico{"Metadatos pedagógicos válidos?"}
Pedagogico --> |No| ErrorPedagogico["Devolver error pedagógico"]
Pedagogico --> |Si| VAK{"Contenido VAK prohibido?"}
VAK --> |Si| ErrorVAK["Devolver código vak_forbidden"]
VAK --> |No| ResolverMarca["Resolver marca por documentId o slug"]
ResolverMarca --> Capacidad{"Capacidad EDIT_RESOURCE_DRAFT?"}
Capacidad --> |No| ErrorCapacidad["Devolver error de capacidad"]
Capacidad --> |Si| Transicion{"Intenta cambiar estado editorial?"}
Transicion --> |Sí y no es superadmin| ErrorTransicion["Requerir flujo de gobernanza"]
Transicion --> |No| Persistir["Crear o actualizar recurso en Strapi"]
Persistir --> Auditar["Registrar auditoría editorial"]
Auditar --> Readiness["Evaluar release_readiness"]
Readiness --> Reservas["Sincronizar con reservas si aplica"]
Reservas --> Respuesta["Devolver recurso y readiness"]
```

**Fuentes del diagrama**
- [index.ts:115-321](file://src/pages/api/operacion/recursos/index.ts#L115-L321)

**Fuentes de la sección**
- [index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)

### versiones.ts: versión semántica

#### POST

- Valida `recursoSlug` o `recursoDocumentId`.
- Valida semver con `parseSemver` cuando no existe `versionDocumentId`.
- Valida estado de versión: `borrador`, `publicada` o `archivada`.
- Carga bundle publicado o borrador.
- Aplica capacidad `MANAGE_VERSIONS_ASSETS`.
- Si una nueva versión se marca vigente, desmarca y archiva la vigente anterior sin sobrescribirla.
- Actualiza o crea `versiones-recurso`.
- Guarda marcas temporales según estado.
- Recalcula bundle, oferta y `readiness`.
- Registra auditoría con metadatos de versión.

```mermaid
flowchart TD
Entrada["POST versión"] --> ValidarIdentificador["Validar recurso y semver"]
ValidarIdentificador --> Estado{"Estado válido?"}
Estado --> |No| ErrorEstado["Devolver error de estado"]
Estado --> |Si| Bundle["Cargar bundle publicado o borrador"]
Bundle --> Vigente{"Marcar vigente?"}
Vigente --> |Sí| DesmarcarAnterior["Desmarcar y archivar vigente anterior"]
Vigente --> |No| Persistir["Actualizar o crear versión"]
DesmarcarAnterior --> Persistir
Persistir --> Releer["Releer bundle actualizado"]
Releer --> Oferta["Seleccionar oferta y evaluar readiness"]
Oferta --> Auditar["Registrar cambio de versión"]
Auditar --> Respuesta["Devolver versión y readiness"]
```

**Fuentes del diagrama**
- [versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)

**Fuentes de la sección**
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)

### relaciones.ts: grafo semántico

#### GET

- Busca relaciones por recurso cuando se proporciona `recursoSlug`.
- Aplica restricción por marca.
- Consulta `relaciones-recurso` con origen o destino igual al recurso objetivo.

#### POST

- Valida origen y destino.
- Valida `tipo_relacion` contra el conjunto permitido.
- Resuelve ambos recursos por slug o `documentId`.
- Aplica capacidad `CURATE_RELATIONS` sobre el origen.
- Carga todas las aristas existentes.
- Llama a `validateRelationGraph`.
- Rechaza autoreferecia, duplicado exacto y ciclo DAG.
- Crea la relación y registra auditoría.

#### DELETE

- Valida `documentId` de la relación.
- Aplica capacidad `CURATE_RELATIONS` sobre origen o destino.
- Elimina la relación y registra auditoría.

```mermaid
flowchart TD
Entrada["POST relación"] --> ValidarOrigenDestino["Validar origen y destino"]
ValidarOrigenDestino --> Tipo{"Tipo de relación válido?"}
Tipo --> |No| ErrorTipo["Devolver error de tipo"]
Tipo --> |Si| ResolverRecursos["Resolver recursos por slug o documentId"]
ResolverRecursos --> Capacidad{"Capacidad CURATE_RELATIONS?"}
Capacidad --> |No| ErrorCapacidad["Devolver error de capacidad"]
Capacidad --> |Si| Aristas["Cargar aristas existentes"]
Aristas --> Grafico{"validateRelationGraph ok?"}
Grafico --> |No| ErrorGrafo["Devolver self_reference, duplicate_relation o cycle_detected"]
Grafico --> |Si| Crear["Crear relación en Strapi"]
Crear --> Auditar["Registrar cambio_relacion"]
Auditar --> Respuesta["Devolver relación creada"]
```

**Fuentes del diagrama**
- [relaciones.ts:83-179](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L179)

**Fuentes de la sección**
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

### ofertas.ts: oferta comercial

#### POST

- Valida `recursoSlug` y `codigo`.
- Bloquea `disponibilidad_comercial = preventa` con código `presale_disabled_v1`.
- Valida disponibilidad contra valores permitidos.
- Valida `version_scope` contra `VERSION_SCOPES`.
- Resuelve bundle por slug.
- Aplica capacidad `MANAGE_OFFERS`.
- Normaliza precio, moneda, comisión y campos opcionales.
- Si la oferta se pone `disponible`, exige `release_readiness.eligible`.
- Crea o actualiza `ofertas-comerciales`.
- Sincroniza con reservas cuando corresponde.
- Registra auditoría con metadatos de oferta.

```mermaid
flowchart TD
Entrada["POST oferta"] --> CamposObligatorios["Validar recurso y código"]
CamposObligatorios --> Preventa{"Disposición preventa?"}
Preventa --> |Sí| Bloqueo["Devolver presale_disabled_v1"]
Preventa --> |No| Disponibilidad["Validar disponibilidad_comercial"]
Disponibilidad --> Scope["Validar version_scope"]
Scope --> Bundle["Cargar bundle por recursoSlug"]
Bundle --> Capacidad{"Capacidad MANAGE_OFFERS?"}
Capacidad --> |No| ErrorCapacidad["Devolver error de capacidad"]
Capacidad --> |Si| Disponible{"Disponibilidad disponible?"}
Disponible --> |Sí| Readiness{"release_readiness.eligible?"}
Readiness --> |No| BloqueoReadiness["Devolver resource_not_ready"]
Readiness --> |Si| Persistir["Crear o actualizar oferta"]
Disponible --> |No| Persistir
Persistir --> Reservas["Sincronizar con reservas si aplica"]
Reservas --> Auditar["Registrar cambio_oferta"]
Auditar --> Respuesta["Devolver oferta y readiness"]
```

**Fuentes del diagrama**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)

**Fuentes de la sección**
- [ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)

### ediciones.ts: ediciones de cohorte

#### GET

- Valida `recursoSlug` o `recursoDocumentId`.
- Carga bundle y aplica restricción por marca.
- Para cada edición, selecciona oferta por `edicionCodigo`.
- Resuelve `reservas_recurso_slug`.
- Cuenta participantes activos desde concesiones y matrículas.
- Obtiene slots disponibles desde el servicio de reservas.
- Calcula capacidad mediante `computeEditionCapacitySnapshot`.

#### POST

- Soporta acciones `create`, `update`, `sync` y `delete`.
- Valida payload con `validateAndBuildRecursoEdicionPayload`.
- Evita códigos duplicados entre ediciones.
- Genera `reservas_recurso_slug` por defecto si no se provee.
- Publica la edición en Strapi.
- Opcionalmente sincroniza con reservas y marca `sincronizado_reservas_at`.
- Registra auditoría por acción.

```mermaid
flowchart TD
Entrada["POST edición"] --> Accion["Determinar acción create, update, sync o delete"]
Accion --> Create{"Acción create?"}
Create --> |Sí| ValidarPayload["Validar payload de edición"]
ValidarPayload --> Duplicado{"Código ya existe?"}
Duplicado --> |Sí| ErrorDuplicado["Devolver error de código duplicado"]
Duplicado --> |No| Crear["Crear edición publicada"]
Crear --> Sync{"syncReservas activado?"}
Sync --> |Sí| Sincronizar["Sincronizar con reservas y marcar timestamp"]
Sync --> |No| Auditar["Registrar auditoría"]
Sincronizar --> Auditar
Accion --> Update{"Acción update?"}
Update --> |Sí| ValidarUpdate["Validar payload y código único"]
ValidarUpdate --> Actualizar["Actualizar edición publicada"]
Actualizar --> SyncUpdate{"syncReservas activado?"}
SyncUpdate --> |Sí| SincronizarUpdate["Sincronizar con reservas"]
SyncUpdate --> |No| Respuesta["Devolver edición actualizada"]
SincronizarUpdate --> Respuesta
Accion --> Delete{"Acción delete?"}
Delete --> |Sí| Eliminar["Eliminar edición y auditar"]
Eliminar --> Respuesta
```

**Fuentes del diagrama**
- [ediciones.ts:144-329](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L329)

**Fuentes de la sección**
- [ediciones.ts:1-329](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L329)

### readiness.ts: evaluación de publicación mínima

#### GET

- Requiere `recursoSlug`.
- Carga bundle publicado o borrador.
- Aplica restricción por marca.
- Selecciona oferta por `offerCode` opcional.
- Devuelve `versionVigente`, `activosCount` y objeto `readiness`.

La evaluación interna considera:

- El recurso debe estar `publicado`.
- Debe existir licencia.
- Debe existir versión vigente publicada.
- Debe existir oferta comercial.
- La oferta no puede tener `preventa` en V1.
- La oferta debe definir `version_scope`.
- Los tipos descargables requieren activos privados reales.
- Los talleres, eventos y actividades requieren ediciones abiertas o en curso.

```mermaid
flowchart TD
Entrada["GET readiness"] --> Slug["Validar recursoSlug"]
Slug --> Bundle["Cargar bundle publicado o borrador"]
Bundle --> Marca{"Marca del operador coincide?"}
Marca --> |No| ErrorMarca["Devolver error de scope"]
Marca --> |Si| Oferta["Seleccionar oferta por offerCode"]
Oferta --> Evaluar["evaluateReleaseReadiness"]
Evaluar --> Respuesta["Devolver recurso, versión, activos y readiness"]
```

**Fuentes del diagrama**
- [readiness.ts:5-39](file://src/pages/api/operacion/recursos/readiness.ts#L5-L39)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de la sección**
- [readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### gobernanza.ts: transiciones editoriales y políticas mínimas

#### GET

- Por `recursoSlug`: devuelve operador, recurso, compuerta pedagógica, Ficha 22, `readiness`, transiciones permitidas, historial y criterios.
- Sin `recursoSlug`: devuelve lista filtrada por marca y estado editorial, más historial global.

#### POST

Soporta acciones:

| Acción | Responsabilidad |
|---|---|
| `transition_editorial` | Aplica `evaluateEditorialTransition`, escribe `estado_editorial` y `gobernanza_json`, registra auditoría y recalcula `readiness`. |
| `update_maturity` | Aplica `evaluateMaturityTransition`, actualiza `madurez_tecnica` y registra auditoría. |
| `update_production` | Valida `PRODUCTION_STATES` y actualiza `estado_produccion`. |
| `save_checklist` o `update_ficha_22` | Actualiza ficha, criterios técnicos y compuerta pedagógica con roles específicos. |

La función `resolvePersistenceStatus` decide si el registro Strapi debe quedar en `published` o `draft` según el estado editorial y el estado actual.

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> RevisionTecnica : "solicitar revisión técnica"
RevisionTecnica --> RevisionEditorial : "aprobación técnica"
RevisionEditorial --> Publicado : "compuerta pedagógica aprobada"
Publicado --> EnActualizacion : "actualizar ficha o versión"
EnActualizacion --> Publicado : "volver a publicar"
Publicado --> Archivado : "archivar"
Publicado --> Retirado : "retirar"
Archivado --> [*]
Retirado --> [*]
```

**Fuentes del diagrama**
- [gobernanza.ts:33-40](file://src/pages/api/operacion/recursos/gobernanza.ts#L33-L40)
- [gobernanza.ts:227-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L362)

**Fuentes de la sección**
- [gobernanza.ts:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)

## Análisis de dependencias

```mermaid
graph LR
IndexTS["index.ts"] --> Domain["kh-domain-core.mjs"]
IndexTS --> GovernanceAudit["kh-governance-audit"]
IndexTS --> ResourceLoader["kh-resource-loader"]
IndexTS --> StrapiLib["lib/strapi"]
VersionesTS["versiones.ts"] --> Domain
VersionesTS --> GovernanceAudit
VersionesTS --> ResourceLoader
VersionesTS --> StrapiLib
RelacionesTS["relaciones.ts"] --> Domain
RelacionesTS --> GovernanceAudit
RelacionesTS --> StrapiLib
OfertasTS["ofertas.ts"] --> Domain
OfertasTS --> GovernanceAudit
OfertasTS --> ResourceLoader
OfertasTS --> StrapiLib
EdicionesTS["ediciones.ts"] --> EventsCore["kh-events-core.mjs"]
EdicionesTS --> GovernanceAudit
EdicionesTS --> ResourceLoader
EdicionesTS --> StrapiLib
GobernanzaTS["gobernanza.ts"] --> GovernanceCore["kh-governance-core.mjs"]
GobernanzaTS --> GovernanceAudit
GobernanzaTS --> ResourceLoader
GobernanzaTS --> StrapiLib
CatalogCore["kh-catalog-core.mjs"] --> Domain
```

**Fuentes del diagrama**
- [index.ts:1-24](file://src/pages/api/operacion/recursos/index.ts#L1-L24)
- [versiones.ts:1-7](file://src/pages/api/operacion/recursos/versiones.ts#L1-L7)
- [relaciones.ts:1-11](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L11)
- [ofertas.ts:1-8](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L8)
- [ediciones.ts:1-13](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L13)
- [gobernanza.ts:1-31](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L31)
- [kh-catalog-core.mjs:1-3](file://src/lib/kh-catalog-core.mjs#L1-L3)

**Fuentes de la sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita y filtros por `documentId` o `slug` para evitar lecturas completas innecesarias.
- `index.ts` agrupa recursos por `documentId` antes de construir el bundle, evitando duplicados entre `published` y `draft`.
- `relaciones.ts` carga aristas existentes una sola vez antes de validar el grafo.
- `readiness.ts` y `ofertas.ts` reutilizan `loadKnowledgeResourceBundle` y `selectOfferForRequest` para mantener consistencia entre operaciones.
- `kh-catalog-core.mjs` construye facetas a partir de datos ya proyectados, sin inventar clasificaciones vacías.
- Las llamadas externas a reservas tienen timeout implícito y devuelven resultados vacíos en caso de fallo, para no bloquear la respuesta editorial.

[Esta sección ofrece orientación general y no analiza líneas específicas de archivo.]

## Guía de solución de problemas

### Error de validación de grafo

Si la relación genera un ciclo, autoreferecia o duplicado exacto, la ruta de relaciones devuelve `409` con uno de estos motivos:

| Código interno | Significado |
|---|---|
| `self_reference` | Un recurso no puede relacionarse consigo mismo. |
| `duplicate_relation` | Ya existe la misma relación semántica exacta. |
| `cycle_detected` | La relación violaría el DAG. |

La detección de ciclo se ejecuta solo para `part_of`, `requires` y `supersedes`.

**Fuentes de la sección**
- [relaciones.ts:138-156](file://src/pages/api/operacion/recursos/relaciones.ts#L138-L156)
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Incompatibilidad semver

`parseSemver` acepta únicamente el patrón `MAJOR.MINOR.PATCH`. Valores como `1.0`, `v1.0.0`, `1.0.0-beta` o cadenas vacías no son válidos para la creación directa de versión.

`evaluateVersionAccess` también rechaza accesos cuando `grant.version_scope` es `time_boxed` pero falta `expira_at`, o cuando las versiones no cumplen `fixed_version` o `minor_updates`.

**Fuentes de la sección**
- [versiones.ts:30-32](file://src/pages/api/operacion/recursos/versiones.ts#L30-L32)
- [kh-domain-core.mjs:64-83](file://src/lib/kh-domain-core.mjs#L64-L83)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Preventa bloqueada en V1

La ruta de ofertas rechaza inmediatamente cualquier intento de establecer `disponibilidad_comercial = preventa` con el código `presale_disabled_v1`. Esta regla protege la fase inicial del producto.

**Fuentes de la sección**
- [ofertas.ts:29-34](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L34)

### Inconsistencia entre versión activa y oferta comercial

Si se intenta habilitar una oferta como `disponible` sin cumplir `release_readiness`, la operación devuelve `resource_not_ready` con `blockers` y `estadoDisponibilidadVisible`. Los bloqueadores comunes incluyen:

- `recurso_no_publicado`
- `licencia_no_definida`
- `sin_version_vigente_publicada`
- `sin_oferta_comercial`
- `preventa_deshabilitada_v1`
- `politica_version_no_definida`
- `sin_activos_privados_reales`
- `sin_ediciones_abiertas`

**Fuentes de la sección**
- [ofertas.ts:85-99](file://src/pages/api/operacion/recursos/ofertas.ts#L85-L99)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Transición editorial rechazada

Las transiciones directas desde `index.ts` están restringidas para operadores no `superadmin`. Cualquier intento de cambiar `estado_editorial` fuera del endpoint de gobernanza devuelve `editorial_workflow_required`.

Las transiciones reales pasan por `gobernanza.ts`, que evalúa roles, compuerta pedagógica, aprobación técnica, observaciones y estado de producción antes de escribir Strapi.

**Fuentes de la sección**
- [index.ts:207-234](file://src/pages/api/operacion/recursos/index.ts#L207-L234)
- [gobernanza.ts:227-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L362)

## Conclusión

El sistema separa claramente tres capas:

1. **Controladores operativos**: validan entrada, aplican capacidades y comunican con Strapi.
2. **Núcleo de dominio**: define semver, alcances, estados, tipos y reglas puras como `validateRelationGraph` y `evaluateReleaseReadiness`.
3. **Proyección pública**: `kh-catalog-core.mjs` normaliza datos internos en un contrato seguro, filtra preventa y calcula disponibilidad visible.

Para publicar un recurso correctamente, el flujo recomendado es:

- Crear o actualizar la ficha por `index.ts`.
- Aprobar el estado editorial por `gobernanza.ts`.
- Crear una versión semántica válida por `versiones.ts`.
- Definir una oferta comercial con `version_scope` válido por `ofertas.ts`.
- Confirmar `release_readiness` por `readiness.ts`.
- Agregar relaciones semánticas solo si no generan ciclos por `relaciones.ts`.
- Gestionar ediciones por `ediciones.ts` cuando corresponda.

[Esta sección resume hallazgos sin analizar archivos específicos.]