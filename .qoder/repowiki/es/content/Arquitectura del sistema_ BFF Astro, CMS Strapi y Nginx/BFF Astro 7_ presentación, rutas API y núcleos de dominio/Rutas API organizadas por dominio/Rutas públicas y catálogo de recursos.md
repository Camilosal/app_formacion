# Rutas públicas y catálogo de recursos

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [src/pages/api/public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts)
- [src/pages/api/public/programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts)
- [src/pages/api/public/contextual-guides.ts](file://src/pages/api/public/contextual-guides.ts)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/kh-ecosistema-core.mjs](file://src/lib/kh-ecosistema-core.mjs)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por ruta](#análisis-detallado-por-ruta)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe las rutas API públicas del BFF Astro que exponen el catálogo de recursos, programas y guías contextuales. El sistema está compuesto por dos entornos independientes: un BFF Astro 7 ejecutado con SSR bajo Node.js y adaptador `@astrojs/node`, y un Strapi 5 sobre PostgreSQL. Ambos se sirven detrás de nginx y no deben tratarse como una única aplicación.

Las rutas analizadas aquí son públicas. No requieren autenticación de operador ni de estudiante; su protección principal es el control de origen CORS y la validación estricta de parámetros. Los datos provienen de colecciones aditivas de Strapi y se proyectan mediante módulos de dominio antes de responder al cliente.

El objetivo técnico es documentar:

- La convención canónica de `src/pages/api` que transforma archivos como `public/recursos/index.ts` en `GET /api/public/recursos`.
- Cada endpoint público: método HTTP esperado, parámetros de URL, cuerpo de solicitud cuando aplica, respuestas exitosas, códigos de error habituales y política de autenticación.
- Cómo `kh-catalog-core.mjs` y `kh-catalog-loader.ts` proyectan seis colecciones aditivas sobre Strapi.
- Cómo se calcula `release_readiness`, disponibilidades comerciales y estados editoriales.
- Cómo se mantiene retrocompatibilidad con `/api/public/programas`.
- Ejemplos reales basados en los controladores existentes.
- Errores comunes y recomendaciones de rendimiento para SSR bajo Node 26.

## Estructura del proyecto

La capa de API pública reside en `src/pages/api/public`. Astro traduce esa estructura a rutas HTTP sin necesidad de configuración manual adicional. Por ejemplo:

| Archivo | Ruta expuesta | Método | Responsabilidad |
|---|---|---|---|
| `src/pages/api/public/recursos/index.ts` | `GET /api/public/recursos` | GET | Listado filtrado del catálogo público. |
| `src/pages/api/public/recursos/[slug].ts` | `GET /api/public/recursos/:slug` | GET | Detalle de un recurso público. |
| `src/pages/api/public/programas.ts` | `GET /api/public/programas` | GET | Listado de programas con caché Redis. |
| `src/pages/api/public/programas/[slug].ts` | `GET /api/public/programas/:slug` | GET | Detalle de un programa con caché Redis. |
| `src/pages/api/public/contextual-guides.ts` | `GET /api/public/contextual-guides` | GET | Guías contextuales embebibles. |

El servidor de producción se construye con `output: 'server'` y el adaptador `@astrojs/node` en modo `standalone`, según `astro.config.mjs`. El runtime requiere Node.js mayor o igual a 26.0.0, declarado explícitamente en `engines` de `package.json`.

```mermaid
flowchart LR
Cliente["Cliente externo<br/>navegador o app"] --> Nginx["nginx.conf"]
Nginx --> Astro["BFF Astro 7<br/>SSR @astrojs/node"]
Astro --> Strapi["Strapi 5<br/>PostgreSQL"]
Astro --> Redis["Redis<br/>caché de catálogos y programas"]
```

**Fuentes del diagrama**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

## Componentes principales

### Controladores de ruta pública

Los controladores son funciones `GET` exportadas desde archivos TypeScript dentro de `src/pages/api/public`. Cada uno:

1. Lee `origin` para aplicar políticas CORS restringidas.
2. Extrae parámetros de URL o de ruta.
3. Llama a capas de carga o a Strapi directamente.
4. Devuelve un objeto JSON con campo `ok`.
5. Responde con estado 200, 400, 404 o 500 según corresponda.

Los endpoints de recursos usan `loadPublicCatalog` y `loadPublicResourceDetail`. Los endpoints de programas hacen llamadas directas a Strapi y reutilizan Redis. El endpoint de guías contextuales delega en `buildContextualGuidesResponse`.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)

### Proyección del catálogo

`kh-catalog-core.mjs` define etiquetas, clasificaciones y la proyección segura hacia el contrato público. `projectPublicResource` normaliza marca, categoría, tipo de presentación, licencia, madurez, versiones, activos, ofertas, ediciones abiertas y condiciones de acceso.

`filterPublicResources` aplica filtros de marca, categoría, tipo, modalidad, acceso, disponibilidad, momento, contexto, objetivo, ayuda y búsqueda textual sobre el texto ya proyectado.

`buildCatalogFacets` genera facetas estrictamente a partir de los datos existentes, sin inventar categorías vacías.

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)

### Carga del catálogo

`kh-catalog-loader.ts` realiza seis consultas paralelas a Strapi:

1. `recursos-conocimiento`.
2. `versiones-recurso`.
3. `ofertas-comerciales`.
4. `ediciones-cohortes`.
5. `relaciones-recurso`.
6. `marcas-origen`.

Agrupa versiones, ofertas y ediciones por `documentId`, selecciona la versión vigente, filtra marcas asociadas y llama a `projectPublicResource` para cada recurso. `loadPublicResourceDetail` hace lo mismo para un solo slug, con soporte opcional de vista previa de borrador.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

### Acceso a Strapi

`strapi.ts` centraliza `STRAPI_URL` y `STRAPI_TOKEN`, construye encabezados, serializa filtros anidados, aplica timeouts y lanza errores descriptivos cuando la respuesta no es exitosa. Las rutas públicas dependen de esta capa para todas las lecturas contra Strapi.

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Caché Redis

`redis.ts` implementa conexión perezosa, reintento limitado, degradación silenciosa si Redis falla, y operaciones `cacheGet` y `cacheSet`. Los endpoints de programas usan TTL de 300 segundos; los endpoints de recursos usan `Cache-Control` en la respuesta HTTP.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "BFF Astro"
RecursoLista["GET /api/public/recursos"]
RecursoDetalle["GET /api/public/recursos/:slug"]
ProgramaLista["GET /api/public/programas"]
ProgramaDetalle["GET /api/public/programas/:slug"]
GuiaContextual["GET /api/public/contextual-guides"]
end
subgraph "Capa de dominio"
CatalogCore["kh-catalog-core.mjs"]
CatalogLoader["kh-catalog-loader.ts"]
DomainCore["kh-domain-core.mjs"]
EcosistemaCore["kh-ecosistema-core.mjs"]
end
subgraph "Infraestructura"
StrapiLib["lib/strapi.ts"]
RedisLib["lib/redis.ts"]
Strapi["Strapi 5"]
Redis["Redis"]
end
RecursoLista --> CatalogLoader
RecursoDetalle --> CatalogLoader
ProgramaLista --> StrapiLib
ProgramaDetalle --> StrapiLib
GuiaContextual --> EcosistemaCore
CatalogLoader --> CatalogCore
CatalogCore --> DomainCore
CatalogLoader --> StrapiLib
StrapiLib --> Strapi
ProgramaLista --> RedisLib
ProgramaDetalle --> RedisLib
RedisLib --> Redis
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Análisis detallado por ruta

### GET /api/public/recursos

#### Propósito

Devuelve el catálogo público de recursos después de cargar, agrupar, proyectar y filtrar seis colecciones aditivas de Strapi.

#### Autenticación

Pública. No requiere sesión de operador ni de estudiante.

#### Parámetros de consulta

| Parámetro | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `q` | string | No | Búsqueda textual sobre título, subtítulo, resumen, nombre de marca, categoría, tipo, objetivos y competencias. |
| `marca` | string | No | Filtra por `marca.slug`. |
| `categoria` | string | No | Filtra por `categoria.slug`. |
| `tipo` | string | No | Filtra por `tipoRecurso`. |
| `modalidad` | string | No | Filtra por `modalidadEntrega`. |
| `acceso` | string | No | Filtra por `condicionAcceso`. |
| `disponibilidad` | string | No | Filtra por `estadoDisponibilidadVisible`. |
| `momento` | string | No | Coincide con cualquier valor de `momentosNecesidad`. |
| `contexto` | string | No | Coincide con cualquier valor de `contextosUso`. |
| `objetivo` | string | No | Coincide con cualquier valor de `objetivosAplicacion`. |
| `ayuda` | string | No | Filtra por `modalidadAyudaInmediata`. |

#### Cuerpo de solicitud

No aplica. Es una petición GET sin cuerpo.

#### Respuesta exitosa

Estado `200`. El cuerpo contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito. |
| `total` | Número de elementos después de filtrar. |
| `totalCatalogo` | Número total de elementos proyectados antes de filtrar. |
| `items` | Lista de recursos proyectados por `projectPublicResource`. |
| `facets` | Facetas calculadas por `buildCatalogFacets`. |

Los encabezados incluyen `Content-Type: application/json; charset=utf-8` y `Cache-Control: public, max-age=30, stale-while-revalidate=120`. Si `Origin` coincide con la lista permitida, se añade `Access-Control-Allow-Origin` y `Vary: Origin`.

#### Códigos de error

| Estado | Condición | Cuerpo relevante |
|---|---|---|
| `500` | Excepción durante carga o proyección | `{ ok: false, error: mensaje }` |

#### Ejemplo real basado en el controlador

Solicitud:

```text
GET /api/public/recursos?q=agroecología&categoria=agricultura_sostenible&disponibilidad=disponible
```

Respuesta esperada:

```json
{
  "ok": true,
  "total": 12,
  "totalCatalogo": 210,
  "items": [],
  "facets": {
    "marcas": [],
    "categorias": [],
    "tipos": [],
    "modalidades": [],
    "accesos": [],
    "disponibilidades": [],
    "momentos": [],
    "contextos": [],
    "objetivos": [],
    "ayudas": []
  }
}
```

El cuerpo muestra la forma real devuelta por el controlador; `items` y `facets` contienen datos reales solo cuando Strapi devuelve recursos coincidentes.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "API Route /api/public/recursos"
participant Loader as "kh-catalog-loader.ts"
participant Core as "kh-catalog-core.mjs"
participant Strapi as "Strapi 5"
Cliente->>Astro : GET /api/public/recursos?query
Astro->>Loader : loadPublicCatalog()
Loader->>Strapi : 6 consultas paralelas
Strapi-->>Loader : recursos, versiones, ofertas, ediciones, relaciones, marcas
Loader->>Core : projectPublicResource(...)
Core-->>Loader : recurso proyectado
Loader-->>Astro : items y facets
Astro->>Astro : filterPublicResources(query)
Astro-->>Cliente : 200 con ok, total, items y facets
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-453](file://src/lib/kh-catalog-core.mjs#L169-L453)

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:368-453](file://src/lib/kh-catalog-core.mjs#L368-L453)

### GET /api/public/recursos/:slug

#### Propósito

Devuelve el detalle de un recurso público, incluyendo la versión vigente, activos seguros y relación con programa de aprendizaje.

#### Autenticación

Pública.

#### Parámetros de ruta

| Parámetro | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `slug` | string | Sí | Se trimsea inmediatamente. Si está vacío, responde `400`. |

#### Cuerpo de solicitud

No aplica.

#### Respuesta exitosa

Estado `200`. El cuerpo contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito. |
| `recurso` | Objeto proyectado por `projectPublicResource`. |
| `activos` | Activos del recurso sin `downloadUrl`; incluye `assetKey`, `titulo`, `rolEntregable`, `formato`, `tamanoBytes` y `esPrincipal`. |

#### Códigos de error

| Estado | Condición | Cuerpo relevante |
|---|---|---|
| `400` | `slug` vacío o solo espacios | `{ ok: false, error: 'slug requerido' }` |
| `404` | No se encuentra recurso público | `{ ok: false, error: 'Recurso no encontrado', code: 'not_found' }` |
| `500` | Error interno | `{ ok: false, error: mensaje }` |

#### Ejemplo real basado en el controlador

Solicitud:

```text
GET /api/public/recursos/guia-manejo-suelos
```

Respuesta exitosa:

```json
{
  "ok": true,
  "recurso": {},
  "activos": []
}
```

Respuesta `404`:

```json
{
  "ok": false,
  "error": "Recurso no encontrado",
  "code": "not_found"
}
```

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

### GET /api/public/programas

#### Propósito

Devuelve listados de programas públicos con categorías, marcas activas y ediciones visibles. Usa caché Redis por combinación de filtros.

#### Autenticación

Pública.

#### Parámetros de consulta

| Parámetro | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `categoria` | string | No | Filtra por categoría resuelta. |
| `marca` | string | No | Envía filtro `marca.slug` a Strapi. |
| `modalidad` | string | No | Envía filtro `modalidad` a Strapi. |
| `nivel` | string | No | Envía filtro `nivel` a Strapi. |
| `gratis` | string | No | `true` envía `requiere_pago = false`; `false` envía `requiere_pago = true`. |

#### Cuerpo de solicitud

No aplica.

#### Respuesta exitosa

Estado `200`. El cuerpo contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito. |
| `categorias` | Categorías de marketplace definidas en `tema-marca`. |
| `marcas` | Marcas activas cargadas desde Strapi. |
| `data` | Programas mapeados. |
| `total` | Número de programas en `data`. |

Cada programa incluye campos como `documentId`, `slug`, `titulo`, `subtitulo`, `descripcion_corta`, `modalidad`, `nivel`, `nivel_acceso`, `requiere_pago`, `precio_cop`, `moneda`, `certificable`, `horas_certificadas`, `portadaUrl`, `categoria`, `marca`, `ediciones` y `reservas_recurso_slug`.

#### Códigos de error

| Estado | Condición | Cuerpo relevante |
|---|---|---|
| `500` | Error al consultar Strapi | `{ ok: false, error: mensaje }` |

#### Ejemplo real basado en el controlador

Solicitud:

```text
GET /api/public/programas?marca=iwage_granja&gratis=true
```

Respuesta exitosa:

```json
{
  "ok": true,
  "categorias": [],
  "marcas": [],
  "data": [],
  "total": 0
}
```

**Fuentes de sección**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)

### GET /api/public/programas/:slug

#### Propósito

Devuelve el detalle completo de un programa, incluyendo marca, ediciones abiertas y módulos ordenados con lecciones limitadas a campos necesarios.

#### Autenticación

Pública.

#### Parámetros de ruta

| Parámetro | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `slug` | string | Sí | Se trimsea. Si está vacío, responde `400`. |

#### Cuerpo de solicitud

No aplica.

#### Respuesta exitosa

Estado `200`. El cuerpo contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito. |
| `data.documentId` | Identificador del programa. |
| `data.slug` | Slug canónico. |
| `data.titulo` | Título visible. |
| `data.subtitulo` | Subtítulo opcional. |
| `data.descripcion_corta` | Descripción corta opcional. |
| `data.descripcion` | Descripción completa opcional. |
| `data.modalidad` | Modalidad de entrega. |
| `data.nivel` | Nivel pedagógico. |
| `data.nivel_acceso` | Nivel de acceso. |
| `data.requiere_pago` | Booleano derivado de `requiere_pago`. |
| `data.precio_cop` | Precio en pesos colombianos o `null`. |
| `data.moneda` | Moneda, por defecto `COP`. |
| `data.reservas_recurso_slug` | Slug de reserva, con valor por defecto `frm-${slug}`. |
| `data.url_vitrina_origen` | Vitrina externa opcional. |
| `data.certificable` | Booleano. |
| `data.horas_certificadas` | Horas certificadas opcionales. |
| `data.marca` | Marca asociada. |
| `data.ediciones` | Ediciones filtradas por `abierta` o `en_curso`. |
| `data.modulos` | Módulos ordenados con lecciones limitadas. |

#### Códigos de error

| Estado | Condición | Cuerpo relevante |
|---|---|---|
| `400` | `slug` vacío | `{ ok: false, error: 'slug requerido' }` |
| `404` | Programa no encontrado | `{ ok: false, error: 'Programa no encontrado' }` |
| `500` | Error interno | `{ ok: false, error: mensaje }` |

#### Ejemplo real basado en el controlador

Solicitud:

```text
GET /api/public/programas/agroecologia-aplicada
```

Respuesta exitosa:

```json
{
  "ok": true,
  "data": {}
}
```

Respuesta `404`:

```json
{
  "ok": false,
  "error": "Programa no encontrado"
}
```

**Fuentes de sección**
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

### GET /api/public/contextual-guides

#### Propósito

Devuelve guías contextuales embebibles para aplicaciones hermanas. Filtra por marca, contexto, slugs explícitos y límite.

#### Autenticación

Pública.

#### Parámetros de consulta

| Parámetro | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `marca` | string | No | Filtra por slug o substring de marca. |
| `contexto` | string | No | Busca coincidencia parcial en contextos, título o resumen. |
| `slugs` | string | No | Lista separada por comas. |
| `limit` | number | No | Valor entre 1 y 20; por defecto 6. |

#### Cuerpo de solicitud

No aplica.

#### Respuesta exitosa

Estado `200`. El cuerpo contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito. |
| `total` | Número de guías devueltas. |
| `guias` | Lista proyectada por `buildContextualGuidesResponse`. |

#### Códigos de error

| Estado | Condición | Cuerpo relevante |
|---|---|---|
| `500` | Error al consultar Strapi o construir respuesta | `{ ok: false, error: mensaje }` |

#### Ejemplo real basado en el controlador

Solicitud:

```text
GET /api/public/contextual-guides?marca=iwage_granja&contexto=campo&limit=3
```

Respuesta exitosa:

```json
{
  "ok": true,
  "total": 3,
  "guias": []
}
```

**Fuentes de sección**
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/lib/kh-ecosistema-core.mjs:135-193](file://src/lib/kh-ecosistema-core.mjs#L135-L193)

## Análisis de dependencias

Las rutas públicas dependen de tres capas claras:

1. **Controladores de ruta**: reciben la petición, aplican CORS, validan slugs y formatean la respuesta.
2. **Capa de dominio y carga**: `kh-catalog-core.mjs`, `kh-catalog-loader.ts`, `kh-domain-core.mjs` y `kh-ecosistema-core.mjs`.
3. **Capa de infraestructura**: `strapi.ts` para HTTP contra Strapi y `redis.ts` para caché local.

```mermaid
graph LR
PublicRecursosIndex["public/recursos/index.ts"] --> CatalogLoader["kh-catalog-loader.ts"]
PublicRecursosSlug["public/recursos/[slug].ts"] --> CatalogLoader
PublicProgramas["public/programas.ts"] --> StrapiLib["strapi.ts"]
PublicProgramasSlug["public/programas/[slug].ts"] --> StrapiLib
PublicGuides["public/contextual-guides.ts"] --> EcosistemaCore["kh-ecosistema-core.mjs"]
CatalogLoader --> CatalogCore["kh-catalog-core.mjs"]
CatalogCore --> DomainCore["kh-domain-core.mjs"]
CatalogLoader --> StrapiLib
PublicProgramas --> RedisLib["redis.ts"]
PublicProgramasSlug --> RedisLib
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-domain-core.mjs:1-260](file://src/lib/kh-domain-core.mjs#L1-L260)
- [src/lib/kh-ecosistema-core.mjs:1-220](file://src/lib/kh-ecosistema-core.mjs#L1-L220)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Proyección de seis colecciones aditivas

El loader agrupa datos por `documentId` y construye un recurso público a partir de:

1. `recursos-conocimiento`.
2. `versiones-recurso`.
3. `ofertas-comerciales`.
4. `ediciones-cohortes`.
5. `relaciones-recurso`.
6. `marcas-origen`.

Esto permite que un recurso tenga versiones, ofertas, ediciones y relaciones sin duplicar contenido editorial.

```mermaid
flowchart TD
Start["Entrada: slug o listado"] --> Load["Consultas paralelas a Strapi"]
Load --> Group["Agrupar por documentId"]
Group --> Filter["Filtrar recursos publicados y marcas públicas"]
Filter --> SelectVersion["Seleccionar versión vigente"]
SelectVersion --> Project["projectPublicResource"]
Project --> Readiness["evaluateReleaseReadiness"]
Readiness --> Offers["Calcular disponibilidades por oferta"]
Offers --> Facets["buildCatalogFacets"]
Facets --> Response["Respuesta pública"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-453](file://src/lib/kh-catalog-core.mjs#L169-L453)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

### Cálculo de release_readiness, disponibilidades y estados editoriales

`evaluateReleaseReadiness` en `kh-domain-core.mjs` acumula bloqueadores hasta decidir si un recurso es adquirible. Los factores evaluados incluyen:

- Estado editorial del recurso.
- Licencia definida.
- Versión vigente publicada.
- Oferta comercial disponible.
- Política de versión definida.
- Activos privados obligatorios para tipos descargables.

`projectPublicResource` convierte ese resultado en:

- `adquirible`.
- `estadoDisponibilidadVisible`.
- `disponibilidadLabel`.
- `condicionAcceso`.
- `condicionAccesoLabel`.
- `precioCop`.
- `moneda`.
- Lista de ofertas visibles sin preventa activa.

Los estados editoriales válidos están declarados en `kh-domain-core.mjs`. El loader solo incluye recursos con estado `publicado` o `en_actualizacion`.

```mermaid
flowchart TD
Entrada["evaluateReleaseReadiness"] --> Editorial{"recurso.publicado?"}
Editorial --> |No| Bloqueador1["recurso_no_publicado"]
Editorial --> |Sí| Licencia{"licencia_tipo presente?"}
Licencia --> |No| Bloqueador2["licencia_no_definida"]
Licencia --> |Sí| Version{"versionVigente publicada y vigente?"}
Version --> |No| Bloqueador3["sin_version_vigente_publicada"]
Version --> |Sí| Oferta{"oferta comercial presente?"}
Oferta --> |No| Bloqueador4["sin_oferta_comercial"]
Oferta --> Disponibilidad{"disponibilidad_comercial == disponible?"}
Disponibilidad --> |No| Bloqueador5["bloqueador por disponibilidad"]
Disponibilidad --> |Sí| Scope{"version_scope definido?"}
Scope --> |No| Bloqueador6["politica_version_no_definida"]
Scope --> |Sí| Activos{"activos privados obligatorios?"}
Activos --> |No| Bloqueador7["sin_activos_privados_reales"]
Activos --> |Sí| Aceptado["adquirible = true"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:27-38](file://src/lib/kh-domain-core.mjs#L27-L38)
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-catalog-loader.ts:82-118](file://src/lib/kh-catalog-loader.ts#L82-L118)

### Retrocompatibilidad con /api/public/programas

La ruta `GET /api/public/programas` mantiene compatibilidad con consumidores existentes porque:

- Expone `ok`, `categorias`, `marcas`, `data` y `total`.
- Mantiene campos históricos como `documentId`, `slug`, `titulo`, `subtitulo`, `descripcion_corta`, `modalidad`, `nivel`, `nivel_acceso`, `requiere_pago`, `precio_cop`, `moneda`, `certificable`, `horas_certificadas`, `portadaUrl`, `categoria`, `marca` y `ediciones`.
- Deriva `categoria` mediante `resolveProgramaCategoria`.
- Deriva `portadaUrl` mediante `resolveProgramaCover`.
- Filtra ediciones por `abierta` o `en_curso`.
- Calcula `reservas_recurso_slug` con valores por defecto cuando faltan.

La ruta `GET /api/public/programas/:slug` mantiene compatibilidad al devolver `data.documentId`, `data.slug`, `data.titulo`, `data.reservas_recurso_slug` y estructuras de `data.ediciones` y `data.modulos` compatibles con contratos anteriores.

**Fuentes de sección**
- [src/pages/api/public/programas.ts:67-130](file://src/pages/api/public/programas.ts#L67-L130)
- [src/pages/api/public/programas/[slug].ts:69-131](file://src/pages/api/public/programas/[slug].ts#L69-L131)

## Consideraciones de rendimiento

### SSR bajo Node 26

El proyecto declara `engines.node >= 26.0.0`. El servidor de producción usa `output: 'server'` y el adaptador `@astrojs/node` en modo `standalone`. Esto implica que cada proceso Node sirve el BFF directamente tras el build.

Para SSR eficiente:

1. Mantener las consultas paralelas actuales. El loader ya hace `Promise.all` sobre seis colecciones.
2. Evitar populate excesivo en rutas públicas. El detalle de programa ya limita campos de lecciones a `titulo`, `slug`, `orden`, `duracion_minutos` y `es_preview_gratis`.
3. Usar paginación pequeña cuando sea posible. El listado de programas usa `pageSize: 100`; el detalle usa `pageSize: 1`.
4. Reutilizar Redis para listas de programas. El key incluye categoría, marca, modalidad, nivel y gratis.
5. Aplicar `Cache-Control` corto en respuestas públicas. Los recursos usan `max-age=30` con `stale-while-revalidate=120`.
6. Validar temprano `slug` antes de llamar a Strapi. El endpoint de recurso ya responde `400` si el slug está vacío.
7. Limitar resultados de guías contextuales. `buildContextualGuidesResponse` aplica `limit` entre 1 y 20.

### Caché

Redis es opcional. Si la conexión falla, `getRedis` marca `connectionFailed` y las operaciones de caché regresan silenciosamente a null. Eso protege la ruta pública, pero puede aumentar la carga sobre Strapi.

Recomendaciones:

- Verificar `REDIS_URL` y `REDIS_KEY_PREFIX` en producción.
- Monitorear fallos de Redis independientemente de la disponibilidad de Strapi.
- Invalidar claves específicas cuando cambien programas o catálogos.
- No confiar en Redis como fuente de verdad; siempre debe poder servir la ruta sin él.

### Proyección mínima

`projectPublicResource` ya elimina preventas activas, sanitiza activos, filtra productores inactivos y deriva etiquetas a partir de mapas conocidos. Para mejorar aún más el rendimiento:

- No expandir campos innecesarios en `populate`.
- Mantener `fields` explícito en lecciones de programa.
- Evitar copiar objetos completos de Strapi al payload público.
- Reutilizar `buildCatalogFacets` únicamente cuando el frontend necesite filtros dinámicos.

### Validación temprana de slugs

El endpoint de recurso valida `slug.trim()` antes de cargar el detalle. El endpoint de programa también valida `slug.trim()`. Esta validación temprana evita llamadas costosas a Strapi con identificadores inválidos.

**Fuentes de sección**
- [package.json:36-38](file://package.json#L36-L38)
- [astro.config.mjs:6-10](file://astro.config.mjs#L6-L10)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [src/lib/kh-catalog-loader.ts:47-57](file://src/lib/kh-catalog-loader.ts#L47-L57)
- [src/pages/api/public/recursos/[slug].ts:24-32](file://src/pages/api/public/recursos/[slug].ts#L24-L32)
- [src/pages/api/public/programas/[slug].ts:25-33](file://src/pages/api/public/programas/[slug].ts#L25-L33)

## Guía de solución de problemas

### Recursos no encontrados

Si `loadPublicResourceDetail` no encuentra un recurso publicado, o si el recurso tiene estado editorial diferente a `publicado` o `en_actualizacion`, la ruta responde `404` con `code: 'not_found'`.

Posibles causas:

- El recurso está en `borrador`, `revision_tecnica`, `revision_editorial`, `archivado` o `retirado`.
- La marca asociada no es pública según `isPartnerBrandPublic`.
- El slug no existe en Strapi.

### Versiones no accesibles

Un recurso puede existir pero no ser adquirible si:

- No hay versión vigente publicada.
- La oferta comercial no está en estado `disponible`.
- La oferta está marcada como `preventa`.
- Falta `version_scope`.
- Falta licencia.
- Falta activo privado obligatorio para tipos descargables.

En esos casos, `adquirible` es `false` y `estadoDisponibilidadVisible` refleja el bloqueador dominante.

### Fallos de conexión a Strapi

`strapiFetch` lanza un error con el código HTTP y los primeros caracteres del cuerpo cuando la respuesta no es exitosa. Los controladores capturan la excepción y responden `500` con `ok: false`.

Posibles causas:

- `STRAPI_URL` incorrecta.
- `STRAPI_TOKEN` ausente o inválido.
- Timeout de 10 segundos superado.
- Strapi caído o sobrecargado.
- Filtro inválido rechazado por Strapi.

### Fallos de caché Redis

Si Redis no responde, `cacheGet` devuelve `null` y la ruta vuelve a consultar Strapi. Si `cacheSet` falla, se ignora el error. Esto mantiene disponibilidad, pero puede generar picos de tráfico contra Strapi.

### Problemas de CORS

Los orígenes permitidos son:

- `https://*.iwage.co`
- `https://www.espaciosplus.com`
- `https://camilosaldarriaga.com`
- `http://127.0.0.1:*`
- `http://localhost:*`

Si un cliente recibe `Access-Control-Allow-Origin` inconsistente, verifica que `Origin` coincida exactamente con la expresión regular y que la respuesta incluya `Vary: Origin`.

### Recomendaciones operativas

1. Registrar el campo `error` de las respuestas `500`.
2. Inspeccionar `state.editorial` y `versionVigente.estado` antes de exponer un recurso.
3. Validar `version_scope` y `disponibilidad_comercial` en el panel de Strapi.
4. Verificar `STRAPI_TOKEN` y `REDIS_URL` en el entorno de despliegue.
5. Usar `GET /api/public/recursos/:slug` para pruebas unitarias de slug único.
6. Usar `GET /api/public/recursos` con filtros pequeños para pruebas de catálogo.

**Fuentes de sección**
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)
- [src/lib/redis.ts:47-66](file://src/lib/redis.ts#L47-L66)
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/pages/api/public/programas.ts:137-143](file://src/pages/api/public/programas.ts#L137-L143)
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)

## Conclusión

Las rutas públicas del BFF Astro exponen un catálogo seguro, predecible y compatible con contratos existentes. La convención canónica de `src/pages/api` convierte archivos TypeScript en rutas HTTP sin configuración manual. Los controladores delegan la lógica pesada en `kh-catalog-loader.ts` y `kh-catalog-core.mjs`, que proyectan seis colecciones aditivas de Strapi en un contrato público limpio.

Los puntos críticos son:

- `release_readiness` depende de estado editorial, licencia, versión vigente, oferta comercial, política de versión y activos privados.
- Las disponibilidades comerciales excluyen preventas activas y derivan `condicionAcceso` de la oferta principal.
- Los estados editoriales válidos están centralizados en `kh-domain-core.mjs`.
- Redis mejora el rendimiento de `/api/public/programas`, pero no es obligatorio.
- La retrocompatibilidad se mantiene mediante campos históricos y valores por defecto en programas.
- La seguridad pública se apoya en CORS restrictivo, validación temprana de slugs y proyección mínima.

Para producción bajo Node 26, la prioridad debe ser mantener consultas paralelas, limitar populate, validar slugs antes de Strapi, usar caché Redis con degradación silenciosa y registrar errores de Strapi sin exponer detalles internos al cliente.