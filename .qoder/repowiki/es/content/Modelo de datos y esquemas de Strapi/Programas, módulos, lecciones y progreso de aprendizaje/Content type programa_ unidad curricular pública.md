# Content type programa: unidad curricular pública

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [lifecycles.ts](file://strapi/src/api/programa/content-types/programa/lifecycles.ts)
- [programa.ts (controlador)](file://strapi/src/api/programa/controllers/programa.ts)
- [programa.ts (servicio)](file://strapi/src/api/programa/services/programa.ts)
- [programa.ts (rutas)](file://strapi/src/api/programa/routes/programa.ts)
- [programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts)
- [programas.ts](file://src/pages/api/public/programas.ts)
- [aula/[programa]/[leccion].astro](file://src/pages/aula/[programa]/[leccion].astro)
- [modulo/schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [leccion/schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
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

El content-type `programa` representa una **unidad curricular pública**: un curso, taller, ruta de microlecciones, cohorte o guía que el catálogo público, la ficha adaptativa y la ruta `/aula/[programa]/[leccion]` consumen como entidad raíz. Su identificador canónico es el campo `slug`, derivado de `titulo` mediante un UID Strapi. El contenido se publica con `draftAndPublish`, por lo que los consumidores públicos deben filtrar por `status: 'published'`.

Los endpoints operativos expuestos por Strapi son los generados automáticamente por `createCoreController`, `createCoreService` y `createCoreRouter`. Los endpoints públicos para el BFF Astro están implementados en `src/pages/api/public/programas.ts` y `src/pages/api/public/programas/[slug].ts`, que consultan Strapi a través de `strapiFetch`, aplican caché Redis y proyectan un payload limpio hacia el frontend.

La relación pedagógica principal es:

- Un `programa` tiene muchos `modulos`.
- Un `modulo` pertenece a un `programa` y tiene muchas `lecciones`.
- Una `leccion` pertenece a un `modulo`.
- Un `programa` puede tener muchas `ediciones-cohorte`, muchas `matriculas` y un `recurso-conocimiento` vinculado.

Esto hace que `programa` sea el eje curricular, mientras que `recurso-conocimiento` actúa como identidad comercial y técnica compartida entre catálogo, versiones, activos y ofertas comerciales.

## Estructura del proyecto

El sistema tiene dos planos separados:

1. **BFF Astro 7 en SSR**, que sirve el portal y expone las rutas públicas bajo `src/pages/api/public/*`.
2. **Strapi 5 sobre PostgreSQL**, donde vive el content-type `programa` y sus relaciones.

```mermaid
graph TB
Nginx["Nginx"]
Astro["BFF Astro<br/>SSR"]
Strapi["Strapi 5<br/>PostgreSQL"]
Redis["Redis<br/>caché pública"]
DB["Base de datos"]
Nginx --> Astro
Nginx --> Strapi
Astro --> Strapi
Astro --> Redis
Strapi --> DB
```

**Fuentes del diagrama**
- [programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [programa.ts (rutas):1-4](file://strapi/src/api/programa/routes/programa.ts#L1-L4)

**Fuentes de sección**
- [programa.ts (rutas):1-4](file://strapi/src/api/programa/routes/programa.ts#L1-L4)
- [programa.ts (controlador):1-4](file://strapi/src/api/programa/controllers/programa.ts#L1-L4)
- [programa.ts (servicio):1-4](file://strapi/src/api/programa/services/programa.ts#L1-L4)

## Componentes principales

| Área | Archivo | Responsabilidad |
|---|---|---|
| Modelo | [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json) | Define campos, tipos, enumeraciones, relaciones y `draftAndPublish`. |
| Ciclo de vida | [lifecycles.ts](file://strapi/src/api/programa/content-types/programa/lifecycles.ts) | Invalida caché tras crear, actualizar o eliminar un programa. |
| Controlador | [programa.ts (controlador)](file://strapi/src/api/programa/controllers/programa.ts) | Delegado al controlador núcleo de Strapi. |
| Servicio | [programa.ts (servicio)](file://strapi/src/api/programa/services/programa.ts) | Delegado al servicio núcleo de Strapi. |
| Rutas | [programa.ts (rutas)](file://strapi/src/api/programa/routes/programa.ts) | Delegado al router núcleo de Strapi. |
| Endpoint singular público | [programas/[slug].ts](file://src/pages/api/public/programas/[slug].ts) | Resuelve un programa por slug canónico y proyecta módulos y lecciones. |
| Endpoint listado público | [programas.ts](file://src/pages/api/public/programas.ts) | Lista programas publicados con filtros de marca, modalidad, nivel y gratuidad. |
| Aula | [aula/[programa]/[leccion].astro](file://src/pages/aula/[programa]/[leccion].astro) | Resuelve programa y lección por slug, aplica matrícula y preview gratuito. |
| Catálogo | [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts) | Construye catálogo público y resuelve detalles vinculando recursos y programas. |
| Recurso | [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts) | Carga paquete de recurso, versión vigente, ofertas, ediciones y programa asociado. |

**Fuentes de sección**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)
- [programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [aula/[programa]/[leccion].astro:1-150](file://src/pages/aula/[programa]/[leccion].astro#L1-L150)
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

## Vista general de la arquitectura

El flujo público más importante comienza en el navegador, pasa por el BFF Astro, consulta Strapi y devuelve un payload estabilizado.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant BFF as "BFF Astro<br/>public/programas/[slug]"
participant Redis as "Redis"
participant Strapi as "Strapi<br/>programas"
participant BD as "PostgreSQL"
Navegador->>BFF : GET /api/public/programas/{slug}
BFF->>Redis : Obtener clave public : programa : {slug}
alt Caché disponible
Redis-->>BFF : Payload cached
BFF-->>Navegador : 200 JSON
else Sin caché
BFF->>Strapi : strapiFetch(programas, status=published, filters.slug)
Strapi->>BD : Consulta con populate modulos y lecciones
BD-->>Strapi : Datos crudos
Strapi-->>BFF : Respuesta Strapi
BFF->>BFF : Proyectar payload limpio
BFF->>Redis : Guardar con TTL
BFF-->>Navegador : 200 JSON
end
```

**Fuentes del diagrama**
- [programas/[slug].ts:25-143](file://src/pages/api/public/programas/[slug].ts#L25-L143)

El aula sigue un flujo similar, pero añade resolución de matrícula, progreso y vista previa para operadores.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Aula as "Aula<br/>[programa]/[leccion]"
participant Strapi as "Strapi"
participant Matricula as "Matrículas"
participant Progreso as "Progresos"
Navegador->>Aula : GET /aula/{programa}/{leccion}
Aula->>Strapi : Buscar programa publicado por slug
opt Operador sin programa publicado
Aula->>Strapi : Buscar borrador por slug
end
Aula->>Strapi : Buscar lección publicada por slug y modulo.programa
opt Operador sin lección publicada
Aula->>Strapi : Buscar borrador por slug y modulo.programa
end
opt Sesión estudiante activa
Aula->>Matricula : Buscar matrícula activa o completada
Matricula-->>Aula : Matrícula
Aula->>Progreso : Obtener progresos por matrícula
Progreso-->>Aula : Lecciones completadas y puntajes
end
Aula-->>Navegador : Render de lección con navegación y acceso
```

**Fuentes del diagrama**
- [aula/[programa]/[leccion].astro:10-150](file://src/pages/aula/[programa]/[leccion].astro#L10-L150)

## Análisis detallado por componente

### Content type `programa`

El modelo define un título obligatorio, un slug canónico derivado del título, descripción corta y larga, portada, marca, modalidad, nivel, nivel de acceso, precio, certificación, horas certificadas, reglas JSON de certificado y relaciones con módulos, ediciones, matrículas y recurso de conocimiento.

```mermaid
erDiagram
PROGRAMA {
string titulo
uid slug
text descripcion_corta
richtext descripcion
enumeration modalidad
enumeration nivel
enumeration nivel_acceso
boolean requiere_pago
decimal precio_cop
string moneda
boolean certificable
integer horas_certificadas
json reglas_certificado_json
}
MODULO {
string titulo
text descripcion
integer orden
}
LECCION {
string titulo
uid slug
integer orden
integer duracion_minutos
enumeration nivel_acceso
boolean es_preview_gratis
}
RECURSO_CONOCIMIENTO {
string slug
string estado_editorial
}
EDICION_COHORTE {
string codigo
string titulo
string estado
}
MATRICULA {
string estado
}
PROGRAMA ||--o{ MODULO : "contiene"
MODULO ||--o{ LECCION : "agrupa"
PROGRAMA ||--o| RECURSO_CONOCIMIENTO : "puede vincular"
PROGRAMA ||--o{ EDICION_COHORTE : "tiene ediciones"
PROGRAMA ||--o{ MATRICULA : "registra matrículas"
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

#### Campos clave

| Campo | Tipo | Requerido | Observaciones |
|---|---|---:|---|
| `titulo` | `string` | Sí | Título visible; base del slug canónico. |
| `slug` | `uid` | Sí | Identificador canónico usado en URLs públicas y filtros. |
| `subtitulo` | `string` | No | Subtítulo opcional. |
| `descripcion_corta` | `text` | No | Descripción breve para tarjetas y listados. |
| `descripcion` | `richtext` | No | Contenido enriquecido de la ficha. |
| `portada` | `media` | No | Imagen única permitida para imágenes. |
| `marca` | `relation manyToOne` | No | Marca origen; usada para tema y filtro de catálogo. |
| `modalidad` | `enumeration` | Sí | Valores: `microleccion_ruta`, `curso_asincrono`, `taller_presencial`, `cohorte_hibrida`, `guia_kit`. |
| `nivel` | `enumeration` | No | Valores: `basico`, `intermedio`, `avanzado`, `todos`; default `todos`. |
| `nivel_acceso` | `enumeration` | No | Niveles L0 a L5; default `L2_intro_gratis`. |
| `requiere_pago` | `boolean` | No | Default `false`. |
| `precio_cop` | `decimal` | No | Precio en pesos colombianos. |
| `moneda` | `string` | No | Default `COP`. |
| `reservas_recurso_slug` | `string` | No | Slug del recurso de reservas; puede derivarse del slug del programa. |
| `entitlement_requerido` | `string` | No | Identificador de permiso requerido. |
| `fuente_externa_tipo` | `string` | No | Origen externo. |
| `fuente_externa_id` | `string` | No | Identificador externo. |
| `url_vitrina_origen` | `string` | No | Vitrina externa opcional. |
| `certificable` | `boolean` | No | Default `false`. |
| `horas_certificadas` | `integer` | No | Mínimo `0`. |
| `minutos_practica_campo` | `integer` | No | Mínimo `0`; default `0`. |
| `reglas_certificado_json` | `json` | No | Reglas editoriales y requisitos del certificado. |
| `modulos` | `relation oneToMany` | No | Relación inversa desde `modulo.programa`. |
| `ediciones` | `relation oneToMany` | No | Relación inversa desde `edicion-cohorte.programa`. |
| `matriculas` | `relation oneToMany` | No | Relación inversa desde `matricula.programa`. |
| `recurso_conocimiento` | `relation oneToOne` | No | Relación inversa desde `recurso-conocimiento.programa_aprendizaje`. |

**Fuentes de sección**
- [schema.json:13-138](file://strapi/src/api/programa/content-types/programa/schema.json#L13-L138)

#### Estados editoriales mínimos

El content-type habilita `draftAndPublish`. Los consumidores públicos usan `status: 'published'`. Por tanto, un programa debe estar publicado antes de aparecer en:

- `/api/public/programas`.
- `/api/public/programas/[slug]`.
- `/aula/[programa]/[leccion]`.
- Catálogos y loaders internos.

Un operador puede previsualizar borradores cuando la sesión de administrador está activa, pero eso no cambia la regla de publicación mínima para usuarios finales.

**Fuentes de sección**
- [schema.json:10-12](file://strapi/src/api/programa/content-types/programa/schema.json#L10-L12)
- [programas/[slug].ts:41-67](file://src/pages/api/public/programas/[slug].ts#L41-L67)
- [aula/[programa]/[leccion].astro:40-81](file://src/pages/aula/[programa]/[leccion].astro#L40-L81)

#### Relaciones con módulos y lecciones

La estructura curricular es jerárquica:

1. `programa` → `modulos` por `programa`.
2. `modulo` → `lecciones` por `modulo`.
3. `leccion` usa `orden` dentro del módulo.
4. `programa` y `modulo` también usan `orden` para navegación.

Los endpoints públicos ordenan módulos y lecciones por `orden:asc`. El aula construye una lista plana de lecciones para calcular anterior y siguiente.

**Fuentes de sección**
- [schema.json:114-119](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L119)
- [modulo/schema.json:26-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L37)
- [leccion/schema.json:23-56](file://strapi/src/api/leccion/content-types/leccion/schema.json#L23-L56)
- [programas/[slug].ts:45-58](file://src/pages/api/public/programas/[slug].ts#L45-L58)
- [aula/[programa]/[leccion].astro:145-150](file://src/pages/aula/[programa]/[leccion].astro#L145-L150)

#### Endpoints operativos expuestos por Strapi

Strapi expone CRUD estándar porque el controlador, servicio y ruta delegan en fábricas núcleo:

- Controlador: `createCoreController('api::programa.programa')`.
- Servicio: `createCoreService('api::programa.programa')`.
- Ruta: `createCoreRouter('api::programa.programa')`.

Estos endpoints son operativos y dependen de la configuración de permisos de Strapi. No deben confundirse con los endpoints públicos del BFF, que aplican caché, CORS restringido y proyección de payload.

**Fuentes de sección**
- [programa.ts (controlador):1-4](file://strapi/src/api/programa/controllers/programa.ts#L1-L4)
- [programa.ts (servicio):1-4](file://strapi/src/api/programa/services/programa.ts#L1-L4)
- [programa.ts (rutas):1-4](file://strapi/src/api/programa/routes/programa.ts#L1-L4)

#### Validación implícita del modelo

Las reglas provienen del schema:

- `titulo` es obligatorio.
- `slug` es UID obligatorio y apunta a `titulo`.
- `modalidad` es enumeración obligatoria.
- `nivel` y `nivel_acceso` tienen valores por defecto.
- `horas_certificadas` y `minutos_practica_campo` tienen mínimo cero.
- `portada` acepta solo imágenes.

No hay validación personalizada en el archivo de ciclo de vida; solo invalidación de caché.

**Fuentes de sección**
- [schema.json:14-113](file://strapi/src/api/programa/content-types/programa/schema.json#L14-L113)
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)

#### Ejemplos de payloads

##### Creación mínima

```json
{
  "data": {
    "titulo": "Programa piloto",
    "slug": "programa-piloto",
    "modalidad": "curso_asincrono",
    "nivel": "todos",
    "nivel_acceso": "L2_intro_gratis",
    "requiere_pago": false,
    "moneda": "COP"
  }
}
```

##### Actualización editorial

```json
{
  "data": {
    "titulo": "Programa actualizado",
    "slug": "programa-actualizado",
    "descripcion_corta": "Descripción breve para catálogo",
    "descripcion": "Descripción enriquecida",
    "modalidad": "cohorte_hibrida",
    "nivel": "intermedio",
    "nivel_acceso": "L4_ruta",
    "requiere_pago": true,
    "precio_cop": 150000,
    "moneda": "COP",
    "certificable": true,
    "horas_certificadas": 12,
    "minutos_practica_campo": 60,
    "reglas_certificado_json": {
      "requiereReflexionMetacognitiva": true
    },
    "modulos": ["<documentId-modulo>"],
    "marca": "<documentId-marca>",
    "recurso_conocimiento": "<documentId-recurso>"
  }
}
```

##### Consulta pública por slug

```json
{
  "status": "published",
  "filters": {
    "slug": { "$eq": "programa-piloto" }
  },
  "populate": {
    "marca": true,
    "ediciones": true,
    "modulos": {
      "sort": ["orden:asc"],
      "populate": {
        "lecciones": {
          "sort": ["orden:asc"],
          "fields": ["titulo", "slug", "orden", "duracion_minutos", "nivel_acceso", "es_preview_gratis"]
        }
      }
    }
  },
  "pagination": { "pageSize": 1 }
}
```

**Fuentes de sección**
- [schema.json:13-138](file://strapi/src/api/programa/content-types/programa/schema.json#L13-L138)
- [programas/[slug].ts:41-59](file://src/pages/api/public/programas/[slug].ts#L41-L59)

#### Proyección hacia el BFF Astro

El endpoint singular transforma los datos crudos de Strapi en un objeto estable:

- Campos escalares se normalizan a `null` cuando faltan.
- `requiere_pago` y `certificable` se convierten a booleano.
- `precio_cop` se mantiene como número o `null`.
- `moneda` usa `COP` como valor por defecto.
- `reservas_recurso_slug` deriva de `frm-{slug}` si falta.
- `marca` se reduce a slug, nombre, dominio público y tema JSON.
- `ediciones` se filtran por estados `abierta` o `en_curso`.
- `modulos` conservan orden y proyectan lecciones mínimas.

El listado público añade categoría, portada, marcas y total, además de aplicar filtros opcionales de marca, modalidad, nivel y gratuidad.

**Fuentes de sección**
- [programas/[slug].ts:69-135](file://src/pages/api/public/programas/[slug].ts#L69-L135)
- [programas.ts:67-130](file://src/pages/api/public/programas.ts#L67-L130)

#### Resolución por slug

La resolución sigue esta lógica:

1. Extraer y limpiar el parámetro `slug`.
2. Consultar Strapi con `status: 'published'` y filtro `$eq` sobre `slug`.
3. Si no hay resultado, devolver `404` con mensaje claro.
4. Si hay resultado, proyectar payload y guardarlo en Redis con clave `public:programa:{slug}`.
5. En errores, devolver `500` con mensaje genérico y `Cache-Control: no-store`.

El aula aplica una variante: primero intenta `published`; si falla y hay sesión de operador, intenta `draft`.

**Fuentes de sección**
- [programas/[slug].ts:25-67](file://src/pages/api/public/programas/[slug].ts#L25-L67)
- [aula/[programa]/[leccion].astro:40-81](file://src/pages/aula/[programa]/[leccion].astro#L40-L81)

#### Invalidation de caché

Los ciclos `afterCreate`, `afterUpdate` y `afterDelete` llaman a `notificarInvalidacionCache('programa')`. Esto asegura que cambios editoriales en Strapi invaliden entradas relacionadas con programas, aunque el endpoint público tenga su propia caché Redis con TTL corto.

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)

#### Reglas de orden y publicación mínima

- `programa` debe estar publicado para consumo público.
- `modulo.orden` debe ser entero mayor o igual a uno.
- `leccion.orden` debe ser entero mayor o igual a uno.
- Los endpoints públicos ordenan por `orden:asc`.
- El aula calcula lección anterior y siguiente sobre la lista plana ordenada.

Si un programa activo pierde su publicación, las rutas públicas dejan de resolverlo inmediatamente después de la próxima consulta, salvo que haya caché Redis vigente.

**Fuentes de sección**
- [schema.json:10-12](file://strapi/src/api/programa/content-types/programa/schema.json#L10-L12)
- [modulo/schema.json:21-25](file://strapi/src/api/modulo/content-types/modulo/schema.json#L21-L25)
- [leccion/schema.json:23-27](file://strapi/src/api/leccion/content-types/leccion/schema.json#L23-L27)
- [programas/[slug].ts:45-58](file://src/pages/api/public/programas/[slug].ts#L45-L58)
- [aula/[programa]/[leccion].astro:145-150](file://src/pages/aula/[programa]/[leccion].astro#L145-L150)

#### Errores comunes al cambiar slugs o desactivar programas activos

| Escenario | Comportamiento esperado | Riesgo | Recomendación |
|---|---|---|---|
| Cambiar `slug` de un programa publicado | Las URLs antiguas devuelven `404` en el endpoint público. | Enlaces rotos en catálogo, fichas y aulas. | Mantener compatibilidad o redirigir desde capa de nginx o BFF según política corporativa. |
| Desactivar publicación de programa activo | El endpoint público deja de devolver el registro. | Aulas y catálogos pierden acceso inmediato. | Publicar copia nueva o mantener publicación hasta migrar enlaces. |
| Eliminar programa con ediciones abiertas | La relación queda huérfana en consultas que esperan `ediciones`. | Listados vacíos o errores downstream. | Revisar `ediciones` y `matriculas` antes de eliminar. |
| Modular sin `orden` válido | El sort de Strapi puede fallar o producir orden inestable. | Navegación incorrecta en el aula. | Asignar `orden >= 1` en módulo y lección. |
| Dejar `reservas_recurso_slug` vacío | El endpoint público deriva `frm-{slug}`. | Inconsistencia si el slug cambia después. | Definir explícitamente cuando el slug no refleja el slug de reservas. |
| Borrador sin publicar | Solo operadores con sesión pueden previsualizar. | Usuarios finales no ven el programa. | Publicar antes de compartir URL pública. |

**Fuentes de sección**
- [programas/[slug].ts:25-67](file://src/pages/api/public/programas/[slug].ts#L25-L67)
- [programas/[slug].ts:84-112](file://src/pages/api/public/programas/[slug].ts#L84-L112)
- [aula/[programa]/[leccion].astro:40-81](file://src/pages/aula/[programa]/[leccion].astro#L40-L81)

### Relación con `modulo`, `leccion`, `progreso-leccion`, `oferta-comercial` y `edicion-cohorte`

| Entidad | Relación con `programa` | Uso en el flujo |
|---|---|---|
| `modulo` | `manyToOne.programa` | Agrupación temática; ordena módulos y lecciones. |
| `leccion` | `manyToOne.modulo` | Unidad de aprendizaje con bloques dinámicos. |
| `progreso-leccion` | No definido aquí, pero consumido por el aula vía matrícula | Almacena lecciones completadas, checklist y puntaje de quiz. |
| `oferta-comercial` | Vinculada por catálogo y loader de recurso | Determina disponibilidad comercial y código de oferta. |
| `edicion-cohorte` | `manyToOne.programa` | Cohortes abiertas o en curso; filtradas en respuestas públicas. |

El catálogo carga ediciones tanto por recurso como por programa, lo que permite que una cohorte apunte directamente a un programa o a un recurso de conocimiento vinculado.

**Fuentes de sección**
- [modulo/schema.json:26-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L37)
- [leccion/schema.json:51-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L68)
- [programas/[slug].ts:96-130](file://src/pages/api/public/programas/[slug].ts#L96-L130)
- [kh-catalog-loader.ts:41-62](file://src/lib/kh-catalog-loader.ts#L41-L62)
- [kh-catalog-loader.ts:184-227](file://src/lib/kh-catalog-loader.ts#L184-L227)

### Loaders `kh-catalog-loader.ts` y `kh-resource-loader.ts`

`kh-catalog-loader.ts` construye el catálogo público agrupando recursos, versiones, ofertas, ediciones y relaciones, y luego proyecta cada recurso usando `projectPublicResource`. También resuelve el detalle de un recurso por slug, incluyendo el programa asociado y sus módulos.

`kh-resource-loader.ts` carga un paquete completo de recurso, versión vigente, activos, ofertas, ediciones y programa. Puede buscar por `recursoSlug`, `recursoDocumentId` o `programaSlug`. Cuando se busca por `programaSlug`, recupera el `recurso_conocimiento` vinculado o cae al recurso con el mismo slug.

```mermaid
flowchart TD
Inicio["Entrada por slug o documentId"] --> BuscarRecurso["Buscar recurso o programa"]
BuscarRecurso --> TieneRecurso{"¿Recurso encontrado?"}
TieneRecurso --> |No| RetornarNull["Retornar null"]
TieneRecurso --> |Sí| CargarVersiones["Cargar versiones y activos"]
CargarVersiones --> SeleccionarVigente["Seleccionar versión vigente"]
SeleccionarVigente --> CargarOfertas["Cargar ofertas comerciales"]
CargarOfertas --> CargarEdiciones["Cargar ediciones por recurso o programa"]
CargarEdiciones --> CargarPrograma["Cargar programa vinculado"]
CargarPrograma --> Paquete["Devolver paquete cargado"]
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)

**Fuentes de sección**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)

## Análisis de dependencias

```mermaid
graph LR
ProgramaSchema["programa/schema.json"]
ProgramaLifecycle["programa/lifecycles.ts"]
ProgramaController["programa/controllers/programa.ts"]
ProgramaService["programa/services/programa.ts"]
ProgramaRoutes["programa/routes/programa.ts"]
PublicSlug["public/programas/[slug].ts"]
PublicList["public/programas.ts"]
Aula["aula/[programa]/[leccion].astro"]
CatalogLoader["kh-catalog-loader.ts"]
ResourceLoader["kh-resource-loader.ts"]
ModuloSchema["modulo/schema.json"]
LeccionSchema["leccion/schema.json"]
ProgramaSchema --> ProgramaController
ProgramaSchema --> ProgramaService
ProgramaSchema --> ProgramaRoutes
ProgramaLifecycle --> ProgramaController
ProgramaController --> ProgramaRoutes
ProgramaService --> ProgramaController
PublicSlug --> ProgramaSchema
PublicList --> ProgramaSchema
Aula --> ProgramaSchema
CatalogLoader --> ProgramaSchema
ResourceLoader --> ProgramaSchema
ProgramaSchema --> ModuloSchema
ProgramaSchema --> LeccionSchema
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)
- [programa.ts (controlador):1-4](file://strapi/src/api/programa/controllers/programa.ts#L1-L4)
- [programa.ts (servicio):1-4](file://strapi/src/api/programa/services/programa.ts#L1-L4)
- [programa.ts (rutas):1-4](file://strapi/src/api/programa/routes/programa.ts#L1-L4)
- [programas/[slug].ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)
- [programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)
- [aula/[programa]/[leccion].astro:1-150](file://src/pages/aula/[programa]/[leccion].astro#L1-L150)
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [modulo/schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [leccion/schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

## Consideraciones de rendimiento

- El endpoint público usa Redis con claves específicas por slug y combinación de filtros.
- El TTL del endpoint singular es corto; el listado también usa caché con TTL.
- Las consultas Strapi limitan paginación a un registro para búsquedas por slug.
- El listado público limita a 100 registros y las marcas a 50.
- El catálogo carga grandes conjuntos con pageSize 250 y agrupa resultados en memoria.
- El aula hace múltiples consultas Strapi, pero filtra por `documentId` del programa para evitar lecturas globales innecesarias.

Optimizaciones recomendadas:

- Evitar slugs largos o cambiantes.
- Mantener `orden` consistente en módulos y lecciones.
- Publicar programas antes de exponer enlaces.
- Usar `populate` selectivo en integraciones nuevas.
- Revalidar caché tras cambios editoriales importantes.

[No se añaden fuentes porque esta sección resume comportamientos ya referenciados en otras secciones.]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| `404 Program no encontrado` | Slug inválido o programa no publicado. | Verificar `slug` canónico y estado `published`. |
| Página del aula redirige a `/explorar` | No se encontró programa ni lección. | Confirmar que ambos están publicados y bien enlazados. |
| Aulas muestran acceso requerido | Falta matrícula, preview gratuito u operador. | Verificar matrícula activa, `es_preview_gratis` o sesión de operador. |
| Listado vacío en `/api/public/programas` | Filtros estrictos o programa no publicado. | Revisar filtros y estado editorial. |
| Orden incorrecto en módulos o lecciones | `orden` faltante o inconsistente. | Asignar enteros crecientes. |
| Ediciones visibles pero cerradas | Filtro de estado no aplicado. | Confirmar que solo `abierta` o `en_curso` pasan al payload. |
| Cambio de slug rompe enlace | Slug canónico cambiado sin redirección. | Aplicar política de compatibilidad de URLs. |

**Fuentes de sección**
- [programas/[slug].ts:25-67](file://src/pages/api/public/programas/[slug].ts#L25-L67)
- [programas/[slug].ts:96-112](file://src/pages/api/public/programas/[slug].ts#L96-L112)
- [aula/[programa]/[leccion].astro:134-141](file://src/pages/aula/[programa]/[leccion].astro#L134-L141)

## Conclusión

`programa` es la unidad curricular pública central. Su `slug` canónico, su estado editorial y su relación con `modulo`, `leccion`, `edicion-cohorte`, `matricula` y `recurso-conocimiento` definen cómo el catálogo, la ficha adaptativa y el aula consumen el contenido. Los endpoints operativos de Strapi son genéricos; la semántica pública reside en los archivos del BFF Astro, que aplican caché, proyección y reglas de acceso. Mantener slubs estables, órdenes consistentes y publicación mínima garantiza estabilidad en producción.

[No se añaden fuentes porque esta sección resume sin analizar archivos específicos.]

## Apéndices

### Resumen de flujo de creación, actualización y consulta

```mermaid
flowchart TD
Crear["Crear programa en Strapi"] --> Validar["Validar schema"]
Validar --> Publicar["Publicar programa"]
Publicar --> Indexar["Invalidar caché por lifecycle"]
Indexar --> Consumir["Consumir por BFF Astro"]
Consumir --> Proyectar["Proyectar payload público"]
Proyectar --> Cachear["Guardar en Redis"]
Cachear --> Servir["Servir a cliente"]
```

**Fuentes del diagrama**
- [lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)
- [programas/[slug].ts:35-135](file://src/pages/api/public/programas/[slug].ts#L35-L135)