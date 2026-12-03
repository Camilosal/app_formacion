# Marca de origen

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [lifecycles.ts](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts)
- [marca-origen.ts](file://strapi/src/api/marca-origen/controllers/marca-origen.ts)
- [marca-origen-service.ts](file://strapi/src/api/marca-origen/services/marca-origen.ts)
- [marca-origen-routes.ts](file://strapi/src/api/marca-origen/routes/marca-origen.ts)
- [perfil-productor-schema.json](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json)
- [registro-editorial-schema.json](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)
- [kh-lifecycles.ts](file://strapi/src/utils/kh-lifecycles.ts)
- [seed-marcas.mjs](file://strapi/scripts/seed-marcas.mjs)
- [kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
- [tema-marca.ts](file://src/lib/tema-marca.ts)
- [pagina-marcas-astro.ts](file://src/pages/marca/[marca].astro)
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

`marca-origen` es un content-type de Strapi que representa el **origen editorial** de los recursos formativos del sistema. En términos de dominio, una marca de origen puede ser:

- Una institución o marca propia del Hub.
- Un aliado externo curado o verificado autónomamente.
- Un equipo productor asociado a uno o varios programas y recursos.

El modelo expone identidad pública (`nombre`, `slug`, `dominio_publico`, `descripcion`, `logo`, `tema_json`), estado editorial (`activa`, `estado_curaduria`, `nivel_confianza`), clasificación (`tipo_marca`) y relaciones con productores, programas y recursos de conocimiento.

La documentación siguiente explica el esquema, las relaciones, los hooks de ciclo de vida, las reglas de integridad, los ejemplos de payload y los problemas operativos más comunes.

## Estructura del proyecto

El content-type vive dentro del plano Strapi, mientras que su consumo público ocurre en el BFF Astro. La separación entre entornos es intencional:

- **Strapi**: define el modelo, las relaciones y los hooks de caché.
- **BFF Astro**: filtra marcas activas, resuelve temas, carga programas y recursos, y aplica políticas de visibilidad para aliados.

```mermaid
graph TB
subgraph "Plano Strapi"
schema["Content type<br/>marca-origen"]
lifecycle["Hooks<br/>afterCreate / afterUpdate / afterDelete"]
controller["Controlador<br/>coreController"]
service["Servicio<br/>coreService"]
routes["Rutas<br/>coreRouter"]
end
subgraph "Plano BFF Astro"
page["Página pública<br/>/marca/[marca]"]
aliados["Lógica de aliados<br/>kh-aliados-core"]
tema["Tema de marca<br/>tema-marca"]
end
schema --> controller
schema --> service
schema --> routes
lifecycle --> controller
controller --> page
page --> aliados
page --> tema
```

**Fuentes del diagrama**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [lifecycles.ts:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)
- [marca-origen.ts:1-4](file://strapi/src/api/marca-origen/controllers/marca-origen.ts#L1-L4)
- [marca-origen-service.ts:1-4](file://strapi/src/api/marca-origen/services/marca-origen.ts#L1-L4)
- [marca-origen-routes.ts:1-4](file://strapi/src/api/marca-origen/routes/marca-origen.ts#L1-L4)
- [pagina-marcas-astro.ts:1-170](file://src/pages/marca/[marca].astro#L1-L170)
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)
- [tema-marca.ts:1-65](file://src/lib/tema-marca.ts#L1-L65)

**Fuentes de sección**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [pagina-marcas-astro.ts:1-170](file://src/pages/marca/[marca].astro#L1-L170)

## Componentes principales

| Elemento | Responsabilidad | Observación crítica |
|---|---|---|
| `schema.json` | Define atributos, tipos, estados, enumeraciones y relaciones | Usa `draftAndPublish: true`, lo que activa `documentId` y `status` |
| `lifecycles.ts` | Invalida caché tras creación, actualización y eliminación | No implementa protección contra eliminación con dependencias ni propagación a versiones |
| `controllers/marca-origen.ts` | Delegado al controlador core de Strapi | Sin validación adicional visible |
| `services/marca-origen.ts` | Delegado al servicio core de Strapi | Sin lógica de negocio visible |
| `routes/marca-origen.ts` | Delegado al router core de Strapi | Las rutas REST se exponen según permisos de Strapi |
| `kh-aliados-core.mjs` | Normaliza, valida y decide visibilidad de marcas y productores | Aplica `isPartnerBrandPublic`, `validatePartnerBrandInput` y `normalizePartnerBrand` |
| `tema-marca.ts` | Resuelve paleta visual por slug y `tema_json` | El tema afecta la presentación pública |
| `pagina-marcas-astro.ts` | Consulta marcas publicadas, filtra aliados y renderiza catálogo | Filtra por `slug`, `status: published` y `estado_curaduria === 'activo'` |

**Fuentes de sección**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [lifecycles.ts:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)
- [tema-marca.ts:1-65](file://src/lib/tema-marca.ts#L1-L65)
- [pagina-marcas-astro.ts:1-170](file://src/pages/marca/[marca].astro#L1-L170)

## Vista general de la arquitectura

La marca de origen actúa como eje editorial. Los consumidores no deben asumir que toda marca publicada es visible; la página pública aplica filtros adicionales sobre `activa` y `estado_curaduria`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente o navegador"
participant Astro as "Página /marca/[marca]"
participant Strapi as "API Strapi"
participant Aliados as "kh-aliados-core"
participant Tema as "tema-marca"
Cliente->>Astro : Solicitud GET /marca/{slug}
Astro->>Strapi : Obtener marca publicada por slug
Strapi-->>Astro : Documento marca-origen
Astro->>Aliados : isPartnerBrandPublic(marca)
Aliados-->>Astro : Visible si activa y curada
Astro->>Strapi : Obtener programas y recursos
Strapi-->>Astro : Catálogo vinculado
Astro->>Tema : resolveBrandTheme(slug, tema_json)
Tema-->>Astro : Paleta visual
Astro-->>Cliente : Página pública o redirección
```

**Fuentes del diagrama**
- [pagina-marcas-astro.ts:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [tema-marca.ts:43-52](file://src/lib/tema-marca.ts#L43-L52)

## Análisis detallado por componente

### Modelo de datos de marca de origen

El content-type es una colección con publicación diferida. Sus atributos clave son:

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `nombre` | string | Sí | Identificador legible requerido |
| `slug` | uid | Sí | Derivado de `nombre`; único por documento |
| `dominio_publico` | string | No | Sitio externo opcional |
| `descripcion` | text | No | Descripción editorial |
| `logo` | media | No | Imagen única permitida |
| `tema_json` | json | No | Paleta personalizada por marca |
| `webhook_url` | string | No | Punto de integración externo |
| `activa` | boolean | No | Valor predeterminado `true` |
| `tipo_marca` | enumeration | No | Valores: `hub`, `aliado` |
| `reservas_aliado_id` | string | No | Identificador externo del aliado |
| `estado_curaduria` | enumeration | No | Valores: `pendiente`, `activo`, `suspendido` |
| `nivel_confianza` | enumeration | No | Valores: `curado`, `verificado_autonomo` |
| `productores` | relación oneToMany | No | Referencia a `perfil-productor` |
| `programas` | relación oneToMany | No | Referencia a `programa` |
| `recursos_conocimiento` | relación oneToMany | No | Referencia a `recurso-conocimiento` |

```mermaid
erDiagram
MARCA_ORIGEN {
string nombre
string slug
string dominio_publico
text descripcion
json tema_json
string webhook_url
boolean activa
enum tipo_marca
string reservas_aliado_id
enum estado_curaduria
enum nivel_confianza
}
PERFIL_PRODUCTOR {
string codigo
string nombre_publico
string slug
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
string titulo
string slug
string marca_slug
}
REGISTRO_EDITORIAL {
string event_key
string recurso_slug
string recurso_titulo
string marca_slug
enum accion
string actor_username
string actor_role
datetime ocurrido_at
}
MARCA_ORIGEN ||--o{ PERFIL_PRODUCTOR : "tiene"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publica"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "genera"
```

**Fuentes del diagrama**
- [schema.json:13-81](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L13-L81)
- [perfil-productor-schema.json:13-71](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L13-L71)
- [registro-editorial-schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)

**Fuentes de sección**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)

### Relaciones editoriales

La marca de origen tiene tres relaciones directas definidas en el esquema:

1. **Productores**: muchos perfiles de productor pertenecen a una marca mediante `mappedBy: "marca"`.
2. **Programas**: muchos programas pertenecen a una marca mediante `mappedBy: "marca"`.
3. **Recursos de conocimiento**: muchos recursos pertenecen a una marca mediante `mappedBy: "marca"`.

Además, el registro editorial almacena `marca_slug` como campo textual, lo que permite trazabilidad sin depender exclusivamente de la relación directa.

```mermaid
classDiagram
class MarcaOrigen {
+string nombre
+string slug
+boolean activa
+enum tipo_marca
+enum estado_curaduria
+enum nivel_confianza
}
class PerfilProductor {
+string codigo
+string nombre_publico
+string slug
+enum tipo_productor
+enum estado
}
class Programa {
+string titulo
+string slug
}
class RecursoConocimiento {
+string titulo
+string slug
}
class RegistroEditorial {
+string event_key
+string recurso_slug
+string marca_slug
+enum accion
+datetime ocurrido_at
}
MarcaOrigen "1" --> "many" PerfilProductor : "productores"
MarcaOrigen "1" --> "many" Programa : "programas"
MarcaOrigen "1" --> "many" RecursoConocimiento : "recursos_conocimiento"
RecursoConocimiento "1" --> "many" RegistroEditorial : "registros_editoriales"
```

**Fuentes del diagrama**
- [schema.json:63-80](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L63-L80)
- [perfil-productor-schema.json:28-33](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L28-L33)
- [registro-editorial-schema.json:19-34](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L19-L34)

**Fuentes de sección**
- [schema.json:63-80](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L63-L80)
- [perfil-productor-schema.json:1-73](file://strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json#L1-L73)
- [registro-editorial-schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

### Ciclo de vida y hooks actuales

Los hooks implementados son mínimos y están orientados a invalidación de caché:

- `afterCreate`: notifica invalidación de caché para `marca-origen`.
- `afterUpdate`: notifica invalidación de caché para `marca-origen`.
- `afterDelete`: notifica invalidación de caché para `marca-origen`.

Esto significa que cualquier operación de escritura invalida la caché asociada a marcas, pero **no protege eliminaciones con dependencias**, **no propaga cambios a versiones**, **no actualiza trazas editoriales** y **no valida relaciones antes de eliminar**.

```mermaid
flowchart TD
Inicio(["Operación sobre marca-origen"]) --> Operacion{"Tipo de operación"}
Operacion --> |Crear| AfterCreate["afterCreate"]
Operacion --> |Actualizar| AfterUpdate["afterUpdate"]
Operacion --> |Eliminar| AfterDelete["afterDelete"]
AfterCreate --> Cachet["Invalidar caché marca-origen"]
AfterUpdate --> Cachet
AfterDelete --> Cachet
Cachet --> Fin(["Fin del hook"])
```

**Fuentes del diagrama**
- [lifecycles.ts:3-7](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L3-L7)

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)

### Políticas de visibilidad y normalización

La capa BFF aplica políticas más estrictas que el simple hecho de publicar un documento:

- La página pública solicita `status: published`.
- Se filtra por `slug`.
- Se aplica `isPartnerBrandPublic`, que requiere `activa !== false` y `estado_curaduria === 'activo'`.
- Para aliados, `resolveAllyGovernanceAccess` excluye marcas suspendidas y asigna roles editoriales según `nivel_confianza`.

```mermaid
flowchart TD
Entrada(["Marca recibida"]) --> Activa{"activa === false?"}
Activa --> |Sí| Oculta["No visible públicamente"]
Activa --> |No| Curaduria{"estado_curaduria === activo?"}
Curaduria --> |No| Oculta
Curaduria --> |Sí| Visible["Visible en página pública"]
Visible --> Tipo{"tipo_marca === aliado?"}
Tipo --> |Sí| Aliado["Aplica política de aliado"]
Tipo --> |No| Hub["Marca propia del Hub"]
```

**Fuentes del diagrama**
- [pagina-marcas-astro.ts:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [kh-aliados-core.mjs:185-227](file://src/lib/kh-aliados-core.mjs#L185-L227)

**Fuentes de sección**
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)
- [pagina-marcas-astro.ts:1-170](file://src/pages/marca/[marca].astro#L1-L170)

### Ejemplos de payload JSON

A continuación se muestran estructuras representativas. No se reproduce contenido sensible; solo se indica la forma esperada.

#### Creación de marca propia

```json
{
  "data": {
    "nombre": "Iwagé Granja",
    "slug": "iwage_granja",
    "dominio_publico": "https://granja.iwage.co",
    "descripcion": "Talleres presenciales, visitas técnicas y formación práctica.",
    "tema_json": {
      "primary": "#2d5a27",
      "accent": "#d97706",
      "surface": "#f6f8f4",
      "badgeText": "#1e3f1a"
    },
    "activa": true,
    "tipo_marca": "hub",
    "estado_curaduria": "activo",
    "nivel_confianza": "curado"
  }
}
```

#### Actualización de marca aliada

```json
{
  "data": {
    "nombre": "Espacios Plus",
    "slug": "espacios_plus",
    "dominio_publico": "https://espaciosplus.com",
    "activa": true,
    "tipo_marca": "aliado",
    "reservas_aliado_id": "ALIADO-123",
    "estado_curaduria": "activo",
    "nivel_confianza": "verificado_autonomo"
  }
}
```

#### Vinculación de productor a marca

```json
{
  "data": {
    "codigo": "PROD-001",
    "nombre_publico": "María Campo",
    "slug": "maria-campo",
    "tipo_productor": "experto",
    "estado": "activo",
    "marca": {
      "connect": ["DOCUMENT_ID_DE_MARCA"]
    }
  }
}
```

#### Propagación a versión y registro editorial

```json
{
  "data": {
    "event_key": "cambio_version_001",
    "recurso_slug": "curso-cafe-extraccion",
    "recurso_titulo": "Guía Práctica de Métodos de Extracción",
    "marca_slug": "iwage_cafe",
    "accion": "cambio_version",
    "actor_username": "editor-formacion",
    "actor_role": "director_marca",
    "estado_editorial_anterior": "aprobacion_pedagogica",
    "estado_editorial_nuevo": "publicacion",
    "madurez_anterior": "intermedio",
    "madurez_nueva": "avanzado",
    "ocurrido_at": "2026-01-15T10:00:00Z"
  }
}
```

**Fuentes de sección**
- [seed-marcas.mjs:16-89](file://strapi/scripts/seed-marcas.mjs#L16-L89)
- [registro-editorial-schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)

### Reglas de integridad referencial

Las reglas observables en el código son:

| Regla | Estado actual | Riesgo |
|---|---|---|
| `slug` único por documento | Aplicado por `uid` | Colisiones locales se previenen, pero no hay validación cruzada con `marca_slug` del registro editorial |
| `nombre` obligatorio | Aplicado por `required` | No impide nombres duplicados semánticamente |
| `activa` predeterminada | `true` | Una marca inactiva sigue existiendo y puede mantener relaciones huérfanas |
| `estado_curaduria` restringido | Enumeración local | No bloquea eliminación cuando existen productores, programas o recursos vinculados |
| Relación con `perfil-productor` | `oneToMany` desde marca | No hay `beforeDelete` que verifique dependencias |
| Relación con `programa` | `oneToMany` desde marca | No hay cascada ni bloqueo explícito |
| Relación con `recurso-conocimiento` | `oneToMany` desde marca | No hay propagación automática a versiones |
| Trazabilidad editorial | Campo `marca_slug` | Es redundante respecto a la relación real; puede desincronizarse |

**Fuentes de sección**
- [schema.json:13-81](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L13-L81)
- [registro-editorial-schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)

### Problemas comunes

#### Marca eliminada con recursos activos

**Síntoma:**  
Un recurso ya publicado muestra un origen editorial inconsistente o vacío.

**Causa probable:**  
El hook `afterDelete` solo invalida caché. No existe una comprobación previa que impida eliminar una marca con productores, programas o recursos vinculados.

**Recomendación operativa:**  
Antes de eliminar, verificar:

1. Productores vinculados.
2. Programas publicados.
3. Recursos de conocimiento vinculados.
4. Registros editoriales con `marca_slug` igual al slug de la marca.
5. Versiones de recurso que dependan del recurso padre.

#### Slugs colisionados

**Síntoma:**  
Error de unicidad al crear o actualizar una marca.

**Causa probable:**  
`slug` es `uid` y está vinculado a `nombre`, pero la generación manual o la siembra pueden producir valores repetidos.

**Recomendación operativa:**  
- Validar unicidad antes de escribir.
- Usar `seed-marcas.mjs` como referencia idempotente.
- Evitar slugs personalizados sin sanitización.

#### Inconsistencia entre marca y registro editorial

**Síntoma:**  
Un registro editorial apunta a un `marca_slug` que ya no corresponde a la marca activa o ha cambiado.

**Causa probable:**  
`marca_slug` es un campo de texto en el registro editorial, no una relación fuerte. Cambios manuales o migraciones parciales pueden dejar rastros obsoletos.

**Recomendación operativa:**  
- Tratar `marca_slug` como dato histórico.
- Preferir la relación real entre recurso y marca.
- Registrar `cambio_maduria_marca` o `cambio_curaduria_marca` cuando cambie la marca editorial de un recurso.

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)
- [schema.json:13-81](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L13-L81)
- [registro-editorial-schema.json:13-101](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L13-L101)
- [seed-marcas.mjs:109-131](file://strapi/scripts/seed-marcas.mjs#L109-L131)

## Análisis de dependencias

Las dependencias más relevantes son:

- El content-type depende de Strapi Core.
- La página pública depende de `kh-aliados-core` y `tema-marca`.
- Los scripts de siembra dependen de la API REST de Strapi.
- El registro editorial depende textualmente de `marca_slug`, lo que introduce un acoplamiento débil pero observable.

```mermaid
graph LR
Schema["schema.json"]
Lifecycle["lifecycles.ts"]
Controller["controller marca-origen"]
Service["service marca-origen"]
Routes["routes marca-origen"]
Page["pagina marca astro"]
Aliados["kh-aliados-core"]
Tema["tema-marca"]
Seed["seed-marcas"]
Registro["registro-editorial"]
Schema --> Controller
Schema --> Service
Schema --> Routes
Lifecycle --> Controller
Controller --> Page
Page --> Aliados
Page --> Tema
Seed --> Schema
Registro --> Schema
```

**Fuentes del diagrama**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [lifecycles.ts:1-8](file://strapi/src/api/marca-origen/content-types/marca-origen/lifecycles.ts#L1-L8)
- [marca-origen.ts:1-4](file://strapi/src/api/marca-origen/controllers/marca-origen.ts#L1-L4)
- [marca-origen-service.ts:1-4](file://strapi/src/api/marca-origen/services/marca-origen.ts#L1-L4)
- [marca-origen-routes.ts:1-4](file://strapi/src/api/marca-origen/routes/marca-origen.ts#L1-L4)
- [pagina-marcas-astro.ts:1-170](file://src/pages/marca/[marca].astro#L1-L170)
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)
- [tema-marca.ts:1-65](file://src/lib/tema-marca.ts#L1-L65)
- [seed-marcas.mjs:1-138](file://strapi/scripts/seed-marcas.mjs#L1-L138)
- [registro-editorial-schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

**Fuentes de sección**
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)

## Consideraciones de rendimiento

- La página pública hace dos llamadas paralelas: una a `programas` y otra al catálogo público. Esto reduce latencia percibida.
- La consulta de marca usa `pagination[pageSize]: 1`, lo cual es eficiente para búsquedas por slug.
- La invalidación de caché se ejecuta en cada operación de escritura, lo que garantiza coherencia rápida pero incrementa tráfico interno.
- El filtro por `estado_curaduria` y `activa` debe aplicarse tanto en consultas internas como en exportaciones, para evitar cargar marcas suspendidas.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

| Problema | Causa probable | Acción recomendada |
|---|---|---|
| Marca no aparece en `/marca/[slug]` | `activa === false` o `estado_curaduria !== 'activo'` | Revisar ambos campos y publicar el documento |
| Error de slug duplicado | `slug` no único | Buscar documento existente y reutilizarlo o cambiar el slug |
| Productor desaparece al eliminar marca | Eliminación sin validación de dependencias | Desvincular productores antes de eliminar |
| Recurso muestra marca antigua | `marca_slug` del registro editorial no actualizado | Registrar transición editorial y corregir metadatos históricos |
| Aliado no obtiene rol esperado | `nivel_confianza` o `estado_curaduria` incorrectos | Verificar `verificado_autonomo` y `activo` |
| Tema visual incorrecto | `tema_json` ausente o slug desconocido | Usar `tema-marca.ts` como mapa de temas |

**Fuentes de sección**
- [pagina-marcas-astro.ts:14-48](file://src/pages/marca/[marca].astro#L14-L48)
- [kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [kh-aliados-core.mjs:185-227](file://src/lib/kh-aliados-core.mjs#L185-L227)
- [tema-marca.ts:31-52](file://src/lib/tema-marca.ts#L31-L52)
- [registro-editorial-schema.json:32-34](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L32-L34)

## Conclusión

`marca-origen` es el eje editorial del sistema, pero su implementación actual es conservadora: expone identidad, estado y relaciones, y invalida caché en cada operación. Lo que aún falta para un ciclo de vida robusto incluye:

- Protección explícita contra eliminación cuando existen productores, programas o recursos vinculados.
- Propagación controlada a versiones y relaciones semánticas.
- Actualización consistente de trazas editoriales cuando cambia la marca editorial de un recurso.
- Validación cruzada entre `slug` de marca y `marca_slug` histórico.
- Políticas claras de actualización que respeten `activa`, `estado_curaduria` y `nivel_confianza`.

Mientras tanto, las operaciones deben tratarse como cambios editoriales sensibles y acompañarse de registros, auditorías y verificaciones previas antes de eliminar o reescribir marcas con dependencias.

[Esta sección resume hallazgos sin analizar archivos específicos.]