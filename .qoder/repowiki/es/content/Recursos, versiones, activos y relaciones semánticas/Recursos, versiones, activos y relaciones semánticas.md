# Recursos, versiones, activos y relaciones semánticas

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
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
Este documento describe el modelo de recursos, versiones, activos y relaciones semánticas del sistema Iwagé Conocimiento. El sistema opera con dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. Los content-types `recurso-conocimiento`, `version-recurso`, `activo-conocimiento` y `relacion-recurso` definen la identidad canónica, el versionado semántico inmutable, los entregables protegidos y el grafo tipado sin ciclos. Las funciones clave de dominio están implementadas en `kh-domain-core.mjs`, mientras que las operaciones editoriales se exponen mediante endpoints operativos en `src/pages/api/operacion/recursos`.

El enfoque prioriza coexistencia de versiones, snapshots inmutables, prevención de pérdida durante rollback, subida segura de activos privados y evaluación estricta de `release_readiness`.

## Estructura del proyecto
El modelo reside principalmente en `strapi/src/api/*/content-types/*`, con lógica de dominio en `src/lib/kh-domain-core.mjs` y orquestación editorial en `src/pages/api/operacion/recursos`. La carga de bundles y la evaluación de disponibilidad se apoyan en `src/lib/kh-resource-loader.ts`, mientras que el almacenamiento privado se gestiona en `src/lib/private-storage.mjs`.

```mermaid
graph TB
subgraph "Strapi"
RC["recurso-conocimiento"]
VR["version-recurso"]
AC["activo-conocimiento"]
RR["relacion-recurso"]
end
subgraph "BFF Astro"
CORE["kh-domain-core.mjs"]
LOADER["kh-resource-loader.ts"]
UPLOAD["activos/upload.ts"]
READINESS["readiness.ts"]
VERSIONS["versiones.ts"]
RELATIONS["relaciones.ts"]
STORAGE["private-storage.mjs"]
end
RC --> VR
VR --> AC
RC --> RR
CORE --> LOADER
UPLOAD --> STORAGE
UPLOAD --> LOADER
READINESS --> LOADER
VERSIONS --> LOADER
RELATIONS --> CORE
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)

## Componentes principales
- `recurso-conocimiento`: identidad canónica, taxonomía, licenciamiento, procedencia y estados editoriales.
- `version-recurso`: versión semántica inmutable con única versión vigente por recurso.
- `activo-conocimiento`: entregable binario protegido o referencia externa dentro de una ResourceVersion.
- `relacion-recurso`: grafo tipado reutilizable entre KnowledgeResource sin autorreferencias ni ciclos DAG.

Cada content-type tiene su esquema y, cuando aplica, lifecycles para invariantes editoriales.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)

## Vista general de la arquitectura
La publicación mínima requiere recurso publicado, licencia definida, versión vigente publicada, oferta comercial válida y activos privados reales cuando corresponde. Las relaciones semánticas se validan como DAG para tipos críticos y se registran cambios editoriales en auditoría.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Upload as "activos/upload.ts"
participant Storage as "private-storage.mjs"
participant Strapi as "Strapi (activos)"
participant Loader as "kh-resource-loader.ts"
participant Core as "kh-domain-core.mjs"
Operador->>Upload : POST /api/operacion/recursos/activos
Upload->>Upload : Autenticar operador y validar formulario
Upload->>Loader : loadKnowledgeResourceBundle()
Loader-->>Upload : Bundle (recurso, versiones, activos)
Upload->>Storage : writePrivateResourceFile()
Storage-->>Upload : rutaPrivada, sha256, mime, tamaño
Upload->>Strapi : strapiCreate('activos-conocimiento')
Strapi-->>Upload : Activo creado
Upload->>Loader : evaluateBundleReadiness(bundle, oferta)
Loader->>Core : evaluateReleaseReadiness(...)
Core-->>Loader : {eligible, blockers, estadoDisponibilidadVisible}
Loader-->>Upload : Readiness
Upload-->>Operador : Respuesta con activo y readiness
```

**Fuentes del diagrama**
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

## Análisis detallado por componente

### Modelo recurso-conocimiento
- Campos clave: `titulo`, `slug`, `subtitulo`, `resumen`, `descripcion`, `portada`, `tipo_recurso`, `modalidad_entrega`, `nivel`, `categoria_slug`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, campos JSON de metadatos y procedencia, y relaciones con marca, programa, versiones, ofertas, concesiones, ediciones, relaciones salientes/entrantes, registros editoriales, productores y contribuciones.
- Estados editoriales: `borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado`.
- Draft and publish está habilitado; lifecycles aplican validación pedagógica antes de crear o actualizar.

Restricciones relevantes:
- `slug` es UID derivado de `titulo`.
- `tipo_recurso` y `modalidad_entrega` son enumeraciones requeridas.
- `licencia_tipo` influye en `release_readiness`.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)

### Modelo version-recurso
- Campos clave: relación con `recurso`, `recurso_document_id`, `semver`, `titulo_version`, `changelog`, `estado`, `es_vigente`, `publicada_at`, `archivada_at`, `motivo_retiro_seguridad`, `metadatos_json`, y relaciones con `activos` y `concesiones_iniciales`.
- Versionado semántico inmutable: no hay draft/publish; la única versión vigente por recurso está garantizada por lifecycles.
- Invariantes críticas:
  - Formato MAJOR.MINOR.PATCH.
  - Unicidad de `semver` por `recurso_document_id`.
  - Exclusividad de `es_vigente` por recurso.

Coexistencia de versiones:
- Se permiten múltiples versiones; al activar una nueva como vigente, las anteriores pueden archivarse si estaban publicadas, preservando historial.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)

### Modelo activo-conocimiento
- Campos clave: `asset_key` único, relación con `version`, `titulo`, `descripcion`, `formato`, `rol_entregable`, `visibilidad`, `storage_driver`, `ruta_privada`, `url_externa`, `nombre_archivo`, `mime_type`, `tamano_bytes`, `sha256`, `orden`, `activo`.
- Almacenamiento privado:
  - `storage_driver = private_fs` implica `ruta_privada` bajo `recursos/<slug>/<semver>` y acceso solo vía BFF con ACL.
  - No existen URLs públicas directas a contenido privado.
- Validaciones:
  - `ruta_privada` debe cumplir patrón seguro.
  - `visibilidad = solo_grant` no puede usar `external_url` sin control privado.
  - `url_externa` debe comenzar por `https://` o `http://`.

Subida de activos privados:
- Endpoint valida operador, extensión permitida, tamaño máximo, recurso y versión, escribe archivo en almacenamiento privado, calcula SHA-256 y registra activo en Strapi.
- Reevalúa `release_readiness` tras la subida.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)

### Modelo relacion-recurso
- Campos clave: `origen`, `destino`, `origen_document_id`, `destino_document_id`, `tipo_relacion`, `orden`, `notas`.
- Tipos válidos: `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by`, `related_to`.
- Tipos DAG: `part_of`, `requires`, `supersedes`.
- Invariantes:
  - No autorreferencia.
  - No duplicados exactos.
  - Sin ciclos DAG para tipos críticos.

Validación de grafo:
- `validateRelationGraph` verifica campos, tipo, autorreferencia, duplicados y posibles ciclos usando búsqueda BFS sobre aristas existentes.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

### Funciones de dominio clave

#### parseSemver y compareSemver
- `parseSemver(value)` devuelve objeto con `major`, `minor`, `patch`, `raw` o `null` si no coincide con `MAJOR.MINOR.PATCH`.
- `compareSemver(a, b)` compara componentes numéricamente y retorna `-1`, `0`, `1` o `null` ante entradas inválidas.

Complejidad: O(1). Espacio: O(1).

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

#### defaultVersionScopeForResourceType
- Devuelve `'fixed_version'` para `plano` y `kit_tecnico`; por defecto `'minor_updates'` para guías, formatos, protocolos, plantillas y cursos/rutas.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

#### evaluateVersionAccess
- Evalúa `grant.estado`, `versionEstado`, expiración temporal, scope efectivo (`time_boxed` usa `version_scope_base`) y reglas por scope:
  - `all_versions`: permitido.
  - `fixed_version`: igualdad exacta con `version_inicial`.
  - `minor_updates`: mismo major y mayor o igual que inicial.
- Retorna `{ allowed, reason }`.

Casos cubiertos por pruebas: minor updates, fixed version, time boxed con expiración.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)

#### computeOriginDedupKey
- Canonicaliza campos (`origenActivacion`, `referenciaExterna`, `ofertaCodigo`, `subjectKey`, `recursoId`), concatena con `|` y genera hash SHA-256 hex.
- Útil para idempotencia de origen de activación.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)

#### validateRelationGraph
- Valida campos obligatorios, tipo válido, no autorreferencia, duplicados y ciclo DAG para tipos críticos mediante BFS desde destino hacia origen.
- Retorna `{ ok, reason? }`.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)

#### evaluateReleaseReadiness
- Bloqueadores comunes:
  - Recurso no publicado.
  - Licencia no definida.
  - Sin versión vigente publicada.
  - Oferta ausente o con disponibilidad inválida (incluye `preventa_deshabilitada_v1`).
  - Política de versión no definida en oferta.
- Reglas por tipo descargable:
  - Requiere al menos un activo obligatorio con `storage_driver = private_fs` y `ruta_privada` comenzando por `recursos/`.
- Reglas por tipo evento/taller/actividad:
  - Requiere edición abierta o en curso.
- Calcula `estadoDisponibilidadVisible`: `disponible`, `en_preparacion`, `proximamente`, `temporalmente_no_disponible`.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)

### Subida de activos privados
Flujo operativo:
1. Autenticar operador y validar formulario multipart.
2. Validar extensión permitida y tamaño máximo (15 MB).
3. Cargar bundle por slug/documentId y verificar capacidad `MANAGE_VERSIONS_ASSETS`.
4. Seleccionar versión por `semver` o vigente.
5. Generar o validar `asset_key` único.
6. Escribir archivo en almacenamiento privado y calcular SHA-256.
7. Crear registro de activo en Strapi con metadatos completos.
8. Reevaluar `release_readiness` y registrar auditoría gubernamental.

Seguridad:
- Rutas privadas validadas y sanitizadas.
- No exposición directa; descarga vía endpoint BFF con ACL.

**Fuentes de sección**
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)

### Evaluación de release_readiness y publicación mínima
Endpoint `readiness.ts` carga bundle, selecciona oferta y devuelve readiness consolidado. Publicación mínima exige:
- Recurso publicado.
- Licencia definida.
- Versión vigente publicada.
- Oferta comercial válida y disponible.
- Activos privados reales para tipos descargables.
- Ediciones abiertas para talleres/eventos/actividades.

**Fuentes de sección**
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

### Gestión de versiones y coexistencia
Endpoint `versiones.ts`:
- Valida `semver` y estado.
- Carga bundle y verifica capacidad.
- Si se marca nueva versión como vigente, desmarca/archiva la anterior sin sobrescribirla.
- Actualiza o crea versión con timestamps según estado.
- Reevalúa readiness y registra auditoría.

Coexistencia:
- Múltiples versiones coexisten; solo una es vigente.
- Historial preservado mediante `archivada_at` y `motivo_retiro_seguridad`.

**Fuentes de sección**
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)

### Prevención de pérdida durante rollback
- Las versiones son inmutables: no se sobrescriben semvers.
- Al cambiar vigencia, la versión anterior se archiva con timestamp y motivo opcional.
- Los activos se vinculan a versiones específicas mediante `asset_key` único y `ruta_privada` versionada.
- Auditoría registra cambios editoriales y metadatos de versión/activo.

**Fuentes de sección**
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)

### Ejemplos de grafos válidos, ciclos inválidos y migraciones seguras

Grafo válido:
- A `complements` B.
- B `part_of` C.
- C `requires` D.

Ciclo inválido:
- A `requires` B.
- B `requires` C.
- C `requires` A → rechazado por `cycle_detected`.

Migración segura:
- Crear nueva versión v1.1.0 como borrador.
- Asociar nuevos activos privados.
- Marcar v1.1.0 como vigente; v1.0.0 se archiva automáticamente si estaba publicada.
- Revalidar `release_readiness` antes de publicar.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)

## Análisis de dependencias
Las capas dependen de Strapi para persistencia y de `kh-domain-core.mjs` para reglas de negocio. Los endpoints operativos orquestan autenticación, capacidades, carga de bundles y auditoría.

```mermaid
graph LR
RC["recurso-conocimiento"] --> VR["version-recurso"]
VR --> AC["activo-conocimiento"]
RC --> RR["relacion-recurso"]
CORE["kh-domain-core.mjs"] --> LOADER["kh-resource-loader.ts"]
UPLOAD["activos/upload.ts"] --> LOADER
UPLOAD --> STORAGE["private-storage.mjs"]
READINESS["readiness.ts"] --> LOADER
VERSIONS["versiones.ts"] --> LOADER
RELATIONS["relaciones.ts"] --> CORE
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)

**Fuentes de sección**
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

## Consideraciones de rendimiento
- `parseSemver` y `compareSemver` son O(1) y apropiadas para decisiones rápidas de acceso.
- `evaluateVersionAccess` realiza comparaciones semánticas y chequeos temporales constantes.
- `validateRelationGraph` recorre aristas existentes; en cargas grandes, considerar paginación y caché local de adyacencia.
- `evaluateReleaseReadiness` filtra activos y ediciones; evitar repeticiones innecesarias en UIs frecuentes.

[No se requieren fuentes porque esta sección ofrece orientación general]

## Guía de resolución de problemas
Problemas comunes y soluciones:
- Semver inválido: asegurar formato MAJOR.MINOR.PATCH y unicidad por recurso.
- Ciclo DAG: revisar tipos críticos y eliminar o reordenar aristas conflictivas.
- Autorreferencia: prohibida; corregir origen/destino.
- Activo privado no reconocido: verificar `storage_driver = private_fs` y `ruta_privada` comienza por `recursos/`.
- Release blocked by preventa: cambiar disponibilidad comercial a `disponible`.
- Falta de activos obligatorios: subir activo privado asociado a versión vigente.

**Fuentes de sección**
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)

## Conclusión
El modelo garantiza identidad canónica, versionado semántico inmutable, activos privados seguros y relaciones semánticas libres de ciclos. Las funciones de dominio centralizan reglas de acceso, deduplicación y preparación para publicación. Los endpoints operativos aplican gobernanza, auditoría y reevaluación de readiness, asegurando coexistencia de versiones y prevención de pérdida durante rollback.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]

## Apéndices

### Diagrama de clases de modelos Strapi
```mermaid
classDiagram
class RecursoConocimiento {
+string titulo
+uid slug
+enumeration tipo_recurso
+enumeration modalidad_entrega
+enumeration estado_editorial
+relation marcas
+relation programas
+relation versiones
+relation ofertas
+relation concesiones
+relation ediciones
+relation relaciones_salientes
+relation relaciones_entrantes
}
class VersionRecurso {
+relation recurso
+string recurso_document_id
+string semver
+enumeration estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
+relation activos
+relation concesiones_iniciales
}
class ActivoConocimiento {
+string asset_key
+relation version
+enumeration formato
+enumeration rol_entregable
+enumeration visibilidad
+enumeration storage_driver
+string ruta_privada
+string url_externa
+biginteger tamano_bytes
+string sha256
+integer orden
+boolean activo
}
class RelacionRecurso {
+relation origen
+relation destino
+string origen_document_id
+string destino_document_id
+enumeration tipo_relacion
+integer orden
+text notas
}
RecursoConocimiento "1" --> "many" VersionRecurso : "tiene"
VersionRecurso "1" --> "many" ActivoConocimiento : "contiene"
RecursoConocimiento "1" --> "many" RelacionRecurso : "origen/destino"
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)

### Diagrama de flujo de validación de grafo
```mermaid
flowchart TD
Start(["Inicio"]) --> Fields["Validar campos obligatorios"]
Fields --> Type{"Tipo válido?"}
Type --> |No| RejectType["Rechazar: invalid_relation_type"]
Type --> |Yes| SelfRef{"Origen == Destino?"}
SelfRef --> |Sí| RejectSelf["Rechazar: self_reference"]
SelfRef --> |No| Dup{"Relación duplicada?"}
Dup --> |Sí| RejectDup["Rechazar: duplicate_relation"]
Dup --> |No| Dag{"Es tipo DAG?"}
Dag --> |No| Accept["Aceptar: ok"]
Dag --> |Sí| BFS["BFS desde destino hacia origen"]
BFS --> Cycle{"Ciclo detectado?"}
Cycle --> |Sí| RejectCycle["Rechazar: cycle_detected"]
Cycle --> |No| Accept
RejectType --> End(["Fin"])
RejectSelf --> End
RejectDup --> End
RejectCycle --> End
Accept --> End
```

**Fuentes del diagrama**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)