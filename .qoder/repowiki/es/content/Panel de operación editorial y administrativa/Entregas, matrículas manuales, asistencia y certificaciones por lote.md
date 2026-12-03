# Entregas, matrículas manuales, asistencia y certificaciones por lote

<cite>
**Archivos referenciados en este documento**
- [revisar.ts](file://src/pages/api/operacion/entregas/revisar.ts)
- [manual.ts](file://src/pages/api/operacion/matriculas/manual.ts)
- [checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
- [certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
- [emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [auth.ts](file://src/lib/auth.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [notificar.ts](file://src/lib/notificar.ts)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
</cite>

## Tabla de contenidos
1. Introducción
2. Estructura del proyecto
3. Componentes principales
4. Vista general de la arquitectura
5. Análisis detallado de componentes
6. Análisis de dependencias
7. Consideraciones de rendimiento
8. Guía de solución de problemas
9. Conclusión

## Introducción

Este documento describe las operaciones académicas y administrativas del sistema de formación: revisión de entregas prácticas, matrícula manual, registro de presencia mediante check-in y emisión masiva de certificados verificables. El objetivo es explicar cómo interactúan los endpoints operativos con Strapi, el modelo `entrega-practica`, `matricula`, `progreso-leccion` y `certificado`, así como con el control de acceso a evidencias y la generación de PDFs.

El sistema opera en dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. Los archivos `.mjs` de `src/lib` son núcleos de dominio sin compilación TypeScript, mientras que los endpoints operativos están en `src/pages/api/operacion`. La autenticación de operador usa sesión Redis y cookies; el acceso de estudiante se gestiona por otros módulos.

## Estructura del proyecto

Las operaciones analizadas siguen una capa API dentro de Astro que delega lógica al núcleo de dominio y a Strapi:

```mermaid
graph TB
Operador["Operador<br/>Sesión admin"] --> Revisar["POST /api/operacion/entregas/revisar"]
Operador --> MatriculaManual["POST /api/operacion/matriculas/manual"]
Operador --> Checkin["GET/POST /api/operacion/asistencia/checkin"]
Operador --> LoteCertificados["POST /api/operacion/cursos/certificados-lote"]
Operador --> EmitirIndividual["POST /api/operacion/certificados/emitir"]
Revisar --> ACL["evidencias-acl.mjs"]
Revisar --> Rubrica["kh-competencias-rubrica.mjs"]
Revisar --> Notificar["notificar.ts"]
Revisar --> Strapi["strapi.ts"]
MatriculaManual --> Strapi
MatriculaManual --> Notificar
Checkin --> Strapi
Checkin --> Notificar
LoteCertificados --> Emision["certificado-emision.ts"]
Emision --> Core["certificados-core.mjs"]
Emision --> Strapi
Emision --> Notificar
EmitirIndividual --> Emision
```

**Fuentes del diagrama**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)

## Componentes principales

### Revisión de entrega práctica

El endpoint valida sesión administrativa, carga la entrega desde Strapi, aplica ACL de evidencias, evalúa rúbrica cuando el programa lo exige, actualiza estado de revisión, emite evento de notificación y registra evento XAPI.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Revisar as "revisar.ts"
participant ACL as "evidencias-acl.mjs"
participant Strapi as "strapi.ts"
participant Rubrica as "kh-competencias-rubrica.mjs"
participant Notificar as "notificar.ts"
Operador->>Revisar : POST {entregaDocumentId, estadoRevision, rubricaScores}
Revisar->>Strapi : GET entregas-practicas/documentId
Strapi-->>Revisar : entrega con matricula y leccion
Revisar->>ACL : canAccessEvidencia(entrega, operatorSession)
ACL-->>Revisar : allowed o 403
Revisar->>Rubrica : evaluateFourLevelRubric(rawRubrica, reglas)
Rubrica-->>Revisar : resultado evaluado
Revisar->>Strapi : PUT entregas-practicas/documentId
Revisar->>Notificar : notificarEventoFormacion(entrega.revisada)
Revisar-->>Operador : ok, estadoRevision, rubrica
```

**Fuentes del diagrama**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-competencias-rubrica.mjs:1-260](file://src/lib/kh-competencias-rubrica.mjs#L1-L260)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-competencias-rubrica.mjs:1-260](file://src/lib/kh-competencias-rubrica.mjs#L1-L260)

### Matrícula manual

La matrícula manual valida sesión, normaliza campos, invoca acción de Strapi para activar matrícula desde evento, envía correo opcional y registra evento de notificación.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/matriculas/manual"]) --> ValidarSesion["Validar sesión administrativa"]
ValidarSesion --> ParsearJSON["Parsear JSON"]
ParsearJSON --> ValidarCampos{"email y programaSlug válidos?"}
ValidarCampos --> |No| Error400["Devolver error 400"]
ValidarCampos --> |Sí| LlamarStrapi["strapiAction('matriculas/activar-desde-evento')"]
LlamarStrapi --> Resultado{"ok y enrollmentStatus active"}
Resultado --> |Sí| Notificar["notificarEventoFormacion(matricula.activada)"]
Resultado --> |No| DevolverResultado["Devolver resultado"]
Notificar --> EnviarCorreo{"enviarCorreo=true?"}
EnviarCorreo --> |Sí| MagicLink["createMagicLinkToken + sendEnrollmentWelcomeEmail"]
EnviarCorreo --> |No| DevolverResultado
MagicLink --> DevolverResultado
DevolverResultado --> Fin(["Respuesta JSON"])
```

**Fuentes del diagrama**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)

### Check-in de asistencia

El endpoint soporta consulta de asistentes por edición y registro de presencia por QR o código. Soporta matrícula y concesión de acceso, marca asistencia confirmada, emite evento y registra evento XAPI.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Checkin as "checkin.ts"
participant Strapi as "strapi.ts"
participant Notificar as "notificar.ts"
Operador->>Checkin : POST {qrToken o codigo}
Checkin->>Strapi : GET matriculas(filters)
alt Matrícula encontrada
Strapi-->>Checkin : matricula
Checkin->>Strapi : PUT matriculas/documentId
Checkin->>Notificar : notificarEventoFormacion(asistencia.confirmada)
else Concesión encontrada
Checkin->>Strapi : GET concesiones-acceso(filters)
Checkin->>Strapi : PUT concesiones-acceso/documentId
Checkin->>Strapi : PUT matriculas(documentId) si existe
Checkin->>Notificar : notificarEventoFormacion(asistencia.confirmada)
end
Checkin-->>Operador : ok, source, alreadyChecked, asistenciaConfirmadaAt
```

**Fuentes del diagrama**
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)

### Emisión de certificados por lote

El endpoint obtiene matrículas filtradas por programa y edición, llama a la función de emisión por matrícula y clasifica resultados en emitidos, ya existentes, no elegibles, omitidos por estado y errores.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/cursos/certificados-lote"]) --> ValidarSesion["Validar sesión administrativa"]
ValidarSesion --> ValidarPayload{"programaDocumentId presente?"}
ValidarPayload --> |No| Error400["Devolver error 400"]
ValidarPayload --> |Sí| ConsultarMatriculas["strapiFetch('matriculas', filters)"]
ConsultarMatriculas --> Iterar["Iterar matrículas"]
Iterar --> Emitir["issueCertificateForMatricula(mat)"]
Emitir --> Clasificar{"resultado.ok?"}
Clasificar --> |No y status 409| OmitidoEstado["omitidosEstado.push(mCode)"]
Clasificar --> |No y otro status| NoElegible["noElegibles.push({matriculaCodigo, reasons})"]
Clasificar --> |Sí y existing| YaCertificado["yaCertificados.push(mCode)"]
Clasificar --> |Sí y nuevo| Emitido["emitidos.push({matriculaCodigo, codigoVerificacion, email})"]
Emitido --> Siguiente["Siguiente matrícula"]
OmitidoEstado --> Siguiente
NoElegible --> Siguiente
YaCertificado --> Siguiente
Siguiente --> Respuesta["ok, emitidos, yaCertificados, noElegibles, omitidosEstado, errores"]
```

**Fuentes del diagrama**
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

**Fuentes de sección**
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

## Vista general de la arquitectura

Los endpoints operativos actúan como orquestadores: validan identidad, consultan o actualizan Strapi, aplican reglas pedagógicas y de negocio, emiten eventos y devuelven respuestas JSON.

```mermaid
graph TB
subgraph "BFF Astro"
Revisar["revisar.ts"]
Manual["manual.ts"]
Checkin["checkin.ts"]
Lote["certificados-lote.ts"]
Emitir["emitir.ts"]
end
subgraph "Núcleo de dominio"
ACL["evidencias-acl.mjs"]
Rubrica["kh-competencias-rubrica.mjs"]
Emision["certificado-emision.ts"]
Core["certificados-core.mjs"]
DownloadsACL["downloads-acl.mjs"]
Auth["auth.ts"]
Notificar["notificar.ts"]
end
subgraph "Strapi"
Entregas["entregas-practicas"]
Matriculas["matriculas"]
Concesiones["concesiones-acceso"]
Certificados["certificados"]
end
Revisar --> ACL
Revisar --> Rubrica
Revisar --> Notificar
Revisar --> Strapi["strapi.ts"]
Manual --> Strapi
Manual --> Notificar
Checkin --> Strapi
Checkin --> Notificar
Lote --> Emision
Emision --> Core
Emision --> Strapi
Emision --> Notificar
Emitir --> Emision
Strapi --> Entregas
Strapi --> Matriculas
Strapi --> Concesiones
Strapi --> Certificados
DownloadsACL -.-> EstrategiaDescargas["Control de descarga de recursos"]
```

**Fuentes del diagrama**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

## Análisis detallado de componentes

### Revisión de evidencia

La revisión valida sesión, carga la entrega con matrícula, lección y programa, aplica ACL de evidencias, evalúa rúbrica según reglas del programa, actualiza estado de revisión, emite evento de notificación y registra evento XAPI.

```mermaid
classDiagram
class RevisorEndpoint {
+POST(request) Response
-json(body, status) Response
-getAdminSessionToken(cookie) string
-getAdminSession(token) OperatorSession
}
class ACL {
+canAccessEvidencia(entrega, portalSession, operatorSession) AccessResult
+resolveSubjectKey(estudiante) string
}
class Rubrica {
+evaluateFourLevelRubric(input, options) RubricResult
+buildValidatedCompetenciesSummary(competenciasInput, rubricResult) CompetencySummary[]
}
class StrapiClient {
+strapiFetchOne(endpoint, documentId, query) SingleResponse
+strapiUpdate(endpoint, documentId, data) SingleResponse
}
class Notificador {
+notificarEventoFormacion(input) Promise
}
RevisorEndpoint --> ACL : "valida permiso"
RevisorEndpoint --> Rubrica : "evalúa rúbrica"
RevisorEndpoint --> StrapiClient : "lee y actualiza entrega"
RevisorEndpoint --> Notificador : "emite evento"
```

**Fuentes del diagrama**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-competencias-rubrica.mjs:1-260](file://src/lib/kh-competencias-rubrica.mjs#L1-L260)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-competencias-rubrica.mjs:1-260](file://src/lib/kh-competencias-rubrica.mjs#L1-L260)

#### Payload de revisión de evidencia

Ejemplo de payload esperado:

```json
{
  "entregaDocumentId": "document-id-de-la-entrega",
  "estadoRevision": "aprobada",
  "feedbackInstructor": "Cumple criterios técnicos y documentación.",
  "rubricaScores": {
    "A_diagnostico": 3,
    "B_ejecucion": 3,
    "C_gestion_errores": 3,
    "D_documentacion": 3,
    "evaluador": "nombre-operador",
    "evaluadoAt": "2024-01-01T12:00:00Z"
  }
}
```

Si el programa requiere rúbrica y no cumple umbral, el endpoint devuelve estado `ajustes_solicitados` y razón de no aprobación. Si no se envía rúbrica cuando el programa la exige, devuelve error `rubric_required`.

**Fuentes de sección**
- [revisar.ts:29-92](file://src/pages/api/operacion/entregas/revisar.ts#L29-L92)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Matrícula manual

La matrícula manual valida sesión, parsea JSON, valida campos obligatorios, invoca acción de Strapi, registra evento de notificación y envía correo opcional con enlace mágico.

```mermaid
flowchart TD
Entrada(["POST /api/operacion/matriculas/manual"]) --> Autenticar["validateAdminSession"]
Autenticar --> Parsear["request.json()"]
Parsear --> Normalizar["email, nombre, programaSlug, edicionCodigo, enviarCorreo"]
Normalizar --> ValidarObligatorios{"email y programaSlug presentes?"}
ValidarObligatorios --> |No| RespuestaError["{ok:false, error:'email y programaSlug son requeridos'}"]
ValidarObligatorios --> |Sí| AccionStrapi["strapiAction('matriculas/activar-desde-evento')"]
AccionStrapi --> Evento{"result.ok y enrollmentStatus active"}
Evento --> |Sí| NotificarMatricula["notificarEventoFormacion('matricula.activada')"]
Evento --> |No| RespuestaResultado["return json(result)"]
NotificarMatricula --> Correo{"enviarCorreo === true"}
Correo --> |Sí| Magic["createMagicLinkToken + sendEnrollmentWelcomeEmail"]
Correo --> |No| RespuestaResultado
Magic --> RespuestaResultado
```

**Fuentes del diagrama**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)

#### Payload de matrícula manual

Ejemplo de payload esperado:

```json
{
  "email": "estudiante@ejemplo.co",
  "nombre": "Ana López",
  "programaSlug": "hub-iwage-fase2",
  "edicionCodigo": "COH-2024-01",
  "enviarCorreo": true
}
```

La idempotencia depende de la acción `matriculas/activar-desde-evento` en Strapi. El endpoint genera un `eventId` único por llamada, pero no implementa bloqueo local ni verificación previa de duplicado antes de llamar a Strapi. Si la misma matrícula se activa dos veces, el comportamiento depende de la implementación de Strapi y del campo `duplicate` devuelto.

**Fuentes de sección**
- [manual.ts:27-47](file://src/pages/api/operacion/matriculas/manual.ts#L27-L47)
- [manual.ts:49-77](file://src/pages/api/operacion/matriculas/manual.ts#L49-L77)

### Check-in de asistencia

El check-in soporta búsqueda por matrícula o concesión de acceso, actualización de campo `asistencia_confirmada_at`, emisión de evento y registro XAPI.

```mermaid
flowchart TD
Inicio(["POST /api/operacion/asistencia/checkin"]) --> Autenticar["getAdminSession + validateAdminSession"]
Autenticar --> Parsear["request.json()"]
Parsear --> Identificar{"qrToken o codigo?"}
Identificar --> |No| Error400["error 'Envía qrToken o código'"]
Identificar --> |Sí| BuscarMatricula["strapiFetch('matriculas', filters)"]
BuscarMatricula --> Encontrada{"matricula encontrada?"}
Encontrada --> |Sí| EstadoValido{"estado no revocada/expirada/pendiente_pago?"}
EstadoValido --> |No| Error409["error 'La matrícula está en estado ...'"]
EstadoValido --> |Sí| ActualizarMatricula["strapiUpdate('matriculas', documentId, asistencia_confirmada_at)"]
ActualizarMatricula --> NotificarAsistencia["notificarEventoFormacion('asistencia.confirmada')"]
NotificarAsistencia --> XapiMatricula["emitLearningEvent(verb='verified_field_check')"]
XapiMatricula --> RespuestaMatricula["ok, source='matricula', alreadyChecked"]
Encontrada --> |No| BuscarConcesion["strapiFetch('concesiones-acceso', filters)"]
BuscarConcesion --> ConcesionEncontrada{"concesion encontrada?"}
ConcesionEncontrada --> |No| Error404["error 'Inscripción o matrícula no encontrada'"]
ConcesionEncontrada --> |Sí| EstadoActivo{"concesion.estado === 'activo'?"}
EstadoActivo --> |No| Error409["error 'La concesión de acceso está en estado ...'"]
EstadoActivo --> |Sí| ActualizarConcesion["strapiUpdate('concesiones-acceso', documentId, asistencia_confirmada_at + metadata)"]
ActualizarConcesion --> SincronizarMatricula["strapiUpdate('matriculas', documentId) si existe"]
SincronizarMatricula --> NotificarAsistencia2["notificarEventoFormacion('asistencia.confirmada')"]
NotificarAsistencia2 --> XapiConcesion["emitLearningEvent(verb='verified_field_check')"]
XapiConcesion --> RespuestaConcesion["ok, source='concesion', alreadyChecked"]
```

**Fuentes del diagrama**
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [checkin.ts:125-319](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L319)

#### Payload de check-in

Ejemplo de payload esperado:

```json
{
  "qrToken": "QR_TOKEN_DE_MATRICULA_O_CONCESION"
}
```

O bien:

```json
{
  "codigo": "MAT-XXXXXX"
}
```

El check-in es idempotente por campo `asistencia_confirmada_at`: si ya está marcado, no vuelve a actualizar ni reenvía notificación. En concesión, también guarda metadatos de check-in.

**Fuentes de sección**
- [checkin.ts:139-167](file://src/pages/api/operacion/asistencia/checkin.ts#L139-L167)
- [checkin.ts:241-259](file://src/pages/api/operacion/asistencia/checkin.ts#L241-L259)

### Emisión de certificados por lote

El lote filtra matrículas, llama a `issueCertificateForMatricula` y clasifica resultados. La emisión individual sigue el mismo núcleo.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Lote as "certificados-lote.ts"
participant Emision as "certificado-emision.ts"
participant Core as "certificados-core.mjs"
participant Strapi as "strapi.ts"
participant Notificar as "notificar.ts"
Operador->>Lote : POST {programaDocumentId, edicionDocumentId}
Lote->>Strapi : GET matriculas(filters)
Strapi-->>Lote : lista de matrículas
loop Por cada matrícula
Lote->>Emision : issueCertificateForMatricula(mat)
Emision->>Core : evaluateCertificateEligibility + computeConciliatedProgramHours
Core-->>Emision : elegibilidad y horas
Emision->>Strapi : CREATE certificados
Emision->>Strapi : UPDATE matriculas(completada) si aplica
Emision->>Notificar : notificarEventoFormacion('certificado.emitido')
Emision-->>Lote : ok, existing, codigo_verificacion
end
Lote-->>Operador : emitidos, yaCertificados, noElegibles, omitidosEstado, errores
```

**Fuentes del diagrama**
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

**Fuentes de sección**
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)

#### Payload de lote de certificados

Ejemplo de payload esperado:

```json
{
  "programaDocumentId": "document-id-del-programa",
  "edicionDocumentId": "document-id-de-la-edicion"
}
```

La respuesta incluye:

```json
{
  "ok": true,
  "emitidos": [
    {
      "matriculaCodigo": "MAT-0001",
      "codigoVerificacion": "HUB-CERT-XXXXXX",
      "email": "estudiante@ejemplo.co"
    }
  ],
  "yaCertificados": ["MAT-0002"],
  "noElegibles": [
    {
      "matriculaCodigo": "MAT-0003",
      "reasons": ["Progreso actual 40% inferior al mínimo requerido (100%)."]
    }
  ],
  "omitidosEstado": ["MAT-0004"],
  "errores": []
}
```

**Fuentes de sección**
- [certificados-lote.ts:26-89](file://src/pages/api/operacion/cursos/certificados-lote.ts#L26-L89)
- [certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)

### Generación de PDFs

La generación de PDF se realiza en `certificados-core.mjs` usando `pdf-lib`. El certificado incluye título, titular, programa, marca, horas certificadas, desglose horario, competencias validadas, nivel de rúbrica, código de verificación, URL de verificación y QR.

```mermaid
flowchart TD
Input["Datos del certificado"] --> CrearPDF["PDFDocument.create()"]
CrearPDF --> Pagina["addPage A4 landscape"]
Pagina --> Fuentes["embedFont HelveticaBold/Helvetica"]
Fuentes --> Fondo["drawRectangle fondo y marco"]
Fondo --> Titulo["drawText PORTAL CENTRALIZADOR DE FORMACION"]
Titulo --> Subtitulo["drawText CERTIFICADO DE PARTICIPACION Y APROBACION"]
Subtitulo --> Titular["drawText nombreTitular"]
Titular --> Programa["drawText tituloPrograma"]
Programa --> Meta["drawText Proyecto, Intensidad, Fecha de emisión"]
Meta --> Extra["drawText Desglose horario y competencias"]
Extra --> Pie["drawText Codigo de verificacion y Verifica autenticidad"]
Pie --> QR["QRCode.toBuffer + embedPng"]
QR --> Save["pdfDoc.save()"]
```

**Fuentes del diagrama**
- [certificados-core.mjs:198-370](file://src/lib/certificados-core.mjs#L198-L370)

**Fuentes de sección**
- [certificados-core.mjs:198-370](file://src/lib/certificados-core.mjs#L198-L370)

## Análisis de dependencias

Los componentes dependen de autenticación, cliente Strapi, notificación, ACL de evidencias y núcleo de certificación.

```mermaid
graph LR
Revisar["revisar.ts"] --> Auth["auth.ts"]
Revisar --> ACL["evidencias-acl.mjs"]
Revisar --> Rubrica["kh-competencias-rubrica.mjs"]
Revisar --> Strapi["strapi.ts"]
Revisar --> Notificar["notificar.ts"]
Manual["manual.ts"] --> Auth
Manual --> Strapi
Manual --> Notificar
Checkin["checkin.ts"] --> Auth
Checkin --> Strapi
Checkin --> Notificar
Lote["certificados-lote.ts"] --> Auth
Lote --> Emision["certificado-emision.ts"]
Lote --> Strapi
Emitir["emitir.ts"] --> Auth
Emitir --> Emision
Emitir --> Strapi
Emision --> Core["certificados-core.mjs"]
Emision --> ACL
Emision --> Strapi
Emision --> Notificar
Core --> PDF["pdf-lib"]
Core --> QR["qrcode"]
```

**Fuentes del diagrama**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación limitada (`pageSize`) para evitar cargas excesivas en listas de asistentes y matrículas.
- El lote de certificados itera matrículas en orden ascendente por fecha de creación y procesa una por vez, lo que limita concurrencia pero facilita trazabilidad de errores.
- La generación de PDF consume CPU y memoria por página; en lotes grandes, considerar procesamiento asíncrono o cola externa si hay cuellos de botella.
- Las llamadas a notificación y XAPI se ejecutan con `.catch(() => {})`, evitando bloqueos por fallos externos, pero también silencian errores. Monitorear colas de webhooks y XAPI es recomendable.
- El tiempo de espera de Strapi es de 10 segundos para lectura/escritura y 15 segundos para acciones personalizadas. Operaciones lentas pueden fallar por timeout.

[No se requieren fuentes porque esta sección proporciona orientación general]

## Guía de solución de problemas

### Idempotencia de matrícula manual

El endpoint genera un `eventId` único por llamada, pero no verifica duplicados locales antes de llamar a Strapi. Si la misma matrícula se activa repetidamente, el comportamiento depende de `result.duplicate` y `result.enrollmentStatus`. Para mayor seguridad, implementar un bloqueo por `email`+`programaSlug` o verificar existencia antes de invocar la acción.

**Fuentes de sección**
- [manual.ts:38-47](file://src/pages/api/operacion/matriculas/manual.ts#L38-L47)
- [manual.ts:49-63](file://src/pages/api/operacion/matriculas/manual.ts#L49-L63)

### Conflictos de progreso

El progreso se refleja en `progreso_pct` y en entregas aprobadas. Si hay cambios concurrentes en `progreso-leccion` o `entregas-practicas`, la evaluación de elegibilidad puede variar entre intentos. Recomendar reintentos con backoff exponencial y registro de versión o timestamp en operaciones críticas.

**Fuentes de sección**
- [certificado-emision.ts:82-99](file://src/lib/certificado-emision.ts#L82-L99)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Evidencias sin acceso

La ACL rechaza accesos cuando no hay sesión válida, cuando el operador no tiene permiso `canReviewEvidencias`, o cuando el programa/marca no está en su alcance. Verificar `operatorSession.canReviewEvidencias`, `marcas` y `programas`.

**Fuentes de sección**
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [revisar.ts:52-55](file://src/pages/api/operacion/entregas/revisar.ts#L52-L55)

### Fallos en generación de lotes

El lote clasifica errores por matrícula individualmente. Si una matrícula falla, continúa con las siguientes. Revisar arrays `noElegibles`, `omitidosEstado` y `errores`. Para diagnósticos, incluir `missingReasons` y `status` en respuestas.

**Fuentes de sección**
- [certificados-lote.ts:47-89](file://src/pages/api/operacion/cursos/certificados-lote.ts#L47-L89)
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)

### Errores comunes de payloads

- `revisar.ts` requiere `entregaDocumentId` y `estadoRevision`.
- `manual.ts` requiere `email` y `programaSlug`.
- `checkin.ts` requiere `qrToken` o `codigo`.
- `certificados-lote.ts` requiere `programaDocumentId`.

**Fuentes de sección**
- [revisar.ts:29-39](file://src/pages/api/operacion/entregas/revisar.ts#L29-L39)
- [manual.ts:27-35](file://src/pages/api/operacion/matriculas/manual.ts#L27-L35)
- [checkin.ts:139-143](file://src/pages/api/operacion/asistencia/checkin.ts#L139-L143)
- [certificados-lote.ts:26-30](file://src/pages/api/operacion/cursos/certificados-lote.ts#L26-L30)

## Conclusión

Las operaciones descritas cubren revisión de entregas, matrícula manual, check-in y emisión masiva de certificados. Cada endpoint valida identidad, aplica reglas de negocio, interactúa con Strapi y emite eventos. La idempotencia parcial, la clasificación de errores en lotes y la ACL de evidencias proporcionan controles importantes. Para producción, reforzar idempotencia explícita, monitoreo de notificaciones y manejo de timeouts es recomendable.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]