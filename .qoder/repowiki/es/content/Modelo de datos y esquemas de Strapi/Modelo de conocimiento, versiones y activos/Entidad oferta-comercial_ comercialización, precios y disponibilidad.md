# Entidad oferta-comercial: comercialización, precios y disponibilidad

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [lifecycles.ts](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts)
- [oferta-comercial.ts](file://strapi/src/api/oferta-comercial/services/oferta-comercial.ts)
- [oferta-comercial-controller.ts](file://strapi/src/api/oferta-comercial/controllers/oferta-comercial.ts)
- [oferta-comercial-routes.ts](file://strapi/src/api/oferta-comercial/routes/oferta-comercial.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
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

La entidad `oferta-comercial` es el contrato comercial entre un recurso de conocimiento o programa de aprendizaje y el estudiante. Define qué versión se incluye, cuánto cuesta, en qué moneda, durante cuánto tiempo aplica y si está disponible para compra, preventa, pausa o retirada.

El sistema tiene dos entornos separados:

- Un BFF Astro 7 en servidor con renderizado del lado del servidor que sirve el portal público y las rutas API.
- Un Strapi 5 sobre PostgreSQL que almacena los content-types, incluyendo `oferta-comercial`.

La oferta no es solo un precio. Es un filtro que determina:

- Qué versión del recurso se entrega.
- Si el recurso puede adquirir gratis o requiere pago.
- Si debe ir por el flujo de checkout con Wompi o por el flujo gratuito.
- Cómo se sincroniza con Reservas Hub y cómo se expone al catálogo público.

Este documento explica la estructura de datos, las reglas de negocio, la integración con reservas y Wompi, y los errores más comunes al publicar una oferta incompatible con la versión seleccionada o con el estado editorial del recurso.

## Estructura del proyecto

La documentación se centra en tres capas:

| Capa | Responsabilidad | Archivos clave |
|---|---|---|
| Modelo de datos | Campos, relaciones y validación de entrada | `strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json`, `lifecycles.ts` |
| Lógica de selección | Carga del paquete de recurso, elección de oferta y evaluación de disponibilidad | `src/lib/kh-resource-loader.ts` |
| Rutas de comercio | Checkout pagado, disponibilidad de franjas y adquisición gratuita | `src/pages/api/checkout/iniciar.ts`, `src/pages/api/checkout/disponibilidad.ts`, `src/pages/api/recursos/adquirir-gratis.ts`, `src/pages/api/aula/inscribir-gratis.ts`, `src/lib/free-acquisition-handler.ts` |
| Integración externa | Cliente de Reservas Hub, mapeo de marca, slug comercial y sincronización | `src/lib/reservas-sync.ts` |

```mermaid
graph TB
Catalogo["Catálogo público"] --> Oferta["Oferta Comercial"]
Oferta --> Modelo["Modelo Strapi<br/>oferta-comercial"]
Modelo --> Validacion["Validación V1<br/>preventa bloqueada"]
Modelo --> Selector["selectOfferForRequest"]
Selector --> Checkout["Checkout iniciado"]
Selector --> Gratis["Adquisición gratuita"]
Checkout --> Reservas["Reservas Hub"]
Gratis --> Reservas
Reservas --> Wompi["Pasarela Wompi"]
Checkout --> Concesion["Concesión de acceso"]
Gratis --> Concesion
Concesion --> Biblioteca["Biblioteca del estudiante"]
```

**Fuentes del diagrama**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [kh-resource-loader.ts:123-163](file://src/lib/kh-resource-loader.ts#L123-L163)
- [iniciar.ts:73-113](file://src/pages/api/checkout/iniciar.ts#L73-L113)
- [free-acquisition-handler.ts:71-111](file://src/lib/free-acquisition-handler.ts#L71-L111)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

**Fuentes de sección**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

## Componentes principales

### Modelo de oferta comercial

La colección `ofertas_comerciales` no usa borrador ni publicación propia; su ciclo de vida depende del recurso, la versión y la edición asociada.

| Campo | Tipo | Comportamiento |
|---|---|---|
| `codigo` | string único | Identificador canónico de la oferta. |
| `recurso` | relación manyToOne | Vincula la oferta a un `recurso-conocimiento`. |
| `edicion` | relación manyToOne | Vincula la oferta a una `edicion-cohorte`. |
| `titulo` | string requerido | Título visible de la oferta. |
| `es_gratuita` | boolean | Indica si el recurso se adquiere sin pago. |
| `precio_cop` | decimal | Precio expresado en pesos colombianos. |
| `moneda` | string | Moneda oficial; el valor por defecto es `COP`. |
| `disponibilidad_comercial` | enumeración | Valores permitidos: `disponible`, `agotada`, `pausada`, `retirada`, `preventa`. |
| `version_scope` | enumeración requerida | Alcance de versiones: `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | enumeración | Base aplicable cuando `version_scope` es `time_boxed`. |
| `vigencia_dias` | entero mínimo 1 | Obligatorio cuando `version_scope` es `time_boxed`. |
| `entitlement_requerido` | string | Identificador opcional del derecho de acceso. |
| `reservas_recurso_slug` | string | Slug comercial preferente en Reservas Hub. |
| `reservas_aliado_id` | string | Aliado comercial opcional en Reservas Hub. |
| `comision_override_pct` | decimal | Porcentaje de comisión opcional. |
| `condiciones_comerciales_json` | json | Condiciones extensibles. |
| `concesiones` | oneToMany | Relaciones inversas hacia `concesion-acceso`. |

**Fuentes de sección**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)

### Reglas de negocio en el ciclo de vida

Las reglas críticas están en el lifecycle `beforeCreate` y `beforeUpdate`:

1. La modalidad `preventa` está deshabilitada en V1.
2. Una oferta con `version_scope = time_boxed` exige `vigencia_dias >= 1`.
3. Cuando `version_scope` es `time_boxed` y no se define `version_scope_base`, el sistema asigna `minor_updates`.

Esto protege al editor de crear ofertas que el checkout no pueda procesar.

**Fuentes de sección**
- [lifecycles.ts:5-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L5-L39)

### Selección de oferta

La función `selectOfferForRequest` resuelve la oferta desde el paquete cargado por `loadKnowledgeResourceBundle`. El orden de prioridad es:

1. Coincidencia exacta por `offerCode`.
2. Coincidencia por `edicionCodigo`.
3. Preferencia por oferta gratuita cuando se solicita explícitamente.
4. Oferta con `disponibilidad_comercial = disponible`.
5. Primera oferta disponible como respaldo.

Si no hay oferta válida, el resultado es `null`, y el endpoint correspondiente decide si rechaza la operación o redirige al flujo gratuito.

**Fuentes de sección**
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)

### Evaluación de disponibilidad

`evaluateBundleReadiness` delega en `evaluateReleaseReadiness` del dominio. Recibe:

- El recurso.
- La versión vigente.
- Los activos de la versión vigente.
- La oferta seleccionada.
- Las ediciones asociadas.

El resultado indica si el recurso es elegible, los bloqueadores y el estado visible de disponibilidad. Esta evaluación es compartida por el catálogo, el checkout y la sincronización con Reservas Hub.

**Fuentes de sección**
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Portal as "Portal Astro"
participant Oferta as "Oferta Comercial"
participant Loader as "Cargador de paquete"
participant Checkout as "Checkout iniciar"
participant Disponibilidad as "Disponibilidad"
participant Reservas as "Reservas Hub"
participant Wompi as "Wompi"
participant Concesion as "Concesión de acceso"
Usuario->>Portal : "Solicita recurso o programa"
Portal->>Loader : "Carga recurso, versiones, ofertas y ediciones"
Loader-->>Portal : "Paquete de conocimiento"
Portal->>Oferta : "Selecciona oferta por código o edición"
Oferta-->>Portal : "Oferta resuelta"
Portal->>Checkout : "Inicia checkout"
Checkout->>Checkout : "Valida nombre, correo, teléfono y preventa"
Checkout->>Disponibilidad : "Consulta franjas presenciales"
Disponibilidad-->>Checkout : "Slots con capacidad"
Checkout->>Reservas : "Envía snapshot de oferta, versión y licencia"
Reservas->>Wompi : "Cobra según precio y moneda"
Wompi-->>Reservas : "Resultado del pago"
Reservas-->>Checkout : "URL de pago o confirmación"
Checkout->>Concesion : "Activa matrícula o concesión"
Concesion-->>Usuario : "Acceso a la biblioteca"
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [disponibilidad.ts:10-49](file://src/pages/api/checkout/disponibilidad.ts#L10-L49)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

## Análisis detallado por componente

### Modelo de oferta comercial

La entidad es una colección simple pero con implicaciones fuertes en el flujo de pago. Su diseño prioriza claridad editorial:

- `codigo` es el identificador estable.
- `recurso` vincula la oferta al contenido base.
- `edicion` permite ofertas específicas por cohorte.
- `version_scope` controla qué versiones recibe el estudiante.
- `vigencia_dias` aplica solo cuando el alcance es temporal.
- `reservas_recurso_slug` y `reservas_aliado_id` conectan la oferta con el sistema comercial externo.
- `concesiones` registra históricamente quién adquirió la oferta.

```mermaid
erDiagram
OFERTA_COMERCIAL {
string codigo PK
string titulo
boolean es_gratuita
decimal precio_cop
string moneda
enum disponibilidad_comercial
enum version_scope
enum version_scope_base
integer vigencia_dias
string entitlement_requerido
string reservas_recurso_slug
string reservas_aliado_id
decimal comision_override_pct
json condiciones_comerciales_json
}
RECURSO_CONOCIMIENTO {
string documentId PK
string slug
string titulo
string estado_editorial
}
EDICION_COHORTE {
string documentId PK
string codigo
string titulo
string estado
integer cupo_maximo
}
CONCESION_ACCESO {
string grantCodigo PK
string subject_key
string estado
string origenActivacion
}
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "genera"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "tiene"
EDICION_COHORTE ||--o{ OFERTA_COMERCIAL : "puede vincular"
```

**Fuentes del diagrama**
- [schema.json:13-86](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L13-L86)

**Fuentes de sección**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)

### Validación de preventa y vigencia

La validación ocurre antes de crear o actualizar una oferta. Esto evita que un editor publique una oferta que el checkout rechazará más tarde.

```mermaid
flowchart TD
Inicio["Crear o actualizar oferta"] --> LeerDatos["Leer datos enviados y datos actuales"]
LeerDatos --> VerificarPreventa{"disponibilidad_comercial es preventa?"}
VerificarPreventa --> |Sí| Rechazar["Rechazar con error AJ-06"]
VerificarPreventa --> |No| VerificarScope{"version_scope es time_boxed?"}
VerificarScope --> |Sí| ValidarVigencia{"vigencia_dias existe y es mayor o igual a 1?"}
ValidarVigencia --> |No| RechazarVigencia["Rechazar vigencia obligatoria"]
ValidarVigencia --> |Sí| AsignarBase{"version_scope_base está definido?"}
AsignarBase --> |No| UsarMinor["Asignar minor_updates"]
AsignarBase --> |Sí| Aceptar["Aceptar oferta"]
VerificarScope --> |No| Aceptar
Rechazar --> Fin(["Fin"])
RechazarVigencia --> Fin
UsarMinor --> Aceptar
Aceptar --> Fin
```

**Fuentes del diagrama**
- [lifecycles.ts:5-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L5-L39)

**Fuentes de sección**
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)

### Resolución de oferta en el catálogo y el checkout

El catálogo público y el checkout comparten `loadKnowledgeResourceBundle` y `selectOfferForRequest`. El catálogo muestra información comercial; el checkout valida que esa misma oferta sea ejecutable.

```mermaid
flowchart TD
Entrada["Entrada con recursoSlug, programaSlug, offerCode o edicionCodigo"] --> Cargar["Cargar paquete de conocimiento"]
Cargar --> Bundle{"¿Paquete encontrado?"}
Bundle --> |No| ErrorRecurso["Error recurso no encontrado"]
Bundle --> |Sí| Seleccionar["Seleccionar oferta"]
Seleccionar --> Previa{"¿Oferta con preventa?"}
Previa --> |Sí| BloquearV1["Bloquear preventa en V1"]
Previa --> |No| Evaluar["Evaluar disponibilidad del bundle"]
Evaluar --> Elegible{"¿Recurso elegible?"}
Elegible --> |No| BloquearCompra["Bloquear compra por estado editorial o recursos faltantes"]
Elegible --> |Sí| Pago{"¿Es gratuita o precio menor o igual a cero?"}
Pago --> |Sí| RedirigirGratis["Redirigir a adquirir-gratis"]
Pago --> |No| Continuar["Continuar con checkout"]
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:14-150](file://src/lib/kh-resource-loader.ts#L14-L150)
- [iniciar.ts:59-113](file://src/pages/api/checkout/iniciar.ts#L59-L113)

**Fuentes de sección**
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

### Flujo de checkout iniciado

El endpoint `/api/checkout/iniciar` es el punto de entrada para compras pagadas. No interpreta precios directamente desde el cliente; extrae el precio de la oferta resuelta en el backend.

Los pasos críticos son:

1. Parsear cuerpo JSON.
2. Obtener sesión del portal.
3. Normalizar `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo` y `disponibilidadId`.
4. Validar nombre, correo y teléfono.
5. Cargar el paquete de conocimiento.
6. Seleccionar la oferta.
7. Rechazar preventa con código `presale_disabled_v1`.
8. Evaluar disponibilidad del bundle.
9. Redirigir al flujo gratuito si la oferta es gratuita o tiene precio menor o igual a cero.
10. Resolver la edición abierta.
11. Determinar si requiere franja presencial.
12. Mapear el slug comercial en Reservas Hub.
13. Asegurar cliente en Reservas Hub.
14. Actualizar estudiante en el portal.
15. Enviar snapshot a Reservas Hub.
16. Devolver URL de pago, estado, precio total y moneda.

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant Iniciar as "Checkout iniciar"
participant Loader as "Cargador de paquete"
participant Reservas as "Reservas Hub"
participant Wompi as "Wompi"
Frontend->>Iniciar : "POST con recursoSlug, oferta y datos personales"
Iniciar->>Loader : "loadKnowledgeResourceBundle"
Loader-->>Iniciar : "Paquete con recurso, versión, ofertas y ediciones"
Iniciar->>Iniciar : "selectOfferForRequest y evaluateBundleReadiness"
Iniciar->>Iniciar : "Validar preventa, precio y edición"
Iniciar->>Reservas : "POST /api/ordenes o /api/reservas"
Reservas->>Wompi : "Procesar pago"
Wompi-->>Reservas : "Resultado"
Reservas-->>Iniciar : "Snapshot comercial confirmado"
Iniciar-->>Frontend : "URL de pago o error comercial"
```

**Fuentes del diagrama**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [kh-resource-loader.ts:14-163](file://src/lib/kh-resource-loader.ts#L14-L163)

**Fuentes de sección**
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

### Consulta de disponibilidad

El endpoint `/api/checkout/disponibilidad` no consulta la oferta directamente. Consulta franjas horarias en Reservas Hub para un recurso y un rango de días.

Reglas importantes:

- El parámetro `recurso` debe coincidir con la expresión regular alfanumérica y guiones.
- El parámetro `dias` se normaliza entre 7 y 90; el valor por defecto es 45.
- El rango siempre empieza mañana y cubre hasta `dias` días después.
- Solo se devuelven slots con capacidad disponible mayor a cero.

Este endpoint es necesario para eventos presenciales o híbridos donde el checkout exige `disponibilidadId`.

**Fuentes de sección**
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

### Adquisición gratuita e inscripción gratuita

Ambos endpoints son wrappers mínimos que reutilizan `handleFreeAcquisition`:

- `/api/recursos/adquirir-gratis.ts`
- `/api/aula/inscribir-gratis.ts`

El handler implementa reglas más estrictas que el checkout pagado:

1. Valida `recursoSlug` o `programaSlug`.
2. Obtiene sesión del portal.
3. Normaliza nombre, correo y teléfono.
4. Carga el paquete de conocimiento.
5. Selecciona oferta con preferencia gratuita cuando no se especifica `offerCode`.
6. Rechaza preventa con código `presale_disabled_v1`.
7. Evalúa disponibilidad del bundle.
8. Exige que la oferta sea gratuita y tenga precio menor o igual a cero.
9. Resuelve edición abierta.
10. Para eventos, exige edición abierta.
11. Aplica límite de cupo máximo por edición activa.
12. Asegura cliente en Reservas Hub.
13. Opcionalmente crea reserva de franja presencial.
14. Activa concesión mediante `concesiones-acceso/procesar-evento`.
15. Envía notificación de matrícula activada.
16. Genera enlace mágico si no hay sesión activa.

```mermaid
flowchart TD
Entrada["POST adquirir-gratis o inscribir-gratis"] --> Cuerpo["Parsear JSON"]
Cuerpo --> Datos["Normalizar recurso, oferta y edición"]
Datos --> Paquete["Cargar paquete de conocimiento"]
Paquete --> Oferta["Seleccionar oferta gratuita"]
Oferta --> Preventa{"¿Preventa?"}
Preventa --> |Sí| Bloquear["Bloquear en V1"]
Preventa --> |No| Listo{"¿Recurso listo?"}
Listo --> |No| Rechazar["Rechazar por estado editorial o recursos faltantes"]
Listo --> |Sí| Gratuita{"¿Oferta gratuita y precio menor o igual a cero?"}
Gratuita --> |No| Pago["Redirigir a checkout pagado"]
Gratuita --> |Sí| Edicion["Resolver edición abierta"]
Edicion --> Cupo{"¿Cupo máximo alcanzado?"}
Cupo --> |Sí| Lleno["Rechazar edición llena"]
Cupo --> |No| Concesion["Activar concesión gratuita"]
Concesion --> Notificacion["Notificar matrícula"]
Notificacion --> Respuesta["Devolver éxito o enlace de verificación"]
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

**Fuentes de sección**
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

### Relación entre oferta, versión, edición y concesión

La cadena de valor es clara:

| Elemento | Rol |
|---|---|
| Oferta comercial | Contrato comercial: precio, moneda, vigencia y alcance de versión. |
| Versión | Contenido técnico publicado y activo. |
| Edición de cohorte | Cohorte, fecha, modalidad, ubicación y cupo. |
| Concesión de acceso | Derecho real entregado al estudiante. |
| Reserva o orden | Instrumento comercial externo en Reservas Hub. |
| Wompi | Pasarela usada por Reservas Hub para cobrar. |

La oferta no crea automáticamente una concesión. El checkout o el flujo gratuito activan la concesión después de validar disponibilidad, edición y, en caso de pago, resolución comercial.

**Fuentes de sección**
- [schema.json:19-85](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L19-L85)
- [kh-resource-loader.ts:66-121](file://src/lib/kh-resource-loader.ts#L66-L121)
- [free-acquisition-handler.ts:220-276](file://src/lib/free-acquisition-handler.ts#L220-L276)

### Integración con reservas y Wompi

La oferta influye en Reservas Hub de varias formas:

- `reservas_recurso_slug` define el slug comercial preferente.
- `reservas_aliado_id` vincula el aliado comercial.
- `comision_override_pct` sobrescribe el porcentaje de comisión.
- `es_gratuita` y `precio_cop` determinan si el recurso requiere pago y cuál es su precio base.
- `moneda` se propaga como moneda oficial.
- `disponibilidad_comercial` se guarda como metadato de disponibilidad comercial.

El slug comercial se resuelve en este orden:

1. Slug de la edición.
2. Slug de la oferta.
3. Slug del recurso o programa.
4. Fallback `frm-{slug}` cuando no hay edición.

Si no hay slug comercial, el checkout devuelve `reservas_mapping_missing`.

**Fuentes de sección**
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [iniciar.ts:134-144](file://src/pages/api/checkout/iniciar.ts#L134-L144)

## Análisis de dependencias

```mermaid
graph LR
Schema["Schema oferta-comercial"] --> Lifecycle["Lifecycle de validación"]
Lifecycle --> Controller["Controlador Strapi"]
Controller --> Service["Servicio Strapi"]
Service --> Routes["Rutas Strapi"]
Loader["Cargador de paquete"] --> Domain["Dominio de disponibilidad"]
Loader --> StrapiAPI["API pública de Strapi"]
Checkout["Checkout iniciar"] --> Loader
Checkout --> ReservasSync["Reservas sync"]
Gratis["Handler gratuito"] --> Loader
Gratis --> ReservasSync
ReservasSync --> ReservasHub["Reservas Hub"]
```

**Fuentes del diagrama**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [oferta-comercial-controller.ts:1-4](file://strapi/src/api/oferta-comercial/controllers/oferta-comercial.ts#L1-L4)
- [oferta-comercial.ts:1-4](file://strapi/src/api/oferta-comercial/services/oferta-comercial.ts#L1-L4)
- [oferta-comercial-routes.ts:1-4](file://strapi/src/api/oferta-comercial/routes/oferta-comercial.ts#L1-L4)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

**Fuentes de sección**
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Consideraciones de rendimiento

- `loadKnowledgeResourceBundle` carga versiones, ofertas y ediciones en paralelo para reducir latencia.
- El selector de oferta hace búsquedas lineales sobre el array de ofertas; esto es aceptable mientras el número de ofertas por recurso permanezca pequeño.
- La consulta de disponibilidad filtra slots con capacidad mayor a cero en memoria después de recibirlos de Reservas Hub.
- El handler gratuito lee concesiones activas con paginación de 500 registros para verificar cupos máximos.
- Las llamadas externas a Reservas Hub usan timeouts de 8 a 15 segundos para evitar esperas indefinidas.

[Esta sección ofrece orientación general sin analizar líneas específicas de código]

## Guía de solución de problemas

### Error: preventa deshabilitada en V1

**Causa:** La oferta tiene `disponibilidad_comercial = preventa`.

**Dónde aparece:**

- En el lifecycle de Strapi al intentar crear o actualizar la oferta.
- En `/api/checkout/iniciar.ts`.
- En `/api/recursos/adquirir-gratis.ts` y `/api/aula/inscribir-gratis.ts`.

**Solución:** Cambiar `disponibilidad_comercial` a `disponible`, `pausada`, `agotada` o `retirada`.

**Fuentes de sección**
- [lifecycles.ts:12-15](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L12-L15)
- [iniciar.ts:79-88](file://src/pages/api/checkout/iniciar.ts#L79-L88)
- [free-acquisition-handler.ts:77-86](file://src/lib/free-acquisition-handler.ts#L77-L86)

### Error: recurso no está listo para adquisición

**Causa:** `evaluateBundleReadiness` devuelve `eligible = false`.

**Posibles razones:**

- Estado editorial del recurso no es publicable.
- Versión vigente no publicada.
- Activos faltantes.
- Oferta vinculada a una edición no abierta.
- Recursos incompatibles con la versión seleccionada.

**Solución:** Revisar `blockers` y `estadoDisponibilidadVisible` en la respuesta. Publicar la versión vigente y asegurar que la edición esté abierta.

**Fuentes de sección**
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)
- [iniciar.ts:90-102](file://src/pages/api/checkout/iniciar.ts#L90-L102)
- [free-acquisition-handler.ts:88-100](file://src/lib/free-acquisition-handler.ts#L88-L100)

### Error: oferta gratuita usada en checkout pagado

**Causa:** El endpoint de checkout detectó `es_gratuita = true` o `precio_cop <= 0`.

**Solución:** Usar `/api/recursos/adquirir-gratis` o `/api/aula/inscribir-gratis`.

**Fuentes de sección**
- [iniciar.ts:104-113](file://src/pages/api/checkout/iniciar.ts#L104-L113)

### Error: oferta requiere pago

**Causa:** El endpoint gratuito recibió una oferta no gratuita o con precio mayor a cero.

**Solución:** Corregir `es_gratuita` y `precio_cop`, o usar el checkout pagado.

**Fuentes de sección**
- [free-acquisition-handler.ts:102-111](file://src/lib/free-acquisition-handler.ts#L102-L111)

### Error: edición no abierta

**Causa:** La edición solicitada no tiene estado `abierta` o `en_curso`, o no existe ninguna edición abierta para un evento.

**Solución:** Abrir la edición o eliminar el `edicionCodigo` para permitir selección automática.

**Fuentes de sección**
- [iniciar.ts:115-122](file://src/pages/api/checkout/iniciar.ts#L115-L122)
- [free-acquisition-handler.ts:113-141](file://src/lib/free-acquisition-handler.ts#L113-L141)

### Error: cupo completo

**Causa:** La edición tiene `cupo_maximo` y ya existen concesiones activas iguales o superiores al cupo.

**Solución:** Ampliar el cupo, cerrar ediciones saturadas o liberar concesiones inactivas.

**Fuentes de sección**
- [free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)

### Error: mapeo de recurso comercial ausente

**Causa:** `resolveReservasRecursoSlug` no encontró slug en edición, oferta o recurso.

**Solución:** Definir `reservas_recurso_slug` en la oferta, edición o recurso.

**Fuentes de sección**
- [iniciar.ts:134-144](file://src/pages/api/checkout/iniciar.ts#L134-L144)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

### Error: vigencia obligatoria en time_boxed

**Causa:** `version_scope = time_boxed` sin `vigencia_dias >= 1`.

**Solución:** Agregar `vigencia_dias` válido. El sistema también asigna `minor_updates` como base si falta `version_scope_base`.

**Fuentes de sección**
- [lifecycles.ts:21-28](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L21-L28)

## Conclusión

La entidad `oferta-comercial` es el puente entre el contenido editorial y el proceso comercial. Su diseño correcto garantiza que:

- El catálogo público muestre una oferta coherente con la versión vigente.
- El checkout no permita preventa en V1.
- El precio y la moneda vengan exclusivamente del backend.
- Las ediciones abiertas filtren accesos no válidos.
- Las concesiones se activen tras validación editorial, comercial y, cuando aplica, pago.
- Reservas Hub reciba el slug comercial, el aliado, la comisión y el estado de publicación.

Los errores más frecuentes provienen de ofertas publicadas sin versión vigente, sin edición abierta, con preventa habilitada o sin slug comercial en Reservas Hub. La prevención editorial en el lifecycle de Strapi reduce estos casos antes de que lleguen al usuario final.

## Apéndices

### Ejemplo JSON del esquema de oferta comercial

Este ejemplo ilustra campos relevantes sin reproducir valores secretos ni datos reales del sistema.

```json
{
  "codigo": "OFERTA-COHORTE-2025",
  "titulo": "Programa de formación - Cohorte 2025",
  "es_gratuita": false,
  "precio_cop": 250000,
  "moneda": "COP",
  "disponibilidad_comercial": "disponible",
  "version_scope": "minor_updates",
  "version_scope_base": null,
  "vigencia_dias": null,
  "entitlement_requerido": "programa.formacion.vigente",
  "reservas_recurso_slug": "frm-programa-ejemplo",
  "reservas_aliado_id": null,
  "comision_override_pct": null,
  "condiciones_comerciales_json": {}
}
```

### Ejemplo de oferta time_boxed

```json
{
  "codigo": "OFERTA-TIEMPO-2025",
  "titulo": "Acceso temporal a versión vigente",
  "es_gratuita": false,
  "precio_cop": 150000,
  "moneda": "COP",
  "disponibilidad_comercial": "disponible",
  "version_scope": "time_boxed",
  "version_scope_base": "minor_updates",
  "vigencia_dias": 90,
  "entitlement_requerido": "programa.formacion.temporal",
  "reservas_recurso_slug": "frm-programa-temporal",
  "reservas_aliado_id": null,
  "comision_override_pct": null,
  "condiciones_comerciales_json": {}
}
```

### Ejemplo de oferta gratuita

```json
{
  "codigo": "OFERTA-GRATUITA",
  "titulo": "Recurso de acceso libre",
  "es_gratuita": true,
  "precio_cop": 0,
  "moneda": "COP",
  "disponibilidad_comercial": "disponible",
  "version_scope": "all_versions",
  "version_scope_base": null,
  "vigencia_dias": null,
  "entitlement_requerido": "recurso.libre",
  "reservas_recurso_slug": "frm-recurso-libre",
  "reservas_aliado_id": null,
  "comision_override_pct": null,
  "condiciones_comerciales_json": {}
}
```

### Reglas comerciales resumidas

| Regla | Ubicación | Consecuencia |
|---|---|---|
| Preventa prohibida en V1 | Lifecycle de oferta, checkout, flujo gratuito | Error `presale_disabled_v1`. |
| Vigencia obligatoria en `time_boxed` | Lifecycle de oferta | Error de validación. |
| Base mínima `minor_updates` en `time_boxed` | Lifecycle de oferta | Asignación automática. |
| Precio y moneda exclusivos del backend | Checkout | El frontend no fija el precio. |
| Oferta gratuita obliga al flujo gratuito | Checkout | Redirección a `adquirir-gratis`. |
| Oferta no gratuita obliga al flujo pagado | Flujo gratuito | Error `offer_requires_payment`. |
| Edición abierta exigida | Checkout y flujo gratuito | Error `edition_not_open`. |
| Cupo máximo respetado | Flujo gratuito | Error `edition_full`. |
| Slug comercial obligatorio | Checkout | Error `reservas_mapping_missing`. |

[Esta sección resume reglas derivadas de los archivos analizados sin añadir lógica nueva]