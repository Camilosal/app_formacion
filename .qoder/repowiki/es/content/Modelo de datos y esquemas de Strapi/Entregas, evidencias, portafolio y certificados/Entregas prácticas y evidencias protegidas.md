# Entregas prácticas y evidencias protegidas

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/aula/entregas.ts](file://src/pages/api/aula/entregas.ts)
- [src/pages/api/evidencias/[entregaId]/archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [strapi/src/api/matricula/content-types/matricula/schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [tests/entregas-validation.test.mjs](file://tests/entregas-validation.test.mjs)
- [tests/evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe el ciclo completo de una **entrega práctica**: desde que un estudiante envía evidencia desde `POST /api/aula/entregas`, hasta que esa evidencia se almacena de forma privada y puede descargarse mediante `GET /api/evidencias/[entregaId]/archivo`.

Una entrega práctica es un registro vinculado a:

- Un **estudiante**, identificado por matrícula.
- Una **lección**.
- Una **versión de recurso** implícita, porque la lección referencia recursos y versiones.
- Un **estado de revisión**: pendiente, aprobada o ajustes solicitados.
- **Metadatos de evaluación**: reflexión metacognitiva, error observado EMT, rúbrica JSON, revisiones pares y metadatos generales.

El almacenamiento privado no es público. Los archivos se escriben bajo `strapi/private-files/evidencias/<subjectKey>/<entregaId>/` y solo se exponen mediante endpoints con autorización explícita. No existen URLs públicas directas a ese contenido.

## Estructura del proyecto

La funcionalidad se distribuye entre dos planos:

| Plano | Responsabilidad | Archivos clave |
|---|---|---|
| BFF Astro (SSR) | Autenticación, validación, escritura de entregables y descarga segura | `src/pages/api/aula/entregas.ts`, `src/pages/api/evidencias/[entregaId]/archivo.ts` |
| Núcleo de dominio | Reglas de formato, tamaño, MIME, ACL y almacenamiento privado | `src/lib/entregas-core.mjs`, `src/lib/evidencias-acl.mjs`, `src/lib/private-storage.mjs` |
| Strapi | Modelo de datos de `entrega-practica` y `matricula` | `strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json`, `strapi/src/api/matricula/content-types/matricula/schema.json` |
| Pruebas | Validación de payload y reglas de acceso | `tests/entregas-validation.test.mjs`, `tests/evidencias-acl.test.mjs` |

```mermaid
graph TB
Estudiante["Estudiante<br/>sesión portal"] --> EndpointEntregas["POST /api/aula/entregas"]
EndpointEntregas --> CoreEntregas["Validación de entrega<br/>entregas-core"]
EndpointEntregas --> StrapiMatricula["Consulta matrícula<br/>Strapi matriculas"]
EndpointEntregas --> StrapiEntregas["Crear o actualizar<br/>entregas-practicas"]
EndpointEntregas --> AlmacenPrivado["Escritura privada<br/>private-storage"]
Descarga["GET /api/evidencias/[entregaId]/archivo"] --> AclEvidencia["ACL de evidencia<br/>evidencias-acl"]
AclEvidencia --> StrapiEntregas
AclEvidencia --> AlmacenPrivado
```

**Fuentes del diagrama**
- [src/pages/api/aula/entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [src/lib/private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

## Componentes principales

### Registro de entrega práctica

El content-type `entrega-practica` define el modelo central. Sus atributos más relevantes son:

| Campo | Tipo | Propósito |
|---|---|---|
| `matricula` | Relación manyToOne | Vincula la entrega a una matrícula activa o completada. |
| `leccion` | Relación manyToOne | Vincula la entrega a una lección concreta. |
| `origen` | Enumeración | Indica si viene de `aula`, `iwagranja_app`, `espacios_plus` o `presencial`. |
| `evidencia_texto` | Texto | Descripción mínima de 10 caracteres cuando no hay archivo ni referencia externa. |
| `archivo` | Media | Campo legado para archivos almacenados en Strapi. |
| `archivo_privado_ruta` | Cadena | Ruta relativa dentro de `strapi/private-files`. |
| `archivo_privado_nombre` | Cadena | Nombre seguro del archivo. |
| `archivo_privado_mime` | Cadena | Tipo MIME detectado o declarado. |
| `archivo_privado_sha256` | Cadena | Hash SHA-256 del contenido. |
| `privacidad` | Enumeración | `privada_titular`, `compartible_anonimizada`, `publicable_autorizada`. |
| `external_practice_ref` | Cadena | Referencia URL válida o ruta interna. |
| `estado_revision` | Enumeración | `pendiente`, `aprobada`, `ajustes_solicitados`. |
| `feedback_instructor` | Texto | Observación del revisor. |
| `reflexion_metacognitiva` | Texto | Reflexión requerida según reglas del programa. |
| `error_observado_emt` | Texto | Error documentado como parte del aprendizaje. |
| `rubrica_evaluacion_json` | JSON | Evaluación LTEM de cuatro niveles. |
| `metadata_json` | JSON | Metadatos generales de evaluación. |
| `revisado_at` | Fecha | Momento de revisión editorial. |
| `proyecto` | Relación manyToOne | Entrega vinculada a un proyecto de usuario. |
| `hito` | Relación manyToOne | Entrega vinculada a un hito. |
| `consentimiento_publicacion_at` | Fecha | Marca temporal de consentimiento de publicación. |
| `consentimiento_revocado_at` | Fecha | Marca temporal de revocación. |
| `autor_alias_publico` | Cadena | Alias visible si la evidencia se publica. |
| `revisiones_pares_json` | JSON | Historial de revisión por pares. |

La matrícula tiene estado `activa` o `completada` como condición mínima para permitir entregas. Estados como `pendiente_pago`, `expirada`, `revocada` o `en_revision` no habilitan la entrega directa por esta vía.

**Fuentes de sección**
- [strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json:1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)
- [strapi/src/api/matricula/content-types/matricula/schema.json:37-48](file://strapi/src/api/matricula/content-types/matricula/schema.json#L37-L48)

### Validación de payload

`validateEntregaPayload` aplica las siguientes reglas:

1. La referencia externa debe ser una URL válida o una ruta interna que comience con `/`.
2. El archivo adjunto no puede superar 10 MB.
3. El MIME debe estar permitido o, como respaldo, la extensión debe estar permitida.
4. Si no hay archivo ni referencia externa, el texto debe tener al menos 10 caracteres.

Los formatos aceptados incluyen PDF, imágenes JPG/PNG/WEBP, Word, Excel, CSV, TXT y ZIP.

**Fuentes de sección**
- [src/lib/entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [tests/entregas-validation.test.mjs:5-51](file://tests/entregas-validation.test.mjs#L5-L51)

### Almacenamiento privado

`writePrivateEvidenciaFile` escribe el archivo bajo:

```
strapi/private-files/evidencias/<subjectKey>/<entregaId>/<uuid>-<nombreSeguro>
```

Las funciones de sanitización aseguran que:

- El segmento `subjectKey` nunca contenga rutas absolutas ni saltos de directorio.
- El nombre del archivo se limpia y limita a 120 caracteres.
- El hash SHA-256 se calcula sobre el buffer real.
- El archivo se crea con permisos restrictivos.

`readPrivateFileSafe` valida antes de leer:

- No hay nulos, barras invertidas ni rutas absolutas.
- No hay segmentos `.` ni `..`.
- El destino está dentro del directorio base real.
- No es enlace simbólico.
- Es un archivo regular existente.

**Fuentes de sección**
- [src/lib/private-storage.mjs:28-47](file://src/lib/private-storage.mjs#L28-L47)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/private-storage.mjs:112-169](file://src/lib/private-storage.mjs#L112-L169)

### Control de acceso a evidencias

`canAccessEvidencia` resuelve quién puede descargar una evidencia:

| Actor | Condición | Resultado |
|---|---|---|
| Sin sesión | Falta autenticación | `401` |
| Estudiante titular | Coincide `documentId` o `subject_key` | `200`, actor `owner` |
| Otro estudiante | Misma entrega pero identidad distinta | `403` |
| Operador sin permiso de revisión | Falta `canReviewEvidencias` | `403` |
| Operador superadmin | Rol `superadmin` | `200`, actor `superadmin_reviewer` |
| Operador con marca permitida | `marca.slug` coincide con `operatorSession.marcas` | `200`, actor `scoped_reviewer` |
| Operador con programa permitido | `programa.slug` coincide con `operatorSession.programas` | `200`, actor `scoped_reviewer` |
| Operador fuera de alcance | Ninguna coincidencia | `403` |

`resolveSubjectKey` prioriza `subject_key`, luego `documentId`, luego `id`, y finalmente devuelve `est_anon`. Nunca usa el correo electrónico como identificador de sujeto.

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [tests/evidencias-acl.test.mjs:17-84](file://tests/evidencias-acl.test.mjs#L17-L84)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador del estudiante"
participant BFF as "BFF Astro<br/>POST /api/aula/entregas"
participant Dominio as "Núcleo de dominio"
participant Strapi as "Strapi PostgreSQL"
participant FS as "Sistema de archivos privado"
Navegador->>BFF : Cookie de sesión portal + formulario JSON o multipart
BFF->>Dominio : validateEntregaPayload
Dominio-->>BFF : ok o error 400
BFF->>Strapi : Obtener matrícula con estudiante y programa
Strapi-->>BFF : matrícula o error
BFF->>BFF : Verificar titularidad y estado activa/completada
BFF->>Strapi : Buscar entrega existente por matrícula y lección
Strapi-->>BFF : Entrega previa o vacío
BFF->>Strapi : Crear o actualizar entrega-practicas
BFF->>FS : writePrivateEvidenciaFile
FS-->>BFF : rutaPrivada, filename, mimeType, sha256
BFF->>Strapi : Actualizar campos archivo_privado_*
BFF-->>Navegador : {ok : true, entrega.documentId, archivoUrl}
```

**Fuentes del diagrama**
- [src/pages/api/aula/entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [src/lib/entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [src/lib/private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

## Análisis detallado de componentes

### Flujo POST /api/aula/entregas

El endpoint acepta dos formas:

- `multipart/form-data` con campos como `matriculaDocumentId`, `leccionDocumentId`, `evidenciaTexto`, `externalPracticeRef`, `reflexionMetacognitiva`, `errorObservadoEmt` y `archivo`.
- JSON con los mismos campos.

El flujo crítico es:

1. Validar sesión portal.
2. Parsear cuerpo.
3. Validar campos obligatorios.
4. Validar payload pedagógico y técnico.
5. Consultar matrícula y verificar titularidad.
6. Verificar estado `activa` o `completada`.
7. Validar reflexión metacognitiva según reglas del programa.
8. Buscar entrega duplicada por matrícula y lección.
9. Rechazar si ya existe entrega `aprobada`.
10. Crear o actualizar entrega con estado `pendiente`.
11. Escribir archivo privado si hay archivo.
12. Actualizar metadatos privados en Strapi.
13. Emitir evento de aprendizaje y notificación.
14. Devolver `entrega.documentId` y `archivoUrl`.

```mermaid
flowchart TD
Inicio["Entrada POST /api/aula/entregas"] --> Sesion{"¿Sesión portal válida?"}
Sesion --> |No| Error401["401 Inicia sesión"]
Sesion --> |Si| Parsear["Parsear JSON o multipart"]
Parsear --> Campos{"¿matriculaDocumentId y leccionDocumentId presentes?"}
Campos --> |No| Error400Campos["400 Campos requeridos"]
Campos --> |Si| ValidarPayload["validateEntregaPayload"]
ValidarPayload --> PayloadOk{"¿Payload válido?"}
PayloadOk --> |No| Error400Payload["400 Formato inválido"]
PayloadOk --> |Si| Matricula["Consultar matrícula"]
Matricula --> Titularidad{"¿Titularidad correcta?"}
Titularidad --> |No| Error403Titular["403 Matrícula no pertenece al estudiante"]
Titularidad --> Estado{"¿Estado activa o completada?"}
Estado --> |No| Error403Estado["403 Matrícula no está activa"]
Estado --> Pedagogico["Validar reflexión y EMT"]
Pedagogico --> Duplicado["Buscar entrega existente"]
Duplicado --> Aprobada{"¿Ya aprobada?"}
Aprobada --> |Si| Error409Duplicado["409 Entrega ya aprobada"]
Aprobada --> |No| Persistir["Crear o actualizar entrega"]
Persistir --> Archivo{"¿Hay archivo?"}
Archivo --> |Si| EscribirPrivado["writePrivateEvidenciaFile"]
Archivo --> |No| Notificar["Notificar y emitir evento"]
EscribirPrivado --> ActualizarMeta["Actualizar archivo_privado_*"]
ActualizarMeta --> Notificar
Notificar --> Respuesta["Respuesta 200 con entrega y archivoUrl"]
```

**Fuentes del diagrama**
- [src/pages/api/aula/entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [src/lib/entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)

### Ejemplos de payload

#### Payload JSON mínimo

```json
{
  "matriculaDocumentId": "mat_1",
  "leccionDocumentId": "lec_1",
  "evidenciaTexto": "Se revisó altura de bebederos y ventilación en galpón 1."
}
```

#### Payload con archivo

```json
{
  "matriculaDocumentId": "mat_1",
  "leccionDocumentId": "lec_1",
  "evidenciaTexto": "Descripción técnica de la evidencia.",
  "externalPracticeRef": "/ubicaciones",
  "reflexionMetacognitiva": "Aprendí a validar criterios antes de ejecutar.",
  "errorObservadoEmt": "Error de conexión en módulo EMT."
}
```

#### Payload multipart/form-data

```text
Content-Type: multipart/form-data; boundary=----FormBoundary

--FormBoundary
Content-Disposition: form-data; name="matriculaDocumentId"

mat_1
--FormBoundary
Content-Disposition: form-data; name="leccionDocumentId"

lec_1
--FormBoundary
Content-Disposition: form-data; name="evidenciaTexto"

Evidencia técnica adjunta.
--FormBoundary
Content-Disposition: form-data; name="archivo"; filename="evidencia.pdf"

[binary]
--FormBoundary--
```

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:31-57](file://src/pages/api/aula/entregas.ts#L31-L57)
- [src/lib/entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

### Respuestas de error comunes

| Código | Contexto | Significado |
|---|---|---|
| `400` | Cuerpo inválido o campos faltantes | Formato de solicitud inválido o campos requeridos ausentes. |
| `400` | Payload pedagógico | Texto demasiado corto sin archivo ni referencia externa. |
| `400` | Archivo rechazado | Tamaño mayor a 10 MB o formato no permitido. |
| `401` | Sin sesión portal | Inicia sesión para enviar tu entrega práctica. |
| `403` | Matrícula incorrecta | La matrícula no pertenece al estudiante autenticado. |
| `403` | Matrícula inactiva | La matrícula no está activa. |
| `409` | Entrega aprobada | Tu entrega práctica en esta lección ya fue aprobada. |
| `500` | Excepción inesperada | Error guardando la entrega práctica. |

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:18-21](file://src/pages/api/aula/entregas.ts#L18-L21)
- [src/pages/api/aula/entregas.ts:55-70](file://src/pages/api/aula/entregas.ts#L55-L70)
- [src/pages/api/aula/entregas.ts:77-82](file://src/pages/api/aula/entregas.ts#L77-L82)
- [src/pages/api/aula/entregas.ts:104-106](file://src/pages/api/aula/entregas.ts#L104-L106)
- [src/pages/api/aula/entregas.ts:219-221](file://src/pages/api/aula/entregas.ts#L219-L221)

### Flujo GET /api/evidencias/[entregaId]/archivo

El endpoint de descarga sigue este orden:

1. Validar `entregaId`.
2. Resolver sesión portal y sesión de operador.
3. Cargar entrega con matrícula, estudiante, programa, marca y campo `archivo`.
4. Aplicar `canAccessEvidencia`.
5. Leer archivo privado si existe `archivo_privado_ruta`.
6. Reenviar archivo legado si existe `archivo.url`.
7. Devolver `404` si no hay archivo disponible.

```mermaid
sequenceDiagram
participant Cliente as "Cliente autorizado"
participant Descarga as "GET /api/evidencias/[entregaId]/archivo"
participant ACL as "canAccessEvidencia"
participant Strapi as "Strapi entregas-practicas"
participant FS as "Sistema de archivos privado"
Cliente->>Descarga : Cookie portal u operador
Descarga->>Strapi : Obtener entrega con matrícula, programa y marca
Strapi-->>Descarga : Entrega o null
Descarga->>ACL : Evaluar titularidad o rol operativo
ACL-->>Descarga : allowed, status, actor
Descarga->>FS : readPrivateFileSafe(rutaPrivada)
FS-->>Descarga : Buffer, filename, mimeType
Descarga-->>Cliente : 200 con archivo binario y cabeceras seguras
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [src/lib/private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)

### Resolución de subject_key y titularidad estudiantil

`resolveSubjectKey` construye un identificador estable para el estudiante:

| Entrada | Salida esperada |
|---|---|
| `{ subject_key: 'sub_123' }` | `sub_123` |
| `{ documentId: 'doc_xyz' }` | `est_doc_xyz` |
| `{ id: 42 }` | `est_id_42` |
| `null` | `est_anon` |

La titularidad se verifica comparando tanto `documentId` como `subject_key`. Esto protege contra casos donde el identificador interno cambie pero el sujeto externo permanezca igual.

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [src/lib/evidencias-acl.mjs:35-49](file://src/lib/evidencias-acl.mjs#L35-L49)
- [tests/evidencias-acl.test.mjs:17-22](file://tests/evidencias-acl.test.mjs#L17-L22)

### Roles operativos por marca, programa o rol editorial

Un operador puede acceder a evidencias si cumple estas condiciones:

1. Tiene `canReviewEvidencias === true`.
2. Es `superadmin`, o bien su `marcas` incluye la marca del programa, o su `programas` incluye el slug del programa.

Si falla cualquiera de estas condiciones, el acceso se niega con `403`.

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:51-72](file://src/lib/evidencias-acl.mjs#L51-L72)
- [tests/evidencias-acl.test.mjs:44-84](file://tests/evidencias-acl.test.mjs#L44-L84)

### Estados editoriales aplicables

El estado de revisión evoluciona así:

| Estado | Significado |
|---|---|
| `pendiente` | Entrega recién enviada o reabierta tras ajustes. |
| `aprobada` | Cumple los umbrales pedagógicos y técnicos. |
| `ajustes_solicitados` | Requiere corrección por falta de ejecución, seguridad o documentación. |

La rúbrica de cuatro niveles sugiere automáticamente `aprobada` o `ajustes_solicitados` según los niveles obtenidos en diagnóstico, ejecución, gestión de errores y documentación.

**Fuentes de sección**
- [strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json:59-63](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L59-L63)
- [src/lib/kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Retención y protección de archivos

Las reglas de retención y protección están implementadas en el almacenamiento privado:

- El directorio base proviene de `PRIVATE_FILES_DIR` o `/app/private-files`.
- Las rutas se normalizan y se rechazan rutas absolutas, enlaces simbólicos y saltos de directorio.
- Los archivos se crean con modo `0o640`.
- Los directorios se crean con modo `0o750`.
- El nombre original se reemplaza por un UUID más un nombre seguro.
- El hash SHA-256 queda registrado en `archivo_privado_sha256`.

Esto hace que la retención sea determinista por entrega y verificable por hash, aunque el nombre físico cambie.

**Fuentes de sección**
- [src/lib/private-storage.mjs:5-5](file://src/lib/private-storage.mjs#L5-L5)
- [src/lib/private-storage.mjs:49-74](file://src/lib/private-storage.mjs#L49-L74)
- [src/lib/private-storage.mjs:112-135](file://src/lib/private-storage.mjs#L112-L135)

### Consentimiento implícito al entregar una práctica

Al crear una entrega, el sistema establece:

- `privacidad: 'privada_titular'`.
- `archivo_privado_ruta`, `archivo_privado_nombre`, `archivo_privado_mime` y `archivo_privado_sha256` cuando hay archivo.

Esto implica que el estudiante acepta que la evidencia se almacene de forma privada y vinculada a su identidad operativa. La publicación explícita requiere un consentimiento adicional gestionado por el endpoint de consentimiento de portafolio.

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:108-118](file://src/pages/api/aula/entregas.ts#L108-L118)
- [src/pages/api/aula/entregas.ts:156-164](file://src/pages/api/aula/entregas.ts#L156-L164)
- [strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json:51-55](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L51-L55)

### Errores comunes

| Error | Causa probable | Acción recomendada |
|---|---|---|
| Entrega duplicada | Ya existe entrega `aprobada` para esa matrícula y lección. | No reenviar. Solicitar revisión o esperar ajustes solicitados. |
| Archivo corrupto o ilegible | MIME inconsistente, extensión no permitida o archivo dañado. | Verificar extensión, tamaño y contenido antes de subir. |
| Acceso cruzado entre estudiantes | Otro estudiante intenta descargar otra evidencia. | Usar la propia sesión portal o solicitar acceso editorial con alcance correcto. |
| `403` por operador fuera de alcance | Operador sin `canReviewEvidencias` o sin marca/programa permitido. | Asignar rol editorial con marcas o programas correspondientes. |
| `404` sin archivo | Entrega válida pero sin `archivo_privado_ruta` ni `archivo.url`. | Confirmar que la entrega incluyó archivo o referencia legada. |
| `500` | Excepción inesperada en Strapi o sistema de archivos. | Revisar logs del BFF y permisos de `strapi/private-files`. |

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:104-106](file://src/pages/api/aula/entregas.ts#L104-L106)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:54-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L54-L60)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:108-111](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L108-L111)
- [src/lib/private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

## Análisis de dependencias

```mermaid
graph LR
EntregasAPI["POST /api/aula/entregas"] --> CoreEntregas["entregas-core"]
EntregasAPI --> AclEvidencia["evidencias-acl"]
EntregasAPI --> PrivateStorage["private-storage"]
EntregasAPI --> StrapiCore["strapi helpers"]
DescargaAPI["GET /api/evidencias/[entregaId]/archivo"] --> AclEvidencia
DescargaAPI --> PrivateStorage
DescargaAPI --> StrapiCore
AclEvidencia --> PrivateStorage
```

**Fuentes del diagrama**
- [src/pages/api/aula/entregas.ts:1-9](file://src/pages/api/aula/entregas.ts#L1-L9)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-6](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L6)
- [src/lib/evidencias-acl.mjs:1-1](file://src/lib/evidencias-acl.mjs#L1-L1)
- [src/lib/private-storage.mjs:1-3](file://src/lib/private-storage.mjs#L1-L3)

**Fuentes de sección**
- [src/pages/api/aula/entregas.ts:1-9](file://src/pages/api/aula/entregas.ts#L1-L9)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-6](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L6)

## Consideraciones de rendimiento

- El límite de 10 MB evita cargas excesivas en memoria y disco.
- El hash SHA-256 se calcula una sola vez durante la escritura.
- La búsqueda de entrega duplicada usa filtros por matrícula y lección con paginación limitada a un registro.
- La lectura privada valida ruta antes de abrir el descriptor de archivo.
- Las respuestas usan `Cache-Control: private, no-store` para evitar caché compartido de evidencia.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Diagnóstico rápido

1. Verifica que la cookie portal contenga `estudianteDocumentId` y `subjectKey`.
2. Confirma que la matrícula tenga estado `activa` o `completada`.
3. Verifica que la entrega exista y pertenezca a la misma matrícula.
4. Comprueba que `archivo_privado_ruta` apunte a un archivo real dentro de `strapi/private-files`.
5. Revisa que el operador tenga `canReviewEvidencias` y alcance por marca o programa.

### Respuestas de error en descarga

| Respuesta | Causa | Solución |
|---|---|---|
| `400` | Falta `entregaId`. | Incluir el identificador en la URL. |
| `401` | Sin sesión portal ni operador. | Autenticarse como estudiante o operador autorizado. |
| `403` | ACL denegada. | Verificar titularidad o alcance editorial. |
| `404` | Entrega no encontrada o sin archivo. | Confirmar existencia y adjunto. |
| `500` | Error interno. | Revisar logs y permisos de sistema de archivos. |

**Fuentes de sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-18](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L18)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:26-31](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L26-L31)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:47-52](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L47-L52)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:54-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L54-L60)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:112-117](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L112-L117)

## Conclusión

El sistema de entregas prácticas separa claramente tres responsabilidades:

1. **Validación pedagógica y técnica** mediante `entregas-core`.
2. **Control de acceso basado en identidad y rol** mediante `evidencias-acl`.
3. **Almacenamiento privado seguro** mediante `private-storage`.

La entrega comienza como un registro pendente, se protege mediante rutas sanitizadas y hashes SHA-256, y solo se expone mediante endpoints autorizados. El consentimiento implícito al entregar mantiene la privacidad por defecto, mientras que la publicación explícita requiere un consentimiento adicional. Este diseño protege contra accesos cruzados, entregas duplicadas aprobadas y exposición accidental de evidencia estudiantil.

[Esta sección resume hallazgos sin analizar archivos específicos.]