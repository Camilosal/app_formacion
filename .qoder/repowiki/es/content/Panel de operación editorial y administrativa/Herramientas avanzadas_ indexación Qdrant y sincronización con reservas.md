# Herramientas avanzadas: indexación Qdrant y sincronización con reservas

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/qdrant/indexar.ts](file://src/pages/api/operacion/qdrant/indexar.ts)
- [src/pages/api/operacion/sync-reservas.ts](file://src/pages/api/operacion/sync-reservas.ts)
- [src/lib/kh-rag-core.mjs](file://src/lib/kh-rag-core.mjs)
- [src/lib/kh-rag-qdrant.ts](file://src/lib/kh-rag-qdrant.ts)
- [src/lib/reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [src/lib/reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [src/lib/kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para estas herramientas](#estructura-del-proyecto-relevante-para-estas-herramientas)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura operativa](#vista-general-de-la-arquitectura-operativa)
5. [Análisis detallado de cada herramienta](#análisis-detallado-de-cada-herramienta)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe las herramientas operativas avanzadas encargadas de mantener dos superficies críticas del sistema:

- Los índices vectoriales de conocimiento en Qdrant, alimentados por los recursos publicados en Strapi.
- La reconciliación entre el dominio de formación y el servicio externo `app_reservas`, incluyendo concesiones, matrículas, ofertas y ediciones.

Las operaciones se exponen como rutas operativas dentro del BFF Astro 7 y consumen módulos compartidos bajo `src/lib`. No son endpoints públicos; requieren autenticación de operador o tokens de sincronización específicos. El objetivo es que un operador pueda reconstruir índices, limpiar espacios, reintentar eventos pendientes y verificar consistencia sin asumir que todo funciona automáticamente.

El sistema tiene dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Las variables de entorno determinan si una operación apunta a staging o producción. Nunca se deben mezclar sesiones de operador con sesiones de estudiante ni confundir el token HMAC de integración con el token de sincronización administrativa.

## Estructura del proyecto relevante para estas herramientas

Estas herramientas viven principalmente en tres capas:

| Capa | Responsable | Archivos clave |
|---|---|---|
| Rutas operativas | Exponen POST seguros para operadores o servicios internos | `src/pages/api/operacion/qdrant/indexar.ts`, `src/pages/api/operacion/sync-reservas.ts` |
| Lógica de dominio y utilidades | Transforman datos de Strapi, construyen vectores, validan accesos y mapean entidades | `src/lib/kh-rag-core.mjs`, `src/lib/kh-rag-qdrant.ts`, `src/lib/reservas-sync.ts`, `src/lib/reservas-grant-handler.ts`, `src/lib/kh-outbox-core.mjs` |
| Integraciones externas | Hablan con Strapi, Qdrant y `app_reservas` | `src/lib/strapi.ts`, `src/lib/hmac.mjs` |

```mermaid
graph TB
Operador["Operador o script interno"] --> RutaIndexar["Ruta operativa qdrant/indexar.ts"]
Operador --> RutaSync["Ruta operativa sync-reservas.ts"]
RutaIndexar --> LibRagQdrant["kh-rag-qdrant.ts"]
LibRagQdrant --> LibRagCore["kh-rag-core.mjs"]
LibRagQdrant --> Qdrant["Colección Qdrant"]
RutaIndexar --> Strapi["Strapi: recursos-conocimiento"]
RutaSync --> LibReservasSync["reservas-sync.ts"]
LibReservasSync --> Strapi
LibReservasSync --> ReservasApp["app_reservas"]
LibReservasSync --> LibReservasGrantHandler["reservas-grant-handler.ts"]
LibReservasGrantHandler --> Outbox["kh-outbox-core.mjs"]
LibReservasGrantHandler --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)
- [src/lib/kh-rag-core.mjs:1-409](file://src/lib/kh-rag-core.mjs#L1-L409)
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

**Fuentes de sección**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Componentes centrales

### Reconstructor de índices vectoriales

La ruta `qdrant/indexar.ts` acepta una petición POST que puede indexar:

- Un recurso por `recursoDocumentId`.
- Un recurso por `recursoSlug`.
- Todos los recursos con estado `publicado`.

Antes de indexar, valida sesión de operador, parsea el cuerpo JSON, aplica filtros, carga recursos desde Strapi, verifica alcance por marca y llama a `upsertResourceChunksToQdrant` para cada recurso autorizado.

Los vectores no dependen de un modelo de embeddings externo durante la indexación: `kh-rag-core.mjs` genera vectores deterministas de dimensión fija usando tokens limpiados, pares de palabras y normalización L2. Esto hace posible reconstruir índices sin depender de un servicio de embedding externo durante la reconstrucción completa.

**Fuentes de sección**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-core.mjs:1-204](file://src/lib/kh-rag-core.mjs#L1-L204)

### Sincronizador de reservas

La ruta `sync-reservas.ts` expone un POST protegido por sesión de administrador o por el token `x-sync-token`. Cuando pasa la autorización, invoca `syncAllFormacionToReservas`, que recorre recursos publicados, carga bundles de conocimiento, selecciona ofertas y envía payloads a `app_reservas`.

La respuesta usa código `207` cuando la operación devuelve `ok: true` pero hay resultados parciales, lo cual permite diferenciar éxito total, éxito parcial y fallo completo.

**Fuentes de sección**
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)

### Módulo de acceso y búsqueda en Qdrant

`kh-rag-qdrant.ts` resuelve configuración desde variables de entorno, comprueba salud, asegura colección e índices de campo, inserta puntos y ejecuta búsquedas filtradas por slugs autorizados y marca.

La colección por defecto es `kh09_staging_conocimiento`. En producción, esta variable debe apuntar al espacio correcto; de lo contrario, la indexación o búsqueda pueden escribirse o leerse del entorno equivocado.

**Fuentes de sección**
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

### Reconciliador de concesiones y matrículas

`reservas-sync.ts` traduce recursos, ofertas y ediciones de Strapi a entidades de `app_reservas`. Calcula disponibilidad, tipo de reserva, origen, precio, comisión, capacidad y metadatos. También actualiza `ediciones-cohortes` con un marcador de sincronización tras un envío exitoso.

`reservas-grant-handler.ts` recibe webhooks firmados por HMAC, valida firma y reloj, envía el evento a Strapi mediante `concesiones-acceso/procesar-evento`, envía correo de bienvenida cuando corresponde y publica un evento de notificación de matrícula activada o revocada.

`kh-outbox-core.mjs` define identidades canónicas de eventos, mapeo de tipos, reintentos escalonados y clasificación de respuestas para decidir si un evento debe reintentarse, requerir revisión manual o marcarse como aceptado.

**Fuentes de sección**
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Vista general de la arquitectura operativa

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Indexar as "qdrant/indexar.ts"
participant Strapi as "Strapi"
participant RAG as "kh-rag-qdrant.ts"
participant Core as "kh-rag-core.mjs"
participant VectorDB as "Qdrant"
Operador->>Indexar : "POST con recursoDocumentId, recursoSlug o allPublished"
Indexar->>Indexar : "Validar sesión de operador"
Indexar->>Strapi : "Listar recursos-conocimiento con filtros"
Strapi-->>Indexar : "Recursos y relaciones"
Indexar->>Indexar : "Filtrar por marca del operador"
loop Por recurso autorizado
Indexar->>RAG : "upsertResourceChunksToQdrant(recurso)"
RAG->>Core : "buildKnowledgeChunksForResource"
Core-->>RAG : "Puntos con vectores deterministas"
RAG->>VectorDB : "PUT points wait=true"
VectorDB-->>RAG : "Resultado de upsert"
RAG-->>Indexar : "Resultados por recurso"
end
Indexar-->>Operador : "indexedResources, totalUpserted, results"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/qdrant/indexar.ts:7-80](file://src/pages/api/operacion/qdrant/indexar.ts#L7-L80)
- [src/lib/kh-rag-qdrant.ts:94-136](file://src/lib/kh-rag-qdrant.ts#L94-L136)
- [src/lib/kh-rag-core.mjs:116-204](file://src/lib/kh-rag-core.mjs#L116-L204)

```mermaid
sequenceDiagram
participant Operador as "Operador o cron interno"
participant Sync as "sync-reservas.ts"
participant ReservasSync as "reservas-sync.ts"
participant Strapi as "Strapi"
participant Reservas as "app_reservas"
participant GrantHandler as "reservas-grant-handler.ts"
participant Outbox as "kh-outbox-core.mjs"
Operador->>Sync : "POST con cookie admin o x-sync-token"
Sync->>ReservasSync : "syncAllFormacionToReservas()"
ReservasSync->>Strapi : "Listar recursos-conocimiento published"
Strapi-->>ReservasSync : "Recursos y programas"
ReservasSync->>ReservasSync : "Cargar bundle, oferta y readiness"
ReservasSync->>Reservas : "POST /api/admin/recursos/sync"
Reservas-->>ReservasSync : "action, slots_generados"
ReservasSync-->>Sync : "synced, skipped, errors"
Sync-->>Operador : "ok, synced, skipped, errors"
Note over GrantHandler,Outbox : "Los webhooks de concesión usan HMAC y outbox para idempotencia y reintento."
```

**Fuentes del diagrama**
- [src/pages/api/operacion/sync-reservas.ts:11-35](file://src/pages/api/operacion/sync-reservas.ts#L11-L35)
- [src/lib/reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Análisis detallado de cada herramienta

### Reconstrucción de índices vectoriales

#### Flujo de indexación

```mermaid
flowchart TD
Inicio["Entrada POST a qdrant/indexar.ts"] --> Autenticar["Validar sesión de operador"]
Autenticar --> Parsear["Parsear JSON del cuerpo"]
Parsear --> Filtros{"¿recursoDocumentId, recursoSlug o allPublished?"}
Filtros --> |recursoDocumentId| BuscarDoc["Filtrar por documentId"]
Filtros --> |recursoSlug| BuscarSlug["Filtrar por slug"]
Filtros --> |allPublished| BuscarPublicado["Filtrar por estado publicado"]
BuscarDoc --> Cargar["Cargar recursos desde Strapi"]
BuscarSlug --> Cargar
BuscarPublicado --> Cargar
Cargar --> Alcance{"¿Recurso existe y pertenece a la marca del operador?"}
Alcance --> |No| Rechazar["Devolver error 404 o rechazo por alcance"]
Alcance --> |Sí| Construir["Construir chunks y vectores con kh-rag-core.mjs"]
Construir --> Asegurar["Asegurar colección Qdrant"]
Asegurar --> Insertar["Insertar puntos con wait=true"]
Insertar --> Resultado["Devolver indexedResources y totalUpserted"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/qdrant/indexar.ts:7-80](file://src/pages/api/operacion/qdrant/indexar.ts#L7-L80)
- [src/lib/kh-rag-qdrant.ts:46-136](file://src/lib/kh-rag-qdrant.ts#L46-L136)
- [src/lib/kh-rag-core.mjs:116-204](file://src/lib/kh-rag-core.mjs#L116-L204)

#### Ejemplo de ejecución de indexación

Un operador puede ejecutar una reconstrucción dirigida o masiva enviando un POST a la ruta operativa. Los casos recomendados son:

| Caso | Cuerpo recomendado | Comportamiento esperado |
|---|---|---|
| Indexar un recurso específico por identificador | `recursoDocumentId` | Carga ese documento, valida alcance por marca y actualiza sus chunks. |
| Indexar un recurso por slug | `recursoSlug` | Carga ese slug, valida alcance y actualiza sus chunks. |
| Reconstruir todos los publicados | `allPublished: true` | Carga hasta 50 recursos publicados y actualiza cada uno. |
| Indexar sin filtro válido | Sin cuerpo o cuerpo vacío | Devuelve error de JSON inválido o comportamiento controlado según la implementación de la ruta. |

Después de ejecutar la indexación, el operador debe revisar:

- `indexedResources`: número de recursos procesados.
- `totalUpserted`: suma de puntos insertados o actualizados.
- `results`: resultado por recurso, donde cada elemento indica cuántos chunks fueron procesados.

Si `totalUpserted` es cero aunque `indexedResources` sea mayor que cero, revisa si los recursos tienen `slug`, contenido útil o si Qdrant rechazó los puntos.

**Fuentes de sección**
- [src/pages/api/operacion/qdrant/indexar.ts:11-79](file://src/pages/api/operacion/qdrant/indexar.ts#L11-L79)
- [src/lib/kh-rag-core.mjs:116-204](file://src/lib/kh-rag-core.mjs#L116-L204)

#### Limpieza de espacios en Qdrant

La ruta no implementa borrado directo por ID ni limpieza por marca. La limpieza debe hacerse con cuidado porque `upsertResourceChunksToQdrant` sobrescribe puntos por ID generado a partir de `recurso_slug`, `leccion_slug`, `semver` e `index`.

Recomendaciones operativas:

1. Verifica primero qué colección está activa mediante `QDRANT_COLLECTION`.
2. Si necesitas limpiar un recurso, reconstruye solo ese recurso después de eliminar manualmente su colección o puntos en Qdrant.
3. Si necesitas limpiar por marca, elimina la colección correspondiente y vuelve a ejecutar `allPublished: true`.
4. Evita borrar toda la colección sin antes exportar o validar el conteo de recursos publicados en Strapi.

Si la colección no existe, `ensureQdrantCollection` intenta crearla con tamaño de vector `RAG_EMBEDDING_DIM` y distancia `Cosine`, además de índices de campo para `recurso_slug` y `marca_slug`.

**Fuentes de sección**
- [src/lib/kh-rag-qdrant.ts:46-92](file://src/lib/kh-rag-qdrant.ts#L46-L92)
- [src/lib/kh-rag-core.mjs:3-4](file://src/lib/kh-rag-core.mjs#L3-L4)
- [src/lib/kh-rag-core.mjs:82-91](file://src/lib/kh-rag-core.mjs#L82-L91)

### Sincronización con reservas

#### Flujo de reconciliación

```mermaid
flowchart TD
Entrada["POST a sync-reservas.ts"] --> AuthAdmin{"¿Cookie admin válida?"}
AuthAdmin --> |No| Token{"¿x-sync-token coincide con RESERVAS_SYNC_TOKEN?"}
Token --> |No| Denegado["401 Unauthorized"]
Token --> |Sí| Ejecutar["syncAllFormacionToReservas()"]
AuthAdmin --> |Sí| Ejecutar
Ejecutar --> Listar["Listar recursos-conocimiento published"]
Listar --> Bundle["Cargar bundle de conocimiento"]
Bundle --> Oferta["Seleccionar oferta principal o por edición"]
Oferta --> Readiness["Evaluar elegibilidad"]
Readiness --> Enviar["POST /api/admin/recursos/sync a app_reservas"]
Enviar --> Actualizar["Actualizar ediciones-cohortes si hay edición"]
Actualizar --> Acumular["Acumular synced, skipped, errors"]
Acumular --> Respuesta["200 si ok, 207 si ok parcial, 500 si excepción"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/sync-reservas.ts:11-35](file://src/pages/api/operacion/sync-reservas.ts#L11-L35)
- [src/lib/reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)

#### Ejemplo de ejecución de sincronización

La ruta requiere uno de estos mecanismos:

| Mecanismo | Dónde se valida | Uso recomendado |
|---|---|---|
| Sesión de administrador | Cookie devuelta por `getAdminSessionToken` y `validateAdminSession` | Operadores humanos desde el panel. |
| Token de sincronización | Cabecera `x-sync-token` comparada con `RESERVAS_SYNC_TOKEN` | Cron, scripts internos o integraciones seguras. |

Una vez autorizado, la función recorre recursos publicados y:

- Carga el bundle de conocimiento asociado.
- Selecciona la oferta principal o la oferta vinculada a una edición.
- Evalúa elegibilidad antes de publicar en `app_reservas`.
- Envía el payload con metadatos de formación, oferta, edición, marca y disponibilidad.
- Actualiza `sincronizado_reservas_at` en la edición cuando corresponde.

La respuesta incluye:

- `ok`: verdadero solo si no hubo excepciones.
- `synced`: lista de slugs sincronizados con acción y elegibilidad.
- `skipped`: slugs omitidos por falta de bundle, oferta gratuita no elegible u otros criterios.
- `errors`: slugs con mensaje de error.

**Fuentes de sección**
- [src/pages/api/operacion/sync-reservas.ts:11-35](file://src/pages/api/operacion/sync-reservas.ts#L11-L35)
- [src/lib/reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [src/lib/reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)

### Webhook de concesión y reintento de eventos pendientes

`reservas-grant-handler.ts` valida un webhook firmado con HMAC antes de procesarlo. Usa `verifyCanonicalRequest` de `hmac.mjs`, que compara timestamp, método, ruta, consulta y cuerpo contra una firma calculada con `FORMACION_RESERVAS_HMAC_SECRET`.

Tras la validación, el webhook se envía a Strapi mediante `concesiones-acceso/procesar-evento`. Si la concesión queda activa y no es duplicada ni ignorada por orden fuera de secuencia, se envía correo de bienvenida y se publica un evento de notificación.

`kh-outbox-core.mjs` define:

- Identificador canónico del evento basado en referencia, transacción, tipo y slug objetivo.
- Mapeo de tipos como `enrollment.paid` a `grant.activated`.
- Retrasos escalonados para reintento automático.
- Clasificación de respuestas en `accepted`, `retryable`, `review_required` o `integration_error`.

Esto permite distinguir entre errores temporales, errores de integración que requieren intervención humana y eventos ya aplicados.

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant Handler as "reservas-grant-handler.ts"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi concesiones-acceso"
participant Email as "Correo de bienvenida"
participant Notificar as "notificarEventoFormacion"
participant Outbox as "kh-outbox-core.mjs"
Reservas->>Handler : "POST webhook firmado"
Handler->>HMAC : "verifyCanonicalRequest"
HMAC-->>Handler : "ok o razón de rechazo"
Handler->>Strapi : "POST concesiones-acceso/procesar-evento"
Strapi-->>Handler : "resultado con duplicate, ignoredOutOfOrder, enrollmentStatus"
alt Activación válida y no duplicada
Handler->>Email : "Enviar correo de bienvenida"
Handler->>Notificar : "Publicar matricula.activada o matricula.revocada"
else Evento pendiente o duplicado
Handler-->>Reservas : "ok con flags de idempotencia"
end
Note over Outbox : "Los identificadores y retrasos provienen de kh-outbox-core.mjs."
```

**Fuentes del diagrama**
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/kh-outbox-core.mjs:7-50](file://src/lib/kh-outbox-core.mjs#L7-L50)
- [src/lib/kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)

#### Ejemplo de reintento de eventos pendientes

Para reintentar eventos pendientes:

1. Verifica que `FORMACION_RESERVAS_HMAC_SECRET` esté configurado correctamente en el entorno donde se ejecuta el consumidor.
2. Comprueba que el consumidor use `computeFormacionOutboxEventId` para generar IDs estables.
3. Revisa la clasificación de respuesta:
   - `retryable`: reintento automático según `OUTBOX_RETRY_DELAYS_MS`.
   - `review_required`: no reintentar automáticamente; requiere intervención.
   - `accepted`: evento aceptado.
   - `integration_error`: error de integración que necesita diagnóstico.
4. Si un evento supera `OUTBOX_MAX_AUTOMATIC_ATTEMPTS`, el próximo intento programado será `null`, lo que indica que debe resolverse manualmente.

**Fuentes de sección**
- [src/lib/kh-outbox-core.mjs:3-50](file://src/lib/kh-outbox-core.mjs#L3-L50)
- [src/lib/kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)

### Verificación de consistencia

La consistencia debe verificarse en tres niveles:

| Nivel | Qué verificar | Cómo hacerlo |
|---|---|---|
| Strapi | Recursos publicados, ofertas, ediciones y marcas | Usar `strapiFetch` con `recursos-conocimiento`, `status: 'published'` y populate de `marca` y `programa_aprendizaje`. |
| Qdrant | Colección, índice y conteo de puntos | Llamar a `checkQdrantHealth` o listar colecciones; luego comparar `totalUpserted` con el número de recursos esperados. |
| app_reservas | Slugs, estados de publicación, precios y ediciones | Ejecutar `sync-reservas.ts` y revisar `synced`, `skipped` y `errors`. |

Para verificar acceso autorizado en búsqueda, `buildQdrantAccessFilter` bloquea consultas sin concesiones activas o sin slug permitido. Para verificación post-indexación, compara slugs de `synced` con slugs de `indexedResources`.

**Fuentes de sección**
- [src/lib/kh-rag-qdrant.ts:23-44](file://src/lib/kh-rag-qdrant.ts#L23-L44)
- [src/lib/kh-rag-core.mjs:206-273](file://src/lib/kh-rag-core.mjs#L206-L273)
- [src/lib/reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)

## Análisis de dependencias

```mermaid
graph LR
Indexar["qdrant/indexar.ts"] --> Governance["kh-governance-core.mjs"]
Indexar --> RAGQdrant["kh-rag-qdrant.ts"]
Indexar --> Auth["operacion-recursos-auth"]
Indexar --> Strapi["strapi.ts"]
RAGQdrant --> RAGCore["kh-rag-core.mjs"]
SyncReservas["sync-reservas.ts"] --> ReservasSync["reservas-sync.ts"]
ReservasSync --> Domain["kh-domain-core.mjs"]
ReservasSync --> Events["kh-events-core.mjs"]
ReservasSync --> ResourceLoader["kh-resource-loader.ts"]
ReservasSync --> Strapi
ReservasSync --> ReservasApp["app_reservas"]
GrantHandler["reservas-grant-handler.ts"] --> Hmac["hmac.mjs"]
GrantHandler --> PortalAuth["portal-auth.ts"]
GrantHandler --> Correo["correo.ts"]
GrantHandler --> Notificar["notificar.ts"]
GrantHandler --> Strapi
Outbox["kh-outbox-core.mjs"] --> Crypto["node:crypto"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)
- [src/lib/kh-rag-core.mjs:1-409](file://src/lib/kh-rag-core.mjs#L1-L409)
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Acoplamiento y cohesión

- `qdrant/indexar.ts` es una capa fina de seguridad, parsing y orquestación. Su lógica real vive en `kh-rag-qdrant.ts` y `kh-rag-core.mjs`.
- `sync-reservas.ts` también es una capa fina; la lógica pesada está en `reservas-sync.ts`.
- `reservas-grant-handler.ts` depende fuertemente de `hmac.mjs` y `strapi.ts`, pero delega la semántica de concesión a Strapi.
- `kh-outbox-core.mjs` es puramente funcional y sin estado HTTP, lo que facilita pruebas y reutilización.

### Dependencias externas

| Dependencia | Propósito | Riesgo operativo |
|---|---|---|
| Strapi | Fuente de verdad de recursos, ofertas y ediciones | Fallo de red o token invalidado rompe indexación y sincronización. |
| Qdrant | Almacenamiento vectorial | Colección incorrecta, API key faltante o timeout deja índices desactualizados. |
| app_reservas | Servicio externo de reservas | Token `RESERVAS_SYNC_TOKEN` o URL incorrecta impide reconciliación. |
| HMAC | Firma de webhooks | `FORMACION_RESERVAS_HMAC_SECRET` diferente entre emisor y receptor rechaza eventos válidos. |

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/kh-rag-qdrant.ts:8-21](file://src/lib/kh-rag-qdrant.ts#L8-L21)
- [src/lib/reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Consideraciones de rendimiento

- La indexación itera recursos uno por uno y llama a Qdrant con `wait=true`. Para muchos recursos, esto puede ser lento y sensible a timeouts.
- `syncAllFormacionToReservas` recorre recursos publicados con paginación de 200 elementos y envía una solicitud por recurso o edición.
- Los timeouts están explícitos:
  - Qdrant health: 3500 ms.
  - Asegurar colección: 4000 ms.
  - Crear colección: 5000 ms.
  - Indexar campo: 3500 ms.
  - Upsert puntos: 6000 ms.
  - Búsqueda: 4500 ms.
  - Strapi fetch: 10000 ms.
  - Strapi action: 15000 ms.
  - Reservas sync: 15000 ms.
- El outbox usa retrasos crecientes que incluyen minutos, horas y un día completo.
- Los vectores deterministas evitan llamadas a un servicio de embeddings durante la indexación, pero generan representaciones aproximadas; no sustituyen un modelo de embeddings real si se requiere calidad de búsqueda avanzada.

[Esta sección ofrece orientación general sin analizar líneas específicas de un archivo.]

## Guía de resolución de problemas

### Índices desactualizados

**Síntomas:**

- Las búsquedas no encuentran lecciones recientes.
- `totalUpserted` es menor que el número de chunks esperados.
- Los resultados muestran slugs antiguos o títulos obsoletos.

**Causas probables:**

- No se volvió a indexar tras actualizar `contenido_html`, `contenido_md`, `bloques` o `semver`.
- El recurso no tiene `slug`.
- El recurso no pasó el filtro por marca del operador.
- Qdrant rechazó puntos por formato o tamaño.

**Pasos:**

1. Ejecuta indexación específica por `recursoDocumentId` o `recursoSlug`.
2. Verifica que el recurso tenga `slug`, `titulo`, `estado` y bloques con texto.
3. Revisa `results` por recurso y busca mensajes de error.
4. Si el problema persiste, limpia la colección o los puntos afectados y vuelve a indexar `allPublished: true`.

**Fuentes de sección**
- [src/pages/api/operacion/qdrant/indexar.ts:18-79](file://src/pages/api/operacion/qdrant/indexar.ts#L18-L79)
- [src/lib/kh-rag-core.mjs:116-204](file://src/lib/kh-rag-core.mjs#L116-L204)

### Conexiones fallidas a Qdrant

**Síntomas:**

- `ok: false` en `checkQdrantHealth`.
- Error `qdrant_unreachable` o `qdrant_timeout_or_unreachable`.
- Código HTTP inesperado al crear colección o insertar puntos.

**Causas probables:**

- `QDRANT_URL` incorrecta.
- `QDRANT_API_KEY` faltante o inválida.
- Colección inexistente y permiso insuficiente para crearla.
- Timeout por latencia o saturación.

**Pasos:**

1. Verifica `QDRANT_URL` y `QDRANT_COLLECTION`.
2. Confirma que la instancia Qdrant responde en `/collections`.
3. Prueba `ensureQdrantCollection` implícitamente al indexar un recurso pequeño.
4. Si falla la creación, revisa permisos y esquema de vector.
5. Si falla el upsert, revisa el mensaje truncado incluido en el error.

**Fuentes de sección**
- [src/lib/kh-rag-qdrant.ts:8-92](file://src/lib/kh-rag-qdrant.ts#L8-L92)
- [src/lib/kh-rag-qdrant.ts:94-136](file://src/lib/kh-rag-qdrant.ts#L94-L136)

### Outbox sin consumir

**Síntomas:**

- Eventos acumulados sin entrega.
- Reintentos infinitos o eventos marcados como `review_required`.
- Webhooks recibidos pero concesiones no actualizadas.

**Causas probables:**

- Consumidor del outbox detenido.
- `FORMACION_RESERVAS_HMAC_SECRET` inconsistente.
- Respuesta clasificada como `review_required` por 400, 404, 409, 422 o `reviewRequired`.
- Límite de intentos automáticos alcanzado.

**Pasos:**

1. Verifica que el consumidor use `computeFormacionOutboxEventId` y `classifyOutboxDeliveryResponse`.
2. Confirma que `FORMACION_RESERVAS_HMAC_SECRET` sea idéntico en emisor y receptor.
3. Revisa si el evento superó `OUTBOX_MAX_AUTOMATIC_ATTEMPTS`.
4. Para `retryable`, reinicia el consumidor.
5. Para `review_required`, investiga el error original antes de reintentar.

**Fuentes de sección**
- [src/lib/kh-outbox-core.mjs:3-50](file://src/lib/kh-outbox-core.mjs#L3-L50)
- [src/lib/kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)
- [src/lib/reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)

### Eventos duplicados

**Síntomas:**

- Múltiples correos de bienvenida.
- Varias concesiones o matrículas creadas para el mismo pago.
- Webhooks repetidos de `app_reservas`.

**Mecanismos existentes:**

- `computeFormacionOutboxEventId` produce un ID canónico estable.
- `reservas-grant-handler.ts` respeta `duplicate`, `ignoredOutOfOrder` y `reviewRequired`.
- El correo de bienvenida solo se envía cuando no es duplicado ni ignorado por orden fuera de secuencia.

**Pasos:**

1. Compara `eventId` y `reference`.
2. Verifica flags devueltos por `concesiones-acceso/procesar-evento`.
3. No reintentes ciegamente eventos clasificados como `review_required`.
4. Si hay duplicación por reenvío, confía en la idempotencia del ID canónico y en la lógica de Strapi.

**Fuentes de sección**
- [src/lib/kh-outbox-core.mjs:7-21](file://src/lib/kh-outbox-core.mjs#L7-L21)
- [src/lib/reservas-grant-handler.ts:58-84](file://src/lib/reservas-grant-handler.ts#L58-L84)

### Diferencias entre staging y producción

**Variables más sensibles:**

| Variable | Uso | Riesgo de cruzar entornos |
|---|---|---|
| `QDRANT_URL` | Dirección de Qdrant | Escribir en staging desde producción o viceversa. |
| `QDRANT_COLLECTION` | Nombre de colección | Mezclar índices entre entornos. |
| `QDRANT_API_KEY` | Autenticación Qdrant | Acceso no autorizado o colección incorrecta. |
| `RESERVAS_API_URL` | Destino de sincronización | Actualizar recursos de otro entorno. |
| `RESERVAS_PUBLIC_URL` | URLs públicas de reservas | Links incorrectos en correos o metadatos. |
| `RESERVAS_SYNC_TOKEN` | Autorización de sincronización | Ejecutar operaciones administrativas en el entorno equivocado. |
| `FORMACION_RESERVAS_HMAC_SECRET` | Firma de webhooks | Rechazo de eventos válidos o aceptación de eventos falsos. |
| `STRAPI_URL` y `STRAPI_TOKEN` | Origen de recursos | Leer o escribir en la base equivocada. |

**Reglas operativas:**

- Nunca copies secretos entre entornos sin verificar destino.
- Antes de ejecutar `allPublished: true`, confirma `QDRANT_COLLECTION`.
- Antes de ejecutar `sync-reservas.ts`, confirma `RESERVAS_API_URL` y `RESERVAS_SYNC_TOKEN`.
- Antes de probar webhooks, confirma `FORMACION_RESERVAS_HMAC_SECRET`.
- Usa `sync-reservas.ts` con `x-sync-token` en scripts automatizados y la sesión de administrador en paneles operativos.

**Fuentes de sección**
- [src/lib/kh-rag-qdrant.ts:8-13](file://src/lib/kh-rag-qdrant.ts#L8-L13)
- [src/lib/reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [src/pages/api/operacion/sync-reservas.ts:18-27](file://src/pages/api/operacion/sync-reservas.ts#L18-L27)
- [src/lib/reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)
- [src/lib/strapi.ts:1-3](file://src/lib/strapi.ts#L1-L3)

## Conclusión

Las herramientas descritas separan claramente tres responsabilidades:

- Indexación determinista de conocimiento en Qdrant.
- Reconciliación declarativa entre Strapi y `app_reservas`.
- Idempotencia, reintento y clasificación de eventos de concesión.

Su valor operativo depende de cuatro prácticas:

1. Validar siempre la sesión o el token antes de ejecutar operaciones destructivas o costosas.
2. Confirmar la colección y el entorno antes de indexar o sincronizar.
3. Interpretar `ok`, `totalUpserted`, `synced`, `skipped`, `errors` y los flags de idempotencia antes de asumir éxito.
4. Tratar `review_required` como señal de intervención humana, no como fallo temporal.

Cuando estas condiciones se cumplen, un operador puede reconstruir índices, limpiar espacios, reintentar eventos pendientes y verificar consistencia con trazabilidad clara entre Strapi, Qdrant y `app_reservas`.

[Esta sección resume hallazgos sin analizar archivos específicos.]

## Apéndices

### Resumen rápido de comandos conceptuales

| Acción | Punto de entrada | Salida clave |
|---|---|---|
| Indexar un recurso | `POST qdrant/indexar.ts` con `recursoDocumentId` o `recursoSlug` | `indexedResources`, `totalUpserted`, `results` |
| Indexar todos los publicados | `POST qdrant/indexar.ts` con `allPublished: true` | Resultados agregados por recurso |
| Limpiar espacio | Operación externa en Qdrant + reconstrucción | Colección limpia y reconstruida |
| Sincronizar reservas | `POST sync-reservas.ts` con cookie admin o `x-sync-token` | `synced`, `skipped`, `errors` |
| Reintentar eventos | Consumidor del outbox | Reintentos escalonados o revisión manual |
| Verificar consistencia | Comparar Strapi, Qdrant y `sync-reservas.ts` | Coherencia entre slugs, estados y conteos |

[Esta tabla es orientativa y no reproduce valores secretos ni comandos exactos de despliegue.]