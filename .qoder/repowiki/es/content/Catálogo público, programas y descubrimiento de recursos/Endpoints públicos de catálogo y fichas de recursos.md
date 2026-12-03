# Endpoints públicos de catálogo y fichas de recursos

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [src/pages/api/public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/components/recurso/ResourceCard.astro](file://src/components/recurso/ResourceCard.astro)
- [src/components/recurso/AvailabilityBadge.astro](file://src/components/recurso/AvailabilityBadge.astro)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el catálogo público](#estructura-del-proyecto-relacionada-con-el-católogo-público)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe los endpoints públicos de descubrimiento de recursos del portal de formación:

- `GET /api/public/recursos`
- `GET /api/public/recursos/[slug]`

Estos puntos de entrada no exponen directamente Strapi. En su lugar, Astro actúa como capa de presentación y seguridad, carga un catálogo proyectado desde Strapi mediante `kh-catalog-loader.ts`, aplica reglas públicas en `kh-catalog-core.mjs` y devuelve respuestas JSON limpias para el frontend y para páginas SSR como `explorar.astro`.

El objetivo es que cualquier cliente autorizado por CORS pueda explorar marcas, tipos de recurso, niveles de madurez, estados editoriales, disponibilidades comerciales, relaciones semánticas y campos de versión sin recibir rutas internas, secretos ni lógica sensible.

## Estructura del proyecto relacionada con el catálogo público

Los archivos relevantes se organizan en tres capas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Rutas públicas | `src/pages/api/public/recursos/index.ts` | Recibe solicitudes HTTP, valida origen CORS, invoca el cargador y filtra resultados. |
| Rutas públicas por slug | `src/pages/api/public/recursos/[slug].ts` | Resuelve una ficha canónica por `slug`, rechaza borradores cuando corresponde y oculta claves de descarga. |
| Transporte a Strapi | `src/lib/strapi.ts` | Construye encabezados, firma opcional con token, construye consultas y maneja errores HTTP. |
| Proyección pública | `src/lib/kh-catalog-core.mjs` | Traduce colecciones aditivas al contrato público, calcula disponibilidad y etiquetas. |
| Carga centralizada | `src/lib/kh-catalog-loader.ts` | Reúne versiones, ofertas, ediciones, relaciones y marcas; agrupa por recurso y llama a la proyección. |
| Reglas de dominio | `src/lib/kh-domain-core.mjs` | Define tipos, niveles, estados, ámbitos de versión, grafo de relaciones y evaluación de `release_readiness`. |
| Página exploradora | `src/pages/explorar.astro` | Usa el mismo cargador y filtro para renderizar SSR sin exponer lógica interna. |
| Tarjeta de recurso | `src/components/recurso/ResourceCard.astro` | Muestra título, tipo, versión vigente, categoría y estado de adquisición. |
| Insignia de disponibilidad | `src/components/recurso/AvailabilityBadge.astro` | Decide visualmente si un recurso es gratuito, de pago o está en preparación. |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> RutaCatalogo["Ruta GET /api/public/recursos"]
Cliente --> RutaFicha["Ruta GET /api/public/recursos/[slug]"]
Explorar["Página explorar.astro"] --> Cargador["kh-catalog-loader.ts"]
RutaCatalogo --> Cargador
RutaFicha --> Cargador
Cargador --> Transporte["strapi.ts"]
Cargador --> Proyeccion["kh-catalog-core.mjs"]
Proyeccion --> Dominio["kh-domain-core.mjs"]
Proyeccion --> Marca["kh-aliados-core.mjs"]
Proyeccion --> Categoria["categorias-marketplace.mjs"]
Transport["Strapi 5"] --> Transporte
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

**Fuentes de la sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/pages/explorar.astro:1-271](file://src/pages/explorar.astro#L1-L271)

## Componentes principales

### Ruta de listado público

La ruta `GET /api/public/recursos` lee los parámetros de consulta, carga el catálogo público y aplica filtros locales sobre datos ya proyectados. Devuelve un objeto con `ok`, `total`, `totalCatalogo`, `items` y `facets`.

Parámetros admitidos:

| Parámetro | Uso | Comportamiento |
|---|---|---|
| `q` | Búsqueda textual | Busca en título, subtítulo, resumen, nombre de marca, nombre de categoría, etiqueta de tipo, objetivos aplicados y competencias. |
| `marca` | Filtro canónico | Compara exactamente con `item.marca.slug`. |
| `categoria` | Filtro canónico | Compara exactamente con `item.categoria.slug`. |
| `tipo` | Tipo de recurso | Compara exactamente con `item.tipoRecurso`. |
| `modalidad` | Modalidad de entrega | Compara exactamente con `item.modalidadEntrega`. |
| `acceso` | Condición de acceso | Compara exactamente con `item.condicionAcceso`. |
| `disponibilidad` | Estado visible | Compara exactamente con `item.estadoDisponibilidadVisible`. |
| `momento` | Momento de necesidad | Coincide si el valor está dentro de `item.momentosNecesidad`. |
| `contexto` | Contexto de uso | Coincide si el valor está dentro de `item.contextosUso`. |
| `objetivo` | Objetivo de aplicación | Coincide si el valor está dentro de `item.objetivosAplicacion`. |
| `ayuda` | Ayuda inmediata | Compara exactamente con `item.modalidadAyudaInmediata`. |

CORS permite orígenes específicos bajo `iwage.co`, `espaciosplus.com` y `camilosaldarriaga.com`, además de `localhost` y `127.0.0.1`. La respuesta incluye `Cache-Control: public, max-age=30, stale-while-revalidate=120`.

### Ruta de ficha pública

La ruta `GET /api/public/recursos/[slug]` requiere un `slug` no vacío. Si falta, responde `400`. Si no encuentra un recurso público, responde `404` con código `not_found`. Si encuentra un recurso pero no cumple publicación mínima, la función de detalle devuelve `null` y la ruta también responde `404`.

La respuesta contiene:

| Campo | Descripción |
|---|---|
| `ok` | Indica éxito o error. |
| `recurso` | Ficha pública proyectada por `projectPublicResource`. |
| `activos` | Lista de activos sanitizados sin `downloadUrl` crudo. |

Las claves de descarga privada no se exponen directamente. Los activos privados usan rutas relativas `/api/assets/{assetKey}/download`, gestionadas por ACL fuera de esta documentación.

### Proyección pública

`projectPublicResource` transforma datos crudos de Strapi en un contrato seguro. Las decisiones clave son:

- Filtra ofertas con `disponibilidad_comercial === 'preventa'` de la lista visible.
- Selecciona una oferta principal respetando prioridad por `es_principal` y disponibilidad.
- Calcula `readiness` con `evaluateReleaseReadiness`.
- Deriva `condicionAcceso` como `gratuito`, `suscripcion` o `pago`.
- Expone solo versiones con `estado === 'publicada'`, ordenadas por semver descendente.
- Sanitiza activos y productores.
- Normaliza categoría, marca, nivel, licencia, madurez y relaciones.

### Carga centralizada

`loadPublicCatalog` hace seis llamadas paralelas a Strapi:

1. `recursos-conocimiento` publicados.
2. `versiones-recurso`.
3. `ofertas-comerciales`.
4. `ediciones-cohortes` publicadas.
5. `relaciones-recurso`.
6. `marcas-origen` activas.

Agrupa versiones, ofertas y ediciones por `documentId`, resuelve la versión vigente y proyecta cada recurso. Luego construye facetas estrictamente a partir de los datos existentes.

`loadPublicResourceDetail` resuelve una ficha por `slug`, verifica editorial y marca pública, obtiene versiones, ofertas, ediciones, relaciones entrantes y salientes, y programa asociado. Para fichas públicas, `allowDraft` es `false`, por lo que un recurso sin publicación mínima no se expone.

### Evaluación de disponibilidad

`evaluateReleaseReadiness` bloquea la adquisición cuando:

- El recurso no tiene `estado_editorial === 'publicado'`.
- No tiene `licencia_tipo`.
- No hay versión vigente publicada.
- No hay oferta comercial.
- La oferta está en `preventa` en V1.
- La oferta no está en `disponible`.
- La oferta no define `version_scope`.
- Un recurso descargable no tiene activos privados reales obligatorios.
- Un taller, evento o actividad no tiene ediciones abiertas o en curso.

Si hay bloqueadores, `estadoDisponibilidadVisible` puede ser `proximamente`, `en_preparacion` o `temporalmente_no_disponible`.

**Fuentes de la sección**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-catalog-core.mjs:409-452](file://src/lib/kh-catalog-core.mjs#L409-L452)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-loader.ts:127-300](file://src/lib/kh-catalog-loader.ts#L127-L300)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Astro as "Astro API Route"
participant Loader as "kh-catalog-loader.ts"
participant Core as "kh-catalog-core.mjs"
participant Domain as "kh-domain-core.mjs"
participant Strapi as "Strapi 5"
Navegador->>Astro : "GET /api/public/recursos?marca=..."
Astro->>Loader : "loadPublicCatalog()"
Loader->>Strapi : "Recursos, versiones, ofertas, ediciones, relaciones, marcas"
Strapi-->>Loader : "Datos crudos paginados"
Loader->>Core : "projectPublicResource(...)"
Core->>Domain : "evaluateReleaseReadiness(...)"
Domain-->>Core : "{eligible, blockers, estadoDisponibilidadVisible}"
Core-->>Loader : "Items proyectados y facetas"
Loader-->>Astro : "{items, facets, marcas}"
Astro->>Astro : "filterPublicResources(...)"
Astro-->>Navegador : "JSON con ok, total, items, facets"
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/lib/kh-catalog-loader.ts:24-125](file://src/lib/kh-catalog-loader.ts#L24-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

## Análisis detallado por componente

### Ruta de listado público

La ruta implementa protección básica por origen y caché de navegador. No valida autenticación porque el contrato público ya excluye borradores, preventa activa y marcas no públicas antes de devolver datos.

```mermaid
flowchart TD
Inicio["Solicitud GET /api/public/recursos"] --> Origen["Leer encabezado Origin"]
Origen --> Cargar["loadPublicCatalog()"]
Cargar --> Filtrar["filterPublicResources(items, query)"]
Filtrar --> Respuesta["Devolver {ok, total, totalCatalogo, items, facets}"]
Cargar --> Error["Capturar excepción"]
Error --> ErrorRespuesta["Devolver {ok:false, error} con estado 500"]
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)

**Fuentes de la sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)

### Ruta de ficha pública

La ruta valida el `slug`, carga el detalle público y elimina claves sensibles antes de responder.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Ruta as "[slug].ts"
participant Loader as "loadPublicResourceDetail"
participant Proyecto as "projectPublicResource"
participant Frontend as "Frontend"
Cliente->>Ruta : "GET /api/public/recursos/{slug}"
Ruta->>Ruta : "Validar slug no vacío"
Ruta->>Loader : "loadPublicResourceDetail(slug, {allowDraft : false})"
Loader->>Proyecto : "Proyectar recurso, versiones, ofertas, ediciones, relaciones"
Proyecto-->>Loader : "Ficha pública segura"
Loader-->>Ruta : "Detalle o null"
Ruta->>Ruta : "Eliminar downloadUrl crudo de activos"
Ruta-->>Cliente : "200 con recurso y activos"
Ruta-->>Cliente : "404 not_found si no es público"
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:127-300](file://src/lib/kh-catalog-loader.ts#L127-L300)

**Fuentes de la sección**
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)

### Proyección del modelo público

`projectPublicResource` es el punto donde las seis colecciones aditivas se convierten en un único contrato público.

```mermaid
classDiagram
class KhCatalogCore {
+RESOURCE_TYPE_LABELS
+DELIVERY_MODALITY_LABELS
+LICENSE_LABELS
+MATURITY_LABELS
+VERSION_SCOPE_LABELS
+AVAILABILITY_LABELS
+ACCESS_CONDITION_LABELS
+classifyResourcePresentation(tipoRecurso)
+projectPublicResource(params)
+buildCatalogFacets(items)
+filterPublicResources(items, query)
}
class KhDomainCore {
+evaluateReleaseReadiness(params)
+compareSemver(a, b)
+validateRelationGraph(params)
}
class KhCatalogLoader {
+loadPublicCatalog()
+loadPublicResourceDetail(slug, options)
}
class StrapiTransport {
+strapiFetch(endpoint, query)
+buildStrapiQuery(query)
}
KhCatalogLoader --> StrapiTransport : "usa"
KhCatalogLoader --> KhCatalogCore : "proyecta"
KhCatalogCore --> KhDomainCore : "evalúa disponibilidad"
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

**Fuentes de la sección**
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-catalog-core.mjs:371-404](file://src/lib/kh-catalog-core.mjs#L371-L404)
- [src/lib/kh-catalog-core.mjs:409-452](file://src/lib/kh-catalog-core.mjs#L409-L452)

### Carga centralizada del catálogo

`loadPublicCatalog` centraliza la carga para evitar llamadas dispersas y aplicar reglas de publicación antes de proyectar. Agrupa datos por `documentId`, selecciona la versión vigente y construye relaciones salientes.

```mermaid
flowchart TD
Inicio["loadPublicCatalog()"] --> Llamadas["Promise.all de seis colecciones"]
Llamadas --> Versiones["Agrupar versiones por recurso"]
Llamadas --> Ofertas["Agrupar ofertas por recurso"]
Llamadas --> Ediciones["Agrupar ediciones por recurso y programa"]
Llamadas --> Relaciones["Agrupar relaciones salientes"]
Llamadas --> Marcas["Filtrar marcas públicas"]
Versiones --> Recurso["Filtrar y mapear recursos"]
Ofertas --> Recurso
Ediciones --> Recurso
Relaciones --> Recurso
Marcas --> Recurso
Recurso --> Proyectar["projectPublicResource(...)"]
Proyectar --> Facetas["buildCatalogFacets(items)"]
Facetas --> Resultado["{items, facets, marcas}"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

**Fuentes de la sección**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

### Explorar.astro sin lógica sensible

`explorar.astro` reutiliza `loadPublicCatalog` y `filterPublicResources` para renderizar SSR. No llama directamente a Strapi desde el navegador y no expone tokens. La página muestra facetas dinámicas, enlaces de filtro y tarjetas de recurso.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Astro as "explorar.astro"
participant Loader as "kh-catalog-loader.ts"
participant Core as "kh-catalog-core.mjs"
participant Tarjeta as "ResourceCard.astro"
Usuario->>Astro : "GET /explorar?categoria=..."
Astro->>Loader : "loadPublicCatalog()"
Loader-->>Astro : "{items, facets}"
Astro->>Core : "filterPublicResources(items, params)"
Core-->>Astro : "Lista filtrada"
Astro->>Tarjeta : "Renderizar ResourceCard por item"
Tarjeta-->>Usuario : "HTML con portada, tipo, versión y insignia"
```

**Fuentes del diagrama**
- [src/pages/explorar.astro:22-41](file://src/pages/explorar.astro#L22-L41)
- [src/pages/explorar.astro:257-267](file://src/pages/explorar.astro#L257-L267)
- [src/components/recurso/ResourceCard.astro:1-71](file://src/components/recurso/ResourceCard.astro#L1-L71)

**Fuentes de la sección**
- [src/pages/explorar.astro:1-271](file://src/pages/explorar.astro#L1-L271)
- [src/components/recurso/ResourceCard.astro:1-71](file://src/components/recurso/ResourceCard.astro#L1-L71)

### Evaluación de release_readiness y adquisición

El frontend debe usar `adquirible` y `estadoDisponibilidadVisible` para decidir si un recurso puede adquirirse. `release_readiness` considera publicación, licencia, versión vigente, oferta comercial, ámbito de versión, activos privados y ediciones abiertas.

```mermaid
flowchart TD
Entrada["evaluateReleaseReadiness(recurso, versionVigente, activos, oferta, ediciones)"] --> Bloqueadores["Evaluar bloqueadores"]
Bloqueadores --> Publicacion{"Recurso publicado?"}
Publicacion --> |No| Fallo["Bloquear"]
Publicacion --> |Sí| Licencia{"Licencia definida?"}
Licencia --> |No| Fallo
Licencia --> |Sí| Version{"Versión vigente publicada?"}
Version --> |No| Fallo
Version --> |Sí| Oferta{"Oferta disponible?"}
Oferta --> |No| Fallo
Oferta --> |Sí| Preventa{"¿Preventa en V1?"}
Preventa --> |Sí| Fallo
Preventa --> |No| Descargable{"Es descargable?"}
Descargable --> |Sí| Activos{"Activos privados obligatorios?"}
Activos --> |No| Fallo
Activos --> |Sí| Evento{"Es taller, evento o actividad?"}
Evento --> |Sí| Ediciones{"Ediciones abiertas?"}
Ediciones --> |No| Fallo
Ediciones --> |Sí| Apto["Adquirible"]
Descargable --> |No| Evento
Apto --> Salida["{eligible:true, estadoDisponibilidadVisible:'disponible'}"]
Fallo --> Salida2["{eligible:false, estadoDisponibilidadVisible:...}"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de la sección**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/components/recurso/AvailabilityBadge.astro:20-51](file://src/components/recurso/AvailabilityBadge.astro#L20-L51)

## Análisis de dependencias

```mermaid
graph LR
Index["api/public/recursos/index.ts"] --> Loader["kh-catalog-loader.ts"]
Slug["api/public/recursos/[slug].ts"] --> Loader
Loader --> Core["kh-catalog-core.mjs"]
Loader --> Strapi["strapi.ts"]
Core --> Domain["kh-domain-core.mjs"]
Core --> Aliados["kh-aliados-core.mjs"]
Core --> Categoria["categorias-marketplace.mjs"]
Explorar["explorar.astro"] --> Loader
Explorar --> Core
Card["ResourceCard.astro"] --> Disponibilidad["AvailabilityBadge.astro"]
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/pages/explorar.astro:1-271](file://src/pages/explorar.astro#L1-L271)
- [src/components/recurso/ResourceCard.astro:1-71](file://src/components/recurso/ResourceCard.astro#L1-L71)
- [src/components/recurso/AvailabilityBadge.astro:1-52](file://src/components/recurso/AvailabilityBadge.astro#L1-L52)

**Fuentes de la sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Consideraciones de rendimiento

### Loaders y carga paralela

`loadPublicCatalog` usa `Promise.all` para cargar seis colecciones simultáneamente. Esto reduce latencia frente a llamadas secuenciales. Cada llamada limita el tamaño de página a 250 elementos, excepto marcas, que usa 50.

Para fichas individuales, `loadPublicResourceDetail` carga versiones, ofertas, ediciones, relaciones entrantes y salientes, más el programa asociado, también en paralelo.

### Caché ACL y caché de navegador

- La ruta pública establece `Cache-Control: public, max-age=30, stale-while-revalidate=120`.
- El transporte a Strapi añade `Authorization: Bearer <STRAPI_TOKEN>` cuando existe.
- La ACL de descargas privadas vive fuera de estos endpoints; los activos devueltos no incluyen claves crudas.
- Las facetas se recalculan por solicitud en memoria, pero los datos base provienen de Strapi y pueden beneficiarse de caché de CDN o de servidor según el despliegue.

### Validación del grafo de relaciones

`validateRelationGraph` impide auto-referencias, duplicados y ciclos en tipos `part_of`, `requires` y `supersedes`. Aunque esta validación pertenece al dominio y no se ejecuta directamente en las rutas públicas, garantiza que las relaciones proyectadas sean válidas y eviten grafos rotos.

### Recomendaciones operativas

| Acción | Beneficio |
|---|---|
| Mantener `pageSize` conservador | Reduce tráfico a Strapi y tiempo de serialización. |
| Usar `sort` estable | Mejora predictibilidad de resultados y facilita pruebas. |
| Filtrar en Strapi cuando sea posible | Reduce trabajo en Node. |
| Evitar búsquedas `q` muy largas | La búsqueda local concatena varios campos. |
| Reutilizar facetas en SSR | `explorar.astro` ya las usa para construir selectores. |
| Monitorear tiempos de `Promise.all` | Detecta cuellos de botella en colecciones grandes. |

[No se requieren fuentes porque esta sección ofrece orientación general basada en el comportamiento observado en los archivos analizados.]

## Guía de solución de problemas

### Error 400: slug requerido

Ocurre cuando la ruta `[slug].ts` recibe un parámetro vacío o solo espacios. Limpia el slug antes de llamar a la API.

### Error 404: recurso no encontrado

Puede ocurrir por tres razones:

1. El `slug` no existe.
2. El recurso no tiene `estado_editorial` igual a `publicado` o `en_actualizacion`.
3. La marca asociada no es pública.

En todos esos casos, `loadPublicResourceDetail` devuelve `null` y la ruta responde `404` con `code: not_found`.

### Recurso no cumple publicación mínima

Un recurso puede existir en Strapi pero no aparecer públicamente si:

- `estado_editorial` no es `publicado` o `en_actualizacion`.
- No tiene licencia definida.
- No tiene versión vigente publicada.
- No tiene oferta comercial válida.
- La oferta está en `preventa` en V1.
- Es descargable y no tiene activos privados obligatorios.
- Es taller, evento o actividad y no tiene ediciones abiertas.

### Recurso en preventa en V1

Si la oferta principal o alguna oferta visible tiene `disponibilidad_comercial === 'preventa'`, esa oferta se excluye de la lista visible y el recurso no es adquirible. El campo `estadoDisponibilidadVisible` refleja `proximamente`, `en_preparacion` o `temporalmente_no_disponible` según los bloqueadores.

### Errores 500

Las rutas envuelven excepciones en un bloque `try/catch` y devuelven `{ok:false, error}`. Los mensajes pueden provenir de:

- Fallo de red a Strapi.
- Token inválido o ausente.
- Tiempo de espera agotado.
- Datos inesperados en la respuesta de Strapi.

### Ejemplos conceptuales de respuestas JSON

#### Listado exitoso

```json
{
  "ok": true,
  "total": 3,
  "totalCatalogo": 12,
  "items": [
    {
      "slug": "protocolo-muestreo-suelo",
      "titulo": "Protocolo de muestreo de suelo",
      "tipoRecurso": "protocolo",
      "tipoRecursoLabel": "Protocolo de campo",
      "presentacion": "descargable",
      "madurezTecnica": "validado",
      "madurezLabel": "Validado en campo",
      "estadoEditorial": "publicado",
      "estadoProduccion": "publicado",
      "condicionAcceso": "pago",
      "estadoDisponibilidadVisible": "disponible",
      "adquirible": true,
      "precioCop": 120000,
      "moneda": "COP",
      "programaSlug": "agroecologia-aplicada",
      "horasCertificadas": 8,
      "certificable": true,
      "versionVigente": {
        "semver": "2.1.0",
        "titulo": "Actualización de indicadores",
        "notasCambio": "Campos de humedad y pH ajustados",
        "publicadaAt": "2025-09-10T12:00:00Z",
        "esVigente": true
      },
      "versionesPublicadas": [
        {
          "semver": "2.1.0",
          "titulo": "Actualización de indicadores",
          "notasCambio": "Campos de humedad y pH ajustados",
          "publicadaAt": "2025-09-10T12:00:00Z",
          "esVigente": true
        },
        {
          "semver": "2.0.0",
          "titulo": "Primera versión estable",
          "notasCambio": null,
          "publicadaAt": "2025-06-01T10:00:00Z",
          "esVigente": false
        }
      ],
      "activosResumen": [
        {
          "assetKey": "protocolo-muestreo-v2.pdf",
          "titulo": "Protocolo PDF",
          "rolEntregable": "obligatorio",
          "formato": "pdf",
          "tamanoBytes": 1048576,
          "esPrincipal": true
        }
      ],
      "ofertas": [
        {
          "codigo": "PROTO-MUESTREO-PAGO",
          "titulo": "Protocolo de muestreo",
          "esGratuita": false,
          "precioCop": 120000,
          "moneda": "COP",
          "versionScope": "minor_updates",
          "versionScopeLabel": "Incluye mejoras menores de la misma versión mayor",
          "adquirible": true,
          "estadoDisponibilidadVisible": "disponible",
          "incluyeSuscripcion": false,
          "reservasRecursoSlug": "proto-muestreo-suelo"
        }
      ],
      "ofertaPrincipalCodigo": "PROTO-MUESTREO-PAGO",
      "versionScopePrincipal": "minor_updates",
      "versionScopeLabel": "Incluye mejoras menores de la misma versión mayor",
      "edicionesAbiertas": [],
      "relaciones": [
        {
          "tipo": "complements",
          "recursoSlug": "guia-analisis-laboratorio",
          "titulo": "Guía de análisis de laboratorio",
          "tipoRecurso": "guia",
          "direccion": "saliente"
        }
      ]
    }
  ],
  "facets": {
    "marcas": [
      { "value": "iwage_hub", "label": "Hub Iwagé", "count": 12 }
    ],
    "tipos": [
      { "value": "protocolo", "label": "Protocolo de campo", "count": 3 }
    ],
    "modalidades": [
      { "value": "descargable", "label": "Descargable", "count": 3 }
    ],
    "accesos": [
      { "value": "pago", "label": "De pago", "count": 3 }
    ],
    "disponibilidades": [
      { "value": "disponible", "label": "Disponible", "count": 3 }
    ]
  }
}
```

#### Ficha exitosa

```json
{
  "ok": true,
  "recurso": {
    "slug": "protocolo-muestreo-suelo",
    "titulo": "Protocolo de muestreo de suelo",
    "subtitulo": "Muestreo representativo en fincas agroecológicas",
    "resumen": "Protocolo operativo para recolección y registro de muestras de suelo.",
    "descripcion": "Descripción completa del protocolo...",
    "portadaUrl": "/images/cursos/protocolo-muestreo.webp",
    "marca": {
      "slug": "iwage_hub",
      "nombre": "Hub Iwagé",
      "tema": null,
      "tipoMarca": "hub",
      "estadoCuraduria": "activo",
      "nivelConfianza": "curado"
    },
    "productores": [
      {
        "nombre": "Equipo de suelos",
        "entidad": "Iwagé Conocimiento",
        "estado": "activo"
      }
    ],
    "categoria": {
      "slug": "suelos-agroecologia",
      "nombre": "Suelos y agroecología",
      "nombreCorto": "Suelos",
      "icono": "🌱",
      "badgeBg": "#f0fdf4",
      "badgeText": "#166534",
      "accentHex": "#16a34a"
    },
    "tipoRecurso": "protocolo",
    "tipoRecursoLabel": "Protocolo de campo",
    "presentacion": "descargable",
    "modalidadEntrega": "descargable",
    "modalidadEntregaLabel": "Descargable",
    "nivel": "todos",
    "licenciaTipo": "abierta_cc_by_nc_sa",
    "licenciaLabel": "Abierta CC BY-NC-SA 4.0",
    "madurezTecnica": "validado",
    "madurezLabel": "Validado en campo",
    "estadoEditorial": "publicado",
    "estadoProduccion": "publicado",
    "procedencia": {
      "autor": "Equipo de suelos",
      "entidad": "Iwagé Conocimiento",
      "publicoObjetivo": "Productores y técnicos",
      "resultadosEsperados": ["Muestra representativa", "Registro completo"],
      "requisitosLimitaciones": ["Equipos básicos de campo", "Calibración periódica"],
      "propuestaValor": "Consistencia entre fincas y laboratorios"
    },
    "momentosNecesidad": ["resolver", "aplicar"],
    "contextosUso": ["campo", "taller"],
    "objetivosAplicacion": ["Medir nutrientes", "Detectar compactación"],
    "competenciasTags": ["muestreo", "analisis_suelo"],
    "modalidadAyudaInmediata": "checklist_interactivo",
    "modalidadAyudaLabel": "Checklist práctico",
    "versionVigente": {
      "semver": "2.1.0",
      "titulo": "Actualización de indicadores",
      "notasCambio": "Campos de humedad y pH ajustados",
      "publicadaAt": "2025-09-10T12:00:00Z",
      "esVigente": true
    },
    "versionesPublicadas": [
      {
        "semver": "2.1.0",
        "titulo": "Actualización de indicadores",
        "notasCambio": "Campos de humedad y pH ajustados",
        "publicadaAt": "2025-09-10T12:00:00Z",
        "esVigente": true
      }
    ],
    "activosResumen": [
      {
        "assetKey": "protocolo-muestreo-v2.pdf",
        "titulo": "Protocolo PDF",
        "rolEntregable": "obligatorio",
        "formato": "pdf",
        "tamanoBytes": 1048576,
        "esPrincipal": true
      }
    ],
    "ofertas": [
      {
        "codigo": "PROTO-MUESTREO-PAGO",
        "titulo": "Protocolo de muestreo",
        "esGratuita": false,
        "precioCop": 120000,
        "moneda": "COP",
        "versionScope": "minor_updates",
        "versionScopeLabel": "Incluye mejoras menores de la misma versión mayor",
        "adquirible": true,
        "estadoDisponibilidadVisible": "disponible",
        "incluyeSuscripcion": false,
        "reservasRecursoSlug": "proto-muestreo-suelo"
      }
    ],
    "ofertaPrincipalCodigo": "PROTO-MUESTREO-PAGO",
    "versionScopePrincipal": "minor_updates",
    "versionScopeLabel": "Incluye mejoras menores de la misma versión mayor",
    "adquirible": true,
    "estadoDisponibilidadVisible": "disponible",
    "disponibilidadLabel": "Disponible",
    "condicionAcceso": "pago",
    "condicionAccesoLabel": "De pago",
    "precioCop": 120000,
    "moneda": "COP",
    "programaSlug": "agroecologia-aplicada",
    "horasCertificadas": 8,
    "certificable": true,
    "edicionesAbiertas": [],
    "relaciones": [
      {
        "tipo": "complements",
        "recursoSlug": "guia-analisis-laboratorio",
        "titulo": "Guía de análisis de laboratorio",
        "tipoRecurso": "guia",
        "direccion": "saliente"
      }
    ]
  },
  "activos": [
    {
      "assetKey": "protocolo-muestreo-v2.pdf",
      "titulo": "Protocolo PDF",
      "rolEntregable": "obligatorio",
      "formato": "pdf",
      "tamanoBytes": 1048576,
      "esPrincipal": true,
      "visibilidad": "solo_grant",
      "urlExterna": null
    }
  ]
}
```

#### Error por preventa en V1

```json
{
  "ok": true,
  "recurso": {
    "slug": "curso-preventa-ejemplo",
    "titulo": "Curso en preventa",
    "tipoRecurso": "curso",
    "estadoEditorial": "publicado",
    "condicionAcceso": "en_preparacion",
    "estadoDisponibilidadVisible": "proximamente",
    "adquirible": false,
    "ofertas": []
  },
  "activos": []
}
```

#### Error por recurso no encontrado

```json
{
  "ok": false,
  "error": "Recurso no encontrado",
  "code": "not_found"
}
```

#### Error por slug faltante

```json
{
  "ok": false,
  "error": "slug requerido"
}
```

#### Error genérico del servidor

```json
{
  "ok": false,
  "error": "Error consultando recurso"
}
```

**Fuentes de la sección**
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:127-300](file://src/lib/kh-catalog-loader.ts#L127-L300)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Conclusión

Los endpoints públicos de catálogo y fichas de recursos siguen un patrón claro:

1. Astro recibe la solicitud pública.
2. `kh-catalog-loader.ts` centraliza la carga de seis colecciones aditivas desde Strapi.
3. `kh-catalog-core.mjs` proyecta un contrato público seguro.
4. `kh-domain-core.mjs` evalúa `release_readiness` y protege contra preventa, ausencia de versión vigente y activos faltantes.
5. Las rutas devuelven JSON limpio con facetas, versiones publicadas, relaciones semánticas y disponibilidad visible.
6. `explorar.astro` reutiliza el mismo cargador y filtro para renderizar SSR sin exponer lógica sensible.

El frontend debe confiar en `adquirible`, `estadoDisponibilidadVisible`, `condicionAcceso` y `precioCop` para permitir o denegar adquisición. Las rutas públicas nunca revelan claves de almacenamiento privado ni tokens internos.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar nuevos archivos.]