# Seguridad, controles de acceso y protección de datos

<cite>
**Archivos referenciados en este documento**
- [nginx.conf](file://nginx.conf)
- [security-headers.conf](file://nginx/security-headers.conf)
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [operacion-login.ts](file://src/pages/api/operacion/login.ts)
- [logout.ts](file://src/pages/api/auth/logout.ts)
- [ir-portal.ts](file://src/pages/api/auth/ir-portal.ts)
- [descargas-bloque.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [evidencias-archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [ADR-003.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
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
Este documento describe el perímetro de seguridad, los controles de acceso y las protecciones de datos del sistema Formación. El sistema está compuesto por dos entornos separados: un BFF Astro 7 en SSR que sirve el portal y un Strapi 5 sobre PostgreSQL, ambos detrás de un proxy Nginx. La seguridad se aplica en capas: cabeceras y bloqueo perimetral en Nginx, autenticación y autorización en el BFF, validación HMAC para integraciones, almacenamiento privado fuera de rutas públicas y políticas estrictas de descarga y revisión de evidencias.

El enfoque es progresivo: primero se explica el perímetro, luego las sesiones, después los accesos a recursos privados y finalmente las prácticas recomendadas de secretos, rotación, registro seguro y respuesta ante incidentes.

## Estructura del proyecto
La superficie de seguridad incluye:
- Perímetro Nginx con cabeceras de seguridad, zonas de rate limiting y bloqueo explícito de rutas administrativas y directorios privados.
- BFF Astro con dos planos de sesión: operador y estudiante.
- Librerías de dominio para ACL de descargas, ACL de evidencias, almacenamiento privado y firma HMAC.
- Endpoints de API para login operativo, magic link, SSO, descargas y evidencias.
- ADRs y pruebas que fijan decisiones históricas y expectativas de comportamiento.

```mermaid
graph TB
Cliente["Cliente o integración"] --> Nginx["Nginx<br/>cabeceras, rate limit, bloqueo"]
Nginx --> Astro["BFF Astro SSR"]
Nginx --> StrapiAdmin["Strapi Admin (ruta restringida)"]
Astro --> Redis["Redis<br/>sesiones y límites"]
Astro --> StrapiAPI["Strapi API<br/>matrículas, concesiones, estudiantes"]
Astro --> FSPriv["Almacenamiento privado<br/>strapi/private-files"]
StrapiAdmin --> StrapiAPI
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

## Componentes principales
- Perímetro Nginx: cabeceras de seguridad, rate limiting y bloqueo de rutas sensibles.
- Sesión de operador: cookie `formacion_op_session`, roles superadmin/revisor/operador y roles editoriales derivados.
- Sesión de estudiante: cookies de portal, magic link y SSO firmado con HMAC.
- ACL de descargas: matrícula activa/completada o recurso público; integración con AccessGrant.
- ACL de evidencias: propietario, revisor con alcance por marca o programa, y superadministrador.
- Almacenamiento privado: sanitización, ruta segura, MIME controlado y sin URLs públicas directas.
- Firma HMAC: canonical request, skew temporal, SSO payload y sanitización de redirección.
- Políticas de secretos: variables de entorno, rotación y uso exclusivo en memoria.
- Logging seguro: evitar credenciales, registrar eventos de acceso y errores mínimos.
- Cumplimiento de privacidad: datos mínimos, expiración de sesiones y tokens, y revocación inmediata.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Vista general de la arquitectura
El flujo de seguridad comienza en Nginx, continúa en el BFF y termina en Strapi y el almacenamiento privado. Las rutas administrativas de Strapi están bloqueadas desde el perímetro. Las descargas y evidencias pasan por ACL antes de leer archivos privados. Las integraciones externas usan HMAC con skew temporal y anti-replay.

```mermaid
sequenceDiagram
participant C as "Cliente"
participant N as "Nginx"
participant A as "BFF Astro"
participant R as "Redis"
participant S as "Strapi API"
participant F as "Almacenamiento privado"
C->>N : "GET /api/descargas/[id]/[index]"
N->>A : "Proxy con cabeceras y rate limit"
A->>R : "Leer sesión de operador/estudiante"
A->>S : "Consultar lección, programa, matrícula, concesiones"
A->>A : "Evaluar ACL de descarga"
A->>F : "Leer archivo privado con ruta segura"
A-->>C : "Respuesta privada con Cache-Control y X-Content-Type-Options"
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [descargas-bloque.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Análisis detallado por componente

### Perímetro Nginx: cabeceras, rate limiting y bloqueo administrativo
Nginx aplica cabeceras de seguridad globales, limita solicitudes generales y de magic link, y bloquea rutas administrativas de Strapi y directorios privados. Esto evita exposición directa de `/uploads/privado`, `/private-files` y `/app/private-files`, además de impedir acceso a `users-permissions` y `content-type-builder`.

```mermaid
flowchart TD
Inicio["Entrada HTTP"] --> Cabeceras["Incluir security-headers.conf"]
Cabeceras --> BloqueoAdmin{"¿Ruta administrativa de Strapi?"}
BloqueoAdmin --> |Sí| Denegado["403 prohibido"]
BloqueoAdmin --> |No| Privado{"¿Ruta privada o uploads/privado?"}
Privado --> |Sí| Denegado
Privado --> |No| RateGeneral{"Rate limit general"}
RateGeneral --> ProxyAstro["Proxy al BFF Astro"]
RateGeneral --> Magic{"¿/api/auth/magic-request?"}
Magic --> |Sí| RateMagic["Rate limit auth_magic"]
RateMagic --> ProxyAstro
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

### Sesión de operador: cookie formacion_op_session, roles editoriales y revisión de evidencias
La sesión de operador se valida contra operadores configurados por entorno, soporta bcrypt y plain text como respaldo, y emite una cookie HttpOnly con nombre configurable. Los roles editoriales se derivan de `kh-governance-core` y permiten alcance por marca y programa. La revisión de evidencias requiere permiso explícito.

```mermaid
classDiagram
class Operador {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class AuthLib {
+verifyOperatorCredentials(user, pass) OperatorSession
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+validateAdminSession(token) boolean
+destroyAdminSession(token) void
+adminSessionCookie(token) string
+clearAdminCookie() string
}
Operador <.. AuthLib : "crea y valida"
```

**Fuentes del diagrama**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [operacion-login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)

### Sesión de estudiante: magic link, SSO HMAC y sanitización de redirección
La sesión de estudiante se crea tras consumir un magic link o un SSO firmado. El magic link tiene TTL corto y límite por correo. El SSO verifica firma HMAC, skew temporal, nonce anti-replay y claims mínimos. La redirección se sanitiza para evitar open redirect.

```mermaid
sequenceDiagram
participant U as "Usuario"
participant M as "POST /api/auth/magic-request"
participant P as "portal-auth"
participant E as "Correo"
participant L as "GET /auth/magic"
participant S as "SSO externo"
U->>M : "email, redirectTo"
M->>P : "Crear token mágico"
P->>E : "Enviar enlace"
U->>L : "Abrir enlace"
L->>P : "Consumir token"
P-->>U : "Cookie formacion_session"
S->>P : "encodedPayload + signature"
P->>P : "verifySsoPayload"
P-->>S : "Sesión estudiante + posible opSessionToken"
```

**Fuentes del diagrama**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [ir-portal.ts:1-57](file://src/pages/api/auth/ir-portal.ts#L1-L57)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

### ACL de descargas: matrícula, AccessGrant y recursos públicos
La ACL de descargas permite acceso cuando no requiere matrícula o cuando la matrícula está activa o completada. En flujos migrados, AccessGrant prevalece sobre matrícula legacy y revoca acceso inmediatamente si el grant está expirado o suspendido.

```mermaid
flowchart TD
Entrada["GET /api/descargas/[id]/[index]"] --> Parametros{"Parámetros válidos?"}
Parametros --> |No| Error400["400 parámetros inválidos"]
Parametros --> |Sí| Sesiones["Obtener sesiones operador/estudiante"]
Sesiones --> Recurso{"Recurso con activo_key?"}
Recurso --> |Sí| Grants["Consultar concesiones-acceso"]
Grants --> Eval["evaluateAssetDownloadAccess"]
Eval --> |Denegado| AccesoDenegado["403 acceso denegado"]
Eval --> |Permitido| Archivo["readPrivateFileSafe"]
Archivo --> Integridad{"SHA256 coincide?"}
Integridad --> |No| Error500["500 error de integridad"]
Integridad --> |Sí| Respuesta["200 descarga privada"]
Recurso --> |No| Matrícula{"requiere_matricula?"}
Matrícula --> |No| Respuesta
Matrícula --> |Sí| Estado{"Matrícula activa/completada?"}
Estado --> |No| AccesoDenegado
Estado --> |Sí| Respuesta
```

**Fuentes del diagrama**
- [descargas-bloque.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [descargas-bloque.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### ACL de evidencias: propietario, revisor con alcance y superadministrador
La ACL de evidencias exige autenticación. El propietario puede acceder por coincidencia de documento o subject key. Un operador solo accede si tiene permiso de revisión y cumple alcance por marca o programa; el superadministrador siempre puede revisar.

```mermaid
flowchart TD
Inicio["GET /api/evidencias/[entregaId]/archivo"] --> Autenticado{"¿Portal u operador?"}
Autenticado --> |No| NoAutenticado["401 no autenticado"]
Autenticado --> |Sí| Entrega{"Entrega encontrada?"}
Entrega --> |No| NoEncontrado["404 no encontrado"]
Entrega --> |Sí| Propietario{"¿Propietario?"}
Propietario --> |Sí| Permitido["200 permitido"]
Propietario --> |No| Revisor{"¿Operador con canReviewEvidencias?"}
Revisor --> |No| SinPermiso["403 sin permiso"]
Revisor --> |Sí| Alcance{"¿Marca o programa coincide?"}
Alcance --> |No| FueraAlcance["403 fuera de alcance"]
Alcance --> |Sí| Permitido
```

**Fuentes del diagrama**
- [evidencias-archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

**Fuentes de sección**
- [evidencias-archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Almacenamiento privado: sanitización, ruta segura y MIME controlado
Los archivos privados viven bajo `strapi/private-files` y nunca se exponen directamente. La lectura valida segmentos, excluye absolutas, enlaces simbólicos y path traversal. El nombre de archivo se sanitiza y el MIME se detecta por extensión. La escritura calcula SHA256 y aplica permisos restrictivos.

```mermaid
flowchart TD
Entrada["Ruta relativa"] --> Sanitizar["sanitizeSegment/sanitizeFilename"]
Sanitizar --> Resolver["resolvePrivateFilePath"]
Resolver --> Validar{"Ruta válida?"}
Validar --> |No| Rechazo["403 ruta inválida"]
Validar --> |Sí| Stat["lstat y realpath"]
Stat --> Link{"¿Enlace simbólico o fuera de base?"}
Link --> |Sí| Rechazo
Link --> |No| Leer["readFile"]
Leer --> MIME["detectMimeType"]
MIME --> Salida["Buffer, filename, sizeBytes"]
```

**Fuentes del diagrama**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [ADR-003.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)

### Firma HMAC: canonical request, SSO payload y anti-replay
HMAC firma mensajes canónicos con timestamp, método, ruta y cuerpo. La verificación aplica skew temporal y comparación segura. El SSO payload usa base64url, expira rápidamente, valida claims mínimos y previene replay con nonce en Redis. La redirección se sanitiza para evitar open redirect.

```mermaid
flowchart TD
Request["Canonical request"] --> Build["buildCanonicalMessage"]
Build --> Sign["signCanonicalRequest"]
Sign --> Header["timestamp + signature"]
Header --> Verify["verifyCanonicalRequest"]
Verify --> Skew{"Dentro de skew?"}
Skew --> |No| Expirado["timestamp_expired"]
Skew --> |Sí| Compare{"timingSafeEqual?"}
Compare --> |No| Mismatch["signature_mismatch"]
Compare --> |Sí| Ok["ok"]
SSO["SSO payload"] --> Encode["base64url(payload)"]
Encode --> Sig["HMAC signature"]
Sig --> VerifySSO["verifySsoPayload"]
VerifySSO --> Claims{"Claims válidos?"}
Claims --> |No| Invalido["invalid_claims"]
Claims --> |Sí| Session["Crear sesión estudiante"]
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

### Tokens granulares y scopes editoriales
Los scopes editoriales provienen de roles editoriales normalizados y aplican alcance por marca y programa. Los tokens de sesión son cortos y almacenados en Redis con TTL. Los tokens mágicos tienen TTL más corto y se consumen una sola vez. Los tokens SSO incluyen expiración breve y nonce anti-replay.

- Sesión de operador: TTL 24 horas, cookie HttpOnly, SameSite=Lax.
- Sesión de estudiante: TTL 7 días, cookie HttpOnly, SameSite=Lax.
- Magic link: TTL 15 minutos, consumo único.
- SSO: expiración corta, nonce con TTL 2 minutos, anti-replay en Redis.

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Políticas de secretos, rotación de claves, logging seguro y cumplimiento de privacidad
- Secretos: usar variables de entorno para claves HMAC, tokens de Strapi, nombres de cookies y secretos SSO. Nunca codificar valores en código.
- Rotación: cambiar secretos SSO y ADMIN_PASS_HASH mediante despliegue; invalidar sesiones existentes al rotar claves activas.
- Logging: registrar eventos de acceso y errores sin incluir contraseñas, firmas ni payloads completos. Usar niveles adecuados y centralizar logs.
- Privacidad: minimizar datos en sesiones, aplicar TTL, permitir logout y destruir sesiones en Redis. Evitar exponer IDs internos en respuestas.

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Análisis de dependencias
Las dependencias críticas son:
- Nginx depende de snippets de cabeceras y zonas de rate limit.
- El BFF depende de Redis para sesiones y límites.
- Las descargas dependen de Strapi para metadatos y de private-storage para lectura segura.
- Las evidencias dependen de Strapi para entrega y matricula, y de evidencias-acl para autorización.
- El SSO depende de hmac para firma y de portal-auth para upsert estudiante y crear sesión.

```mermaid
graph LR
Nginx["Nginx"] --> Astro["BFF Astro"]
Astro --> Redis["Redis"]
Astro --> Strapi["Strapi API"]
Astro --> Private["private-storage"]
Descargas["descargas endpoint"] --> DownloadsACL["downloads-acl"]
Descargas --> Private
Evidencias["evidencias endpoint"] --> EvidenciasACL["evidencias-acl"]
Evidencias --> Private
SSO["portal-auth"] --> HMAC["hmac"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Consideraciones de rendimiento
- Rate limiting: mantener zonas separadas para autenticación y tráfico general. Ajustar burst según carga observada.
- Redis: asegurar disponibilidad; si Redis falla, las sesiones y límites deben degradarse de forma segura.
- Lectura de archivos: usar `realpath` y `lstat` para evitar operaciones costosas en rutas maliciosas.
- HMAC: usar `timingSafeEqual` para evitar fugas temporales; mantener skew razonable.
- Caché: marcar descargas privadas como `private, no-store` y evitar caché compartido.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas
Problemas comunes y acciones:
- 401 en evidencias: verificar cookie de portal u operador y que la entrega exista.
- 403 en descargas: validar matrícula, AccessGrant y que el activo exista.
- 403 en ruta privada: revisar sanitización y que la ruta no contenga caracteres peligrosos.
- SSO rechazado: verificar secreto por fuente, timestamp dentro de skew y firma válida.
- Magic link expirado: regenerar enlace; verificar límite por correo en Redis.
- Logout no cierra sesión: limpiar cookie y borrar clave en Redis.

**Fuentes de sección**
- [evidencias-archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [descargas-bloque.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

## Conclusión
El sistema aplica seguridad en múltiples capas: Nginx filtra y protege el perímetro, el BFF gestiona sesiones y autorizaciones, HMAC asegura integraciones y el almacenamiento privado garantiza que los activos críticos nunca sean públicos. Las ACL de descargas y evidencias combinan matrícula, AccessGrant, identidad del propietario y alcance editorial. Con secretos gestionados por entorno, rotación planificada, logging seguro y políticas de privacidad claras, el sistema reduce riesgos de exfiltración y facilita auditoría y respuesta ante incidentes.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Procedimientos de incidente
- Revocar acceso inmediato: invalidar concesiones y destruir sesiones en Redis.
- Rotar secretos SSO: actualizar variables de entorno y forzar reautenticación.
- Investigar intentos de path traversal: revisar logs de `resolvePrivateFilePath` y bloquear IPs si es necesario.
- Auditoría de acceso: correlacionar eventos de login, magic link, SSO y descargas con sesiones en Redis.

[Esta sección describe procedimientos generales y no analiza archivos específicos]