# Proyectos personales, hitos y portafolio

<cite>
**Archivos referenciados en este documento**
- [proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
- [kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [schema.json de proyecto-usuario](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json de hito-proyecto](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
- [proyectos.astro](file://src/pages/mi-aprendizaje/proyectos.astro)
- [portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [archivo.ts del portafolio](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)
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

## Introducción

Este documento explica cómo el sistema gestiona proyectos personales, hitos de aplicación real y portafolio público del estudiante. El flujo se apoya en dos planos separados:

- Un BFF Astro 7 que sirve las páginas y endpoints privados o públicos.
- Un Strapi 5 con PostgreSQL que almacena los content-types `proyecto-usuario` y `hito-proyecto`, además de entregas prácticas, matriculas y relaciones.

El endpoint `/api/mi-aprendizaje/proyectos` es el centro operativo del estudiante. Permite listar sus proyectos, crearlos, actualizar su estado, añadir hitos, registrar seguimiento de transferencia a 30/60/90 días y eliminar proyectos cuando no hay evidencias aprobadas.

El módulo `kh-portfolio-core.mjs` consolida qué entregas pueden aparecer en el portafolio público, cómo se aplica el consentimiento revocable, cómo se construye la tarjeta pública y cómo se valida la revisión entre pares.

Los content-types de Strapi definen campos clave como `codigo`, `subject_key`, `titulo`, `estado`, `orden`, `privacidad`, `consentimiento_publicacion_at` y `consentimiento_revocado_at`. Las relaciones vinculan un proyecto a su estudiante, recurso, matrícula, hitos y entregas prácticas.

## Estructura del proyecto

La lógica relevante para este tema se organiza en tres capas:

| Capa | Responsabilidad | Archivos representativos |
|---|---|---|
| Página y API privada | Autenticación, validación, escritura en Strapi y emisión de eventos xAPI | `src/pages/api/mi-aprendizaje/proyectos.ts`, `src/pages/mi-aprendizaje/proyectos.astro` |
| Núcleo de dominio | Validaciones, estados, códigos, ventanas de seguimiento, resumen LTEM y recomendaciones | `src/lib/kh-projects-core.mjs`, `src/lib/kh-projects-loader.ts` |
| Portafolio y privacidad | Consentimiento, elegibilidad pública, tarjeta resumida y ACL de archivos | `src/lib/kh-portfolio-core.mjs`, `src/lib/evidencias-acl.mjs`, `src/pages/portafolio/index.astro`, `src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts` |
| Modelo de datos | Content-types de Strapi | `strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json`, `strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json` |

```mermaid
graph TB
Estudiante["Estudiante autenticado"] --> PortalProyectos["Página Mi Aprendizaje · Proyectos"]
PortalProyectos --> ApiProyectos["Endpoint /api/mi-aprendizaje/proyectos"]
ApiProyectos --> CoreProyectos["Núcleo kh-projects-core.mjs"]
ApiProyectos --> LoaderProyectos["Cargador kh-projects-loader.ts"]
LoaderProyectos --> StrapiProyectos["Strapi proyectos-usuario"]
LoaderProyectos --> StrapiHitos["Strapi hitos-proyecto"]
LoaderProyectos --> StrapiEntregas["Strapi entregas-practicas"]
PortafolioPublico["Portafolio público"] --> CorePortfolio["Núcleo kh-portfolio-core.mjs"]
CorePortfolio --> StrapiEntregas
ArchivoPublico["Descarga de evidencia pública"] --> CorePortfolio
ArchivoPublico --> StrapiEntregas
```

**Fuentes del diagrama**
- [proyectos.ts:46-382](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L382)
- [kh-projects-loader.ts:57-169](file://src/lib/kh-projects-loader.ts#L57-L169)
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)
- [portafolio/index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [archivo.ts del portafolio:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

**Fuentes de sección**
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [portafolio/index.astro:1-102](file://src/pages/portafolio/index.astro#L1-L102)

## Componentes principales

### Endpoint de proyectos personales

El archivo `src/pages/api/mi-aprendizaje/proyectos.ts` expone un GET y un POST.

El GET requiere sesión de portal y carga el espacio de trabajo del estudiante mediante `loadUserProjectsWorkspace`. Devuelve:

- `subjectKey`.
- `proyectos`.
- `ltemDashboard`.
- `recomendaciones`.
- `seguimientoPresets`.

El POST acepta acciones controladas por el campo `action`:

| Acción | Propósito | Validación principal | Respuesta típica |
|---|---|---|---|
| `create_project` | Crear proyecto personal vinculado a `subject_key` | Título, dominio, fecha, matrícula verificada, recurso publicado | Proyecto creado, hitos iniciales opcionales y evento xAPI |
| `update_project` | Actualizar título, descripción, dominio, estado, impacto y consentimiento | Estado permitido, fecha válida, estructura de impacto | Proyecto revalidado y reloaded |
| `add_milestone` | Añadir hito al proyecto | Título, orden, origen de aplicación | Código del hito y proyecto actualizado |
| `update_milestone` | Modificar hito existente | Hito pertenece al proyecto, estado válido | Evento xAPI si pasa a completado |
| `record_followup` | Registrar chequeo de transferencia | Día dentro del calendario, texto mínimo | Check ordenado cronológicamente |
| `delete_project` | Eliminar proyecto | No debe tener entregas aprobadas | Hitos eliminados y proyecto borrado |

**Fuentes de sección**
- [proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)
- [proyectos.ts:72-188](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L188)
- [proyectos.ts:190-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L190-L376)

### Núcleo de proyectos

El archivo `src/lib/kh-projects-core.mjs` define constantes, generadores de código, normalizadores y validadores.

Funciones clave:

- `generateProjectCode` genera un identificador único tipo `PRY-YYYY-SUFFIX`.
- `generateMilestoneCode` genera un identificador único tipo `HIT-YYYY-SUFFIX`.
- `normalizeFollowupSchedule` acepta presets, cadenas o arrays y produce hasta seis días válidos entre 1 y 365.
- `validateProjectOwnership` verifica que `subject_key` coincida con el propietario.
- `validateProjectInput` valida título, descripción, dominio, estado, fecha y estructura de impacto.
- `validateMilestoneInput` valida título, orden, estado, día objetivo, origen y notas.
- `validateFollowupCheckInput` valida día, clasificación de transferencia, texto mínimo y banderas QR o apoyo entre pares.
- `evaluateFollowupWindows` calcula `futuro`, `proximo`, `pendiente_vencido` o `completado`.
- `computeProjectProgress` calcula total, pendientes, en progreso, completados y porcentaje.
- `serializeUserProject` ordena hitos por `orden` y construye una respuesta limpia para el frontend.
- `buildLtemDashboardSummary` construye un tablero anti-vanidad por niveles LTEM.
- `buildNextStepRecommendations` limita las sugerencias a máximo tres elementos.

**Fuentes de sección**
- [kh-projects-core.mjs:37-69](file://src/lib/kh-projects-core.mjs#L37-L69)
- [kh-projects-core.mjs:71-141](file://src/lib/kh-projects-core.mjs#L71-L141)
- [kh-projects-core.mjs:143-249](file://src/lib/kh-projects-core.mjs#L143-L249)
- [kh-projects-core.mjs:251-356](file://src/lib/kh-projects-core.mjs#L251-L356)
- [kh-projects-core.mjs:358-577](file://src/lib/kh-projects-core.mjs#L358-L577)

### Cargador de espacio de trabajo

El archivo `src/lib/kh-projects-loader.ts` resuelve la identidad del estudiante y carga en paralelo:

- Proyectos filtrados por `subject_key`.
- Matrículas con programa, marca, entregas y progresos.
- Biblioteca personal.
- Catálogo de recursos publicados.
- Relaciones de recursos.
- Eventos de aprendizaje del actor.

El cargador aplica `serializeUserProject` a cada proyecto y construye el dashboard LTEM y las recomendaciones acotadas.

**Fuentes de sección**
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-projects-loader.ts:57-169](file://src/lib/kh-projects-loader.ts#L57-L169)

### Núcleo de portafolio

El archivo `src/lib/kh-portfolio-core.mjs` define tres niveles de privacidad:

- `privada_titular`.
- `compartible_anonimizada`.
- `publicable_autorizada`.

Funciones clave:

- `validatePortfolioConsentUpdate` verifica titularidad, nivel de privacidad, alias público y timestamps de consentimiento.
- `isEntregaPublicPortfolioEligible` exige aprobación y un nivel público sin revocación posterior.
- `isEntregaFilePubliclyAuthorized` permite descarga pública solo cuando la privacidad es `publicable_autorizada`.
- `projectPublicPortfolioCard` construye una tarjeta segura para el portafolio público.
- `validatePeerReviewSubmission` prohíbe autoevaluación, valida matrícula del programa y aplica rúbrica de cuatro niveles.

**Fuentes de sección**
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)
- [kh-portfolio-core.mjs:131-214](file://src/lib/kh-portfolio-core.mjs#L131-L214)

### ACL de evidencias

El archivo `src/lib/evidencias-acl.mjs` resuelve un `subject_key` seguro desde el registro de estudiante y decide acceso a evidencias.

Reglas principales:

- Sin sesión de portal ni operador, el acceso es denegado.
- El estudiante titular puede acceder por coincidencia de `documentId` o `subject_key`.
- Los operadores requieren permiso explícito `canReviewEvidencias`.
- Los operadores scoped deben coincidir por marca o programa.

El archivo `src/lib/downloads-acl.mjs` es un helper simple que valida el estado de matrícula cuando un recurso requiere matrícula activa o completada.

**Fuentes de sección**
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [evidencias-acl.mjs:21-77](file://src/lib/evidencias-acl.mjs#L21-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Estudiante"
participant Astro as "BFF Astro"
participant Api as "API /mi-aprendizaje/proyectos"
participant Core as "kh-projects-core.mjs"
participant Loader as "kh-projects-loader.ts"
participant Strapi as "Strapi"
participant Xapi as "xAPI"
Usuario->>Astro : "GET /mi-aprendizaje/proyectos"
Astro->>Loader : "loadUserProjectsWorkspace"
Loader->>Strapi : "Consultar proyectos, matrículas, entregas y eventos"
Strapi-->>Loader : "Datos crudos"
Loader->>Core : "serializeUserProject y LTEM"
Core-->>Loader : "Proyectos serializados y resumen"
Loader-->>Astro : "Espacio de trabajo"
Astro-->>Usuario : "HTML con proyectos y ventanas 30/60/90d"
Usuario->>Api : "POST create_project"
Api->>Core : "validateProjectInput"
Core-->>Api : "Valor normalizado"
Api->>Strapi : "Crear proyecto-usuario"
Api->>Strapi : "Crear hitos-iniciales"
Api->>Xapi : "emitLearningEvent attempted"
Api-->>Usuario : "Proyecto creado"
```

**Fuentes del diagrama**
- [proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)
- [proyectos.ts:97-188](file://src/pages/api/mi-aprendizaje/proyectos.ts#L97-L188)
- [kh-projects-loader.ts:78-117](file://src/lib/kh-projects-loader.ts#L78-L117)
- [kh-projects-core.mjs:296-356](file://src/lib/kh-projects-core.mjs#L296-L356)

## Análisis detallado por componente

### Content-type proyecto-usuario

El schema de `proyecto-usuario` define un proyecto personal aplicado con ciclo configurable de seguimiento.

Campos clave:

| Campo | Tipo | Regla |
|---|---|---|
| `codigo` | string | Obligatorio y único. |
| `subject_key` | string | Obligatorio. Vincula el proyecto al sujeto del estudiante. |
| `titulo` | string | Obligatorio. |
| `descripcion` | text | Opcional. |
| `dominio` | enumeración | Granja, meliponas, carpinteria_espacios, cafe, tierras, general. |
| `estado` | enumeración | Borrador, activo, en_pausa, completado, archivado. |
| `fecha_inicio` | datetime | Fecha de inicio del proyecto. |
| `seguimiento_dias_json` | json | Calendario de ventanas de transferencia. |
| `seguimiento_checks_json` | json | Chequeos ordenados por día. |
| `impacto_json` | json | Resultado medido en entorno real. |
| `consentimiento_portafolio` | boolean | Indica consentimiento inicial del proyecto. |
| `metadata_json` | json | Metadatos extensibles. |
| `estudiante` | relación manyToOne | Propietario del proyecto. |
| `recurso` | relación manyToOne | Recurso base del Hub. |
| `matricula` | relación manyToOne | Matrícula vinculada. |
| `hitos` | relación oneToMany | Hitos del proyecto. |
| `entregas` | relación oneToMany | Entregas prácticas asociadas. |

Las reglas de negocio aplicadas por el BFF son más estrictas que el schema:

- El título debe tener entre 3 y 140 caracteres.
- La descripción se trunca a 2000 caracteres.
- El dominio se normaliza a valores permitidos.
- El estado se restringe a los estados definidos en `PROJECT_STATES`.
- La fecha de inicio debe ser válida.
- El impacto se estructura con categoría, unidad, valor reportado y nota.

**Fuentes de sección**
- [schema.json de proyecto-usuario:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [kh-projects-core.mjs:77-141](file://src/lib/kh-projects-core.mjs#L77-L141)

### Content-type hito-proyecto

El schema de `hito-proyecto` representa un hito privado de aplicación real dentro de un proyecto personal.

Campos clave:

| Campo | Tipo | Regla |
|---|---|---|
| `codigo` | string | Obligatorio y único. |
| `subject_key` | string | Obligatorio. Titularidad del hito. |
| `titulo` | string | Obligatorio. |
| `descripcion` | text | Opcional. |
| `orden` | integer | Mínimo 1. Define orden cronológico. |
| `estado` | enumeración | Pendiente, en_progreso, completado. |
| `dia_objetivo` | integer | Entre 1 y 365. |
| `completado_at` | datetime | Marca temporal automática implícita al completar. |
| `app_origen` | enumeración | formacion, iwagranja_app, espacios_plus, presencial. |
| `external_ref` | string | Referencia externa limitada a 180 caracteres. |
| `notas_avance` | text | Notas limitadas a 1500 caracteres. |
| `metadata_json` | json | Metadatos extensibles. |
| `proyecto` | relación manyToOne | Proyecto padre. |
| `entregas` | relación oneToMany | Entregas asociadas al hito. |

La regla de integridad más importante es que la eliminación de un proyecto elimina primero sus hitos. Además, el servicio de Strapi para `hito-proyecto` es un wrapper genérico; la validación fuerte ocurre en el núcleo de dominio y en el endpoint del BFF.

**Fuentes de sección**
- [schema.json de hito-proyecto:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)
- [proyectos.ts:356-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L376)
- [kh-projects-core.mjs:143-192](file://src/lib/kh-projects-core.mjs#L143-L192)

### Flujo de creación de proyecto

```mermaid
flowchart TD
Inicio["Solicitud POST create_project"] --> Sesion["Validar sesión de portal"]
Sesion --> Identidad["Resolver identidad del estudiante"]
Identidad --> Input{"Entrada válida?"}
Input --> |No| Error400["Devolver error de validación"]
Input --> |Sí| Recurso{"Recurso solicitado existe?"}
Recurso --> |No| Error404["Recurso no publicado o inexistente"]
Recurso --> |Sí| Matricula{"Matrícula pertenece al usuario?"}
Matricula --> |No| Error403["Matrícula no autorizada"]
Matricula --> |Sí| CrearProyecto["Crear proyecto-usuario"]
CrearProyecto --> HitosIniciales["Crear hitos iniciales opcionales"]
HitosIniciales --> Evento["Emitir evento xAPI attempted"]
Evento --> Recargar["Recargar proyecto con propiedad verificada"]
Recargar --> Exito["Devolver proyecto serializado"]
```

**Fuentes del diagrama**
- [proyectos.ts:97-188](file://src/pages/api/mi-aprendizaje/proyectos.ts#L97-L188)
- [kh-projects-core.mjs:77-141](file://src/lib/kh-projects-core.mjs#L77-L141)

### Asignación y actualización de hitos

Un hito se asigna a un proyecto mediante el campo `proyecto` y se ordena con `orden`. El endpoint valida que el hito pertenezca al proyecto antes de actualizarlo. Si el estado cambia a `completado`, se emite un evento xAPI.

```mermaid
flowchart TD
Solicitud["POST update_milestone"] --> VerificarProyecto["Verificar propiedad del proyecto"]
VerificarProyecto --> BuscarHito["Buscar hito por documentId"]
BuscarHito --> Existe{"Hito pertenece al proyecto?"}
Existe --> |No| Error404["Hito huérfano o no autorizado"]
Existe --> |Sí| Validar["validateMilestoneInput"]
Validar --> Guardar["Actualizar hito-proyecto"]
Guardar --> Completado{"Estado es completado?"}
Completado --> |Sí| Emitir["Emitir evento xAPI completed"]
Completado --> |No| Recargar["Recargar proyecto"]
Emitir --> Recargar
Recargar --> Respuesta["Devolver proyecto actualizado"]
```

**Fuentes del diagrama**
- [proyectos.ts:266-309](file://src/pages/api/mi-aprendizaje/proyectos.ts#L266-L309)
- [kh-projects-core.mjs:143-192](file://src/lib/kh-projects-core.mjs#L143-L192)

### Eliminación en cascada de hitos

La eliminación de un proyecto no borra automáticamente los hitos desde el servicio de Strapi. El endpoint implementa una eliminación manual en bucle:

1. Verifica que no haya entregas con estado `aprobada`.
2. Si existen entregas aprobadas, devuelve error 409.
3. Elimina cada hito individualmente.
4. Elimina el proyecto.

Esta implementación protege evidencias ya aprobadas, pero depende de que el bucle recorra todos los hitos cargados. Si la relación `hitos` no está poblada correctamente, la eliminación podría quedar incompleta.

**Fuentes de sección**
- [proyectos.ts:356-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L376)

### Portafolio público y consentimiento revocable

El portafolio público consulta entregas aprobadas con privacidad `compartible_anonimizada` o `publicable_autorizada`. Luego aplica `projectPublicPortfolioCard`, que:

- Oculta nombre completo cuando la privacidad es anónima.
- Usa alias público cuando está configurado.
- Calcula nivel promedio de rúbrica.
- Cuenta revisiones entre pares.
- Genera URL de archivo público solo cuando corresponde.

```mermaid
flowchart TD
Consulta["GET /portafolio"] --> Filtro["Estado aprobado y privacidad pública"]
Filtro --> Tarjeta["projectPublicPortfolioCard"]
Tarjeta --> Privacidad{"Privacidad pública válida?"}
Privacidad --> |No| Descartar["Excluir del portafolio"]
Privacidad --> |Sí| AutorVisible["Calcular autor visible"]
AutorVisible --> Rubrica["Extraer rubrica y pares"]
Rubrica --> Archivo{"Archivo público autorizado?"}
Archivo --> |Sí| Url["Generar URL /api/portafolio/evidencias/.../archivo"]
Archivo --> |No| SinArchivo["Sin enlace de archivo"]
Url --> Publicar["Mostrar tarjeta pública"]
SinArchivo --> Publicar
```

**Fuentes del diagrama**
- [portafolio/index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)

### Protección de archivos privados

El endpoint `/api/portafolio/evidencias/[entregaId]/archivo` aplica doble protección:

1. Busca la entrega por ID.
2. Aplica `isEntregaFilePubliclyAuthorized`.
3. Lee el archivo desde almacenamiento privado o hace proxy hacia Strapi.
4. Sanitiza nombre y MIME.
5. Devuelve `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`.

No existe ninguna URL pública directa a `strapi/private-files/`. El acceso siempre pasa por el BFF.

**Fuentes de sección**
- [archivo.ts del portafolio:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

### Interacción con entregas prácticas

Los proyectos se relacionan con entregas prácticas mediante la relación `entregas`. El endpoint de proyectos lee `entregas` para:

- Bloquear eliminación si alguna entrega tiene estado `aprobada`.
- Construir el dashboard LTEM.
- Mostrar contexto en la página Mi Aprendizaje.

Las entregas tienen su propio ciclo de privacidad y consentimiento. El portafolio público no muestra entregas privadas, aunque estén vinculadas a un proyecto activo.

**Fuentes de sección**
- [proyectos.ts:28-44](file://src/pages/api/mi-aprendizaje/proyectos.ts#L28-L44)
- [proyectos.ts:356-368](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L368)
- [kh-portfolio-core.mjs:74-89](file://src/lib/kh-portfolio-core.mjs#L74-L89)

### Ejemplos operativos descritos por el código

A continuación se describen escenarios sin reproducir payloads exactos. Cada ejemplo indica la ruta del archivo donde se implementa.

| Escenario | Ruta de implementación | Comportamiento esperado |
|---|---|---|
| Crear proyecto con recurso y matrícula | `src/pages/api/mi-aprendizaje/proyectos.ts` | Valida identidad, recurso publicado, matrícula propia, crea proyecto y hitos iniciales, emite evento xAPI. |
| Asignar hito inicial | `src/pages/api/mi-aprendizaje/proyectos.ts` | Convierte cadena o objeto en hito con `orden` incremental. |
| Actualizar estado a completado | `src/pages/api/mi-aprendizaje/proyectos.ts` | Revalida entrada, actualiza Strapi y emite evento xAPI solo si cambia a completado. |
| Registrar seguimiento de transferencia | `src/pages/api/mi-aprendizaje/proyectos.ts` | Valida día, clasificación y texto mínimo; ordena `seguimiento_checks_json`. |
| Eliminar proyecto | `src/pages/api/mi-aprendizaje/proyectos.ts` | Rechaza si hay entregas aprobadas; elimina hitos y proyecto. |
| Exportar tarjeta pública | `src/pages/portafolio/index.astro` | Filtra entregas aprobadas y públicas, aplica `projectPublicPortfolioCard`. |
| Descargar archivo público | `src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts` | Verifica autorización, lee almacenamiento privado o hace proxy. |

**Fuentes de sección**
- [proyectos.ts:97-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L97-L376)
- [portafolio/index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [archivo.ts del portafolio:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

### Pruebas relevantes

La prueba `tests/kh08-v3-projects-portfolio-ecosistema.test.mjs` cubre:

- Normalización de calendario de seguimiento.
- Validación de proyecto, hito y chequeo.
- Ventanas futuras, próximas y vencidas.
- Tablero LTEM anti-vanidad.
- Recomendaciones acotadas a tres elementos.
- Consentimiento revocable.
- Prohibición de autoevaluación.
- Restricción de revisión entre pares fuera del programa.
- Limpieza de PII en eventos xAPI.

**Fuentes de sección**
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:29-117](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L29-L117)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:119-237](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L119-L237)

## Análisis de dependencias

```mermaid
graph LR
ApiProyectos["API mi-aprendizaje/proyectos.ts"] --> CoreProyectos["kh-projects-core.mjs"]
ApiProyectos --> LoaderProyectos["kh-projects-loader.ts"]
ApiProyectos --> Strapi["lib/strapi"]
ApiProyectos --> Xapi["lib/kh-xapi"]
ApiProyectos --> Auth["lib/portal-auth"]
LoaderProyectos --> CoreProyectos
LoaderProyectos --> Strapi
PortfolioCore["kh-portfolio-core.mjs"] --> EvidenciasAcl["evidencias-acl.mjs"]
PortfolioCore --> Rubrica["kh-competencias-rubrica.mjs"]
PortafolioPage["portafolio/index.astro"] --> PortfolioCore
ArchivoPortafolio["portafolio/evidencias/archivo.ts"] --> PortfolioCore
ArchivoPortafolio --> PrivateStorage["private-storage.mjs"]
```

**Fuentes del diagrama**
- [proyectos.ts:1-17](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L17)
- [kh-projects-loader.ts:1-8](file://src/lib/kh-projects-loader.ts#L1-L8)
- [kh-portfolio-core.mjs:1-2](file://src/lib/kh-portfolio-core.mjs#L1-L2)
- [portafolio/index.astro:1-5](file://src/pages/portafolio/index.astro#L1-L5)
- [archivo.ts del portafolio:1-5](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L5)

**Fuentes de sección**
- [proyectos.ts:1-17](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L17)
- [kh-projects-loader.ts:1-8](file://src/lib/kh-projects-loader.ts#L1-L8)
- [kh-portfolio-core.mjs:1-2](file://src/lib/kh-portfolio-core.mjs#L1-L2)

## Consideraciones de rendimiento

El cargador de proyectos ejecuta múltiples consultas en paralelo mediante `Promise.all`. Esto reduce latencia, pero aumenta el riesgo de respuestas grandes cuando hay muchas evidencias.

Puntos críticos:

| Problema potencial | Origen | Recomendación |
|---|---|---|
| Carga pesada por hitos y entregas | `populate` amplio en `proyectos-usuario` y `matriculas` | Limitar `pageSize`, evitar populate profundo en rutas públicas y usar selectores específicos cuando sea posible. |
| Ordenamiento en memoria | `serializeUserProject` ordena hitos después de cargarlos | Mantener `orden` consistente en Strapi y validar en el cliente antes de renderizar. |
| Dashboard LTEM sobre muchos registros | `buildLtemDashboardSummary` itera matrículas, progresos, entregas y proyectos | Agrupar por `subject_key` y aplicar filtros antes de construir el resumen. |
| Recomendaciones excesivas | `buildNextStepRecommendations` procesa catálogo y relaciones | Mantener límite de tres elementos y filtrar recursos no publicados. |
| Descarga de archivos públicos | Proxy a Strapi o lectura de disco | Usar caché de navegador con `no-store` solo en metadata; permitir caché de contenido binario estable cuando corresponda. |
| Eventos xAPI frecuentes | Creación, completado y followup | Agrupar o batchear si la tasa de eventos crece significativamente. |

[No se añaden fuentes porque esta sección ofrece orientación general basada en el comportamiento observado en los módulos citados.]

## Guía de solución de problemas

| Síntoma | Causa probable | Dónde verificar | Solución |
|---|---|---|---|
| Proyecto sin propietario | Falta `subject_key` o `estudianteDocumentId` | `resolveStudentIdentity` y `validateProjectOwnership` | Asegurar que la sesión de portal tenga `subjectKey` y `estudianteDocumentId`. |
| Hito huérfano | `hitoDocumentId` no pertenece al proyecto | `fetchOwnedProject` y búsqueda local de hito | Validar que el hito esté dentro de `proyecto.hitos` antes de actualizar. |
| Evidencia sin entrega | Relación `entregas` vacía o no poblada | `proyectos.ts` y `kh-projects-loader.ts` | Consultar entregas por `proyecto.documentId` y poblar solo lo necesario. |
| Violación de privacidad | Exposición de nombre, email o archivo privado | `projectPublicPortfolioCard` y `archivo.ts` | Aplicar anonimización, verificar consentimiento y bloquear descargas sin autorización. |
| Eliminación parcial | Hitos no cargados en `proyecto.hitos` | `delete_project` | Poblar `hitos` antes del bucle o implementar eliminación en cascada en Strapi. |
| Orden cronológico incorrecto | `orden` no entero o inconsistente | `validateMilestoneInput` y `serializeUserProject` | Forzar entero mayor o igual a uno y ordenar antes de renderizar. |
| Rendimiento lento con muchas evidencias | Populate profundo y listas planas | `kh-projects-loader.ts` | Reducir paginación, evitar populate innecesario y calcular métricas por lotes. |
| Consentimiento revocado aún visible | `consentimiento_revocado_at` anterior a `consentimiento_publicacion_at` | `isEntregaPublicPortfolioEligible` | Evaluar ambos timestamps en cada solicitud pública. |
| Autoevaluación permitida | Falta validación de reviewerSubjectKey | `validatePeerReviewSubmission` | Denegar cuando `reviewerSubjectKey` coincide con el titular. |
| Revisor entre pares fuera del programa | Matrícula no activa o programa distinto | `validatePeerReviewSubmission` | Exigir matrícula activa o completada en el mismo programa. |

**Fuentes de sección**
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [proyectos.ts:28-44](file://src/pages/api/mi-aprendizaje/proyectos.ts#L28-L44)
- [proyectos.ts:266-309](file://src/pages/api/mi-aprendizaje/proyectos.ts#L266-L309)
- [proyectos.ts:356-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L376)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-portfolio-core.mjs:131-214](file://src/lib/kh-portfolio-core.mjs#L131-L214)
- [archivo.ts del portafolio:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

## Conclusión

El sistema separa claramente tres responsabilidades:

1. Gestión operativa de proyectos personales y hitos mediante `src/pages/api/mi-aprendizaje/proyectos.ts` y `kh-projects-core.mjs`.
2. Consolidación de portafolio público mediante `kh-portfolio-core.mjs` y `src/pages/portafolio/index.astro`.
3. Protección de datos personales mediante ACL, consentimiento revocable y almacenamiento privado.

Las reglas más importantes son:

- Todo proyecto y hito debe tener `subject_key`.
- La eliminación de proyecto requiere ausencia de entregas aprobadas.
- Los hitos se eliminan manualmente en el endpoint antes de borrar el proyecto.
- El orden de hitos depende del campo `orden`.
- El portafolio público solo muestra entregas aprobadas con consentimiento público vigente.
- Los archivos privados nunca se exponen directamente; siempre pasan por el BFF.
- La revisión entre pares prohíbe autoevaluación y exige matrícula válida en el programa.

Para mantener integridad y rendimiento, conviene reforzar la eliminación en cascada en Strapi, limitar populates profundos en rutas públicas y auditar regularmente que `consentimiento_revocado_at` prevalezca sobre `consentimiento_publicacion_at`.

[No se añaden fuentes porque esta sección resume hallazgos sin analizar nuevos archivos.]