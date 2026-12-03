# Gobernanza editorial y política de publicación mínima

<cite>
**Archivos referenciados en este documento**
- [gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
- [kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [readiness.ts](file://src/pages/api/operacion/recursos/readiness.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con gobernanza](#estructura-del-proyecto-relacionada-con-gobernanza)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del endpoint de gobernanza](#analisis-detallado-del-endpoint-de-gobernanza)
6. [Relación con release_readiness y contratos API vigentes](#relacion-con-release_readiness-y-contratos-api-vigentes)
7. [Ejemplos operativos](#ejemplos-operativos)
8. [Auditoría, trazabilidad y resolución de conflictos](#auditoria-trazabilidad-y-resolucion-de-conflictos)
9. [Escalado según los gates KH-01 a KH-09](#escalado-segun-los-gates-kh-01-a-kh-09)
10. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
11. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
12. [Conclusión](#conclusion)

## Introducción

Este documento describe la gobernanza editorial de recursos y la política de publicación mínima implementada por el BFF Astro 7 que sirve `formacion.iwage.co`. El punto central es el endpoint `GET` y `POST` de `src/pages/api/operacion/recursos/gobernanza.ts`, que actúa como puerta de control entre:

- La sesión de operador autenticada.
- Los roles editoriales derivados de `kh-governance-core.mjs`.
- El estado editorial, la madurez técnica y el estado de producción de un recurso en Strapi.
- La compuerta pedagógica definida por el modelo pedagógico de misiones.
- La Ficha Estándar de Producción de 22 campos.
- `release_readiness`, las ofertas comerciales y la sincronización con reservas.
- El registro inmutable de auditoría editorial.

El sistema no debe entenderse como una sola aplicación: el BFF ejecuta la lógica de gobernanza y Strapi mantiene los datos persistentes. Las reglas normativas están documentadas en `docs/kh-00`, especialmente en `CONTRATOS-API-VIGENTES.md`, y el modelo pedagógico se define en `docs/kh-ped-01`.

## Estructura del proyecto relacionada con gobernanza

La gobernanza editorial se apoya en varios archivos con responsabilidades claras:

| Archivo | Responsabilidad principal |
|---|---|
| `src/pages/api/operacion/recursos/gobernanza.ts` | Endpoint operativo de lectura y escritura de estados editoriales, ficha 22, compuerta pedagógica, madurez y estado de producción. |
| `src/lib/kh-governance-core.mjs` | Roles editoriales, capacidades, matriz de permisos, transiciones editoriales, compuerta pedagógica, ficha 22, detección VAK y construcción del payload de auditoría. |
| `src/lib/kh-governance-audit.ts` | Carga del paquete editable de recurso, escritura y listado de registros editoriales en Strapi. |
| `src/lib/kh-resource-loader.ts` | Carga del paquete de recurso, versiones, activos, ofertas, ediciones y programa; selección de oferta y evaluación de `release_readiness`. |
| `src/pages/api/operacion/recursos/readiness.ts` | Endpoint auxiliar para consultar `release_readiness` sin ejecutar cambios editoriales. |
| `src/lib/operacion-recursos-auth.ts` | Autenticación de operador, respuesta JSON uniforme, comprobación de alcance por marca y comprobación granular de capacidad editorial. |
| `docs/kh-00/CONTRATOS-API-VIGENTES.md` | Contratos API vigentes, formato de error estándar, elegibilidad comercial y protección de activos privados. |

```mermaid
graph TB
Operador["Operador editorial<br/>Sesión formacion_op_session"] --> BFF["BFF Astro 7<br/>gobernanza.ts"]
BFF --> Core["kh-governance-core.mjs<br/>Roles, capacidades y transiciones"]
BFF --> Audit["kh-governance-audit.ts<br/>Registro editorial"]
BFF --> Loader["kh-resource-loader.ts<br/>Paquete de recurso y release_readiness"]
BFF --> Auth["operacion-recursos-auth.ts<br/>Autenticación y permisos"]
BFF --> Strapi["Strapi 5<br/>recursos-conocimiento<br/>registros-editoriales"]
BFF --> Reservas["Reservas<br/>sincronización opcional"]
```

**Fuentes del diagrama**
- [gobernanza.ts:1-32](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L32)
- [kh-governance-core.mjs:1-61](file://src/lib/kh-governance-core.mjs#L1-L61)
- [kh-governance-audit.ts:1-47](file://src/lib/kh-governance-audit.ts#L1-L47)
- [kh-resource-loader.ts:1-12](file://src/lib/kh-resource-loader.ts#L1-L12)
- [operacion-recursos-auth.ts:1-13](file://src/lib/operacion-recursos-auth.ts#L1-L13)

**Fuentes de sección**
- [gobernanza.ts:1-32](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L32)
- [kh-governance-core.mjs:1-61](file://src/lib/kh-governance-core.mjs#L1-L61)
- [kh-governance-audit.ts:1-47](file://src/lib/kh-governance-audit.ts#L1-L47)
- [kh-resource-loader.ts:1-12](file://src/lib/kh-resource-loader.ts#L1-L12)
- [operacion-recursos-auth.ts:1-13](file://src/lib/operacion-recursos-auth.ts#L1-L13)
- [CONTRATOS-API-VIGENTES.md:1-17](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L17)

## Componentes centrales

### Punto de entrada operativo

El archivo `gobernanza.ts` expone dos operaciones:

- `GET`: devuelve información de gobernanza para un recurso específico o un tablero filtrado por marca y estado editorial.
- `POST`: ejecuta acciones editoriales como transición de estado, actualización de madurez, actualización de estado de producción y guardado de ficha/checklist.

Ambas operaciones requieren una sesión de operador válida antes de acceder al recurso.

**Fuentes de sección**
- [gobernanza.ts:42-189](file://src/pages/api/operacion/recursos/gobernanza.ts#L42-L189)
- [gobernanza.ts:191-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L599)

### Núcleo de gobernanza

`kh-governance-core.mjs` contiene la norma editorial:

- `EDITORIAL_ROLES` define nueve roles editoriales y operativos por marca.
- `ROLE_CAPABILITIES_MATRIX` asigna capacidades específicas a cada rol.
- `EDITORIAL_TRANSITIONS` modela el flujo normativo desde borrador hasta publicado, actualización, archivo y retiro.
- `evaluateEditorialTransition` aplica todas las reglas previas antes de permitir un cambio.
- `evaluatePedagogicalGate` evalúa los ocho criterios pedagógicos y rechaza contenido prohibido tipo VAK.
- `evaluateFicha22Completeness` calcula cuántos de los 22 campos de la ficha de producción están resueltos.
- `evaluateMaturityTransition` permite cambiar `madurez_tecnica` sin alterar el estado editorial ni la disponibilidad comercial.

**Fuentes de sección**
- [kh-governance-core.mjs:19-61](file://src/lib/kh-governance-core.mjs#L19-L61)
- [kh-governance-core.mjs:123-164](file://src/lib/kh-governance-core.mjs#L123-L164)
- [kh-governance-core.mjs:169-192](file://src/lib/kh-governance-core.mjs#L169-L192)
- [kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)
- [kh-governance-core.mjs:514-563](file://src/lib/kh-governance-core.mjs#L514-L563)
- [kh-governance-core.mjs:565-612](file://src/lib/kh-governance-core.mjs#L565-L612)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [kh-governance-core.mjs:743-780](file://src/lib/kh-governance-core.mjs#L743-L780)

### Auditoría editorial

`kh-governance-audit.ts` separa la carga del paquete editable de la persistencia de auditoría:

- `loadEditableResourceBundle` intenta primero la versión publicada y luego el borrador, eligiendo la más reciente cuando existen ambas.
- `recordGovernanceAudit` construye un payload canónico y lo escribe en la colección `registros-editoriales` de Strapi.
- `listGovernanceAudit` filtra por recurso, marca, acción y operador, aplicando nuevamente el filtro de alcance por marca.

**Fuentes de sección**
- [kh-governance-audit.ts:6-31](file://src/lib/kh-governance-audit.ts#L6-L31)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [kh-governance-audit.ts:49-87](file://src/lib/kh-governance-audit.ts#L49-L87)

### Paquete de recurso y release_readiness

`kh-resource-loader.ts` consolida la vista de publicación mínima:

- `loadKnowledgeResourceBundle` recupera recurso, versiones, activos, ofertas, ediciones y programa.
- `selectOfferForRequest` selecciona la oferta relevante por código, edición o disponibilidad comercial.
- `evaluateBundleReadiness` delega en `evaluateReleaseReadiness` del núcleo de dominio para decidir si el recurso cumple condiciones mínimas antes de adquirirlo o publicarlo.

**Fuentes de sección**
- [kh-resource-loader.ts:4-12](file://src/lib/kh-resource-loader.ts#L4-L12)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

### Autenticación y permisos de operación

`operacion-recursos-auth.ts` protege el endpoint:

- `requireOperator` valida la cookie `formacion_op_session` y devuelve `401 Unauthorized` si no hay sesión.
- `assertOperatorBrandScope` verifica que el operador tenga alcance sobre la marca o programa del recurso.
- `assertOperatorCapability` combina alcance de marca y capacidad editorial específica.

**Fuentes de sección**
- [operacion-recursos-auth.ts:1-13](file://src/lib/operacion-recursos-auth.ts#L1-L13)
- [operacion-recursos-auth.ts:15-25](file://src/lib/operacion-recursos-auth.ts#L15-L25)
- [operacion-recursos-auth.ts:27-38](file://src/lib/operacion-recursos-auth.ts#L27-L38)
- [operacion-recursos-auth.ts:40-59](file://src/lib/operacion-recursos-auth.ts#L40-L59)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant UI as "Interfaz operativa"
participant BFF as "gobernanza.ts"
participant Auth as "operacion-recursos-auth.ts"
participant Core as "kh-governance-core.mjs"
participant Audit as "kh-governance-audit.ts"
participant Loader as "kh-resource-loader.ts"
participant Strapi as "Strapi 5"
UI->>BFF : "POST transition_editorial"
BFF->>Auth : "requireOperator(request)"
Auth-->>BFF : "sesión de operador"
BFF->>Audit : "loadEditableResourceBundle"
Audit->>Strapi : "cargar recurso y versiones"
Strapi-->>Audit : "paquete de recurso"
Audit-->>BFF : "bundle y estado Strapi"
BFF->>Core : "evaluateEditorialTransition"
Core-->>BFF : "transición permitida o bloqueo"
BFF->>Strapi : "actualizar estado_editorial y gobernanza_json"
BFF->>Audit : "recordGovernanceAudit"
Audit->>Strapi : "crear registro editorial"
BFF-->>UI : "acción, recurso, readiness y auditRecord"
```

**Fuentes del diagrama**
- [gobernanza.ts:191-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L362)
- [kh-governance-audit.ts:6-47](file://src/lib/kh-governance-audit.ts#L6-L47)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)

## Análisis detallado del endpoint de gobernanza

### GET: lectura de contexto editorial

La ruta `GET` acepta `recursoSlug`, `marcaSlug` y `estadoEditorial`. Cuando se indica un recurso, devuelve:

- Datos del operador y sus roles editoriales normalizados.
- Estado editorial, madurez técnica, estado de producción y licencia.
- Evaluación de la compuerta pedagógica.
- Completitud de la Ficha Estándar de Producción de 22 campos.
- `release_readiness` para la oferta seleccionada.
- Transiciones permitidas según la sesión y el recurso.
- Historial de auditoría editorial.

Cuando no se indica un recurso, devuelve un listado consolidado de recursos publicados y borradores, agrupado por `documentId`, filtrado por alcance de marca y programado para mostrar el tablero de gobernanza.

```mermaid
flowchart TD
Inicio["GET /api/operacion/recursos/gobernanza"] --> Autenticar["Validar sesión de operador"]
Autenticar --> TieneRecurso{"¿Se proporcionó recursoSlug?"}
TieneRecurso --> |Sí| CargarPaquete["Cargar paquete editable de recurso"]
CargarPaquete --> AlcanceMarca{"¿El operador tiene alcance por marca o programa?"}
AlcanceMarca --> |No| RechazarAlcance["Devolver 403 por alcance de marca"]
AlcanceMarca --> |Sí| EvaluarCompuerta["Evaluar compuerta pedagógica"]
EvaluarCompuerta --> EvaluarFicha["Evaluar completitud de Ficha 22"]
EvaluarFicha --> EvaluarReadiness["Evaluar release_readiness"]
EvaluarReadiness --> ListarTransiciones["Listar transiciones permitidas"]
ListarTransiciones --> DevolverRecurso["Devolver contexto editorial completo"]
TieneRecurso --> |No| ListarTablero["Consultar publicados, borradores e historial"]
ListarTablero --> FiltrarPorMarca["Filtrar por marca y estado editorial"]
FiltrarPorMarca --> DevolverTablero["Devolver tabla de gobernanza"]
```

**Fuentes del diagrama**
- [gobernanza.ts:42-189](file://src/pages/api/operacion/recursos/gobernanza.ts#L42-L189)

**Fuentes de sección**
- [gobernanza.ts:42-189](file://src/pages/api/operacion/recursos/gobernanza.ts#L42-L189)

### POST: ejecución de acciones editoriales

La ruta `POST` procesa cuatro acciones principales:

| Acción | Propósito | Bloqueo principal |
|---|---|---|
| `transition_editorial` | Cambiar el estado editorial según el flujo normativo. | Transición prohibida, falta de rol, observaciones obligatorias, compuerta pedagógica incompleta o aprobación técnica requerida. |
| `update_maturity` | Actualizar `madurez_tecnica` sin cambiar el estado editorial. | Nivel inválido, falta de rol `update_maturity` u observaciones técnicas. |
| `update_production` | Actualizar `estado_produccion`. | Falta de capacidad `UPDATE_PRODUCTION_STATE` o valor no permitido. |
| `save_checklist` o `update_ficha_22` | Guardar ficha 22, criterios técnicos o compuerta pedagógica. | Rol insuficiente, contenido VAK prohibido o intento de aprobar compuerta sin permiso. |

#### Flujo de transición editorial

```mermaid
flowchart TD
Entrada["POST action = transition_editorial"] --> CargarRecurso["Cargar paquete editable"]
CargarRecurso --> ValidarAlcance["Verificar alcance por marca"]
ValidarAlcance --> EvaluarTransicion["evaluateEditorialTransition"]
EvaluarTransicion --> Permitida{"¿Transición permitida?"}
Permitida --> |No| RespuestaError["Devolver código, estado y mensaje de bloqueo"]
Permitida --> |Sí| ConstruirGob["Construir gobernanza_json y última transición"]
ConstruirGob --> EscribirStrapi["Actualizar recurso en Strapi"]
EscribirStrapi --> RegistrarAuditoria["Crear registro editorial"]
RegistrarAuditoria --> SincronizarReservas["Sincronizar con reservas si aplica"]
SincronizarReservas --> RespuestaExito["Devolver acción, recurso, readiness y auditRecord"]
```

**Fuentes del diagrama**
- [gobernanza.ts:227-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L362)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)

**Fuentes de sección**
- [gobernanza.ts:191-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L599)

### Permisos por marca y programa

Los permisos se resuelven en tres capas:

1. **Capa de sesión:** `requireOperator` exige `formacion_op_session`.
2. **Capa de alcance:** `operatorMatchesResourceBrand` permite acceso total a `superadmin`, coincidencia directa por `marca.slug`, coincidencia por `programa_aprendizaje.slug` o coincidencia explícita por `*`.
3. **Capa de capacidad:** `hasOperatorCapability` cruza el rol editorial con `ROLE_CAPABILITIES_MATRIX` y vuelve a aplicar el alcance por marca o programa.

Esto significa que un operador puede tener múltiples marcas o programas asignados y solo podrá editar recursos cuyo ámbito esté incluido en su sesión.

**Fuentes de sección**
- [kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [operacion-recursos-auth.ts:27-59](file://src/lib/operacion-recursos-auth.ts#L27-L59)

### Respuesta de cumplimiento o bloqueo

Las respuestas siguen el contrato estándar definido en los contratos API vigentes:

- Éxito: `{ ok: true, ... }`.
- Error: `{ ok: false, error: "...", code: "..." }`.
- Estados HTTP relevantes: `400` para entradas inválidas, `401` para sesión ausente, `403` para alcance o rol insuficiente, `409` para conflicto editorial o bloques normativos, `404` para recurso no encontrado y `500` para errores inesperados.

Los códigos más importantes para gobernanza son:

| Código | Significado |
|---|---|
| `unauthorized` | No hay sesión de operador válida. |
| `operator_brand_forbidden` | El operador no tiene alcance por marca o programa. |
| `editorial_role_forbidden` | El rol editorial no tiene la capacidad requerida. |
| `same_editorial_state` | El recurso ya está en ese estado editorial. |
| `invalid_editorial_transition` | La transición no existe o viola el flujo normativo. |
| `observations_required` | Se exigen observaciones para esa transición. |
| `technical_criteria_required` | Se exigen criterios u observaciones de revisión técnica. |
| `pedagogical_gate_failed` | La compuerta pedagógica no está completa. |
| `self_approval_forbidden` | Segregación de funciones impide autoaprobación. |
| `vak_forbidden` | Contenido VAK o neuromito prohibido detectado. |

**Fuentes de sección**
- [gobernanza.ts:246-256](file://src/pages/api/operacion/recursos/gobernanza.ts#L246-L256)
- [gobernanza.ts:480-496](file://src/pages/api/operacion/recursos/gobernanza.ts#L480-L496)
- [kh-governance-core.mjs:630-737](file://src/lib/kh-governance-core.mjs#L630-L737)
- [CONTRATOS-API-VIGENTES.md:7-13](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L7-L13)

## Relación con release_readiness y contratos API vigentes

`release_readiness` no es solo un campo visual. Es el filtro de elegibilidad comercial y de publicación mínima que conecta la gobernanza editorial con el catálogo público y la adquisición.

En `gobernanza.ts`, `evaluateBundleReadiness` se llama tanto en la lectura como después de una transición editorial. En `readiness.ts`, el endpoint `GET /api/operacion/recursos/readiness` expone esa evaluación sin modificar el recurso.

Los contratos API vigentes establecen que:

- El catálogo público proyecta ofertas activas cuya disponibilidad visible se calcula mediante `release_readiness` en el backend.
- La adquisición gratuita rechaza con `409 Conflict` y `code: "resource_not_ready"` si la oferta o sus activos obligatorios no cumplen `release_readiness`.
- El checkout también valida `release_readiness` antes de crear orden o reserva.
- La subida de activos activa la evaluación de `release_readiness` sin sobrescribir versiones publicadas previas.

```mermaid
flowchart LR
Recurso["Recurso en Strapi"] --> Paquete["Paquete de recurso"]
Paquete --> Oferta["Oferta comercial seleccionada"]
Paquete --> Version["Versión vigente y activos"]
Paquete --> Edicion["Ediciones de cohorte"]
Oferta --> Readiness["evaluateReleaseReadiness"]
Version --> Readiness
Edicion --> Readiness
Readiness --> Catalogo["Catálogo público"]
Readiness --> Adquisicion["Adquisición gratuita"]
Readiness --> Checkout["Checkout y disponibilidad"]
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)
- [readiness.ts:15-35](file://src/pages/api/operacion/recursos/readiness.ts#L15-L35)
- [CONTRATOS-API-VIGENTES.md:17-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L38)
- [CONTRATOS-API-VIGENTES.md:94-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L94-L98)

**Fuentes de sección**
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)
- [readiness.ts:1-40](file://src/pages/api/operacion/recursos/readiness.ts#L1-L40)
- [CONTRATOS-API-VIGENTES.md:17-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L38)
- [CONTRATOS-API-VIGENTES.md:94-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L94-L98)

## Ejemplos operativos

### Recurso aprobado para publicación

Un recurso llega a `revision_editorial` con:

- Compuerta pedagógica aprobada.
- Ficha 22 con campos suficientes.
- Oferta comercial disponible.
- `release_readiness` positivo.
- Un operador con la capacidad `APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH`.

El endpoint responde con `action: "publicacion"`, actualiza `estado_editorial` a `publicado`, guarda la última transición, registra la auditoría y reevalúa `release_readiness`. Si la oferta no es gratuita o requiere reservas, también intenta sincronizar con el servicio de reservas.

**Fuentes de sección**
- [gobernanza.ts:227-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L362)
- [kh-governance-core.mjs:351-359](file://src/lib/kh-governance-core.mjs#L351-L359)

### Recurso bloqueado por metadatos incompletos

Si un operador intenta publicar directamente desde `borrador` pero la compuerta pedagógica no cumple los ocho criterios, `evaluateEditorialTransition` devuelve `pedagogical_gate_failed`. El error incluye:

- El número de criterios cumplidos.
- El total de criterios.
- La lista de criterios faltantes.
- Posibles coincidencias VAK.

El recurso permanece en su estado original y no se escribe ninguna transición editorial.

**Fuentes de sección**
- [gobernanza.ts:235-256](file://src/pages/api/operacion/recursos/gobernanza.ts#L235-L256)
- [kh-governance-core.mjs:706-723](file://src/lib/kh-governance-core.mjs#L706-L723)

### Recurso rechazado por falta de versión activa

Si el paquete de recurso no se encuentra, `loadEditableResourceBundle` devuelve `null` y el endpoint responde con `404` y `error: "Recurso no encontrado."`. Si `release_readiness` falla en rutas de adquisición o checkout, los contratos API vigentes exigen `409 Conflict` con `code: "resource_not_ready"`. Esto protege la publicación mínima: un recurso sin versión vigente, activos obligatorios o oferta elegible no debe exponerse como adquirible.

**Fuentes de sección**
- [gobernanza.ts:211-215](file://src/pages/api/operacion/recursos/gobernanza.ts#L211-L215)
- [kh-governance-audit.ts:6-31](file://src/lib/kh-governance-audit.ts#L6-L31)
- [CONTRATOS-API-VIGENTES.md:31-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L31-L38)

## Auditoría, trazabilidad y resolución de conflictos

Cada cambio editorial importante genera un registro en `registros-editoriales`. El payload incluye:

- Clave de evento `gov:<slug>:<accion>:<timestamp>:<nonce>`.
- Identificador y título del recurso.
- Marca asociada.
- Acción editorial.
- Usuario actor, rol base y primer rol editorial.
- Estados anteriores y nuevos de editorial, madurez y producción.
- Observaciones.
- Snapshot de la compuerta pedagógica.
- Metadatos opcionales.

La trazabilidad por operador se garantiza porque el actor, el rol editorial y la marca siempre se registran junto con la acción. El historial se filtra nuevamente por alcance de marca al leerlo, evitando que un operador vea auditoría de otras marcas sin permiso.

```mermaid
classDiagram
class RegistroEditorial {
+string event_key
+string recurso_slug
+string recurso_titulo
+string marca_slug
+string accion
+string actor_username
+string actor_role
+string editorial_role
+string estado_editorial_anterior
+string estado_editorial_nuevo
+string madurez_anterior
+string madurez_nueva
+string observaciones
+json snapshot_compuerta_json
+json metadata_json
+datetime ocurrido_at
}
class Operador {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
}
class Recurso {
+string documentId
+string slug
+string titulo
+string marca_slug
+string estado_editorial
+string madurez_tecnica
+string estado_produccion
}
Operador --> RegistroEditorial : "crea"
Recurso --> RegistroEditorial : "referencia"
```

**Fuentes del diagrama**
- [kh-governance-core.mjs:782-823](file://src/lib/kh-governance-core.mjs#L782-L823)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [kh-governance-audit.ts:49-87](file://src/lib/kh-governance-audit.ts#L49-L87)

### Resolución de conflictos entre marcas

Los conflictos entre marcas se resuelven antes de escribir:

1. `requireOperator` valida la sesión.
2. `loadEditableResourceBundle` carga el recurso más reciente entre borrador y publicado.
3. `assertOperatorBrandScope` comprueba que el operador tenga alcance por marca o programa.
4. `hasOperatorCapability` verifica la capacidad editorial específica.
5. `operatorMatchesResourceBrand` vuelve a validar el alcance en consultas de listado y auditoría.

Si un operador intenta editar un recurso de otra marca, la respuesta es `403 operator_brand_forbidden`. Si tiene alcance pero no la capacidad, la respuesta es `403 editorial_role_forbidden`.

**Fuentes de sección**
- [gobernanza.ts:211-220](file://src/pages/api/operacion/recursos/gobernanza.ts#L211-L220)
- [kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)
- [operacion-recursos-auth.ts:27-59](file://src/lib/operacion-recursos-auth.ts#L27-L59)

## Escalado según los gates KH-01 a KH-09

Los gates KH-01 a KH-09 son evidencia normativa y de salida, no métodos directos invocados desde `gobernanza.ts`. Sin embargo, la implementación refleja decisiones normativas clave:

| Gate | Relación con gobernanza editorial |
|---|---|
| KH-01 | Define identidad, concesiones y seguridad de acceso; la sesión `formacion_op_session` y el alcance por marca son parte de esta capa. |
| KH-02 | Afecta identidad y versionado; la auditoría usa `event_key` único y el paquete de recurso agrupa versiones. |
| KH-03 | Publicación mínima y activos privados; `release_readiness` y `sha256` protegen la publicación mínima. |
| KH-04 | URLs canónicas y compatibilidad; el catálogo público proyecta campos estables y nunca expone rutas privadas. |
| KH-05 | Reconciliación y migración; la carga de paquete de recurso consolida varias colecciones aditivas. |
| KH-06 | Eventos, agenda y check-in; la estructura de eventos y outbox respalda trazabilidad. |
| KH-07 | Gobernanza editorial; transiciones, capacidades y compuerta pedagógica están definidas aquí. |
| KH-08 | Proyectos, portafolio y ecosistema; afecta relaciones y ediciones vinculadas al recurso. |
| KH-09 | Aliados, licencias, comunidad y RAG; la publicación autónoma depende de `tipo_marca`, `nivel_confianza` y `estado_curaduria`. |

La escalada de decisión ocurre cuando:

- La compuerta pedagógica falla → el recurso queda en revisión pedagógica.
- La revisión técnica exige criterios → el revisor técnico debe registrar validación.
- Hay segregación de funciones → quien envió a revisión no puede autoaprobar.
- `release_readiness` falla → el recurso no es elegible para adquisición pública.
- El contenido contiene VAK → la actualización se rechaza inmediatamente.

**Fuentes de sección**
- [kh-governance-core.mjs:119-164](file://src/lib/kh-governance-core.mjs#L119-L164)
- [kh-governance-core.mjs:452-461](file://src/lib/kh-governance-core.mjs#L452-L461)
- [kh-governance-core.mjs:680-723](file://src/lib/kh-governance-core.mjs#L680-L723)
- [CONTRATOS-API-VIGENTES.md:17-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L38)

## Consideraciones de rendimiento

El endpoint optimiza lecturas y escrituras de varias formas:

- Usa `Promise.all` para cargar recursos publicados, borradores e historial en paralelo.
- Agrupa recursos por `documentId` y conserva la versión más reciente por `updatedAt`.
- Limita paginación a 150 elementos por consulta inicial y a 60 entradas de auditoría por defecto.
- Solo sincroniza con reservas cuando la oferta no es gratuita o tiene `reservas_recurso_slug`.
- Relee el paquete de recurso después de la transición para obtener `readiness` actualizado.
- Mantiene `Cache-Control: no-store` en respuestas JSON operativas.

Sin embargo, hay puntos de atención:

- La carga simultánea de publicados y borradores puede duplicar trabajo si el mismo `documentId` aparece en ambos estados.
- El bucle de consolidación por `documentId` recorre listas completas antes de filtrar por marca.
- La evaluación de `release_readiness` se repite tras cada transición editorial.
- El historial de auditoría se limita por página, pero el frontend podría necesitar navegación adicional para auditar grandes volúmenes.

**Fuentes de sección**
- [gobernanza.ts:108-149](file://src/pages/api/operacion/recursos/gobernanza.ts#L108-L149)
- [gobernanza.ts:341-352](file://src/pages/api/operacion/recursos/gobernanza.ts#L341-L352)
- [kh-governance-audit.ts:49-87](file://src/lib/kh-governance-audit.ts#L49-L87)
- [operacion-recursos-auth.ts:8-13](file://src/lib/operacion-recursos-auth.ts#L8-L13)

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401 Unauthorized` | Falta o expiró `formacion_op_session`. | Renovar la sesión de operador antes de operar. |
| `403 operator_brand_forbidden` | El operador no tiene alcance por marca o programa. | Verificar `session.marcas` o `session.programas`. |
| `403 editorial_role_forbidden` | El rol editorial no tiene la capacidad requerida. | Asignar el rol correcto o escalar a director de marca o superadmin. |
| `409 invalid_editorial_transition` | El flujo editorial no permite ese salto. | Usar el flujo `borrador → revision_tecnica → revision_editorial → publicado`. |
| `400 observations_required` | La transición exige observaciones. | Registrar motivo en `observaciones`. |
| `409 technical_criteria_required` | Aprobar revisión técnica sin criterios técnicos. | Registrar criterios técnicos u observaciones de validación. |
| `409 pedagogical_gate_failed` | Compuerta pedagógica incompleta. | Completar los ocho criterios pedagógicos. |
| `400 vak_forbidden` | Contenido VAK o neuromito prohibido. | Eliminar términos prohibidos y revisar ficha y observaciones. |
| `404 Recurso no encontrado` | No existe recurso en borrador ni publicado. | Verificar `recursoSlug` o `recursoDocumentId`. |
| `409 resource_not_ready` | `release_readiness` no cumple condiciones mínimas. | Corregir versión vigente, activos obligatorios u oferta comercial. |

**Fuentes de sección**
- [gobernanza.ts:195-215](file://src/pages/api/operacion/recursos/gobernanza.ts#L195-L215)
- [gobernanza.ts:246-256](file://src/pages/api/operacion/recursos/gobernanza.ts#L246-L256)
- [gobernanza.ts:480-496](file://src/pages/api/operacion/recursos/gobernanza.ts#L480-L496)
- [kh-governance-core.mjs:630-737](file://src/lib/kh-governance-core.mjs#L630-L737)
- [CONTRATOS-API-VIGENTES.md:31-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L31-L38)

## Conclusión

La gobernanza editorial de este proyecto no es solo un cambio de estado en Strapi. Es un flujo normativo que combina:

- Autenticación por operador.
- Roles editoriales derivados de `kh-governance-core.mjs`.
- Permiso por marca y programa.
- Transiciones editoriales explícitas.
- Compuerta pedagógica obligatoria para publicación.
- Ficha Estándar de Producción de 22 campos.
- Madurez técnica independiente del estado editorial.
- `release_readiness` como política de publicación mínima.
- Auditoría inmutable con trazabilidad por operador.
- Protección contra contenido VAK y autoaprobación indebida.

El endpoint `gobernanza.ts` es el coordinador operativo, pero la autoridad real reside en `kh-governance-core.mjs`, en los contratos API vigentes y en la evaluación de `release_readiness`. Cualquier modificación futura debe preservar estos tres pilares para mantener coherencia entre publicación mínima, catálogo público y adquisición segura.