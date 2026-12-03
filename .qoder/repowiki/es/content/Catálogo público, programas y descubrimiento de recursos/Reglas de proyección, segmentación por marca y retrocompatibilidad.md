# Reglas de proyección, segmentación por marca y retrocompatibilidad

<cite>
**Archivos referenciados en este documento**
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [tests/kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para el catálogo público](#estructura-del-proyecto-relevante-para-el-catalogo-publico)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de errores desde el frontend](#guia-de-resolucion-de-errores-desde-el-frontend)
9. [Conclusión](#conclusion)

## Introducción

Este documento explica cómo el sistema transforma datos crudos de Strapi en respuestas públicas del catálogo sin exponer credenciales, lógica editorial ni rutas internas. El flujo se divide en tres capas:

- **Carga segura**: `kh-catalog-loader.ts` realiza lecturas paralelas a Strapi y agrupa versiones, ofertas, ediciones y relaciones por recurso.
- **Proyección pública**: `kh-catalog-core.mjs` aplica `release_readiness`, estados editoriales, disponibilidades comerciales, `version_scope` y políticas de preventa en V1.
- **Validación de dominio**: `kh-domain-core.mjs` valida tipos de recurso, niveles de madurez, alcances de versión y el grafo de relaciones semánticas.

Las páginas `explorar.astro` y `marca/[marca].astro` consumen únicamente la salida proyectada. No acceden directamente a campos internos ni a tokens de Strapi.

## Estructura del proyecto relevante para el catálogo público

El portal es un BFF Astro 7 que sirve contenido SSR detrás de nginx; Strapi 5 con PostgreSQL es un servicio separado. Los núcleos de dominio son módulos ESM `.mjs` con sus declaraciones `.d.mts`; no hay compilación TypeScript sobre ellos.

```mermaid
graph TB
Cliente["Cliente web"] --> Explorar["explorar.astro"]
Cliente --> Marca["marca/[marca].astro"]
Cliente --> ApiPublica["API pública /api/public/recursos"]
Explorar --> Cargador["loadPublicCatalog()"]
Marca --> Cargador
ApiPublica --> Cargador
Cargador --> Strapi["Strapi REST"]
Cargador --> Proyeccion["projectPublicResource()"]
Proyeccion --> Dominio["evaluateReleaseReadiness()"]
Proyeccion --> Facetas["buildCatalogFacets()"]
Proyeccion --> Filtro["filterPublicResources()"]
```

**Fuentes del diagrama**
- [src/pages/explorar.astro:22-41](file://src/pages/explorar.astro#L22-L41)
- [src/pages/marca/[marca].astro:14-40](file://src/pages/marca/[marca].astro#L14-L40)
- [src/pages/api/public/recursos/index.ts:25-52](file://src/pages/api/public/recursos/index.ts#L25-L52)
- [src/lib/kh-catalog-loader.ts:24-124](file://src/lib/kh-catalog-loader.ts#L24-L124)
- [src/lib/kh-catalog-core.mjs:169-365](file://src/lib/kh-catalog-core.mjs#L169-L365)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Componentes centrales

| Componente | Responsabilidad principal | Entrada crítica | Salida pública |
|---|---|---|---|
| `kh-catalog-loader.ts` | Agrupar recursos, versiones, ofertas, ediciones y relaciones antes de proyectar | `recursos-conocimiento`, `versiones-recurso`, `ofertas-comerciales`, `ediciones-cohortes`, `relaciones-recurso`, `marcas-origen` | `{ items, facets, marcas }` |
| `kh-catalog-core.mjs` | Proyectar contrato público seguro y aplicar reglas de disponibilidad | Recurso crudo, versión vigente, activos, ofertas y ediciones | Objeto de ficha pública con `adquirible`, `estadoDisponibilidadVisible`, `condicionAcceso` y `ofertas` |
| `kh-domain-core.mjs` | Validar semver, alcance de versión, grafo DAG y estado de publicación | Grant, semver, tipo de relación, metadatos pedagógicos | Resultados booleanos o mensajes como `cycle_detected`, `preventa_deshabilitada_v1` |
| `explorar.astro` | Renderizar catálogo filtrado por parámetros URL | Parámetros `q`, `marca`, `categoria`, `tipo`, `modalidad`, `acceso`, `disponibilidad`, `momento`, `contexto`, `objetivo` | Tarjetas de recurso sin secretos |
| `marca/[marca].astro` | Segmentar por marca aliada verificada | Slug de marca y productores activos | Programa o recurso de la marca, redirige a `/explorar` si no es pública |
| `api/public/recursos/index.ts` | Exponer JSON filtrado con CORS restringido | Mismos filtros que la página | `{ ok, total, totalCatalogo, items, facets }` |

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:169-452](file://src/lib/kh-catalog-core.mjs#L169-L452)
- [src/lib/kh-domain-core.mjs:3-50](file://src/lib/kh-domain-core.mjs#L3-L50)
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/pages/explorar.astro:8-41](file://src/pages/explorar.astro#L8-L41)
- [src/pages/marca/[marca].astro:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [src/pages/api/public/recursos/index.ts:5-52](file://src/pages/api/public/recursos/index.ts#L5-L52)

## Vista general de la arquitectura

La capa de presentación nunca ve `STRAPI_TOKEN`. La autenticación a Strapi ocurre dentro del servidor mediante `strapi.ts`, que añade el encabezado `Authorization` solo cuando existe el token. Las páginas y la API pública reciben objetos ya limpios.

```mermaid
sequenceDiagram
participant Usuario as "Usuario"
participant Astro as "Astro SSR"
participant Loader as "loadPublicCatalog()"
participant Strapi as "Strapi REST"
participant Core as "kh-catalog-core.mjs"
participant Domain as "kh-domain-core.mjs"
Usuario->>Astro : GET /explorar
Astro->>Loader : loadPublicCatalog()
Loader->>Strapi : Recursos, versiones, ofertas, ediciones, relaciones, marcas
Strapi-->>Loader : Datos crudos agrupados
Loader->>Core : projectPublicResource(...)
Core->>Domain : evaluateReleaseReadiness(...)
Domain-->>Core : { eligible, blockers, estadoDisponibilidadVisible }
Core-->>Astro : Ficha pública proyectada
Astro-->>Usuario : Catálogo sin credenciales ni lógica editorial
```

**Fuentes del diagrama**
- [src/pages/explorar.astro:22-41](file://src/pages/explorar.astro#L22-L41)
- [src/lib/kh-catalog-loader.ts:24-124](file://src/lib/kh-catalog-loader.ts#L24-L124)
- [src/lib/strapi.ts:21-79](file://src/lib/strapi.ts#L21-L79)
- [src/lib/kh-catalog-core.mjs:169-365](file://src/lib/kh-catalog-core.mjs#L169-L365)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Análisis detallado de componentes

### Proyección pública y reglas de disponibilidad en V1

`projectPublicResource` es el punto donde los datos crudos se convierten en una respuesta pública. Sus responsabilidades clave son:

1. Filtrar ofertas activas de preventa.
2. Seleccionar oferta principal.
3. Calcular `release_readiness`.
4. Derivar `condicionAcceso`: gratuito, pago, suscripción o preparación.
5. Normalizar versión vigente, versiones publicadas, activos resumidos y ediciones abiertas.
6. Incluir relaciones salientes sin exponer estructura interna de Strapi.

#### Reglas de release_readiness

| Condición | Bloqueo | Comportamiento visible |
|---|---|---|
| Recurso no publicado | `recurso_no_publicado` | No adquirible |
| Licencia no definida | `licencia_no_definida` | No adquirible |
| Sin versión vigente publicada | `sin_version_vigente_publicada` | Puede mostrar `proximamente` o `en_preparacion` según producción |
| Oferta ausente | `sin_oferta_comercial` | No adquirible |
| Oferta en preventa | `preventa_deshabilitada_v1` | No adquirible en V1 |
| Oferta no disponible | `oferta_<estado>` | No adquirible |
| Descargable sin activo privado real | `sin_activos_privados_reales` | No adquirible |
| Taller, evento o actividad sin edición abierta | `sin_ediciones_abiertas` | No adquirible |

```mermaid
flowchart TD
Inicio["Evaluar release_readiness"] --> Editorial{"Recurso publicado<br/>y con licencia?"}
Editorial --> |No| BloqueoEditorial["Agregar bloqueadores editoriales"]
Editorial --> |Sí| Version{"Versión vigente<br/>publicada y vigente?"}
Version --> |No| BloqueoVersion["Agregar bloqueador de versión"]
Version --> |Sí| Oferta{"Oferta comercial<br/>existe?"}
Oferta --> |No| BloqueoOferta["Agregar bloqueador de oferta"]
Oferta --> |Sí| Preventa{"¿Preventa en V1?"}
Preventa --> |Sí| BloqueoPreventa["Deshabilitar preventa en V1"]
Preventa --> |No| Estado{"Estado comercial<br/>es disponible?"}
Estado --> |No| BloqueoEstado["Bloquear por estado comercial"]
Estado --> |Sí| Tipo{"Tipo descargable?"}
Tipo --> |Sí| Activo{"Activo obligatorio<br/>privado real?"}
Activo --> |No| BloqueoActivo["Bloquear sin activo privado"]
Activo --> |Sí| Evento{"Taller, evento o actividad?"}
Evento --> |Sí| Edicion{"Edición abierta o en curso?"}
Edicion --> |No| BloqueoEdicion["Bloquear sin edición abierta"]
Edicion --> |Sí| Disponible["Adquirible"]
Tipo --> |No| Evento
BloqueoEditorial --> Resultado["Calcular estado visible"]
BloqueoVersion --> Resultado
BloqueoOferta --> Resultado
BloqueoPreventa --> Resultado
BloqueoEstado --> Resultado
BloqueoActivo --> Resultado
BloqueoEdicion --> Resultado
Resultado --> Fin["Resultado público"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/kh-catalog-core.mjs:179-244](file://src/lib/kh-catalog-core.mjs#L179-L244)
- [src/lib/kh-catalog-core.mjs:337-343](file://src/lib/kh-catalog-core.mjs#L337-L343)

#### Ejemplo de entrada y salida

Entrada mínima válida:

- Recurso con `estado_editorial: 'publicado'` y `licencia_tipo` definido.
- Versión vigente con `estado: 'publicada'` y `es_vigente: true`.
- Oferta con `disponibilidad_comercial: 'disponible'` y `version_scope`.
- Si es descargable, al menos un activo obligatorio con `storage_driver: 'private_fs'` y `ruta_privada` que comience por `recursos/`.

Salida pública esperada:

- `adquirible: true`.
- `estadoDisponibilidadVisible: 'disponible'`.
- `condicionAcceso` derivado de la oferta.
- `precioCop` numérico o `null`.
- `moneda` por defecto `'COP'`.
- `versionScopePrincipal` y su etiqueta legible.
- `ofertas` sin preventa activa.

Si falta un activo privado obligatorio, la salida debe tener `adquirible: false` y `estadoDisponibilidadVisible: 'proximamente'` o `'en_preparacion'` según `estado_produccion`.

**Fuentes de sección**
- [src/lib/kh-catalog-core.mjs:155-365](file://src/lib/kh-catalog-core.mjs#L155-L365)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [tests/kh-domain-core.test.mjs:105-135](file://tests/kh-domain-core.test.mjs#L105-L135)

### Validación de tipos, madurez, version_scope y grafo semántico

`kh-domain-core.mjs` define los vocabularios permitidos y las reglas de acceso.

| Concepto | Valores o regla | Impacto |
|---|---|---|
| Tipos de recurso | `curso`, `programa_ruta`, `microleccion`, `guia`, `protocolo`, `formato`, `plano`, `kit_tecnico`, `taller`, `evento`, `actividad` | Determinan presentación y política de versión |
| Modalidades de entrega | `descargable`, `asincrono`, `presencial`, `hibrido`, `sincronico`, `interactivo` | Se proyectan como etiquetas públicas |
| Niveles de madurez | `experimental`, `preliminar`, `revisado`, `validado`, `consolidado` | Solo se muestran si están definidos |
| Estados editoriales | `borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado` | Controlan visibilidad y carga |
| Disponibilidades comerciales | `disponible`, `agotada`, `pausada`, `retirada`, `preventa` | Preventa está deshabilitada en V1 |
| Alcances de versión | `fixed_version`, `minor_updates`, `all_versions`, `time_boxed` | Controlan acceso a versiones futuras |
| Relaciones válidas | `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by`, `related_to` | Solo algunas forman DAG |
| Relaciones DAG | `part_of`, `requires`, `supersedes` | Deben evitar ciclos |

#### Semver y alcance de versión

`evaluateVersionAccess` implementa estas reglas:

- Un grant inactivo niega acceso.
- Una versión borrador niega acceso.
- Un grant expirado niega acceso.
- `time_boxed` requiere `expira_at`.
- `all_versions` permite cualquier versión publicada.
- `fixed_version` exige coincidencia exacta.
- `minor_updates` exige misma versión mayor y versión igual o superior a la inicial.

#### Grafo de relaciones semánticas

`validateRelationGraph` rechaza:

- Campos faltantes.
- Tipo de relación inválido.
- Autorreferencia.
- Relación duplicada.
- Ciclo en relaciones `part_of`, `requires` o `supersedes`.

```mermaid
flowchart TD
Entrada["Nueva relación"] --> Campos{"origen, destino y tipo presentes?"}
Campos --> |No| RechazoCampos["missing_fields"]
Campos --> |Sí| Tipo{"tipo_relacion permitido?"}
Tipo --> |No| RechazoTipo["invalid_relation_type"]
Tipo --> |Sí| Auto{"origen === destino?"}
Auto --> |Sí| RechazoAuto["self_reference"]
Auto --> |No| Duplicado{"Relación idéntica existente?"}
Duplicado --> |Sí| RechazoDup["duplicate_relation"]
Duplicado --> |No| Dag{"Es part_of, requires o supersedes?"}
Dag --> |No| Aceptada["ok: true"]
Dag --> |Sí| Busqueda{"Existe camino destino → origen?"}
Busqueda --> |Sí| Ciclo["cycle_detected"]
Busqueda --> |No| Aceptada
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:3-50](file://src/lib/kh-domain-core.mjs#L3-L50)
- [src/lib/kh-domain-core.mjs:64-92](file://src/lib/kh-domain-core.mjs#L64-L92)
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [tests/kh-domain-core.test.mjs:12-63](file://tests/kh-domain-core.test.mjs#L12-L63)
- [tests/kh-domain-core.test.mjs:65-103](file://tests/kh-domain-core.test.mjs#L65-L103)

### Segmentación por marca

La página `marca/[marca].astro` aplica tres filtros antes de renderizar:

1. La marca debe estar publicada.
2. `isPartnerBrandPublic` debe aprobarla.
3. Solo productores activos se muestran.

Si no encuentra una marca pública, redirige a `/explorar`. Luego combina programas de Strapi con recursos ya proyectados del catálogo público.

```mermaid
flowchart TD
Solicitud["GET /marca/[slug]"] --> Buscar["Buscar marca publicada por slug"]
Buscar --> Publica{"Marca pública<br/>por isPartnerBrandPublic?"}
Publica --> |No| Redirigir["Redirigir a /explorar"]
Publica --> |Sí| Productores["Filtrar productores activos"]
Productores --> Programas["Cargar programas de la marca"]
Programas --> Catalogo["Cargar catálogo público"]
Catalogo --> Filtrar["Filtrar recursos por marca.slug"]
Filtrar --> Render["Renderizar tarjetas o programa"]
```

**Fuentes del diagrama**
- [src/pages/marca/[marca].astro:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [src/pages/marca/[marca].astro:29-40](file://src/pages/marca/[marca].astro#L29-L40)

**Fuentes de sección**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)

### Cómo explorar.astro combina catálogo, programas y marcas sin exponer secretos

`explorar.astro` sigue este orden:

1. Lee parámetros URL.
2. Llama `loadPublicCatalog()`.
3. Aplica `filterPublicResources()` sobre los ítems ya proyectados.
4. Construye facetas y enlaces de categoría.
5. Renderiza tarjetas con `ResourceCard`.

No llama a Strapi directamente. No imprime tokens. No muestra estados editoriales internos como `revision_tecnica` ni `revision_editorial`.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Pagina as "explorar.astro"
participant Cargador as "loadPublicCatalog()"
participant Filtro as "filterPublicResources()"
participant Tarjeta as "ResourceCard.astro"
Navegador->>Pagina : /explorar?marca=...&tipo=...
Pagina->>Cargador : loadPublicCatalog()
Cargador-->>Pagina : { items, facets }
Pagina->>Filtro : filterPublicResources(items, query)
Filtro-->>Pagina : lista filtrada
Pagina->>Tarjeta : recurso proyectado
Tarjeta-->>Navegador : tarjeta pública
```

**Fuentes del diagrama**
- [src/pages/explorar.astro:8-41](file://src/pages/explorar.astro#L8-L41)
- [src/pages/explorar.astro:43-68](file://src/pages/explorar.astro#L43-L68)
- [src/pages/explorar.astro:257-267](file://src/pages/explorar.astro#L257-L267)

**Fuentes de sección**
- [src/pages/explorar.astro:1-271](file://src/pages/explorar.astro#L1-L271)

### API pública y límites de exposición

`/api/public/recursos` reutiliza `loadPublicCatalog()` y `filterPublicResources()`. Su seguridad depende de:

- Origen permitido por regex.
- Encabezado `Vary: Origin`.
- Cache corto con `stale-while-revalidate`.
- Respuesta estructurada con `ok`, `total`, `totalCatalogo`, `items` y `facets`.

No expone `STRAPI_TOKEN`, rutas privadas ni lógica de concesiones.

**Fuentes de sección**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/lib/strapi.ts:21-79](file://src/lib/strapi.ts#L21-L79)

## Análisis de dependencias

```mermaid
graph LR
Explorar["explorar.astro"] --> Cargador["kh-catalog-loader.ts"]
Marca["marca/[marca].astro"] --> Cargador
ApiPublica["api/public/recursos/index.ts"] --> Cargador
Cargador --> Strapi["strapi.ts"]
Cargador --> Core["kh-catalog-core.mjs"]
Cargador --> Dominio["kh-domain-core.mjs"]
Core --> Dominio
Core --> Aliados["kh-aliados-core.mjs"]
Core --> Categorias["categorias-marketplace.mjs"]
Explorar --> Filtro["filterPublicResources()"]
ApiPublica --> Filtro
```

**Fuentes del diagrama**
- [src/pages/explorar.astro:1-6](file://src/pages/explorar.astro#L1-L6)
- [src/pages/marca/[marca].astro:1-6](file://src/pages/marca/[marca].astro#L1-L6)
- [src/pages/api/public/recursos/index.ts:1-3](file://src/pages/api/public/recursos/index.ts#L1-L3)
- [src/lib/kh-catalog-loader.ts:1-5](file://src/lib/kh-catalog-loader.ts#L1-L5)
- [src/lib/kh-catalog-core.mjs:1-3](file://src/lib/kh-catalog-core.mjs#L1-L3)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

## Consideraciones de rendimiento

El cargador ya aplica varias optimizaciones:

- Usa `Promise.all` para cargar recursos, versiones, ofertas, ediciones, relaciones y marcas en paralelo.
- Agrupa resultados por `documentId` con `groupByKey`.
- Limita paginación a 250 registros por colección en la vista de catálogo.
- Filtra recursos por `estado_editorial` antes de proyectar.
- Filtra marcas por `isPartnerBrandPublic`.
- Calcula facetas una sola vez sobre los ítems proyectados.

Recomendaciones adicionales:

1. **Evita lecturas innecesarias a Strapi.** No vuelvas a llamar `strapiFetch` desde el cliente; usa siempre `loadPublicCatalog()` o la API pública.
2. **Mantén `pageSize` conservador.** Si el catálogo crece, considera cachear `loadPublicCatalog()` por ruta o por tiempo corto.
3. **No proyectes recursos no publicados.** Ya se filtra por `publicado` y `en_actualizacion`; no añadas más condiciones costosas en el cliente.
4. **Usa facetas existentes.** `buildCatalogFacets` evita inventar valores vacíos; no construyas filtros sobre atributos no proyectados.
5. **Limita relaciones a lo necesario.** `loadPublicResourceDetail` hace llamadas específicas por slug; no cargues todas las relaciones entrantes y salientes para cada recurso en vistas masivas.
6. **Aprovecha `Cache-Control` de la API pública.** El encabezado permite revalidación estal, útil para clientes externos autorizados.

[No se requieren fuentes porque esta sección resume patrones ya documentados arriba]

## Guía de resolución de errores desde el frontend

| Síntoma | Causa probable | Resolución |
|---|---|---|
| Recurso aparece como “Próximamente” | Falta activo privado obligatorio en descargables | Verifica que exista al menos un activo obligatorio con `storage_driver: 'private_fs'` y `ruta_privada` que empiece por `recursos/` |
| Recurso aparece como “Temporalmente no disponible” | Oferta en preventa, agotada, pausada o retirada | En V1, `preventa` bloquea la elegibilidad; cambia a `disponible` o elimina la oferta preventiva |
| Precio aparece como `null` | Oferta principal gratuita o ausencia de oferta | Revisa `ofertaPrincipal.es_gratuita` y `precio_cop`; la moneda por defecto es `COP` |
| `condicionAcceso` es `pago` aunque debería ser `suscripcion` | Oferta no indica suscripción | Define `incluye_suscripcion` o `condiciones_comerciales_json.suscripcion_elegible` |
| Página `/marca/[slug]` redirige a `/explorar` | Marca no publicada o no aprobada por `isPartnerBrandPublic` | Publica la marca y aprueba su curaduría o nivel de confianza |
| Relación rechazada con `cycle_detected` | `part_of`, `requires` o `supersedes` cierran ciclo | Elimina o reordena aristas hasta obtener un DAG válido |
| Relación rechazada con `self_reference` | `origen === destino` | Usa dos recursos distintos |
| Relación rechazada con `duplicate_relation` | Arista idéntica ya existe | Evita crear la misma combinación de origen, destino y tipo |
| Acceso denegado por `time_boxed_missing_expiry` | Alcance temporal sin fecha de expiración | Agrega `expira_at` al grant |
| Acceso denegado por `minor_updates_out_of_scope` | Versión objetivo fuera del mismo major o menor que `version_inicial` | Actualiza `version_inicial` o ajusta `targetSemver` |
| API pública devuelve error 500 | Error interno de `loadPublicCatalog()` | Revisa logs del BFF; la respuesta contiene `ok: false` y un mensaje truncado |
| Página de exploración muestra cero resultados | Filtros incompatibles | Limpia parámetros URL y verifica que existan recursos con ese `marca`, `categoria`, `tipo`, `modalidad`, `acceso` o `disponibilidad` |

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/kh-catalog-core.mjs:155-365](file://src/lib/kh-catalog-core.mjs#L155-L365)
- [src/pages/marca/[marca].astro:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [src/pages/api/public/recursos/index.ts:25-58](file://src/pages/api/public/recursos/index.ts#L25-L58)

## Conclusión

El catálogo público se protege en tres capas:

1. **Carga controlada**, que agrupa datos de Strapi sin exponer tokens.
2. **Proyección estricta**, que aplica `release_readiness`, estados editoriales, disponibilidades comerciales, `version_scope` y deshabilita preventa en V1.
3. **Validación de dominio**, que asegura semver, alcances de versión y grafos acíclicos.

Las páginas `explorar.astro` y `marca/[marca].astro` consumen únicamente contratos públicos. Para mantener seguridad y rendimiento, evita lecturas directas a Strapi desde el cliente, respeta las facetas proyectadas y corrige entradas antes de llegar a `evaluateReleaseReadiness` o `validateRelationGraph`.

[No se requieren fuentes porque esta sección resume hallazgos ya documentados]