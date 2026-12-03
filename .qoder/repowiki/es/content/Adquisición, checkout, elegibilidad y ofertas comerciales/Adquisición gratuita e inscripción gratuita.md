# Adquisición gratuita e inscripción gratuita

<cite>
**Archivos referenciados en este documento**
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [matricula.ts](file://strapi/src/api/matricula/services/matricula.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el flujo gratuito](#estructura-del-proyecto-relacionada-con-el-flujo-gratuito)
3. [Punto único de orquestación: handleFreeAcquisition](#punto-único-de-orquestación-handlefreeacquisition)
4. [Flujo completo desde las rutas hasta Strapi](#flujo-completo-desde-las-rutas-hasta-strapi)
5. [Payload esperado y respuestas HTTP](#payload-esperado-y-respuestas-http)
6. [Códigos de error y casos operativos](#códigos-de-error-y-casos-operativos)
7. [Relación con kh-domain-core, concesión de acceso y matrícula](#relación-con-kh-domain-core-concesión-de-acceso-y-matrícula)
8. [Complemento al checkout comercial sin exponer rutas inseguras](#complemento-al-checkout-comercial-sin-exponer-rutas-inseguras)
9. [Consideraciones de rendimiento y seguridad](#consideraciones-de-rendimiento-y-seguridad)
10. [Guía de solución de problemas](#guía-de-solución-de-problemas)
11. [Conclusión](#conclusión)

## Introducción

Este documento describe cómo funciona la adquisición gratuita de un recurso o la inscripción gratuita a una cohorte dentro del sistema de formación. El objetivo es que tanto desarrolladores como operadores puedan entender el recorrido completo desde `POST /api/recursos/adquirir-gratis` y `POST /api/aula/inscribir-gratis`, pasando por la validación de identidad estudiantil, la evaluación de elegibilidad, la prevención de duplicados y la creación segura de concesiones y matrículas en Strapi.

El sistema se compone de dos entornos separados:

- Un BFF Astro 7 en servidor renderizado que expone las rutas API y aplica la lógica de negocio antes de llamar a Strapi.
- Un Strapi 5 sobre PostgreSQL que persiste los datos del dominio, incluyendo estudiantes, recursos, ofertas, ediciones, concesiones y matrículas.

La ruta `POST /api/recursos/adquirir-gratis` está orientada a adquirir un recurso gratuito. La ruta `POST /api/aula/inscribir-gratis` está orientada a inscribirse gratuitamente en una edición o cohorte. Ambas comparten el mismo controlador interno `handleFreeAcquisition`, lo que garantiza un comportamiento idéntico para ambos puntos de entrada.

## Estructura del proyecto relacionada con el flujo gratuito

Las rutas públicas son delgadas y delegan toda la lógica a un archivo central. Esto reduce la superficie de riesgo y mantiene la coherencia entre adquisición de recursos e inscripción a aulas.

```mermaid
graph TB
A["Cliente<br/>navegador o integración"] --> B["Ruta POST /api/recursos/adquirir-gratis"]
A --> C["Ruta POST /api/aula/inscribir-gratis"]
B --> D["handleFreeAcquisition"]
C --> D
D --> E["Validación de identidad y payload"]
D --> F["Carga del paquete de conocimiento"]
D --> G["Selección de oferta gratuita"]
D --> H["Evaluación de disponibilidad y cupo"]
D --> I["Reservas Hub opcional"]
D --> J["Strapi concesiones-acceso/procesar-evento"]
J --> K["Creación de estudiante si falta"]
J --> L["Creación o reactivación de matrícula"]
J --> M["Creación o actualización de concesión"]
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [concesion-acceso.ts:81-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L882)

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

## Punto único de orquestación: handleFreeAcquisition

`handleFreeAcquisition` es el único punto donde ocurre la orquestación real. Las dos rutas solo envían la solicitud entrante a esta función.

### Responsabilidades principales

| Responsabilidad | Comportamiento |
|---|---|
| Parseo del cuerpo | Devuelve `400` con `JSON inválido` cuando el JSON no puede leerse. |
| Campos mínimos | Exige `recursoSlug` o `programaSlug`. |
| Identidad estudiantil | Usa nombre, correo y teléfono de la sesión del portal o del cuerpo. |
| Validación básica | Nombre mínimo de dos caracteres y formato de correo electrónico. |
| Paquete de conocimiento | Carga recurso, programa, versiones, activos, ofertas y ediciones. |
| Oferta gratuita | Rechaza preventa, recursos no listos y ofertas que requieren pago. |
| Edición | Valida que la edición exista y esté abierta o en curso. |
| Cupo | Cuenta concesiones activas por `subject_key` y compara con `cupo_maximo`. |
| Reservas opcionales | Intenta reservar franja presencial cuando hay `disponibilidadId` y mapeo comercial. |
| Transacción Strapi | Envía un evento `grant.activated` a `concesiones-acceso/procesar-evento`. |
| Revisión | Si el backend requiere revisión, devuelve `reviewRequired`. |
| Notificación | Envía evento de matricula activada cuando la matrícula queda activa. |
| Sesión vs verificación | Si ya hay sesión, responde con códigos; si no, genera enlace mágico y correo de bienvenida. |

### Contexto obligatorio

El contexto mínimo incluye:

- `subject_key`: identificador único del estudiante resuelto por Strapi.
- `recurso`: recurso de conocimiento cargado desde Strapi.
- `programa`: programa asociado al recurso, cuando existe.
- `oferta`: oferta seleccionada, preferentemente gratuita.
- `edicion`: edición abierta o en curso, cuando corresponde.
- `slot`: información de franja reservada, cuando aplica.

### Prevención de duplicados

La idempotencia dual se construye en dos capas:

1. **Capa BFF**: el handler calcula un `eventId` basado en correo, recurso, oferta y edición.
2. **Capa Strapi**: `procesarEvento` busca un `evento_inbox` con ese `event_id`. Si ya existe, devuelve el resultado anterior sin crear concesiones ni matrículas duplicadas.

Además, cada concesión almacena un `origin_dedup_key` derivado de origen, referencia externa, oferta, `subject_key` y recurso. Esto protege contra intentos repetidos con el mismo contexto lógico.

**Fuentes de sección**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [concesion-acceso.ts:130-154](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L130-L154)
- [concesion-acceso.ts:492-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L505)

## Flujo completo desde las rutas hasta Strapi

El siguiente diagrama muestra la secuencia real desde la ruta pública hasta la transacción interna de Strapi.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Ruta as "Ruta API"
participant Handler as "handleFreeAcquisition"
participant Reservas as "Reservas Hub"
participant Strapi as "Strapi concesiones-acceso"
participant DB as "Base de datos"
Cliente->>Ruta : "POST /api/recursos/adquirir-gratis"
Ruta->>Handler : "Delega request"
Handler->>Handler : "Valida JSON, recursoSlug o programaSlug, nombre y correo"
Handler->>Handler : "Carga paquete de conocimiento y evalúa elegibilidad"
Handler->>Handler : "Selecciona oferta gratuita y valida edición"
Handler->>Reservas : "Intenta reserva de franja (opcional)"
Reservas-->>Handler : "Código de reserva o error de cupo"
Handler->>Strapi : "POST concesiones-acceso/procesar-evento"
Strapi->>DB : "Busca evento_inbox por event_id"
DB-->>Strapi : "Evento existente o nuevo"
Strapi->>DB : "Resuelve estudiante por reservasUserId, reservasClienteId, iwagranjaUserId o email"
Strapi->>DB : "Crea estudiante si no existe"
Strapi->>DB : "Busca o crea matrícula por estudiante y programa"
Strapi->>DB : "Calcula origin_dedup_key"
Strapi->>DB : "Crea o actualiza concesión"
Strapi-->>Handler : "Resultado con grantCodigo, matriculaCodigo y estado"
Handler-->>Cliente : "Respuesta exitosa o requiere verificación"
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [concesion-acceso.ts:81-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L882)

### Paso a paso operativo

1. **Entrada única.** Tanto `/api/recursos/adquirir-gratis` como `/api/aula/inscribir-gratis` llaman a `handleFreeAcquisition`.
2. **Validación inicial.** Se parsea el JSON, se exige `recursoSlug` o `programaSlug`, y se validan nombre y correo.
3. **Paquete de conocimiento.** Se carga el recurso y su contexto mediante el cargador de recursos.
4. **Selección de oferta.** Si no se envía `offerCode`, se prefiere una oferta gratuita.
5. **Elegibilidad.** Se rechazan preventas, recursos no publicados y recursos sin versión vigente.
6. **Edición.** Se valida que la edición exista y esté abierta o en curso.
7. **Cupo.** Se cuentan concesiones activas por `subject_key` y se compara con `cupo_maximo`.
8. **Reserva opcional.** Si hay `disponibilidadId` y mapeo comercial, se intenta reservar franza en Reservas Hub.
9. **Transacción.** Se llama a `concesiones-acceso/procesar-evento` dentro de una transacción de base de datos.
10. **Resultado.** Se responde con códigos de concesión, matrícula, QR y URL del portal de aprendizaje.

**Fuentes de sección**
- [free-acquisition-handler.ts:32-248](file://src/lib/free-acquisition-handler.ts#L32-L248)
- [concesion-acceso.ts:130-273](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L130-L273)

## Payload esperado y respuestas HTTP

### Campos esperados

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `recursoSlug` | string | Condicionado | Slug del recurso de conocimiento. |
| `programaSlug` | string | Condicionado | Slug del programa de aprendizaje. |
| `offerCode` | string | Opcional | Código de oferta comercial o gratuita. |
| `edicionCodigo` | string | Opcional | Código de la edición o cohorte. |
| `disponibilidadId` | string | Opcional | Franja horaria para eventos presenciales. |
| `nombre` | string | Opcional | Nombre del estudiante; se complementa con la sesión del portal. |
| `email` | string | Opcional | Correo del estudiante; se complementa con la sesión del portal. |
| `telefono` | string | Opcional | Teléfono del estudiante. |

Si no se envía `recursoSlug` ni `programaSlug`, la respuesta es `400` con el mensaje `recursoSlug o programaSlug requerido`.

### Respuestas exitosas

Cuando la adquisición o inscripción termina correctamente, la respuesta contiene campos como:

- `ok: true`
- `hasActiveSession`: indica si ya había sesión del portal.
- `grantCodigo`: código de la concesión creada.
- `matriculaCodigo`: código de la matrícula creada o reactivada.
- `qrToken`: token QR cuando aplica.
- `edicionCodigo`: código de la edición asociada.
- `recursoSlug` y `programaSlug`.
- `portalAprendizajeUrl` o `loginUrl`.

Si el usuario no tiene sesión activa, la respuesta también incluye `verificationRequired: true` y un mensaje indicando que debe verificar su identidad por correo.

### Ejemplo conceptual de solicitud

```json
{
  "recursoSlug": "recurso-ejemplo",
  "programaSlug": "programa-ejemplo",
  "offerCode": "GRATIS-2026",
  "edicionCodigo": "COH-2026-A",
  "disponibilidadId": "DISPON-001",
  "nombre": "Ana García",
  "email": "ana@ejemplo.co",
  "telefono": "+573000000000"
}
```

### Ejemplo conceptual de respuesta exitosa con sesión

```json
{
  "ok": true,
  "hasActiveSession": true,
  "grantCodigo": "CON-2026-ABCDEF",
  "matriculaCodigo": "MAT-2026-XYZ",
  "qrToken": "QR-abcdef123456",
  "edicionCodigo": "COH-2026-A",
  "recursoSlug": "recurso-ejemplo",
  "programaSlug": "programa-ejemplo",
  "portalAprendizajeUrl": "https://formacion.iwage.co/mi-aprendizaje"
}
```

### Ejemplo conceptual de respuesta exitosa sin sesión

```json
{
  "ok": true,
  "hasActiveSession": false,
  "verificationRequired": true,
  "recursoSlug": "recurso-ejemplo",
  "programaSlug": "programa-ejemplo",
  "message": "Solicitud procesada. Revisa tu correo para verificar tu identidad y acceder a tu biblioteca.",
  "loginUrl": "https://formacion.iwage.co/login"
}
```

**Fuentes de sección**
- [free-acquisition-handler.ts:32-60](file://src/lib/free-acquisition-handler.ts#L32-L60)
- [free-acquisition-handler.ts:261-325](file://src/lib/free-acquisition-handler.ts#L261-L325)

## Códigos de error y casos operativos

### Errores de validación

| Estado | Código o mensaje | Significado |
|---|---|---|
| `400` | `JSON inválido` | El cuerpo no es JSON válido. |
| `400` | `recursoSlug o programaSlug requerido` | Falta el identificador del recurso o programa. |
| `400` | `Ingresa tu nombre completo.` | El nombre tiene menos de dos caracteres. |
| `400` | `Ingresa un correo electrónico válido.` | El correo no cumple el formato esperado. |

### Errores de elegibilidad

| Estado | Código | Mensaje |
|---|---|---|
| `404` | — | `Recurso no encontrado`. |
| `409` | `presale_disabled_v1` | La oferta está en preventa y no está habilitada. |
| `409` | `resource_not_ready` | El recurso no cumple condiciones de publicación o disponibilidad. |
| `409` | `offer_requires_payment` | La oferta requiere pago; debe usarse el checkout comercial. |
| `409` | `edition_not_open` | La edición no está abierta o no hay edición disponible. |
| `409` | `edition_full` | Los cupos de la edición están completos. |

### Casos donde no se crea matrícula

Una matrícula no se crea cuando:

- No hay oferta comercial válida asociada al recurso.
- El recurso no está publicado.
- No hay versión vigente publicada.
- La oferta es de preventa deshabilitada.
- La edición no está abierta.
- El recurso no tiene programa asociado y la matrícula depende del programa.
- El evento entra en revisión por conflicto de identidad o inconsistencia de oferta.

En estos casos, el handler o el controlador devuelven mensajes claros con código de error, y el registro queda en `evento_inbox` con estado `revision` para intervención manual.

### Caso de identidad inválida

Si múltiples identificadores apuntan a estudiantes distintos, o si un identificador externo no coincide con el correo, el controlador marca `identityConflict` y devuelve `reviewRequired: true`. No se fusionan cuentas automáticamente.

**Fuentes de sección**
- [free-acquisition-handler.ts:45-168](file://src/lib/free-acquisition-handler.ts#L45-L168)
- [free-acquisition-handler.ts:250-259](file://src/lib/free-acquisition-handler.ts#L250-L259)
- [concesion-acceso.ts:182-242](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L242)
- [concesion-acceso.ts:367-437](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L367-L437)

## Relación con kh-domain-core, concesión de acceso y matrícula

### kh-domain-core.mjs

`kh-domain-core.mjs` define el vocabulario del dominio y funciones auxiliares usadas por otros módulos. En este flujo, es relevante porque:

- Define estados editoriales, disponibilidades comerciales y tipos de relación.
- Calcula claves de deduplicación por origen, referencia, oferta, `subject_key` y recurso.
- Evalúa políticas de versión, incluyendo `fixed_version`, `minor_updates` y `time_boxed`.
- Evalúa madurez editorial y bloqueos de publicación.

Estas utilidades garantizan que la misma regla de negocio se aplique tanto en el BFF como en Strapi.

### Concesión de acceso

El controlador `concesiones-acceso` implementa `procesarEvento`. Este método:

- Busca un evento previo por `event_id`.
- Resuelve identidad por varios identificadores externos.
- Crea o actualiza estudiante.
- Resuelve recurso, programa, oferta y edición.
- Calcula `origin_dedup_key`.
- Crea o actualiza concesión.
- Crea o reactiva matrícula cuando hay programa.
- Actualiza estado de matrícula tras revocación o expiración.
- Persiste `evento_inbox` con resumen ejecutable.

### Matrícula

El servicio de matrícula es un adaptador estándar de Strapi. La lógica real de creación, búsqueda y actualización de matrícula vive en el controlador de concesión, que usa el UID `api::matricula.matricula`.

```mermaid
classDiagram
class FreeAcquisitionHandler {
+handleFreeAcquisition(request) Response
-validatePayload(body) boolean
-loadBundle(context) Bundle
-selectOffer(bundle, context) Offer
-evaluateReadiness(bundle, offer) Readiness
-checkEditionAndCupo(bundle, edition) boolean
-callReservasHub(slotInfo) Reservation
-callStrapiProcesarEvento(payload) Result
}
class ConcesionController {
+procesarEvento(ctx) void
-resolveIdentity(cliente) Estudiante
-resolveResource(programa, recurso, oferta) Resource
-computeDedupKey(input) string
-createOrUpdateGrant(item) Grant
-createOrUpdateMatricula(estudiante, programa, edicion) Matricula
-persistEventInbox(outcome) EventInbox
}
class DomainCore {
+computeOriginDedupKey(input) string
+evaluateReleaseReadiness(params) Readiness
+evaluateVersionAccess(params) AccessResult
}
FreeAcquisitionHandler --> ConcesionController : "llama procesarEvento"
FreeAcquisitionHandler --> DomainCore : "usa reglas de dominio"
ConcesionController --> DomainCore : "usa clave de deduplicación"
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [concesion-acceso.ts:81-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L882)
- [kh-domain-core.mjs:94-109](file://src/lib/kh-domain-core.mjs#L94-L109)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [kh-domain-core.mjs:94-109](file://src/lib/kh-domain-core.mjs#L94-L109)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [concesion-acceso.ts:81-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L882)
- [matricula.ts:1-4](file://strapi/src/api/matricula/services/matricula.ts#L1-L4)

## Complemento al checkout comercial sin exponer rutas inseguras

El flujo gratuito no sustituye al checkout comercial. Ambos flujos son complementarios y usan contratos diferentes:

| Aspecto | Adquisición gratuita | Checkout comercial |
|---|---|---|
| Ruta principal | `/api/recursos/adquirir-gratis` | `/api/checkout/iniciar` |
| Origen | `gratis` | `pago_reservas` |
| Oferta | Debe ser gratuita y disponible | Debe tener precio mayor a cero |
| Reserva | Opcional, solo para franjas presenciales | Obligatoria para eventos presenciales |
| Revisión | Puede requerir verificación de identidad | Puede requerir conciliación de monto y moneda |
| Salida | Concesión y matrícula gratuitas | Orden o reserva comercial |

El endpoint de checkout explícitamente rechaza ofertas gratuitas y redirige al usuario al endpoint gratuito. Esto evita que un cliente intente pagar por algo que ya es gratuito y mantiene el contrato público claro.

```mermaid
flowchart TD
Inicio["Solicitud de acceso"] --> Tipo{"¿Oferta gratuita?"}
Tipo --> |Sí| Gratuito["POST /api/recursos/adquirir-gratis"]
Tipo --> |No| Comercial["POST /api/checkout/iniciar"]
Gratuito --> ValidarGratis["Validar identidad, recurso, oferta y edición"]
Comercial --> ValidarPago["Validar oferta pagada, franja y cliente"]
ValidarGratis --> StrapiGratis["concesiones-acceso/procesar-evento"]
ValidarPago --> StrapiPago["Reservas Hub y orden comercial"]
StrapiGratis --> ResultadoGratis["Concesión y matrícula gratuita"]
StrapiPago --> ResultadoPago["Orden, pago y matrícula comercial"]
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:71-111](file://src/lib/free-acquisition-handler.ts#L71-L111)
- [iniciar.ts:104-113](file://src/pages/api/checkout/iniciar.ts#L104-L113)

**Fuentes de sección**
- [iniciar.ts:104-113](file://src/pages/api/checkout/iniciar.ts#L104-L113)
- [free-acquisition-handler.ts:71-111](file://src/lib/free-acquisition-handler.ts#L71-L111)

## Consideraciones de rendimiento y seguridad

### Rendimiento

- La búsqueda de concesiones activas por edición limita a 500 registros.
- La resolución de estudiante hace cuatro búsquedas paralelas por identificador externo.
- La llamada a Reservas Hub tiene un timeout de diez segundos.
- El checkout comercial tiene un timeout de quince segundos.
- El evento de notificación se envía asíncronamente y sus errores no rompen la transacción principal.

### Seguridad

- El correo se normaliza a minúsculas.
- El nombre se trimea pero no se valida más allá del tamaño mínimo.
- La identidad se resuelve por múltiples identificadores externos sin fusión silenciosa.
- Los conflictos de identidad generan revisión manual.
- El contenido privado no se expone por URLs públicas directas.
- Las firmas HMAC se usan para integrar servicios firmados, según la convención del proyecto.

**Fuentes de sección**
- [free-acquisition-handler.ts:143-218](file://src/lib/free-acquisition-handler.ts#L143-L218)
- [concesion-acceso.ts:182-242](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L242)

## Guía de solución de problemas

### Problema: la solicitud devuelve `JSON inválido`

Verifica que el encabezado `Content-Type` sea `application/json` y que el cuerpo sea un objeto JSON válido.

### Problema: `recursoSlug o programaSlug requerido`

Envía al menos uno de los identificadores. Si estás inscribiéndote a una cohorte, envía `programaSlug`. Si estás adquiriendo un recurso específico, envía `recursoSlug`.

### Problema: `Recurso no encontrado`

El slug no corresponde a un recurso publicado. Verifica el slug en Strapi y confirma que el recurso tenga estado editorial `publicado`.

### Problema: `resource_not_ready`

El recurso aún no cumple condiciones de publicación. Revisa los bloqueadores devueltos en `blockers` y el campo `estadoDisponibilidadVisible`.

### Problema: `offer_requires_payment`

La oferta seleccionada requiere pago. Usa `/api/checkout/iniciar` en lugar del endpoint gratuito.

### Problema: `edition_not_open`

La edición no está abierta o no hay edición disponible. Verifica el estado de la edición y el código enviado.

### Problema: `edition_full`

Los cupos están completos. Espera a que se libere un cupo o cambia a otra edición abierta.

### Problema: `reviewRequired: true`

El sistema necesita verificación manual. Revisa `evento_inbox` en Strapi y el motivo en `reason`.

### Problema: correo de verificación falló

El handler registra un aviso y continúa. La concesión puede estar creada aunque el correo no llegue. Revisa logs y reintenta el envío o verifica manualmente en Strapi.

**Fuentes de sección**
- [free-acquisition-handler.ts:32-60](file://src/lib/free-acquisition-handler.ts#L32-L60)
- [free-acquisition-handler.ts:67-168](file://src/lib/free-acquisition-handler.ts#L67-L168)
- [free-acquisition-handler.ts:250-315](file://src/lib/free-acquisition-handler.ts#L250-L315)
- [concesion-acceso.ts:802-833](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L802-L833)

## Conclusión

La adquisición gratuita y la inscripción gratuita comparten un único punto de orquestación. Eso permite validar identidad, evaluar elegibilidad, prevenir duplicados y ejecutar una transacción segura en Strapi con el mismo contrato. El flujo complementa al checkout comercial sin exponer rutas inseguras, y deja trazabilidad clara en `evento_inbox`, concesiones y matrículas. Cuando falla la oferta, la edición o la identidad, el sistema responde con códigos operativos y requiere revisión humana en lugar de crear datos inconsistentes.