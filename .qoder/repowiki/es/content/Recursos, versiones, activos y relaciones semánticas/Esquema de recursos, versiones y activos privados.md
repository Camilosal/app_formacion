# Esquema de recursos, versiones y activos privados

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [index.ts](file://src/pages/api/operacion/recursos/index.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con el esquema](#estructura-del-proyecto-relacionada-con-el-esquema)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por content-type](#analisis-detallado-por-content-type)
6. [Operaciones desde las rutas operativas](#operaciones-desde-las-rutas-operativas)
7. [Aplicación de semver y políticas de versión](#aplicacion-de-semver-y-politicas-de-version)
8. [Activos privados y descarga protegida](#activos-privados-y-descarga-protegida)
9. [Coexistencia de versiones, snapshots inmutables y rollback](#coexistencia-de-versiones-snapshots-inmutables-y-rollback)
10. [Análisis de dependencias](#analisis-de-dependencias)
11. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
12. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
13. [Conclusión](#conclusion)

## Introducción

Este documento describe el modelo de datos central para los recursos de conocimiento en Strapi: `recurso-conocimiento`, `version-recurso` y `activo-conocimiento`. El objetivo es explicar cada campo, tipo, relación, validación y estado editorial; mostrar cómo las versiones semánticas se vinculan a un recurso padre; describir los activos como enlaces a archivos privados fuera de `public/uploads`; y documentar las operaciones reales expuestas por las rutas operativas del BFF Astro.

El sistema tiene dos planos separados:

- Un **BFF Astro 7 en SSR**, que sirve el portal y expone endpoints operativos y de descarga protegida.
- Un **Strapi 5 sobre PostgreSQL**, donde residen los content-types y sus relaciones.

Los activos no son URLs públicas directas. Deben consumirse mediante los endpoints protegidos del BFF, que verifican concesiones, integridad del archivo y política de acceso antes de servir el contenido desde `strapi/private-files/`.

## Estructura del proyecto relacionada con el esquema

```mermaid
graph TB
subgraph "BFF Astro"
OP["Ruta operativa<br/>recursos/index.ts"]
VER["Ruta operativa<br/>recursos/versiones.ts"]
DL["Descarga protegida<br/>assets/[assetKey]/download.ts"]
CORE["Lógica de dominio<br/>kh-domain-core.mjs"]
STORAGE["Almacenamiento privado<br/>private-storage.mjs"]
end
subgraph "Strapi 5"
RC["Content-type<br/>recurso-conocimiento"]
VR["Content-type<br/>version-recurso"]
AC["Content-type<br/>activo-conocimiento"]
DB[("PostgreSQL")]
end
OP --> RC
OP --> VER
VER --> RC
VER --> AC
DL --> AC
DL --> STORAGE
CORE --> VER
CORE --> DL
RC --> DB
VR --> DB
AC --> DB
```

**Fuentes del diagrama**
- [index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

## Componentes principales

| Content-type | Rol principal | Estado editorial | Relación clave |
|---|---|---:|---|
| `recurso-conocimiento` | Identidad canónica, taxonomía, licencia, procedencia y metadatos editoriales | Sí, `draftAndPublish: true` | Uno a muchos con `version-recurso` |
| `version-recurso` | Versión semántica inmutable vinculada a un recurso | No, `draftAndPublish: false` | Muchos a uno con `recurso-conocimiento`; uno a muchos con `activo-conocimiento` |
| `activo-conocimiento` | Enlace entre una versión o recurso y un archivo privado o referencia externa | No, `draftAndPublish: false` | Muchos a uno con `version-recurso` |

El flujo lógico es:

1. Un `recurso-conocimiento` define qué es el contenido.
2. Una o varias `version-recurso` definen entregas inmutables con semver.
3. Uno o varios `activo-conocimiento` apuntan al entregable real bajo `private-files/`.
4. Las descargas pasan por el endpoint `/api/assets/[assetKey]`, no por rutas públicas.

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

## Vista general de la arquitectura

```mermaid
classDiagram
class RecursoConocimiento {
+string titulo
+uid slug
+enumeration tipo_recurso
+enumeration modalidad_entrega
+enumeration nivel
+enumeration categoria_slug
+enumeration licencia_tipo
+enumeration madurez_tecnica
+enumeration estado_editorial
+enumeration estado_produccion
+json procedencia_json
+json metadatos_legacy_json
+json momentos_necesidad
+json contextos_uso
+json objetivos_aplicacion_json
+json competencias_tags_json
+relation marca
+relation programa_aprendizaje
+relation versiones
+relation ofertas
+relation concesiones
+relation ediciones
+relation relaciones_salientes
+relation relaciones_entrantes
+json gobernanza_json
+relation registros_editoriales
+relation productores
+relation contribuciones
}
class VersionRecurso {
+relation recurso
+string recurso_document_id
+string semver
+string titulo_version
+text changelog
+enumeration estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
+text motivo_retiro_seguridad
+json metadatos_json
+relation activos
+relation concesiones_iniciales
}
class ActivoConocimiento {
+string asset_key
+relation version
+string titulo
+text descripcion
+enumeration formato
+enumeration rol_entregable
+enumeration visibilidad
+enumeration storage_driver
+string ruta_privada
+string url_externa
+string nombre_archivo
+string mime_type
+biginteger tamano_bytes
+string sha256
+integer orden
+boolean activo
}
RecursoConocimiento "1" --> "many" VersionRecurso : "tiene versiones"
VersionRecurso "many" --> "1" RecursoConocimiento : "pertenece a"
VersionRecurso "1" --> "many" ActivoConocimiento : "contiene activos"
ActivoConocimiento "many" --> "1" VersionRecurso : "punta a versión"
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

## Análisis detallado por content-type

### `recurso-conocimiento`

Es el registro canónico del recurso. Su descripción indica identidad canónica, taxonomía multidimensional, licenciamiento y procedencia. Tiene habilitado `draftAndPublish`, lo que significa que Strapi gestiona estados de borrador y publicado además del campo `estado_editorial`.

#### Campos esenciales

| Campo | Tipo | Obligatorio | Observación |
|---|---|---:|---|
| `titulo` | string | Sí | Título visible del recurso. |
| `slug` | uid | Sí | Derivado de `titulo` cuando no se fija manualmente. |
| `subtitulo` | string | No | Subtítulo opcional. |
| `resumen` | text | No | Resumen corto. |
| `descripcion` | richtext | No | Contenido enriquecido. |
| `portada` | media | No | Imagen única permitida. |
| `tipo_recurso` | enumeration | Sí | Define si es curso, guía, protocolo, plano, kit técnico, taller, evento, etc. |
| `modalidad_entrega` | enumeration | Sí | Descargable, asíncrono, presencial, híbrido, sincrónico o interactivo. |
| `nivel` | enumeration | No | Básico, intermedio, avanzado o todos; por defecto `todos`. |
| `categoria_slug` | enumeration | No | Categoría temática del catálogo. |
| `etiquetas_json` | json | No | Etiquetas libres. |
| `licencia_tipo` | enumeration | No | CC BY, CC BY NC SA, uso personal, uso comercial proyecto o institucional. |
| `madurez_tecnica` | enumeration | No | Experimental, preliminar, revisado, validado o consolidado. |
| `estado_editorial` | enumeration | No | Borrador, revisión técnica, revisión editorial, publicado, en actualización, archivado o retirado. |
| `estado_produccion` | enumeration | No | Identificado, en recuperación, en producción, en revisión técnica, en revisión editorial, preparado, publicado, en actualización o retirado. |
| `procedencia_json` | json | No | Origen del contenido. |
| `metadatos_legacy_json` | json | No | Metadatos heredados. |
| `momentos_necesidad` | json | No | Momentos pedagógicos. |
| `contextos_uso` | json | No | Contextos de aplicación. |
| `objetivos_aplicacion_json` | json | No | Objetivos aplicados. |
| `competencias_tags_json` | json | No | Competencias asociadas. |
| `modalidad_ayuda_inmediata` | enumeration | No | Ficha visual, checklist, microvideo, guía, consulta WhatsApp, QR o no aplica. |

#### Relaciones

| Relación | Tipo | Destino | Propósito |
|---|---|---|---|
| `marca` | manyToOne | `marca-origen` | Marca de origen del recurso. |
| `programa_aprendizaje` | oneToOne | `programa` | Programa educativo vinculado. |
| `versiones` | oneToMany | `version-recurso` | Historial de versiones inmutables. |
| `ofertas` | oneToMany | `oferta-comercial` | Oferta comercial asociada. |
| `concesiones` | oneToMany | `concesion-acceso` | Concesiones ligadas al recurso. |
| `ediciones` | oneToMany | `edicion-cohorte` | Ediciones o cohortes. |
| `relaciones_salientes` | oneToMany | `relacion-recurso` | Relaciones donde este recurso es origen. |
| `relaciones_entrantes` | oneToMany | `relacion-recurso` | Relaciones donde este recurso es destino. |
| `registros_editoriales` | oneToMany | `registro-editorial` | Auditoría editorial. |
| `productores` | manyToMany | `perfil-productor` | Productores asociados. |
| `contribuciones` | oneToMany | `contribucion-comunidad` | Contribuciones comunitarias. |

#### Validación editorial

La ruta operativa valida campos contra catálogos definidos en `kh-domain-core.mjs`:

- `tipo_recurso` debe estar en `RESOURCE_TYPES`.
- `modalidad_entrega` debe estar en `DELIVERY_MODALITIES`.
- `licencia_tipo` debe estar en el conjunto local de licencias.
- `madurez_tecnica` debe estar en `MATURITY_LEVELS`.
- `estado_editorial` debe estar en `EDITORIAL_STATES`.

Además, el payload pasa por `validatePedagogicalMetadata`, que rechaza campos VAK prohibidos y valida valores permitidos para campos pedagógicos.

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [index.ts:115-173](file://src/pages/api/operacion/recursos/index.ts#L115-L173)
- [kh-domain-core.mjs:3-62](file://src/lib/kh-domain-core.mjs#L3-L62)

### `version-recurso`

Es la versión semántica inmutable vinculada a un recurso padre. No usa `draftAndPublish`, porque su ciclo de vida está controlado por el campo `estado` y por las invariantes del lifecyle.

#### Campos esenciales

| Campo | Tipo | Obligatorio | Observación |
|---|---|---:|---|
| `recurso` | relation | Implícitamente requerido por lifecyle | Vincula la versión al recurso canónico. |
| `recurso_document_id` | string | Sí tras lifecyle | Documento canónico del recurso padre. |
| `semver` | string | Sí | Formato `MAJOR.MINOR.PATCH`. |
| `titulo_version` | string | No | Título legible de la versión. |
| `changelog` | text | No | Notas de cambio. |
| `estado` | enumeration | No | Borrador, publicada o archivada; por defecto `borrador`. |
| `es_vigente` | boolean | No | Indica la versión activa; por defecto `false`. |
| `publicada_at` | datetime | No | Fecha de publicación. |
| `archivada_at` | datetime | No | Fecha de archivado. |
| `motivo_retiro_seguridad` | text | No | Motivo de retiro por seguridad. |
| `metadatos_json` | json | No | Metadatos específicos de la versión. |
| `activos` | oneToMany | No | Activos vinculados a esta versión. |
| `concesiones_iniciales` | oneToMany | No | Concesiones creadas inicialmente con esta versión. |

#### Invariantes críticas

El lifecyle de `version-recurso` aplica reglas estrictas:

1. `semver` debe coincidir con el patrón `MAJOR.MINOR.PATCH`.
2. La misma combinación `recurso_document_id` + `semver` no puede repetirse salvo que sea la misma fila.
3. Solo puede existir una versión vigente por recurso.
4. Si se marca otra versión como vigente, la anterior debe desmarcarse o archivarse.

Esto hace que cada versión sea un snapshot estable: actualizar una versión no sobrescribe el historial, sino que cambia cuál es la vigente.

**Fuentes de sección**
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

### `activo-conocimiento`

Es el enlace entre una versión o recurso y un archivo privado almacenado fuera de `public/uploads`. También soporta referencias externas, pero con restricciones de seguridad.

#### Campos esenciales

| Campo | Tipo | Obligatorio | Observación |
|---|---|---:|---|
| `asset_key` | string | Sí | Clave única del activo. |
| `version` | relation | Implícitamente requerido por relación | Vincula el activo a una `version-recurso`. |
| `titulo` | string | Sí | Nombre visible del activo. |
| `descripcion` | text | No | Descripción opcional. |
| `formato` | enumeration | Sí | pdf, dxf, zip, xlsx, csv, docx, txt, imagen, audio, video_externo, enlace u otro. |
| `rol_entregable` | enumeration | No | Obligatorio, complementario o muestra preview; por defecto `obligatorio`. |
| `visibilidad` | enumeration | No | Publico, preview o solo_grant; por defecto `solo_grant`. |
| `storage_driver` | enumeration | No | private_fs o external_url; por defecto `private_fs`. |
| `ruta_privada` | string | No | Ruta relativa bajo `private-files/`. |
| `url_externa` | string | No | URL externa válida. |
| `nombre_archivo` | string | No | Nombre de archivo sugerido para descarga. |
| `mime_type` | string | No | Tipo MIME real o inferido. |
| `tamano_bytes` | biginteger | No | Tamaño en bytes. |
| `sha256` | string | No | Hash SHA-256 del archivo. |
| `orden` | integer | No | Orden de presentación; mínimo 1. |
| `activo` | boolean | No | Indica si el activo está activo; por defecto `true`. |

#### Validación de activos

El lifecyle de `activo-conocimiento` aplica tres reglas importantes:

1. `ruta_privada` debe pasar por `validatePrivateAssetRoute`.
2. Un activo con `visibilidad = solo_grant` no puede usar `storage_driver = external_url` sin control privado.
3. `url_externa` debe comenzar por `https://` o `http://`.

Esto protege tanto rutas locales como referencias externas.

**Fuentes de sección**
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)

## Operaciones desde las rutas operativas

### Creación y actualización de `recurso-conocimiento`

La ruta `POST /api/operacion/recursos` realiza:

1. Autenticación de operador.
2. Parseo y limpieza de campos.
3. Validación contra catálogos de dominio.
4. Validación pedagógica y escaneo de contenido VAK prohibido.
5. Resolución de `marcaDocumentId` o `marcaSlug`.
6. Verificación de capacidad editorial.
7. Detección de creación vs actualización.
8. Escritura en Strapi con estado `published` o `draft`.
9. Registro de auditoría de gobernanza.
10. Sincronización opcional con reservas si hay oferta pagada.

#### Ejemplo JSON de creación

```json
{
  "titulo": "Protocolo de diagnóstico de suelo",
  "slug": "protocolo-diagnostico-suelo",
  "tipo_recurso": "protocolo",
  "modalidad_entrega": "descargable",
  "nivel": "intermedio",
  "categoria_slug": "agroecologia-meliponicultura",
  "licencia_tipo": "abierta_cc_by_nc_sa",
  "madurez_tecnica": "preliminar",
  "estado_editorial": "borrador",
  "estado_produccion": "en_produccion",
  "procedencia_json": {
    "fuente": "campo",
    "autor": "Técnico regional"
  },
  "momentos_necesidad": ["resolver"],
  "contextos_uso": ["campo", "taller"],
  "objetivos_aplicacion_json": ["diagnosticar", "planificar"],
  "competencias_tags_json": ["gestion_suelo", "agricultura_regenerativa"],
  "marcaSlug": "iwage-agroecologia",
  "publicar": false
}
```

#### Ejemplo JSON de actualización

```json
{
  "documentId": "abc-123-document-id",
  "titulo": "Protocolo de diagnóstico de suelo v2",
  "madurez_tecnica": "revisado",
  "estado_editorial": "revision_tecnica",
  "estado_produccion": "en_revision_tecnica",
  "licencia_tipo": "abierta_cc_by_nc_sa",
  "publicar": false
}
```

La ruta devuelve `ok`, `recurso`, `readiness` y `reservasSync`. Si el operador no tiene permiso para cambiar `estado_editorial`, responde con código `editorial_workflow_required`.

**Fuentes de sección**
- [index.ts:115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)

### Gestión de versiones

La ruta `POST /api/operacion/recursos/versiones` permite crear o actualizar una versión semántica.

#### Validaciones

- Se requiere `recursoSlug` o `recursoDocumentId`.
- `semver` debe ser válido según `parseSemver`.
- `estado` debe ser `borrador`, `publicada` o `archivada`.

#### Comportamiento crítico

Si `es_vigente` es verdadero, la ruta recorre las versiones existentes y desmarca cualquier versión vigente diferente a la nueva. Si la versión anterior estaba publicada, también se archiva con fecha de archivado.

#### Ejemplo JSON de creación de versión

```json
{
  "recursoSlug": "protocolo-diagnostico-suelo",
  "semver": "1.0.0",
  "titulo_version": "Primera versión pública",
  "changelog": "Versión inicial validada en campo.",
  "estado": "publicada",
  "es_vigente": true
}
```

#### Ejemplo JSON de actualización de versión

```json
{
  "recursoDocumentId": "abc-123-document-id",
  "versionDocumentId": "def-456-version-id",
  "estado": "archivada",
  "es_vigente": false,
  "motivo_retiro_seguridad": "Se detectó dependencia obsoleta en el entregable."
}
```

La respuesta incluye `ok`, `version` y `readiness`, más un registro de auditoría con acción `cambio_version`.

**Fuentes de sección**
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)

## Aplicación de semver y políticas de versión

Las funciones de `kh-domain-core.mjs` son el núcleo de la lógica semántica.

### `parseSemver`

Valida y normaliza cadenas como `1.0.0`. Devuelve `null` si no coincide con el patrón numérico. Esto evita que versiones inválidas entren en el modelo.

### `compareSemver`

Compara dos versiones semánticas y devuelve `-1`, `0` o `1`. Se usa para ordenar versiones y evaluar alcances de concesiones.

### `defaultVersionScopeForResourceType`

Define la política de versión por defecto según el tipo de recurso:

- `plano` y `kit_tecnico` usan `fixed_version`.
- Otros tipos usan `minor_updates`.

Esta función alimenta migraciones y backfills para evitar políticas inconsistentes.

### `evaluateVersionAccess`

Evalúa si una concesión permite acceder a una versión concreta. Considera:

- Estado de la concesión.
- Estado de la versión.
- Expiración temporal.
- Alcance de versión: `fixed_version`, `minor_updates`, `all_versions` o `time_boxed`.
- Comparación semántica entre versión objetivo y versión inicial de la concesión.

```mermaid
flowchart TD
Inicio["Entrada: targetSemver, versionEstado, grant"] --> GrantActivo{"grant.activo?"}
GrantActivo --> |No| RechazoGrant["allowed=false, reason=grant_inactive"]
GrantActivo --> |Sí| VersionDraft{"versionEstado === 'borrador'?"}
VersionDraft --> |Sí| RechazoDraft["allowed=false, reason=version_draft"]
VersionDraft --> |No| Expiracion{"grant.expira_at vencido?"}
Expiracion --> |Sí| RechazoExpirado["allowed=false, reason=grant_expired"]
Expiracion --> |No| Scope{"scope efectivo"}
Scope --> |all_versions| PermitidoAll["allowed=true, reason=all_versions"]
Scope --> |fixed_version| FixedMatch{"target === initial?"}
FixedMatch --> |Sí| PermitidoFixed["allowed=true, reason=fixed_version_match"]
FixedMatch --> |No| RechazoFixed["allowed=false, reason=fixed_version_mismatch"]
Scope --> |minor_updates| MinorCheck{"mismo major y target >= initial?"}
MinorCheck --> |Sí| PermitidoMinor["allowed=true, reason=minor_updates_match"]
MinorCheck --> |No| RechazoMinor["allowed=false, reason=minor_updates_out_of_scope"]
Scope --> |time_boxed| TimeBoxedCheck{"expira_at presente?"}
TimeBoxedCheck --> |No| RechazoTimeBoxed["allowed=false, reason=time_boxed_missing_expiry"]
TimeBoxedCheck --> |Sí| Soporte{"scope soportado?"}
Soporte --> |No| RechazoSoporte["allowed=false, reason=unsupported_scope"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)

**Fuentes de sección**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Activos privados y descarga protegida

Los activos no son URLs públicas directas. El almacenamiento privado vive en `strapi/private-files/`, fuera de `public/uploads/`.

### Escritura segura

`writePrivateResourceFile` genera:

- Un directorio seguro basado en `recursos/<slug>/<semver>`.
- Un nombre único combinando UUID y nombre sanitizado.
- Un hash SHA-256.
- Un tamaño en bytes.
- Un MIME type inferido por extensión.

### Lectura segura

`readPrivateFileSafe` valida:

- Que la ruta no contenga caracteres nulos ni barras invertidas.
- Que no empiece por `/` ni letra de unidad.
- Que no use `.` o `..`.
- Que el archivo resuelto esté dentro del directorio base.
- Que no sea un enlace simbólico.
- Que el archivo exista y sea legible.

### Descarga protegida

El endpoint `GET /api/assets/[assetKey]` realiza:

1. Validación del `assetKey`.
2. Carga paralela de sesión portal, sesión operador y registro del activo.
3. Resolución de concesiones del estudiante.
4. Evaluación de acceso mediante `evaluateAssetDownloadAccess`.
5. Lectura segura del archivo privado.
6. Verificación de integridad con SHA-256.
7. Respuesta binaria con cabeceras privadas y `ETag`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant BFF as "BFF download.ts"
participant Strapi as "Strapi activos-conocimiento"
participant Storage as "private-storage.mjs"
participant Auth as "Concesiones y sesiones"
Cliente->>BFF : GET /api/assets/[assetKey]
BFF->>Auth : getPortalSession()
BFF->>Auth : getAdminSession()
BFF->>Strapi : Buscar activo por asset_key
Strapi-->>BFF : Activo con version y recurso
BFF->>Auth : evaluateAssetDownloadAccess()
Auth-->>BFF : allowed o denied
alt Acceso permitido
BFF->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>BFF : buffer, mimeType, sizeBytes
BFF->>BFF : verificar sha256
BFF-->>Cliente : Archivo binario protegido
else Acceso denegado
BFF-->>Cliente : Error 401, 404 o 403
end
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [private-storage.mjs:49-135](file://src/lib/private-storage.mjs#L49-L135)

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

## Coexistencia de versiones, snapshots inmutables y rollback

El modelo está diseñado para coexistencia segura:

| Concepto | Implementación | Riesro mitigado |
|---|---|---|
| Coexistencia | Múltiples filas en `version-recurso` por recurso | Pérdida de historial al publicar nueva versión |
| Snapshot inmutable | `semver` único por recurso y lifecyle que impide duplicados | Sobrescritura silenciosa de versiones publicadas |
| Versión vigente | Campo `es_vigente` con restricción de unicidad | Dos versiones activas simultáneas |
| Archivado | Campo `estado` con `archivada_at` | Eliminación abrupta de versiones válidas |
| Rollback | Nueva versión con semver mayor o reactivación controlada | Retroceso sin trazabilidad |
| Integridad | `sha256` verificado en descarga | Corrupción o sustitución de archivo |

Un rollback seguro debe seguir este patramento conceptual:

1. No modificar la versión ya publicada.
2. Crear una nueva versión con semver mayor.
3. Marcar la nueva versión como vigente.
4. Archivar la versión anterior con observación.
5. Registrar el cambio en auditoría.
6. Verificar activos y readiness antes de promover.

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> Publicada : "semver válido y recurso existente"
Publicada --> Archivada : "es_vigente=false o motivo de seguridad"
Publicada --> Publicada : "actualizar metadatos sin romper inmutabilidad"
Archivada --> [*] : "conservado como historial"
```

**Fuentes de sección**
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [versiones.ts:61-116](file://src/pages/api/operacion/recursos/versiones.ts#L61-L116)
- [download.ts:107-111](file://src/pages/api/assets/[assetKey]/download.ts#L107-L111)

## Análisis de dependencias

```mermaid
graph LR
DOMAIN["kh-domain-core.mjs"]
OPERACION["operacion/recursos/index.ts"]
VERSIONES["operacion/recursos/versiones.ts"]
LIFECYCLE_V["version-recurso/lifecycles.ts"]
LIFECYCLE_A["activo-conocimiento/lifecycles.ts"]
STORAGE["private-storage.mjs"]
DOWNLOAD["assets/[assetKey]/download.ts"]
OPERACION --> DOMAIN
VERSIONES --> DOMAIN
VERSIONES --> OPERACION
LIFECYCLE_V --> DOMAIN
LIFECYCLE_A --> STORAGE
DOWNLOAD --> STORAGE
DOWNLOAD --> DOMAIN
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [index.ts:1-25](file://src/pages/api/operacion/recursos/index.ts#L1-L25)
- [versiones.ts:1-8](file://src/pages/api/operacion/recursos/versiones.ts#L1-L8)
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-9](file://src/pages/api/assets/[assetKey]/download.ts#L1-L9)

**Fuentes de sección**
- [index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)

## Consideraciones de rendimiento

- Las consultas de listado de recursos cargan publicados y borradores en paralelo para reducir latencia.
- La búsqueda de activos por `asset_key` usa paginación limitada a un registro.
- La descarga verifica SHA-256 en memoria, lo que añade CPU pero garantiza integridad.
- Las rutas operativas devuelven respuestas JSON pequeñas y estructuradas mediante `opJson`.
- Los activos obligatorios se filtran por `activo !== false` y `rol_entregable === 'obligatorio'` durante la evaluación de disponibilidad.

No se recomienda exponer rutas directas a `private-files/` desde nginx o Strapi, porque eso anula las capas de autenticación, autorización, auditoría y verificación de integridad.

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `semver inválido` | Formato distinto a `MAJOR.MINOR.PATCH` | Usar números enteros separados por puntos. |
| `Ya existe la versión X para el recurso Y` | Duplicado de `semver` en el mismo recurso | Incrementar semver o corregir el identificador. |
| `Invariante violada: el recurso ya tiene una versión vigente` | Más de una versión con `es_vigente=true` | Desmarcar la versión anterior antes de activar otra. |
| `Un activo solo_grant no puede usar storage_driver=external_url` | Visibilidad restrictiva con driver externo | Usar `private_fs` o cambiar a `preview`/`publico`. |
| `url_externa debe comenzar por https:// o http://` | URL mal formada | Corregir protocolo. |
| `Ruta inválida` | Intento de escape fuera de `private-files/` | Revisar `ruta_privada` y evitar `..`, `/` absoluto o caracteres especiales. |
| `Fallo de verificación de integridad del archivo` | `sha256` registrado no coincide con el archivo actual | Regenerar activo o corregir hash. |
| `Autenticación requerida para descargar este activo` | Falta sesión portal u operador autorizado | Autenticar antes de llamar al endpoint de descarga. |
| `No cuentas con una concesión vigente para esta versión del activo` | Concesión inactiva, expirada o fuera de scope | Renovar concesión o ajustar `version_scope`. |

**Fuentes de sección**
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [download.ts:107-132](file://src/pages/api/assets/[assetKey]/download.ts#L107-L132)

## Conclusión

El esquema combina tres niveles claros:

- `recurso-conocimiento` como identidad canónica y ficha editorial.
- `version-recurso` como versión semántica inmutable con políticas de vigencia.
- `activo-conocimiento` como enlace seguro a un archivo privado con metadatos técnicos y hash.

Las validaciones en Strapi, las operaciones del BFF y la lógica de dominio trabajan juntas para proteger la integridad del contenido, mantener el historial de versiones y restringir el acceso a activos sensibles. Los activos nunca deben tratarse como URLs públicas; siempre deben consumirse mediante los endpoints protegidos del BFF, que aplican autenticación, autorización, alcance de versión y verificación criptográfica.