# API públicas: catálogo, programas y recursos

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
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#análisis-detallado-por-endpoint)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe las rutas públicas expuestas por el BFF Astro que sirven como capa de presentación para el catálogo de formación. Las rutas analizadas son:

- `GET /api/public/recursos`
- `GET /api/public/recursos/[slug]`
- `GET /api/public/programas`
- `GET /api/public/programas/[slug]`
- `GET /api/public/contextual-guides`

El objetivo es documentar los parámetros de consulta, la proyección desde las colecciones aditivas más `programa_aprendizaje` y `edicion-cohorte`, los campos clave del contrato público, el cálculo de `estadoDisponibilidadVisible` mediante `release_readiness`, las relaciones `ResourceRelation`, las reglas de compatibilidad y las limitaciones explícitas de la versión uno.

Las respuestas están diseñadas para clientes externos como `app_iwage`, aplicaciones hermanas y portales asociados. No exponen rutas directas a `strapi/private-files/`, no incluyen `origin_dedup_key` y no activan preventa en esta versión pública.

## Estructura del proyecto

Las rutas públicas viven bajo `src/pages/api/public`. Cada ruta es un controlador Astro que recibe una petición HTTP, aplica validación básica, invoca capas de carga o servicios de dominio y devuelve una respuesta JSON con encabezados CORS y caché.

```mermaid
graph TB
Cliente["Cliente externo<br/>app_iwage u otro origen permitido"] --> Nginx["nginx.conf"]
Nginx --> Astro["BFF Astro SSR<br/>adaptador @astrojs/node"]
Astro --> RecursoLista["GET /api/public/recursos"]
Astro --> RecursoDetalle["GET /api/public/recursos/[slug]"]
Astro --> ProgramaLista["GET /api/public/programas"]
Astro --> ProgramaDetalle["GET /api/public/programas/[slug]"]
Astro --> GuiaContextual["GET /api/public/contextual-guides"]
RecursoLista --> Catalogo["kh-catalog-loader.ts"]
RecursoDetalle --> Catalogo
Catalogo --> Dominio["kh-catalog-core.mjs"]
Dominio --> Negocio["kh-domain-core.mjs"]
ProgramaLista --> Strapi["strapi.ts"]
ProgramaDetalle --> Strapi
GuiaContextual --> Ecosistema["kh-ecosistema-core.mjs"]
Strapi --> BaseDatos["Strapi sobre PostgreSQL"]
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/pages/api/public/programas.ts:26-143](file://src/pages/api/public/programas.ts#L26-L143)
- [src/pages/api/public/programas/[slug].ts:25-142](file://src/pages/api/public/programas/[slug].ts#L25-L142)
- [src/pages/api/public/contextual-guides.ts:5-48](file://src/pages/api/public/contextual-guides.ts#L5-L48)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [src/pages/api/public/programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [src/pages/api/public/contextual-guides.ts:1-49](file://src/pages/api/public/contextual-guides.ts#L1-L49)

## Componentes principales

### Controladores públicos

Cada controlador sigue el mismo patrón:

1. Extrae el encabezado `Origin`.
2. Construye encabezados CORS solo si el origen coincide con una expresión regular permitida.
3. Lee parámetros de consulta.
4. Llama a una función de carga o servicio.
5. Devuelve `{ ok: true }` o `{ ok: false, error }`.
6. Usa `Cache-Control` corto para evitar propagar datos editoriales inestables.

Los orígenes permitidos son dominios `iwage.co`, `espaciosplus.com`, `camilosaldarriaga.com`, `localhost` y `127.0.0.1`.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:5-23](file://src/pages/api/public/recursos/index.ts#L5-L23)
- [src/pages/api/public/recursos/[slug].ts:4-22](file://src/pages/api/public/recursos/[slug].ts#L4-L22)
- [src/pages/api/public/programas.ts:6-24](file://src/pages/api/public/programas.ts#L6-L24)
- [src/pages/api/public/programas/[slug].ts:5-23](file://src/pages/api/public/programas/[slug].ts#L5-L23)
- [src/pages/api/public/contextual-guides.ts:5-10](file://src/pages/api/public/contextual-guides.ts#L5-L10)

### Carga del catálogo público

La función `loadPublicCatalog` hace seis llamadas paralelas a Strapi:

| Colección | Uso en el catálogo público |
|---|---|
| `recursos-conocimiento` | Documento principal del recurso. |
| `versiones-recurso` | Versión vigente, versiones publicadas y activos. |
| `ofertas-comerciales` | Ofertas visibles, precio, moneda y política de versión. |
| `ediciones-cohortes` | Cohortes abiertas o en curso asociadas al recurso o programa. |
| `relaciones-recurso` | Relaciones salientes hacia otros recursos. |
| `marcas-origen` | Marcas activas y públicas. |

Después, agrupa versiones, ofertas y ediciones por `documentId`, selecciona la versión vigente, construye las relaciones salientes y proyecta cada recurso mediante `projectPublicResource`.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:24-57](file://src/lib/kh-catalog-loader.ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:59-125](file://src/lib/kh-catalog-loader.ts#L59-L125)

### Proyección segura del recurso

`projectPublicResource` transforma los datos crudos del dominio en el contrato público seguro. Los cambios más importantes son:

- Filtra ofertas con `disponibilidad_comercial === 'preventa'`.
- Calcula `estadoDisponibilidadVisible` mediante `evaluateReleaseReadiness`.
- Deriva `condicionAcceso` entre `gratuito`, `suscripcion`, `pago` o `en_preparacion`.
- Normaliza `procedencia`, `momentosNecesidad`, `contextosUso`, `objetivosAplicacion` y `competenciasTags`.
- Expone `ofertas`, `versionesPublicadas`, `activosResumen`, `edicionesAbiertas` y `relaciones`.
- No expone rutas físicas ni claves internas de almacenamiento.

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

### Evaluación de disponibilidad visible

`evaluateReleaseReadiness` calcula bloqueadores antes de decidir si un recurso es adquirible y qué estado mostrar públicamente.

```mermaid
flowchart TD
Inicio["Entrada: recurso, versionVigente, activos, oferta, ediciones"] --> Editorial{"Recurso publicado?"}
Editorial --> |No| Bloqueador1["recurso_no_publicado"]
Editorial --> |Sí| Licencia{"Licencia definida?"}
Licencia --> |No| Bloqueador2["licencia_no_definida"]
Licencia --> |Sí| Version{"Version vigente publicada?"}
Version --> |No| Bloqueador3["sin_version_vigente_publicada"]
Version --> |Sí| Oferta{"Oferta comercial válida?"}
Oferta --> |No| Bloqueador4["sin_oferta_comercial"]
Oferta --> |Si| Disponibilidad{"Disponible y sin preventa?"}
Disponibilidad --> |No| Bloqueador5["bloqueador_por_disponibilidad_o_politica"]
Disponibilidad --> |Si| Tipo{"Tipo descargable?"}
Tipo --> |Si| Activos{"Activos privados reales obligatorios?"}
Activos --> |No| Bloqueador6["sin_activos_privados_reales"]
Activos --> |Si| Evento{"Taller, evento o actividad?"}
Evento --> |Si| Ediciones{"Ediciones abiertas?"}
Ediciones --> |No| Bloqueador7["sin_ediciones_abiertas"]
Ediciones --> |Si| Disponible["estadoDisponibilidadVisible = disponible"]
Bloqueador1 --> Estado["Calcular estado según bloqueadores"]
Bloqueador2 --> Estado
Bloqueador3 --> Estado
Bloqueador4 --> Estado
Bloqueador5 --> Estado
Bloqueador6 --> Estado
Bloqueador7 --> Estado
Estado --> Fin["Retornar resultado final"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Relación de recursos

Las relaciones se cargan desde `relaciones-recurso`. En el catálogo agregado se proyectan como relaciones salientes; en el detalle se proyectan tanto salientes como entrantes. El tipo debe pertenecer al catálogo definido en `RELATION_TYPES`, y las relaciones `part_of`, `requires` y `supersedes` se validan contra ciclos dirigidos.

```mermaid
classDiagram
class Recurso {
+string documentId
+string slug
+string titulo
+string tipoRecurso
+string modalidadEntrega
+string madurezTecnica
+string estadoEditorial
+string licenciaTipo
+object procedencia
+object versionVigente
+array relaciones
+array ofertas
+string estadoDisponibilidadVisible
}
class RelacionRecurso {
+string origen
+string destino
+string tipo_relacion
+string direccion
+string recursoSlug
+string titulo
+string tipoRecurso
}
class OfertaComercial {
+string codigo
+boolean esGratuita
+number precioCop
+string moneda
+string versionScope
+boolean adquirible
+string estadoDisponibilidadVisible
}
Recurso "1" o-- "*" RelacionRecurso : "relaciones"
Recurso "1" o-- "*" OfertaComercial : "ofertas"
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-core.mjs:257-365](file://src/lib/kh-catalog-core.mjs#L257-L365)
- [src/lib/kh-catalog-loader.ts:64-78](file://src/lib/kh-catalog-loader.ts#L64-L78)
- [src/lib/kh-catalog-loader.ts:238-260](file://src/lib/kh-catalog-loader.ts#L238-L260)
- [src/lib/kh-domain-core.mjs:39-49](file://src/lib/kh-domain-core.mjs#L39-L49)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:64-78](file://src/lib/kh-catalog-loader.ts#L64-L78)
- [src/lib/kh-catalog-loader.ts:238-260](file://src/lib/kh-catalog-loader.ts#L238-L260)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente app_iwage"
participant Astro as "Controlador public"
participant Loader as "kh-catalog-loader"
participant Core as "kh-catalog-core"
participant Domain as "kh-domain-core"
participant Strapi as "Strapi PostgreSQL"
Cliente->>Astro : GET /api/public/recursos?q=...&marca=...
Astro->>Loader : loadPublicCatalog()
Loader->>Strapi : recursos-conocimiento
Loader->>Strapi : versiones-recurso
Loader->>Strapi : ofertas-comerciales
Loader->>Strapi : ediciones-cohortes
Loader->>Strapi : relaciones-recurso
Loader->>Core : projectPublicResource(...)
Core->>Domain : evaluateReleaseReadiness(...)
Domain-->>Core : {eligible, blockers, estadoDisponibilidadVisible}
Core-->>Loader : recurso proyectado
Loader-->>Astro : items y facets
Astro-->>Cliente : {ok, total, totalCatalogo, items, facets}
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/lib/kh-catalog-loader.ts:24-125](file://src/lib/kh-catalog-loader.ts#L24-L125)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Análisis detallado por endpoint

### GET /api/public/recursos

#### Propósito

Devuelve el catálogo público filtrado y sus facetas. Es la entrada principal para listados, búsqueda y filtros del marketplace.

#### Parámetros de consulta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `q` | cadena | Búsqueda libre en título, subtítulo, resumen, marca, categoría, tipo, objetivos y competencias. |
| `marca` | cadena | Filtra por `marca.slug`. |
| `categoria` | cadena | Filtra por `categoria.slug`. |
| `tipo` | cadena | Filtra por `tipoRecurso`. |
| `modalidad` | cadena | Filtra por `modalidadEntrega`. |
| `acceso` | cadena | Filtra por `condicionAcceso`. |
| `disponibilidad` | cadena | Filtra por `estadoDisponibilidadVisible`. |
| `momento` | cadena | Filtra por valor dentro de `momentosNecesidad`. |
| `contexto` | cadena | Filtra por valor dentro de `contextosUso`. |
| `objetivo` | cadena | Filtra por valor dentro de `objetivosAplicacion`. |
| `ayuda` | cadena | Filtra por `modalidadAyudaInmediata`. |

#### Respuesta exitosa

```json
{
  "ok": true,
  "total": 12,
  "totalCatalogo": 48,
  "items": [],
  "facets": {}
}
```

Campos relevantes por elemento:

| Campo | Origen | Observación |
|---|---|---|
| `documentId` | `recursos-conocimiento.documentId` | Identificador estable del recurso. |
| `slug` | `recursos-conocimiento.slug` | Identificador canónico usado en rutas `/p/[slug]` y `/r/[slug]`. |
| `titulo` | `recursos-conocimiento.titulo` | Título legible. |
| `tipoRecurso` | `recursos-conocimiento.tipo_recurso` | Valor del modelo, no etiqueta. |
| `modalidadEntrega` | `recursos-conocimiento.modalidad_entrega` | Valor del modelo. |
| `madurezTecnica` | `recursos-conocimiento.madurez_tecnica` | Nivel de madurez técnica. |
| `estadoEditorial` | `recursos-conocimiento.estado_editorial` | Estado editorial real. |
| `licenciaTipo` | `recursos-conocimiento.licencia_tipo` | Obligatorio para ser adquirible. |
| `procedencia` | `recursos-conocimiento.procedencia_json` | Objeto normalizado. |
| `versionVigente` | `versiones-recurso` | Solo cuando existe versión vigente publicada. |
| `relaciones` | `relaciones-recurso` | Relaciones salientes. |
| `ofertas` | `ofertas-comerciales` | Sin preventa activa. |
| `estadoDisponibilidadVisible` | `evaluateReleaseReadiness` | `disponible`, `proximamente`, `en_preparacion` o `temporalmente_no_disponible`. |

#### Respuesta de error

```json
{
  "ok": false,
  "error": "Error cargando catálogo público"
}
```

El código HTTP es `500` cuando falla la carga del catálogo.

#### Limitaciones

- La búsqueda es local sobre los elementos ya cargados.
- No hay paginación explícita en la respuesta; el loader usa `pageSize: 250` por colección.
- No expone rutas a archivos privados.
- No incluye `origin_dedup_key`.
- No activa preventa.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:25-59](file://src/pages/api/public/recursos/index.ts#L25-L59)
- [src/lib/kh-catalog-core.mjs:409-452](file://src/lib/kh-catalog-core.mjs#L409-L452)
- [src/lib/kh-catalog-loader.ts:24-125](file://src/lib/kh-catalog-loader.ts#L24-L125)

### GET /api/public/recursos/[slug]

#### Propósito

Devuelve el detalle de un recurso público, incluyendo su proyección completa y activos seguros.

#### Parámetros de ruta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `slug` | cadena | Slug canónico del recurso. |

#### Validación

Si `slug` está vacío o solo contiene espacios, la respuesta es:

```json
{
  "ok": false,
  "error": "slug requerido"
}
```

Código HTTP: `400`.

#### Comportamiento de borradores

La llamada pasa `{ allowDraft: false }`. Por tanto, un recurso no publicado no se resuelve como vista de borrador. Si no encuentra un recurso válido, responde:

```json
{
  "ok": false,
  "error": "Recurso no encontrado",
  "code": "not_found"
}
```

Código HTTP: `404`.

#### Respuesta exitosa

```json
{
  "ok": true,
  "recurso": {},
  "activos": []
}
```

`activos` excluye `downloadUrl` y conserva metadatos limpios. Para activos almacenados en sistema privado, el BFF expone rutas relativas como `/api/assets/[assetKey]/download`, no URLs directas a `strapi/private-files/`.

#### Campos clave

Los campos siguen la misma convicción que la lista: `documentId`, `slug`, `titulo`, `tipoRecurso`, `modalidadEntrega`, `madurezTecnica`, `estadoEditorial`, `licenciaTipo`, `procedencia`, `versionVigente`, `relaciones` y `ofertas`. Además, incluye `activos`, `portadaUrl`, `marca`, `productores`, `categoria`, `versiónVigente`, `versionesPublicadas`, `activosResumen`, `edicionesAbiertas` y `condicionAcceso`.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

### GET /api/public/programas

#### Propósito

Devuelve programas publicados, categorías, marcas activas y cohortes abiertas o en curso.

#### Parámetros de consulta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `categoria` | cadena | Filtra por categoría derivada del programa. |
| `marca` | cadena | Filtra por `marca.slug`. |
| `modalidad` | cadena | Filtra por `modalidad`. |
| `nivel` | cadena | Filtra por `nivel`. |
| `gratis` | cadena | `true` filtra `requiere_pago === false`; `false` filtra `requiere_pago === true`. |

#### Respuesta exitosa

```json
{
  "ok": true,
  "categorias": [],
  "marcas": [],
  "data": [],
  "total": 0
}
```

Campos clave por programa:

| Campo | Origen | Observación |
|---|---|---|
| `documentId` | `programas.documentId` | Identificador estable. |
| `slug` | `programas.slug` | Identificador canónico. |
| `titulo` | `programas.titulo` | Título legible. |
| `subtitulo` | `programas.subtitulo` | Puede ser `null`. |
| `descripcion_corta` | `programas.descripcion_corta` | Puede ser `null`. |
| `modalidad` | `programas.modalidad` | Modalidad pedagógica. |
| `nivel` | `programas.nivel` | Nivel pedagógico. |
| `nivel_acceso` | `programas.nivel_acceso` | Nivel de acceso. |
| `requiere_pago` | `programas.requiere_pago` | Booleano derivado. |
| `precio_cop` | `programas.precio_cop` | Puede ser `null`. |
| `moneda` | `programas.moneda` | Default `COP`. |
| `reservas_recurso_slug` | `programas.reservas_recurso_slug` | Puede ser `null`. |
| `certificable` | `programas.certificable` | Booleano derivado. |
| `horas_certificadas` | `programas.horas_certificadas` | Puede ser `null`. |
| `portadaUrl` | `resolveProgramaCover` | URL pública calculada. |
| `categoria` | `resolveProgramaCategoria` | Objeto con `slug`, `nombre`, `nombreCorto` e `icono`. |
| `marca` | `programas.marca` | Objeto con `slug`, `nombre` y `dominio_publico`. |
| `ediciones` | `programas.ediciones` | Solo `abierta` o `en_curso`. |

#### Caché

La respuesta se almacena en Redis con clave `public:programas:${categoria}:${marca}:${modalidad}:${nivel}:${gratis}` durante 300 segundos.

**Fuentes de sección**
- [src/pages/api/public/programas.ts:26-143](file://src/pages/api/public/programas.ts#L26-L143)

### GET /api/public/programas/[slug]

#### Propósito

Devuelve el detalle completo de un programa, incluyendo marca, ediciones, módulos y lecciones.

#### Parámetros de ruta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `slug` | cadena | Slug canónico del programa. |

#### Validación

Si `slug` está vacío, la respuesta es:

```json
{
  "ok": false,
  "error": "slug requerido"
}
```

Código HTTP: `400`.

#### Respuesta de no encontrado

```json
{
  "ok": false,
  "error": "Programa no encontrado"
}
```

Código HTTP: `404`.

#### Respuesta exitosa

```json
{
  "ok": true,
  "data": {}
}
```

Campos clave:

| Campo | Origen | Observación |
|---|---|---|
| `documentId` | `programas.documentId` | Identificador estable. |
| `slug` | `programas.slug` | Identificador canónico. |
| `titulo` | `programas.titulo` | Título legible. |
| `subtitulo` | `programas.subtitulo` | Puede ser `null`. |
| `descripcion_corta` | `programas.descripcion_corta` | Puede ser `null`. |
| `descripcion` | `programas.descripcion` | Puede ser `null`. |
| `modalidad` | `programas.modalidad` | Modalidad pedagógica. |
| `nivel` | `programas.nivel` | Nivel pedagógico. |
| `nivel_acceso` | `programas.nivel_acceso` | Nivel de acceso. |
| `requiere_pago` | `programas.requiere_pago` | Booleano derivado. |
| `precio_cop` | `programas.precio_cop` | Puede ser `null`. |
| `moneda` | `programas.moneda` | Default `COP`. |
| `reservas_recurso_slug` | `programas.reservas_recurso_slug` | Fallback `frm-[slug]`. |
| `url_vitrina_origen` | `programas.url_vitrina_origen` | Puede ser `null`. |
| `certificable` | `programas.certificable` | Booleano derivado. |
| `horas_certificadas` | `programas.horas_certificadas` | Puede ser `null`. |
| `marca` | `programas.marca` | Incluye `tema_json`. |
| `ediciones` | `programas.ediciones` | Solo `abierta` o `en_curso`. |
| `modulos` | `programas.modulos` | Orden ascendente por `orden`. |
| `lecciones` | `programas.modulos[].lecciones` | Campos mínimos de navegación. |

#### Caché

La respuesta se almacena en Redis con clave `public:programa:[slug]` durante 300 segundos.

**Fuentes de sección**
- [src/pages/api/public/programas/[slug].ts:25-142](file://src/pages/api/public/programas/[slug].ts#L25-L142)

### GET /api/public/contextual-guides

#### Propósito

Devuelve guías contextuales para embeber en aplicaciones hermanas. No inventa recursos; filtra recursos existentes y construye enlaces seguros.

#### Parámetros de consulta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `marca` | cadena | Filtra por slug de marca. |
| `contexto` | cadena | Coincide con `contextos_uso` o texto del título, resumen o categoría. |
| `slugs` | cadena | Lista separada por comas. |
| `limit` | número | Máximo 20, mínimo 1, default 6. |

#### Respuesta exitosa

```json
{
  "ok": true,
  "total": 3,
  "guias": []
}
```

Campos clave por guía:

| Campo | Origen | Observación |
|---|---|---|
| `slug` | `recursos-conocimiento.slug` | Identificador canónico. |
| `titulo` | `recursos-conocimiento.titulo` | Título legible. |
| `resumen` | `recursos-conocimiento.resumen` | Puede ser `null`. |
| `tipoRecurso` | `recursos-conocimiento.tipo_recurso` | Valor del modelo. |
| `modalidadEntrega` | `recursos-conocimiento.modalidad_entrega` | Valor del modelo. |
| `madurezTecnica` | `recursos-conocimiento.madurez_tecnica` | Default `preliminar`. |
| `marcaSlug` | `recursos-conocimiento.marca.slug` | Puede ser `null`. |
| `marcaNombre` | `recursos-conocimiento.marca.nombre` | Default `Iwagé Conocimiento`. |
| `momentosNecesidad` | `recursos-conocimiento.momentos_necesidad` | Array. |
| `contextosUso` | `recursos-conocimiento.contextos_uso` | Array. |
| `objetivosAplicacion` | `recursos-conocimiento.objetivos_aplicacion_json` | Máximo 4. |
| `urlFicha` | `buildContextualGuidesResponse` | Ruta `/p/[slug]`. |
| `urlEstacionQr` | `buildContextualGuidesResponse` | Ruta `/r/[slug]?ctx=qr`. |

**Fuentes de sección**
- [src/pages/api/public/contextual-guides.ts:5-48](file://src/pages/api/public/contextual-guides.ts#L5-L48)
- [src/lib/kh-ecosistema-core.mjs:139-193](file://src/lib/kh-ecosistema-core.mjs#L139-L193)

## Análisis de dependencias

```mermaid
graph LR
PublicRecursos["GET /api/public/recursos"] --> CatalogLoader["kh-catalog-loader.ts"]
PublicRecursosSlug["GET /api/public/recursos/[slug]"] --> CatalogLoader
CatalogLoader --> CatalogCore["kh-catalog-core.mjs"]
CatalogCore --> DomainCore["kh-domain-core.mjs"]
CatalogLoader --> StrapiClient["strapi.ts"]
PublicProgramas["GET /api/public/programas"] --> StrapiClient
PublicProgramasSlug["GET /api/public/programas/[slug]"] --> StrapiClient
PublicGuides["GET /api/public/contextual-guides"] --> Ecosystem["kh-ecosistema-core.mjs"]
Ecosystem --> DomainCore
StrapiClient --> Postgres["PostgreSQL vía Strapi"]
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/index.ts:2-3](file://src/pages/api/public/recursos/index.ts#L2-L3)
- [src/pages/api/public/recursos/[slug].ts:2](file://src/pages/api/public/recursos/[slug].ts#L2)
- [src/pages/api/public/programas.ts:2-4](file://src/pages/api/public/programas.ts#L2-L4)
- [src/pages/api/public/programas/[slug].ts:2-3](file://src/pages/api/public/programas/[slug].ts#L2-L3)
- [src/pages/api/public/contextual-guides.ts:2-3](file://src/pages/api/public/contextual-guides.ts#L2-L3)
- [src/lib/kh-catalog-loader.ts:1-5](file://src/lib/kh-catalog-loader.ts#L1-L5)
- [src/lib/kh-catalog-core.mjs:1-3](file://src/lib/kh-catalog-core.mjs#L1-L3)
- [src/lib/kh-domain-core.mjs:1](file://src/lib/kh-domain-core.mjs#L1)
- [src/lib/strapi.ts:1-3](file://src/lib/strapi.ts#L1-L3)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-5](file://src/lib/kh-catalog-loader.ts#L1-L5)
- [src/lib/kh-catalog-core.mjs:1-3](file://src/lib/kh-catalog-core.mjs#L1-L3)
- [src/lib/kh-domain-core.mjs:1-51](file://src/lib/kh-domain-core.mjs#L1-L51)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

## Consideraciones de rendimiento

- `GET /api/public/recursos` carga hasta 250 registros por colección y aplica filtros en memoria.
- `GET /api/public/programas` y `GET /api/public/programas/[slug]` usan caché de Redis con TTL de 300 segundos.
- `GET /api/public/contextual-guides` aplica un límite máximo de 20 resultados.
- Las respuestas públicas usan `Cache-Control` corto para permitir revalidación rápida tras cambios editoriales.
- Las llamadas a Strapi tienen timeout de diez segundos por operación.
- El catálogo público filtra recursos cuyo `estado_editorial` no es `publicado` o `en_actualizacion`, y cuya marca no es pública.

[Esta sección ofrece orientación general basada en el comportamiento observado; no requiere análisis adicional de archivos específicos.]

## Guía de solución de problemas

### Errores comunes

| Síntoma | Posible causa | Acción recomendada |
|---|---|---|
| `ok: false, error: "slug requerido"` | Falta o espacio blanco en `slug`. | Envía un slug limpio y no vacío. |
| `ok: false, error: "Recurso no encontrado"` | El recurso no tiene estado `publicado` o `en_actualizacion`, o la marca no es pública. | Verifica el estado editorial y la publicación de la marca. |
| `ok: false, error: "Programa no encontrado"` | El slug no corresponde a un programa publicado. | Verifica el slug canónico del programa. |
| `estadoDisponibilidadVisible: "proximamente"` | Falta versión vigente publicada o activos privados obligatorios. | Publica la versión vigente y añade activos privados reales. |
| `estadoDisponibilidadVisible: "en_preparacion"` | El recurso está en revisión técnica o editorial y falta versión o activos. | Completa la producción editorial y los activos. |
| `estadoDisponibilidadVisible: "temporalmente_no_disponible"` | Oferta no disponible, preventa o política de versión faltante. | Define `disponibilidad_comercial === 'disponible'` y `version_scope`. |
| `acquirible: false` | Uno o más bloqueadores de `evaluateReleaseReadiness`. | Corrige licencia, versión, oferta, activos o ediciones. |
| Origen rechazado por CORS | El encabezado `Origin` no coincide con la lista permitida. | Usa un dominio autorizado o `localhost` en desarrollo. |
| Respuesta vacía en `relaciones` | No existen entradas en `relaciones-recurso` con `destino.slug`. | Crea relaciones válidas con tipos permitidos. |

### Reglas de compatibilidad

- `tipoRecurso` debe coincidir con el catálogo interno para filtros exactos.
- `modalidadEntrega` debe coincidir con el catálogo interno.
- `licenciaTipo` es obligatorio para que el recurso sea adquirible.
- `version_scope` debe estar definido en la oferta comercial.
- `estadoDisponibilidadVisible` depende de `recurso.estado_editorial`, `versionVigente`, `activos`, `oferta` y `ediciones`.
- Las relaciones deben usar tipos permitidos y no pueden crear ciclos en `part_of`, `requires` o `supersedes`.

### Limitaciones explícitas

- No existen URLs públicas directas a `strapi/private-files/`.
- No se expone `origin_dedup_key` en las respuestas públicas.
- La preventa activa no habilita la adquisición en esta versión pública.
- Las rutas privadas se exponen como rutas relativas del BFF, por ejemplo `/api/assets/[assetKey]/download`.
- Las ediciones mostradas son solo `abierta` o `en_curso`.
- Las ofertas con `disponibilidad_comercial === 'preventa'` se filtran antes de proyectarse.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/pages/api/public/programas/[slug].ts:25-142](file://src/pages/api/public/programas/[slug].ts#L25-L142)
- [src/lib/kh-catalog-core.mjs:155-164](file://src/lib/kh-catalog-core.mjs#L155-L164)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [src/lib/kh-catalog-loader.ts:82-118](file://src/lib/kh-catalog-loader.ts#L82-L118)

## Conclusión

Las APIs públicas proporcionan un contrato seguro y predecible para clientes externos. El catálogo se construye desde seis colecciones aditivas más `programa_aprendizaje` y `edicion-cohorte`, pero la proyección final elimina información sensible, oculta rutas privadas y aplica reglas estrictas de disponibilidad.

Para integrar correctamente un cliente como `app_iwage`:

1. Usa `GET /api/public/recursos` para listados y facetas.
2. Usa `GET /api/public/recursos/[slug]` para detalles y activos seguros.
3. Usa `GET /api/public/programas` y `GET /api/public/programas/[slug]` para catálogo de programas.
4. Usa `GET /api/public/contextual-guides` para guías contextuales limitadas.
5. Confía en `documentId`, `slug`, `titulo`, `tipoRecurso`, `modalidadEntrega`, `madurezTecnica`, `estadoEditorial`, `licenciaTipo`, `procedencia`, `versionVigente`, `relaciones` y `ofertas`.
6. Interpreta `estadoDisponibilidadVisible` como señal de visibilidad, no como autorización de descarga.
7. No asumas `origin_dedup_key`, rutas a `strapi/private-files/` ni preventa activa.

[Esta sección resume hallazgos sin analizar archivos adicionales.]

## Apéndices

### Flujo de detalle de recurso

```mermaid
sequenceDiagram
participant Cliente as "Cliente app_iwage"
participant Controlador as "GET /api/public/recursos/[slug]"
participant Loader as "loadPublicResourceDetail"
participant Strapi as "Strapi"
participant Core as "projectPublicResource"
Cliente->>Controlador : GET /api/public/recursos/[slug]
Controlador->>Loader : loadPublicResourceDetail(slug, allowDraft=false)
Loader->>Strapi : recursos-conocimiento published
Loader->>Strapi : versiones-recurso
Loader->>Strapi : ofertas-comerciales
Loader->>Strapi : ediciones-cohortes
Loader->>Strapi : relaciones-recurso origen y destino
Loader->>Core : projectPublicResource(...)
Core-->>Loader : recurso proyectado
Loader-->>Controlador : {recurso, activosDetalle}
Controlador-->>Cliente : {ok, recurso, activos}
```

**Fuentes del diagrama**
- [src/pages/api/public/recursos/[slug].ts:24-57](file://src/pages/api/public/recursos/[slug].ts#L24-L57)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [src/lib/kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

### Modelo de disponibilidad visible

```mermaid
stateDiagram-v2
[*] --> Evaluando
Evaluando --> Disponible : "Sin bloqueadores"
Evaluando --> EnPreparacion : "Bloqueadores de producción o revisión"
Evaluando --> Proximamente : "Falta versión o activos"
Evaluando --> TemporalmenteNoDisponible : "Oferta no disponible o preventa"
Disponible --> [*]
EnPreparacion --> [*]
Proximamente --> [*]
TemporalmenteNoDisponible --> [*]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)