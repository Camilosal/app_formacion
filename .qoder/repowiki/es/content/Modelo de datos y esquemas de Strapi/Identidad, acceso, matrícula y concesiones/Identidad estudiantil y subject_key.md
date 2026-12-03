# Identidad estudiantil y subject_key

<cite>
**Archivos referenciados en este documento**
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/pages/auth/magic.astro](file://src/pages/auth/magic.astro)
- [src/pages/auth/sso.astro](file://src/pages/auth/sso.astro)
- [src/pages/auth/login.astro](file://src/pages/auth/login.astro)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [strapi/src/api/estudiante/content-types/estudiante/schema.json](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [strapi/src/api/estudiante/controllers/estudiante.ts](file://strapi/src/api/estudiante/controllers/estudiante.ts)
- [strapi/src/api/estudiante/services/estudiante.ts](file://strapi/src/api/estudiante/services/estudiante.ts)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la identidad estudiantil](#estructura-del-proyecto-relacionada-con-la-identidad-estudiantil)
3. [Entidad raíz estudiante y clave estable subject_key](#entidad-raíz-estudiante-y-clave-estable-subject_key)
4. [Campos personales, preferencias, consentimiento y estado de sesión](#campos-personales-preferencias-consentimiento-y-estado-de-sesión)
5. [Flujo de login por correo y magic link](#flujo-de-login-por-correo-y-magic-link)
6. [Flujo SSO HMAC: firma canónica, validación temporal y redirección segura](#flujo-sso-hmac-firma-canónica-validación-temporal-y-redirección-segura)
7. [Relación entre sesiones de estudiante y sesiones de operador](#relación-entre-sesiones-de-estudiante-y-sesiones-de-operador)
8. [Análisis de dependencias](#análisis-de-dependencias)
9. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
10. [Guía de solución de problemas](#guía-de-solución-de-problemas)
11. [Recomendaciones para integradores externos](#recomendaciones-para-integradores-externos)
12. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo `app_formacion` modela la identidad de un estudiante sin confundirla con un usuario de Strapi Admin. La entidad central es `estudiante`, una colección de Strapi que representa al aprendiz del Hub de formación. Su identificador estable es `subject_key`, no el correo electrónico ni un ID interno de base de datos.

El sistema tiene dos planos separados:

- **Acceso de estudiante**: gestionado desde `src/pages/auth`, las páginas `magic.astro` y `sso.astro`, y la lógica de `src/lib/portal-auth.ts`.
- **Sesión de operador**: gestionada por `src/lib/auth.ts`, con roles editoriales, cookies `formacion_op_session` y almacenamiento en Redis.

La identidad estudiantil se resuelve o crea mediante `upsertEstudiante`, que busca coincidencias por `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email`, aplica reglas de conflicto y luego escribe o actualiza el registro de `estudiantes`. El resultado se convierte en una sesión de portal almacenada en Redis y se expone como cookie `formacion_session`.

## Estructura del proyecto relacionada con la identidad estudiantil

La identidad estudiantil cruza tres capas:

| Capa | Archivo principal | Responsabilidad |
|---|---|---|
| Modelo de datos | `strapi/src/api/estudiante/content-types/estudiante/schema.json` | Define `nombre`, `subject_key`, `email`, campos de integración y relaciones con `matricula` y `concesion-acceso`. |
| Páginas de autenticación | `src/pages/auth/magic.astro`, `src/pages/auth/sso.astro`, `src/pages/auth/login.astro` | Reciben tokens, firmas y parámetros; devuelven redirecciones y cookies. |
| Lógica de identidad | `src/lib/portal-auth.ts` | Resuelve o crea estudiantes, valida magic links, consume SSO firmado y emite sesiones de estudiante. |
| Firma y seguridad | `src/lib/hmac.mjs` | Construye mensajes canónicos, verifica HMAC, valida `exp`, sanitiza rutas de redirección. |
| Pruebas | `tests/hmac.test.mjs` | Verifica firma canónica, ventana temporal, expiración SSO y sanitización de redirección. |

```mermaid
graph TB
EstudianteSchema["Modelo estudiante<br/>strapi/src/api/estudiante/content-types/estudiante/schema.json"]
PortalAuth["Lógica de identidad<br/>src/lib/portal-auth.ts"]
MagicPage["Página magic link<br/>src/pages/auth/magic.astro"]
SsoPage["Página SSO<br/>src/pages/auth/sso.astro"]
LoginPage["Página login<br/>src/pages/auth/login.astro"]
Hmac["Firma HMAC y sanitización<br/>src/lib/hmac.mjs"]
Redis["Redis<br/>sesiones y magic token"]
Strapi["Strapi<br/>colección estudiantes"]
MagicPage --> PortalAuth
SsoPage --> PortalAuth
LoginPage --> PortalAuth
PortalAuth --> Hmac
PortalAuth --> Redis
PortalAuth --> Strapi
Strapi --> EstudianteSchema
```

**Fuentes del diagrama**
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/hmac.mjs:58-131](file://src/lib/hmac.mjs#L58-L131)
- [strapi/src/api/estudiante/content-types/estudiante/schema.json:1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)

**Fuentes de sección**
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [strapi/src/api/estudiante/content-types/estudiante/schema.json:1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)

## Entidad raíz estudiante y clave estable subject_key

`estudiante` no es un usuario de Strapi Admin. Es la identidad raíz del plano estudiantil. Según su esquema, la colección se llama `estudiantes`, su nombre singular es `estudiante` y su descripción indica explícitamente que es la identidad única de los estudiantes del Hub sin contraseña propia.

Los campos más relevantes para la identidad son:

| Campo | Tipo | Restricción | Uso en la identidad |
|---|---|---|---|
| `nombre` | string | requerido | Nombre visible del estudiante. |
| `subject_key` | string | único | Clave estable que vincula concesiones, matrículas, evidencias, biblioteca y portafolio. |
| `email` | email | requerido y único | Canal de contacto y criterio de búsqueda cuando no hay otro identificador externo. |
| `telefono` | string | opcional | Información personal adicional. |
| `documento_tipo` | string | opcional | Identificador legal opcional. |
| `documento_numero` | string | opcional | Número de documento opcional. |
| `reservas_user_id` | string | opcional | Enlace con el usuario del sistema de reservas. |
| `reservas_cliente_id` | string | opcional | Enlace con el cliente del sistema de reservas. |
| `iwagranja_user_id` | string | opcional | Enlace con IwaGranja. |
| `twenty_contact_id` | string | opcional | Enlace con un sistema CRM externo. |
| `entitlements_json` | json | opcional | Permisos o derechos asociados al estudiante. |
| `metadata` | json | opcional | Metadatos libres. |
| `matriculas` | relación oneToMany | apunta a `matricula` | Historial de inscripciones. |
| `concesiones` | relación oneToMany | apunta a `concesion-acceso` | Historial de accesos concedidos. |

La relación con `matricula` y `concesion-acceso` confirma que `estudiante` es el nodo central del modelo de dominio estudiantil. Las otras entidades no almacenan la identidad completa; apuntan al estudiante mediante claves externas o relaciones.

```mermaid
erDiagram
ESTUDIANTE {
string nombre
string subject_key
string email
string telefono
string documento_tipo
string documento_numero
string reservas_user_id
string reservas_cliente_id
string iwagranja_user_id
string twenty_contact_id
json entitlements_json
json metadata
}
MATRICULA {
string codigo
string programa_slug
string estado
}
CONCESION_ACCESO {
string codigo
string recurso_slug
string estado
}
ESTUDIANTE ||--o{ MATRICULA : "tiene"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "recibe"
```

**Fuentes del diagrama**
- [strapi/src/api/estudiante/content-types/estudiante/schema.json:13-66](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L13-L66)

**Fuentes de sección**
- [strapi/src/api/estudiante/content-types/estudiante/schema.json:1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)
- [strapi/src/api/estudiante/controllers/estudiante.ts:1-4](file://strapi/src/api/estudiante/controllers/estudiante.ts#L1-L4)
- [strapi/src/api/estudiante/services/estudiante.ts:1-4](file://strapi/src/api/estudiante/services/estudiante.ts#L1-L4)

## Campos personales, preferencias, consentimiento y estado de sesión

### Campos personales

Los campos personales están definidos directamente en el esquema de `estudiante`. Los más usados por flujos de identidad son `nombre` y `email`. Los campos legales y de integración, como `documento_tipo`, `documento_numero`, `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `twenty_contact_id`, permiten vincular la identidad estudiantil con otros sistemas sin reemplazar `subject_key`.

### Preferencias y permisos

Las preferencias y derechos se representan principalmente por `entitlements_json`. Durante `upsertEstudiante`, si el estudiante ya existe y llegan nuevos `entitlements`, el código hace una unión por conjunto para evitar duplicados. Esto permite que un mismo estudiante acumule derechos desde múltiples orígenes, como SSO de reservas o IwaGranja.

### Consentimiento de evidencias

El flujo de consentimiento de evidencias está asociado al espacio de `mi-aprendizaje/evidencias/consentimiento`. Aunque el archivo específico de esa página no forma parte de este análisis directo, la documentación del objetivo indica que el consentimiento de evidencias pertenece al perfil estudiantil. Por tanto, debe leerse y escribirse sobre la identidad resuelta por `subject_key` o por el documento interno del estudiante, no sobre un usuario de Strapi Admin.

### Estado de sesión

El estado de sesión de estudiante no vive en `estudiante`. Vive en Redis bajo la clave `session:<token>` y se expone como cookie `formacion_session`. La estructura `PortalSession` incluye:

| Campo | Origen | Significado |
|---|---|---|
| `estudianteDocumentId` | Documento interno de Strapi | Identificador local del registro `estudiante`. |
| `subjectKey` | Campo `subject_key` del estudiante | Clave estable compartida con concesiones, matrículas, evidencias, biblioteca y portafolio. |
| `reservasUserId` | Claims SSO o entrada | Identificador externo del sistema de reservas. |
| `reservasClienteId` | Claims SSO o entrada | Identificador externo del cliente de reservas. |
| `iwagranjaUserId` | Claims SSO o entrada | Identificador externo de IwaGranja. |
| `email` | Entrada o estudiante | Correo normalizado. |
| `nombre` | Entrada o estudiante | Nombre visible. |
| `entitlements` | Estudiante o claims SSO | Derechos acumulados. |
| `source` | Flujo | Indica `magic_link`, `sso:reservas`, `sso:iwagranja`, etc. |

La sesión de estudiante dura siete días por defecto, mientras que la sesión de administrador u operador dura veinticuatro horas.

**Fuentes de sección**
- [src/lib/portal-auth.ts:15-25](file://src/lib/portal-auth.ts#L15-L25)
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/portal-auth.ts:170-182](file://src/lib/portal-auth.ts#L170-L182)
- [strapi/src/api/estudiante/content-types/estudiante/schema.json:13-66](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L13-L66)

## Flujo de login por correo y magic link

El flujo de login por correo no usa contraseña en `app_formacion`. La página `login.astro` muestra una interfaz que envía `nombre` y `email` a `/api/auth/ir-portal`. Si ya existe una sesión de portal, redirige directamente a la URL de aprendizaje.

El flujo real de autenticación sin contraseña termina en `consumeMagicLinkToken`:

1. La página `magic.astro` lee el parámetro `token`.
2. Busca el token en Redis bajo la clave `magic:<token>`.
3. Usa `getdel` cuando está disponible para consumir el token una sola vez.
4. Si el token no existe o expira, devuelve `expired_or_used`.
5. Extrae `email` y `nombre`.
6. Llama a `upsertEstudiante`, que resuelve o crea el estudiante.
7. Crea una sesión de portal en Redis.
8. Devuelve `sessionToken` y una ruta de redirección saneada.
9. La página establece la cookie `formacion_session` y redirige a `/mi-aprendizaje` o a la ruta indicada.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Magic as "Página magic.astro"
participant Redis as "Redis"
participant Portal as "portal-auth.ts"
participant Strapi as "Strapi estudiantes"
Usuario->>Magic : "GET /auth/magic?token=..."
Magic->>Portal : "consumeMagicLinkToken(token)"
Portal->>Redis : "getdel magic : token"
Redis-->>Portal : "email, nombre, redirectTo"
Portal->>Strapi : "buscar o crear estudiante"
Strapi-->>Portal : "registro estudiante"
Portal->>Redis : "crear session : token"
Redis-->>Portal : "sessionToken"
Portal-->>Magic : "ok, sessionToken, redirectTo"
Magic-->>Usuario : "302 con Set-Cookie formacion_session"
```

**Fuentes del diagrama**
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/lib/portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)

**Fuentes de sección**
- [src/pages/auth/login.astro:1-168](file://src/pages/auth/login.astro#L1-L168)
- [src/pages/auth/magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)

## Flujo SSO HMAC: firma canónica, validación temporal y redirección segura

El SSO no comparte secretos en URLs simples. El origen firma un payload JSON, lo codifica en base64url y envía `payload` y `sig` junto con `source`. La página `sso.astro` recibe estos parámetros y delega toda la validación a `consumeSsoLogin`.

### Validación de firma canónica

Para peticiones generales firmadas, `hmac.mjs` define:

- `buildCanonicalMessage`, que concatena `timestamp`, método mayúsculado, `pathAndQuery` y el hash SHA-256 del cuerpo crudo.
- `signCanonicalRequest`, que firma ese mensaje con HMAC-SHA256.
- `verifyCanonicalRequest`, que rechaza credenciales faltantes, timestamps inválidos, ventanas temporales fuera de rango y firmas que no coinciden.

La comparación usa `timingSafeEqual`, lo que reduce riesgo de ataques por tiempo contra la firma.

### Validación específica de SSO

`verifySsoPayload` realiza varias comprobaciones antes de confiar en el estudiante:

1. Verifica que existan `secret`, `encodedPayload` y `signature`.
2. Compara la firma esperada con la proporcionada usando longitud y `timingSafeEqual`.
3. Decodifica el payload desde base64url.
4. Valida que sea un objeto JSON válido.
5. Comprueba `exp` contra el tiempo actual.
6. Rechaza tokens con TTL mayor a trescientos segundos.
7. Normaliza `email`, exige presencia de `@`.
8. Exige un `nonce` no vacío y de al menos ocho caracteres.
9. Expone claims seguros como `email`, `nombre`, `nonce`, `source`, identificadores externos, `entitlements` y `redirectTo`.

### Ventana temporal y anti-replay

La verificación canónica acepta un skew máximo de trescientos segundos por defecto. El SSO añade protección contra replay mediante Redis: cada `nonce` por `source` se registra con `NX` durante dos minutos. Un segundo uso del mismo nonce devuelve `sso_replay_detected`.

### Redirección segura

Ninguna redirección proviene directamente del usuario final. `sanitizeRedirectPath` rechaza rutas que no empiezan con `/`, rutas que empiezan con `//`, rutas con barras invertidas y valores no válidos. El valor por defecto es `/mi-aprendizaje`.

```mermaid
flowchart TD
Inicio["Recibir source, payload y sig"] --> ResolverSecret["Resolver secret por source"]
ResolverSecret --> VerificarFirma["Comparar firma HMAC"]
VerificarFirma --> FirmaOk{"Firma válida?"}
FirmaOk --> |No| ErrorFirma["Devolver reason de firma"]
FirmaOk --> |Sí| Decodificar["Decodificar payload base64url"]
Decodificar --> PayloadOk{"JSON válido?"}
PayloadOk --> |No| ErrorPayload["malformed_payload"]
PayloadOk --> |Sí| ValidarExp["Validar exp contra ahora"]
ValidarExp --> ExpOk{"Dentro de ventana?"}
ExpOk --> |No| ErrorExp["sso_expired o sso_ttl_too_long"]
ExpOk --> |Sí| ValidarClaims["Validar email, @ y nonce"]
ValidarClaims --> ClaimsOk{"Claims válidos?"}
ClaimsOk --> |No| ErrorClaims["invalid_claims"]
ClaimsOk --> AntiReplay["Registrar nonce en Redis con NX"]
AntiReplay --> ReplayOk{"Nonce nuevo?"}
ReplayOk --> |No| ErrorReplay["sso_replay_detected"]
ReplayOk --> |Sí| Sanitizar["Sanitizar redirectTo"]
Sanitizar --> ResolverEstudiante["upsertEstudiante"]
ResolverEstudiante --> CrearSesion["Crear sesión de estudiante"]
CrearSesion --> Redirigir["302 con cookie formacion_session"]
```

**Fuentes del diagrama**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/hmac.mjs:58-131](file://src/lib/hmac.mjs#L58-L131)
- [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [src/pages/auth/sso.astro:1-34](file://src/pages/auth/sso.astro#L1-L34)
- [tests/hmac.test.mjs:11-97](file://tests/hmac.test.mjs#L11-L97)

## Relación entre sesiones de estudiante y sesiones de operador

Es fundamental no mezclar ambos planos:

| Aspecto | Sesión de estudiante | Sesión de operador |
|---|---|---|
| Módulo | `src/lib/portal-auth.ts` | `src/lib/auth.ts` |
| Cookie | `formacion_session` | `formacion_op_session` |
| Duración | Siete días | Veinticuatro horas |
| Almacenamiento | Redis bajo `session:<token>` | Redis bajo `admin_session:<token>` |
| Identidad | `PortalSession` con `estudianteDocumentId` y `subjectKey` | `OperatorSession` con `username`, `role`, `editorialRoles`, `marcas`, `programas` |
| Autenticación | Magic link o SSO firmado | Credenciales bcrypt o configuración `OPERADORES_JSON_B64` |
| Acceso | `/mi-aprendizaje`, `/aula`, `/portafolio`, `/mi-biblioteca` | `/operacion`, `/studio` |

Durante SSO desde `reservas`, si el claim `rol` es `aliado`, el `aliadoId` está presente y la redirección empieza por `/operacion`, el sistema puede crear también una sesión de operador. Antes de hacerlo, valida acceso editorial mediante `resolveAllyGovernanceAccess` y consulta marcas de origen vinculadas al aliado. Si el aliado no tiene permiso, devuelve `ally_brand_forbidden`.

```mermaid
classDiagram
class PortalSession {
+string estudianteDocumentId
+string subjectKey
+string reservasUserId
+string reservasClienteId
+string iwagranjaUserId
+string email
+string nombre
+string[] entitlements
+string source
}
class OperatorSession {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class IdentityConflictError {
+string code
}
PortalSession --> IdentityConflictError : "puede lanzar"
```

**Fuentes del diagrama**
- [src/lib/portal-auth.ts:15-33](file://src/lib/portal-auth.ts#L15-L33)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:130-181](file://src/lib/auth.ts#L130-L181)

**Fuentes de sección**
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Análisis de dependencias

La identidad estudiantil depende de varios módulos internos:

- `portal-auth.ts` importa `auth.ts` solo para reutilizar `createAdminSession` cuando un aliado accede al panel de operación.
- `portal-auth.ts` importa `kh-grant-core.mjs` para `parseIwaGranjaIncludedSlugs` y `resolveIdentityCandidate`.
- `portal-auth.ts` importa `kh-aliados-core.mjs` para validar acceso editorial de aliados.
- `portal-auth.ts` importa `notificar.ts` para emitir eventos de matrícula activada tras SSO desde IwaGranja.
- `portal-auth.ts` importa `redis.ts` para sesiones, magic links y nonces anti-replay.
- `portal-auth.ts` importa `strapi.ts` para buscar, crear y actualizar estudiantes.
- `portal-auth.ts` importa `hmac.mjs` para verificar SSO y sanitizar redirecciones.

```mermaid
graph LR
PortalAuth["portal-auth.ts"]
Auth["auth.ts"]
GrantCore["kh-grant-core.mjs"]
AliadosCore["kh-aliados-core.mjs"]
Notificar["notificar.ts"]
Redis["redis.ts"]
Strapi["strapi.ts"]
Hmac["hmac.mjs"]
PortalAuth --> Auth
PortalAuth --> GrantCore
PortalAuth --> AliadosCore
PortalAuth --> Notificar
PortalAuth --> Redis
PortalAuth --> Strapi
PortalAuth --> Hmac
```

**Fuentes del diagrama**
- [src/lib/portal-auth.ts:1-8](file://src/lib/portal-auth.ts#L1-L8)
- [src/lib/portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)

**Fuentes de sección**
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Consideraciones de rendimiento

- `upsertEstudiante` ejecuta hasta cuatro búsquedas paralelas en Strapi cuando llegan identificadores externos. Esto reduce latencia frente a consultas secuenciales.
- La sesión de estudiante se guarda en Redis con TTL de siete días. No persiste en Strapi, por lo que la recuperación rápida depende de Redis.
- La verificación HMAC usa operaciones criptográficas locales y comparaciones seguras. No hay llamadas de red adicionales en la ruta crítica.
- El anti-replay SSO usa Redis con `NX` y TTL corto, evitando procesamiento repetido del mismo nonce.
- La unión de `entitlements_json` evita duplicados pero requiere lectura previa del estudiante existente.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Errores comunes cuando `subject_key` cambia o falta

Si un integrador externo cambia `subject_key` después de haber creado concesiones o matrículas, esas relaciones pueden quedar huérfanas respecto al nuevo valor. Como `subject_key` es único y estable, el cambio debe planificarse como migración controlada, no como actualización ad hoc.

Si `subject_key` falta inicialmente, `sessionFromEstudiante` asigna `null`. Eso no invalida la sesión de estudiante, pero debilita la capacidad de correlacionar el estudiante con concesiones, matrículas, evidencias, biblioteca y portafolio. Los integradores deben garantizar que `subject_key` se propague desde el origen de identidad.

### Errores de firma HMAC

| Razón | Significado | Acción |
|---|---|---|
| `missing_credentials` | Falta secreto, timestamp o firma | Revisa encabezados y variables de entorno. |
| `invalid_timestamp` | Timestamp no numérico o menor o igual a cero | Envía un timestamp Unix válido. |
| `timestamp_expired` | Diferencia mayor a la ventana permitida | Sincroniza relojes y respeta el skew máximo. |
| `signature_mismatch` | Firma calculada no coincide | Repite exactamente el canonical message. |
| `invalid_signature` | Firma SSO inválida | Compara firma sobre el payload base64url exacto. |
| `malformed_payload` | JSON inválido o no objeto | Asegura estructura JSON válida. |
| `sso_expired` | `exp` anterior al tiempo actual | Usa un `exp` futuro dentro del límite permitido. |
| `sso_ttl_too_long` | `exp` supera trescientos segundos | Reduce la vida útil del token SSO. |
| `invalid_claims` | Email o nonce inválido | Incluye `email` con `@` y `nonce` de al menos ocho caracteres. |
| `sso_replay_detected` | Mismo nonce usado dos veces | Genera un nonce nuevo por intento. |

### Errores de redirección insegura

Si un integrador envía `redirectTo` con `https://evil.com` o `//evil.com`, `sanitizeRedirectPath` devuelve `/mi-aprendizaje`. Nunca confíes en rutas externas sin sanitizar.

### Errores de sesión

- Si Redis no está disponible, `createPortalSession` lanza error y `consumeMagicLinkToken` devuelve `redis_unavailable`.
- Si el token mágico ya se consumió o expiró, devuelve `expired_or_used`.
- Si la cookie de portal no se envía, `getPortalSessionToken` devuelve `undefined` y la sesión se considera inexistente.

**Fuentes de sección**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/hmac.mjs:58-131](file://src/lib/hmac.mjs#L58-L131)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [tests/hmac.test.mjs:11-97](file://tests/hmac.test.mjs#L11-L97)

## Recomendaciones para integradores externos

1. **Usa `subject_key` como identificador estable.** No uses `email` como llave primaria de correlación. `email` es único, pero puede cambiar o coincidir por errores de escritura. `subject_key` está diseñado como clave estable del plano estudiantil.

2. **Firma siempre el canonical request.** Usa `timestamp`, `method`, `pathAndQuery` y el cuerpo crudo exacto. Cualquier cambio en orden, mayúsculas, codificación o cuerpo produce `signature_mismatch`.

3. **Respeta la ventana temporal.** El skew máximo por defecto es trescientos segundos. Mantén sincronizados los relojes y no reenvíes solicitudes antiguas.

4. **Usa `exp` corto para SSO.** El sistema rechaza tokens con `exp` superior a trescientos segundos. Diseña enlaces rápidos con vida corta.

5. **Envía un `nonce` robusto.** Debe ser cadena no vacía y de al menos ocho caracteres. Cada intento debe usar un nonce nuevo para evitar `sso_replay_detected`.

6. **Normaliza el email.** El sistema normaliza a minúsculas y trim. Envía el email limpio para reducir fricción.

7. **Sanitiza `redirectTo`.** Solo envía rutas internas que comiencen con `/`. El sistema rechazará rutas absolutas, relativas con doble barra o rutas con barras invertidas.

8. **No confundas sesiones.** Una cookie `formacion_session` no otorga acceso de operador. Solo el flujo SSO desde `reservas` con rol `aliado`, `aliadoId` válido y destino `/operacion` puede crear sesión de operador tras validar gobernanza editorial.

9. **Planifica cambios de `subject_key`.** Si necesitas cambiarlo, coordina migración con concesiones, matrículas, evidencias, biblioteca y portafolio. No lo cambies como campo operativo cotidiano.

10. **Prueba con el runner nativo.** Las pruebas HMAC verifican firma canónica, ventana temporal, expiración SSO y sanitización. Úsalas como referencia antes de integrar.

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

## Conclusión

La identidad estudiantil en `app_formacion` gira en torno a `estudiante`, una entidad de Strapi que no es un usuario de administración. Su clave estable es `subject_key`, y su propósito es servir como ancla común para concesiones, matrículas, evidencias, biblioteca y portafolio.

El sistema separa claramente dos planos:

- La sesión de estudiante se construye con `PortalSession`, se almacena en Redis y se expone mediante `formacion_session`.
- La sesión de operador se construye con `OperatorSession`, se almacena en Redis y se expone mediante `formacion_op_session`.

Los flujos de magic link y SSO HMAC protegen la identidad con firma criptográfica, ventana temporal, anti-replay por nonce y sanitización estricta de redirección. Para integradores externos, la regla más importante es tratar `subject_key` como identificador estable, firmar exactamente el canonical request, respetar límites temporales y nunca confiar en rutas externas sin sanitizar.