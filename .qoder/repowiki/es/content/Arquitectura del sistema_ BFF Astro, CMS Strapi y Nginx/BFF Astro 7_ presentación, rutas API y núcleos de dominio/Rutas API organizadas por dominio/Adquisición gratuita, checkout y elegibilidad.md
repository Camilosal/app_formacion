# Adquisición gratuita, checkout y elegibilidad

<cite>
**Archivos referenciados en este documento**
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [strapi.ts](file://src/lib/strapi.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el flujo](#estructura-del-proyecto-relacionada-con-el-flujo)
3. [Rutas API de adquisición y checkout](#rutas-api-de-adquisicion-y-checkout)
4. [Arquitectura general del flujo](#arquitectura-general-del-flujo)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe las rutas que permiten a un estudiante adquirir un recurso gratuito, iniciar un proceso de pago o reserva, y consultar la disponibilidad comercial antes de comprar. El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 en servidor de renderizado del lado del servidor, que expone las rutas `POST /api/recursos/adquirir-gratis`, `POST /api/aula/inscribir-gratis`, `POST /api/checkout/iniciar` y `GET /api/checkout/disponibilidad`.
- Un Strapi 5 sobre PostgreSQL, que almacena recursos, versiones, ofertas comerciales, ediciones de cohorte, concesiones y matrículas.

Las rutas no son una única aplicación monolítica; actúan como fachada del BFF que coordina Strapi, Redis para sesiones y enlaces mágicos, y un servicio externo llamado Reservas Hub para pagos, reservas presenciales y clientes.

El objetivo es explicar:

- Qué parámetros aceptan cada ruta.
- Qué respuestas exitosas devuelven.
- Qué códigos de error pueden aparecer.
- Qué autenticación se requiere.
- Cómo se aplican semver, `version_scope`, snapshot inmutable, `release_readiness` y la restricción de preventa en V1.
- La diferencia entre inscripción gratuita y compra mediante reservas.
- Errores comunes y recomendaciones para evitar lecturas innecesarias a Strapi durante el checkout.

## Estructura del proyecto relacionada con el flujo

Las rutas están organizadas por dominio funcional dentro de `src/pages/api`:

| Ruta | Método | Archivo | Responsabilidad principal |
|---|---:|---|---|
| `/api/recursos/adquirir-gratis` | POST | [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts) | Delegar la adquisición gratuita al controlador compartido. |
| `/api/aula/inscribir-gratis` | POST | [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts) | Reutilizar el mismo controlador desde el contexto del aula. |
| `/api/checkout/iniciar` | POST | [iniciar.ts](file://src/pages/api/checkout/iniciar.ts) | Iniciar el flujo de pago o reserva presencial. |
| `/api/checkout/disponibilidad` | GET | [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts) | Consultar franjas horarias disponibles en Reservas Hub. |

Los archivos de página solo reciben la solicitud HTTP y delegan la lógica a módulos reutilizables:

```mermaid
graph TB
A["Cliente"] --> B["BFF Astro<br/>/api/recursos/adquirir-gratis"]
A --> C["BFF Astro<br/>/api/aula/inscribir-gratis"]
A --> D["BFF Astro<br/>/api/checkout/iniciar"]
A --> E["BFF Astro<br/>/api/checkout/disponibilidad"]
B --> F["free-acquisition-handler.ts"]
C --> F
D --> G["Iniciar checkout"]
E --> H["Consultar Reservas Hub"]
F --> I["Strapi"]
F --> J["Reservas Hub"]
F --> K["Redis"]
G --> I
G --> J
G --> K
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

## Rutas API de adquisición y checkout

### POST /api/recursos/adquirir-gratis

Esta ruta acepta una solicitud JSON y delega inmediatamente a `handleFreeAcquisition`. No valida directamente los campos; esa validación ocurre en el controlador compartido.

| Aspecto | Detalle |
|---|---|
| Método | POST |
| URL | `/api/recursos/adquirir-gratis` |
| Autenticación | Opcional. Si hay sesión de estudiante, se usa su nombre y correo. |
| Cabecera requerida | `Content-Type: application/json` |
| Cuerpo esperado | `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `nombre`, `email`, `telefono`, `disponibilidadId` |
| Respuesta exitosa | Objeto con `ok: true`, códigos de matrícula o concesión, estado de sesión y enlace al aprendizaje. |
| Error común | `JSON inválido`, `recursoSlug o programaSlug requerido`, `Recurso no encontrado`, `La preventa no está habilitada en esta versión`, `resource_not_ready`, `edition_full`, `review_required`. |

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### POST /api/aula/inscribir-gratis

Esta ruta es idéntica en comportamiento a `adquirir-gratis.ts`; también delega a `handleFreeAcquisition`. Su propósito es permitir que el aula invoque la misma operación de inscripción gratuita desde el contexto del curso.

| Aspecto | Detalle |
|---|---|
| Método | POST |
| URL | `/api/aula/inscribir-gratis` |
| Autenticación | Opcional. Se prioriza la sesión de estudiante. |
| Cuerpo esperado | Igual que `/api/recursos/adquirir-gratis`. |
| Respuesta exitosa | Idéntica a la ruta de recursos. |
| Error común | Los mismos errores del controlador compartido. |

**Fuentes de sección**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### POST /api/checkout/iniciar

Esta ruta inicia el flujo de pago o reserva presencial. Requiere validación más estricta porque puede generar una orden o reserva real.

| Aspecto | Detalle |
|---|---|
| Método | POST |
| URL | `/api/checkout/iniciar` |
| Autenticación | Recomendada. La sesión aporta nombre y correo, pero el cuerpo puede completarlos. |
| Cabecera requerida | `Content-Type: application/json` |
| Cuerpo esperado | `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `disponibilidadId`, `nombre`, `email`, `telefono`, `cantidadPersonas` |
| Respuesta exitosa | `ok: true`, código, estado, precio total, moneda, oferta, versión inicial, licencia, URL de checkout y metadatos del snapshot. |
| Error común | `recursoSlug o programaSlug es requerido`, `Recurso no encontrado`, `presale_disabled_v1`, `resource_not_ready`, `free_offer_use_direct_endpoint`, `edition_not_open`, `reservas_mapping_missing`, `identity_conflict`. |

**Fuentes de sección**
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

### GET /api/checkout/disponibilidad

Esta ruta consulta franjas horarias disponibles en el servicio de Reservas Hub. No crea matrícula ni concede acceso por sí sola.

| Aspecto | Detalle |
|---|---|
| Método | GET |
| URL | `/api/checkout/disponibilidad?recurso=<slug>&dias=<n>` |
| Autenticación | No requiere sesión. |
| Parámetro `recurso` | Slug alfanumérico con guiones. Es obligatorio. |
| Parámetro `dias` | Número entre 7 y 90. El valor por defecto es 45. |
| Respuesta exitosa | `ok: true` y un arreglo `slots` con franjas que tengan capacidad disponible mayor a cero. |
| Error común | `Parámetro recurso inválido o ausente`, `No se pudo consultar la disponibilidad`, `Error consultando disponibilidad`. |

**Fuentes de sección**
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

## Arquitectura general del flujo

El flujo combina tres planos:

1. **Validación de entrada.** Las rutas verifican JSON, slug, email, teléfono y datos mínimos.
2. **Carga del paquete de recurso.** `loadKnowledgeResourceBundle` obtiene recurso, versiones, activos, ofertas y ediciones desde Strapi.
3. **Aplicación de políticas.** `selectOfferForRequest`, `evaluateBundleReadiness` y `evaluateVersionAccess` aplican reglas comerciales y de versión.
4. **Escritura de identidad y concesión.** `upsertEstudiante`, `ensureClienteEnReservas` y `strapiAction('concesiones-acceso/procesar-evento')` actualizan estudiantes, clientes y concesiones.
5. **Checkout externo.** `iniciar.ts` envía la orden o reserva a Reservas Hub y devuelve un snapshot inmutable junto con la URL de pago.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant BFF as "BFF Astro"
participant Handler as "free-acquisition-handler.ts"
participant Loader as "kh-resource-loader.ts"
participant Domain as "kh-domain-core.mjs"
participant Strapi as "Strapi"
participant Reservas as "Reservas Hub"
participant Redis as "Redis"
Cliente->>BFF : "POST /api/recursos/adquirir-gratis"
BFF->>Handler : "handleFreeAcquisition(request)"
Handler->>Loader : "loadKnowledgeResourceBundle"
Loader->>Strapi : "recursos, versiones, ofertas, ediciones"
Strapi-->>Loader : "bundle"
Handler->>Domain : "evaluateReleaseReadiness(bundle, oferta)"
Domain-->>Handler : "eligible, blockers"
Handler->>Strapi : "concesiones-acceso/procesar-evento"
Handler->>Reservas : "asegurar cliente y reservar franja si aplica"
Handler->>Redis : "crear enlace mágico cuando no hay sesión"
Handler-->>Cliente : "matricula o verificación requerida"
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [kh-resource-loader.ts:14-164](file://src/lib/kh-resource-loader.ts#L14-L164)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [strapi.ts:155-177](file://src/lib/strapi.ts#L155-L177)

## Análisis detallado por componente

### Controlador de adquisición gratuita

`handleFreeAcquisition` es el núcleo compartido por ambas rutas gratuitas. Realiza:

- Validación de JSON y campos obligatorios.
- Resolución de sesión de estudiante.
- Carga del paquete de recurso.
- Selección de oferta gratuita preferente cuando no se especifica `offerCode`.
- Bloqueo de preventa en V1.
- Evaluación de disponibilidad comercial.
- Validación de edición abierta.
- Verificación opcional de cupo máximo.
- Sincronización del cliente en Reservas Hub.
- Reserva opcional de franja presencial.
- Activación de concesión vía Strapi.
- Envío de correo y enlace mágico cuando no hay sesión activa.

```mermaid
flowchart TD
Inicio["Entrada handleFreeAcquisition"] --> Parse["Parsear JSON"]
Parse --> ValidarCampos["Validar recursoSlug, programaSlug, nombre y email"]
ValidarCampos --> Bundle["Cargar bundle desde Strapi"]
Bundle --> Oferta["Seleccionar oferta gratuita o explícita"]
Oferta --> Preventa{"Es preventa?"}
Preventa --> |Sí| ErrorPreventa["Devolver presale_disabled_v1"]
Preventa --> |No| Readiness["Evaluar release_readiness"]
Readiness --> Elegible{"Es elegible?"}
Elegible --> |No| ErrorNoElegible["Devolver resource_not_ready"]
Elegible --> Edicion["Resolver edición abierta"]
Edicion --> Cupo{"Tiene cupo y ya está lleno?"}
Cupo --> |Sí| ErrorCupo["Devolver edition_full"]
Cupo --> |No| Cliente["Asegurar cliente en Reservas Hub"]
Cliente --> Franja{"Hay disponibilidad presencial?"}
Franja --> |Sí| Reservar["Reservar franja en Reservas Hub"]
Franja --> |No| Concesion["Activar concesión en Strapi"]
Reservar --> Concesion
Concesion --> Sesion{"¿Sesión activa?"}
Sesion --> |Sí| RespuestaActiva["Devolver matrícula o concesión activa"]
Sesion --> |No| Magic["Crear enlace mágico y enviar correo"]
Magic --> RespuestaVerificacion["Devolver verificationRequired"]
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

**Fuentes de sección**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Checkout: POST /api/checkout/iniciar

`iniciar.ts` implementa el flujo de pago o reserva presencial. Sus pasos principales son:

1. Parsear JSON y extraer campos.
2. Leer sesión de estudiante.
3. Validar nombre, correo y teléfono.
4. Cargar el paquete de recurso.
5. Seleccionar oferta.
6. Rechazar preventa en V1 con `presale_disabled_v1`.
7. Evaluar `release_readiness`.
8. Rechazar ofertas gratuitas y redirigir a la ruta gratuita.
9. Resolver edición abierta.
10. Determinar si requiere franja presencial.
11. Mapear slug comercial en Reservas Hub.
12. Asegurar cliente en Reservas Hub.
13. Actualizar o crear estudiante.
14. Enviar orden o reserva a Reservas Hub.
15. Devolver snapshot inmutable y URL de checkout.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Checkout as "iniciar.ts"
participant Loader as "kh-resource-loader.ts"
participant Domain as "kh-domain-core.mjs"
participant Auth as "portal-auth.ts"
participant Reservas as "Reservas Hub"
Cliente->>Checkout : "POST /api/checkout/iniciar"
Checkout->>Checkout : "Validar JSON, nombre, email, teléfono"
Checkout->>Loader : "loadKnowledgeResourceBundle"
Loader-->>Checkout : "bundle"
Checkout->>Checkout : "selectOfferForRequest"
Checkout->>Domain : "evaluateBundleReadiness"
Domain-->>Checkout : "eligible, blockers"
Checkout->>Auth : "upsertEstudiante"
Auth-->>Checkout : "estudiante o conflicto de identidad"
Checkout->>Reservas : "POST /api/ordenes o /api/reservas"
Reservas-->>Checkout : "codigo, estado, checkout_url"
Checkout-->>Cliente : "ok, snapshot, checkoutUrl"
```

**Fuentes del diagrama**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [kh-resource-loader.ts:14-164](file://src/lib/kh-resource-loader.ts#L14-L164)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)

**Fuentes de sección**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)

### Disponibilidad: GET /api/checkout/disponibilidad

La ruta calcula un rango de fechas desde mañana hasta `dias` días después, filtra slots sin capacidad disponible y propaga el estado HTTP del servicio Reservas Hub.

```mermaid
flowchart TD
Entrada["GET /api/checkout/disponibilidad"] --> Parametros["Extraer recurso y dias"]
Parametros --> ValidarSlug{"Slug válido?"}
ValidarSlug --> |No| ErrorParametro["Devolver 400 con error de parámetro"]
ValidarSlug --> |Sí| CalcularFechas["Calcular desde y hasta"]
CalcularFechas --> Consultar["Consultar Reservas Hub"]
Consultar --> Ok{"Respuesta OK?"}
Ok --> |No| PropagarError["Propagar error del upstream"]
Ok --> |Sí| FiltrarSlots["Filtrar slots con capacidad > 0"]
FiltrarSlots --> Respuesta["Devolver ok y slots"]
```

**Fuentes del diagrama**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

**Fuentes de sección**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

### Políticas de versionado semver, version_scope y snapshot inmutable

`kh-domain-core.mjs` define las reglas de versión y accesibilidad:

- `parseSemver` convierte strings como `1.2.3` en componentes numéricos.
- `compareSemver` compara versiones mayores, menores y parches.
- `defaultVersionScopeForResourceType` asigna `fixed_version` a planos y kits técnicos, y `minor_updates` por defecto a otros tipos.
- `evaluateVersionAccess` verifica concesión activa, expiración, estado de versión y alcance de versión.
- `evaluateReleaseReadiness` construye bloqueadores y decide el estado visible de disponibilidad.

Las reglas aplicadas son:

| Escopo | Comportamiento |
|---|---|
| `fixed_version` | Solo coincide exactamente con `version_inicial`. |
| `minor_updates` | Debe ser la misma versión mayor y mayor o igual que `version_inicial`. |
| `all_versions` | Permite cualquier versión mayor. |
| `time_boxed` | Requiere `expira_at` y aplica el scope base indicado. |

El snapshot inmutable enviado a Reservas Hub incluye:

- `recursoDocumentId`
- `recursoSlug`
- `offerCode`
- `edicionCodigo`
- `edicionDocumentId`
- `precioCop`
- `moneda`
- `versionInicial`
- `versionScope`
- `licenciaTipo`

Esto asegura que el pago y la concesión queden vinculados a la versión y política vigentes en el momento del checkout, no a cambios posteriores del recurso.

```mermaid
classDiagram
class Dominio {
+parseSemver(value)
+compareSemver(a, b)
+defaultVersionScopeForResourceType(tipoRecurso)
+evaluateVersionAccess(params)
+evaluateReleaseReadiness(params)
}
class PaqueteRecurso {
+recurso
+versiones
+versionVigente
+activos
+ofertas
+ediciones
+programa
}
class SelectorOferta {
+selectOfferForRequest(bundle, options)
}
Dominio <.. PaqueteRecurso : "evalúa readiness"
SelectorOferta --> PaqueteRecurso : "lee ofertas y ediciones"
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [kh-resource-loader.ts:4-164](file://src/lib/kh-resource-loader.ts#L4-L164)

**Fuentes de sección**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [iniciar.ts:180-210](file://src/pages/api/checkout/iniciar.ts#L180-L210)

### Restricción de preventa en V1

Ambos flujos rechazan explícitamente ofertas con `disponibilidad_comercial === 'preventa'`:

- `free-acquisition-handler.ts` devuelve `code: 'presale_disabled_v1'` con estado 409.
- `iniciar.ts` devuelve `code: 'presale_disabled_v1'` con estado 409.
- `evaluateReleaseReadiness` añade el bloqueador `preventa_deshabilitada_v1`.

Esto significa que la preventa no es un estado transitorio permitido en V1; debe estar explícitamente deshabilitada antes de permitir adquisición o checkout.

**Fuentes de sección**
- [free-acquisition-handler.ts:77-86](file://src/lib/free-acquisition-handler.ts#L77-L86)
- [iniciar.ts:79-88](file://src/pages/api/checkout/iniciar.ts#L79-L88)
- [kh-domain-core.mjs:237-246](file://src/lib/kh-domain-core.mjs#L237-L246)

### Interacción con ofertas comerciales, ediciones de cohorte, concesiones y matrículas

El flujo depende de cuatro entidades clave:

| Entidad | Rol en el flujo |
|---|---|
| Oferta comercial | Define precio, moneda, `version_scope`, disponibilidad comercial y posible vínculo con Reservas Hub. |
| Edición de cohorte | Agrupa fecha, cupo, ubicación, tipo de evento y slug comercial. |
| Concesión de acceso | Actúa como permiso vinculado a estudiante, recurso, oferta y edición. |
| Matrícula | Resultado observable tras activación exitosa; se emite notificación cuando está activa. |

`loadKnowledgeResourceBundle` carga ofertas y ediciones en paralelo. `selectOfferForRequest` resuelve la oferta por `offerCode`, por `edicionCodigo`, por preferencia gratuita o por disponibilidad comercial. `free-acquisition-handler.ts` activa la concesión mediante `strapiAction('concesiones-acceso/procesar-evento', 'POST', ...)`.

**Fuentes de sección**
- [kh-resource-loader.ts:66-121](file://src/lib/kh-resource-loader.ts#L66-L121)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [free-acquisition-handler.ts:220-248](file://src/lib/free-acquisition-handler.ts#L220-L248)

### Diferencia entre inscripción gratuita y compra mediante reservas

| Aspecto | Inscripción gratuita | Compra mediante reservas |
|---|---|---|
| Ruta principal | `/api/recursos/adquirir-gratis` o `/api/aula/inscribir-gratis` | `/api/checkout/iniciar` |
| Oferta permitida | Gratuita o sin precio mayor a cero. | Precio mayor a cero. |
| Redirección si es gratuita | Procesa directamente. | Devuelve `free_offer_use_direct_endpoint`. |
| Pago | No genera orden de pago. | Envía orden o reserva a Reservas Hub. |
| Franja presencial | Puede reservar franja si existe `disponibilidadId`. | Obligatoria para eventos presenciales. |
| Identidad | Puede usar enlace mágico sin sesión. | Preferiblemente con sesión; actualiza estudiante. |
| Respuesta clave | `grantCodigo`, `matriculaCodigo`, `qrToken`, `verificationRequired`. | `codigo`, `estado`, `checkoutUrl`, `snapshot`. |

```mermaid
flowchart TD
Decidir{"¿Oferta gratuita o precio <= 0?"}
Decidir --> |Sí| Gratuito["Usar adquirir-gratis o inscribir-gratis"]
Decidir --> |No| Pago["Usar checkout/iniciar"]
Gratuito --> ConcesionGratuita["Activar concesión gratuita"]
Pago --> Orden["Enviar orden o reserva a Reservas Hub"]
ConcesionGratuita --> MatriculaGratuita["Devolver matrícula o verificación"]
Orden --> CheckoutUrl["Devolver URL de pago y snapshot"]
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:102-111](file://src/lib/free-acquisition-handler.ts#L102-L111)
- [iniciar.ts:104-113](file://src/pages/api/checkout/iniciar.ts#L104-L113)

**Fuentes de sección**
- [free-acquisition-handler.ts:102-111](file://src/lib/free-acquisition-handler.ts#L102-L111)
- [iniciar.ts:104-113](file://src/pages/api/checkout/iniciar.ts#L104-L113)

## Análisis de dependencias

Las rutas dependen de capas bien definidas:

- **Capa de ruta:** recibe HTTP y delega.
- **Capa de controlador:** valida, resuelve bundle y aplica políticas.
- **Capa de dominio:** semver, scope, readiness y grafos de relación.
- **Capa de persistencia:** Strapi para recursos, versiones, ofertas, ediciones, estudiantes y concesiones.
- **Capa externa:** Reservas Hub para clientes, órdenes y franjas.
- **Capa de sesión:** Redis para sesiones y enlaces mágicos.

```mermaid
graph LR
Rutas["Rutas API"] --> Controlador["free-acquisition-handler.ts"]
Rutas --> Checkout["iniciar.ts"]
Controlador --> Carga["kh-resource-loader.ts"]
Checkout --> Carga
Carga --> Dominio["kh-domain-core.mjs"]
Controlador --> Persistencia["strapi.ts"]
Checkout --> Persistencia
Controlador --> Externo["reservas-sync.ts"]
Checkout --> Externo
Controlador --> Sesion["portal-auth.ts"]
Checkout --> Sesion
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:1-17](file://src/lib/free-acquisition-handler.ts#L1-L17)
- [iniciar.ts:1-14](file://src/pages/api/checkout/iniciar.ts#L1-L14)
- [kh-resource-loader.ts:1-2](file://src/lib/kh-resource-loader.ts#L1-L2)
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [reservas-sync.ts:1-13](file://src/lib/reservas-sync.ts#L1-L13)
- [portal-auth.ts:1-9](file://src/lib/portal-auth.ts#L1-L9)

**Fuentes de sección**
- [free-acquisition-handler.ts:1-17](file://src/lib/free-acquisition-handler.ts#L1-L17)
- [iniciar.ts:1-14](file://src/pages/api/checkout/iniciar.ts#L1-L14)
- [kh-resource-loader.ts:1-2](file://src/lib/kh-resource-loader.ts#L1-L2)
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [reservas-sync.ts:1-13](file://src/lib/reservas-sync.ts#L1-L13)
- [portal-auth.ts:1-9](file://src/lib/portal-auth.ts#L1-L9)

## Consideraciones de rendimiento

El flujo de checkout realiza varias llamadas externas. Para evitar lecturas innecesarias a Strapi y tiempos de respuesta lentos:

1. **Evitar múltiples cargas del mismo bundle.** `loadKnowledgeResourceBundle` hace consultas paralelas a versiones, ofertas y ediciones. No repetir la llamada dentro del mismo request.
2. **Limitar paginación.** Las consultas usan `pageSize` razonable: 50 para versiones y ofertas, 20 para ediciones, 500 para concesiones activas de una edición.
3. **No leer todos los activos si no son necesarios.** `evaluateReleaseReadiness` filtra activos privados solo para tipos descargables.
4. **Usar `Cache-Control: no-store`.** Tanto `iniciar.ts` como `disponibilidad.ts` marcan respuestas como no almacenables.
5. **Mantener timeouts cortos.** Las llamadas a Strapi tienen 10 segundos, las acciones 15 segundos, las reservas 8 a 15 segundos según el endpoint.
6. **No confiar en caché de navegador para decisiones comerciales.** Precios, disponibilidad y snapshots deben resolverse en backend.
7. **Separar lectura de escritura.** La ruta de disponibilidad solo lee; no debe escribir concesiones ni matrículas.
8. **Reutilizar `buildReservasPortalUrls`.** Construir URLs manualmente duplica lógica y aumenta riesgo de inconsistencia.

**Fuentes de sección**
- [kh-resource-loader.ts:66-92](file://src/lib/kh-resource-loader.ts#L66-L92)
- [kh-domain-core.mjs:248-260](file://src/lib/kh-domain-core.mjs#L248-L260)
- [iniciar.ts:20-24](file://src/pages/api/checkout/iniciar.ts#L20-L24)
- [disponibilidad.ts:11-15](file://src/pages/api/checkout/disponibilidad.ts#L11-L15)
- [strapi.ts:66-97](file://src/lib/strapi.ts#L66-L97)
- [strapi.ts:155-177](file://src/lib/strapi.ts#L155-L177)

## Guía de solución de problemas

### Recursos no adquiribles

**Síntoma:** `resource_not_ready` con bloqueadores.

**Causas probables:**

- Recurso no publicado.
- Licencia no definida.
- Sin versión vigente publicada.
- Sin oferta comercial.
- Oferta con disponibilidad distinta a `disponible`.
- Política de versión no definida.
- Sin activos privados reales para recursos descargables.
- Sin ediciones abiertas para talleres, eventos o actividades.

**Acción:** Revisar `blockers` y `estadoDisponibilidadVisible` en la respuesta. Corregir estado editorial, versión vigente, oferta y activos antes de exponer el recurso.

**Fuentes de sección**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [free-acquisition-handler.ts:88-100](file://src/lib/free-acquisition-handler.ts#L88-L100)
- [iniciar.ts:90-102](file://src/pages/api/checkout/iniciar.ts#L90-L102)

### Oferta expirada o vencida

**Síntoma:** Acceso denegado por expiración de concesión.

**Causa:** `evaluateVersionAccess` comprueba `grant.expira_at` y lo compara con la hora actual.

**Acción:** Renovar la concesión, ampliar `expira_at` o emitir una nueva matrícula según el origen de activación.

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Versión no disponible

**Síntoma:** `invalid_semver`, `fixed_version_mismatch`, `minor_updates_out_of_scope` o `unsupported_scope`.

**Causa:** La versión solicitada no cumple el `version_scope` de la concesión.

**Acción:** Verificar `version_inicial`, `version_scope` y `version_scope_base`. Ajustar la política de versión en la oferta o conceder un scope compatible.

**Fuentes de sección**
- [kh-domain-core.mjs:64-92](file://src/lib/kh-domain-core.mjs#L64-L92)
- [kh-domain-core.mjs:127-159](file://src/lib/kh-domain-core.mjs#L127-L159)

### Identidad inválida o conflicto

**Síntoma:** `identity_conflict` con mensaje descriptivo.

**Causa:** `upsertEstudiante` detectó identidades inconsistentes entre `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y email.

**Acción:** Revisar qué identidades externas apuntan al mismo email. No forzar creación manual sin reconciliar claves externas primero.

**Fuentes de sección**
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [iniciar.ts:154-165](file://src/pages/api/checkout/iniciar.ts#L154-L165)

### Edición completa

**Síntoma:** `edition_full`.

**Causa:** La edición tiene `cupo_maximo` y ya existen suficientes concesiones activas distintas por `subject_key`.

**Acción:** Ampliar cupo, archivar concesiones obsoletas o dirigir al usuario a otra edición abierta.

**Fuentes de sección**
- [free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)

### Franja no disponible

**Síntoma:** `slot_unavailable` o mensaje genérico de cupo no disponible.

**Causa:** El servicio Reservas Hub respondió 409 o no encontró franja con capacidad.

**Acción:** Solicitar nuevamente `/api/checkout/disponibilidad` y seleccionar otro slot.

**Fuentes de sección**
- [free-acquisition-handler.ts:181-218](file://src/lib/free-acquisition-handler.ts#L181-L218)
- [disponibilidad.ts:30-47](file://src/pages/api/checkout/disponibilidad.ts#L30-L47)

### Preventa deshabilitada en V1

**Síntoma:** `presale_disabled_v1`.

**Causa:** La oferta tiene `disponibilidad_comercial === 'preventa'`.

**Acción:** Cambiar la oferta a `disponible` antes de permitir adquisición o checkout en V1.

**Fuentes de sección**
- [free-acquisition-handler.ts:77-86](file://src/lib/free-acquisition-handler.ts#L77-L86)
- [iniciar.ts:79-88](file://src/pages/api/checkout/iniciar.ts#L79-L88)
- [kh-domain-core.mjs:237-246](file://src/lib/kh-domain-core.mjs#L237-L246)

### Error de conexión con Reservas Hub

**Síntoma:** `Error conectando con Reservas Hub` o `No se pudo iniciar la reserva/pago`.

**Causa:** Timeout, error HTTP o JSON inválido del servicio externo.

**Acción:** Revisar `RESERVAS_API_URL`, token de sincronización, logs del servicio Reservas Hub y estado de la red interna.

**Fuentes de sección**
- [iniciar.ts:212-251](file://src/pages/api/checkout/iniciar.ts#L212-L251)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

### Error de conexión con Strapi

**Síntoma:** Mensajes que incluyen `Strapi GET`, `Strapi POST`, `Strapi PUT` o `Strapi DELETE`.

**Causa:** Token inválido, recurso no encontrado, filtro inválido o timeout de 10 segundos.

**Acción:** Verificar `STRAPI_URL`, `STRAPI_TOKEN`, filtros y tamaño de respuesta. Evitar queries anidados profundos en hot paths de checkout.

**Fuentes de sección**
- [strapi.ts:66-97](file://src/lib/strapi.ts#L66-L97)
- [strapi.ts:99-177](file://src/lib/strapi.ts#L99-L177)

## Conclusión

Las rutas documentadas separan claramente dos intenciones:

- **Adquisición gratuita:** válida para recursos gratuitos, con opción de enlace mágico y activación directa de concesión.
- **Checkout:** válido para recursos de pago o reservas presenciales, con snapshot inmutable, resolución de oferta en backend y envío a Reservas Hub.

Las políticas de versión semver, `version_scope`, snapshot inmutable, `release_readiness` y bloqueo de preventa en V1 protegen tanto al estudiante como al negocio contra compras o accesos inconsistentes. El mayor riesgo operativo es la dependencia de Strapi y Reservas Hub; por eso las recomendaciones de rendimiento enfatizan cargas paralelas limitadas, timeouts claros y ausencia de caché de navegador en decisiones comerciales.