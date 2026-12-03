# Ecosistema IwaGranja, eventos de práctica y notificaciones

<cite>
**Archivos referenciados en este documento**
- [iwagranja-commitment.ts](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts)
- [practice-event.ts](file://src/pages/api/integrations/ecosistema/practice-event.ts)
- [kh-ecosistema-core.mjs](file://src/lib/kh-ecosistema-core.mjs)
- [notificar-core.mjs](file://src/lib/notificar-core.mjs)
- [notificar.ts](file://src/lib/notificar.ts)
- [kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
- [strapi.ts](file://src/lib/strapi.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el ecosistema](#estructura-del-proyecto-relacionada-con-el-ecosistema)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Esquemas de evento y tipos de práctica](#esquemas-de-evento-y-tipos-de-práctica)
7. [Estados de compromiso y políticas de retención](#estados-de-compromiso-y-políticas-de-retención)
8. [Auditoría y observabilidad](#auditoría-y-observabilidad)
9. [Análisis de dependencias](#análisis-de-dependencias)
10. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
11. [Guía de solución de problemas](#guía-de-solución-de-problemas)
12. [Conclusión](#conclusión)

## Introducción

Este documento describe cómo el BFF Astro 7 recibe eventos externos del ecosistema IwaGranja y Espacios Plus, cómo registra compromisos vinculados a un estudiante y programa, cómo actualiza hitos, proyectos y entregas de práctica, y cómo publica eventos internos mediante los núcleos de dominio. El sistema se ejecuta como dos despliegues separados: el adaptador Node de Astro sirve las rutas API bajo `src/pages/api`, mientras que Strapi 5 sobre PostgreSQL mantiene los content-types de matrícula, proyecto, hito, entrega, estudiante, licencia institucional, perfil productor, registro editorial y contribución comunitaria.

Los endpoints analizados son:

- `POST /api/integrations/ecosistema/iwagranja-commitment.ts`: endpoint firmado por HMAC que registra aceptación, revocación o evidencia de un compromiso de práctica vinculado a un estudiante, una granja y un hito de proyecto.
- `POST /api/integrations/ecosistema/practice-event.ts`: receptor de eventos de práctica emitidos por agentes externos, normalizado por `kh-ecosistema-core.mjs` y persistido como evento idempotente en `eventos-inbox`.

El canal de notificación está representado por `notificar-core.mjs`, que construye y envía webhooks firmados para operaciones internas y externas. Los núcleos `kh-comunidad-core.mjs` y `kh-aliados-core.mjs` aportan vocabulario de contribuciones, roles, perfiles productores y marcas aliadas cuando los eventos afectan registros editoriales o perfiles de productor.

## Estructura del proyecto relacionada con el ecosistema

Las rutas de integración están organizadas por dominio dentro de `src/pages/api/integrations/ecosistema/`. Cada archivo es una ruta Astro exportada como `APIRoute`, lo que significa que no hay compilación TypeScript sobre los módulos `.mjs` de dominio; estos se importan directamente desde `src/lib/`.

```mermaid
graph TB
Cliente["Agente externo<br/>IwaGranja o Espacios Plus"] --> BFF["BFF Astro 7<br/>Rutas API"]
BFF --> Firma["Verificación HMAC<br/>hmac.mjs"]
BFF --> Normalizador["Normalización de evento<br/>kh-ecosistema-core.mjs"]
BFF --> BaseDatos["Strapi 5<br/>PostgreSQL"]
BFF --> Notificacion["Webhook interno<br/>notificar-core.mjs"]
BFF --> XAPI["Evento de aprendizaje<br/>kh-xapi"]
BaseDatos --> Proyectos["proyectos-usuario"]
BaseDatos --> Hitos["hitos-proyecto"]
BaseDatos --> Entregas["entregas-practica"]
BaseDatos --> Estudiantes["estudiante"]
BaseDatos --> Inbox["evento-inbox"]
```

**Fuentes del diagrama**
- [iwagranja-commitment.ts:61-148](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L148)
- [practice-event.ts:36-283](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L283)
- [kh-ecosistema-core.mjs:51-133](file://src/lib/kh-ecosistema-core.mjs#L51-L133)
- [strapi.ts:66-136](file://src/lib/strapi.ts#L66-L136)
- [notificar-core.mjs:3-73](file://src/lib/notificar-core.mjs#L3-L73)

**Fuentes de sección**
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)

## Componentes principales

| Componente | Responsabilidad principal | Entrada crítica | Salida observable |
|---|---|---|---|
| `iwagranja-commitment.ts` | Validar firma HMAC, verificar elegibilidad de matrícula y hito, registrar aceptación, revocación o evidencia de compromiso. | `userId`, `farmId`, `action`, `projectId`, `commitmentId`, `version`, `evidence`. | JSON con `accepted`, `revoked`, `confirmed`, `error` o lista de compromisos. |
| `practice-event.ts` | Normalizar evento externo, verificar identidad, actualizar proyecto, hito o entrega de práctica, registrar inbox y publicar evento xAPI. | `eventId`, `origen`, `externalPracticeRef`, `evidenciaTexto`, `cliente`, destino opcional. | JSON con `ok`, `duplicate`, `eventId`, `subjectKey` e identificadores vinculados. |
| `kh-ecosistema-core.mjs` | Validar origen, cliente, referencia externa y destino del evento; calcular clave de deduplicación. | Objeto crudo del ecosistema. | `{ ok, value }` con valores sanitizados y límites de longitud. |
| `notificar-core.mjs` | Construir payload webhook firmado y enviarlo sin bloquear la ruta crítica. | `eventType`, `eventId`, `data`, `webhookUrl`, `secret`. | `{ dispatched, status, reason, skipped }`. |
| `kh-events-core.mjs` | Núcleo de validación de eventos, ediciones, sesiones y agenda personal. No es el emisor directo de los eventos de práctica, pero define el vocabulario de tipo de recurso y estado de edición usado por otros dominios. | Configuración de edición, agenda y disponibilidad. | Objetos normalizados y snapshots de capacidad. |
| `kh-comunidad-core.mjs` | Vocabulario de contribuciones, moderación y reconocimiento White Hat. Se relaciona cuando un evento afecta contenido público o reconocimientos. | Contribución cruda. | Contribución sanitizada, resumen de escalera 90-9-1. |
| `kh-aliados-core.mjs` | Perfiles de productor, marcas aliadas y resolución de acceso editorial. Se relaciona cuando un evento afecta registros editoriales o perfiles de productor. | Marca o productor crudo. | Perfil serializado, validación de marca aliada. |
| `strapi.ts` | Acceso HTTP a Strapi con token, timeouts y errores convertidos a excepciones. | Endpoint y query. | Respuesta tipada o error con código HTTP truncado. |
| `hmac.mjs` | Firma y verificación HMAC con skew temporal y comparación segura. | Secret, timestamp, método, ruta y cuerpo. | `{ ok, signature, message }` o razón de fallo. |
| `portal-auth.ts` | Crear o actualizar estudiante, sesión y SSO; también invoca `notificarEventoFormacion` tras activación automática desde IwaGranja. | Email, identidades externas, claims SSO. | Sesión, token o error de conflicto de identidad. |
| `kh-projects-loader.ts` | Resolver identidad estable del estudiante por documentId, subjectKey o email. | Identidad candidata. | Estudiante, documentId y subjectKey. |

**Fuentes de sección**
- [iwagranja-commitment.ts:6-24](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L6-L24)
- [practice-event.ts:1-9](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L9)
- [kh-ecosistema-core.mjs:1-14](file://src/lib/kh-ecosistema-core.mjs#L1-L14)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)
- [kh-events-core.mjs:1-11](file://src/lib/kh-events-core.mjs#L1-L11)
- [kh-comunidad-core.mjs:1-17](file://src/lib/kh-comunidad-core.mjs#L1-L17)
- [kh-aliados-core.mjs:1-17](file://src/lib/kh-aliados-core.mjs#L1-L17)
- [strapi.ts:1-20](file://src/lib/strapi.ts#L1-L20)
- [hmac.mjs:1-18](file://src/lib/hmac.mjs#L1-L18)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

## Vista general de la arquitectura

El flujo comienza con un agente externo que envía un payload firmado. La ruta verifica la firma antes de parsear el cuerpo completo. Si la firma falla, la respuesta es inmediata y no consume recursos de base de datos. Después de la validación, el endpoint puede crear o actualizar documentos en Strapi, escribir un registro idempotente en `eventos-inbox` y publicar un evento de aprendizaje.

```mermaid
sequenceDiagram
participant Agente as "Agente externo"
participant Ruta as "Ruta de integración"
participant Firma as "Verificación HMAC"
participant Dominio as "Núcleo de ecosistema"
participant Strapi as "Strapi"
participant Inbox as "Evento inbox"
participant XAPI as "Evento de aprendizaje"
Agente->>Ruta : POST con firma HMAC
Ruta->>Firma : Verificar timestamp y firma
Firma-->>Ruta : Ok o motivo de rechazo
Ruta->>Dominio : Normalizar evento
Dominio-->>Ruta : Evento validado o error
Ruta->>Strapi : Consultar identidad, matrícula, proyecto o hito
Strapi-->>Ruta : Documento o vacío
Ruta->>Inbox : Registrar eventId único
Ruta->>XAPI : Publicar verified_field_check
Ruta-->>Agente : JSON de resultado
```

**Fuentes del diagrama**
- [practice-event.ts:36-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L99)
- [practice-event.ts:232-279](file://src/pages/api/integrations/ecosistema/practice-event.ts#L232-L279)
- [kh-ecosistema-core.mjs:51-133](file://src/lib/kh-ecosistema-core.mjs#L51-L133)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Análisis detallado por componente

### Endpoint de compromiso IwaGranja

El endpoint acepta acciones `status`, `accept`, `preview`, `share` y `revoke`. Primero valida la firma HMAC usando `IWAGRANJA_PROJECT_HMAC_SECRET`, luego parsea el JSON y valida `userId`, `farmId` y `action`.

La elegibilidad se resuelve consultando `proyectos-usuario` con filtro `estado = activo` y `estudiante.iwagranja_user_id = userId`. Para cada proyecto, se comprueba que la matrícula tenga `estado = activa`, que su metadata contenga `iwagranjaFarmId` igual al recibido, que exista `edicion.documentId` y que la edición esté en `abierta`, `llena` o `en_curso`.

Cada hito se evalúa por su `metadata_json.iwagranjaActivities` y `metadata_json.iwagranjaVersion`. La versión del compromiso se calcula como digest del título, versión y actividades ordenadas. Esto hace que un cambio en la configuración del hito invalide compromisos antiguos.

```mermaid
flowchart TD
Inicio["POST iwagranja-commitment"] --> Firma["Verificar firma HMAC"]
Firma --> FirmaOk{"Firma válida?"}
FirmaOk --> |No| RechazoFirma["401 solicitud inválida"]
FirmaOk --> |Sí| Parsear["Parsear JSON"]
Parsear --> ParseOk{"JSON válido?"}
ParseOk --> |No| RechazoJSON["400 JSON inválido"]
ParseOk --> |Sí| ValidarAccion["Validar userId, farmId y action"]
ValidarAccion --> AccionOk{"Acción válida?"}
AccionOk --> |No| RechazoAccion["400 acción inválida"]
AccionOk --> |Sí| ConsultarProyectos["Consultar proyectos activos"]
ConsultarProyectos --> Elegible{"Matrícula y hito elegibles?"}
Elegible --> |No| SinCompromiso["Sin compromisos aplicables"]
Elegible --> |Sí| CalcularVersion["Calcular versión del compromiso"]
CalcularVersion --> EjecutarAccion["Ejecutar accept, revoke, preview o evidence"]
EjecutarAccion --> GuardarInbox["Guardar evento idempotente"]
GuardarInbox --> Respuesta["Respuesta JSON"]
```

**Fuentes del diagrama**
- [iwagranja-commitment.ts:61-148](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L148)

#### Estados y respuestas del compromiso

| Acción | Condición requerida | Estado esperado | Respuesta típica |
|---|---|---|---|
| `status` | Usuario y granja válidos. | Consulta compromisos elegibles. | Lista de compromisos con `accepted` y `revoked`. |
| `accept` | Compromiso vigente y no revocado. | Registro de aceptación. | `{ accepted: true }`. |
| `revoke` | Compromiso aceptado previamente. | Registro de revocación. | `{ revoked: true }`. |
| `preview` | Compromiso aceptado y evidencia correspondiente. | Solo lectura. | `confirmationId`, `project`, `commitment`, `activity`, `confirmedAt`. |
| `evidence` | Compromiso aceptado, evidencia con `id` hexadecimal y actividad permitida. | Registro de evidencia. | `{ confirmed: true, evidenceId }`. |

Si la acción no es `status` y no existe coincidencia exacta entre `projectId`, `commitmentId` y `version`, el endpoint responde `409` con mensaje indicando que el compromiso o la vinculación cambió.

**Fuentes de sección**
- [iwagranja-commitment.ts:16-24](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L16-L24)
- [iwagranja-commitment.ts:76-115](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L76-L115)
- [iwagranja-commitment.ts:117-144](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L117-L144)

### Receptor de eventos de práctica

El receptor normaliza primero el evento con `normalizeExternalPracticeEvent`. Esta función exige:

- `eventId` con al menos seis caracteres.
- `origen` en `iwagranja_app` o `espacios_plus`.
- `externalPracticeRef` con al menos tres caracteres.
- `evidenciaTexto` con al menos cinco caracteres.
- Al menos uno de: `proyectoCodigo` con `hitoCodigo`, par `(programaSlug, leccionSlug)` o `recursoSlug`.
- Un campo de identidad en `cliente`: `email`, `subjectKey`, `iwagranjaUserId` o `reservasClienteId`.

Después de la normalización, se verifica la firma HMAC. La secret se resuelve según `ev.origen`, probando variables específicas y una variable compartida `FORMACION_ECOSISTEMA_HMAC_SECRET`.

```mermaid
sequenceDiagram
participant Agente as "Agente externo"
participant Receptor as "practice-event.ts"
participant Normalizador as "kh-ecosistema-core.mjs"
participant Identidad as "kh-projects-loader.ts"
participant Autenticacion as "portal-auth.ts"
participant Strapi as "Strapi"
participant XAPI as "kh-xapi"
Agente->>Receptor : Payload crudo
Receptor->>Normalizador : normalizeExternalPracticeEvent
Normalizador-->>Receptor : Evento normalizado o error
Receptor->>Receptor : Verificar firma HMAC
Receptor->>Strapi : Buscar evento-inbox duplicado
Strapi-->>Receptor : Duplicado o nuevo
Receptor->>Identidad : resolveStudentIdentity
Identidad-->>Receptor : Estudiante o vacío
Receptor->>Autenticacion : upsertEstudiante si falta identidad
Autenticacion-->>Receptor : Estudiante creado o existente
Receptor->>Strapi : Actualizar proyecto, hito o entrega
Receptor->>Strapi : Guardar evento-inbox
Receptor->>XAPI : emitLearningEvent
Receptor-->>Agente : Resultado JSON
```

**Fuentes del diagrama**
- [practice-event.ts:36-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L99)
- [practice-event.ts:101-229](file://src/pages/api/integrations/ecosistema/practice-event.ts#L101-L229)
- [practice-event.ts:232-279](file://src/pages/api/integrations/ecosistema/practice-event.ts#L232-L279)
- [kh-ecosistema-core.mjs:51-133](file://src/lib/kh-ecosistema-core.mjs#L51-L133)

#### Actualizaciones realizadas por el receptor

| Campo solicitado | Acción | Documento afectado |
|---|---|---|
| `proyectoCodigo` o `hitoCodigo` | Vincular o crear proyecto personal y completar hito. | `proyectos-usuario`, `hitos-proyecto`. |
| `programaSlug` y `leccionSlug` | Vincular o crear entrega de práctica. | `matriculas`, `entregas-practicas`. |
| `recursoSlug` | Buscar recurso publicado y asociarlo al proyecto cuando aplica. | `recursos-conocimiento`. |
| `externalPracticeRef` | Deduplicación y referencia en hito, entrega y payload del inbox. | Múltiples documentos. |

Si ya existe un registro en `eventos-inbox` con el mismo `eventId`, la ruta responde rápidamente con `duplicate: true` sin reprocesar el evento.

**Fuentes de sección**
- [practice-event.ts:45-62](file://src/pages/api/integrations/ecosistema/practice-event.ts#L45-L62)
- [practice-event.ts:64-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L64-L99)
- [practice-event.ts:106-229](file://src/pages/api/integrations/ecosistema/practice-event.ts#L106-L229)
- [practice-event.ts:232-279](file://src/pages/api/integrations/ecosistema/practice-event.ts#L232-L279)

### Capa de notificación

`notificar-core.mjs` expone dos funciones:

- `buildFormacionWebhookRequest`: construye el objeto `rawBody`, `headers` y `payload` con `schemaVersion`, `service`, `eventId`, `eventType`, `timestamp` y `data`.
- `dispatchFormacionWebhook`: envía el webhook con `AbortSignal.timeout(6000)` y devuelve un resultado estructurado.

El envío nunca debe bloquear la ruta crítica. Las llamadas asíncronas deben usar `.catch()` o promesas ignoradas, tal como ocurre en `portal-auth.ts` al notificar la activación automática de matrícula desde IwaGranja.

| Situación | Resultado devuelto | Significado |
|---|---|---|
| URL vacía | `{ dispatched: false, skipped: true, reason: 'webhook_not_configured' }` | Webhook desactivado por configuración. |
| Error de red | `{ dispatched: false, reason: 'network_error' }` | Excepción capturada. |
| Código HTTP no exitoso | `{ dispatched: false, status, reason: 'http_<código>' }` | Servidor receptor rechazó la petición. |
| Éxito | `{ dispatched: true, status }` | Webhook aceptado. |

**Fuentes de sección**
- [notificar-core.mjs:3-37](file://src/lib/notificar-core.mjs#L3-L37)
- [notificar-core.mjs:39-73](file://src/lib/notificar-core.mjs#L39-L73)
- [portal-auth.ts:294-307](file://src/lib/portal-auth.ts#L294-L307)

### Relación con comunidad y aliados

`kh-comunidad-core.mjs` define `CONTRIBUTION_TYPES`, `MODERATION_STATES`, `PARTICIPANT_ROLES`, etiquetas públicas, consentimiento de publicación y reconocimiento White Hat. Cuando un evento del ecosistema afecta contenido público, moderación o reconocimientos, estas constantes y funciones deben usarse para validar el tipo de contribución y evitar votos propios.

`kh-aliados-core.mjs` define tipos de marca, estados de curaduría, niveles de confianza, tipos de productor y perfiles serializados. Cuando un evento afecta un registro editorial o un perfil de productor, la validación debe rechazar slugs no canónicos, tipos no permitidos y marcas aliadas sin `reservas_aliado_id`.

```mermaid
classDiagram
class ComunidadCore {
+CONTRIBUTION_TYPES
+MODERATION_STATES
+PARTICIPANT_ROLES
+validateContributionInput(raw)
+applyWhiteHatAppreciation(params)
+summarizeParticipationLadder(items)
}
class AliadosCore {
+BRAND_TYPES
+CURATION_STATES
+TRUST_LEVELS
+PRODUCER_TYPES
+PRODUCER_STATES
+validatePartnerBrandInput(raw)
+validateProducerProfileInput(raw)
+serializeProducerProfile(raw)
}
class PraticaExterna {
+externalPracticeRef
+evidenciaTexto
+programaSlug
+leccionSlug
+proyectoCodigo
+hitoCodigo
+recursoSlug
}
PraticaExterna --> ComunidadCore : "puede afectar contribuciones"
PraticaExterna --> AliadosCore : "puede afectar perfiles o registros editoriales"
```

**Fuentes del diagrama**
- [kh-comunidad-core.mjs:1-18](file://src/lib/kh-comunidad-core.mjs#L1-L18)
- [kh-comunidad-core.mjs:71-142](file://src/lib/kh-comunidad-core.mjs#L71-L142)
- [kh-aliados-core.mjs:1-17](file://src/lib/kh-aliados-core.mjs#L1-L17)
- [kh-aliados-core.mjs:93-179](file://src/lib/kh-aliados-core.mjs#L93-L179)

**Fuentes de sección**
- [kh-comunidad-core.mjs:23-106](file://src/lib/kh-comunidad-core.mjs#L23-L106)
- [kh-aliados-core.mjs:40-91](file://src/lib/kh-aliados-core.mjs#L40-L91)
- [kh-aliados-core.mjs:93-179](file://src/lib/kh-aliados-core.mjs#L93-L179)

## Esquemas de evento y tipos de práctica

### Payload mínimo de evento de práctica

| Campo | Tipo | Obligatorio | Observación |
|---|---|---|---|
| `eventId` | string | Sí | Mínimo seis caracteres. |
| `origen` | string | Sí | `iwagranja_app` o `espacios_plus`. |
| `externalPracticeRef` | string | Sí | Mínimo tres caracteres. |
| `evidenciaTexto` | string | Sí | Mínimo cinco caracteres. |
| `cliente.email` | string | Condicional | Alternativa con `subjectKey`, `iwagranjaUserId` o `reservasClienteId`. |
| `cliente.subjectKey` | string | Condicional | Preferible cuando existe identidad estable. |
| `proyectoCodigo` | string | Opcional | Requiere `hitoCodigo` o destino alternativo. |
| `hitoCodigo` | string | Opcional | Se busca en hitos del proyecto del estudiante. |
| `programaSlug` | string | Opcional | Debe acompañarse de `leccionSlug`. |
| `leccionSlug` | string | Opcional | Debe estar en matrícula activa o completada. |
| `recursoSlug` | string | Opcional | Recurso debe estar publicado. |
| `occurredAt` | string | Opcional | ISO o valor convertido a ISO. |
| `metadata` | object | Opcional | Se copia en `metadata_json` de entrega. |

### Tipos de práctica soportados

El núcleo reconoce dos orígenes:

- `iwagranja_app`: práctica vinculada a IwaGranja.
- `espacios_plus`: práctica vinculada a Espacios Plus.

El receptor traduce `origen` en el inbox: `iwagranja_app` → `iwagranja`, cualquier otro origen soportado → `reservas`.

### Estados de compromiso

| Estado | Origen | Persistencia |
|---|---|---|
| Aceptado | `iwagranja-accept-<consent>` | `eventos-inbox`. |
| Revocado | `iwagranja-revoke-<consent>` | `eventos-inbox`. |
| Evidencia | `iwagranja-evidence-<evidenceId>` | `eventos-inbox`. |
| Estado | Consulta de `accepted` y `revoked`. | No escribe. |

El ID de consentimiento se calcula con digest de `userId`, `farmId`, `projectId`, `commitmentId` y `version`.

**Fuentes de sección**
- [kh-ecosistema-core.mjs:4-4](file://src/lib/kh-ecosistema-core.mjs#L4-L4)
- [kh-ecosistema-core.mjs:51-133](file://src/lib/kh-ecosistema-core.mjs#L51-L133)
- [practice-event.ts:232-248](file://src/pages/api/integrations/ecosistema/practice-event.ts#L232-L248)
- [iwagranja-commitment.ts:103-144](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L103-L144)

## Estados de compromiso y políticas de retención

### Política de elegibilidad

Un compromiso solo es elegible si:

1. El proyecto tiene `estado = activo`.
2. El estudiante coincide por `estudiante.iwagranja_user_id`.
3. La matrícula tiene `estado = activa`.
4. `matricula.metadata.iwagranjaFarmId` coincide con `farmId`.
5. `matricula.edicion.documentId` existe.
6. `matricula.edicion.estado` está en `abierta`, `llena` o `en_curso`.
7. El hito tiene `metadata_json.iwagranjaActivities` no vacío.
8. El hito tiene `metadata_json.iwagranjaVersion` como cadena no vacía.

### Política de retención

El código no implementa borrado automático ni política de retención explícita. La única retención visible es la escritura en `eventos-inbox` con `estado = procesado` y `procesado_at`. Por tanto, la retención debe definirse fuera del endpoint, por ejemplo mediante un job de limpieza basado en `procesado_at` o `createdAt` del content-type `evento-inbox`.

### Política de idempotencia

- `iwagranja-commitment.ts` usa `hasEvent(eventId)` antes de guardar.
- `practice-event.ts` busca `eventos-inbox.event_id` antes de procesar.
- `kh-ecosistema-core.mjs` calcula `originPracticeDedup` a partir de origen, referencia externa, destino y identidad.

Esto protege contra reenvíos simultáneos, pero no garantiza orden total entre eventos de diferentes orígenes.

**Fuentes de sección**
- [iwagranja-commitment.ts:36-59](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L36-L59)
- [iwagranja-commitment.ts:81-102](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L81-L102)
- [practice-event.ts:64-76](file://src/pages/api/integrations/ecosistema/practice-event.ts#L64-L76)
- [kh-ecosistema-core.mjs:94-107](file://src/lib/kh-ecosistema-core.mjs#L94-L107)

## Auditoría y observabilidad

### Registros mínimos

| Evento | Campo clave | Propósito |
|---|---|---|
| `iwagranja.commitment.accepted` | `event_id`, `referencia`, `payload_resumen_json` | Rastrear aceptación de compromiso. |
| `iwagranja.commitment.revoked` | `event_id`, `referencia`, `payload_resumen_json` | Rastrear revocación. |
| `iwagranja.commitment.evidence` | `event_id`, `activity`, `confirmedAt` | Vincular evidencia verificada. |
| `ecosistema.practice_verified` | `event_id`, `externalPracticeRef`, `linkedProyectoDocId`, `linkedHitoDocId`, `linkedEntregaDocId` | Rastrear práctica verificada. |

### Observabilidad recomendada

El código actual registra errores en la respuesta JSON y lanza excepciones hacia el adaptador de Astro. No hay logger centralizado visible en los archivos analizados. Para producción se recomienda:

- Registrar firma fallida, evento duplicado, identidad no resuelta y error de Strapi.
- Medir latencia por etapa: firma, normalización, identidad, Strapi, inbox y xAPI.
- Contar eventos por `origen`, `externalPracticeRef` y `errorCode`.
- Alertar cuando `dispatchFormacionWebhook.dispatched === false`.
- Mantener trazabilidad cruzada entre `eventId`, `externalPracticeRef`, `subjectKey` y `documentId` de Strapi.

**Fuentes de sección**
- [iwagranja-commitment.ts:55-59](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L55-L59)
- [iwagranja-commitment.ts:145-147](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L145-L147)
- [practice-event.ts:280-282](file://src/pages/api/integrations/ecosistema/practice-event.ts#L280-L282)
- [notificar-core.mjs:66-72](file://src/lib/notificar-core.mjs#L66-L72)

## Análisis de dependencias

```mermaid
graph LR
IWAGranja["iwagranja-commitment.ts"] --> HMAC["hmac.mjs"]
IWAGranja --> Strapi["strapi.ts"]
Practice["practice-event.ts"] --> HMAC
Practice --> Ecosistema["kh-ecosistema-core.mjs"]
Practice --> ProjectsLoader["kh-projects-loader.ts"]
Practice --> PortalAuth["portal-auth.ts"]
Practice --> Strapi
Practice --> XAPI["kh-xapi"]
Ecosistema --> HMAC
Ecosistema --> Domain["kh-domain-core.mjs"]
Notificar["notificar-core.mjs"] --> HMAC
PortalAuth --> Aliados["kh-aliados-core.mjs"]
PortalAuth --> Notificar
ProjectsLoader --> Strapi
```

**Fuentes del diagrama**
- [iwagranja-commitment.ts:1-4](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L4)
- [practice-event.ts:1-8](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L8)
- [kh-ecosistema-core.mjs:1-2](file://src/lib/kh-ecosistema-core.mjs#L1-L2)
- [notificar-core.mjs:1-1](file://src/lib/notificar-core.mjs#L1-L1)
- [portal-auth.ts:1-9](file://src/lib/portal-auth.ts#L1-L9)
- [kh-projects-loader.ts:1-8](file://src/lib/kh-projects-loader.ts#L1-L8)

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Consideraciones de rendimiento

- La verificación HMAC es rápida y debe ejecutarse antes de consultas pesadas.
- `practice-event.ts` realiza múltiples lecturas y escrituras en Strapi; cada llamada tiene timeout de diez segundos salvo `strapiAction`, que usa quince segundos.
- `iwagranja-commitment.ts` carga hasta cien proyectos por usuario; esto es razonable para un estudiante, pero podría saturarse si un sujeto tiene muchos proyectos inactivos.
- `kh-projects-loader.ts` paraleliza cargas de proyectos, matrículas, biblioteca, catálogo, relaciones y eventos xAPI.
- `dispatchFormacionWebhook` usa un timeout de seis segundos para no bloquear la ruta.
- No hay caché local visible en los endpoints; las optimizaciones deben añadirse si la tasa de eventos supera la capacidad de Strapi.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Fallo de SMTP o webhook

`notificar-core.mjs` no envía correo directamente; construye y envía un webhook. Si el servidor receptor falla, devuelve `{ dispatched: false, reason: 'http_<código>' }` o `{ reason: 'network_error' }`. La ruta superior debe registrar el fallo y permitir reintento sin exponer secretos.

### Eventos fuera de orden

No hay cola de ordenamiento global. Si un evento de evidencia llega antes de aceptación, `iwagranja-commitment.ts` responde `409` porque no existe compromiso aceptado. Si un evento duplicado llega después, `practice-event.ts` responde `duplicate: true`.

### Identidades no resueltas

`resolveStudentIdentity` devuelve `null` cuando no encuentra estudiante por `documentId`, `subjectKey` o `email`. `practice-event.ts` intenta `upsertEstudiante` si hay email, pero si tampoco puede resolver `subjectKey`, responde `422`.

### Datos incompletos

`normalizeExternalPracticeEvent` rechaza eventos sin `eventId`, origen no soportado, `externalPracticeRef` corto, `evidenciaTexto` corto o sin destino válido. `iwagranja-commitment.ts` rechaza payloads sin UUID en `userId` o `farmId`, o con `action` no permitido.

### Respuestas JSON esperadas

| Escenario | Respuesta |
|---|---|
| Firma HMAC inválida | `{ error: 'Solicitud de integración inválida.' }` con `401`. |
| JSON inválido | `{ error: 'JSON inválido.' }` con `400`. |
| Acción inválida | `{ error: 'Acción inválida.' }` con `400`. |
| Compromiso cambiado | `{ error: 'El compromiso o la vinculación cambió.' }` con `409`. |
| Compromiso revocado | `{ error: 'El consentimiento fue revocado.' }` con `409`. |
| Evidencia no corresponde | `{ error: 'La evidencia no corresponde al compromiso.' }` con `409`. |
| Error interno | `{ error: 'No se pudo verificar el compromiso en Formación.' }` con `503`. |
| Práctica duplicada | `{ ok: true, duplicate: true, eventId }`. |
| Práctica aceptada | `{ ok: true, duplicate: false, eventId, subjectKey, linkedProyectoDocId, linkedHitoDocId, linkedEntregaDocId }`. |

**Fuentes de sección**
- [iwagranja-commitment.ts:63-79](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L63-L79)
- [iwagranja-commitment.ts:113-147](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L113-L147)
- [practice-event.ts:45-62](file://src/pages/api/integrations/ecosistema/practice-event.ts#L45-L62)
- [practice-event.ts:97-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L97-L99)
- [practice-event.ts:271-282](file://src/pages/api/integrations/ecosistema/practice-event.ts#L271-L282)
- [kh-ecosistema-core.mjs:58-92](file://src/lib/kh-ecosistema-core.mjs#L58-L92)

## Conclusión

El endpoint de compromiso IwaGranja protege la integridad del acuerdo mediante firma HMAC, elegibilidad estricta de matrícula y hito, y versión derivada de la configuración del hito. El receptor de eventos de práctica normaliza entradas, resuelve identidad, actualiza proyecto, hito o entrega, registra idempotencia en `eventos-inbox` y publica un evento xAPI. `notificar-core.mjs` actúa como capa de envío de webhooks firmados, mientras que `kh-comunidad-core.mjs` y `kh-aliados-core.mjs` aportan vocabulario y reglas cuando los eventos afectan contribuciones, perfiles de productor o registros editoriales.

Para producción, se recomienda definir una política de retención explícita para `eventos-inbox`, mejorar la observabilidad con métricas por etapa y código de error, y asegurar que los reintentos respeten la idempotencia basada en `eventId` y `externalPracticeRef`.

[Esta sección resume hallazgos sin analizar archivos específicos.]