# Relaciones semánticas y validación de grafos

<cite>
**Archivos referenciados en este documento**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [relaciones.ts](file://src/pages/api/operacion/recursos/relaciones.ts)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [kh-lifecycles.ts](file://strapi/src/utils/kh-lifecycles.ts)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [AdaptiveResourceDetail.astro](file://src/components/recurso/AdaptiveResourceDetail.astro)
- [reconcile-kh05.mjs](file://scripts/reconcile-kh05.mjs)
- [seed-kh-backfill.mjs](file://scripts/seed-kh-backfill.mjs)
- [verify-kh02-staging.mjs](file://scripts/verify-kh02-staging.mjs)
</cite>

## Índice
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento explica el modelo de relaciones semánticas entre recursos, su representación en Strapi como `relacion-recurso`, y la validación estricta del grafo dirigida por `validateRelationGraph` en `kh-domain-core.mjs`. El objetivo es que productores, operadores y auditores entiendan cómo se crean, consultan, validan y consumen las relaciones sin romper la integridad direccional del grafo DAG.

Las relaciones son aristas tipadas entre dos recursos de conocimiento. Permiten expresar composiciones pedagógicas, dependencias técnicas, versiones suplantadas, complementos y evidencias de validación. La dirección importa: cada relación tiene un origen y un destino, y los tipos dirigidos forman un grafo acíclico para evitar bucles lógicos en descubrimiento, fichas adaptativas, catálogos públicos y navegación pedagógica.

El sistema opera sobre dos planos separados:

- BFF Astro 7 en SSR con rutas operativas bajo `src/pages/api/operacion`.
- Strapi 5 sobre PostgreSQL con content-type `relacion-recurso`.

La autenticación de operador usa sesión bcrypt más Redis, mientras que el acceso de estudiante sigue otro flujo. Las operaciones críticas se registran mediante auditoría editorial.

## Estructura del proyecto

El módulo de relaciones vive en tres capas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Núcleo de dominio | `src/lib/kh-domain-core.mjs` | Define tipos admitidos, tipos DAG y `validateRelationGraph`. |
| Operación BFF | `src/pages/api/operacion/recursos/relaciones.ts` | Autenticación, curaduría, carga de grafo, creación, consulta y eliminación. |
| Modelo Strapi | `strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json` | Campos `origen`, `destino`, `tipo_relacion`, `orden`, `notas` y claves documentId. |
| Invariantes Strapi | `strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts` | Autorreferencia, duplicación y ciclo DAG a nivel de base de datos. |
| Utilidades Strapi | `strapi/src/utils/kh-lifecycles.ts` | `DAG_RELATION_TYPES`, `extractRelationDocumentId` y `throwValidation`. |
| Catálogo público | `src/lib/kh-catalog-loader.ts` | Carga relaciones entrantes y salientes para catálogo y ficha pública. |
| Ficha adaptativa | `src/components/recurso/AdaptiveResourceDetail.astro` | Muestra sección “Recursos relacionados en el Hub”. |
| Migración y pruebas | `scripts/reconcile-kh05.mjs`, `scripts/seed-kh-backfill.mjs`, `scripts/verify-kh02-staging.mjs` | Reconciliación, relleno histórico y verificación de invariantes. |

```mermaid
graph TB
Operador["Operador<br/>Sesión BFF"] --> APIRelaciones["API relaciones.ts"]
APIRelaciones --> Dominio["kh-domain-core.mjs<br/>validateRelationGraph"]
APIRelaciones --> Strapi["Strapi<br/>relaciones-recurso"]
Strapi --> Modelo["schema.json"]
Strapi --> Ciclo["lifecycles.ts"]
Ciclo --> Utilidades["kh-lifecycles.ts"]
Catalogo["kh-catalog-loader.ts"] --> Strapi
Catalogo --> Ficha["AdaptiveResourceDetail.astro"]
Scripts["Scripts KH-05 y KH-02"] --> Strapi
```

**Fuentes del diagrama**
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [kh-lifecycles.ts:14-69](file://strapi/src/utils/kh-lifecycles.ts#L14-L69)
- [kh-catalog-loader.ts:47-78](file://src/lib/kh-catalog-loader.ts#L47-L78)
- [AdaptiveResourceDetail.astro:515-532](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L532)

**Fuentes de sección**
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)

## Componentes principales

### Content-type relacion-recurso

El content-type define un grafo orientado entre recursos de conocimiento. Cada arista contiene:

| Campo | Tipo | Propósito |
|---|---|---|
| `origen` | Relación manyToOne | Recurso de partida. |
| `destino` | Relación manyToOne | Recurso de llegada. |
| `origen_document_id` | String | Clave canónica del origen. |
| `destino_document_id` | String | Clave canónica del destino. |
| `tipo_relacion` | Enumeración requerida | Semántica de la arista. |
| `orden` | Entero mínimo uno | Orden visual dentro del mismo tipo. |
| `notas` | Texto | Observación humana o trazabilidad. |

El content-type no usa draft/publish; las relaciones son inmutables una vez creadas salvo eliminación explícita. Esto simplifica la consistencia del grafo y evita estados intermedios ambiguos.

Los tipos permitidos son:

- `part_of`
- `requires`
- `complements`
- `derived_from`
- `implements`
- `supersedes`
- `used_in`
- `validated_by`
- `related_to`

Los tipos dirigidos por DAG son:

- `part_of`
- `requires`
- `supersedes`

Estos tres tipos prohíben ciclos porque representan composición, dependencia y sustitución progresiva. Los demás tipos pueden usarse como metadatos relacionales sin imponer ordenamiento DAG estricto desde la capa de dominio.

**Fuentes de sección**
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)

### validateRelationGraph

`validateRelationGraph` es la regla de negocio principal. Recibe `existingEdges` y `newEdge`, y devuelve `{ ok: boolean }` con un motivo cuando falla.

Valida:

1. Campos obligatorios: `origen`, `destino` y `tipo_relacion`.
2. Tipo válido según `RELATION_TYPES`.
3. Prohibición de autorreferencia.
4. Duplicación exacta de origen, destino y tipo.
5. Para tipos DAG, detección de ciclo usando búsqueda en anchos desde `destino` hacia `origen`.

Si el nuevo tipo no está en `DAG_RELATION_TYPES`, la comprobación de ciclo se omite. Esto permite relaciones simétricas o descriptivas sin imponer ordenamiento.

La complejidad temporal es proporcional al número de aristas existentes del mismo tipo más el recorrido del grafo desde el destino. En escenarios típicos de curaduría, esto es aceptable porque la carga completa de relaciones se hace desde la API operativa o desde scripts de reconciliación.

```mermaid
flowchart TD
Inicio["Entrada: existingEdges y newEdge"] --> Campos{"origen, destino y tipo_relacion presentes?"}
Campos --> |No| FalloCampos["ok=false<br/>missing_fields"]
Campos --> |Yes| Tipo{"tipo_relacion permitido?"}
Tipo --> |No| FalloTipo["ok=false<br/>invalid_relation_type"]
Tipo --> |Yes| Auto{"origen === destino?"}
Auto --> |Si| FalloAuto["ok=false<br/>self_reference"]
Auto --> |No| Dup{"Ya existe esa tripleta?"}
Dup --> |Si| FalloDup["ok=false<br/>duplicate_relation"]
Dup --> |No| Dag{"Es tipo DAG?"}
Dag --> |No| Aceptar["ok=true"]
Dag --> |Si| BuscarCiclo["Búsqueda en anchos desde destino"]
BuscarCiclo --> Ciclo{"Alcanza origen?"}
Ciclo --> |Si| FalloCiclo["ok=false<br/>cycle_detected"]
Ciclo --> |No| Aceptar
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

**Fuentes de sección**
- [kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Punto operativo src/pages/api/operacion/recursos/relaciones.ts

Esta ruta expone GET, POST y DELETE para curar relaciones semánticas.

#### GET

- Requiere sesión de operador.
- Opcionalmente filtra por `recursoSlug`.
- Si hay slug, resuelve el recurso tanto en estado publicado como borrador.
- Aplica scope de marca y capacidad editorial.
- Devuelve relaciones donde el recurso es origen o destino.
- Populate `origen` y `destino`.
- Ordena por `orden ascendente` y `createdAt descendente`.

#### POST

- Parsea JSON y valida campos mínimos.
- Valida `tipo_relacion` contra el conjunto local `VALID_RELATION_TYPES`.
- Resuelve origen y destino por slug o `documentId`.
- Verifica capacidad `CURATE_RELATIONS` sobre el recurso origen.
- Carga todas las relaciones existentes.
- Llama a `validateRelationGraph`.
- Si falla, responde `409` con código y mensaje legible.
- Crea la relación en Strapi.
- Registra auditoría editorial con acción `cambio_relacion`.

#### DELETE

- Requiere `documentId` de la relación.
- Busca la relación y sus extremos.
- Verifica capacidad `CURATE_RELATIONS` sobre origen o destino.
- Elimina la relación.
- Registra auditoría editorial.

```mermaid
sequenceDiagram
participant Cliente as "Cliente operativo"
participant API as "relaciones.ts"
participant Dominio as "kh-domain-core.mjs"
participant Strapi as "Strapi relaciones-recurso"
participant Auditoria as "Auditoría editorial"
Cliente->>API : POST crear relación
API->>API : Validar JSON y tipo_relacion
API->>Strapi : Cargar origen y destino
Strapi-->>API : Recursos resueltos
API->>Strapi : Cargar grafo existente
Strapi-->>API : existingEdges
API->>Dominio : validateRelationGraph(existingEdges, newEdge)
Dominio-->>API : ok o razón
alt Ciclo o duplicación
API-->>Cliente : 409 con error
else Válido
API->>Strapi : Crear relación
API->>Auditoria : registroGovernanceAudit
API-->>Cliente : 201 con relación creada
end
```

**Fuentes del diagrama**
- [relaciones.ts:83-180](file://src/pages/api/operacion/recursos/relaciones.ts#L83-L180)
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

**Fuentes de sección**
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)

### Invariantes a nivel de Strapi

Aunque la API BFF valida antes de escribir, Strapi también aplica invariantes en `beforeCreate` y `beforeUpdate`:

- Origen, destino y `tipo_relacion` son obligatorios.
- No se permite `origen === destino`.
- Se rechaza duplicación exacta de `(origen_document_id, destino_document_id, tipo_relacion)`.
- Para tipos DAG, se construye un grafo adyacente excluyendo la relación en actualización y se busca si desde `destino` se alcanza `origen`.

Esto protege incluso llamadas directas a Strapi o integraciones que omitan la capa BFF.

**Fuentes de sección**
- [lifecycles.ts:10-94](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L10-L94)
- [kh-lifecycles.ts:14-69](file://strapi/src/utils/kh-lifecycles.ts#L14-L69)

## Vista general de la arquitectura

Las relaciones afectan cuatro áreas clave:

1. **Descubrimiento**: el cargador de catálogo agrupa relaciones por recurso origen y las proyecta como entradas salientes.
2. **Fichas adaptativas**: `AdaptiveResourceDetail.astro` muestra “Recursos relacionados en el Hub” solo cuando existen relaciones.
3. **Catálogos públicos**: `projectPublicResource` incluye `relaciones` en el contrato público seguro.
4. **Navegación pedagógica**: los tipos `part_of`, `requires` y `supersedes` expresan progresión lógica; otros tipos aportan contexto complementario.

```mermaid
graph LR
Grafos["Grafo relacion-recurso"] --> Cargador["kh-catalog-loader.ts"]
Cargador --> Proyecto["kh-catalog-core.mjs<br/>projectPublicResource"]
Proyecto --> Ficha["AdaptiveResourceDetail.astro"]
Ficha --> Usuario["Usuario final"]
Grafos --> Operador["API relaciones.ts"]
Operador --> Curaduria["Curaduría editorial"]
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:47-78](file://src/lib/kh-catalog-loader.ts#L47-L78)
- [kh-catalog-core.mjs:169-365](file://src/lib/kh-catalog-core.mjs#L169-L365)
- [AdaptiveResourceDetail.astro:515-532](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L532)
- [relaciones.ts:46-81](file://src/pages/api/operacion/recursos/relaciones.ts#L46-L81)

## Análisis detallado de componentes

### Tipos de relación y reglas de composición

| Tipo | Dirección esperada | Significado pedagógico o técnico | ¿Es tipo DAG? |
|---|---|---|---|
| `part_of` | Composición | Un recurso forma parte de otro. | Sí |
| `requires` | Dependencia | El origen necesita el destino. | Sí |
| `complements` | Complemento | Ambos recursos se apoyan mutuamente. | No |
| `derived_from` | Derivación | El origen deriva del destino. | No |
| `implements` | Implementación | El origen implementa una especificación o recurso base. | No |
| `supersedes` | Sustitución | El origen reemplaza al destino. | Sí |
| `used_in` | Uso | El origen se usa dentro del destino. | No |
| `validated_by` | Validación | El origen fue validado por el destino. | No |
| `related_to` | Conexión genérica | Vínculo informativo sin orden. | No |

Las reglas de composición son:

- Los tipos DAG forman un grafo dirigido acíclico.
- Una relación no puede apuntar a sí misma.
- No puede existir duplicado exacto de origen, destino y tipo.
- La dirección debe reflejar la intención editorial: no invertir `requires` o `part_of` por conveniencia visual.
- `orden` organiza relaciones del mismo tipo dentro del mismo origen.
- `notas` registra decisiones curatoriales o trazabilidad migratoria.

**Fuentes de sección**
- [kh-domain-core.mjs:39-50](file://src/lib/kh-domain-core.mjs#L39-L50)
- [schema.json:32-54](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L32-L54)

### Grafo válido

Un grafo válido cumple:

- Todos los extremos son recursos existentes.
- Todos los tipos están permitidos.
- No hay autorreferencias.
- No hay duplicados exactos.
- Los tipos DAG no forman ciclos.

Ejemplo conceptual válido:

- `Recurso A part_of Recurso B`
- `Recurso C requires Recurso A`
- `Recurso D supersedes Recurso C`

En este caso, el flujo lógico va de `D` hacia `A`, pasando por `C`, y termina en `B`. No hay camino que regrese a un nodo ya visitado.

### Grafo con ciclo inválido

Ejemplo conceptual inválido:

- Ya existe `Recurso A requires Recurso B`.
- Se intenta crear `Recurso B requires Recurso A`.

La búsqueda en anchos desde `A` encuentra `B`, y desde `B` vuelve a `A`. `validateRelationGraph` devuelve `cycle_detected`. Strapi también rechaza la operación en `lifecycles.ts`.

```mermaid
flowchart LR
A["Recurso A"] -- "requires" --> B["Recurso B"]
B -- "requires" --> A
Nota["Intento de crear ciclo DAG"] --> Rechazo["validateRelationGraph<br/>cycle_detected"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:186-210](file://src/lib/kh-domain-core.mjs#L186-L210)
- [lifecycles.ts:65-93](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L65-L93)

### Eliminación en cascada controlada

El sistema no elimina automáticamente recursos por tener relaciones activas. La eliminación en cascada se aplica a la relación, no al recurso. Esto protege el grafo de inconsistencias accidentales.

Comportamiento esperado:

- Eliminar un recurso con relaciones activas no borra las relaciones.
- Eliminar una relación libera el vínculo sin tocar origen ni destino.
- Las operaciones de eliminación requieren `CURATE_RELATIONS`.
- Cada eliminación queda registrada en auditoría editorial.
- Los scripts de limpieza usan `documentId` y verifican existencia antes de borrar.

```mermaid
flowchart TD
Inicio["DELETE /operacion/recursos/relaciones"] --> Auth["Verificar sesión de operador"]
Auth --> Body{"documentId presente?"}
Body --> |No| Error400["400 campo requerido"]
Body --> |Si| Buscar["Buscar relación por documentId"]
Buscar --> Encontrada{"¿Existe?"}
Encontrada --> |No| Error404["404 relación no encontrada"]
Encontrada --> |Si| Scope{"Capacidad CURATE_RELATIONS?"}
Scope --> |No| ErrorScope["Error de alcance editorial"]
Scope --> |Si| Borrar["Eliminar relación en Strapi"]
Borrar --> Registrar["Registrar cambio_relacion"]
Registrar --> Exito["200 relación eliminada"]
```

**Fuentes del diagrama**
- [relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)

**Fuentes de sección**
- [relaciones.ts:182-227](file://src/pages/api/operacion/recursos/relaciones.ts#L182-L227)

### Casos límite

#### Eliminar recurso con relaciones activas

No hay eliminación automática de relaciones. Si se elimina un recurso, las aristas que lo mencionan quedan huérfanas a nivel de referencia lógica. Por eso:

- Antes de eliminar un recurso, revise relaciones entrantes y salientes.
- Use `GET` con `recursoSlug` para listar vínculos.
- Elimine primero las relaciones relevantes.
- Registre la decisión en `notas` o en auditoría editorial.

#### Actualizar origen o destino

Las actualizaciones pasan por `beforeUpdate` en `lifecycles.ts`. Se recalculan `origen_document_id` y `destino_document_id`, se verifica duplicación y, si el tipo es DAG, se vuelve a comprobar el ciclo. Cambiar origen o destino puede invalidar órdenes pedagógicas; use `orden` y `notas` para mantener coherencia.

#### Duplicación accidental

La duplicación se detecta en dos niveles:

- API BFF: `validateRelationGraph` devuelve `duplicate_relation`.
- Strapi: `lifecycles.ts` lanza `ValidationError` si ya existe la misma tripleta.

Use `notas` para registrar intentos fallidos o correcciones curatoriales.

#### Reconciliación tras migración

Los scripts `reconcile-kh05.mjs` y `seed-kh-backfill.mjs` leen `relaciones-recurso`, comparan mapeos históricos y crean relaciones canónicas cuando faltan. `seed-kh-backfill.mjs` también soporta rollback por `batch_id` marcando `notas` con identificador de lote.

**Fuentes de sección**
- [reconcile-kh05.mjs:74-184](file://scripts/reconcile-kh05.mjs#L74-L184)
- [seed-kh-backfill.mjs:96-144](file://scripts/seed-kh-backfill.mjs#L96-L144)
- [seed-kh-backfill.mjs:276-289](file://scripts/seed-kh-backfill.mjs#L276-L289)
- [verify-kh02-staging.mjs:275-295](file://scripts/verify-kh02-staging.mjs#L275-L295)

### Cómo las relaciones afectan descubrimiento, fichas, catálogos y navegación

#### Descubrimiento

`loadPublicCatalog` carga relaciones con `populate['origen', 'destino']` y construye `relOutByRec`. Cada relación produce una entrada saliente con:

- `tipo`
- `recursoSlug`
- `titulo`
- `tipoRecurso`
- `direccion: 'saliente'`

Esto alimenta facetas y listados públicos sin exponer datos internos.

#### Fichas adaptativas

`AdaptiveResourceDetail.astro` renderiza una sección “Recursos relacionados en el Hub” cuando `recurso.relaciones` no está vacío. La interfaz muestra tipo, título y enlace a la ficha del recurso relacionado.

#### Catálogos públicos

`projectPublicResource` acepta `relaciones` y lo incluye en el objeto público. El cargador público también carga relaciones entrantes y salientes para detalles de recurso individual.

#### Navegación pedagógica

Los tipos DAG permiten construir progresiones lógicas. `part_of` indica composición, `requires` indica prerequisito y `supersedes` indica sustitución. Los consumidores pueden usar estos tipos para sugerir secuencias, pero la UI actual presenta relaciones como complementarias o derivadas según el tipo.

**Fuentes de sección**
- [kh-catalog-loader.ts:47-78](file://src/lib/kh-catalog-loader.ts#L47-L78)
- [kh-catalog-loader.ts:197-260](file://src/lib/kh-catalog-loader.ts#L197-L260)
- [kh-catalog-core.mjs:169-365](file://src/lib/kh-catalog-core.mjs#L169-L365)
- [AdaptiveResourceDetail.astro:515-532](file://src/components/recurso/AdaptiveResourceDetail.astro#L515-L532)

## Análisis de dependencias

```mermaid
graph TB
Dominio["kh-domain-core.mjs"] --> Tipos["RELATION_TYPES<br/>DAG_RELATION_TYPES"]
Dominio --> Validacion["validateRelationGraph"]
API["relaciones.ts"] --> Dominio
API --> Strapi["Strapi relaciones-recurso"]
Strapi --> Schema["schema.json"]
Strapi --> Lifecycle["lifecycles.ts"]
Lifecycle --> Utils["kh-lifecycles.ts"]
Catalogo["kh-catalog-loader.ts"] --> Strapi
Catalogo --> Core["kh-catalog-core.mjs"]
Core --> Ficha["AdaptiveResourceDetail.astro"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [kh-catalog-loader.ts:1-260](file://src/lib/kh-catalog-loader.ts#L1-L260)
- [kh-catalog-core.mjs:1-453](file://src/lib/kh-catalog-core.mjs#L1-L453)

El acoplamiento principal es:

- `relaciones.ts` depende de `kh-domain-core.mjs` para validación.
- `kh-catalog-loader.ts` depende de Strapi y proyecta relaciones hacia `kh-catalog-core.mjs`.
- `AdaptiveResourceDetail.astro` consume el resultado público sin acceder directamente a Strapi.
- `lifecycles.ts` depende de `kh-lifecycles.ts` para utilidades de validación y extracción de documentId.

No hay dependencias circulares visibles entre módulos ESM y Strapi. La única frontera crítica es la API operativa, que actúa como puerta de curaduría.

**Fuentes de sección**
- [kh-domain-core.mjs:39-213](file://src/lib/kh-domain-core.mjs#L39-L213)
- [relaciones.ts:1-228](file://src/pages/api/operacion/recursos/relaciones.ts#L1-L228)
- [kh-catalog-loader.ts:1-260](file://src/lib/kh-catalog-loader.ts#L1-L260)

## Consideraciones de rendimiento

- `validateRelationGraph` recorre aristas existentes del mismo tipo DAG. Mantenga el vocabulario pequeño y evite grafos masivos sin paginación.
- La API POST carga todas las relaciones con `pageSize: 500`. Si el grafo crece mucho, considere limitar por recurso o por tipo.
- El cargador público carga relaciones con `pageSize: 250`. Para catálogos muy grandes, evalúe indexación por `origen.documentId`.
- Las búsquedas por `slug` resuelven tanto `published` como `draft` en paralelo. Eso es correcto para curaduría, pero añade latencia doble.
- Use `orden` para evitar reordenamientos costosos en la UI.
- Registre cambios curatoriales en `notas` para reducir consultas de diagnóstico.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `missing_fields` | Falta `origen`, `destino` o `tipo_relacion`. | Complete los campos canónicos. |
| `invalid_relation_type` | Tipo fuera de `RELATION_TYPES`. | Use un tipo del catálogo. |
| `self_reference` | `origen === destino`. | Corrija la dirección. |
| `duplicate_relation` | Tripleta ya existe. | Consulte relaciones existentes o elimine la duplicada. |
| `cycle_detected` | Intento de ciclo en `part_of`, `requires` o `supersedes`. | Revise el grafo DAG y elimine o invierta la relación incorrecta. |
| `Recurso origen o destino no encontrado` | Slug o `documentId` inválido. | Resuelva el recurso antes de crear la relación. |
| `Relación no encontrada` | `documentId` incorrecto o ya eliminado. | Liste relaciones antes de eliminar. |
| Error de alcance editorial | Falta `CURATE_RELATIONS` o scope de marca. | Use una sesión con capacidad válida. |
| Ciclo rechazado por Strapi | Invariante violado a nivel de base de datos. | Corrija el grafo antes de guardar. |

Las pruebas de staging verifican autorreferencia, relación válida, duplicación y ciclo DAG. Use `verify-kh02-staging.mjs` como referencia de comportamiento esperado.

**Fuentes de sección**
- [relaciones.ts:138-179](file://src/pages/api/operacion/recursos/relaciones.ts#L138-L179)
- [lifecycles.ts:40-93](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L40-L93)
- [verify-kh02-staging.mjs:275-295](file://scripts/verify-kh02-staging.mjs#L275-L295)

## Conclusión

Las relaciones semánticas son el eje de coherencia pedagógica y técnica del sistema. `validateRelationGraph` protege el grafo contra errores editoriales comunes, y Strapi refuerza esas reglas a nivel de persistencia. La API operativa centraliza autenticación, curaduría, validación y auditoría. El cargador público proyecta relaciones hacia fichas y catálogos sin exponer estructura interna.

Para operar con seguridad:

- Defina claramente origen y destino.
- Elija el tipo con intención pedagógica.
- Evite ciclos en tipos DAG.
- Use `orden` y `notas` para trazabilidad.
- Revise relaciones antes de eliminar recursos.
- Use scripts de reconciliación con modo dry-run y rollback por batch.

## Apéndices

### Ejemplos conceptuales

#### Grafo válido

- `Recurso A part_of Recurso B`
- `Recurso C requires Recurso A`
- `Recurso D supersedes Recurso C`

Resultado esperado: creación exitosa en `POST`, listado en `GET`, y sección visible en la ficha de `A`, `B`, `C` y `D` según corresponda.

#### Grafo con ciclo inválido

- Existente: `A requires B`
- Intento: `B requires A`

Resultado esperado: `409 cycle_detected` en la API y `ValidationError` en Strapi.

#### Operación de eliminación controlada

- `GET` lista relaciones de `A`.
- `DELETE` elimina la relación específica por `documentId`.
- Auditoría registra `cambio_relacion`.
- Las fichas de `A` y `B` dejan de mostrar ese vínculo.

[Estos ejemplos ilustran flujos descritos en las fuentes y no reproducen contenido de código.]