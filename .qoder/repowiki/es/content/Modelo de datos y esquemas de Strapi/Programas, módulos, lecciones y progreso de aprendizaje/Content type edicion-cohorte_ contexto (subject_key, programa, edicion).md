# Content type edicion-cohorte: contexto (subject_key, programa, edicion)

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [lifecycles.ts](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts)
- [controllers/edicion-cohorte.ts](file://strapi/src/api/edicion-cohorte/controllers/edicion-cohorte.ts)
- [services/edicion-cohorte.ts](file://strapi/src/api/edicion-cohorte/services/edicion-cohorte.ts)
- [routes/edicion-cohorte.ts](file://strapi/src/api/edicion-cohorte/routes/edicion-cohorte.ts)
- [ediciones.ts](file://src/pages/api/operacion/cursos/ediciones.ts)
- [asistente-cohorte.ts](file://src/pages/api/operacion/asistente-cohorte.ts)
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
- [matricula schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [concesion-acceso schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [progreso-leccion schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [estudiante schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

El content-type `edicion-cohorte` define el contexto operativo `(subject_key, programa, edicion)` que agrina matrículas, asistencia, cohortes y acceso temporal a un programa. Cada edición o cohorte representa una ventana temporal con fechas, cupos, instructores, ubicación o enlace, estado y notas logísticas, y se vincula al recurso o programa formativo correspondiente.

En este sistema existen dos planos de ejecución separados:

- El BFF Astro 7 en SSR sirve el portal y expone endpoints operativos y del aula.
- Strapi 5 sobre PostgreSQL gestiona los content-types, relaciones y ciclos de publicación.

La documentación no debe presentar ambos como una sola aplicación; deben entenderse como capas complementarias bajo nginx.

El contenido privado, como evidencias y recursos protegidos, vive fuera de las carpetas públicas y solo se expone mediante endpoints del BFF con control de acceso. No existen URLs públicas directas a ese contenido.

## Estructura del proyecto

La implementación relevante para `edicion-cohorte` se divide entre Strapi y el BFF:

| Capa | Responsable | Archivos clave |
|---|---|---|
| Modelo de datos | Strapi | `strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json` |
| Ciclo de caché | Strapi | `strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts` |
| Controlador y servicio base | Strapi | `controllers/edicion-cohorte.ts`, `services/edicion-cohorte.ts` |
| Rutas base | Strapi | `routes/edicion-cohorte.ts` |
| Gestión operativa de ediciones | BFF Astro | `src/pages/api/operacion/cursos/ediciones.ts` |
| Diagnóstico pedagógico por cohorte | BFF Astro | `src/pages/api/operacion/asistente-cohorte.ts` |
| Tutor pedagógico del aula | BFF Astro | `src/pages/api/aula/asistente.ts` |
| Check-in y asistencia | BFF Astro | `src/pages/api/operacion/asistencia/checkin.ts` |
| Relación con matrícula | Strapi | `strapi/src/api/matricula/content-types/matricula/schema.json` |
| Relación con concesión de acceso | Strapi | `strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json` |
| Relación con progreso de lección | Strapi | `strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json` |
| Identidad del estudiante | Strapi | `strapi/src/api/estudiante/content-types/estudiante/schema.json` |

```mermaid
graph TB
Operador["Operador"] --> EdicionesAPI["Endpoint operativo de ediciones"]
Operador --> CheckinAPI["Endpoint operativo de check-in"]
Operador --> AsistenteCohorteAPI["Endpoint diagnóstico de cohorte"]
Estudiante["Estudiante"] --> AulaAsistenteAPI["Endpoint tutor del aula"]
EdicionesAPI --> StrapiEdicion["Strapi: edicion-cohorte"]
CheckinAPI --> StrapiMatricula["Strapi: matricula"]
CheckinAPI --> StrapiConcesion["Strapi: concesion-acceso"]
AsistenteCohorteAPI --> StrapiEntregas["Strapi: entregas-practicas"]
AsistenteCohorteAPI --> StrapiRecursos["Strapi: recursos-conocimiento"]
AulaAsistenteAPI --> Biblioteca["Biblioteca personal"]
Biblioteca --> Concesiones["Concesiones vigentes"]
StrapiEdicion --> Relaciones["Relaciones con programa, recurso, ofertas, matriculas, concesiones"]
```

**Fuentes del diagrama**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin.ts:125-319](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L319)
- [asistente-cohorte.ts:11-94](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L94)
- [asistente.ts:23-134](file://src/pages/api/aula/asistente.ts#L23-L134)

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)

## Componentes principales

### Content-type edicion-cohorte

El content-type es una colección con publicación diferida. Sus atributos más relevantes son:

| Campo | Tipo | Reglas observadas |
|---|---|---|
| `codigo` | string | Obligatorio. Se valida unicidad operativa antes de crear o actualizar. |
| `titulo` | string | Opcional. |
| `programa` | relación manyToOne | Apunta a `api::programa.programa`. |
| `recurso` | relación manyToOne | Apunta a `api::recurso-conocimiento.recurso-conocimiento`. |
| `fecha_inicio` | datetime | Ventana temporal de la cohorte. |
| `fecha_fin` | datetime | Ventana temporal de la cohorte. |
| `horario_texto` | string | Información horaria legible. |
| `ubicacion_o_url` | string | Sede presencial o enlace virtual. |
| `cupo_maximo` | integer | Mínimo uno. |
| `instructor_nombre` | string | Responsable pedagógico o logístico. |
| `reservas_aliado_id` | string | Referencia externa al sistema de reservas. |
| `reservas_recurso_slug` | string | Slug usado para disponibilidad en reservas. |
| `estado` | enumeración | Valores: `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada`. Valor por defecto: `abierta`. |
| `tipo_evento` | enumeración | Valores: `taller`, `cohorte`, `evento`, `jornada`, `actividad`. Valor por defecto: `cohorte`. |
| `modalidad` | enumeración | Valores: `presencial`, `virtual`, `hibrido`. Valor por defecto: `presencial`. |
| `requiere_qr` | boolean | Indica si se requiere código QR para asistencia. |
| `agenda_sesiones_json` | json | Estructura libre de sesiones. |
| `config_disponibilidad_json` | json | Configuración libre de disponibilidad. |
| `notas_logistica` | text | Notas internas u operativas. |
| `sincronizado_reservas_at` | datetime | Marca de sincronización con reservas. |
| `ofertas` | relación oneToMany | Relaciones comerciales vinculadas. |
| `matriculas` | relación oneToMany | Matrículas asociadas a la edición. |
| `concesiones` | relación oneToMany | Derechos de acceso asociados a la edición. |

Las relaciones con `matriculas` y `concesiones` son fundamentales: una misma edición puede tener muchas matrículas y muchas concesiones, pero cada matrícula y cada concesión apuntan a una única edición.

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

### Ciclo de invalidación de caché

Los hooks `afterCreate`, `afterUpdate` y `afterDelete` notifican invalidación de caché para `edicion-cohorte`. Esto mantiene coherencia entre Strapi y las capas que consumen ediciones publicadas.

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts#L1-L8)

### Controlador, servicio y ruta base

El controlador, servicio y ruta se generan automáticamente desde la fábrica de Strapi. Esto significa que las operaciones CRUD estándar están disponibles por defecto, mientras que la lógica específica reside en el endpoint operativo del BFF.

**Fuentes de sección**
- [controllers/edicion-cohorte.ts:1-4](file://strapi/src/api/edicion-cohorte/controllers/edicion-cohorte.ts#L1-L4)
- [services/edicion-cohorte.ts:1-4](file://strapi/src/api/edicion-cohorte/services/edicion-cohorte.ts#L1-L4)
- [routes/edicion-cohorte.ts:1-4](file://strapi/src/api/edicion-cohorte/routes/edicion-cohorte.ts#L1-L4)

## Vista general de la arquitectura

El flujo central conecta tres capas:

1. **Operación**: el endpoint `ediciones.ts` valida, crea, actualiza, sincroniza o elimina ediciones.
2. **Modelo**: Strapi persiste `edicion-cohorte` y sus relaciones con `programa`, `recurso`, `ofertas`, `matriculas` y `concesiones`.
3. **Consumo**: `checkin.ts` usa la edición para listar asistentes; `asistente-cohorte.ts` diagnostica cohortes; `asistente.ts` guía al estudiante dentro del aula.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant EdicionesAPI as "Endpoint operativo de ediciones"
participant Validador as "Validador de payload"
participant Strapi as "Strapi : edicion-cohorte"
participant Reservas as "Servicio de reservas"
Operador->>EdicionesAPI : "POST con action create"
EdicionesAPI->>Validador : "validateAndBuildEdicionPayload"
Validador-->>EdicionesAPI : "payload validado o error"
EdicionesAPI->>Strapi : "crear edición publicada"
EdicionesAPI->>Reservas : "sincronizar recurso y disponibilidad"
Reservas-->>EdicionesAPI : "resultado de sincronización"
EdicionesAPI-->>Operador : "edición creada y resultado opcional"
```

**Fuentes del diagrama**
- [ediciones.ts:70-108](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L108)
- [ediciones.ts:137-168](file://src/pages/api/operacion/cursos/ediciones.ts#L137-L168)

## Análisis detallado por componente

### Contexto (subject_key, programa, edicion)

El contexto operativo se construye así:

- `subject_key` identifica al participante o actor en el sistema de identidad.
- `programa` indica el programa formativo.
- `edicion` indica la ventana temporal, sede, instructor, cupos y estado.

Este contexto aparece explícitamente en:

- La identidad del estudiante mediante `subject_key`.
- Las concesiones de acceso mediante `subject_key`, `recurso`, `matricula` y `edicion`.
- Las matrículas mediante `programa` y `edicion`.
- El check-in mediante `edicion.codigo`, `matricula.codigo` o `qr_token`.
- El diagnóstico de cohorte mediante `programaSlug` y `recursoSlug`.

```mermaid
erDiagram
ESTUDIANTE {
string nombre
string subject_key
string email
}
PROGRAMA {
string slug
string titulo
}
RECURSO_CONOCIMIENTO {
string slug
string titulo
}
EDICION_COHORTE {
string codigo
datetime fecha_inicio
datetime fecha_fin
string estado
string tipo_evento
string modalidad
integer cupo_maximo
}
MATRICULA {
string codigo
string estado
datetime asistencia_confirmada_at
integer progreso_pct
}
CONCESION_ACCESO {
string codigo
string subject_key
string estado
datetime otorgado_at
datetime expira_at
}
PROGRESO_LECCION {
string estado
integer puntaje_quiz
integer tiempo_segundos
}
ESTUDIANTE ||--o{ MATRICULA : "inscribe"
PROGRAMA ||--o{ MATRICULA : "recibe"
EDICION_COHORTE ||--o{ MATRICULA : "agrupa"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "obtiene"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "autoriza"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "acota temporalmente"
MATRICULA ||--o{ PROGRESO_LECCION : "registra avance"
```

**Fuentes del diagrama**
- [estudiante schema.json:1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)
- [matricula schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [concesion-acceso schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [progreso-leccion schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

#### Ejemplos de payloads

A continuación se describen los payloads esperados sin reproducir código fuente.

##### Creación

El campo `action` debe ser `create`. El payload incluye:

- `programaDocumentId`: identificador del programa.
- `codigo`: código único de la edición.
- Campos mínimos de la edición: título, fechas, modalidad, cupo y referencia al programa o recurso.
- `syncReservas`: opcional, activa la sincronización con el servicio de reservas.

Si ya existe otra edición con el mismo `codigo`, la operación devuelve conflicto.

##### Actualización

El campo `action` debe ser `update`. El payload incluye:

- `edicionDocumentId`: identificador de la edición existente.
- Campos editables de la edición.
- `syncReservas`: opcional, activa la sincronización con el servicio de reservas.

Si el nuevo `codigo` pertenece a otra edición, la operación devuelve conflicto.

##### Sincronización

El campo `action` debe ser `sync`. El payload incluye:

- `programaDocumentId`: obligatorio.
- `edicionDocumentId`: opcional, permite sincronizar una edición concreta.

La respuesta incluye resultado de sincronización, `recursoSlug`, `slotsDisponibles` y `cuposTotales`.

##### Eliminación

El campo `action` debe ser `delete`. El payload incluye:

- `edicionDocumentId`: obligatorio.

La respuesta confirma el identificador eliminado.

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)

### Gestión de cohortes en `ediciones.ts`

El endpoint operativo implementa cuatro acciones:

| Acción | Requisito principal | Comportamiento |
|---|---|---|
| `create` | `programaDocumentId` y `codigo` | Valida payload, verifica unicidad, publica la edición y opcionalmente sincroniza con reservas. |
| `update` | `edicionDocumentId` | Valida payload, verifica que el `codigo` no pertenezca a otra edición, publica cambios y opcionalmente sincroniza con reservas. |
| `sync` | `programaDocumentId` | Carga el programa, carga la edición si se indica, sincroniza con reservas y consulta disponibilidad en vivo. |
| `delete` | `edicionDocumentId` | Elimina la edición. |

La verificación de unicidad busca tanto la versión publicada como la borrador. Esto evita colisiones entre estados de publicación.

La sincronización con reservas depende de `RESERVAS_API_URL` y de funciones externas de sincronización y disponibilidad. Si el servicio de reservas no responde, la operación no falla necesariamente; se retorna disponibilidad cero.

**Fuentes de sección**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)

### Consumo por `asistente-cohorte.ts`

El endpoint `asistente-cohorte.ts` no modifica ediciones. Su propósito es guiar al operador durante la cohorte mediante diagnóstico pedagógico.

El flujo es:

1. Autenticar al operador.
2. Leer `programaSlug`, `recursoSlug` y `query`.
3. Obtener entregas prácticas y recursos conocidos.
4. Filtrar por marca autorizada y slugs opcionales.
5. Calcular diagnósticos agrupados por cohorte.
6. Buscar fragmentos autorizados en Qdrant.
7. Construir respuesta pedagógica aumentada.

```mermaid
flowchart TD
Inicio["Entrada POST"] --> Autenticar["Autenticar operador"]
Autenticar --> LeerBody["Leer cuerpo JSON"]
LeerBody --> ConsultarDatos["Consultar entregas y recursos"]
ConsultarDatos --> FiltrarMarca["Filtrar por marca autorizada"]
FiltrarMarca --> FiltrarSlugs["Filtrar por programa y recurso"]
FiltrarSlugs --> Diagnosticar["Calcular diagnóstico de cohorte"]
Diagnosticar --> BuscarChunks{"Consulta válida y recursos autorizados?"}
BuscarChunks --> |No| RespuestaBase["Respuesta sin copiloto"]
BuscarChunks --> |Sí| BuscarQdrant["Buscar fragmentos autorizados"]
BuscarQdrant --> ConstruirCopiloto["Construir respuesta pedagógica"]
ConstruirCopiloto --> RespuestaFinal["Respuesta con copiloto y diagnósticos"]
RespuestaBase --> RespuestaFinal
```

**Fuentes del diagrama**
- [asistente-cohorte.ts:11-94](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L94)

**Fuentes de sección**
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)

### Tutor pedagógico en `aula/asistente.ts`

El endpoint del aula está orientado al estudiante, no al operador. Requiere sesión de portal, valida longitud mínima de la consulta, restringe modos permitidos y respeta concesiones vigentes.

El flujo es:

1. Validar sesión de portal.
2. Validar cuerpo JSON y longitud mínima de la consulta.
3. Validar modo permitido.
4. Cargar biblioteca personal por identidad.
5. Resolver slugs autorizados.
6. Buscar fragmentos autorizados en Qdrant.
7. Emitir evento de aprendizaje cuando hay identidad válida.
8. Retornar respuesta pedagógica con telemetría disponible.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant AulaAPI as "Endpoint tutor del aula"
participant Biblioteca as "Biblioteca personal"
participant Qdrant as "Index autorizado"
participant XAPI as "Evento de aprendizaje"
Estudiante->>AulaAPI : "POST con query y modo"
AulaAPI->>AulaAPI : "validar sesión y modo"
AulaAPI->>Biblioteca : "cargar biblioteca por identidad"
Biblioteca-->>AulaAPI : "slugs autorizados"
AulaAPI->>Qdrant : "buscar fragmentos autorizados"
Qdrant-->>AulaAPI : "hits o bloqueo por concesión"
AulaAPI->>XAPI : "emitir evento diagnosed"
AulaAPI-->>Estudiante : "respuesta pedagógica"
```

**Fuentes del diagrama**
- [asistente.ts:23-134](file://src/pages/api/aula/asistente.ts#L23-L134)

**Fuentes de sección**
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

### Check-in y propagación a matrículas y concesiones

El endpoint `checkin.ts` es el punto donde la cohorte se vuelve observable en el mundo real. Soporta dos vías:

- **Por matrícula**: busca por `qr_token` o `codigo`.
- **Por concesión de acceso**: busca por `qr_token` o `codigo`.

El GET lista ediciones, asistentes consolidados desde concesiones activas y matrículas activas o completadas, y calcula resumen de asistencia.

El POST registra asistencia confirmada, envía notificación, emite evento de aprendizaje y propaga el timestamp a la concesión o matrícula según corresponda.

```mermaid
flowchart TD
Entrada["GET o POST"] --> VerificarAdmin["Verificar sesión administrativa"]
VerificarAdmin --> Metodo{"Método"}
Metodo --> |GET| ListarEdiciones["Listar ediciones publicadas"]
ListarEdiciones --> Seleccionar{"¿edicionCodigo presente?"}
Seleccionar --> |No| DevolverLista["Devolver lista vacía de asistentes"]
Seleccionar --> |Sí| Consolidar["Consolidar concesiones activas y matrículas válidas"]
Consolidar --> Resumen["Calcular total, asistidos y pendientes"]
Resumen --> DevolverAsistentes["Devolver asistentes y resumen"]
Metodo --> |POST| BuscarRegistro["Buscar por qrToken o codigo"]
BuscarRegistro --> Origen{"¿Origen matrícula o concesión?"}
Origen --> |Matrícula| ValidarEstado["Validar estado de matrícula"]
Origen --> |Concesión| ValidarConcesion["Validar estado activo"]
ValidarEstado --> RegistrarAsistencia["Registrar asistencia confirmada"]
ValidarConcesion --> RegistrarAsistencia
RegistrarAsistencia --> Notificar["Enviar notificación de asistencia"]
Notificar --> EmitirEvento["Emitir evento de aprendizaje"]
EmitirEvento --> Propagar["Propagar timestamp a matrícula o concesión"]
Propagar --> DevolverCheckin["Devolver registro de check-in"]
```

**Fuentes del diagrama**
- [checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin.ts:125-319](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L319)

**Fuentes de sección**
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)

### Ciclo de vida de una cohorte

El ciclo de vida combina el estado de la edición, el estado de las matrículas y el estado de las concesiones.

```mermaid
stateDiagram-v2
[*] --> Abierta
Abierta --> Llena : "cupo alcanzado"
Abierta --> EnCurso : "fecha_inicio"
EnCurso --> Finalizada : "fecha_fin"
EnCurso --> Cancelada : "cancelación operativa"
Llena --> EnCurso : "inicio de cohortes"
Llena --> Cancelada : "cancelación operativa"
Finalizada --> [*]
Cancelada --> [*]
```

El estado de la edición no anula automáticamente las matrículas ni las concesiones. El check-in y la validación de estados dependen de los campos específicos de cada entidad:

- `edicion-cohorte.estado` describe el estado operativo de la cohorte.
- `matricula.estado` describe el estado administrativo de la inscripción.
- `concesion-acceso.estado` describe el derecho vigente de acceso.

**Fuentes del diagrama**
- [schema.json:52-56](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L52-L56)
- [matricula schema.json:37-48](file://strapi/src/api/matricula/content-types/matricula/schema.json#L37-L48)
- [concesion-acceso schema.json:75-79](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L79)

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [matricula schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [concesion-acceso schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Propagación a matrículas, progresos y efectos sobre concesiones

La propagación ocurre en varios niveles:

| Nivel | Efecto |
|---|---|
| Modelo | `edicion-cohorte` tiene relación oneToMany con `matriculas` y `concesiones`. |
| Matrícula | Tiene relación manyToOne con `edicion`, relación oneToMany con `progreso-leccion`, y campo `progreso_pct`. |
| Progreso | Depende de `matricula` y `leccion`; registra estado, puntaje y tiempo. |
| Concesión | Puede apuntar a `edicion`, `matricula`, `recurso` y `estudiante`; su estado determina acceso efectivo. |
| Check-in | Confirma asistencia en matrícula o concesión, notifica y emite evento de aprendizaje. |

Esto implica que cerrar o cancelar una edición no borra matrículas ni progresos. Lo que cambia es la visibilidad operativa, la disponibilidad de nuevas inscripciones y la interpretación del estado de la cohorte.

**Fuentes de sección**
- [schema.json:83-106](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L83-L106)
- [matricula schema.json:31-87](file://strapi/src/api/matricula/content-types/matricula/schema.json#L31-L87)
- [progreso-leccion schema.json:13-46](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L13-L46)
- [concesion-acceso schema.json:47-68](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L47-L68)

## Análisis de dependencias

Las dependencias más importantes son:

- `ediciones.ts` depende de validación de payload, búsqueda de propietario por `codigo`, carga de programa, creación/actualización/eliminación en Strapi y sincronización con reservas.
- `checkin.ts` depende de sesión administrativa, búsqueda de ediciones, concesiones y matrículas, actualización de asistencia, notificaciones y eventos de aprendizaje.
- `asistente-cohorte.ts` depende de autenticación de operador, filtrado por marca, consultas a entregas y recursos, diagnóstico de cohorte y búsqueda autorizada en Qdrant.
- `asistente.ts` depende de sesión de portal, biblioteca personal, slugs autorizados, búsqueda en Qdrant y emisión de evento de aprendizaje.

```mermaid
graph LR
EdicionesAPI["ediciones.ts"] --> StrapiEdicion["Strapi: edicion-cohorte"]
EdicionesAPI --> StrapiPrograma["Strapi: programa"]
EdicionesAPI --> Reservas["Servicio de reservas"]
CheckinAPI["checkin.ts"] --> StrapiEdicion
CheckinAPI --> StrapiMatricula["Strapi: matricula"]
CheckinAPI --> StrapiConcesion["Strapi: concesion-acceso"]
CheckinAPI --> Notificacion["Notificación"]
CheckinAPI --> XAPI["Evento de aprendizaje"]
AsistenteCohorteAPI["asistente-cohorte.ts"] --> StrapiEntregas["Strapi: entregas-practicas"]
AsistenteCohorteAPI --> StrapiRecursos["Strapi: recursos-conocimiento"]
AsistenteCohorteAPI --> Qdrant["Qdrant autorizado"]
AulaAsistenteAPI["aula/asistente.ts"] --> Biblioteca["Biblioteca personal"]
AulaAsistenteAPI --> Qdrant
AulaAsistenteAPI --> XAPI
```

**Fuentes del diagrama**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

**Fuentes de sección**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

## Consideraciones de rendimiento

- La búsqueda de disponibilidad en reservas tiene un timeout corto y valores por defecto seguros ante fallos externos.
- Las consultas a Strapi usan paginación limitada para evitar cargas masivas innecesarias.
- Los hooks de ciclo de vida notifican invalidación de caché tras cambios en ediciones.
- El diagnóstico de cohorte limita resultados y filtra por marca autorizada antes de consultar índices vectoriales.
- El tutor del aula valida modos permitidos y bloquea consultas sin concesiones vigentes.

Estas decisiones reducen latencia, evitan errores en cascada y mantienen el consumo de servicios externos bajo control.

## Guía de resolución de problemas

| Síntoma | Posible causa | Acción recomendada |
|---|---|---|
| Error `Unauthorized` en operaciones operativas | Falta o invalidez de sesión administrativa | Revisar cookie de sesión y permisos de operador. |
| Conflicto por código duplicado | Ya existe otra edición con el mismo `codigo` | Usar un código único o actualizar la edición existente. |
| Programa no encontrado | `programaDocumentId` inválido o no publicado | Verificar identificador y estado de publicación del programa. |
| Edición no encontrada | `edicionDocumentId` inválido o no publicado | Verificar identificador y estado de publicación de la edición. |
| Check-in no encuentra matrícula | Código o QR incorrecto | Confirmar origen: matrícula o concesión. |
| Check-in rechazado por estado | Matrícula revocada, expirada o pendiente de pago | Corregir estado administrativo antes de registrar asistencia. |
| Concesión rechazada | Estado distinto de `activo` | Activar o renovar la concesión antes del check-in. |
| Consulta del aula bloqueada | Sin concesiones vigentes | Verificar AccessGrant activo para el recurso solicitado. |
| Disponibilidad cero | Servicio de reservas no responde o sin slots activos | Revisar `RESERVAS_API_URL`, recurso slug y disponibilidad futura. |

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [checkin.ts:15-319](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L319)
- [asistente.ts:23-134](file://src/pages/api/aula/asistente.ts#L23-L134)

## Conclusión

El content-type `edicion-cohorte` es el eje temporal y operativo del modelo formativo. Define ventanas, cupos, instructores, modalidades y estados, y agrina matrículas, concesiones y asistencia. Su integración con `matricula`, `concesion-acceso`, `progreso-leccion`, `estudiante`, `asistencia/checkin.ts` y `aula/asistente.ts` permite pasar de la planificación editorial a la experiencia real del estudiante.

Las reglas más importantes son:

- Unicidad operativa por `codigo`.
- Contexto triple `(subject_key, programa, edicion)`.
- Separación clara entre estado de edición, estado de matrícula y estado de concesión.
- Propagación selectiva de asistencia y progreso.
- Consumo diferenciado entre operación, diagnóstico de cohorte y tutor del aula.

## Apéndices

### Tabla resumen de campos clave

| Entidad | Campo clave | Tipo | Observación |
|---|---|---|---|
| `edicion-cohorte` | `codigo` | string | Obligatorio y único por operación. |
| `edicion-cohorte` | `programa` | relación | Programa formativo asociado. |
| `edicion-cohorte` | `recurso` | relación | Recurso de conocimiento asociado. |
| `edicion-cohorte` | `fecha_inicio` | datetime | Inicio de la cohorte. |
| `edicion-cohorte` | `fecha_fin` | datetime | Fin de la cohorte. |
| `edicion-cohorte` | `estado` | enumeración | `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada`. |
| `matricula` | `codigo` | string | Obligatorio y único. |
| `matricula` | `edicion` | relación | Cohorte asignada. |
| `matricula` | `estado` | enumeración | `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision`. |
| `matricula` | `progreso_pct` | integer | Porcentaje entre cero y cien. |
| `concesion-acceso` | `codigo` | string | Obligatorio y único. |
| `concesion-acceso` | `subject_key` | string | Obligatorio. |
| `concesion-acceso` | `edicion` | relación | Cohorte temporal asociada. |
| `concesion-acceso` | `estado` | enumeración | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado`. |
| `progreso-leccion` | `matricula` | relación | Dependencia directa de matrícula. |
| `progreso-leccion` | `estado` | enumeración | `no_iniciada`, `en_progreso`, `completada`. |
| `estudiante` | `subject_key` | string | Identificador único del participante. |

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [matricula schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [concesion-acceso schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [progreso-leccion schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [estudiante schema.json:1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)