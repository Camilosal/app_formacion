# Pruebas, regresión y verificadores de gate KH-01 a KH-09

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [tests/bloques-builder.test.mjs](file://tests/bloques-builder.test.mjs)
- [tests/certificates.test.mjs](file://tests/certificates.test.mjs)
- [tests/downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [tests/evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
- [tests/portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
- [tests/private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [tests/kh07-governance-audit.test.mjs](file://tests/kh07-governance-audit.test.mjs)
- [scripts/verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs)
- [scripts/verify-kh02-staging.mjs](file://scripts/verify-kh02-staging.mjs)
- [scripts/verify-kh03-staging.mjs](file://scripts/verify-kh03-staging.mjs)
- [scripts/verify-kh04-staging.mjs](file://scripts/verify-kh04-staging.mjs)
- [scripts/verify-kh05-staging.mjs](file://scripts/verify-kh05-staging.mjs)
- [scripts/verify-kh06-staging.mjs](file://scripts/verify-kh06-staging.mjs)
- [scripts/verify-kh07-staging.mjs](file://scripts/verify-kh07-staging.mjs)
- [scripts/verify-kh08-staging.mjs](file://scripts/verify-kh08-staging.mjs)
- [scripts/verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto de pruebas](#estructura-del-proyecto-de-pruebas)
3. [Componentes principales de la suite](#componentes-principales-de-la-suite)
4. [Vista general de la arquitectura de pruebas](#vista-general-de-la-arquitectura-de-pruebas)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias entre pruebas y verificadores](#analisis-de-dependencias-entre-pruebas-y-verificadores)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe el sistema de pruebas y aseguramiento de calidad del BFF Astro 7 de formación, junto con los scripts de verificación contra staging que actúan como puerta de salida para los incrementos KH-01 a KH-09. El objetivo es explicar cómo se ejecutan las pruebas unitarias, qué cubre la suite actual, cómo interpretar resultados, cómo añadir nuevas pruebas y cómo usar los verificadores de gate sin confundirlos con tests unitarios.

El sistema tiene dos planos claramente separados:

- **Pruebas unitarias bajo Node**: `npm test` invoca el runner nativo `node --test tests/*.test.mjs`. No hay framework externo ni cobertura automática.
- **Verificadores de gate contra staging**: `scripts/verify-khNN-staging.mjs` son herramientas E2E que consumen el BFF, Strapi, PostgreSQL, Redis, sinks y, en algunos casos, Playwright o Wompi Sandbox. Estos scripts no son tests unitarios; son evidencia de salida por incremento.

La convención canonica es importante: los cores de dominio viven en `src/lib` como módulos ESM `.mjs` con su declaración `.d.mts`, más archivos `.ts` de glue. Los tests importan directamente esos módulos ESM sin compilación intermedia.

## Estructura del proyecto de pruebas

Las pruebas se organizan en dos capas complementarias:

| Capa | Ubicación | Propósito | Dependencias externas |
|---|---|---|---|
| Unitaria | `tests/*.test.mjs` | Validar lógica pura, ACL, HMAC, certificados, bloques, almacenamiento privado y gobernanza | `node:test`, `node:assert/strict`, módulos `src/lib/*.mjs` |
| Gate E2E | `scripts/verify-khNN-staging.mjs` | Verificar flujos completos contra staging | BFF, Strapi, PostgreSQL, Redis, sinks, Playwright, Wompi Sandbox |

```mermaid
graph TB
subgraph "Capa unitaria"
TESTS["tests/*.test.mjs"]
CORES["src/lib/*.mjs"]
RUNNER["node --test"]
end
subgraph "Capa gate E2E"
VERIFY["scripts/verify-khNN-staging.mjs"]
BFF["BFF Astro 7 SSR"]
STRAPI["Strapi 5 + PostgreSQL"]
REDIS["Redis"]
SINK["Sink SMTP / n8n"]
PW["Playwright (KH-04, KH-05, KH-06, KH-07, KH-08, KH-09)"]
WOMPI["Wompi Sandbox (KH-04)"]
end
RUNNER --> TESTS
TESTS --> CORES
VERIFY --> BFF
VERIFY --> STRAPI
VERIFY --> REDIS
VERIFY --> SINK
VERIFY --> PW
VERIFY --> WOMPI
```

**Diagram sources**
- [package.json:6-13](file://package.json#L6-L13)
- [scripts/verify-kh01-staging.mjs:1-39](file://scripts/verify-kh01-staging.mjs#L1-L39)
- [scripts/verify-kh04-staging.mjs:1-47](file://scripts/verify-kh04-staging.mjs#L1-L47)

**Section sources**
- [package.json:1-40](file://package.json#L1-L40)

## Componentes principales de la suite

La suite unitaria actual cubre áreas críticas del dominio:

| Archivo | Módulo probado | Responsabilidad principal |
|---|---|---|
| [bloques-builder.test.mjs](file://tests/bloques-builder.test.mjs) | `src/lib/bloques-builder-core.mjs` | Extracción de ID de video y normalización de los siete tipos de bloque |
| [certificates.test.mjs](file://tests/certificates.test.mjs) | `src/lib/certificados-core.mjs` | Elegibilidad, código único, hash SHA-256 determinístico y PDF `%PDF-` |
| [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs) | `src/lib/downloads-acl.mjs` | Autorización por matrícula activa o completada |
| [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs) | `src/lib/evidencias-acl.mjs` | Acceso titular, 401 sin sesión, 403 cruzado y ACL granular AJ-10 |
| [hmac.test.mjs](file://tests/hmac.test.mjs) | `src/lib/hmac.mjs` | Firma canónica, ventana temporal, token SSO y sanitización de redirección |
| [portal-auth.test.mjs](file://tests/portal-auth.test.mjs) | `src/lib/portal-auth.ts` | Magic link de un solo uso y detección de replay SSO |
| [private-storage.test.mjs](file://tests/private-storage.test.mjs) | `src/lib/private-storage.mjs` | Escritura segura, MIME, SHA-256 y bloqueo de path traversal y symlinks |
| [kh07-governance-audit.test.mjs](file://tests/kh07-governance-audit.test.mjs) | `src/lib/kh-governance-core.mjs` | Roles editoriales, máquina de estados, compuerta pedagógica y auditoría |

Los verificadores de gate cubren flujos transversales:

| Script | Incremento | Enfoque |
|---|---|---|
| [verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs) | KH-01 | Health, SMTP aislado, almacenamiento privado, ACL de descargas y evidencias, perímetro Nginx |
| [verify-kh02-staging.mjs](file://scripts/verify-kh02-staging.mjs) | KH-02 | Tablas aditivas, índices únicos, constraint CHECK, backfill 43/43 e invariantes vía Strapi |
| [verify-kh03-staging.mjs](file://scripts/verify-kh03-staging.mjs) | KH-03 | Ediciones reales CAFE/NAT/MELI, ofertas pausadas, descarga segura por assetKey y outbox |
| [verify-kh04-staging.mjs](file://scripts/verify-kh04-staging.mjs) | KH-04 | Integración con reservas y Wompi Sandbox |
| [verify-kh05-staging.mjs](file://scripts/verify-kh05-staging.mjs) | KH-05 | Studio modular, compositor DAG sin ciclos y conciliación horaria D-06 |
| [verify-kh06-staging.mjs](file://scripts/verify-kh06-staging.mjs) | KH-06 | Recursos tipo evento sin LearningProgram, EventEdition y oferta gratuita |
| [verify-kh07-staging.mjs](file://scripts/verify-kh07-staging.mjs) | KH-07 | RBAC editorial, flujo borrador → revisión técnica → revisión editorial → publicado |
| [verify-kh08-staging.mjs](file://scripts/verify-kh08-staging.mjs) | KH-08 | Proyectos personales, hitos, seguimiento 15/45/90 días y aislamiento por estudiante |
| [verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs) | KH-09 | Aliados, licencias, RAG Qdrant, telemetría y confianza progresiva |

**Section sources**
- [tests/bloques-builder.test.mjs:1-151](file://tests/bloques-builder.test.mjs#L1-L151)
- [tests/certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)
- [tests/portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)
- [tests/kh07-governance-audit.test.mjs:1-266](file://tests/kh07-governance-audit.test.mjs#L1-L266)

## Vista general de la arquitectura de pruebas

El flujo de ejecución tiene dos caminos distintos.

```mermaid
flowchart TD
START(["Desarrollador o CI"]) --> DECIDE{"¿Qué se valida?"}
DECIDE --> |"Lógica pura"| UNIT["npm test<br/>node --test tests/*.test.mjs"]
DECIDE --> |"Flujo completo contra staging"| GATE["scripts/verify-khNN-staging.mjs"]
UNIT --> ASSERT["node:assert/strict"]
UNIT --> CORE["src/lib/*.mjs"]
UNIT --> RESULT_UNIT["PASS / FAIL por archivo"]
GATE --> ENV["STAGING_ENV_FILE<br/>STAGING_APP_URL<br/>STAGING_STRAPI_URL<br/>STAGING_SINK_URL"]
GATE --> HTTP["fetch al BFF y Strapi"]
GATE --> DB["docker exec psql"]
GATE --> SINK["SMTP sink / n8n events"]
GATE --> PW["Playwright (algunos KH)"]
GATE --> RESULT_GATE["ALL_E2E_CHECKS_PASSED o exit(1)"]
```

**Diagram sources**
- [package.json:6-13](file://package.json#L6-L13)
- [scripts/verify-kh01-staging.mjs:29-39](file://scripts/verify-kh01-staging.mjs#L29-L39)
- [scripts/verify-kh02-staging.mjs:50-56](file://scripts/verify-kh02-staging.mjs#L50-L56)

### Cómo ejecutar las pruebas localmente

1. Usar Node 26 o superior, según `engines.node >= 26.0.0`.
2. Ejecutar `npm test` desde la raíz del proyecto.
3. Interpretar la salida del runner nativo: cada archivo `.test.mjs` produce uno o varios casos `node:test`.
4. Si una prueba falla, identificar primero si el error proviene de `node:assert/strict` o de un módulo `src/lib` importado.

No existe configuración de coverage. No inventar reportes de cobertura si `npm test` no los genera.

**Section sources**
- [package.json:36-38](file://package.json#L36-L38)
- [package.json:6-13](file://package.json#L6-L13)

## Análisis detallado por componente

### Bloques builder

`tests/bloques-builder.test.mjs` verifica que `extractVideoId` extraiga identificadores limpios de YouTube, Vimeo, Bunny y Cloudflare Stream, y que `validateAndNormalizeBloques` normalice los siete tipos de bloque eliminando el `id` interno de Strapi.

Los casos críticos incluyen:

- Conversión de duración a número.
- Limpieza de espacios en listas JSON.
- Rechazo de URLs `javascript:`.
- Rechazo de rutas privadas con `../`.
- Aceptación de rutas privadas seguras dentro del directorio permitido.

```mermaid
flowchart TD
INPUT["Entrada __component + campos crudos"] --> VALIDATE["validateAndNormalizeBloques"]
VALIDATE --> TYPE{"Tipo de bloque"}
TYPE --> |"video-externo"| VIDEO["extractVideoId"]
TYPE --> |"checklist"| LIST["Limpiar items_json"]
TYPE --> |"recurso-descargable"| PATH["Validar ruta_privada"]
TYPE --> |"quiz"| QUIZ["Validar índice correcto"]
TYPE --> |"referencia-externa"| URL["Bloquear javascript:"]
TYPE --> |"campo-10-pasos"| TEN["Normalizar campos block1..block10"]
VIDEO --> OUTPUT["Bloques normalizados sin id interno"]
LIST --> OUTPUT
PATH --> OUTPUT
QUIZ --> OUTPUT
URL --> REJECT["ok = false"]
TEN --> OUTPUT
```

**Diagram sources**
- [tests/bloques-builder.test.mjs:5-30](file://tests/bloques-builder.test.mjs#L5-L30)
- [tests/bloques-builder.test.mjs:32-115](file://tests/bloques-builder.test.mjs#L32-L115)
- [tests/bloques-builder.test.mjs:117-151](file://tests/bloques-builder.test.mjs#L117-L151)

**Section sources**
- [tests/bloques-builder.test.mjs:1-151](file://tests/bloques-builder.test.mjs#L1-L151)

### Certificados

`tests/certificates.test.mjs` cubre elegibilidad, generación de código, hash determinístico y construcción de PDF.

Puntos clave:

- `evaluateCertificateEligibility` requiere asistencia cuando `requiereAsistencia` está activado.
- `generateCertificateCode` debe coincidir con el patrón esperado.
- `computeIntegrityHash` produce un SHA-256 estable tras normalizar email.
- `buildCertificatePdfBytes` devuelve bytes cuyo encabezado es `%PDF-`.
- `toWinAnsiSafe` tolera tildes, ñ, comillas tipográficas y emojis.

```mermaid
sequenceDiagram
participant Test as "certificates.test.mjs"
participant Core as "certificados-core.mjs"
participant Hash as "SHA-256"
participant PDF as "pdf-lib"
Test->>Core : evaluateCertificateEligibility(reglas, progreso, asistencia)
Core-->>Test : {eligible, missingReasons}
Test->>Core : generateCertificateCode()
Core-->>Test : codigo HUB-CERT-*
Test->>Core : computeIntegrityHash(datos, secret)
Core->>Hash : sha256(normalizado)
Hash-->>Core : hash 64 caracteres
Core-->>Test : hash
Test->>Core : buildCertificatePdfBytes(payload)
Core->>PDF : generar bytes
PDF-->>Core : buffer %PDF-
Core-->>Test : pdfBytes
```

**Diagram sources**
- [tests/certificates.test.mjs:11-32](file://tests/certificates.test.mjs#L11-L32)
- [tests/certificates.test.mjs:34-67](file://tests/certificates.test.mjs#L34-L67)
- [tests/certificates.test.mjs:69-84](file://tests/certificates.test.mjs#L69-L84)

**Section sources**
- [tests/certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)

### ACL de descargas

`tests/downloads-acl.test.mjs` verifica que `canAccessResource` solo autorice descargas cuando la matrícula esté en estado `activa` o `completada`, o cuando el recurso sea público.

Los casos negativos cubren `null`, `pendiente_pago`, `revocada` y `expirada`.

```mermaid
flowchart TD
REQ["Recurso requiere matricula?"] --> PUBLICO{"Recurso público"}
PUBLICO --> |"Sí"| ALLOW["Acceso concedido"]
PUBLICO --> |"No"| MATRICULA{"Estado de matrícula"}
MATRICULA --> |"activa o completada"| ALLOW
MATRICULA --> |"pendiente_pago, revocada, expirada, null"| DENY["Acceso denegado"]
```

**Diagram sources**
- [tests/downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

**Section sources**
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### ACL de evidencias

`tests/evidencias-acl.test.mjs` valida `resolveSubjectKey` y `canAccessEvidencia`.

Reglas verificadas:

- Sin sesión: `401`.
- Titular: `200` con actor `owner`.
- Otro estudiante: `403`.
- Operador sin `canReviewEvidencias`: `403`.
- Operador con marca incorrecta: `403`.
- Operador con marca correcta o programa autorizado: `200`.
- `superadmin`: `200`.
- `subject_key` tiene prioridad sobre `email`.

```mermaid
flowchart TD
SESSION{"¿Sesión presente?"} --> NO["401"]
SESSION --> SI{"¿Titular?"}
SI --> |"Sí"| OWNER["200 owner"]
SI --> |"No"| OPERATOR{"¿Operador con permiso?"}
OPERATOR --> |"sin canReviewEvidencias"| DENY1["403"]
OPERATOR --> |"marca incorrecta"| DENY2["403"]
OPERATOR --> |"marca o programa correcto"| ALLOW["200"]
OPERATOR --> |"superadmin"| ALLOW
```

**Diagram sources**
- [tests/evidencias-acl.test.mjs:17-22](file://tests/evidencias-acl.test.mjs#L17-L22)
- [tests/evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

**Section sources**
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### HMAC

`tests/hmac.test.mjs` cubre firma y verificación de petición canónica y token SSO.

Casos importantes:

- Petición válida dentro de la ventana temporal.
- Cuerpo alterado produce `signature_mismatch`.
- Tiempo fuera de ventana produce `timestamp_expired`.
- Token SSO expirado produce `sso_expired`.
- `sanitizeRedirectPath` rechaza esquemas externos y protocolos relativos peligrosos.

```mermaid
sequenceDiagram
participant Client as "Cliente firmante"
participant HMAC as "hmac.mjs"
participant Server as "Servidor receptor"
Client->>HMAC : signCanonicalRequest(secret, timestamp, method, pathAndQuery, rawBody)
HMAC-->>Client : {timestamp, signature}
Client->>Server : POST con headers x-formacion-timestamp y x-formacion-signature
Server->>HMAC : verifyCanonicalRequest(secret, headers, method, pathAndQuery, rawBody, nowMs)
HMAC-->>Server : {ok, reason}
Server-->>Client : 200 o error con razón explícita
```

**Diagram sources**
- [tests/hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)
- [tests/hmac.test.mjs:59-98](file://tests/hmac.test.mjs#L59-L98)

**Section sources**
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Portal auth

`tests/portal-auth.test.mjs` es la prueba más compleja porque inyecta un servidor Strapi falso, un Redis falso y carga módulos mediante Vite en modo SSR.

Verifica:

- Magic link de un solo uso.
- Segundo consumo del mismo token produce `expired_or_used`.
- SSO firmado con HMAC.
- Replay SSO detectado como `sso_replay_detected`.

```mermaid
sequenceDiagram
participant Test as "portal-auth.test.mjs"
participant FakeStrapi as "Servidor Strapi falso"
participant FakeRedis as "Map en memoria"
participant Auth as "portal-auth.ts"
participant Hmac as "hmac.mjs"
Test->>FakeStrapi : GET/POST /api/estudiantes
FakeStrapi-->>Test : datos sintéticos
Test->>Auth : createMagicLinkToken(email, nombre, redirectTo)
Auth->>FakeRedis : set NX token
Auth-->>Test : token
Test->>Auth : consumeMagicLinkToken(token)
Auth->>FakeRedis : getdel token
Auth-->>Test : sessionToken
Test->>Auth : consumeMagicLinkToken(mismo token)
Auth-->>Test : expired_or_used
Test->>Hmac : signSsoPayload
Hmac-->>Test : payload, sig
Test->>Auth : consumeSsoLogin(source, payload, sig)
Auth-->>Test : sessionToken
Test->>Auth : consumeSsoLogin(replay)
Auth-->>Test : sso_replay_detected
```

**Diagram sources**
- [tests/portal-auth.test.mjs:10-33](file://tests/portal-auth.test.mjs#L10-L33)
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

**Section sources**
- [tests/portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)

### Private storage

`tests/private-storage.test.mjs` valida escritura segura, lectura con MIME y SHA-256, y protección contra path traversal y symlinks.

Casos críticos:

- Ruta privada generada con prefijo `recursos/` o `evidencias/`.
- MIME inferido correctamente para PDF y PNG.
- SHA-256 de 64 caracteres hexadecimales.
- Path traversal devuelve `403`.
- Archivo faltante devuelve `404`.
- Symlink fuera del directorio base devuelve `403`.

```mermaid
flowchart TD
WRITE["writePrivateResourceFile / writePrivateEvidenciaFile"] --> RESOLVE["resolvePrivateFilePath"]
RESOLVE --> SAFE{"Ruta segura?"}
SAFE --> |"No"| BLOCK["403"]
SAFE --> |"Sí"| SAVE["Guardar con nombre seguro"]
SAVE --> META["Calcular MIME y sha256"]
META --> READ["readPrivateFileSafe"]
READ --> CHECK{"Archivo existe y está dentro de baseDir?"}
CHECK --> |"No"| NOTFOUND["404 o 403"]
CHECK --> |"Sí"| RETURN["200 con buffer y MIME"]
```

**Diagram sources**
- [tests/private-storage.test.mjs:13-43](file://tests/private-storage.test.mjs#L13-L43)
- [tests/private-storage.test.mjs:44-69](file://tests/private-storage.test.mjs#L44-L69)

**Section sources**
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

### Auditoría de gobernanza KH-07

`tests/kh07-governance-audit.test.mjs` es la prueba unitaria más densa. Cubre roles editoriales, transiciones prohibidas, compuerta pedagógica, madurez técnica y construcción del evento de auditoría.

Reglas verificadas:

- Nueve roles editoriales.
- Retrocompatibilidad de `revisor` y `operador`.
- Alcance estricto por marca.
- Borrador → revisión técnica → revisión editorial → publicado.
- Atajo directo a publicado prohibido incluso para revisor editorial.
- Devolución sin observaciones produce `400`.
- Autoaprobación prohibida produce `403`.
- Compuerta pedagógica bloquea publicación incompleta o con neuromitos VAK.
- Cambio de madurez técnico no altera estado editorial.
- Ficha 22 completa y evento de auditoría con `event_key` estructurado.

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> RevisionTecnica : "autor_productor envía"
RevisionTecnica --> Borrador : "revisor_tecnico devuelve con observaciones"
RevisionTecnica --> RevisionEditorial : "revisor_tecnico aprueba con criterios"
RevisionEditorial --> Publicado : "revisor_editorial pasa compuerta pedagógica 8/8"
Borrador --> Publicado : "atajo prohibido 409"
RevisionEditorial --> Publicado : "autor intenta publicar 403"
Published --> [*]
```

**Diagram sources**
- [tests/kh07-governance-audit.test.mjs:26-71](file://tests/kh07-governance-audit.test.mjs#L26-L71)
- [tests/kh07-governance-audit.test.mjs:73-149](file://tests/kh07-governance-audit.test.mjs#L73-L149)
- [tests/kh07-governance-audit.test.mjs:151-195](file://tests/kh07-governance-audit.test.mjs#L151-L195)
- [tests/kh07-governance-audit.test.mjs:197-266](file://tests/kh07-governance-audit.test.mjs#L197-L266)

**Section sources**
- [tests/kh07-governance-audit.test.mjs:1-266](file://tests/kh07-governance-audit.test.mjs#L1-L266)

## Análisis de dependencias entre pruebas y verificadores

Las pruebas unitarias dependen únicamente de `node:test`, `node:assert/strict` y los módulos `src/lib/*.mjs`. Los verificadores de gate dependen además del entorno staging real.

```mermaid
graph LR
SUB["tests/*"] --> LIB["src/lib/*.mjs"]
VERIFY_KH01["verify-kh01-staging.mjs"] --> BFF
VERIFY_KH02["verify-kh02-staging.mjs"] --> DB
VERIFY_KH03["verify-kh03-staging.mjs"] --> BFF
VERIFY_KH04["verify-kh04-staging.mjs"] --> PW
VERIFY_KH05["verify-kh05-staging.mjs"] --> PW
VERIFY_KH06["verify-kh06-staging.mjs"] --> PW
VERIFY_KH07["verify-kh07-staging.mjs"] --> PW
VERIFY_KH08["verify-kh08-staging.mjs"] --> PW
VERIFY_KH09["verify-kh09-staging.mjs"] --> PW
PW --> CHROMIUM["chromium"]
```

**Diagram sources**
- [scripts/verify-kh01-staging.mjs:1-39](file://scripts/verify-kh01-staging.mjs#L1-L39)
- [scripts/verify-kh02-staging.mjs:1-56](file://scripts/verify-kh02-staging.mjs#L1-L56)
- [scripts/verify-kh04-staging.mjs:1-47](file://scripts/verify-kh04-staging.mjs#L1-L47)
- [scripts/verify-kh05-staging.mjs:1-34](file://scripts/verify-kh05-staging.mjs#L1-L34)
- [scripts/verify-kh06-staging.mjs:1-34](file://scripts/verify-kh06-staging.mjs#L1-L34)
- [scripts/verify-kh07-staging.mjs:1-33](file://scripts/verify-kh07-staging.mjs#L1-L33)
- [scripts/verify-kh08-staging.mjs:1-35](file://scripts/verify-kh08-staging.mjs#L1-L35)
- [scripts/verify-kh09-staging.mjs:1-35](file://scripts/verify-kh09-staging.mjs#L1-L35)

### Scripts de gate por incremento

Cada script sigue un patrón común:

1. Leer `STAGING_ENV_FILE`.
2. Construir `STAGING_APP_URL`, `STAGING_STRAPI_URL` y `STAGING_SINK_URL`.
3. Exigir credenciales obligatorias mediante `assert.ok`.
4. Autenticar operadores y estudiantes mediante cookie o SSO HMAC.
5. Crear entidades sintéticas con timestamps únicos.
6. Ejecutar aserciones HTTP, de base de datos o de UI.
7. Imprimir `PASS [id] detail`.
8. Terminar con `exit(1)` ante cualquier fallo.

Los scripts KH-04 a KH-09 cargan Playwright desde un directorio externo de `app_gallinero`, lo que significa que su ejecución depende de ese entorno adicional.

**Section sources**
- [scripts/verify-kh01-staging.mjs:1-39](file://scripts/verify-kh01-staging.mjs#L1-L39)
- [scripts/verify-kh02-staging.mjs:1-56](file://scripts/verify-kh02-staging.mjs#L1-L56)
- [scripts/verify-kh04-staging.mjs:1-47](file://scripts/verify-kh04-staging.mjs#L1-L47)
- [scripts/verify-kh05-staging.mjs:1-34](file://scripts/verify-kh05-staging.mjs#L1-L34)
- [scripts/verify-kh06-staging.mjs:1-34](file://scripts/verify-kh06-staging.mjs#L1-L34)
- [scripts/verify-kh07-staging.mjs:1-33](file://scripts/verify-kh07-staging.mjs#L1-L33)
- [scripts/verify-kh08-staging.mjs:1-35](file://scripts/verify-kh08-staging.mjs#L1-L35)
- [scripts/verify-kh09-staging.mjs:1-35](file://scripts/verify-kh09-staging.mjs#L1-L35)

## Consideraciones de rendimiento

Las pruebas unitarias son rápidas porque no arrancan servidores web completos. Las excepciones notables son:

- `tests/portal-auth.test.mjs` inicia un servidor HTTP falso, un servidor Vite en modo SSR y un Map en memoria como Redis.
- Los scripts KH-04 a KH-09 pueden lanzar Chromium mediante Playwright.
- `verify-kh02-staging.mjs` ejecuta consultas directas a PostgreSQL mediante `docker exec psql`.
- `verify-kh01-staging.mjs` ejecuta comandos Docker para contar archivos en `/app/public/uploads`.

Recomendaciones generales:

- Agrupar pruebas lentas en un comando separado si el CI necesita velocidad.
- Evitar llamadas externas innecesarias en pruebas unitarias.
- Usar timestamps únicos para evitar colisiones en staging.
- Limpiar recursos sintéticos después de cada escenario cuando sea posible.
- No incluir secretos en logs; los scripts ya imprimen IDs y resúmenes, no valores sensibles.

[No sources needed since this section provides general guidance]

## Guía de solución de problemas

### Problema: `npm test` no encuentra archivos

Verificar que los archivos terminen en `.test.mjs` y estén dentro de `tests/`. El script usa el patrón `tests/*.test.mjs`, por lo que subdirectorios no se expanden automáticamente.

**Section sources**
- [package.json:12](file://package.json#L12)

### Problema: Node versión incompatible

El proyecto declara `engines.node >= 26.0.0`. Bajo Alpine con Node 26, errores comunes incluyen diferencias en APIs de `crypto`, `fetch`, `FormData` y manejo de cookies.

Recomendaciones:

- Confirmar `node --version`.
- Reinstalar dependencias con la versión declarada.
- Evitar polyfills manuales salvo que sean necesarios por la implementación de Node 26 en Alpine.
- Preferir comparaciones exactas con `assert.equal` para respuestas HTTP y códigos de estado.

**Section sources**
- [package.json:36-38](file://package.json#L36-L38)

### Problema: `portal-auth.test.mjs` falla al cargar Vite o Redis

Esta prueba carga módulos SSR dinámicamente y reemplaza métodos del cliente Redis. Si falla:

1. Verificar que `vite` esté instalado en `node_modules`.
2. Confirmar que el proceso tenga permisos para leer `src/lib/redis.ts` y `src/lib/portal-auth.ts`.
3. Asegurar que el servidor Strapi falso escuche en `127.0.0.1` y puerto aleatorio.
4. Verificar que `getRedis()` devuelva un objeto antes de hacer monkeypatch.

**Section sources**
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

### Problema: `private-storage.test.mjs` falla por symlinks o permisos

La prueba crea enlaces simbólicos fuera del directorio temporal. En entornos con SELinux, contenedores restringidos o sistemas de archivos readonly, esto puede fallar.

Soluciones:

- Ejecutar con usuario capaz de crear symlinks.
- Usar un `tmpdir` writable.
- Eliminar archivos temporales en el bloque `finally`.

**Section sources**
- [tests/private-storage.test.mjs:13-69](file://tests/private-storage.test.mjs#L13-L69)

### Problema: Verificador de gate falla por credenciales faltantes

Los scripts exigen `STAGING_STRAPI_TOKEN` y, en varios casos, `STAGING_RESERVAS_SSO_SECRET` u otros secretos. Si falta alguno, el script termina inmediatamente con `assert.ok`.

Pasos:

1. Crear o actualizar `STAGING_ENV_FILE`.
2. Validar que el archivo no tenga líneas vacías ni comentarios mal formateados.
3. Confirmar que `STAGING_APP_URL`, `STAGING_STRAPI_URL` y `STAGING_SINK_URL` apunten al entorno correcto.
4. Nunca ejecutar estos scripts contra producción.

**Section sources**
- [scripts/verify-kh01-staging.mjs:29-39](file://scripts/verify-kh01-staging.mjs#L29-L39)
- [scripts/verify-kh02-staging.mjs:23-29](file://scripts/verify-kh02-staging.mjs#L23-L29)
- [scripts/verify-kh03-staging.mjs:31-39](file://scripts/verify-kh03-staging.mjs#L31-L39)

### Problema: Playwright o Chromium no están disponibles

KH-04 a KH-09 requieren Chromium desde un directorio externo. Si falla:

1. Verificar que `app_gallinero/node_modules/playwright` exista.
2. Confirmar que el binario de Chromium pueda descargarse o estar disponible en caché.
3. Ejecutar manualmente el verificador correspondiente para obtener el mensaje de error específico.

**Section sources**
- [scripts/verify-kh04-staging.mjs:1-11](file://scripts/verify-kh04-staging.mjs#L1-L11)
- [scripts/verify-kh05-staging.mjs:1-9](file://scripts/verify-kh05-staging.mjs#L1-L9)
- [scripts/verify-kh06-staging.mjs:1-9](file://scripts/verify-kh06-staging.mjs#L1-L9)
- [scripts/verify-kh07-staging.mjs:1-9](file://scripts/verify-kh07-staging.mjs#L1-L9)
- [scripts/verify-kh08-staging.mjs:1-9](file://scripts/verify-kh08-staging.mjs#L1-L9)
- [scripts/verify-kh09-staging.mjs:1-10](file://scripts/verify-kh09-staging.mjs#L1-L10)

### Problema: Resultados no deterministas

Las pruebas deterministas deben evitar:

- Tiempos fijos sin tolerancia.
- UUIDs compartidos entre escenarios.
- Datos persistentes sin limpieza.
- Comparaciones de strings con espacios o mayúsculas inconsistentes.

Estrategias aplicadas en la suite:

- Timestamps únicos por ejecución.
- Normalización de email antes de firmar.
- Verificación de encabezados específicos como `cache-control` y `x-content-type-options`.
- Uso de `assert.match` para patrones estables.
- Aserción de SHA-256 para integridad de archivos privados.

**Section sources**
- [tests/certificates.test.mjs:34-67](file://tests/certificates.test.mjs#L34-L67)
- [tests/private-storage.test.mjs:13-69](file://tests/private-storage.test.mjs#L13-L69)
- [scripts/verify-kh01-staging.mjs:97-199](file://scripts/verify-kh01-staging.mjs#L97-L199)

## Conclusión

El sistema de pruebas combina dos niveles complementarios:

- **Unitarias**: ligeras, deterministas y enfocadas en lógica pura, ACL, HMAC, certificados, almacenamiento privado y gobernanza editorial.
- **Gate E2E**: pesadas, dependientes de staging y diseñadas como evidencia de salida por incremento KH-01 a KH-09.

`npm test` no es un orquestador de cobertura; es un invocador del runner nativo de Node. Los scripts `verify-khNN-staging.mjs` no son tests unitarios; son herramientas de validación contra el entorno staging que deben ejecutarse con credenciales explícitas y nunca contra producción.

Para mantener la calidad:

- Añadir pruebas unitarias cerca del módulo `src/lib` correspondiente.
- Documentar reglas de negocio en los nombres de los casos.
- Mantener los verificadores de gate alineados con los gates documentados en `docs/kh-00/`.
- Priorizar determinismo sobre conveniencia.
- Tratar Node 26 en Alpine como requisito normativo y validar comportamiento bajo esa combinación.

[No sources needed since this section summarizes without analyzing specific files]

## Apéndices

### Cómo añadir una prueba unitaria

1. Crear `tests/<modulo>.test.mjs`.
2. Importar `test` desde `node:test` y `assert` desde `node:assert/strict`.
3. Importar funciones desde `src/lib/<modulo>.mjs`.
4. Escribir casos con nombres descriptivos.
5. Ejecutar `npm test`.
6. Interpretar fallos por archivo y caso.

**Section sources**
- [package.json:12](file://package.json#L12)
- [tests/bloques-builder.test.mjs:1-4](file://tests/bloques-builder.test.mjs#L1-L4)
- [tests/hmac.test.mjs:1-9](file://tests/hmac.test.mjs#L1-L9)

### Cómo ejecutar un verificador de gate

1. Configurar `STAGING_ENV_FILE`.
2. Confirmar `STAGING_APP_URL`, `STAGING_STRAPI_URL` y `STAGING_SINK_URL`.
3. Ejecutar `node scripts/verify-khNN-staging.mjs`.
4. Revisar la salida `PASS [id] detail`.
5. Si falla, revisar el primer `assert.ok` o `assert.equal` que rompa.
6. No promover cambios hasta que el verificador pase contra staging.

**Section sources**
- [scripts/verify-kh01-staging.mjs:29-39](file://scripts/verify-kh01-staging.mjs#L29-L39)
- [scripts/verify-kh01-staging.mjs:484-491](file://scripts/verify-kh01-staging.mjs#L484-L491)

### Matriz rápida de responsabilidades

| Área | Prueba unitaria | Verificador de gate |
|---|---|---|
| Bloques builder | Sí | No |
| Certificados | Sí | No |
| ACL de descargas | Sí | Parcialmente indirecto |
| ACL de evidencias | Sí | Sí en KH-01 |
| HMAC | Sí | Sí en varios KH |
| Portal auth | Sí | Indirecto vía SSO |
| Private storage | Sí | Indirecto vía subida |
| Gobernanza KH-07 | Sí | Sí en KH-07 |
| Base de datos KH-02 | No | Sí |
| Wompi Sandbox | No | Sí en KH-04 |
| Playwright | No | Sí en KH-04 a KH-09 |

[No sources needed since this table summarizes existing structure]