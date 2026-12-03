# Content type modulo: agrupación ordenada dentro de un programa

<cite>
**Archivos referenciados en este documento**
- [schema.json del content-type modulo](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [lifecycles.ts del content-type modulo](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts)
- [modulo.ts (controlador Strapi)](file://strapi/src/api/modulo/controllers/modulo.ts)
- [modulo.ts (servicio Strapi)](file://strapi/src/api/modulo/services/modulo.ts)
- [modulo.ts (rutas Strapi)](file://strapi/src/api/modulo/routes/modulo.ts)
- [modulos.ts (endpoint de operación)](file://src/pages/api/operacion/cursos/modulos.ts)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [schema.json del content-type programa](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json del content-type leccion](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json del content-type progreso-leccion](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con modulo](#estructura-del-proyecto-relacionada-con-modulo)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del content-type modulo](#análisis-detallado-del-content-type-modulo)
6. [Operaciones CRUD y endpoint de operación](#operaciones-crud-y-endpoint-de-operación)
7. [Relaciones con programa, leccion y progreso-leccion](#relaciones-con-programa-leccion-y-progreso-leccion)
8. [Carga desde el loader de catálogo](#carga-desde-el-loader-de-catalogo)
9. [Diagramas de flujo y grafo pedagógico](#diagramas-de-flujo-y-grafo-pedagógico)
10. [Tabla de campos, cardinalidad y reglas de negocio](#tabla-de-campos-cardinalidad-y-reglas-de-negocio)
11. [Ejemplos de payloads y mensajes esperados](#ejemplos-de-payloads-y-mensajes-esperados)
12. [Restricciones al eliminar un módulo con lecciones asociadas](#restricciones-al-eliminar-un-módulo-con-lecciones-asociadas)
13. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
14. [Guía de solución de problemas](#guía-de-solución-de-problemas)
15. [Conclusiones](#conclusiones)

## Introducción

El content-type `modulo` representa una agrupación temática dentro de un `programa`. Su propósito principal es organizar las lecciones en un orden pedagógico reutilizable por ediciones, sin que cada edición tenga que volver a definir la estructura completa del contenido.

Un `modulo` pertenece a un solo `programa`, pero puede contener varias `lecciones`. El campo `orden` define la posición del módulo dentro del programa, lo que permite reordenar módulos desde el panel de operación sin romper la secuencia pedagógica.

Este documento explica:

- La definición del content-type `modulo`.
- Las relaciones con `programa` y `leccion`.
- Cómo se exponen las operaciones CRUD desde Strapi.
- Cómo el endpoint `src/pages/api/operacion/cursos/modulos.ts` valida, reordena, vincula y elimina módulos.
- Cómo interactúa con `programa`, `leccion`, `progreso-leccion` y el loader de catálogo.
- Reglas de ordenamiento único por programa.
- Restricciones al eliminar un módulo con lecciones asociadas.
- Mensajes de error esperados.

## Estructura del proyecto relacionada con modulo

El content-type vive en Strapi, mientras que la lógica de validación y reordenamiento vive en el BFF Astro. Esta separación cumple con el diseño del proyecto, donde Strapi gestiona datos y el BFF expone endpoints operativos firmados o protegidos por sesión de administrador.

```mermaid
graph TB
PanelOperacion["Panel de operación"] --> EndpointModulos["Endpoint operacion/cursos/modulos.ts"]
EndpointModulos --> CoreStudio["cursos-studio-core.mjs"]
EndpointModulos --> StrapiAPI["Strapi API modulos"]
StrapiAPI --> SchemaModulo["Content-type modulo schema.json"]
SchemaModulo --> Programa["Content-type programa"]
SchemaModulo --> Leccion["Content-type leccion"]
Leccion --> ProgresoLeccion["Content-type progreso-leccion"]
```

**Fuentes del diagrama**
- [modulos.ts (endpoint de operación):1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)
- [schema.json del content-type modulo:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json del content-type programa:114-119](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L119)
- [schema.json del content-type leccion:51-56](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L56)
- [schema.json del content-type progreso-leccion:20-24](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L20-L24)

**Fuentes de sección**
- [modulos.ts (endpoint de operación):1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [schema.json del content-type modulo:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)

## Componentes principales

El content-type `modulo` está compuesto por cuatro capas típicas de Strapi:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Esquema | [schema.json del content-type modulo](file://strapi/src/api/modulo/content-types/modulo/schema.json) | Define atributos, tipos, relaciones y opciones de publicación. |
| Ciclo de vida | [lifecycles.ts del content-type modulo](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts) | Notifica invalidación de caché tras crear, actualizar o eliminar. |
| Controlador | [modulo.ts (controlador Strapi)](file://strapi/src/api/modulo/controllers/modulo.ts) | Usa el controlador núcleo de Strapi para rutas estándar. |
| Servicio | [modulo.ts (servicio Strapi)](file://strapi/src/api/modulo/services/modulo.ts) | Usa el servicio núcleo de Strapi para operaciones de datos. |
| Rutas | [modulo.ts (rutas Strapi)](file://strapi/src/api/modulo/routes/modulo.ts) | Expone rutas CRUD estándar bajo `modulos`. |

La capa más importante para este content-type no es el controlador ni el servicio, sino el esquema y el endpoint operativo. El esquema declara la relación con `programa` y `leccion`, mientras que el endpoint de operación aplica reglas de negocio como cálculo de orden y validación estricta.

**Fuentes de sección**
- [schema.json del content-type modulo:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [lifecycles.ts del content-type modulo:1-8](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts#L1-L8)
- [modulo.ts (controlador Strapi):1-4](file://strapi/src/api/modulo/controllers/modulo.ts#L1-L4)
- [modulo.ts (servicio Strapi):1-4](file://strapi/src/api/modulo/services/modulo.ts#L1-L4)
- [modulo.ts (rutas Strapi):1-4](file://strapi/src/api/modulo/routes/modulo.ts#L1-L4)

## Vista general de la arquitectura

La arquitectura tiene dos planos claramente separados:

1. **Plano Strapi**: almacena `modulo`, `programa`, `leccion` y `progreso-leccion`.
2. **Plano BFF Astro**: expone `POST /api/operacion/cursos/modulos` para acciones específicas del panel de operación.

```mermaid
sequenceDiagram
participant UI as "Panel de operación"
participant BFF as "API operacion/cursos/modulos.ts"
participant Core as "cursos-studio-core.mjs"
participant Strapi as "Strapi modulos"
participant DB as "Base de datos PostgreSQL"
UI->>BFF : POST con action create, update, reorder o delete
BFF->>BFF : Validar sesión de administrador
alt create
BFF->>Core : validateAndBuildModuloPayload()
Core-->>BFF : Payload validado o error
BFF->>Strapi : Crear módulo publicado
else update
BFF->>Core : validateAndBuildModuloPayload(isUpdate = true)
Core-->>BFF : Payload validado o error
BFF->>Strapi : Actualizar módulo publicado
else reorder
BFF->>Strapi : Leer módulos del programa
BFF->>Core : computeReorderSwap()
Core-->>BFF : Lista de actualizaciones de orden
BFF->>Strapi : Actualizar orden de módulos afectados
else delete
BFF->>Strapi : Eliminar módulo
end
Strapi->>DB : Persistir cambios
DB-->>Strapi : Confirmación
Strapi-->>BFF : Resultado
BFF-->>UI : Respuesta JSON con ok, acción y datos
```

**Fuentes del diagrama**
- [modulos.ts (endpoint de operación):13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)

## Análisis detallado del content-type modulo

### Definición del content-type

El content-type `modulo` es una colección con publicación diferida activada. Esto significa que los módulos pueden existir como borradores antes de publicarse, pero el endpoint de operación siempre trabaja con estado `published` al crear o actualizar.

Los atributos definidos son:

| Atributo | Tipo | Obligatorio | Valor por defecto | Observación |
|---|---|---|---|---|
| `titulo` | string | Sí | Ninguno | Campo visible y necesario para identificar el módulo. |
| `descripcion` | text | No | Ninguno | Descripción opcional del módulo. |
| `orden` | integer | No | 1 | Debe ser mayor o igual a 1. |
| `programa` | relation manyToOne | No | Ninguno | Vincula el módulo a un `programa`. |
| `lecciones` | relation oneToMany | No | Ninguna | Relación inversa hacia `leccion.modulo`. |

**Fuentes de sección**
- [schema.json del content-type modulo:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)

### Ciclo de vida y caché

El archivo de ciclo de vida notifica invalidación de caché después de crear, actualizar o eliminar un módulo. Esto es relevante porque el loader de catálogo y otras capas pueden servir versiones cached de programas, módulos o lecciones.

**Fuentes de sección**
- [lifecycles.ts del content-type modulo:1-8](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts#L1-L8)

### Controlador, servicio y rutas

El controlador, el servicio y las rutas usan las fábricas de Strapi. Esto indica que no hay lógica personalizada en esas capas; la lógica real está en:

- El esquema de Strapi.
- El endpoint de operación del BFF.
- El core `cursos-studio-core.mjs`.

**Fuentes de sección**
- [modulo.ts (controlador Strapi):1-4](file://strapi/src/api/modulo/controllers/modulo.ts#L1-L4)
- [modulo.ts (servicio Strapi):1-4](file://strapi/src/api/modulo/services/modulo.ts#L1-L4)
- [modulo.ts (rutas Strapi):1-4](file://strapi/src/api/modulo/routes/modulo.ts#L1-L4)

## Operaciones CRUD y endpoint de operación

El endpoint `POST /api/operacion/cursos/modulos` centraliza las operaciones del panel de operación. No expone GET, PATCH ni DELETE directos para uso editorial; en su lugar, todas las acciones pasan por `action`.

### Acciones soportadas

| Acción | Campos requeridos | Comportamiento |
|---|---|---|
| `create` | `titulo`, `programaDocumentId`, opcionalmente `orden` | Valida payload, calcula orden si falta, crea módulo publicado. |
| `update` | `moduloDocumentId`, `titulo`, `descripcion`, `orden` | Valida payload y actualiza módulo publicado. |
| `reorder` | `programaDocumentId`, `moduloDocumentId`, `direction` | Reordena módulos del mismo programa usando `up` o `down`. |
| `delete` | `moduloDocumentId` | Elimina el módulo desde Strapi. |

### Flujo de creación

Al crear un módulo:

1. Se valida la sesión de administrador.
2. Se intenta parsear el cuerpo JSON.
3. Si no se envía `orden`, se busca el último módulo publicado del programa y se asigna `orden + 1`.
4. Se llama a `validateAndBuildModuloPayload`.
5. Si la validación falla, se devuelve `{ ok: false, error }`.
6. Si pasa, se crea el módulo con estado `published`.

### Flujo de reordenamiento

El reordenamiento sigue estos pasos:

1. Se valida `programaDocumentId`, `moduloDocumentId` y `direction`.
2. Se obtienen todos los módulos del programa con `status: draft` y orden ascendente.
3. Se llama a `computeReorderSwap`.
4. Se aplican todas las actualizaciones de orden en paralelo.
5. Se responde con la cantidad de módulos actualizados.

```mermaid
flowchart TD
Inicio(["Entrada POST"]) --> Auth{"Sesión válida?"}
Auth --> |No| ErrorAuth["401 Unauthorized"]
Auth --> |Sí| Parse{"JSON válido?"}
Parse --> |No| ErrorJSON["400 JSON inválido."]
Parse --> |Sí| Action{"¿Qué acción?"}
Action --> |create| CreateFlow["Validar payload<br/>Calcular orden si falta<br/>Crear published"]
Action --> |update| UpdateFlow["Validar payload<br/>Actualizar published"]
Action --> |reorder| ReorderFlow["Leer módulos del programa<br/>ComputeReorderSwap<br/>Actualizar orden en lote"]
Action --> |delete| DeleteFlow["Eliminar módulo"]
Action --> |otra| ErrorAction["400 Acción no soportada en módulos."]
CreateFlow --> RespuestaOK["{ ok: true, action, data }"]
UpdateFlow --> RespuestaOK
ReorderFlow --> RespuestaOK
DeleteFlow --> RespuestaOK
ErrorAuth --> Fin(["Fin"])
ErrorJSON --> Fin
ErrorAction --> Fin
RespuestaOK --> Fin
```

**Fuentes del diagrama**
- [modulos.ts (endpoint de operación):13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)

**Fuentes de sección**
- [modulos.ts (endpoint de operación):13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)

## Relaciones con programa, leccion y progreso-leccion

### Relación con programa

`modulo.programa` es una relación `manyToOne` hacia `api::programa.programa`. El campo inverso `programa.modulos` es `oneToMany`. Esto implica que:

- Un módulo pertenece a un solo programa.
- Un programa puede tener muchos módulos.
- El orden pedagógico se resuelve por programa, no globalmente.

**Fuentes de sección**
- [schema.json del content-type modulo:26-31](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L31)
- [schema.json del content-type programa:114-119](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L119)

### Relación con leccion

`modulo.lecciones` es una relación `oneToMany` hacia `api::leccion.leccion`, definida mediante `mappedBy: 'modulo'`. En `leccion`, el campo `modulo` es `manyToOne` hacia `modulo`.

Esto establece la dirección pedagógica:

```
programa → uno o varios módulos → uno o varios lecciones
```

**Fuentes de sección**
- [schema.json del content-type modulo:32-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L32-L37)
- [schema.json del content-type leccion:51-56](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L56)

### Relación indirecta con progreso-leccion

`progreso-leccion` no referencia directamente a `modulo`. Referencia `matricula` y `leccion`. Por tanto, el progreso de aprendizaje se mide por lección, pero el contexto pedagógico proviene de la cadena:

```
progreso-leccion.leccion → modulo → programa
```

Esto significa que, para calcular progreso por módulo, el sistema debe resolver primero la lección y luego subir al módulo.

**Fuentes de sección**
- [schema.json del content-type progreso-leccion:14-24](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L14-L24)

## Carga desde el loader de catálogo

El loader de catálogo consume los datos publicados de `programa`, `modulo` y `leccion`. Aunque este documento no analiza el archivo del loader en detalle, el comportamiento esperado es:

- Los módulos cargados pertenecen a un programa.
- El orden de carga debe respetar `modulo.orden`.
- Las lecciones deben resolverse desde `modulo.lecciones`.
- Los cambios en `modulo` activan invalidación de caché mediante el lifecycle.

Si el loader no respeta `orden`, el orden pedagógico mostrado en el portal podría diferir del orden definido en Strapi.

[Esta sección describe comportamiento conceptual derivado del esquema y del lifecycle; no analiza un archivo específico del loader.]

## Diagramas de flujo y grafo pedagógico

### Grafo programa → módulo → lección

```mermaid
erDiagram
PROGRAMA {
string titulo
string slug
boolean requiere_pago
decimal precio_cop
}
MODULO {
string titulo
text descripcion
integer orden
}
LECCION {
string titulo
string slug
integer orden
integer duracion_minutos
enum nivel_acceso
}
PROGRESO_LECCION {
enum estado
json checklist_marcado_json
integer puntaje_quiz
integer tiempo_segundos
datetime completada_at
}
PROGRAMA ||--o{ MODULO : "contiene"
MODULO ||--o{ LECCION : "agrupa"
LECCION ||--o{ PROGRESO_LECCION : "registra avance"
```

**Fuentes del diagrama**
- [schema.json del content-type programa:13-137](file://strapi/src/api/programa/content-types/programa/schema.json#L13-L137)
- [schema.json del content-type modulo:13-38](file://strapi/src/api/modulo/content-types/modulo/schema.json#L13-L38)
- [schema.json del content-type leccion:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)
- [schema.json del content-type progreso-leccion:13-46](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L13-L46)

### Flujo de reordenamiento

```mermaid
flowchart TD
Start(["Reorder recibido"]) --> Validate["Validar programaDocumentId, moduloDocumentId y direction"]
Validate --> Valid{"Campos válidos?"}
Valid --> |No| ReturnError["Devolver error 400"]
Valid --> |Sí| Fetch["Obtener módulos del programa ordenados asc"]
Fetch --> Compute["computeReorderSwap(items, documentId, direction)"]
Compute --> HasUpdates{"¿Hay actualizaciones?"}
HasUpdates --> |No| ReturnUpdatedZero["Devolver updated = 0"]
HasUpdates --> |Sí| BatchUpdate["Actualizar orden en lote"]
BatchUpdate --> ReturnSuccess["Devolver updated > 0"]
ReturnError --> End(["Fin"])
ReturnUpdatedZero --> End
ReturnSuccess --> End
```

**Fuentes del diagrama**
- [modulos.ts (endpoint de operación):63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)
- [cursos-studio-core.mjs:330-354](file://src/lib/cursos-studio-core.mjs#L330-L354)

## Tabla de campos, cardinalidad y reglas de negocio

### Campos de modulo

| Campo | Tipo | Cardinalidad | Regla de negocio |
|---|---|---|---|
| `titulo` | string | Uno a uno | Obligatorio. Mínimo 2 caracteres según validación del endpoint. |
| `descripcion` | text | Uno a uno | Opcional. Se limpia como cadena opcional. |
| `orden` | integer | Uno a uno | Mínimo 1. Se redondea a entero finito. |
| `programa` | relation | ManyToOne | Obligatorio al crear vía endpoint. |
| `lecciones` | relation | OneToMany | Relación inversa a `leccion.modulo`. |

### Reglas de negocio relevantes

| Regla | Origen | Descripción |
|---|---|---|
| Título mínimo 2 caracteres | [cursos-studio-core.mjs:258-262](file://src/lib/cursos-studio-core.mjs#L258-L262) | `validateAndBuildModuloPayload` rechaza títulos menores a 2 caracteres. |
| Orden mínimo 1 | [schema.json del content-type modulo:21-25](file://strapi/src/api/modulo/content-types/modulo/schema.json#L21-L25) | Strapi aplica `min: 1`. |
| Orden calculado automáticamente | [modulos.ts (endpoint de operación):32-42](file://src/pages/api/operacion/cursos/modulos.ts#L32-L42) | Si no se envía `orden`, se toma el último módulo del programa y se suma 1. |
| Programa obligatorio al crear | [cursos-studio-core.mjs:273-279](file://src/lib/cursos-studio-core.mjs#L273-L279) | `programaDocumentId` es obligatorio cuando `isUpdate` es falso. |
| Estado published | [modulos.ts (endpoint de operación):46-59](file://src/pages/api/operacion/cursos/modulos.ts#L46-L59) | Crear y actualizar siempre usa `status: published`. |
| Invalidación de caché | [lifecycles.ts del content-type modulo:3-7](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts#L3-L7) | afterCreate, afterUpdate y afterDelete notifican invalidación. |

**Fuentes de sección**
- [schema.json del content-type modulo:13-38](file://strapi/src/api/modulo/content-types/modulo/schema.json#L13-L38)
- [cursos-studio-core.mjs:258-282](file://src/lib/cursos-studio-core.mjs#L258-L282)
- [modulos.ts (endpoint de operación):32-59](file://src/pages/api/operacion/cursos/modulos.ts#L32-L59)
- [lifecycles.ts del content-type modulo:3-7](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts#L3-L7)

## Ejemplos de payloads y mensajes esperados

A continuación se describen los payloads esperados sin reproducir código fuente.

### Crear un módulo

Campo clave: `action = "create"`.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `action` | Sí | Valor `"create"`. |
| `titulo` | Sí | Título del módulo. |
| `programaDocumentId` | Sí | Identificador del programa padre. |
| `descripcion` | No | Texto descriptivo. |
| `orden` | No | Si falta, se calcula como último orden del programa más uno. |

Mensajes esperados:

| Condición | Mensaje esperado |
|---|---|
| Título menor a 2 caracteres | `El título del módulo es obligatorio (mínimo 2 caracteres).` |
| Falta `programaDocumentId` en creación | `programaDocumentId es obligatorio para crear un módulo.` |
| JSON inválido | `JSON inválido.` |
| Acción no soportada | `Acción no soportada en módulos.` |

### Actualizar un módulo

Campo clave: `action = "update"`.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `action` | Sí | Valor `"update"`. |
| `moduloDocumentId` | Sí | Identificador del módulo a actualizar. |
| `titulo` | Sí | Nuevo título. |
| `descripcion` | No | Nueva descripción. |
| `orden` | No | Nuevo orden dentro del programa. |

Mensaje esperado:

| Condición | Mensaje esperado |
|---|---|
| Falta `moduloDocumentId` | `moduloDocumentId es obligatorio.` |

### Reordenar un módulo

Campo clave: `action = "reorder"`.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `action` | Sí | Valor `"reorder"`. |
| `programaDocumentId` | Sí | Programa al que pertenece el módulo. |
| `moduloDocumentId` | Sí | Módulo cuyo orden cambia. |
| `direction` | Sí | `"up"` o `"down"`. |

Mensaje esperado:

| Condición | Mensaje esperado |
|---|---|
| Faltan campos obligatorios | `programaDocumentId, moduloDocumentId y direction son obligatorios.` |

### Eliminar un módulo

Campo clave: `action = "delete"`.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `action` | Sí | Valor `"delete"`. |
| `moduloDocumentId` | Sí | Módulo a eliminar. |

Mensaje esperado:

| Condición | Mensaje esperado |
|---|---|
| Falta `moduloDocumentId` | `moduloDocumentId es obligatorio.` |

**Fuentes de sección**
- [modulos.ts (endpoint de operación):31-92](file://src/pages/api/operacion/cursos/modulos.ts#L31-L92)
- [cursos-studio-core.mjs:258-282](file://src/lib/cursos-studio-core.mjs#L258-L282)

## Restricciones al eliminar un módulo con lecciones asociadas

El endpoint de operación no implementa una comprobación explícita que impida eliminar un módulo con lecciones asociadas. Simplemente llama a la eliminación de Strapi.

Por tanto, el comportamiento real depende de Strapi y de la base de datos:

- Si la relación `leccion.modulo` es `NOT NULL`, la eliminación puede fallar por restricción de clave foránea.
- Si la relación permite nulos, Strapi podría permitir la eliminación y dejar lecciones huérfanas.
- Si hay integridad referencial activa, el error devuelto por Strapi se propaga como mensaje genérico: `Error gestionando módulo en Strapi.`

Recomendación operativa:

1. Antes de eliminar un módulo, verificar cuántas lecciones están vinculadas.
2. Mover las lecciones a otro módulo o eliminarlas primero.
3. Registrar el error exacto de Strapi para diagnóstico.

El bloque catch del endpoint envuelve errores internos y devuelve un mensaje genérico, por lo que el mensaje preciso de restricción de base de datos puede no llegar al cliente.

**Fuentes de sección**
- [modulos.ts (endpoint de operación):84-95](file://src/pages/api/operacion/cursos/modulos.ts#L84-L95)

## Consideraciones de rendimiento

El endpoint de reordenamiento hace lo siguiente:

1. Lee todos los módulos del programa.
2. Calcula swaps en memoria.
3. Aplica actualizaciones en paralelo con `Promise.all`.

Esto es eficiente para cantidades pequeñas o medianas de módulos. Sin embargo, si un programa tiene cientos de módulos, la lectura y actualización en lote podrían volverse costosa.

Puntos a considerar:

- La búsqueda usa `status: draft`, lo cual puede incluir borradores no visibles en producción.
- La paginación fija `pageSize: 100` limita la lista inicial.
- `computeReorderSwap` recorre la lista completa y genera actualizaciones solo cuando el orden cambia.
- El ciclo de vida notifica invalidación de caché en cada escritura, lo que puede generar tráfico adicional si hay muchas escrituras consecutivas.

[Esta sección ofrece orientación general basada en el código visible; no incluye benchmarks específicos.]

## Guía de solución de problemas

| Problema | Posible causa | Acción recomendada |
|---|---|---|
| `Unauthorized` | Sesión de administrador inválida o cookie ausente. | Verificar token de sesión y encabezado `cookie`. |
| `JSON inválido.` | Cuerpo no parseable como JSON. | Enviar JSON bien formado. |
| `programaDocumentId es obligatorio para crear un módulo.` | Falta relación al crear. | Incluir `programaDocumentId`. |
| `moduloDocumentId es obligatorio.` | Falta identificador al actualizar o eliminar. | Incluir `moduloDocumentId`. |
| `programaDocumentId, moduloDocumentId y direction son obligatorios.` | Falta campo en reordenamiento. | Incluir los tres campos. |
| `Acción no soportada en módulos.` | `action` desconocido. | Usar `create`, `update`, `reorder` o `delete`. |
| Error al eliminar módulo con lecciones | Restricción de integridad referencial. | Revisar lecciones vinculadas y mensaje de Strapi. |
| Orden incorrecto tras reordenar | `direction` inválido o módulo fuera del programa. | Usar `up` o `down` y verificar `programaDocumentId`. |

**Fuentes de sección**
- [modulos.ts (endpoint de operación):13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)

## Conclusiones

El content-type `modulo` es el nivel intermedio entre `programa` y `leccion`. Su valor principal no está en sus propios campos, sino en cómo organiza el orden pedagógico dentro de un programa y cómo expone operaciones seguras desde el panel de operación.

Lo más importante a recordar es:

- `modulo` agrupa lecciones y pertenece a un solo `programa`.
- `orden` define la posición pedagógica dentro del programa.
- La validación fuerte ocurre en `cursos-studio-core.mjs`.
- El endpoint `operacion/cursos/modulos.ts` centraliza `create`, `update`, `reorder` y `delete`.
- El reordenamiento calcula órdenes consecutivos y aplica cambios en lote.
- La eliminación directa no protege contra lecciones asociadas; la protección depende de Strapi y de la base de datos.
- El ciclo de vida notifica invalidación de caché para mantener coherencia con el loader de catálogo.