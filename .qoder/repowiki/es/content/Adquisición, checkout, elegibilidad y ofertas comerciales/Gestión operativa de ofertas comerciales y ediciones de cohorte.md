# Gestión operativa de ofertas comerciales y ediciones de cohorte

<cite>
**Archivos referenciados en este documento**
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [ediciones.ts](file://src/pages/api/operacion/recursos/ediciones.ts)
- [schema.json (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [lifecycles.ts (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts)
- [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [lifecycles.ts (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.mjs](file://src/lib/kh-resource-loader.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relevante para esta operación](#estructura-del-proyecto-relevante-para-esta-operacion)
3. [Puntos de administración: ofertas y ediciones](#puntos-de-administracion-ofertas-y-ediciones)
4. [Esquemas Strapi de oferta-comercial y edicion-cohorte](#esquemas-strapi-de-oferta-comercial-y-edicion-cohorte)
5. [Relaciones con versiones, recursos y cohortes](#relaciones-con-versiones-recursos-y-cohortes)
6. [Estados editoriales, vigencia y políticas de disponibilidad](#estados-editoriales-vigencia-y-politicas-de-disponibilidad)
7. [Cómo alimentan la evaluación de elegibilidad](#como-alimentan-la-evaluacion-de-elegibilidad)
8. [Impacto en adquirir-gratis.ts, iniciar.ts y disponibilidad.ts](#impacto-en-adquirir-gratists-iniciats-y-disponibilidadts)
9. [Ejemplos operativos de payloads y respuestas](#ejemplos-operativos-de-payloads-y-respuestas)
10. [Errores de dependencia rota y advertencias sobre concesiones existentes](#errores-de-dependencia-rota-y-advertencias-sobre-concesiones-existentes)
11. [Guía práctica para editores y operadores](#guia-practica-para-editores-y-operadores)
12. [Diagramas de arquitectura y flujo](#diagramas-de-arquitectura-y-flujo)
13. [Conclusiones](#conclusiones)

## Introducción

Este documento describe cómo se administran las **ofertas comerciales** y las **ediciones de cohorte** desde el panel de operación, y cómo esas entidades afectan directamente a la compra, inscripción gratuita, disponibilidad de cupos y evaluación de elegibilidad del sistema.

El objetivo es que un operador o editor pueda:

- Crear o actualizar una oferta comercial vinculada a un recurso o edición.
- Crear, sincronizar o eliminar una edición de cohorte.
- Entender por qué una oferta no puede activarse como `disponible`.
- Prever cambios que invaliden concesiones ya emitidas.
- Realizar auditoría mínima, rollback seguro y pruebas locales contra staging sin inventar contratos inexistentes.

El sistema tiene dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. No deben tratarse como una sola aplicación. Los endpoints operativos viven en el BFF; los esquemas y validaciones persistentes viven en Strapi.

## Estructura del proyecto relevante para esta operación

La operación gira alrededor de tres capas:

| Capa | Responsabilidad | Archivos clave |
|---|---|---|
| Panel de operación | Autenticación de operador, autorización por marca y acción, registro editorial | [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts), [ediciones.ts](file://src/pages/api/operacion/recursos/ediciones.ts) |
| Núcleo de dominio | Estados editoriales, alcances de versión, semver y evaluación de release readiness | [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs) |
| Integración con reservas | Sincronización de producto, precio, moneda, tipo de disponibilidad y slots | [reservas-sync.ts](file://src/lib/reservas-sync.ts) |
| Esquemas Strapi | Campos obligatorios, enumeraciones y validaciones persistentes | [schema.json (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json), [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json) |
| Checkout público | Compra pagada, adquisición gratuita y consulta de disponibilidad | [iniciar.ts](file://src/pages/api/checkout/iniciar.ts), [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts), [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts), [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts) |

```mermaid
graph TB
Operador["Operador<br/>Panel de operación"] --> OfertasAPI["POST /api/operacion/recursos/ofertas"]
Operador --> EdicionesAPI["POST /api/operacion/recursos/ediciones"]
Estudiante["Estudiante<br/>Portal público"] --> DisponibilidadAPI["GET /api/checkout/disponibilidad"]
Estudiante --> IniciarAPI["POST /api/checkout/iniciar"]
Estudiante --> AdquirirGratisAPI["POST /api/recursos/adquirir-gratis"]
OfertasAPI --> Dominio["kh-domain-core.mjs"]
OfertasAPI --> CargaRecurso["kh-resource-loader.mjs"]
OfertasAPI --> ReservasSync["reservas-sync.ts"]
EdicionesAPI --> Dominio
EdicionesAPI --> CargaRecurso
EdicionesAPI --> ReservasSync
IniciarAPI --> CargaRecurso
IniciarAPI --> ReservasSync
AdquirirGratisAPI --> CargaRecurso
AdquirirGratisAPI --> ReservasSync
DisponibilidadAPI --> ReservasAPI["Servicio de reservas externo"]
OfertasAPI --> StrapiOfertas["Strapi: ofertas-comerciales"]
EdicionesAPI --> StrapiEdiciones["Strapi: ediciones-cohortes"]
```

**Fuentes del diagrama**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [ediciones.ts:83-328](file://src/pages/api/operacion/recursos/ediciones.ts#L83-L328)
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [adquirir-gratis.ts:4-6](file://src/pages/api/recursos/adquirir-gratis.ts#L4-L6)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

**Fuentes de sección**
- [ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [ediciones.ts:1-329](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L329)

## Puntos de administración: ofertas y ediciones

### POST /api/operacion/recursos/ofertas.ts

Este endpoint administra la oferta comercial asociada a un recurso. Su comportamiento principal es:

1. Validar la sesión de operador.
2. Parsear `recursoSlug`, `codigo`, `disponibilidad_comercial` y `version_scope`.
3. Rechazar explícitamente `preventa` en V1.
4. Validar que `disponibilidad_comercial` esté en el catálogo permitido.
5. Validar que `version_scope` pertenezca a `VERSION_SCOPES`.
6. Cargar el bundle del recurso en estado `published` o `draft`.
7. Verificar la capacidad `MANAGE_OFFERS` sobre el recurso.
8. Construir el payload de oferta.
9. Si la oferta intenta activarse como `disponible`, evaluar `evaluateBundleReadiness`.
10. Buscar si ya existe una oferta con ese `codigo`.
11. Actualizar o crear la oferta en Strapi.
12. Reevaluar el readiness tras guardar.
13. Sincronizar con el servicio de reservas cuando corresponda.
14. Registrar auditoría editorial.

#### Payload esperado

| Campo | Tipo | Obligatorio | Observación operativa |
|---|---|---:|---|
| `recursoSlug` | string | Sí | Identifica el recurso al que pertenece la oferta. |
| `codigo` | string | Sí | Código único de la oferta comercial. |
| `disponibilidad_comercial` | string | Sí | `disponible`, `agotada`, `pausada` o `retirada`. |
| `version_scope` | string | Sí | `fixed_version`, `minor_updates`, `all_versions` o `time_boxed`. |
| `es_gratuita` | boolean | No | Cuando es verdadero, `precio_cop` se fuerza a `0`. |
| `precio_cop` | number | Condicional | Se ignora si `es_gratuita` es verdadero. |
| `moneda` | string | No | Por defecto `COP`. |
| `comision_override_pct` | number | No | Debe estar entre `0` y `100`. |
| `entitlement_requerido` | string | No | Identificador opcional de entitlement. |
| `reservas_recurso_slug` | string | No | Anula el slug derivado del recurso o edición. |
| `reservas_aliado_id` | string | No | Hereda de la marca del recurso si no se envía. |
| `titulo` | string | No | Por defecto usa el título del recurso. |
| `version_scope_base` | string | Condicional | Usado internamente cuando `version_scope` es `time_boxed`. |
| `vigencia_dias` | integer | Condicional | Solo significativo cuando `version_scope` es `time_boxed`. |

#### Respuesta de éxito

La respuesta incluye:

- `ok: true`.
- `oferta`: el registro guardado en Strapi.
- `readiness`: resultado de `evaluateBundleReadiness`.
- `reservasSync`: resultado de la sincronización con reservas, incluyendo casos donde se omite por oferta gratuita.

#### Respuestas de error comunes

| Código | Significado | Acción recomendada |
|---|---|---|
| `400` | JSON inválido, campos faltantes, `disponibilidad_comercial` o `version_scope` inválidos, `comision_override_pct` fuera de rango. | Corregir el payload antes de reintentar. |
| `404` | Recurso no encontrado. | Verificar `recursoSlug` y publicar o revisar el borrador correspondiente. |
| `409` | `preventa` prohibida en V1 o recurso no cumple `release_readiness`. | Eliminar preventa y resolver los bloqueadores devueltos en `blockers`. |
| `500` | Error interno al guardar la oferta. | Revisar logs, token de sincronización y base de datos Strapi. |

**Fuentes de sección**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)

### POST /api/operacion/recursos/ediciones.ts

Este endpoint gestiona ediciones de cohorte mediante acciones explícitas:

| Acción | Comportamiento |
|---|---|
| `create` | Valida y construye el payload, verifica unicidad de `codigo`, crea la edición en Strapi y opcionalmente sincroniza con reservas. |
| `update` | Valida el payload existente, verifica que el `codigo` no colisione con otra edición distinta y actualiza la edición. |
| `sync` | Sincroniza una edición existente con reservas, lee slots activos y calcula capacidad. |
| `delete` | Elimina la edición y registra auditoría editorial. |
| Cualquier otro valor | Devuelve error `Acción inválida en ediciones de recurso`. |

Además, el endpoint expone un `GET` que lista las ediciones de un recurso junto con:

- Número de participantes activos.
- Slots disponibles consultados en tiempo real al servicio de reservas.
- Capacidad computada mediante `computeEditionCapacitySnapshot`.

#### Payload esperado para creación

| Campo | Tipo | Obligatorio | Observación operativa |
|---|---|---:|---|
| `action` | string | Sí | Uno de `create`, `update`, `sync`, `delete`. |
| `recursoSlug` | string | Condición | Necesario cuando no se envía `recursoDocumentId`. |
| `recursoDocumentId` | string | Condición | Necesario cuando no se envía `recursoSlug`. |
| `codigo` | string | Sí | Único dentro de `published` y `draft`. |
| `titulo` | string | No | Título visible de la edición. |
| `programaDocumentId` | string | No | Hereda del programa del recurso si no se envía. |
| `cupo_maximo` | integer | No | Mínimo `1` según el esquema. |
| `fecha_inicio` | datetime | No | Fecha de inicio de la cohorte. |
| `fecha_fin` | datetime | No | Fecha de fin de la cohorte. |
| `estado` | string | No | `abierta`, `llena`, `en_curso`, `finalizada` o `cancelada`. |
| `tipo_evento` | string | No | `taller`, `cohorte`, `evento`, `jornada` o `actividad`. |
| `modalidad` | string | No | `presencial`, `virtual` o `hibrido`. |
| `reservas_recurso_slug` | string | No | Se deriva automáticamente si falta. |
| `reservas_aliado_id` | string | No | Aliado de reservas asociado a la edición. |
| `syncReservas` | boolean | No | Activa la sincronización inmediata con reservas. |

#### Respuestas de error comunes

| Código | Significado | Acción recomendada |
|---|---|---|
| `400` | JSON inválido, acción inválida, `edicionDocumentId` faltante en update/sync/delete, código duplicado. | Corregir el campo o elegir un código nuevo. |
| `404` | Recurso no encontrado o edición no encontrada en sync. | Verificar identificadores y estados editoriales. |
| `409` | Ya existe otra edición con el mismo `codigo`. | Cambiar el código o editar la edición existente. |
| `500` | Error interno gestionando la edición. | Revisar logs y dependencias externas. |

**Fuentes de sección**
- [ediciones.ts:83-328](file://src/pages/api/operacion/recursos/ediciones.ts#L83-L328)

## Esquemas Strapi de oferta-comercial y edicion-cohorte

### Oferta comercial

El content-type `oferta-comercial` define condiciones comerciales, precio en pesos colombianos, alcance de versiones y disponibilidad controlada.

| Campo | Tipo | Restricción | Uso operativo |
|---|---|---|---|
| `codigo` | string | Obligatorio y único | Identificador comercial de la oferta. |
| `recurso` | relación manyToOne | Apunta a `recurso-conocimiento` | Vincula la oferta al recurso base. |
| `edicion` | relación manyToOne | Apunta a `edicion-cohorte` | Permite oferta específica por cohorte. |
| `titulo` | string | Obligatorio | Texto visible de la oferta. |
| `es_gratuita` | boolean | Por defecto `false` | Determina si la adquisición requiere pago. |
| `precio_cop` | decimal | Por defecto `0` | Precio base cobrado por reserva u orden. |
| `moneda` | string | Por defecto `COP` | Moneda oficial de la transacción. |
| `disponibilidad_comercial` | enumeración | `disponible`, `agotada`, `pausada`, `retirada`, `preventa` | Controla visibilidad comercial. |
| `version_scope` | enumeración | Obligatorio | `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | enumeración | Opcional | Base usada por `time_boxed`. |
| `vigencia_dias` | integer | Mínimo `1` | Vigencia temporal de ofertas `time_boxed`. |
| `entitlement_requerido` | string | Opcional | Identificador de entitlement. |
| `reservas_recurso_slug` | string | Opcional | Slug usado por el servicio de reservas. |
| `reservas_aliado_id` | string | Opcional | Aliado de reservas. |
| `comision_override_pct` | decimal | Opcional | Anulación porcentual de comisión. |
| `condiciones_comerciales_json` | json | Opcional | Condiciones extensibles. |
| `concesiones` | relación oneToMany | Apunta a `concesion-acceso` | Historial de accesos concedidos bajo esta oferta. |

#### Validación crítica en lifecycles

El lifecycle de `oferta-comercial` impide crear o actualizar una oferta con `disponibilidad_comercial = preventa`. También valida que una oferta `time_boxed` tenga `vigencia_dias >= 1` y aplica `minor_updates` como base cuando falta `version_scope_base`.

**Fuentes de sección**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts (oferta-comercial):5-38](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L5-L38)

### Edición de cohorte

El content-type `edicion-cohorte` modela fechas, cupos, instructores y sedes de talleres presenciales o cohortes.

| Campo | Tipo | Restricción | Uso operativo |
|---|---|---|---|
| `codigo` | string | Obligatorio | Código único de la edición. |
| `titulo` | string | Opcional | Título visible. |
| `programa` | relación manyToOne | Apunta a `programa` | Programa pedagógico asociado. |
| `fecha_inicio` | datetime | Opcional | Inicio de la cohorte. |
| `fecha_fin` | datetime | Opcional | Fin de la cohorte. |
| `horario_texto` | string | Opcional | Horario legible. |
| `ubicacion_o_url` | string | Opcional | Sede presencial o enlace virtual. |
| `cupo_maximo` | integer | Mínimo `1` | Límite de inscritos. |
| `instructor_nombre` | string | Opcional | Instructor responsable. |
| `reservas_aliado_id` | string | Opcional | Aliado de reservas. |
| `reservas_recurso_slug` | string | Opcional | Slug de reservas específico. |
| `estado` | enumeración | `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada` | Estado editorial/comercial de la cohorte. |
| `tipo_evento` | enumeración | `taller`, `cohorte`, `evento`, `jornada`, `actividad` | Naturaleza del evento. |
| `modalidad` | enumeración | `presencial`, `virtual`, `hibrido` | Modalidad de entrega. |
| `requiere_qr` | boolean | Por defecto `true` | Control de asistencia. |
| `agenda_sesiones_json` | json | Opcional | Agenda estructurada. |
| `config_disponibilidad_json` | json | Opcional | Configuración de franjas horarias. |
| `notas_logistica` | text | Opcional | Notas internas. |
| `sincronizado_reservas_at` | datetime | Opcional | Marca de última sincronización. |
| `recurso` | relación manyToOne | Apunta a `recurso-conocimiento` | Origen del contenido. |
| `ofertas` | relación oneToMany | Apunta a `oferta-comercial` | Ofertas específicas de la edición. |
| `matriculas` | relación oneToMany | Apunta a `matricula` | Inscripciones históricas. |
| `concesiones` | relación oneToMany | Apunta a `concesion-acceso` | Accesos concedidos bajo esta edición. |

#### Invalidación de caché

Los lifecycle de `edicion-cohorte` notifican invalidación de caché tras crear, actualizar o eliminar una edición. Esto afecta lecturas posteriores de ediciones y cálculos de capacidad.

**Fuentes de sección**
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [lifecycles.ts (edicion-cohorte):1-8](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts#L1-L8)

## Relaciones con versiones, recursos y cohortes

La oferta comercial no vive aislada. Su impacto depende de tres niveles:

1. **Recurso**: el contenido base, su estado editorial, licencia, tipo de recurso y modalidad de entrega.
2. **Versión vigente**: semver, estado `publicada` y flag `es_vigente`.
3. **Edición de cohorte**: fecha, cupo, estado y configuración de disponibilidad.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string documentId PK
string slug UK
string titulo
string tipo_recurso
string estado_editorial
string licencia_tipo
string modalidad_entrega
}
VERSION_RECURSO {
string documentId PK
string semver
string estado
boolean es_vigente
}
OFERTA_COMERCIAL {
string codigo PK
boolean es_gratuita
decimal precio_cop
string moneda
string disponibilidad_comercial
string version_scope
string version_scope_base
integer vigencia_dias
string reservas_recurso_slug
}
EDICION_COHORTE {
string documentId PK
string codigo
string titulo
datetime fecha_inicio
datetime fecha_fin
integer cupo_maximo
string estado
string tipo_evento
string modalidad
string reservas_recurso_slug
}
CONCESION_ACCESO {
string documentId PK
string subject_key
string oferta_codigo
string edicion_codigo
string version_inicial
string version_scope
datetime expira_at
string estado
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "contiene"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "tiene"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "contiene"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "origina"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "filtra"
```

**Fuentes del diagrama**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Estados editoriales, vigencia y políticas de disponibilidad

### Estados editoriales

El núcleo de dominio declara los siguientes estados editoriales:

- `borrador`
- `revision_tecnica`
- `revision_editorial`
- `publicado`
- `en_actualizacion`
- `archivado`
- `retirado`

Solo el recurso publicado puede participar en una evaluación de elegibilidad exitosa.

### Disponibilidad comercial

El catálogo aceptado por el endpoint operativo es:

- `disponible`
- `agotada`
- `pausada`
- `retirada`

El esquema Strapi también acepta `preventa`, pero tanto el endpoint operativo como el lifecycle de Strapi lo rechazan en V1.

### Vigencia y alcance de versión

| `version_scope` | Comportamiento | Riesgo operativo |
|---|---|---|
| `fixed_version` | Acceso solo a la versión exacta inicial. | Bloquea actualizaciones menores. |
| `minor_updates` | Mantiene acceso dentro del mismo major y mayor o igual a la versión inicial. | Compatible con parches y mejoras menores. |
| `all_versions` | Acceso a todas las versiones futuras. | Mayor riesgo de desalineación con licencias. |
| `time_boxed` | Requiere `vigencia_dias >= 1` y `expira_at`. | Si falta `expira_at`, la evaluación devuelve `time_boxed_missing_expiry`. |

**Fuentes de sección**
- [kh-domain-core.mjs:26-38](file://src/lib/kh-domain-core.mjs#L26-L38)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [lifecycles.ts (oferta-comercial):12-28](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L12-L28)

## Cómo alimentan la evaluación de elegibilidad

La función `evaluateReleaseReadiness` en `kh-domain-core.mjs` es el filtro central entre un recurso configurado y un recurso realmente disponible para adquisición.

Los bloqueadores más relevantes para operaciones son:

| Bloqueador | Causa común | Solución operativa |
|---|---|---|
| `recurso_no_publicado` | El recurso está en borrador o revisión. | Publicar el recurso. |
| `licencia_no_definida` | Falta `licencia_tipo`. | Definir la licencia del recurso. |
| `sin_version_vigente_publicada` | Versión no publicada o no vigente. | Publicar y marcar vigente la versión. |
| `sin_oferta_comercial` | No hay oferta vinculada. | Crear oferta con `codigo` válido. |
| `preventa_deshabilitada_v1` | Oferta marcada como preventa. | Cambiar a `disponible`, `agotada`, `pausada` o `retirada`. |
| `politica_version_no_definida` | Oferta sin `version_scope`. | Asignar un scope válido. |
| `sin_activos_privados_reales` | Recursos descargables sin activos privados válidos. | Subir activos a `private-files` con ruta válida. |
| `sin_ediciones_abiertas` | Taller, evento o actividad sin edición abierta o en curso. | Crear edición con estado `abierta` o `en_curso`. |

El resultado incluye:

- `eligible`: booleano que permite o niega habilitar la oferta como `disponible`.
- `blockers`: lista de causas concretas.
- `estadoDisponibilidadVisible`: estado mostrado al usuario final, como `disponible`, `proximamente`, `en_preparacion` o `temporalmente_no_disponible`.

```mermaid
flowchart TD
Inicio["Evaluar elegibilidad"] --> RecursoPublicado{"Recurso publicado?"}
RecursoPublicado --> |No| Bloqueador1["Bloqueador: recurso_no_publicado"]
RecursoPublicado --> |Si| Licencia{"Licencia definida?"}
Licencia --> |No| Bloqueador2["Bloqueador: licencia_no_definida"]
Licencia --> |Si| Version{"Versión vigente publicada?"}
Version --> |No| Bloqueador3["Bloqueador: sin_version_vigente_publicada"]
Version --> |Si| Oferta{"Oferta comercial presente?"}
Oferta --> |No| Bloqueador4["Bloqueador: sin_oferta_comercial"]
Oferta --> |Si| Disponibilidad{"Disponible y scope definido?"}
Disponibilidad --> |No| Bloqueador5["Bloqueador de oferta o política"]
Disponibilidad --> |Si| Tipo{"Tipo descargable o taller?"}
Tipo --> |Descargable| Activos{"Activos privados reales?"}
Activos --> |No| Bloqueador6["Bloqueador: sin_activos_privados_reales"]
Activos --> |Si| Cohorte{"Taller, evento o actividad?"}
Cohorte --> |Sí| Edicion{"Edición abierta o en curso?"}
Edicion --> |No| Bloqueador7["Bloqueador: sin_ediciones_abiertas"]
Edicion --> |Sí| Elegible["Elegible"]
Cohorte --> |No| Elegible
Bloqueador1 --> Resultado["Resultado no elegible"]
Bloqueador2 --> Resultado
Bloqueador3 --> Resultado
Bloqueador4 --> Resultado
Bloqueador5 --> Resultado
Bloqueador6 --> Resultado
Bloqueador7 --> Resultado
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Impacto en adquirir-gratis.ts, iniciar.ts y disponibilidad.ts

### adquirir-gratis.ts

Este endpoint es un adaptador mínimo que delega toda la lógica en `handleFreeAcquisition`. La decisión de elegibilidad, selección de oferta, edición abierta, cupo y concesión ocurren en el handler.

El flujo crítico es:

1. Validar nombre y correo.
2. Cargar el bundle del recurso.
3. Seleccionar oferta preferentemente gratuita.
4. Rechazar preventa.
5. Evaluar `evaluateBundleReadiness`.
6. Rechazar ofertas que requieren pago.
7. Validar edición abierta.
8. Contar inscritos activos y comparar con `cupo_maximo`.
9. Asegurar cliente en reservas.
10. Reservar slot si corresponde.
11. Procesar concesión.
12. Enviar correo de verificación cuando sea necesario.

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### iniciar.ts

Este endpoint inicia el checkout pagado. Su relación con ofertas y ediciones es estricta:

- Si la oferta es gratuita, redirige al flujo gratuito.
- Si el recurso no cumple `release_readiness`, devuelve `resource_not_ready`.
- Para eventos presenciales, exige un `disponibilidadId`.
- Calcula el slug de reservas desde recurso, oferta y edición.
- Envía un snapshot que incluye `offerCode`, `versionInicial`, `versionScope` y `licenciaTipo`.

Esto significa que cambiar `version_scope`, `precio_cop`, `moneda` o `disponibilidad_comercial` puede afectar el flujo de pago inmediatamente.

**Fuentes de sección**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)

### disponibilidad.ts

Este endpoint no lee directamente ofertas ni ediciones. Consulta el servicio de reservas externo con un slug de recurso y un rango de días entre `7` y `90`.

Sin embargo, el slug proviene de `resolveReservasRecursoSlug`, que prioriza:

1. `reservas_recurso_slug` de la edición.
2. `reservas_recurso_slug` de la oferta.
3. `reservas_recurso_slug` del recurso.
4. Derivación `frm-{slug}` cuando no hay edición.

Por eso, un cambio en `reservas_recurso_slug` en oferta o edición puede hacer que la disponibilidad muestre slots de otro producto o deje de mostrar slots hasta que se corrija.

**Fuentes de sección**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

## Ejemplos operativos de payloads y respuestas

### Crear oferta comercial

Payload mínimo:

```json
{
  "recursoSlug": "mi-recurso",
  "codigo": "OFERTA-MI-RECURSO-01",
  "disponibilidad_comercial": "pausada",
  "version_scope": "minor_updates"
}
```

Respuesta esperada:

```json
{
  "ok": true,
  "oferta": {
    "documentId": "...",
    "codigo": "OFERTA-MI-RECURSO-01",
    "disponibilidad_comercial": "pausada",
    "version_scope": "minor_updates",
    "es_gratuita": false,
    "precio_cop": 0,
    "moneda": "COP"
  },
  "readiness": {
    "eligible": false,
    "blockers": ["sin_version_vigente_publicada"],
    "estadoDisponibilidadVisible": "proximamente"
  },
  "reservasSync": {
    "skipped": true,
    "reason": "oferta_gratuita"
  }
}
```

### Habilitar oferta como disponible

Payload adicional:

```json
{
  "disponibilidad_comercial": "disponible",
  "version_scope": "minor_updates",
  "precio_cop": 150000,
  "moneda": "COP"
}
```

Si el recurso no cumple release readiness, la respuesta será:

```json
{
  "ok": false,
  "code": "resource_not_ready",
  "error": "No se puede habilitar oferta disponible hasta cumplir release_readiness.",
  "blockers": ["licencia_no_definida", "sin_version_vigente_publicada"],
  "estadoDisponibilidadVisible": "proximamente"
}
```

### Crear edición de cohorte

Payload mínimo:

```json
{
  "action": "create",
  "recursoSlug": "mi-recurso",
  "codigo": "COHORTE-2026-01",
  "titulo": "Cohorte enero 2026",
  "cupo_maximo": 30,
  "fecha_inicio": "2026-01-15T09:00:00Z",
  "fecha_fin": "2026-02-28T17:00:00Z",
  "estado": "abierta",
  "tipo_evento": "cohorte",
  "modalidad": "hibrido",
  "syncReservas": true
}
```

### Sincronizar edición existente

```json
{
  "action": "sync",
  "recursoSlug": "mi-recurso",
  "edicionDocumentId": "document-id-de-la-edicion"
}
```

### Respuesta de error por preventa

```json
{
  "ok": false,
  "code": "presale_disabled_v1",
  "error": "preventa está prohibida en V1."
}
```

**Fuentes de sección**
- [ofertas.ts:21-99](file://src/pages/api/operacion/recursos/ofertas.ts#L21-L99)
- [ediciones.ts:191-231](file://src/pages/api/operacion/recursos/ediciones.ts#L191-L231)
- [ediciones.ts:268-306](file://src/pages/api/operacion/recursos/ediciones.ts#L268-L306)

## Errores de dependencia rota y advertencias sobre concesiones existentes

### Dependencias rotas más frecuentes

| Escenario | Señal observable | Causa probable | Acción |
|---|---|---|---|
| Oferta creada pero no aparece en checkout | `resource_not_ready` o `sin_oferta_comercial` | Recurso no publicado, versión no vigente o oferta no vinculada. | Publicar recurso, publicar versión vigente y verificar relación. |
| Edición creada pero no muestra slots | `missing_reservas_recurso_slug` o `slotsGenerados: 0` | Falta `reservas_recurso_slug` y no se pudo derivar. | Asignar slug explícito o ejecutar sync. |
| Disponibilidad vacía | `ok: true` con `slots: []` | Slug de reservas incorrecto o servicio de reservas no responde. | Verificar `RESERVAS_API_URL` y slug efectivo. |
| Pago redirige a gratuito | `free_offer_use_direct_endpoint` | Oferta marcada como gratuita o precio cero. | Corregir `es_gratuita` o `precio_cop`. |
| Concesión antigua pierde acceso | `fixed_version_mismatch` o `minor_updates_out_of_scope` | Cambio de `version_scope` o actualización mayor no cubierta. | Revisar `version_inicial` y scope de la concesión. |
| Cupo lleno inesperado | `edition_full` | `cupo_maximo` alcanzado por concesiones activas. | Ampliar cupo o limpiar concesiones obsoletas. |

### Advertencias críticas sobre concesiones existentes

Cambiar estos campos puede invalidar o desalinear concesiones ya emitidas:

| Campo | Riesgo | Recomendación |
|---|---|---|
| `version_scope` | Una concesión `fixed_version` deja acceder a nuevas versiones. | Documentar y notificar antes de cambiar. |
| `version_scope_base` | Modifica el alcance efectivo de `time_boxed`. | Validar con `evaluateVersionAccess`. |
| `vigencia_dias` | Puede acortar o ampliar el periodo percibido por el estudiante. | No reducir vigencias de concesiones activas. |
| `precio_cop` | Afecta precios futuros y snapshots de checkout. | No modificar precios de recursos con concesiones activas sin aprobación. |
| `moneda` | Rompe consistencia financiera. | Evitar cambios después de primeras ventas. |
| `reservas_recurso_slug` | Desvincula la edición o recurso del producto de reservas. | Migrar con prueba de slots antes de aplicar. |
| `disponibilidad_comercial` | Oculta o activa la oferta inmediatamente. | Usar `pausada` para ensayos y `disponible` solo tras release readiness. |
| `cupo_maximo` | Puede cerrar inscripciones a estudiantes en proceso. | Incrementar con precaución y auditar matriculas activas. |

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)

## Guía práctica para editores y operadores

### Auditoría mínima

Antes de publicar cualquier oferta o edición:

1. Verificar que el recurso tenga `estado_editorial = publicado`.
2. Verificar que exista una versión vigente con estado `publicada`.
3. Confirmar que la oferta tenga `codigo`, `version_scope` y `disponibilidad_comercial` válido.
4. Confirmar que `evaluateBundleReadiness` devuelva `eligible: true` antes de usar `disponible`.
5. Revisar `blockers` y `estadoDisponibilidadVisible`.
6. Ejecutar `sync` en ediciones presenciales.
7. Consultar `sincronizado_reservas_at` tras sincronización.
8. Registrar la operación en auditoría editorial.
9. Guardar el payload enviado y la respuesta completa.
10. Probar localmente contra staging antes de producción.

### Rollback seguro

Para revertir un cambio en oferta:

1. No elimines la oferta si existen concesiones asociadas.
2. Cambiar `disponibilidad_comercial` a `pausada` o `retirada`.
3. Restaurar `version_scope` anterior.
4. Restaurar `precio_cop` y `moneda` anteriores.
5. No modificar `reservas_recurso_slug` sin migrar el producto en reservas.
6. Ejecutar sync nuevamente.
7. Verificar que `eligibile` vuelva al estado esperado.
8. Comprobar que las concesiones existentes sigan siendo válidas según su `version_scope`.

Para revertir una edición:

1. Cambiar `estado` a `finalizada` o `cancelada` antes de eliminar.
2. Exportar matriculas y concesiones asociadas.
3. No eliminar ediciones con concesiones activas sin análisis previo.
4. Si se elimina, registrar la eliminación en auditoría editorial.
5. Verificar que el slug de reservas ya no se use en productos activos.

### Pruebas locales contra staging

Prueba mínima antes de subir:

| Paso | Comando mental | Qué validar |
|---|---|---|
| 1 | Leer bundle del recurso | Recurso, versión vigente y licencia presentes. |
| 2 | Crear oferta en `pausada` | Payload aceptado y auditado. |
| 3 | Evaluar readiness | `eligible` y `blockers` claros. |
| 4 | Cambiar a `disponible` | Sin `resource_not_ready`. |
| 5 | Sincronizar edición | `syncResult.ok` y `sincronizado_reservas_at` actualizado. |
| 6 | Consultar disponibilidad | Slots visibles para el slug correcto. |
| 7 | Simular adquisición gratuita | Flujo completo sin pago. |
| 8 | Simular checkout pagado | Snapshot con oferta, moneda y versión correctos. |
| 9 | Revisar auditoría | Entrada con `accion`, observaciones y metadata. |
| 10 | Revertir a `pausada` | Sin romper concesiones existentes. |

Las variables de entorno relevantes incluyen `RESERVAS_API_URL`, `RESERVAS_SYNC_TOKEN`, `APP_URL` y `PUBLIC_URL`. Nunca copies valores secretos en logs ni en payloads de ejemplo.

**Fuentes de sección**
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [ofertas.ts:120-135](file://src/pages/api/operacion/recursos/ofertas.ts#L120-L135)
- [ediciones.ts:204-231](file://src/pages/api/operacion/recursos/ediciones.ts#L204-L231)

## Diagramas de arquitectura y flujo

### Flujo de creación de oferta

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant OfertasAPI as "POST /api/operacion/recursos/ofertas"
participant Dominio as "kh-domain-core.mjs"
participant Carga as "kh-resource-loader.mjs"
participant Strapi as "Strapi : ofertas-comerciales"
participant Reservas as "Servicio de reservas"
participant Auditoria as "Registros editoriales"
Operador->>OfertasAPI : "Crear o actualizar oferta"
OfertasAPI->>OfertasAPI : "Validar JSON y campos"
OfertasAPI->>Carga : "Cargar bundle del recurso"
Carga-->>OfertasAPI : "Bundle o error 404"
OfertasAPI->>Dominio : "Evaluar release readiness"
Dominio-->>OfertasAPI : "eligible, blockers, estado"
OfertasAPI->>Strapi : "Actualizar o crear oferta"
Strapi-->>OfertasAPI : "Oferta guardada"
OfertasAPI->>Reservas : "Sincronizar si no es gratuita"
Reservas-->>OfertasAPI : "Resultado de sync"
OfertasAPI->>Auditoria : "Registrar cambio de oferta"
OfertasAPI-->>Operador : "Respuesta con oferta, readiness y sync"
```

**Fuentes del diagrama**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

### Flujo de edición de cohorte

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant EdicionesAPI as "POST /api/operacion/recursos/ediciones"
participant Carga as "kh-resource-loader.mjs"
participant Strapi as "Strapi : ediciones-cohortes"
participant Reservas as "Servicio de reservas"
participant Auditoria as "Registros editoriales"
Operador->>EdicionesAPI : "action=create/update/sync/delete"
EdicionesAPI->>Carga : "Cargar bundle del recurso"
Carga-->>EdicionesAPI : "Bundle o error 404"
EdicionesAPI->>Strapi : "Validar código y persistir"
Strapi-->>EdicionesAPI : "Edición guardada o error 409"
alt "Acción sync o create con syncReservas"
EdicionesAPI->>Reservas : "Sincronizar recurso y edición"
Reservas-->>EdicionesAPI : "Resultado de sync"
EdicionesAPI->>Strapi : "Actualizar sincronizado_reservas_at"
end
EdicionesAPI->>Auditoria : "Registrar evento de edición"
EdicionesAPI-->>Operador : "Respuesta con acción, edición y sync"
```

**Fuentes del diagrama**
- [ediciones.ts:144-328](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L328)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

### Flujo de adquisición gratuita

```mermaid
flowchart TD
Entrada["POST /api/recursos/adquirir-gratis"] --> Validar["Validar nombre y correo"]
Validar --> Bundle["Cargar bundle del recurso"]
Bundle --> Oferta["Seleccionar oferta gratuita"]
Oferta --> Preventa{"Es preventa?"}
Preventa --> |Sí| ErrorPreventa["Error: preventa no habilitada en V1"]
Preventa --> |No| Readiness["Evaluar release readiness"]
Readiness --> Elegible{"Elegible?"}
Elegible --> |No| ErrorReadiness["Error: resource_not_ready"]
Elegible --> |Si| Pago{"Oferta gratuita?"}
Pago --> |No| ErrorPago["Error: offer_requires_payment"]
Pago --> |Si| Edicion{"Edición abierta?"}
Edicion --> |No| ErrorEdicion["Error: edition_not_open"]
Edicion --> |Si| Cupo{"Cupo disponible?"}
Cupo --> |No| ErrorCupo["Error: edition_full"]
Cupo --> |Si| Reservas["Asegurar cliente en reservas"]
Reservas --> Slot{"Requiere slot?"}
Slot --> |Sí| ReservarSlot["Reservar franja en reservas"]
Slot --> |No| Concesion["Procesar concesión"]
ReservarSlot --> Concesion
Concesion --> Email{"Usuario autenticado?"}
Email --> |Sí| Exitoso["Retornar códigos y portal"]
Email --> |No| Verificacion["Enviar correo de verificación"]
Verificacion --> Exitoso
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

## Conclusiones

La gestión operativa de ofertas comerciales y ediciones de cohorte conecta tres planos:

- **Configuración editorial**: recurso, versión vigente, licencia y estado editorial.
- **Política comercial**: código, precio, moneda, disponibilidad y alcance de versión.
- **Logística de cohortes**: fechas, cupo, modalidad, estado y slug de reservas.

El punto más importante para operadores es entender que `disponible` no es solo un texto. Es un contrato que activa `evaluateBundleReadiness`, influye en `reservas-sync`, afecta `iniciar.ts`, `adquirir-gratis.ts` y `disponibilidad.ts`, y puede impactar concesiones ya emitidas.

Las reglas de protección más valiosas son:

- Nunca usar `preventa` en V1.
- Validar `release_readiness` antes de habilitar una oferta.
- No cambiar `version_scope` sin analizar concesiones existentes.
- No modificar `reservas_recurso_slug` sin probar slots.
- Auditar cada cambio editorial.
- Hacer rollback conservador: pausar, restaurar, sincronizar y verificar.

Esta documentación debe usarse como guía operativa, no como contrato público. Los contratos definitivos están definidos por los endpoints, los esquemas Strapi y los cores de dominio referenciados aquí.