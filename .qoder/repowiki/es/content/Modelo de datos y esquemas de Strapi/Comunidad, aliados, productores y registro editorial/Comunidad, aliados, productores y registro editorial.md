# Comunidad, aliados, productores y registro editorial

<cite>
**Archivos referenciados en este documento**
- [schema.json de contribucion-comunidad](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json)
- [schema.json de perfil-productor](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json)
- [schema.json de marca-origen](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [lifecycles.ts de marca-origen](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts)
- [schema.json de registro-editorial](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [API pública /api/comunidad/index.ts](file://src/pages/api/comunidad/index.ts)
- [API de operación /api/operacion/comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [Panel de operación comunidad.astro](file://src/pages/operacion/comunidad.astro)
- [gobernanza.ts del panel de recursos](file://src/pages/api/operacion/recursos/gobernanza.ts)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con la comunidad y la gobernanza](#estructura-del-proyecto-relacionada-con-la-comunidad-y-la-gobernanza)
3. [Modelo de datos central](#modelo-de-datos-central)
4. [Componentes clave](#componentes-clave)
5. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
6. [Análisis detallado por componente](#analisis-detallado-por-componente)
7. [Análisis de dependencias](#analisis-de-dependencias)
8. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
9. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
10. [Conclusión](#conclusion)

## Introducción

Este documento describe el modelo de comunidad, alianzas, productores y registro editorial como un conjunto coordinado de cuatro entidades editoriales:

- `contribucion-comunidad`: una contribución abierta vinculada a un recurso, con autor, estado de moderación, consentimiento y reconocimiento constructivo.
- `perfil-productor`: un perfil público asociado a marcas o instituciones productoras de contenido.
- `marca-origen`: el origen editorial que agrupa programas, productores y recursos.
- `registro-editorial`: una bitácora append-only que traza cambios, aprobaciones, compuertas pedagógicas y auditoría editorial.

El sistema no es una sola aplicación. El portal se sirve desde un BFF Astro 7 en SSR y los datos editoriales viven en Strapi 5 sobre PostgreSQL. Las relaciones entre estos modelos cruzan ambos planos: las vistas públicas y el panel de operación consumen Strapi mediante helpers internos, mientras que las reglas de atribución, visibilidad y auditoría residen en módulos de dominio TypeScript y JavaScript ESM.

## Estructura del proyecto relacionada con la comunidad y la gobernanza

La documentación se centra en los content-types de Strapi relacionados con comunidad y gobernanza, más los controladores del BFF Astro que exponen `/api/comunidad` y `/api/operacion/comunidad`.

```mermaid
graph TB
subgraph "BFF Astro"
APIComunidad["API pública<br/>/api/comunidad"]
OperacionComunidad["API de operación<br/>/api/operacion/comunidad"]
PanelComunidad["Panel de operación<br/>/operacion/comunidad.astro"]
GobernanzaRecursos["Gobernanza de recursos<br/>/api/operacion/recursos/gobernanza"]
DominioComunidad["Dominio comunitario<br/>kh-comunidad-core.mjs"]
DominioAuditoria["Auditoría editorial<br/>kh-governance-audit.ts"]
end
subgraph "Strapi 5"
Contribucion["contribucion-comunidad"]
PerfilProductor["perfil-productor"]
MarcaOrigen["marca-origen"]
RegistroEditorial["registro-editorial"]
Recurso["recurso-conocimiento"]
end
APIComunidad --> DominioComunidad
OperacionComunidad --> DominioComunidad
OperacionComunidad --> DominioAuditoria
PanelComunidad --> OperacionComunidad
GobernanzaRecursos --> DominioAuditoria
APIComunidad --> Contribucion
OperacionComunidad --> Contribucion
PanelComunidad --> Contribucion
GobernanzaRecursos --> RegistroEditorial
Contribucion --> Recurso
Recurso --> MarcaOrigen
MarcaOrigen --> PerfilProductor
```

**Fuentes del diagrama**
- [API pública /api/comunidad/index.ts:1-222](file://src/pages/api/comunidad/index.ts#L1-L222)
- [API de operación /api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [Panel de operación comunidad.astro:1-114](file://src/pages/operacion/comunidad.astro#L1-L114)
- [gobernanza.ts del panel de recursos:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

**Fuentes de sección**
- [schema.json de contribucion-comunidad:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [schema.json de perfil-productor:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json de marca-origen:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json de registro-editorial:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

## Modelo de datos central

El modelo puede entenderse como una jerarquía editorial:

- `marca-origen` define el origen editorial.
- `perfil-productor` vincula autores, colectivos e instituciones a una marca.
- `recurso-conocimiento` es el recurso curado al que pertenecen las contribuciones.
- `contribucion-comunidad` registra aportes, preguntas, reportes y respuestas con consentimiento y moderación.
- `registro-editorial` registra cada transición editorial relevante como traza inmutable.

```mermaid
erDiagram
MARCA_ORIGEN {
string nombre
uid slug
boolean activa
enum tipo_marca
enum estado_curaduria
enum nivel_confianza
}
PERFIL_PRODUCTOR {
string codigo
string nombre_publico
string slug
string subject_key
enum tipo_productor
enum estado
}
RECURSO_CONOCIMIENTO {
string slug
string titulo
string estado_editorial
string madurez_tecnica
string estado_produccion
}
CONTRIBUCION_COMUNIDAD {
string codigo
string actor_subject_key
string autor_alias_publico
enum rol_participante
enum tipo
enum estado_moderacion
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
integer reconocimientos_white_hat
}
REGISTRO_EDITORIAL {
string event_key
string recurso_slug
string recurso_titulo
string marca_slug
enum accion
string actor_username
string actor_role
string editorial_role
datetime ocurrido_at
}
MARCA_ORIGEN ||--o{ PERFIL_PRODUCTOR : "tiene"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publica"
RECURSO_CONOCIMIENTO ||--o{ CONTRIBUCION_COMUNIDAD : "recibe"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "traza"
PERFIL_PRODUCTOR ||--o{ RECURSO_CONOCIMIENTO : "atribuye"
```

**Fuentes del diagrama**
- [schema.json de marca-origen:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json de perfil-productor:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json de contribucion-comunidad:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [schema.json de registro-editorial:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

### Reglas básicas de atribución

| Entidad | Clave de atribución | Relación principal | Uso editorial |
|---|---|---|---|
| `marca-origen` | `slug`, `nombre`, `activa`, `tipo_marca`, `estado_curaduria`, `nivel_confianza` | Uno a muchos con `perfil-productor`, `programa` y `recurso-conocimiento` | Origen editorial y filtro de alcance del operador. |
| `perfil-productor` | `codigo`, `slug`, `subject_key`, `tipo_productor`, `estado` | Muchos a uno con `marca-origen`; muchos a muchos con `recurso-conocimiento` | Autoría pública de autores, maestros de campo, colectivos e instituciones. |
| `contribucion-comunidad` | `codigo`, `actor_subject_key`, `autor_alias_publico`, `rol_participante`, `estado_moderacion` | Muchos a uno con `recurso-conocimiento`; opcional padre y proyecto | Aporte abierto sujeto a consentimiento y moderación curada. |
| `registro-editorial` | `event_key`, `recurso_slug`, `accion`, `actor_username`, `actor_role`, `ocurrido_at` | Muchos a uno con `recurso-conocimiento` | Bitácora append-only de trazabilidad editorial. |

Las contribuciones públicas requieren un estado moderado aceptable y un consentimiento vigente. La publicación no ocurre automáticamente; el flujo comienza con `pendiente` y requiere revisión editorial antes de pasar a `publicada` o `resuelta`.

## Componentes clave

### Contribución comunitaria

`contribucion-comunidad` modela una contribución abierta con:

- Autor interno identificado por `actor_subject_key`.
- Alias público limpio por `autor_alias_publico`.
- Rol participante: aprendiz, peer_mentor, mediador o aliado.
- Tipo: pregunta, aporte, reporte_campo o respuesta.
- Estado de moderación: pendiente, publicada, oculta o resuelta.
- Consentimiento explícito con `consentimiento_publicacion_at` y revocación con `consentimiento_revocado_at`.
- Reconocimiento constructivo mediante `reconocimientos_white_hat` y lista de identificadores únicos.

La lógica pública reside en `kh-comunidad-core.mjs`, donde se validan tipos, roles, longitud del contenido, consentimiento y visibilidad.

**Fuentes de sección**
- [schema.json de contribucion-comunidad:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)

### Perfil de productor

`perfil-productor` representa un productor o aliado con:

- Identificador público `codigo` y `slug`.
- Nombre público obligatorio.
- Vínculo a `marca-origen`.
- Identificador técnico opcional `subject_key`.
- Tipo de productor: experto, colectivo, institución o maestro_campo.
- Estado activo o suspendido.
- Relación muchos a muchos con `recurso-conocimiento`.

Este modelo permite atribuir públicamente autores, maestros de campo, colectivos e instituciones vinculadas a una marca.

**Fuentes de sección**
- [schema.json de perfil-productor:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)

### Marca de origen

`marca-origen` es el origen editorial con ciclo de vida activado por `draftAndPublish`. Incluye:

- Nombre y slug derivado.
- Dominio público, descripción y logo.
- Tema JSON, webhook y estado de actividad.
- Tipo de marca: hub o aliado.
- Estado de curaduría: pendiente, activo o suspendido.
- Nivel de confianza: curado o verificado_autonomo.
- Relaciones con productores, programas y recursos.

Los ciclos de creación, actualización y eliminación invalidan la caché correspondiente.

**Fuentes de sección**
- [schema.json de marca-origen:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [lifecycles.ts de marca-origen:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)

### Registro editorial

`registro-editorial` es una bitácora append-only sin borrador ni publicación. Cada evento incluye:

- Clave única `event_key`.
- Vínculo al recurso y valores copiados `recurso_slug` y `recurso_titulo`.
- Slug de marca para filtrado rápido.
- Acción editorial, usuario, rol editorial y rol de sistema.
- Estados anteriores y nuevos de edición, madurez y producción.
- Observaciones, snapshot de compuerta pedagógica y metadatos.
- Fecha `ocurrido_at`.

Las acciones incluyen creación, actualización, transiciones editoriales, aprobaciones técnicas y pedagógicas, publicación, devolución, cambios de madurez, versión, oferta, relación, archivo, retiro, edición de evento, cambio de confianza de aliado, cambio de curaduría de marca y moderación comunitaria.

**Fuentes de sección**
- [schema.json de registro-editorial:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Estudiante o colaborador"
participant Portal as "Portal Astro"
participant APIComunidad as "/api/comunidad"
participant Dominio as "kh-comunidad-core.mjs"
participant Strapi as "Strapi contribuciones-comunidad"
participant XAPI as "Registro de aprendizaje"
Usuario->>Portal : Envía contribución
Portal->>APIComunidad : POST con acción create
APIComunidad->>Dominio : validateContributionInput()
Dominio-->>APIComunidad : Validación con consentimiento
APIComunidad->>Strapi : Buscar recurso publicado
Strapi-->>APIComunidad : Documento del recurso
APIComunidad->>Strapi : Crear contribución pendiente
APIComunidad->>XAPI : Emitir evento de aprendizaje
XAPI-->>APIComunidad : Evento registrado
APIComunidad-->>Portal : Contribución enviada a moderación
```

**Fuentes del diagrama**
- [API pública /api/comunidad/index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)

## Análisis detallado por componente

### Flujo de publicación de una contribución

Una contribución entra como `pendiente`. Solo después de aprobación editorial puede convertirse en `publicada` o `resuelta`. La visibilidad pública también depende de un consentimiento vigente.

```mermaid
flowchart TD
Inicio["Contribución recibida"] --> Validar["Validar recurso, tipo, contenido y consentimiento"]
Validar --> Válido{"Entrada válida?"}
Válido --> |No| Rechazar["Responder error de validación"]
Válido --> |Sí| BuscarRecurso["Buscar recurso publicado"]
BuscarRecurso --> Encontrado{"Recurso encontrado?"}
Encontrado --> |No| ErrorRecurso["Responder recurso no encontrado"]
Encontrado --> |Sí| Crear["Crear contribución con estado pendiente"]
Crear --> Moderar["Moderación editorial"]
Moderar --> Aprobar{"Aprobación con consentimiento vigente?"}
Aprobar --> |No| Ocultar["Estado oculta o mantenimiento"]
Aprobar --> |Sí| Publicar["Estado publicada o resuelta"]
Publicar --> Visible["Visible en /api/comunidad"]
Ocultar --> Fin["Fin"]
Visible --> Fin
Rechazar --> Fin
ErrorRecurso --> Fin
```

**Fuentes del diagrama**
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [API pública /api/comunidad/index.ts:80-163](file://src/pages/api/comunidad/index.ts#L80-L163)
- [API de operación /api/operacion/comunidad.ts:81-90](file://src/pages/api/operacion/comunidad.ts#L81-L90)

### Integración con `/api/comunidad`

La ruta pública expone:

- GET: lista contribuciones publicadas o resueltas, filtra por recurso y tipo, proyecta datos públicos y calcula resumen de participación.
- POST: crea contribuciones, revoca consentimiento y aplica reconocimiento White Hat.

El endpoint exige sesión de portal para escritura, valida consentimiento explícito, verifica el recurso publicado, resuelve el padre y proyecto opcionales y emite un evento de aprendizaje.

**Fuentes de sección**
- [API pública /api/comunidad/index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [API pública /api/comunidad/index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [API pública /api/comunidad/index.ts:165-222](file://src/pages/api/comunidad/index.ts#L165-L222)
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)

### Panel de operación y moderación

El panel de operación muestra la cola de moderación dentro del alcance de la marca del operador. Permite:

- Filtrar por estado moderado.
- Publicar contribuciones con consentimiento vigente.
- Marcar como resuelta.
- Ocultar.
- Destacar un participante como peer_mentor o mediador.

Cada modificación escribe `moderado_por` y `moderado_at`, actualiza el estado o rol cuando corresponde y registra una entrada de auditoría editorial con acción `moderacion_comunidad`.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Panel as "Panel comunidad.astro"
participant Operacion as "/api/operacion/comunidad"
participant Strapi as "Strapi contribuciones-comunidad"
participant Auditoria as "Registro editorial"
Operador->>Panel : Abrir cola comunitaria
Panel->>Operacion : GET con filtro de estado
Operacion->>Strapi : Listar contribuciones
Strapi-->>Operacion : Datos poblados
Operacion-->>Panel : Items scoped por marca
Operador->>Panel : Accionar publicar u ocultar
Panel->>Operacion : POST con codigo y estado
Operacion->>Strapi : Actualizar contribución
Operacion->>Auditoria : Registrar moderacion_comunidad
Auditoria-->>Operacion : Entrada auditada
Operacion-->>Panel : Resultado actualizado
```

**Fuentes del diagrama**
- [Panel de operación comunidad.astro:1-114](file://src/pages/operacion/comunidad.astro#L1-L114)
- [API de operación /api/operacion/comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [API de operación /api/operacion/comunidad.ts:46-119](file://src/pages/api/operacion/comunidad.ts#L46-L119)

### Políticas de visibilidad pública y privada

La visibilidad pública de una contribución requiere:

1. Estado moderado `publicada` o `resuelta`.
2. Fecha de consentimiento de publicación presente.
3. Ausencia de revocación posterior a la publicación.

Las listas públicas aplican `isContributionPublic` antes de proyectar. El panel de operación añade un indicador de consentimiento vigente y bloquea la publicación si falta o está revocado.

**Fuentes de sección**
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [API pública /api/comunidad/index.ts:37-51](file://src/pages/api/comunidad/index.ts#L37-L51)
- [API de operación /api/operacion/comunidad.ts:81-90](file://src/pages/api/operacion/comunidad.ts#L81-L90)

### Auditoría de cambios

La auditoría editorial se registra mediante `recordGovernanceAudit`. Para la comunidad, la acción es `moderacion_comunidad`. Para transiciones editoriales, cambios de madurez, cambios de producción, ficha 22 y compuerta pedagógica, el endpoint de gobernanza de recursos escribe entradas con estados anterior y nuevo, observaciones y snapshots opcionales.

```mermaid
flowchart TD
Cambio["Cambio editorial o moderación"] --> Construir["Construir payload de auditoría"]
Construir --> Persistir["Insertar registro-editorial"]
Persistir --> Exito{"Éxito?"}
Exito --> |Sí| Devolver["Devolver entrada auditada"]
Exito --> |No| OpcionStrict{"Modo estricto?"}
OpcionStrict --> |Sí| Lanzar["Lanzar error"]
OpcionStrict --> |No| RetornarError["Retornar error no fatal"]
```

**Fuentes del diagrama**
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [gobernanza.ts del panel de recursos:322-339](file://src/pages/api/operacion/recursos/gobernanza.ts#L322-L339)
- [gobernanza.ts del panel de recursos:400-412](file://src/pages/api/operacion/recursos/gobernanza.ts#L400-L412)
- [gobernanza.ts del panel de recursos:439-451](file://src/pages/api/operacion/recursos/gobernanza.ts#L439-L451)
- [gobernanza.ts del panel de recursos:568-579](file://src/pages/api/operacion/recursos/gobernanza.ts#L568-L579)
- [API de operación /api/operacion/comunidad.ts:101-109](file://src/pages/api/operacion/comunidad.ts#L101-L109)

### Problemas habituales al publicar contribuciones o cambiar marcas de origen

| Problema | Causa probable | Resolución recomendada |
|---|---|---|
| La contribución no aparece en `/api/comunidad` | Estado no es `publicada` o `resuelta`, o falta consentimiento vigente. | Revisar `estado_moderacion` y campos de consentimiento. |
| No se puede crear una contribución | Falta `recursoSlug`, contenido fuera de 10 a 3000 caracteres o consentimiento no confirmado. | Completar recurso válido, ajustar contenido y confirmar consentimiento explícito. |
| Revocar consentimiento devuelve 403 | El solicitante no es el autor titular. | Usar la identidad del autor original. |
| Publicar una contribución devuelve conflicto por consentimiento | Falta `consentimiento_publicacion_at` o ya existe `consentimiento_revocado_at`. | Confirmar consentimiento vigente antes de aprobar. |
| Auto-reconocimiento rechazado | Un actor intenta reconocer su propio aporte. | Permitir reconocimiento solo de otros actores. |
| Cambiar marca de origen afecta alcance editorial | Los operadores están restringidos por marca. | Verificar `operatorMatchesResourceBrand` y permisos de marca antes de actualizar. |
| La marca no actualiza caché | Ciclo de vida no ejecutado o servicio de invalidación no disponible. | Confirmar ejecución de `afterCreate`, `afterUpdate` y `afterDelete`. |

**Fuentes de sección**
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)
- [API pública /api/comunidad/index.ts:80-163](file://src/pages/api/comunidad/index.ts#L80-L163)
- [API pública /api/comunidad/index.ts:165-222](file://src/pages/api/comunidad/index.ts#L165-L222)
- [API de operación /api/operacion/comunidad.ts:61-90](file://src/pages/api/operacion/comunidad.ts#L61-L90)
- [lifecycles.ts de marca-origen:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)

## Análisis de dependencias

Las dependencias principales son:

- El dominio comunitario centraliza validaciones, proyección pública y resumen de participación.
- La API pública depende del dominio y de Strapi para lectura y escritura.
- La API de operación depende del dominio, de autenticación de operador, de alcance por marca y de auditoría editorial.
- El panel de operación consume la API de operación y reutiliza etiquetas y proyecciones del dominio.
- La gobernanza de recursos depende de auditoría, carga de bundles editables y evaluación de compuertas.

```mermaid
graph LR
Dominio["kh-comunidad-core.mjs"] --> APIComunidad["/api/comunidad"]
Dominio --> OperacionComunidad["/api/operacion/comunidad"]
Dominio --> PanelComunidad["comunidad.astro"]
Auditoria["kh-governance-audit.ts"] --> OperacionComunidad
Gobernanza["gobernanza.ts"] --> Auditoria
APIComunidad --> Strapi["Strapi contribuciones-comunidad"]
OperacionComunidad --> Strapi
PanelComunidad --> Strapi
Gobernanza --> Strapi
```

**Fuentes del diagrama**
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [API pública /api/comunidad/index.ts:1-222](file://src/pages/api/comunidad/index.ts#L1-L222)
- [API de operación /api/operacion/comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [Panel de operación comunidad.astro:1-114](file://src/pages/operacion/comunidad.astro#L1-L114)
- [gobernanza.ts del panel de recursos:1-599](file://src/pages/api/operacion/recursos/gobernanza.ts#L1-L599)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Consideraciones de rendimiento

- Las consultas públicas limitan resultados a 100 elementos y filtran por estado moderado antes de proyectar.
- El panel de operación limita a 150 elementos y aplica filtro por marca del operador.
- La auditoría editorial limita el tamaño de página entre 1 y 200.
- La marca de origen invalida caché tras cambios críticos.
- El reconocimiento White Hat es idempotente: reintentos no duplican reconocedores.

Estas decisiones reducen cargas innecesarias y protegen la integridad de contadores y listas de reconocedores.

[Esta sección ofrece orientación general basada en los límites y filtros presentes en los archivos analizados.]

## Guía de solución de problemas

### Errores comunes al enviar una contribución

- **JSON inválido**: el cuerpo no es parseable.
- **Sesión requerida**: falta token de sesión de portal.
- **Identidad no verificada**: no se pudo resolver `subject_key`.
- **Recurso no encontrado o no publicado**: el recurso no tiene documento válido o no está publicado.
- **Consentimiento requerido**: el campo de consentimiento público no fue confirmado.
- **Contenido fuera de rango**: menos de 10 o más de 3000 caracteres.

### Errores comunes al moderar

- **Código faltante**: el campo `codigo` no se envía.
- **Estado o rol inválido**: valores no permitidos por enumeración.
- **Contribución no encontrada**: no hay documento con ese código.
- **Sin consentimiento vigente**: intento de publicar sin consentimiento válido.
- **Alcance de marca incorrecto**: el operador no tiene permiso sobre la marca del recurso.

### Errores comunes en auditoría

- **Error no estricto**: la auditoría falla pero la operación continúa.
- **Error estricto**: la operación falla si la auditoría no persiste.
- **Filtro por marca o recurso**: la lista de auditoría aplica alcance por sesión del operador.

**Fuentes de sección**
- [API pública /api/comunidad/index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [API pública /api/comunidad/index.ts:165-222](file://src/pages/api/comunidad/index.ts#L165-L222)
- [API de operación /api/operacion/comunidad.ts:46-119](file://src/pages/api/operacion/comunidad.ts#L46-L119)
- [kh-governance-audit.ts:33-87](file://src/lib/kh-governance-audit.ts#L33-L87)

## Conclusión

El modelo combina comunidad abierta con gobernanza curada. `contribucion-comunidad` aporta apertura, pero protege privacidad mediante consentimiento y moderación. `perfil-productor` y `marca-origen` establecen atribución clara y alcance editorial. `registro-editorial` cierra el ciclo con trazabilidad de cambios, aprobaciones y auditoría.

Para mantener calidad y seguridad:

- Mantener consentimiento explícito antes de publicar.
- Usar el panel de operación con alcance por marca.
- Registrar cada transición editorial relevante.
- Validar tipos, roles y rangos antes de escribir.
- Tratar errores de auditoría según el modo estricto.
- Revisar la marca de origen antes de cambiar atribuciones editoriales.