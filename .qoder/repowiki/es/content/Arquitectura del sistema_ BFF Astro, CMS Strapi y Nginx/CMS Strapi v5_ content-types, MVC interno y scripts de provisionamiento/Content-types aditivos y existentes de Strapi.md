# Content-types aditivos y existentes de Strapi

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura de datos](#vista-general-de-la-arquitectura-de-datos)
5. [Análisis detallado por área funcional](#analisis-detallado-por-area-funcional)
6. [Análisis de dependencias entre content-types](#analisis-de-dependencias-entre-content-types)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe el modelo de datos de Strapi desde una perspectiva funcional, agrupando los content-types en tres áreas:

- **Colecciones aditivas**: recurso-conocimiento, version-recurso, activo-conocimiento, oferta-comercial, concesion-acceso y relacion-recurso.
- **Colecciones de aprendizaje**: programa, modulo, leccion, edicion-cohorte, estudiante, matricula, progreso-leccion, entrega-practica y certificado.
- **Identidad y gobernanza**: marca-origen, evento-inbox, evento-aprendizaje, coleccion-usuario, contribucion-comunidad, perfil-productor, registro-editorial, licencia-institucional, proyecto-usuario y hito-proyecto.

El objetivo es que un lector con conocimientos técnicos limitados pueda entender qué representa cada entidad, sus campos principales, sus relaciones, sus estados editoriales y las reglas de validación más relevantes. El documento también incluye diagramas ER conceptuales y notas sobre migraciones, rollback sin pérdida y compatibilidad con la capa de dominio `src/lib/kh-domain-core.mjs`.

El sistema opera como dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Los content-types analizados residen en `strapi/src/api/*/content-types/*/schema.json`.

## Estructura del proyecto

La estructura relevante para este modelo de datos está organizada por API dentro de `strapi/src/api/`. Cada content-type tiene su propio directorio con `schema.json`, y muchos incluyen controladores, servicios, rutas y, cuando aplica, archivos `lifecycles.ts`.

```mermaid
graph TB
subgraph "Strapi"
RECURSO["recurso-conocimiento"]
VERSION["version-recurso"]
ACTIVO["activo-conocimiento"]
OFERTA["oferta-comercial"]
CONCESION["concesion-acceso"]
RELACION["relacion-recurso"]
PROGRAMA["programa"]
MODULO["modulo"]
LECCION["leccion"]
EDICION["edicion-cohorte"]
ESTUDIANTE["estudiante"]
MATRICULA["matricula"]
PROGRESO["progreso-leccion"]
ENTREGA["entrega-practica"]
CERTIFICADO["certificado"]
MARCA["marca-origen"]
INBOX["evento-inbox"]
APRENDIZAJE["evento-aprendizaje"]
end
RECURSO --> VERSION
VERSION --> ACTIVO
RECURSO --> OFERTA
OFERTA --> CONCESION
RECURSO --> CONCESION
VERSION --> CONCESION
EDICION --> CONCESION
ESTUDIANTE --> CONCESION
MATRICULA --> CONCESION
RECURSO --> RELACION
RECURSO --> RELACION
PROGRAMA --> MODULO
MODULO --> LECCION
PROGRAMA --> EDICION
ESTUDIANTE --> MATRICULA
PROGRAMA --> MATRICULA
EDICION --> MATRICULA
MATRICULA --> PROGRESO
MATRICULA --> ENTREGA
MATRICULA --> CERTIFICADO
LECCION --> PROGRESO
LECCION --> ENTREGA
MARCA --> RECURSO
MARCA --> PROGRAMA
INBOX --> CONCESION
APRENDIZAJE --> ESTUDIANTE
APRENDIZAJE --> RECURSO
```

**Diagrama fuentes**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)

## Componentes principales

Los componentes principales del modelo son:

| Área | Entidad principal | Rol en el modelo |
|---|---|---|
| Conocimiento | `recurso-conocimiento` | Identidad canónica, taxonomía, licenciamiento y procedencia. |
| Versionado | `version-recurso` | Versión semántica inmutable con única versión vigente por recurso. |
| Entregables | `activo-conocimiento` | Entregable binario protegido o referencia externa versionada. |
| Comercial | `oferta-comercial` | Condiciones comerciales, precio COP, alcance de versiones y disponibilidad. |
| Acceso | `concesion-acceso` | Derecho efectivo e independiente de acceso con snapshot inmutable. |
| Grafo | `relacion-recurso` | Relación semántica reutilizable entre recursos. |
| Aprendizaje | `programa` | Cursos, talleres, rutas y cohortes. |
| Progreso | `matricula` | Inscripción de un estudiante a un programa o edición. |
| Identidad | `estudiante` | Identidad única de estudiantes del Hub. |
| Gobernanza | `evento-inbox` y `evento-aprendizaje` | Eventos idempotentes y registros append-only Actor-Verbo-Objeto. |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

## Vista general de la arquitectura de datos

El modelo separa claramente tres planos:

1. **Plano de contenido**: `recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `relacion-recurso`.
2. **Plano comercial y de acceso**: `oferta-comercial`, `concesion-acceso`, `matricula`, `edicion-cohorte`.
3. **Plano pedagógico y de identidad**: `programa`, `modulo`, `leccion`, `estudiante`, `progreso-leccion`, `entrega-practica`, `certificado`, `marca-origen`, `evento-inbox`, `evento-aprendizaje`.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string titulo
string slug
enumeration tipo_recurso
enumeration modalidad_entrega
enumeration nivel
enumeration estado_editorial
enumeration estado_produccion
}
VERSION_RECURSO {
string semver
string titulo_version
enumeration estado
boolean es_vigente
datetime publicada_at
datetime archivada_at
}
ACTIVO_CONOCIMIENTO {
string asset_key
string titulo
enumeration formato
enumeration rol_entregable
enumeration visibilidad
enumeration storage_driver
string ruta_privada
string url_externa
integer orden
boolean activo
}
OFERTA_COMERCIAL {
string codigo
string titulo
boolean es_gratuita
decimal precio_cop
string moneda
enumeration disponibilidad_comercial
enumeration version_scope
integer vigencia_dias
}
CONCESION_ACCESO {
string codigo
string subject_key
string qr_token
enumeration estado
enumeration origen_activacion
string origin_dedup_key
enumeration version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
}
RELACION_RECURSO {
string tipo_relacion
integer orden
text notas
}
PROGRAMA {
string titulo
string slug
enumeration modalidad
enumeration nivel
enumeration nivel_acceso
boolean requiere_pago
decimal precio_cop
string moneda
boolean certificable
integer horas_certificadas
}
MODULO {
string titulo
text descripcion
integer orden
}
LECCION {
string titulo
string slug
integer orden
integer duracion_minutos
enumeration nivel_acceso
boolean es_preview_gratis
}
EDICION_COHORTE {
string codigo
string titulo
datetime fecha_inicio
datetime fecha_fin
integer cupo_maximo
enumeration estado
enumeration tipo_evento
enumeration modalidad
boolean requiere_qr
}
ESTUDIANTE {
string nombre
string subject_key
string email
string telefono
string documento_tipo
string documento_numero
}
MATRICULA {
string codigo
enumeration estado
enumeration origen_activacion
integer progreso_pct
datetime asistencia_confirmada_at
datetime completada_at
string qr_token
}
PROGRESO_LECCION {
enumeration estado
integer puntaje_quiz
integer tiempo_segundos
datetime completada_at
}
ENTREGA_PRACTICA {
enumeration origen
text evidencia_texto
enumeration privacidad
enumeration estado_revision
text feedback_instructor
datetime revisado_at
}
CERTIFICADO {
string codigo_verificacion
string nombre_titular_snapshot
string titulo_programa_snapshot
string marca_snapshot
integer horas_certificadas
integer horas_digitales_minutos
integer horas_practica_minutos
datetime emitido_at
datetime revocado_at
string hash_integridad
}
MARCA_ORIGEN {
string nombre
string slug
string dominio_publico
text descripcion
boolean activa
enumeration tipo_marca
enumeration estado_curaduria
enumeration nivel_confianza
}
EVENTO_INBOX {
string event_id
enumeration origen
string tipo_evento
string referencia
enumeration estado
datetime procesado_at
text error
}
EVENTO_APRENDIZAJE {
string event_id
datetime occurred_at
string actor_subject_key
enumeration verb
enumeration object_type
string object_id
string object_slug
string version_semver
string marca_slug
enumeration channel
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "publica"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "otorga"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "referencia inicial"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "genera"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "vincula"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "recibe"
MATRICULA ||--o{ CONCESION_ACCESO : "puede generar"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
PROGRAMA ||--o{ MODULO : "agrupa"
MODULO ||--o{ LECCION : "ordena"
PROGRAMA ||--o{ EDICION_COHORTE : "itera"
PROGRAMA ||--o{ MATRICULA : "inscribe"
EDICION_COHORTE ||--o{ MATRICULA : "inscribe"
ESTUDIANTE ||--o{ MATRICULA : "se inscribe"
MATRICULA ||--o{ PROGRESO_LECCION : "registra"
LECCION ||--o{ PROGRESO_LECCION : "mide"
MATRICULA ||--o{ ENTREGA_PRACTICA : "envía"
LECCION ||--o{ ENTREGA_PRACTICA : "requiere"
MATRICULA ||--|| CERTIFICADO : "emite"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publica"
MARCA_ORIGEN ||--o{ PROGRAMA : "publica"
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "activa"
EVENTO_APRENDIZAJE ||--o{ ESTUDIANTE : "registra"
EVENTO_APRENDIZAJE ||--o{ RECURSO_CONOCIMIENTO : "accede"
```

**Diagrama fuentes**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

## Análisis detallado por área funcional

### Colecciones aditivas

#### Recurso de conocimiento

`recurso-conocimiento` es la entidad central del plano de conocimiento. Representa la identidad canónica, la taxonomía multidimensional, el licenciamiento y la procedencia de Iwagé Conocimiento.

| Aspecto | Descripción |
|---|---|
| Entidad | `recurso-conocimiento` |
| Campos principales | `titulo`, `slug`, `subtitulo`, `resumen`, `descripcion`, `portada`, `tipo_recurso`, `modalidad_entrega`, `nivel`, `categoria_slug`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, `procedencia_json`, `metadatos_legacy_json`, `momentos_necesidad`, `contextos_uso`, `objetivos_aplicacion_json`, `competencias_tags_json`, `modalidad_ayuda_inmediata`, `gobernanza_json` |
| Relaciones | `marca`, `programa_aprendizaje`, `versiones`, `ofertas`, `concesiones`, `ediciones`, `relaciones_salientes`, `relaciones_entrantes`, `registros_editoriales`, `productores`, `contribuciones` |
| Estados editoriales | `borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado` |
| Validaciones destacadas | `titulo` obligatorio, `slug` derivado de `titulo`, `tipo_recurso` y `modalidad_entrega` obligatorios, `estado_editorial` con valor predeterminado `borrador` |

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
+enumeration licencia_tipo
+enumeration madurez_tecnica
+enumeration estado_editorial
+enumeration estado_produccion
+json metadatos_legacy_json
+json gobernanza_json
}
class MarcaOrigen {
+string nombre
+string slug
+boolean activa
+enumeration tipo_marca
+enumeration estado_curaduria
}
class Programa {
+string titulo
+string slug
+enumeration modalidad
+enumeration nivel_acceso
+boolean requiere_pago
+decimal precio_cop
}
class VersionRecurso {
+string semver
+string titulo_version
+enumeration estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
}
class OfertaComercial {
+string codigo
+string titulo
+boolean es_gratuita
+decimal precio_cop
+enumeration disponibilidad_comercial
+enumeration version_scope
}
class ConcesionAcceso {
+string codigo
+string subject_key
+enumeration estado
+enumeration origen_activacion
+string origin_dedup_key
+enumeration version_scope
+datetime otorgado_at
+datetime expira_at
}
class RelacionRecurso {
+enumeration tipo_relacion
+integer orden
+text notas
}
RecursoConocimiento --> MarcaOrigen : "muchos a uno"
RecursoConocimiento --> Programa : "uno a uno opcional"
RecursoConocimiento --> VersionRecurso : "uno a muchos"
RecursoConocimiento --> OfertaComercial : "uno a muchos"
RecursoConocimiento --> ConcesionAcceso : "uno a muchos"
RecursoConocimiento --> RelacionRecurso : "origen y destino"
```

**Diagrama fuentes**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)

#### Versión de recurso

`version-recurso` implementa versionado semántico inmutable con una única versión vigente por recurso. No usa draft-and-publish porque su ciclo de vida es de publicación técnica, no editorial.

| Aspecto | Descripción |
|---|---|
| Entidad | `version-recurso` |
| Campos principales | `recurso`, `recurso_document_id`, `semver`, `titulo_version`, `changelog`, `estado`, `es_vigente`, `publicada_at`, `archivada_at`, `motivo_retiro_seguridad`, `metadatos_json` |
| Relaciones | `activos`, `concesiones_iniciales` |
| Estados | `borrador`, `publicada`, `archivada` |
| Validaciones destacadas | `semver` obligatorio, `es_vigente` booleano con valor predeterminado `false`, `estado` con valor predeterminado `borrador` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)

#### Activo de conocimiento

`activo-conocimiento` representa entregables binarios protegidos o referencias externas versionadas dentro de `VersionRecurso`.

| Aspecto | Descripción |
|---|---|
| Entidad | `activo-conocimiento` |
| Campos principales | `asset_key`, `version`, `titulo`, `descripcion`, `formato`, `rol_entregable`, `visibilidad`, `storage_driver`, `ruta_privada`, `url_externa`, `nombre_archivo`, `mime_type`, `tamano_bytes`, `sha256`, `orden`, `activo` |
| Relaciones | `version` |
| Estados lógicos | `activo` booleano; `visibilidad` puede ser `publico`, `preview` o `solo_grant`; `storage_driver` puede ser `private_fs` o `external_url` |
| Validaciones destacadas | `asset_key` único, `titulo` obligatorio, `formato` obligatorio, `orden` mínimo `1`, `activo` con valor predeterminado `true` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)

#### Oferta comercial

`oferta-comercial` define condiciones comerciales, precio en COP, alcance de versiones y disponibilidad controlada.

| Aspecto | Descripción |
|---|---|
| Entidad | `oferta-comercial` |
| Campos principales | `codigo`, `recurso`, `edicion`, `titulo`, `es_gratuita`, `precio_cop`, `moneda`, `disponibilidad_comercial`, `version_scope`, `version_scope_base`, `vigencia_dias`, `entitlement_requerido`, `reservas_recurso_slug`, `reservas_aliado_id`, `comision_override_pct`, `condiciones_comerciales_json` |
| Relaciones | `concesiones` |
| Estados comerciales | `disponible`, `agotada`, `pausada`, `retirada`, `preventa` |
| Validaciones destacadas | `codigo` único, `titulo` obligatorio, `version_scope` obligatorio, `disponibilidad_comercial` con valor predeterminado `pausada`, `precio_cop` decimal con valor predeterminado `0` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)

#### Concesión de acceso

`concesion-acceso` es el derecho efectivo e independiente de acceso. Es el punto donde convergen estudiante, recurso, oferta, versión inicial, matrícula y edición.

| Aspecto | Descripción |
|---|---|
| Entidad | `concesion-acceso` |
| Campos principales | `codigo`, `subject_key`, `estudiante`, `recurso`, `oferta`, `version_inicial_ref`, `matricula`, `edicion`, `qr_token`, `asistencia_confirmada_at`, `checkin_metadata_json`, `evento_inbox`, `estado`, `origen_activacion`, `referencia_externa`, `origin_dedup_key`, `oferta_codigo`, `version_inicial`, `version_scope`, `version_scope_base`, `licencia_snapshot`, `otorgado_at`, `expira_at`, `revocado_at`, `motivo_revocacion`, `condiciones_comerciales_json` |
| Relaciones | `estudiante`, `recurso`, `oferta`, `version_inicial_ref`, `matricula`, `edicion`, `evento_inbox` |
| Estados | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado` |
| Orígenes de activación | `abierto_publico`, `gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin`, `paquete` |
| Validaciones destacadas | `codigo` único, `subject_key` obligatorio, `origin_dedup_key` único y obligatorio, `otorgado_at` obligatorio, `estado` con valor predeterminado `pendiente` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)

#### Relación semántica entre recursos

`relacion-recurso` modela un grafo tipado de relaciones reutilizables entre `KnowledgeResource`, diseñado para evitar autorreferencias y ciclos.

| Aspecto | Descripción |
|---|---|
| Entidad | `relacion-recurso` |
| Campos principales | `origen`, `destino`, `origen_document_id`, `destino_document_id`, `tipo_relacion`, `orden`, `notas` |
| Relaciones | `origen` y `destino` apuntan a `recurso-conocimiento` |
| Tipos de relación | `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by`, `related_to` |
| Validaciones destacadas | `tipo_relacion` obligatorio, `orden` mínimo `1` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)

### Colecciones de aprendizaje

#### Programa formativo

`programa` agrupa cursos, talleres presenciales, rutas de microlecciones, cohortes y guías.

| Aspecto | Descripción |
|---|---|
| Entidad | `programa` |
| Campos principales | `titulo`, `slug`, `subtitulo`, `descripcion_corta`, `descripcion`, `portada`, `marca`, `modalidad`, `nivel`, `nivel_acceso`, `requiere_pago`, `precio_cop`, `moneda`, `reservas_recurso_slug`, `entitlement_requerido`, `fuente_externa_tipo`, `fuente_externa_id`, `url_vitrina_origen`, `certificable`, `horas_certificadas`, `minutos_practica_campo`, `reglas_certificado_json` |
| Relaciones | `modulos`, `ediciones`, `matriculas`, `recurso_conocimiento` |
| Modalidades | `microleccion_ruta`, `curso_asincrono`, `taller_presencial`, `cohorte_hibrida`, `guia_kit` |
| Niveles de acceso | `L0_esencial`, `L1_capsula`, `L2_intro_gratis`, `L3_microleccion`, `L4_ruta`, `L5_cohorte` |
| Validaciones destacadas | `titulo` y `slug` obligatorios, `modalidad` obligatorio, `nivel` con valor predeterminado `todos`, `nivel_acceso` con valor predeterminado `L2_intro_gratis` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)

#### Módulo

`modulo` es una agrupación temática dentro de un programa formativo.

| Aspecto | Descripción |
|---|---|
| Entidad | `modulo` |
| Campos principales | `titulo`, `descripcion`, `orden` |
| Relaciones | `programa`, `lecciones` |
| Validaciones destacadas | `titulo` obligatorio, `orden` mínimo `1` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)

#### Lección

`leccion` es la unidad de aprendizaje modular con una zona dinámica de bloques.

| Aspecto | Descripción |
|---|---|
| Entidad | `leccion` |
| Campos principales | `titulo`, `slug`, `orden`, `duracion_minutos`, `nivel_acceso`, `es_preview_gratis`, `external_lesson_key`, `bloques` |
| Relaciones | `modulo` |
| Bloques soportados | texto enriquecido, video externo, recurso descargable, checklist, quiz, campo 10 pasos, referencia externa |
| Validaciones destacadas | `titulo` y `slug` obligatorios, `orden` mínimo `1`, `duracion_minutos` mínimo `1` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)

#### Edición o cohorte

`edicion-cohorte` registra fechas, cupos, instructores y sedes de talleres presenciales o cohortes.

| Aspecto | Descripción |
|---|---|
| Entidad | `edicion-cohorte` |
| Campos principales | `codigo`, `titulo`, `programa`, `fecha_inicio`, `fecha_fin`, `horario_texto`, `ubicacion_o_url`, `cupo_maximo`, `instructor_nombre`, `reservas_aliado_id`, `reservas_recurso_slug`, `estado`, `tipo_evento`, `modalidad`, `requiere_qr`, `agenda_sesiones_json`, `config_disponibilidad_json`, `notas_logistica`, `sincronizado_reservas_at`, `recurso` |
| Relaciones | `ofertas`, `matriculas`, `concesiones` |
| Estados | `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada` |
| Tipos de evento | `taller`, `cohorte`, `evento`, `jornada`, `actividad` |
| Modalidades | `presencial`, `virtual`, `hibrido` |
| Validaciones destacadas | `codigo` obligatorio, `cupo_maximo` mínimo `1`, `estado` con valor predeterminado `abierta`, `tipo_evento` con valor predeterminado `cohorte`, `modalidad` con valor predeterminado `presencial` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)

#### Estudiante

`estudiante` es la identidad única de estudiantes del Hub, sin contraseña propia.

| Aspecto | Descripción |
|---|---|
| Entidad | `estudiante` |
| Campos principales | `nombre`, `subject_key`, `email`, `telefono`, `documento_tipo`, `documento_numero`, `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id`, `twenty_contact_id`, `entitlements_json`, `metadata` |
| Relaciones | `matriculas`, `concesiones` |
| Validaciones destacadas | `nombre` obligatorio, `email` obligatorio, único y válido como correo electrónico, `subject_key` único |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)

#### Matrícula

`matricula` representa la inscripción de un estudiante a un programa o edición.

| Aspecto | Descripción |
|---|---|
| Entidad | `matricula` |
| Campos principales | `codigo`, `estudiante`, `programa`, `edicion`, `estado`, `origen_activacion`, `referencia_externa`, `progreso_pct`, `asistencia_confirmada_at`, `completada_at`, `qr_token`, `metadata` |
| Relaciones | `progresos`, `entregas`, `certificado`, `concesiones` |
| Estados | `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision` |
| Orígenes de activación | `gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin` |
| Validaciones destacadas | `codigo` único, `estado` con valor predeterminado `activa`, `origen_activacion` con valor predeterminado `gratis`, `progreso_pct` entre `0` y `100` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)

#### Progreso de lección

`progreso-leccion` registra avance, checklist y puntaje de quiz por lección y matrícula.

| Aspecto | Descripción |
|---|---|
| Entidad | `progreso-leccion` |
| Campos principales | `matricula`, `leccion`, `estado`, `checklist_marcado_json`, `puntaje_quiz`, `tiempo_segundos`, `completada_at` |
| Relaciones | `matricula`, `leccion` |
| Estados | `no_iniciada`, `en_progreso`, `completada` |
| Validaciones destacadas | `estado` con valor predeterminado `en_progreso`, `puntaje_quiz` entre `0` y `100`, `tiempo_segundos` mínimo `0` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)

#### Entrega práctica

`entrega-practica` registra evidencias enviadas en aula o confirmadas desde campo o aplicación.

| Aspecto | Descripción |
|---|---|
| Entidad | `entrega-practica` |
| Campos principales | `matricula`, `leccion`, `origen`, `evidencia_texto`, `archivo`, `archivo_privado_ruta`, `archivo_privado_nombre`, `archivo_privado_mime`, `archivo_privado_sha256`, `privacidad`, `external_practice_ref`, `estado_revision`, `feedback_instructor`, `reflexion_metacognitiva`, `error_observado_emt`, `rubrica_evaluacion_json`, `metadata_json`, `revisado_at`, `proyecto`, `hito`, `consentimiento_publicacion_at`, `consentimiento_revocado_at`, `autor_alias_publico`, `revisiones_pares_json` |
| Relaciones | `matricula`, `leccion`, `proyecto`, `hito` |
| Orígenes | `aula`, `iwagranja_app`, `espacios_plus`, `presencial` |
| Privacidad | `privada_titular`, `compartible_anonimizada`, `publicable_autorizada` |
| Estado de revisión | `pendiente`, `aprobada`, `ajustes_solicitados` |
| Validaciones destacadas | `origen` con valor predeterminado `aula`, `privacidad` con valor predeterminado `privada_titular`, `estado_revision` con valor predeterminado `pendiente` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)

#### Certificado

`certificado` registra certificados verificables emitidos por cumplimiento académico.

| Aspecto | Descripción |
|---|---|
| Entidad | `certificado` |
| Campos principales | `codigo_verificacion`, `matricula`, `nombre_titular_snapshot`, `titulo_programa_snapshot`, `marca_snapshot`, `horas_certificadas`, `horas_digitales_minutos`, `horas_practica_minutos`, `desglose_horas_json`, `competencias_validadas_json`, `nivel_rubrica_alcanzado`, `emitido_at`, `revocado_at`, `hash_integridad`, `open_badge_json`, `open_badge_emitido_at`, `open_badge_version` |
| Relaciones | `matricula` |
| Validaciones destacadas | `codigo_verificacion` único, `nombre_titular_snapshot` obligatorio, `titulo_programa_snapshot` obligatorio, `marca_snapshot` obligatorio, `emitido_at` obligatorio, `hash_integridad` obligatorio, `open_badge_version` con valor predeterminado `3.0` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)

### Identidad y gobernanza

#### Marca de origen

`marca-origen` registra proyectos y marcas del Hub que publican procesos de formación.

| Aspecto | Descripción |
|---|---|
| Entidad | `marca-origen` |
| Campos principales | `nombre`, `slug`, `dominio_publico`, `descripcion`, `logo`, `tema_json`, `webhook_url`, `activa`, `tipo_marca`, `reservas_aliado_id`, `estado_curaduria`, `nivel_confianza` |
| Relaciones | `productores`, `programas`, `recursos_conocimiento` |
| Tipos de marca | `hub`, `aliado` |
| Estado de curaduría | `pendiente`, `activo`, `suspendido` |
| Nivel de confianza | `curado`, `verificado_autonomo` |
| Validaciones destacadas | `nombre` y `slug` obligatorios, `activa` con valor predeterminado `true`, `tipo_marca` con valor predeterminado `hub`, `estado_curaduria` con valor predeterminado `activo`, `nivel_confianza` con valor predeterminado `curado` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)

#### Evento inbox

`evento-inbox` es un registro idempotente de eventos entrantes desde Reservas, IwaGranja o Admin.

| Aspecto | Descripción |
|---|---|
| Entidad | `evento-inbox` |
| Campos principales | `event_id`, `origen`, `tipo_evento`, `referencia`, `estado`, `payload_resumen_json`, `procesado_at`, `error` |
| Relaciones | `concesiones` |
| Orígenes | `reservas`, `iwagranja`, `admin` |
| Estados | `procesado`, `ignorado_duplicado`, `ignorado_fuera_de_orden`, `revision`, `fallido` |
| Validaciones destacadas | `event_id` único y obligatorio, `origen` obligatorio, `tipo_evento` obligatorio, `estado` con valor predeterminado `procesado` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)

#### Evento de aprendizaje

`evento-aprendizaje` es un registro estructurado append-only estilo xAPI-ready con Actor-Verbo-Objeto-Resultado-Contexto por `subject_key`, sin LRS separado.

| Aspecto | Descripción |
|---|---|
| Entidad | `evento-aprendizaje` |
| Campos principales | `event_id`, `occurred_at`, `actor_subject_key`, `verb`, `object_type`, `object_id`, `object_slug`, `version_semver`, `marca_slug`, `channel`, `result_json`, `context_json` |
| Relaciones | `estudiante`, `recurso`, `proyecto` |
| Verbos | `accessed`, `attempted`, `completed`, `diagnosed`, `logged_error`, `submitted_artifact`, `peer_reviewed`, `verified_field_check`, `transferred_followup`, `awarded_credential` |
| Tipos de objeto | `recurso-conocimiento`, `leccion`, `programa`, `proyecto-usuario`, `hito-proyecto`, `entrega-practica`, `edicion-cohorte`, `certificado` |
| Canales | `portal_web`, `aula_web`, `qr_estacion`, `iwagranja_app`, `espacios_plus`, `operacion_studio` |
| Validaciones destacadas | `event_id` único y obligatorio, `occurred_at` obligatorio, `actor_subject_key` obligatorio, `verb` obligatorio, `object_type` obligatorio, `object_id` obligatorio, `channel` con valor predeterminado `portal_web` |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

#### Colección de usuario

`coleccion-usuario` se encuentra bajo `strapi/src/api/coleccion-usuario/`. Según la convención del proyecto, esta colección pertenece al área de identidad y gobernanza. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json)

#### Contribución comunitaria

`contribucion-comunidad` se encuentra bajo `strapi/src/api/contribucion-comunidad/`. Pertenece al área de gobernanza y comunidad. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json)

#### Perfil de productor

`perfil-productor` se encuentra bajo `strapi/src/api/perfil-productor/`. Representa productores vinculados a marcas y recursos. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json)

#### Registro editorial

`registro-editorial` se encuentra bajo `strapi/src/api/registro-editorial/`. Pertenece al área de gobernanza editorial. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)

#### Licencia institucional

`licencia-institucional` se encuentra bajo `strapi/src/api/licencia-institucional/`. Pertenece al área de gobernanza y licenciamiento. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)

#### Proyecto de usuario

`proyecto-usuario` se encuentra bajo `strapi/src/api/proyecto-usuario/`. Pertenece al área de identidad y proyectos del estudiante. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)

#### Hito de proyecto

`hito-proyecto` se encuentra bajo `strapi/src/api/hito-proyecto/`. Pertenece al área de gobernanza y seguimiento de hitos. Su implementación real debe consultarse en su archivo `schema.json` correspondiente.

**Fuentes de sección**
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

## Análisis de dependencias entre content-types

Las dependencias más importantes son:

- `version-recurso` depende de `recurso-conocimiento`.
- `activo-conocimiento` depende de `version-recurso`.
- `oferta-comercial` depende de `recurso-conocimiento` y opcionalmente de `edicion-cohorte`.
- `concesion-acceso` depende de `estudiante`, `recurso-conocimiento`, `oferta-comercial`, `version-recurso`, `matricula` y `edicion-cohorte`.
- `matricula` depende de `estudiante`, `programa` y `edicion-cohorte`.
- `progreso-leccion` depende de `matricula` y `leccion`.
- `entrega-practica` depende de `matricula` y `leccion`, y opcionalmente de `proyecto-usuario` y `hito-proyecto`.
- `certificado` depende de `matricula`.
- `evento-inbox` genera concesiones.
- `evento-aprendizaje` depende de `estudiante`, `recurso-conocimiento` y `proyecto-usuario`.

```mermaid
flowchart TD
Inicio["Inicio de concesión"] --> VerificarInbox["Verificar evento inbox"]
VerificarInbox --> Idempotencia{"¿Ya existe<br/>origin_dedup_key?"}
Idempotencia --> |Sí| Ignorar["Ignorar duplicado"]
Idempotencia --> |No| CrearConcesion["Crear concesion-acceso"]
CrearConcesion --> VincularEstudiante["Vincular estudiante"]
VincularEstudiante --> VincularRecurso["Vincular recurso-conocimiento"]
VincularRecurso --> VincularOferta["Vincular oferta-comercial"]
VincularOferta --> VincularVersion["Vincular version-recurso"]
VincularVersion --> VincularMatricula["Vincular matricula opcional"]
VincularMatricula --> VincularEdicion["Vincular edicion-cohorte opcional"]
VincularEdicion --> RegistrarEvento["Registrar evento-aprendizaje"]
RegistrarEvento --> Fin(["Concesión lista"])
Ignorar --> Fin
```

**Diagrama fuentes**
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

**Fuentes de sección**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)

## Consideraciones de rendimiento

Algunas consideraciones generales derivadas de los esquemas son:

- Las colecciones con `draftAndPublish: true` consumen más espacio y requieren lógica adicional de publicación. Ejemplos: `recurso-conocimiento`, `programa`, `modulo`, `leccion`, `edicion-cohorte`, `marca-origen`.
- Las colecciones sin draft-and-publish son más adecuadas para datos transaccionales o auditables: `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`, `relacion-recurso`, `estudiante`, `matricula`, `progreso-leccion`, `entrega-practica`, `certificado`, `evento-inbox`, `evento-aprendizaje`.
- Los campos JSON (`*_json`) deben usarse con criterio, ya que facilitan flexibilidad pero dificultan indexación y consultas complejas.
- Los campos únicos como `codigo`, `asset_key`, `subject_key`, `email`, `event_id` y `origin_dedup_key` generan índices únicos que mejoran integridad pero pueden impactar escrituras si hay colisiones.
- Las relaciones `oneToMany` desde `recurso-conocimiento` hacia versiones, ofertas, concesiones, ediciones, relaciones salientes, relaciones entrantes, registros editoriales y contribuciones pueden generar cargas grandes si no se filtran correctamente.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

Problemas comunes asociados a estos content-types:

| Problema | Causa probable | Acción recomendada |
|---|---|---|
| Concesión duplicada | Falta de validación de `origin_dedup_key` | Revisar `evento-inbox` y verificar estado antes de crear concesión. |
| Versión vigente conflictiva | Más de un `version-recurso` con `es_vigente: true` | Asegurar regla de negocio que mantenga una única versión vigente por recurso. |
| Activo inaccesible | `storage_driver: private_fs` sin ACL adecuada | Usar endpoints del BFF con ACL; no exponer URLs directas a `strapi/private-files/`. |
| Progreso inconsistente | Actualización concurrente de `progreso-leccion` | Centralizar actualizaciones en servicios y usar `completada_at` como señal de cierre. |
| Entrega privada expuesta | Campo `archivo` o `archivo_privado_*` mal configurado | Validar `privacidad` y almacenar solo metadatos cuando el archivo sea privado. |
| Evento fuera de orden | `evento-inbox` procesado antes de dependencia | Usar estado `ignorado_fuera_de_orden` y reintento controlado. |
| Certificado sin hash | `hash_integridad` faltante | Generar hash antes de emitir y rechazar emisión incompleta. |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)

## Conclusión

El modelo de Strapi separa claramente el conocimiento, el versionado técnico, los entregables, las ofertas comerciales, las concesiones de acceso y el recorrido de aprendizaje. La entidad `recurso-conocimiento` actúa como eje del plano de conocimiento, mientras que `concesion-acceso` concentra el plano de acceso efectivo. `matricula` conecta identidad, programa, edición y progreso, y `evento-inbox` junto con `evento-aprendizaje` aportan trazabilidad idempotente y append-only.

Las migraciones deben respetar la regla de rollback sin pérdida: agregar campos opcionales primero, luego hacerlos requeridos mediante scripts de backfill, y nunca eliminar columnas o relaciones críticas sin un plan de recuperación. La compatibilidad con la capa de dominio en `src/lib/kh-domain-core.mjs` exige que los nombres de content-types, claves únicas y estados editoriales permanezcan estables para consumidores externos.

## Apéndices

### Migraciones y rollback sin pérdida

Reglas prácticas derivadas de los esquemas:

1. **Agregar campos opcionales primero.** Por ejemplo, nuevos campos JSON o enumeraciones nuevas deben permitirse nulos hasta que un script llene los valores existentes.
2. **Migrar valores predeterminados con scripts.** Los campos con `default` afectan solo nuevas filas; los datos históricos necesitan actualización explícita.
3. **No eliminar relaciones críticas.** Relaciones como `recurso`, `estudiante`, `matricula`, `version_inicial_ref` y `codigo` son esenciales para auditoría y acceso.
4. **Preservar identificadores únicos.** `codigo`, `asset_key`, `subject_key`, `email`, `event_id` y `origin_dedup_key` son claves de integración; cambiarlos rompe contratos externos.
5. **Separar cambios editoriales de cambios técnicos.** Los content-types con `draftAndPublish: true` requieren pruebas de publicación; los demás requieren pruebas transaccionales.
6. **Validar integridad antes de promover.** Usar los verificadores `scripts/verify-khNN-staging.mjs` como herramienta de gate de salida, no como tests unitarios.

### Compatibilidad con la capa de dominio

La capa de dominio en `src/lib/kh-domain-core.mjs` consume modelos definidos por estos content-types. Por tanto:

- Los nombres de content-types deben mantenerse estables.
- Los estados editoriales y comerciales deben documentarse como contrato.
- Las relaciones N:1 y one-to-one deben preservarse para que el dominio resuelva accesos y certificaciones.
- Los eventos de aprendizaje deben seguir el esquema Actor-Verbo-Objeto-Resultado-Contexto.
- Las concesiones deben conservar `subject_key`, `origin_dedup_key` y `version_scope` para decisiones de acceso.

**Fuentes de sección**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)