# Relaciones semánticas y validación de grafo

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/recursos/relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts](file://strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts)
- [strapi/src/api/relacion-recurso/services/relacion-recurso.ts](file://strapi/src/api/relacion-recurso/services/relacion-recurso.ts)
- [tests/kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con relaciones](#estructura-del-proyecto-relacionada-con-relaciones)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica cómo el sistema modela las relaciones semánticas entre recursos de conocimiento, cómo valida que esas relaciones formen un grafo coherente y cómo se aplica esa validación tanto desde el BFF Astro como desde Strapi. El objetivo es que un operador pueda crear, listar y eliminar vínculos como `part_of`, `requires`, `complements` o `derived_from`, sabiendo exactamente qué respuestas devuelve la API cuando intenta violar reglas como autorreferencia, duplicación o ciclos dirigidos.

El sistema tiene dos capas de protección:

- Una capa de contrato en el BFF, expuesta por `src/pages/api/operacion/recursos/relaciones.ts`.
- Una capa de invariantes en Strapi, implementada por `strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts` y respaldada por el schema JSON de `relacion-recurso`.

La lógica compartida de dominio reside en `src/lib/kh-domain-core.mjs`, donde viven los tipos permitidos, el conjunto de relaciones tipo DAG y las funciones `validateRelationGraph` y `computeOriginDedupKey`.

## Estructura del proyecto relacionada con relaciones

Las relaciones no son parte de una única aplicación. Hay dos entornos separados:

| Capa | Responsabilidad principal | Archivos clave |
|---|---|---|
| BFF Astro | Autenticación de operador, autorización por marca, carga de recursos, validación inicial del grafo y registro de auditoría | `src/pages/api/operacion/recursos/relaciones.ts` |
| Núcleo de dominio | Constantes tipadas, claves de deduplicación y algoritmo de detección de ciclos | `src/lib/kh-domain-core.mjs` |
| Strapi | Modelo persistente, enumeración de tipos, invariants antes de persistir y ciclo DAG a nivel de base de datos | `strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json` y `lifecycles.ts` |
| Pruebas | Verificación de comportamiento esperado de `validateRelationGraph` y `computeOriginDedupKey` | `tests/kh-domain-core.test.mjs` |

```mermaid
graph TB
Operador["Operador editorial"] --> BFF["BFF Astro<br/>API de operaciones de recurso"]
BFF --> Dominio["kh-domain-core.mjs<br/>tipos y validación de grafo"]
BFF --> StrapiAPI["Strapi API REST<br/>relaciones-recurso"]
StrapiAPI --> Ciclo["Lifecycles de relacion-recurso"]
Ciclo --> BaseDatos["PostgreSQL<br/>tabla relaciones_recurso"]
Dominio --> Pruebas["Tests unitarios"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [src/lib/kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [tests/kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)

## Componentes principales

### Extensión content-type `relacion-recurso`

El content-type `relacion-recurso` define el modelo persistente de cada arista del grafo. Sus atributos más relevantes para este documento son:

| Campo | Tipo | Significado |
|---|---|---|
| `origen` | relación manyToOne hacia `recurso-conocimiento` | Recurso origen de la relación. |
| `destino` | relación manyToOne hacia `recurso-conocimiento` | Recurso destino de la relación. |
| `origen_document_id` | string | Copia del identificador único del origen. |
| `destino_document_id` | string | Copia del identificador único del destino. |
| `tipo_relacion` | enumeración requerida | Tipo semántico permitido. |
| `orden` | entero, mínimo 1, valor por defecto 1 | Ordenamiento visual dentro del mismo par origen-destino-tipo. |
| `notas` | texto | Observación opcional del vínculo. |

El schema declara explícitamente que el contenido no usa draft-and-publish y que su propósito es mantener un grafo tipado reutilizable sin autorreferencias ni ciclos DAG.

**Fuentes de sección**
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

### Tipos de relación permitidos

Existen dos conjuntos relacionados:

| Conjunto | Valores | Uso |
|---|---|---|
| `RELATION_TYPES` | `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by`, `related_to` | Catálogo compartido del núcleo de dominio. |
| `DAG_RELATION_TYPES` | `part_of`, `requires`, `supersedes` | Solo estas relaciones participan en la regla anti-ciclo. |

La ruta de operaciones también mantiene su propio `VALID_RELATION_TYPES`, que incluye los mismos valores aceptados por el endpoint POST. Si un cliente envía un tipo fuera de ese conjunto, la respuesta es un error 400 con mensaje indicando que `tipo_relacion` es inválido.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [src/pages/api/operacion/recursos/relaciones.ts:13-23](file://src/pages/api/operacion/recursos/relaciones.ts#L13-L23)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json:32-46](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L32-L46)

### Dirección de la relación

Una relación tiene dirección explícita:

- `origen`: quien establece o depende del vínculo.
- `destino`: quien recibe el vínculo.
- `tipo_relacion`: interpreta la dirección. Por ejemplo, `requires` indica que el origen requiere al destino, mientras que `used_in` suele interpretarse como uso del origen en el destino.

La dirección importa porque la detección de ciclos mira si, partiendo del `destino` de la nueva relación, se puede alcanzar el `origen` mediante aristas existentes del mismo tipo DAG.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:65-93](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L65-L93)

### Operaciones de la API de operaciones

#### Listado GET

El endpoint acepta un parámetro `recursoSlug`. Cuando está presente, busca primero la versión publicada y luego la borrador del recurso; si no existe, responde 404. Luego carga hasta 200 relaciones donde el recurso aparece como `origen` o como `destino`, ordenando por `orden` ascendente y `createdAt` descendente.

Si no se pasa `recursoSlug`, la consulta no filtra por documento y devuelve hasta 200 relaciones globales.

#### Creación POST

El flujo es:

1. Parsear el cuerpo JSON.
2. Normalizar `origenSlug`, `origenDocumentId`, `destinoSlug`, `destinoDocumentId`, `tipo_relacion`, `orden` y `notas`.
3. Validar que origen y destino estén presentes.
4. Validar que `tipo_relacion` esté en `VALID_RELATION_TYPES`.
5. Cargar origen y destino en paralelo.
6. Comprobar capacidad `CURATE_RELATIONS` sobre el recurso origen.
7. Cargar todas las aristas existentes.
8. Llamar a `validateRelationGraph`.
9. Persistir la relación en Strapi.
10. Registrar auditoría de gobernanza.

#### Eliminación DELETE

El endpoint requiere `documentId` de la relación existente. Busca la relación, comprueba capacidad editorial sobre origen o destino, elimina la fila y registra auditoría.

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:46-81](file://src/pages/api/operacion/recursos/relaciones.ts#L46-L81)
- [src/pages/api/operacion/recursos/relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [src/pages/api/operacion/recursos/relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant BFF as "API de operaciones<br/>relaciones.ts"
participant Dominio as "kh-domain-core.mjs"
participant Strapi as "Strapi<br/>relaciones-recurso"
participant BD as "Base de datos"
Operador->>BFF : POST crear relación
BFF->>BFF : Validar campos y tipo_relacion
BFF->>Strapi : Buscar origen y destino
Strapi-->>BFF : Recursos encontrados
BFF->>BFF : Comprobar CURATE_RELATIONS
BFF->>Strapi : Leer aristas existentes
Strapi-->>BFF : existingEdges
BFF->>Dominio : validateRelationGraph(existingEdges, newEdge)
Dominio-->>BFF : ok o razón de fallo
alt Grafo válido
BFF->>Strapi : Insertar relación
Strapi->>BD : Persistir
BD-->>Strapi : Fila creada
Strapi-->>BFF : Relación creada
BFF-->>Operador : 200 con relacion
else Ciclo, autorreferencia o duplicado
BFF-->>Operador : 409 con código de razón
end
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:96-103](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L96-L103)

## Análisis detallado por componente

### Validación del grafo en `kh-domain-core.mjs`

La función `validateRelationGraph` recibe `existingEdges` y `newEdge`, y devuelve `{ ok: true }` o `{ ok: false, reason }`. Las razones posibles son:

| Razón | Significado |
|---|---|
| `missing_fields` | Falta origen, destino o tipo. |
| `invalid_relation_type` | El tipo no está en `RELATION_TYPES`. |
| `self_reference` | Origen y destino son iguales. |
| `duplicate_relation` | Ya existe arista idéntica por origen, destino y tipo. |
| `cycle_detected` | La nueva arista cerraría un ciclo en un tipo DAG. |

El algoritmo de ciclo funciona así:

1. Filtra solo aristas cuyo `tipo_relacion` coincide con el tipo de la nueva arista.
2. Construye un grafo adyacente dirigido desde origen hacia destino.
3. Inicia búsqueda en anchura desde `destino`.
4. Si alcanza `origen`, rechaza la operación.
5. Si termina sin alcanzarlo, permite la relación.

Esto protege especialmente `part_of`, `requires` y `supersedes`, que forman el eje estructural del grafo de dependencia.

```mermaid
flowchart TD
Inicio(["validateRelationGraph"]) --> Campos["Validar origen, destino y tipo"]
Campos --> CamposOk{"Campos válidos?"}
CamposOk --> |No| FalloCampos["Devolver missing_fields"]
CamposOk --> |Sí| TipoOk{"Tipo en RELATION_TYPES?"}
TipoOk --> |No| FalloTipo["Devolver invalid_relation_type"]
TipoOk --> |Sí| AutoRef{"Origen === Destino?"}
AutoRef --> |Sí| FalloAuto["Devolver self_reference"]
AutoRef --> |No| Duplicado{"Arista idéntica existente?"}
Duplicado --> |Sí| FalloDup["Devolver duplicate_relation"]
Duplicado --> |No| EsDAG{"Tipo en DAG_RELATION_TYPES?"}
EsDAG --> |No| Permitido["Devolver ok"]
EsDAG --> |Sí| Grafico["Construir grafo adyacente del tipo"]
Grafico --> BFS["Búsqueda desde destino"]
BFS --> Alcanza{"Alcanza origen?"}
Alcanza --> |Sí| FalloCiclo["Devolver cycle_detected"]
Alcanza --> |No| Permitido
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Clave de deduplicación por origen

`computeOriginDedupKey` construye una cadena canónica a partir de:

- `origenActivacion`
- `referenciaExterna`
- `ofertaCodigo`
- `subjectKey`
- `recursoId`

Los valores se normalizan con `String(...).trim()`, se unen con el separador `|` y se calcula un hash SHA-256 en formato hexadecimal. Esta clave sirve para identificar de forma estable y determinística la combinación de origen y contexto asociado a un recurso.

Las pruebas verifican que cambiar `recursoId` produce claves distintas, lo que confirma que la clave depende del recurso final y no solo del canal de activación.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:94-109](file://src/lib/kh-domain-core.mjs#L94-L109)
- [tests/kh-domain-core.test.mjs:65-80](file://tests/kh-domain-core.test.mjs#L65-L80)

### Lifecycles de `relacion-recurso`

Los lifecycles aplican las mismas invariantes antes de crear o actualizar una relación:

1. Extraer `origen_document_id` y `destino_document_id` desde la relación, desde el campo `_document_id` o desde el registro actual en actualización.
2. Rechazar si faltan origen, destino o tipo.
3. Rechazar autorreferencia.
4. Buscar duplicados exactos por `(origen_document_id, destino_document_id, tipo_relacion)`.
5. Para tipos DAG, cargar todas las aristas de ese tipo y ejecutar búsqueda en anchura desde `destino` hacia `origen`.

Si alguna comprobación falla, el lifecycle lanza una excepción de validación que impide la escritura en la base de datos. Esto hace que Strapi sea la última línea de defensa contra grafos rotos.

```mermaid
flowchart TD
Entrada(["beforeCreate o beforeUpdate"]) --> Extraer["Extraer origen y destino"]
Extraer --> CamposOK{"Campos completos?"}
CamposOK --> |No| ErrorCampo["throwValidation campos incompletos"]
CamposOK --> |Sí| AutoRef{"Autorreferencia?"}
AutoRef --> |Sí| ErrorAuto["throwValidation autorreferencia"]
AutoRef --> |No| Duplicado{"Duplicado exacto?"}
Duplicado --> |Sí| ErrorDup["throwValidation duplicado"]
Duplicado --> |No| EsDAG{"Tipo DAG?"}
EsDAG --> |No| Guardar["Permitir persistencia"]
EsDAG --> |Sí| Ciclo{"Ciclo detectado?"}
Ciclo --> |Sí| ErrorCiclo["throwValidation ciclo DAG"]
Ciclo --> |No| Guardar
```

**Fuentes del diagrama**
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:10-94](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L10-L94)

**Fuentes de sección**
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)

### Controladores y servicios

El controlador y el servicio de `relacion-recurso` son instancias generadas por Strapi. No añaden lógica adicional visible en estos archivos, pero los lifecycles siguen ejecutándose antes de cualquier creación o actualización realizada por Strapi.

**Fuentes de sección**
- [strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts:1-4](file://strapi/src/api/relacion-recurso/controllers/relacion-recurso.ts#L1-L4)
- [strapi/src/api/relacion-recurso/services/relacion-recurso.ts:1-4](file://strapi/src/api/relacion-recurso/services/relacion-recurso.ts#L1-L4)

### Ejemplos de relaciones válidas

| Ejemplo | Origen | Destino | Tipo | Interpretación |
|---|---|---|---|---|
| Prerequisito | Lección avanzada | Lección básica | `requires` | La lección avanzada requiere conocimientos previos. |
| Dependencia pedagógica | Módulo | Microlección | `part_of` | La microlección pertenece al módulo. |
| Complementario | Guía | Formato | `complements` | El formato complementa la guía. |
| Derivado | Versión antigua | Versión nueva | `derived_from` | La versión nueva deriva de la anterior. |

Estos casos son válidos siempre que no haya autorreferencia, duplicación ni cierre de ciclo en un tipo DAG.

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [src/pages/api/operacion/recursos/relaciones.ts:13-23](file://src/pages/api/operacion/recursos/relaciones.ts#L13-L23)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json:32-46](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L32-L46)

### Casos fallidos

| Caso | Respuesta esperada | Motivo |
|---|---|---|
| Ciclo A→B→A con `requires` | 409 con `cycle_detected` | La nueva arista cierra un ciclo DAG. |
| Relación hacia sí mismo | 409 con `self_reference` | Origen y destino son el mismo recurso. |
| Tipo no permitido | 400 con `tipo_relacion inválido` | El tipo no está en `VALID_RELATION_TYPES`. |
| Duplicado exacto | 409 con `duplicate_relation` | Ya existe la misma arista por origen, destino y tipo. |
| Origen o destino no encontrado | 404 | No hay recurso publicado ni borrador con ese slug o documentId. |
| JSON inválido | 400 | El cuerpo no es JSON válido. |
| Falta `documentId` en eliminación | 400 | Se requiere `documentId` de la relación. |

Las pruebas unitarias cubren explícitamente autorreferencia, ciclo A→B→C y posterior cierre C→A, además de permitir relaciones inversas cuando el tipo no es DAG.

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [src/pages/api/operacion/recursos/relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)
- [tests/kh-domain-core.test.mjs:82-103](file://tests/kh-domain-core.test.mjs#L82-L103)

### Estrategias para corregir grafos rotos

Cuando ya existen relaciones inconsistentes, el enfoque recomendado es:

1. **Identificar el ciclo**: listar relaciones filtrando por `tipo_relacion` y reconstruir el grafo adyacente igual que hace `validateRelationGraph`.
2. **Marcar el arco problemático**: usar `notas` para registrar cuál arista rompe la transitividad.
3. **Eliminar en orden inverso**: borrar primero la arista que cierra el ciclo, luego verificar que el resto sigue siendo válido.
4. **Recrear con dirección correcta**: volver a insertar con `origen` y `destino` correctos.
5. **Validar con la API de operaciones**: llamar al endpoint POST con `existingEdges` reales para confirmar que `validateRelationGraph` devuelve `ok: true`.
6. **Registrar auditoría**: aprovechar que el endpoint ya registra `cambio_relacion` con observaciones y metadatos.

Para migrar relaciones heredadas, conviene:

- Exportar todas las aristas actuales.
- Mapear identificadores antiguos a `documentId` de `recurso-conocimiento`.
- Normalizar `tipo_relacion` al catálogo definido en `RELATION_TYPES`.
- Aplicar `validateRelationGraph` antes de reinsertar.
- Mantener un lote de rollback por si algún grafo nuevo resulta inconsistente.

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:127-176](file://src/pages/api/operacion/recursos/relaciones.ts#L127-L176)
- [src/lib/kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

## Análisis de dependencias

```mermaid
graph LR
RelacionesTS["relaciones.ts"] --> DominioMJS["kh-domain-core.mjs"]
RelacionesTS --> Gobernanza["kh-governance-core.mjs"]
RelacionesTS --> Auditoria["kh-governance-audit"]
RelacionesTS --> Auth["operacion-recursos-auth.ts"]
RelacionesTS --> StrapiLib["strapi.ts"]
StrapiLib --> StrapiRelacion["Strapi<br/>relaciones-recurso"]
StrapiRelacion --> Lifecycle["lifecycles.ts"]
Lifecycle --> DominioMJS
Pruebas["kh-domain-core.test.mjs"] --> DominioMJS
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/relaciones.ts:1-12](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L12)
- [src/lib/kh-domain-core.mjs:1-50](file://src/lib/kh-domain-core.mjs#L1-L50)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:1-5](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L5)
- [tests/kh-domain-core.test.mjs:1-10](file://tests/kh-domain-core.test.mjs#L1-L10)

El punto crítico es que `relaciones.ts` y `lifecycles.ts` dependen del mismo catálogo de tipos y de la misma interpretación de `DAG_RELATION_TYPES`. Si ambos se desalinean, el BFF podría aceptar una relación que Strapi rechace, o viceversa. Por eso esta documentación trata ambos archivos como contratos complementarios.

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [src/lib/kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)

## Consideraciones de rendimiento

La validación de grafos grandes tiene costos medibles:

| Operación | Costo dominante | Recomendación |
|---|---|---|
| Listado GET | Hasta 200 relaciones por llamada | Usar `recursoSlug` para limitar el subgrafo relevante. |
| POST creación | Lectura de hasta 500 aristas + construcción de grafo + búsqueda en anchura | Evitar lotes masivos sin batching; validar primero en el cliente. |
| Ciclo DAG | Recorrido en anchura sobre aristas del mismo tipo | Limitar la ventana temporal o por marca cuando sea posible. |
| Deduplicación por origen | Hash SHA-256 de cadena corta | Es rápido; el costo real está en las consultas a Strapi. |

Recomendaciones prácticas:

- No cargar todo el grafo globalmente si solo se edita un recurso.
- Agrupar cambios por recurso y aplicar uno a uno para obtener mensajes de error precisos.
- Reutilizar `documentId` en lugar de resolver slugs repetidamente cuando se hacen migraciones programáticas.
- Monitorear tiempos de respuesta del endpoint POST, ya que combina autenticación, resolución de recursos, lectura de aristas, validación de grafo, inserción y auditoría en una sola petición.

[Esta sección ofrece orientación general y no analiza líneas específicas de un archivo.]

## Guía de resolución de problemas

### Error 400: JSON inválido

Ocurre cuando el cuerpo no es JSON parseable. Corregir el payload y asegurar que `origenSlug` o `origenDocumentId`, y `destinoSlug` o `destinoDocumentId` están presentes.

### Error 400: campos obligatorios o tipo inválido

Verificar que:

- `origen` y `destino` están definidos.
- `tipo_relacion` está en `VALID_RELATION_TYPES`.
- `orden` es un número finito mayor o igual a 1.
- `notas` es un string vacío o nulo cuando no aplica.

### Error 404: recurso no encontrado

Significa que no hay recurso publicado ni borrador con el slug o documentId indicado. Confirmar que el recurso existe en ambas versiones antes de crear relaciones.

### Error 404: relación no encontrada

Ocurre en eliminación cuando `documentId` no corresponde a ninguna relación activa.

### Error 409: ciclo detectado

Indica que la nueva relación cerraría un ciclo en `part_of`, `requires` o `supersedes`. Eliminar la arista que completa el ciclo y volver a intentar.

### Error 409: autorreferencia

Impide que un recurso se relacione consigo mismo. Corregir origen y destino.

### Error 409: relación duplicada

Ya existe la misma tripleta `(origen, destino, tipo_relacion)`. Consultar el listado antes de crear o eliminar la existente.

### Auditoría de cambios

Cada creación y eliminación registrada por el endpoint de operaciones genera un evento `cambio_relacion`. Esto facilita rastrear quién rompió o reparó el grafo.

**Fuentes de sección**
- [src/pages/api/operacion/recursos/relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [src/pages/api/operacion/recursos/relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)

## Conclusión

Las relaciones semánticas entre recursos se apoyan en tres niveles:

1. Un modelo Strapi claro con enumeración de tipos y copias de `documentId`.
2. Un núcleo de dominio compartido que define tipos, claves de deduplicación y validación de grafo.
3. Un endpoint de operaciones que aplica autenticación, autorización por marca, validación previa y auditoría antes de persistir.

La regla más importante es que `part_of`, `requires` y `supersedes` deben formar un DAG dirigido sin ciclos ni autorreferencias. Los otros tipos pueden usarse con más flexibilidad, pero siguen sujetos a duplicación y a existencia válida de origen y destino.

## Apéndices

### Resumen de errores y códigos HTTP

| Código | Situación | Acción recomendada |
|---|---|---|
| 400 | JSON inválido | Revisar formato del cuerpo. |
| 400 | Campos obligatorios faltantes | Añadir origen, destino y tipo. |
| 400 | Tipo no permitido | Usar un valor de `RELATION_TYPES`. |
| 404 | Recurso no encontrado | Confirmar publicación o borrador del recurso. |
| 404 | Relación no encontrada | Verificar `documentId` de la relación. |
| 409 | Autorreferencia | Separar origen y destino. |
| 409 | Duplicado | Consultar relaciones existentes. |
| 409 | Ciclo detectado | Eliminar arista que cierra el ciclo. |
| 500 | Error interno | Revisar logs de Strapi y del BFF. |

[Esta tabla resume comportamientos documentados en los archivos analizados.]