# Programas públicos y guía contextual

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts)
- [src/pages/api/public/programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts)
- [src/pages/api/public/contextual-guides.ts](file://src/pages/api/public/contextual-guides.ts)
- [src/pages/go/[slug].astro](file://src/pages/go/[slug].astro)
- [src/pages/p/[slug].astro](file://src/pages/p/[slug].astro)
- [src/pages/r/[slug].astro](file://src/pages/r/[slug].astro)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/kh-ecosistema-core.mjs](file://src/lib/kh-ecosistema-core.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con programas y guías contextuales](#estructura-del-proyecto-relacionada-con-programas-y-guías-contextuales)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe la capa pública de programas y la guía contextual del BFF Astro 7 que sirve el portal de formación. El objetivo es explicar cómo funcionan:

- `GET /api/public/programas`.
- `GET /api/public/programas/[slug]`.
- `GET /api/public/contextual-guides.ts`.
- Los redirects históricos implementados en `src/pages/go/[slug].astro`, `src/pages/p/[slug].astro` y `src/pages/r/[slug].astro`.

El sistema tiene dos planos separados: un BFF Astro 7 en servidor de nodo y un Strapi 5 sobre PostgreSQL. Las rutas públicas no son una única aplicación; actúan como fachada que consulta Strapi, aplica reglas de dominio y devuelve respuestas JSON o redirige a páginas del portal.

Las rutas documentadas aquí sirven tres propósitos:

1. Exponer listas y fichas de programas para clientes externos.
2. Preservar enlaces históricos mediante redirects seguros.
3. Recomendar recursos según marca, contexto y slugs explícitos.

## Estructura del proyecto relacionada con programas y guías contextuales

La capa pública se organiza por ruta de API y por página de redirect:

| Ruta | Archivo | Responsabilidad principal |
|---|---|---|
| `GET /api/public/programas` | [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts) | Lista filtrada de programas publicados con categorías, marcas y ediciones abiertas. |
| `GET /api/public/programas/[slug]` | [src/pages/api/public/programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts) | Ficha canónica de un programa por slug. |
| `GET /api/public/contextual-guides.ts` | [src/pages/api/public/contextual-guides.ts](file://src/pages/api/public/contextual-guides.ts) | Recomendaciones de recursos según marca, contexto y slugs. |
| `GET /go/[slug]` | [src/pages/go/[slug].astro](file://src/pages/go/[slug].astro) | Redirect histórico hacia ficha o estación QR. |
| `GET /p/[slug]` | [src/pages/p/[slug].astro](file://src/pages/p/[slug].astro) | Página pública de recurso con detalle adaptativo. |
| `GET /r/[slug]` | [src/pages/r/[slug].astro](file://src/pages/r/[slug].astro) | Estación QR con acceso controlado por concesión. |

```mermaid
graph TB
Cliente["Cliente externo o navegador"] --> ApiProgramas["API pública de programas"]
Cliente --> ApiGuides["API de guías contextuales"]
Cliente --> GoRedirect["Redirect go"]
Cliente --> PaginaP["Página p de recurso"]
Cliente --> PaginaR["Estación r de recurso"]
ApiProgramas --> Strapi["Strapi 5"]
ApiGuides --> Strapi
GoRedirect --> Strapi
PaginaP --> Strapi
PaginaR --> Strapi
ApiProgramas --> CacheRedis["Redis"]
ApiProgramas --> CatalogCore["kh-catalog-core.mjs"]
ApiGuides --> EcosistemaCore["kh-ecosistema-core.mjs"]
PaginaP --> CatalogLoader["kh-catalog-loader.ts"]
PaginaP --> CatalogCore
PaginaR --> EcosistemaCore
```

**Fuentes del diagrama**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)

**Fuentes de la sección**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)

## Componentes principales

### API pública de programas

`GET /api/public/programas` devuelve una lista plana de programas publicados. La respuesta incluye:

| Campo | Propósito |
|---|---|
| `ok` | Indica si la respuesta fue exitosa. |
| `categorias` | Categorías permitidas por el catálogo público. |
| `marcas` | Marcas activas devueltas por Strapi. |
| `data` | Programa mapeado al contrato público. |
| `total` | Número de programas en la respuesta. |

Los parámetros soportados son:

| Parámetro | Uso |
|---|---|
| `categoria` | Filtra por categoría del programa proyectado. |
| `marca` | Filtra por slug de marca. |
| `modalidad` | Filtra por modalidad del programa. |
| `nivel` | Filtra por nivel del programa. |
| `gratis` | `true` filtra programas sin pago; `false` filtra programas con pago. |

La ruta aplica CORS solo para orígenes permitidos, usa Redis para cachear resultados combinados por filtros y responde con `Cache-Control: public, max-age=60, stale-while-revalidate=300`.

**Fuentes de la sección**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)

### API pública de programa por slug

`GET /api/public/programas/[slug]` resuelve un programa canónico por su slug. La respuesta incluye:

| Campo | Propósito |
|---|---|
| `ok` | Indica éxito de la operación. |
| `data.documentId` | Identificador interno del programa. |
| `data.slug` | Slug canónico del programa. |
| `data.titulo` | Título visible. |
| `data.modalidad` | Modalidad de entrega. |
| `data.nivel` | Nivel del programa. |
| `data.requiere_pago` | Indica si requiere pago. |
| `data.precio_cop` | Precio en pesos colombianos cuando aplica. |
| `data.moneda` | Moneda, por defecto COP. |
| `data.reservas_recurso_slug` | Slug usado para reservas. |
| `data.certificable` | Indica si el programa emite certificado. |
| `data.horas_certificadas` | Horas certificadas cuando aplica. |
| `data.marca` | Slug, nombre, dominio público y tema de la marca. |
| `data.ediciones` | Ediciones abiertas o en curso. |
| `data.modulos` | Módulos ordenados con sus lecciones. |

Si el slug está vacío, la ruta responde `400`. Si no encuentra un programa publicado, responde `404`.

**Fuentes de la sección**
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

### API de guías contextuales

`GET /api/public/contextual-guides.ts` recomienda recursos de conocimiento según contexto. Los parámetros son:

| Parámetro | Uso |
|---|---|
| `marca` | Filtra por slug o subcadena de marca. |
| `contexto` | Filtra por contexto de uso, título o resumen. |
| `slugs` | Lista separada por comas de slugs permitidos. |
| `limit` | Límite entre 1 y 20; por defecto 6. |

La respuesta contiene:

| Campo | Propósito |
|---|---|
| `ok` | Indica éxito de la operación. |
| `total` | Número de guías recomendadas. |
| `guias` | Lista mínima de recursos recomendados. |

Cada guía incluye slug, título, resumen, tipo de recurso, modalidad, madurez técnica, marca, momentos de necesidad, contextos de uso, objetivos aplicados y URLs canónicas a `/p/[slug]` y `/r/[slug]?ctx=qr`.

**Fuentes de la sección**
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)
- [src/lib/kh-ecosistema-core.mjs:135-193](file://src/lib/kh-ecosistema-core.mjs#L135-L193)

### Redirect go

`GET /go/[slug]` es una ruta de compatibilidad histórica. Su comportamiento es:

1. Limpia el slug eliminando caracteres no alfanuméricos excepto guion bajo y guion.
2. Busca un recurso publicado cuyo estado editorial no sea retirado ni archivado.
3. Si la URL incluye `ctx=qr` o `estacion`, redirige a `/r/[slug]?ctx=qr&estacion=...`.
4. En otro caso, redirige a `/p/[slug]?origen=qr`.
5. Si no hay recurso válido, redirige a `/explorar`.

Esta ruta preserva enlaces antiguos sin exponer directamente la lógica de negocio.

**Fuentes de la sección**
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)

### Página p

`GET /p/[slug]` renderiza la ficha pública de un recurso. Carga:

- Sesión de portal y sesión de operador.
- Detalle público del recurso mediante `loadPublicResourceDetail`.
- Matrícula activa por estudiante.
- Colecciones personales, incluyendo favoritos.
- Oferta principal y slugs de reserva.
- Disponibilidad temporal para recursos adquiribles presenciales.

Si no se encuentra el recurso, redirige a `/explorar`. Si es vista previa de borrador, valida que el operador pertenezca a la marca correspondiente.

**Fuentes de la sección**
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

### Página r

`GET /r/[slug]` es la estación QR. No se cachea públicamente. Su flujo es:

1. Lee slug, `ctx` y `estacion`.
2. Busca el recurso publicado.
3. Carga versiones y activos autorizados.
4. Si hay sesión de estudiante, resuelve identidad, carga concesiones y emite evento XAPI.
5. Evalúa acceso con `evaluateStationQrAccess`.
6. Muestra pasos rápidos, activos autorizados y enlaces a la ficha completa.
7. Si el recurso no existe o no hay acceso, establece estado `404`.

**Fuentes de la sección**
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)
- [src/lib/kh-ecosistema-core.mjs:195-284](file://src/lib/kh-ecosistema-core.mjs#L195-L284)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant ApiProgramas as "GET /api/public/programas"
participant Redis as "Redis"
participant Strapi as "Strapi"
participant CatalogCore as "kh-catalog-core.mjs"
Cliente->>ApiProgramas : "GET /api/public/programas?categoria&marca&modalidad&nivel&gratis"
ApiProgramas->>Redis : "Obtener caché por combinación de filtros"
alt Caché disponible
Redis-->>ApiProgramas : "Payload cached"
ApiProgramas-->>Cliente : "200 JSON"
else Sin caché
ApiProgramas->>Strapi : "Consultar programas y marcas"
Strapi-->>ApiProgramas : "Datos crudos"
ApiProgramas->>CatalogCore : "Proyectar categoría y portada"
CatalogCore-->>ApiProgramas : "Objeto público seguro"
ApiProgramas->>Redis : "Guardar payload por 300 segundos"
ApiProgramas-->>Cliente : "200 JSON"
end
```

**Fuentes del diagrama**
- [src/pages/api/public/programas.ts:26-143](file://src/pages/api/public/programas.ts#L26-L143)
- [src/lib/kh-catalog-core.mjs:166-366](file://src/lib/kh-catalog-core.mjs#L166-L366)

## Análisis detallado por componente

### Contrato antiguo de programas y retrocompatibilidad

El contrato público de programas expone campos estables para clientes externos. La retrocompatibilidad se mantiene mediante:

- Campos numéricos opcionales como `precio_cop` y `horas_certificadas`.
- Valores nulos cuando no hay descripción corta, descripción, precio o moneda explícita.
- `moneda` por defecto a `COP`.
- `requiere_pago` convertido a booleano.
- `reservas_recurso_slug` derivado del programa o del código de edición.
- `categoria` proyectado desde `resolveProgramaCategoria`.
- `portadaUrl` derivada desde `resolveProgramaCover`.

Esto permite que clientes antiguos consuman el campo más reciente sin romper contratos existentes.

```mermaid
flowchart TD
Entrada["Entrada Strapi"] --> Proyecto["projectPublicResource"]
Proyecto --> Categoria["ResolveProgramaCategoria"]
Proyecto --> Portada["ResolveProgramaCover"]
Proyecto --> Oferta["Seleccionar oferta principal"]
Proyecto --> Ediciones["Filtrar ediciones abiertas o en curso"]
Proyecto --> Salida["Contrato público estable"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-core.mjs:166-366](file://src/lib/kh-catalog-core.mjs#L166-L366)

**Fuentes de la sección**
- [src/pages/api/public/programas.ts:67-130](file://src/pages/api/public/programas.ts#L67-L130)
- [src/pages/api/public/programas/[slug].ts:69-131](file://src/pages/api/public/programas/[slug].ts#L69-L131)
- [src/lib/kh-catalog-core.mjs:166-366](file://src/lib/kh-catalog-core.mjs#L166-L366)

### Resolución del slug canónico

El slug canónico se resuelve de forma estricta en cada capa:

| Capa | Comportamiento |
|---|---|
| `GET /api/public/programas/[slug]` | Limpia el slug y busca por igualdad exacta. |
| `GET /go/[slug]` | Elimina caracteres no válidos antes de consultar Strapi. |
| `GET /p/[slug]` | Usa el slug de la ruta como identificador canónico. |
| `GET /r/[slug]` | Usa el slug crudo después de trim. |
| `buildContextualGuidesResponse` | Normaliza slugs a minúsculas y los compara dentro de un conjunto. |

El slug canónico debe ser estable porque:

- Es parte de la URL pública.
- Se usa como clave de relación con ofertas, ediciones y relaciones.
- Se expone en contratos públicos.
- Se reutiliza en enlaces QR y estaciones físicas.

**Fuentes de la sección**
- [src/pages/api/public/programas/[slug].ts:25-33](file://src/pages/api/public/programas/[slug].ts#L25-L33)
- [src/pages/go/[slug].astro:4-6](file://src/pages/go/[slug].astro#L4-L6)
- [src/pages/r/[slug].astro:11-13](file://src/pages/r/[slug].astro#L11-L13)
- [src/lib/kh-ecosistema-core.mjs:139-152](file://src/lib/kh-ecosistema-core.mjs#L139-L152)

### Guía contextual y recomendaciones por contexto

`buildContextualGuidesResponse` aplica un filtro progresivo:

1. Descarta entradas sin slug.
2. Descarta recursos no publicados ni en actualización.
3. Aplica filtro explícito por `slugs`.
4. Aplica filtro por marca.
5. Aplica filtro por contexto usando `contextos_uso`, título, resumen y categoría.
6. Limita el resultado entre 1 y 20.
7. Construye objetos mínimos con URLs canónicas a `/p` y `/r`.

Esto hace que la ruta sirva como capa de recomendación segura para aplicaciones hermanas, sin exponer datos internos ni inventar clasificaciones.

```mermaid
flowchart TD
Inicio["Recursos de Strapi"] --> FiltroSlug{"¿Tiene slug?"}
FiltroSlug --> |No| Descartar["Descartar entrada"]
FiltroSlug --> |Sí| Editorial{"Estado editorial válido?"}
Editorial --> |No| Descartar
Editorial --> |Sí| Slugs{"¿Hay slugs explícitos?"}
Slugs --> |Sí y no coincide| Descartar
Slugs --> |No o coincide| Marca{"¿Hay filtro de marca?"}
Marca --> |Sí y no coincide| Descartar
Marca --> |No o coincide| Contexto{"¿Hay filtro de contexto?"}
Contexto --> |Sí y no coincide| Descartar
Contexto --> |No o coincide| Recorte["Aplicar límite máximo"]
Recorte --> Salida["Guias mínimas con URL canónica"]
```

**Fuentes del diagrama**
- [src/lib/kh-ecosistema-core.mjs:139-193](file://src/lib/kh-ecosistema-core.mjs#L139-L193)

**Fuentes de la sección**
- [src/pages/api/public/contextual-guides.ts:5-48](file://src/pages/api/public/contextual-guides.ts#L5-L48)
- [src/lib/kh-ecosistema-core.mjs:135-193](file://src/lib/kh-ecosistema-core.mjs#L135-L193)

### Cuándo usar cada ruta de redirect

| Ruta | Cuando usarla | Compatibilidad |
|---|---|---|
| `GET /go/[slug]` | Enlaces históricos que apuntaban a un slug corto o compartido externamente. | Redirige a `/p` o `/r` según `ctx` o `estacion`. |
| `GET /p/[slug]` | Ficha pública de un recurso o programa. | Renderiza UI adaptativa y carga matrícula, colecciones y disponibilidad. |
| `GET /r/[slug]` | Código QR físico o enlace de estación. | Muestra ayuda inmediata y activos autorizados por concesión. |

El redirect `go` es útil cuando:

- Un material impreso o campaña externa apunta a un slug antiguo.
- Se necesita preservar un enlace sin cambiar la semántica de destino.
- Se quiere decidir entre ficha pública y estación QR según `ctx` o `estacion`.

**Fuentes de la sección**
- [src/pages/go/[slug].astro:9-32](file://src/pages/go/[slug].astro#L9-L32)
- [src/pages/p/[slug].astro:21-29](file://src/pages/p/[slug].astro#L21-L29)
- [src/pages/r/[slug].astro:79-90](file://src/pages/r/[slug].astro#L79-L90)

### Interacción con kh-catalog-core.mjs y kh-catalog-loader.ts

`kh-catalog-core.mjs` define el contrato público seguro. Sus responsabilidades incluyen:

- Etiquetas de tipo de recurso, modalidad, licencia, madurez y acceso.
- Proyección de recurso público mediante `projectPublicResource`.
- Selección de oferta principal.
- Filtrado de ediciones abiertas o en curso.
- Construcción de facetas.
- Filtrado de recursos públicos por query.

`kh-catalog-loader.ts` coordina las consultas a Strapi y construye el detalle público:

- `loadPublicCatalog` carga recursos, versiones, ofertas, ediciones, relaciones y marcas.
- `loadPublicResourceDetail` resuelve recurso, versión vigente, activos, relaciones y programa asociado.
- Aplica `projectPublicResource` para normalizar la salida.
- Calcula URLs de descarga privada cuando el activo usa almacenamiento privado.

```mermaid
classDiagram
class KhCatalogCore {
+projectPublicResource(data)
+buildCatalogFacets(items)
+filterPublicResources(items, query)
}
class KhCatalogLoader {
+loadPublicCatalog()
+loadPublicResourceDetail(slug, options)
}
class Strapi {
+fetch("recursos-conocimiento")
+fetch("versiones-recurso")
+fetch("ofertas-comerciales")
+fetch("ediciones-cohortes")
+fetch("relaciones-recurso")
+fetch("programas")
}
KhCatalogLoader --> KhCatalogCore : "usa proyección y facetas"
KhCatalogLoader --> Strapi : "consulta datos crudos"
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

**Fuentes de la sección**
- [src/lib/kh-catalog-core.mjs:166-453](file://src/lib/kh-catalog-core.mjs#L166-L453)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

## Análisis de dependencias

```mermaid
graph LR
ProgramasApi["programas.ts"] --> Redis["redis"]
ProgramasApi --> StrapiLib["strapi"]
ProgramasApi --> TemaMarca["tema-marca"]
ProgramasApi --> CatalogCore["kh-catalog-core.mjs"]
ProgramaSlugApi["programas/[slug].ts"] --> Redis
ProgramaSlugApi --> StrapiLib
GuidesApi["contextual-guides.ts"] --> StrapiLib
GuidesApi --> EcosistemaCore["kh-ecosistema-core.mjs"]
GoPage["go/[slug].astro"] --> StrapiLib
PageP["p/[slug].astro"] --> CatalogLoader["kh-catalog-loader.ts"]
PageP --> Auth["auth y portal-auth"]
PageP --> Collections["kh-collections-core.mjs"]
PageP --> Governance["kh-governance-core.mjs"]
PageP --> Library["mi-biblioteca-loader.ts"]
PageP --> StrapiLib
PageR["r/[slug].astro"] --> EcosistemaCore
PageR --> Projects["kh-projects-loader.ts"]
PageR --> Xapi["kh-xapi"]
PageR --> PortalAuth["portal-auth"]
PageR --> StrapiLib
```

**Fuentes del diagrama**
- [src/pages/api/public/programas.ts:1-5](file://src/pages/api/public/programas.ts#L1-L5)
- [src/pages/api/public/programas/[slug].ts:1-4](file://src/pages/api/public/programas/[slug].ts#L1-L4)
- [src/pages/api/public/contextual-guides.ts:1-4](file://src/pages/api/public/contextual-guides.ts#L1-L4)
- [src/pages/go/[slug].astro:1-3](file://src/pages/go/[slug].astro#L1-L3)
- [src/pages/p/[slug].astro:1-12](file://src/pages/p/[slug].astro#L1-L12)
- [src/pages/r/[slug].astro:1-8](file://src/pages/r/[slug].astro#L1-L8)

**Fuentes de la sección**
- [src/pages/api/public/programas.ts:1-5](file://src/pages/api/public/programas.ts#L1-L5)
- [src/pages/api/public/programas/[slug].ts:1-4](file://src/pages/api/public/programas/[slug].ts#L1-L4)
- [src/pages/api/public/contextual-guides.ts:1-4](file://src/pages/api/public/contextual-guides.ts#L1-L4)
- [src/pages/go/[slug].astro:1-3](file://src/pages/go/[slug].astro#L1-L3)
- [src/pages/p/[slug].astro:1-12](file://src/pages/p/[slug].astro#L1-L12)
- [src/pages/r/[slug].astro:1-8](file://src/pages/r/[slug].astro#L1-L8)

## Consideraciones de rendimiento

Las listas amplias de programas requieren cuidado porque:

- `GET /api/public/programas` carga programas y marcas en paralelo.
- Cada llamada puede devolver hasta 100 programas y 50 marcas.
- La respuesta se cachea en Redis por combinación de filtros durante 300 segundos.
- `stale-while-revalidate` permite servir respuestas obsoletas mientras se refrescan.
- `GET /api/public/contextual-guides.ts` limita el resultado a un máximo de 20 elementos.
- `kh-catalog-loader.ts` carga hasta 250 registros por entidad en el catálogo público.
- `loadPublicResourceDetail` hace múltiples consultas paralelas por recurso.

Recomendaciones operativas:

1. Mantener índices adecuados en Strapi para `slug`, `documentId`, `estado_editorial`, `marca` y `status`.
2. Usar `categoria`, `marca`, `modalidad`, `nivel` y `gratis` para reducir el conjunto antes de procesarlo.
3. Evitar llamadas repetitivas sin caché cuando el cliente pueda construir claves idénticas.
4. Monitorizar latencia de Strapi y Redis, ya que ambas afectan tiempos de respuesta.
5. Revisar límites de `pageSize` si el catálogo crece significativamente.
6. No exponer activos privados directamente; usar rutas protegidas o descargas firmadas.

[No se añaden fuentes específicas porque esta sección ofrece orientación general basada en el comportamiento observado en las rutas analizadas.]

## Guía de solución de problemas

### Slug inexistente en programa por slug

**Síntoma:** `GET /api/public/programas/[slug]` devuelve error.

**Causa probable:** El slug no corresponde a un programa publicado.

**Respuesta esperada:**

| Estado | Cuerpo |
|---|---|
| `404` | `{ ok: false, error: "Programa no encontrado" }` |

**Acción:** Verificar que el programa tenga `status: published` y que el slug coincida exactamente.

**Fuentes de la sección**
- [src/pages/api/public/programas/[slug].ts:61-67](file://src/pages/api/public/programas/[slug].ts#L61-L67)

### Slug vacío

**Síntoma:** Error de validación.

**Causa probable:** La ruta recibió un slug vacío o solo espacios.

**Respuesta esperada:**

| Estado | Cuerpo |
|---|---|
| `400` | `{ ok: false, error: "slug requerido" }` |

**Acción:** Validar el slug antes de llamar a la API.

**Fuentes de la sección**
- [src/pages/api/public/programas/[slug].ts:25-33](file://src/pages/api/public/programas/[slug].ts#L25-L33)

### Programa sin versión activa

**Síntoma:** La ficha pública muestra información limitada o sin versión vigente.

**Causa probable:** No hay versión marcada como vigente o publicada.

**Comportamiento esperado:**

- `loadPublicResourceDetail` selecciona primero la versión vigente publicada.
- Luego prueba otra versión vigente.
- Finalmente usa la primera versión disponible.
- `projectPublicResource` proyecta `versionVigente` solo si cumple condiciones.

**Acción:** Marcar una versión como vigente y publicada, o actualizar la lógica de selección si el modelo cambia.

**Fuentes de la sección**
- [src/lib/kh-catalog-loader.ts:230-236](file://src/lib/kh-catalog-loader.ts#L230-L236)
- [src/lib/kh-catalog-core.mjs:318-327](file://src/lib/kh-catalog-core.mjs#L318-L327)

### Recursos retirados o archivados

**Síntoma:** `GET /go/[slug]` redirige a `/explorar`.

**Causa probable:** El recurso tiene estado editorial retirado o archivado.

**Acción:** Publicar el recurso o corregir el slug histórico.

**Fuentes de la sección**
- [src/pages/go/[slug].astro:13-32](file://src/pages/go/[slug].astro#L13-L32)

### Estación QR sin acceso

**Síntoma:** `GET /r/[slug]` muestra estado `404` o mensaje de guía no disponible.

**Causa probable:** El recurso no está publicado, no hay activos autorizados o la concesión no cubre la versión solicitada.

**Acción:** Verificar estado editorial, activos autorizados, sesiones de estudiante y concesiones vigentes.

**Fuentes de la sección**
- [src/pages/r/[slug].astro:79-90](file://src/pages/r/[slug].astro#L79-L90)
- [src/lib/kh-ecosistema-core.mjs:195-284](file://src/lib/kh-ecosistema-core.mjs#L195-L284)

### Errores genéricos

Las tres rutas públicas devuelven errores estructurados:

| Ruta | Estado | Cuerpo |
|---|---|---|
| `GET /api/public/programas` | `500` | `{ ok: false, error: "Error consultando programas" }` |
| `GET /api/public/programas/[slug]` | `500` | `{ ok: false, error: "Error cargando programa" }` |
| `GET /api/public/contextual-guides.ts` | `500` | `{ ok: false, error: "Error consultando guías contextuales" }` |

**Acción:** Registrar el mensaje original del error y verificar conectividad con Strapi y Redis.

**Fuentes de la sección**
- [src/pages/api/public/programas.ts:137-142](file://src/pages/api/public/programas.ts#L137-L142)
- [src/pages/api/public/programas/[slug].ts:136-141](file://src/pages/api/public/programas/[slug].ts#L136-L141)
- [src/pages/api/public/contextual-guides.ts:42-47](file://src/pages/api/public/contextual-guides.ts#L42-L47)

## Conclusión

Las rutas documentadas forman una capa pública clara alrededor de Strapi:

- `GET /api/public/programas` expone listas filtradas con caché por combinación de filtros.
- `GET /api/public/programas/[slug]` expone la ficha canónica por slug.
- `GET /api/public/contextual-guides.ts` recomienda recursos según marca, contexto y slugs explícitos.
- `go`, `p` y `r` preservan compatibilidad histórica mientras aplican reglas editoriales y de acceso.
- `kh-catalog-core.mjs` define el contrato público seguro.
- `kh-catalog-loader.ts` coordina consultas y proyección del detalle público.

Para mantener estabilidad, los slugs deben ser canónicos, las versiones vigentes deben estar marcadas correctamente y las listas amplias deben apoyarse en índices, límites y caché. Las rutas de redirect deben usarse únicamente para compatibilidad; el consumo nuevo debe dirigirse a las rutas canónicas `/p/[slug]` y `/r/[slug]`.

[No se añaden fuentes específicas porque esta sección resume hallazgos sin analizar archivos nuevos.]