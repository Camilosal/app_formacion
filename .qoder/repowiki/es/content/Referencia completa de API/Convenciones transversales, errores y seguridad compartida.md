# Convenciones transversales, errores y seguridad compartida

<cite>
**Archivos referenciados en este documento**
- [hmac.mjs](file://src/lib/hmac.mjs)
- [auth.ts](file://src/lib/auth.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [nginx.conf](file://nginx.conf)
- [security-headers.conf](file://nginx/security-headers.conf)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [iwagranja-commitment.ts](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [logout.ts](file://src/pages/api/auth/logout.ts)
- [health.ts](file://src/pages/api/health.ts)
- [hmac.test.mjs](file://tests/hmac.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción
Este documento describe las convenciones transversales que aplican a todas las APIs del BFF Astro: formato `application/json; charset=utf-8`, estructura `{ ok, error, code }`, codificación UTF-8, serialización segura de streams binarios y PDFs, cabeceras de caché y seguridad, autenticación por cookie para estudiantes y operadores, resolución de identidad, firma HMAC canónica entre servicios, códigos HTTP y códigos `code`, guía de debugging, límites recomendados y monitorización. El sistema se compone de dos entornos independientes: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. No deben documentarse como una única aplicación.

## Estructura del proyecto
El BFF expone rutas bajo `src/pages/api/*`. Las integraciones externas usan `src/pages/api/integrations/*`. La lógica compartida reside en `src/lib/*`. Los archivos privados no son públicos; solo se exponen mediante endpoints con ACL.

```mermaid
graph TB
Cliente["Cliente o servicio externo"] --> Nginx["Nginx<br/>cabeceras de seguridad y rate limiting"]
Nginx --> Astro["BFF Astro SSR<br/>rutas /api/*"]
Astro --> Strapi["Strapi 5 + PostgreSQL"]
Astro --> Redis["Redis<br/>sesiones de operador"]
Astro --> FS["Almacenamiento privado<br/>strapi/private-files"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

## Componentes principales
- Firma HMAC canónica: construcción del mensaje canónico, cálculo de firma SHA-256 y verificación con ventana temporal ±300 s.
- Autenticación de operador: cookie `formacion_op_session`, roles editoriales derivados, sesiones en Redis.
- Autenticación de estudiante: sesión portal gestionada por cookies, resolución de identidad por `subjectKey`, `estudianteDocumentId` y `email`.
- ACL de evidencias y recursos: restricción por propietario, operador con alcance y estado de matrícula.
- Descargas seguras: validación de concesiones, verificación SHA-256, tipos MIME seguros y cabeceras anti-sniffing.
- Integraciones firmadas: endpoints `/api/integrations/*` que verifican `x-formacion-timestamp` y `x-formacion-signature`.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)

## Vista general de la arquitectura
Las respuestas JSON siguen el patrón `{ ok, error, code }`. Las respuestas exitosas devuelven `ok: true`; los errores incluyen un código legible y un mensaje breve. Las cabeceras de caché evitan almacenamiento compartido cuando hay datos sensibles. Las cabeceras de seguridad provienen de nginx y se refuerzan en puntos críticos.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant Strapi as "Strapi"
participant Redis as "Redis"
Cliente->>Nginx : "Solicitud API"
Nginx->>Astro : "Proxy con cabeceras de seguridad"
Astro->>Astro : "Validar sesión y firma HMAC"
Astro->>Strapi : "Consultar datos"
Strapi-->>Astro : "Respuesta JSON"
Astro->>Redis : "Leer/escribir sesión (operador)"
Astro-->>Nginx : "JSON { ok, error, code }"
Nginx-->>Cliente : "Respuesta con cabeceras"
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

## Análisis detallado de componentes

### Formato de respuesta y codificación UTF-8
- Todas las respuestas JSON deben usar `Content-Type: application/json; charset=utf-8`.
- El cuerpo debe ser texto UTF-8 válido.
- La estructura mínima es `{ ok, error?, code? }`.
- Las respuestas exitosas usan `ok: true`; las fallidas usan `ok: false` con `error` y `code`.

Ejemplos reales de respuestas:
- Respuesta exitosa: `{ ok: true, entregasPares: [] }` desde peer-review.
- Error de autenticación: `{ ok: false, error: 'Autenticación requerida', code: 'auth_required' }` con estado 401.
- Error de clave inválida: `{ ok: false, error: 'assetKey inválido', code: 'invalid_asset_key' }` con estado 400.
- Error de integridad: `{ ok: false, error: 'Fallo de verificación de integridad del archivo.', code: 'integrity_mismatch' }` con estado 500.

**Fuentes de sección**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

### Cabeceras de caché y seguridad
- Nginx añade cabeceras X-Frame-Options, X-Content-Type-Options, X-XSS-Protection, Referrer-Policy, Permissions-Policy y HSTS.
- CSP restringe orígenes y acciones permitidas.
- Rutas sensibles reciben `Cache-Control: no-store` o `private, no-store`.
- Health endpoint siempre usa `no-store`.

```mermaid
flowchart TD
Inicio["Entrada por Nginx"] --> Seguridad["Añadir cabeceras de seguridad"]
Seguridad --> Cache{"¿Ruta sensible?"}
Cache --> |Sí| NoStore["Setear Cache-Control: no-store"]
Cache --> |No| Proximo["Continuar al BFF"]
NoStore --> Proximo
Proximo --> Fin["Respuesta al cliente"]
```

**Fuentes del diagrama**
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

**Fuentes de sección**
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### Autenticación por cookie: estudiantes y operadores
- Operadores: cookie `formacion_op_session`, rol base superadmin/revisor/operador, roles editoriales derivados, marcas y programas con alcance. Sesión almacenada en Redis con TTL de 24 horas.
- Estudiantes: sesión portal gestionada por cookie; la identidad se resuelve por `subjectKey`, `estudianteDocumentId` y `email`.

```mermaid
classDiagram
class OperatorSession {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class PortalSession {
+string subjectKey
+string estudianteDocumentId
+string email
+string nombre
}
class AuthModule {
+verifyOperatorCredentials(user, pass)
+createAdminSession()
+getAdminSession(token)
+adminSessionCookie(token)
+clearAdminCookie()
}
OperatorSession <.. AuthModule : "creada por"
PortalSession <.. AuthModule : "resuelta por"
```

**Fuentes del diagrama**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

### Resolución de identidad
La identidad se resuelve priorizando `subjectKey`, luego `documentId` y finalmente `id`. Para descargas y revisiones pares, se usa `resolveSubjectKey` para normalizar el identificador del estudiante.

```mermaid
flowchart TD
Entrada["Datos de estudiante"] --> Explicito{"¿subject_key presente?"}
Explicito --> |Sí| UsarSubject["Usar subject_key sanitizado"]
Explicito --> |No| DocId{"¿documentId presente?"}
DocId --> |Sí| UsarDocId["Usar est_<documentId>"]
DocId --> |No| Id{"¿id presente?"}
Id --> |Sí| UsarId["Usar est_id_<id>"]
Id --> |No| Anon["Usar est_anon"]
```

**Fuentes del diagrama**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)

### Firma HMAC canónica entre servicios
- Mensaje canónico: `timestamp.METHOD.pathAndQuery.sha256(rawBody)`.
- Ventana temporal: ±300 segundos por defecto.
- Cabeceras requeridas: `x-formacion-timestamp` y `x-formacion-signature`.
- Verificación constante-time con `timingSafeEqual`.

```mermaid
sequenceDiagram
participant Emisor as "Servicio emisor"
participant Receptor as "BFF Astro"
participant HMAC as "Módulo HMAC"
Emisor->>Emisor : "Calcular sha256(rawBody)"
Emisor->>Emisor : "Construir mensaje canónico"
Emisor->>Receptor : "POST con timestamp y signature"
Receptor->>HMAC : "verifyCanonicalRequest(...)"
HMAC-->>Receptor : "{ ok : true | ok : false, reason }"
Receptor-->>Emisor : "JSON { ok, error, code }"
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Serialización de streams binarios y PDFs
- Las descargas de activos privados se sirven como `Uint8Array` con tipo MIME detectado o declarado.
- Se calcula SHA-256 del buffer y se compara con el valor esperado; si no coincide, se devuelve error de integridad.
- Se añaden `X-Content-Type-Options: nosniff` y `Cache-Control: private, no-store`.
- Los PDFs y otros binarios no tienen URL pública directa; solo se acceden vía endpoint con ACL.

```mermaid
flowchart TD
Solicitud["GET /api/assets/:assetKey"] --> ValidarClave["Validar assetKey"]
ValidarClave --> BuscarActivo["Buscar activo en Strapi"]
BuscarActivo --> EvaluarAcceso{"¿Acceso permitido?"}
EvaluarAcceso --> |No| ErrorAcceso["Devolver { ok:false, error, code }"]
EvaluarAcceso --> |Sí| LeerArchivo["Leer archivo privado"]
LeerArchivo --> CalcularHash["Calcular SHA-256"]
CalcularHash --> CompararHash{"¿Coincide?"}
CompararHash --> |No| ErrorIntegridad["Devolver integrity_mismatch"]
CompararHash --> |Sí| ServirBinario["Devolver stream con MIME y cabeceras seguras"]
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Guía de códigos HTTP y códigos `code`
- 200: Éxito. Ejemplo: `{ ok: true, entregasPares: [] }`.
- 400: Solicitud inválida. Ejemplo: `{ ok: false, error: 'JSON inválido', code: '...' }`.
- 401: No autorizado. Ejemplo: `{ ok: false, error: 'Autenticación requerida', code: 'auth_required' }`.
- 403: Acceso denegado. Ejemplo: `{ ok: false, error: '...', code: 'operator_out_of_scope' }`.
- 404: No encontrado. Ejemplo: `{ ok: false, error: 'Activo no encontrado', code: 'asset_not_found' }`.
- 500: Error interno. Ejemplo: `{ ok: false, error: 'Error interno preparando la descarga.', code: 'internal_error' }`.
- 503: Servicio no disponible. Ejemplo: health con `ok: false` y `service: 'app_formacion'`.

**Fuentes de sección**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

### Límites recomendados y monitorización
- Nginx aplica `limit_req_zone` con zonas generales y específicas para magic link.
- Se recomienda añadir métricas de latencia, tasa de errores y conteo de firmas rechazadas.
- Logs estructurados con campos `ok`, `error`, `code`, `status`, `subjectKey`, `email` y `timestamp`.
- Monitorear salud con `/api/health` y alertar cuando `strapi` o `redis` fallen.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

## Análisis de dependencias
Los módulos de dominio comparten utilidades de criptografía, almacenamiento privado y acceso a Strapi. Las rutas de integración dependen de `verifyCanonicalRequest`. Las rutas de aula dependen de `resolveSubjectKey` y `portal-auth`.

```mermaid
graph LR
HMAC["hmac.mjs"] --> IWAG["iwagranja-commitment.ts"]
HMAC --> BIB["mi-biblioteca.ts"]
ACL["evidencias-acl.mjs"] --> PEER["peer-review.ts"]
AUTH["auth.ts"] --> PEER
DOWNLOAD["download.ts"] --> STRAPI["strapiFetch"]
PEER --> STRAPI
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Consideraciones de rendimiento
- Evitar caché en respuestas con datos personales usando `private, no-store`.
- Usar `Promise.all` para consultas paralelas a Strapi y Redis.
- Limitar tamaño de cuerpo en Nginx según ruta.
- Detectar MIME antes de servir binarios y calcular SHA-256 solo cuando sea necesario.

[Esta sección ofrece orientación general sin analizar archivos específicos]

## Guía de solución de problemas
- Errores de firma: verificar `x-formacion-timestamp`, `x-formacion-signature`, método, pathAndQuery y rawBody exacto.
- Errores de identidad: confirmar que `subjectKey` o `email` están presentes y bien formateados.
- Errores de descarga: revisar SHA-256 esperado vs real, permisos de archivo privado y estado de concesión.
- Errores de sesión: validar cookie `formacion_op_session` o cookie de portal, TTL de Redis y limpieza al hacer logout.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

## Conclusión
Las APIs del BFF Astro comparten un contrato claro: JSON UTF-8 con `{ ok, error, code }`, cabeceras de seguridad y caché consistentes, autenticación separada por cookie, resolución de identidad robusta y firma HMAC canónica con ventana temporal. Las descargas privadas requieren ACL y verificación de integridad. La monitorización y los logs estructurados facilitan el diagnóstico. Los secretos se gestionan por variables de entorno y nunca deben reproducirse en esta documentación.

## Apéndices
- Variables de entorno relevantes: `FORMACION_RESERVAS_HMAC_SECRET`, `IWAGRANJA_PROJECT_HMAC_SECRET`, `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64`, `ADMIN_USER`, `ADMIN_PASS_HASH`.
- Pruebas unitarias: `npm test` ejecuta los tests nativos de Node.
- Gates de salida: scripts `scripts/verify-khNN-staging.mjs` validan evidencia contra staging.

[Esta sección resume información operativa sin analizar archivos específicos]