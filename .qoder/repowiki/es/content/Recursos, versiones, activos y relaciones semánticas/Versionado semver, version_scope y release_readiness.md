# Versionado semver, version_scope y release_readiness

<cite>
**Archivos referenciados en este documento**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [operacion/recursos/index.ts](file://src/pages/api/operacion/recursos/index.ts)
- [operacion/recursos/versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [operacion/recursos/ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [operacion/recursos/readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [verify-kh02-staging.mjs](file://scripts/verify-kh02-staging.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el versionado](#estructura-del-proyecto-relacionada-con-el-versionado)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica cómo el sistema aplica versionado semántico a los recursos formativos, cómo se validan las versiones, qué políticas comerciales controlan el acceso a versiones posteriores y por qué `release_readiness` es un criterio obligatorio antes de exponer una versión al catálogo público.

El enfoque está pensado para lectores técnicos y no técnicos: primero se presenta el flujo completo, después se analizan las funciones `parseSemver`, `compareSemver`, `computeOriginDedupKey` y `evaluateReleaseReadiness`, y finalmente se muestra cómo interactúan las operaciones de creación de recurso, versión fija, evaluación de disponibilidad, vinculación de activos y publicación vía catálogo público.

Los identificadores de código, rutas de archivo, nombres de content-types de Strapi y variables de entorno se mantienen sin traducir para preservar trazabilidad con el repositorio.

## Estructura del proyecto relacionada con el versionado

El versionado de recursos no vive en un solo archivo. Se distribuye entre tres capas:

| Capa | Archivo principal | Responsabilidad |
|---|---|---|
| Núcleo de dominio | `src/lib/kh-domain-core.mjs` | Define `parseSemver`, `compareSemver`, `computeOriginDedupKey`, `evaluateVersionAccess`, `evaluateReleaseReadiness` y catálogos como `VERSION_SCOPES`. |
| Carga de paquete de recurso | `src/lib/kh-resource-loader.ts` | Construye el paquete con recurso, versiones, versión vigente, activos, ofertas y ediciones; selecciona oferta y envuelve `evaluateReleaseReadiness`. |
| Operaciones operativas | `src/pages/api/operacion/recursos/*.ts` | Creación de recurso, gestión de versiones, gestión de ofertas y evaluación explícita de `release_readiness`. |
| Verificación de evidencia | `scripts/verify-khNN-staging.mjs` | Ejemplos reales de uso de `version_scope`, `origin_dedup_key` y `computeOriginDedupKey`. |

```mermaid
graph TB
Dominio["Núcleo de dominio<br/>kh-domain-core.mjs"]
Cargador["Cargador de paquete<br/>kh-resource-loader.ts"]
OperacionRecurso["Operación de recurso<br/>operacion/recursos/index.ts"]
OperacionVersiones["Operación de versiones<br/>operacion/recursos/versiones.ts"]
OperacionOfertas["Operación de ofertas<br/>operacion/recursos/ofertas.ts"]
OperacionReadiness["Operación de readiness<br/>operacion/recursos/readiness.ts"]
Verificador["Verificador de evidencia<br/>scripts/verify-kh02-staging.mjs"]
OperacionRecurso --> Cargador
OperacionVersiones --> Cargador
OperacionOfertas --> Cargador
OperacionReadiness --> Cargador
Cargador --> Dominio
Verificador --> Dominio
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [operacion/recursos/ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [operacion/recursos/readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [verify-kh02-staging.mjs:321-415](file://scripts/verify-kh02-staging.mjs#L321-L415)

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [operacion/recursos/ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [operacion/recursos/readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [verify-kh02-staging.mjs:310-474](file://scripts/verify-kh02-staging.mjs#L310-L474)

## Componentes centrales

### `parseSemver`: normalización estricta de MAJOR.MINOR.PATCH

`parseSemver` acepta únicamente cadenas que coinciden con el patrón `MAJOR.MINOR.PATCH`. No acepta prelanzamientos, etiquetas ni extensiones arbitrarias. Si el formato no coincide, devuelve `null`.

Esto responde directamente al requisito de que el sistema no acepte versiones arbitrarias. La API de versiones rechaza cualquier entrada donde `parseSemver` devuelva `null`, salvo cuando ya existe un `versionDocumentId` que indica actualización de una versión existente.

La función también normaliza la salida numérica mediante `Number()`, lo que evita diferencias visuales como `01.02.03` frente a `1.2.3`. El campo `raw` contiene la versión canónica reescrita.

**Fuentes de sección**
- [kh-domain-core.mjs:64-73](file://src/lib/kh-domain-core.mjs#L64-L73)
- [operacion/recursos/versiones.ts:30-32](file://src/pages/api/operacion/recursos/versiones.ts#L30-L32)

### `compareSemver`: ordenamiento determinista

`compareSemver` compara dos versiones semver y devuelve `-1`, `0` o `1`. Si alguna versión no puede parsearse, devuelve `null`.

El orden es jerárquico: primero `major`, luego `minor`, luego `patch`. Esta comparación es la base para decidir si una concesión permite acceder a una versión posterior dentro de su política comercial.

**Fuentes de sección**
- [kh-domain-core.mjs:75-83](file://src/lib/kh-domain-core.mjs#L75-L83)

### `defaultVersionScopeForResourceType`: política por defecto según tipo de recurso

La función establece una política de versión por defecto cuando no se especifica:

| Tipo de recurso | Política por defecto | Justificación operativa |
|---|---|---|
| `plano` | `fixed_version` | Documento técnico que debe permanecer inmutable tras publicación. |
| `kit_tecnico` | `fixed_version` | Paquete técnico que requiere estabilidad exacta. |
| `guia` | `minor_updates` | Puede recibir correcciones menores sin romper acuerdos existentes. |
| `protocolo` | `minor_updates` | Corrección de errores permitida dentro del mismo mayor. |
| `formato` | `minor_updates` | Plantilla evolutiva dentro del mismo mayor. |
| `curso` | `minor_updates` | Evolución compatible dentro del mismo mayor. |
| `programa_ruta` | `minor_updates` | Ruta evolutiva dentro del mismo mayor. |
| Otros tipos | `minor_updates` | Fallback seguro hacia evolución controlada. |

**Fuentes de sección**
- [kh-domain-core.mjs:85-92](file://src/lib/kh-domain-core.mjs#L85-L92)

### `computeOriginDedupKey`: clave de deduplicación dual

`computeOriginDedupKey` construye una clave SHA-256 a partir de cinco campos canónicos:

1. `origenActivacion`
2. `referenciaExterna`
3. `ofertaCodigo`
4. `subjectKey`
5. `recursoId`

La clave resultante se almacena en `origin_dedup_key` de la concesión. Esto habilita idempotencia dual:

- **Idempotencia por origen**: si un integrador reintenta crear una concesión con el mismo origen, referencia externa, oferta, sujeto y recurso, el sistema puede detectar duplicidad.
- **Idempotencia por concesión**: el campo `origin_dedup_key` actúa como firma determinista del intento original, útil ante reintentos de pasarelas, colas o flujos asíncronos.

El verificador `verify-kh02-staging.mjs` calcula claves distintas para orígenes diferentes y verifica que una clave duplicada sea rechazada.

```mermaid
flowchart TD
Inicio(["computeOriginDedupKey"]) --> Campos["Recopiar origenActivacion,<br/>referenciaExterna,<br/>ofertaCodigo,<br/>subjectKey,<br/>recursoId"]
Campos --> Trim["Normalizar cada campo<br/>como cadena y recortar espacios"]
Trim --> Unir["Unir con separador '|'"]
Unir --> Hash["Calcular SHA-256 UTF-8"]
Hash --> Hex["Devolver digest hexadecimal"]
Hex --> Fin(["Clave de deduplicación"])
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:94-109](file://src/lib/kh-domain-core.mjs#L94-L109)

**Fuentes de sección**
- [kh-domain-core.mjs:94-109](file://src/lib/kh-domain-core.mjs#L94-L109)
- [verify-kh02-staging.mjs:321-415](file://scripts/verify-kh02-staging.mjs#L321-L415)

### Políticas `version_scope`

Las políticas están definidas en `VERSION_SCOPES` y son:

| Política | Significado | Cuándo aplicar | Riesgo si se usa incorrectamente |
|---|---|---|---|
| `fixed_version` | Acceso solo a la versión inicial exacta. | Planos, kits técnicos o documentos legales que no deben cambiar. | Bloquear actualizaciones legítimas o permitir cambios inesperados. |
| `minor_updates` | Permite versiones del mismo `major` mayores o iguales que la inicial. | Guías, protocolos, formatos, cursos y rutas. | Romper enlaces canónicos si se sube `major`. |
| `all_versions` | Permite cualquier versión posterior. | Recursos cuyo contenido evoluciona libremente y cuya compatibilidad es responsabilidad del consumidor. | Exposición accidental a cambios incompatibles. |
| `time_boxed` | Versión temporal con validez limitada por tiempo. | Promociones, cohortes temporales o accesos provisionales. | Olvidar `expira_at` o `version_scope_base`. |

Cuando `version_scope` es `time_boxed`, la evaluación efectiva usa `grant.version_scope_base`, con fallback a `minor_updates`. Además, `time_boxed` exige `expira_at`; si falta, la evaluación devuelve `time_boxed_missing_expiry`.

**Fuentes de sección**
- [kh-domain-core.mjs:37-38](file://src/lib/kh-domain-core.mjs#L37-L38)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [operacion/recursos/ofertas.ts:38-40](file://src/pages/api/operacion/recursos/ofertas.ts#L38-L40)

### `evaluateVersionAccess`: aplicación de la política sobre una versión concreta

Esta función implementa la lógica real de acceso:

1. Valida que la concesión esté activa.
2. Rechaza versiones en estado borrador.
3. Aplica expiración temporal si existe.
4. Resuelve `time_boxed` a su scope base.
5. Aplica `all_versions`, `fixed_version` o `minor_updates`.
6. Devuelve un motivo claro para decisiones negativas.

```mermaid
flowchart TD
Entrada(["evaluateVersionAccess"]) --> GrantActivo{"Concesión activa?"}
GrantActivo --> |No| RechazarGrant["allowed=false<br/>grant_inactive"]
GrantActivo --> |Sí| Borrador{"Versión borrador?"}
Borrador --> |Sí| RechazarBorrador["allowed=false<br/>version_draft"]
Borrador --> |No| Expira{"Tiene expira_at?"}
Expira --> |Sí y vencida| RechazarExpirada["allowed=false<br/>grant_expired"]
Expira --> |No o vigente| ScopeTimeBoxed{"scope time_boxed?"}
ScopeTimeBoxed --> |Sí y sin expiry| RechazarTimeBoxed["allowed=false<br/>time_boxed_missing_expiry"]
ScopeTimeBoxed --> |No| AllVersions{"all_versions?"}
AllVersions --> |Sí| PermitirAll["allowed=true<br/>all_versions"]
AllVersions --> |No| Fixed{"fixed_version?"}
Fixed --> |Sí| CompararExacto["compareSemver igual?"]
Fixed --> |No| Minor{"minor_updates?"}
CompararExacto --> ResultadoFinal["allowed + reason"]
Minor --> CompararMayorIgual["mismo major y >= inicial?"]
CompararMayorIgual --> ResultadoFinal
ResultadoFinal --> Salida(["Decisión de acceso"])
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### `evaluateReleaseReadiness`: criterio obligatorio antes de publicar

`evaluateReleaseReadiness` evalúa si un recurso cumple condiciones mínimas para estar disponible. Devuelve:

- `eligible`: booleano.
- `blockers`: lista de razones.
- `estadoDisponibilidadVisible`: valor visible para el catálogo.

Los bloqueadores más relevantes son:

| Bloqueador | Condición | Implicación |
|---|---|---|
| `recurso_no_publicado` | `estado_editorial !== 'publicado'` | El recurso no está editorialmente listo. |
| `licencia_no_definida` | Falta `licencia_tipo` | Imposible determinar derechos de uso. |
| `sin_version_vigente_publicada` | Falta versión vigente publicada o marcada como vigente | No hay punto de anclaje semver. |
| `sin_oferta_comercial` | Falta oferta | No hay contrato comercial asociado. |
| `preventa_deshabilitada_v1` | Oferta en preventa | Preventa está prohibida en V1. |
| `politica_version_no_definida` | Oferta sin `version_scope` | Imposible aplicar política de versión. |
| `sin_activos_privados_reales` | Tipo descargable sin activo privado válido | Riesgo de enlace roto o descarga fallida. |
| `sin_ediciones_abiertas` | Taller, evento o actividad sin edición abierta | Recurso viviente sin capacidad de entrega. |

Si hay bloqueadores relacionados con activos privados o versión vigente, el estado visible puede ser `en_preparacion` o `proximamente`. En otros casos, es `temporalmente_no_disponible`.

**Fuentes de sección**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

## Vista general de la arquitectura

El flujo comienza en la operación operativa y termina en el núcleo de dominio. El cargador de paquete centraliza la lectura de Strapi y la selección de oferta.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant APIVersiones as "POST /api/operacion/recursos/versiones"
participant Cargador as "loadKnowledgeResourceBundle"
participant Dominio as "kh-domain-core.mjs"
participant Strapi as "Strapi"
participant Readiness as "evaluateBundleReadiness"
Operador->>APIVersiones : "Crear o actualizar versión"
APIVersiones->>APIVersiones : "Validar semver con parseSemver"
APIVersiones->>Cargador : "Cargar paquete del recurso"
Cargador->>Strapi : "Consultar recurso, versiones, ofertas, ediciones"
Strapi-->>Cargador : "Paquete cargado"
Cargador-->>APIVersiones : "Bundle con versionVigente"
APIVersiones->>Strapi : "Actualizar o crear versión"
APIVersiones->>Cargador : "Recargar bundle actualizado"
Cargador->>Readiness : "Evaluar release_readiness"
Readiness->>Dominio : "evaluateReleaseReadiness"
Dominio-->>Readiness : "eligible, blockers, estadoDisponibilidadVisible"
Readiness-->>APIVersiones : "Resultado de readiness"
APIVersiones-->>Operador : "Versión guardada + readiness"
```

**Fuentes del diagrama**
- [operacion/recursos/versiones.ts:9-127](file://src/pages/api/operacion/recursos/versiones.ts#L9-L127)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Análisis detallado por componente

### Flujo completo: crear recurso, crear versión fija, evaluar readiness, vincular activo y exponer vía catálogo público

#### Paso 1: crear recurso

La operación `POST /api/operacion/recursos` valida:

- Título y slug o documentId.
- `tipo_recurso` contra `RESOURCE_TYPES`.
- `modalidad_entrega` contra `DELIVERY_MODALITIES`.
- `licencia_tipo` contra el conjunto permitido.
- `madurez_tecnica` contra `MATURITY_LEVELS`.
- `estado_editorial` contra `EDITORIAL_STATES`.
- Metadatos pedagógicos con `validatePedagogicalMetadata`.
- Contenido prohibido con `scanForbiddenVakContent`.

Después crea o actualiza el recurso en Strapi, registra auditoría gubernamental y, si corresponde, sincroniza con reservas.

**Fuentes de sección**
- [operacion/recursos/index.ts:115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)

#### Paso 2: crear versión fija

La operación `POST /api/operacion/recursos/versiones` valida:

- `recursoSlug` o `recursoDocumentId`.
- `semver` con `parseSemver`, salvo cuando se actualiza un `versionDocumentId`.
- `estado` entre `borrador`, `publicada` y `archivada`.
- Capacidad `MANAGE_VERSIONS_ASSETS`.

Si se marca una nueva versión como vigente, la versión anterior pierde `es_vigente`. Si estaba publicada, se archiva automáticamente con `archivada_at`.

Al crear, se guarda `semver` como `parseSemver(semver).raw`, garantizando canonización.

**Fuentes de sección**
- [operacion/recursos/versiones.ts:9-127](file://src/pages/api/operacion/recursos/versiones.ts#L9-L127)

#### Paso 3: evaluar `release_readiness`

La operación `GET /api/operacion/recursos/readiness` requiere autenticación de operador, carga el paquete del recurso y devuelve:

- `recursoSlug`
- `offerCode`
- `versionVigente.semver`
- `activosCount`
- `readiness`

Internamente llama a `evaluateBundleReadiness`, que envuelve `evaluateReleaseReadiness`.

**Fuentes de sección**
- [operacion/recursos/readiness.ts:5-39](file://src/pages/api/operacion/recursos/readiness.ts#L5-L39)
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

#### Paso 4: vincular activo

Los activos se cargan junto con la versión vigente. Para tipos descargables, `evaluateReleaseReadiness` exige al menos un activo privado real con:

- `activo !== false`
- `rol_entregable === 'obligatorio'`
- `storage_driver === 'private_fs'`
- `ruta_privada` como cadena
- `ruta_privada` que comience con `recursos/`

Si no hay activos válidos, el bloqueador `sin_activos_privados_reales` impide la disponibilidad visible.

**Fuentes de sección**
- [kh-domain-core.mjs:248-260](file://src/lib/kh-domain-core.mjs#L248-L260)
- [kh-resource-loader.ts:66-101](file://src/lib/kh-resource-loader.ts#L66-L101)

#### Paso 5: exponer vía catálogo público

La operación `GET /api/operacion/recursos` devuelve recursos filtrados por marca, incluyendo `versionVigente.semver`, `activosCount`, oferta principal y `readiness`. La oferta principal incluye `version_scope`, que determina cómo se aplicará `evaluateVersionAccess` a futuras concesiones.

**Fuentes de sección**
- [operacion/recursos/index.ts:34-113](file://src/pages/api/operacion/recursos/index.ts#L34-L113)

### Relación entre concesiones, matrículas, adquisiciones y descarga segura de activos

El versionado afecta directamente a las concesiones:

| Concepto | Relación con versionado |
|---|---|
| Concesión | Almacena `version_inicial`, `version_scope`, `version_scope_base`, `expira_at` y `origin_dedup_key`. |
| Matrícula | Puede existir sin concesión directa; la prueba verifica concesiones sin matrícula. |
| Adquisición | Origen de activación, referencia externa y oferta forman parte de `computeOriginDedupKey`. |
| Descarga segura | Solo activos privados bajo `recursos/` cumplen `release_readiness` para tipos descargables. |

El verificador `verify-kh02-staging.mjs` demuestra que:

- Diferentes orígenes generan claves distintas.
- Una clave duplicada debe rechazarse.
- Una concesión puede crearse sin matrícula.
- Dos concesiones independientes pueden coexistir sobre la misma matrícula.

**Fuentes de sección**
- [verify-kh02-staging.mjs:321-415](file://scripts/verify-kh02-staging.mjs#L321-L415)
- [kh-domain-core.mjs:94-159](file://src/lib/kh-domain-core.mjs#L94-L159)

### Rollback seguro y preservación de versiones anteriores

El rollback no elimina versiones. Cuando una nueva versión se marca como vigente:

1. La versión anterior pierde `es_vigente`.
2. Si estaba publicada, cambia a `archivada` con `archivada_at`.
3. El registro histórico permanece en Strapi.
4. Las concesiones existentes siguen evaluándose contra su `version_inicial` y `version_scope`.

Esto preserva compatibilidad con concesiones vigentes y evita romper enlaces canónicos basados en versiones anteriores.

**Fuentes de sección**
- [operacion/recursos/versiones.ts:61-71](file://src/pages/api/operacion/recursos/versiones.ts#L61-L71)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Riesgos de romper enlaces canónicos

Los riesgos principales son:

| Riesgo | Causa | Mitigación |
|---|---|---|
| Cambio de `major` bajo `minor_updates` | Producto de versión incompatible publicado como menor. | Usar `compareSemver` y validar `sameMajor`. |
| `time_boxed` sin expiración | Oferta temporal olvidada. | Rechazar con `time_boxed_missing_expiry`. |
| Activos privados faltantes | Publicar sin vincular activo real. | Exigir `sin_activos_privados_reales` como bloqueador. |
| Oferta en preventa | Intentar habilitar preventa en V1. | Rechazar con `presale_disabled_v1`. |
| Deduplicación duplicada | Reintentos sin clave estable. | Usar `origin_dedup_key` generado por `computeOriginDedupKey`. |

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [operacion/recursos/ofertas.ts:29-40](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L40)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Análisis de dependencias

```mermaid
graph LR
ParseSemver["parseSemver"]
CompareSemver["compareSemver"]
ComputeDedup["computeOriginDedupKey"]
EvaluateAccess["evaluateVersionAccess"]
EvaluateReadiness["evaluateReleaseReadiness"]
LoadBundle["loadKnowledgeResourceBundle"]
SelectOffer["selectOfferForRequest"]
BundleReadiness["evaluateBundleReadiness"]
ParseSemver --> CompareSemver
CompareSemver --> EvaluateAccess
ComputeDedup --> EvaluateAccess
EvaluateAccess --> BundleReadiness
EvaluateReadiness --> BundleReadiness
LoadBundle --> BundleReadiness
SelectOffer --> BundleReadiness
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

**Fuentes de sección**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

## Consideraciones de rendimiento

- `loadKnowledgeResourceBundle` realiza consultas paralelas a versiones, ofertas y ediciones mediante `Promise.all`.
- `evaluateReleaseReadiness` opera sobre estructuras ya cargadas; no hace llamadas adicionales a Strapi.
- `computeOriginDedupKey` usa SHA-256 sobre una cadena pequeña; el costo es despreciable comparado con las I/O de Strapi.
- `compareSemver` es O(1) respecto al número de componentes semver.
- La validación de `release_readiness` es lineal respecto al número de activos y ediciones.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de resolución de problemas

| Síntoma | Posible causa | Acción recomendada |
|---|---|---|
| `semver inválido; usa formato MAJOR.MINOR.PATCH` | Cadena con etiqueta, guion o formato incorrecto. | Enviar `1.0.0` en lugar de `1.0.0-beta`. |
| `resource_not_ready` | Oferta intentada como `disponible` sin cumplir requisitos. | Corregir `blockers` antes de habilitar la oferta. |
| `presale_disabled_v1` | Oferta creada con `preventa`. | Cambiar a `disponible`, `pausada`, `agotada` o `retirada`. |
| `time_boxed_missing_expiry` | `time_boxed` sin `expira_at`. | Definir vigencia temporal antes de publicar. |
| `sin_activos_privados_reales` | Tipo descargable sin activo privado válido. | Vincular activo con `storage_driver === 'private_fs'` y ruta bajo `recursos/`. |
| `sin_version_vigente_publicada` | Ninguna versión marcada como vigente y publicada. | Marcar una versión como `es_vigente` y `estado === 'publicada'`. |
| `grant_expired` | Concesión vencida. | Renovar `expira_at` o emitir nueva concesión. |
| `minor_updates_out_of_scope` | Versión mayor publicada bajo política menor. | Subir como nuevo `major` o ajustar `version_scope`. |
| `origin_dedup_key` duplicado | Reintento idéntico de adquisición. | Confirmar si debe ser idempotente o corregir `referencia_externa`. |

**Fuentes de sección**
- [operacion/recursos/versiones.ts:30-35](file://src/pages/api/operacion/recursos/versiones.ts#L30-L35)
- [operacion/recursos/ofertas.ts:29-40](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L40)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Conclusión

El versionado semver aplicado a recursos formativos depende de tres pilares:

1. **Normalización estricta**: `parseSemver` prohíbe versiones arbitrarias y garantiza canonización.
2. **Política comercial clara**: `version_scope` define cuánto puede evolucionar una concesión, con soporte especial para `time_boxed`.
3. **Gato editorial obligatorio**: `release_readiness` impide exposición pública hasta que recurso, licencia, versión vigente, oferta, activos y ediciones cumplan condiciones mínimas.

`computeOriginDedupKey` completa el modelo al proporcionar idempotencia dual junto a `origin_dedup_key` y `events_inbox`, protegiendo concesiones ante reintentos sin sacrificar trazabilidad.

El diseño prioriza preservación: las versiones anteriores se archivan, no eliminan; las concesiones existentes se resuelven contra su versión inicial; y los enlaces canónicos sobreviven al rollback.

## Apéndices

### Resumen rápido de reglas

| Regla | Implementación |
|---|---|
| Formato de versión | `parseSemver` exige `MAJOR.MINOR.PATCH`. |
| Orden de versiones | `compareSemver` compara major, minor, patch. |
| Política por defecto | `defaultVersionScopeForResourceType`. |
| Clave de deduplicación | `computeOriginDedupKey`. |
| Acceso por política | `evaluateVersionAccess`. |
| Disponibilidad pública | `evaluateReleaseReadiness`. |
| Paquete operativo | `loadKnowledgeResourceBundle`. |
| Selección de oferta | `selectOfferForRequest`. |
| Evaluación desde paquete | `evaluateBundleReadiness`. |

[Esta sección resume conceptos ya analizados y no añade nuevas dependencias de código.]