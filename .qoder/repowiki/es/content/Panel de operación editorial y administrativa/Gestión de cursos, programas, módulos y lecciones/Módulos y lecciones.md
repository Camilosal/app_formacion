# Módulos y lecciones

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/cursos/modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [src/pages/api/operacion/cursos/lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [src/pages/api/operacion/cursos/programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [src/pages/api/operacion/cursos/lecciones/bloques.ts](file://src/pages/api/operacion/cursos/lecciones/bloques.ts)
- [src/lib/cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [strapi/src/api/modulo/content-types/modulo/schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [strapi/src/api/leccion/content-types/leccion/schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [strapi/src/api/programa/content-types/programa/schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con módulos y lecciones](#estructura-del-proyecto-relacionada-con-modulos-y-lecciones)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#analisis-detallado-por-endpoint)
6. [Relación con el programa a través de los content-types modulo y leccion](#relacion-con-el-programa-a-traves-de-los-content-types-modulo-y-leccion)
7. [Validación de esquemas, creación, actualización, eliminación y recuperación](#validacion-de-esquemas-creacion-actualizacion-eliminacion-y-recuperacion)
8. [Análisis de dependencias](#analisis-de-dependencias)
9. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
10. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
11. [Conclusiones](#conclusiones)

## Introducción

Este documento describe los endpoints operativos de **módulos** y **lecciones**, sus métodos HTTP, parámetros, respuestas y errores. Estos recursos forman parte del contenido curricular publicado bajo un `programa`, y su orden editorial, estado editorial y dependencias se resguardan mediante:

- El content-type `modulo` de Strapi.
- El content-type `leccion` de Strapi.
- Los validadores expuestos en `cursos-studio-core.mjs`.
- Las rutas Astro en `src/pages/api/operacion/cursos/`.

El flujo general es:

1. El cliente envía una petición POST al endpoint correspondiente.
2. La ruta valida la sesión de administrador.
3. Se parsea y valida el payload.
4. Se calcula o corrige el `orden`.
5. Se verifica la unicidad del `slug` cuando aplica.
6. Se publica el recurso con `status: 'published'`.
7. Se devuelve una respuesta JSON uniforme con campo `ok`.

Los endpoints no exponen GET para lectura directa; la recuperación pública de programas y recursos sigue otros contratos. La documentación aquí se centra en las operaciones escritoras que mantienen la coherencia curricular.

## Estructura del proyecto relacionada con módulos y lecciones

```mermaid
graph TB
Cliente["Cliente operativo"] --> Modulos["POST /api/operacion/cursos/modulos.ts"]
Cliente --> Lecciones["POST /api/operacion/cursos/lecciones.ts"]
Cliente --> Bloques["POST /api/operacion/cursos/lecciones/bloques.ts"]
Cliente --> Programa["POST /api/operacion/cursos/programa.ts"]
Modulos --> Core["cursos-studio-core.mjs"]
Lecciones --> Core
Bloques --> BloquesCore["bloques-builder-core.mjs"]
Modulos --> Strapi["Strapi modulos"]
Lecciones --> Strapi2["Strapi lecciones"]
Bloques --> Strapi2
Programa --> Strapi3["Strapi programas"]
Strapi --> BaseModulo["schema.json modulo"]
Strapi2 --> BaseLeccion["schema.json leccion"]
Strapi3 --> BasePrograma["schema.json programa"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/lecciones/bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)

## Componentes principales

| Componente | Responsabilidad principal | Archivo clave |
|---|---|---|
| Endpoint de módulos | Crear, actualizar, reordenar y eliminar módulos dentro de un programa. | [src/pages/api/operacion/cursos/modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts) |
| Endpoint de lecciones | Crear, actualizar, reordenar y eliminar lecciones dentro de un módulo. | [src/pages/api/operacion/cursos/lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts) |
| Endpoint de bloques de lección | Validar y guardar los bloques dinámicos de una lección. | [src/pages/api/operacion/cursos/lecciones/bloques.ts](file://src/pages/api/operacion/cursos/lecciones/bloques.ts) |
| Endpoint de programa | Crear, actualizar y eliminar programas formativos. | [src/pages/api/operacion/cursos/programa.ts](file://src/pages/api/operacion/cursos/programa.ts) |
| Núcleo curricular | Validar payloads, calcular órdenes y normalizar campos curriculares. | [src/lib/cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs) |
| Esquema de módulo | Definir título, descripción, orden, relación con programa y relación uno a muchos con lecciones. | [strapi/src/api/modulo/content-types/modulo/schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json) |
| Esquema de lección | Definir título, slug, orden, duración, nivel de acceso, relación con módulo y zona dinámica de bloques. | [strapi/src/api/leccion/content-types/leccion/schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json) |
| Esquema de programa | Definir metadatos curriculares, relaciones con módulos, ediciones, matrículas y recurso de conocimiento. | [strapi/src/api/programa/content-types/programa/schema.json](file://strapi/src/api/programa/content-types/programa/schema.json) |

**Fuentes de sección**
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/lecciones/bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Astro as "Ruta Astro"
participant Core as "cursos-studio-core.mjs"
participant Strapi as "Strapi"
participant DB as "Base de datos"
Operador->>Astro : "POST con action, documentId y campos curriculares"
Astro->>Astro : "Validar sesión administrativa"
Astro->>Astro : "Parsear JSON o formulario"
Astro->>Core : "validateAndBuild*Payload"
Core-->>Astro : "payload validado o error"
Astro->>Strapi : "Crear, actualizar, reordenar o eliminar"
Strapi->>DB : "Persistir recurso"
DB-->>Strapi : "Resultado"
Strapi-->>Astro : "Recurso publicado"
Astro-->>Operador : "{ ok, action, recurso }"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/modulos.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [src/pages/api/operacion/cursos/lecciones.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)

## Análisis detallado por endpoint

### Endpoint POST `/api/operacion/cursos/modulos`

#### Propósito

Gestionar módulos curriculares asociados a un programa. Un módulo agrupa lecciones y define un orden editorial dentro del programa.

#### Autenticación

La ruta requiere una sesión de administrador válida. Si la sesión no es válida, responde con `401 Unauthorized`.

#### Acciones soportadas

| Acción | Parámetros requeridos | Comportamiento | Estado editorial |
|---|---|---|---|
| `create` | `action`, `titulo`, `programaDocumentId` | Calcula `orden` si no se envía, valida el payload y crea el módulo. | `published` |
| `update` | `action`, `moduloDocumentId` | Valida el payload como actualización y actualiza el módulo. | `published` |
| `reorder` | `action`, `programaDocumentId`, `moduloDocumentId`, `direction` | Intercambia el módulo con su vecino hacia arriba o hacia abajo. | `published` |
| `delete` | `action`, `moduloDocumentId` | Elimina el módulo por identificador. | No aplica |

#### Campos más relevantes

| Campo | Uso | Observación |
|---|---|---|
| `action` | Indica la operación. | Valores esperados: `create`, `update`, `reorder`, `delete`. |
| `moduloDocumentId` | Identificador del módulo existente. | Obligatorio para `update` y `delete`. |
| `documentId` | Alias aceptado para `moduloDocumentId`. | Compatibilidad con clientes anteriores. |
| `programaDocumentId` | Programa padre del módulo. | Obligatorio para `create`. |
| `titulo` | Título del módulo. | Mínimo dos caracteres después de limpiar espacios. |
| `descripcion` | Descripción opcional. | Se limpia a cadena vacía o `null`. |
| `orden` | Posición editorial. | Si falta en `create`, se calcula sobre borradores del programa. |
| `direction` | Dirección del reordenamiento. | Solo `up` o `down`. |

#### Respuestas típicas

| Código | Significado |
|---|---|
| `200` | Operación exitosa con `{ ok: true }`. |
| `400` | Payload inválido, acción desconocida o campos faltantes. |
| `401` | Sesión administrativa no válida. |
| `500` | Error interno durante la gestión del módulo en Strapi. |

#### Ejemplo conceptual de payload de creación

```json
{
  "action": "create",
  "titulo": "Módulo introductorio",
  "descripcion": "Presentación del programa.",
  "programaDocumentId": "programa-document-id"
}
```

#### Ejemplo conceptual de payload de reordenamiento

```json
{
  "action": "reorder",
  "programaDocumentId": "programa-document-id",
  "moduloDocumentId": "modulo-document-id",
  "direction": "up"
}
```

#### Flujo de reordenamiento de módulos

```mermaid
flowchart TD
Inicio["Entrada reorder"] --> ValidarParametros["Validar programaDocumentId, moduloDocumentId y direction"]
ValidarParametros --> ObtenerLista["Obtener módulos draft del programa ordenados por orden ascendente"]
ObtenerLista --> CalcularIntercambio["Calcular intercambio con computeReorderSwap"]
CalcularIntercambio --> ActualizarOrdenes["Actualizar orden de cada módulo afectado"]
ActualizarOrdenes --> Exito["Devolver cantidad de módulos actualizados"]
ValidarParametros --> ErrorParametro["Responder 400 con mensaje de parámetro obligatorio"]
CalcularIntercambio --> SinCambios["No hay cambios válidos"]
SinCambios --> Exito
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/modulos.ts:63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)
- [src/lib/cursos-studio-core.mjs:330-354](file://src/lib/cursos-studio-core.mjs#L330-L354)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/lib/cursos-studio-core.mjs:258-282](file://src/lib/cursos-studio-core.mjs#L258-L282)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)

### Endpoint POST `/api/operacion/cursos/lecciones`

#### Propósito

Gestionar lecciones curriculares asociadas a un módulo. Una lección es la unidad de aprendizaje que contiene bloques dinámicos y un orden editorial dentro de su módulo.

#### Autenticación

La ruta requiere una sesión de administrador válida. Si la sesión no es válida, responde con `401 Unauthorized`.

#### Acciones soportadas

| Acción | Parámetros requeridos | Comportamiento | Estado editorial |
|---|---|---|---|
| `create` | `action`, `titulo`, `moduloDocumentId` | Calcula `orden` si no se envía, valida el payload, verifica el `slug` y crea la lección. | `published` |
| `update` | `action`, `leccionDocumentId` | Valida el payload como actualización, verifica el `slug` y actualiza la lección. | `published` |
| `reorder` | `action`, `moduloDocumentId`, `leccionDocumentId`, `direction` | Intercambia la lección con su vecino hacia arriba o hacia abajo. | `published` |
| `delete` | `action`, `leccionDocumentId` | Elimina la lección por identificador. | No aplica |

#### Campos más relevantes

| Campo | Uso | Observación |
|---|---|---|
| `action` | Indica la operación. | Valores esperados: `create`, `update`, `reorder`, `delete`. |
| `leccionDocumentId` | Identificador de la lección existente. | Obligatorio para `update` y `delete`. |
| `documentId` | Alias aceptado para `leccionDocumentId`. | Compatibilidad con clientes anteriores. |
| `moduloDocumentId` | Módulo padre de la lección. | Obligatorio para `create`. |
| `titulo` | Título de la lección. | Mínimo dos caracteres después de limpiar espacios. |
| `slug` | Identificador URL único. | Se deriva del título si no se envía. |
| `orden` | Posición editorial dentro del módulo. | Si falta en `create`, se calcula sobre borradores del módulo. |
| `duracion_minutos` | Duración estimada en minutos. | Debe ser al menos `1` si se envía. |
| `nivel_acceso` | Nivel de acceso curricular. | Valor por defecto `L2_intro_gratis`. |
| `es_preview_gratis` | Marca de vista previa gratuita. | Booleano normalizado. |
| `direction` | Dirección del reordenamiento. | Solo `up` o `down`. |

#### Respuestas típicas

| Código | Significado |
|---|---|
| `200` | Operación exitosa con `{ ok: true }`. |
| `400` | Payload inválido, acción desconocida o campos faltantes. |
| `401` | Sesión administrativa no válida. |
| `409` | Conflicto de `slug` con otra lección publicada o en borrador. |
| `500` | Error interno durante la gestión de la lección en Strapi. |

#### Ejemplo conceptual de payload de creación

```json
{
  "action": "create",
  "titulo": "Lección práctica",
  "moduloDocumentId": "modulo-document-id"
}
```

#### Ejemplo conceptual de payload de actualización

```json
{
  "action": "update",
  "leccionDocumentId": "leccion-document-id",
  "titulo": "Lección práctica corregida",
  "duracion_minutos": 45
}
```

#### Ejemplo conceptual de payload de reordenamiento

```json
{
  "action": "reorder",
  "moduloDocumentId": "modulo-document-id",
  "leccionDocumentId": "leccion-document-id",
  "direction": "down"
}
```

#### Verificación de conflicto de slug

```mermaid
flowchart TD
Entrada["Payload recibido"] --> ValidarPayload["validateAndBuildLeccionPayload"]
ValidarPayload --> SlugCandidate["Determinar slug candidato"]
SlugCandidate --> BuscarPropietario["Buscar propietario en published y draft"]
BuscarPropietario --> TienePropietario{"¿Existe otro documento con ese slug?"}
TienePropietario --> |Sí y slug explícito| Conflict409["Responder 409 con mensaje de slug duplicado"]
TienePropietario --> |Sí y slug derivado| GenerarSlug["Generar sufijo temporal corto"]
TienePropietario --> |No| Persistir["Crear lección publicada"]
GenerarSlug --> Persistir
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/lecciones.ts:13-30](file://src/pages/api/operacion/cursos/lecciones.ts#L13-L30)
- [src/pages/api/operacion/cursos/lecciones.ts:50-78](file://src/pages/api/operacion/cursos/lecciones.ts#L50-L78)
- [src/lib/cursos-studio-core.mjs:284-328](file://src/lib/cursos-studio-core.mjs#L284-L328)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/lib/cursos-studio-core.mjs:284-328](file://src/lib/cursos-studio-core.mjs#L284-L328)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

### Endpoint POST `/api/operacion/cursos/lecciones/bloques`

#### Propósito

Guardar los bloques dinámicos de una lección. Este endpoint no crea ni elimina la lección; solo actualiza su campo `bloques`.

#### Autenticación

La ruta requiere una sesión de administrador válida. Si la sesión no es válida, responde con `401 Unauthorized`.

#### Parámetros

| Campo | Requerido | Tipo | Descripción |
|---|---:|---|---|
| `accion` | No | string | No se usa en este endpoint; el comportamiento está fijo. |
| `leccionDocumentId` | Sí | string | Identificador de la lección cuyo bloque se actualiza. |
| `bloques` | Sí | array | Lista de bloques validados por `validateAndNormalizeBloques`. |

#### Respuestas típicas

| Código | Significado |
|---|---|
| `200` | Bloques guardados con `{ ok: true }`, conteo y bloques devueltos. |
| `400` | Falta `leccionDocumentId` o los bloques no pasan la validación. |
| `401` | Sesión administrativa no válida. |
| `500` | Error interno al guardar los bloques en Strapi. |

#### Ejemplo conceptual de payload

```json
{
  "leccionDocumentId": "leccion-document-id",
  "bloques": [
    {
      "__component": "leccion.texto-enriquecido",
      "contenido": "Texto de ejemplo."
    }
  ]
}
```

**Fuentes de sección**
- [src/pages/api/operacion/cursos/lecciones/bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)

### Endpoint POST `/api/operacion/cursos/programa`

#### Propósito

Aunque este documento se enfoca en módulos y lecciones, el endpoint de programa es relevante porque ambos recursos dependen de él. Crea, actualiza y elimina programas formativos, incluyendo subida de portada y validación de publicación.

#### Formatos admitidos

- `application/json`.
- `multipart/form-data`, donde `portada` puede enviarse como archivo.

#### Validación de imagen de portada

| Restricción | Límite |
|---|---|
| Tamaño máximo | 5 MB. |
| Tipos permitidos | `image/jpeg`, `image/png`, `image/webp`, `image/avif`. |

#### Estados de publicación

El campo `estadoPublicacion` determina si el programa se guarda como `draft` o `published`. Para módulos y lecciones, los endpoints aplican `status: 'published'` directamente.

#### Ejemplo conceptual de payload JSON

```json
{
  "action": "create",
  "titulo": "Programa formativo",
  "modalidad": "curso_asincrono",
  "nivel": "todos",
  "nivel_acceso": "L2_intro_gratis",
  "requiere_pago": false,
  "certificable": true
}
```

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)

## Relación con el programa a través de los content-types modulo y leccion

El modelo curricular tiene tres niveles jerárquicos:

1. **Programa**: curso, taller, ruta o guía.
2. **Módulo**: agrupación temática dentro del programa.
3. **Lección**: unidad de aprendizaje dentro del módulo.

```mermaid
erDiagram
PROGRAMA ||--o{ MODULO : "contiene"
MODULO ||--o{ LECCION : "contiene"
LECCION ||--|| BLOQUES : "zona dinámica"
PROGRAMA {
string titulo
string slug
enum modalidad
enum nivel
enum nivel_acceso
boolean requiere_pago
decimal precio_cop
json reglas_certificado_json
}
MODULO {
string titulo
text descripcion
integer orden
relation programa
}
LECCION {
string titulo
string slug
integer orden
integer duracion_minutos
enum nivel_acceso
boolean es_preview_gratis
relation modulo
}
BLOQUES {
dynamiczone components
}
```

**Fuentes del diagrama**
- [strapi/src/api/programa/content-types/programa/schema.json:114-137](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L137)
- [strapi/src/api/modulo/content-types/modulo/schema.json:26-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L37)
- [strapi/src/api/leccion/content-types/leccion/schema.json:51-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L68)

### Orden editorial

- El `orden` de un módulo se calcula sobre los módulos en estado `draft` del mismo programa.
- El `orden` de una lección se calcula sobre las lecciones en estado `draft` del mismo módulo.
- El reordenamiento intercambia posiciones y recalcula todas las órdenes afectadas.
- El valor mínimo aceptado por el esquema es `1`.

### Estado editorial

- Los endpoints de módulos y lecciones publican los recursos con `status: 'published'`.
- El reordenamiento lee módulos y lecciones en estado `draft`, pero escribe órdenes publicadas.
- El endpoint de programa respeta el `publishStatus` calculado por el validador.

### Dependencias

- Un módulo depende de un `programaDocumentId`.
- Una lección depende de un `moduloDocumentId`.
- Una lección depende de un `slug` único dentro de su colección.
- Un programa depende de un `slug` único dentro de su colección.

**Fuentes de sección**
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)

## Validación de esquemas, creación, actualización, eliminación y recuperación

### Validación de esquemas

Los validadores centralizan la lógica curricular:

| Validador | Recurso | Reglas destacadas |
|---|---|---|
| `validateAndBuildProgramaPayload` | Programa | Título mínimo, slug canónico, modalidad válida, nivel válido, nivel de acceso válido, precio condicional, horas certificadas, reglas de certificado. |
| `validateAndBuildModuloPayload` | Módulo | Título mínimo, orden numérico válido, `programaDocumentId` obligatorio en creación. |
| `validateAndBuildLeccionPayload` | Lección | Título mínimo, slug canónico, orden numérico válido, duración mínima, nivel de acceso válido, `moduloDocumentId` obligatorio en creación. |
| `computeReorderSwap` | Módulo y lección | Ordena por `orden`, busca el índice objetivo, calcula intercambio y recalcula órdenes consecutivas. |

#### Complejidad de `computeReorderSwap`

- Ordenamiento: `O(n log n)` sobre los elementos recibidos.
- Búsqueda del índice objetivo: `O(n)`.
- Recalculación de órdenes: `O(n)`.
- Espacio adicional: `O(n)` para la lista ordenada y las actualizaciones.

En la práctica, `n` corresponde al número de módulos o lecciones dentro de un programa o módulo, por lo que el costo crece linealmente con el tamaño del contenido curricular.

#### Normalización de valores booleanos

La función interna `parseBool` acepta valores booleanos, numéricos y cadenas como `true`, `false`, `on`, `off`, `si`, `sí`, `1` y `0`. Esto permite que formularios HTML y APIs JSON compartan el mismo contrato sin forzar tipos estrictos desde el cliente.

#### Limpieza de cadenas opcionales

La función interna `cleanOptionalString` convierte `undefined`, `null` o cadenas vacías en `null`, y trimdea cadenas no vacías. Esto evita campos basura en Strapi.

### Creación

La creación sigue este patrón:

1. Validar sesión.
2. Parsear cuerpo.
3. Determinar `orden` si no se envía.
4. Validar payload.
5. Verificar unicidad de `slug` cuando aplica.
6. Publicar recurso.
7. Devolver recurso creado.

### Actualización

La actualización exige un identificador explícito y vuelve a validar el payload como modificación. En lecciones, también se rechaza un `slug` que pertenezca a otro documento.

### Eliminación

La eliminación es directa por `documentId`. No implementa eliminación en cascada visible desde estos endpoints; la integridad relacional depende de Strapi y de las políticas editoriales.

### Recuperación

Estos endpoints no exponen GET. La recuperación pública de programas y recursos sigue otros contratos. Para leer órdenes actuales, el reordenamiento consulta los recursos en estado `draft` y ordena por `orden`.

**Fuentes de sección**
- [src/lib/cursos-studio-core.mjs:124-139](file://src/lib/cursos-studio-core.mjs#L124-L139)
- [src/lib/cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)
- [src/pages/api/operacion/cursos/modulos.ts:31-90](file://src/pages/api/operacion/cursos/modulos.ts#L31-L90)
- [src/pages/api/operacion/cursos/lecciones.ts:50-125](file://src/pages/api/operacion/cursos/lecciones.ts#L50-L125)

## Análisis de dependencias

```mermaid
graph LR
ModulosTS["modulos.ts"] --> Auth["lib/auth"]
ModulosTS --> Core["cursos-studio-core.mjs"]
ModulosTS --> StrapiLib["lib/strapi"]
LeccionesTS["lecciones.ts"] --> Auth
LeccionesTS --> Core
LeccionesTS --> StrapiLib
BloquesTS["lecciones/bloques.ts"] --> Auth
BloquesTS --> BloquesCore["bloques-builder-core.mjs"]
BloquesTS --> StrapiLib
ProgramaTS["programa.ts"] --> Auth
ProgramaTS --> Core
ProgramaTS --> StrapiLib
Core --> Categorias["categorias-marketplace.mjs"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/modulos.ts:1-4](file://src/pages/api/operacion/cursos/modulos.ts#L1-L4)
- [src/pages/api/operacion/cursos/lecciones.ts:1-4](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L4)
- [src/pages/api/operacion/cursos/lecciones/bloques.ts:1-4](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L4)
- [src/pages/api/operacion/cursos/programa.ts:1-4](file://src/pages/api/operacion/cursos/programa.ts#L1-L4)
- [src/lib/cursos-studio-core.mjs:1-3](file://src/lib/cursos-studio-core.mjs#L1-L3)

### Acoplamiento y cohesión

- Cada ruta Astro es autónoma y delega validación curricular en `cursos-studio-core.mjs`.
- La autenticación se centraliza en `lib/auth`.
- La comunicación con Strapi se centraliza en `lib/strapi`.
- Los esquemas de Strapi definen la verdad estructural; los validadores imponen reglas de negocio adicionales.

### Dependencias externas

- Strapi con soporte de `draftAndPublish`.
- PostgreSQL como base de datos subyacente.
- Nginx como proxy inverso.
- Node >= 26 según el requisito declarado del proyecto.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/lecciones/bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)

## Consideraciones de rendimiento

- El reordenamiento carga todos los módulos o lecciones afectados antes de escribir. Mantener listas pequeñas reduce el costo de ordenamiento y escritura.
- El reordenamiento hace múltiples llamadas `strapiUpdate`. Para grandes colecciones, considerar batching o transacciones a nivel de Strapi si la implementación así lo permite.
- La búsqueda de slug duplicado realiza dos consultas paralelas: una para `published` y otra para `draft`. Esto mejora latencia frente a consultas secuenciales.
- La imagen de portada del programa se valida antes de subir, evitando I/O innecesario.
- Los encabezados de respuesta incluyen `Cache-Control: no-store`, apropiado para operaciones administrativas sensibles.

[Esta sección ofrece orientación general sin analizar líneas específicas de código.]

## Guía de solución de problemas

### Errores comunes

| Síntoma | Causa probable | Resolución |
|---|---|---|
| `Unauthorized` | Sesión administrativa inválida o expirada. | Renovar la sesión y volver a intentar. |
| `JSON inválido.` | Cuerpo no parseable como JSON. | Enviar `Content-Type: application/json` y un cuerpo válido. |
| `Acción no soportada en módulos.` | `action` vacío o desconocido. | Usar `create`, `update`, `reorder` o `delete`. |
| `Acción no soportada en lecciones.` | `action` vacío o desconocido. | Usar `create`, `update`, `reorder` o `delete`. |
| `moduloDocumentId es obligatorio.` | Intento de actualización sin identificador. | Incluir `moduloDocumentId` o `documentId`. |
| `leccionDocumentId es obligatorio.` | Intento de actualización sin identificador. | Incluir `leccionDocumentId` o `documentId`. |
| `Ya existe otra lección con el slug...` | Conflicto de `slug` entre documentos. | Cambiar el título o permitir que el sistema genere un sufijo temporal. |
| `Ya existe otro curso con el slug...` | Conflicto de `slug` en programa. | Cambiar el título o el slug explícito. |
| Órdenes duplicadas tras edición manual | Cambio directo en Strapi sin usar `reorder`. | Usar el endpoint `reorder` o recalcular órdenes desde la interfaz operativa. |
| Lecciones huérfanas | Eliminación de módulo sin gestionar lecciones. | Reasignar o eliminar lecciones antes de eliminar el módulo. |
| Conflicto de publicación | Intento de publicar contenido inconsistente. | Corregir campos obligatorios y estados editoriales antes de publicar. |

### Fallos típicos explicados

#### Órdenes duplicadas

Si un operador modifica `orden` directamente en Strapi, el endpoint `reorder` puede calcular intercambios basados en valores inconsistentes. La recomendación es:

1. Leer la lista actual de módulos o lecciones.
2. Llamar a `reorder` con `direction` explícito.
3. Confirmar que la respuesta indica cuántos registros fueron actualizados.

#### Lecciones huérfanas

Una lección debe tener un `moduloDocumentId`. Si el módulo se elimina sin gestionar sus lecciones, pueden quedar referencias inválidas. Antes de eliminar un módulo:

1. Listar las lecciones asociadas.
2. Reasignarlas a otro módulo o eliminarlas.
3. Eliminar el módulo.

#### Conflictos de publicación

Los endpoints de módulos y lecciones publican automáticamente. Si el contenido curricular aún no cumple las reglas de validación, la operación fallará con un mensaje específico del validador. Revisar el campo `error` de la respuesta antes de publicar.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/modulos.ts:20-96](file://src/pages/api/operacion/cursos/modulos.ts#L20-L96)
- [src/pages/api/operacion/cursos/lecciones.ts:38-131](file://src/pages/api/operacion/cursos/lecciones.ts#L38-L131)
- [src/lib/cursos-studio-core.mjs:258-354](file://src/lib/cursos-studio-core.mjs#L258-L354)

## Conclusiones

Los endpoints de módulos y lecciones son el núcleo operativo del contenido curricular. Su diseño prioriza:

- Un contrato uniforme basado en `action`.
- Validación centralizada en `cursos-studio-core.mjs`.
- Publicación explícita mediante `status: 'published'`.
- Protección de `slug` contra conflictos entre versiones publicadas y en borrador.
- Cálculo automático de `orden` cuando no se proporciona.
- Reordenamiento controlado para mantener la coherencia curricular.

Para mantener consistencia editorial, los operadores deben:

- Usar siempre `programaDocumentId` al crear módulos.
- Usar siempre `moduloDocumentId` al crear lecciones.
- Evitar modificar `orden` manualmente fuera del endpoint `reorder`.
- Resolver conflictos de `slug` antes de publicar.
- Gestionar lecciones antes de eliminar módulos.
- Revisar los mensajes de error específicos antes de reintentar operaciones.

[Esta sección resume hallazgos sin analizar archivos específicos.]