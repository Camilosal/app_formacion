# Firma HMAC canónica, SSO firmado y control de skew temporal

<cite>
**Archivos referenciados en este documento**
- [hmac.mjs](file://src/lib/hmac.mjs)
- [sso.astro](file://src/pages/auth/sso.astro)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [hmac.test.mjs](file://tests/hmac.test.mjs)
- [05-especificacion-contratos-api.md](file://docs/kh-00/05-especificacion-contratos-api.md)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la firma](#estructura-del-proyecto-relacionada-con-la-firma)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusiones](#conclusiones)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe cómo el sistema BFF Astro 7 valida las integraciones externas y el inicio de sesión único mediante una firma HMAC canónica. El objetivo es que tanto los equipos de integración como los operadores entiendan:

- Qué bytes forman el mensaje firmado.
- Cómo se construye `pathAndQuery`.
- Por qué el cuerpo crudo importa para las rutas POST.
- Cuánta tolerancia temporal se permite antes de rechazar un mensaje.
- Cómo `sso.astro` transforma un payload firmado en una sesión segura.
- Cómo los endpoints de reservas verifican eventos entrantes.
- Cómo `mi-biblioteca.ts` y `mis-cursos.ts` sincronizan datos tras validar la firma.
- Qué variables de entorno participan sin exponer secretos.
- Cómo evitar errores comunes como relojes desincronizados, reenvíos duplicados o JSON mal serializado.

El sistema tiene dos planos de autenticación separados: la sesión de operador y el acceso de estudiante gestionado por `src/pages/auth`. La firma HMAC canónica protege principalmente las comunicaciones entre servicios, especialmente la integración con el servicio de reservas y los flujos SSO asociados.

## Estructura del proyecto relacionada con la firma

La implementación central está en `src/lib/hmac.mjs`. Los puntos de entrada HTTP están en `src/pages/api/integrations/reservas`, mientras que la página SSO vive en `src/pages/auth/sso.astro`. Las pruebas unitarias están en `tests/hmac.test.mjs`.

```mermaid
graph TB
Integrador["Servicio externo<br/>app_reservas"] --> EndpointEnrollment["POST /api/integrations/reservas/enrollment"]
Integrador --> EndpointAccessGrant["POST /api/integrations/reservas/access-grant"]
Integrador --> EndpointMiBiblioteca["GET /api/integrations/reservas/mi-biblioteca"]
Integrador --> EndpointMisCursos["GET /api/integrations/reservas/mis-cursos"]
EndpointEnrollment --> HandlerReservas["handleReservasGrantWebhook"]
EndpointAccessGrant --> HandlerReservas
HandlerReservas --> Hmac["verifyCanonicalRequest"]
EndpointMiBiblioteca --> Hmac
EndpointMisCursos --> Hmac
Hmac --> Crypto["node:crypto"]
HandlerReservas --> Strapi["Strapi: concesiones-acceso"]
HandlerReservas --> Notificar["notificarEventoFormacion"]
HandlerReservas --> Correo["sendEnrollmentWelcomeEmail"]
MiBibliotecaLoader["loadPersonalLibraryByIdentity"] --> Strapi
MisCursos["mis-cursos.ts"] --> Strapi
SsoPage["GET /auth/sso"] --> PortalAuth["consumeSsoLogin"]
PortalAuth --> HmacSso["verifySsoPayload"]
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

## Componentes principales

### Módulo HMAC canónico

El archivo `src/lib/hmac.mjs` expone tres utilidades clave para la integración externa:

| Función | Propósito | Entrada relevante | Salida relevante |
|---|---|---|---|
| `signCanonicalRequest` | Construye el mensaje canónico y devuelve la firma SHA-256 | `secret`, `timestamp`, `method`, `pathAndQuery`, `rawBody` | `{ timestamp, signature, message }` |
| `verifyCanonicalRequest` | Valida secreto, tiempo, firma y cuerpo | `secret`, `timestampHeader`, `signatureHeader`, `method`, `pathAndQuery`, `rawBody`, `nowMs`, `maxSkewSeconds` | `{ ok, reason? }` |
| `sha256Hex` | Calcula el digest hexadecimal del cuerpo | `rawBody` | cadena hexadecimal |

El mensaje canónico sigue la forma:

`timestamp.METHOD.pathAndQuery.sha256(rawBody)`

Donde:

- `timestamp` es un número entero de segundos.
- `METHOD` se normaliza a mayúsculas y usa `POST` como valor predeterminado.
- `pathAndQuery` incluye ruta y consulta tal como llega al servidor.
- `sha256(rawBody)` se calcula sobre la representación UTF-8 del cuerpo crudo.

La verificación aplica una ventana de tolerancia de ±300 segundos por defecto. Si el tiempo excede ese margen, el motivo devuelto es `timestamp_expired`. Si la firma no coincide, el motivo es `signature_mismatch`. Si faltan credenciales o el encabezado de tiempo no es numérico positivo, los motivos son `missing_credentials` e `invalid_timestamp`.

La comparación de firmas usa `timingSafeEqual`, lo que reduce el riesgo de ataques basados en diferencias temporales.

**Fuentes de sección**
- [hmac.mjs:1-56](file://src/lib/hmac.mjs#L1-L56)
- [hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)

### Página SSO

La página `src/pages/auth/sso.astro` recibe parámetros de búsqueda `source`, `payload` y `sig`. No firma directamente; delega en `consumeSsoLogin` de `src/lib/portal-auth.ts`, que a su vez llama a `verifySsoPayload` de `src/lib/hmac.mjs`.

Si la validación falla, la página redirige a `/auth/login?error=...`. Si funciona, establece cookies de sesión de portal y, cuando corresponde, también la cookie de sesión de operador.

**Fuentes de sección**
- [sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [hmac.mjs:58-132](file://src/lib/hmac.mjs#L58-L132)

### Endpoints de reservas

Los archivos `access-grant.ts` y `enrollment.ts` son delgados: exponen un manejador `POST` que delega en `handleReservasGrantWebhook`. Eso concentra la lógica de firma, parseo, escritura en Strapi, correo y notificaciones en un solo lugar.

`mi-biblioteca.ts` y `mis-cursos.ts` son GET firmados. Ambos construyen `pathAndQuery` desde `url.pathname + url.search`, leen el secreto desde `FORMACION_RESERVAS_HMAC_SECRET` y aceptan encabezados alternativos:

- `x-formacion-timestamp` o `x-timestamp`
- `x-formacion-signature` o `x-signature`

Esto facilita compatibilidad con clientes antiguos o proxies que transformen nombres de encabezados.

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant Astro as "Astro API route"
participant Hmac as "verifyCanonicalRequest"
participant Strapi as "Strapi"
participant Notifier as "notificarEventoFormacion"
participant Mail as "sendEnrollmentWelcomeEmail"
Cliente->>Astro : POST /api/integrations/reservas/enrollment
Astro->>Hmac : verificar timestamp, firma y rawBody
Hmac-->>Astro : { ok, reason? }
alt Firma válida
Astro->>Strapi : procesar evento de concesión
Strapi-->>Astro : resultado de matricula/grant
Astro->>Notifier : evento matricula.activada o matricula.revocada
Astro->>Mail : correo de bienvenida si procede
Astro-->>Cliente : respuesta ok con estado de matrícula
else Firma inválida o tiempo fuera de rango
Astro-->>Cliente : 401 con error unauthorized o razón específica
end
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Análisis detallado por componente

### Mensaje canónico y ordenamiento de query parameters

El contrato especifica `timestamp.METHOD.pathAndQuery.sha256(rawBody)`. En la práctica, `pathAndQuery` se construye concatenando `url.pathname` y `url.search`. Esto significa que la consulta completa forma parte del mensaje firmado.

Para garantizar reproducibilidad entre cliente y servidor, el cliente debe enviar los parámetros de consulta en orden canónico. Aunque la construcción actual no reordena explícitamente los pares, cualquier cambio en el orden de serialización puede producir firmas diferentes. Por eso:

- El cliente debe construir la URL canónica antes de firmar.
- El servidor debe usar exactamente el mismo `pathname + search`.
- Los proxies no deben reordenar ni eliminar parámetros.
- Los tests deben fijar `nowMs` para aislar la comprobación temporal.

```mermaid
flowchart TD
Inicio["Entrada: request.method, url, headers, body"] --> PathQuery["Construir pathAndQuery = pathname + search"]
PathQuery --> Body["Leer rawBody como texto UTF-8"]
Body --> Digest["Calcular sha256(rawBody) en hexadecimal"]
Digest --> Message["Concatenar timestamp.METHOD.pathAndQuery.digest"]
Message --> Sign["createHmac('sha256', secret).update(message).digest('hex')"]
Sign --> Result["Devolver timestamp, signature y message"]
```

**Fuentes del diagrama**
- [hmac.mjs:6-18](file://src/lib/hmac.mjs#L6-L18)
- [mi-biblioteca.ts:12-23](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L12-L23)
- [mis-cursos.ts:13-24](file://src/pages/api/integrations/reservas/mis-cursos.ts#L13-L24)
- [reservas-grant-handler.ts:14-26](file://src/lib/reservas-grant-handler.ts#L14-L26)

**Fuentes de sección**
- [hmac.mjs:6-18](file://src/lib/hmac.mjs#L6-L18)
- [mi-biblioteca.ts:12-23](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L12-L23)
- [mis-cursos.ts:13-24](file://src/pages/api/integrations/reservas/mis-cursos.ts#L13-L24)
- [reservas-grant-handler.ts:14-26](file://src/lib/reservas-grant-handler.ts#L14-L26)

### Control de skew temporal

La función `verifyCanonicalRequest` acepta `maxSkewSeconds` con valor predeterminado `DEFAULT_MAX_SKEW_SECONDS = 300`. El cálculo compara segundos enteros:

`Math.abs(nowSec - tsNum) > maxSkewSeconds`

Esto implica:

- Un reloj atrasado hasta 300 segundos es aceptable.
- Un reloj adelantado hasta 300 segundos es aceptable.
- Más allá de ese margen, el rechazo es inmediato con `timestamp_expired`.
- El valor de `nowMs` se inyecta en las pruebas para evitar depender del reloj real.

Recomendaciones operativas:

- Sincronizar relojes con NTP en todos los servidores.
- Monitorear rechazos por `timestamp_expired`.
- Ajustar la tolerancia solo si hay evidencia de desfase sistémico.
- No aumentar arbitrariamente la ventana porque debilita la protección contra replay.

**Fuentes de sección**
- [hmac.mjs:3-43](file://src/lib/hmac.mjs#L3-L43)
- [hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)

### Validación del payload SSO

`verifySsoPayload` realiza varias capas de validación:

1. Verifica que existan `secret`, `encodedPayload` y `signature`.
2. Compara la firma base64url esperada con la proporcionada.
3. Decodifica el payload desde base64url a UTF-8.
4. Valida que sea un objeto JSON válido.
5. Comprueba `exp` contra el tiempo actual.
6. Rechaza tokens con TTL mayor a 300 segundos.
7. Normaliza `email` a minúsculas y exige presencia de `@`.
8. Exige un `nonce` no vacío con longitud mínima de 8 caracteres.
9. Devuelve un conjunto seguro de `claims`.

La página `sso.astro` convierte el resultado en una redirección 302 con cookies de sesión.

```mermaid
flowchart TD
Entrada["source, encodedPayload, sig"] --> Parametros{"Faltan parámetros?"}
Parametros --> |Sí| Falta["ok=false, missing_sso_params"]
Parametros --> |No| Firma["Comparar firma base64url"]
Firma --> FirmaOk{"Firma válida?"}
FirmaOk --> |No| Invalida["ok=false, invalid_signature"]
FirmaOk --> |Sí| Parsear["JSON.parse(base64url)"]
Parsear --> ParseOk{"Objeto JSON válido?"}
ParseOk --> |No| Malformado["ok=false, malformed_payload"]
ParseOk --> |Sí| Exp{"exp finite y exp >= now?"}
Exp --> |No| Expirado["ok=false, sso_expired"]
Exp --> |Sí| Ttl{"exp - now <= 300?"}
Ttl --> |No| TtlLargo["ok=false, sso_ttl_too_long"]
Ttl --> |Sí| Reclamaciones{"email con @ y nonce >= 8?"}
Reclamaciones --> |No| Reclamos["ok=false, invalid_claims"]
Reclamaciones --> |Sí| Claims["ok=true, claims sanitizados"]
```

**Fuentes del diagrama**
- [hmac.mjs:58-122](file://src/lib/hmac.mjs#L58-L122)
- [sso.astro:5-32](file://src/pages/auth/sso.astro#L5-L32)

**Fuentes de sección**
- [hmac.mjs:58-132](file://src/lib/hmac.mjs#L58-L132)
- [sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [hmac.test.mjs:59-98](file://tests/hmac.test.mjs#L59-L98)

### Verificación de eventos entrantes en access-grant y enrollment

Ambos endpoints usan `handleReservasGrantWebhook`. El flujo es:

1. Leer `rawBody` como texto.
2. Construir `pathAndQuery`.
3. Leer `FORMACION_RESERVAS_HMAC_SECRET`.
4. Llamar `verifyCanonicalRequest`.
5. Rechazar con `401` si la firma no es válida.
6. Parsear JSON; devolver `400 invalid_json` si falla.
7. Llamar a Strapi con `concesiones-acceso/procesar-evento`.
8. Enviar correo de bienvenida cuando la concesión queda activa.
9. Publicar evento `matricula.activada` o `matricula.revocada`.
10. Devolver estado de matrícula, códigos y metadatos.

El código corrige silenciosamente el origen cuando no es `iwagranja` ni `admin`, asignando `reservas`. También ignora silenciosamente fallos de correo o notificación para no bloquear el webhook principal.

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant Astro as "enrollment.ts"
participant Handler as "handleReservasGrantWebhook"
participant Hmac as "verifyCanonicalRequest"
participant Strapi as "concesiones-acceso"
participant Email as "correo"
participant Evento as "notificar"
Reservas->>Astro : POST /api/integrations/reservas/enrollment
Astro->>Handler : request
Handler->>Hmac : verificar firma
Hmac-->>Handler : ok o reason
alt Firma válida
Handler->>Strapi : procesar evento
Strapi-->>Handler : resultado
Handler->>Email : correo de bienvenida si activo
Handler->>Evento : matricula.activada o matricula.revocada
Handler-->>Reservas : ok con estado de matrícula
else Firma inválida
Handler-->>Reservas : 401 unauthorized
end
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

### Sincronización tras validar la firma en mi-biblioteca y mis-cursos

#### mi-biblioteca.ts

Este endpoint GET:

- Valida la firma HMAC canónica.
- Extrae `subjectKey` o `email`.
- Exige al menos uno válido.
- Llama `loadPersonalLibraryByIdentity`.
- Devuelve `subjectKey`, `items`, `grantsCount` y `agenda`.

#### mi-biblioteca-loader.ts

El loader resuelve el estudiante por `documentId`, `subject_key` o `email`, luego carga concesiones, versiones, activos descargables y agenda personal. Solo expone `asset_key` para descargas seguras; nunca expone rutas físicas privadas.

#### mis-cursos.ts

Este endpoint GET:

- Valida la firma HMAC canónica.
- Exige un `email` válido.
- Consulta estudiantes, programas publicados y matrículas.
- Mapea matrícula, programa, edición y certificado.
- Devuelve `matriculas` y hasta 12 cursos recomendados.

```mermaid
classDiagram
class VerifyCanonicalRequest {
+string secret
+string timestampHeader
+string signatureHeader
+string method
+string pathAndQuery
+string rawBody
+number nowMs
+number maxSkewSeconds
+verify() Result
}
class MiBibliotecaRoute {
+GET(request) Response
-json(body, status) Response
}
class MisCursosRoute {
+GET(request) Response
-json(body, status) Response
}
class LoadPersonalLibraryByIdentity {
+load(input) LibraryResult
}
class ReservasGrantHandler {
+handleReservasGrantWebhook(request) Response
}
MiBibliotecaRoute --> VerifyCanonicalRequest : "usa"
MisCursosRoute --> VerifyCanonicalRequest : "usa"
MiBibliotecaRoute --> LoadPersonalLibraryByIdentity : "usa"
ReservasGrantHandler --> VerifyCanonicalRequest : "usa"
```

**Fuentes del diagrama**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

**Fuentes de sección**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

## Análisis de dependencias

```mermaid
graph LR
Hmac["src/lib/hmac.mjs"] --> Crypto["node:crypto"]
Enrollment["src/pages/api/integrations/reservas/enrollment.ts"] --> GrantHandler["src/lib/reservas-grant-handler.ts"]
AccessGrant["src/pages/api/integrations/reservas/access-grant.ts"] --> GrantHandler
GrantHandler --> Hmac
GrantHandler --> Strapi["lib/strapi"]
GrantHandler --> Notificar["lib/notificar-core.mjs"]
GrantHandler --> Correo["lib/correo.ts"]
MiBiblioteca["src/pages/api/integrations/reservas/mi-biblioteca.ts"] --> Hmac
MiBiblioteca --> Loader["src/lib/mi-biblioteca-loader.ts"]
MisCursos["src/pages/api/integrations/reservas/mis-cursos.ts"] --> Hmac
MisCursos --> Strapi
Sso["src/pages/auth/sso.astro"] --> PortalAuth["lib/portal-auth.ts"]
PortalAuth --> Hmac
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

Las dependencias más sensibles son:

- `node:crypto`: dependencia nativa usada para SHA-256, HMAC y comparación segura.
- `FORMACION_RESERVAS_HMAC_SECRET`: secreto compartido entre `app_reservas` y `app_formacion`.
- `FORMACION_RESERVAS_SSO_SECRET` o `FORMACION_IWAGRANJA_SSO_SECRET`: usados por el flujo SSO según el origen.
- `FORMACION_CACHE_SECRET`: respaldo opcional en otros módulos, pero no sustituye el secreto específico de la integración.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

## Consideraciones de rendimiento

- La firma HMAC canónica es rápida y adecuada para tráfico de integración.
- `mi-biblioteca.ts` y `mis-cursos.ts` realizan múltiples consultas a Strapi; esto ocurre después de validar la firma, por lo que las llamadas costosas no exponen datos sin autenticación.
- `mis-cursos.ts` limita recomendados a 12 registros y matrículas a 50 por página.
- `mi-biblioteca-loader.ts` agrupa concesiones por recurso y carga activos por versión; esto puede escalar con muchos recursos por usuario.
- No se implementa caché local dentro de estos handlers; la estrategia de caché depende de la infraestructura y de los encabezados `Cache-Control: no-store` usados en respuestas JSON.
- Para cargas altas, considerar:
  - Cachear resultados estables por identidad cuando corresponda.
  - Limitar profundidad de populate.
  - Monitorizar latencia de Strapi.
  - Separar lecturas pesadas en procesos asíncronos si el endpoint se vuelve crítico.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de resolución de problemas

### Error: firma inválida

Causas probables:

- `rawBody` recibido no coincide con el cuerpo usado para firmar.
- El cliente serializó JSON con espacios, saltos de línea o codificación distinta.
- Un proxy añadió cabeceras, eliminó campos o reordenó la URL.
- El secreto `FORMACION_RESERVAS_HMAC_SECRET` difiere entre emisor y receptor.
- El método HTTP o la ruta cambiaron después de firmar.

Acciones:

- Registrar `timestamp`, `method`, `pathAndQuery` y longitud de `rawBody`.
- Evitar registrar el cuerpo completo ni la firma completa en logs compartidos.
- Comparar el hash esperado con el proporcionado sin imprimir valores sensibles.
- Repetir la prueba con `nowMs` fijo para aislar el problema temporal.

**Fuentes de sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [reservas-grant-handler.ts:19-30](file://src/lib/reservas-grant-handler.ts#L19-L30)
- [hmac.test.mjs:34-44](file://tests/hmac.test.mjs#L34-L44)

### Error: timestamp fuera de rango

Causas probables:

- Reloj del cliente o del servidor desincronizado.
- Cambio de zona horaria o formato de timestamp.
- Proxy que modifica el encabezado `x-formacion-timestamp`.
- Ventana de tolerancia demasiado ajustada para la infraestructura.

Acciones:

- Sincronizar relojes con NTP.
- Verificar que el cliente use segundos Unix.
- Revisar logs de `timestamp_expired`.
- Ajustar la tolerancia con criterio operativo, no por conveniencia.

**Fuentes de sección**
- [hmac.mjs:3-43](file://src/lib/hmac.mjs#L3-L43)
- [hmac.test.mjs:46-57](file://tests/hmac.test.mjs#L46-L57)

### Error: JSON mal serializado

Causas probables:

- El cliente envía texto plano en lugar de JSON.
- El cuerpo cambia después de firmar.
- Se firma un objeto JavaScript en lugar de su representación string.
- Duplicación de comillas o escape incorrecto.

Acciones:

- Usar `JSON.stringify(payload)` antes de firmar.
- Enviar `Content-Type: application/json`.
- Recibir con `request.text()` y parsear con `JSON.parse`.
- Devolver `400 invalid_json` cuando el parseo falle.

**Fuentes de sección**
- [reservas-grant-handler.ts:32-37](file://src/lib/reservas-grant-handler.ts#L32-L37)
- [hmac.mjs:6-8](file://src/lib/hmac.mjs#L6-L8)

### Error: reenvío duplicado

Causas probables:

- El cliente reintenta tras timeout.
- El balanceador reenvía el mismo evento.
- No hay idempotencia basada en `eventId` o `grantCodigo`.

Acciones:

- Usar `result.duplicate` y `result.ignoredOutOfOrder` para decidir comportamiento.
- No reenviar correos o notificaciones por cada reintento.
- Registrar `eventId` para auditoría.
- Mantener la respuesta estable ante reintentos válidos.

**Fuentes de sección**
- [reservas-grant-handler.ts:58-121](file://src/lib/reservas-grant-handler.ts#L58-L121)

### Error: SSO expirado o TTL demasiado largo

Causas probables:

- El token fue emitido hace más de 300 segundos.
- El emisor configuró un `exp` muy lejano.
- El reloj del emisor está retrasado.

Acciones:

- Emitir tokens con `exp` cercano a ahora.
- Validar `exp - now <= 300`.
- Rechazar con `sso_expired` o `sso_ttl_too_long`.
- Redirigir a `/auth/login?error=...` desde `sso.astro`.

**Fuentes de sección**
- [hmac.mjs:89-96](file://src/lib/hmac.mjs#L89-L96)
- [sso.astro:15-18](file://src/pages/auth/sso.astro#L15-L18)

### Variables de entorno implicadas

Nombres relevantes sin valores:

- `FORMACION_RESERVAS_HMAC_SECRET`
- `FORMACION_RESERVAS_SSO_SECRET`
- `FORMACION_IWAGRANJA_SSO_SECRET`
- `FORMACION_CACHE_SECRET`
- `FORMACION_N8N_WEBHOOK_URL` o `N8N_FORMACION_WEBHOOK_URL`

Reglas:

- Nunca imprimir secretos en logs.
- Rotar claves desde el proveedor de secretos.
- Actualizar ambos lados: emisor y receptor.
- Documentar rotación como operación planificada, no emergente.
- Verificar que el nuevo secreto esté disponible antes de retirar el antiguo si se soporta rotación simultánea.

**Fuentes de sección**
- [05-especificacion-contratos-api.md:15](file://docs/kh-00/05-especificacion-contratos-api.md#L15)
- [05-especificacion-contratos-api.md:90](file://docs/kh-00/05-especificacion-contratos-api.md#L90)
- [05-especificacion-contratos-api.md:115](file://docs/kh-00/05-especificacion-contratos-api.md#L115)
- [CONTRATOS-API-VIGENTES.md:12](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L12)
- [CONTRATOS-API-VIGENTES.md:41](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L41)

### Logging seguro de firmas y errores

Recomendaciones:

- Registrar:
  - `timestamp`
  - `method`
  - `pathAndQuery`
  - longitud de `rawBody`
  - `reason`
  - `errorCode`
- No registrar:
  - `FORMACION_RESERVAS_HMAC_SECRET`
  - `FORMACION_RESERVAS_SSO_SECRET`
  - firma completa
  - cuerpo completo
  - tokens SSSO
  - direcciones de correo en logs crudos si la política lo prohíbe

Ejemplo de patrón seguro:

`"[integrations/reservas] firma inválida: reason=signature_mismatch, method=POST, path=/api/integrations/reservas/enrollment, bodyLength=128"`

**Fuentes de sección**
- [reservas-grant-handler.ts:122-125](file://src/lib/reservas-grant-handler.ts#L122-L125)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Conclusiones

La firma HMAC canónica protege la integración entre `app_reservas` y `app_formacion` mediante un mensaje determinista basado en tiempo, método, ruta con consulta y cuerpo crudo. El módulo `src/lib/hmac.mjs` centraliza la construcción, firma, verificación y validación SSO. Los endpoints de reservas aplican la misma regla, mientras que `mi-biblioteca.ts` y `mis-cursos.ts` sincronizan datos tras validar la firma.

Los riesgos más importantes son:

- Desincronización de relojes.
- Reenvíos duplicados.
- JSON mal serializado.
- Secretos compartidos mal distribuidos.
- Logs que exponen firmas o credenciales.

La mitigación recomendada incluye NTP, idempotencia, ventanas temporales razonables, rotación planificada de claves y logging orientado a auditoria sin secretos.

[Esta sección resume hallazgos sin analizar archivos específicos.]

## Apéndices

### Ejemplo conceptual de petición firmada

Este ejemplo muestra la estructura esperada sin reproducir secretos ni firmas reales.

| Campo | Valor esperado | Observación |
|---|---|---|
| Método | `POST` | Se normaliza a mayúsculas internamente |
| Ruta | `/api/integrations/reservas/enrollment` | Debe coincidir exactamente |
| Query | vacía o canónica | Forma parte de `pathAndQuery` |
| Header `x-formacion-timestamp` | Número entero de segundos Unix | Ventana ±300 segundos |
| Header `x-formacion-signature` | Hexadecimal SHA-256 | Puede omitirse el prefijo `sha256=` |
| Cuerpo | JSON compacto | Debe coincidir byte a byte |

Mensaje canónico esperado:

`timestamp.POST./api/integrations/reservas/enrollment.sha256(rawBody)`

Respuestas típicas:

| Escenario | Código | Cuerpo esperado |
|---|---:|---|
| Firma válida | `200` | `{ ok: true, enrollmentStatus, ... }` |
| Firma inválida | `401` | `{ ok: false, error: "unauthorized" }` |
| Tiempo fuera de rango | `401` | `{ ok: false, error: "timestamp_expired" }` |
| JSON inválido | `400` | `{ ok: false, error: "invalid_json" }` |
| Error upstream | `503` | `{ ok: false, error: "upstream_strapi_error" }` |

**Fuentes de sección**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:10-18](file://src/lib/hmac.mjs#L10-L18)
- [hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)

### Ejemplo conceptual de GET firmado

Para `mi-biblioteca.ts` y `mis-cursos.ts`:

| Campo | Valor esperado | Observación |
|---|---|---|
| Método | `GET` | Sin cuerpo |
| Ruta | `/api/integrations/reservas/mi-biblioteca` o `/api/integrations/reservas/mis-cursos` | Incluye query |
| Header `x-formacion-timestamp` | Número entero de segundos Unix | Ventana ±300 segundos |
| Header `x-formacion-signature` | Hexadecimal SHA-256 | Firma sobre `pathAndQuery` vacío |
| Query `email` | Dirección válida | Requerida en `mis-cursos.ts` |
| Query `subjectKey` | Identificador externo | Alternativa en `mi-biblioteca.ts` |

**Fuentes de sección**
- [mi-biblioteca.ts:5-44](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L5-L44)
- [mis-cursos.ts:6-33](file://src/pages/api/integrations/reservas/mis-cursos.ts#L6-L33)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Estrategia de rotación de claves compartidas

Pasos recomendados:

1. Generar nueva clave en el almacén de secretos.
2. Desplegar nueva clave en `app_formacion`.
3. Actualizar `app_reservas` con la misma clave.
4. Verificar integración con pruebas de staging.
5. Retirar clave antigua tras confirmación operativa.
6. Registrar rotación sin secretos.
7. Alertar si aumenta el ratio de `signature_mismatch`.

**Fuentes de sección**
- [hmac.mjs:14-18](file://src/lib/hmac.mjs#L14-L18)
- [reservas-grant-handler.ts:17-26](file://src/lib/reservas-grant-handler.ts#L17-L26)
- [05-especificacion-contratos-api.md:15](file://docs/kh-00/05-especificacion-contratos-api.md#L15)