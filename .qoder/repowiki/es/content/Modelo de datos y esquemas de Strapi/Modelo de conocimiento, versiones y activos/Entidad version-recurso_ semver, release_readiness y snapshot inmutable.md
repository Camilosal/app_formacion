# Entidad version-recurso: semver, release_readiness y snapshot inmutable

<cite>
**Archivos referenciados en este documento**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [schema.json de version-recurso](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [controllers/version-recurso.ts](file://strapi/src/api/version-recurso/controllers/version-recurso.ts)
- [services/version-recurso.ts](file://strapi/src/api/version-recurso/services/version-recurso.ts)
- [routes/version-recurso.ts](file://strapi/src/api/version-recurso/routes/version-recurso.ts)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

`version-recurso` es una entidad Strapi que representa una **versión inmutable de un `recurso-conocimiento`**. Cada fila almacena un identificador semántico `semver`, el estado editorial de esa versión, si es la única versión vigente para su recurso padre, metadatos opcionales y las relaciones con activos descargables y concesiones iniciales.

El objetivo de esta documentación es explicar cómo se aplica el versionado semántico, cómo se decide qué versiones puede consumir un usuario según su concesión, cómo se calcula si una versión está lista para publicación mediante `release_readiness`, y cómo los endpoints operativos crean, promueven y archivan versiones sin romper el grafo de dependencias ni permitir estados comerciales inválidos en V1.

Este documento no describe el sistema como un solo despliegue. El portal BFF Astro 7 y Strapi 5 sobre PostgreSQL son dos entornos separados; la lógica de dominio vive en `src/lib/kh-domain-core.mjs`, mientras que Strapi actúa como capa de persistencia y router CRUD básico.

## Estructura del proyecto

La entidad vive principalmente en tres capas:

| Capa | Archivo o directorio | Responsabilidad |
|---|---|---|
| Dominio | `src/lib/kh-domain-core.mjs` | Semver, alcance de versión, evaluación de acceso, validación de grafo y cálculo de `release_readiness`. |
| Operación | `src/pages/api/operacion/recursos/versiones.ts` | Crea, actualiza, marca vigente y archiva versiones tras autenticar al operador y validar permisos. |
| Operación | `src/pages/api/operacion/recursos/readiness.ts` | Consulta el estado de publicación de un recurso y devuelve el resultado de `evaluateBundleReadiness`. |
| Persistencia | `strapi/src/api/version-recurso/content-types/version-recurso/schema.json` | Define campos, enumeraciones y relaciones de `versiones_recurso`. |
| Strapi base | `strapi/src/api/version-recurso/{controllers,services,routes}` | Controlador, servicio y rutas generadas automáticamente; no sobrescriben la lógica operativa. |

```mermaid
graph TB
Cliente["Operador o cliente"] --> BFF["BFF Astro<br/>API operativa"]
BFF --> Dominio["kh-domain-core.mjs"]
BFF --> Strapi["Strapi 5"]
Strapi --> BaseDatos["PostgreSQL"]
Dominio --> Reglas["Semver<br/>Version scope<br/>Release readiness"]
```

**Fuentes del diagrama**
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [kh-domain-core.mjs:64-289](file://src/lib/kh-domain-core.mjs#L64-L289)
- [schema.json de version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)

**Fuentes de sección**
- [schema.json de version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [controllers/version-recurso.ts:1-4](file://strapi/src/api/version-recurso/controllers/version-recurso.ts#L1-L4)
- [services/version-recurso.ts:1-4](file://strapi/src/api/version-recurso/services/version-recurso.ts#L1-L4)
- [routes/version-recurso.ts:1-4](file://strapi/src/api/version-recurso/routes/version-recurso.ts#L1-L4)

## Componentes principales

### Campo `semver` como versión semántica

El campo `semver` es obligatorio y debe coincidir con el patrón `MAJOR.MINOR.PATCH`. La función `parseSemver` convierte ese texto en un objeto numérico con campos `major`, `minor`, `patch` y `raw`. Si el valor no coincide, la función devuelve `null`, lo que permite rechazar valores como `1.2`, `v1.2.3`, `1.2.x` o cadenas vacías antes de escribirlos en Strapi.

`compareSemver` compara dos versiones semánticas y devuelve `-1`, `0` o `1`. Devuelve `null` cuando cualquiera de los dos valores no es un semver válido. Esta comparación es la base para decidir si una concesión autoriza una versión mayor, menor o parche.

### Alcance `version_scope`

El ámbito de versión define cuánto tiempo o cuántas versiones puede usar un usuario tras adquirir un recurso. Los valores permitidos están definidos en `VERSION_SCOPES`:

| Valor | Significado | Comportamiento típico |
|---|---|---|
| `fixed_version` | Versión fija | Solo la versión exacta inicial está autorizada. |
| `minor_updates` | Actualizaciones menores | Todas las versiones del mismo `major` y mayores o iguales a la versión inicial. |
| `all_versions` | Todas las versiones | Cualquier versión publicada está autorizada. |
| `time_boxed` | Ventana temporal | Aplica una regla base, pero requiere `expira_at` y expira después de esa fecha. |

Para recursos específicos, `defaultVersionScopeForResourceType` aplica reglas de negocio:

| Tipo de recurso | Ámbito por defecto |
|---|---|
| `plano` | `fixed_version` |
| `kit_tecnico` | `fixed_version` |
| `guia`, `protocolo`, `formato`, `curso`, `programa_ruta`, `microleccion`, `taller`, `evento`, `actividad` | `minor_updates` |

Esta regla cumple la intención expresada en la prueba de dominio: planos y kits técnicos deben fijarse, mientras que guías, protocolos y formatos evolucionan por actualizaciones menores.

### Estado de publicación y snapshot inmutable

Cada versión tiene un campo `estado` con valores `borrador`, `publicada` o `archivada`. Cuando una versión se crea con `estado = 'publicada'`, el endpoint registra `publicada_at`. Cuando se cambia a `archivada`, registra `archivada_at`.

La entidad no usa `draftAndPublish` de Strapi; la publicación es controlada por el campo `estado` y por el campo booleano `es_vigente`. Esto hace que cada versión sea un **snapshot histórico**: una vez archivada, no se sobrescribe, sino que se mantiene como evidencia de lo que estaba disponible en ese momento.

### Snapshot asociado a activos y concesiones

La relación `activos` apunta a `activo-conocimiento` mediante `mappedBy: version`. Esto significa que un activo descargable pertenece a una versión concreta y no muta cuando cambia la versión vigente.

La relación `concesiones_iniciales` apunta a `concesion-acceso` mediante `mappedBy: version_inicial_ref`. Esa relación permite saber desde qué versión inicial se otorgó el acceso y aplicar `evaluateVersionAccess` con `grant.version_inicial`.

### Evaluación de acceso a versión

`evaluateVersionAccess` recibe `targetSemver`, `versionEstado`, `grant` y un instante opcional `now`. Su flujo es:

1. Rechaza si no hay concesión activa.
2. Rechaza versiones en estado `borrador`.
3. Rechaza concesiones expiradas comparando `grant.expira_at` con `now`.
4. Resuelve el ámbito efectivo: `time_boxed` usa `grant.version_scope_base`, por defecto `minor_updates`.
5. Rechaza `time_boxed` sin `expira_at`.
6. Autoriza inmediatamente si el ámbito es `all_versions`.
7. Para `fixed_version`, exige igualdad exacta.
8. Para `minor_updates`, exige mismo `major` y versión mayor o igual a la inicial.
9. Devuelve `unsupported_scope` para ámbitos desconocidos.

Las razones devueltas permiten diagnosticar errores sin exponer detalles internos: `grant_inactive`, `version_draft`, `grant_expired`, `time_boxed_missing_expiry`, `invalid_semver`, `fixed_version_mismatch`, `minor_updates_out_of_scope` y `unsupported_scope`.

### Evaluación de disponibilidad de lanzamiento

`evaluateReleaseReadiness` calcula si una versión puede considerarse disponible públicamente. Sus bloqueadores más relevantes para `version-recurso` son:

| Bloqueador | Condición |
|---|---|
| `recurso_no_publicado` | El recurso no existe o no está en estado editorial `publicado`. |
| `licencia_no_definida` | Falta `licencia_tipo`. |
| `sin_version_vigente_publicada` | Falta versión vigente, no está publicada o `es_vigente` es falso. |
| `sin_oferta_comercial` | No hay oferta comercial asociada. |
| `preventa_deshabilitada_v1` | La oferta está en `preventa`. |
| `oferta_*` | Oferta en otro estado distinto a `disponible`. |
| `politica_version_no_definida` | Oferta sin `version_scope`. |
| `sin_activos_privados_reales` | Recurso descargable sin activos privados válidos. |
| `sin_ediciones_abiertas` | Taller, evento o actividad sin ediciones abiertas o en curso. |

Si hay bloqueadores, `estadoDisponibilidadVisible` puede ser `proximamente`, `en_preparacion` o `temporalmente_no_disponible`. Si no hay bloqueadores, es `disponible`.

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant API as "API versiones.ts"
participant Dominio as "kh-domain-core.mjs"
participant Strapi as "Strapi version-recurso"
participant Auditoria as "Registro de gobernanza"
Operador->>API : POST crear o actualizar versión
API->>API : Autenticar operador y validar cuerpo
API->>Dominio : parseSemver(semver)
Dominio-->>API : Objeto semver o null
API->>Strapi : loadKnowledgeResourceBundle
Strapi-->>API : Recurso y versiones existentes
API->>API : Validar estado y permisos
API->>Strapi : Archivar versión vigente anterior si es necesario
API->>Strapi : strapiCreate o strapiUpdate
API->>Dominio : evaluateBundleReadiness
Dominio-->>API : Resultado de release_readiness
API->>Auditoria : recordGovernanceAudit
API-->>Operador : Versión guardada y readiness
```

**Fuentes del diagrama**
- [versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)
- [kh-domain-core.mjs:64-289](file://src/lib/kh-domain-core.mjs#L64-L289)

## Análisis detallado por componente

### Modelo de datos de `version-recurso`

El content-type define una colección llamada `versiones_recurso` con descripción explícita de versionado semántico inmutable y única versión vigente por recurso.

| Campo | Tipo | Obligatorio | Observación |
|---|---|---:|---|
| `recurso` | Relación manyToOne | Sí | Apunta a `recurso-conocimiento`. |
| `recurso_document_id` | String | No | Copia del identificador del recurso padre. |
| `semver` | String | Sí | Formato `MAJOR.MINOR.PATCH`. |
| `titulo_version` | String | No | Título legible; por defecto `Versión ${semver}`. |
| `changelog` | Text | No | Descripción de cambios. |
| `estado` | Enumeración | Sí | `borrador`, `publicada`, `archivada`. |
| `es_vigente` | Booleano | No | Único punto de verdad para la versión activa. |
| `publicada_at` | Datetime | No | Marca temporal de publicación. |
| `archivada_at` | Datetime | No | Marca temporal de archivo. |
| `motivo_retiro_seguridad` | Text | No | Justificante de retiro por seguridad. |
| `metadatos_json` | JSON | No | Metadatos extensibles. |
| `activos` | oneToMany | No | Activos vinculados a esta versión. |
| `concesiones_iniciales` | oneToMany | No | Concesiones ligadas a la versión inicial. |

```mermaid
erDiagram
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene_versiones"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene_activos"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "origen_de_concesiones"
VERSION_RECURSO {
string semver
string titulo_version
text changelog
enum estado
boolean es_vigente
datetime publicada_at
datetime archivada_at
text motivo_retiro_seguridad
json metadatos_json
}
```

**Fuentes del diagrama**
- [schema.json de version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)

**Fuentes de sección**
- [schema.json de version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)

### Endpoint de creación y promoción de versiones

El endpoint `POST /api/operacion/recursos/versiones` realiza varias responsabilidades en orden:

1. Autentica al operador con `requireOperator`.
2. Parsea el cuerpo JSON y valida formato.
3. Extrae `recursoSlug`, `recursoDocumentId`, `semver`, `estado`, `es_vigente` y `versionDocumentId`.
4. Exige `recursoSlug` o `recursoDocumentId`.
5. Exige `versionDocumentId` o un `semver` válido.
6. Valida que `estado` sea `borrador`, `publicada` o `archivada`.
7. Carga el paquete del recurso en estado publicado primero y luego borrador.
8. Verifica el permiso `MANAGE_VERSIONS_ASSETS`.
9. Si `es_vigente` es verdadero, archiva o desmarca la versión vigente anterior sin sobrescribirla.
10. Crea o actualiza la versión en Strapi.
11. Vuelve a cargar el paquete y calcula `evaluateBundleReadiness`.
12. Registra un evento de gobernanza con acción `cambio_version`.
13. Devuelve la versión guardada y el resultado de `readiness`.

```mermaid
flowchart TD
Inicio["Entrada POST"] --> Autenticar["Autenticar operador"]
Autenticar --> Parsear["Parsear JSON"]
Parsear --> ValidarCampos["Validar recursoSlug, semver y estado"]
ValidarCampos --> CargarRecurso["Cargar paquete del recurso"]
CargarRecurso --> Permiso{"Tiene MANAGE_VERSIONS_ASSETS?"}
Permiso --> |No| ErrorPermiso["Devolver error de permiso"]
Permiso --> |Sí| Vigente{"es_vigente?"}
Vigente --> |Sí| ArchivarAnterior["Archivar o desmarcar versión vigente anterior"]
Vigente --> |No| Guardar
ArchivarAnterior --> Guardar["Crear o actualizar versión"]
Guardar --> Recalcular["Recalcular bundle y readiness"]
Recalcular --> Auditoria["Registrar cambio_version"]
Auditoria --> Respuesta["Devolver versión y readiness"]
ErrorPermiso --> Fin["Fin"]
Respuesta --> Fin
```

**Fuentes del diagrama**
- [versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)

**Fuentes de sección**
- [versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)

### Endpoint de lectura de `release_readiness`

El endpoint `GET /api/operacion/recursos/readiness` acepta `recursoSlug` y `offerCode`. Requiere operador, carga el paquete del recurso, verifica el scope de marca, selecciona la oferta correspondiente y devuelve `evaluateBundleReadiness`.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Readiness as "readiness.ts"
participant Loader as "loadKnowledgeResourceBundle"
participant Bundle as "evaluateBundleReadiness"
Operador->>Readiness : GET recursoSlug offerCode
Readiness->>Readiness : requireOperator
Readiness->>Loader : Cargar paquete publicado o borrador
Loader-->>Readiness : Paquete del recurso
Readiness->>Readiness : assertOperatorBrandScope
Readiness->>Bundle : selectOfferForRequest + evaluateBundleReadiness
Bundle-->>Readiness : eligible, blockers, estadoDisponibilidadVisible
Readiness-->>Operador : Lectura de readiness
```

**Fuentes del diagrama**
- [readiness.ts:5-39](file://src/pages/api/operacion/recursos/readiness.ts#L5-L39)

**Fuentes de sección**
- [readiness.ts:5-39](file://src/pages/api/operacion/recursos/readiness.ts#L5-L39)

### Diagrama de estados de una versión

Una versión pasa por estados editoriales controlados por el campo `estado` y por el indicador `es_vigente`.

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> Publicada : "promover con semver válido"
Publicada --> Archivada : "archivar por nueva versión vigente o retiro"
Publicada --> Publicada : "actualizar metadatos sin cambiar vigencia"
Archivada --> [*]
Borrador --> [*]
```

**Fuentes del diagrama**
- [schema.json de version-recurso:33-49](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L33-L49)
- [versiones.ts:61-85](file://src/pages/api/operacion/recursos/versiones.ts#L61-L85)

**Fuentes de sección**
- [schema.json de version-recurso:33-49](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L33-L49)
- [versiones.ts:61-85](file://src/pages/api/operacion/recursos/versiones.ts#L61-L85)

### Diagrama de decisión de acceso por versión

```mermaid
flowchart TD
Entrada["evaluateVersionAccess"] --> GrantActivo{"Grant activo?"}
GrantActivo --> |No| RechazoGrant["allowed=false, grant_inactive"]
GrantActivo --> |Sí| Borrador{"versionEstado == borrador?"}
Borrador --> |Sí| RechazoBorrador["allowed=false, version_draft"]
Borrador --> |No| Expirado{"grant.expira_at <= now?"}
Expirado --> |Sí| RechazoExpirado["allowed=false, grant_expired"]
Expirado --> |No| TimeBoxed{"scope == time_boxed?"}
TimeBoxed --> |Sí| FaltanFecha{"falta expira_at?"}
FaltanFecha --> |Sí| RechazoTimeBoxed["allowed=false, time_boxed_missing_expiry"]
FaltanFecha --> |No| ScopeBase["Usar version_scope_base"]
TimeBoxed --> |No| ScopeBase
ScopeBase --> AllVersions{"scope == all_versions?"}
AllVersions --> |Sí| PermitidoAll["allowed=true, all_versions"]
AllVersions --> |No| SemverValido{"semver válido?"}
SemverValido --> |No| RechazoSemver["allowed=false, invalid_semver"]
SemverValido --> |Sí| Fixed{"scope == fixed_version?"}
Fixed --> |Sí| Igualdad{"igual a version_inicial?"}
Igualdad --> |Sí| PermitidoFixed["allowed=true, fixed_version_match"]
Igualdad --> |No| RechazoFixed["allowed=false, fixed_version_mismatch"]
Fixed --> |No| Minor{"scope == minor_updates?"}
Minor --> |Sí| MayorIgual{"mismo major y >= inicial?"}
MayorIgual --> |Sí| PermitidoMinor["allowed=true, minor_updates_match"]
MayorIgual --> |No| RechazoMinor["allowed=false, minor_updates_out_of_scope"]
Minor --> |No| RechazoScope["allowed=false, unsupported_scope"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Diagrama de decisión de `release_readiness`

```mermaid
flowchart TD
Inicio["evaluateReleaseReadiness"] --> RecursoPublicado{"recurso existe y estado_editorial == publicado?"}
RecursoPublicado --> |No| BloqueoRecurso["blockers += recurso_no_publicado"]
RecursoPublicado --> |Sí| Licencia{"licencia_tipo definida?"}
Licencia --> |No| BloqueoLicencia["blockers += licencia_no_definida"]
Licencia --> |Sí| VersionVigente{"versionVigente publicada y es_vigente?"}
VersionVigente --> |No| BloqueoVersion["blockers += sin_version_vigente_publicada"]
VersionVigente --> |Sí| Oferta{"oferta existe?"}
Oferta --> |No| BloqueoOferta["blockers += sin_oferta_comercial"]
Oferta --> |Sí| Preventa{"disponibilidad_comercial == preventa?"}
Preventa --> |Sí| BloqueoPreventa["blockers += preventa_deshabilitada_v1"]
Preventa --> |No| Disponible{"disponibilidad_comercial == disponible?"}
Disponible --> |No| BloqueoEstado["blockers += oferta_*"]
Disponible --> |Sí| Scope{"oferta.version_scope definida?"}
Scope --> |No| BloqueoScope["blockers += politica_version_no_definida"]
Scope --> |Sí| Descargable{"tipo descargable?"}
Descargable --> |Sí| Activos{"hay activos privados reales obligatorios?"}
Activos --> |No| BloqueoActivos["blockers += sin_activos_privados_reales"]
Activos --> |Sí| Edicion{"taller, evento o actividad?"}
Edicion --> |Sí| Abierta{"hay ediciones abiertas o en curso?"}
Abierta --> |No| BloqueoEdicion["blockers += sin_ediciones_abiertas"]
Abierta --> |Sí| Elegible["eligible=true"]
Descargable --> |No| Edicion
BloqueoActivos --> CalculoEstado["Calcular estadoDisponibilidadVisible"]
BloqueoEdicion --> CalculoEstado
BloqueoPreventa --> CalculoEstado
BloqueoEstado --> CalculoEstado
BloqueoScope --> CalculoEstado
BloqueoOferta --> CalculoEstado
BloqueoVersion --> CalculoEstado
BloqueoLicencia --> CalculoEstado
BloqueoRecurso --> CalculoEstado
CalculoEstado --> Fin["Retornar eligible, blockers y estadoDisponibilidadVisible"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Ejemplos JSON

#### Crear una versión en borrador

```json
{
  "recursoSlug": "mi-guia",
  "semver": "1.0.0",
  "titulo_version": "Primera versión pública",
  "changelog": "Contenido inicial.",
  "estado": "borrador",
  "es_vigente": false
}
```

#### Promover una versión publicada

```json
{
  "recursoDocumentId": "doc-recurso-1",
  "versionDocumentId": "doc-version-1",
  "estado": "publicada",
  "es_vigente": true,
  "changelog": "Corrección de enlaces y actualización de metadatos."
}
```

#### Archivar una versión por retiro de seguridad

```json
{
  "recursoDocumentId": "doc-recurso-1",
  "versionDocumentId": "doc-version-1",
  "estado": "archivada",
  "es_vigente": false,
  "motivo_retiro_seguridad": "Dependencia vulnerable detectada."
}
```

#### Lectura de `release_readiness`

```json
{
  "ok": true,
  "recursoSlug": "mi-guia",
  "offerCode": "OF-GUIA-1",
  "versionVigente": "1.0.0",
  "activosCount": 2,
  "readiness": {
    "eligible": true,
    "blockers": [],
    "estadoDisponibilidadVisible": "disponible"
  }
}
```

#### Respuesta de error por semver inválido

```json
{
  "ok": false,
  "error": "semver inválido; usa formato MAJOR.MINOR.PATCH (ej. 1.0.0)"
}
```

#### Respuesta de error por estado inválido

```json
{
  "ok": false,
  "error": "estado debe ser borrador, publicada o archivada"
}
```

**Fuentes de sección**
- [versiones.ts:20-35](file://src/pages/api/operacion/recursos/versiones.ts#L20-L35)
- [versiones.ts:73-99](file://src/pages/api/operacion/recursos/versiones.ts#L73-L99)
- [readiness.ts:26-35](file://src/pages/api/operacion/recursos/readiness.ts#L26-L35)

### Reglas de negocio aplicadas por `kh-domain-core.mjs`

| Función | Entrada clave | Regla aplicada | Salida relevante |
|---|---|---|---|
| `parseSemver` | Cadena `MAJOR.MINOR.PATCH` | Expresión regular estricta | Objeto `{major, minor, patch, raw}` o `null`. |
| `compareSemver` | Dos versiones | Comparación por `major`, `minor`, `patch` | `-1`, `0`, `1` o `null`. |
| `defaultVersionScopeForResourceType` | `tipo_recurso` | `plano` y `kit_tecnico` → `fixed_version`; resto → `minor_updates`. | Cadena de ámbito. |
| `evaluateVersionAccess` | `grant`, `targetSemver`, `versionEstado`, `now` | Grant activo, no borrador, no expirado, ámbito correcto. | `{allowed, reason}`. |
| `evaluateReleaseReadiness` | `recurso`, `versionVigente`, `activos`, `oferta`, `ediciones` | Publicación, licencia, versión vigente, oferta, activos y ediciones. | `{eligible, blockers, estadoDisponibilidadVisible}`. |

**Fuentes de sección**
- [kh-domain-core.mjs:64-92](file://src/lib/kh-domain-core.mjs#L64-L92)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Migración sin pérdida

La migración de versiones debe respetar estas reglas:

1. **No sobrescribir versiones publicadas.** El endpoint actualiza campos editables como `changelog`, `titulo_version`, `estado`, `es_vigente` y marcas temporales, pero no reemplaza el historial.
2. **Mantener `semver` estable.** Una vez publicado, el número de versión debe permanecer como evidencia histórica.
3. **Preservar `activos` por versión.** Los activos están ligados a la versión mediante la relación `activos`; no deben moverse a otra versión durante una migración.
4. **Preservar `concesiones_iniciales`.** Las concesiones apuntan a `version_inicial_ref`; cambiar la versión vigente no debe invalidar concesiones ya emitidas.
5. **Actualizar solo la versión vigente.** Al marcar una nueva versión como vigente, el endpoint desmarca la anterior y, si estaba publicada, la archiva con `archivada_at`.
6. **Registrar auditoría.** Cada operación escribe un evento `cambio_version` con semver, estado y `es_vigente`.
7. **Validar semver antes de migrar.** Usar `parseSemver` antes de insertar evita entradas corruptas en Strapi.
8. **Verificar `release_readiness` después de migrar.** El endpoint devuelve `readiness` tras guardar, lo que permite detectar bloqueadores antes de exponer el recurso.

**Fuentes de sección**
- [versiones.ts:61-122](file://src/pages/api/operacion/recursos/versiones.ts#L61-L122)
- [schema.json de version-recurso:54-65](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L54-L65)

### Errores típicos al publicar versiones inválidas o romper el grafo de dependencias

| Error | Origen | Acción recomendada |
|---|---|---|
| `JSON inválido` | Cuerpo mal formado. | Enviar JSON válido con `Content-Type: application/json`. |
| `recursoSlug o recursoDocumentId requerido` | Falta identificación del recurso. | Incluir al menos uno de los identificadores. |
| `semver inválido; usa formato MAJOR.MINOR.PATCH` | `parseSemver` devuelve `null`. | Usar números enteros separados por puntos. |
| `estado debe ser borrador, publicada o archivada` | Enumeración incorrecta. | Usar solo los tres valores permitidos. |
| `Recurso no encontrado` | No existe en publicado ni borrador. | Verificar slug o documentId. |
| `grant_inactive` | Concesión inactiva. | Reactivar o renovar la concesión. |
| `version_draft` | Intentar acceder a versión en borrador. | Publicar primero la versión. |
| `grant_expired` | Fecha de expiración pasada. | Renovar `expira_at`. |
| `time_boxed_missing_expiry` | Ámbito temporal sin fecha. | Añadir `expira_at`. |
| `invalid_semver` | `version_inicial` o `targetSemver` inválido. | Corregir semver en concesión y recurso. |
| `fixed_version_mismatch` | Versión distinta a la fija. | Usar exactamente `version_inicial`. |
| `minor_updates_out_of_scope` | `major` distinto o versión menor. | Ajustar `version_inicial` o esperar siguiente versión menor. |
| `unsupported_scope` | Ámbito no reconocido. | Usar `fixed_version`, `minor_updates`, `all_versions` o `time_boxed`. |
| `self_reference` | Relación origen igual a destino. | Corregir `origen` y `destino`. |
| `duplicate_relation` | Relación ya existente. | Evitar duplicados. |
| `cycle_detected` | Ciclo en `part_of`, `requires` o `supersedes`. | Reordenar dependencias para eliminar ciclos. |
| `recurso_no_publicado` | Recurso no publicado. | Cambiar `estado_editorial` a `publicado`. |
| `licencia_no_definida` | Falta `licencia_tipo`. | Definir licencia antes de publicar. |
| `sin_version_vigente_publicada` | Falta versión vigente publicada. | Publicar y marcar `es_vigente`. |
| `preventa_deshabilitada_v1` | Oferta en `preventa`. | Cambiar a `disponible` u otro estado permitido. |
| `sin_activos_privados_reales` | Recurso descargable sin activos válidos. | Subir activos con `storage_driver: private_fs` y ruta bajo `recursos/`. |
| `sin_ediciones_abiertas` | Taller, evento o actividad sin ediciones activas. | Abrir o iniciar una edición. |

**Fuentes de sección**
- [versiones.ts:13-35](file://src/pages/api/operacion/recursos/versiones.ts#L13-L35)
- [kh-domain-core.mjs:111-213](file://src/lib/kh-domain-core.mjs#L111-L213)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Pruebas que validan el comportamiento esperado

Las pruebas unitarias cubren:

- `defaultVersionScopeForResourceType` para `guia`, `protocolo`, `formato`, `plano` y `kit_tecnico`.
- `evaluateVersionAccess` para `minor_updates`, `fixed_version`, versiones archivadas y `time_boxed`.
- `computeOriginDedupKey` diferenciando por `recursoId`.
- `validateRelationGraph` rechazando autorreferencias y ciclos.
- `evaluateReleaseReadiness` bloqueando `preventa`, descargables sin activos reales y aceptando casos listos.
- `validatePedagogicalMetadata` rechazando campos VAK prohibidos.

Estas pruebas son la referencia más cercana a la implementación real de las reglas de negocio para `version-recurso`.

**Fuentes de sección**
- [kh-domain-core.test.mjs:12-18](file://tests/kh-domain-core.test.mjs#L12-L18)
- [kh-domain-core.test.mjs:20-63](file://tests/kh-domain-core.test.mjs#L20-L63)
- [kh-domain-core.test.mjs:65-103](file://tests/kh-domain-core.test.mjs#L65-L103)
- [kh-domain-core.test.mjs:105-135](file://tests/kh-domain-core.test.mjs#L105-L135)

## Análisis de dependencias

```mermaid
graph LR
VersionesTS["versiones.ts"] --> Domain["kh-domain-core.mjs"]
ReadinessTS["readiness.ts"] --> Domain
VersionesTS --> Governance["kh-governance-core.mjs"]
VersionesTS --> Audit["kh-governance-audit.ts"]
VersionesTS --> Loader["kh-resource-loader.ts"]
VersionesTS --> Auth["operacion-recursos-auth.ts"]
VersionesTS --> StrapiLib["lib/strapi.ts"]
ReadinessTS --> Loader
ReadinessTS --> Auth
StrapiLib --> StrapiAPI["Strapi version-recurso"]
```

**Fuentes del diagrama**
- [versiones.ts:1-8](file://src/pages/api/operacion/recursos/versiones.ts#L1-L8)
- [readiness.ts:1-3](file://src/pages/api/operacion/recursos/readiness.ts#L1-L3)
- [kh-domain-core.mjs:1-50](file://src/lib/kh-domain-core.mjs#L1-L50)

**Fuentes de sección**
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

## Consideraciones de rendimiento

- `parseSemver` y `compareSemver` son operaciones O(1) sobre cadenas cortas.
- `evaluateVersionAccess` es O(1) salvo por la comparación semver, que también es constante.
- `validateRelationGraph` construye un grafo adyacente y recorre nodos alcanzables; su complejidad depende del número de aristas del tipo evaluado.
- `evaluateReleaseReadiness` itera sobre `activos` y `ediciones`; mantener esas listas filtradas antes de llamar reduce el costo.
- El endpoint de versiones vuelve a cargar el paquete del recurso tras guardar; esto garantiza coherencia, pero añade una llamada adicional a Strapi.
- No hay caché explícito en estos archivos; si la carga de paquetes se vuelve costosa, la optimización debe hacerse en `kh-resource-loader.ts`, no en `kh-domain-core.mjs`.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de resolución de problemas

### Problema: No puedo publicar porque aparece `preventa_deshabilitada_v1`

La oferta comercial asociada tiene `disponibilidad_comercial === 'preventa'`. En V1, preventa impide considerar la versión elegible. Cambia la oferta a `disponible` u otro estado permitido antes de promover la versión.

**Fuentes de sección**
- [kh-domain-core.mjs:235-246](file://src/lib/kh-domain-core.mjs#L235-L246)

### Problema: `evaluateVersionAccess` devuelve `minor_updates_out_of_scope`

La concesión fue emitida con `minor_updates` y `version_inicial`, pero la versión objetivo rompe la regla de mismo `major` o es menor que la inicial. Usa una versión dentro del mismo `major` y mayor o igual a `version_inicial`, o emite una nueva concesión con `all_versions` o `fixed_version`.

**Fuentes de sección**
- [kh-domain-core.mjs:151-156](file://src/lib/kh-domain-core.mjs#L151-L156)

### Problema: `validateRelationGraph` devuelve `cycle_detected`

Se intentó añadir una relación `part_of`, `requires` o `supersedes` que cierra un ciclo. Revisa el grafo existente y elimina o reordena la arista que produce el ciclo.

**Fuentes de sección**
- [kh-domain-core.mjs:186-210](file://src/lib/kh-domain-core.mjs#L186-L210)

### Problema: `release_readiness` dice `sin_activos_privados_reales`

El recurso es descargable y no hay activos con `activo !== false`, `rol_entregable === 'obligatorio'`, `storage_driver === 'private_fs'` y `ruta_privada` que empiece por `recursos/`. Sube el activo al almacenamiento privado y vincúlalo a la versión correcta.

**Fuentes de sección**
- [kh-domain-core.mjs:248-260](file://src/lib/kh-domain-core.mjs#L248-L260)

### Problema: `release_readiness` dice `sin_ediciones_abiertas`

El recurso es `taller`, `evento` o `actividad`, pero no hay ediciones con estado `abierta` o `en_curso`. Abre o inicia una edición antes de publicar.

**Fuentes de sección**
- [kh-domain-core.mjs:262-269](file://src/lib/kh-domain-core.mjs#L262-L269)

### Problema: `recurso no encontrado` en versiones.ts

El paquete no se encontró en estado `published` ni en `draft`. Verifica `recursoSlug` o `recursoDocumentId` y el estado editorial del recurso padre.

**Fuentes de sección**
- [versiones.ts:37-52](file://src/pages/api/operacion/recursos/versiones.ts#L37-L52)

## Conclusión

`version-recurso` implementa un versionado semántico inmutable donde cada versión es un snapshot histórico con estado editorial explícito y única versión vigente por recurso. Las reglas de negocio viven en `kh-domain-core.mjs`, que centraliza `parseSemver`, `compareSemver`, `defaultVersionScopeForResourceType`, `evaluateVersionAccess` y `evaluateReleaseReadiness`. El endpoint operativo `versiones.ts` aplica autenticación, permisos, validación semver, promoción, archivo de la versión anterior y auditoría. El endpoint `readiness.ts` expone el estado de publicación y los bloqueadores que impiden la disponibilidad visible.

Para trabajar con esta entidad de forma segura, siempre valida semver antes de escribir, respeta el ámbito de versión de la concesión, no sobrescribe versiones publicadas, preserva activos y concesiones por versión, y revisa `release_readiness` antes de exponer el recurso.

## Apéndices

### Resumen rápido de decisiones

| Decisión | Responsable | Ubicación |
|---|---|---|
| Validar semver | Endpoint operativo | `versiones.ts` |
| Determinar ámbito por defecto | Lógica de dominio | `kh-domain-core.mjs` |
| Evaluar acceso por concesión | Lógica de dominio | `kh-domain-core.mjs` |
| Calcular disponibilidad de lanzamiento | Lógica de dominio | `kh-domain-core.mjs` |
| Registrar cambio editorial | Endpoint operativo | `versiones.ts` |
| Consultar readiness | Endpoint operativo | `readiness.ts` |
| Persistir versión | Strapi | `strapi/src/api/version-recurso` |

[Esta sección resume hallazgos sin analizar archivos adicionales.]