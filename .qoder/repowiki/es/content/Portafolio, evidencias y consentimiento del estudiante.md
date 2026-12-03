# Portafolio, evidencias y consentimiento del estudiante

<cite>
**Archivos referenciados en este documento**
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/pages/api/evidencias/[entregaId]/archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [src/lib/kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [tests/evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con evidencias](#estructura-del-proyecto-relacionada-con-evidencias)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Privacidad, retención y eliminación segura](#privacidad-retención-y-eliminación-segura)
10. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema gestiona tres aspectos críticos del portafolio estudiantil:

- **Resolución de `subject_key`**: cómo se determina la identidad técnica del estudiante sin exponer correos electrónicos ni identificadores internos directamente como rutas.
- **Validación de titularidad estudiantil**: cómo se comprueba que una entrega pertenece al estudiante autenticado o a un operador autorizado.
- **Autorización por rol, marca o programa**: cómo los operadores revisores acceden solo a las evidencias dentro de su ámbito editorial.
- **Descarga protegida de evidencias**: cómo funcionan los endpoints `/api/evidencias/[entregaId]/archivo` y `/api/portafolio/evidencias/[entregaId]/archivo`.
- **Consentimiento público**: cómo el estudiante autoriza, revoca o modifica la publicación anónima o atribuida de su evidencia.
- **Almacenamiento privado**: dónde viven los archivos bajo `strapi/private-files/evidencias/<subjectKey>/<entregaId>/` y cómo la lógica de almacenamiento protege contra rutas inseguras.

El sistema no expone URLs públicas directas a `strapi/private-files`. El acceso siempre pasa por el BFF Astro, que valida sesión, ACL y política de privacidad antes de leer el archivo.

## Estructura del proyecto relacionada con evidencias

Las evidencias se gestionan desde dos planos:

| Plano | Responsable | Ruta principal | Propósito |
|---|---|---|---|
| Descarga privada | BFF Astro | `src/pages/api/evidencias/[entregaId]/archivo.ts` | Descargar evidencia para el titular o un revisor autorizado. |
| Descarga pública controlada | BFF Astro | `src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts` | Servir evidencia pública solo cuando el portafolio lo permite explícitamente. |
| Consentimiento | BFF Astro | `src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts` | Registrar permiso del estudiante para compartir su evidencia. |
| Política de acceso | Biblioteca JS | `src/lib/evidencias-acl.mjs` | Resolver `subject_key`, titularidad y autorización por rol, marca o programa. |
| Almacenamiento privado | Biblioteca JS | `src/lib/private-storage.mjs` | Sanitizar rutas, nombres MIME, escribir y leer archivos fuera de directorios públicos. |
| Lógica de portafolio | Biblioteca JS | `src/lib/kh-portfolio-core.mjs` | Niveles de privacidad, revisión entre pares y decisión de publicación pública. |
| Sesiones de estudiante | Biblioteca TS | `src/lib/portal-auth.ts` | Sesión Redis con `estudianteDocumentId`, `subjectKey`, email y nombre. |
| Sesiones de operador | Biblioteca TS | `src/lib/auth.ts` | Sesión Redis con rol, marcas, programas y `canReviewEvidencias`. |
| Identidad estudiantil | Biblioteca TS | `src/lib/kh-projects-loader.ts` | Resuelve identidad por `documentId`, `subjectKey` o email. |

```mermaid
graph TB
Cliente["Cliente<br/>Navegador o cliente externo"] --> Bff["BFF Astro<br/>Rutas API"]
Bff --> Acl["evidencias-acl.mjs<br/>Titularidad y ACL"]
Bff --> Storage["private-storage.mjs<br/>Lectura segura"]
Bff --> Portfolio["kh-portfolio-core.mjs<br/>Privacidad y portafolio"]
Bff --> PortalAuth["portal-auth.ts<br/>Sesión estudiante"]
Bff --> AdminAuth["auth.ts<br/>Sesión operador"]
Bff --> Strapi["Strapi<br/>entregas-practicas"]
Strapi --> PrivateFiles["strapi/private-files<br/>evidencias por subject_key"]
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

## Componentes principales

### Resolución de `subject_key`

La función `resolveSubjectKey` aplica un orden estricto:

1. Usa `subject_key` si es una cadena válida.
2. Si no existe, usa `documentId` con prefijo `est_`.
3. Si tampoco existe, usa `id` con prefijo `est_id_`.
4. Si nada funciona, devuelve `est_anon`.

Los valores se pasan por `sanitizeSegment`, que elimina caracteres peligrosos, convierte a minúsculas, corta cadenas largas y nunca permite `.` o `..` como segmento final. Esto evita inyección de ruta y hace que `subject_key` sea seguro para construir carpetas privadas.

La prueba unitaria confirma que `subject_key` tiene prioridad sobre `documentId`, `id` y correo electrónico.

**Fuentes de la sección**
- [src/lib/evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [src/lib/private-storage.mjs:28-38](file://src/lib/private-storage.mjs#L28-L38)
- [tests/evidencias-acl.test.mjs:17-22](file://tests/evidencias-acl.test.mjs#L17-L22)

### Validación de titularidad estudiantil

`canAccessEvidencia` decide si una descarga debe permitirse. La lógica básica es:

- Sin entrega válida, devuelve `404 not_found`.
- Sin sesión de portal ni de operador, devuelve `401 unauthenticated`.
- Para el estudiante titular, compara `documentId` o `subject_key` entre la matrícula y la sesión.
- Si coincide, devuelve `allowed: true` con actor `owner`.
- Si otro estudiante intenta acceder, devuelve `403 not_owner`.

**Fuentes de la sección**
- [src/lib/evidencias-acl.mjs:26-49](file://src/lib/evidencias-acl.mjs#L26-L49)
- [tests/evidencias-acl.test.mjs:24-42](file://tests/evidencias-acl.test.mjs#L24-L42)

### Autorización de operadores por rol, marca o programa

Los operadores son sesiones administrativas separadas de las sesiones de estudiante. La autorización sigue este orden:

1. Si `operatorSession.canReviewEvidencias` no es `true`, deniega con `403 operator_without_review_permission`.
2. Si el rol es `superadmin`, permite acceso inmediato.
3. Si el rol es `revisor` u `operador`, compara `marcas` o `programas` con la matrícula de la entrega.
4. Si ninguna coincidencia ocurre, deniega con `403 operator_out_of_scope`.

Los valores de `marcas` y `programas` se normalizan a minúsculas y se comparan con los slugs de `matricula.programa.marca.slug` y `matricula.programa.slug`.

**Fuentes de la sección**
- [src/lib/evidencias-acl.mjs:51-73](file://src/lib/evidencias-acl.mjs#L51-L73)
- [src/lib/auth.ts:12-19](file://src/lib/auth.ts#L12-L19)
- [src/lib/auth.ts:147-181](file://src/lib/auth.ts#L147-L181)
- [tests/evidencias-acl.test.mjs:44-84](file://tests/evidencias-acl.test.mjs#L44-L84)

### Endpoints de descarga protegida

#### `/api/evidencias/[entregaId]/archivo`

Este endpoint sirve la evidencia privada. Su flujo es:

1. Valida que exista `entregaId`.
2. Carga simultáneamente la sesión de portal y la sesión de operador.
3. Si no hay ninguna sesión, responde `401`.
4. Consulta `entregas-practicas` con matrícula, programa, marca y archivo.
5. Aplica `canAccessEvidencia`.
6. Si hay `archivo_privado_ruta`, lee desde `DEFAULT_PRIVATE_DIR` con `readPrivateFileSafe`.
7. Si no hay ruta privada pero existe `archivo.url`, reenvía la respuesta desde Strapi.
8. Si no hay archivo, responde `404`.

Todos los errores devuelven cabeceras `Cache-Control: private, no-store` y evitan caché compartido.

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)

#### `/api/portafolio/evidencias/[entregaId]/archivo`

Este endpoint sirve evidencia pública controlada. Su flujo es:

1. Valida `entregaId`.
2. Consulta `entregas-practicas` con `archivo`.
3. Llama a `isEntregaFilePubliclyAuthorized`.
4. Si no está autorizado públicamente, responde `403`.
5. Lee `archivo_privado_ruta` con `readPrivateFileSafe`.
6. Si no hay ruta privada, reenvía desde `archivo.url`.
7. Usa `Content-Disposition: inline` porque el contenido puede mostrarse en el portafolio.

A diferencia del endpoint privado, este no verifica sesión de portal ni de operador; la protección depende exclusivamente de la política de privacidad de la entrega.

**Fuentes de la sección**
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

### Registro de consentimiento del estudiante

El endpoint `POST /api/mi-aprendizaje/evidencias/consentimiento` registra la decisión del estudiante sobre su evidencia.

Requiere:

- Sesión de portal válida.
- `entregaDocumentId`.
- `privacidad`.
- Opcionalmente `autorAliasPublico`.

El flujo es:

1. Verifica sesión de portal.
2. Parsea el cuerpo JSON.
3. Resuelve identidad con `resolveStudentIdentity`.
4. Si no hay `subjectKey`, responde `403`.
5. Obtiene la entrega con matrícula, programa y proyecto.
6. Llama a `validatePortfolioConsentUpdate`.
7. Actualiza la entrega con `strapiUpdate`.
8. Emite un evento XAPI con `accessed` y acción de consentimiento.
9. Devuelve `ok`, `action`, `patch` y campos actualizados.

**Fuentes de la sección**
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [src/lib/kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

### Almacenamiento privado y política de rutas

`writePrivateEvidenciaFile` escribe archivos en:

```
strapi/private-files/evidencias/<subjectKey>/<entregaId>/<uuid>-<nombre-sanitizado>
```

Cada segmento se sanitiza con `sanitizeSegment`. El nombre original se guarda como metadato en `archivo_privado_nombre`, mientras que la ruta relativa se guarda en `archivo_privado_ruta`. El tipo MIME se resuelve desde `archivo_privado_mime` o desde la extensión del archivo.

`readPrivateFileSafe` protege contra:

- Rutas absolutas.
- Caracteres nulos.
- Backslashes.
- Segmentos `.` o `..`.
- Symlinks.
- Archivos fuera de `DEFAULT_PRIVATE_DIR`.
- Rutas inexistentes.

**Fuentes de la sección**
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Políticas de privacidad del portafolio

`kh-portfolio-core.mjs` define tres niveles:

| Nivel | Significado | Archivo público permitido |
|---|---|---|
| `privada_titular` | Solo titular y revisores autorizados | No |
| `compartible_anonimizada` | Portafolio abierto sin nombre ni archivos privados | No |
| `publicable_autorizada` | Portafolio abierto con atribución y consentimiento revocable | Sí |

`isEntregaFilePubliclyAuthorized` requiere:

- Estado de revisión `aprobada`.
- Privacidad `publicable_autorizada`.
- Consentimiento de publicación vigente y no revocado después de la aprobación.

`validatePortfolioConsentUpdate` impide que alguien distinto al titular modifique el consentimiento y valida que el nivel de privacidad esté en la lista permitida.

**Fuentes de la sección**
- [src/lib/kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [src/lib/kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)
- [src/lib/kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Bff as "BFF Astro"
participant Auth as "Portal auth"
participant Acl as "evidencias-acl.mjs"
participant Strapi as "Strapi entregas-practicas"
participant Storage as "private-storage.mjs"
Estudiante->>Bff : GET /api/evidencias/{entregaId}/archivo
Bff->>Auth : getPortalSession + getAdminSession
Auth-->>Bff : Sesión estudiante u operador
Bff->>Strapi : Obtener entrega con matrícula y archivo
Strapi-->>Bff : Entrega
Bff->>Acl : canAccessEvidencia
Acl-->>Bff : allowed, status, actor
alt Acceso permitido
Bff->>Storage : readPrivateFileSafe
Storage-->>Bff : Buffer, filename, mimeType
Bff-->>Estudiante : Archivo descargado
else Acceso denegado
Bff-->>Estudiante : 401 o 403
end
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [src/lib/private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [src/lib/portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)
- [src/lib/auth.ts:147-181](file://src/lib/auth.ts#L147-L181)

## Análisis detallado por componente

### Flujo de resolución de `subject_key`

```mermaid
flowchart TD
Inicio["Entrada: objeto estudiante"] --> TieneObjeto{"¿Es objeto válido?"}
TieneObjeto --> |No| Anonimo["Devolver est_anon"]
TieneObjeto --> |Sí| SubjectKey{"¿subject_key es cadena?"}
SubjectKey --> |Sí| Sanitizar1["Sanitizar subject_key"]
SubjectKey --> |No| DocumentId{"¿documentId es cadena?"}
DocumentId --> |Sí| PrefijoDoc["Usar prefijo est_"]
DocumentId --> |No| IdField{"¿id existe?"}
IdField --> |Sí| PrefijoId["Usar prefijo est_id_"]
IdField --> |No| Anonimo
Sanitizar1 --> Resultado["subject_key final"]
PrefijoDoc --> Resultado
PrefijoId --> Resultado
```

**Fuentes del diagrama**
- [src/lib/evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [src/lib/private-storage.mjs:28-38](file://src/lib/private-storage.mjs#L28-L38)

### Flujo de validación de titularidad

```mermaid
flowchart TD
Entrada["canAccessEvidencia(entrega, portalSession, operatorSession)"] --> EntregaOk{"¿Entrega válida?"}
EntregaOk --> |No| NotFound["404 not_found"]
EntregaOk --> |Sí| Sesion{"¿Sesión estudiante u operador?"}
Sesion --> |No| NoAutenticado["401 unauthenticated"]
Sesion --> |Sí| Titular{"¿Sesión estudiante coincide con matrícula?"}
Titular --> |Sí| Owner["200 owner"]
Titular --> |No| Operador{"¿Sesión operador?"}
Operador --> |No| NoPropietario["403 not_owner"]
Operador --> |Sí| Permiso{"¿canReviewEvidencias?"}
Permiso --> |No| SinPermiso["403 operator_without_review_permission"]
Permiso --> |Sí| Superadmin{"¿rol superadmin?"}
Superadmin --> |Sí| SuperadminOk["200 superadmin_reviewer"]
Superadmin --> |No| Scope{"¿marca o programa coincide?"}
Scope --> |Sí| ScopedOk["200 scoped_reviewer"]
Scope --> |No| FueraDeAlcance["403 operator_out_of_scope"]
```

**Fuentes del diagrama**
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

### Flujo de consentimiento

```mermaid
sequenceDiagram
participant UI as "Interfaz Mi Aprendizaje"
participant Consent as "consentimiento.ts"
participant Identity as "kh-projects-loader.ts"
participant Portfolio as "kh-portfolio-core.mjs"
participant Strapi as "Strapi entregas-practicas"
participant Xapi as "XAPI"
UI->>Consent : POST {entregaDocumentId, privacidad, autorAliasPublico}
Consent->>Consent : Validar sesión y JSON
Consent->>Identity : resolveStudentIdentity
Identity-->>Consent : subjectKey
Consent->>Strapi : Obtener entrega
Strapi-->>Consent : Entrega
Consent->>Portfolio : validatePortfolioConsentUpdate
Portfolio-->>Consent : decision.ok, action, patch
Consent->>Strapi : strapiUpdate
Consent->>Xapi : emitLearningEvent
Xapi-->>Consent : Evento registrado
Consent-->>UI : ok, action, patch
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [src/lib/kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [src/lib/kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

### Modelo de datos relacionado con evidencias

```mermaid
erDiagram
ESTUDIANTE {
string documentId
string subject_key
string email
string nombre
}
MATRICULA {
string documentId
string codigo
string estado
string estudiante_documentId
string programa_documentId
}
PROGRAMA {
string documentId
string slug
string titulo
string marca_slug
}
MARCA {
string documentId
string slug
string nombre
}
ENTREGA_PRACTICA {
string documentId
string estado_revision
string privacidad
string archivo_privado_ruta
string archivo_privado_nombre
string archivo_privado_mime
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string autor_alias_publico
}
ARCHIVO_PRIVADO {
string ruta
string nombre_original
string mime_type
number size_bytes
string sha256
}
ESTUDIANTE ||--o{ MATRICULA : "pertenece_a"
MATRICULA ||--o{ ENTREGA_PRACTICA : "contiene_entregas"
PROGRAMA ||--o{ MATRICULA : "ofrece_programa"
MARCA ||--o{ PROGRAMA : "origina_programa"
ENTREGA_PRACTICA ||--|| ARCHIVO_PRIVADO : "puede_contener"
```

**Fuentes del diagrama**
- [src/lib/evidencias-acl.mjs:35-64](file://src/lib/evidencias-acl.mjs#L35-L64)
- [src/lib/kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)
- [src/lib/private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Diagrama de clases de políticas y sesiones

```mermaid
classDiagram
class EvidenciasAcl {
+resolveSubjectKey(estudiante) string
+canAccessEvidencia(params) object
}
class PrivateStorage {
+DEFAULT_PRIVATE_DIR string
+sanitizeSegment(value, fallback) string
+sanitizeFilename(filename, fallback) string
+readPrivateFileSafe(baseDir, relativePath) object
+writePrivateEvidenciaFile(params) object
}
class KhPortfolioCore {
+ENTREGA_PRIVACY_LEVELS array
+validatePortfolioConsentUpdate(params) object
+isEntregaPublicPortfolioEligible(entrega) boolean
+isEntregaFilePubliclyAuthorized(entrega) boolean
}
class PortalAuth {
+getPortalSession(token) PortalSession
+createPortalSession(session) string
+sessionFromEstudiante(estudiante, source) PortalSession
}
class AdminAuth {
+getAdminSession(token) OperatorSession
+verifyOperatorCredentials(user, pass) OperatorSession
}
class ProjectsLoader {
+resolveStudentIdentity(input) object
}
EvidenciasAcl --> PrivateStorage : "usa sanitizeSegment"
KhPortfolioCore --> EvidenciasAcl : "usa resolveSubjectKey"
ProjectsLoader --> EvidenciasAcl : "usa resolveSubjectKey"
PortalAuth --> ProjectsLoader : "resuelve identidad"
AdminAuth --> EvidenciasAcl : "provee operatorSession"
```

**Fuentes del diagrama**
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [src/lib/portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)

## Análisis de dependencias

Las dependencias clave son:

- Los endpoints dependen de `evidencias-acl.mjs` para autorización.
- Los endpoints dependen de `private-storage.mjs` para lectura segura.
- El endpoint de portafolio depende de `kh-portfolio-core.mjs` para autorización pública.
- El endpoint de consentimiento depende de `kh-projects-loader.ts`, `kh-portfolio-core.mjs`, `strapi` y `xapi`.
- Las sesiones dependen de Redis.
- Las identidades dependen de Strapi.

```mermaid
graph LR
EndpointPrivado["evidencias/[entregaId]/archivo.ts"] --> Acl["evidencias-acl.mjs"]
EndpointPrivado --> Storage["private-storage.mjs"]
EndpointPrivado --> PortalAuth["portal-auth.ts"]
EndpointPrivado --> AdminAuth["auth.ts"]
EndpointPrivado --> Strapi["strapi.ts"]
EndpointPublico["portafolio/evidencias/[entregaId]/archivo.ts"] --> Portfolio["kh-portfolio-core.mjs"]
EndpointPublico --> Storage
EndpointPublico --> Strapi
Consentimiento["mi-aprendizaje/evidencias/consentimiento.ts"] --> Portfolio
Consentimiento --> Projects["kh-projects-loader.ts"]
Consentimiento --> Strapi
Consentimiento --> Xapi["kh-xapi.ts"]
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

## Consideraciones de rendimiento

- La carga de sesiones de portal y operador se ejecuta en paralelo con `Promise.all`, reduciendo latencia en el endpoint privado.
- La consulta de Strapi incluye `populate` selectivo para evitar cargas innecesarias.
- `readPrivateFileSafe` realiza `lstat` y `realpath` para validar symlinks y rutas reales antes de leer el buffer completo.
- Los archivos grandes se leen como buffer en memoria; esto es aceptable para evidencias típicas, pero no debe usarse para videos muy grandes sin streaming adicional.
- Las respuestas usan `Cache-Control: private, no-store` para evitar caché compartido de contenido sensible.
- Las sesiones de estudiante tienen TTL de siete días; las sesiones de operador tienen TTL de veinticuatro horas.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Error 400 ID de entrega requerido

Ocurre cuando `params.entregaId` está vacío o solo contiene espacios. El endpoint privado responde inmediatamente sin consultar Strapi.

**Acción:** verificar que la URL contenga un `entregaId` válido.

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:12-18](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L12-L18)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:10-16](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L10-L16)

### Error 401 Autenticación requerida

Ocurre cuando no hay sesión de portal ni de operador en el endpoint privado.

**Acción:** iniciar sesión como estudiante o como operador antes de solicitar la evidencia.

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:20-31](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L20-L31)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:15-19](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L19)

### Error 404 Entrega práctica no encontrada

Ocurre cuando Strapi no devuelve una entrega válida.

**Acción:** verificar que `entregaId` corresponda a un registro existente en `entregas-practicas`.

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:33-52](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L33-L52)

### Error 403 No tienes permisos

Puede deberse a varias causas:

- Otro estudiante intenta acceder.
- Operador sin `canReviewEvidencias`.
- Operador fuera de `marcas` o `programas`.
- Portafolio público revocado.
- Consentimiento inválido.

**Acción:** revisar la razón devuelta por `canAccessEvidencia` o `validatePortfolioConsentUpdate`.

**Fuentes de la sección**
- [src/lib/evidencias-acl.mjs:51-76](file://src/lib/evidencias-acl.mjs#L51-L76)
- [src/lib/kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

### Error 403 Ruta inválida

Ocurre cuando `archivo_privado_ruta` contiene caracteres prohibidos, rutas absolutas, `..`, symlinks o sale de `DEFAULT_PRIVATE_DIR`.

**Acción:** no confiar en rutas provistas por el cliente. Solo usar rutas escritas por el servicio de subida.

**Fuentes de la sección**
- [src/lib/private-storage.mjs:49-94](file://src/lib/private-storage.mjs#L49-L94)

### Error 404 Archivo privado no encontrado

Ocurre cuando la ruta existe en la base de datos pero el archivo fue eliminado o movido.

**Acción:** sincronizar metadatos de entrega con el sistema de archivos o regenerar la ruta si corresponde.

**Fuentes de la sección**
- [src/lib/private-storage.mjs:82-99](file://src/lib/private-storage.mjs#L82-L99)

### Error 403 No se pudo verificar la identidad del estudiante

Ocurre en el endpoint de consentimiento cuando `resolveStudentIdentity` no encuentra `subjectKey`.

**Acción:** verificar que la sesión de portal tenga `estudianteDocumentId`, `subjectKey` o email válidos y que el estudiante exista en Strapi.

**Fuentes de la sección**
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:36-44](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L36-L44)
- [src/lib/kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

### Error 500 Error sirviendo evidencia

Ocurre en cualquier error no capturado durante la lectura o reenvío del archivo.

**Acción:** revisar logs del servidor, permisos de `PRIVATE_FILES_DIR`, disponibilidad de Strapi y validez de `archivo_privado_ruta`.

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:112-117](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L112-L117)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:87-92](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L87-L92)

## Privacidad, retención y eliminación segura

### Principio de diseño

Los archivos de evidencia no son públicos por defecto. La única vía pública es `publicable_autorizada`, y solo cuando la entrega está aprobada y el consentimiento no ha sido revocado después de la aprobación.

### Retención

La retención no está implementada como un proceso automático en los archivos analizados. Los metadatos relevantes son:

- `archivo_privado_ruta`: ruta relativa dentro de `strapi/private-files`.
- `archivo_privado_nombre`: nombre original sanitizado.
- `archivo_privado_mime`: tipo MIME.
- `consentimiento_publicacion_at`: momento de autorización.
- `consentimiento_revocado_at`: momento de revocación.

### Eliminación segura

La eliminación segura debe seguir estos pasos:

1. Eliminar el registro de entrega o marcarlo como eliminado según la política de gobernanza.
2. Eliminar el archivo físico desde `strapi/private-files/evidencias/<subjectKey>/<entregaId>/`.
3. Eliminar metadatos asociados si existen tablas adicionales.
4. Registrar la eliminación en auditoría si aplica.
5. No confiar en `archivo.url` como fuente única; también puede apuntar a Strapi.

`writePrivateEvidenciaFile` genera un UUID único y calcula SHA-256 del buffer, lo cual facilita verificación de integridad, pero no garantiza borrado criptográfico. La eliminación real debe hacerse con herramientas del sistema operativo o del proveedor de almacenamiento.

### Ejemplos conceptuales de acceso

#### Acceso autorizado como titular

Un estudiante con sesión válida cuya `documentId` o `subjectKey` coincide con la matrícula obtiene `200` y actor `owner`.

#### Acceso denegado como otro estudiante

Un estudiante con otra identidad obtiene `403 not_owner`.

#### Acceso autorizado como revisor por marca

Un operador con `canReviewEvidencias: true`, rol `revisor` y `marcas` que incluye la marca del programa obtiene `200 scoped_reviewer`.

#### Acceso denegado por programa incorrecto

Un operador con `programas` que no incluye el slug del programa obtiene `403 operator_out_of_scope`.

#### Acceso denegado sin permiso de revisión

Un operador sin `canReviewEvidencias` obtiene `403 operator_without_review_permission`.

#### Acceso público autorizado

Una entrega con `estado_revision: aprobada`, `privacidad: publicable_autorizada` y consentimiento vigente permite `GET /api/portafolio/evidencias/[entregaId]/archivo`.

#### Acceso público denegado

Si la privacidad es `privada_titular` o `compartible_anonimizada`, o si `consentimiento_revocado_at` es posterior a `consentimiento_publicacion_at`, el endpoint público responde `403`.

[Los ejemplos anteriores describen comportamiento derivado de las funciones analizadas y no reproducen código fuente.]

## Conclusión

El sistema protege las evidencias estudiantiles mediante capas claras:

- **Identidad técnica**: `subject_key` se resuelve de forma determinista y segura.
- **Titularidad**: la comparación entre matrícula y sesión evita fugas entre estudiantes.
- **Ámbito editorial**: operadores solo acceden por rol, marca o programa.
- **Almacenamiento privado**: las rutas se sanitizan y se validan contra escapes de directorio.
- **Consentimiento explícito**: el estudiante controla publicación anónima o atribuida.
- **Portafolio público controlado**: solo las evidencias aprobadas y autorizadas están disponibles públicamente.

Para operaciones de producción, es importante mantener coherencia entre `archivo_privado_ruta`, el sistema de archivos y la política de retención, además de auditar accesos sensibles y evitar exponer rutas internas o metadatos personales más allá de lo necesario.

[Esta sección resume hallazgos sin analizar archivos específicos.]