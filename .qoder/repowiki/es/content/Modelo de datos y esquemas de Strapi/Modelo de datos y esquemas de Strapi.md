# Modelo de datos y esquemas de Strapi

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por entidad](#análisis-detallado-por-entidad)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe el modelo de datos y los esquemas de Strapi implementados para el sistema de formación. El objetivo es documentar, entidad por entidad, las claves primarias implícitas, relaciones, tipos, validaciones, lifecycles visibles en los esquemas, reglas de negocio derivadas de los campos y enumeraciones, así como aspectos de seguridad, privacidad, índices y rendimiento de consultas.

El sistema opera con dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. Los content types se encuentran bajo `strapi/src/api/<nombre-api>/content-types/<nombre-content-type>/schema.json`. Las entidades analizadas cubren el ciclo completo: identificación del recurso, versionado, activos protegidos, oferta comercial, concesiones, matrícula, progreso, entregas, certificados, proyectos personales, hitos y grafo de relaciones entre recursos.

## Estructura del proyecto

Los esquemas están organizados por dominio funcional dentro de `strapi/src/api`. Cada content type incluye su esquema JSON y, cuando aplica, controladores, servicios, rutas y lifecycles. Los archivos más relevantes para este modelo son los `schema.json` listados arriba.

```mermaid
graph TB
subgraph "Dominio de conocimiento"
RC["recurso-conocimiento"]
VR["version-recurso"]
AC["activo-conocimiento"]
RR["relacion-recurso"]
end
subgraph "Dominio comercial"
OC["oferta-comercial"]
CA["concesion-acceso"]
EI["evento-inbox"]
end
subgraph "Dominio pedagógico"
PRG["programa"]
MOD["modulo"]
LEC["leccion"]
PL["progreso-leccion"]
EP["entrega-practica"]
CERT["certificado"]
end
subgraph "Dominio personal y seguimiento"
MAT["matricula"]
PU["proyecto-usuario"]
HP["hito-proyecto"]
end
RC --> VR
VR --> AC
RC --> RR
RC --> OC
OC --> CA
RC --> CA
EI --> CA
PRG --> MOD
MOD --> LEC
MAT --> PL
MAT --> EP
MAT --> CERT
PU --> HP
EP --> PU
EP --> HP
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

## Componentes principales

El núcleo del modelo está compuesto por cuatro capas:

- Identidad y versión del conocimiento: `recurso-conocimiento`, `version-recurso`, `activo-conocimiento`.
- Comercialización y acceso: `oferta-comercial`, `concesion-acceso`, `evento-inbox`.
- Experiencia formativa: `programa`, `modulo`, `leccion`, `matricula`, `progreso-leccion`, `entrega-practica`, `certificado`.
- Seguimiento personal y grafo semántico: `proyecto-usuario`, `hito-proyecto`, `relacion-recurso`.

Cada capa tiene invariantes claras. Por ejemplo, `version-recurso` mantiene una única versión vigente por recurso mediante `es_vigente`, mientras que `concesion-acceso` captura un snapshot inmutable del derecho de acceso con campos como `licencia_snapshot`, `version_inicial`, `version_scope` y fechas de otorgamiento, expiración y revocación.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)

## Vista general de la arquitectura

El modelo sigue un patrón de dominio separado en tres planos: contenido, acceso y aprendizaje.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string titulo
uid slug
enumeration tipo_recurso
enumeration modalidad_entrega
enumeration nivel
enumeration estado_editorial
enumeration estado_produccion
}
VERSION_RECURSO {
string semver
string titulo_version
text changelog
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
string version_inicial
enumeration version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
}
MATRICULA {
string codigo
enumeration estado
enumeration origen_activacion
integer progreso_pct
datetime completada_at
}
PROGRAMA {
string titulo
uid slug
enumeration modalidad
enumeration nivel_acceso
boolean requiere_pago
integer horas_certificadas
}
MODULO {
string titulo
integer orden
}
LECCION {
string titulo
uid slug
integer orden
integer duracion_minutos
enumeration nivel_acceso
boolean es_preview_gratis
}
PROGRESO_LECCION {
enumeration estado
integer puntaje_quiz
integer tiempo_segundos
datetime completada_at
}
ENTREGA_PRACTICA {
enumeration origen
enumeration privacidad
enumeration estado_revision
datetime revisado_at
}
CERTIFICADO {
string codigo_verificacion
string nombre_titular_snapshot
string titulo_programa_snapshot
integer horas_certificadas
datetime emitido_at
datetime revocado_at
string hash_integridad
}
PROYECTO_USUARIO {
string codigo
string subject_key
string titulo
enumeration dominio
enumeration estado
}
HITO_PROYECTO {
string codigo
string subject_key
string titulo
integer orden
enumeration estado
integer dia_objetivo
datetime completado_at
}
RELACION_RECURSO {
enumeration tipo_relacion
integer orden
text notas
}
EVENTO_INBOX {
string event_id
enumeration origen
string tipo_evento
enumeration estado
datetime procesado_at
text error
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "empaqueta"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "comercializa"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "otorga"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "accede"
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "activa"
PROGRAMA ||--o{ MODULO : "agrupa"
MODULO ||--o{ LECCION : "contiene"
MATRICULA ||--o{ PROGRESO_LECCION : "registra"
MATRICULA ||--o{ ENTREGA_PRACTICA : "recibe"
MATRICULA ||--|| CERTIFICADO : "emite"
PROYECTO_USUARIO ||--o{ HITO_PROYECTO : "define"
PROYECTO_USUARIO ||--o{ ENTREGA_PRACTICA : "evidencia"
HITO_PROYECTO ||--o{ ENTREGA_PRACTICA : "valida"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "participa"
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

## Análisis detallado por entidad

### Recurso de Conocimiento

`recurso-conocimiento` es la identidad canónica del conocimiento. Incluye título, slug único derivado del título, resumen, descripción enriquecida, portada, tipo de recurso, modalidad de entrega, nivel, categoría, licencia, madurez técnica, estados editoriales y de producción, metadatos JSON y relaciones con marca, programa, versiones, ofertas, concesiones, ediciones, relaciones salientes y entrantes, registros editoriales, productores y contribuciones.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- Slug único: `slug` con `uid` y `targetField: titulo`.

Validaciones clave:
- `titulo` es obligatorio.
- `slug` es obligatorio y único.
- `tipo_recurso` y `modalidad_entrega` son enumeraciones obligatorias.
- `estado_editorial` y `estado_produccion` tienen valores predefinidos.

Reglas de negocio observables:
- Un recurso puede tener múltiples versiones a través de `versiones`.
- Una relación uno a uno con `programa_aprendizaje` vincula el recurso al programa formativo.
- Las relaciones entrantes y salientes permiten construir un grafo semántico sin autorreferencias directas en esta entidad.

Lifecycles:
- El archivo de lifecycles existe, pero no se analiza aquí porque el análisis se basa en el esquema.

Seguridad y privacidad:
- La entidad no almacena evidencia privada; esa responsabilidad recae en `activo-conocimiento` y `entrega-practica`.

Rendimiento:
- Las relaciones one-to-many y many-to-many deben consultarse con cuidado para evitar N+1.
- `slug` debe indexarse para búsquedas canónicas.

Muestras conceptuales:
- Tipo de recurso: `curso`, `programa_ruta`, `microleccion`, `guia`, `protocolo`, `formato`, `plano`, `kit_tecnico`, `taller`, `evento`, `actividad`.
- Estado editorial: `borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado`.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)

### Versión de Recurso

`version-recurso` implementa versionado semántico inmutable con una única versión vigente por recurso. Contiene `semver`, título de versión, cambio registrado, estado, indicador de vigencia, fechas de publicación y archivo, motivo de retiro por seguridad, metadatos JSON y relaciones con activos y concesiones iniciales.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- No hay campo único explícito en el esquema; la unicidad funcional depende de `recurso` + `semver` y de la regla de negocio `es_vigente`.

Validaciones clave:
- `semver` es obligatorio.
- `estado` es una enumeración con valor predeterminado `borrador`.
- `es_vigente` es un booleano con valor predeterminado `false`.

Reglas de negocio observables:
- Solo una versión debe ser vigente por recurso.
- Las concesiones pueden apuntar a una versión inicial mediante `version_inicial_ref`.

Lifecycles:
- El archivo de lifecycles existe, pero no se analiza aquí porque el análisis se basa en el esquema.

Retención:
- Las versiones archivadas conservan historial mediante `archivada_at` y `motivo_retiro_seguridad`.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)

### Activo de Conocimiento

`activo-conocimiento` representa entregables binarios protegidos o referencias externas versionadas. Incluye clave única del activo, versión, título, descripción, formato, rol del entregable, visibilidad, driver de almacenamiento, ruta privada, URL externa, metadatos de archivo, tamaño, hash SHA256, orden y estado activo.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `asset_key` es único.

Validaciones clave:
- `asset_key` es obligatorio y único.
- `titulo` es obligatorio.
- `formato` es una enumeración obligatoria.
- `rol_entregable` y `visibilidad` tienen valores predeterminados.
- `storage_driver` define si el activo vive en almacenamiento privado o externo.

Reglas de negocio observables:
- La visibilidad `solo_grant` indica que el activo solo debe exponerse tras validar una concesión.
- El campo `activo` permite desactivar entregables sin eliminarlos.

Seguridad y privacidad:
- Los activos privados usan `ruta_privada` y no deben exponerse directamente.
- El hash SHA256 permite verificación de integridad.

Rendimiento:
- `asset_key` debe indexarse.
- Las consultas por `version` deben usar índices compuestos.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)

### Oferta Comercial

`oferta-comercial` define condiciones comerciales, precio en COP, alcance de versiones y disponibilidad controlada. Incluye código único, recurso, edición, título, gratuidad, precio, moneda, disponibilidad comercial, ámbito de versión, vigencia en días, entitlement requerido, referencias a reservas, comisión override y condiciones comerciales en JSON.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo` es único.

Validaciones clave:
- `codigo` y `titulo` son obligatorios.
- `precio_cop` es decimal con valor predeterminado cero.
- `disponibilidad_comercial` y `version_scope` son enumeraciones.
- `vigencia_dias` debe ser mayor o igual a uno.

Reglas de negocio observables:
- Una oferta puede estar pausada, disponible, agotada, retirada o en preventa.
- El ámbito de versión permite fijar una versión, permitir actualizaciones menores, todas las versiones o un período acotado.

Relaciones:
- Apunta a un recurso y opcionalmente a una edición.
- Genera concesiones a través de `concesiones`.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)

### Concesión de Acceso

`concesion-acceso` es el derecho efectivo e independiente de acceso. Incluye código único, clave de sujeto, estudiante, recurso, oferta, versión inicial, matrícula, edición, token QR, asistencia confirmada, evento inbox, estado, origen de activación, referencia externa, clave de deduplicación, código de oferta, versión inicial, ámbito de versión, snapshot de licencia, fechas de otorgamiento, expiración y revocación, motivo de revocación y condiciones comerciales en JSON.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo` es único.
- `qr_token` es único.
- `origin_dedup_key` es único y obligatorio.

Validaciones clave:
- `subject_key` y `origin_dedup_key` son obligatorios.
- `origen_activacion` y `version_scope` son enumeraciones obligatorias.
- `otorgado_at` es obligatorio.

Reglas de negocio observables:
- El estado puede ser pendiente, activo, expirado, suspendido o revocado.
- La deduplicación por `origin_dedup_key` protege contra duplicados.
- El snapshot de licencia y el ámbito de versión preservan el contrato original.

Seguridad y privacidad:
- El token QR y la clave de sujeto son identificadores sensibles.
- Las fechas de revocación y el motivo deben conservarse para auditoría.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)

### Matrícula

`matricula` registra la inscripción de un estudiante a un programa o edición. Incluye código único, estudiante, programa, edición, estado, origen de activación, referencia externa, porcentaje de progreso, asistencia confirmada, fecha de completado, token QR, metadatos y relaciones con progresos, entregas, certificado y concesiones.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo` es único.
- `qr_token` es único.

Validaciones clave:
- `estado` es una enumeración con valor predeterminado `activa`.
- `origen_activacion` es una enumeración con valor predeterminado `gratis`.
- `progreso_pct` está acotado entre cero y cien.

Reglas de negocio observables:
- El progreso se calcula a partir de `progreso-leccion` y `entrega-practica`.
- La completitud se registra con `completada_at`.

Relaciones:
- Uno a uno con `certificado`.
- Uno a muchos con `progreso-leccion` y `entrega-practica`.
- Uno a muchos con `concesion-acceso`.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)

### Relación Semántica entre Recursos

`relacion-recurso` modela un grafo tipado de relaciones reutilizables entre recursos. Incluye origen, destino, identificadores documentales opcionales, tipo de relación, orden y notas.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.

Validaciones clave:
- `tipo_relacion` es una enumeración obligatoria.
- `orden` debe ser mayor o igual a uno.

Reglas de negocio observables:
- Los tipos incluyen `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by` y `related_to`.
- El grafo debe evitar ciclos y autorreferencias según la descripción del esquema.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)

### Evento Inbox

`evento-inbox` es un registro idempotente de eventos entrantes desde Reservas, IwaGranja o Admin. Incluye `event_id` único, origen, tipo de evento, referencia, estado, resumen JSON, fecha de procesamiento, error y relaciones con concesiones.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `event_id` es único.

Validaciones clave:
- `event_id` y `origen` son obligatorios.
- `tipo_evento` es obligatorio.
- `estado` es una enumeración con valor predeterminado `procesado`.

Reglas de negocio observables:
- Los estados soportan procesamiento, ignorado por duplicado, ignorado fuera de orden, revisión y fallo.
- El campo `error` permite diagnóstico sin perder el evento.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)

### Programa Formativo

`programa` define cursos, talleres presenciales, rutas de microlecciones, cohortes y guías. Incluye título, slug, subtítulo, descripciones, portada, marca, modalidad, nivel, nivel de acceso, pago requerido, precio, moneda, referencias externas, URL de vitrina, certificación, horas certificadas, minutos de práctica, reglas de certificado en JSON y relaciones con módulos, ediciones, matrículas y recurso de conocimiento.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `slug` es único y derivado del título.

Validaciones clave:
- `titulo` y `slug` son obligatorios.
- `modalidad` es una enumeración obligatoria.
- `nivel_acceso` es una enumeración con valor predeterminado `L2_intro_gratis`.
- `horas_certificadas` debe ser mayor o igual a cero.

Reglas de negocio observables:
- El nivel de acceso sigue niveles L0 a L5.
- Puede ser certificable y asociarse a un recurso de conocimiento mediante relación uno a uno.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)

### Módulo

`modulo` agrupa lecciones temáticas dentro de un programa. Incluye título, descripción, orden y relaciones con programa y lecciones.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.

Validaciones clave:
- `titulo` es obligatorio.
- `orden` debe ser mayor o igual a uno.

Reglas de negocio observables:
- El orden define la secuencia didáctica dentro del programa.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)

### Lección

`leccion` es la unidad de aprendizaje modular con zona dinámica de bloques. Incluye título, slug, orden, duración en minutos, nivel de acceso, preview gratuito, clave externa y relación con módulo.

Claves implícicas:
- Clave primaria: identificador autoincremental de Strapi.
- `slug` es único y derivado del título.

Validaciones clave:
- `titulo` y `slug` son obligatorios.
- `orden` debe ser mayor o igual a uno.
- `duracion_minutos` debe ser mayor o igual a uno.
- `nivel_acceso` es una enumeración con valor predeterminado `L2_intro_gratis`.

Reglas de negocio observables:
- La zona dinámica `bloques` permite mezclar texto, video, recurso descargable, checklist, quiz, campo de diez pasos y referencia externa.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)

### Progreso de Lección

`progreso-leccion` registra avance, checklist y puntaje de quiz por lección y matrícula. Incluye matrícula, lección, estado, checklist JSON, puntaje de quiz, tiempo en segundos y fecha de completado.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.

Validaciones clave:
- `estado` es una enumeración con valor predeterminado `en_progreso`.
- `puntaje_quiz` está acotado entre cero y cien.
- `tiempo_segundos` debe ser mayor o igual a cero.

Reglas de negocio observables:
- El progreso alimenta el porcentaje de matrícula.
- El puntaje y el tiempo son métricas evaluables.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)

### Entrega Práctica

`entrega-practica` registra evidencias enviadas en aula o confirmadas desde campo o app. Incluye matrícula, lección, origen, evidencia textual, archivo público, campos privados de archivo, privacidad, referencia externa, estado de revisión, feedback, reflexión metacognitiva, error observado, rúbrica JSON, metadatos JSON, fecha de revisión, proyecto, hito, consentimientos y revisiones pares en JSON.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.

Validaciones clave:
- `origen` es una enumeración con valor predeterminado `aula`.
- `privacidad` es una enumeración con valor predeterminado `privada_titular`.
- `estado_revision` es una enumeración con valor predeterminado `pendiente`.

Reglas de negocio observables:
- La privacidad puede ser titular, anonimizada o publicable autorizada.
- Los consentimientos se registran con fechas de publicación y revocación.

Seguridad y privacidad:
- Los campos privados de archivo protegen evidencia sensible.
- El hash SHA256 privado permite verificación de integridad.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)

### Certificado

`certificado` emite certificados verificables por cumplimiento académico. Incluye código de verificación único, matrícula, snapshots de nombre, título y marca, horas certificadas, desglose JSON, competencias validadas JSON, nivel de rúbrica JSON, fecha de emisión, fecha de revocación, hash de integridad, Open Badge JSON y metadatos de emisión.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo_verificacion` es único.

Validaciones clave:
- `codigo_verificacion`, `nombre_titular_snapshot`, `titulo_programa_snapshot`, `marca_snapshot`, `emitido_at` y `hash_integridad` son obligatorios.
- Las horas deben ser mayores o iguales a cero.

Reglas de negocio observables:
- El certificado es un snapshot inmutable del logro.
- La revocación se registra con fecha y debe preservar el histórico.

Seguridad y privacidad:
- El hash de integridad protege la verificación.
- Los snapshots preservan datos históricos sin depender de cambios posteriores.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)

### Proyecto de Usuario

`proyecto-usuario` registra un proyecto personal aplicado del usuario con ciclo configurable de seguimiento y métricas de impacto. Incluye código único, clave de sujeto, título, descripción, dominio, estado, fecha de inicio, seguimiento JSON, checks JSON, impacto JSON, consentimiento de portafolio, metadatos JSON y relaciones con estudiante, recurso, matrícula, hitos y entregas.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo` es único.

Validaciones clave:
- `codigo`, `subject_key` y `titulo` son obligatorios.
- `dominio` y `estado` son enumeraciones con valores predeterminados.

Reglas de negocio observables:
- El estado puede ser borrador, activo, en pausa, completado o archivado.
- El consentimiento de portafolio controla la publicación.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)

### Hito de Proyecto

`hito-proyecto` registra hitos privados de aplicación real dentro de un proyecto personal. Incluye código único, clave de sujeto, título, descripción, orden, estado, día objetivo, fecha de completado, aplicación de origen, referencia externa, notas de avance, metadatos JSON y relaciones con proyecto y entregas.

Claves implícitas:
- Clave primaria: identificador autoincremental de Strapi.
- `codigo` es único.

Validaciones clave:
- `codigo`, `subject_key` y `titulo` son obligatorios.
- `orden` debe ser mayor o igual a uno.
- `dia_objetivo` debe ser mayor o igual a uno.
- `estado` y `app_origen` son enumeraciones con valores predeterminados.

Reglas de negocio observables:
- El estado evoluciona de pendiente a en progreso y completado.
- El día objetivo permite seguimiento temporal.

**Fuentes de la sección**
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

## Análisis de dependencias

Las dependencias más críticas son:

- `recurso-conocimiento` depende de `marca-origen` y `programa`.
- `version-recurso` depende de `recurso-conocimiento`.
- `activo-conocimiento` depende de `version-recurso`.
- `oferta-comercial` depende de `recurso-conocimiento` y opcionalmente de `edicion-cohorte`.
- `concesion-acceso` depende de `estudiante`, `recurso-conocimiento`, `oferta-comercial`, `version-recurso`, `matricula`, `edicion-cohorte` y `evento-inbox`.
- `matricula` depende de `estudiante`, `programa` y `edicion-cohorte`.
- `programa` depende de `marca-origen`.
- `modulo` depende de `programa`.
- `leccion` depende de `modulo`.
- `progreso-leccion` depende de `matricula` y `leccion`.
- `entrega-practica` depende de `matricula`, `leccion`, `proyecto-usuario` y `hito-proyecto`.
- `certificado` depende de `matricula`.
- `proyecto-usuario` depende de `estudiante`, `recurso-conocimiento` y `matricula`.
- `hito-proyecto` depende de `proyecto-usuario`.
- `relacion-recurso` depende de `recurso-conocimiento` en ambos extremos.
- `evento-inbox` no depende de otras entidades, pero activa `concesion-acceso`.

```mermaid
graph LR
RECURSO["recurso-conocimiento"] --> VERSION["version-recurso"]
VERSION --> ACTIVO["activo-conocimiento"]
RECURSO --> OFERTA["oferta-comercial"]
OFERTA --> CONCESION["concesion-acceso"]
RECURSO --> CONCESION
EVENTO["evento-inbox"] --> CONCESION
PROGRAM["programa"] --> MODULO["modulo"]
MODULO --> LECCION["leccion"]
MATRICULA["matricula"] --> PROGRESO["progreso-leccion"]
MATRICULA --> ENTREGA["entrega-practica"]
MATRICULA --> CERT["certificado"]
PROYECTO["proyecto-usuario"] --> HITO["hito-proyecto"]
ENTREGA --> PROYECTO
ENTREGA --> HITO
RECURSO --> RELACION["relacion-recurso"]
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

## Consideraciones de rendimiento

Recomendaciones basadas en los esquemas:

- Indexar campos únicos: `slug`, `codigo`, `asset_key`, `event_id`, `qr_token`, `codigo_verificacion`.
- Indexar claves foráneas frecuentes: `recurso`, `version`, `matricula`, `leccion`, `programa`, `estudiante`, `proyecto`, `hito`.
- Evitar consultas N+1 en relaciones one-to-many como `versiones`, `ofertas`, `concesiones`, `modulos`, `lecciones`, `progresos`, `entregas`, `hitos`.
- Usar proyecciones selectivas en lecturas públicas de catálogo.
- Limitar el tamaño de JSON grandes como `condiciones_comerciales_json`, `competencias_tags_json`, `rubrica_evaluacion_json` y `open_badge_json`.
- Particionar tablas históricas si `concesion-acceso`, `evento-inbox` y `entrega-practica` crecen rápidamente.
- Validar rangos numéricos antes de escribir: `progreso_pct`, `puntaje_quiz`, `tiempo_segundos`, `orden`, `duracion_minutos`, `vigencia_dias`.

## Guía de resolución de problemas

Problemas comunes y acciones recomendadas:

- Duplicado de concesiones: verificar `origin_dedup_key` y `event_id` antes de insertar.
- Versión no vigente: revisar `es_vigente` y `estado` en `version-recurso`.
- Activo inaccesible: verificar `visibilidad`, `storage_driver` y `activo`.
- Matrícula incompleta: calcular `progreso_pct` a partir de `progreso-leccion` y `entrega-practica`.
- Certificado inválido: comparar `hash_integridad` y verificar `emitido_at` y `revocado_at`.
- Evento fallido: inspeccionar `estado` y `error` en `evento-inbox`.
- Privacidad violada: confirmar que `entrega-practica.privacidad` y `activo-conocimiento.visibilidad` coincidan con la política de acceso.

## Conclusión

El modelo de Strapi implementa un dominio claro y escalable para formación, comercialización y acreditación. Las entidades están bien separadas, con invariantes fuertes en versionado, concesiones, progreso y certificados. Las relaciones reflejan un grafo pedagógico y comercial coherente. Para mantener integridad y rendimiento, es esencial aplicar índices adecuados, validaciones estrictas, snapshots inmutables donde corresponda y políticas de retención claras.

## Apéndices

### Invariantes obligatorias resumidas

- Un recurso puede tener múltiples versiones, pero solo una debe ser vigente.
- Un activo tiene una clave única y un estado activo.
- Una oferta define precio, moneda y ámbito de versión.
- Una concesión es un derecho inmutable con deduplicación y fechas de vida.
- Una matrícula agrupa progreso, entregas y certificado.
- Un certificado es un snapshot verificable con hash de integridad.
- Un proyecto personal tiene hitos medibles y entregas vinculadas.
- Las relaciones entre recursos forman un grafo tipado sin ciclos.

### Ciclo de vida resumido

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> RevisionTecnica : "enviar a revisión"
RevisionTecnica --> RevisionEditorial : "aprobado técnico"
RevisionEditorial --> Publicado : "aprobado editorial"
Publicado --> EnActualizacion : "requiere actualización"
EnActualizacion --> Publicado : "actualizado"
Publicado --> Archivado : "descontinuado"
Archivado --> Retirado : "por seguridad o política"
```

### Retención y migración sin pérdida

- Conservar versiones archivadas con `archivada_at` y `motivo_retiro_seguridad`.
- Conservar concesiones revocadas con `revocado_at` y `motivo_revocacion`.
- Conservar certificados revocados con `revocado_at`.
- Migrar JSONs estructurados a esquemas normalizados cuando el volumen lo justifique.
- Preservar `origin_dedup_key` y `event_id` durante migraciones para garantizar idempotencia.
- Validar hashes SHA256 antes de migrar activos.
- Realizar migraciones en lotes con rollback seguro y verificación posterior.