# Ediciones y cohortes

<cite>
**Archivos referenciados en este documento**
- [ediciones.ts](file://src/pages/api/operacion/cursos/ediciones.ts)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [lifecycles.ts (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts)
- [schema.json (matricula)](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json (progreso-leccion)](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del endpoint de ediciones](#análisis-detallado-del-endpoint-de-ediciones)
6. [Relación entre edición, cohorte, matrícula y estudiante](#relación-entre-edición-cohorte-matrícula-y-estudiante)
7. [Disponibilidad, progreso y evidencias](#disponibilidad-progreso-y-evidencias)
8. [Reglas de vigencia y estados editoriales](#reglas-de-vigencia-y-estados-editoriales)
9. [Ejemplos de payloads CRUD](#ejemplos-de-payloads-crud)
10. [Análisis de dependencias](#análisis-de-dependencias)
11. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
12. [Guía de solución de problemas](#guía-de-solución-de-problemas)
13. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema gestiona **ediciones y cohortes**, es decir, cómo un programa o recurso se vincula a un contexto temporal con cupos, instructores, ubicación o enlace, fechas y estado comercial. El punto de entrada operativo principal es el endpoint `POST /api/operacion/cursos/ediciones`, que valida, persiste y sincroniza ediciones de Strapi con el servicio externo de reservas.

La documentación distingue dos planos:

- **BFF Astro**: endpoints operativos, validación, autenticación de sesión de operador y orquestación de llamadas a Strapi y al servicio de reservas.
- **Strapi**: modelos persistentes como `edicion-cohorte`, `matricula`, `progreso-leccion`, `concesion-acceso` y `oferta-comercial`.

El objetivo es que tanto operadores como desarrolladores entiendan qué campos son obligatorios, cómo se validan las fechas, cómo afecta una edición a la disponibilidad, al progreso y a las evidencias, y cómo resolver errores comunes como solapamiento de cohortes, fechas inválidas o inconsistencia entre edición y versión del recurso.

## Estructura del proyecto

El flujo operativo de ediciones atraviesa tres capas:

1. **Endpoint operativo Astro** que recibe una acción única mediante `action`.
2. **Validador de dominio** que construye el payload limpio para Strapi.
3. **Persistencia en Strapi** más sincronización opcional con el servicio de reservas.

```mermaid
graph TB
Operador["Operador"] --> Endpoint["Endpoint POST<br/>/api/operacion/cursos/ediciones"]
Endpoint --> Validador["validateAndBuildEdicionPayload"]
Validador --> Strapi["Strapi<br/>ediciones-cohortes"]
Endpoint --> Reservas["Servicio de reservas"]
Strapi --> Cache["Invalidación de caché"]
Reservas --> Respuesta["Respuesta JSON"]
Strapi --> Respuesta
```

**Fuentes del diagrama**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [cursos-studio-core.mjs:377-435](file://src/lib/cursos-studio-core.mjs#L377-L435)
- [lifecycles.ts:3-7](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts#L3-L7)

**Fuentes de sección**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [cursos-studio-core.mjs:377-435](file://src/lib/cursos-studio-core.mjs#L377-L435)

## Componentes principales

### Endpoint operativo de ediciones

El archivo `src/pages/api/operacion/cursos/ediciones.ts` expone un único método `POST`. No hay rutas separadas por acción; todas las operaciones se seleccionan desde el campo `action` del cuerpo JSON.

Responsabilidades clave:

- Autenticar la sesión de administrador.
- Parsear el cuerpo JSON.
- Ejecutar `create`, `update`, `sync` o `delete`.
- Validar el código único de edición.
- Persistir en Strapi con estado `published`.
- Sincronizar con el servicio de reservas cuando se solicita.
- Consultar disponibilidad en vivo para la acción `sync`.

| Acción | Parámetros relevantes | Comportamiento principal | Códigos de respuesta |
|---|---|---|---|
| `create` | `programaDocumentId`, `codigo`, `estado`, `cupo_maximo`, `fecha_inicio`, `fecha_fin`, `syncReservas` | Valida payload, verifica código único, crea edición publicada y sincroniza reservas si se indica. | 200, 400, 401, 409 |
| `update` | `edicionDocumentId`, `programaDocumentId`, campos editables, `syncReservas` | Valida payload, rechaza duplicados distintos, actualiza edición publicada y sincroniza reservas si se indica. | 200, 400, 401, 409 |
| `sync` | `programaDocumentId`, `edicionDocumentId` | Carga programa, carga edición opcional, sincroniza reservas y devuelve disponibilidad en vivo. | 200, 400, 404, 500 |
| `delete` | `edicionDocumentId` | Elimina la edición sin publicar. | 200, 400, 500 |

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)

### Validador de payload de edición

El validador `validateAndBuildEdicionPayload` centraliza reglas de negocio antes de tocar Strapi.

Campos normalizados y reglas importantes:

- `codigo`: se normaliza, debe tener al menos 3 caracteres alfanuméricos después de limpieza.
- `estado`: debe estar en `abierta`, `llena`, `en_curso`, `finalizada` o `cancelada`.
- `cupo_maximo`: entero mayor o igual a 1.
- `fecha_inicio` y `fecha_fin`: deben ser fechas ISO válidas y `fecha_fin` no puede ser anterior a `fecha_inicio`.
- `reservas_recurso_slug`: se limpia y normaliza como slug.
- En creación, `programaDocumentId` es obligatorio.

```mermaid
flowchart TD
Inicio["Entrada validateAndBuildEdicionPayload"] --> Codigo["Normalizar y validar codigo"]
Codigo --> Estado["Validar estado editorial"]
Estado --> Cupo["Validar cupo_maximo"]
Cupo --> FechaInicio["Convertir fecha_inicio a ISO"]
FechaInicio --> FechaFin["Convertir fecha_fin a ISO"]
FechaFin --> OrdenFechas{"fecha_fin >= fecha_inicio?"}
OrdenFechas --> |No| ErrorFecha["Error: fecha inválida"]
OrdenFechas --> |Si| Slug["Normalizar reservas_recurso_slug"]
Slug --> Creacion{"¿Es creación?"}
Creacion --> |Sí| ProgramaObligatorio["programaDocumentId obligatorio"]
Creacion --> |No| Datos["Construir datos editables"]
ProgramaObligatorio --> Salida["Devolver payload listo para Strapi"]
Datos --> Salida
ErrorFecha --> Salida
```

**Fuentes del diagrama**
- [cursos-studio-core.mjs:377-435](file://src/lib/cursos-studio-core.mjs#L377-L435)

**Fuentes de sección**
- [cursos-studio-core.mjs:377-435](file://src/lib/cursos-studio-core.mjs#L377-L435)

### Modelo de edición y cohorte en Strapi

El content-type `edicion-cohorte` representa un programa o recurso vinculado a un contexto temporal. Sus atributos más relevantes incluyen:

| Campo | Tipo | Significado operativo |
|---|---|---|
| `codigo` | string requerido | Identificador único de la edición. |
| `titulo` | string | Título visible de la cohorte o taller. |
| `programa` | relación manyToOne | Programa educativo asociado. |
| `recurso` | relación manyToOne | Recurso de conocimiento asociado. |
| `fecha_inicio` | datetime | Inicio del periodo de la cohorte. |
| `fecha_fin` | datetime | Fin del periodo de la cohorte. |
| `horario_texto` | string | Horario legible. |
| `ubicacion_o_url` | string | Sede presencial o enlace virtual. |
| `cupo_maximo` | integer mínimo 1 | Capacidad máxima. |
| `instructor_nombre` | string | Instructor responsable. |
| `reservas_aliado_id` | string | Aliado del servicio de reservas. |
| `reservas_recurso_slug` | string | Slug usado por reservas. |
| `estado` | enumeración | Estado editorial de la edición. |
| `tipo_evento` | enumeración | Taller, cohorte, evento, jornada o actividad. |
| `modalidad` | enumeración | Presencial, virtual o híbrido. |
| `requiere_qr` | boolean | Control de asistencia por QR. |
| `agenda_sesiones_json` | json | Estructura libre de sesiones. |
| `config_disponibilidad_json` | json | Configuración de disponibilidad. |
| `notas_logistica` | text | Notas internas. |
| `sincronizado_reservas_at` | datetime | Marca de última sincronización con reservas. |
| `ofertas` | oneToMany | Condiciones comerciales vinculadas. |
| `matriculas` | oneToMany | Matrículas asociadas. |
| `concesiones` | oneToMany | Derechos de acceso asociados. |

El modelo activa invalidación de caché tras crear, actualizar o eliminar.

**Fuentes de sección**
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [lifecycles.ts (edicion-cohorte):1-8](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts#L1-L8)

## Vista general de la arquitectura

El flujo de una operación de edición conecta el BFF Astro con Strapi y, opcionalmente, con el servicio de reservas.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Astro as "Endpoint ediciones.ts"
participant Core as "cursos-studio-core.mjs"
participant Strapi as "Strapi ediciones-cohortes"
participant Reservas as "Servicio de reservas"
Operador->>Astro : POST con action create/update/sync/delete
Astro->>Astro : Validar sesión administrativa
Astro->>Core : validateAndBuildEdicionPayload
Core-->>Astro : Payload validado o error
Astro->>Strapi : Persistir edición publicada
Astro->>Reservas : syncProgramaToReservas (opcional)
Reservas-->>Astro : Resultado de sincronización
Astro-->>Operador : Respuesta JSON con ok, acción y metadatos
```

**Fuentes del diagrama**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [reservas-sync.ts:253-282](file://src/lib/reservas-sync.ts#L253-L282)

**Fuentes de sección**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Análisis detallado del endpoint de ediciones

### Método HTTP y autenticación

El endpoint acepta únicamente `POST`. La autenticación se realiza mediante la sesión de operador, no mediante tokens HMAC externos ni credenciales de estudiante. Si la sesión no es válida, la respuesta es `401 Unauthorized`.

### Cuerpo de la solicitud

El cuerpo debe contener al menos `action`. Los campos adicionales dependen de la acción:

| Campo | Obligatorio según acción | Descripción |
|---|---:|---|
| `action` | Sí | `create`, `update`, `sync` o `delete`. |
| `programaDocumentId` | `create`, `update`, `sync` | Documento del programa educativo. |
| `edicionDocumentId` | `update`, `sync`, `delete` | Documento de la edición existente. |
| `codigo` | `create`, `update` | Código único de la edición. |
| `estado` | `create`, `update` | Estado editorial permitido. |
| `cupo_maximo` | `create`, `update` | Entero mayor o igual a 1. |
| `fecha_inicio` | `create`, `update` | Fecha ISO válida. |
| `fecha_fin` | `create`, `update` | Fecha ISO válida posterior o igual a inicio. |
| `reservas_recurso_slug` | `create`, `update` | Slug normalizado para reservas. |
| `syncReservas` | `create`, `update` | Activa sincronización con el servicio de reservas. |

### Respuestas exitosas

Las respuestas exitosas usan `{ ok: true }` y varían según la acción:

- `create`: incluye `edicion` y posiblemente `syncResult`.
- `update`: incluye `edicion` y posiblemente `syncResult`.
- `sync`: incluye `syncResult`, `recursoSlug`, `slotsDisponibles` y `cuposTotales`.
- `delete`: incluye `deleted` con el identificador eliminado.

### Errores comunes

| Error | Código | Causa típica |
|---|---:|---|
| `Unauthorized` | 401 | Sesión de administrador inválida. |
| `JSON inválido.` | 400 | Cuerpo no parseable como JSON. |
| `programaDocumentId es obligatorio...` | 400 | Falta campo requerido. |
| `Ya existe otra edición con el código...` | 409 | Duplicado de código único. |
| `Acción no soportada en ediciones.` | 400 | Valor de `action` desconocido. |
| `Programa no encontrado en Strapi.` | 404 | `programaDocumentId` inválido en `sync`. |
| `Edición no encontrada para sincronizar.` | 404 | `edicionDocumentId` inválido en `sync`. |
| Error genérico | 500 | Excepción interna durante gestión o sincronización. |

### Flujo interno de `create`

```mermaid
flowchart TD
Create["Acción create"] --> Validar["validateAndBuildEdicionPayload"]
Validar --> Ok{"¿Payload válido?"}
Ok --> |No| Error400["Responder 400 con error"]
Ok --> |Sí| BuscarDuplicado["Buscar código en published y draft"]
BuscarDuplicado --> Duplicado{"¿Existe otro documento?"}
Duplicado --> |Sí| Error409["Responder 409 por código duplicado"]
Duplicado --> |No| Crear["strapiCreate published"]
Crear --> Sync{"¿syncReservas y programaDocumentId?"}
Sync --> |Sí| Sincronizar["loadPrograma + syncProgramaToReservas"]
Sync --> |No| Respuesta["Responder 200 con edicion"]
Sincronizar --> Respuesta
```

**Fuentes del diagrama**
- [ediciones.ts:89-108](file://src/pages/api/operacion/cursos/ediciones.ts#L89-L108)

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)

## Relación entre edición, cohorte, matrícula y estudiante

Una edición actúa como **contexto temporal** de un programa o recurso. Una matrícula vincula a un estudiante con ese contexto temporal y define su estado administrativo.

```mermaid
erDiagram
EDICION_COHORTE {
string codigo PK
string titulo
datetime fecha_inicio
datetime fecha_fin
string estado
int cupo_maximo
}
MATRICULA {
string codigo PK
string estado
int progreso_pct
datetime completada_at
}
ESTUDIANTE {
string id PK
string email UK
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string estado
datetime otorgado_at
datetime expira_at
}
OFERTA_COMERCIAL {
string codigo PK
decimal precio_cop
string version_scope
int vigencia_dias
}
PROGRESO_LECCION {
string id PK
string estado
int puntaje_quiz
int tiempo_segundos
}
EDICION_COHORTE ||--o{ MATRICULA : "contiene"
ESTUDIANTE ||--o{ MATRICULA : "tiene"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "vincula"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "condiciona"
MATRICULA ||--o{ PROGRESO_LECCION : "registra avance"
```

**Fuentes del diagrama**
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)

### Cómo afecta la edición a la matrícula

- La matrícula referencia directamente `edicion`.
- El estado de matrícula puede ser `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada` o `en_revision`.
- El progreso porcentual se mantiene en la matrícula y se complementa con registros por lección.
- La edición aporta el contexto temporal que hace significativo el progreso: inicio, fin, modalidad y tipo de evento.

### Cómo afecta la edición a la concesión de acceso

Una concesión de acceso puede referenciar tanto `matricula` como `edicion`. Esto permite que un derecho de acceso sea independiente pero contextualizado por la cohorte específica. Campos relevantes incluyen `version_scope`, `otorgado_at`, `expira_at` y `estado`.

**Fuentes de sección**
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Disponibilidad, progreso y evidencias

### Disponibilidad

La disponibilidad se resuelve principalmente fuera de Strapi, en el servicio de reservas. El endpoint de ediciones:

- Construye el slug del recurso mediante `resolveReservasRecursoSlug`.
- Llama al servicio de reservas para obtener disponibilidad en un rango cercano.
- Devuelve `slotsDisponibles` y `cuposTotales` en la acción `sync`.

La función `fetchLiveAvailability` calcula un rango de aproximadamente 45 días a partir del día siguiente y filtra slots con capacidad disponible mayor a cero.

```mermaid
flowchart TD
Sync["Acción sync"] --> Slug["resolveReservasRecursoSlug"]
Slug --> ReservasAPI["GET /api/disponibilidad"]
ReservasAPI --> Filtrar{"¿Slots con capacidad > 0?"}
Filtrar --> |Sí| Sumar["Sumar cupos totales"]
Filtrar --> |No| Vacio["Dejar disponibles en cero"]
Sumar --> Respuesta["Retornar slotsDisponibles y cuposTotales"]
Vacio --> Respuesta
```

**Fuentes del diagrama**
- [ediciones.ts:49-68](file://src/pages/api/operacion/cursos/ediciones.ts#L49-L68)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

### Progreso

El progreso tiene dos niveles:

1. **Progreso por matrícula**: campo `progreso_pct` entre 0 y 100.
2. **Progreso por lección**: estado, checklist, puntaje de quiz, tiempo y fecha de completado.

La edición no almacena progreso directamente, pero su contexto temporal determina cuándo el progreso tiene sentido pedagógico y comercial.

### Evidencias

Las evidencias están relacionadas con la matrícula mediante entregas prácticas. Aunque el endpoint de ediciones no manipula evidencias directamente, la edición influye indirectamente porque:

- Las matrículas apuntan a una edición.
- Las entregas prácticas apuntan a una matrícula.
- Las concesiones pueden apuntar a una edición y registrar asistencia confirmada.

**Fuentes de sección**
- [ediciones.ts:49-68](file://src/pages/api/operacion/cursos/ediciones.ts#L49-L68)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

## Reglas de vigencia y estados editoriales

### Estados editoriales de la edición

Los estados permitidos son:

- `abierta`: inscripciones abiertas.
- `llena`: cupo agotado.
- `en_curso`: la cohorte está en ejecución.
- `finalizada`: la cohorte terminó.
- `cancelada`: la cohorte fue cancelada.

Estos valores provienen tanto del modelo Strapi como del validador de dominio.

### Vigencia comercial

La vigencia no depende exclusivamente de `fecha_inicio` y `fecha_fin`. También interviene:

- `oferta-comercial.vigencia_dias`.
- `oferta-comercial.disponibilidad_comercial`.
- `concesion-acceso.otorgado_at` y `expira_at`.
- `concesion-acceso.version_scope`.

Esto significa que una edición puede estar `en_curso` mientras una concesión ya expiró, o viceversa. El sistema trata la concesión como un derecho efectivo e inmutable en su snapshot inicial.

### Cohesión entre edición y versión del recurso

La sincronización con reservas evalúa la preparación del recurso o bundle. Si el recurso no está migrado o no cumple readiness explícito, la sincronización puede devolver `eligible: false` y bloquear la publicación comercial.

**Fuentes de sección**
- [cursos-studio-core.mjs:42-50](file://src/lib/cursos-studio-core.mjs#L42-L50)
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)

## Ejemplos de payloads CRUD

A continuación se describen los payloads esperados sin reproducir contenido exacto del código. Cada ejemplo corresponde a un caso real soportado por el endpoint.

### Crear edición

```json
{
  "action": "create",
  "programaDocumentId": "document-id-del-programa",
  "codigo": "COH-2026-01",
  "titulo": "Cohorte introductoria",
  "estado": "abierta",
  "cupo_maximo": 30,
  "fecha_inicio": "2026-03-01T09:00:00Z",
  "fecha_fin": "2026-03-15T18:00:00Z",
  "reservas_recurso_slug": "mi-recurso-formacion",
  "syncReservas": true
}
```

### Actualizar edición

```json
{
  "action": "update",
  "edicionDocumentId": "document-id-de-la-edicion",
  "programaDocumentId": "document-id-del-programa",
  "estado": "en_curso",
  "cupo_maximo": 25,
  "fecha_fin": "2026-03-20T18:00:00Z",
  "syncReservas": true
}
```

### Sincronizar disponibilidad

```json
{
  "action": "sync",
  "programaDocumentId": "document-id-del-programa",
  "edicionDocumentId": "document-id-de-la-edicion"
}
```

### Eliminar edición

```json
{
  "action": "delete",
  "edicionDocumentId": "document-id-de-la-edicion"
}
```

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)

## Análisis de dependencias

El endpoint depende de:

- Autenticación de sesión administrativa.
- Validador de dominio de cursos.
- Utilidades de Strapi para lectura, creación, actualización y eliminación.
- Módulo de sincronización con reservas.
- Modelo Strapi `edicion-cohorte`.
- Relaciones con `programa`, `recurso`, `oferta-comercial`, `matricula` y `concesion-acceso`.

```mermaid
graph LR
Endpoint["ediciones.ts"] --> Auth["auth.ts"]
Endpoint --> Core["cursos-studio-core.mjs"]
Endpoint --> StrapiLib["strapi.ts"]
Endpoint --> ReservasSync["reservas-sync.ts"]
ReservasSync --> Domain["kh-domain-core.mjs"]
ReservasSync --> Events["kh-events-core.mjs"]
ReservasSync --> ResourceLoader["kh-resource-loader.ts"]
StrapiLib --> Model["edicion-cohorte schema"]
```

**Fuentes del diagrama**
- [ediciones.ts:1-6](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L6)
- [reservas-sync.ts:1-12](file://src/lib/reservas-sync.ts#L1-L12)

**Fuentes de sección**
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Consideraciones de rendimiento

- La consulta de disponibilidad usa un timeout de 5 segundos y devuelve valores por defecto ante fallo.
- La sincronización con reservas usa un timeout de 15 segundos.
- La búsqueda de propietario de código consulta simultáneamente versiones publicadas y borradores.
- La carga del programa intenta primero la versión publicada y luego el borrador.
- El endpoint no aplica paginación exhaustiva sobre ediciones; solo busca un documento por código.

Estas decisiones favorecen respuestas rápidas y degradación segura, pero significan que errores transitorios del servicio de reservas no detienen necesariamente la operación local.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Solapamiento de cohortes

El endpoint no valida solapamiento entre cohortes del mismo programa. Solo verifica unicidad de `codigo`. Para evitar solapamientos:

- Mantener `fecha_inicio` y `fecha_fin` coherentes por programa.
- Usar `estado` correctamente: `abierta`, `en_curso`, `finalizada`.
- Revisar `config_disponibilidad_json` y `agenda_sesiones_json` desde Strapi.
- Validar manualmente superposiciones antes de activar `syncReservas`.

### Fechas inválidas

Si el validador devuelve error de formato o orden de fechas, revisar:

- Que `fecha_inicio` y `fecha_fin` sean fechas ISO válidas.
- Que `fecha_fin` no sea anterior a `fecha_inicio`.
- Que el cliente no envíe cadenas vacías o nulas donde se espera fecha.

### Inconsistencia entre edición y versión del recurso

Si la sincronización falla o devuelve `eligible: false`:

- Verificar que el recurso esté migrado y tenga bundle cargable.
- Revisar `evaluateReleaseReadiness` y `evaluateBundleReadiness`.
- Confirmar que `reservas_recurso_slug` exista.
- Revisar `oferta-comercial.disponibilidad_comercial` y `vigencia_dias`.
- Inspeccionar `concesion-acceso.version_scope` y `expira_at`.

### Código duplicado

Un `409` indica que ya existe otra edición con el mismo código, ya sea en estado publicado o borrador. Corregir el código o reutilizar el documento existente.

### Problemas de sincronización con reservas

Si `syncResult` falla:

- Verificar `RESERVAS_API_URL` y `RESERVAS_SYNC_TOKEN`.
- Revisar el mensaje de error devuelto por el servicio de reservas.
- Confirmar que `programaDocumentId` apunte a un programa válido.
- Confirmar que `edicionDocumentId` exista en estado publicado cuando corresponda.

**Fuentes de sección**
- [ediciones.ts:89-183](file://src/pages/api/operacion/cursos/ediciones.ts#L89-L183)
- [cursos-studio-core.mjs:377-435](file://src/lib/cursos-studio-core.mjs#L377-L435)
- [reservas-sync.ts:134-335](file://src/lib/reservas-sync.ts#L134-L335)

## Conclusión

La gestión de ediciones y cohortes combina tres responsabilidades claras:

1. **Modelado temporal**: `edicion-cohorte` vincula un programa o recurso a un periodo con cupos, instructor, ubicación y estado editorial.
2. **Validación operativa**: `validateAndBuildEdicionPayload` protege integridad antes de tocar Strapi.
3. **Sincronización comercial**: `reservas-sync.ts` traduce edición, oferta y recurso a disponibilidad externa, progresos y concesiones.

Para operar con seguridad, los responsables deben tratar la edición como contexto temporal, no como sinónimo de matrícula ni de versión del recurso. La matrícula vincula al estudiante; la concesión registra el derecho efectivo; la oferta define vigencia comercial; y la edición define cuándo y cómo ese conjunto tiene sentido pedagógico y logístico.