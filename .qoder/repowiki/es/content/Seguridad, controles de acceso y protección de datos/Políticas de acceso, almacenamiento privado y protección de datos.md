# Políticas de acceso, almacenamiento privado y protección de datos

<cite>
**Archivos referenciados en este documento**
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [tests/downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [tests/evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [tests/private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con protección de datos](#estructura-del-proyecto-relacionada-con-protección-de-datos)
3. [Componentes centrales de políticas de acceso](#componentes-centrales-de-políticas-de-acceso)
4. [Vista general de la arquitectura de autorización](#vista-general-de-la-arquitectura-de-autorización)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias entre capas de seguridad](#análisis-de-dependencias-entre-capas-de-seguridad)
7. [Consideraciones de rendimiento y escalabilidad](#consideraciones-de-rendimiento-y-escalabilidad)
8. [Guía de resolución de incidentes y problemas comunes](#guía-de-resolución-de-incidentes-y-problemas-comunes)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe las políticas de acceso, el almacenamiento privado y las medidas de protección de datos aplicadas a los activos descargables y evidencias estudiantiles del sistema de formación. El objetivo es que tanto lectores técnicos como no técnicos comprendan:

- Por qué `strapi/private-files/` contiene evidencias y activos privados fuera de `strapi/public/uploads/`.
- Que no existen URLs públicas directas a ese contenido.
- Que su acceso depende exclusivamente de endpoints del BFF Astro bajo control de sesión, matrícula, titularidad, rol, marca, programa y versión.
- Cómo se resuelve la identidad del estudiante mediante `subject_key`.
- Cómo se aplica la política de matrícula activa o completada.
- Cómo se evalúa la autorización de operadores por rol, marca y programa.
- Qué hace cada archivo de política y capa de aplicación.
- Qué respuestas se emiten cuando una operación está permitida o denegada.
- Qué auditoría, retención, minimización, consentimiento y cumplimiento de privacidad deben acompañar al código.

El sistema opera con dos entornos separados: un BFF Astro 7 en SSR detrás de nginx y un Strapi 5 sobre PostgreSQL. Los archivos privados viven en el sistema de archivos del contenedor, pero solo son accesibles mediante rutas del BFF que validan identidad y permisos antes de leer el archivo.

## Estructura del proyecto relacionada con protección de datos

La protección de datos se apoya en tres capas:

| Capa | Responsabilidad principal | Archivos clave |
|---|---|---|
| Política de dominio | Define reglas sin depender directamente de HTTP | `src/lib/downloads-acl.mjs`, `src/lib/evidencias-acl.mjs` |
| Almacenamiento privado | Resuelve rutas seguras, calcula MIME, SHA-256 y bloquea path traversal | `src/lib/private-storage.mjs` |
| Aplicación y autenticación | Aplica políticas sobre sesiones de estudiante u operador | `src/lib/portal-auth.ts`, `src/lib/operacion-recursos-auth.ts` |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> BFF["BFF Astro<br/>endpoints protegidos"]
BFF --> PortalAuth["Portal Auth<br/>sesión de estudiante"]
BFF --> OperacionAuth["Operación Auth<br/>sesión de operador"]
BFF --> PolicyDownloads["Política de descarga<br/>downloads-acl.mjs"]
BFF --> PolicyEvidencias["Política de evidencia<br/>evidencias-acl.mjs"]
PolicyEvidencias --> Storage["Almacenamiento privado<br/>private-storage.mjs"]
PolicyDownloads --> Storage
Storage --> FS["Sistema de archivos<br/>strapi/private-files"]
PortalAuth --> Redis["Redis<br/>tokens de sesión"]
OperacionAuth --> AdminSession["Sesión de administrador"]
```

**Fuentes del diagrama**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

Las decisiones arquitectónicas documentadas en los ADR establecen que:

- Los activos descargables privados deben almacenarse exclusivamente bajo `/app/private-files`.
- `strapi/public/uploads` debe reservarse para activos públicos.
- Las descargas deben servir únicamente por el BFF con validación de sesión, concesión o matrícula según corresponda.
- Las evidencias estudiantiles deben protegerse por titularidad o permiso explícito de revisión.
- No debe existir exposición directa de `/app/private-files` por HTTP.

**Fuentes de sección**
- [docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)
- [docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:1-51](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L1-L51)

## Componentes centrales de políticas de acceso

### Política de descargas

`canAccessResource` implementa una regla simple pero estricta: si un recurso requiere matrícula, solo se autoriza cuando el estado de matrícula es `activa` o `completada`. Cuando `requiereMatricula` es falso, el recurso puede considerarse público desde el punto de vista de esta función.

Esta función es el filtro mínimo para recursos descargables. No valida sesión ni token; esa responsabilidad corresponde a la capa de aplicación que lo invoca.

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### Política de evidencias

`resolveSubjectKey` construye un identificador seguro del estudiante. Prioriza `subject_key`, luego `documentId`, luego `id`, y devuelve un valor anónimo cuando no hay datos válidos. Todos los segmentos se sanitizan para evitar caracteres peligrosos.

`canAccessEvidencia` aplica la política completa:

1. Rechaza entregas inválidas con `404 not_found`.
2. Rechaza solicitudes sin sesión de portal ni de operador con `401 unauthenticated`.
3. Permite al estudiante titular cuando coincide `documentId` o `subject_key`.
4. Para operadores, exige `canReviewEvidencias`.
5. `superadmin` tiene acceso directo.
6. Otros operadores requieren coincidencia por marca o programa.
7. Deniega con `403` cuando no hay titularidad ni alcance.

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### Almacenamiento privado

`private-storage.mjs` es la capa de infraestructura de archivos seguros. Sus responsabilidades incluyen:

- Detectar MIME por extensión.
- Sanitizar segmentos y nombres de archivo.
- Resolver rutas relativas dentro de `DEFAULT_PRIVATE_DIR`.
- Bloquear path traversal, rutas absolutas, symlinks y archivos fuera del directorio base.
- Leer archivos de forma segura.
- Escribir archivos con nombre único UUID, hash SHA-256 y permisos restringidos.
- Organizar recursos por `recursos/<recursoSlug>/<semver>`.
- Organizar evidencias por `evidencias/<subjectKey>/<entregaId>`.

**Fuentes de sección**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

### Autenticación de portal

`portal-auth.ts` gestiona sesiones de estudiante. Incluye:

- Creación, lectura y destrucción de sesiones en Redis.
- Cookies con `HttpOnly`, `SameSite=Lax` y duración configurable.
- Magic link con expiración corta.
- SSO firmado con HMAC y anti-replay mediante nonce.
- Resolución de identidad única mediante `upsertEstudiante`.
- Autoconcesión controlada desde IwaGranja.
- Generación opcional de sesión de operador para aliados autorizados.

**Fuentes de sección**
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

### Autorización de operaciones

`operacion-recursos-auth.ts` protege endpoints operativos:

- `requireOperator` valida la sesión de administrador.
- `assertOperatorBrandScope` verifica que el operador tenga alcance sobre la marca del recurso.
- `assertOperatorCapability` verifica capacidades editoriales específicas.

**Fuentes de sección**
- [src/lib/operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

## Vista general de la arquitectura de autorización

```mermaid
flowchart TD
Inicio["Solicitud entrante"] --> Tipo{"¿Es descarga o evidencia?"}
Tipo --> |Descarga| Descarga["Evaluar downloads-acl.mjs"]
Tipo --> |Evidencia| Evidencia["Evaluar evidencias-acl.mjs"]
Descarga --> Matricula{"Matrícula activa o completada?"}
Matricula --> |Sí| Servir["Servir archivo privado"]
Matricula --> |No| Denegar["403 o 401 según contexto"]
Evidencia --> Titular{"¿Titular por subject_key o documentId?"}
Titular --> |Sí| Servir
Titular --> |No| Operador{"¿Operador autorizado?"}
Operador --> |Superadmin| Servir
Operador --> |Marca o programa coincide| Servir
Operador --> |Sin permiso| Denegar
Servir --> Auditoria["Registrar acceso permitido"]
Denegar --> AuditoriaDenegada["Registrar intento denegado"]
```

[Este diagrama muestra un flujo conceptual de autorización y no mapea líneas exactas de un solo archivo, por lo que no incluye fuentes de diagrama.]

## Análisis detallado por componente

### Política de descargas: `src/lib/downloads-acl.mjs`

La función acepta un objeto con `requiereMatricula` y `matriculaEstado`. Si no requiere matrícula, permite el acceso. Si requiere matrícula, solo permite `activa` o `completada`.

Las pruebas verifican que estados como `pendiente_pago`, `revocada` y `expirada` sean rechazados. Esto refuerza que la política no depende de valores arbitrarios del cliente.

```mermaid
flowchart TD
Entrada["Entrada con requiereMatricula y matriculaEstado"] --> Check{"requiereMatricula es falso?"}
Check --> |Sí| Permitir["Permitir acceso"]
Check --> |No| Estado{"matriculaEstado es activa o completada?"}
Estado --> |Sí| Permitir
Estado --> |No| Denegar["Denegar acceso"]
```

**Fuentes del diagrama**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [tests/downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### Política de evidencias: `src/lib/evidencias-acl.mjs`

#### Resolución de `subject_key`

`resolveSubjectKey` sigue este orden:

1. Si `estudiante.subject_key` es un string limpio, úsalo.
2. Si `documentId` existe, usa `est_<documentId>`.
3. Si `id` existe, usa `est_id_<id>`.
4. En cualquier otro caso, usa `est_anon`.

Todos los valores se sanitizan con `sanitizeSegment`, evitando inyección de ruta o identificadores inseguros.

#### Evaluación de acceso

```mermaid
flowchart TD
Entrega["Entrega recibida"] --> Validar{"¿Entrega válida?"}
Validar --> |No| NotFound["404 not_found"]
Validar --> |Sí| Sesiones{"¿PortalSession u OperatorSession?"}
Sesiones --> |Ninguna| Unauth["401 unauthenticated"]
Sesiones --> |PortalSession| Titularidad{"¿Coincide documentId o subject_key?"}
Titularidad --> |Sí| Owner["200 actor owner"]
Titularidad --> |No| Operador{"¿OperatorSession?"}
Operador --> |No| NotOwner["403 not_owner"]
Operador --> |Sí| Revisión{"¿canReviewEvidencias?"}
Revisión --> |No| Forbidden["403 operator_without_review_permission"]
Revisión --> |Sí| Rol{"¿role superadmin?"}
Rol --> |Sí| SuperAdmin["200 superadmin_reviewer"]
Rol --> |No| Alcance{"¿marca o programa coincide?"}
Alcance --> |Sí| Scoped["200 scoped_reviewer"]
Alcance --> |No| OutOfScope["403 operator_out_of_scope"]
```

**Fuentes del diagrama**
- [src/lib/evidencias-acl.mjs:3-77](file://src/lib/evidencias-acl.mjs#L3-L77)

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### Almacenamiento privado: `src/lib/private-storage.mjs`

#### Modelo de directorios

| Tipo | Patrón de ruta privada | Propósito |
|---|---|---|
| Recursos | `recursos/<recursoSlug>/<semver>/<uuid>-<archivo>` | Activos descargables protegidos por concesión o matrícula |
| Evidencias | `evidencias/<subjectKey>/<entregaId>/<uuid>-<archivo>` | Entregas privadas de estudiantes |
| Público | `strapi/public/uploads` | Portadas y activos públicos |

#### Seguridad de lectura

`readPrivateFileSafe` realiza varias verificaciones:

- Rechaza rutas vacías, nulas, con NUL, con barra invertida, absolutas o con `..`.
- Verifica que el destino pertenezca al directorio base.
- Rechaza symlinks.
- Verifica que el archivo real siga dentro del directorio base.
- Devuelve `404` cuando el archivo no existe.
- Calcula MIME, tamaño y nombre seguro.

#### Seguridad de escritura

`writePrivateBinary`:

- Usa `crypto.randomUUID()` para evitar colisiones.
- Calcula SHA-256 del buffer.
- Crea directorios con modo `0o750`.
- Escribe el archivo con modo `0o640`.

```mermaid
flowchart TD
Entrada["Ruta relativa solicitada"] --> Limpieza["Sanitizar segmento y nombre"]
Limpieza --> Base["Resolver baseDir"]
Base --> 安全检查{"¿Ruta absoluta, .., NUL o backslash?"}
安全检查 --> |Sí| Rechazar["403 Ruta inválida"]
安全检查 --> |No| Target["Calcular targetPath"]
Target --> Dentro{"¿Dentro de baseDir?"}
Dentro --> |No| Rechazar
Dentro --> |Sí| Stat["Verificar lstat"]
Stat --> Existe{"¿Archivo regular?"}
Existe --> |No| Rechazar
Existe --> |Sí| Real["Verificar realpath"]
Real --> Escapa{"¿Fuera del directorio real?"}
Escapa --> |Sí| Rechazar
Escapa --> |No| Leer["Leer buffer"]
Leer --> Respuesta["200 con buffer, filename, mimeType, sizeBytes"]
```

**Fuentes del diagrama**
- [src/lib/private-storage.mjs:28-110](file://src/lib/private-storage.mjs#L28-L110)

**Fuentes de sección**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

### Autenticación de portal: `src/lib/portal-auth.ts`

`portal-auth.ts` define la identidad del estudiante y su sesión. La estructura `PortalSession` incluye:

- `estudianteDocumentId`
- `subjectKey`
- `reservasUserId`
- `reservasClienteId`
- `iwagranjaUserId`
- `email`
- `nombre`
- `entitlements`
- `source`

Las sesiones se almacenan en Redis con TTL configurable. La cookie usa `HttpOnly` y `SameSite=Lax`. El magic link expira en 900 segundos. El SSO usa un nonce con TTL de 120 segundos para prevenir replay.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Portal as "portal-auth.ts"
participant Redis as "Redis"
participant Strapi as "Strapi"
participant BFF as "Endpoint protegido"
participant ACL as "evidencias-acl.mjs"
participant Storage as "private-storage.mjs"
Estudiante->>Portal : Login, magic link o SSO
Portal->>Strapi : upsertEstudiante
Strapi-->>Portal : Estudiante creado o actualizado
Portal->>Redis : Guardar session con TTL
Redis-->>Portal : Token de sesión
Portal-->>Estudiante : Cookie formacion_session
Estudiante->>BFF : GET /api/evidencias/[entregaId]/archivo
BFF->>Portal : getPortalSession(token)
Portal-->>BFF : PortalSession
BFF->>ACL : canAccessEvidencia(entrega, portalSession)
ACL-->>BFF : allowed, status, actor
BFF->>Storage : readPrivateFileSafe(baseDir, rutaPrivada)
Storage-->>BFF : Buffer, MIME, tamaño
BFF-->>Estudiante : Archivo o respuesta 401/403
```

**Fuentes del diagrama**
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/portal-auth.ts:184-221](file://src/lib/portal-auth.ts#L184-L221)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [src/lib/private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

### Autorización de operaciones: `src/lib/operacion-recursos-auth.ts`

`requireOperator` extrae el token de la cookie y recupera la sesión administrativa. Si no existe, devuelve `401 Unauthorized`.

`assertOperatorBrandScope` rechaza operadores que no tienen alcance sobre la marca del recurso.

`assertOperatorCapability` combina verificación de marca y capacidad editorial. Si falta la capacidad, devuelve `403` con el rol editorial esperado.

```mermaid
flowchart TD
Request["Request operativo"] --> Token["Extraer cookie formacion_op_session"]
Token --> Session{"¿Sesión de administrador válida?"}
Session --> |No| Unauth["401 Unauthorized"]
Session --> |Sí| Marca{"¿Operador coincide con marca del recurso?"}
Marca --> |No| BrandForbidden["403 operator_brand_forbidden"]
Marca --> |Sí| Capability{"¿Tiene capability editorial?"}
Capability --> |No| RoleForbidden["403 editorial_role_forbidden"]
Capability --> |Sí| Proceed["Continuar con operación"]
```

**Fuentes del diagrama**
- [src/lib/operacion-recursos-auth.ts:15-59](file://src/lib/operacion-recursos-auth.ts#L15-L59)

**Fuentes de sección**
- [src/lib/operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

## Análisis de dependencias entre capas de seguridad

```mermaid
graph LR
DownloadsACL["downloads-acl.mjs"] --> AppLayer["Capa de aplicación BFF"]
EvidenciasACL["evidencias-acl.mjs"] --> PrivateStorage["private-storage.mjs"]
PrivateStorage --> Crypto["node:crypto"]
PrivateStorage --> FS["node:fs/promises"]
PrivateStorage --> Path["node:path"]
PortalAuth["portal-auth.ts"] --> Redis["redis.ts"]
PortalAuth --> Strapi["strapi.ts"]
PortalAuth --> Hmac["hmac.mjs"]
OperacionAuth["operacion-recursos-auth.ts"] --> Governance["kh-governance-core.mjs"]
OperacionAuth --> AdminAuth["auth.ts"]
```

**Fuentes del diagrama**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/operacion-recursos-auth.ts:1-60](file://src/lib/operacion-recursos-auth.ts#L1-L60)

### Acoplamiento y cohesión

- `downloads-acl.mjs` es cohesivo y stateless. Solo evalúa matrícula.
- `evidencias-acl.mjs` acopla lógica de identidad, titularidad y alcance de operador.
- `private-storage.mjs` es independiente de HTTP y de sesiones, pero depende de utilidades criptográficas y filesystem.
- `portal-auth.ts` acopla Redis, Strapi, HMAC y flujos de magic link y SSO.
- `operacion-recursos-auth.ts` depende de `auth.ts` y `kh-governance-core.mjs`.

### Riesgos de dependencia

- Si `private-storage.mjs` cambia la estructura de directorios, los endpoints que consumen `rutaPrivada` deben actualizarse.
- Si `portal-auth.ts` cambia el formato de `PortalSession`, `evidencias-acl.mjs` puede dejar de coincidir correctamente.
- Si `operacion-recursos-auth.ts` cambia los códigos de error, los consumidores deben esperar esos códigos.

## Consideraciones de rendimiento y escalabilidad

Las funciones actuales son simples y no realizan consultas costosas por sí mismas. Sin embargo, el rendimiento final depende de:

- Lectura de Redis para sesiones.
- Consultas a Strapi durante `upsertEstudiante`.
- Lectura de archivos desde el sistema de archivos.
- Hash SHA-256 durante escritura.
- Tamaño del archivo entregado.

Recomendaciones generales:

- Mantener `PRIVATE_FILES_DIR` en un volumen rápido y aislado.
- Evitar cachear respuestas privadas con `Cache-Control: public`.
- Usar `ETag` o validación condicional cuando el endpoint lo exponga.
- Limitar el tamaño máximo de subida antes de escribir en disco.
- Monitorear latencia de Redis y Strapi.
- Separar logs de acceso permitido y denegado para auditoría.

[Esta sección ofrece orientación general y no analiza líneas específicas de código, por lo que no incluye fuentes de sección.]

## Guía de resolución de incidentes y problemas comunes

### Exfiltración por descargas compartidas

**Síntoma:** Un enlace de descarga funciona para usuarios externos o tras revocar concesión.

**Causas probables:**

- URL pública directa a `strapi/public/uploads`.
- Falta de evaluación de `AccessGrant` o matrícula en el endpoint.
- Caché compartido que sirvió respuesta privada.
- Fallback a ruta pública en nginx.

**Acciones inmediatas:**

1. Verificar que el archivo esté en `strapi/private-files`.
2. Confirmar que el endpoint use `downloads-acl.mjs` o equivalente.
3. Confirmar que la respuesta incluya encabezados privados.
4. Revocar concesión y verificar retorno a `403`.
5. Inspeccionar nginx para asegurar que `/app/private-files` no sea servido directamente.

**Fuentes relacionadas**
- [docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:7-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L7-L18)
- [docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:16-41](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L16-L41)

### Tokens expirados

**Síntoma:** El estudiante pierde acceso tras cerrar sesión o tras tiempo límite.

**Causas probables:**

- TTL de sesión en Redis alcanzado.
- Magic link ya consumido o expirado.
- Nonce de SSO reutilizado.
- Cookie eliminada por el navegador.

**Acciones inmediatas:**

1. Verificar existencia de clave `session:<token>` en Redis.
2. Verificar TTL configurado.
3. Revalidar magic link o SSO.
4. Registrar evento de expiración para auditoría.

**Fuentes relacionadas**
- [src/lib/portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13)
- [src/lib/portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [src/lib/portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [src/lib/portal-auth.ts:229-259](file://src/lib/portal-auth.ts#L229-L259)

### ACL mal configurada

**Síntoma:** Un estudiante ve evidencias de otro estudiante o un operador accede fuera de su marca.

**Causas probables:**

- Comparación incorrecta de `subject_key`.
- `subject_key` vacío o inconsistente.
- Operador con `canReviewEvidencias` habilitado sin restricción de marca o programa.
- `version_scope` no evaluado en el endpoint superior.

**Acciones inmediatas:**

1. Ejecutar pruebas unitarias de `evidencias-acl.test.mjs`.
2. Verificar `resolveSubjectKey` con el estudiante real.
3. Verificar `entrega.matricula.programa.slug` y `entrega.matricula.programa.marca.slug`.
4. Revisar `operatorMatchesResourceBrand` y `hasOperatorCapability`.

**Fuentes relacionadas**
- [src/lib/evidencias-acl.mjs:3-77](file://src/lib/evidencias-acl.mjs#L3-L77)
- [tests/evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

### Procedimientos ante acceso no autorizado

1. **Aislar:** Detener propagación del enlace o token comprometido.
2. **Identificar:** Extraer IP, usuario, token, recurso solicitado y resultado.
3. **Clasificar:** Diferenciar entre `401`, `403`, `404` y exfiltración confirmada.
4. **Revocar:** Invalidar sesión, token, concesión o matrícula según corresponda.
5. **Auditar:** Registrar acceso denegado, origen y motivo.
6. **Corregir:** Parchear endpoint, política o configuración de nginx.
7. **Verificar:** Repetir prueba negativa y positiva.
8. **Notificar:** Informar a seguridad, producto y cumplimiento según gravedad.

[Esta sección describe procedimientos generales derivados de las políticas implementadas y no analiza un archivo específico, por lo que no incluye fuentes de sección.]

## Conclusión

El sistema separa claramente tres preocupaciones:

- **Política de dominio:** `downloads-acl.mjs` y `evidencias-acl.mjs` definen reglas claras sobre matrícula, titularidad y alcance de operador.
- **Almacenamiento privado:** `private-storage.mjs` protege contra path traversal, symlinks, enumeración y exposición accidental.
- **Aplicación y autenticación:** `portal-auth.ts` y `operacion-recursos-auth.ts` aplican esas políticas sobre sesiones reales.

Las evidencias y activos privados no deben tener URL pública directa. Su acceso debe pasar por el BFF, validar identidad, evaluar matrícula o titularidad, aplicar alcance por marca o programa y, cuando aplique, comparar versión según `version_scope`. La auditoría, retención, minimización, consentimiento y cifrado deben complementarse con estas políticas para cumplir con privacidad y gobernanza.

## Apéndices

### Respuestas permitidas y denegadas

| Escenario | Respuesta esperada | Motivo |
|---|---|---|
| Recurso público | `200` | `requiereMatricula` es falso |
| Matrícula activa | `200` | Acceso permitido por matrícula |
| Matrícula completada | `200` | Acceso permitido por matrícula |
| Matrícula pendiente o revocada | `403` o `401` según endpoint | Matrícula no válida |
| Evidencia sin sesión | `401` | `unauthenticated` |
| Evidencia titular | `200` | `owner` |
| Evidencia otro estudiante | `403` | `not_owner` |
| Operador sin revisión | `403` | `operator_without_review_permission` |
| Operador fuera de marca | `403` | `operator_out_of_scope` |
| Superadmin | `200` | `superadmin_reviewer` |
| Operador con marca o programa | `200` | `scoped_reviewer` |
| Archivo privado no encontrado | `404` | `Archivo privado no encontrado` |
| Ruta inválida o symlink | `403` | `Ruta inválida` |

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [tests/evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

### Retención, minimización y consentimiento

- **Minimización:** Almacenar solo `subject_key`, `documentId` o `id` necesarios para vincular evidencias. No incluir email en rutas ni nombres de archivo.
- **Retención:** Definir política de borrado por entrega, matrícula, revocación o plazo regulatorio.
- **Consentimiento:** Capturar consentimiento explícito antes de almacenar evidencias sensibles.
- **Cifrado:** Evaluar cifrado en reposo para evidencias sensibles y cifrado en tránsito para descargas.
- **Auditoría:** Registrar acceso permitido, denegado, token usado, recurso solicitado y resultado.
- **Cumplimiento:** Mantener trazabilidad para revisiones internas y externas.

[Esta sección describe requisitos de cumplimiento derivados de las políticas implementadas y no analiza líneas específicas de código, por lo que no incluye fuentes de sección.]