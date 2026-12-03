# Programas y estructura curricular

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/cursos/programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [src/lib/cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [strapi/src/api/programa/content-types/programa/schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [strapi/src/api/modulo/content-types/modulo/schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [strapi/src/api/leccion/content-types/leccion/schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [tests/cursos-studio-core.test.mjs](file://tests/cursos-studio-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del endpoint de programa](#analisis-detallado-del-endpoint-de-programa)
6. [Persistencia en Strapi y relaciones curriculares](#persistencia-en-strapi-y-relaciones-curriculares)
7. [Análisis de dependencias](#analisis-de-dependencias)
8. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
9. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
10. [Conclusión](#conclusion)

## Introducción

Este documento explica cómo el sistema gestiona los programas formativos y su estructura curricular. El punto de entrada principal es el endpoint `POST /api/operacion/cursos/programa.ts`, que recibe datos desde el panel de operación, valida campos booleanos como `requiere_pago`, `certificable`, `requiereAsistencia`, `requierePracticaAprobada`, `requiereRubrica4N` y `requiereReflexionMetacognitiva`, permite subir una portada con un límite de cinco megabytes y tipos MIME permitidos, detecta si la operación es crear, actualizar o eliminar, verifica que no exista otro documento con el mismo slug tanto en estado publicado como en borrador, y devuelve el estado de publicación junto al resultado.

El payload validado se envía a Strapi mediante el content-type `programa`. La estructura curricular se organiza con `modulo` y `leccion`, donde cada módulo pertenece a un programa y cada lección pertenece a un módulo. Las operaciones dependen de `cursos-studio-core.mjs`, que centraliza la validación y construcción de payloads para programa, módulo, lección y edición.

## Estructura del proyecto

El proyecto tiene dos planos separados:

- Un BFF Astro 7 en servidor con adaptador `@astrojs/node`.
- Un Strapi 5 sobre PostgreSQL.

El endpoint de programa vive en el plano BFF, mientras que el modelo de datos vive en Strapi. Los cores de dominio están en `src/lib/*.mjs` y son módulos ESM sin compilación TypeScript intermedia.

```mermaid
graph TB
Operador["Operador del panel"] --> Endpoint["Endpoint POST /api/operacion/cursos/programa.ts"]
Endpoint --> Auth["Autenticación validateAdminSession"]
Endpoint --> Core["Validación cursos-studio-core.mjs"]
Endpoint --> StrapiLib["Biblioteca strapi.ts"]
StrapiLib --> Strapi["Strapi 5"]
Strapi --> Programa["Content-type programa"]
Programa --> Modulo["Relación oneToMany modulo"]
Modulo --> Leccion["Relación oneToMany leccion"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)

## Componentes principales

### Endpoint de programa

El archivo `src/pages/api/operacion/cursos/programa.ts` implementa el controlador HTTP. Sus responsabilidades son:

- Extraer el token de sesión desde la cookie `formacion_op_session`.
- Validar la sesión con `validateAdminSession`.
- Leer JSON o `multipart/form-data`.
- Normalizar los campos booleanos cuando llegan desde formulario.
- Detectar la acción `create`, `update` o `delete`.
- Validar y construir el payload con `validateAndBuildProgramaPayload`.
- Verificar colisión de slug entre estados `published` y `draft`.
- Subir la portada antes de persistir.
- Llamar a Strapi mediante `strapiCreate`, `strapiUpdate` o `strapiDelete`.
- Devolver respuestas con campo `ok`, `action`, `programa`, `publishStatus` o `error`.

### Núcleo de curso

El archivo `src/lib/cursos-studio-core.mjs` expone funciones clave:

- `slugifyCurso`: normaliza títulos a slugs alfanuméricos.
- `normalizeReglasCertificado`: convierte reglas de certificado en un objeto seguro.
- `validateAndBuildProgramaPayload`: valida título, slug, modalidad, nivel, nivel de acceso, pago, precio, URL de vitrina, certificación, horas certificadas, minutos de práctica y reglas de certificado.
- `validateAndBuildModuloPayload`: valida título, orden y relación con programa.
- `validateAndBuildLeccionPayload`: valida título, slug, orden, duración, nivel de acceso y relación con módulo.
- `computeReorderSwap`: recalcula órdenes consecutivas.
- `normalizeCodigoEdicion` y `validateAndBuildEdicionPayload`: gestionan códigos y fechas de edición.

### Autenticación

El archivo `src/lib/auth.ts` gestiona sesiones de operador:

- Roles `superadmin`, `revisor` y `operador`.
- Sesiones almacenadas en Redis con tiempo de vida de veinticuatro horas.
- Función `validateAdminSession` usada por el endpoint de programa.
- Extracción del token desde la cookie `formacion_op_session`.

### Biblioteca Strapi

El archivo `src/lib/strapi.ts` expone:

- `strapiFetch` y `strapiFetchOne` para lectura.
- `strapiCreate`, `strapiUpdate`, `strapiDelete` para escritura.
- `strapiUploadFile` para subir archivos a Strapi.
- Encabezados con token de servicio.
- Timeouts de diez segundos para lecturas y escrituras, y veinticinco segundos para subida de archivos.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Panel de operación"
participant Endpoint as "POST /api/operacion/cursos/programa.ts"
participant Auth as "validateAdminSession"
participant Core as "validateAndBuildProgramaPayload"
participant Strapi as "Strapi API"
participant Modelo as "Content-type programa"
Cliente->>Endpoint : "POST con JSON o multipart/form-data"
Endpoint->>Auth : "Validar sesión de administrador"
Auth-->>Endpoint : "Sesión válida o error 401"
Endpoint->>Endpoint : "Leer cuerpo y detectar acción"
Endpoint->>Core : "Validar y construir payload"
Core-->>Endpoint : "Payload válido con publishStatus"
Endpoint->>Strapi : "Buscar slug en published y draft"
Strapi-->>Endpoint : "Propietario del slug o ninguno"
Endpoint->>Strapi : "Crear, actualizar o eliminar programa"
Strapi->>Modelo : "Persistir según schema.json"
Modelodelo-->>Strapi : "Documento guardado"
Strapi-->>Endpoint : "Respuesta con programa y publishStatus"
Endpoint-->>Cliente : "JSON con ok, action y publishStatus"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [src/lib/auth.ts:183-185](file://src/lib/auth.ts#L183-L185)
- [src/lib/cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [src/lib/strapi.ts:99-153](file://src/lib/strapi.ts#L99-L153)

## Análisis detallado del endpoint de programa

### Flujo de autenticación

El endpoint extrae el token de sesión desde la cabecera `cookie` y lo valida con `validateAdminSession`. Si la sesión no existe o expiró, devuelve `401 Unauthorized`.

La sesión depende de Redis y de la cookie `formacion_op_session`. No debe confundirse con el flujo de estudiante definido en `src/pages/auth`.

### Soporte para JSON y multipart/form-data

Si el encabezado `content-type` contiene `multipart/form-data`, el endpoint lee el formulario y separa archivos de campos normales. Los campos booleanos pueden llegar como cadena `'true'`, `'on'`, número `1`, o estar ausentes; el endpoint los convierte explícitamente a booleanos.

Si el contenido no es `multipart/form-data`, el endpoint intenta leer JSON. Si ninguna lectura funciona, devuelve `400 Formato de petición inválido.`.

### Campos booleanos del programa

Los campos booleanos soportados son:

| Campo | Tipo esperado | Comportamiento |
|---|---|---|
| `requiere_pago` | Booleano o cadena | Se convierte a booleano; si es verdadero, exige precio mayor a cero. |
| `certificable` | Booleano o cadena | Indica si el programa emite certificado. |
| `requiereAsistencia` | Booleano o cadena | Entra en las reglas de certificado. |
| `requierePracticaAprobada` | Booleano o cadena | Entra en las reglas de certificado. |
| `requiereRubrica4N` | Booleano o cadena | Entra en las reglas de certificado. |
| `requiereReflexionMetacognitiva` | Booleano o cadena | Entra en las reglas de certificado. |

Estos valores también pueden provenir de `reglas_certificado_json`, pero los campos planos tienen prioridad cuando están presentes.

### Carga de portada

La portada se valida antes de enviarla a Strapi:

- Tamaño máximo: cinco megabytes.
- Tipos MIME permitidos: `image/jpeg`, `image/png`, `image/webp`, `image/avif`.
- Si supera el tamaño, devuelve `400` con mensaje de límite.
- Si el MIME no está permitido, devuelve `400` con mensaje de formato.
- Si la subida falla, devuelve `500` con el mensaje del error.
- Si la subida es exitosa, el ID resultante se incluye en el payload como `portadaId`.

### Detección de acción

La acción se determina así:

- Si `raw.action` es `'delete'`, se elimina el documento.
- Si `documentId` está presente, la acción es `update`.
- Si no hay `documentId`, la acción es `create`.

Para `delete`, `documentId` es obligatorio. Para `update`, `documentId` también es obligatorio.

### Validación por validateAndBuildProgramaPayload

La función valida:

- Título mínimo de tres caracteres.
- Slug mínimo de tres caracteres alfanuméricos.
- Modalidad dentro de los valores permitidos.
- Nivel dentro de `basico`, `intermedio`, `avanzado`, `todos`.
- Nivel de acceso dentro de los niveles L0 a L5.
- Precio COP positivo cuando `requiere_pago` es verdadero.
- URL de vitrina origen con prefijo `https://`, `http://` o `/`.
- Horas certificadas mayores o iguales a cero.
- Minutos de práctica mayores o iguales a cero.
- Reglas de certificado normalizadas.

La función devuelve `{ ok: true, data, publishStatus }` o `{ ok: false, error }`. El estado de publicación se calcula a partir de `estadoPublicacion`; cualquier valor distinto de `'draft'` produce `published`.

### Verificación de slug duplicado

Antes de crear o actualizar, el endpoint busca simultáneamente en `published` y `draft` un documento con el mismo slug. Si encuentra un documento cuyo `documentId` no coincide con el documento actual, devuelve `409 Conflict` con el mensaje indicando que ya existe otro curso con ese slug.

### Respuestas con publishStatus

Las respuestas exitosas incluyen:

| Acción | Campos devueltos |
|---|---|
| `create` | `ok`, `action`, `programa`, `publishStatus` |
| `update` | `ok`, `action`, `programa`, `publishStatus` |
| `delete` | `ok`, `deleted` |

Las respuestas de error incluyen `ok: false` y un campo `error`.

```mermaid
flowchart TD
Inicio["Entrada POST"] --> Autenticar["validateAdminSession"]
Autenticar --> Autenticado{"¿Sesión válida?"}
Autenticado --> |No| Error401["Devolver 401 Unauthorized"]
Autenticado --> |Sí| LeerCuerpo["Leer JSON o multipart/form-data"]
LeerCuerpo --> CuerpoValido{"¿Cuerpo parseable?"}
CuerpoValido --> |No| Error400Formato["Devolver 400 Formato de petición inválido."]
CuerpoValido --> |Sí| DetectarAccion["Detectar create, update o delete"]
DetectarAccion --> EsEliminar{"¿Action es delete?"}
EsEliminar --> |Sí| Eliminar["strapiDelete(programas, documentId)"]
EsEliminar --> |No| ValidarPortada["Validar tamaño y MIME de portada"]
ValidarPortada --> PortadaOk{"¿Portada válida?"}
PortadaOk --> |No| Error400Portada["Devolver 400 con error de portada"]
PortadaOk --> |Sí| ConstruirPayload["validateAndBuildProgramaPayload"]
ConstruirPayload --> PayloadOk{"¿Payload válido?"}
PayloadOk --> |No| Error400Payload["Devolver 400 con error de validación"]
PayloadOk --> |Sí| BuscarSlug["findSlugOwner en published y draft"]
BuscarSlug --> SlugLibre{"¿Slug libre o propio?"}
SlugLibre --> |No| Error409["Devolver 409 Ya existe otro curso con el slug."]
SlugLibre --> |Sí| Persistir["strapiCreate o strapiUpdate"]
Persistir --> Exito["Devolver ok, action, programa y publishStatus"]
Eliminar --> ExitoEliminar["Devolver ok y deleted"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [src/lib/cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/lib/cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [tests/cursos-studio-core.test.mjs:57-99](file://tests/cursos-studio-core.test.mjs#L57-L99)

## Persistencia en Strapi y relaciones curriculares

### Content-type programa

El content-type `programa` define:

- `titulo` como string requerido.
- `slug` como UID requerido basado en `titulo`.
- `subtitulo`, `descripcion_corta`, `descripcion`.
- `portada` como media única.
- `marca` como relación manyToOne.
- `modalidad` como enumeración.
- `nivel` y `nivel_acceso` como enumeraciones.
- `requiere_pago` como booleano.
- `precio_cop` como decimal.
- `moneda` como string con valor `COP`.
- `reservas_recurso_slug`.
- `entitlement_requerido`.
- `fuente_externa_tipo` y `fuente_externa_id`.
- `url_vitrina_origen`.
- `certificable` como booleano.
- `horas_certificadas` como entero mayor o igual a cero.
- `minutos_practica_campo` como entero mayor o igual a cero.
- `reglas_certificado_json` como JSON.
- Relación `modulos` oneToMany hacia `modulo`.
- Relación `ediciones` oneToMany hacia `edicion-cohorte`.
- Relación `matriculas` oneToMany hacia `matricula`.
- Relación `recurso_conocimiento` oneToOne.

El content-type usa `draftAndPublish`, por lo que `publishStatus` afecta directamente al estado del documento.

### Relación con modulo

El content-type `modulo` define:

- `titulo` requerido.
- `descripcion`.
- `orden` entero mayor o igual a uno.
- Relación `programa` manyToOne hacia `programa`.
- Relación `lecciones` oneToMany hacia `leccion`.

La relación inversa está definida en `programa.modulos`.

### Relación con leccion

El content-type `leccion` define:

- `titulo` requerido.
- `slug` UID requerido basado en `titulo`.
- `orden` entero mayor o igual a uno.
- `duracion_minutos` entero mayor o igual a uno.
- `nivel_acceso` como enumeración.
- `es_preview_gratis` como booleano.
- `external_lesson_key`.
- Relación `modulo` manyToOne hacia `modulo`.
- Zona dinámica `bloques` con componentes de lección.

La relación inversa está definida en `modulo.lecciones`.

```mermaid
erDiagram
PROGRAMA {
string titulo
uid slug
string subtitulo
text descripcion_corta
richtext descripcion
media portada
enumeration modalidad
enumeration nivel
enumeration nivel_acceso
boolean requiere_pago
decimal precio_cop
string moneda
string reservas_recurso_slug
string url_vitrina_origen
boolean certificable
integer horas_certificadas
integer minutos_practica_campo
json reglas_certificado_json
}
MODULO {
string titulo
text descripcion
integer orden
}
LECCION {
string titulo
uid slug
integer orden
integer duracion_minutos
enumeration nivel_acceso
boolean es_preview_gratis
string external_lesson_key
}
PROGRAMA ||--o{ MODULO : "contiene modulos"
MODULO ||--o{ LECCION : "contiene lecciones"
```

**Fuentes del diagrama**
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

**Fuentes de sección**
- [strapi/src/api/programa/content-types/programa/schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [strapi/src/api/modulo/content-types/modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [strapi/src/api/leccion/content-types/leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

## Análisis de dependencias

El endpoint depende de:

- `auth.ts` para validar la sesión de administrador.
- `cursos-studio-core.mjs` para validar y construir el payload.
- `strapi.ts` para comunicarse con Strapi.
- `categorias-marketplace.mjs` para categorías y portadas por marca.

El núcleo `cursos-studio-core.mjs` importa `categorias-marketplace.mjs`, pero no importa el endpoint. Esta dirección reduce el riesgo de dependencia circular directa entre el endpoint y el núcleo.

Sin embargo, el sistema tiene muchos módulos `.mjs` y `.ts` en `src/lib`. Cualquier import mutuo entre el endpoint y otros núcleos puede generar ciclos difíciles de rastrear. Se recomienda mantener el endpoint como capa fina de orquestación y concentrar la lógica de negocio en `cursos-studio-core.mjs`.

```mermaid
graph LR
Endpoint["programa.ts"] --> Auth["auth.ts"]
Endpoint --> Core["cursos-studio-core.mjs"]
Endpoint --> StrapiLib["strapi.ts"]
Core --> Marketplace["categorias-marketplace.mjs"]
StrapiLib --> Strapi["Strapi API"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/programa.ts:1-5](file://src/pages/api/operacion/cursos/programa.ts#L1-L5)
- [src/lib/cursos-studio-core.mjs:1-3](file://src/lib/cursos-studio-core.mjs#L1-L3)
- [src/lib/strapi.ts:1-3](file://src/lib/strapi.ts#L1-L3)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-5](file://src/pages/api/operacion/cursos/programa.ts#L1-L5)
- [src/lib/cursos-studio-core.mjs:1-3](file://src/lib/cursos-studio-core.mjs#L1-L3)

## Consideraciones de rendimiento

- La búsqueda de slug duplicado ejecuta dos consultas paralelas a Strapi mediante `Promise.all`. Esto reduce latencia frente a llamadas secuenciales.
- Las operaciones de Strapi usan timeouts de diez segundos para lectura y escritura, y veinticinco segundos para subida de archivos.
- La carga de portada se realiza antes de la validación final del payload, lo que evita escribir documentos incompletos.
- El payload se construye una sola vez con `validateAndBuildProgramaPayload`, evitando múltiples transformaciones.
- El endpoint no hace caché local; las respuestas incluyen `Cache-Control: no-store`.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Error 401 Unauthorized

Ocurre cuando `validateAdminSession` devuelve falso. Verifica:

- Que la cookie `formacion_op_session` esté presente.
- Que la sesión exista en Redis.
- Que el token no haya expirado después de veinticuatro horas.

### Error 400 Formato de petición inválido

Ocurre cuando ni JSON ni `multipart/form-data` pueden leerse. Verifica:

- El encabezado `content-type`.
- Que el JSON tenga sintaxis válida.
- Que los campos booleanos lleguen como cadena, número o booleano.

### Error 400 de validación del payload

Ocurre cuando `validateAndBuildProgramaPayload` devuelve `ok: false`. Los casos más comunes son:

- Título menor a tres caracteres.
- Slug menor a tres caracteres.
- Modalidad no válida.
- Precio COP no positivo cuando `requiere_pago` es verdadero.
- URL de vitrina origen con prefijo inválido.
- Horas certificadas negativas.
- Minutos de práctica negativos.

### Error 400 de portada

Ocurre cuando:

- La imagen supera cinco megabytes.
- El MIME no está en `image/jpeg`, `image/png`, `image/webp` o `image/avif`.
- La subida a Strapi falla.

### Error 409 Conflict

Ocurre cuando otro documento, ya sea `published` o `draft`, tiene el mismo slug. Soluciona cambiando el slug o eliminando el documento conflictivo.

### Error 500

Ocurre cuando:

- La eliminación falla.
- La subida de portada falla.
- La creación o actualización en Strapi falla.

El mensaje de error proviene del error lanzado por `strapi.ts` o por Strapi.

### Advertencias sobre dependencias circulares

Mantén el endpoint como capa de orquestación. Evita que `cursos-studio-core.mjs` importe rutas de páginas. Si necesitas compartir lógica, exporta utilidades puras desde el núcleo y reutilízalas desde el endpoint y otras capas.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [src/lib/auth.ts:183-185](file://src/lib/auth.ts#L183-L185)
- [src/lib/cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [src/lib/strapi.ts:99-213](file://src/lib/strapi.ts#L99-L213)

## Conclusión

El endpoint `POST /api/operacion/cursos/programa.ts` es la puerta de entrada segura para gestionar programas formativos. Combina autenticación de operador, soporte dual para JSON y formularios, validación estricta, carga de portada, detección de acción, verificación de slug duplicado y respuesta con estado de publicación. La persistencia ocurre en Strapi mediante el content-type `programa`, con relaciones claras hacia `modulo` y `leccion`. El núcleo `cursos-studio-core.mjs` centraliza la validación y construcción de payloads, lo que facilita pruebas y mantenimiento. Para evitar errores comunes, valida siempre los campos booleanos, respeta el límite de cinco megabytes, acepta solo los MIME permitidos y maneja correctamente los estados `400`, `401`, `409` y `500`.

[Esta sección resume hallazgos sin analizar archivos específicos.]