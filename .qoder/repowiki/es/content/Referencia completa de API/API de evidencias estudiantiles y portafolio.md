# API de evidencias estudiantiles y portafolio

<cite>
**Archivos referenciados en este documento**
- [archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [kh-xapi.ts](file://src/lib/kh-xapi.ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#análisis-detallado-por-endpoint)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe tres puntos de entrada del BFF Astro que exponen evidencias estudiantiles y el consentimiento del portafolio:

- `GET /api/evidencias/[entregaId]/archivo`: descarga protegida para el titular o un operador autorizado.
- `GET /api/portafolio/evidencias/[entregaId]/archivo`: descarga pública solo cuando la evidencia cumple con las reglas de portafolio abierto y consentimiento explícito.
- `POST /api/mi-aprendizaje/evidencias/consentimiento`: actualización del consentimiento de publicación por parte del estudiante titular.

El sistema opera como dos entornos separados: un BFF Astro 7 en servidor renderizado y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Los archivos privados no son URLs públicas; residen en `/app/private-files` y solo se sirven mediante estos endpoints con control de acceso.

La regla AJ-10 exige que una sesión de operador no otorgue acceso automático a todas las evidencias. El acceso debe validarse contra titularidad estudiantil o, en caso de operador, contra rol, marca, programa y responsabilidad de revisión.

## Estructura del proyecto

Los tres endpoints viven bajo `src/pages/api`, siguiendo la convención de rutas de Astro. La lógica de seguridad está centralizada en módulos reutilizables:

| Ruta | Propósito | Autenticación | Autorización principal |
|---|---|---|---|
| `GET /api/evidencias/[entregaId]/archivo` | Descargar evidencia privada | Sesión estudiantil u operador | Titularidad o revisor con alcance |
| `GET /api/portafolio/evidencias/[entregaId]/archivo` | Servir evidencia pública del portafolio | Ninguna | Consentimiento público vigente |
| `POST /api/mi-aprendizaje/evidencias/consentimiento` | Actualizar privacidad de evidencia | Sesión estudiantil | Solo el titular puede cambiar su propio consentimiento |

```mermaid
graph TB
Cliente["Cliente<br/>navegador o cliente externo"]
Nginx["Nginx<br/>perímetro y cabeceras"]
Astro["BFF Astro SSR<br/>rutas API"]
Acl["evidencias-acl.mjs<br/>regla AJ-10"]
Portfolio["kh-portfolio-core.mjs<br/>consentimiento y portafolio"]
Storage["private-storage.mjs<br/>archivos privados"]
Strapi["Strapi 5<br/>PostgreSQL"]
Redis["Redis<br/>sesiones"]
Cliente --> Nginx
Nginx --> Astro
Astro --> Acl
Astro --> Portfolio
Astro --> Storage
Astro --> Strapi
Astro --> Redis
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

## Componentes principales

### Endpoint de descarga protegida

El endpoint `GET /api/evidencias/[entregaId]/archivo` valida primero el identificador de entrega, luego carga simultáneamente la sesión estudiantil y la sesión de operador. Si ninguna existe, devuelve `401`. Después consulta la entrega en Strapi, aplica la regla AJ-10 y finalmente sirve el archivo desde almacenamiento privado o hace proxy hacia Strapi.

Las cabeceras incluyen `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff` para evitar caché compartido y detección forzada de tipo MIME.

**Fuentes de sección**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)

### Endpoint de portafolio público

El endpoint `GET /api/portafolio/evidencias/[entregaId]/archivo` no requiere sesión. Su protección es semántica: solo permite servir el archivo si la evidencia está aprobada, tiene nivel de privacidad público y el consentimiento de publicación sigue vigente. Usa `Cache-Control: no-store` y `Content-Disposition: inline` porque el contenido forma parte de la vista pública del portafolio.

**Fuentes de sección**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

### Endpoint de consentimiento

El endpoint `POST /api/mi-aprendizaje/evidencias/consentimiento` requiere sesión estudiantil. Resuelve la identidad del estudiante, valida que sea el titular de la entrega, normaliza el nivel de privacidad y actualiza el registro en Strapi. Luego emite un evento de aprendizaje para auditoría.

**Fuentes de sección**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)

### Módulo ACL de evidencias

El módulo `canAccessEvidencia` implementa la regla AJ-10. Devuelve un objeto con `allowed`, `status` y, cuando corresponde, `actor` o `reason`. Las decisiones clave son:

- Sin sesión: `401`.
- Titular coincide por documento o `subject_key`: `200` como propietario.
- Operador sin `canReviewEvidencias`: `403`.
- Superadministrador: `200`.
- Revisor con coincidencia de marca o programa: `200`.
- Revisor fuera de alcance: `403`.
- Otro estudiante: `403`.

**Fuentes de sección**
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

### Almacenamiento privado

El módulo `private-storage.mjs` define el directorio base por defecto `/app/private-files`, sanitiza segmentos y nombres de archivo, resuelve rutas seguras y lee archivos sin permitir escape de directorio ni enlaces simbólicos. La escritura de evidencias usa la estructura `evidencias/<subjectKey>/<entregaId>/`.

**Fuentes de sección**
- [private-storage.mjs:5-109](file://src/lib/private-storage.mjs#L5-L109)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Sesiones

La sesión estudiantil vive en `formacion_session` y la sesión de operador en `formacion_op_session`. Ambas usan Redis como almacén de sesiones. La sesión de operador incluye rol, marcas, programas y el campo `canReviewEvidencias` usado por AJ-10.

**Fuentes de sección**
- [auth.ts:6-19](file://src/lib/auth.ts#L6-L19)
- [auth.ts:147-181](file://src/lib/auth.ts#L147-L181)
- [portal-auth.ts:10-25](file://src/lib/portal-auth.ts#L10-L25)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "BFF Astro"
participant Auth as "Sesión"
participant Strapi as "Strapi"
participant Acl as "ACL AJ-10"
participant Storage as "Almacenamiento privado"
Cliente->>Astro : GET /api/evidencias/[entregaId]/archivo
Astro->>Auth : getPortalSession + getAdminSession
Auth-->>Astro : portalSession o operatorSession
Astro->>Strapi : obtener entrega con matrícula y archivo
Strapi-->>Astro : entrega
Astro->>Acl : canAccessEvidencia(entrega, portalSession, operatorSession)
Acl-->>Astro : allowed, status, actor
alt Acceso permitido
Astro->>Storage : readPrivateFileSafe
Storage-->>Astro : buffer, nombre, MIME
Astro-->>Cliente : 200 con archivo binario
else Acceso denegado
Astro-->>Cliente : 401 o 403
end
```

**Fuentes del diagrama**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:76-109](file://src/lib/private-storage.mjs#L76-L109)

## Análisis detallado por endpoint

### GET /api/evidencias/[entregaId]/archivo

#### Contrato

| Elemento | Valor |
|---|---|
| Método | `GET` |
| Ruta | `/api/evidencias/[entregaId]/archivo` |
| Parámetro de ruta | `entregaId` (cadena, requerido) |
| Autenticación | Cookie `formacion_session` o `formacion_op_session` |
| Respuesta exitosa | `200` con cuerpo binario |
| Sin sesión | `401` |
| Sin permiso | `403` |
| Entrega no encontrada | `404` |
| Archivo no disponible | `404` |
| Error interno | `500` |

#### Flujo de autorización

```mermaid
flowchart TD
Inicio["Entrada al endpoint"] --> ValidarId["Validar entregaId"]
ValidarId --> CargarSesiones["Cargar sesión estudiantil y sesión de operador"]
CargarSesiones --> TieneSesion{"¿Existe alguna sesión?"}
TieneSesion --> |No| NoAutenticado["401 Autenticación requerida"]
TieneSesion --> |Sí| ObtenerEntrega["Consultar entrega en Strapi"]
ObtenerEntrega --> EntregaOk{"¿Entrega encontrada?"}
EntregaOk --> |No| NoEncontrada["404 Entrega no encontrada"]
EntregaOk --> |Sí| AplicarAcl["Aplicar regla AJ-10"]
AplicarAcl --> Permiso{"¿Acceso permitido?"}
Permiso --> |No| SinPermiso["403 Falta de permiso"]
Permiso --> |Sí| OrigenPrivado{"¿Ruta privada presente?"}
OrigenPrivado --> |Sí| LeerArchivo["Leer archivo privado seguro"]
OrigenPrivado --> |No| OrigenStrapi{"¿URL de archivo en Strapi?"}
OrigenStrapi --> |Sí| ProxyStrapi["Hacer proxy al archivo de Strapi"]
OrigenStrapi --> |No| SinArchivo["404 Sin archivo adjunto"]
LeerArchivo --> Respuesta["200 Binario con cabeceras de descarga"]
ProxyStrapi --> Respuesta
```

**Fuentes del diagrama**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)

#### Ejemplos de respuesta

| Escenario | Código | Cuerpo esperado |
|---|---|---|
| ID faltante | `400` | Texto indicando que el ID de entrega es requerido |
| Sin sesión | `401` | Texto indicando autenticación requerida |
| Titular autorizado | `200` | Binario del archivo con `Content-Disposition: attachment` |
| Operador sin permiso | `403` | Texto indicando falta de permisos |
| Entrega no encontrada | `404` | Texto indicando entrega no encontrada |
| Archivo no disponible | `404` | Texto indicando archivo no disponible en origen |
| Error interno | `500` | Mensaje de error genérico |

#### Tabla de decisiones de ACL para este endpoint

| Condición | Resultado | Código | Actor o razón |
|---|---|---|---|
| Sin sesión estudiantil ni operador | Denegado | `401` | `unauthenticated` |
| Titular coincide por `documentId` o `subject_key` | Permitido | `200` | `owner` |
| Operador sin `canReviewEvidencias` | Denegado | `403` | `operator_without_review_permission` |
| Operador con rol `superadmin` | Permitido | `200` | `superadmin_reviewer` |
| Operador con coincidencia de marca | Permitido | `200` | `scoped_reviewer` |
| Operador con coincidencia de programa | Permitido | `200` | `scoped_reviewer` |
| Operador fuera de marca y programa | Denegado | `403` | `operator_out_of_scope` |
| Otro estudiante | Denegado | `403` | `not_owner` |

**Fuentes de sección**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

### GET /api/portafolio/evidencias/[entregaId]/archivo

#### Contrato

| Elemento | Valor |
|---|---|
| Método | `GET` |
| Ruta | `/api/portafolio/evidencias/[entregaId]/archivo` |
| Parámetro de ruta | `entregaId` (cadena, requerido) |
| Autenticación | Ninguna |
| Respuesta exitosa | `200` con cuerpo binario |
| Evidencia privada o consentimiento revocado | `403` |
| Evidencia no encontrada | `404` |
| Archivo no disponible | `404` |
| Error interno | `500` |

#### Reglas de portafolio público

El archivo público solo se sirve cuando:

1. La entrega existe.
2. El estado de revisión es `aprobada`.
3. El nivel de privacidad es `publicable_autorizada` o `compartible_anonimizada`.
4. El consentimiento de publicación no ha sido revocado después de su concesión.
5. Para archivos privados, el nivel debe ser `publicable_autorizada`.

```mermaid
flowchart TD
Entrada["Entrada al endpoint público"] --> IdOk{"¿entregaId válido?"}
IdOk --> |No| BadRequest["400 ID requerido"]
IdOk --> |Sí| Buscar["Buscar entrega en Strapi"]
Buscar --> Encontrada{"¿Entrega encontrada?"}
Encontrada --> |No| NotFound["404 Evidencia no encontrada"]
Encontrada --> |Sí| Publico{"¿Autorizado públicamente?"}
Publico --> |No| Forbidden["403 Privado o consentimiento revocado"]
Publico --> |Sí| Origen{"¿Origen privado o URL externa?"}
Origen --> |Privado| LeerPrivado["Leer archivo privado"]
Origen --> |URL externa| Proxy["Proxy a Strapi"]
LeerPrivado --> Exito["200 Inline"]
Proxy --> Exito
```

**Fuentes del diagrama**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

#### Ejemplos de respuesta

| Escenario | Código | Cabecera destacada |
|---|---|---|
| Evidencia privada | `403` | `Cache-Control: no-store` |
| Evidencia pública con archivo | `200` | `Content-Disposition: inline` |
| Evidencia pública sin archivo | `404` | `Cache-Control: no-store` |

**Fuentes de sección**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

### POST /api/mi-aprendizaje/evidencias/consentimiento

#### Contrato

| Elemento | Valor |
|---|---|
| Método | `POST` |
| Ruta | `/api/mi-aprendizaje/evidencias/consentimiento` |
| Autenticación | Cookie `formacion_session` |
| Cuerpo JSON | `entregaDocumentId`, `privacidad`, `autorAliasPublico` opcional |
| Respuesta exitosa | `200` con `ok`, `entregaDocumentId` y `action` |
| Sin sesión | `401` |
| JSON inválido | `400` |
| Campos faltantes | `400` |
| No es titular | `403` |
| Nivel de privacidad inválido | `400` |
| Error interno | `500` |

#### Flujo de consentimiento

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Api as "Endpoint de consentimiento"
participant Identidad as "Resolución de identidad"
participant Strapi as "Strapi"
participant Portafolio as "Validación de portafolio"
participant XAPI as "Evento de aprendizaje"
Estudiante->>Api : POST consentimiento
Api->>Api : Validar cookie formacion_session
Api->>Identidad : resolveStudentIdentity
Identidad-->>Api : subjectKey
Api->>Strapi : Obtener entrega
Strapi-->>Api : entrega
Api->>Portafolio : validatePortfolioConsentUpdate
Portafolio-->>Api : decision.ok, action, patch
Api->>Strapi : strapiUpdate con patch
Api->>XAPI : emitLearningEvent
XAPI-->>Api : ok
Api-->>Estudiante : {ok, entregaDocumentId, action, ...patch}
```

**Fuentes del diagrama**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)

#### Niveles de privacidad

| Nivel | Significado | Acción | Campos actualizados |
|---|---|---|---|
| `privada_titular` | Solo titular y revisores autorizados | Revocar | `privacidad`, `consentimiento_revocado_at`, `autor_alias_publico` nulo |
| `compartible_anonimizada` | Portafolio abierto anónimo | Conceder | `privacidad`, `consentimiento_publicacion_at`, `consentimiento_revocado_at` nulo |
| `publicable_autorizada` | Portafolio abierto con atribución | Conceder | `privacidad`, `consentimiento_publicacion_at`, `consentimiento_revocado_at` nulo, `autor_alias_publico` |

#### Ejemplo de solicitud

```json
{
  "entregaDocumentId": "ent_1",
  "privacidad": "publicable_autorizada",
  "autorAliasPublico": "Participante del Hub"
}
```

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "entregaDocumentId": "ent_1",
  "action": "granted",
  "privacidad": "publicable_autorizada",
  "consentimiento_publicacion_at": "2026-01-01T00:00:00.000Z",
  "consentimiento_revocado_at": null,
  "autor_alias_publico": "Participante del Hub"
}
```

#### Ejemplo de respuesta de error por titularidad

```json
{
  "ok": false,
  "error": "Solo la persona titular puede cambiar el consentimiento de esta evidencia."
}
```

**Fuentes de sección**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

## Análisis de dependencias

```mermaid
graph LR
Endpoints["Endpoints de evidencias"]
PortalAuth["portal-auth.ts"]
AdminAuth["auth.ts"]
Acl["evidencias-acl.mjs"]
Portfolio["kh-portfolio-core.mjs"]
Projects["kh-projects-loader.ts"]
Xapi["kh-xapi.ts"]
Storage["private-storage.mjs"]
Downloads["downloads-acl.mjs"]
Strapi["strapi.ts"]
Endpoints --> PortalAuth
Endpoints --> AdminAuth
Endpoints --> Acl
Endpoints --> Portfolio
Endpoints --> Storage
Endpoints --> Strapi
Endpoints --> Projects
Endpoints --> Xapi
Portfolio --> Acl
Projects --> Acl
Storage --> Strapi
Downloads --> Strapi
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Acoplamiento y cohesión

- Los endpoints dependen directamente de `evidencias-acl.mjs` para AJ-10.
- El flujo de portafolio depende de `kh-portfolio-core.mjs`, que a su vez reutiliza `resolveSubjectKey` del mismo módulo ACL.
- El almacenamiento privado está desacoplado del endpoint mediante `readPrivateFileSafe`, lo que facilita pruebas y mantenimiento.
- La sesión estudiantil y la de operador están aisladas en `portal-auth.ts` y `auth.ts`, evitando mezclar planos de autenticación.

### Dependencias externas

- Strapi se usa para consultar y actualizar entregas, estudiantes y eventos de aprendizaje.
- Redis almacena sesiones de estudiante y operador.
- El sistema de archivos local sirve archivos privados bajo `/app/private-files`.

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Consideraciones de rendimiento

- Las consultas a Strapi se realizan con `populate` selectivo para evitar cargas innecesarias.
- La lectura de archivos privados usa buffers en memoria; para archivos muy grandes, considerar streaming futuro si el consumo de memoria crece.
- Las cabeceras `Cache-Control: private, no-store` o `no-store` evitan caché compartido de contenido sensible.
- La detección de MIME se basa en extensión y vuelve a `application/octet-stream` cuando no hay coincidencia conocida.
- Las sesiones expiran en 24 horas para operadores y 7 días para estudiantes, reduciendo la presión sobre Redis.

[Esta sección ofrece orientación general y no analiza líneas específicas de código]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401` en descarga protegida | Cookie `formacion_session` o `formacion_op_session` ausente o expirada | Verificar inicio de sesión y renovación de sesión en Redis |
| `403` en descarga protegida | Titular incorrecto o operador sin `canReviewEvidencias` | Revisar `documentId`, `subject_key`, rol, marca y programa |
| `403` en portafolio público | Consentimiento revocado o nivel no público | Verificar `privacidad`, `consentimiento_publicacion_at` y `consentimiento_revocado_at` |
| `404` sin archivo | Entrega sin `archivo_privado_ruta` ni `archivo.url` | Confirmar subida de evidencia y persistencia en Strapi |
| `403` ruta inválida | Ruta absoluta, `\0`, `..`, enlace simbólico o salida del directorio base | Revisar `archivo_privado_ruta` y permisos de `/app/private-files` |
| `500` genérico | Error inesperado en Strapi, Redis o sistema de archivos | Revisar logs del BFF y disponibilidad de Strapi y Redis |

### Auditoría de acceso

El cambio de consentimiento emite un evento de aprendizaje con:

- `actorSubjectKey`: identidad del estudiante.
- `verb`: `accessed`.
- `objectType`: `entrega-practica`.
- `objectId`: identificador de la entrega.
- `channel`: `portal_web`.
- `result.consentAction`: `granted` o `revoked`.
- `result.privacidad`: nivel objetivo.
- `estudianteDocumentId`: identificador de matrícula.

Esto permite reconstruir quién cambió el consentimiento, cuándo y hacia qué nivel, incluso si la escritura en Strapi falla parcialmente antes del evento.

**Fuentes de sección**
- [consentimiento.ts:64-75](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L64-L75)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)

## Conclusión

Los tres endpoints cumplen con la regla AJ-10 al separar claramente titularidad estudiantil y alcance de operador. La descarga protegida exige sesión y valida propiedad o revisión con alcance. El endpoint público del portafolio no confía en cookies; confía en el estado de aprobación y consentimiento de la entrega. El consentimiento es exclusivo del titular y queda registrado tanto en Strapi como en el evento de aprendizaje.

El diseño mantiene los archivos privados fuera de rutas públicas, sanitiza rutas y nombres, y utiliza cabeceras restrictivas para minimizar riesgos de exposición accidental.

## Apéndices

### Resumen de códigos HTTP

| Código | Significado | Dónde aparece |
|---|---|---|
| `200` | Éxito | Descarga permitida, consentimiento actualizado |
| `400` | Solicitud inválida | ID faltante, JSON inválido, campos faltantes, nivel de privacidad inválido |
| `401` | No autenticado | Sin sesión estudiantil u operador |
| `403` | No autorizado | Falta de permiso, consentimiento revocado, ruta inválida, no titular |
| `404` | No encontrado | Entrega no encontrada, archivo no disponible |
| `500` | Error interno | Fallo inesperado en servicio o sistema de archivos |

### Referencias normativas del repositorio

- La regla AJ-10 se documenta como protección granular de evidencias por titularidad, rol, marca, programa y responsabilidad de revisión.
- El almacenamiento privado y la exposición exclusiva por endpoint están definidos como decisión de arquitectura.
- El consentimiento público del portafolio debe ser explícito, revocable y con efecto inmediato.

[Esta sección resume contexto normativo existente sin analizar líneas específicas de código]