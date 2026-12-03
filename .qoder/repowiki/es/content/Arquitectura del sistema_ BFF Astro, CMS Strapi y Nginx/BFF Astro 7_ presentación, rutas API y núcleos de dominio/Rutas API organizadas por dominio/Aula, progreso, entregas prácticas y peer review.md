# Aula, progreso, entregas prácticas y peer review

<cite>
**Archivos referenciados en este documento**
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [strapi.ts](file://src/lib/strapi.ts)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el aula](#estructura-del-proyecto-relacionada-con-el-aula)
3. [Componentes principales de las rutas API](#componentes-principales-de-las-rutas-api)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por ruta](#análisis-detallado-por-ruta)
6. [Relación con Strapi, matrícula, edición de cohorte y progresión pedagógica](#relación-con-strapi-matrícula-edición-de-cohorte-y-progresión-pedagógica)
7. [Análisis de dependencias](#análisis-de-dependencias)
8. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
9. [Guía de solución de problemas](#guía-de-solución-de-problemas)
10. [Conclusión](#conclusión)

## Introducción

Este documento describe las rutas API bajo `src/pages/api/aula` que soportan la experiencia del estudiante dentro del aula: interacción con el asistente pedagógico, envío de entregas prácticas, inscripción gratuita a recursos o programas, revisión entre pares y actualización del progreso por lección.

El sistema se compone de dos entornos separados:

- Un BFF Astro 7 en servidor (adaptador `@astrojs/node`) que expone las rutas API y renderiza páginas.
- Un Strapi 5 sobre PostgreSQL que almacena los content-types como `programa`, `modulo`, `leccion`, `matricula`, `edicion-cohorte`, `progreso-leccion`, `entrega-practica`, `concesion-acceso` y otros.

Las rutas analizadas aquí son endpoints JSON consumidos por la interfaz del aula. No deben confundirse con las páginas `.astro` ni con los controladores internos de Strapi.

## Estructura del proyecto relacionada con el aula

Las rutas están organizadas por funcionalidad dentro de `src/pages/api/aula`:

| Ruta | Responsabilidad principal | Autenticación | Content-Type esperado |
|---|---|---|---|
| `POST /api/aula/asistente` | Consulta socrática al asistente pedagógico con RAG restringido por acceso | Sesión de estudiante | `application/json` |
| `POST /api/aula/entregas` | Crear o actualizar entrega práctica y evidencia privada | Sesión de estudiante | `multipart/form-data` o `application/json` |
| `POST /api/aula/inscribir-gratis` | Activar acceso gratuito mediante concesión | Opcional; puede generar enlace mágico | `application/json` |
| `GET /api/aula/peer-review` | Listar entregas compartibles para revisión entre pares | Sesión de estudiante | Ninguno |
| `POST /api/aula/peer-review` | Registrar revisión entre pares sobre una entrega | Sesión de estudiante | `application/json` |
| `POST /api/aula/progreso` | Actualizar estado de progreso por lección y recalcular porcentaje | Sesión de estudiante | `application/json` |

```mermaid
graph TB
Cliente["Cliente del aula<br/>Navegador o aplicación"] --> Asistente["POST /api/aula/asistente"]
Cliente --> Entregas["POST /api/aula/entregas"]
Cliente --> Inscripcion["POST /api/aula/inscribir-gratis"]
Cliente --> PeerReviewGet["GET /api/aula/peer-review"]
Cliente --> PeerReviewPost["POST /api/aula/peer-review"]
Cliente --> Progreso["POST /api/aula/progreso"]
Asistente --> Biblioteca["Biblioteca personal"]
Asistente --> Qdrant["Fragmentos autorizados"]
Asistente --> Telemetria["Telemetría de aprendizaje"]
Entregas --> StrapiMatricula["Strapi: matriculas"]
Entregas --> StrapiEntrega["Strapi: entregas-practicas"]
Entregas --> AlmacenPrivado["Almacenamiento privado de evidencias"]
Inscripcion --> Recursos["Carga de recurso o programa"]
Inscripcion --> Concesiones["Concesiones de acceso"]
Inscripcion --> Reservas["Servicio de reservas"]
PeerReviewGet --> StrapiMatricula
PeerReviewGet --> StrapiEntrega
PeerReviewPost --> StrapiEntrega
Progreso --> StrapiMatricula
Progreso --> StrapiProgreso["Strapi: progresos-lecciones"]
```

**Fuentes del diagrama**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [inscribir-gratis.ts:4-6](file://src/pages/api/aula/inscribir-gratis.ts#L4-L6)
- [peer-review.ts:16-169](file://src/pages/api/aula/peer-review.ts#L16-L169)
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

**Fuentes de sección**
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

## Componentes principales de las rutas API

Las rutas comparten patrones comunes:

1. **Autenticación por sesión de estudiante.** La mayoría lee un token de cookie y obtiene una sesión portal antes de acceder a datos personales.
2. **Validación temprana.** Los campos requeridos se validan antes de llamar a Strapi.
3. **Uso de helpers de dominio.** Las reglas pedagógicas, de privacidad y de rúbrica residen en módulos `.mjs` reutilizables.
4. **Comunicación con Strapi.** Las operaciones usan `strapiFetch`, `strapiFetchOne`, `strapiCreate` y `strapiUpdate`.
5. **Eventos de aprendizaje.** Las acciones relevantes emiten eventos XAPI sin bloquear la respuesta principal.

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [kh-competencias-rubrica.mjs:1-261](file://src/lib/kh-competencias-rubrica.mjs#L1-L261)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Aula as "Ruta API del aula"
participant Dominio as "Módulos de dominio"
participant Strapi as "Strapi"
participant Privado as "Almacenamiento privado"
participant Notificacion as "Notificaciones y telemetría"
Estudiante->>Aula : Solicitud POST con matrícula y lección
Aula->>Aula : Validar sesión y cuerpo
Aula->>Dominio : Validar payload y reglas pedagógicas
Dominio-->>Aula : Resultado de validación
Aula->>Strapi : Leer matrícula y verificar estado activo
Strapi-->>Aula : Matrícula con estudiante y programa
Aula->>Strapi : Buscar entrega existente
Strapi-->>Aula : Entrega previa o ausencia
alt Archivo adjunto
Aula->>Privado : Escribir evidencia privada
Privado-->>Aula : Metadatos privados
Aula->>Strapi : Actualizar entrega con ruta privada
end
Aula->>Notificacion : Emitir evento de aprendizaje
Aula-->>Estudiante : Respuesta JSON con entrega y URL segura
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [kh-competencias-rubrica.mjs:242-260](file://src/lib/kh-competencias-rubrica.mjs#L242-L260)
- [strapi.ts:66-136](file://src/lib/strapi.ts#L66-L136)

## Análisis detallado por ruta

### POST /api/aula/asistente

Esta ruta permite al estudiante hacer una consulta socrática al asistente pedagógico. El flujo es:

1. Se extrae el token de la cookie y se valida la sesión.
2. Se parsea el cuerpo JSON.
3. Se valida que la consulta tenga al menos cuatro caracteres.
4. Se valida el modo pedagógico permitido para estudiantes.
5. Se carga la biblioteca personal del estudiante.
6. Se filtran los fragmentos autorizados desde Qdrant.
7. Si no hay concesiones vigentes, se responde con error 403.
8. Se construye la respuesta pedagógica y se emite un evento de aprendizaje.

#### Parámetros esperados

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `query` | string | Sí | Consulta o hipótesis práctica mínima de cuatro caracteres. |
| `mode` | string | No | Modo pedagógico. Valores permitidos: `tutor_socratico` o `resistencia_calibrada`. |
| `recursoSlug` | string | No | Slug del recurso solicitado para filtrar fragmentos. |
| `leccionSlug` | string | No | Slug de la lección actual. |
| `leccionTitulo` | string | No | Título de la lección para contextualizar la respuesta. |

#### Cuerpo de solicitud

```json
{
  "query": "¿Cómo aplico el criterio técnico en este caso real?",
  "mode": "tutor_socratico",
  "leccionSlug": "caso-tecnico-01",
  "leccionTitulo": "Caso técnico 01"
}
```

#### Respuesta exitosa

```json
{
  "ok": true,
  "qdrantAvailable": true,
  "filterApplied": true,
  "assistant": {
    "respuesta": "Texto pedagógico generado por el asistente.",
    "citations": []
  },
  "telemetry": {
    "available": false,
    "readOnly": true
  }
}
```

#### Códigos de error habituales

| Código o estado | Significado |
|---|---|
| `401` | No hay sesión activa. |
| `400` | JSON inválido o consulta menor a cuatro caracteres. |
| `403` | Modo no permitido o sin concesiones de acceso vigentes. |
| `500` | Error ejecutando la consulta socrática. |

#### Ejemplo de error por modo no permitido

```json
{
  "ok": false,
  "code": "mode_not_allowed_for_student",
  "error": "Modo no permitido en el aula. Usa tutor_socratico o resistencia_calibrada."
}
```

#### Ejemplo de error por falta de concesiones

```json
{
  "ok": false,
  "blocked": true,
  "code": "no_active_access_grants",
  "error": "No tienes concesiones de acceso vigentes (AccessGrant) para consultar fragmentos en RAG."
}
```

**Fuentes de sección**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)

### POST /api/aula/entregas

Esta ruta crea o actualiza una entrega práctica asociada a una matrícula y una lección. Soporta dos formatos:

- `multipart/form-data` para archivos adjuntos.
- `application/json` para texto, referencia externa y metadatos.

#### Parámetros esperados

| Campo | Formato | Obligatorio | Descripción |
|---|---|---:|---|
| `matriculaDocumentId` | ambos | Sí | Identificador de la matrícula del estudiante. |
| `leccionDocumentId` | ambos | Sí | Identificador de la lección. |
| `evidenciaTexto` | ambos | Condicional | Texto descriptivo mínimo de diez caracteres si no hay archivo ni referencia. |
| `externalPracticeRef` | ambos | No | URL válida o ruta interna. |
| `reflexionMetacognitiva` | ambos | Condicional | Requerida según reglas del programa. |
| `errorObservadoEmt` | ambos | No | Registro de error observado para gestión de errores. |
| `archivo` | `multipart/form-data` | No | Archivo hasta diez megabytes con tipos permitidos. |

#### Tipos de archivo permitidos

Los valores incluyen imágenes JPG, PNG y WEBP, PDF, DOCX, XLSX, TXT, CSV y ZIP. El límite es diez megabytes.

#### Cuerpo JSON de ejemplo

```json
{
  "matriculaDocumentId": "mat-123",
  "leccionDocumentId": "lec-456",
  "evidenciaTexto": "Descripción técnica de mi evidencia.",
  "externalPracticeRef": "https://mi-repositorio/ejemplo",
  "reflexionMetacognitiva": "Aplicué el criterio técnico porque...",
  "errorObservadoEmt": "El servicio respondió con código inesperado."
}
```

#### Respuesta exitosa

```json
{
  "ok": true,
  "entrega": {
    "documentId": "ent-789",
    "estado_revision": "pendiente",
    "privacidad": "privada_titular",
    "archivoUrl": "/api/evidencias/ent-789/archivo",
    "archivoNombre": "evidencia.pdf"
  }
}
```

#### Códigos de error habituales

| Estado | Significado |
|---|---|
| `401` | Inicia sesión para enviar tu entrega práctica. |
| `400` | Formato inválido, campos faltantes o validación de payload fallida. |
| `403` | La matrícula no pertenece al estudiante autenticado o no está activa. |
| `409` | La entrega ya fue aprobada en esa lección. |
| `500` | Error guardando la entrega práctica. |

#### Ejemplo de error por matrícula inactiva

```json
{
  "ok": false,
  "error": "La matrícula no está activa."
}
```

#### Ejemplo de error por entrega duplicada aprobada

```json
{
  "ok": false,
  "error": "Tu entrega práctica en esta lección ya fue aprobada."
}
```

**Fuentes de sección**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [kh-competencias-rubrica.mjs:242-260](file://src/lib/kh-competencias-rubrica.mjs#L242-L260)

### POST /api/aula/inscribir-gratis

Esta ruta es un adaptador directo hacia `handleFreeAcquisition`. Su responsabilidad es delegar toda la lógica de adquisición gratuita al módulo correspondiente.

#### Parámetros esperados

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `recursoSlug` | string | Condición | Slug del recurso cuando no se usa `programaSlug`. |
| `programaSlug` | string | Condición | Slug del programa cuando no se usa `recursoSlug`. |
| `offerCode` | string | No | Código de oferta comercial. |
| `edicionCodigo` | string | No | Código de edición de cohorte. |
| `disponibilidadId` | string | No | Franja de disponibilidad para reservas. |
| `nombre` | string | Condición | Nombre completo mínimo de dos caracteres. |
| `email` | string | Sí | Correo electrónico válido. |
| `telefono` | string | No | Teléfono opcional. |

#### Cuerpo de solicitud

```json
{
  "programaSlug": "programa-formacion",
  "nombre": "Ana García",
  "email": "ana@ejemplo.co",
  "telefono": "+573000000000"
}
```

#### Respuesta exitosa con sesión activa

```json
{
  "ok": true,
  "hasActiveSession": true,
  "grantCodigo": "grn-123",
  "matriculaCodigo": "mat-456",
  "qrToken": null,
  "edicionCodigo": "COH-2026-01",
  "recursoSlug": "programa-formacion",
  "programaSlug": "programa-formacion",
  "portalAprendizajeUrl": "https://formacion.iwage.co/mi-aprendizaje"
}
```

#### Respuesta exitosa sin sesión activa

```json
{
  "ok": true,
  "hasActiveSession": false,
  "verificationRequired": true,
  "recursoSlug": "programa-formacion",
  "programaSlug": "programa-formacion",
  "message": "Solicitud procesada. Revisa tu correo para verificar tu identidad y acceder a tu biblioteca.",
  "loginUrl": "https://formacion.iwage.co/auth/login"
}
```

#### Códigos de error habituales

| Estado | Significado |
|---|---|
| `400` | JSON inválido, nombre corto, correo inválido o slug faltante. |
| `404` | Recurso no encontrado. |
| `409` | Preventa deshabilitada, recurso no disponible, oferta requiere pago, edición cerrada, cupo lleno o slot no disponible. |
| `500` | No se pudo completar la adquisición gratuita. |

#### Ejemplo de error por preventa deshabilitada

```json
{
  "ok": false,
  "code": "presale_disabled_v1",
  "error": "La preventa no está habilitada en esta versión."
}
```

#### Ejemplo de error por cupo lleno

```json
{
  "ok": false,
  "code": "edition_full",
  "error": "Los cupos de esta edición ya están completos."
}
```

**Fuentes de sección**
- [inscribir-gratis.ts:4-6](file://src/pages/api/aula/inscribir-gratis.ts#L4-L6)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### GET /api/aula/peer-review

Esta ruta lista entregas prácticas compartibles para revisión entre pares.

#### Query parameters

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `programaSlug` | string | No | Filtra entregas solo del programa indicado. |

#### Respuesta exitosa vacía

```json
{
  "ok": true,
  "entregasPares": []
}
```

#### Respuesta exitosa con entregas

```json
{
  "ok": true,
  "entregasPares": [
    {
      "documentId": "ent-111",
      "programaTitulo": "Programa de formación",
      "programaSlug": "programa-formacion",
      "leccionTitulo": "Lección práctica",
      "privacidad": "compartible_anonimizada",
      "autorVisible": "Compañero anónimo de cohorte",
      "evidenciaTexto": "Mi evidencia técnica.",
      "revisionesParesCount": 0
    }
  ]
}
```

#### Códigos de error habituales

| Estado | Significado |
|---|---|
| `401` | Autenticación requerida. |
| `500` | Error cargando entregas de pares. |

**Fuentes de sección**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)

### POST /api/aula/peer-review

Esta ruta registra una revisión entre pares sobre una entrega práctica.

#### Cuerpo de solicitud

```json
{
  "entregaDocumentId": "ent-111",
  "rubricaScores": {
    "A_diagnostico": 3,
    "B_ejecucion": 3,
    "C_gestion_errores": 2,
    "D_documentacion": 3
  },
  "comentario": "La ejecución cumple el criterio técnico, pero la documentación podría mejorar."
}
```

#### Respuesta exitosa

```json
{
  "ok": true,
  "entregaDocumentId": "ent-111",
  "review": {
    "reviewerSubjectKey": "subject-key-estudiante",
    "reviewerLabel": "Par",
    "scores": {
      "A_diagnostico": 3,
      "B_ejecucion": 3,
      "C_gestion_errores": 2,
      "D_documentacion": 3
    },
    "promedio": 2.75,
    "aprobadaSugerida": true,
    "comentario": "La ejecución cumple el criterio técnico, pero la documentación podría mejorar.",
    "revisadoAt": "2026-01-01T12:00:00.000Z"
  },
  "totalPeerReviews": 1
}
```

#### Códigos de error habituales

| Estado | Significado |
|---|---|
| `401` | Autenticación requerida. |
| `400` | JSON inválido o comentario menor a quince caracteres. |
| `403` | No se pudo resolver la identidad del revisor, autoevaluación prohibida o revisor no inscrito en el programa. |
| `500` | Error registrando evaluación entre pares. |

#### Ejemplo de error por autoevaluación prohibida

```json
{
  "ok": false,
  "status": 403,
  "code": "self_review_forbidden",
  "error": "No puedes evaluar tu propia entrega práctica."
}
```

#### Ejemplo de error por revisor no autorizado

```json
{
  "ok": false,
  "status": 403,
  "code": "peer_not_enrolled",
  "error": "Solo participantes con matrícula activa/completada en este programa pueden emitir revisión entre pares."
}
```

**Fuentes de sección**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### POST /api/aula/progreso

Esta ruta actualiza el progreso de una lección y recalcula el porcentaje de avance del programa.

#### Cuerpo de solicitud

```json
{
  "matriculaDocumentId": "mat-123",
  "leccionDocumentId": "lec-456",
  "estado": "completada",
  "checklistMarcado": ["paso-1", "paso-2"],
  "puntajeQuiz": 85
}
```

#### Respuesta exitosa

```json
{
  "ok": true,
  "progresoPct": 60,
  "completadas": 6,
  "totalLecciones": 10
}
```

#### Códigos de error habituales

| Estado | Significado |
|---|---|
| `401` | No autorizado. |
| `400` | JSON inválido o campos faltantes. |
| `403` | Matrícula no pertenece al estudiante o no está activa. |
| `500` | Error guardando progreso. |

#### Ejemplo de error por matrícula inactiva

```json
{
  "ok": false,
  "error": "La matrícula no está activa"
}
```

**Fuentes de sección**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

## Relación con Strapi, matrícula, edición de cohorte y progresión pedagógica

Las rutas consumen content-types de Strapi mediante funciones centralizadas. Esta sección explica cómo cada ruta se relaciona con los modelos del dominio.

| Content-type de Strapi | Uso principal | Ruta más relevante |
|---|---|---|
| `programa` | Define título, slug, marca y reglas de certificado. | `entregas.ts`, `progreso.ts`, `inscribir-gratis.ts` |
| `modulo` | Agrupa lecciones dentro de un programa. | `progreso.ts` |
| `leccion` | Unidad pedagógica vinculada a progreso y entregas. | `entregas.ts`, `peer-review.ts`, `progreso.ts` |
| `matricula` | Vincula estudiante, programa y estado de inscripción. | Todas las rutas del aula. |
| `edicion-cohorte` | Controla ediciones abiertas, cupos y franjas de disponibilidad. | `inscribir-gratis.ts` |
| `progreso-leccion` | Registra estado, checklist y puntaje por lección. | `progreso.ts` |
| `entrega-practica` | Guarda evidencia, reflexión, revisión entre pares y privacidad. | `entregas.ts`, `peer-review.ts` |
| `concesion-acceso` | Activa acceso gratuito y verifica cupos. | `inscribir-gratis.ts` |

```mermaid
flowchart TD
Inicio["Solicitud al aula"] --> Matricula["Leer matrícula"]
Matricula --> Estado{"Estado activo o completada?"}
Estado --> |No| Rechazo["Error 403: matrícula no activa"]
Estado --> |Sí| Modelo{"Modelo objetivo"}
Modelo --> |Progreso| Progreso["Crear o actualizar progreso-leccion"]
Modelo --> |Entrega| Entrega["Buscar entrega existente"]
Modelo --> |Peer Review| Revision["Validar identidad y programa"]
Modelo --> |Inscripción| Inscripcion["Cargar recurso, oferta y edición"]
Progreso --> Porcentaje["Recalcular porcentaje de programa"]
Porcentaje --> Completado{"Porcentaje igual a cien?"}
Completado --> |Sí| ActualizarMatricula["Actualizar matrícula a completada"]
Completado --> |No| Final["Respuesta con progreso"]
Entrega --> Duplicada{"Ya aprobada?"}
Duplicada --> |Sí| Error409["Error 409: entrega duplicada aprobada"]
Duplicada --> |No| Guardar["Guardar o actualizar entrega"]
Revision --> Autorizada{"Revisor autorizado?"}
Autorizada --> |No| Error403["Error 403: revisión no autorizada"]
Autorizada --> |Sí| GuardarRevision["Actualizar revisiones_pares_json"]
Inscripcion --> Oferta{"Oferta gratuita y disponible?"}
Oferta --> |No| Error409["Error 409: preventa, cupo o requisito de pago"]
Oferta --> |Sí| Activar["Activar concesión y notificar"]
```

**Fuentes del diagrama**
- [progreso.ts:37-103](file://src/pages/api/aula/progreso.ts#L37-L103)
- [entregas.ts:72-131](file://src/pages/api/aula/entregas.ts#L72-L131)
- [peer-review.ts:106-142](file://src/pages/api/aula/peer-review.ts#L106-L142)
- [free-acquisition-handler.ts:61-248](file://src/lib/free-acquisition-handler.ts#L61-L248)

### Progresión pedagógica

El progreso se calcula contando lecciones completadas sobre el total de lecciones definidas en los módulos del programa. Cuando el porcentaje alcanza cien y la matrícula aún no está completada, la ruta actualiza la matrícula y emite un evento de programa completado.

El puntaje del quiz se trunca entre cero y cien y se redondea. El campo `estado` acepta explícitamente `en_progreso`; cualquier otro valor se normaliza a `completada`.

**Fuentes de sección**
- [progreso.ts:27-103](file://src/pages/api/aula/progreso.ts#L27-L103)

### Privacidad de entregas

Las entregas pueden tener tres niveles de privacidad:

| Nivel | Significado |
|---|---|
| `privada_titular` | Solo el titular y revisores autorizados. |
| `compartible_anonimizada` | Portafolio abierto anónimo sin nombre ni archivos privados. |
| `publicable_autorizada` | Portafolio abierto con atribución y consentimiento revocable. |

La revisión entre pares solo considera entregas con privacidad compartible o publicable, excepto cuando la entrega sigue pendiente y el revisor pertenece al mismo programa.

**Fuentes de sección**
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [peer-review.ts:55-77](file://src/pages/api/aula/peer-review.ts#L55-L77)

## Análisis de dependencias

Las rutas dependen de capas claras:

- **Capa de presentación:** rutas Astro API.
- **Capa de dominio:** validaciones pedagógicas, rúbricas y privacidad.
- **Capa de integración:** llamadas a Strapi, almacenamiento privado, servicios externos y telemetría.

```mermaid
graph LR
Asistente["asistente.ts"] --> PortalAuth["portal-auth"]
Asistente --> Biblioteca["mi-biblioteca-loader"]
Asistente --> RAG["kh-rag-core.mjs"]
Asistente --> Qdrant["kh-rag-qdrant"]
Asistente --> XAPI["kh-xapi"]
Entregas["entregas.ts"] --> EntregasCore["entregas-core.mjs"]
Entregas --> Rubrica["kh-competencias-rubrica.mjs"]
Entregas --> EstrategiaACL["evidencias-acl.mjs"]
Entregas --> PrivateStorage["private-storage.mjs"]
Entregas --> Strapi["strapi.ts"]
Inscripcion["inscribir-gratis.ts"] --> FreeHandler["free-acquisition-handler.ts"]
PeerReview["peer-review.ts"] --> PortfolioCore["kh-portfolio-core.mjs"]
PeerReview --> ProjectsLoader["kh-projects-loader"]
PeerReview --> Strapi
Progreso["progreso.ts"] --> EstrategiaACL
Progreso --> Strapi
```

**Fuentes del diagrama**
- [asistente.ts:1-11](file://src/pages/api/aula/asistente.ts#L1-L11)
- [entregas.ts:1-9](file://src/pages/api/aula/entregas.ts#L1-L9)
- [inscribir-gratis.ts:1-2](file://src/pages/api/aula/inscribir-gratis.ts#L1-L2)
- [peer-review.ts:1-7](file://src/pages/api/aula/peer-review.ts#L1-L7)
- [progreso.ts:1-6](file://src/pages/api/aula/progreso.ts#L1-L6)

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [kh-competencias-rubrica.mjs:1-261](file://src/lib/kh-competencias-rubrica.mjs#L1-L261)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)

## Consideraciones de rendimiento

Las rutas actuales realizan varias lecturas a Strapi por solicitud. Para evitar lecturas repetitivas de programas y módulos durante el aula, se recomienda:

1. **Evitar consultas innecesarias.** No volver a cargar el programa completo si ya está disponible en la sesión o en el contexto de la página.
2. **Limitar poblaciones grandes.** Las rutas ya usan `pagination.pageSize`, pero deben mantenerse conservadoras para no traer cientos de registros en cada llamada.
3. **Preferir filtros específicos.** Usar filtros por `matricula.documentId` y `leccion.documentId` en lugar de listar todas las entregas o progresos.
4. **Separar cálculos pesados.** El cálculo de porcentaje de programa debe evitarse en rutas de lectura frecuente; preferiblemente calcularlo en colas o caché cuando sea posible.
5. **Manejar errores asíncronos sin bloquear.** Las notificaciones y eventos XAPI ya usan `.catch()` para no afectar la respuesta principal.
6. **Controlar timeouts.** Las llamadas a Strapi tienen timeouts de diez segundos; las acciones externas pueden usar tiempos distintos.
7. **No exponer archivos privados directamente.** Las evidencias se escriben fuera de `strapi/public/uploads` y se acceden mediante endpoints con ACL.

**Fuentes de sección**
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)
- [entregas.ts:94-102](file://src/pages/api/aula/entregas.ts#L94-L102)
- [peer-review.ts:33-53](file://src/pages/api/aula/peer-review.ts#L33-L53)
- [strapi.ts:66-136](file://src/lib/strapi.ts#L66-L136)

## Guía de solución de problemas

### Matrícula inactiva

Si la matrícula no tiene estado `activa` o `completada`, las rutas devuelven `403`. Verifica primero la matrícula antes de intentar guardar progreso o entregas.

### Lección no encontrada

Si la lección no existe o no está vinculada correctamente a la matrícula, las llamadas a Strapi pueden fallar. Valida `leccionDocumentId` y confirma que la matrícula corresponde al estudiante autenticado.

### Entrega duplicada aprobada

Si ya existe una entrega aprobada para la misma matrícula y lección, la ruta devuelve `409`. En ese caso, el estudiante no debe poder crear otra entrega aprobada en la misma lección.

### Revisión no autorizada

La revisión entre pares falla con `403` si:

- El revisor intenta evaluarse a sí mismo.
- El revisor no tiene matrícula activa o completada en el programa.
- No se pudo resolver la identidad del revisor.

### JSON inválido o campos faltantes

Las rutas devuelven `400` cuando el cuerpo no es JSON válido o faltan campos obligatorios como `matriculaDocumentId` o `leccionDocumentId`.

### Error interno

Los bloques `try/catch` devuelven `500` con un mensaje genérico. En producción, registra el error original en el servidor sin exponerlo al cliente.

**Fuentes de sección**
- [entregas.ts:72-106](file://src/pages/api/aula/entregas.ts#L72-L106)
- [peer-review.ts:106-138](file://src/pages/api/aula/peer-review.ts#L106-L138)
- [progreso.ts:37-47](file://src/pages/api/aula/progreso.ts#L37-L47)
- [asistente.ts:23-52](file://src/pages/api/aula/asistente.ts#L23-L52)

## Conclusión

Las rutas del aula forman un conjunto coherente de endpoints JSON que conectan la experiencia del estudiante con Strapi, el almacenamiento privado de evidencias y los eventos de aprendizaje. Cada ruta aplica autenticación, validación temprana y reglas pedagógicas antes de persistir datos.

Los puntos críticos para mantener estas rutas estables son:

- Validar siempre la matrícula y su estado antes de escribir progreso o entregas.
- Respetar los límites de tamaño, tipos de archivo y requisitos pedagógicos.
- Aplicar privacidad estricta a las evidencias y permitir revisión entre pares solo cuando corresponda.
- Evitar lecturas repetitivas de programas y módulos.
- Tratar errores de Strapi, servicios externos y telemetría sin exponer detalles sensibles al cliente.