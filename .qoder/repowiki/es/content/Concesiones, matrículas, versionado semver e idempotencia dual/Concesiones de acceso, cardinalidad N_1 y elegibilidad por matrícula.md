# Concesiones de acceso, cardinalidad N:1 y elegibilidad por matrícula

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [matricula.ts](file://strapi/src/api/matricula/controllers/matricula.ts)
- [custom-concesion-acceso.ts](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts)
- [custom-matricula.ts](file://strapi/src/api/matricula/routes/custom-matricula.ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento explica el modelo de concesión de acceso y su relación con la matrícula en el sistema de formación. El objetivo es describir cómo `concesion-acceso` representa un derecho estable vinculado a `subject_key`, cómo se relaciona opcionalmente con matrícula, programa y edición mediante cardinalidades N:1, y cómo `downloads-acl.mjs` aplica una regla mínima que requiere matrícula activa o completada para acceder a recursos protegidos.

El sistema está compuesto por dos entornos separados: un BFF Astro 7 en SSR que sirve el portal y un Strapi 5 sobre PostgreSQL que gestiona los content-types. No deben interpretarse como una única aplicación monolítica. La documentación se centra en los archivos de dominio relacionados con concesiones, matrículas, rutas personalizadas y evaluación de acceso.

## Estructura del proyecto

La lógica relevante para este tema reside principalmente en tres capas:

- **Modelo de datos**: los schemas de `concesion-acceso` y `matricula`.
- **Controladores**: la lógica transaccional de creación, deduplicación, expiración y revocación.
- **Rutas personalizadas**: endpoints que activan matrículas y procesan eventos externos.
- **ACL de descargas**: función pura que evalúa si una matrícula autoriza el acceso.

```mermaid
graph TB
A["BFF Astro<br/>src/lib/downloads-acl.mjs"] --> B["Strapi concesion-acceso<br/>controller y schema"]
A --> C["Strapi matricula<br/>controller y schema"]
D["Ruta personalizada<br/>/concesiones-acceso/procesar-evento"] --> B
E["Ruta personalizada<br/>/matriculas/activar-desde-evento"] --> C
B --> F["PostgreSQL<br/>concesiones_acceso"]
C --> G["PostgreSQL<br/>matriculas"]
```

**Fuentes de diagrama**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [concesion-acceso.ts:81-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L800)
- [matricula.ts:32-285](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L285)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)

**Fuentes de sección**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

## Componentes principales

### Modelo concesion-acceso

`concesion-acceso` es un `collectionType` sin draft-and-publish. Su descripción indica que representa un derecho efectivo e independiente con snapshot inmutable y relación N:1 opcional a matrícula. Los campos clave son:

| Campo | Tipo | Rol en el modelo |
|---|---|---|
| `codigo` | string único | Identificador legible de la concesión. |
| `subject_key` | string requerido | Identidad estable del sujeto; no debe confundirse con matrícula. |
| `estudiante` | manyToOne | Relación al estudiante asociado. |
| `recurso` | manyToOne | Recurso al que se otorga acceso. |
| `oferta` | manyToOne | Oferta comercial vinculada. |
| `version_inicial_ref` | manyToOne | Versión inicial congelada. |
| `matricula` | manyToOne | Matrícula origen transitorio; opcional. |
| `edicion` | manyToOne | Cohorte o edición; opcional. |
| `qr_token` | string único | Token opcional para asistencia presencial o híbrida. |
| `asistencia_confirmada_at` | datetime | Marca de confirmación de asistencia. |
| `checkin_metadata_json` | json | Metadatos opcionales de check-in. |
| `evento_inbox` | manyToOne | Evento de entrada relacionado. |
| `estado` | enumeración | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado`. |
| `origen_activacion` | enumeración requerido | Origen comercial o administrativo. |
| `referencia_externa` | string | Referencia del sistema externo. |
| `origin_dedup_key` | string único requerido | Clave de deduplicación determinística. |
| `oferta_codigo` | string | Código de oferta aplicado. |
| `version_inicial` | string | Semver congelado. |
| `version_scope` | enumeración requerido | Alcance de versión: fija, actualizaciones menores, todas o temporal. |
| `version_scope_base` | enumeración | Base cuando el scope es temporal. |
| `licencia_snapshot` | string | Licencia congelada en el momento del otorgamiento. |
| `otorgado_at` | datetime requerido | Momento de otorgamiento. |
| `expira_at` | datetime | Expiración opcional. |
| `revocado_at` | datetime | Momento de revocación. |
| `motivo_revocacion` | text | Razón de revocación. |
| `condiciones_comerciales_json` | json | Condiciones comerciales adjuntas. |

La relación con matrícula es `manyToOne` desde concesión hacia matrícula, mientras que matrícula expone `oneToMany` hacia concesiones. Esto permite múltiples concesiones por matrícula, pero cada concesión apunta a una sola matrícula.

**Fuentes de sección**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Modelo matricula

`matricula` también es un `collectionType` sin draft-and-publish. Representa la inscripción de un estudiante a un programa o edición. Sus estados relevantes son `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada` y `en_revision`.

Los campos más importantes para este documento son:

| Campo | Tipo | Rol |
|---|---|---|
| `codigo` | string único | Identificador legible de matrícula. |
| `estudiante` | manyToOne | Estudiante inscrito. |
| `programa` | manyToOne | Programa asociado. |
| `edicion` | manyToOne | Edición asociada. |
| `estado` | enumeración | Estado de la inscripción. |
| `origen_activacion` | enumeración | Origen de activación. |
| `referencia_externa` | string | Referencia externa. |
| `progreso_pct` | integer | Progreso entre 0 y 100. |
| `asistencia_confirmada_at` | datetime | Confirmación de asistencia. |
| `completada_at` | datetime | Fecha de finalización. |
| `qr_token` | string único | Token opcional. |
| `metadata` | json | Metadatos adicionales. |
| `progresos` | oneToMany | Progresos de lección. |
| `entregas` | oneToMany | Entregas prácticas. |
| `certificado` | oneToOne | Certificado asociado. |
| `concesiones` | oneToMany | Concesiones derivadas. |

**Fuentes de sección**
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

### Función de ACL de descarga

La función `canAccessResource` recibe un objeto con `requiereMatricula` y `matriculaEstado`. Si el recurso no requiere matrícula, devuelve verdadero. Si requiere matrícula, solo autoriza cuando el estado es `activa` o `completada`.

Esta función es el punto mínimo de control de acceso para descargas protegidas. No consulta la base de datos directamente; consume un estado ya resuelto por el endpoint que lo llama.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

## Vista general de la arquitectura

El flujo principal conecta un evento externo con tres resultados posibles:

1. Resolución de identidad del estudiante mediante `subject_key`.
2. Creación o reutilización de matrícula como origen transitorio.
3. Creación o actualización de concesión como identidad persistente.

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant Ruta as "/concesiones-acceso/procesar-evento"
participant Controlador as "Controller concesion-acceso"
participant BD as "PostgreSQL"
participant ACL as "downloads-acl.mjs"
Cliente->>Ruta : POST evento
Ruta->>Controlador : procesarEvento()
Controlador->>BD : Buscar estudiante por identificador
BD-->>Controlador : Estudiante o null
Controlador->>BD : Resolver recurso, programa y edición
BD-->>Controlador : Documentos válidos
Controlador->>BD : Calcular origin_dedup_key
BD-->>Controlador : Concesión existente o null
alt Activación
Controlador->>BD : Upsert matrícula
Controlador->>BD : Crear o actualizar concesión
else Revocación o expiración
Controlador->>BD : Actualizar estado a revocado o expirado
end
Controlador-->>Cliente : Resultado con grantCodigo y estado
ACL->>ACL : canAccessResource({ requiereMatricula, matriculaEstado })
ACL-->>Cliente : Autorizado o denegado
```

**Fuentes de diagrama**
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [concesion-acceso.ts:81-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L800)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Análisis detallado de componentes

### Cardinalidad N:1 respecto a matrícula, programa y edición

La relación entre concesión y matrícula es `manyToOne` desde concesión hacia matrícula. Desde la perspectiva de concesión, cada registro puede apuntar a una sola matrícula. Desde la perspectiva de matrícula, hay una relación `oneToMany` hacia concesiones.

Esto significa que:

- Una matrícula puede generar varias concesiones.
- Una concesión pertenece a una sola matrícula.
- La relación con programa y edición también es `manyToOne` desde concesión.
- La relación con estudiante, recurso, oferta y versión inicial también es `manyToOne`.

Por tanto, la cardinalidad correcta es:

| Entidad | Relación | Cardinalidad |
|---|---|---|
| concesion-acceso → matricula | manyToOne | Opcional N:1 |
| concesion-acceso → programa | manyToOne | Opcional N:1 |
| concesion-acceso → edicion | manyToOne | Opcional N:1 |
| matricula → concesiones | oneToMany | Uno a varios |

```mermaid
erDiagram
MATRICULA {
string codigo PK
string estado
string qr_token
datetime completada_at
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string origin_dedup_key UK
string estado
string version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
}
ESTUDIANTE {
string email
string subject_key
}
RECURSO_CONOCIMIENTO {
string slug
string tipo_recurso
}
PROGRAMA {
string slug
string titulo
}
EDICION_COHORTE {
string codigo
string estado
}
MATRICULA ||--o{ CONCESION_ACCESO : "origen transitorio"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "identidad estable"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "recurso concedido"
PROGRAMA ||--o{ CONCESION_ACCESO : "programa opcional"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "edición opcional"
```

**Fuentes de diagrama**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

### Matricula como origen transitorio y concesion-acceso como identidad persistente

El controlador de concesiones trata la matrícula como un artefacto transitorio que puede existir antes, durante o después de la concesión. Cuando se activa una concesión:

1. Se resuelve el estudiante por `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` o email.
2. Se valida que el estudiante tenga `subject_key`.
3. Se resuelve recurso, programa y edición.
4. Se calcula `origin_dedup_key`.
5. Si existe una concesión duplicada, se reutiliza o ignora según estado.
6. Si existe matrícula, se reutiliza o se actualiza a `activa`.
7. Si no existe matrícula, se crea con estado `activa`.
8. Se crea o actualiza la concesión con estado `activo`.

La concesión, en cambio, es la identidad persistente porque contiene:

- `subject_key`.
- `origin_dedup_key`.
- `version_inicial`.
- `version_scope`.
- `licencia_snapshot`.
- `otorgado_at`.
- `expira_at`.
- `condiciones_comerciales_json`.

Esto hace que la concesión sea auditable, reproducible y resistente a cambios posteriores del recurso o de la oferta.

```mermaid
flowchart TD
Inicio(["Inicio del evento"]) --> Identidad["Resolver estudiante por identificador externo"]
Identidad --> TieneSubjectKey{"¿Estudiante tiene subject_key?"}
TieneSubjectKey --> |No| Revisar["Crear evento en revisión"]
TieneSubjectKey --> |Si| Recursos["Resolver recurso, programa y edición"]
Recursos --> Dedup["Calcular origin_dedup_key"]
Dedup --> ExisteConcesion{"¿Existe concesión por dedup_key?"}
ExisteConcesion --> |Sí| EstadoExistente{"¿Estado revocado?"}
EstadoExistente --> |Sí| IgnorarFueraDeOrden["Ignorar activación fuera de orden"]
EstadoExistente --> |No| Reutilizar["Reutilizar concesión existente"]
ExisteConcesion --> |No| UpsertMatricula["Upsert matrícula"]
UpsertMatricula --> CrearConcesion["Crear concesión activa"]
Reutilizar --> ActualizarConcesion["Actualizar concesión pendiente o incompleta"]
CrearConcesion --> Fin(["Resultado con grantCodigo"])
ActualizarConcesion --> Fin
IgnorarFueraDeOrden --> Fin
Revisar --> Fin
```

**Fuentes de diagrama**
- [concesion-acceso.ts:182-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L637)

**Fuentes de sección**
- [concesion-acceso.ts:182-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L637)

### Lifecycles de concesión

El ciclo de vida de una concesión incluye los siguientes estados:

| Estado | Significado | Comportamiento relevante |
|---|---|---|
| `pendiente` | Concesión creada pero aún no activa. | Puede actualizarse a `activo` al completar metadatos. |
| `activo` | Derecho vigente. | Puede caducar por tiempo o ser revocado. |
| `expirado` | Tiempo de validez superado. | Ya no autoriza acceso nuevo. |
| `suspendido` | Suspensión administrativa. | Estado disponible en el schema. |
| `revocado` | Acceso anulado. | Bloquea reactivación silenciosa. |

La función interna `isGrantActive` considera activa solo una concesión cuyo estado es `activo` y cuya `expira_at` es posterior al momento actual. Si no hay `expira_at`, la concesión se considera válida indefinidamente mientras esté activa.

Las revocaciones y expiraciones se aplican por:

- `grant.revoked` o `enrollment.refunded` o `enrollment.cancelled`.
- `grant.expired`.
- Referencia externa.
- Origen `suscripcion_iwagranja`.

Cuando no se encuentra una concesión existente durante una revocación, el controlador crea un registro tombstone con estado `revocado` para prevenir eventos tardíos fuera de orden.

```mermaid
stateDiagram-v2
[*] --> Pendiente
Pendiente --> Activo : "procesarEvento activación"
Activo --> Expirado : "grant.expired"
Activo --> Revocado : "grant.revoked o refund/cancel"
Activo --> Suspendido : "suspensión administrativa"
Expirado --> Revocado : "revocación posterior"
Revocado --> [*] : "tombstone permanente"
```

**Fuentes de diagrama**
- [concesion-acceso.ts:74-79](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L74-L79)
- [concesion-acceso.ts:670-761](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L761)
- [schema.json:75-79](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L79)

**Fuentes de sección**
- [concesion-acceso.ts:74-79](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L74-L79)
- [concesion-acceso.ts:670-761](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L761)

### Custom routes de matrícula

La ruta `/matriculas/activar-desde-evento` expone el método `activarDesdeEvento`. Este endpoint:

1. Valida `eventId`, `eventType` y `cliente.email`.
2. Normaliza `origenActivacion`.
3. Busca un programa publicado por `documentId` o `slug`.
4. Busca una edición opcional por `documentId` o `codigo`.
5. Resuelve o crea estudiante por email.
6. Busca matrícula existente por estudiante, programa y edición.
7. Aplica transición según tipo de evento:
   - `enrollment.refunded` o `enrollment.cancelled`: cambia a `en_revision` si hay certificado, o `revocada` si no.
   - `enrollment.paid`: crea matrícula activa o actualiza a activa.
8. Registra el evento en `evento-inbox`.

Este endpoint no crea concesiones directamente; delega esa responsabilidad al controlador de concesiones. Es un punto de activación de matrícula orientado a programas.

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant Ruta as "/matriculas/activar-desde-evento"
participant Controlador as "Controller matricula"
participant BD as "PostgreSQL"
Cliente->>Ruta : POST activarDesdeEvento
Ruta->>Controlador : activarDesdeEvento()
Controlador->>BD : Buscar programa publicado
BD-->>Controlador : Programa o null
Controlador->>BD : Buscar o crear estudiante
BD-->>Controlador : Estudiante
Controlador->>BD : Buscar matrícula por estudiante + programa + edición
BD-->>Controlador : Matrícula existente o null
alt Refund o cancel
Controlador->>BD : Actualizar a en_revision o revocada
else Paid
Controlador->>BD : Crear o actualizar matrícula activa
end
Controlador->>BD : Registrar evento en inbox
Controlador-->>Cliente : matriculaCodigo y enrollmentStatus
```

**Fuentes de diagrama**
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)
- [matricula.ts:32-285](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L285)

**Fuentes de sección**
- [matricula.ts:32-285](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L285)

### Validación de estado, expiración y eliminación segura

#### Validación de estado

La validación mínima ocurre en `downloads-acl.mjs`. Solo los estados `activa` y `completada` autorizan acceso cuando `requiereMatricula` es verdadero. Los estados `pendiente_pago`, `revocada` y `expirada` deniegan acceso.

#### Expiración

La expiración se maneja por:

- Campo `expira_at` en concesión.
- Scope `time_boxed`, que calcula `expira_at` a partir de `vigencia_dias` de la oferta.
- Evento `grant.expired`.
- Lógica `isGrantActive`, que compara `expira_at` con el tiempo actual.

#### Eliminación segura

No hay un endpoint de borrado físico explícito en los controladores revisados. En su lugar, el sistema usa estados finales:

- `expirado` para vencimiento.
- `revocado` para revocación.
- Tombstone para revocación sin concesión previa.
- `en_revision` para casos que requieren intervención manual.

Esto evita eliminar registros históricos y mantiene trazabilidad comercial, licencia y condiciones.

```mermaid
flowchart TD
Request["Solicitud de descarga"] --> Requiere{"¿Requiere matrícula?"}
Requiere --> |No| Permitir["Permitir acceso público"]
Requiere --> |Si| Estado{"¿Estado activa o completada?"}
Estado --> |Sí| VerificarConcesion["Verificar concesión activa"]
Estado --> |No| Denegar["Denegar acceso"]
VerificarConcesion --> Expira{"¿Expira_at pasado?"}
Expira --> |Sí| Denegar
Expira --> |No| Permitir
```

**Fuentes de diagrama**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [concesion-acceso.ts:74-79](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L74-L79)

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)
- [concesion-acceso.ts:74-79](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L74-L79)

### Ejemplos de creación manual y automática

#### Creación automática

La creación automática ocurre cuando un cliente externo envía un evento a `/concesiones-acceso/procesar-evento`. El controlador:

- Detecta activación, revocación o expiración.
- Resuelve identidad.
- Calcula deduplicación.
- Crea o actualiza matrícula.
- Crea o actualiza concesión.

#### Creación manual

La creación manual puede ocurrir desde operaciones internas o migraciones que invoquen el mismo controlador. El campo `origin_dedup_key` garantiza que incluso una inserción manual no duplique una concesión idéntica.

#### Resolución de accesos duplicados

La deduplicación se basa en `computeOriginDedupKey`, que combina:

- `origenActivacion`.
- `referenciaExterna`.
- `ofertaCodigo`.
- `subjectKey`.
- `recursoId`.

El resultado es un hash SHA-256 almacenado en `origin_dedup_key`, que es único. Si ya existe una concesión con esa clave, el controlador reutiliza o ignora según estado.

#### Resolución de accesos caducados

Una concesión caducada no es activa según `isGrantActive`. Si un evento de activación llega después de la expiración, el comportamiento depende del estado:

- Si la concesión está `revocada`, la activación se ignora como fuera de orden.
- Si está `expirado`, el controlador puede actualizarla según las reglas de actualización de concesión pendiente o incompleta.
- Si no existe, se crea una nueva concesión activa.

**Fuentes de sección**
- [concesion-acceso.ts:32-47](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L32-L47)
- [concesion-acceso.ts:492-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L505)
- [concesion-acceso.ts:507-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L637)
- [concesion-acceso.ts:670-761](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L761)

## Análisis de dependencias

Las dependencias principales son:

- `downloads-acl.mjs` depende únicamente de sus parámetros.
- El controlador de concesiones depende de Strapi, eventos de inbox, estudiante, recurso, oferta, versión, programa, edición y matrícula.
- El controlador de matrícula depende de Strapi, evento de inbox, estudiante, programa, edición y matrícula.
- Las rutas personalizadas dependen de los controladores correspondientes.

```mermaid
graph LR
DownloadsACL["downloads-acl.mjs"] --> Estado["Estado de matrícula"]
RutaConcesion["custom-concesion-acceso.ts"] --> ControladorConcesion["concesion-acceso.ts"]
RutaMatricula["custom-matricula.ts"] --> ControladorMatricula["matricula.ts"]
ControladorConcesion --> SchemaConcesion["schema concesion-acceso"]
ControladorMatricula --> SchemaMatricula["schema matricula"]
ControladorConcesion --> ControladorMatricula
```

**Fuentes de diagrama**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)
- [concesion-acceso.ts:1-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L1-L800)
- [matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [concesion-acceso.ts:1-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L1-L800)
- [matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)

## Consideraciones de rendimiento

- La deduplicación usa un hash SHA-256 sobre cinco campos normalizados. Esto evita comparaciones costosas y aprovecha la unicidad de `origin_dedup_key`.
- Las consultas usan límites pequeños, como `limit: 1`, `limit: 10`, `limit: 20` o `limit: 500`, lo que reduce riesgo de lecturas masivas innecesarias.
- La verificación de cupo máximo de edición lee hasta 500 concesiones activas por `subject_key`, lo cual es aceptable para cohortes finitas.
- La función `canAccessResource` es O(1) y no realiza llamadas a base de datos.
- Las transacciones de Strapi agrupan operaciones críticas para evitar inconsistencias entre matrícula y concesión.

[No se requieren fuentes porque esta sección ofrece orientación general basada en patrones observados en los archivos analizados.]

## Guía de resolución de problemas

### Problema: acceso denegado aunque el estudiante parece inscrito

Causa probable: la matrícula no está en estado `activa` ni `completada`.

Solución:

1. Verificar `matricula.estado`.
2. Verificar si `requiereMatricula` es verdadero.
3. Confirmar que `downloads-acl.mjs` recibe el estado correcto.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### Problema: concesión duplicada

Causa probable: el mismo `origin_dedup_key` fue enviado dos veces.

Solución:

1. Buscar concesión por `origin_dedup_key`.
2. Si existe y está `revocada`, ignorar activación.
3. Si existe y está `pendiente`, actualizar a `activo`.
4. Si existe y está `activo`, mantenerlo.

**Fuentes de sección**
- [concesion-acceso.ts:492-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L505)
- [concesion-acceso.ts:507-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L637)

### Problema: evento fuera de orden

Causa probable: llegó una activación después de una revocación.

Solución:

1. Marcar como `outOfOrderIgnored`.
2. Conservar registro tombstone.
3. No restaurar acceso automáticamente.

**Fuentes de sección**
- [concesion-acceso.ts:507-517](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L517)
- [concesion-acceso.ts:701-733](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L701-L733)

### Problema: estudiante sin subject_key

Causa probable: el estudiante fue creado sin asignar `subject_key`.

Solución:

1. Asignar `subject_key` antes de procesar concesiones.
2. Fallar con error claro si falta.

**Fuentes de sección**
- [concesion-acceso.ts:270-273](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L270-L273)

### Problema: programa no encontrado

Causa probable: `programaSlug` o `programaDocumentId` no coinciden con un programa publicado.

Solución:

1. Registrar evento en `evento-inbox` con motivo `programa_no_encontrado`.
2. Devolver `reviewRequired`.

**Fuentes de sección**
- [matricula.ts:100-126](file://strapi/src/api/matricula/controllers/matricula.ts#L100-L126)

## Conclusión

El modelo de concesión de acceso separa claramente dos nociones:

- **Matrícula**: origen transitorio de inscripción a programa o edición.
- **Concesión de acceso**: derecho estable vinculado a `subject_key`, con snapshot de versión, licencia, condiciones comerciales y expiración.

La cardinalidad N:1 desde concesión hacia matrícula, programa y edición permite múltiples concesiones por matrícula, pero mantiene una referencia única por concesión. La función `canAccessResource` aplica una regla mínima que solo autoriza matrículas activas o completadas. La deduplicación por `origin_dedup_key` previene duplicados. La expiración y revocación preservan historial mediante estados y tombstones en lugar de borrado físico.

## Apéndices

### Resumen de campos críticos

| Concepto | Campo | Uso |
|---|---|---|
| Identidad estable | `subject_key` | Vincula concesión al sujeto sin depender de matrícula. |
| Identidad transitoria | `matricula` | Origen de inscripción; opcional. |
| Alcance de versión | `version_scope` | Define si la concesión cubre versión fija, actualizaciones menores, todas o período temporal. |
| Límite temporal | `expira_at` | Fecha de expiración. |
| Estado | `estado` | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado`. |
| Deduplicación | `origin_dedup_key` | Clave única derivada de origen, referencia, oferta, sujeto y recurso. |
| ACL mínima | `matriculaEstado` | Solo `activa` o `completada` autorizan cuando `requiereMatricula` es verdadero. |

[No se requieren fuentes porque esta tabla resume información ya analizada en secciones anteriores.]