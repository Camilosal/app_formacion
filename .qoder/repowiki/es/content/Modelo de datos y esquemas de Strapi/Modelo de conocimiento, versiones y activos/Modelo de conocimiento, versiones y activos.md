# Modelo de conocimiento, versiones y activos

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [recurso-conocimiento.ts](file://strapi/src/api/recurso-conocimiento/controllers/recurso-conocimiento.ts)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [version-recurso.ts](file://strapi/src/api/version-recurso/controllers/version-recurso.ts)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [activo-conocimiento.ts](file://strapi/src/api/activo-conocimiento/controllers/activo-conocimiento.ts)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [lifecycles.ts](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts)
- [oferta-comercial.ts](file://strapi/src/api/oferta-comercial/controllers/oferta-comercial.ts)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [relacion-recurso.ts](file://strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [upload.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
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
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe el modelo de conocimiento del sistema como un conjunto de entidades editoriales estables, sus versiones semánticas inmutables, los activos binarios protegidos vinculados a esas versiones, las ofertas comerciales legibles por catálogo y checkout, y el grafo dirigido de relaciones entre recursos. El objetivo es que tanto editores como operadores técnicos puedan entender cómo se crea, versiona, publica, protege y relaciona un recurso de conocimiento sin necesidad de leer directamente cada archivo de Strapi o del BFF Astro.

El sistema opera con dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. Los content-types de Strapi definen la estructura de datos; los lifecycles aplican reglas de negocio; y los endpoints operativos del BFF orquestan autenticación, capacidades operatorias, auditoría y respuestas estructuradas.

## Estructura del proyecto

El modelo reside principalmente en `strapi/src/api`, donde cada content-type tiene su esquema, ciclo de vida, controlador y servicio. Las reglas más estrictas viven en `lifecycles.ts`, mientras que las operaciones editoriales expuestas al panel operativo están en `src/pages/api/operacion/recursos`. La descarga segura de activos privados está en `src/pages/api/assets/[assetKey]/download.ts` y la subida en `src/pages/api/operacion/recursos/activos/upload.ts`.

```mermaid
graph TB
subgraph "Strapi"
RC["recurso-conocimiento"]
VR["version-recurso"]
AC["activo-conocimiento"]
OC["oferta-comercial"]
RR["relacion-recurso"]
end
subgraph "BFF Astro"
OP_VERSIONES["Operación: versiones"]
OP_ACTIVOS["Operación: activos"]
OP_RELACIONES["Operación: relaciones"]
DL_ACTIVOS["Descarga: assetKey"]
end
RC --> VR
VR --> AC
RC --> OC
RC --> RR
RC --> RR
OP_VERSIONES --> VR
OP_ACTIVOS --> AC
OP_RELACIONES --> RR
DL_ACTIVOS --> AC
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [upload.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [upload.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

## Componentes principales

| Entidad | Rol editorial | Identificador clave | Relación principal | Estado o versión |
|---|---|---|---|---|
| `recurso-conocimiento` | Identidad editorial canónica | `slug` único | Programa padre, marcas, productores, versiones, ofertas, concesiones, relaciones | `estado_editorial` y `estado_produccion` |
| `version-recurso` | Versión semver inmutable | `semver` + `recurso_document_id` | Pertenece a un recurso; contiene activos | `borrador`, `publicada`, `archivada`; flag `es_vigente` |
| `activo-conocimiento` | Archivo privado o referencia externa | `asset_key` único | Vinculado a una `version-recurso` | `visibilidad`: `publico`, `preview`, `solo_grant` |
| `oferta-comercial` | Condición comercial legible por catálogo y checkout | `codigo` único | Vinculada a un recurso y opcionalmente a una edición | `disponibilidad_comercial` y `version_scope` |
| `relacion-recurso` | Arista dirigida entre recursos | `(origen, destino, tipo_relacion)` | Apunta a otro `recurso-conocimiento` | No usa draft/publish; validado como DAG |

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

## Vista general de la arquitectura

La identidad editorial vive en `recurso-conocimiento`. Cada publicación estable se materializa como una versión semver en `version-recurso`. Los archivos binarios no son públicos; residen en `strapi/private-files/` y se acceden mediante el endpoint `/api/assets/[assetKey]/download` tras validar sesión, concesión y firma de integridad. Las ofertas comerciales vinculan un recurso a condiciones de venta, moneda, vigencia y alcance de versiones. Las relaciones forman un grafo dirigido entre recursos, con validación explícita contra autorreferencias, duplicados y ciclos.

```mermaid
sequenceDiagram
participant Operador as "Operador editorial"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant FS as "Almacenamiento privado"
Operador->>BFF : POST /api/operacion/recursos/versiones
BFF->>Strapi : Crear o actualizar version-recurso
Strapi-->>BFF : Versión guardada con semver
BFF-->>Operador : Respuesta con readiness
Operador->>BFF : POST /api/operacion/recursos/activos/upload
BFF->>FS : Escribir archivo en ruta privada
BFF->>Strapi : Crear activo-conocimiento con asset_key
BFF-->>Operador : URL interna de descarga
Estudiante->>BFF : GET /api/assets/ : assetKey/download
BFF->>Strapi : Buscar activo y versión
BFF->>BFF : Evaluar concesión y matrícula
BFF->>FS : Leer archivo privado
BFF->>BFF : Verificar SHA-256
BFF-->>Estudiante : Descarga segura
```

**Fuentes del diagrama**
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [upload.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

## Análisis detallado por componente

### Recurso de conocimiento: identidad editorial estable

`recurso-conocimiento` es la entidad raíz del modelo. Su propósito no es almacenar contenido efímero, sino representar una identidad editorial canónica con taxonomía multidimensional, licenciamiento y procedencia. El campo `slug` actúa como identificador público estable para URLs canónicas, mientras que `documentId` es el identificador interno de Strapi.

Los campos editoriales relevantes incluyen:

| Campo | Tipo | Significado editorial |
|---|---|---|
| `titulo` | string | Título visible del recurso |
| `slug` | uid | Identificador canónico derivado del título |
| `subtitulo` | string | Texto secundario de presentación |
| `resumen` | text | Resumen breve para catálogo |
| `descripcion` | richtext | Contenido editorial rico |
| `portada` | media | Imagen única permitida |
| `tipo_recurso` | enumeration | Curso, programa_ruta, microleccion, guia, protocolo, formato, plano, kit_tecnico, taller, evento, actividad |
| `modalidad_entrega` | enumeration | descargable, asincrono, presencial, hibrido, sincronico, interactivo |
| `nivel` | enumeration | basico, intermedio, avanzado, todos |
| `categoria_slug` | enumeration | Categoría temática del dominio |
| `etiquetas_json` | json | Etiquetas extensibles |
| `licencia_tipo` | enumeration | cc_by, cc_by_nc_sa, uso_personal_no_redistribuible, uso_comercial_proyecto, institucional |
| `madurez_tecnica` | enumeration | experimental, preliminar, revisado, validado, consolidado |
| `estado_editorial` | enumeration | borrador, revision_tecnica, revision_editorial, publicado, en_actualizacion, archivado, retirado |
| `estado_produccion` | enumeration | flujo de producción desde identificado hasta retirado |
| `procedencia_json` | json | Origen y procedencia editorial |
| `metadatos_legacy_json` | json | Campos heredados para migración |
| `momentos_necesidad` | json | Contexto de necesidad pedagógica |
| `contextos_uso` | json | Escenarios de aplicación |
| `objetivos_aplicacion_json` | json | Objetivos medibles |
| `competencias_tags_json` | json | Competencias asociadas |
| `modalidad_ayuda_inmediata` | enumeration | Soporte inmediato visual o digital |
| `programa_aprendizaje` | relation oneToOne | Programa o colección padre |
| `versiones` | relation oneToMany | Versiones semver inmutables |
| `ofertas` | relation oneToMany | Condiciones comerciales |
| `concesiones` | relation oneToMany | Derechos de acceso |
| `ediciones` | relation oneToMany | Cohortes o ediciones |
| `relaciones_salientes` | relation oneToMany | Relaciones donde este recurso es origen |
| `relaciones_entrantes` | relation oneToMany | Relaciones donde este recurso es destino |
| `gobernanza_json` | json | Metadatos de gobernanza |
| `registros_editoriales` | relation oneToMany | Historial editorial |
| `productores` | relation manyToMany | Perfiles productivos |
| `contribuciones` | relation oneToMany | Contribuciones comunitarias |

El recurso activa validación pedagógica antes de crear o actualizar cualquier registro. Esto asegura que los payloads editoriales cumplan con las reglas del dominio antes de persistirse.

```mermaid
classDiagram
class RecursoConocimiento {
+string titulo
+string slug
+string subtitulo
+text resumen
+richtext descripcion
+enumeration tipo_recurso
+enumeration modalidad_entrega
+enumeration nivel
+enumeration categoria_slug
+json etiquetas_json
+enumeration licencia_tipo
+enumeration madurez_tecnica
+enumeration estado_editorial
+enumeration estado_produccion
+json procedencia_json
+json metadatos_legacy_json
+relation programa_aprendizaje
+relation versiones
+relation ofertas
+relation concesiones
+relation relaciones_salientes
+relation relaciones_entrantes
}
class VersionRecurso {
+string semver
+string titulo_version
+text changelog
+enumeration estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
+relation recurso
+relation activos
}
class ActivoConocimiento {
+string asset_key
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
+relation version
}
class OfertaComercial {
+string codigo
+string titulo
+boolean es_gratuita
+decimal precio_cop
+string moneda
+enumeration disponibilidad_comercial
+enumeration version_scope
+enumeration version_scope_base
+integer vigencia_dias
+string entitlement_requerido
+relation recurso
+relation edicion
+relation concesiones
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
RecursoConocimiento "1" --> "0..*" VersionRecurso : "contiene"
VersionRecurso "1" --> "0..*" ActivoConocimiento : "vincula"
RecursoConocimiento "1" --> "0..*" OfertaComercial : "comercializa"
RecursoConocimiento "1" --> "0..*" RelacionRecurso : "origen"
RecursoConocimiento "1" --> "0..*" RelacionRecurso : "destino"
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [recurso-conocimiento.ts:1-4](file://strapi/src/api/recurso-conocimiento/controllers/recurso-conocimiento.ts#L1-L4)

### Versión de recurso: versión semver inmutable

`version-recurso` representa una publicación inmutable de un recurso. No usa draft/publish porque su ciclo de vida editorial se expresa mediante `estado` y `es_vigente`. Cada versión debe cumplir formato semver y no puede repetirse dentro del mismo recurso. Solo una versión puede estar vigente por recurso.

Campos esenciales:

| Campo | Tipo | Regla |
|---|---|---|
| `recurso` | relation manyToOne | Debe apuntar a un `recurso-conocimiento` |
| `recurso_document_id` | string | Copia de seguridad del identificador del recurso |
| `semver` | string | Formato MAJOR.MINOR.PATCH obligatorio |
| `titulo_version` | string | Título humano de la versión |
| `changelog` | text | Registro de cambios |
| `estado` | enumeration | borrador, publicada, archivada |
| `es_vigente` | boolean | Único vigente por recurso |
| `publicada_at` | datetime | Marca temporal de publicación |
| `archivada_at` | datetime | Marca temporal de retiro |
| `motivo_retiro_seguridad` | text | Justificación de retiro |
| `metadatos_json` | json | Metadatos extensibles |
| `activos` | relation oneToMany | Archivos vinculados a esta versión |
| `concesiones_iniciales` | relation oneToMany | Derechos creados con esta versión |

Las invariantes se aplican en `beforeCreate` y `beforeUpdate`. Si se intenta activar otra versión vigente sin desmarcar la anterior, la operación falla. Si existe un `semver` duplicado para el mismo recurso, también falla.

```mermaid
flowchart TD
Inicio(["Crear o actualizar versión"]) --> ValidarSemver["Validar formato semver"]
ValidarSemver --> SemverValido{"¿Semver válido?"}
SemverValido --> |No| ErrorSemver["Rechazar con error de formato"]
SemverValido --> |Yes| ResolverRecurso["Resolver recurso documentId"]
ResolverRecurso --> TieneRecurso{"¿Recurso presente?"}
TieneRecurso --> |No| ErrorRecurso["Rechazar sin recurso"]
TieneRecurso --> |Yes| Duplicado{"¿Semver ya existe en este recurso?"}
Duplicado --> |Si| ErrorDuplicado["Rechazar versión duplicada"]
Duplicado --> |No| Vigente{"¿Se marca como vigente?"}
Vigente --> |Si| OtroVigente{"¿Ya hay otra vigente?"}
OtroVigente --> |Si| ErrorVigente["Rechazar: solo una versión vigente por recurso"]
OtroVigente --> |No| Guardar["Guardar versión"]
Vigente --> |No| Guardar
Guardar --> Fin(["Versión persistente"])
ErrorSemver --> Fin
ErrorRecurso --> Fin
ErrorDuplicado --> Fin
ErrorVigente --> Fin
```

**Fuentes del diagrama**
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

**Fuentes de sección**
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [version-recurso.ts:1-4](file://strapi/src/api/version-recurso/controllers/version-recurso.ts#L1-L4)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)

### Activo de conocimiento: archivo privado protegido

`activo-conocimiento` es el entregable binario o referencia externa vinculado a una versión. No expone URLs públicas directas. El almacenamiento predeterminado es `private_fs`, lo que significa que el archivo vive en `strapi/private-files/` y solo se sirve mediante el endpoint del BFF tras verificar identidad, concesión y matrícula.

Campos críticos:

| Campo | Tipo | Significado |
|---|---|---|
| `asset_key` | string | Clave única pública para descargar |
| `version` | relation manyToOne | Versión semver propietaria |
| `titulo` | string | Nombre del entregable |
| `descripcion` | text | Descripción editorial |
| `formato` | enumeration | pdf, dxf, zip, xlsx, csv, docx, txt, imagen, audio, video_externo, enlace, otro |
| `rol_entregable` | enumeration | obligatorio, complementario, muestra_preview |
| `visibilidad` | enumeration | publico, preview, solo_grant |
| `storage_driver` | enumeration | private_fs o external_url |
| `ruta_privada` | string | Ruta relativa bajo `strapi/private-files/` |
| `url_externa` | string | Referencia externa válida |
| `nombre_archivo` | string | Nombre original o sanitizado |
| `mime_type` | string | Tipo MIME real |
| `tamano_bytes` | biginteger | Tamaño en bytes |
| `sha256` | string | Firma de integridad |
| `orden` | integer | Orden de presentación |
| `activo` | boolean | Activo o desactivado |

Las reglas de negocio impiden que un activo con `visibilidad = solo_grant` use `storage_driver = external_url` sin control privado. Además, si se proporciona `url_externa`, debe comenzar por `http://` o `https://`.

La descarga valida primero la sesión portal u operador, luego carga el activo y su versión, resuelve concesiones, evalúa acceso, lee el archivo privado, verifica SHA-256 y devuelve el archivo con cabeceras seguras.

```mermaid
sequenceDiagram
participant Cliente as "Cliente o estudiante"
participant BFF as "Endpoint download"
participant Strapi as "Strapi activos"
participant Concesiones as "Concesiones"
participant FS as "Private files"
Cliente->>BFF : GET /api/assets/ : assetKey/download
BFF->>Strapi : Buscar activo por asset_key
Strapi-->>BFF : Activo con version y recurso
BFF->>Concesiones : Consultar concesiones vigentes
Concesiones-->>BFF : Lista de concesiones
BFF->>BFF : Evaluar visibilidad y matrícula
alt Acceso permitido
BFF->>FS : Leer ruta_privada
FS-->>BFF : Buffer del archivo
BFF->>BFF : Verificar SHA-256
BFF-->>Cliente : Archivo con cabeceras privadas
else Acceso denegado
BFF-->>Cliente : Error 401 o 404 con código
end
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)

**Fuentes de sección**
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [activo-conocimiento.ts:1-4](file://strapi/src/api/activo-conocimiento/controllers/activo-conocimiento.ts#L1-L4)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [upload.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Oferta comercial: condiciones legibles por catálogo y checkout

`oferta-comercial` define cómo se vende o entrega un recurso. Puede estar vinculada a un recurso y opcionalmente a una edición de cohorte. El campo `version_scope` indica qué versiones incluye la oferta: versión fija, actualizaciones menores, todas las versiones o tiempo acotado.

Campos comerciales:

| Campo | Tipo | Regla |
|---|---|---|
| `codigo` | string | Código único de oferta |
| `recurso` | relation manyToOne | Recurso comercializado |
| `edicion` | relation manyToOne | Edición opcional |
| `titulo` | string | Título comercial |
| `es_gratuita` | boolean | Oferta gratuita |
| `precio_cop` | decimal | Precio en pesos colombianos |
| `moneda` | string | Moneda, predeterminado COP |
| `disponibilidad_comercial` | enumeration | disponible, agotada, pausada, retirada, preventa |
| `version_scope` | enumeration | fixed_version, minor_updates, all_versions, time_boxed |
| `version_scope_base` | enumeration | fixed_version, minor_updates, all_versions |
| `vigencia_dias` | integer | Obligatorio cuando scope es time_boxed |
| `entitlement_requerido` | string | Requisito de derecho |
| `reservas_recurso_slug` | string | Enlace a reservas |
| `reservas_aliado_id` | string | Enlace a aliado |
| `comision_override_pct` | decimal | Sobreescritura de comisión |
| `condiciones_comerciales_json` | json | Condiciones extensibles |
| `concesiones` | relation oneToMany | Derechos generados por la oferta |

En V1, la modalidad `preventa` está deshabilitada. Cuando `version_scope` es `time_boxed`, se exige `vigencia_dias >= 1` y, si no se provee `version_scope_base`, se asigna `minor_updates`.

**Fuentes de sección**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [oferta-comercial.ts:1-4](file://strapi/src/api/oferta-comercial/controllers/oferta-comercial.ts#L1-L4)

### Relación de recurso: grafo dirigido sin ciclos

`relacion-recurso` modela aristas dirigidas entre recursos. Los tipos permiten expresar composición, dependencia, complemento, derivación, implementación, sustitución, uso, validación y relación genérica. La relación es única por tripleta `(origen, destino, tipo_relacion)`.

Tipos soportados:

| Tipo | Interpretación |
|---|---|
| `part_of` | Parte de un todo |
| `requires` | Dependencia obligatoria |
| `complements` | Complemento |
| `derived_from` | Derivado |
| `implements` | Implementación |
| `supersedes` | Sustituye |
| `used_in` | Usado en |
| `validated_by` | Validado por |
| `related_to` | Relación genérica |

Las reglas de negocio prohíben autorreferencia, relaciones duplicadas y ciclos en los tipos que participan en el grafo DAG. El endpoint operativo también valida el grafo completo antes de insertar la nueva arista.

```mermaid
flowchart TD
Entrada(["Crear relación"]) --> ValidarOrigenDestino["Validar origen y destino"]
ValidarOrigenDestino --> Autorref{"¿Origen === Destino?"}
Autorref --> |Sí| RechazoAutorref["Rechazar autorreferencia"]
Autorref --> |No| ValidarTipo["Validar tipo_relacion"]
ValidarTipo --> Duplicado{"¿Tripleta existente?"}
Duplicado --> |Sí| RechazoDuplicado["Rechazar relación duplicada"]
Duplicado --> |No| Ciclo{"¿Es tipo DAG?"}
Ciclo --> |No| Insertar["Insertar relación"]
Ciclo --> |Sí| Explorar["Explorar adyacencia desde destino"]
Explorar --> Alcance{"¿Alcance origen?"}
Alcance --> |Sí| RechazoCiclo["Rechazar ciclo DAG"]
Alcance --> |No| Insertar
Insertar --> Salida(["Relación válida"])
RechazoAutorref --> Salida
RechazoDuplicado --> Salida
RechazoCiclo --> Salida
```

**Fuentes del diagrama**
- [lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

**Fuentes de sección**
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [relacion-recurso.ts:1-4](file://strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts#L1-L4)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

## Análisis de dependencias

Las dependencias más importantes son:

- `version-recurso` depende de `recurso-conocimiento` mediante `recurso` y `recurso_document_id`.
- `activo-conocimiento` depende de `version-recurso` mediante `version`.
- `oferta-comercial` depende de `recurso-conocimiento` y opcionalmente de `edicion-cohorte`.
- `relacion-recurso` depende de `recurso-conocimiento` dos veces: como origen y como destino.
- El BFF depende de Strapi para lectura y escritura, y del almacenamiento privado para archivos reales.
- La descarga depende de concesiones, sesión portal u operador, y verificación SHA-256.

```mermaid
graph LR
Recurso["recurso-conocimiento"] --> Version["version-recurso"]
Version --> Activo["activo-conocimiento"]
Recurso --> Oferta["oferta-comercial"]
Recurso --> Relacion["relacion-recurso"]
Relacion --> Recurso
BFF["BFF Astro"] --> Strapi["Strapi"]
BFF --> Privado["strapi/private-files"]
```

**Fuentes del diagrama**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

## Consideraciones de rendimiento

- Indexar `recurso_document_id` en `version-recurso` para búsquedas rápidas por recurso.
- Indexar `asset_key` en `activo-conocimiento`, aunque ya es único.
- Indexar `recurso_document_id` y `semver` en `version-recurso` para evitar duplicados rápidos.
- Indexar `origen_document_id`, `destino_document_id` y `tipo_relacion` en `relacion-recurso` para consultas de grafo.
- Evitar poblar relaciones profundas en rutas públicas; usar cargas selectivas en catálogos.
- Limitar el tamaño de activos a 15 MB en la subida operativa.
- Reutilizar `documentId` en lugar de resolver slugs repetidamente cuando sea posible.
- Mantener `es_vigente` como predicado único por recurso para optimizar consultas de versión vigente.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| Error “semver inválido” | Formato incorrecto o cadena vacía | Usar MAJOR.MINOR.PATCH, por ejemplo `1.0.0` |
| Error “versión duplicada” | Ya existe ese `semver` para el recurso | Incrementar versión o corregir el valor |
| Error “otra versión vigente” | Más de una versión marcada como vigente | Desmarcar la anterior antes de activar la nueva |
| Error “no se permite autorreferencia” | `origen === destino` | Usar dos recursos distintos |
| Error “relación duplicada” | Tripleta idéntica ya existe | Eliminar la existente o cambiar tipo/destino |
| Error “ciclo DAG detectado” | La relación cierra un camino hacia el origen | Revertir dirección o eliminar arista conflictiva |
| Error “preventa deshabilitada en V1” | `disponibilidad_comercial = preventa` | Cambiar a `pausada`, `disponible`, `agotada` o `retirada` |
| Error “time_boxed exige vigencia_dias” | Falta o valor menor a uno | Proveer `vigencia_dias >= 1` |
| Error “activo solo_grant con external_url” | Visibilidad privada pero driver externo | Usar `private_fs` o cambiar visibilidad |
| Error “SHA-256 mismatch” | Archivo modificado fuera del proceso de subida | Re-subir el activo y regenerar firma |
| Error “asset_key inválido” | Caracteres no permitidos o clave vacía | Usar letras, números, punto, guion bajo y guion |
| Error “recurso no encontrado” | Slug o documentId incorrecto | Verificar bundle cargado por slug o documentId |

**Fuentes de sección**
- [lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [upload.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)
- [versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

## Conclusión

El modelo separa claramente identidad, versión, activo, oferta y relación. `recurso-conocimiento` es la identidad editorial estable. `version-recurso` garantiza inmutabilidad semver y unicidad vigente. `activo-conocimiento` protege archivos binarios mediante claves, ACL, matrícula y firma SHA-256, evitando URLs públicas directas. `oferta-comercial` centraliza precios, moneda, vigencia y alcance de versiones, bloqueando preventa en V1. `relacion-recurso` mantiene un grafo dirigido sin ciclos ni duplicados. Juntos, estas entidades permiten publicar, versionar, proteger, comercializar y relacionar conocimiento con trazabilidad editorial y seguridad técnica.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Ejemplos JSON reales

A continuación se muestran estructuras representativas extraídas de los esquemas y endpoints operativos. Estos ejemplos ilustran campos válidos y reglas observadas en el código.

#### Recurso de conocimiento

```json
{
  "titulo": "Protocolo de muestreo de suelo",
  "slug": "protocolo-muestreo-suelo",
  "subtitulo": "Guía práctica para productores",
  "resumen": "Muestreo básico de suelo para diagnóstico agronómico.",
  "descripcion": "Contenido editorial enriquecido.",
  "tipo_recurso": "protocolo",
  "modalidad_entrega": "descargable",
  "nivel": "basico",
  "categoria_slug": "agroecologia-meliponicultura",
  "licencia_tipo": "abierta_cc_by",
  "madurez_tecnica": "revisado",
  "estado_editorial": "publicado",
  "estado_produccion": "publicado",
  "programa_aprendizaje": "documentId-del-programa",
  "etiquetas_json": ["suelo", "muestreo", "diagnostico"],
  "procedencia_json": {"autor": "Equipo técnico", "fuente": "Iwagé"},
  "metadatos_legacy_json": {},
  "momentos_necesidad": ["diagnostico", "planificacion"],
  "contextos_uso": ["campo", "finca"],
  "objetivos_aplicacion_json": ["identificar carencias"],
  "competencias_tags_json": ["analisis_suelo"],
  "modalidad_ayuda_inmediata": "ficha_visual"
}
```

#### Versión de recurso

```json
{
  "recurso": "documentId-del-recurso",
  "recurso_document_id": "documentId-del-recurso",
  "semver": "1.0.0",
  "titulo_version": "Primera publicación estable",
  "changelog": "Primer entregable oficial.",
  "estado": "publicada",
  "es_vigente": true,
  "publicada_at": "2026-01-01T00:00:00.000Z",
  "metadatos_json": {"revision": "v1"}
}
```

#### Activo de conocimiento

```json
{
  "asset_key": "rec-protocolo-muestreo-suelo-1-0-0-a1b2c3",
  "version": "documentId-de-version",
  "titulo": "Protocolo PDF v1.0.0",
  "descripcion": "Documento descargable.",
  "formato": "pdf",
  "rol_entregable": "obligatorio",
  "visibilidad": "solo_grant",
  "storage_driver": "private_fs",
  "ruta_privada": "recursos/protocolo-muestreo-suelo/1.0.0/protocolo.pdf",
  "nombre_archivo": "protocolo.pdf",
  "mime_type": "application/pdf",
  "tamano_bytes": "2048000",
  "sha256": "abc123def456...",
  "orden": 1,
  "activo": true
}
```

#### Oferta comercial

```json
{
  "codigo": "PROTOCOLO-MUESTREO-V1",
  "recurso": "documentId-del-recurso",
  "titulo": "Protocolo de muestreo de suelo",
  "es_gratuita": false,
  "precio_cop": 45000,
  "moneda": "COP",
  "disponibilidad_comercial": "disponible",
  "version_scope": "minor_updates",
  "version_scope_base": "fixed_version",
  "vigencia_dias": null,
  "entitlement_requerido": null,
  "condiciones_comerciales_json": {"incluye_soporte": false}
}
```

#### Relación de recurso

```json
{
  "origen": "documentId-del-recurso-origen",
  "destino": "documentId-del-recurso-destino",
  "origen_document_id": "documentId-del-recurso-origen",
  "destino_document_id": "documentId-del-recurso-destino",
  "tipo_relacion": "requires",
  "orden": 1,
  "notas": "Dependencia pedagógica."
}
```

### Reglas de negocio resumidas

- Un recurso puede tener múltiples versiones, pero solo una versión vigente.
- `semver` debe cumplir formato MAJOR.MINOR.PATCH y ser único por recurso.
- `activo-conocimiento` con `visibilidad = solo_grant` no puede usar `external_url` sin control privado.
- `url_externa` debe comenzar por `http://` o `https://`.
- `preventa` está deshabilitada en V1.
- `time_boxed` requiere `vigencia_dias >= 1` y asigna `minor_updates` como base si falta.
- `relacion-recurso` prohíbe autorreferencia, duplicados y ciclos DAG.
- La descarga de activos verifica sesión, concesión, matrícula y SHA-256.

### Migración sin pérdida

Para migrar sin perder información:

1. Preservar `documentId` y `slug` como identidad canónica.
2. Migrar `metadatos_legacy_json` antes de eliminar campos heredados.
3. Conservar `procedencia_json` y `gobernanza_json` durante transiciones editoriales.
4. No reusar `asset_key` existentes; generar nuevos valores únicos.
5. Al migrar versiones, respetar `es_vigente` y timestamps de publicación o archivo.
6. Al migrar relaciones, reconstruir triplets completos y validar DAG post-migración.
7. Al migrar ofertas, mantener `codigo` único y rechazar `preventa` en V1.
8. Registrar auditoría en cada cambio crítico de versión, activo o relación.

### Errores comunes al crear versiones o relaciones inválidas

- Crear versión sin recurso produce rechazo inmediato.
- Repetir `semver` en el mismo recurso genera conflicto.
- Activar dos versiones vigentes simultáneamente viola la invariante.
- Crear relación consigo mismo es rechazado.
- Insertar relación duplicada por tripleta es rechazado.
- Insertar relación que cierre un ciclo en tipos DAG es rechazado.
- Subir activo con extensión no permitida falla en el endpoint operativo.
- Intentar descargar activo sin concesión válida devuelve error de acceso.

[Esta sección agrega detalles prácticos sin requerir análisis adicional de archivos]