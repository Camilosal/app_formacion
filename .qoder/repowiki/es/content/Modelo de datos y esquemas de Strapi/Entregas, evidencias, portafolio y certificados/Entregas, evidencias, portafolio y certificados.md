# Entregas, evidencias, portafolio y certificados

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción
Este documento describe el modelo de entregas, evidencias, portafolio y certificación del sistema de formación. El sistema opera con dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. Las entidades clave son `entrega-practica`, `certificado`, `evento-aprendizaje`, `evento-inbox`, `proyecto-usuario` y `hito-proyecto`. Las evidencias se guardan bajo `strapi/private-files/evidencias/<subjectKey>/<entregaId>/` y solo se exponen mediante endpoints protegidos del BFF. Los certificados usan un código único verificable, integridad calculada, Open Badges 3.0 público y telemetría XAPI. El consentimiento explícito controla si una evidencia puede aparecer en el portafolio público o compartir su archivo adjunto.

## Estructura del proyecto
El modelo reside en Strapi como content-types. La lógica de acceso a evidencias, emisión de certificados, portafolio y eventos vive en el BFF Astro dentro de `src/lib` y `src/pages/api`. Los archivos privados viven fuera de `strapi/public/uploads` y se acceden exclusivamente por rutas del BFF.

```mermaid
graph TB
subgraph "BFF Astro"
A["API evidencias<br/>/api/evidencias/[entregaId]/archivo"]
B["API portafolio<br/>/api/portafolio/evidencias/[entregaId]/archivo"]
C["API emitir certificado<br/>/api/operacion/certificados/emitir"]
D["API badge JSON<br/>/api/public/certificados/[codigo]/badge.json"]
E["Consentimiento<br/>/api/mi-aprendizaje/evidencias/consentimiento"]
end
subgraph "Strapi"
S1["entrega-practica"]
S2["certificado"]
S3["evento-aprendizaje"]
S4["evento-inbox"]
S5["proyecto-usuario"]
S6["hito-proyecto"]
end
subgraph "Almacenamiento privado"
P["strapi/private-files/evidencias/<subjectKey>/<entregaId>/"]
end
A --> S1
B --> S1
C --> S2
D --> S2
E --> S1
A --> P
B --> P
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Componentes principales
- `entrega-practica`: registro de evidencia vinculado a matrícula, lección, versión implícita por entrega, estado de revisión y consentimiento.
- `certificado`: registro emitido por código único, titular, programa, horas, competencias, fecha, hash de integridad y Open Badge 3.0.
- `evento-aprendizaje`: telemetría append-only estilo xAPI con actor, verbo, objeto, resultado y contexto.
- `evento-inbox`: cola durable idempotente de eventos entrantes firmados HMAC desde Reservas, IwaGranja o Admin.
- `proyecto-usuario`: proyecto personal del estudiante con hitos y entregas acumuladas.
- `hito-proyecto`: hito privado dentro de un proyecto que agrupa entregas específicas.

**Fuentes de sección**
- [schema.json:1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)

## Vista general de la arquitectura
La arquitectura separa claramente tres planos: acceso del estudiante, operaciones del operador y exposición pública limitada.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Portal as "Portal / Aula"
participant API as "BFF Astro"
participant ACL as "evidencias-acl"
participant Strapi as "Strapi"
participant FS as "Almacenamiento privado"
Estudiante->>Portal : Subir evidencia
Portal->>API : POST entrega + archivo
API->>FS : writePrivateEvidenciaFile(subjectKey, entregaId)
FS-->>API : rutaPrivada, sha256
API->>Strapi : Crear entrega-practica
Strapi-->>API : entrega creada
Estudiante->>API : GET /api/evidencias/[entregaId]/archivo
API->>ACL : canAccessEvidencia()
ACL-->>API : allowed, status, actor
API->>Strapi : Obtener entrega
API->>FS : readPrivateFileSafe(rutaPrivada)
FS-->>API : buffer, mime
API-->>Estudiante : Archivo protegido
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

## Análisis detallado por componente

### Modelo de entregas y evidencias
`entrega-practica` es el centro de evidencia. Vincula matrícula, lección, origen, estado de revisión, feedback, rúbrica, proyecto y hito. El campo `archivo_privado_ruta` apunta al archivo real bajo `strapi/private-files/evidencias/<subjectKey>/<entregaId>/`. El campo `privacidad` define tres niveles: privada, compartible anonimizada y publicable autorizada. El consentimiento queda registrado con marcas temporales y alias público opcional.

```mermaid
erDiagram
ENTREGA_PRACTICA {
string documentId PK
string matricula_ref FK
string leccion_ref FK
string origen
text evidencia_texto
string archivo_privado_ruta
string archivo_privado_nombre
string archivo_privado_mime
string archivo_privado_sha256
enum privacidad
string external_practice_ref
enum estado_revision
text feedback_instructor
text reflexion_metacognitiva
json rubrica_evaluacion_json
json metadata_json
datetime revisado_at
string proyecto_ref FK
string hito_ref FK
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string autor_alias_publico
json revisiones_pares_json
}
MATRICULA {
string documentId PK
string codigo
string estado
}
LECCION {
string documentId PK
string titulo
}
PROYECTO_USUARIO {
string documentId PK
string codigo
string subject_key
string titulo
enum dominio
enum estado
}
HITO_PROYECTO {
string documentId PK
string codigo
string subject_key
string titulo
int orden
enum estado
}
ESTUDIANTE {
string documentId PK
string subject_key
string email
}
ENTREGA_PRACTICA ||--|| MATRICULA : "pertenece a"
ENTREGA_PRACTICA ||--|| LECCION : "vinculada a"
ENTREGA_PRACTICA ||--|| PROYECTO_USUARIO : "agrupa"
ENTREGA_PRACTICA ||--|| HITO_PROYECTO : "valida hito"
MATRICULA ||--|| ESTUDIANTE : "titular"
```

**Fuentes del diagrama**
- [schema.json:1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)
- [schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)

**Fuentes de sección**
- [schema.json:1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

#### Acceso a evidencias protegidas
El endpoint `/api/evidencias/[entregaId]/archivo` aplica autenticación dual: sesión portal para el estudiante titular y sesión administrativa para operadores. La función `canAccessEvidencia` valida titularidad por `documentId` o `subject_key`, y luego roles operativos por `superadmin`, marca o programa. Si no hay sesión, devuelve 401; si no es titular ni operador autorizado, devuelve 403. El archivo se lee desde `readPrivateFileSafe`, que rechaza rutas absolutas, enlaces simbólicos y fugas fuera de `DEFAULT_PRIVATE_DIR`.

```mermaid
flowchart TD
Inicio(["GET /api/evidencias/[entregaId]/archivo"]) --> ValidarId["Validar entregaId"]
ValidarId --> Sesiones["Obtener sesiones portal y operador"]
Sesiones --> Autenticado{"¿Sesión válida?"}
Autenticado --> |No| Error401["401 Autenticación requerida"]
Autenticado --> |Sí| CargarEntrega["Cargar entrega con matrícula y programa"]
CargarEntrega --> Encontrada{"¿Entrega encontrada?"}
Encontrada --> |No| Error404["404 Entrega no encontrada"]
Encontrada --> ACL["canAccessEvidencia(entrega, portalSession, operatorSession)"]
ACL --> Permitido{"¿Acceso permitido?"}
Permitido --> |No| Error403["403 Sin permisos"]
Permitido --> |Sí| RutaPrivada{"¿archivo_privado_ruta presente?"}
RutaPrivada --> |Sí| LeerPrivado["readPrivateFileSafe(DEFAULT_PRIVATE_DIR, ruta)"]
LeerPrivado --> OkLectura{"¿Lectura exitosa?"}
OkLectura --> |No| ErrorLectura["Error según estado de lectura"]
OkLectura --> |Sí| ServirArchivo["Servir archivo binario con headers seguros"]
RutaPrivada --> |No| UrlStrapi{"¿archivo.url presente?"}
UrlStrapi --> |Sí| ReenviarStrapi["Reenviar archivo desde Strapi"]
UrlStrapi --> |No| SinArchivo["404 Sin archivo adjunto"]
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

#### Consentimiento explícito y portafolio público
El endpoint `/api/mi-aprendizaje/evidencias/consentimiento` permite al titular actualizar `privacidad`, `autor_alias_publico` y las marcas de tiempo de consentimiento. `validatePortfolioConsentUpdate` verifica que el solicitante sea el titular por matrícula o proyecto, valida el nivel de privacidad y construye el patch correcto. `isEntregaPublicPortfolioEligible` exige estado `aprobada`, privacidad permitida y revocación posterior no mayor que aprobación. `isEntregaFilePubliclyAuthorized` restringe el archivo público únicamente a `publicable_autorizada`.

```mermaid
flowchart TD
Inicio(["POST consentimiento"]) --> Autenticar["Validar sesión portal"]
Autenticar --> Identificar["Resolver identidad estudiante"]
Identificar --> CargarEntrega["Cargar entrega completa"]
CargarEntrega --> ValidarTitular{"¿Es titular?"}
ValidarTitular --> |No| Rechazar["403 Solo el titular puede cambiar consentimiento"]
ValidarTitular --> |Sí| ValidarNivel["Validar nivel de privacidad"]
ValidarNivel --> NivelPrivada{"¿privada_titular?"}
NivelPrivada --> |Sí| Revocar["Revocar publicación y limpiar alias"]
NivelPrivada --> |No| Otorgar["Otorgar consentimiento y registrar alias si aplica"]
Revocar --> Persistir["Actualizar entrega en Strapi"]
Otorgar --> Persistir
Persistir --> Telemetria["Registrar evento accessed con consentAction"]
Telemetria --> Respuesta["Devolver acción y campos actualizados"]
```

**Fuentes del diagrama**
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

**Fuentes de sección**
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)

#### Portafolio y hitos acumulativos
`proyecto-usuario` y `hito-proyecto` forman el portafolio acumulativo. Un proyecto tiene `codigo`, `subject_key`, dominio, estado, seguimiento e impacto. Cada hito tiene `codigo`, `subject_key`, orden, estado y completado. Las entregas se vinculan tanto al proyecto como al hito, lo que permite evidenciar progreso real más allá de lecciones aisladas.

```mermaid
classDiagram
class ProyectoUsuario {
+string codigo
+string subject_key
+string titulo
+enum dominio
+enum estado
+datetime fecha_inicio
+json seguimiento_dias_json
+json seguimiento_checks_json
+json impacto_json
+boolean consentimiento_portafolio
+relation estudiante
+relation recurso
+relation matricula
+oneToMany hitos
+oneToMany entregas
}
class HitoProyecto {
+string codigo
+string subject_key
+string titulo
+int orden
+enum estado
+int dia_objetivo
+datetime completado_at
+enum app_origen
+string external_ref
+text notas_avance
+json metadata_json
+manyToOne proyecto
+oneToMany entregas
}
class EntregaPractica {
+string documentId
+relation matricula
+relation leccion
+enum origen
+string archivo_privado_ruta
+enum privacidad
+enum estado_revision
+relation proyecto
+relation hito
+datetime consentimiento_publicacion_at
+datetime consentimiento_revocado_at
+string autor_alias_publico
}
ProyectoUsuario "1" --> "0..*" HitoProyecto : "contiene"
ProyectoUsuario "1" --> "0..*" EntregaPractica : "agrupa"
HitoProyecto "1" --> "0..*" EntregaPractica : "valida"
```

**Fuentes del diagrama**
- [schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)
- [schema.json:1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

**Fuentes de sección**
- [schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)

### Certificados verificables
`certificado` almacena `codigo_verificacion` único, snapshot de titular, programa y marca, horas certificadas, desglose, competencias validadas, nivel de rúbrica, fecha de emisión, revocación, hash de integridad y Open Badge 3.0. La emisión se realiza por `/api/operacion/certificados/emitir`, que requiere sesión administrativa y llama a `issueCertificateForMatricula`. Esta función reutiliza código existente si ya existe, valida reglas D-06, genera código único, calcula hash SHA-256 determinístico, construye Open Badge 3.0, persiste el certificado, notifica y emite evento XAPI.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Emitir as "POST /api/operacion/certificados/emitir"
participant Emision as "issueCertificateForMatricula"
participant Strapi as "Strapi certificados"
participant Notif as "notificarEventoFormacion"
participant XAPI as "emitLearningEvent"
Operador->>Emitir : matriculaDocumentId, forzar
Emitir->>Emitir : validar sesión admin
Emitir->>Strapi : cargar matrícula con grafo completo
Emitir->>Emision : evaluar elegibilidad y horas
Emision->>Emision : generar codigo_verificacion y hash_integridad
Emision->>Strapi : crear certificado
Emision->>Notif : notificar certificado.emitido
Emision->>XAPI : emitir awarded_credential
Emision-->>Emitir : ok, codigo, verifyUrl, pdfUrl
Emitir-->>Operador : respuesta con URLs
```

**Fuentes del diagrama**
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)

#### Badge JSON público
El endpoint `/api/public/certificados/[codigo]/badge.json` expone Open Badge 3.0 sin autenticación. Busca el certificado por `codigo_verificacion`, rechaza certificados revocados con 410 y reconstruye la insignia en vivo para respetar revocaciones recientes de consentimiento. Si no cumple umbral de rúbrica Tier 6, devuelve 409.

```mermaid
flowchart TD
Inicio(["GET /api/public/certificados/[codigo]/badge.json"]) --> LimpiarCodigo["Limpiar y normalizar codigo"]
LimpiarCodigo --> Buscar["Buscar certificado por codigo_verificacion"]
Buscar --> Encontrado{"¿Certificado encontrado?"}
Encontrado --> |No| NotFound["404 Certificado no encontrado"]
Encontrado --> |Sí| Revocado{"¿revocado_at presente?"}
Revocado --> |Sí| Gone["410 certificate_revoked"]
Revocado --> |No| Construir["buildOpenBadge3Assertion(certificado, matricula, recurso, entregas)"]
Construir --> Cumple{"¿Cumple umbral OB3?"}
Cumple --> |No| Conflict["409 Umbral de rúbrica insuficiente"]
Cumple --> |Sí| Devolver["application/ld+json badge.json"]
```

**Fuentes del diagrama**
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)

**Fuentes de sección**
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)

### Telemetría xAPI y cola durable
`evento-aprendizaje` registra eventos append-only con `event_id` único, `occurred_at`, `actor_subject_key`, `verb`, `object_type`, `object_id`, canal, resultado y contexto. Soporta verbos pedagógicos como `submitted_artifact`, `peer_reviewed`, `awarded_credential`. `evento-inbox` actúa como cola durable idempotente con `origen`, `tipo_evento`, `estado`, `payload_resumen_json`, `procesado_at` y error. Su propósito es absorber eventos externos firmados HMAC y garantizar procesamiento único incluso ante duplicados o desorden.

```mermaid
erDiagram
EVENTO_APRENDIZAJE {
string event_id PK
datetime occurred_at
string actor_subject_key
enum verb
enum object_type
string object_id
string object_slug
string version_semver
string marca_slug
enum channel
json result_json
json context_json
relation estudiante
relation recurso
relation proyecto
}
EVENTO_INBOX {
string event_id PK
enum origen
string tipo_evento
string referencia
enum estado
json payload_resumen_json
datetime procesado_at
text error
oneToMany concesiones
}
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "genera"
```

**Fuentes del diagrama**
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

**Fuentes de sección**
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

## Análisis de dependencias
Las dependencias críticas son:
- `archivo.ts` depende de `evidencias-acl.mjs`, `private-storage.mjs` y `strapiFetchOne`.
- `portafolio/archivo.ts` depende de `kh-portfolio-core.mjs` y `private-storage.mjs`.
- `certificado-emision.ts` depende de `certificados-core.mjs`, `kh-competencias-rubrica.mjs`, `kh-openbadges-core.mjs`, `evidencias-acl.mjs`, `kh-xapi.ts` y `notificar-core.mjs`.
- `badge.json.ts` depende de `kh-openbadges-core.mjs` y `strapiFetch`.
- `consentimiento.ts` depende de `kh-portfolio-core.mjs`, `kh-projects-loader.ts`, `kh-xapi.ts` y `strapi`.

```mermaid
graph LR
A["archivo.ts"] --> B["evidencias-acl.mjs"]
A --> C["private-storage.mjs"]
A --> D["strapi.ts"]
E["portafolio/archivo.ts"] --> F["kh-portfolio-core.mjs"]
E --> C
G["certificado-emision.ts"] --> H["certificados-core.mjs"]
G --> I["kh-competencias-rubrica.mjs"]
G --> J["kh-openbadges-core.mjs"]
G --> K["kh-xapi.ts"]
G --> L["notificar-core.mjs"]
M["badge.json.ts"] --> J
N["consentimiento.ts"] --> F
N --> O["kh-projects-loader.ts"]
N --> K
```

**Fuentes del diagrama**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

## Consideraciones de rendimiento
- Evitar caché de respuestas privadas usando `Cache-Control: private, no-store` en endpoints de evidencias.
- Preferir lectura directa desde almacenamiento privado cuando exista `archivo_privado_ruta` para reducir llamadas a Strapi.
- Usar `populate` selectivo en consultas Strapi para evitar grafos innecesarios.
- Reconstruir Open Badge 3.0 en tiempo real solo cuando sea necesario, como en el endpoint público, para reflejar revocaciones recientes.
- Limitar tamaños de texto en comentarios y alias públicos según validaciones existentes.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas
- **401 sin sesión**: ocurre cuando no hay cookie válida de portal ni administrador. Verificar cookies y tokens.
- **403 sin permisos**: ocurre cuando el estudiante no es titular o el operador carece de `canReviewEvidencias`, marca o programa autorizado.
- **Ruta inválida**: `readPrivateFileSafe` rechaza rutas absolutas, enlaces simbólicos y fugas fuera del directorio privado.
- **Archivo no encontrado**: devuelve 404 cuando `archivo_privado_ruta` no existe o `archivo.url` falla.
- **Certificado duplicado**: `issueCertificateForMatricula` detecta `mat.certificado.codigo_verificacion` y devuelve `existing: true` sin regenerar.
- **Certificado revocado**: el endpoint público devuelve 410 con `certificate_revoked`.
- **Umbral insuficiente**: el endpoint público devuelve 409 si no cumple umbral de rúbrica para Open Badges 3.0.

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)

## Conclusión
El modelo de entregas, evidencias, portafolio y certificación está diseñado para ser seguro, auditable y pedagógicamente significativo. Las evidencias se protegen mediante ACL estricta y almacenamiento privado. El consentimiento explícito controla la visibilidad pública. Los certificados son únicos, verificables y acompañados de Open Badges 3.0 y telemetría xAPI. Los proyectos y hitos acumulan evidencia real más allá de lecciones aisladas. La cola durable garantiza interoperabilidad segura con sistemas externos.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Reglas de privacidad y retención
- Privacidad por defecto: `privada_titular`.
- Publicación requiere `aprobada`, privacidad permitida y consentimiento vigente.
- Revocación posterior invalida publicación pública.
- Archivos privados nunca tienen URL pública directa; siempre pasan por el BFF.
- Retención de evidencias debe gestionarse por política institucional; el sistema registra `archivo_privado_sha256` para integridad.

[Esta sección describe políticas generales sin analizar archivos específicos]

### Errores comunes al acceder a archivos protegidos
- Solicitar sin cookie activa: 401.
- Solicitar evidencia de otro estudiante: 403.
- Operador sin `canReviewEvidencias`: 403.
- Operador fuera de marca o programa: 403.
- Ruta malformada o symlink: 403.
- Archivo eliminado o corrupto: 404.

**Fuentes de sección**
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

### Errores comunes al emitir certificados duplicados
- Matrícula ya tiene `codigo_verificacion`: devuelve certificado existente.
- Matrícula en estado revocada, expirada o pendiente de pago: 409.
- Programa no certificable o modalidad guía-kit: 422.
- Reglas de elegibilidad no cumplidas sin `forzar`: 422.
- Fuerza aplicada: emite nuevo certificado y sobrescribe estado si corresponde.

**Fuentes de sección**
- [certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)
- [certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)