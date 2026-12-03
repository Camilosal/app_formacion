# Suite de regresión local con Node --test

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [nginx.conf](file://nginx.conf)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
- [tests/portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
- [tests/downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [tests/evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [tests/private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [tests/bloques-builder.test.mjs](file://tests/bloques-builder.test.mjs)
- [tests/curso-markdown-importer.test.mjs](file://tests/curso-markdown-importer.test.mjs)
- [tests/kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
- [tests/kh-backfill-core.test.mjs](file://tests/kh-backfill-core.test.mjs)
- [tests/notificar-core.test.mjs](file://tests/notificar-core.test.mjs)
- [tests/rich-text-core.test.mjs](file://tests/rich-text-core.test.mjs)
- [tests/operacion-help.test.mjs](file://tests/operacion-help.test.mjs)
- [tests/certificates.test.mjs](file://tests/certificates.test.mjs)
- [tests/campo-10-pasos-schema.test.mjs](file://tests/campo-10-pasos-schema.test.mjs)
- [tests/cursos-studio-core.test.mjs](file://tests/cursos-studio-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe la suite de regresión local basada en el runner nativo de Node. El script `npm test` ejecuta `node --test tests/*.test.mjs`, lo que significa que:

- No se usa un framework externo como Jest, Vitest o Mocha.
- Las pruebas son módulos ESM importados directamente desde `src/lib`.
- No se genera cobertura automática; no hay configuración de coverage en `package.json`.
- Los archivos bajo `tests/` siguen la convención `.test.mjs` y usan `node:test` y `node:assert/strict`.

El sistema tiene dos planos de ejecución separados:

1. BFF Astro 7 en SSR con adaptador `@astrojs/node`.
2. Strapi 5 sobre PostgreSQL.

Ambos están detrás de `nginx.conf`. Las pruebas locales deben enfocarse en lógica determinista, mocks mínimos y aislamiento de dependencias externas.

## Estructura del proyecto

La suite de regresión vive principalmente en `tests/`. Cada archivo prueba una parte concreta del dominio o de la seguridad. La organización puede agruparse así:

| Grupo | Archivos de prueba | Responsabilidad principal |
|---|---|---|
| Bloques builder | `bloques-builder.test.mjs` | Validación y normalización de bloques de lección |
| Importador Markdown | `curso-markdown-importer.test.mjs` | Análisis de Markdown a estructura de curso |
| Núcleos kh-* | `kh-domain-core.test.mjs`, `kh-backfill-core.test.mjs` | Lógica de dominio, versiones, deduplicación y backfill |
| Notificación | `notificar-core.test.mjs` | Webhooks firmados e idempotencia |
| Texto enriquecido | `rich-text-core.test.mjs` | Sanitización, fórmulas y seguridad XSS |
| Seguridad HMAC | `hmac.test.mjs` | Firma canónica, SSO y sanitización de redirección |
| Autenticación portal | `portal-auth.test.mjs` | Magic link, sesión única y detección de replay |
| ACL descargas | `downloads-acl.test.mjs` | Autorización por matrícula |
| ACL evidencias | `evidencias-acl.test.mjs` | Titularidad, operador y superadmin |
| Almacenamiento privado | `private-storage.test.mjs` | Escritura segura, MIME, SHA-256 y path traversal |
| Certificados | `certificates.test.mjs` | Elegibilidad, código, hash y PDF |
| Esquema campo-10-pasos | `campo-10-pasos-schema.test.mjs` | Paridad con schema de Strapi |
| Studio de cursos | `cursos-studio-core.test.mjs` | Payloads, categorías, portadas y reglas |
| Ayuda operativa | `operacion-help.test.mjs` | Secciones y atributos de ayuda |
| Configuración Nginx | `nginx-config.test.mjs` | Reglas perimetrales y bloqueo de rutas sensibles |

```mermaid
graph TB
TestRunner["Runner node --test"]
Tests["Directorio tests/*.test.mjs"]
LibHmac["src/lib/hmac.mjs"]
LibAuth["src/lib/portal-auth.ts"]
LibDownloadsAcl["src/lib/downloads-acl.mjs"]
LibEvidenciasAcl["src/lib/evidencias-acl.mjs"]
LibPrivateStorage["src/lib/private-storage.mjs"]
LibBloques["src/lib/bloques-builder-core.mjs"]
LibMarkdown["src/lib/curso-markdown-importer.mjs"]
LibDomain["src/lib/kh-domain-core.mjs"]
LibBackfill["src/lib/kh-backfill-core.mjs"]
LibNotificar["src/lib/notificar-core.mjs"]
LibRichText["src/lib/rich-text-core.mjs"]
LibHelp["src/lib/operacion-help.mjs"]
LibCertificates["src/lib/certificados-core.mjs"]
LibStudio["src/lib/cursos-studio-core.mjs"]
Nginx["nginx.conf"]
TestRunner --> Tests
Tests --> LibHmac
Tests --> LibAuth
Tests --> LibDownloadsAcl
Tests --> LibEvidenciasAcl
Tests --> LibPrivateStorage
Tests --> LibBloques
Tests --> LibMarkdown
Tests --> LibDomain
Tests --> LibBackfill
Tests --> LibNotificar
Tests --> LibRichText
Tests --> LibHelp
Tests --> LibCertificates
Tests --> LibStudio
Tests --> Nginx
```

**Fuentes del diagrama**
- [package.json:6-12](file://package.json#L6-L12)
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Componentes principales

Los componentes probados más importantes son:

- **HMAC**: firma y verificación de peticiones canónicas y tokens SSO.
- **Portal auth**: magic link de un solo uso y detección de replay SSO.
- **ACL de descargas**: autorización basada en estado de matrícula.
- **ACL de evidencias**: titularidad, operador por marca o programa y superadmin.
- **Almacenamiento privado**: escritura segura, detección de path traversal y symlinks.
- **Bloques builder**: validación de siete tipos de bloques y extracción de IDs de video.
- **Importador Markdown**: análisis de módulos, lecciones, videos, checklists, quizzes y referencias.
- **Dominio kh**: versión, alcance semver, deduplicación y preparación de lanzamiento.
- **Backfill**: clasificación de programas, pausas de oferta y diagnósticos de edición.
- **Notificaciones**: webhook firmado, encabezados y clave de idempotencia.
- **Texto enriquecido**: sanitización, fórmulas KaTeX y protección contra XSS.
- **Certificados**: elegibilidad, código único, hash determinístico y generación de PDF.
- **Schema campo-10-pasos**: paridad entre JSON de Strapi y lógica esperada.
- **Studio de cursos**: slugificación, reglas de certificado, payload de programa, módulo, lección y edición.
- **Ayuda operativa**: secciones operativas y atributos seguros para tooltips.

**Fuentes de sección**
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)
- [tests/portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)
- [tests/bloques-builder.test.mjs:1-151](file://tests/bloques-builder.test.mjs#L1-L151)
- [tests/curso-markdown-importer.test.mjs:1-117](file://tests/curso-markdown-importer.test.mjs#L1-L117)
- [tests/kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)
- [tests/kh-backfill-core.test.mjs:1-123](file://tests/kh-backfill-core.test.mjs#L1-L123)
- [tests/notificar-core.test.mjs:1-62](file://tests/notificar-core.test.mjs#L1-L62)
- [tests/rich-text-core.test.mjs:1-107](file://tests/rich-text-core.test.mjs#L1-L107)
- [tests/certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)
- [tests/campo-10-pasos-schema.test.mjs:1-60](file://tests/campo-10-pasos-schema.test.mjs#L1-L60)
- [tests/cursos-studio-core.test.mjs:1-307](file://tests/cursos-studio-core.test.mjs#L1-L307)
- [tests/operacion-help.test.mjs:1-52](file://tests/operacion-help.test.mjs#L1-L52)

## Vista general de la arquitectura

Las pruebas interactúan directamente con módulos ESM de `src/lib`. Algunas pruebas inyectan dependencias mínimas, como un Redis falso o un servidor HTTP falso. Otras verifican configuraciones estáticas, como reglas de Nginx o esquemas de Strapi.

```mermaid
graph TB
subgraph "Pruebas unitarias"
T1["hmac.test.mjs"]
T2["portal-auth.test.mjs"]
T3["downloads-acl.test.mjs"]
T4["evidencias-acl.test.mjs"]
T5["private-storage.test.mjs"]
T6["bloques-builder.test.mjs"]
T7["curso-markdown-importer.test.mjs"]
T8["kh-domain-core.test.mjs"]
T9["kh-backfill-core.test.mjs"]
T10["notificar-core.test.mjs"]
T11["rich-text-core.test.mjs"]
T12["certificates.test.mjs"]
T13["campo-10-pasos-schema.test.mjs"]
T14["cursos-studio-core.test.mjs"]
T15["operacion-help.test.mjs"]
end
subgraph "Módulos src/lib"
H["hmac.mjs"]
A["portal-auth.ts"]
D["downloads-acl.mjs"]
E["evidencias-acl.mjs"]
P["private-storage.mjs"]
B["bloques-builder-core.mjs"]
M["curso-markdown-importer.mjs"]
K["kh-domain-core.mjs"]
C["kh-backfill-core.mjs"]
N["notificar-core.mjs"]
R["rich-text-core.mjs"]
S["certificados-core.mjs"]
U["cursos-studio-core.mjs"]
O["operacion-help.mjs"]
end
T1 --> H
T2 --> A
T3 --> D
T4 --> E
T5 --> P
T6 --> B
T7 --> M
T8 --> K
T9 --> C
T10 --> N
T11 --> R
T12 --> S
T13 --> O
T14 --> U
T15 --> O
```

**Fuentes del diagrama**
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)
- [tests/portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)
- [tests/notificar-core.test.mjs:1-62](file://tests/notificar-core.test.mjs#L1-L62)

## Análisis detallado por componente

### Bloques builder

El archivo `bloques-builder.test.mjs` verifica:

- Extracción limpia de identificadores de YouTube, Vimeo, Bunny y Cloudflare Stream.
- Normalización de los siete tipos de bloques.
- Eliminación del identificador interno de Strapi.
- Conversión de valores como duración, puntaje mínimo y listas.
- Rechazo de entradas inválidas, URLs peligrosas y rutas privadas malformadas.

```mermaid
flowchart TD
Entrada["Entrada de bloques"]
ExtraerVideo["Extraer ID de video"]
ValidarTipo{"Tipo de bloque válido?"}
Normalizar["Normalizar campos"]
EliminarIdStrapi["Eliminar id interno de Strapi"]
Rechazar["Rechazar entrada con motivo claro"]
Salida["Salida validada"]
Entrada --> ExtraerVideo
Entrada --> ValidarTipo
ValidarTipo --> |Sí| Normalizar
ValidarTipo --> |No| Rechazar
Normalizar --> EliminarIdStrapi
EliminarIdStrapi --> Salida
Rechazar --> Salida
```

**Fuentes del diagrama**
- [tests/bloques-builder.test.mjs:5-30](file://tests/bloques-builder.test.mjs#L5-L30)
- [tests/bloques-builder.test.mjs:32-115](file://tests/bloques-builder.test.mjs#L32-L115)
- [tests/bloques-builder.test.mjs:117-151](file://tests/bloques-builder.test.mjs#L117-L151)

**Fuentes de sección**
- [tests/bloques-builder.test.mjs:1-151](file://tests/bloques-builder.test.mjs#L1-L151)

### Importador Markdown

El archivo `curso-markdown-importer.test.mjs` valida:

- Análisis de módulos y lecciones.
- Conversión de videos, checklists, quizzes y referencias externas.
- Estadísticas de conteo.
- Slugificación y metadatos de preview.
- Construcción de filas del libro de calificaciones con progreso, entregas y elegibilidad.

**Fuentes de sección**
- [tests/curso-markdown-importer.test.mjs:1-117](file://tests/curso-markdown-importer.test.mjs#L1-L117)

### Núcleo kh-domain-core

El archivo `kh-domain-core.test.mjs` cubre:

- Alcance predeterminado por tipo de recurso.
- Acceso por versión semver, estado archivado y time-boxed.
- Clave de deduplicación por recurso.
- Prevención de autorreferencias y ciclos en relaciones.
- Preparación de lanzamiento, preventa y activos privados reales.
- Validación de metadatos pedagógicos.

**Fuentes de sección**
- [tests/kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)

### Núcleo kh-backfill-core

El archivo `kh-backfill-core.test.mjs` verifica:

- Clasificación de programas.
- Respeto a slugs especiales gratuitos y pagados.
- Pausa de ofertas cuando corresponde.
- Generación de relaciones derivadas.
- Diagnóstico de ediciones vencidas o sin reserva.

**Fuentes de sección**
- [tests/kh-backfill-core.test.mjs:1-123](file://tests/kh-backfill-core.test.mjs#L1-L123)

### Notificar-core

El archivo `notificar-core.test.mjs` prueba:

- Omisión silenciosa cuando no hay URL de webhook.
- Firma HMAC-SHA256.
- Encabezado de idempotencia.
- Encabezado de tipo de evento.
- Verificabilidad externa mediante `verifyCanonicalRequest`.

```mermaid
sequenceDiagram
participant Prueba as "notificar-core.test.mjs"
participant Notificar as "notificar-core.mjs"
participant Fetch as "fetch simulado"
participant Hmac as "hmac.mjs"
Prueba->>Notificar : dispatchFormacionWebhook()
Notificar->>Notificar : verificar webhookUrl
Notificar->>Fetch : POST con headers firmados
Fetch-->>Notificar : respuesta 200
Notificar-->>Prueba : resultado dispatched
Prueba->>Hmac : verifyCanonicalRequest()
Hmac-->>Prueba : ok true
```

**Fuentes del diagrama**
- [tests/notificar-core.test.mjs:18-62](file://tests/notificar-core.test.mjs#L18-L62)

**Fuentes de sección**
- [tests/notificar-core.test.mjs:1-62](file://tests/notificar-core.test.mjs#L1-L62)

### Rich-text-core

El archivo `rich-text-core.test.mjs` asegura:

- Conservación de formato enriquejado avanzado.
- Soporte de componentes, fórmulas e imágenes.
- Bloqueo de etiquetas `<script>`, `<iframe>` y eventos JavaScript.
- Compatibilidad con Markdown legado.
- Renderizado seguro de fórmulas KaTeX.
- Validación de contenido rico vacío versus contenido real.

**Fuentes de sección**
- [tests/rich-text-core.test.mjs:1-107](file://tests/rich-text-core.test.mjs#L1-L107)

### Seguridad HMAC

El archivo `hmac.test.mjs` verifica:

- Firma y verificación dentro de ventana temporal.
- Rechazo por cuerpo modificado.
- Rechazo por expiración.
- Firma y verificación de token SSO.
- Expiración corta de SSO.
- Sanitización de redirección absoluta y relativa peligrosa.

```mermaid
flowchart TD
Request["Petición canónica"]
Firmar["signCanonicalRequest()"]
Transmitir["Enviar timestamp y signature"]
Verificar["verifyCanonicalRequest()"]
Ventana{"¿Dentro de ventana?"}
Cuerpo{"¿Cuerpo idéntico?"}
Ok["ok true"]
ErrorSignature["signature_mismatch"]
ErrorTime["timestamp_expired"]
Request --> Firmar
Firmar --> Transmitir
Transmitir --> Verificar
Verificar --> Ventana
Ventana --> |No| ErrorTime
Ventana --> |Sí| Cuerpo
Cuerpo --> |No| ErrorSignature
Cuerpo --> |Sí| Ok
```

**Fuentes del diagrama**
- [tests/hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)
- [tests/hmac.test.mjs:59-98](file://tests/hmac.test.mjs#L59-L98)

**Fuentes de sección**
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Autenticación portal

El archivo `portal-auth.test.mjs` es el caso más complejo porque:

- Inicia un servidor HTTP falso que simula endpoints básicos de Strapi.
- Usa Vite en modo middleware SSR para cargar módulos TypeScript.
- Inyecta un cliente Redis falso.
- Verifica que el magic link sea de un solo uso.
- Verifica que el SSO rechace reintentos con el mismo payload.

```mermaid
sequenceDiagram
participant Prueba as "portal-auth.test.mjs"
participant StrapiFake as "Servidor HTTP falso"
participant Vite as "Vite SSR"
participant Auth as "portal-auth.ts"
participant Redis as "Redis falso"
Prueba->>StrapiFake : iniciar servidor
Prueba->>Vite : cargar módulos
Prueba->>Auth : createMagicLinkToken()
Auth->>Redis : almacenar token
Prueba->>Auth : consumeMagicLinkToken()
Auth->>Redis : getdel(token)
Redis-->>Auth : token consumido
Auth-->>Prueba : ok true
Prueba->>Auth : consumeMagicLinkToken()
Auth->>Redis : getdel(token)
Redis-->>Auth : null
Auth-->>Prueba : expired_or_used
Prueba->>Auth : consumeSsoLogin()
Auth->>Redis : detectar replay
Auth-->>Prueba : sso_replay_detected
```

**Fuentes del diagrama**
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

**Fuentes de sección**
- [tests/portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)

### ACL de descargas

El archivo `downloads-acl.test.mjs` comprueba que solo matrículas activas o completadas accedan a recursos que requieren matrícula, mientras que recursos públicos sean accesibles sin matrícula.

**Fuentes de sección**
- [tests/downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### ACL de evidencias

El archivo `evidencias-acl.test.mjs` verifica:

- Resolución prioritaria de `subject_key`.
- Fallback a `documentId` o `id`.
- Caso anónimo.
- 401 sin sesión.
- 200 para el titular.
- 403 para otro estudiante.
- Operador sin permiso.
- Operador con marca incorrecta.
- Operador con marca correcta.
- Operador con programa correcto.
- Superadmin autorizado.

**Fuentes de sección**
- [tests/evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### Almacenamiento privado

El archivo `private-storage.test.mjs` prueba:

- Escritura de recurso con ruta privada, MIME y SHA-256.
- Lectura segura.
- Escritura de evidencia.
- Rechazo de path traversal.
- Rechazo de symlinks fuera del directorio base.
- Estado 404 para archivos inexistentes.

```mermaid
flowchart TD
Entrada["Ruta solicitada"]
Resolver["resolvePrivateFilePath()"]
Permitido{"¿Ruta permitida?"}
Leer["readPrivateFileSafe()"]
Encontrado{"¿Archivo existe?"}
Ok["200 con buffer y MIME"]
Traversal["403 por path traversal o symlink"]
NoEncontrado["404 por archivo faltante"]
Entrada --> Resolver
Resolver --> Permitido
Permitido --> |No| Traversal
Permitido --> |Sí| Leer
Leer --> Encontrado
Encontrado --> |No| NoEncontrado
Encontrado --> |Sí| Ok
```

**Fuentes del diagrama**
- [tests/private-storage.test.mjs:13-69](file://tests/private-storage.test.mjs#L13-L69)

**Fuentes de sección**
- [tests/private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

### Certificados

El archivo `certificates.test.mjs` verifica:

- Progreso, asistencia y práctica.
- Código único con patrón esperado.
- Hash determinístico tras normalización.
- Cabecera `%PDF-`.
- Tolerancia a tildes, ñ, comillas tipográficas y emojis.

**Fuentes de sección**
- [tests/certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)

### Esquema campo-10-pasos

El archivo `campo-10-pasos-schema.test.mjs` lee el JSON de Strapi y verifica:

- Campos requeridos.
- Familias legadas.
- Nuevas familias.
- Categorías de red legadas.
- Nuevas categorías.
- Campos adicionales de seguridad y contexto.

**Fuentes de sección**
- [tests/campo-10-pasos-schema.test.mjs:1-60](file://tests/campo-10-pasos-schema.test.mjs#L1-L60)

### Studio de cursos

El archivo `cursos-studio-core.test.mjs` cubre:

- Slugificación.
- Normalización de reglas de certificado.
- Validación de programa, módulo, lección y edición.
- Reordenamiento consecutivo.
- Codificación de edición.
- Clasificación en seis categorías del Marketplace.
- Override manual de categoría.
- Resolución de portada por subida, tema o marca.

**Fuentes de sección**
- [tests/cursos-studio-core.test.mjs:1-307](file://tests/cursos-studio-core.test.mjs#L1-L307)

### Ayuda operativa

El archivo `operacion-help.test.mjs` verifica:

- Las diez secciones operativas.
- Título y resumen presentes.
- Mínimo dos pasos por sección.
- Atributos seguros para tooltips.
- Comportamiento seguro ante claves inexistentes.

**Fuentes de sección**
- [tests/operacion-help.test.mjs:1-52](file://tests/operacion-help.test.mjs#L1-L52)

## Análisis de dependencias

Las pruebas dependen directamente de módulos ESM de `src/lib`. No hay capa intermedia de testing. Esto hace que las pruebas sean rápidas, pero exige cuidado con:

- Variables de entorno.
- Redis.
- Strapi.
- Vite.
- Servidores HTTP falsos.
- Sistema de archivos temporal.

```mermaid
graph LR
Package["package.json"]
TestScript["script test"]
NodeTest["node --test"]
Files["tests/*.test.mjs"]
SrcLib["src/lib/*.mjs y *.ts"]
Package --> TestScript
TestScript --> NodeTest
NodeTest --> Files
Files --> SrcLib
```

**Fuentes del diagrama**
- [package.json:6-12](file://package.json#L6-L12)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)

## Consideraciones de rendimiento

Las pruebas actuales son unitarias y deterministas. Para mantener ese comportamiento:

- Evita llamadas de red reales.
- Usa `fetchImpl` o servidores HTTP falsos cuando sea necesario.
- Usa Redis en memoria cuando la prueba requiera sesiones.
- Usa directorios temporales bajo `os.tmpdir()` y elimínalos al finalizar.
- Mantén los casos pequeños y enfocados en una regla.
- No agregues cobertura automática si no hay estrategia de reporte.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

### Problema: `npm test` no encuentra archivos

Verifica que el archivo termine en `.test.mjs` y esté bajo `tests/`. El script usa glob `tests/*.test.mjs`.

**Fuentes de sección**
- [package.json:12](file://package.json#L12)

### Problema: error de versión de Node

`package.json` declara `engines.node >=26.0.0`. Ejecutar bajo versiones anteriores puede fallar por sintaxis ESM, APIs de Node o compatibilidad del adaptador Astro.

**Fuentes de sección**
- [package.json:36-38](file://package.json#L36-L38)

### Problema: variables de entorno faltantes

Algunas pruebas, especialmente `portal-auth.test.mjs`, establecen variables como `STRAPI_URL`, `STRAPI_TOKEN`, `APP_URL` y `FORMACION_RESERVAS_SSO_SECRET`. Si tu prueba depende de autenticación o SSO, define esas variables antes de ejecutar.

**Fuentes de sección**
- [tests/portal-auth.test.mjs:65-69](file://tests/portal-auth.test.mjs#L65-L69)

### Problema: asincronía indeterminada

Usa `async`/`await` explícito en cada `test`. No confíes en timers globales. Controla tiempos con valores fijos cuando la lógica use timestamps, como en `hmac.test.mjs` y `kh-domain-core.test.mjs`.

**Fuentes de sección**
- [tests/hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)
- [tests/kh-domain-core.test.mjs:38-63](file://tests/kh-domain-core.test.mjs#L38-L63)

### Problema: Redis no disponible

Si la prueba requiere sesión, inyecta un objeto con métodos `set`, `get`, `getdel`, `del` y `ping`, como hace `portal-auth.test.mjs`.

**Fuentes de sección**
- [tests/portal-auth.test.mjs:10-33](file://tests/portal-auth.test.mjs#L10-L33)

### Problema: dependencias externas innecesarias

Prefiere funciones puras y datos en memoria. Solo importa Strapi, Vite o servidores HTTP cuando la prueba realmente necesite integración mínima.

**Fuentes de sección**
- [tests/portal-auth.test.mjs:35-126](file://tests/portal-auth.test.mjs#L35-L126)

### Problema: fallo por configuración de Nginx

Si agregas una ruta sensible, añade su regla en `nginx.conf` y actualiza `nginx-config.test.mjs`. El archivo ya protege `/uploads/privado`, `/private-files`, `/app/private-files`, administradores de Strapi y rutas críticas.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

## Conclusión

La suite de regresión local es simple, explícita y alineada con el runtime de Node. No oculta dependencias ni abstrae el runner. Eso facilita auditoría, pero exige disciplina:

- Un archivo por preocupación.
- Datos falsos locales.
- Variables de entorno documentadas.
- Casos deterministas.
- Cobertura opcional, no obligatoria.
- Actualización paralela de configuración cuando cambie seguridad o rutas.

## Apéndices

### Instrucciones paso a paso

1. Instala dependencias con el gestor de paquetes correspondiente.
2. Verifica que Node sea mayor o igual a 26.
3. Ejecuta `npm test` para correr todos los archivos bajo `tests/*.test.mjs`.
4. Interpreta resultados como éxito o fallo por archivo y por `test`.
5. Filtra pruebas específicas usando opciones de `node --test`, por ejemplo filtrando por nombre o ruta.
6. Añade un nuevo archivo `.test.mjs` bajo `tests/`.
7. Usa `import { test } from 'node:test'` y `import assert from 'node:assert/strict'`.
8. Importa módulos desde `../src/lib/...`.
9. Usa datos en memoria siempre que sea posible.
10. Limpia recursos temporales en bloques `try`/`finally` cuando manipules el sistema de archivos.

### Convención ESM recomendada

- Extensión `.mjs`.
- Módulo ESM con `import`.
- Función `test` declarada por caso.
- Aserciones explícitas con `assert`.
- Promesas resueltas con `await`.
- Sin aserciones implícitas ni callbacks globales.

### Estrategia para evitar dependencias externas

| Dependencia | Alternativa en pruebas |
|---|---|
| Redis | Objeto `Map` con métodos `set`, `get`, `getdel`, `del`, `ping` |
| Strapi | Servidor HTTP falso con respuestas JSON controladas |
| Fetch | Implementación local que captura URL e init |
| Sistema de archivos | Directorio temporal bajo `os.tmpdir()` |
| Tiempo | Timestamps fijos pasados como argumento |
| Red | Mocks locales o omisión silenciosa cuando no hay configuración |

[Esta sección resume buenas prácticas sin analizar archivos específicos]