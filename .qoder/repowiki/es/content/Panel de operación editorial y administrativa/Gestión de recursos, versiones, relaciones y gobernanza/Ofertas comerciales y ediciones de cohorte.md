# Ofertas comerciales y ediciones de cohorte

<cite>
**Archivos referenciados en este documento**
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [ediciones.ts](file://src/pages/api/operacion/recursos/ediciones.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [schema.json (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [lifecycles.ts (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts)
- [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [lifecycles.ts (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts)
</cite>

## Índice
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con ofertas y ediciones](#estructura-del-proyecto-relacionada-con-ofertas-y-ediciones)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los endpoints](#analisis-detallado-de-los-endpoints)
6. [Modelo de datos: oferta comercial y edición de cohorte](#modelo-de-datos-oferta-comercial-y-edicion-de-cohorte)
7. [Flujo de disponibilidad, release readiness y sincronización con reservas](#flujo-de-disponibilidad-release-readiness-y-sincronizacion-con-reservas)
8. [Análisis de dependencias](#analisis-de-dependencias)
9. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
10. [Guía de solución de errores comunes](#guia-de-solucion-de-errores-comunes)
11. [Conclusión](#conclusion)

## Introducción

Este documento explica cómo el sistema gestiona **ofertas comerciales** y **ediciones de cohorte** asociadas a recursos y programas de formación. El enfoque está en dos endpoints operativos:

- `src/pages/api/operacion/recursos/ofertas.ts`: creación y actualización de ofertas comerciales vinculadas a un recurso.
- `src/pages/api/operacion/recursos/ediciones.ts`: consulta, creación, actualización, sincronización y eliminación de ediciones de cohorte.

El objetivo es que operadores editoriales puedan configurar precios, moneda, alcance de versiones, disponibilidad comercial, fechas de ventana, cohortes y contexto `(subject_key, programa, edicion)`, entendiendo además cómo `release_readiness` bloquea o habilita la publicación comercial y por qué la preventa está deshabilitada en V1.

También se documentan los content-types Strapi `oferta-comercial` y `edicion-cohorte`, su ciclo de vida, su relación con el catálogo público y con el servicio de reservas, y los casos típicos: oferta gratuita, oferta paga, edición cerrada y recurso sin oferta válida.

## Estructura del proyecto relacionada con ofertas y ediciones

La lógica operativa vive en el plano BFF Astro 7, mientras que la persistencia y las reglas de contenido viven en Strapi 5 sobre PostgreSQL. Los archivos clave son:

| Archivo | Responsabilidad principal |
|---|---|
| `src/pages/api/operacion/recursos/ofertas.ts` | Endpoint POST para crear o actualizar una oferta comercial. |
| `src/pages/api/operacion/recursos/ediciones.ts` | Endpoints GET y POST para gestionar ediciones de cohorte. |
| `src/lib/operacion-recursos-auth.ts` | Autenticación de operador, comprobación de alcance de marca y capacidades editoriales. |
| `src/lib/kh-resource-loader.ts` | Carga del paquete del recurso, selección de oferta y evaluación de prontitud. |
| `src/lib/reservas-sync.ts` | Sincronización del recurso, oferta y edición con el servicio de reservas. |
| `src/lib/kh-domain-core.mjs` | Constantes editoriales, alcances de versión y evaluación de `release_readiness`. |
| `strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json` | Esquema de la colección `ofertas-comerciales`. |
| `strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts` | Validación de preventa y `time_boxed`. |
| `strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json` | Esquema de la colección `ediciones-cohortes`. |
| `strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts` | Invalidación de caché tras cambios en ediciones. |

```mermaid
graph TB
Operador["Operador editorial"] --> BFF["BFF Astro<br/>operacion/recursos/ofertas.ts"]
Operador --> BFF2["BFF Astro<br/>operacion/recursos/ediciones.ts"]
BFF --> Strapi["Strapi 5<br/>ofertas-comerciales"]
BFF2 --> Strapi2["Strapi 5<br/>ediciones-cohortes"]
BFF --> Loader["Cargador de paquete de recurso<br/>kh-resource-loader.ts"]
BFF2 --> Loader
Loader --> Domain["Lógica de dominio<br/>kh-domain-core.mjs"]
BFF --> Reservas["Servicio de reservas<br/>reservas-sync.ts"]
BFF2 --> Reservas
```

**Fuentes del diagrama**
- [ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [ediciones.ts:1-329](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L329)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

**Fuentes de sección**
- [ofertas.ts:1-140](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L140)
- [ediciones.ts:1-329](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L329)

## Componentes principales

### Endpoint de ofertas comerciales

El endpoint `POST /api/operacion/recursos/ofertas` realiza lo siguiente:

1. Requiere sesión de operador.
2. Parsea el cuerpo JSON y valida campos básicos.
3. Rechaza explícitamente `disponibilidad_comercial = preventa` en V1.
4. Valida valores permitidos de `disponibilidad_comercial` y `version_scope`.
5. Carga el paquete del recurso por `recursoSlug`.
6. Verifica la capacidad editorial `MANAGE_OFFERS`.
7. Construye la oferta candidata, incluyendo precio, moneda, vigencia y comisión opcional.
8. Si la disponibilidad es `disponible`, evalúa `release_readiness` antes de guardar.
9. Actualiza o crea la oferta en Strapi.
10. Vuelve a evaluar `release_readiness` y sincroniza con reservas cuando corresponde.
11. Registra auditoría de gobernanza.

Los campos más relevantes son:

| Campo | Uso | Observación importante |
|---|---|---|
| `recursoSlug` | Identifica el recurso destino. | Obligatorio. |
| `codigo` | Código único de la oferta. | Obligatorio y único en Strapi. |
| `titulo` | Título visible de la oferta. | Se puede omitir; el endpoint aplica un valor por defecto. |
| `es_gratuita` | Indica si la oferta es gratuita. | Si es verdadera, `precio_cop` se fuerza a `0`. |
| `precio_cop` | Precio en pesos colombianos. | Se normaliza como número mayor o igual a cero. |
| `moneda` | Moneda de la oferta. | Por defecto `COP`. |
| `disponibilidad_comercial` | Estado comercial. | Valores válidos: `disponible`, `agotada`, `pausada`, `retirada`. |
| `version_scope` | Alcance de versiones. | Valores válidos: `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | Base para `time_boxed`. | Se aplica lógica adicional en el endpoint y en el ciclo de vida de Strapi. |
| `vigencia_dias` | Vigencia para `time_boxed`. | Mínimo uno. |
| `entitlement_requerido` | Requisito de entitlement externo. | Opcional. |
| `reservas_recurso_slug` | Slug usado por reservas. | Opcional. |
| `reservas_aliado_id` | Aliado de reservas. | Puede heredar de la marca del recurso. |
| `comision_override_pct` | Porcentaje de comisión anulado. | Debe estar entre cero y cien. |

**Fuentes de sección**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)

### Endpoint de ediciones de cohorte

El archivo `ediciones.ts` expone:

- `GET`: lista ediciones de un recurso con capacidad activa y disponibilidad viva desde reservas.
- `POST action=create`: crea una edición publicada.
- `POST action=update`: actualiza una edición publicada.
- `POST action=sync`: sincroniza una edición con reservas y recalcula capacidad.
- `POST action=delete`: elimina una edición.

Campos clave del payload:

| Campo | Uso | Observación importante |
|---|---|---|
| `action` | Acción a ejecutar. | Valores: `create`, `update`, `sync`, `delete`. |
| `recursoSlug` o `recursoDocumentId` | Contexto del recurso. | Al menos uno debe existir. |
| `programaDocumentId` | Programa asociado. | Se complementa con el programa del recurso. |
| `edicionDocumentId` o `documentId` | Identificador de edición para update, sync o delete. | Obligatorio según la acción. |
| `codigo` | Código de la edición. | Debe ser único entre publicados y borradores. |
| `fecha_inicio` / `fecha_fin` | Ventana temporal de la cohorte. | Campos datetime del esquema. |
| `cupo_maximo` | Capacidad máxima. | Mínimo uno. |
| `reservas_recurso_slug` | Slug de reservas. | Se deriva automáticamente si no se envía. |
| `sincronizado_reservas_at` | Marca de última sincronización exitosa. | Se actualiza tras sincronización exitosa. |

**Fuentes de sección**
- [ediciones.ts:83-142](file://src/pages/api/operacion/recursos/ediciones.ts#L83-L142)
- [ediciones.ts:144-329](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L329)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Vista general de la arquitectura

El flujo operativo conecta al operador con el BFF, luego con Strapi y, cuando corresponde, con el servicio de reservas. La decisión de publicar depende de `release_readiness`, que combina estado editorial, licencia, versión vigente, activos privados y oferta comercial.

```mermaid
sequenceDiagram
participant Operador as "Operador editorial"
participant OfertasAPI as "Ofertas API<br/>ofertas.ts"
participant EdicionesAPI as "Ediciones API<br/>ediciones.ts"
participant Strapi as "Strapi<br/>ofertas-comerciales / ediciones-cohortes"
participant Loader as "Cargador de paquete<br/>kh-resource-loader.ts"
participant Dominio as "Dominio<br/>kh-domain-core.mjs"
participant Reservas as "Reservas<br/>reservas-sync.ts"
Operador->>OfertasAPI : "POST crear o actualizar oferta"
OfertasAPI->>Loader : "Cargar paquete del recurso"
Loader-->>OfertasAPI : "Recurso, versiones, ofertas, ediciones"
OfertasAPI->>Dominio : "Evaluar release_readiness"
Dominio-->>OfertasAPI : "eligible, blockers"
OfertasAPI->>Strapi : "Crear o actualizar oferta"
OfertasAPI->>Reservas : "Sincronizar si no es gratuita o tiene slug"
Reservas-->>OfertasAPI : "Resultado de sincronización"
Operador->>EdicionesAPI : "POST create / update / sync / delete"
EdicionesAPI->>Loader : "Cargar paquete del recurso"
EdicionesAPI->>Strapi : "Persistir edición"
EdicionesAPI->>Reservas : "Sincronizar edición"
Reservas-->>EdicionesAPI : "Resultado de sincronización"
```

**Fuentes del diagrama**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [ediciones.ts:144-329](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L329)
- [kh-resource-loader.ts:14-164](file://src/lib/kh-resource-loader.ts#L14-L164)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)

## Análisis detallado de los endpoints

### Creación y actualización de ofertas comerciales

El endpoint acepta tanto creación como actualización mediante búsqueda por `codigo`. Si ya existe una oferta con ese código, se actualiza; de lo contrario, se crea.

La validación incluye:

- `recursoSlug` y `codigo` obligatorios.
- `preventa` prohibida en V1.
- `disponibilidad_comercial` dentro del conjunto permitido.
- `version_scope` dentro de `VERSION_SCOPES`.
- `comision_override_pct` entre cero y cien, si se envía.
- Oferta `disponible` solo si `release_readiness.eligible` es verdadero.

La oferta candidata incluye relaciones con el recurso y, opcionalmente, con una edición. También puede heredar `reservas_aliado_id` de la marca del recurso.

```mermaid
flowchart TD
Inicio["Entrada POST ofertas"] --> Auth["Autenticar operador"]
Auth --> Parse["Parsear JSON"]
Parse --> ValidarBasicos["Validar recursoSlug y codigo"]
ValidarBasicos --> Preventa{"disponibilidad_comercial es preventa?"}
Preventa --> |Sí| BloqueoPreventa["Rechazar preventa en V1"]
Preventa --> |No| ValidarDisponibilidad["Validar disponibilidad_comercial"]
ValidarDisponibilidad --> ValidarScope["Validar version_scope"]
ValidarScope --> CargarRecurso["Cargar paquete del recurso"]
CargarRecurso --> Capacidad["Verificar MANAGE_OFFERS"]
Capacidad --> ConstruirOferta["Construir oferta candidata"]
ConstruirOferta --> Disponible{"disponibilidad_comercial es disponible?"}
Disponible --> |Sí| Readiness["Evaluar release_readiness"]
Readiness --> Eligible{"eligible?"}
Eligible --> |No| BloqueoReadiness["Rechazar hasta cumplir release_readiness"]
Eligible --> |Sí| Persistir["Crear o actualizar oferta en Strapi"]
Disponible --> |No| Persistir
Persistir --> Sync{"Oferta pagada o con reservas_recurso_slug?"}
Sync --> |Sí| Sincronizar["Sincronizar con reservas"]
Sync --> |No| Auditoria["Registrar auditoría"]
Sincronizar --> Auditoria
Auditoria --> Respuesta["Devolver oferta, readiness y resultado de sincronización"]
```

**Fuentes del diagrama**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

**Fuentes de sección**
- [ofertas.ts:10-139](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L139)

### Gestión de ediciones de cohorte

El endpoint de ediciones soporta cuatro acciones. Cada acción requiere autenticación, carga del paquete del recurso y verificación de la capacidad `OPERATE_EDITIONS`.

- `create`: valida y construye el payload, verifica unicidad de `codigo`, publica la edición y opcionalmente sincroniza con reservas.
- `update`: valida y construye el payload, verifica unicidad de `codigo` excluyendo la propia edición, publica la edición y opcionalmente sincroniza con reservas.
- `sync`: busca la edición publicada, selecciona la oferta correspondiente, sincroniza con reservas y recalcula capacidad.
- `delete`: elimina la edición y registra auditoría.

La consulta `GET` calcula participantes activos combinando concesiones y matrículas, obtiene slots vivos desde reservas y produce un snapshot de capacidad.

```mermaid
flowchart TD
Entrada["Entrada POST ediciones"] --> Auth["Autenticar operador"]
Auth --> Bundle["Cargar paquete del recurso"]
Bundle --> Accion{"action"}
Accion --> |create| CrearPayload["Validar y construir payload"]
CrearPayload --> UnicoCreate{"codigo unico?"}
UnicoCreate --> |No| ErrorCreate["Error: codigo duplicado"]
UnicoCreate --> |Sí| PublicarCreate["Publicar edición"]
PublicarCreate --> SyncCreate{"syncReservas?"}
SyncCreate --> |Sí| SyncCreateCall["Sincronizar con reservas"]
SyncCreate --> |No| RespuestaCreate["Devolver creación"]
SyncCreateCall --> RespuestaCreate
Accion --> |update| ActualizarPayload["Validar y construir payload"]
ActualizarPayload --> UnicoUpdate{"codigo unico excluyendo self?"}
UnicoUpdate --> |No| ErrorUpdate["Error: codigo duplicado"]
UnicoUpdate --> |Sí| PublicarUpdate["Publicar edición"]
PublicarUpdate --> SyncUpdate{"syncReservas?"}
SyncUpdate --> |Sí| SyncUpdateCall["Sincronizar con reservas"]
SyncUpdate --> |No| RespuestaUpdate["Devolver actualización"]
SyncUpdateCall --> RespuestaUpdate
Accion --> |sync| BuscarEdicion["Buscar edición publicada"]
BuscarEdicion --> SyncCall["Sincronizar con reservas"]
SyncCall --> CapacidadSync["Recalcular capacidad"]
CapacidadSync --> RespuestaSync["Devolver sync y capacidad"]
Accion --> |delete| Eliminar["Eliminar edición"]
Eliminar --> RespuestaDelete["Devolver eliminación"]
```

**Fuentes del diagrama**
- [ediciones.ts:144-329](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L329)

**Fuentes de sección**
- [ediciones.ts:83-142](file://src/pages/api/operacion/recursos/ediciones.ts#L83-L142)
- [ediciones.ts:144-329](file://src/pages/api/operacion/recursos/ediciones.ts#L144-L329)

## Modelo de datos: oferta comercial y edición de cohorte

### Content-type `oferta-comercial`

El content-type define condiciones comerciales, precio en COP, alcance de versiones y disponibilidad controlada. No usa draft-and-publish, por lo que los cambios son directos.

Campos esenciales:

| Campo | Tipo | Comportamiento |
|---|---|---|
| `codigo` | string | Obligatorio y único. |
| `titulo` | string | Obligatorio. |
| `es_gratuita` | boolean | Por defecto falso. |
| `precio_cop` | decimal | Por defecto cero. |
| `moneda` | string | Por defecto `COP`. |
| `disponibilidad_comercial` | enumeración | Valores: `disponible`, `agotada`, `pausada`, `retirada`, `preventa`. |
| `version_scope` | enumeración | Obligatorio: `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | enumeración | Base para `time_boxed`. |
| `vigencia_dias` | integer | Mínimo uno. |
| `entitlement_requerido` | string | Opcional. |
| `reservas_recurso_slug` | string | Opcional. |
| `reservas_aliado_id` | string | Opcional. |
| `comision_override_pct` | decimal | Opcional. |
| `condiciones_comerciales_json` | json | Opcional. |
| `recurso` | relación | Vincula a `recurso-conocimiento`. |
| `edicion` | relación | Vincula a `edicion-cohorte`. |
| `concesiones` | relación | Relación inversa con concesiones. |

El ciclo de vida rechaza `preventa` y exige `vigencia_dias >= 1` cuando `version_scope` es `time_boxed`. Además, si no se proporciona `version_scope_base` en modo `time_boxed`, se asigna `minor_updates`.

```mermaid
classDiagram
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
+string reservas_recurso_slug
+string reservas_aliado_id
+decimal comision_override_pct
+json condiciones_comerciales_json
+recurso
+edicion
+concesiones
}
class RecursoConocimiento {
+string documentId
+string slug
+string titulo
+string tipo_recurso
+string estado_editorial
+string licencia_tipo
}
class EdicionCohorte {
+string codigo
+string titulo
+datetime fecha_inicio
+datetime fecha_fin
+integer cupo_maximo
+string reservas_recurso_slug
+string reservas_aliado_id
+enumeration estado
+enumeration tipo_evento
+enumeration modalidad
+json config_disponibilidad_json
+datetime sincronizado_reservas_at
}
OfertaComercial --> RecursoConocimiento : "vincula recurso"
OfertaComercial --> EdicionCohorte : "vincula edicion"
```

**Fuentes del diagrama**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

**Fuentes de sección**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts (oferta-comercial):1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)

### Content-type `edicion-cohorte`

El content-type representa fechas, cupos, instructores y sedes de talleres presenciales o cohortes. Usa draft-and-publish y notifica invalidación de caché tras crear, actualizar o eliminar.

Campos esenciales:

| Campo | Tipo | Comportamiento |
|---|---|---|
| `codigo` | string | Obligatorio. |
| `titulo` | string | Opcional. |
| `programa` | relación | Vincula a `programa`. |
| `fecha_inicio` | datetime | Ventana de inicio. |
| `fecha_fin` | datetime | Ventana de fin. |
| `horario_texto` | string | Información horaria. |
| `ubicacion_o_url` | string | Ubicación física o enlace. |
| `cupo_maximo` | integer | Mínimo uno. |
| `instructor_nombre` | string | Nombre del instructor. |
| `reservas_aliado_id` | string | Aliado de reservas. |
| `reservas_recurso_slug` | string | Slug de reservas. |
| `estado` | enumeración | Valores: `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada`. |
| `tipo_evento` | enumeración | Valores: `taller`, `cohorte`, `evento`, `jornada`, `actividad`. |
| `modalidad` | enumeración | Valores: `presencial`, `virtual`, `hibrido`. |
| `requiere_qr` | boolean | Por defecto verdadero. |
| `agenda_sesiones_json` | json | Configuración opcional. |
| `config_disponibilidad_json` | json | Configuración opcional. |
| `notas_logistica` | text | Notas opcionales. |
| `sincronizado_reservas_at` | datetime | Marca de sincronización. |
| `recurso` | relación | Vincula a `recurso-conocimiento`. |
| `ofertas` | relación | Relación inversa con ofertas. |
| `matriculas` | relación | Relación inversa con matrículas. |
| `concesiones` | relación | Relación inversa con concesiones. |

**Fuentes de sección**
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [lifecycles.ts (edicion-cohorte):1-8](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts#L1-L8)

## Flujo de disponibilidad, release readiness y sincronización con reservas

### Cómo interactúa `release_readiness` con la oferta comercial

`evaluateReleaseReadiness` evalúa varios factores:

- El recurso debe estar publicado.
- La licencia debe estar definida.
- Debe existir una versión vigente publicada.
- Debe existir una oferta comercial.
- La oferta no puede tener `preventa` en V1.
- La oferta debe tener `disponibilidad_comercial = disponible`.
- La oferta debe definir `version_scope`.
- Para recursos descargables o con modalidad descargable, deben existir activos privados reales.

Si alguna condición falla, `eligible` es falso y `blockers` contiene razones específicas. El endpoint de ofertas impide establecer `disponibilidad_comercial = disponible` cuando `eligible` es falso.

```mermaid
flowchart TD
Input["Input de readiness"] --> Recurso{"recurso publicado?"}
Recurso --> |No| Blocker1["recurso_no_publicado"]
Recurso --> |Sí| Licencia{"licencia definida?"}
Licencia --> |No| Blocker2["licencia_no_definida"]
Licencia --> |Sí| Version{"version vigente publicada?"}
Version --> |No| Blocker3["sin_version_vigente_publicada"]
Version --> |Sí| Oferta{"oferta comercial?"}
Oferta --> |No| Blocker4["sin_oferta_comercial"]
Oferta --> |Sí| Disponibilidad{"disponibilidad_comercial es disponible?"}
Disponibilidad --> |No| Blocker5["bloqueador por disponibilidad"]
Disponibilidad --> |Sí| Scope{"version_scope definido?"}
Scope --> |No| Blocker6["politica_version_no_definida"]
Scope --> |Sí| Activos{"activos privados reales?"}
Activos --> |No| Blocker7["sin_activos_privados_reales"]
Activos --> |Sí| Eligible["eligible = true"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

**Fuentes de sección**
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [ofertas.ts:85-99](file://src/pages/api/operacion/recursos/ofertas.ts#L85-L99)

### Ciclo de sincronización con el catálogo público y reservas

La sincronización con reservas ocurre cuando:

- La oferta no es gratuita, o
- La oferta tiene `reservas_recurso_slug`.

El proceso construye un payload con nombre, slug, tipo, origen, precio, moneda, comisión, estado de publicación, capacidad, configuración de disponibilidad, URL pública y metadatos. Luego llama al endpoint de sincronización de reservas. Si la operación es exitosa, actualiza `sincronizado_reservas_at` en la edición.

El slug de reservas se resuelve en este orden:

1. `edicion.reservas_recurso_slug`.
2. `oferta.reservas_recurso_slug`.
3. `recurso.reservas_recurso_slug`.
4. Derivado de `recurso.slug` cuando no hay edición.

**Fuentes de sección**
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [ofertas.ts:110-118](file://src/pages/api/operacion/recursos/ofertas.ts#L110-L118)
- [ediciones.ts:208-221](file://src/pages/api/operacion/recursos/ediciones.ts#L208-L221)

### Selección de oferta por contexto

`selectOfferForRequest` permite seleccionar una oferta por:

- `offerCode`.
- `edicionCodigo`.
- Preferencia gratuita.
- Oferta con `disponibilidad_comercial = disponible`.
- Primera oferta disponible.

Esto permite que aula y matrícula resuelvan la oferta correcta según el contexto `(subject_key, programa, edicion)`.

**Fuentes de sección**
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)

## Análisis de dependencias

Las dependencias principales son:

- Los endpoints operativos dependen de autenticación de operador.
- Las ofertas dependen del cargador de paquete de recurso y de la lógica de dominio.
- Las ediciones dependen del cargador, de la construcción de payload y de la sincronización con reservas.
- La sincronización depende de constantes de entorno y del servicio de reservas.

```mermaid
graph LR
Ofertas["ofertas.ts"] --> Auth["operacion-recursos-auth.ts"]
Ofertas --> Loader["kh-resource-loader.ts"]
Ofertas --> Domain["kh-domain-core.mjs"]
Ofertas --> Reservas["reservas-sync.ts"]
Ediciones["ediciones.ts"] --> Auth
Ediciones --> Loader
Ediciones --> Reservas
Loader --> Domain
Reservas --> Domain
```

**Fuentes del diagrama**
- [ofertas.ts:1-8](file://src/pages/api/operacion/recursos/ofertas.ts#L1-L8)
- [ediciones.ts:1-13](file://src/pages/api/operacion/recursos/ediciones.ts#L1-L13)
- [kh-resource-loader.ts:1-2](file://src/lib/kh-resource-loader.ts#L1-L2)
- [reservas-sync.ts:1-7](file://src/lib/reservas-sync.ts#L1-L7)

**Fuentes de sección**
- [operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación limitada para evitar cargas masivas innecesarias.
- La consulta de ediciones hace llamadas paralelas a concesiones, matrículas y disponibilidad de reservas.
- La sincronización con reservas tiene timeouts explícitos para evitar bloqueos prolongados.
- La invalidación de caché se dispara tras cambios en ediciones.
- La selección de oferta es una búsqueda lineal sobre el array de ofertas del paquete cargado.

Para optimizar:

- Mantener el número de ofertas por recurso razonable.
- Usar `recursoDocumentId` cuando se conoce el identificador exacto.
- Evitar sincronizaciones repetidas sin cambios reales.
- Revisar logs de auditoría y resultados de sincronización para detectar cuellos de botella.

[No se añaden fuentes porque esta sección ofrece orientación general]

## Guía de solución de errores comunes

### Oferta activa sin versión disponible

**Síntoma:** error `resource_not_ready` al intentar activar una oferta como `disponible`.

**Causa:** `release_readiness.eligible` es falso.

**Acciones recomendadas:**

1. Verificar que el recurso tenga `estado_editorial = publicado`.
2. Verificar que exista una versión vigente publicada.
3. Verificar que existan activos privados reales si el recurso es descargable.
4. Verificar que la oferta tenga `version_scope` definido.
5. Reintentar después de corregir los bloqueadores indicados en `blockers`.

**Fuentes de sección**
- [ofertas.ts:85-99](file://src/pages/api/operacion/recursos/ofertas.ts#L85-L99)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

### Fecha de inicio futura incorrecta

**Síntoma:** la edición no aparece disponible o la sincronización con reservas no refleja la ventana esperada.

**Causa:** `fecha_inicio` o `fecha_fin` no coinciden con la ventana real o con la configuración de disponibilidad.

**Acciones recomendadas:**

1. Verificar `fecha_inicio` y `fecha_fin` en la edición.
2. Verificar `config_disponibilidad_json` si se usa configuración avanzada.
3. Ejecutar `action=sync` para recalcular capacidad y sincronizar con reservas.
4. Consultar el campo `sincronizado_reservas_at` para confirmar la última sincronización exitosa.

**Fuentes de sección**
- [ediciones.ts:268-307](file://src/pages/api/operacion/recursos/ediciones.ts#L268-L307)
- [schema.json (edicion-cohorte):27-32](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L27-L32)

### Cohorte inexistente

**Síntoma:** error al sincronizar o consultar una edición.

**Causa:** `edicionDocumentId` inválido o edición no encontrada.

**Acciones recomendadas:**

1. Confirmar que la edición existe en Strapi.
2. Usar `GET` con `recursoSlug` o `recursoDocumentId` para listar ediciones válidas.
3. Usar el `documentId` devuelto por la consulta.
4. Reintentar `action=sync` con el identificador correcto.

**Fuentes de sección**
- [ediciones.ts:268-278](file://src/pages/api/operacion/recursos/ediciones.ts#L268-L278)

### Discrepancia entre oferta comercial y estado editorial

**Síntoma:** la oferta dice `disponible`, pero el recurso no está listo para publicación comercial.

**Causa:** la oferta y el estado editorial están desalineados.

**Acciones recomendadas:**

1. Verificar `estado_editorial` del recurso.
2. Verificar `disponibilidad_comercial` de la oferta.
3. Ejecutar `release_readiness` implícito al intentar cambiar a `disponible`.
4. Corregir primero el estado editorial o los activos antes de activar la oferta.

**Fuentes de sección**
- [ofertas.ts:85-99](file://src/pages/api/operacion/recursos/ofertas.ts#L85-L99)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

### Preventa bloqueada en V1

**Síntoma:** error `presale_disabled_v1`.

**Causa:** el endpoint y el ciclo de vida de Strapi prohíben `preventa` en V1.

**Acciones recomendadas:**

1. Cambiar `disponibilidad_comercial` a `pausada`, `disponible`, `agotada` o `retirada`.
2. Esperar soporte futuro si la estrategia comercial requiere preventa.

**Fuentes de sección**
- [ofertas.ts:29-34](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L34)
- [lifecycles.ts (oferta-comercial):12-15](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L12-L15)

### Ejemplos conceptuales

#### Oferta gratuita

Una oferta gratuita debe tener `es_gratuita = true`. El endpoint fuerza `precio_cop = 0`. La sincronización con reservas puede omitirse si no hay `reservas_recurso_slug`.

#### Oferta paga

Una oferta paga debe tener `es_gratuita = false` y `precio_cop > 0`. Debe cumplir `release_readiness` antes de activarse como `disponible`.

#### Edición cerrada

Una edición cerrada puede tener `estado = llena` o `finalizada`. La capacidad activa se calcula combinando concesiones y matrículas.

#### Recurso sin oferta válida

Si no hay oferta, `release_readiness` añade `sin_oferta_comercial`. El recurso no puede publicarse comercialmente hasta que exista una oferta válida.

[No se añaden fuentes porque estos ejemplos son ilustrativos y no analizan líneas específicas]

## Conclusión

Las ofertas comerciales y las ediciones de cohorte forman un par estrecho: la oferta define condiciones comerciales y la edición define ventana, cupo y contexto operativo. El endpoint de ofertas protege la publicación comercial mediante `release_readiness`, mientras que el endpoint de ediciones orquesta la creación, actualización, sincronización y eliminación de cohortes.

Para operar correctamente:

- Validar siempre `recursoSlug`, `codigo`, `version_scope` y `disponibilidad_comercial`.
- Asegurar que `release_readiness` sea verdadero antes de activar una oferta.
- Usar `action=sync` para mantener coherencia con reservas.
- Revisar bloqueadores ante errores de publicación.
- Mantener alineados estado editorial, oferta comercial y ventana de la edición.

Este modelo permite ofrecer recursos gratuitos, pagos, cohortes presenciales o virtuales y recursos sin oferta válida, manteniendo consistencia entre el catálogo público, el servicio de reservas y la experiencia de matrícula.

[No se añaden fuentes porque esta sección resume sin analizar archivos específicos]