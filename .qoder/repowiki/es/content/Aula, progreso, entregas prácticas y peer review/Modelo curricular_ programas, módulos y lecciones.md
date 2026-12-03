# Modelo curricular: programas, módulos y lecciones

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [lifecycles.ts](file://strapi/src/api/programa/content-types/programa/lifecycles.ts)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [lifecycles.ts](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [lifecycles.ts](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [aula-programa-leccion.astro](file://src/pages/aula/[programa]/[leccion].astro)
- [programa-api.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [modulos-api.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [lecciones-api.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [bloques-api.ts](file://src/pages/api/operacion/cursos/lecciones/bloques.ts)
- [descargas-bloque.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [studio-curriculo-tab.astro](file://src/components/operacion/studio/StudioCurriculoTab.astro)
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

Este documento describe la capa puramente curricular del sistema de formación. Su propósito es explicar cómo se modelan un programa formativo, sus módulos y sus lecciones en Strapi, cómo el BFF Astro proyecta esa estructura en la ruta `/aula/[programa]/[leccion]`, cómo se resuelve la lección activa, cómo se renderizan los bloques de contenido y cómo interactúa esta capa con `edicion-cohorte`, la disponibilidad comercial y el versionado semver del recurso asociado.

Es importante mantener claro que esta capa no gestiona concesiones, matrículas ni progreso. Esos planos son independientes:

- **Capa curricular**: programa → módulo → lección → bloques.
- **Capa comercial**: recurso-conocimiento, oferta-comercial, edicion-cohorte, matricula, concesion-acceso.
- **Capa de aprendizaje**: progreso-leccion, entrega-practica, evento-aprendizaje.

El modelo curricular define qué existe y en qué orden; las otras capas deciden quién puede acceder a ello y cuánto ha avanzado.

## Estructura del proyecto

La capa curricular vive principalmente en dos lugares:

| Área | Responsabilidad |
| --- | --- |
| `strapi/src/api/{programa,modulo,leccion}` | Content types, relaciones, estados editoriales y ciclos de vida. |
| `src/pages/api/operacion/cursos` | Endpoints protegidos para crear, actualizar, reordenar y eliminar recursos curriculares desde el panel de operación. |
| `src/pages/aula/[programa]/[leccion].astro` | Página SSR que resuelve el programa, la lección activa y renderiza los bloques. |
| `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` | Endpoint de descarga con ACL, matrícula y versión del recurso. |
| `src/lib/cursos-studio-core.mjs` | Validación y construcción de payloads curriculares. |
| `src/components/operacion/studio/StudioCurriculoTab.astro` | Interfaz de edición curricular en el panel de operación. |

```mermaid
graph TB
subgraph "Strapi"
Programa["programa<br/>relaciones: modulos, ediciones, matriculas,<br/>recurso_conocimiento"]
Modulo["modulo<br/>relaciones: programa, lecciones"]
Leccion["leccion<br/>relaciones: modulo<br/>dynamiczone: bloques"]
Edicion["edicion-cohorte<br/>relaciones: programa, recurso, ofertas,<br/>matriculas, concesiones"]
end
subgraph "BFF Astro"
AulaPage["aula/[programa]/[leccion].astro"]
OperPrograma["api/operacion/cursos/programa.ts"]
OperModulos["api/operacion/cursos/modulos.ts"]
OperLecciones["api/operacion/cursos/lecciones.ts"]
Descargas["api/descargas/[leccionId]/[bloqueIndex].ts"]
StudioTab["StudioCurriculoTab.astro"]
end
OperPrograma --> Programa
OperModulos --> Modulo
OperLecciones --> Leccion
StudioTab --> OperPrograma
StudioTab --> OperModulos
StudioTab --> OperLecciones
AulaPage --> Programa
AulaPage --> Leccion
Descargas --> Leccion
Programa --> Modulo
Modulo --> Leccion
Programa --> Edicion
Edicion --> Programa
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [aula-programa-leccion.astro:26-136](file://src/pages/aula/[programa]/[leccion].astro#L26-L136)
- [programa-api.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos-api.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones-api.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [descargas-bloque.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

**Fuentes de sección**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Componentes principales

### Programa

`programa` es la raíz curricular. Representa cursos, talleres, rutas de microlecciones, cohortes y guías.

Campos más relevantes:

| Campo | Tipo | Obligatorio | Observación |
| --- | --- | --- | --- |
| `titulo` | string | Sí | Base del slug canónico. |
| `slug` | uid | Sí | Derivado de `titulo`. |
| `modalidad` | enumeración | Sí | `microleccion_ruta`, `curso_asincrono`, `taller_presencial`, `cohorte_hibrida`, `guia_kit`. |
| `nivel` | enumeración | No | `basico`, `intermedio`, `avanzado`, `todos`. |
| `nivel_acceso` | enumeración | No | Niveles L0 a L5. |
| `requiere_pago` | boolean | No | Activa validación de precio cuando es verdadero. |
| `precio_cop` | decimal | Condicional | Obligatorio si `requiere_pago` es verdadero. |
| `moneda` | string | No | Valor predeterminado `COP`. |
| `reservas_recurso_slug` | string | No | Enlace al recurso comercial o de reservas. |
| `entitlement_requerido` | string | No | Identificador de permiso comercial. |
| `certificable` | boolean | No | Habilita lógica de certificado. |
| `horas_certificadas` | integer | No | Mínimo 0. |
| `minutos_practica_campo` | integer | No | Mínimo 0. |
| `reglas_certificado_json` | json | No | Reglas de certificación. |
| `modulos` | relación oneToMany | No | Apunta a `modulo`. |
| `ediciones` | relación oneToMany | No | Apunta a `edicion-cohorte`. |
| `matriculas` | relación oneToMany | No | Apunta a `matricula`. |
| `recurso_conocimiento` | relación oneToOne | No | Vínculo con el recurso comercial canónico. |

El content type habilita `draftAndPublish`, por lo que cada programa tiene estado editorial independiente.

**Fuentes de sección**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)

### Módulo

`modulo` agrupa lecciones dentro de un programa.

Campos más relevantes:

| Campo | Tipo | Obligatorio | Observación |
| --- | --- | --- | --- |
| `titulo` | string | Sí | Mínimo 2 caracteres según validador del BFF. |
| `descripcion` | text | No | Descripción temática. |
| `orden` | integer | No | Predeterminado 1, mínimo 1. |
| `programa` | relación manyToOne | Sí en creación | Pertenece a un programa. |
| `lecciones` | relación oneToMany | No | Apunta a `leccion`. |

El endpoint de operaciones calcula automáticamente el siguiente `orden` cuando no se envía uno explícito durante la creación.

**Fuentes de sección**
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [modulos-api.ts:31-47](file://src/pages/api/operacion/cursos/modulos.ts#L31-L47)
- [cursos-studio-core.mjs:258-282](file://src/lib/cursos-studio-core.mjs#L258-L282)

### Lección

`leccion` es la unidad de aprendizaje. Contiene una `dynamiczone` llamada `bloques`.

Campos más relevantes:

| Campo | Tipo | Obligatorio | Observación |
| --- | --- | --- | --- |
| `titulo` | string | Sí | Mínimo 2 caracteres según validador del BFF. |
| `slug` | uid | Sí | Derivado de `titulo` si no se indica. |
| `orden` | integer | No | Predeterminado 1, mínimo 1. |
| `duracion_minutos` | integer | No | Mínimo 1. |
| `nivel_acceso` | enumeración | No | Niveles L0 a L5. |
| `es_preview_gratis` | boolean | No | Permite vista previa sin matrícula. |
| `external_lesson_key` | string | No | Clave externa opcional. |
| `modulo` | relación manyToOne | Sí en creación | Pertenece a un módulo. |
| `bloques` | dynamiczone | No | Componentes de bloque de contenido. |

Los componentes permitidos en `bloques` son:

- `leccion.texto-enriquecido`
- `leccion.video-externo`
- `leccion.recurso-descargable`
- `leccion.checklist`
- `leccion.quiz`
- `leccion.campo-10-pasos`
- `leccion.referencia-externa`

**Fuentes de sección**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [lecciones-api.ts:50-77](file://src/pages/api/operacion/cursos/lecciones.ts#L50-L77)
- [cursos-studio-core.mjs:284-300](file://src/lib/cursos-studio-core.mjs#L284-L300)

### Relación con edición-cohorte

`edicion-cohorte` no es parte del árbol curricular estricto, pero está vinculada a `programa` mediante la relación inversa `ediciones`. Esto permite que un mismo programa tenga varias cohortes o ediciones con fechas, cupos, instructores, modalidad y estado comercial propios.

Campos clave de `edicion-cohorte`:

| Campo | Tipo | Observación |
| --- | --- | --- |
| `codigo` | string | Obligatorio. |
| `titulo` | string | Opcional. |
| `programa` | relación manyToOne | Vincula la edición al programa curricular. |
| `fecha_inicio` / `fecha_fin` | datetime | Ventana temporal de la cohorte. |
| `estado` | enumeración | `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada`. |
| `tipo_evento` | enumeración | `taller`, `cohorte`, `evento`, `jornada`, `actividad`. |
| `modalidad` | enumeración | `presencial`, `virtual`, `hibrido`. |
| `recurso` | relación manyToOne | Vínculo con `recurso-conocimiento`. |
| `ofertas` | relación oneToMany | Ofertas comerciales asociadas. |
| `matriculas` | relación oneToMany | Matrículas de esta edición. |
| `concesiones` | relación oneToMany | Concesiones de acceso derivadas. |

La distinción fundamental es:

- El **programa** dice qué se enseña.
- La **edición-cohorte** dice cuándo, dónde, con quién y bajo qué condiciones comerciales.

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Vista general de la arquitectura

La resolución de una lección en el aula sigue este flujo:

```mermaid
sequenceDiagram
participant Usuario as "Navegador"
participant Astro as "aula/[programa]/[leccion].astro"
participant Strapi as "API pública de Strapi"
participant Matricula as "Colección matriculas"
participant Progreso as "Colección progresos-lecciones"
participant Entrega as "Colección entregas-practicas"
Usuario->>Astro : GET /aula/[programa]/[leccion]
Astro->>Strapi : Buscar programa publicado por slug
alt Usuario es operador y no hay programa publicado
Astro->>Strapi : Buscar borrador del programa
end
Astro->>Strapi : Buscar lección publicada por slug y modulo.programa
alt Usuario es operador y no hay lección publicada
Astro->>Strapi : Buscar borrador de la lección
end
Astro->>Matricula : Buscar matrícula activa o completada
Matricula-->>Astro : Matrícula o nulo
Astro->>Progreso : Obtener lecciones completadas y puntajes
Progreso-->>Astro : Estado de progreso
Astro->>Entrega : Obtener entrega práctica actual
Entrega-->>Astro : Entrega o nulo
Astro-->>Usuario : Renderizar programa, navegación y bloques
```

**Fuentes del diagrama**
- [aula-programa-leccion.astro:26-136](file://src/pages/aula/[programa]/[leccion].astro#L26-L136)

## Análisis detallado por componente

### Resolución de la lección activa

La página `/aula/[programa]/[leccion]` realiza tres búsquedas críticas:

1. Busca el programa por `slug`. Si el usuario es operador y no encuentra versión publicada, intenta con borrador.
2. Busca la lección por `slug` dentro del `modulo` vinculado al `programa.documentId`.
3. Si existe sesión de estudiante, busca matrícula activa o completada y carga progreso, checklist, puntaje de quiz y entrega práctica.

Si no se encuentra programa o lección, la página redirige a la ficha del programa o a `/explorar`.

```mermaid
flowchart TD
Inicio(["Entrada a /aula/[programa]/[leccion]"]) --> BuscarPrograma["Buscar programa por slug<br/>status published"]
BuscarPrograma --> ProgramaEncontrado{"¿Programa encontrado?"}
ProgramaEncontrado --> |No| IntentarBorradorOperador["Intentar borrador solo si es operador"]
ProgramaEncontrado --> |Sí| BuscarLeccion["Buscar lección publicada<br/>por slug y modulo.programa"]
IntentarBorradorOperador --> BuscarLeccion
BuscarLeccion --> LeccionEncontrada{"¿Lección encontrada?"}
LeccionEncontrada --> |No| IntentarBorradorOperadorLeccion["Intentar borrador solo si es operador"]
LeccionEncontrada --> |Sí| VerificarAcceso["Verificar matrícula, preview gratis u operador"]
IntentarBorradorOperadorLeccion --> VerificarAcceso
VerificarAcceso --> AccesoDenegado{"¿Acceso permitido?"}
AccesoDenegado --> |No| Redirigir["Redirigir a ficha del programa<br/>con parámetro acceso=requerido"]
AccesoDenegado --> |Si| Renderizar["Renderizar programa, navegación y bloques"]
Renderizar --> Fin(["Respuesta final"])
Redirigir --> Fin
```

**Fuentes del diagrama**
- [aula-programa-leccion.astro:26-141](file://src/pages/aula/[programa]/[leccion].astro#L26-L141)

**Fuentes de sección**
- [aula-programa-leccion.astro:26-141](file://src/pages/aula/[programa]/[leccion].astro#L26-L141)

### Renderizado de bloques de contenido

La página recorre `leccionActual.bloques` y renderiza cada bloque según su `__component`. Los casos soportados son:

| Bloque | Comportamiento principal |
| --- | --- |
| `texto-enriquecido` | Renderiza HTML rico usando `renderRichHtmlForAula`. |
| `video-externo` | Construye URL embebida según proveedor: YouTube, Vimeo, Bunny o Cloudflare Stream. |
| `recurso-descargable` | Enlaza a `/api/descargas/[leccionId]/[bloqueIndex]`. |
| `checklist` | Lista elementos y marca los guardados en el progreso. |
| `quiz` | Muestra preguntas, puntaje mínimo y último resultado. |
| `campo-10-pasos` | Renderiza ficha aplicada de campo con metadatos y enlace a la app externa. |
| `referencia-externa` | Muestra título, resumen y enlace externo. |

Si `bloques` está vacío, la página muestra un mensaje indicando que la lección aún no tiene bloques de contenido.

**Fuentes de sección**
- [aula-programa-leccion.astro:251-537](file://src/pages/aula/[programa]/[leccion].astro#L251-L537)

### Disponibilidad comercial y versión semver

La capa curricular no decide por sí sola si alguien puede descargar un archivo. El endpoint de descargas aplica varias capas:

1. Valida parámetros `leccionId` y `bloqueIndex`.
2. Carga la lección publicada; si el usuario es operador, también intenta con borrador.
3. Verifica que el bloque sea `leccion.recurso-descargable`.
4. Si el bloque usa `activo_key`, delega la evaluación estricta a `evaluateAssetDownloadAccess`, consultando `activos-conocimiento`, `version-recurso` y `concesiones-acceso`.
5. Si no hay `activo_key`, verifica matrícula activa o completada, con prioridad sobre concesiones migradas.
6. Sirve archivos privados desde `DEFAULT_PRIVATE_DIR` con nombres sanitizados y cabeceras seguras.

Cuando el bloque apunta a un activo del modelo KH-02+, el versionado semver viaja a través de `version-recurso` y `recurso-conocimiento`. La verificación de integridad compara el SHA256 del archivo con el valor esperado.

```mermaid
flowchart TD
Request(["GET /api/descargas/[leccionId]/[bloqueIndex]"]) --> ValidarParametros["Validar leccionId y bloqueIndex"]
ValidarParametros --> CargarLeccion["Cargar lección publicada"]
CargarLeccion --> Operador{"¿Operador?"}
Operador --> |Si| IntentarBorrador["Intentar cargar borrador"]
Operador --> |No| VerificarBloque
IntentarBorrador --> VerificarBloque["Verificar que el bloque sea recurso-descargable"]
VerificarBloque --> ActivoKey{"¿Bloque usa activo_key?"}
ActivoKey --> |Si| EvaluarGrant["evaluateAssetDownloadAccess<br/>activo + version + recurso + concesiones"]
ActivoKey --> |No| VerificarMatricula["Verificar matrícula activa o completada"]
EvaluarGrant --> AccesoDenegado{"¿Acceso permitido?"}
AccesoDenegado --> |No| Denegar["401, 403 o 404 según caso"]
AccesoDenegado --> |Si| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> Integridad{"¿SHA256 coincide?"}
Integridad --> |No| ErrorIntegridad["500 error de integridad"]
Integridad --> |Si| ServirArchivo["Servir archivo privado con ACL"]
VerificarMatricula --> CanAccess{"canAccessResource permitido?"}
CanAccess --> |No| Denegar
CanAccess --> |Si| ServirArchivo
```

**Fuentes del diagrama**
- [descargas-bloque.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

**Fuentes de sección**
- [descargas-bloque.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

### Endpoints de operación curricular

#### Crear o actualizar un programa

El endpoint `api/operacion/cursos/programa.ts`:

- Requiere sesión de administrador válida.
- Acepta `multipart/form-data` o JSON.
- Sube portada con límite de 5 MB y tipos permitidos.
- Usa `validateAndBuildProgramaPayload` para normalizar campos.
- Verifica duplicados de `slug` entre versiones publicadas y borradores.
- Soporta acciones `create`, `update` y `delete`.
- Respeta `estadoPublicacion` como `published` o `draft`.

#### Crear o actualizar un módulo

El endpoint `api/operacion/cursos/modulos.ts`:

- Requiere sesión de administrador.
- Calcula `orden` automáticamente si no se envía.
- Exige `programaDocumentId` en creación.
- Soporta `create`, `update`, `reorder` y `delete`.
- Guarda siempre con estado `published`.

#### Crear o actualizar una lección

El endpoint `api/operacion/cursos/lecciones.ts`:

- Requiere sesión de administrador.
- Calcula `orden` automáticamente si no se envía.
- Exige `moduloDocumentId` implícitamente por contexto.
- Genera slug único si ya existe otro con el mismo nombre.
- Soporta `create`, `update`, `reorder` y `delete`.
- Guarda siempre con estado `published`.

#### Guardar bloques de una lección

El endpoint `api/operacion/cursos/lecciones/bloques.ts`:

- Requiere sesión de administrador.
- Exige `leccionDocumentId`.
- Usa `validateAndNormalizeBloques` antes de persistir.
- Actualiza `bloques` con estado `published`.

```mermaid
classDiagram
class CursosStudioCore {
+validateAndBuildProgramaPayload(raw)
+validateAndBuildModuloPayload(raw, isUpdate)
+validateAndBuildLeccionPayload(raw, isUpdate)
+computeReorderSwap(items, documentId, direction)
+slugifyCurso(text)
+normalizeReglasCertificado(input)
}
class ProgramApi {
+POST(request)
-findSlugOwner(slug)
}
class ModuloApi {
+POST(request)
}
class LeccionApi {
+POST(request)
-findLeccionSlugOwner(slug)
}
class BloquesApi {
+POST(request)
}
ProgramApi --> CursosStudioCore : "valida payload"
ModuloApi --> CursosStudioCore : "valida payload"
LeccionApi --> CursosStudioCore : "valida payload"
BloquesApi --> CursosStudioCore : "normaliza bloques"
```

**Fuentes del diagrama**
- [programa-api.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos-api.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones-api.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [bloques-api.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [cursos-studio-core.mjs:141-300](file://src/lib/cursos-studio-core.mjs#L141-L300)

**Fuentes de sección**
- [programa-api.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos-api.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones-api.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [bloques-api.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)

### Ciclo de vida y invalidación de caché

Cada content type curricular registra un ciclo de vida que notifica invalidación de caché tras crear, actualizar o eliminar:

- `programa/lifecycles.ts` notifica `programa`.
- `modulo/lifecycles.ts` notifica `modulo`.
- `leccion/lifecycles.ts` notifica `leccion`.

Esto mantiene coherente la caché entre Strapi y el BFF cuando cambia el currículo.

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)
- [lifecycles.ts:1-8](file://strapi/src/api/modulo/content-types/modulo/lifecycles.ts#L1-L8)
- [lifecycles.ts:1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)

### Payloads mínimos para crear recursos desde el panel de operación

Los siguientes ejemplos describen la forma mínima requerida. No incluyen secretos ni valores sensibles.

#### Payload mínimo para crear un programa

```json
{
  "action": "create",
  "titulo": "Programa ejemplo",
  "modalidad": "curso_asincrono",
  "nivel": "todos",
  "nivel_acceso": "L2_intro_gratis",
  "estadoPublicacion": "published"
}
```

Campos adicionales útiles:

- `subtitulo`
- `descripcion_corta`
- `descripcion`
- `marcaDocumentId`
- `portadaId`
- `requiere_pago`
- `precio_cop`
- `reservas_recurso_slug`
- `entitlement_requerido`
- `url_vitrina_origen`
- `certificable`
- `horas_certificadas`
- `minutos_practica_campo`
- `reglas_certificado_json`

#### Payload mínimo para crear un módulo

```json
{
  "action": "create",
  "titulo": "Módulo diagnóstico",
  "programaDocumentId": "document-id-del-programa"
}
```

El endpoint asigna automáticamente `orden` si no se envía.

#### Payload mínimo para crear una lección

```json
{
  "action": "create",
  "titulo": "Lección inicial",
  "moduloDocumentId": "document-id-del-modulo"
}
```

#### Payload mínimo para guardar bloques

```json
{
  "leccionDocumentId": "document-id-de-la-leccion",
  "bloques": [
    {
      "__component": "leccion.texto-enriquecido",
      "titulo": "Introducción",
      "contenido": "<p>Contenido de prueba.</p>"
    }
  ]
}
```

**Fuentes de sección**
- [programa-api.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos-api.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones-api.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [bloques-api.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [cursos-studio-core.mjs:141-300](file://src/lib/cursos-studio-core.mjs#L141-L300)

### Errores comunes por falta de relación o versión publicada

| Error | Causa probable | Solución recomendada |
| --- | --- | --- |
| Redirección a `/explorar` | No se encontró programa ni lección. | Verificar `slug` del programa y `slug` de la lección. |
| Redirección con `?acceso=requerido` | No hay matrícula, preview gratuito ni sesión de operador. | Revisar matrícula, `es_preview_gratis` o sesión de operador. |
| `Ya existe otro curso con el slug...` | Duplicado de `slug` entre borrador y versión publicada. | Cambiar `slug` o editar el registro existente. |
| `Ya existe otra lección con el slug...` | Duplicado de `slug` de lección. | Permitir que el endpoint genere sufijo automático o cambiar `slug`. |
| `programaDocumentId es obligatorio para crear un módulo.` | Falta relación con programa. | Enviar `programaDocumentId`. |
| `JSON inválido.` | Cuerpo mal formado. | Enviar JSON válido o formulario multipart correcto. |
| `Acceso denegado a este recurso descargable` | Grant revocado, expirado o inexistente. | Revisar concesiones, matrícula y versión del recurso. |
| `No tienes matrícula activa para este recurso` | Matrícula ausente o no activa/completada. | Verificar matrícula y estado comercial. |
| `Error de integridad del archivo` | SHA256 del archivo no coincide con el activo. | Corregir archivo o actualizar `sha256` del activo. |
| `Esta lección aún no tiene bloques de contenido.` | `bloques` vacío. | Guardar al menos un bloque mediante el endpoint de bloques. |

**Fuentes de sección**
- [aula-programa-leccion.astro:134-141](file://src/pages/aula/[programa]/[leccion].astro#L134-L141)
- [programa-api.ts:123-144](file://src/pages/api/operacion/cursos/programa.ts#L123-L144)
- [lecciones-api.ts:66-95](file://src/pages/api/operacion/cursos/lecciones.ts#L66-L95)
- [modulos-api.ts:31-60](file://src/pages/api/operacion/cursos/modulos.ts#L31-L60)
- [descargas-bloque.ts:54-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L173)

## Análisis de dependencias

Las dependencias curriculares forman un árbol jerárquico claro:

```mermaid
graph LR
Programa["programa"] --> Modulo["modulo"]
Modulo --> Leccion["leccion"]
Programa --> Edicion["edicion-cohorte"]
Programa --> Recurso["recurso-conocimiento"]
Programa --> Matricula["matricula"]
Edicion --> Recurso
Edicion --> Oferta["oferta-comercial"]
Edicion --> Matricula
Edicion --> Concesion["concesion-acceso"]
Leccion --> Bloques["dynamiczone bloques"]
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

Relaciones directas importantes:

- `programa.modulos` → `modulo.programa`.
- `modulo.lecciones` → `leccion.modulo`.
- `programa.ediciones` → `edicion-cohorte.programa`.
- `programa.recurso_conocimiento` → vínculo comercial canónico.
- `edicion-cohorte.recurso` → vínculo comercial específico de la edición.

Acoplamiento y cohesión:

- Las entidades curriculares tienen alta cohesión interna y bajo acoplamiento directo con concesiones y matrículas.
- El acoplamiento comercial ocurre principalmente a través de `recurso_conocimiento`, `reservas_recurso_slug`, `entitlement_requerido` y `edicion-cohorte`.
- El progreso y las entregas se resuelven por consulta adicional desde la página del aula, no por relación directa en el schema curricular.

**Fuentes de sección**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Consideraciones de rendimiento

- La página del aula hace múltiples llamadas a Strapi: programa, lección, matrícula, progresos y entrega práctica. Cada llamada debe ser intencional y limitada por paginación.
- El populate de `modulos.lecciones` filtra campos mínimos para reducir tráfico.
- El endpoint de descargas carga la lección completa con `populate: '*'` porque necesita validar el bloque exacto y su recurso asociado.
- Los ciclos de vida de Strapi notifican invalidación de caché por tipo, no por documento individual, lo cual reduce ruido pero requiere entender el alcance de la invalidación.
- Las comparaciones de SHA256 en descargas protegen integridad, pero deben evitarse en rutas públicas sin necesidad.
- El versionado semver viaja por `version-recurso`; evitar consultas repetitivas al mismo recurso dentro de un mismo request.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

### Problema: la lección no aparece en el aula

Verifica:

1. El programa tiene `status: published`.
2. La lección tiene `status: published`.
3. La lección pertenece al `modulo` vinculado al `programa.documentId`.
4. El `slug` de la lección coincide exactamente con el segmento de la URL.

**Fuentes de sección**
- [aula-programa-leccion.astro:40-81](file://src/pages/aula/[programa]/[leccion].astro#L40-L81)

### Problema: el operador ve borrador pero el estudiante no

Esto es comportamiento esperado. El BFF intenta versión publicada primero y solo cae en borrador cuando hay sesión de operador válida.

**Fuentes de sección**
- [aula-programa-leccion.astro:47-81](file://src/pages/aula/[programa]/[leccion].astro#L47-L81)

### Problema: descarga bloqueada por concesión

Si el bloque usa `activo_key`, la decisión depende de `evaluateAssetDownloadAccess`. Una concesión revocada, expirada o suspendida anula incluso una matrícula legacy.

**Fuentes de sección**
- [descargas-bloque.ts:54-95](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L95)
- [descargas-bloque.ts:131-156](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L131-L156)

### Problema: errores de validación en el panel de operación

Los errores provienen de `validateAndBuildProgramaPayload`, `validateAndBuildModuloPayload` o `validateAndBuildLeccionPayload`. Revisa:

- Título demasiado corto.
- Slug inválido o duplicado.
- Modalidad no válida.
- Precio negativo o cero cuando `requiere_pago` es verdadero.
- Campos numéricos negativos donde no están permitidos.

**Fuentes de sección**
- [cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [cursos-studio-core.mjs:258-300](file://src/lib/cursos-studio-core.mjs#L258-L300)

## Conclusión

El modelo curricular se apoya en tres entidades claras:

- `programa` define el recorrido formativo y su vínculo comercial canónico.
- `modulo` organiza ese recorrido en bloques temáticos ordenados.
- `leccion` contiene la unidad de aprendizaje y su `dynamiczone` de bloques.

La ruta `/aula/[programa]/[leccion]` resuelve la lección activa filtrando por `slug` y por `modulo.programa.documentId`, priorizando versiones publicadas y permitiendo borradores solo para operadores. La disponibilidad comercial y el versionado semver no se resuelven en el schema curricular, sino en el endpoint de descargas mediante `activos-conocimiento`, `version-recurso` y `concesiones-acceso`.

`edicion-cohorte` complementa el programa con ventanas temporales, cupos, instructores y condiciones comerciales, pero no forma parte del árbol curricular estricto. Este documento debe usarse como referencia para distinguir claramente entre currículo, concesiones, matrículas y progreso.

[Esta sección resume hallazgos sin analizar archivos específicos.]