# Adquisición, checkout, elegibilidad y ofertas comerciales

<cite>
**Archivos referenciados en este documento**
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [schema.json (oferta-comercial)](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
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

Este documento explica el flujo completo desde la exploración de un recurso o programa hasta una matrícula activa, incluyendo:

- Adquisición gratuita.
- Inscripción gratuita.
- Checkout comercial.
- Consulta de disponibilidad.
- Validación de elegibilidad mediante `release_readiness`.
- Contexto obligatorio: `subject_key`, `programa`, `edición`.
- Prevención de preventa en la versión actual.
- Modelos Strapi `oferta-comercial` y `edicion-cohorte`.
- Integración con `app_reservas` y `reservas-sync.ts`.
- Idempotencia, duplicados, estados transitorios y rollback seguro.

El sistema opera como dos entornos separados:

- BFF Astro 7 en SSR, que expone las rutas API.
- Strapi 5 sobre PostgreSQL, que almacena los modelos de dominio.

Las variables de entorno implicadas son nombres; no se incluyen valores secretos.

## Estructura del proyecto

La ruta de adquisición gratuita está compuesta por un endpoint ligero que delega toda la lógica a un controlador compartido:

- `src/pages/api/recursos/adquirir-gratis.ts` expone `POST`.
- `src/pages/api/aula/inscribir-gratis.ts` expone `POST`.
- Ambos llaman a `handleFreeAcquisition` en `src/lib/free-acquisition-handler.ts`.

El checkout comercial tiene su propio endpoint:

- `src/pages/api/checkout/iniciar.ts` resuelve oferta, edición, elegibilidad, cliente en Reservas y redirige al pago.
- `src/pages/api/checkout/disponibilidad.ts` consulta franjas horarias disponibles en Reservas.

Los datos comerciales viven en Strapi:

- `oferta-comercial` vincula recursos y cohortes.
- `edicion-cohorte` define fechas, cupos, estado y contexto de evento.

```mermaid
graph TB
Cliente["Cliente o aplicación"] --> BFF["BFF Astro"]
BFF --> Gratis["Adquirir gratis<br/>Inscribir gratis"]
BFF --> Checkout["Checkout iniciar"]
BFF --> Disponibilidad["Disponibilidad"]
Gratis --> Handler["Manejador de adquisición gratuita"]
Handler --> Strapi["Strapi concesiones-acceso"]
Checkout --> Reservas["App Reservas"]
Disponibilidad --> Reservas
Handler --> Reservas
Strapi --> BaseDatos["PostgreSQL"]
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

## Componentes principales

### Endpoint de adquisición gratuita

| Aspecto | Detalle |
|---|---|
| Ruta | `/api/recursos/adquirir-gratis` |
| Método | `POST` |
| Autorización | Sesión opcional; si no hay sesión, genera enlace mágico |
| Cuerpo esperado | `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `nombre`, `email`, `telefono`, `disponibilidadId` |
| Respuesta exitosa | `ok`, códigos de matrícula o concesión, enlaces de aprendizaje |
| Errores comunes | JSON inválido, parámetros faltantes, recurso no encontrado, preventa prohibida, recurso no listo, oferta requiere pago, edición cerrada, cupo lleno |

El endpoint es un adaptador mínimo. La validación, selección de oferta, evaluación de elegibilidad, verificación de cupo, integración con Reservas y creación de concesión ocurren en el manejador compartido.

**Fuentes de sección**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Endpoint de inscripción gratuita

| Aspecto | Detalle |
|---|---|
| Ruta | `/api/aula/inscribir-gratis` |
| Método | `POST` |
| Comportamiento | Reutiliza `handleFreeAcquisition` |
| Diferencia conceptual | Está orientado al aula; puede usarse cuando la interfaz envía el mismo contrato que adquisición gratuita |

No implementa lógica propia adicional. Esto reduce duplicación, pero también significa que ambos endpoints comparten reglas de negocio.

**Fuentes de sección**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Endpoint de inicio de checkout comercial

| Aspecto | Detalle |
|---|---|
| Ruta | `/api/checkout/iniciar` |
| Método | `POST` |
| Parámetros clave | `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `disponibilidadId`, `nombre`, `email`, `telefono`, `cantidadPersonas` |
| Respuesta exitosa | `ok`, `codigo`, `estado`, `precioTotal`, `moneda`, `checkoutUrl`, metadatos de oferta y licencia |
| Errores comunes | JSON inválido, recurso no encontrado, preventa prohibida, recurso no disponible, oferta gratuita, edición no abierta, falta mapeo de Reservas, conflicto de identidad, error upstream |

El endpoint aplica reglas estrictas:

1. Valida cuerpo JSON.
2. Lee sesión del portal.
3. Carga el paquete de conocimiento.
4. Selecciona oferta.
5. Rechaza preventa en esta versión.
6. Evalúa elegibilidad.
7. Redirige a adquisición gratuita si la oferta es gratuita.
8. Resuelve edición abierta.
9. Verifica disponibilidad para eventos presenciales.
10. Asegura cliente en Reservas.
11. Actualiza estudiante en el portal.
12. Envía solicitud a Reservas.
13. Devuelve URL de pago o error propagado.

**Fuentes de sección**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)

### Endpoint de disponibilidad

| Aspecto | Detalle |
|---|---|
| Ruta | `/api/checkout/disponibilidad` |
| Método | `GET` |
| Parámetros | `recurso`, `dias` |
| Rango por defecto | Desde mañana hasta 45 días, entre 7 y 90 días |
| Respuesta | Franjas con capacidad disponible mayor a cero |
| Errores comunes | Parámetro `recurso` inválido, error HTTP de Reservas, error de conexión |

Este endpoint no crea matrícula. Solo filtra franjas con capacidad disponible.

**Fuentes de sección**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

### Modelo oferta-comercial

`oferta-comercial` describe condiciones comerciales vinculadas a un recurso y opcionalmente a una edición.

| Campo | Tipo | Significado |
|---|---|---|
| `codigo` | string único | Identificador comercial de la oferta |
| `recurso` | relación manyToOne | Recurso de conocimiento asociado |
| `edicion` | relación manyToOne | Cohorte o edición asociada |
| `titulo` | string requerido | Título visible de la oferta |
| `es_gratuita` | boolean | Indica si no requiere pago |
| `precio_cop` | decimal | Precio en pesos colombianos |
| `moneda` | string | Moneda, por defecto COP |
| `disponibilidad_comercial` | enumeración | Disponible, agotada, pausada, retirada, preventa |
| `version_scope` | enumeración | Alcance de versiones |
| `version_scope_base` | enumeración | Base del alcance de versiones |
| `vigencia_dias` | entero positivo | Vigencia opcional |
| `entitlement_requerido` | string | Requisito opcional de permiso |
| `reservas_recurso_slug` | string | Mapeo hacia app_reservas |
| `reservas_aliado_id` | string | Aliado comercial en Reservas |
| `comision_override_pct` | decimal | Sobreescritura opcional de comisión |
| `condiciones_comerciales_json` | json | Condiciones extensibles |
| `concesiones` | oneToMany | Matrículas o concesiones vinculadas |

**Fuentes de sección**
- [schema.json (oferta-comercial):1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)

### Modelo edicion-cohorte

`edicion-cohorte` representa cohortes, talleres o eventos con fecha, sede, cupo y estado.

| Campo | Tipo | Significado |
|---|---|---|
| `codigo` | string requerido | Código de la edición |
| `titulo` | string | Título descriptivo |
| `programa` | relación manyToOne | Programa de aprendizaje |
| `fecha_inicio` | datetime | Inicio del periodo |
| `fecha_fin` | datetime | Fin del periodo |
| `horario_texto` | string | Horario legible |
| `ubicacion_o_url` | string | Sede o enlace |
| `cupo_maximo` | entero positivo | Límite de participantes |
| `instructor_nombre` | string | Instructor responsable |
| `reservas_aliado_id` | string | Aliado en Reservas |
| `reservas_recurso_slug` | string | Mapeo hacia app_reservas |
| `estado` | enumeración | Abierta, llena, en curso, finalizada, cancelada |
| `tipo_evento` | enumeración | Taller, cohorte, evento, jornada, actividad |
| `modalidad` | enumeración | Presencial, virtual, híbrido |
| `requiere_qr` | boolean | Control de asistencia por código QR |
| `agenda_sesiones_json` | json | Agenda estructurada |
| `config_disponibilidad_json` | json | Configuración de franjas |
| `notas_logistica` | texto | Notas operativas |
| `sincronizado_reservas_at` | datetime | Marca de sincronización |
| `recurso` | relación manyToOne | Recurso de conocimiento |
| `ofertas` | oneToMany | Ofertas comerciales vinculadas |
| `matriculas` | oneToMany | Matrículas vinculadas |
| `concesiones` | oneToMany | Concesiones vinculadas |

**Fuentes de sección**
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Vista general de la arquitectura

El flujo comienza con la exploración y termina con una concesión activa. El checkout comercial nunca debe crear matrícula directamente; primero valida elegibilidad y luego delega el pago a Reservas.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant BFF as "BFF Astro"
participant Handler as "Manejador gratuito"
participant Strapi as "Strapi concesiones-acceso"
participant Reservas as "App Reservas"
Usuario->>BFF : "POST adquirir-gratis"
BFF->>Handler : "handleFreeAcquisition"
Handler->>Handler : "Validar cuerpo y sesión"
Handler->>Handler : "Cargar paquete de recurso"
Handler->>Handler : "Seleccionar oferta gratuita"
Handler->>Handler : "Evaluar release_readiness"
Handler->>Reservas : "Asegurar cliente"
Handler->>Strapi : "Procesar evento de concesión"
Strapi-->>Handler : "Matrícula o concesión activa"
Handler-->>Usuario : "Enlace mágico o acceso directo"
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

## Análisis detallado por componente

### Flujo de adquisición gratuita

El flujo sigue este orden:

1. Parsear JSON.
2. Leer sesión del portal.
3. Normalizar nombre, correo y teléfono.
4. Cargar paquete de recurso o programa.
5. Seleccionar oferta gratuita.
6. Rechazar preventa.
7. Evaluar elegibilidad.
8. Filtrar ediciones abiertas.
9. Verificar cupo máximo.
10. Asegurar cliente en Reservas.
11. Reservar franja si aplica.
12. Llamar a `concesiones-acceso/procesar-evento`.
13. Enviar correo de bienvenida si no hay sesión activa.

```mermaid
flowchart TD
Inicio["Entrada POST adquirir-gratis"] --> Parsear["Parsear JSON"]
Parsear --> ValidarSesion["Leer sesión del portal"]
ValidarSesion --> ValidarCampos["Validar nombre, correo y teléfono"]
ValidarCampos --> CargarPaquete["Cargar paquete de recurso o programa"]
CargarPaquete --> SeleccionarOferta["Seleccionar oferta gratuita"]
SeleccionarOferta --> Preventa{"¿Es preventa?"}
Preventa --> |Sí| RechazarPreventa["Rechazar preventa en V1"]
Preventa --> |No| Elegibilidad["Evaluar release_readiness"]
Elegibilidad --> ListaEdiciones["Filtrar ediciones abiertas"]
ListaEdiciones --> Cupo{"¿Cupo lleno?"}
Cupo --> |Sí| RechazarCupo["Rechazar por cupo completo"]
Cupo --> |No| ClienteReservas["Asegurar cliente en Reservas"]
ClienteReservas --> Franja{"¿Requiere franja?"}
Franja --> |Sí| ReservarFranja["Intentar reservar franja"]
Franja --> |No| CrearConcesion["Crear concesión o matrícula"]
ReservarFranja --> CrearConcesion
CrearConcesion --> Notificar["Enviar notificación o enlace mágico"]
Notificar --> Fin["Respuesta final"]
```

**Fuentes del diagrama**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

**Fuentes de sección**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Flujo de checkout comercial

El checkout comercial es más restrictivo porque involucra dinero y compromisos comerciales.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Checkout as "Checkout iniciar"
participant Loader as "Cargador de recurso"
participant Reservas as "App Reservas"
participant Strapi as "Estudiante del portal"
Usuario->>Checkout : "POST iniciar"
Checkout->>Loader : "Cargar paquete y seleccionar oferta"
Loader-->>Checkout : "Paquete, oferta y edición"
Checkout->>Checkout : "Verificar preventa prohibida"
Checkout->>Checkout : "Evaluar release_readiness"
Checkout->>Reservas : "Asegurar cliente"
Checkout->>Strapi : "Actualizar estudiante"
Checkout->>Reservas : "Crear orden o reserva"
Reservas-->>Checkout : "URL de pago o error"
Checkout-->>Usuario : "Resultado del checkout"
```

**Fuentes del diagrama**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

**Fuentes de sección**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)

### Flujo de disponibilidad

La disponibilidad es una operación de solo lectura.

```mermaid
flowchart TD
Entrada["GET disponibilidad?recurso&dias"] --> ValidarSlug["Validar slug del recurso"]
ValidarSlug --> CalcularRango["Calcular rango desde mañana"]
CalcularRango --> ConsultarReservas["Consultar franjas en Reservas"]
ConsultarReservas --> FiltrarCapacidad["Filtrar capacidad disponible mayor a cero"]
FiltrarCapacidad --> Respuesta["Devolver slots"]
```

**Fuentes del diagrama**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

**Fuentes de sección**
- [disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)

### Webhook de concesión desde Reservas

Los webhooks de Reservas deben verificarse con HMAC antes de procesarse.

```mermaid
sequenceDiagram
participant Reservas as "App Reservas"
participant BFF as "BFF Astro"
participant Webhook as "Manejador de webhook"
participant Strapi as "Strapi concesiones-acceso"
participant Email as "Correo de bienvenida"
Reservas->>BFF : "POST access-grant"
BFF->>Webhook : "handleReservasGrantWebhook"
Webhook->>Webhook : "Verificar firma HMAC"
Webhook->>Strapi : "Procesar evento de concesión"
Strapi-->>Webhook : "Estado de matrícula"
Webhook->>Email : "Enviar enlace mágico si aplica"
Webhook-->>Reservas : "Confirmación idempotente"
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

**Fuentes de sección**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

### Sincronización con app_reservas

`reservas-sync.ts` traduce el modelo de formación al modelo comercial de Reservas.

Responsabilidades clave:

- Construir URLs del portal.
- Asegurar cliente en Reservas.
- Resolver `reservas_recurso_slug`.
- Mapear marca a origen comercial.
- Sincronizar recurso, oferta y edición.
- Marcar `activo` según `release_readiness`.
- Actualizar `sincronizado_reservas_at` en la edición.

```mermaid
flowchart TD
Entrada["Sync recurso o programa"] --> Token{"¿Token de sincronización presente?"}
Token --> |No| Saltar["Saltar sincronización"]
Token --> |Sí| Readiness["Evaluar release_readiness"]
Readiness --> Slug["Resolver reservas_recurso_slug"]
Slug --> Payload["Construir payload comercial"]
Payload --> Enviar["Enviar a Reservas"]
Enviar --> Actualizar["Actualizar edición en Strapi"]
Actualizar --> Resultado["Resultado de sincronización"]
```

**Fuentes del diagrama**
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)

**Fuentes de sección**
- [reservas-sync.ts:14-335](file://src/lib/reservas-sync.ts#L14-L335)

## Análisis de dependencias

```mermaid
graph LR
AdquirirGratis["adquirir-gratis.ts"] --> Handler["free-acquisition-handler.ts"]
InscribirGratis["inscribir-gratis.ts"] --> Handler
Handler --> ResourceLoader["kh-resource-loader"]
Handler --> Events["kh-events-core"]
Handler --> PortalAuth["portal-auth"]
Handler --> ReservasSync["reservas-sync.ts"]
Handler --> Strapi["strapi.ts"]
Iniciar["checkout/iniciar.ts"] --> ResourceLoader
Iniciar --> ReservasSync
Disponibilidad["checkout/disponibilidad.ts"] --> Reservas
AccessGrant["integrations/reservas/access-grant.ts"] --> GrantHandler["reservas-grant-handler.ts"]
GrantHandler --> Strapi
```

**Fuentes del diagrama**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Consideraciones de rendimiento

- Las consultas a Reservas usan timeouts explícitos.
- La disponibilidad filtra localmente las franjas sin capacidad.
- La carga de paquetes de recurso y la selección de oferta ocurren en backend.
- La sincronización completa itera recursos publicados y agrupa errores.
- No se recomienda cachear respuestas de disponibilidad ni checkout.
- Los correos fallidos no revierten concesiones activadas.

## Guía de solución de problemas

### Una matrícula no se crea

Verifica este orden:

1. El recurso o programa existe.
2. La oferta seleccionada no es preventa.
3. `release_readiness` indica elegibilidad.
4. La edición está en estado abierto o en curso.
5. El cupo máximo no está lleno.
6. El correo es válido.
7. Reservas aceptó el cliente.
8. `concesiones-acceso/procesar-evento` devolvió matrícula activa.
9. Si no hay sesión, el correo de verificación se envió después de la concesión.

Errores típicos:

- `JSON inválido`: el cuerpo no es JSON válido.
- `Recurso no encontrado`: el slug no resuelve un paquete.
- `La preventa no está habilitada en esta versión`: `disponibilidad_comercial === 'preventa'`.
- `Este recurso no está disponible para adquisición en este momento`: `release_readiness.eligible === false`.
- `Esta oferta requiere pago previo`: usa `/api/checkout/iniciar`.
- `La edición seleccionada no está disponible`: la edición no está abierta.
- `Los cupos de esta edición ya están completos`: `cupo_maximo` alcanzado.
- `No se pudo iniciar la reserva/pago`: error upstream de Reservas.

### La oferta no está disponible

Comprueba:

- `oferta-comercial.codigo` existe y es único.
- `oferta-comercial.recurso` apunta al recurso correcto.
- `oferta-comercial.edicion` apunta a la cohorte correcta.
- `disponibilidad_comercial` no es `preventa` en esta versión.
- `version_scope` coincide con la versión vigente.
- `reservas_recurso_slug` está configurado.
- `release_readiness` devuelve `eligible: true`.

### Un webhook parece duplicado

El webhook verifica firma HMAC, parsea JSON, llama al procesador de concesiones y respeta campos como `duplicate`, `ignoredOutOfOrder`, `reviewRequired` y `enrollmentStatus`. No reenvíes correo de bienvenida si la matrícula ya existe o fue ignorada por orden.

### Error de identidad

Si el correo ya pertenece a otro usuario del portal, el checkout comercial devuelve conflicto de identidad. No intentes sobrescribir la identidad existente.

### Rollback seguro

- La concesión se crea mediante el procesador de concesiones.
- El correo de bienvenida es post-acción y falla silenciosamente.
- La reserva de franja puede devolver 409 por cupo ocupado.
- El checkout comercial no debe considerarse atómico entre Reservas y Strapi; trata cada servicio como independiente y registra el estado real.
- Para revertir, usa el estado de concesión o matrícula, no borres registros manualmente.

## Conclusión

La adquisición gratuita y el checkout comercial comparten contexto, pero aplican reglas distintas. La prevención de preventa en la versión actual, la evaluación de elegibilidad y el contexto de `subject_key`, `programa` y `edición` son requisitos obligatorios. `oferta-comercial` y `edicion-cohorte` son entidades Strapi que conectan el modelo pedagógico con el modelo comercial de Reservas. La idempotencia depende del procesador de concesiones, la verificación HMAC del webhook y la detección de duplicados. Cuando una matrícula no aparece, revisa primero elegibilidad, edición, cupo, cliente en Reservas y el resultado de `concesiones-acceso/procesar-evento`.

## Apéndices

### Contratos resumidos

#### POST /api/recursos/adquirir-gratis

| Campo | Obligatorio | Descripción |
|---|---|---|
| `recursoSlug` | Sí si no viene `programaSlug` | Slug del recurso |
| `programaSlug` | Sí si no viene `recursoSlug` | Slug del programa |
| `offerCode` | No | Código de oferta |
| `edicionCodigo` | No | Código de edición |
| `nombre` | Sí si no viene de sesión | Nombre completo |
| `email` | Sí si no viene de sesión | Correo electrónico |
| `telefono` | No | Teléfono o WhatsApp |
| `disponibilidadId` | No | Franja reservada para eventos |

#### POST /api/checkout/iniciar

| Campo | Obligatorio | Descripción |
|---|---|---|
| `recursoSlug` | Sí si no viene `programaSlug` | Slug del recurso |
| `programaSlug` | Sí si no viene `recursoSlug` | Slug del programa |
| `offerCode` | No | Código de oferta comercial |
| `edicionCodigo` | No | Código de edición |
| `disponibilidadId` | Sí para eventos presenciales | Franja seleccionada |
| `nombre` | Sí si no viene de sesión | Nombre completo |
| `email` | Sí si no viene de sesión | Correo electrónico |
| `telefono` | Sí | Mínimo siete dígitos numéricos |
| `cantidadPersonas` | No | Entre uno y diez personas |

#### GET /api/checkout/disponibilidad

| Parámetro | Obligatorio | Descripción |
|---|---|---|
| `recurso` | Sí | Slug alfanumérico con guiones |
| `dias` | No | Entre siete y noventa días; por defecto cuarenta y cinco |

### Estados relevantes

| Estado | Significado |
|---|---|
| `abierta` | La edición acepta inscripciones |
| `llena` | La edición alcanzó cupo máximo |
| `en_curso` | La edición está activa |
| `finalizada` | La edición terminó |
| `cancelada` | La edición fue cancelada |
| `activo` | Concesión o matrícula activa |
| `revocada` | Concesión o matrícula revocada |
| `pausada` | Oferta comercial pausada |
| `preventa` | Preventa prohibida en esta versión |