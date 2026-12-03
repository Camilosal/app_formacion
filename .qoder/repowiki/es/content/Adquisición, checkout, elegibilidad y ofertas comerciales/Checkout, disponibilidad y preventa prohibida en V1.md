# Checkout, disponibilidad y preventa prohibida en V1

<cite>
**Archivos referenciados en este documento**
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con el flujo](#estructura-del-proyecto-relacionada-con-el-flujo)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los endpoints](#analisis-detallado-de-los-endpoints)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de depuración](#guia-de-depuracion)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe el flujo comercial iniciado por `POST /api/checkout/iniciar.ts` y la consulta de disponibilidad mediante `GET /api/checkout/disponibilidad.ts`. El punto de entrada es un BFF Astro que actúa como capa de validación antes de delegar operaciones comerciales a Reservas Hub.

El objetivo principal es explicar cómo el BFF valida:

- `release_readiness`.
- Estado editorial del recurso.
- Disponibilidad comercial de la oferta.
- Prohibición explícita de preventa en V1.
- Selección correcta de edición, versión y restricciones.
- Proyección segura de datos desde `disponibilidad.ts`.

También se documentan los parámetros de entrada, el payload firmado cuando aplica, las respuestas de éxito, los estados transitorios y los errores de elegibilidad. Finalmente, se incluyen escenarios reales, consejos de depuración y la relación con `reservas-sync.ts` y `enrollment.ts`.

## Estructura del proyecto relacionada con el flujo

El flujo opera principalmente sobre tres capas:

| Capa | Responsable | Archivo clave |
|---|---|---|
| BFF Astro | Validación, normalización y orquestación | `src/pages/api/checkout/iniciar.ts`, `src/pages/api/checkout/disponibilidad.ts` |
| Núcleo de dominio | Lectura del bundle, selección de oferta y evaluación de `release_readiness` | `src/lib/kh-resource-loader.ts`, `src/lib/kh-domain-core.mjs` |
| Integración con Reservas Hub | Cliente, mapeo, sincronización y webhooks | `src/lib/reservas-sync.ts`, `src/lib/reservas-grant-handler.ts` |

```mermaid
graph TB
Cliente["Cliente o frontend"] --> BFFCheckout["BFF checkout<br/>iniciar.ts"]
BFFCheckout --> Bundle["Carga del bundle<br/>kh-resource-loader.ts"]
Bundle --> Dominio["Evaluación de release_readiness<br/>kh-domain-core.mjs"]
BFFCheckout --> ReservasAPI["Reservas Hub API"]
BFFDisponibilidad["BFF disponibilidad<br/>disponibilidad.ts"] --> ReservasAPI
ReservasHubWebhook["Webhook de concesión"] --> WebhookHandler["Manejador de webhook<br/>reservas-grant-handler.ts"]
WebhookHandler --> PortalAuth["Gestión de identidad<br/>portal-auth.ts"]
Operador["Operador o proceso interno"] --> Sync["Sincronización<br/>reservas-sync.ts"]
```

**Fuentes del diagrama**
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

## Componentes principales

### Endpoint `POST /api/checkout/iniciar.ts`

Es el punto de entrada comercial. Recibe un JSON, valida campos básicos, carga el bundle del recurso o programa, selecciona la oferta, rechaza preventa en V1, evalúa `release_readiness`, resuelve edición, verifica modo presencial y envía la solicitud a Reservas Hub.

Puntos críticos:

- Los parámetros `recursoSlug` y `programaSlug` son excluyentes para identificar el recurso.
- `nombre`, `email` y `telefono` se validan localmente.
- La oferta se resuelve exclusivamente en backend.
- Preventa devuelve `presale_disabled_v1` con estado `409`.
- Un recurso no elegible devuelve `resource_not_ready` con bloqueadores visibles.
- Las ofertas gratuitas redirigen al endpoint gratuito.
- Si el recurso requiere slot presencial, falta `disponibilidadId`, se rechaza antes de contactar Reservas.
- El snapshot enviado incluye `recursoDocumentId`, `offerCode`, `edicionCodigo`, `precioCop`, `moneda`, `versionInicial`, `versionScope` y `licenciaTipo`.

**Fuentes de sección**
- [iniciar.ts:19-57](file://src/pages/api/checkout/iniciar.ts#L19-L57)
- [iniciar.ts:59-113](file://src/pages/api/checkout/iniciar.ts#L59-L113)
- [iniciar.ts:115-144](file://src/pages/api/checkout/iniciar.ts#L115-L144)
- [iniciar.ts:146-210](file://src/pages/api/checkout/iniciar.ts#L146-L210)
- [iniciar.ts:212-251](file://src/pages/api/checkout/iniciar.ts#L212-L251)

### Endpoint `GET /api/checkout/disponibilidad.ts`

Es una consulta de solo lectura que proyecta slots disponibles sin comprometer datos sensibles. Normaliza el slug del recurso, calcula un rango de fechas entre mañana y un número configurable de días, filtra slots con capacidad disponible y devuelve únicamente los slots necesarios para la UI.

Características importantes:

- El parámetro `recurso` debe coincidir con un slug canónico.
- El parámetro `dias` está acotado entre 7 y 90; el valor por defecto es 45.
- No expone precios, identidades ni claves internas.
- Filtra slots con `capacidad_disponible > 0`.
- Devuelve `{ ok: true, slots }` o un error con código numérico apropiado.

**Fuentes de sección**
- [disponibilidad.ts:10-28](file://src/pages/api/checkout/disponibilidad.ts#L10-L28)
- [disponibilidad.ts:30-48](file://src/pages/api/checkout/disponibilidad.ts#L30-L48)

### Carga del bundle y selección de oferta

`loadKnowledgeResourceBundle` obtiene recurso, versiones, activos, ofertas y ediciones publicadas. `selectOfferForRequest` prioriza:

1. Oferta explícita por `offerCode`.
2. Oferta vinculada a `edicionCodigo`.
3. Oferta gratuita preferente cuando se solicita.
4. Oferta con `disponibilidad_comercial === 'disponible'`.
5. Primera oferta disponible como respaldo.

**Fuentes de sección**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)

### Evaluación de `release_readiness`

`evaluateReleaseReadiness` centraliza las reglas de elegibilidad. En el contexto de checkout, los bloqueadores más relevantes son:

| Bloqueador | Significado |
|---|---|
| `recurso_no_publicado` | El recurso no tiene estado editorial `publicado`. |
| `licencia_no_definida` | Falta `licencia_tipo`. |
| `sin_version_vigente_publicada` | No hay versión vigente publicada. |
| `sin_oferta_comercial` | No existe oferta asociada. |
| `preventa_deshabilitada_v1` | La oferta tiene `disponibilidad_comercial === 'preventa'`. |
| `oferta_pausada` | Oferta pausada. |
| `oferta_agotada` | Oferta agotada. |
| `oferta_retirada` | Oferta retirada. |
| `politica_version_no_definida` | La oferta no define `version_scope`. |
| `sin_activos_privados_reales` | Tipo descargable sin activos privados obligatorios. |

**Fuentes de sección**
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

### Sincronización con Reservas Hub

`reservas-sync.ts` contiene funciones compartidas por procesos internos y operadores. Incluye:

- Construcción de URLs de portal.
- Aseguramiento del cliente en Reservas.
- Resolución del slug comercial.
- Mapeo de marca a origen.
- Sincronización de recurso, programa y lote completo.

La sincronización reutiliza `evaluateReleaseReadiness` y escribe metadatos útiles para auditoría, como `formacion_release_ready`, `formacion_release_blockers` y `formacion_disponibilidad_comercial`.

**Fuentes de sección**
- [reservas-sync.ts:14-79](file://src/lib/reservas-sync.ts#L14-L79)
- [reservas-sync.ts:93-132](file://src/lib/reservas-sync.ts#L93-L132)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [reservas-sync.ts:253-335](file://src/lib/reservas-sync.ts#L253-L335)

### Identidad del estudiante

`portal-auth.ts` gestiona sesiones, Magic Link, SSO y la creación o actualización del estudiante. Durante checkout, `upsertEstudiante` detecta conflictos de identidad entre `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y email. Un conflicto devuelve `identity_conflict` con estado `409`.

**Fuentes de sección**
- [portal-auth.ts:27-33](file://src/lib/portal-auth.ts#L27-L33)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)

### Webhook de concesión

`reservas-grant-handler.ts` recibe eventos firmados desde Reservas Hub, valida firma HMAC, procesa la concesión y envía correo de bienvenida cuando la matricula queda activa. `enrollment.ts` y `access-grant.ts` son puntos de entrada ligeros que delegan en este manejador.

**Fuentes de sección**
- [reservas-grant-handler.ts:7-37](file://src/lib/reservas-grant-handler.ts#L7-L37)
- [reservas-grant-handler.ts:39-127](file://src/lib/reservas-grant-handler.ts#L39-L127)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant BFF as "BFF checkout<br/>iniciar.ts"
participant Strapi as "Strapi"
participant Dominio as "Dominio<br/>kh-domain-core.mjs"
participant Reservas as "Reservas Hub"
participant Webhook as "Webhook enrollment.ts"
Frontend->>BFF : POST /api/checkout/iniciar
BFF->>Strapi : loadKnowledgeResourceBundle
Strapi-->>BFF : bundle
BFF->>Dominio : evaluateBundleReadiness(bundle, oferta)
Dominio-->>BFF : {eligible, blockers}
alt Preventa en V1
BFF-->>Frontend : 409 presale_disabled_v1
else Elegible
BFF->>Reservas : POST /api/ordenes o /api/reservas
Reservas-->>BFF : data
BFF-->>Frontend : ok, codigo, precioTotal, checkoutUrl
end
Reservas-->>Webhook : evento firmado
Webhook->>Webhook : verificar HMAC
Webhook->>Strapi : concesiones-acceso/procesar-evento
Webhook-->>Reservas : respuesta de procesamiento
```

**Fuentes del diagrama**
- [iniciar.ts:19-251](file://src/pages/api/checkout/iniciar.ts#L19-L251)
- [kh-resource-loader.ts:14-164](file://src/lib/kh-resource-loader.ts#L14-L164)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

## Análisis detallado de los endpoints

### Flujo de `POST /api/checkout/iniciar.ts`

```mermaid
flowchart TD
Inicio(["Entrada POST"]) --> Parse["Parsear JSON"]
Parse --> ValidarCampos["Validar nombre, email, teléfono y recursoSlug o programaSlug"]
ValidarCampos --> CargarBundle["Cargar bundle desde Strapi"]
CargarBundle --> BundleOk{"¿Bundle encontrado?"}
BundleOk --> |No| ErrorRecurso["404 recurso no encontrado"]
BundleOk --> |Sí| SeleccionarOferta["Seleccionar oferta por offerCode o edicionCodigo"]
SeleccionarOferta --> Preventa{"¿disponibilidad_comercial es preventa?"}
Preventa --> |Sí| BloqueoPreventa["409 presale_disabled_v1"]
Preventa --> |No| EvaluarReadiness["evaluateBundleReadiness"]
EvaluarReadiness --> Elegible{"¿eligible?"}
Elegible --> |No| ErrorElegibilidad["409 resource_not_ready con blockers"]
Elegible --> |Sí| Gratuita{"¿Oferta gratuita o precio menor o igual a cero?"}
Gratuita --> |Sí| RedirigirGratis["400 free_offer_use_direct_endpoint"]
Gratuita --> |No| ResolverEdicion["Resolver edición abierta o en curso"]
ResolverEdicion --> Presencial{"¿Requiere slot presencial?"}
Presencial --> |Sí y falta disponibilidadId| ErrorSlot["400 falta fecha y horario"]
Presencial --> |No o con disponibilidadId| MapearSlug["Resolver reservas_recurso_slug"]
MapearSlug --> SlugOk{"¿Slug comercial existe?"}
SlugOk --> |No| ErrorMapeo["409 reservas_mapping_missing"]
SlugOk --> |Sí| AsegurarCliente["Asegurar cliente en Reservas"]
AsegurarCliente --> UpsertEstudiante["Upsert estudiante"]
UpsertEstudiante --> Conflict{"¿Conflicto de identidad?"}
Conflict --> |Sí| ErrorIdentidad["409 identity_conflict"]
Conflict --> |No| EnviarReserva["POST a Reservas Hub"]
EnviarReserva --> RespuestaExito["ok, codigo, precioTotal, moneda, checkoutUrl"]
EnviarReserva --> RespuestaError["error, codigoExistente, hasPortalAccount"]
```

**Fuentes del diagrama**
- [iniciar.ts:19-251](file://src/pages/api/checkout/iniciar.ts#L19-L251)

#### Parámetros de entrada

| Campo | Tipo esperado | Comportamiento |
|---|---:|---|
| `recursoSlug` | string | Identificador canónico del recurso. |
| `programaSlug` | string | Identificador alternativo del programa. |
| `offerCode` | string | Oferta explícita. |
| `edicionCodigo` | string | Edición específica. |
| `disponibilidadId` | string | Slot presencial obligatorio cuando aplica. |
| `nombre` | string | Mínimo dos caracteres. |
| `email` | string | Correo válido; se normaliza a minúsculas. |
| `telefono` | string | Mínimo siete dígitos numéricos. |
| `cantidadPersonas` | number | Rango cerrado entre 1 y 10. |

Si `recursoSlug` y `programaSlug` están vacíos, el endpoint responde `400` indicando que uno de ellos es requerido.

#### Payload enviado a Reservas Hub

Para recursos no presenciales:

```json
{
  "items": [
    {
      "recurso_slug": "<slug_comercial>",
      "cantidad_personas": 1
    }
  ],
  "cliente": {
    "nombre": "<nombre>",
    "email": "<email>",
    "telefono": "<telefono>",
    "origen": "iwage"
  },
  "metodo_pago": "online",
  "origen_url": "<APP_URL>/p/<recurso.slug>",
  "formacion_snapshot": {
    "recursoDocumentId": "<documentId>",
    "recursoSlug": "<slug>",
    "offerCode": "<codigo_oferta>",
    "edicionCodigo": "<codigo_edicion_o_null>",
    "edicionDocumentId": "<documentId_o_null>",
    "precioCop": <numero>,
    "moneda": "COP",
    "versionInicial": "<semver>",
    "versionScope": "<fixed_version|minor_updates|all_versions|time_boxed>",
    "licenciaTipo": "<licencia_tipo>"
  }
}
```

Para recursos presenciales:

```json
{
  "recurso_slug": "<slug_comercial>",
  "disponibilidad_id": "<disponibilidadId>",
  "cantidad_personas": <1..10>,
  "cliente": {
    "nombre": "<nombre>",
    "email": "<email>",
    "telefono": "<telefono>",
    "origen": "iwage"
  },
  "metodo_pago": "online",
  "origen_url": "<APP_URL>/p/<recurso.slug>",
  "formacion_snapshot": {
    "recursoDocumentId": "<documentId>",
    "recursoSlug": "<slug>",
    "offerCode": "<codigo_oferta>",
    "edicionCodigo": "<codigo_edicion_o_null>",
    "edicionDocumentId": "<documentId_o_null>",
    "precioCop": <numero>,
    "moneda": "COP",
    "versionInicial": "<semver>",
    "versionScope": "<scope>",
    "licenciaTipo": "<licencia_tipo>"
  }
}
```

#### Respuestas de éxito

Una llamada exitosa devuelve:

| Campo | Significado |
|---|---|
| `ok` | Indica que el BFF aceptó y reenvió la operación. |
| `codigo` | Código devuelto por Reservas Hub. |
| `estado` | Estado transitorio devuelto por Reservas Hub. |
| `precioTotal` | Precio final o precio del snapshot. |
| `moneda` | Moneda resuelta desde la oferta. |
| `offerCode` | Oferta seleccionada. |
| `versionInicial` | Versión inicial del bundle. |
| `licenciaTipo` | Licencia del recurso. |
| `checkoutUrl` | URL de pago si está disponible. |
| `pagoError` | Error específico del proveedor de pagos. |
| `hasPortalAccount` | Indica si ya existía cuenta de portal. |
| `clienteCreated` | Indica si se creó el cliente en Reservas. |
| `portalUrls` | URLs de aprendizaje, login y registro. |

#### Estados transitorios

Los estados provienen de Reservas Hub y se propagan como `estado`. El BFF no impone un modelo de estados propio; delega la semántica comercial al servicio externo. Por eso, la respuesta incluye tanto `codigo` como `estado` para permitir trazabilidad.

#### Errores de elegibilidad

Los errores más comunes son:

| Código o mensaje | Causa probable |
|---|---|
| `JSON inválido` | Cuerpo no parseable. |
| `recursoSlug o programaSlug es requerido.` | Falta identificador comercial. |
| `Ingresa tu nombre completo.` | Nombre menor a dos caracteres. |
| `Ingresa un correo electrónico válido.` | Email inválido. |
| `Ingresa un teléfono o WhatsApp válido (mínimo 7 dígitos).` | Teléfono demasiado corto. |
| `Recurso no encontrado.` | Bundle no cargado. |
| `La preventa no está habilitada en esta versión.` | `presale_disabled_v1`. |
| `Este recurso no está disponible para adquisición en este momento.` | `resource_not_ready`. |
| `Este recurso es gratuito; usa /api/recursos/adquirir-gratis.` | Oferta gratuita. |
| `La edición seleccionada no está disponible.` | Edición cerrada o inexistente. |
| `Selecciona una fecha y horario disponible antes de continuar al pago.` | Slot presencial faltante. |
| `Este recurso aún no tiene recurso comercial asociado en Reservas.` | `reservas_mapping_missing`. |
| `Conflicto de identidad detectado (...)` | `identity_conflict`. |
| `No se pudo iniciar la reserva/pago.` | Error de Reservas Hub. |
| `Error conectando con Reservas Hub.` | Excepción de red o timeout. |

**Fuentes de sección**
- [iniciar.ts:19-57](file://src/pages/api/checkout/iniciar.ts#L19-L57)
- [iniciar.ts:59-113](file://src/pages/api/checkout/iniciar.ts#L59-L113)
- [iniciar.ts:115-144](file://src/pages/api/checkout/iniciar.ts#L115-L144)
- [iniciar.ts:146-210](file://src/pages/api/checkout/iniciar.ts#L146-L210)
- [iniciar.ts:212-251](file://src/pages/api/checkout/iniciar.ts#L212-L251)

### Flujo de `GET /api/checkout/disponibilidad.ts`

```mermaid
flowchart TD
Entrada(["GET /api/checkout/disponibilidad"]) --> LeerParametros["Leer recurso y dias"]
LeerParametros --> ValidarSlug{"Slug válido?"}
ValidarSlug --> |No| ErrorParametro["400 parámetro recurso inválido o ausente"]
ValidarSlug --> |Sí| CalcularRango["Calcular desde mañana hasta dias días"]
CalcularRango --> ConsultarReservas["GET /api/disponibilidad?recurso&desde&hasta"]
ConsultarReservas --> RespuestaOK{"¿HTTP OK?"}
RespuestaOK --> |No| ErrorServicio["Devolver error del servicio"]
RespuestaOK --> |Sí| FiltrarSlots["Filtrar slots con capacidad_disponible mayor a cero"]
FiltrarSlots --> RespuestaExito["ok:true y slots filtrados"]
```

**Fuentes del diagrama**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

#### Parámetros de entrada

| Parámetro | Tipo | Valor por defecto | Restricción |
|---|---:|---:|---|
| `recurso` | string | ninguno | Debe ser un slug canónico. |
| `dias` | number | 45 | Acotado entre 7 y 90. |

#### Proyección segura

El endpoint:

- Solo lee slots.
- No expone precios.
- No expone identidades.
- No expone claves privadas.
- Filtra slots sin capacidad disponible.
- Usa un timeout de ocho segundos.
- Establece `Cache-Control: no-store`.

Esto cumple el principio de proyección mínima: el frontend recibe lo necesario para mostrar horarios, sin exponer datos internos del sistema comercial.

**Fuentes de sección**
- [disponibilidad.ts:10-28](file://src/pages/api/checkout/disponibilidad.ts#L10-L28)
- [disponibilidad.ts:30-48](file://src/pages/api/checkout/disponibilidad.ts#L30-L48)

### Relación con `reservas-sync.ts`

`reservas-sync.ts` no forma parte del flujo de usuario directo, pero es esencial para mantener coherencia entre Formación y Reservas Hub:

- `syncRecursoToReservas` reutiliza `evaluateReleaseReadiness`.
- Escribe `activo` y `estado_publicacion` según elegibilidad.
- Envía metadatos como `formacion_release_ready`, `formacion_release_blockers` y `formacion_disponibilidad_comercial`.
- Actualiza `sincronizado_reservas_at` en la edición tras sincronizar.
- `syncProgramaToReservas` protege recursos heredados marcándolos como no elegibles si no cumplen reglas explícitas.
- `syncAllFormacionToReservas` recorre recursos y ediciones publicados.

```mermaid
sequenceDiagram
participant Operador as "Operador o script"
participant Sync as "reservas-sync.ts"
participant Dominio as "kh-domain-core.mjs"
participant Strapi as "Strapi"
participant Reservas as "Reservas Hub"
Operador->>Sync : syncAllFormacionToReservas
Sync->>Strapi : cargar recursos publicados
Sync->>Dominio : evaluateReleaseReadiness
Dominio-->>Sync : {eligible, blockers}
Sync->>Reservas : POST /api/admin/recursos/sync
Reservas-->>Sync : acción y slots generados
Sync->>Strapi : actualizar sincronizado_reservas_at
```

**Fuentes del diagrama**
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [reservas-sync.ts:253-335](file://src/lib/reservas-sync.ts#L253-L335)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

**Fuentes de sección**
- [reservas-sync.ts:14-79](file://src/lib/reservas-sync.ts#L14-L79)
- [reservas-sync.ts:93-132](file://src/lib/reservas-sync.ts#L93-L132)
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [reservas-sync.ts:253-335](file://src/lib/reservas-sync.ts#L253-L335)

### Relación con `enrollment.ts`

`enrollment.ts` es un adaptador ligero que expone `POST /api/integrations/reservas/enrollment.ts` y delega en `handleReservasGrantWebhook`. Este manejador:

1. Lee el cuerpo crudo.
2. Verifica firma HMAC usando `FORMACION_RESERVAS_HMAC_SECRET`.
3. Llama a `concesiones-acceso/procesar-evento`.
4. Envía correo de bienvenida cuando la matricula queda activa.
5. Publica evento de telemetría.

```mermaid
sequenceDiagram
participant Reservas as "Reservas Hub"
participant Enrollment as "enrollment.ts"
participant Handler as "reservas-grant-handler.ts"
participant Strapi as "Strapi concesiones-acceso"
participant Mail as "Correo"
Reservas->>Enrollment : POST evento firmado
Enrollment->>Handler : handleReservasGrantWebhook
Handler->>Handler : verificar HMAC
Handler->>Strapi : procesar-evento
Strapi-->>Handler : resultado de concesión
alt Matricula activa
Handler->>Mail : enviar correo de bienvenida
end
Handler-->>Reservas : respuesta de procesamiento
```

**Fuentes del diagrama**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-37](file://src/lib/reservas-grant-handler.ts#L7-L37)
- [reservas-grant-handler.ts:39-127](file://src/lib/reservas-grant-handler.ts#L39-L127)

## Análisis de dependencias

```mermaid
graph LR
Iniciar["iniciar.ts"] --> Loader["kh-resource-loader.ts"]
Iniciar --> Auth["portal-auth.ts"]
Iniciar --> Sync["reservas-sync.ts"]
Loader --> Dominio["kh-domain-core.mjs"]
Disponibilidad["disponibilidad.ts"] --> ReservasAPI["Reservas Hub API"]
Sync --> Dominio
Sync --> Strapi["Strapi"]
Webhook["reservas-grant-handler.ts"] --> Hmac["hmac.mjs"]
Webhook --> Auth
Webhook --> Strapi
```

**Fuentes del diagrama**
- [iniciar.ts:1-13](file://src/pages/api/checkout/iniciar.ts#L1-L13)
- [kh-resource-loader.ts:1-2](file://src/lib/kh-resource-loader.ts#L1-L2)
- [reservas-sync.ts:1-7](file://src/lib/reservas-sync.ts#L1-L7)
- [reservas-grant-handler.ts:1-5](file://src/lib/reservas-grant-handler.ts#L1-L5)

### Acoplamiento y cohesión

- `iniciar.ts` tiene alta responsabilidad orquestal: valida, resuelve, proyecta y envía.
- `kh-resource-loader.ts` concentra acceso a Strapi y lógica de selección de oferta.
- `kh-domain-core.mjs` centraliza reglas de dominio y `release_readiness`.
- `reservas-sync.ts` agrupa utilidades de integración y sincronización.
- `portal-auth.ts` aísla identidad y sesión.
- `reservas-grant-handler.ts` aísla verificación HMAC y procesamiento de concesión.

### Dependencias externas

| Dependencia | Propósito | Riesgo |
|---|---|---|
| Strapi | Recursos, versiones, ofertas y ediciones | Latencia y fallos de base de datos. |
| Reservas Hub | Pagos, clientes, slots y órdenes | Timeout, errores HTTP y inconsistencia temporal. |
| Redis | Sesiones y tokens | Pérdida de sesión temporal. |
| Servicio de correo | Bienvenida post-matricula | Fallo no crítico; se registra como advertencia. |

**Fuentes de sección**
- [iniciar.ts:15-16](file://src/pages/api/checkout/iniciar.ts#L15-L16)
- [disponibilidad.ts:3](file://src/pages/api/checkout/disponibilidad.ts#L3)
- [reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [reservas-grant-handler.ts:17](file://src/lib/reservas-grant-handler.ts#L17)

## Consideraciones de rendimiento

- `iniciar.ts` usa un timeout de quince segundos para Reservas Hub.
- `disponibilidad.ts` usa un timeout de ocho segundos.
- `loadKnowledgeResourceBundle` hace consultas paralelas a versiones, ofertas y ediciones.
- `upsertEstudiante` realiza cuatro búsquedas en paralelo por identificador.
- `syncAllFormacionToReservas` procesa recursos con paginación de doscientos registros.

Recomendaciones generales:

- Mantener `Cache-Control: no-store` en respuestas comerciales.
- Evitar duplicar llamadas a Strapi dentro del mismo request.
- Registrar tiempos de latencia hacia Reservas Hub para detectar cuellos de botella.
- Revisar timeouts si Reservas Hub experimenta picos de latencia.
- No exponer payloads completos en logs de producción.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de depuración

### Paso 1: confirmar si el bloqueo es de `release_readiness`

Si la respuesta es `resource_not_ready`, revisa `blockers`:

| Bloqueador | Qué revisar |
|---|---|
| `recurso_no_publicado` | Estado editorial del recurso. |
| `licencia_no_definida` | Campo `licencia_tipo`. |
| `sin_version_vigente_publicada` | Versión vigente y estado `publicada`. |
| `sin_oferta_comercial` | Oferta vinculada al recurso. |
| `preventa_deshabilitada_v1` | Oferta con `disponibilidad_comercial === 'preventa'`. |
| `oferta_pausada` | Oferta pausada. |
| `oferta_agotada` | Oferta agotada. |
| `oferta_retirada` | Oferta retirada. |
| `politica_version_no_definida` | Falta `version_scope`. |
| `sin_activos_privados_reales` | Activos privados obligatorios faltantes. |

**Fuentes de sección**
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [iniciar.ts:90-102](file://src/pages/api/checkout/iniciar.ts#L90-L102)

### Paso 2: confirmar si el bloqueo es de oferta-comercial

Si la oferta existe pero no es elegible, verifica:

- `disponibilidad_comercial`.
- `es_gratuita`.
- `precio_cop`.
- `moneda`.
- `version_scope`.
- `reservas_recurso_slug`.

Si `disponibilidad_comercial === 'preventa'`, el flujo debe responder `presale_disabled_v1` con estado `409`.

**Fuentes de sección**
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [iniciar.ts:73-88](file://src/pages/api/checkout/iniciar.ts#L73-L88)

### Paso 3: confirmar si el bloqueo es de edición-cohorte

Verifica:

- `estado === 'abierta'` o `'en_curso'`.
- `codigo` coincide con `edicionCodigo`.
- `cupo_maximo`.
- `fecha_inicio` y `fecha_fin`.
- `modalidad` o `tipo_evento`.
- `ubicacion_o_url`.
- `reservas_recurso_slug` en edición o oferta.

Si `edicionCodigo` se envía pero no se encuentra ninguna edición abierta, el endpoint responde `La edición seleccionada no está disponible.`

**Fuentes de sección**
- [iniciar.ts:115-122](file://src/pages/api/checkout/iniciar.ts#L115-L122)
- [reservas-sync.ts:156-164](file://src/lib/reservas-sync.ts#L156-L164)

### Paso 4: confirmar si el bloqueo es de identidad del estudiante

Si aparece `identity_conflict`, revisa:

- `reservas_user_id`.
- `reservas_cliente_id`.
- `iwagranja_user_id`.
- `email`.

`upsertEstudiante` resuelve candidatos por estos cuatro identificadores. Un conflicto indica que el mismo email o identificador externo apunta a estudiantes distintos.

**Fuentes de sección**
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [iniciar.ts:154-165](file://src/pages/api/checkout/iniciar.ts#L154-L165)

### Escenario: recurso no disponible

Causas probables:

- Bundle no encontrado.
- Recurso no publicado.
- Oferta pausada, agotada o retirada.
- Sin versión vigente publicada.
- Sin activos privados reales para tipo descargable.

Respuesta esperada:

```json
{
  "ok": false,
  "code": "resource_not_ready",
  "error": "Este recurso no está disponible para adquisición en este momento.",
  "blockers": ["recurso_no_publicado"],
  "estadoDisponibilidadVisible": "temporalmente_no_disponible"
}
```

**Fuentes de sección**
- [iniciar.ts:69-102](file://src/pages/api/checkout/iniciar.ts#L69-L102)
- [kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

### Escenario: edición expirada

Si `edicionCodigo` no corresponde a una edición con estado `abierta` o `en_curso`, el endpoint responde:

```json
{
  "ok": false,
  "error": "La edición seleccionada no está disponible."
}
```

**Fuentes de sección**
- [iniciar.ts:115-122](file://src/pages/api/checkout/iniciar.ts#L115-L122)

### Escenario: versión incompatible

La incompatibilidad de versión no se rechaza directamente en `iniciar.ts`; se propaga como parte del snapshot y se evalúa en el dominio de concesión. `evaluateVersionAccess` soporta:

- `fixed_version`.
- `minor_updates`.
- `all_versions`.
- `time_boxed`.

Las razones típicas son:

| Razón | Significado |
|---|---|
| `grant_inactive` | Concesión inactiva. |
| `version_draft` | Versión en borrador. |
| `grant_expired` | Concesión expirada. |
| `time_boxed_missing_expiry` | Alcance `time_boxed` sin fecha de expiración. |
| `invalid_semver` | Semver inválido. |
| `fixed_version_mismatch` | Versión fija no coincide. |
| `minor_updates_out_of_scope` | Versión fuera del alcance de actualizaciones menores. |
| `unsupported_scope` | Alcance no soportado. |

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [iniciar.ts:180-191](file://src/pages/api/checkout/iniciar.ts#L180-L191)

### Escenario: preventa prohibida en V1

Si la oferta seleccionada tiene `disponibilidad_comercial === 'preventa'`, el BFF responde inmediatamente:

```json
{
  "ok": false,
  "code": "presale_disabled_v1",
  "error": "La preventa no está habilitada en esta versión."
}
```

**Fuentes de sección**
- [iniciar.ts:79-88](file://src/pages/api/checkout/iniciar.ts#L79-L88)
- [kh-domain-core.mjs:237-242](file://src/lib/kh-domain-core.mjs#L237-L242)

### Escenario: recurso presencial sin slot

Si el recurso requiere slot presencial y falta `disponibilidadId`, el BFF responde:

```json
{
  "ok": false,
  "error": "Selecciona una fecha y horario disponible antes de continuar al pago."
}
```

**Fuentes de sección**
- [iniciar.ts:124-132](file://src/pages/api/checkout/iniciar.ts#L124-L132)

### Escenario: mapeo comercial faltante

Si no se puede resolver `reservas_recurso_slug`, el BFF responde:

```json
{
  "ok": false,
  "code": "reservas_mapping_missing",
  "error": "Este recurso aún no tiene recurso comercial asociado en Reservas."
}
```

**Fuentes de sección**
- [iniciar.ts:134-144](file://src/pages/api/checkout/iniciar.ts#L134-L144)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)

### Escenario: disponibilidad sin slots

Si `GET /api/checkout/disponibilidad.ts` recibe un recurso válido pero no hay slots con capacidad disponible, la respuesta es:

```json
{
  "ok": true,
  "slots": []
}
```

Si el servicio de Reservas falla, la respuesta es:

```json
{
  "ok": false,
  "error": "No se pudo consultar la disponibilidad."
}
```

**Fuentes de sección**
- [disponibilidad.ts:30-48](file://src/pages/api/checkout/disponibilidad.ts#L30-L48)

### Checklist rápido de diagnóstico

| Síntoma | Primer lugar a revisar |
|---|---|
| `presale_disabled_v1` | Oferta comercial y `disponibilidad_comercial`. |
| `resource_not_ready` | `blockers` y `release_readiness`. |
| `free_offer_use_direct_endpoint` | `es_gratuita` o `precio_cop <= 0`. |
| `La edición seleccionada no está disponible.` | Estado y código de edición-cohorte. |
| `reservas_mapping_missing` | `reservas_recurso_slug` en edición, oferta o recurso. |
| `identity_conflict` | Identificadores externos y email del estudiante. |
| `No se pudo iniciar la reserva/pago.` | Respuesta HTTP de Reservas Hub. |
| `Error conectando con Reservas Hub.` | Red, DNS o timeout. |
| `Parámetro recurso inválido o ausente.` | Slug canónico en `disponibilidad.ts`. |

[Esta sección combina análisis de archivos específicos con guías operativas derivadas del comportamiento observado.]

## Conclusión

El flujo comercial de Formación está diseñado para validar antes de delegar. `POST /api/checkout/iniciar.ts` actúa como puerta de control: valida identidad básica, carga el bundle, selecciona oferta, prohíbe preventa en V1, evalúa `release_readiness`, resuelve edición y versión, y finalmente envía un snapshot estructurado a Reservas Hub. `GET /api/checkout/disponibilidad.ts` mantiene un contrato mínimo y seguro para proyectar slots sin exponer datos sensibles.

La separación entre BFF, núcleo de dominio e integración permite aislar responsabilidades:

- El BFF maneja contratos de entrada y salida.
- El dominio centraliza reglas editoriales, comerciales y de versión.
- La integración cuida mapeo, sincronización y webhooks.

Para mantener este equilibrio, es importante registrar `blockers`, conservar `estadoDisponibilidadVisible`, evitar exponer secretos o datos internos, y usar timeouts razonables. Cuando un bloqueo ocurre, la ruta más rápida es seguir la cadena: `release_readiness`, oferta-comercial, edición-cohorte y, finalmente, identidad del estudiante.

[Esta sección resume hallazgos sin analizar archivos específicos.]