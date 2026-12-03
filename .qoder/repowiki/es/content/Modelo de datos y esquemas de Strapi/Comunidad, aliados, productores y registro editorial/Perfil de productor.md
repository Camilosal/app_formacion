# Perfil de productor

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json)
- [perfil-productor.ts](file://strapi/src/api/perfil-productor/controllers/perfil-productor.ts)
- [perfil-productor.ts](file://strapi/src/api/perfil-productor/routes/perfil-productor.ts)
- [perfil-productor.ts](file://strapi/src/api/perfil-productor/services/perfil-productor.ts)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [index.ts](file://strapi/src/index.ts)
- [auth.ts](file://src/lib/auth.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

El content-type `perfil-productor` representa a personas, colectivos o instituciones que producen contenido bajo una marca o institución productora. Su propósito es mantener una atribución pública y auditable de autores, maestros de campo, colectivos e instituciones vinculadas a una `marca-origen`, y permitir asociar esos productores con recursos editoriales publicados.

No se trata de un recurso editorial en sí mismo. Es un registro institucional o personal que:

- Identifica al productor mediante campos estables como `codigo`, `slug` y `nombre_publico`.
- Vincula el productor a una `marca-origen`.
- Describe contacto y presencia digital mediante campos como `sitio_url` y `redes_json`.
- Clasifica al productor mediante `tipo_productor`.
- Controla su visibilidad operativa mediante `estado`.
- Se relaciona con recursos editoriales mediante una relación muchos-a-muchos con `recurso-conocimiento`.
- Puede integrarse indirectamente con registros editoriales y relaciones semánticas entre recursos.

El sistema tiene dos planos separados:

- El BFF Astro 7 sirve el portal y aplica políticas de sesión de operador.
- Strapi 5 sobre PostgreSQL expone los content-types y las relaciones.

Los roles de operador son `superadmin`, `revisor` y `operador`. Estos roles controlan quién puede crear, revisar o actualizar perfiles y recursos editoriales, pero no deben confundirse con los roles editoriales derivados de gobernanza.

## Estructura del proyecto

El perfil de productor vive dentro de Strapi como un content-type completo:

| Elemento | Ubicación | Responsabilidad |
|---|---|---|
| Esquema del content-type | `strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json` | Define campos, tipos, relaciones y restricciones |
| Controlador | `strapi/src/api/perfil-productor/controllers/perfil-productor.ts` | Usa el controlador núcleo de Strapi |
| Rutas | `strapi/src/api/perfil-productor/routes/perfil-productor.ts` | Expone rutas REST estándar |
| Servicio | `strapi/src/api/perfil-productor/services/perfil-productor.ts` | Usa el servicio núcleo de Strapi |
| Índices únicos | `strapi/src/index.ts` | Crea índices únicos para `codigo` y `slug` |
| Roles de operador | `src/lib/auth.ts` | Define `superadmin`, `revisor` y `operador` |

```mermaid
graph TB
Strapi["Strapi 5<br/>PostgreSQL"]
PerfilProductor["Content-type<br/>perfil-productor"]
MarcaOrigen["Content-type<br/>marca-origen"]
Recurso["Content-type<br/>recurso-conocimiento"]
RegistroEditorial["Content-type<br/>registro-editorial"]
RelacionRecurso["Content-type<br/>relacion-recurso"]
BFF["BFF Astro 7"]
Operador["Operador editorial"]
Operador --> BFF
BFF --> Strapi
Strapi --> PerfilProductor
PerfilProductor --> MarcaOrigen
PerfilProductor --> Recurso
Recurso --> RegistroEditorial
Recurso --> RelacionRecurso
```

**Fuentes del diagrama**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [index.ts:38-43](file://strapi/src/index.ts#L38-L43)

**Fuentes de sección**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [perfil-productor.ts:1-4](file://strapi/src/api/perfil-productor/controllers/perfil-productor.ts#L1-L4)
- [perfil-productor.ts:1-4](file://strapi/src/api/perfil-productor/routes/perfil-productor.ts#L1-L4)
- [perfil-productor.ts:1-4](file://strapi/src/api/perfil-productor/services/perfil-productor.ts#L1-L4)
- [index.ts:38-43](file://strapi/src/index.ts#L38-L43)

## Componentes principales

### Content-type `perfil-productor`

El content-type es una colección sin borradores ni publicación propia. Esto significa que el ciclo de vida editorial depende de otros componentes, especialmente de `recurso-conocimiento` y `registro-editorial`.

Campos clave:

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `codigo` | string | requerido, único | Identificador estable del productor |
| `nombre_publico` | string | requerido | Nombre visible públicamente |
| `slug` | string | requerido, único | Identificador canónico para URLs |
| `marca` | manyToOne | relación con `marca-origen` | Marca o institución productora |
| `subject_key` | string | opcional | Clave externa de integración |
| `reservas_aliado_id` | string | opcional | Identificador externo de reservas aliado |
| `tipo_productor` | enumeración | valor por defecto `experto` | Clasificación del productor |
| `bio_corta` | text | opcional | Descripción breve |
| `especialidad` | string | opcional | Área temática |
| `territorio` | string | opcional | Territorio geográfico |
| `sitio_url` | string | opcional | Sitio web oficial |
| `redes_json` | json | opcional | Redes sociales u otras identidades digitales |
| `estado` | enumeración | valor por defecto `activo` | Visibilidad operativa |
| `recursos` | manyToMany | relación inversa con `recurso-conocimiento` | Recursos asociados al productor |

La relación con `recurso-conocimiento` es bidireccional. Por eso, un recurso puede tener varios productores y un productor puede aparecer en varios recursos.

**Fuentes de sección**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)

### Content-type `marca-origen`

`marca-origen` es el padre institucional del perfil de productor. Un productor pertenece a una sola marca mediante `manyToOne`, mientras que una marca puede tener muchos productores mediante `oneToMany`.

Campos relevantes para este documento:

| Campo | Tipo | Propósito |
|---|---|---|
| `nombre` | string | Nombre de la marca |
| `slug` | uid | Slug derivado del nombre |
| `dominio_publico` | string | Dominio público asociado |
| `descripcion` | text | Descripción institucional |
| `logo` | media | Logo de la marca |
| `tema_json` | json | Tema visual o editorial |
| `webhook_url` | string | Punto de integración externa |
| `activa` | boolean | Estado comercial o editorial |
| `tipo_marca` | enumeración | Hub o aliado |
| `reservas_aliado_id` | string | Identificador externo de reservas aliado |
| `estado_curaduria` | enumeración | Estado de curaduría |
| `nivel_confianza` | enumeración | Nivel de confianza editorial |
| `productores` | oneToMany | Relación inversa con `perfil-productor` |

**Fuentes de sección**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)

### Content-type `recurso-conocimiento`

`recurso-conocimiento` es el recurso editorial principal. Contiene metadatos editoriales, licencias, estados y relaciones. La relación con `perfil-productor` está definida desde aquí como `manyToMany` con `inversedBy: "recursos"`.

Campos editoriales relevantes:

| Campo | Tipo | Propósito |
|---|---|---|
| `titulo` | string | Título canónico |
| `slug` | uid | Slug derivado del título |
| `tipo_recurso` | enumeración | Tipo de recurso |
| `modalidad_entrega` | enumeración | Modalidad pedagógica |
| `estado_editorial` | enumeración | Estado del flujo editorial |
| `estado_produccion` | enumeración | Estado del flujo de producción |
| `procedencia_json` | json | Procedencia del contenido |
| `marca` | manyToOne | Marca de origen del recurso |
| `registros_editoriales` | oneToMany | Bitácora auditada |
| `productores` | manyToMany | Productores del recurso |

**Fuentes de sección**
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)

### Content-type `registro-editorial`

`registro-editorial` es una bitácora append-only. No modifica directamente el perfil de productor, pero registra cambios editoriales relacionados con recursos cuyos productores pueden cambiar.

Acciones relacionadas con productores:

- `actualizacion_ficha`
- `cambio_relacion`
- `publicacion`
- `devolucion`
- `cambio_version`

Cada registro incluye actor, rol editorial, estados anteriores y nuevos, y metadatos opcionales.

**Fuentes de sección**
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

### Content-type `relacion-recurso`

`relacion-recurso` define grafo semántico entre recursos. Aunque no referencia directamente a `perfil-productor`, afecta la integridad de relaciones cuando un recurso cambia de productor o estado editorial.

Tipos de relación incluyen `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by` y `related_to`.

**Fuentes de sección**
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

## Vista general de la arquitectura

```mermaid
erDiagram
MARCA_ORIGEN {
uuid id PK
string nombre
string slug
string dominio_publico
text descripcion
boolean activa
enum tipo_marca
enum estado_curaduria
enum nivel_confianza
}
PERFIL_PRODUCTOR {
uuid id PK
string codigo UK
string nombre_publico
string slug UK
string subject_key
string reservas_aliado_id
enum tipo_productor
text bio_corta
string especialidad
string territorio
string sitio_url
json redes_json
enum estado
}
RECURSO_CONOCIMIENTO {
uuid id PK
string titulo
string slug
string subtitulo
text resumen
richtext descripcion
enum tipo_recurso
enum modalidad_entrega
enum estado_editorial
enum estado_produccion
json procedencia_json
}
REGISTRO_EDITORIAL {
uuid id PK
string event_key UK
string recurso_slug
string recurso_titulo
string marca_slug
enum accion
string actor_username
string actor_role
string editorial_role
text observaciones
datetime ocurrido_at
}
RELACION_RECURSO {
uuid id PK
string origen_document_id
string destino_document_id
enum tipo_relacion
integer orden
text notas
}
MARCA_ORIGEN ||--o{ PERFIL_PRODUCTOR : "tiene"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publica"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "genera"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
RECURSO_CONOCIMIENTO }o..o{ PERFIL_PRODUCTOR : "asociado"
```

**Fuentes del diagrama**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

## Análisis detallado por componente

### Modelo de datos y relaciones

El modelo central gira en torno a tres entidades:

1. `marca-origen`: institución o proyecto que publica procesos formativos.
2. `perfil-productor`: autor, colectivo o institución productora vinculado a una marca.
3. `recurso-conocimiento`: recurso editorial que puede tener múltiples productores y registrar trazabilidad editorial.

```mermaid
classDiagram
class MarcaOrigen {
+string nombre
+string slug
+string dominio_publico
+text descripcion
+boolean activa
+enum tipo_marca
+enum estado_curaduria
+enum nivel_confianza
+getProductores()
+getRecursos()
}
class PerfilProductor {
+string codigo
+string nombre_publico
+string slug
+string subject_key
+string reservas_aliado_id
+enum tipo_productor
+text bio_corta
+string especialidad
+string territorio
+string sitio_url
+json redes_json
+enum estado
+getMarca()
+getRecursos()
}
class RecursoConocimiento {
+string titulo
+string slug
+enum tipo_recurso
+enum modalidad_entrega
+enum estado_editorial
+enum estado_produccion
+json procedencia_json
+getMarca()
+getRegistrosEditoriales()
+getProductores()
+getRelacionesSalientes()
+getRelacionesEntrantes()
}
class RegistroEditorial {
+string event_key
+string recurso_slug
+string recurso_titulo
+string marca_slug
+enum accion
+string actor_username
+string actor_role
+string editorial_role
+text observaciones
+datetime ocurrido_at
}
class RelacionRecurso {
+string origen_document_id
+string destino_document_id
+enum tipo_relacion
+integer orden
+text notas
}
MarcaOrigen "1" --> "0..*" PerfilProductor : "marca"
MarcaOrigen "1" --> "0..*" RecursoConocimiento : "marca"
PerfilProductor "0..*" <---> "0..*" RecursoConocimiento : "recursos"
RecursoConocimiento "1" --> "0..*" RegistroEditorial : "registros_editoriales"
RecursoConocimiento "1" --> "0..*" RelacionRecurso : "relaciones_salientes"
RecursoConocimiento "1" --> "0..*" RelacionRecurso : "relaciones_entrantes"
```

**Fuentes del diagrama**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)

### Creación de un perfil de productor

Un perfil de productor debe crearse antes de asociarlo a recursos publicados. El flujo recomendado es:

1. Verificar que exista una `marca-origen` activa.
2. Validar unicidad de `codigo` y `slug`.
3. Asignar `nombre_publico`.
4. Asignar `tipo_productor`.
5. Vincular `marca`.
6. Guardar contacto mediante `sitio_url` y `redes_json`.
7. Inicializar `estado` como `activo`.
8. Registrar el cambio si hay impacto editorial.

```mermaid
flowchart TD
Inicio["Inicio"] --> VerificarMarca["Verificar existencia de marca-origen"]
VerificarMarca --> MarcaValida{"Marca válida?"}
MarcaValida --> |No| ErrorMarca["Error: marca inválida o inactiva"]
MarcaValida --> |Yes| ValidarCodigo["Validar unicidad de codigo y slug"]
ValidarCodigo --> CodigoValido{"Campos válidos?"}
CodigoValido --> |No| ErrorCampo["Error de validación de campos"]
CodigoValido --> |Yes| AsignarTipo["Asignar tipo_productor"]
AsignarTipo --> AsignarMarca["Vincular marca-origen"]
AsignarMarca --> GuardarPerfil["Guardar perfil-productor"]
GuardarPerfil --> RegistrarCambio["Registrar cambio editorial si aplica"]
RegistrarCambio --> Fin["Perfil creado"]
ErrorMarca --> Fin
ErrorCampo --> Fin
```

**Fuentes del diagrama**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

### Vínculo con `marca-origen`

La relación es `manyToOne` desde `perfil-productor.marca` hacia `marca-origen`. Esto implica:

- Un perfil pertenece a una sola marca.
- Una marca puede tener muchos productores.
- Si se elimina la marca, la relación queda rota a menos que la aplicación maneje la cascada o la migración.
- Los índices únicos de `codigo` y `slug` protegen contra duplicados locales, pero no evitan inconsistencias externas.

```mermaid
sequenceDiagram
participant Operador as "Operador editorial"
participant BFF as "BFF Astro 7"
participant Strapi as "Strapi API"
participant DB as "PostgreSQL"
Operador->>BFF : "Crear o actualizar perfil-productor"
BFF->>Strapi : "POST /api/perfil-productores"
Strapi->>DB : "Validar codigo y slug únicos"
DB-->>Strapi : "Resultado de unicidad"
Strapi->>DB : "Insertar o actualizar perfil-productor"
DB-->>Strapi : "Registro guardado"
Strapi-->>BFF : "Perfil devuelto"
BFF-->>Operador : "Respuesta HTTP"
```

**Fuentes del diagrama**
- [perfil-productor.ts:1-4](file://strapi/src/api/perfil-productor/controllers/perfil-productor.ts#L1-L4)
- [perfil-productor.ts:1-4](file://strapi/src/api/perfil-productor/routes/perfil-productor.ts#L1-L4)
- [index.ts:38-43](file://strapi/src/index.ts#L38-L43)

### Actualización por operadores editoriales

Las operaciones de actualización dependen de:

- Sesión de operador válida.
- Rol adecuado.
- Alcance sobre la marca correspondiente.
- Integridad de relaciones con recursos publicados.

Los roles definidos en el BFF son:

| Rol | Ámbito típico | Riesgo si se otorga incorrectamente |
|---|---|---|
| `superadmin` | Acceso amplio al sistema | Modificaciones globales sin revisión |
| `revisor` | Revisión editorial limitada | Cambios parciales sin alcance completo |
| `operador` | Operaciones diarias restringidas | Errores operativos si no hay supervisión |

La sesión de operador usa Redis para almacenar tokens y expira después de un tiempo configurado.

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Políticas de visibilidad

La visibilidad de un perfil de productor depende principalmente de:

- `estado`: `activo` o `suspendido`.
- `marca.activa`: marca activa o inactiva.
- `recurso.estado_editorial`: recurso publicado, en revisión o archivado.
- `recurso.estado_produccion`: estado del flujo de producción.
- `registro-editorial.accion`: acciones que afectan la trazabilidad.

Un perfil suspendido no debería aparecer en vistas públicas ni en asociaciones activas. Un recurso publicado con un productor suspendido requiere revisión editorial antes de publicarse nuevamente.

```mermaid
stateDiagram-v2
[*] --> Activo
Activo --> Suspendido : "suspender por operación o auditoría"
Suspendido --> Activo : "reactivar tras verificación"
Activo --> Activo : "actualizar metadatos"
Suspendido --> Suspendido : "mantener oculto hasta revisión"
```

**Fuentes del diagrama**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)

### Ejemplos de payload JSON

A continuación se muestran estructuras conceptuales. No se reproduce código fuente; solo se describe la forma esperada.

#### Payload de creación

```json
{
  "codigo": "PROD-001",
  "nombre_publico": "Instituto Agroecológico Regional",
  "slug": "instituto-agroecologico-regional",
  "marca": "/api/marca-origen/1",
  "subject_key": "EXT-INST-001",
  "reservas_aliado_id": "ALIADO-RES-001",
  "tipo_productor": "institucion",
  "bio_corta": "Instituto dedicado a agroecología y formación territorial.",
  "especialidad": "agroecologia-meliponicultura",
  "territorio": "región cafetera",
  "sitio_url": "https://ejemplo-instituto.co",
  "redes_json": {
    "twitter": "@inst_agro",
    "linkedin": "instituto-agroecologico-regional"
  },
  "estado": "activo"
}
```

#### Payload de asociación a recurso

```json
{
  "productores": [
    "/api/perfil-productor/1"
  ]
}
```

#### Payload de actualización editorial

```json
{
  "estado": "suspendido",
  "observaciones": "Suspendido temporalmente por revisión de procedencia."
}
```

Estos payloads son representaciones conceptuales. La implementación real depende de las rutas expuestas por Strapi y de las validaciones aplicadas por el controlador y el servicio.

**Fuentes de sección**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)

### Reglas de validación

Las reglas más importantes son:

| Regla | Origen | Consecuencia |
|---|---|---|
| `codigo` es requerido y único | Esquema e índice único | Rechazo ante duplicados |
| `slug` es requerido y único | Esquema e índice único | Rechazo ante duplicados |
| `nombre_publico` es requerido | Esquema | Perfil incompleto si falta |
| `marca` es relación válida | Esquema | Relación rota si la marca no existe |
| `tipo_productor` es enumeración | Esquema | Valor inválido fuera del enum |
| `estado` es enumeración | Esquema | Valor operativo inválido fuera del enum |
| `recursos` es manyToMany | Esquema | Asociación múltiple permitida |
| Índice único `ux_perfiles_productores_codigo` | Bootstrap DDL | Protección adicional en base de datos |
| Índice único `ux_perfiles_productores_slug` | Bootstrap DDL | Protección adicional en base de datos |

**Fuentes de sección**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [index.ts:38-43](file://strapi/src/index.ts#L38-L43)

### Problemas habituales

#### Perfiles huérfanos

Un perfil huérfano ocurre cuando:

- Se elimina la `marca-origen` asociada.
- Se migra manualmente sin actualizar la relación.
- Se importa un perfil sin verificar la marca.

Soluciones recomendadas:

1. Buscar perfiles sin `marca` válida.
2. Reasignar a la marca correcta.
3. Suspender el perfil hasta validación.
4. Registrar el hallazgo en `registro-editorial`.

#### Marcas duplicadas

Las marcas pueden duplicarse si:

- Se importan sin normalizar `slug`.
- Se crean manualmente con nombres similares.
- Se usan identificadores externos inconsistentes.

Soluciones recomendadas:

1. Normalizar `slug` a partir de `nombre`.
2. Consolidar marcas duplicadas.
3. Migrar productores y recursos a la marca consolidada.
4. Registrar la consolidación como acción editorial.

#### Relaciones rotas con recursos publicados

Una relación rota ocurre cuando:

- Se elimina un recurso publicado.
- Se cambia el `slug` del recurso sin propagar el cambio.
- Se desvincula un productor sin actualizar registros editoriales.

Soluciones recomendadas:

1. Verificar `recurso.slug` antes de publicar.
2. Evitar eliminación directa de recursos publicados.
3. Usar transiciones editoriales controladas.
4. Auditar cambios mediante `registro-editorial`.

```mermaid
flowchart TD
Inicio["Detección de problema"] --> Tipo{"Tipo de problema"}
Tipo --> |Perfil huérfono| Huérfono["Buscar perfiles sin marca válida"]
Tipo --> |Marca duplicada| Duplicada["Detectar slugs repetidos"]
Tipo --> |Relación rota| Rota["Buscar relaciones sin recurso válido"]
Huérfono --> Reasignar["Reasignar o suspender perfil"]
Duplicada --> Consolidar["Consolidar marcas"]
Rota --> Corregir["Corregir relación o bloquear publicación"]
Reasignar --> Registrar["Registrar en registro-editorial"]
Consolidar --> Registrar
Corregir --> Registrar
Registrar --> Verificar["Verificar consistencia final"]
Verificar --> Fin["Problema resuelto"]
```

**Fuentes del diagrama**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

## Análisis de dependencias

```mermaid
graph LR
PerfilProductor["perfil-productor"]
MarcaOrigen["marca-origen"]
RecursoConocimiento["recurso-conocimiento"]
RegistroEditorial["registro-editorial"]
RelacionRecurso["relacion-recurso"]
Auth["auth.ts"]
PerfilProductor --> MarcaOrigen
PerfilProductor --> RecursoConocimiento
RecursoConocimiento --> RegistroEditorial
RecursoConocimiento --> RelacionRecurso
Auth --> PerfilProductor
Auth --> RecursoConocimiento
```

**Fuentes del diagrama**
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)
- [schema.json:1-57](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json#L1-L57)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Acoplamiento y cohesión

- `perfil-productor` tiene acoplamiento directo con `marca-origen` y `recurso-conocimiento`.
- `recurso-conocimiento` actúa como nodo central del grafo editorial.
- `registro-editorial` mantiene cohesión auditando cambios sin modificar directamente el perfil.
- `relacion-recurso` añade complejidad estructural pero no depende directamente del perfil.

### Dependencias externas

- PostgreSQL almacena tablas y restricciones.
- Redis almacena sesiones de operador.
- El bootstrap ejecuta DDL para índices únicos.
- Las rutas y controladores usan la fábrica de Strapi.

**Fuentes de sección**
- [index.ts:1-77](file://strapi/src/index.ts#L1-L77)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Consideraciones de rendimiento

Recomendaciones generales:

1. Indexar búsquedas por `codigo`, `slug`, `marca` y `estado`.
2. Limitar consultas de `recursos` cuando el perfil tenga muchas asociaciones.
3. Evitar cargar todos los registros editoriales si solo se necesita trazabilidad reciente.
4. Usar paginación en listas públicas de productores.
5. Cachear resultados públicos cuando sea seguro.
6. Monitorear consultas lentas en relaciones muchos-a-muchos.
7. Revisar índices únicos durante migraciones masivas.

No se analizan archivos específicos en esta sección porque las recomendaciones son generales y aplicables al modelo descrito.

## Guía de resolución de problemas

### Síntomas comunes

| Síntoma | Causa probable | Acción |
|---|---|---|
| Perfil no aparece en búsqueda | `estado` suspendido o `slug` inválido | Verificar estado y slug |
| Relación rota con recurso | Eliminación manual o migración incompleta | Reasociar o corregir relación |
| Marca duplicada | Importación sin normalización | Consolidar marcas |
| Perfil huérfono | Marca eliminada | Reasignar o suspender |
| Cambio editorial sin traza | Falta de registro | Crear `registro-editorial` |
| Operador sin permiso | Rol insuficiente | Verificar sesión y alcance |

### Diagnóstico paso a paso

1. Confirmar identidad del operador mediante sesión.
2. Verificar rol y marcas asignadas.
3. Consultar `perfil-productor` por `codigo` o `slug`.
4. Validar `marca-origen` asociada.
5. Listar `recursos` asociados.
6. Revisar `registro-editorial` relacionado.
7. Aplicar corrección y registrar el cambio.

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

## Conclusión

El content-type `perfil-productor` es un registro institucional esencial para atribuir autoría y procedencia en Iwagé Conocimiento. Su diseño combina:

- Identificadores estables.
- Relación clara con `marca-origen`.
- Asociación flexible con `recurso-conocimiento`.
- Trazabilidad indirecta mediante `registro-editorial`.
- Control operativo mediante `estado`.
- Roles de operador bien diferenciados.

Su mayor riesgo no está en el esquema, sino en la integridad de relaciones y en la disciplina editorial. Mantener marcas únicas, evitar perfiles huérfonos y auditar cambios editoriales protege la calidad pública del catálogo.

## Apéndices

### Resumen rápido de responsabilidades

| Entidad | Responsable principal | Impacto si falla |
|---|---|---|
| `perfil-productor` | Operador editorial | Atribución incorrecta |
| `marca-origen` | Curaduría editorial | Marca duplicada o huérfona |
| `recurso-conocimiento` | Editor técnico y pedagógico | Publicación inconsistente |
| `registro-editorial` | Sistema y operador | Pérdida de trazabilidad |
| `relacion-recurso` | Editor técnico | Grafo roto o redundante |

[Esta sección resume conceptos sin analizar archivos específicos.]