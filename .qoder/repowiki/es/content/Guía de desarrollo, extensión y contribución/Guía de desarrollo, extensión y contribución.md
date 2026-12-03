# Guía de desarrollo, extensión y contribución

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [tsconfig.json](file://tsconfig.json)
- [src/env.d.ts](file://src/env.d.ts)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/private-storage.d.mts](file://src/lib/private-storage.d.mts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-core.d.mts](file://src/lib/kh-catalog-core.d.mts)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [src/pages/api/auth/magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [tests/hmac.test.mjs](file://tests/hmac.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento es la guía práctica para desarrollar localmente, extender el sistema y contribuir al repositorio. El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 con servidor SSR usando el adaptador `@astrojs/node`, desplegado desde el Dockerfile raíz.
- Un Strapi 5 sobre PostgreSQL, con su propio Dockerfile dentro de `strapi`.

Ambos servicios quedan detrás de un nginx configurado en `nginx.conf`. No deben tratarse como una única aplicación.

El entorno requiere Node versión mayor o igual a 26, según el campo `engines` de `package.json`. Las pruebas se ejecutan con el runner nativo de Node mediante `npm test`, que invoca `node --test tests/*.test.mjs`. No hay framework de testing ni configuración de cobertura; no inventes herramientas que no existen.

La fuente normativa del proyecto está en `docs/kh-00/` (gates KH-01 a KH-09, ROADMAP, PLAN-MAESTRO, CONTRATOS-API-VIGENTES) y en `docs/kh-ped-01/` (modelo pedagógico de misiones). Los scripts `scripts/verify-khNN-staging.mjs` son verificadores de evidencia por incremento contra staging; actúan como herramienta de gate de salida, no como pruebas unitarias.

## Estructura del proyecto

La organización más relevante para el desarrollo local es:

| Área | Responsabilidad principal |
|---|---|
| `package.json` | Scripts `dev`, `build`, `preview`, `start`, `test`, dependencias y requisito `node >= 26`. |
| `astro.config.mjs` | Configuración de sitio, adaptador `@astrojs/node` en modo `standalone`, React, Tailwind y seguridad. |
| `tsconfig.json` | Extiende `astro/tsconfigs/strict`, activa JSX React, define alias `@/*` y excluye `strapi`. |
| `src/lib` | Núcleos `kh-*` en `.mjs` con tipos manuales `.d.mts`, archivos de glue `.ts`, utilidades de firma, ACL y almacenamiento privado. |
| `src/pages/api` | Rutas API de Astro para autenticación, operaciones, integraciones, descargas y salud. |
| `src/pages` | Páginas Astro del portal, incluyendo aula, operación, comunidad, portafolio y verificación. |
| `strapi/src/api` | Content-types, controllers, services y routes de Strapi. |
| `tests` | Pruebas unitarias ejecutadas por `node --test`. |
| `scripts` | Verificadores de evidencia por incremento KH-01 a KH-09 y tareas auxiliares. |

```mermaid
graph TB
Nginx["Nginx"] --> Astro["BFF Astro 7<br/>SSR con @astrojs/node"]
Astro --> Strapi["Strapi 5<br/>PostgreSQL"]
Astro --> Redis["Redis<br/>Sesiones y límites"]
Astro --> PrivateStorage["Almacenamiento privado<br/>strapi/private-files"]
Astro --> Tests["Pruebas npm test"]
```

[Este diagrama muestra un flujo conceptual y no mapea directamente un archivo único; por tanto, no incluye fuentes de diagrama.]

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)

## Componentes principales

### Núcleo de catálogo público

El núcleo de catálogo expone etiquetas, clasificación, proyección segura hacia el contrato público, construcción de facetas y filtrado. La implementación vive en `src/lib/kh-catalog-core.mjs` y su contrato tipado manual en `src/lib/kh-catalog-core.d.mts`. El loader en `src/lib/kh-catalog-loader.ts` orquesta las llamadas a Strapi y construye los datos presentables.

```mermaid
flowchart TD
Start(["Carga del catálogo"]) --> FetchRecursos["Consultar recursos publicados"]
FetchRecursos --> FetchVersiones["Consultar versiones"]
FetchVersiones --> FetchOfertas["Consultar ofertas comerciales"]
FetchOfertas --> FetchEdiciones["Consultar ediciones"]
FetchEdiciones --> FetchRelaciones["Consultar relaciones"]
FetchRelaciones --> GroupByKey["Agrupar por recurso"]
GroupByKey --> ProjectPublicResource["Proyectar contrato público seguro"]
ProjectPublicResource --> BuildFacets["Construir facetas"]
BuildFacets --> ReturnResult["Devolver items, facetas y marcas"]
```

**Fuentes de diagrama**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-404](file://src/lib/kh-catalog-core.mjs#L169-L404)

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-core.d.mts:1-32](file://src/lib/kh-catalog-core.d.mts#L1-L32)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

### Integración tipada con Strapi

`src/lib/strapi.ts` centraliza URL, token, encabezados, construcción de consultas, health check, operaciones CRUD y subida de archivos. Todas las respuestas usan interfaces genéricas `StrapiListResponse<T>` y `StrapiSingleResponse<T>`. Las funciones lanzan errores descriptivos cuando la respuesta HTTP no es exitosa.

```mermaid
sequenceDiagram
participant Loader as "Loader"
participant StrapiLib as "strapi.ts"
participant Strapi as "Strapi 5"
Loader->>StrapiLib : strapiFetch(endpoint, query)
StrapiLib->>StrapiLib : buildHeaders()
StrapiLib->>StrapiLib : buildStrapiQuery(query)
StrapiLib->>Strapi : GET /api/{endpoint}?query
Strapi-->>StrapiLib : JSON data
StrapiLib-->>Loader : StrapiListResponse<T>
```

**Fuentes de diagrama**
- [src/lib/strapi.ts:21-80](file://src/lib/strapi.ts#L21-L80)

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Firma HMAC y SSO

`src/lib/hmac.mjs` implementa mensajes canónicos, firma SHA-256, verificación con skew temporal, carga útil SSO codificada en base64url, validación de `exp`, sanitización de reclamaciones y sanitización de rutas de redirección. Es el punto crítico de confianza entre servicios externos y el BFF.

```mermaid
flowchart TD
Request(["Petición entrante"]) --> Extract["Extraer timestamp, signature, method, pathAndQuery, rawBody"]
Extract --> ValidateSecret{"Secret y cabeceras presentes?"}
ValidateSecret --> |No| MissingCredentials["missing_credentials"]
ValidateSecret --> |Yes| ValidateTimestamp{"Timestamp válido y dentro de ventana?"}
ValidateTimestamp --> |No| TimestampExpired["timestamp_expired"]
ValidateTimestamp --> |Yes| ComputeExpected["Calcular firma esperada"]
ComputeExpected --> CompareSignature{"Firma coincide?"}
CompareSignature --> |No| SignatureMismatch["signature_mismatch"]
CompareSignature --> |Yes| Success["ok = true"]
```

**Fuentes de diagrama**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Almacenamiento privado y ACL

Los archivos privados viven en `strapi/private-files/` y no tienen URLs públicas directas. El acceso se controla mediante:

- `src/lib/private-storage.mjs`: sanitización de segmentos, nombres, resolución segura de ruta, lectura protegida contra escape de directorio y escritura con hash SHA-256.
- `src/lib/downloads-acl.mjs`: decisión simple basada en matrícula activa o completada.
- `src/lib/evidencias-acl.mjs`: autorización por propietario, sesión de operador con permisos escalados y alcance por marca o programa.

```mermaid
flowchart TD
DownloadRequest(["Descarga solicitada"]) --> ResolveSubject["Resolver subject_key del estudiante"]
ResolveSubject --> CheckOwner{"¿Propietario del recurso?"}
CheckOwner --> |Sí| AllowOwner["Permitir como owner"]
CheckOwner --> |No| CheckOperator{"¿Operador con permiso de revisión?"}
CheckOperator --> |No| DenyNotOwner["Denegar not_owner"]
CheckOperator --> |Sí| CheckScope{"¿Marca o programa dentro del alcance?"}
CheckScope --> |No| DenyOutOfScope["Denegar operator_out_of_scope"]
CheckScope --> |Sí| AllowScoped["Permitir scoped_reviewer"]
```

**Fuentes de diagrama**
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Fuentes de sección**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/private-storage.d.mts:1-58](file://src/lib/private-storage.d.mts#L1-L58)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "BFF Astro 7"
Pages["Páginas Astro"]
ApiRoutes["Rutas API"]
LibCore["Núcleos kh-* .mjs"]
LibGlue["Glue .ts"]
StrapiClient["strapi.ts"]
Hmac["hmac.mjs"]
Storage["private-storage.mjs"]
Acl["downloads-acl.mjs<br/>evidencias-acl.mjs"]
end
subgraph "Strapi 5"
ContentTypes["Content-types"]
Services["Services"]
Controllers["Controllers"]
Routes["Routes"]
Database["PostgreSQL"]
end
Pages --> ApiRoutes
ApiRoutes --> LibCore
ApiRoutes --> LibGlue
LibGlue --> StrapiClient
LibCore --> StrapiClient
ApiRoutes --> Hmac
ApiRoutes --> Storage
ApiRoutes --> Acl
StrapiClient --> ContentTypes
ContentTypes --> Services
Services --> Controllers
Controllers --> Routes
Routes --> Database
```

**Fuentes de diagrama**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Análisis detallado de componentes

### Instalación y requisitos locales

1. Usa Node versión mayor o igual a 26.
2. Instala dependencias con el gestor de paquetes del proyecto.
3. Configura variables de entorno mínimas:
   - `APP_URL` para el sitio Astro.
   - `STRAPI_URL` y `STRAPI_TOKEN` para el cliente Strapi.
   - `PRIVATE_FILES_DIR` para el directorio de archivos privados.
   - Variables necesarias para Redis, correo y firmas HMAC según cada endpoint.
4. Ejecuta el servidor de desarrollo con `npm run dev`.
5. Construye con `npm run build`. El script `prebuild` copia Katex antes de compilar Astro.
6. Previsualiza la construcción con `npm run preview`.
7. Inicia el servidor de producción con `npm start`, que ejecuta `node ./dist/server/entry.mjs`.
8. Ejecuta pruebas con `npm test`, que usa `node --test tests/*.test.mjs`.

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)

### Convención src/lib: núcleos ESM y archivos de glue

La convención canonica es:

- Los núcleos de dominio son módulos ESM `.mjs`.
- Cada núcleo tiene un archivo `.d.mts` escrito a mano.
- No existe compilación TypeScript sobre los `.mjs`.
- Los archivos `.ts` de glue importan los núcleos y añaden lógica específica del BFF.
- El alias `@/*` apunta a `src/*`, pero los núcleos se importan por ruta relativa porque forman parte del contrato ESM del proyecto.

Un ejemplo claro es el par `src/lib/kh-catalog-core.mjs` y `src/lib/kh-catalog-core.d.mts`, complementado por `src/lib/kh-catalog-loader.ts`. Otro ejemplo es `src/lib/private-storage.mjs` con `src/lib/private-storage.d.mts`.

```mermaid
classDiagram
class KhCatalogCore {
+RESOURCE_TYPE_LABELS
+DELIVERY_MODALITY_LABELS
+LICENSE_LABELS
+classifyResourcePresentation(tipoRecurso)
+projectPublicResource(input)
+buildCatalogFacets(items)
+filterPublicResources(items, query)
}
class KhCatalogLoader {
+loadPublicCatalog()
+loadPublicResourceDetail(slug, options)
}
class StrapiClient {
+strapiHealth()
+strapiFetch(endpoint, query)
+strapiFetchOne(endpoint, documentId, query)
+strapiCreate(endpoint, data, query)
+strapiUpdate(endpoint, documentId, data, query)
+strapiDelete(endpoint, documentId, query)
+strapiAction(path, method, body)
+strapiUploadFile(file)
}
KhCatalogLoader --> KhCatalogCore : "usa"
KhCatalogLoader --> StrapiClient : "consulta Strapi"
```

**Fuentes de diagrama**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-core.d.mts:1-32](file://src/lib/kh-catalog-core.d.mts#L1-L32)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-core.d.mts:1-32](file://src/lib/kh-catalog-core.d.mts#L1-L32)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/private-storage.d.mts:1-58](file://src/lib/private-storage.d.mts#L1-L58)

### Creación de rutas API

Las rutas API de Astro siguen la convención `src/pages/api/<area>/<accion>.ts`. Un patrón recomendado es:

1. Importar `APIRoute` de Astro.
2. Validar cuerpo, parámetros y autenticación.
3. Aplicar reglas de negocio en `src/lib`.
4. Firmar o verificar solicitudes entrantes con `src/lib/hmac.mjs` cuando corresponda.
5. Consultar Strapi con `src/lib/strapi.ts`.
6. Aplicar ACL con `src/lib/downloads-acl.mjs` o `src/lib/evidencias-acl.mjs`.
7. Devolver respuestas JSON estables y códigos HTTP correctos.

Ejemplos existentes útiles como referencia son `src/pages/api/health.ts` y `src/pages/api/auth/magic-request.ts`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant AstroApi as "Ruta API Astro"
participant Auth as "portal-auth"
participant Redis as "Redis"
participant Email as "Correo"
Cliente->>AstroApi : POST /api/auth/magic-request
AstroApi->>AstroApi : Validar email y redirectTo
AstroApi->>Redis : Limitar tasa por correo
AstroApi->>Auth : createMagicLinkToken(email, redirectTo)
Auth-->>AstroApi : magicUrl
AstroApi->>Email : sendMagicLinkEmail(to, magicUrl)
AstroApi-->>Cliente : ok = true
```

**Fuentes de diagrama**
- [src/pages/api/auth/magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)

### Loaders y proyección de datos

Los loaders deben:

- Agrupar resultados por clave estable.
- Separar consultas paralelas con `Promise.all`.
- Filtrar datos sensibles antes de proyectarlos.
- Usar `projectPublicResource` para exponer solo el contrato público seguro.
- Construir facetas a partir de datos reales, sin inventar valores vacíos.
- Ordenar versiones por semver descendente.
- Marcar explícitamente si se está mostrando un borrador de vista previa.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:169-404](file://src/lib/kh-catalog-core.mjs#L169-L404)

### Componentes Astro

Los componentes Astro residen en `src/components`. Para añadir uno nuevo:

1. Crea el archivo `.astro` bajo `src/components`.
2. Mantén responsabilidades pequeñas y nombrado claro.
3. Usa Tailwind a través de la integración configurada en `astro.config.mjs`.
4. Si necesitas React, importa componentes React desde `src/components` o desde dependencias declaradas en `package.json`.
5. Evita lógica de red aquí; delega a loaders y núcleos.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Content-types de Strapi

Cada content-type sigue la estructura `strapi/src/api/<nombre>/content-types/<nombre>/schema.json`, con controller, service y route opcionales. Algunos content-types incluyen lifecycles en `lifecycles.ts`.

Para crear un content-type nuevo:

1. Define `schema.json` con campos estrictos.
2. Crea `controllers/<nombre>.ts` si necesitas lógica adicional.
3. Crea `services/<nombre>.ts` para lógica reutilizable.
4. Crea `routes/<nombre>.ts` si necesitas rutas personalizadas.
5. Si necesitas hooks, añade `lifecycles.ts`.
6. Documenta el contrato en `docs/kh-00/CONTRATOS-API-VIGENTES.md` cuando afecte al sistema externo.

**Fuentes de sección**
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [strapi/src/api/estudiante/content-types/estudiante/lifecycles.ts](file://strapi/src/api/estudiante/content-types/estudiante/lifecycles.ts)

### Pruebas asociadas

Las pruebas usan el runner nativo de Node. Cada prueba debe:

- Residir en `tests/*.test.mjs`.
- Importar `test` y `assert` desde `node:test` y `node:assert/strict`.
- Cubrir casos positivos, negativos y estados límite.
- No depender de estado global mutable.
- Ser determinista siempre que sea posible.
- Simular o aislar dependencias externas cuando sea necesario.

El archivo `tests/hmac.test.mjs` es un buen modelo para probar firma, verificación, expiración y sanitización.

**Fuentes de sección**
- [tests/hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)
- [package.json:1-40](file://package.json#L1-L40)

## Análisis de dependencias

```mermaid
graph LR
Health["health.ts"] --> Redis["redis.ts"]
Health --> Strapi["strapi.ts"]
MagicRequest["auth/magic-request.ts"] --> PortalAuth["portal-auth.ts"]
MagicRequest --> Correo["correo.ts"]
MagicRequest --> Redis
MagicRequest --> Hmac["hmac.mjs"]
CatalogLoader["kh-catalog-loader.ts"] --> Strapi
CatalogLoader --> CatalogCore["kh-catalog-core.mjs"]
CatalogCore --> Domain["kh-domain-core.mjs"]
CatalogCore --> Aliados["kh-aliados-core.mjs"]
EvidenciasAcl["evidencias-acl.mjs"] --> PrivateStorage["private-storage.mjs"]
```

**Fuentes de diagrama**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Consideraciones de rendimiento

- Usa `Promise.all` para consultas independientes a Strapi, como hace el loader de catálogo.
- Aplica paginación y populate selectivo en las consultas a Strapi.
- Agrupa resultados por clave antes de proyectarlos.
- Evita cálculos costosos en renderizado de páginas; hazlo en loaders o núcleos.
- Usa timeouts en `fetch` para evitar bloqueos indefinidos.
- Mantén los núcleos `.mjs` libres de dependencias pesadas innecesarias.
- Revisa los tiempos de verificación HMAC y SSO en escenarios de alta concurrencia.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

### Error de versión de Node

Si el entorno no cumple `node >= 26`, algunos módulos pueden fallar silenciosamente o con errores confusos. Actualiza Node antes de instalar dependencias.

### Strapi no responde

`src/lib/strapi.ts` lanza errores con código HTTP y fragmento del cuerpo. Verifica `STRAPI_URL` y `STRAPI_TOKEN`. Usa `src/pages/api/health.ts` para diagnosticar rápidamente Strapi y Redis.

### Firma HMAC rechazada

Los motivos posibles son:

- `missing_credentials`
- `invalid_timestamp`
- `timestamp_expired`
- `signature_mismatch`

Revisa `src/lib/hmac.mjs` y `tests/hmac.test.mjs` para entender la ventana de skew y el mensaje canónico.

### Descarga denegada

Verifica primero `src/lib/downloads-acl.mjs` y luego `src/lib/evidencias-acl.mjs`. Confirma que la matrícula esté activa o completada y que el operador tenga `canReviewEvidencias` y alcance por marca o programa.

### Archivo privado no encontrado o ruta inválida

`src/lib/private-storage.mjs` devuelve `404` cuando el archivo no existe y `403` cuando la ruta intenta escapar del directorio permitido. Revisa `sanitizeSegment`, `resolvePrivateFilePath` y `readPrivateFileSafe`.

### Pruebas que fallan por estado compartido

Asegúrate de que cada prueba inicialice sus propios datos y no dependa de estado global. Si necesitas Redis o Strapi, aísla la dependencia o simula su comportamiento.

**Fuentes de sección**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/strapi.ts:57-177](file://src/lib/strapi.ts#L57-L177)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

## Conclusión

El proyecto separa claramente el BFF Astro del backend Strapi. El desarrollo local gira en torno a `npm run dev`, `npm run build`, `npm run preview` y `npm test`. La convención `src/lib` protege la superficie pública mediante módulos ESM `.mjs` con declaraciones `.d.mts` escritas a mano, mientras que los archivos `.ts` de glue conectan esa superficie con Astro, Strapi y las reglas de negocio. Las firmas HMAC, las ACLs y el almacenamiento privado son puntos críticos que deben revisarse antes de cualquier cambio de acceso o descarga. Las pruebas mínimas deben cubrir contratos públicos, estados límite y errores visibles.

## Apéndices

### Checklist mínimo para una contribución

- Cumple `node >= 26`.
- Agrega o actualiza pruebas en `tests/*.test.mjs`.
- Respeta la convención `src/lib/<modulo>.mjs` con `<modulo>.d.mts`.
- No compiles TypeScript sobre `.mjs`.
- Usa `src/lib/strapi.ts` para todas las llamadas a Strapi.
- Aplica ACL antes de servir contenido privado.
- Firma o verifica solicitudes externas con `src/lib/hmac.mjs`.
- Documenta cambios de contrato en `docs/kh-00/`.
- Valida con `npm test` antes de enviar el pull request.

[Esta sección resume buenas prácticas generales y no analiza archivos específicos.]