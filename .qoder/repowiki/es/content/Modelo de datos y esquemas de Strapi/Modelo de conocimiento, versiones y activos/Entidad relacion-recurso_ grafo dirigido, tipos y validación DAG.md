# Entidad relacion-recurso: grafo dirigido, tipos y validación DAG

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/recursos/relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [strapi/src/api/relacion-recurso/lifecycles.ts](file://strapi/src/api/relacion-recurso/lifecycles.ts)
- [strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts](file://strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts)
- [strapi/src/api/relacion-recurso/services/relacion-recurso.ts](file://strapi/src/api/relacion-recurso/services/relacion-recurso.ts)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/components/recurso/AdaptiveResourceDetail.astro](file://src/components/recurso/AdaptiveResourceDetail.astro)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la entidad](#estructura-del-proyecto-relacionada-con-la-entidad)
3. [Modelo de datos de `relacion-recurso`](#modelo-de-datos-de-relacion-recurso)
4. [Arquitectura del grafo dirigido](#arquitectura-del-grafo-dirigido)
5. [Validación del grafo con `validateRelationGraph`](#validación-del-grafo-con-validaterelationgraph)
6. [Endpoint de operaciones sobre relaciones](#endpoint-de-operaciones-sobre-relaciones)
7. [Tipos permitidos y reglas de negocio](#tipos-permitidos-y-reglas-de-negocio)
8. [Propagación en catálogos y fichas adaptativas](#propagación-en-catalogos-y-fichas-adaptativas)
9. [Impacto en navegación del aula y descubribilidad pública](#impacto-en-navegación-del-aula-y-descubribilidad-pública)
10. [Diagrama ER parcial del grafo](#diagrama-er-parcial-del-grafo)
11. [Ejemplos JSON](#ejemplos-json)
12. [Índices recomendados](#índices-recomendados)
13. [Errores comunes](#errores-comunes)
14. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
15. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
16. [Conclusión](#conclusión)

## Introducción

La entidad `relacion-recurso` modela un **grafo dirigido entre recursos canónicos y sus versiones**. Cada fila representa una arista desde un recurso origen hasta un recurso destino, etiquetada por un tipo semántico como `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by` o `related_to`.

El objetivo principal no es solo almacenar vínculos, sino mantener un **DAG válido**: sin autorreferencias, sin duplicados exactos y sin ciclos para los tipos que representan dependencia estructural. La validación ocurre en dos capas:

1. El endpoint de operación valida el grafo antes de persistir.
2. Los *lifecycles* de Strapi vuelven a aplicar invariantes antes de crear o actualizar cualquier relación.

Esto protege tanto al operador humano como a las lecturas públicas y privadas contra grafos rotos.

## Estructura del proyecto relacionada con la entidad

La lógica se distribuye entre tres planos:

| Plano | Archivo | Responsabilidad |
|---|---|---|
| BFF Astro | `src/pages/api/operacion/recursos/relaciones.ts` | Autenticación operatoria, validación inicial, llamada a `validateRelationGraph`, escritura y auditoría. |
| Núcleo de dominio | `src/lib/kh-domain-core.mjs` | Definición de tipos, constantes y función pura `validateRelationGraph`. |
| Strapi | `strapi/src/api/relacion-recurso/schema.json` | Modelo persistente, enumeración y metadatos operativos. |
| Strapi | `strapi/src/api/relacion-recurso/lifecycles.ts` | Invariantes de base de datos: campos obligatorios, duplicados y ciclos DAG. |
| Catálogo público | `src/lib/kh-catalog-loader.ts` | Carga de relaciones entrantes y salientes para catálogo y ficha pública. |
| Interfaz | `src/components/recurso/AdaptiveResourceDetail.astro` | Renderizado de relaciones en la ficha adaptativa del recurso. |

```mermaid
graph TB
Operador["Operador<br/>Panel de operación"] --> API["API de relaciones<br/>relaciones.ts"]
API --> Dominio["Núcleo de dominio<br/>kh-domain-core.mjs"]
API --> Strapi["Strapi<br/>relaciones-recurso"]
Strapi --> Ciclo["Lifecycles<br/>invariantes DAG"]
Catalogo["Carga de catálogo<br/>kh-catalog-loader.ts"] --> Strapi
Ficha["Ficha adaptativa<br/>AdaptiveResourceDetail.astro"] --> Catalogo
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [src/lib/kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [strapi/src/api/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/lifecycles.ts#L1-L104)
- [src/lib/kh-catalog-loader.ts:47-271](file://src/lib/kh-catalog-loader.ts#L47-L271)
- [src/components/recurso/AdaptiveResourceDetail.astro:515-519](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L519)

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [src/lib/kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [strapi/src/api/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/schema.json#L1-L57)
- [strapi/src/api/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/lifecycles.ts#L1-L104)
- [src/lib/kh-catalog-loader.ts:47-271](file://src/lib/kh-catalog-loader.ts#L47-L271)

## Modelo de datos de `relacion-recurso`

El content-type `relacion-recurso` define una colección sin `draftAndPublish`, lo que indica que las relaciones son datos operativos coherentes y no sujetos a publicación independiente.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `origen` | Relación manyToOne a `recurso-conocimiento` | Sí | Recurso de partida de la arista. |
| `destino` | Relación manyToOne a `recurso-conocimiento` | Sí | Recurso destino de la arista. |
| `origen_document_id` | String | No, pero rellenado por lifecycles | Copia operativa del identificador del origen. |
| `destino_document_id` | String | No, pero rellenado por lifecycles | Copia operativa del identificador del destino. |
| `tipo_relacion` | Enumeración | Sí | Etiqueta semántica de la arista. |
| `orden` | Entero | No, valor por defecto `1`, mínimo `1` | Orden relativo dentro del mismo contexto. |
| `notas` | Texto | No | Observación humana opcional. |

Los campos `origen_document_id` y `destino_document_id` existen para facilitar búsquedas y detección de duplicados sin depender exclusivamente de la relación anidada. El lifecycles los rellena cuando llegan por `origen` o `destino`, y también respeta valores explícitos enviados por el endpoint.

**Fuentes de sección**
- [strapi/src/api/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/schema.json#L1-L57)
- [strapi/src/api/relacion-recurso/lifecycles.ts:20-48](file://strapi/src/api/relacion-recurso/lifecycles.ts#L20-L48)

## Arquitectura del grafo dirigido

Cada relación es una arista dirigida:

- Origen → Destino.
- El tipo define la dirección semántica. Por ejemplo, `requires` indica que el origen depende del destino.
- `part_of` y `supersedes` participan en la validación DAG porque expresan estructura jerárquica o evolución temporal.
- Tipos como `complements`, `derived_from`, `implements`, `used_in`, `validated_by` y `related_to` son válidos, pero no activan la comprobación de ciclo en `validateRelationGraph`.

```mermaid
graph LR
A["Recurso A"] -- "requires" --> B["Recurso B"]
B -- "part_of" --> C["Recurso C"]
D["Recurso D"] -- "complements" --> B
E["Recurso E"] -- "supersedes" --> F["Recurso F"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [strapi/src/api/relacion-recurso/schema.json:32-45](file://strapi/src/api/relacion-recurso/schema.json#L32-L45)

## Validación del grafo con `validateRelationGraph`

La función `validateRelationGraph` es una utilidad pura expuesta por `kh-domain-core.mjs`. Recibe:

- `existingEdges`: aristas ya existentes.
- `newEdge`: arista candidata con `origen`, `destino` y `tipo_relacion`.

### Pasos de validación

1. Limpieza de campos nulos o vacíos.
2. Rechazo si faltan `origen`, `destino` o `tipo_relacion`.
3. Rechazo si `tipo_relacion` no está en `RELATION_TYPES`.
4. Rechazo si `origen === destino`.
5. Rechazo si existe un duplicado exacto por `(origen, destino, tipo_relacion)`.
6. Para tipos `part_of`, `requires` y `supersedes`, construye un grafo adyacente filtrado por ese tipo y realiza búsqueda en anchura desde `destino`. Si alcanza `origen`, devuelve `cycle_detected`.

```mermaid
flowchart TD
Inicio["Entrada: existingEdges y newEdge"] --> Limpiar["Limpiar origen, destino y tipo_relacion"]
Limpiar --> Campos{"Campos completos?"}
Campos --> |No| Falta["ok=false, reason=missing_fields"]
Campos --> |Sí| Tipo{"Tipo en RELATION_TYPES?"}
Tipo --> |No| Invalido["ok=false, reason=invalid_relation_type"]
Tipo --> |Sí| Auto{"origen === destino?"}
Auto --> |Sí| Autorref["ok=false, reason=self_reference"]
Auto --> |No| Dup{"Relación exacta existente?"}
Dup --> |Sí| Duplicado["ok=false, reason=duplicate_relation"]
Dup --> |No| DAG{"Tipo es part_of, requires o supersedes?"}
DAG --> |No| OK["ok=true"]
DAG --> |Sí| BFS["Búsqueda en anchura desde destino"]
BFS --> Ciclo{"Alcanza origen?"}
Ciclo --> |Sí| CicloErr["ok=false, reason=cycle_detected"]
Ciclo --> |No| OK
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Complejidad

- Construcción del grafo adyacente: proporcional al número de aristas del tipo evaluado.
- Búsqueda en anchura: proporcional al número de nodos alcanzables más sus aristas.
- En escenarios típicos de currículo, esta carga es pequeña; el cuello de botella suele estar en la lectura de todas las aristas desde Strapi, no en el algoritmo puro.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

## Endpoint de operaciones sobre relaciones

El archivo `src/pages/api/operacion/recursos/relaciones.ts` expone operaciones operatorias sobre relaciones. Requiere autenticación operatoria y aplica capacidades editoriales mediante `assertOperatorCapability` y `GOVERNANCE_CAPABILITIES.CURATE_RELATIONS`.

### GET

Devuelve relaciones de `relaciones-recurso`. Si se pasa `recursoSlug`, resuelve primero el recurso por slug o `documentId`, verifica el scope de marca y filtra relaciones donde el recurso aparece como origen o destino.

Parámetros relevantes:

| Parámetro | Uso |
|---|---|
| `recursoSlug` | Filtra relaciones entrantes y salientes del recurso canónico. |

Respuestas:

| Estado | Significado |
|---|---|
| 200 | Lista de relaciones con `ok: true`. |
| 404 | Recurso no encontrado. |
| 500 | Error inesperado durante la consulta. |

### POST

Es el punto crítico de creación de aristas.

Flujo:

1. Parsear cuerpo JSON.
2. Normalizar `origenSlug`, `origenDocumentId`, `destinoSlug`, `destinoDocumentId`, `tipo_relacion` u `tipoRelacion`, `orden` y `notas`.
3. Validar que origen y destino estén presentes.
4. Validar que `tipo_relacion` esté en `VALID_RELATION_TYPES`.
5. Cargar ambos recursos por slug o `documentId`.
6. Verificar capacidad editorial sobre el recurso origen.
7. Leer todas las relaciones existentes.
8. Llamar a `validateRelationGraph`.
9. Persistir con `strapiCreate`.
10. Registrar auditoría gubernamental con `recordGovernanceAudit`.

### DELETE

Elimina una relación por `documentId`, verifica existencia, aplica control de ámbito y registra auditoría.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant API as "relaciones.ts"
participant Dominio as "validateRelationGraph"
participant Strapi as "Strapi"
participant Auditoria as "Auditoría"
Operador->>API : POST crear relación
API->>API : Validar cuerpo y tipo
API->>Strapi : Cargar origen y destino
Strapi-->>API : Recursos o error 404
API->>API : Comprobar capacidad CURATE_RELATIONS
API->>Strapi : Leer relaciones existentes
Strapi-->>API : existingEdges
API->>Dominio : validateRelationGraph(existingEdges, newEdge)
Dominio-->>API : ok o razón de fallo
API->>Strapi : strapiCreate si es válido
API->>Auditoria : recordGovernanceAudit
API-->>Operador : Relación creada o error 409
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

## Tipos permitidos y reglas de negocio

### Tipos permitidos

El endpoint declara su propio conjunto local:

- `part_of`
- `requires`
- `complements`
- `derived_from`
- `implements`
- `supersedes`
- `used_in`
- `validated_by`
- `related_to`

El núcleo de dominio declara `RELATION_TYPES` con los mismos nombres y añade `DAG_RELATION_TYPES = ['part_of', 'requires', 'supersedes']`.

### Reglas de negocio

| Regla | Ubicación | Comportamiento |
|---|---|---|
| Campos obligatorios | Endpoint y lifecycles | `origen`, `destino` y `tipo_relacion` deben existir. |
| Autorreferencia prohibida | Endpoint y lifecycles | `origen === destino` se rechaza. |
| Duplicado exacto | Endpoint y lifecycles | `(origen, destino, tipo_relacion)` único. |
| Ciclo DAG | Endpoint y lifecycles | Solo para `part_of`, `requires` y `supersedes`. |
| Tipo soportado | Endpoint y núcleo | Valores fuera de `RELATION_TYPES` se rechazan. |
| Orden mínimo | Base de datos | `orden` tiene mínimo `1` y valor por defecto `1`. |
| Notas opcionales | Base de datos | Campo texto libre. |
| Auditoría | Endpoint | Creación y eliminación registran `cambio_relacion`. |

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:13-23](file://src/pages/api/operacion/recursos/relaciones.ts#L13-L23)
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [strapi/src/api/relacion-recurso/schema.json:32-54](file://strapi/src/api/relacion-recurso/schema.json#L32-L54)
- [strapi/src/api/relacion-recurso/lifecycles.ts:40-93](file://strapi/src/api/relacion-recurso/lifecycles.ts#L40-L93)

## Propagación en catálogos y fichas adaptativas

Las relaciones no viven aisladas. Se propagan principalmente por `kh-catalog-loader.ts`.

### Catálogo público

`loadPublicCatalog` carga relaciones con `populate: ['origen', 'destino']` y agrupa por `origen.documentId`. Para cada relación saliente, proyecta:

- `tipo`
- `recursoSlug`
- `titulo`
- `tipoRecurso`
- `direccion: 'saliente'`

Estas relaciones se adjuntan a cada recurso público después de aplicar filtros editoriales y de marca.

### Ficha pública de recurso

`loadPublicResourceDetail` hace dos consultas separadas:

1. Relaciones donde el recurso es origen.
2. Relaciones donde el recurso es destino.

Las salientes se marcan como `direccion: 'saliente'`; las entrantes como `direccion: 'entrante'`. Ambas se incluyen en el recurso proyectado.

### Ficha adaptativa

El componente `AdaptiveResourceDetail.astro` renderiza relaciones cuando están presentes. Esto permite mostrar vínculos reutilizables directamente en la vista del recurso, sin exponer la estructura interna del grafo.

```mermaid
flowchart TD
Strapi["Strapi<br/>relaciones-recurso"] --> Catalogo["kh-catalog-loader.ts"]
Catalogo --> Proyecto["projectPublicResource"]
Proyecto --> Ficha["AdaptiveResourceDetail.astro"]
Ficha --> Usuario["Usuario final"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:47-124](file://src/lib/kh-catalog-loader.ts#L47-L124)
- [src/lib/kh-catalog-loader.ts:197-271](file://src/lib/kh-catalog-loader.ts#L197-L271)
- [src/components/recurso/AdaptiveResourceDetail.astro:515-519](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L519)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:47-124](file://src/lib/kh-catalog-loader.ts#L47-L124)
- [src/lib/kh-catalog-loader.ts:197-271](file://src/lib/kh-catalog-loader.ts#L197-L271)
- [src/components/recurso/AdaptiveResourceDetail.astro:515-519](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L519)

## Impacto en navegación del aula y descubribilidad pública

Las relaciones afectan la experiencia en varios niveles:

1. **Descubribilidad pública.** Las relaciones salientes aparecen en el catálogo y en la ficha pública. Un recurso puede descubrir otros recursos relacionados incluso si no forman parte del mismo programa.
2. **Contexto pedagógico.** Tipos como `complements`, `used_in` y `validated_by` aportan contexto sin imponer orden estricto.
3. **Dependencia estructural.** `part_of` y `requires` comunican jerarquía o prerequisito.
4. **Evolución.** `supersedes` comunica sustitución de versión o contenido.
5. **Aula.** Aunque la navegación secuencial del aula se construye principalmente con programas, módulos y lecciones, las relaciones permiten sugerir recursos complementarios, derivados o validadores desde la ficha adaptativa.

Las relaciones no invalidan un recurso por sí solas, pero un grafo inconsistente podría generar sugerencias confusas o rutas circulares visibles en la interfaz. Por eso la validación DAG es parte de la garantía de calidad del catálogo.

[Este apartado describe comportamiento general derivado de los archivos cargados; no requiere fuentes adicionales.]

## Diagrama ER parcial del grafo

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string documentId PK
string slug UK
string titulo
string tipo_recurso
string estado_editorial
}
VERSION_RECURSO {
string documentId PK
string recurso FK
string semver
string estado
boolean es_vigente
}
RELACION_RECURSO {
string documentId PK
string origen_document_id
string destino_document_id
enum tipo_relacion
integer orden
text notas
}
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "contiene"
```

**Fuentes del diagrama**
- [strapi/src/api/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/schema.json#L1-L57)

## Ejemplos JSON

### Entrada válida para crear una relación

```json
{
  "origenSlug": "guia-instalacion",
  "destinoSlug": "protocolo-backup",
  "tipo_relacion": "requires",
  "orden": 1,
  "notas": "Prerequisito técnico antes de ejecutar la guía."
}
```

### Respuesta exitosa

```json
{
  "ok": true,
  "relacion": {
    "documentId": "uuid-relacion",
    "origen_document_id": "uuid-origen",
    "destino_document_id": "uuid-destino",
    "tipo_relacion": "requires",
    "orden": 1,
    "notas": "Prerequisito técnico antes de ejecutar la guía."
  }
}
```

### Respuesta por ciclo detectado

```json
{
  "ok": false,
  "code": "cycle_detected",
  "error": "La relación generaría un ciclo DAG inválido entre recursos."
}
```

### Respuesta por duplicado

```json
{
  "ok": false,
  "code": "duplicate_relation",
  "error": "Esta relación semántica exacta ya existe."
}
```

### Respuesta por autorreferencia

```json
{
  "ok": false,
  "code": "self_reference",
  "error": "Un recurso no puede relacionarse consigo mismo."
}
```

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:138-176](file://src/pages/api/operacion/recursos/relaciones.ts#L138-L176)

## Índices recomendados

Las consultas más frecuentes son por par origen-destino y por tipo de relación. Los índices recomendados dependen del motor de Strapi sobre PostgreSQL, pero pueden formularse así:

| Consulta frecuente | Índice recomendado | Razón |
|---|---|---|
| Buscar duplicados por `(origen_document_id, destino_document_id, tipo_relacion)` | Índice compuesto sobre esos tres campos | Evita escaneo completo al validar duplicados. |
| Filtrar relaciones por `origen` o `destino` | Índice sobre `origen_document_id` y otro sobre `destino_document_id` | Mejora GET y carga de catálogo. |
| Validación DAG por `tipo_relacion` | Índice sobre `tipo_relacion` | Reduce la carga al construir el grafo adyacente. |
| Orden interno | Índice sobre `orden` | Útil si se ordena por posición visual. |

En producción, conviene verificar el plan de ejecución real con el explorador de consultas de PostgreSQL, ya que Strapi puede añadir índices internos según la configuración.

[Este apartado ofrece recomendaciones generales basadas en las consultas observadas; no reproduce planes de ejecución específicos.]

## Errores comunes

| Error | Causa probable | Resolución |
|---|---|---|
| `missing_fields` | Falta `origen`, `destino` o `tipo_relacion`. | Enviar ambos extremos y un tipo soportado. |
| `invalid_relation_type` | Tipo no incluido en `RELATION_TYPES`. | Usar uno de los nueve tipos definidos. |
| `self_reference` | `origen === destino`. | Relacionar recursos distintos. |
| `duplicate_relation` | Ya existe la misma arista exacta. | Consultar relaciones existentes antes de insertar. |
| `cycle_detected` | Insertar `part_of`, `requires` o `supersedes` cierra un ciclo. | Revisar la ruta actual del grafo antes de añadir la arista. |
| `Recurso origen o destino no encontrado` | Slug o `documentId` inexistente. | Verificar que el recurso exista en draft o published. |
| `JSON inválido` | Cuerpo no parseable. | Enviar JSON bien formado. |
| `Relación no encontrada` | `documentId` de relación incorrecto. | Obtener el ID desde GET o desde la lista de operaciones. |

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:87-180](file://src/pages/api/operacion/recursos/relaciones.ts#L87-L180)
- [strapi/src/api/relacion-recurso/lifecycles.ts:40-93](file://strapi/src/api/relacion-recurso/lifecycles.ts#L40-L93)

## Consideraciones de rendimiento

- El endpoint POST lee **todas** las relaciones existentes antes de validar. Esto simplifica la validación, pero introduce una lectura completa por inserción.
- `validateRelationGraph` es eficiente para grafos pequeños, pero su complejidad crece con el número de aristas del tipo evaluado.
- El catálogo público también carga relaciones con paginación amplia; esto debe revisarse si el número de relaciones crece significativamente.
- Los lifecycles ejecutan otra consulta por duplicados y otra por DAG en actualización o creación.
- Recomendaciones prácticas:
  - Agrupar inserciones múltiples cuando sea posible.
  - Mantener índices compuestos sobre pares origen-destino y tipo.
  - Limitar la cantidad de relaciones por recurso a valores razonables.
  - Monitorear tiempos de `strapiFetch('relaciones-recurso')` en entornos de staging y producción.

[Este apartado ofrece orientación general basada en el código observado; no incluye métricas específicas del entorno.]

## Guía de resolución de problemas

### Diagnóstico paso a paso

1. Verificar autenticación operatoria.
2. Confirmar que el JSON tenga `origenSlug` o `origenDocumentId`, y `destinoSlug` o `destinoDocumentId`.
3. Confirmar que `tipo_relacion` esté en el conjunto permitido.
4. Confirmar que ambos recursos existan en draft o published.
5. Consultar relaciones existentes con GET usando `recursoSlug`.
6. Si falla con `cycle_detected`, trazar la ruta desde destino hacia adelante hasta ver si llega al origen.
7. Si falla con `duplicate_relation`, buscar la arista exacta por origen, destino y tipo.
8. Revisar auditoría gubernamental para confirmar qué operador realizó el cambio.

### Herramientas útiles

| Acción | Herramienta |
|---|---|
| Listar relaciones de un recurso | GET `/api/operacion/recursos/relaciones?recursoSlug=<slug>` |
| Crear relación | POST `/api/operacion/recursos/relaciones` |
| Eliminar relación | DELETE `/api/operacion/recursos/relaciones` |
| Validar grafo sin persistir | Usar `validateRelationGraph` desde `kh-domain-core.mjs` |
| Revisar invariantes de base de datos | `strapi/src/api/relacion-recurso/lifecycles.ts` |

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:46-81](file://src/pages/api/operacion/recursos/relaciones.ts#L46-L81)
- [src/pages/api/operacion/recursos/relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)
- [strapi/src/api/relacion-recurso/lifecycles.ts:96-103](file://strapi/src/api/relacion-recurso/lifecycles.ts#L96-L103)

## Conclusión

La entidad `relacion-recurso` implementa un grafo dirigido sobre recursos canónicos y sus versiones, con dos capas de protección:

- El endpoint de operación aplica validación de dominio antes de escribir.
- Los lifecycles de Strapi aplican invariantes a nivel de base de datos.

Los tipos permitidos cubren dependencias estructurales, complementos, derivaciones, implementación, sustitución y uso. Solo `part_of`, `requires` y `supersedes` activan la detección de ciclos, lo que mantiene flexibilidad semántica sin comprometer la aciclicidad del currículo.

Las relaciones se propagan al catálogo público y a la ficha adaptativa, afectando descubribilidad y contexto pedagógico. Para mantener esa promesa, es importante respetar las reglas de negocio, usar índices compuestos sobre pares origen-destino y tipo, y tratar los errores `cycle_detected`, `duplicate_relation` y `self_reference` como señales de diseño del grafo, no como fallos menores.

[Este apartado resume hallazgos sin analizar nuevos archivos.]