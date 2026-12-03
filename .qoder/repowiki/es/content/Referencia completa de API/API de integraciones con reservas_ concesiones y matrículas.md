# API de integraciones con reservas: concesiones y matrículas

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json (evento-inbox)](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json (matricula)](file://strapi/src/api/matricula/content-types/matricula/schema.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe las rutas de integración `POST /api/integrations/reservas/access-grant`, su alias `POST /api/integrations/reservas/enrollment`, `GET /api/integrations/reservas/mi-biblioteca` y `GET /api/integrations/reservas/mis-cursos`. El objetivo es documentar cómo `app_reservas` debe firmar las solicitudes, qué payloads son válidos, cómo se resuelve la identidad del estudiante, cómo funciona la idempotencia dual con `origin_dedup_key`, cómo se modela la relación opcional `N:1` entre concesión y matrícula, cómo se manejan los eventos fuera de orden AJ-13, la revocación parcial y la consolidación de biblioteca por `subject_key`.

El sistema está compuesto por dos entornos separados: un BFF Astro 7 que expone las rutas de integración y un Strapi 5 sobre PostgreSQL que almacena concesiones, matrículas y eventos entrantes. La autenticación entre servicios usa HMAC-SHA256 canónico con la variable de entorno `FORMACION_RESERVAS_HMAC_SECRET`. No se exponen URLs públicas directas a archivos privados; el acceso se realiza mediante endpoints protegidos del BFF.

## Estructura del proyecto

Las rutas de integración viven bajo `src/pages/api/integrations/reservas/`. Cada archivo exporta una ruta Astro que delega la lógica al manejador `handleReservasGrantWebhook` o a loaders específicos. La verificación HMAC está centralizada en `src/lib/hmac.mjs`. Los datos persistidos están definidos como content-types de Strapi bajo `strapi/src/api/*/content-types/*/schema.json`.

```mermaid
graph TB
app_reservas["app_reservas"]
astro_bff["BFF Astro<br/>Rutas de integración"]
hmac_lib["hmac.mjs<br/>Verificación HMAC-SHA256"]
grant_handler["reservas-grant-handler.ts<br/>Manejador de concesiones"]
strapi_core["Strapi Core<br/>concesiones-acceso, matriculas, evento-inbox"]
library_loader["mi-biblioteca-loader.ts<br/>Consolidación por subject_key"]
cursos_api["mis-cursos.ts<br/>Listado de matrículas"]
app_reservas --> astro_bff
astro_bff --> hmac_lib
astro_bff --> grant_handler
astro_bff --> library_loader
astro_bff --> cursos_api
grant_handler --> strapi_core
library_loader --> strapi_core
cursos_api --> strapi_core
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

## Componentes principales

| Ruta | Método | Propósito | Autenticación | Parámetros clave | Respuesta principal |
|---|---:|---|---|---|---|
| `/api/integrations/reservas/access-grant` | POST | Procesa concesiones desde Reservas | HMAC-SHA256 canónico | `eventId`, `cliente`, `programaSlug`, `recursoSlug`, `recursos`, `origenActivacion`, `reference`, `origin_dedup_key` | `ok`, `enrollmentStatus`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `subjectKey`, `grantCodigo`, `grants`, `matriculaCodigo` |
| `/api/integrations/reservas/enrollment` | POST | Alias funcional de access-grant | HMAC-SHA256 canónico | Mismo payload que access-grant | Mismo contrato que access-grant |
| `/api/integrations/reservas/mi-biblioteca` | GET | Devuelve la biblioteca personal consolidada por `subject_key` | HMAC-SHA256 canónico | `subjectKey` o `email` válido | `ok`, `subjectKey`, `items`, `grantsCount`, `agenda` |
| `/api/integrations/reservas/mis-cursos` | GET | Devuelve matrículas activas y recomendados | HMAC-SHA256 canónico | `email` válido | `ok`, `matriculas`, `recomendados` |

La autenticación HMAC-SHA256 canónica firma el mensaje construido con `timestamp`, `method`, `pathAndQuery` y `sha256(rawBody)`. Las cabeceras soportadas son `x-formacion-timestamp`/`x-timestamp` y `x-formacion-signature`/`x-signature`. El skew máximo aceptado es de 300 segundos por defecto.

**Fuentes de sección**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [mi-biblioteca.ts:5-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L5-L45)
- [mis-cursos.ts:6-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L6-L153)
- [hmac.mjs:10-56](file://src/lib/hmac.mjs#L10-L56)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "app_reservas"
participant Astro as "Ruta Astro"
participant HMAC as "verifyCanonicalRequest"
participant Handler as "handleReservasGrantWebhook"
participant Strapi as "Strapi Core"
participant Email as "Correo de bienvenida"
participant Notificacion as "notificarEventoFormacion"
Cliente->>Astro : POST access-grant o enrollment
Astro->>HMAC : Verificar timestamp, firma y path
HMAC-->>Astro : ok o motivo de rechazo
Astro->>Handler : Delegar procesamiento
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi-->>Handler : Resultado con estado, códigos y metadatos
alt Concesión activa sin duplicado ni revisión requerida
Handler->>Email : Enviar correo de bienvenida
Email-->>Handler : Confirmación asíncrona
end
alt Estado activo o revocado
Handler->>Notificacion : Emitir matricula.activada o matricula.revocada
Notificacion-->>Handler : Aceptado asíncrónicamente
end
Handler-->>Cliente : Payload de respuesta final
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Análisis detallado por componente

### Endpoint POST /api/integrations/reservas/access-grant y alias enrollment

Ambas rutas son adaptadores mínimos que reenvían la solicitud al mismo manejador. Esto garantiza que `access-grant` y `enrollment` compartan exactamente la misma lógica de validación, idempotencia y respuesta.

```mermaid
flowchart TD
Inicio(["Entrada POST"]) --> Firmar["Extraer rawBody y construir pathAndQuery"]
Firmar --> Verificar["verifyCanonicalRequest"]
Verificar --> Validar{"¿Firma válida?"}
Validar --> |No| Rechazar["401 unauthorized"]
Validar --> |Sí| Parsear["JSON.parse(rawBody)"]
Parsear --> ParseValido{"¿JSON válido?"}
ParseValido --> |No| Invalido["400 invalid_json"]
ParseValido --> |Sí| Procesar["strapiAction concesiones-acceso/procesar-evento"]
Procesar --> Resultado{"Resultado del core"}
Resultado --> Correo{"Activa, no duplicado,<br/>no revisión y con código?"}
Correo --> |Sí| Enviar["Crear magic link y enviar correo"]
Correo --> |No| Eventos
Enviar --> Eventos{"Estado activo o revocado?"}
Eventos --> |Sí| Notificar["Emitir matricula.activada o matricula.revocada"]
Eventos --> |No| Responder
Notificar --> Responder["Devolver respuesta canónica"]
```

**Fuentes del diagrama**
- [access-grant.ts:4-6](file://src/pages/api/integrations/reservas/access-grant.ts#L4-L6)
- [enrollment.ts:4-6](file://src/pages/api/integrations/reservas/enrollment.ts#L4-L6)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

#### Contrato de entrada

El payload esperado incluye campos de identidad, recurso u oferta, contexto de origen y clave de deduplicación. Un ejemplo completo puede construirse siguiendo esta estructura:

```json
{
  "eventId": "evt_reservas_20260101_a1b2c3",
  "origin_dedup_key": "dedup_reserva_9f8e7d6c5b4a",
  "cliente": {
    "email": "estudiante@ejemplo.co",
    "nombre": "María López",
    "reservas_user_id": "usr_reservas_112233",
    "reservas_cliente_id": "cli_reservas_445566",
    "iwagranja_user_id": "usr_iwagranja_778899"
  },
  "programaSlug": "liderazgo-adaptativo",
  "recursoSlug": null,
  "recursos": [
    {
      "recursoSlug": "taller-comunicacion-efectiva",
      "ofertaCodigo": "OFERTA-TCE-2026",
      "versionInicial": "1.2.0",
      "versionScope": "minor_updates"
    }
  ],
  "ofertaCodigo": "PAQUETE-LIDERAZGO-2026",
  "origenActivacion": "pago_reservas",
  "reference": "REF-COMPRA-000123",
  "edicionCodigo": "EDICION-LA-2026-01"
}
```

Los identificadores admitidos para resolución de identidad son `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email`. El campo `origin_dedup_key` protege contra reintentos y reenvíos duplicados. Cuando `recursos` contiene varios elementos, el endpoint soporta paquetes multi-recurso; cuando solo hay un recurso u oferta simple, se procesa como concesión unitaria.

#### Contrato de salida

La respuesta canónica incluye indicadores de idempotencia, estado de matrícula y códigos de trazabilidad:

| Campo | Tipo | Significado |
|---|---|---|
| `ok` | boolean | Indica si la ruta pudo procesarse correctamente |
| `enrollmentStatus` | string | Estado devuelto por el core, por ejemplo `active` o `revoked` |
| `duplicate` | boolean | True cuando `origin_dedup_key` ya fue procesado |
| `ignoredOutOfOrder` | boolean | True cuando el evento AJ-13 fue ignorado por orden |
| `reviewRequired` | boolean | True cuando la concesión requiere revisión humana |
| `reason` | string \| null | Motivo adicional cuando aplica |
| `subjectKey` | string \| null | Identificador consolidado del estudiante |
| `grantCodigo` | string \| null | Código de la concesión otorgada |
| `grants` | array | Lista de concesiones resultantes |
| `matriculaCodigo` | string \| null | Código de matrícula asociada |

#### Errores esperados

| Condición | Código | Mensaje o razón |
|---|---:|---|
| Falta secreto, timestamp o firma | 401 | `missing_credentials` |
| Timestamp inválido o no numérico | 401 | `invalid_timestamp` |
| Timestamp fuera del skew permitido | 401 | `timestamp_expired` |
| Firma incorrecta o longitud distinta | 401 | `signature_mismatch` |
| Cuerpo no parseable como JSON | 400 | `invalid_json` |
| Error upstream de Strapi | 503 | `upstream_strapi_error` |

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Endpoint GET /api/integrations/reservas/mi-biblioteca

Este endpoint consoliona todas las concesiones de un estudiante en una vista única agrupada por recurso. La identidad se resuelve primero por `subjectKey`; si no existe, se busca por `email` con comparación insensible a mayúsculas. Si no se encuentra estudiante, la respuesta devuelve `subjectKey` nulo, lista vacía y `grantsCount` igual a cero.

```mermaid
flowchart TD
Inicio(["GET mi-biblioteca"]) --> Firmar["verifyCanonicalRequest"]
Firmar --> Auth{"¿Autenticado?"}
Auth --> |No| Unauthorized["401 unauthorized"]
Auth --> |Sí| Parametros["Leer subjectKey y email"]
Parametros --> Validar{"¿subjectKey o email válido?"}
Validar --> |No| BadParam["400 parámetro requerido"]
Validar --> |Sí| BuscarEstudiante["Buscar estudiante por subject_key, documentId o email"]
BuscarEstudiante --> Encontrado{"¿Estudiante encontrado?"}
Encontrado --> |No| Vacio["Retornar items vacío y grantsCount cero"]
Encontrado --> |Sí| CargarGrants["Cargar concesiones-acceso"]
CargarGrants --> Agrupar["Agrupar por recurso.documentId"]
Agrupar --> EvaluarVersiones["Evaluar versiones accesibles"]
EvaluarVersiones --> Consolidar["Construir items consolidados"]
Consolidar --> Agenda["Calcular agenda personal"]
Agenda --> Respuesta["Retornar subjectKey, items, grantsCount y agenda"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:5-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L5-L45)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)

#### Modelo de respuesta

| Campo | Tipo | Descripción |
|---|---|---|
| `subjectKey` | string \| null | Identificador consolidado del estudiante |
| `items` | array | Recursos consolidados con acceso vigente, versiones y metadatos |
| `grantsCount` | number | Número total de concesiones consultadas |
| `agenda` | array | Entradas derivadas de las concesiones y ediciones |

Cada elemento de `items` incluye `recursoDocumentId`, `recursoSlug`, `titulo`, `presentacion`, `accesoVigente`, `ultimaVersionPublicada`, `actualizacionDisponible`, `origenes`, `matricula`, `edicion`, `qrToken`, `asistenciaConfirmadaAt` y `versionesAccesibles`. La consolidación por `subject_key` permite que múltiples orígenes apunten al mismo estudiante sin duplicar la vista pública.

**Fuentes de sección**
- [mi-biblioteca.ts:5-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L5-L45)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)

### Endpoint GET /api/integrations/reservas/mis-cursos

Este endpoint devuelve las matrículas vinculadas a un `email` válido y una lista limitada de programas recomendados. Primero valida el email con una expresión regular básica. Luego consulta simultáneamente el estudiante y los programas publicados. Si el estudiante tiene `documentId`, carga hasta 50 matrículas con programa, edición y certificado.

```mermaid
sequenceDiagram
participant Cliente as "app_reservas"
participant Cursos as "mis-cursos.ts"
participant Strapi as "Strapi Core"
Cliente->>Cursos : GET mis-cursos?email=...
Cursos->>Cursos : verifyCanonicalRequest
Cursos->>Cursos : Validar email
Cursos->>Strapi : Buscar estudiante por email
Cursos->>Strapi : Listar programas publicados
alt Estudiante encontrado
Cursos->>Strapi : Listar matrículas con programa, edicion y certificado
Strapi-->>Cursos : Matrículas crudas
Cursos->>Cursos : Filtrar, mapear y calcular categoría
end
Cursos->>Cursos : Limitar recomendados a 12
Cursos-->>Cliente : matriculas y recomendados
```

**Fuentes del diagrama**
- [mis-cursos.ts:6-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L6-L153)

#### Contrato de respuesta

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito de la operación |
| `matriculas` | array | Matrículas transformadas con programa, edición y certificado |
| `recomendados` | array | Hasta doce programas publicados |

Cada matrícula incluye `matriculaCodigo`, `estado`, `origenActivacion`, `progresoPct`, `qrToken`, `asistenciaConfirmadaAt`, `programa`, `edicion` y `certificado`. El programa incluye slug, título, modalidad, nivel, horas certificadas, marca, portada, categoría y primera lección disponible.

**Fuentes de sección**
- [mis-cursos.ts:6-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L6-L153)

### Modelo de dominio: concesión inmutable y matrícula opcional

La concesión de acceso es el registro fundamental. Es un derecho efectivo e independiente con snapshot inmutable y una relación `N:1` opcional hacia matrícula. La clave `origin_dedup_key` es requerida y única, lo que garantiza idempotencia a nivel de base de datos.

```mermaid
erDiagram
ESTUDIANTE ||--o{ CONCESION_ACCESO : "tiene"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "otorga"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "origina"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "bloque_version_inicial"
MATRICULA ||--o{ CONCESION_ACCESO : "vincula_opcionalmente"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "contextualiza"
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "registra_origen"
CONCESION_ACCESO {
string codigo PK
string subject_key
string origin_dedup_key UK
string estado
string origen_activacion
string version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
string licencia_snapshot
}
MATRICULA {
string codigo PK
string estado
integer progreso_pct
datetime asistencia_confirmada_at
}
EVENTO_INBOX {
string event_id PK
string origen
string tipo_evento
string estado
datetime procesado_at
}
```

**Fuentes del diagrama**
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

#### Estados de `eventos_inbox`

| Estado | Significado | Acción recomendada |
|---|---|---|
| `procesado` | Evento aceptado y aplicado | Sin acción adicional |
| `ignorado_duplicado` | `event_id` ya existía | Reintentar con otro `event_id` si se necesita nueva ejecución |
| `ignorado_fuera_de_orden` | Evento AJ-13 recibido antes que su dependencia | Reintentar más tarde tras el evento padre |
| `revision` | Requiere intervención humana | Revisar manualmente y actualizar referencia externa |
| `fallido` | Error durante el procesamiento | Inspeccionar `error` y reintentar con corrección |

**Fuentes de sección**
- [schema.json (evento-inbox):13-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L13-L53)

### Idempotencia dual, revocación parcial y eventos fuera de orden AJ-13

La idempotencia dual combina dos capas:

1. **Capa de aplicación**: el manejador lee `result.duplicate` y `result.ignoredOutOfOrder` y los propaga en la respuesta.
2. **Capa de base de datos**: `origin_dedup_key` es único en `concesion-acceso`, por lo que un segundo intento con la misma clave produce conflicto a nivel de Strapi/PostgreSQL.

La revocación parcial se refleja en `enrollmentStatus === 'revoked'`. En ese caso, el manejador emite `matricula.revocada` pero no envía correo de bienvenida. La consolidación de biblioteca sigue siendo correcta porque cada concesión conserva su `licencia_snapshot`, `version_scope` y fechas de vigencia.

AJ-13 indica que los eventos pueden llegar fuera de orden. El sistema registra `ignoredOutOfOrder` y deja que el consumidor reintente según su política de reintentos exponenciales.

**Fuentes de sección**
- [reservas-grant-handler.ts:39-127](file://src/lib/reservas-grant-handler.ts#L39-L127)
- [schema.json (concesion-acceso):96-100](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L96-L100)
- [schema.json (evento-inbox):31-35](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L31-L35)

## Análisis de dependencias

```mermaid
graph LR
access_grant["access-grant.ts"] --> handler["reservas-grant-handler.ts"]
enrollment["enrollment.ts"] --> handler
mi_biblioteca["mi-biblioteca.ts"] --> hmac["hmac.mjs"]
mi_biblioteca --> loader["mi-biblioteca-loader.ts"]
mis_cursos["mis-cursos.ts"] --> hmac
handler --> hmac
handler --> strapi_action["strapiAction"]
handler --> correo["correo"]
handler --> notificar["notificar"]
loader --> strapi_fetch["strapiFetch"]
loader --> domain["kh-domain-core"]
loader --> catalog["kh-catalog-core"]
loader --> grant_core["kh-grant-core"]
loader --> events_core["kh-events-core"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

Las dependencias externas críticas son Strapi, el módulo HMAC, correo electrónico y el sistema de notificaciones. El manejo de errores aísla fallos de correo y notificación sin bloquear la respuesta principal.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

## Consideraciones de rendimiento

- Las consultas de `mi-biblioteca` agrupan concesiones por `recurso.documentId` y limitan la paginación inicial a cien registros.
- Las versiones accesibles se cargan por versión permitida, evitando consultas innecesarias.
- `mis-cursos` ejecuta en paralelo la búsqueda del estudiante y la lista de programas publicados.
- Las respuestas incluyen `Cache-Control: no-store` para evitar caché intermedio de respuestas sensibles.
- El skew temporal de 300 segundos reduce rechazos por diferencias horarias moderadas entre `app_reservas` y el servidor.

[Esta sección ofrece orientación general y no analiza fragmentos específicos de código]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| `401 missing_credentials` | Falta `FORMACION_RESERVAS_HMAC_SECRET` o cabeceras de firma | Configurar secret y cabeceras `x-formacion-timestamp`/`x-formacion-signature` |
| `401 timestamp_expired` | Diferencia mayor a 300 segundos | Sincronizar reloj del cliente y verificar zona horaria |
| `401 signature_mismatch` | Firma calculada con cuerpo diferente o canonical request distinto | Usar exactamente `timestamp.method.pathAndQuery.sha256(rawBody)` |
| `400 invalid_json` | Cuerpo no parseable | Enviar JSON válido antes de firmar |
| `400 subjectKey o email válido requerido` | Falta identificador en `mi-biblioteca` | Enviar `subjectKey` o un `email` válido |
| `400 email inválido` | Formato incorrecto en `mis-cursos` | Normalizar email a minúsculas y validar formato |
| `503 upstream_strapi_error` | Strapi falló al procesar concesión | Reintentar con backoff y revisar logs upstream |
| `duplicate true` | `origin_dedup_key` repetido | Tratar como éxito semántico; no reenviar |
| `ignoredOutOfOrder true` | Evento AJ-13 llegó antes que su dependencia | Reintentar tras el evento padre |
| `reviewRequired true` | Concesión requiere aprobación manual | Consultar `reason` y coordinar flujo humano |

**Fuentes de sección**
- [reservas-grant-handler.ts:19-127](file://src/lib/reservas-grant-handler.ts#L19-L127)
- [mi-biblioteca.ts:16-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L16-L45)
- [mis-cursos.ts:17-34](file://src/pages/api/integrations/reservas/mis-cursos.ts#L17-L34)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Conclusión

Las rutas de integración con reservas implementan un contrato claro basado en HMAC-SHA256 canónico, idempotencia dual protegida por `origin_dedup_key`, resolución flexible de identidad y un modelo donde la concesión es inmutable y la matrícula es opcional. `mi-biblioteca` consolida por `subject_key`, mientras que `mis-cursos` expone matrículas y recomendados orientados a la experiencia del estudiante. AJ-13 se maneja propagando `ignoredOutOfOrder`, y la revocación parcial se refleja en `enrollmentStatus` y en el evento `matricula.revocada`. Para una integración segura, `app_reservas` debe firmar siempre el canonical request, normalizar emails, usar claves de deduplicación estables, respetar `reviewRequired` y aplicar reintentos exponenciales ante eventos fuera de orden.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Checklist de integración segura para app_reservas

- Configurar `FORMACION_RESERVAS_HMAC_SECRET` idéntico en ambos lados.
- Calcular firma con `timestamp.method.pathAndQuery.sha256(rawBody)`.
- Enviar `x-formacion-timestamp` y `x-formacion-signature`.
- Usar `origin_dedup_key` estable por operación comercial.
- Incluir `clientId`, `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email` cuando estén disponibles.
- Soportar `reviewRequired`, `duplicate` e `ignoredOutOfOrder`.
- Reintentar AJ-13 con backoff exponencial limitado.
- No asumir que `matricula` siempre existe; leer `grantCodigo` como respaldo.
- Almacenar `grantCodigo`, `matriculaCodigo`, `subjectKey` y `enrollmentStatus` para auditoría.
- No exponer `licencia_snapshot`, `condiciones_comerciales_json` ni secretos en logs.

[Esta sección proporciona guía práctica sin analizar fragmentos específicos de código]