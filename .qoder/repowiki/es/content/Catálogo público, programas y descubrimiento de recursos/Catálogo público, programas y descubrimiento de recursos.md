# Catálogo público, programas y descubrimiento de recursos

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [src/pages/api/public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts)
- [src/pages/api/public/programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts)
- [src/pages/api/public/contextual-guides.ts](file://src/pages/api/public/contextual-guides.ts)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/tema-marca.ts](file://src/lib/tema-marca.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/components/recurso/AdaptiveResourceDetail.astro](file://src/components/recurso/AdaptiveResourceDetail.astro)
- [src/components/recurso/AvailabilityBadge.astro](file://src/components/recurso/AvailabilityBadge.astro)
- [src/pages/go/[slug].astro](file://src/pages/go/[slug].astro)
- [src/pages/p/[slug].astro](file://src/pages/p/[slug].astro)
- [src/pages/r/[slug].astro](file://src/pages/r/[slug].astro)
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe el catálogo público y el descubrimiento de recursos formativos del sistema de formación. El BFF Astro 7 sirve las rutas públicas `/api/public/recursos`, `/api/public/recursos/[slug]`, `/api/public/programas`, `/api/public/programas/[slug]` y `contextual-guides`. Estas rutas consultan Strapi, proyectan un contrato seguro para el frontend y aplican reglas editoriales, comerciales y de marca sin exponer lógica sensible al navegador.

El objetivo es explicar:

- Cómo se cargan los recursos y programas desde Strapi.
- Cómo se proyectan seis colecciones aditivas más programa y edición.
- Cómo se aplica `release_readiness`, estados editoriales y disponibilidades comerciales.
- Cómo funciona la ficha adaptativa y los redirects `go`, `p` y `r`.
- Cómo se segmenta por marca.
- Qué filtros, slugs, tipos de recurso, niveles de madurez y relaciones semánticas expone la API.
- Cómo el frontend evalúa disponibilidad comercial sin recibir rutas privadas ni secretos.
- Cómo se optimiza con loaders, caché ACL y validación de DAG.
- Qué errores típicos ocurren cuando un recurso no cumple publicación mínima o está en preventa en V1.

## Estructura del proyecto

El sistema tiene dos entornos separados:

- BFF Astro 7 en SSR que sirve el portal de formación.
- Strapi 5 sobre PostgreSQL que almacena los contenidos.

Las rutas públicas viven bajo `src/pages/api/public`. Los loaders y núcleos de dominio viven bajo `src/lib`. Las vistas adaptativas viven bajo `src/components/recurso` y `src/pages`.

```mermaid
graph TB
Cliente["Cliente web"] --> Astro["BFF Astro"]
Astro --> APIRecursos["API pública /recursos"]
Astro --> APIProgramas["API pública /programas"]
Astro --> APIDetail["API pública /recursos/[slug]"]
Astro --> Guides["API contextual-guides"]
Astro --> GoRoute["Ruta go/slug"]
Astro --> PRoute["Ruta p/slug"]
Astro --> RRoute["Ruta r/slug"]
Astro --> MarcaPage["Página marca/[marca]"]
APIRecursos --> Loader["kh-catalog-loader"]
APIDetail --> Loader
Guides --> Strapi["Strapi"]
APIProgramas --> Strapi
APIRecursos --> Strapi
Loader --> Strapi
Loader --> Core["kh-catalog-core"]
Core --> Domain["kh-domain-core"]
APIProgramas --> Redis["Redis"]
APIDetail --> Redis
MarcaPage --> Strapi
MarcaPage --> Loader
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

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

## Componentes principales

### Ruta `/api/public/recursos`

Esta ruta devuelve el catálogo filtrado. Carga el catálogo público mediante `loadPublicCatalog`, aplica `filterPublicResources` y responde con `ok`, `total`, `totalCatalogo`, `items` y `facets`. Soporta búsqueda por texto y filtros por marca, categoría, tipo, modalidad, acceso, disponibilidad, momento, contexto, objetivo y ayuda.

La respuesta incluye facetas calculadas a partir de los datos proyectados, no inventa clasificaciones vacías.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/lib/kh-catalog-core.mjs:371-453](file://src/lib/kh-catalog-core.mjs#L371-L453)

### Ruta `/api/public/recursos/[slug]`

Esta ruta devuelve la ficha de un recurso por slug. Valida el slug, carga el detalle público y descarta borradores salvo que el loader lo permita explícitamente. Si no encuentra el recurso, responde `404`. La respuesta contiene `recurso` y `activos`, eliminando `downloadUrl` antes de enviarlo al cliente.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

### Ruta `/api/public/programas`

Esta ruta lista programas filtrados por categoría, marca, modalidad, nivel y gratis. Usa Redis para cachear resultados según combinación de parámetros. Consulta Strapi por `programas` y `marcas-origen`, mapea categorías, portadas, ediciones abiertas y respuestas de marcas. Devuelve `categorias`, `marcas`, `data` y `total`.

**Fuentes de sección**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/lib/redis.ts:47-66](file://src/lib/redis.ts#L47-L66)

### Ruta `/api/public/programas/[slug]`

Esta ruta devuelve un programa por slug. Usa caché por slug, consulta Strapi con `populate` de marca, ediciones, módulos y lecciones, filtra ediciones abiertas o en curso, y construye una respuesta segura. Responde `404` si no existe.

**Fuentes de sección**
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

### Ruta `/api/public/contextual-guides`

Esta ruta construye guías contextuales para estaciones QR. Consulta recursos publicados, aplica `buildContextualGuidesResponse` con marca, contexto, slugs y límite, y devuelve `guias`.

**Fuentes de sección**
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)

## Vista general de la arquitectura

El flujo público sigue este patrón:

1. Astro recibe la petición.
2. La ruta pública valida parámetros y orígenes CORS.
3. El loader o la ruta directa consulta Strapi.
4. El núcleo de catálogo proyecta un contrato seguro.
5. Se aplica `evaluateReleaseReadiness`.
6. Se filtran ofertas, ediciones y activos.
7. Se responde JSON con metadatos públicos.
8. El frontend renderiza la ficha adaptativa sin conocer rutas privadas.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "Astro"
participant API as "API pública"
participant Loader as "Cargador de catálogo"
participant Strapi as "Strapi"
participant Core as "Núcleo de catálogo"
participant Frontend as "Frontend"
Cliente->>Astro : GET /api/public/recursos
Astro->>API : Ejecutar ruta pública
API->>Loader : loadPublicCatalog()
Loader->>Strapi : Consultar recursos, versiones, ofertas, ediciones, relaciones, marcas
Strapi-->>Loader : Datos crudos
Loader->>Core : projectPublicResource()
Core-->>Loader : Contrato público seguro
API-->>Frontend : {ok, total, items, facets}
Frontend->>Frontend : Renderizar catálogo y filtros
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

## Análisis detallado por componente

### Proyección de recursos y seis colecciones aditivas

El loader carga simultáneamente:

- Recursos de conocimiento.
- Versiones de recurso.
- Ofertas comerciales.
- Ediciones de cohortes.
- Relaciones de recurso.
- Marcas activas.

Luego agrupa versiones, ofertas y ediciones por recurso o programa, resuelve relaciones salientes y proyecta cada recurso mediante `projectPublicResource`. La proyección incluye:

- Metadatos básicos.
- Categoría derivada de recurso o programa.
- Marca y productores.
- Tipo de recurso y presentación.
- Modalidad de entrega.
- Licencia y madurez técnica.
- Estado editorial y estado de producción.
- Procedencia.
- Momentos, contextos, objetivos y competencias.
- Versión vigente y versiones publicadas.
- Activos resumidos.
- Ofertas visibles.
- Disponibilidad visible y condición de acceso.
- Programa asociado.
- Ediciones abiertas.
- Relaciones semánticas.

```mermaid
flowchart TD
Inicio["Inicio de carga"] --> Carga["Cargar seis colecciones desde Strapi"]
Carga --> Agrupar["Agrupar versiones, ofertas y ediciones"]
Agrupar --> Filtrar["Filtrar recursos publicados y marcas públicas"]
Filtrar --> Proyectar["Proyectar recurso público"]
Proyectar --> Oferta["Seleccionar oferta principal"]
Oferta --> Readiness["Evaluar release readiness"]
Readiness --> Categoria["Resolver categoría"]
Categoria --> Presentacion["Clasificar presentación"]
Presentacion --> Salida["Devolver ítem proyectado"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:104-112](file://src/lib/kh-catalog-core.mjs#L104-L112)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

### Release readiness, estados editoriales y disponibilidades comerciales

`evaluateReleaseReleaseReadiness` bloquea la adquisición cuando:

- El recurso no está publicado.
- No hay licencia definida.
- No hay versión vigente publicada.
- No hay oferta comercial.
- La oferta está en preventa en V1.
- La oferta no está disponible.
- No hay política de versión definida.
- Un tipo descargable no tiene activos privados reales obligatorios.

La proyección convierte estos bloqueos en:

- `adquirible`.
- `estadoDisponibilidadVisible`.
- `disponibilidadLabel`.
- `condicionAcceso`.
- `precioCop`.

Los estados editoriales permitidos para el catálogo son `publicado` y `en_actualizacion`. Las disponibilidades comerciales incluyen `disponible`, `agotada`, `pausada`, `retirada` y `preventa`.

```mermaid
flowchart TD
Entrada["Entrada a evaluateReleaseReadiness"] --> Editorial{"Estado editorial es publicado?"}
Editorial --> |No| Bloqueo1["Bloquear: recurso_no_publicado"]
Editorial --> |Sí| Licencia{"Licencia definida?"}
Licencia --> |No| Bloqueo2["Bloquear: licencia_no_definida"]
Licencia --> |Sí| Version{"Versión vigente publicada?"}
Version --> |No| Bloqueo3["Bloquear: sin_version_vigente_publicada"]
Version --> |Sí| Oferta{"Oferta comercial presente?"}
Oferta --> |No| Bloqueo4["Bloquear: sin_oferta_comercial"]
Oferta --> |Sí| Preventa{"Disponibilidad es preventa?"}
Preventa --> |Sí| Bloqueo5["Bloquear: preventa_deshabilitada_v1"]
Preventa --> |No| Disponible{"Disponibilidad es disponible?"}
Disponible --> |No| Bloqueo6["Bloquear: oferta_<estado>"]
Disponible --> |Sí| Descargable{"Tipo descargable?"}
Descargable --> |Sí| Activos{"Activos privados obligatorios válidos?"}
Activos --> |No| Bloqueo7["Bloquear: sin_activos_privados_reales"]
Activos --> |Sí| Apto["Recurso adquirible"]
Descargable --> |No| Apto
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/lib/kh-catalog-core.mjs:155-164](file://src/lib/kh-catalog-core.mjs#L155-L164)
- [src/lib/kh-catalog-core.mjs:186-244](file://src/lib/kh-catalog-core.mjs#L186-L244)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/lib/kh-catalog-core.mjs:155-164](file://src/lib/kh-catalog-core.mjs#L155-L164)
- [src/lib/kh-catalog-core.mjs:186-244](file://src/lib/kh-catalog-core.mjs#L186-L244)

### Fichas adaptativas y evaluación de disponibilidad comercial

La página `p/[slug]` carga el detalle público, decide si es operador, resuelve el tema de marca, determina si es presencial o evento, obtiene matrícula o concesión, y prepara datos para `AdaptiveResourceDetail`. El componente adapta la vista según:

- Presentación: descargable, académico o evento.
- Condición de acceso: gratuito, pago o suscripción.
- Disponibilidad visible.
- Precio y moneda.
- Ediciones abiertas.
- Activos autorizados.
- Módulo y primera lección.
- Sesión y colección favorita.

El badge de disponibilidad muestra mensajes seguros como “Disponible”, “Próximamente”, “Temporalmente no disponible” o precios formateados. Nunca expone rutas internas ni secretos.

```mermaid
classDiagram
class AdaptiveResourceDetail {
+recurso
+activosDetalle
+modulos
+matricula
+activeGrantEntry
+session
+isOperator
+isDraftPreview
+isFavorited
+userCollections
+initialSlots
+theme
+reservasPublicUrl
+appPublicUrl
+accesoRequerido
}
class AvailabilityBadge {
+adquirible
+disponibilidad
+disponibilidadLabel
+condicionAcceso
+precioCop
+moneda
}
class PageP {
+slug
+detail
+theme
+isPresencial
+matricula
+activeGrantEntry
+initialSlots
}
PageP --> AdaptiveResourceDetail : "envía props seguras"
AdaptiveResourceDetail --> AvailabilityBadge : "renderiza estado comercial"
```

**Fuentes del diagrama**
- [src/components/recurso/AdaptiveResourceDetail.astro:1-220](file://src/components/recurso/AdaptiveResourceDetail.astro#L1-L220)
- [src/components/recurso/AvailabilityBadge.astro:1-52](file://src/components/recurso/AvailabilityBadge.astro#L1-L52)
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)

**Fuentes de sección**
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)
- [src/components/recurso/AdaptiveResourceDetail.astro:1-220](file://src/components/recurso/AdaptiveResourceDetail.astro#L1-L220)
- [src/components/recurso/AvailabilityBadge.astro:1-52](file://src/components/recurso/AvailabilityBadge.astro#L1-L52)

### Redirects go, p y r

La ruta `go/[slug]` limpia el slug, verifica que el recurso esté publicado y no retirado ni archivado, y redirige a `r/[slug]` cuando viene de QR o estación, o a `p/[slug]` para fichas normales. Si falla, redirige a `/explorar`.

La ruta `r/[slug]` es una vista de estación QR. Verifica acceso mediante `evaluateStationQrAccess`, emite evento XAPI cuando hay sesión, y muestra pasos rápidos, activos autorizados y enlaces seguros. Si no hay acceso, establece `404`.

```mermaid
flowchart TD
Go["GET /go/:slug"] --> Limpiar["Limpiar slug y parámetros ctx, estacion"]
Limpiar --> Buscar["Buscar recurso publicado"]
Buscar --> Validar{"¿Recurso válido?"}
Validar --> |No| Explorar["Redirigir a /explorar"]
Validar --> |Sí| QR{"ctx=qr o estacion?"}
QR --> |Sí| RedirR["Redirigir a /r/:slug?ctx&estacion"]
QR --> |No| RedirP["Redirigir a /p/:slug?origen=qr"]
RedirR --> Estacion["Ruta r/slug evalúa acceso QR"]
RedirP --> Ficha["Ruta p/slug renderiza ficha adaptativa"]
```

**Fuentes del diagrama**
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)

**Fuentes de sección**
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)

### Segmentación por marca

La página `marca/[marca]` carga la marca, valida que sea pública, obtiene productores, programas y recursos del catálogo público, y renderiza tarjetas. Si no hay recursos, muestra programas; si no hay nada, muestra mensaje vacío. La segmentación también afecta al catálogo público mediante el filtro `marca`.

**Fuentes de sección**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)

### Slugs, tipos de recurso, niveles de madurez y relaciones semánticas

Tipos de recurso admitidos incluyen curso, programa_ruta, microleccion, guia, protocolo, formato, plano, kit_tecnico, taller, evento y actividad. Niveles de madurez van de experimental a consolidado. Estados editoriales incluyen borrador, revisiones, publicado, en_actualizacion, archivado y retirado. Tipos de relación incluyen part_of, requires, complements, derived_from, implements, supersedes, used_in, validated_by y related_to. Las relaciones DAG permiten part_of, requires y supersedes, y se validan contra ciclos.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:3-50](file://src/lib/kh-domain-core.mjs#L3-L50)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [src/lib/kh-catalog-core.mjs:5-17](file://src/lib/kh-catalog-core.mjs#L5-L17)
- [src/lib/kh-catalog-core.mjs:36-42](file://src/lib/kh-catalog-core.mjs#L36-L42)
- [src/lib/kh-catalog-core.mjs:27-35](file://src/lib/kh-catalog-core.mjs#L27-L35)

### Retrocompatibilidad con programas

El loader y la proyección soportan recursos vinculados a un programa. Cuando un recurso tiene `programa_aprendizaje`, se agregan ediciones tanto por recurso como por programa. La ficha pública hereda título, resumen, descripción, portada, horas certificadas, certificación y URL de vitrina cuando corresponde. Esto permite que recursos antiguos sigan mostrando información de programa sin romper contratos existentes.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:97-117](file://src/lib/kh-catalog-loader.ts#L97-L117)
- [src/lib/kh-catalog-loader.ts:207-228](file://src/lib/kh-catalog-loader.ts#L207-L228)
- [src/lib/kh-catalog-core.mjs:257-366](file://src/lib/kh-catalog-core.mjs#L257-L366)

### Ejemplos de respuestas, filtros y slugs

#### Respuesta típica de `/api/public/recursos`

```json
{
  "ok": true,
  "total": 12,
  "totalCatalogo": 45,
  "items": [
    {
      "documentId": "resource-1",
      "slug": "protocolo-muestreo-suelo",
      "titulo": "Protocolo de muestreo de suelo",
      "tipoRecurso": "protocolo",
      "presentacion": "descargable",
      "condicionAcceso": "pago",
      "estadoDisponibilidadVisible": "disponible",
      "ofertas": [
        {
          "codigo": "OF-001",
          "esGratuita": false,
          "precioCop": 45000,
          "moneda": "COP",
          "adquirible": true
        }
      ]
    }
  ],
  "facets": {
    "tipos": [{"value": "protocolo", "label": "Protocolo de campo", "count": 12}],
    "modalidades": [{"value": "descargable", "label": "Descargable", "count": 12}]
  }
}
```

#### Filtros soportados

| Parámetro | Descripción | Ejemplo |
|---|---|---|
| `q` | Búsqueda textual en título, resumen, marca, categoría, tipo, objetivos y competencias | `q=muestreo` |
| `marca` | Slug de marca | `marca=iwage_granja` |
| `categoria` | Slug de categoría | `categoria=suelos` |
| `tipo` | Tipo de recurso | `tipo=protocolo` |
| `modalidad` | Modalidad de entrega | `modalidad=descargable` |
| `acceso` | Condición de acceso | `acceso=pago` |
| `disponibilidad` | Disponibilidad visible | `disponibilidad=disponible` |
| `momento` | Momento de necesidad | `momento=resolver` |
| `contexto` | Contexto de uso | `contexto=campo` |
| `objetivo` | Objetivo de aplicación | `objetivo=diagnostico` |
| `ayuda` | Ayuda inmediata | `ayuda=ficha_visual` |

#### Slugs y tipos

- Slugs canónicos provienen de Strapi y se limpian en rutas públicas.
- Tipos de recurso determinan presentación y políticas de versión.
- Slugs de programa se usan como respaldo para reservas y navegación.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/lib/kh-catalog-core.mjs:409-453](file://src/lib/kh-catalog-core.mjs#L409-L453)

### Rendimiento mediante loaders, caché ACL y validación de DAG

- `loadPublicCatalog` hace llamadas paralelas a Strapi y agrupa datos en memoria.
- `filterPublicResources` filtra en memoria tras cargar el catálogo.
- `buildCatalogFacets` construye facetas sin inventar valores.
- `/api/public/programas` y `/api/public/programas/[slug]` usan Redis con claves específicas por parámetros.
- `cacheGet` y `cacheSet` degradan silenciosamente si Redis no está disponible.
- `validateRelationGraph` detecta duplicados, campos faltantes, tipos inválidos, auto-referencias y ciclos en relaciones DAG.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/pages/api/public/programas.ts:26-144](file://src/pages/api/public/programas.ts#L26-L144)
- [src/lib/redis.ts:47-84](file://src/lib/redis.ts#L47-L84)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Errores típicos en publicación mínima y preventa en V1

Si un recurso no cumple publicación mínima, la respuesta puede mostrar:

- `ok: false` con error genérico en la ruta.
- `not_found` cuando el slug no existe.
- `estadoDisponibilidadVisible` distinto de `disponible`.
- `adquirible: false`.
- `condicionAcceso: en_preparacion`.

Si una oferta está en preventa en V1, `evaluateReleaseReadiness` añade `preventa_deshabilitada_v1` y la oferta no se considera adquirible. El frontend muestra “En preparación” o “Próximamente” según el caso.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:24-58](file://src/pages/api/public/recursos/[slug].ts#L24-L58)
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/components/recurso/AvailabilityBadge.astro:20-52](file://src/components/recurso/AvailabilityBadge.astro#L20-L52)

## Análisis de dependencias

Las dependencias clave son:

- Rutas públicas dependen de `strapiFetch`, `loadPublicCatalog` y `loadPublicResourceDetail`.
- El loader depende de `kh-catalog-core`, `kh-domain-core`, `kh-aliados-core` y `categorias-marketplace`.
- Las páginas `p` y `r` dependen de sesiones, biblioteca personal, XAPI y evaluación de acceso QR.
- Las páginas de marca dependen de catálogo público y temas de marca.

```mermaid
graph LR
APIRecursos["API /recursos"] --> Loader["kh-catalog-loader"]
APIDetail["API /recursos/[slug]"] --> Loader
Loader --> Core["kh-catalog-core"]
Core --> Domain["kh-domain-core"]
Core --> Aliados["kh-aliados-core"]
Core --> Marketplace["categorias-marketplace"]
Loader --> Strapi["strapi"]
Programas["API /programas"] --> Strapi
Programas --> Redis["redis"]
PaginaMarca["marca/[marca]"] --> Loader
PaginaMarca --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Consideraciones de rendimiento

- Usa `Promise.all` para cargar colecciones independientes.
- Limita `pageSize` a valores razonables.
- Usa Redis para listas de programas y detalles por slug.
- Evita exponer `downloadUrl` en respuestas públicas.
- Filtra en memoria después de cargar datos mínimos necesarios.
- Degradación silenciosa ante fallos de Redis.
- Timeouts configurados en `strapiFetch`.
- Facetas calculadas solo sobre datos existentes.

[Esta sección ofrece orientación general sin analizar archivos específicos]

## Guía de resolución de problemas

### Recurso no encontrado

- Verifica que el slug exista en Strapi.
- Verifica que el estado editorial sea `publicado` o `en_actualizacion`.
- Verifica que la marca sea pública.
- Revisa la respuesta `404` con código `not_found`.

### Recurso no adquirible

- Verifica `estado_editorial`.
- Verifica licencia definida.
- Verifica versión vigente publicada.
- Verifica oferta comercial disponible.
- Verifica que no esté en preventa en V1.
- Verifica activos privados obligatorios para tipos descargables.

### Catálogo vacío

- Verifica filtros estrictos.
- Verifica que `filterPublicResources` reciba datos proyectados.
- Verifica que `buildCatalogFacets` tenga entradas reales.
- Verifica CORS y origen permitido.

### Programa no listado

- Verifica `status: published`.
- Verifica filtros de marca, modalidad, nivel y gratis.
- Verifica caché de Redis.
- Verifica mapeo de categoría y portada.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:24-58](file://src/pages/api/public/recursos/[slug].ts#L24-L58)
- [src/lib/kh-domain-core.mjs:215-260](file://src/lib/kh-domain-core.mjs#L215-L260)
- [src/pages/api/public/programas.ts:26-144](file://src/pages/api/public/programas.ts#L26-L144)

## Conclusión

El catálogo público y el descubrimiento de recursos combinan cargas paralelas, proyección segura, evaluación de madurez y control editorial. Las rutas públicas exponen contratos limpios, mientras que la lógica sensible permanece en el servidor. Las fichas adaptativas muestran disponibilidad comercial sin revelar rutas privadas. Los redirects `go`, `p` y `r` normalizan accesos desde QR y canales físicos. La segmentación por marca y las relaciones semánticas completan la experiencia de descubrimiento. El rendimiento se apoya en loaders, caché ACL y validación de DAG.

## Apéndices

### Contratos públicos recomendados

| Endpoint | Método | Respuesta principal | Estado de error |
|---|---|---|---|
| `/api/public/recursos` | GET | `{ok, total, totalCatalogo, items, facets}` | `500` |
| `/api/public/recursos/[slug]` | GET | `{ok, recurso, activos}` | `400`, `404`, `500` |
| `/api/public/programas` | GET | `{ok, categorias, marcas, data, total}` | `500` |
| `/api/public/programas/[slug]` | GET | `{ok, data}` | `400`, `404`, `500` |
| `/api/public/contextual-guides` | GET | `{ok, total, guias}` | `500` |

### Claves de caché de Redis

| Patrón | Alcance | TTL sugerido |
|---|---|---|
| `public:programas:<categoria>:<marca>:<modalidad>:<nivel>:<gratis>` | Lista de programas | 300 segundos |
| `public:programa:<slug>` | Detalle de programa | 300 segundos |

[Esta sección resume contratos y configuración sin analizar archivos específicos]