# Estructura MVC interna de Strapi: content-types, controllers, routes, services y lifecycles

<cite>
**Archivos Referenciados en Este Documento**
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [leccion.ts (controller)](file://strapi/src/api/leccion/controllers/leccion.ts)
- [leccion.ts (route)](file://strapi/src/api/leccion/routes/leccion.ts)
- [leccion.ts (service)](file://strapi/src/api/leccion/services/leccion.ts)
- [lifecycles.ts (leccion)](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts)
- [campo-10-pasos.json](file://strapi/src/components/leccion/campo-10-pasos.json)
- [checklist.json](file://strapi/src/components/leccion/checklist.json)
- [quiz.json](file://strapi/src/components/leccion/quiz.json)
- [recurso-descargable.json](file://strapi/src/components/leccion/recurso-descargable.json)
- [referencia-externa.json](file://strapi/src/components/leccion/referencia-externa.json)
- [texto-enriquecido.json](file://strapi/src/components/leccion/texto-enriquecido.json)
- [video-externo.json](file://strapi/src/components/leccion/video-externo.json)
- [kh-lifecycles.ts](file://strapi/src/utils/kh-lifecycles.ts)
- [cache-invalidate.ts](file://strapi/src/utils/cache-invalidate.ts)
- [activo-conocimiento/lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [concesion-acceso/lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [estudiante/lifecycles.ts](file://strapi/src/api/estudiante/content-types/estudiante/lifecycles.ts)
- [edicion-cohorte/lifecycles.ts](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/lifecycles.ts)
- [marca-origen/lifecycles.ts](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts)
- [modulo/lifecycles.ts](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts)
- [oferta-comercial/lifecycles.ts](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts)
- [programa/lifecycles.ts](file://strapi/src/api/programa/content-types/programa/lifecycles.ts)
- [recurso-conocimiento/lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [relacion-recurso/lifecycles.ts](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts)
- [version-recurso/lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
</cite>

## Tabla de Contenidos
1. [Introducción](#introduccion)
2. [Estructura del Proyecto](#estructura-del-proyecto)
3. [Componentes Principales](#componentes-principales)
4. [Vista General de la Arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis Detallado por Componente](#analisis-detallado-por-componente)
6. [Análisis de Dependencias](#analisis-de-dependencias)
7. [Consideraciones de Rendimiento](#consideraciones-de-rendimiento)
8. [Guía de Solución de Problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento explica la estructura MVC interna de Strapi dentro de `strapi/src/api/<feature>`, detallando cómo cada feature agrupa `content-types/<nombre>/schema.json`, `controllers/<nombre>.ts`, `routes/<nombre>.ts`, `services/<nombre>.ts` y opcionalmente `lifecycles.ts`. Además, describe los componentes reutilizables definidos como JSON bajo `strapi/src/components/leccion/`, incluyendo `campo-10-pasos`, `checklist`, `quiz`, `recurso-descargable`, `referencia-externa`, `texto-enriquecido` y `video-externo`. Finalmente, documenta cómo `kh-lifecycles.ts` y `cache-invalidate.ts` apoyan la integración con el dominio compartido en `src/lib`, e incluye un ejemplo paso a paso para crear un nuevo content-type siguiendo la convención existente, junto con advertencias sobre no romper la capa de dominio compartida.

El sistema se compone de dos entornos separados: un BFF Astro 7 en SSR que sirve el portal y un Strapi 5 sobre PostgreSQL. No deben describirse como una sola aplicación. Node >= 26 es un requisito declarado en `package.json`. Los cores de dominio en `src/lib` son módulos ESM `.mjs` con sus declaraciones `.d.mts`; no existe un build de TypeScript sobre ellos. La autenticación tiene dos planos independientes: sesión de operador y acceso de estudiante. Las integraciones entre servicios se firman con HMAC sobre un canonical request. Los archivos privados viven en `strapi/private-files/` y solo se exponen mediante endpoints del BFF con ACL; no existen URLs públicas directas a ese contenido.

## Estructura del Proyecto

La organización sigue una convención clara por feature:

- `strapi/src/api/<feature>/content-types/<nombre>/schema.json`: define el modelo de datos.
- `strapi/src/api/<feature>/controllers/<nombre>.ts`: recibe peticiones HTTP.
- `strapi/src/api/<feature>/routes/<nombre>.ts`: mapea URL al controller.
- `strapi/src/api/<feature>/services/<nombre>.ts`: implementa lógica de negocio.
- `strapi/src/api/<feature>/content-types/<nombre>/lifecycles.ts`: ejecuta hooks antes o después de operaciones CRUD.
- `strapi/src/components/leccion/*.json`: componentes reutilizables de lección.
- `strapi/src/utils/kh-lifecycles.ts` y `strapi/src/utils/cache-invalidate.ts`: utilidades compartidas.

```mermaid
graph TB
subgraph "Strapi API"
Feature["Feature<br/>strapi/src/api/<feature>"]
Schema["schema.json<br/>Modelo de datos"]
Controller["controller.ts<br/>Recibe peticiones HTTP"]
Route["route.ts<br/>Mapea URL al controller"]
Service["service.ts<br/>Lógica de negocio"]
Lifecycle["lifecycles.ts<br/>Hooks CRUD"]
end
subgraph "Componentes Reutilizables"
Comp1["texto-enriquecido.json"]
Comp2["video-externo.json"]
Comp3["recurso-descargable.json"]
Comp4["checklist.json"]
Comp5["quiz.json"]
Comp6["campo-10-pasos.json"]
Comp7["referencia-externa.json"]
end
subgraph "Utilidades"
KhLifecycles["kh-lifecycles.ts"]
CacheInvalidate["cache-invalidate.ts"]
end
Feature --> Schema
Feature --> Controller
Feature --> Route
Feature --> Service
Feature --> Lifecycle
Schema --> Comp1
Schema --> Comp2
Schema --> Comp3
Schema --> Comp4
Schema --> Comp5
Schema --> Comp6
Schema --> Comp7
Lifecycle --> KhLifecycles
Lifecycle --> CacheInvalidate
```

**Diagram sources**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [leccion.ts (controller):1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts (route):1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts (service):1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)
- [lifecycles.ts (leccion):1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

**Section sources**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [leccion.ts (controller):1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts (route):1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts (service):1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)
- [lifecycles.ts (leccion):1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)

## Componentes Principales

Cada feature de Strapi sigue una estructura MVC clara:

- **Schema (`schema.json`)**: Define el modelo de datos, atributos, relaciones y opciones como `draftAndPublish`. Por ejemplo, `leccion` define campos como `titulo`, `slug`, `orden`, `nivel_acceso`, `bloques` (dynamiczone), y relaciones con `modulo`.
- **Controller (`controller.ts`)**: Recibe peticiones HTTP y delega en el service. En muchos casos, se usa `factories.createCoreController('api::leccion.leccion')` para heredar comportamiento estándar.
- **Route (`route.ts`)**: Mapea URLs a los métodos del controller usando `factories.createCoreRouter('api::leccion.leccion')`.
- **Service (`service.ts`)**: Implementa lógica de negocio específica. Si no hay lógica personalizada, se usa `factories.createCoreService('api::leccion.leccion')`.
- **Lifecycle (`lifecycles.ts`)**: Ejecuta hooks antes/después de operaciones CRUD. Por ejemplo, `afterCreate`, `afterUpdate`, `afterDelete` pueden notificar invalidación de caché.

Los componentes reutilizables bajo `strapi/src/components/leccion/` son plantillas JSON que definen estructuras de datos específicas para bloques de lecciones:

- `texto-enriquecido.json`: campo `contenido` de tipo `richtext`.
- `video-externo.json`: campos `proveedor`, `video_id`, `duracion_seg`, `transcripcion`.
- `recurso-descargable.json`: campos `archivo`, `ruta_privada`, `activo_key`, `tipo_archivo`, `requiere_matricula`.
- `checklist.json`: campos `titulo`, `items_json`.
- `quiz.json`: campos `titulo`, `puntaje_minimo`, `preguntas_json`.
- `campo-10-pasos.json`: campos pedagógicos estructurados con enumeraciones y JSON.
- `referencia-externa.json`: campos `fuente`, `url`, `resumen`.

**Section sources**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [leccion.ts (controller):1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts (route):1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts (service):1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)

## Vista General de la Arquitectura

La arquitectura MVC de Strapi en este proyecto sigue un flujo claro donde las rutas enrutan a controladores, que a su vez usan servicios para lógica de negocio, todo respaldado por esquemas de datos y lifecycle hooks para validaciones y efectos secundarios.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Ruta as "route.ts"
participant Controlador as "controller.ts"
participant Servicio as "service.ts"
participant BaseDatos as "Base de Datos"
participant CicloVida as "lifecycles.ts"
Cliente->>Ruta : Petición HTTP
Ruta->>Controlador : Delegar acción
Controlador->>Servicio : Llamar método de negocio
Servicio->>BaseDatos : Operación CRUD
BaseDatos-->>Servicio : Resultado
Servicio-->>Controlador : Datos procesados
Controlador-->>Cliente : Respuesta HTTP
CicloVida->>BaseDatos : Hook afterCreate/afterUpdate/afterDelete
CicloVida->>Cache : Notificar invalidación
```

**Diagram sources**
- [leccion.ts (route):1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts (controller):1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts (service):1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)
- [lifecycles.ts (leccion):1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

## Análisis Detallado por Componente

### Content-Type: Lección

El content-type `leccion` define una unidad de aprendizaje modular con una dynamic zone de bloques. Su schema incluye campos como `titulo`, `slug`, `orden`, `duracion_minutos`, `nivel_acceso`, `es_preview_gratis`, `external_lesson_key`, relación con `modulo`, y `bloques` como dynamiczone que referencia los componentes reutilizables.

```mermaid
classDiagram
class Leccion {
+string titulo
+string slug
+integer orden
+integer duracion_minutos
+enumeration nivel_acceso
+boolean es_preview_gratis
+string external_lesson_key
+relation modulo
+dynamiczone bloques
}
class ComponentesLeccion {
+texto_enriquecido
+video_externo
+recurso_descargable
+checklist
+quiz
+campo_10_pasos
+referencia_externa
}
Leccion --> ComponentesLeccion : "contiene dynamiczone"
```

**Diagram sources**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)

**Section sources**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

### Controllers, Routes y Services

Los archivos de controller, route y service para `leccion` son wrappers mínimos que delegan en las factories de Strapi:

- `controllers/leccion.ts`: exporta `factories.createCoreController('api::leccion.leccion')`.
- `routes/leccion.ts`: exporta `factories.createCoreRouter('api::leccion.leccion')`.
- `services/leccion.ts`: exporta `factories.createCoreService('api::leccion.leccion')`.

Esto permite heredar comportamiento estándar de CRUD mientras se mantiene la extensibilidad.

**Section sources**
- [leccion.ts (controller):1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts (route):1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts (service):1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)

### Lifecycles y Validaciones

Los lifecycles implementan validaciones y efectos secundarios. Para `leccion`, los hooks `afterCreate`, `afterUpdate`, `afterDelete` notifican invalidación de caché. Otros lifecycles implementan validaciones más complejas:

- `activo-conocimiento/lifecycles.ts`: valida `ruta_privada` y `url_externa`.
- `concesion-acceso/lifecycles.ts`: valida `origin_dedup_key`, `subject_key`, `version_inicial`, `version_scope`, `expira_at`, y estado de concesión.
- `estudiante/lifecycles.ts`: genera `subject_key` si no existe.
- `oferta-comercial/lifecycles.ts`: valida `disponibilidad_comercial` y `version_scope`.
- `recurso-conocimiento/lifecycles.ts`: aplica `validatePedagogicalPayload`.
- `relacion-recurso/lifecycles.ts`: enforce invariants de DAG y duplicados.
- `version-recurso/lifecycles.ts`: valida semver y vigencia única.

```mermaid
flowchart TD
Inicio([Inicio del Hook]) --> ValidarData["Validar datos de entrada"]
ValidarData --> EsValido{"¿Datos válidos?"}
EsValido --> |No| LanzarError["Lanzar ValidationError"]
EsValido --> |Yes| AplicarReglas["Aplicar reglas de negocio"]
AplicarReglas --> Guardar["Guardar en base de datos"]
Guardar --> NotificarCache["Notificar invalidación de caché"]
NotificarCache --> Fin([Fin del Hook])
LanzarError --> Fin
```

**Diagram sources**
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [concesion-acceso/lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)
- [relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [version-recurso/lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

**Section sources**
- [lifecycles.ts (leccion):1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [concesion-acceso/lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)
- [estudiante/lifecycles.ts:1-23](file://strapi/src/api/estudiante/content-types/estudiante/lifecycles.ts#L1-L23)
- [oferta-comercial/lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [recurso-conocimiento/lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [version-recurso/lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

### Componentes Reutilizables de Lección

Los componentes JSON bajo `strapi/src/components/leccion/` definen estructuras reutilizables para bloques de lecciones:

- **texto-enriquecido**: campo `contenido` de tipo `richtext` para contenido textual o markdown.
- **video-externo**: campos `proveedor` (bunny, cloudflare_stream, youtube, vimeo), `video_id`, `duracion_seg`, `transcripcion`.
- **recurso-descargable**: campos `archivo` (media), `ruta_privada`, `activo_key`, `tipo_archivo` (pdf, dxf, plantilla, guia, zip, otro), `requiere_matricula`.
- **checklist**: campos `titulo`, `items_json` para listas verificables interactivas.
- **quiz**: campos `titulo`, `puntaje_minimo` (default 70), `preguntas_json` para evaluaciones cortas.
- **campo-10-pasos**: campos pedagógicos estructurados con enumeraciones específicas para Escuela IwaGranja.
- **referencia-externa**: campos `fuente` (jardin_digital, bitacora_iwage, etc.), `url`, `resumen` para enlaces vivos.

Estos componentes se referencian en el schema de `leccion` a través de la dynamiczone `bloques`.

**Section sources**
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)
- [schema.json:57-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L57-L68)

### Integración con Dominio Compartido

Las utilidades `kh-lifecycles.ts` y `cache-invalidate.ts` apoyan la integración con el dominio compartido en `src/lib`:

- **kh-lifecycles.ts**: proporciona funciones de validación como `throwValidation`, `extractRelationDocumentId`, `validatePedagogicalPayload`, `validatePrivateAssetRoute`, y constantes como `ALLOWED_MOMENTOS_NECESIDAD`, `ALLOWED_CONTEXTOS_USO`, `DAG_RELATION_TYPES`, `SEMVER_REGEX`.
- **cache-invalidate.ts**: proporciona `notificarInvalidacionCache(origen)` que envía una petición POST a `FORMACION_CACHE_URL` con autorización Bearer desde `FORMACION_CACHE_SECRET`.

Estas utilidades son consumidas por los lifecycles de varios content-types para implementar validaciones consistentes y notificaciones de invalidación de caché.

**Section sources**
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [recurso-conocimiento/lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [lifecycles.ts (leccion):1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)

## Análisis de Dependencias

Las dependencias entre componentes muestran un patrón claro de acoplamiento controlado:

- Los lifecycles dependen de `kh-lifecycles.ts` para validaciones y `cache-invalidate.ts` para notificaciones.
- El schema de `leccion` depende de los componentes JSON bajo `strapi/src/components/leccion/`.
- Los controllers, routes y services son wrappers mínimos que dependen de las factories de Strapi.

```mermaid
graph TB
subgraph "Dependencias de Lifecycles"
LC_Activo["activo-conocimiento/lifecycles.ts"]
LC_Concesion["concesion-acceso/lifecycles.ts"]
LC_Estudiante["estudiante/lifecycles.ts"]
LC_Oferta["oferta-comercial/lifecycles.ts"]
LC_Recurso["recurso-conocimiento/lifecycles.ts"]
LC_Relacion["relacion-recurso/lifecycles.ts"]
LC_Version["version-recurso/lifecycles.ts"]
end
subgraph "Utilidades Compartidas"
KH_Lifecycles["kh-lifecycles.ts"]
Cache_Invalidate["cache-invalidate.ts"]
end
LC_Activo --> KH_Lifecycles
LC_Concesion --> KH_Lifecycles
LC_Estudiante -.->|no depende| KH_Lifecycles
LC_Oferta --> KH_Lifecycles
LC_Recurso --> KH_Lifecycles
LC_Relacion --> KH_Lifecycles
LC_Version --> KH_Lifecycles
LC_Activo -.->|no depende| Cache_Invalidate
LC_Concesion -.->|no depende| Cache_Invalidate
LC_Estudiante -.->|no depende| Cache_Invalidate
LC_Oferta -.->|no depende| Cache_Invalidate
LC_Recurso -.->|no depende| Cache_Invalidate
LC_Relacion -.->|no depende| Cache_Invalidate
LC_Version -.->|no depende| Cache_Invalidate
```

**Diagram sources**
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [concesion-acceso/lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)
- [estudiante/lifecycles.ts:1-23](file://strapi/src/api/estudiante/content-types/estudiante/lifecycles.ts#L1-L23)
- [oferta-comercial/lifecycles.ts:1-39](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/lifecycles.ts#L1-L39)
- [recurso-conocimiento/lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)
- [relacion-recurso/lifecycles.ts:1-104](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L1-L104)
- [version-recurso/lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

**Section sources**
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

## Consideraciones de Rendimiento

- Los lifecycles de invalidación de caché usan `AbortSignal.timeout(3000)` para evitar bloquear operaciones editoriales si `formacion_app` está reiniciando.
- Las validaciones en lifecycles evitan consultas innecesarias a la base de datos cuando los datos son inválidos.
- El uso de `factories.createCoreController` y `factories.createCoreService` aprovecha la optimización interna de Strapi.
- Los componentes JSON están diseñados para ser ligeros y reutilizables, minimizando la sobrecarga de serialización.

[No sources needed since this section provides general guidance]

## Guía de Solución de Problemas

Errores comunes y soluciones:

- **ValidationError en lifecycles**: Verifica que los datos cumplan con las validaciones definidas en `kh-lifecycles.ts`. Por ejemplo, `ruta_privada` no debe contener path traversal ni rutas absolutas.
- **Problemas de caché**: Asegúrate de que `FORMACION_CACHE_URL` y `FORMACION_CACHE_SECRET` estén configurados correctamente. La función `notificarInvalidacionCache` es best-effort y no bloquea operaciones.
- **Relaciones duplicadas**: Los lifecycles de `relacion-recurso` y `version-recurso` detectan duplicados y lanzan errores específicos.
- **Ciclos en DAG**: Los lifecycles detectan ciclos en relaciones DAG y previenen inconsistencias.

**Section sources**
- [kh-lifecycles.ts:17-138](file://strapi/src/utils/kh-lifecycles.ts#L17-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [relacion-recurso/lifecycles.ts:40-93](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/lifecycles.ts#L40-L93)
- [version-recurso/lifecycles.ts:21-73](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L21-L73)

## Conclusión

La estructura MVC interna de Strapi en este proyecto sigue convenciones claras y bien definidas. Cada feature agrupa schema, controller, route, service y lifecycle de manera coherente. Los componentes reutilizables bajo `strapi/src/components/leccion/` proporcionan plantillas JSON flexibles para construir lecciones modulares. Las utilidades `kh-lifecycles.ts` y `cache-invalidate.ts` centralizan la lógica de validación y notificación, promoviendo consistencia y mantenibilidad. Al seguir estas convenciones, se garantiza la integridad del dominio compartido y la escalabilidad del sistema.

[No sources needed since this section summarizes without analyzing specific files]

## Apéndices

### Ejemplo: Creación de un Nuevo Content-Type

Para crear un nuevo content-type siguiendo la convención existente:

1. **Crear directorios**: `strapi/src/api/<nueva-feature>/content-types/<nombre>/`, `controllers/`, `routes/`, `services/`.
2. **Definir schema**: Crear `content-types/<nombre>/schema.json` con atributos, relaciones y opciones.
3. **Crear controller**: `controllers/<nombre>.ts` con `factories.createCoreController('api::<nueva-feature>.<nombre>')`.
4. **Crear route**: `routes/<nombre>.ts` con `factories.createCoreRouter('api::<nueva-feature>.<nombre>')`.
5. **Crear service**: `services/<nombre>.ts` con `factories.createCoreService('api::<nueva-feature>.<nombre>')`.
6. **Opcional - Lifecycle**: `content-types/<nombre>/lifecycles.ts` para hooks y validaciones.
7. **Integrar con componentes**: Si usa componentes reutilizables, referenciarlos en el schema.
8. **Configurar dominios compartidos**: Usar `kh-lifecycles.ts` y `cache-invalidate.ts` para validaciones y notificaciones.

### Advertencias Importantes

- **No romper la capa de dominio compartida**: Las utilidades en `strapi/src/utils/` y los cores en `src/lib/` son críticos para la integridad del sistema. Modificarlos sin cuidado puede romper la integración entre servicios y la seguridad.
- **Autenticación separada**: Mantener separados los planos de autenticación de operador y estudiante.
- **Archivos privados**: Nunca exponer directamente archivos de `strapi/private-files/`; usar siempre endpoints del BFF con ACL.
- **HMAC y seguridad**: Las integraciones entre servicios deben firmar con HMAC sobre canonical requests.

**Section sources**
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)
- [cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)