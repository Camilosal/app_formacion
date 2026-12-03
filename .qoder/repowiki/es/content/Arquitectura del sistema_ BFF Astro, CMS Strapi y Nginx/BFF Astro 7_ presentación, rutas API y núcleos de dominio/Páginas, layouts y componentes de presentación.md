# Páginas, layouts y componentes de presentación

<cite>
**Archivos referenciados en este documento**
- [astro.config.mjs](file://astro.config.mjs)
- [package.json](file://package.json)
- [PortalLayout.astro](file://src/components/PortalLayout.astro)
- [FieldLabel.astro](file://src/components/FieldLabel.astro)
- [HelpSectionCard.astro](file://src/components/HelpSectionCard.astro)
- [OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [global.css](file://src/styles/global.css)
- [index.astro](file://src/pages/index.astro)
- [explorar.astro](file://src/pages/explorar.astro)
- [mis-cursos.astro](file://src/pages/mis-cursos.astro)
- [comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [go/[slug].astro](file://src/pages/go/[slug].astro)
- [p/[slug].astro](file://src/pages/p/[slug].astro)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe cómo el BFF Astro 7 renderiza las páginas públicas, operativas y de aula del portal de formación. El sistema se ejecuta como dos despliegues separados: un servidor Astro con adaptador `@astrojs/node` que sirve `formacion.iwage.co`, y un Strapi 5 sobre PostgreSQL detrás de nginx. No deben tratarse como una única aplicación.

Las páginas `.astro` son puntos de entrada SSR. Cada página importa `PortalLayout.astro` para compartir encabezado, navegación, pie de página, variables de marca y comportamiento operativo. Las rutas públicas consumen núcleos de dominio desde `src/lib/*.mjs` y `src/lib/*.ts`, mientras que las rutas operativas también validan sesiones administrativas y muestran `OperacionSidebar.astro`.

El objetivo es explicar:

- Cómo `PortalLayout.astro` define el contenedor compartido.
- Cómo `FieldLabel.astro`, `HelpSectionCard.astro` y `OperacionSidebar.astro` reutilizan estilos y accesibilidad.
- La convención canónica de rutas `.astro`.
- Cómo las páginas consumen APIs internas y núcleos de dominio.
- Cómo interactúan Tailwind CSS y `global.css`.
- Patrones reales de importación desde `.astro`.
- Problemas comunes al mezclar layouts públicos con operativos.

## Estructura del proyecto

El proyecto organiza la presentación en tres capas claras:

| Capa | Ubicación | Responsabilidad |
| --- | --- | --- |
| Páginas | `src/pages/*` | Rutas públicas, de aula, autenticación, aprendizaje y operación. |
| Componentes | `src/components/*` | Layouts compartidos y tarjetas reutilizables. |
| Núcleos y utilidades | `src/lib/*` | Carga de catálogo, sesión, Strapi, dominios y temas. |
| Estilos | `src/styles/global.css` | Tailwind, rich content, ayuda contextual y barra lateral operativa. |
| Configuración | `astro.config.mjs`, `package.json` | Adaptador Node, React, Tailwind y entorno de ejecución. |

```mermaid
graph TB
Pagina["Página .astro"] --> Layout["PortalLayout.astro"]
Layout --> Sidebar["OperacionSidebar.astro"]
Layout --> GlobalCSS["global.css"]
Pagina --> Loader["Núcleo de carga<br/>kh-catalog-loader.ts"]
Pagina --> Core["Núcleo de dominio<br/>*.mjs"]
Pagina --> Strapi["strapi.ts"]
Strapi --> API["API interna /api/*"]
API --> Dominio["Núcleo de dominio"]
```

**Fuentes del diagrama**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [PortalLayout.astro:1-39](file://src/components/PortalLayout.astro#L1-L39)
- [index.astro:1-31](file://src/pages/index.astro#L1-L31)

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

## Componentes principales

### PortalLayout.astro

`PortalLayout.astro` es el contenedor principal del portal. Importa los estilos globales, las utilidades de sesión administrativa y de portal, el tema de marca y `OperacionSidebar.astro`.

Sus responsabilidades incluyen:

- Leer `Astro.props` para título, descripción, tema, nombre de marca, navegación activa y carga opcional de KaTeX.
- Determinar si el usuario es operador mediante `validateAdminSession`.
- Determinar la sesión de estudiante mediante `getPortalSession`.
- Calcular la URL de “Mi Biblioteca” según exista sesión de estudiante.
- Ocultar indexado en staging cuando corresponda.
- Mostrar o ocultar la navegación operativa.
- Renderizar encabezado, navegación, cuerpo, pie de página y script de tooltips inline.

La decisión entre modo público y modo operativo depende de `activeNav` y de la ruta actual. Cuando `activeNav === 'operacion'` y la ruta no es `/operacion/login`, se muestra `OperacionSidebar.astro`.

```mermaid
flowchart TD
Inicio["Entrada a PortalLayout"] --> Props["Leer props<br/>title, theme, activeNav"]
Props --> Sesiones["Validar sesión<br/>administrativa y de portal"]
Sesiones --> Ruta["Evaluar currentPath"]
Ruta --> Operador{"¿Es operador<br/>o activeNav es operacion?"}
Operador --> |Sí| Sidebar["Mostrar OperacionSidebar"]
Operador --> |No| Publico["Renderizar cuerpo sin sidebar"]
Sidebar --> Cuerpo["Renderizar slot"]
Publico --> Cuerpo
Cuerpo --> Pie["Renderizar pie de página"]
```

**Fuentes del diagrama**
- [PortalLayout.astro:1-39](file://src/components/PortalLayout.astro#L1-L39)
- [PortalLayout.astro:26-39](file://src/components/PortalLayout.astro#L26-L39)
- [PortalLayout.astro:130-145](file://src/components/PortalLayout.astro#L130-L145)

**Fuentes de sección**
- [PortalLayout.astro:1-309](file://src/components/PortalLayout.astro#L1-L309)

### FieldLabel.astro

`FieldLabel.astro` genera etiquetas de formulario operativas con soporte de ayuda contextual. Recibe `forId`, `helpKey`, `label`, `required` y `className`.

Su lógica principal es:

1. Buscar la entrada de ayuda en `FIELD_HELP[helpKey]`.
2. Usar `label` cuando existe; de lo contrario, usar `entry.title`; de lo contrario, usar `helpKey`.
3. Obtener atributos de accesibilidad mediante `helpAttrs(helpKey)`.
4. Renderizar un `<label>` con asterisco opcional.
5. Renderizar un botón de ayuda con clase `help-badge` y atributos `data-help-*`.

Esto permite que el tooltip global de `PortalLayout.astro` muestre títulos, descripciones y ejemplos sin duplicar lógica en cada formulario.

**Fuentes de sección**
- [FieldLabel.astro:1-33](file://src/components/FieldLabel.astro#L1-L33)

### HelpSectionCard.astro

`HelpSectionCard.astro` renderiza bloques de ayuda contextual por sección operativa. Recibe `sectionKey` y `defaultOpen`.

Sus responsabilidades incluyen:

- Leer `SECTION_HELP[sectionKey]`.
- Renderizar un `<details>` con resumen visual.
- Mostrar pasos de uso.
- Mostrar variables clave como chips interactivos.
- Mostrar recomendaciones cuando existen.

Los chips usan `data-help-title` y `data-help-text`, lo que conecta directamente con el tooltip global definido en `PortalLayout.astro`.

**Fuentes de sección**
- [HelpSectionCard.astro:1-80](file://src/components/HelpSectionCard.astro#L1-L80)

### OperacionSidebar.astro

`OperacionSidebar.astro` es la navegación operativa por flujo y rol. Recibe `currentPath`, `currentSearch` y `activeCursoSlug`.

Define bloques de navegación agrupados por roles:

- Resumen y control.
- Creación y estructura.
- Edición pedagógica.
- Divulgación y cupos.
- Seguimiento y campo.
- Certificación y cierre.

Cada elemento puede ser enlace, acción externa o botón de sincronización. Los elementos con `helpKey` reciben atributos de ayuda contextual.

El script inline maneja:

- Colapso persistente en `localStorage`.
- Menú móvil con overlay.
- Sincronización con `/api/operacion/sync-reservas`.
- Cierre de sesión operativa mediante `/api/operacion/logout`.

```mermaid
sequenceDiagram
participant Usuario as "Usuario operativo"
participant Sidebar as "OperacionSidebar.astro"
participant API as "/api/operacion/sync-reservas"
participant Logout as "/api/operacion/logout"
Usuario->>Sidebar : Hacer clic en Sync → Reservas
Sidebar->>API : POST sync-reservas
API-->>Sidebar : Respuesta JSON
Sidebar->>Sidebar : Mostrar OK, omitidos y errores
Usuario->>Sidebar : Hacer clic en Cerrar sesión operativa
Sidebar->>Logout : POST logout
Logout-->>Sidebar : Redirigir a /operacion/login
```

**Fuentes del diagrama**
- [OperacionSidebar.astro:356-429](file://src/components/OperacionSidebar.astro#L356-L429)

**Fuentes de sección**
- [OperacionSidebar.astro:1-430](file://src/components/OperacionSidebar.astro#L1-L430)

## Vista general de la arquitectura

Las páginas públicas y operativas comparten `PortalLayout.astro`, pero difieren en seguridad, navegación y datos.

```mermaid
graph TB
subgraph "Páginas públicas"
Index["index.astro"]
Explorar["explorar.astro"]
Comunidad["comunidad/index.astro"]
Portafolio["portafolio/index.astro"]
Verificar["verificar/[codigo].astro"]
Go["go/[slug].astro"]
Recurso["p/[slug].astro"]
end
subgraph "Layout y componentes"
Layout["PortalLayout.astro"]
Label["FieldLabel.astro"]
Ayuda["HelpSectionCard.astro"]
Sidebar["OperacionSidebar.astro"]
end
subgraph "Núcleos y APIs"
CatalogLoader["kh-catalog-loader.ts"]
CatalogCore["kh-catalog-core.mjs"]
PortfolioCore["kh-portfolio-core.mjs"]
OpenBadges["kh-openbadges-core.mjs"]
Strapi["strapi.ts"]
API["/api/*"]
end
Index --> Layout
Explorar --> Layout
Comunidad --> Layout
Portafolio --> Layout
Verificar --> Layout
Recurso --> Layout
Go --> CatalogLoader
Explorar --> CatalogLoader
Explorar --> CatalogCore
Comunidad --> Strapi
Portafolio --> Strapi
Verificar --> OpenBadges
Recurso --> CatalogLoader
Recurso --> Strapi
Layout --> Sidebar
Label --> Strapi
Ayuda --> Strapi
```

**Fuentes del diagrama**
- [index.astro:1-31](file://src/pages/index.astro#L1-L31)
- [explorar.astro:1-41](file://src/pages/explorar.astro#L1-L41)
- [comunidad/index.astro:1-34](file://src/pages/comunidad/index.astro#L1-L34)
- [portafolio/index.astro:1-23](file://src/pages/portafolio/index.astro#L1-L23)
- [verificar/[codigo].astro:1-24](file://src/pages/verificar/[codigo].astro#L1-L24)
- [go/[slug].astro:1-33](file://src/pages/go/[slug].astro#L1-L33)
- [p/[slug].astro:1-21](file://src/pages/p/[slug].astro#L1-L21)

## Análisis detallado por componente

### Convención canónica de rutas `.astro`

El proyecto sigue una convención clara basada en la carpeta bajo `src/pages`:

| Ruta | Propósito | Comportamiento destacado |
| --- | --- | --- |
| `index.astro` | Página principal del marketplace. | Carga catálogo público y muestra categorías destacadas. |
| `explorar.astro` | Catálogo filtrable. | Usa `filterPublicResources` y facets. |
| `mis-cursos.astro` | Redirección histórica. | Redirige a `/mi-aprendizaje` con código `302`. |
| `comunidad/index.astro` | Aportes curados y mediación. | Consulta Strapi y gestiona consentimiento. |
| `portafolio/index.astro` | Portafolio abierto. | Filtra entregas aprobadas y privadas. |
| `verificar/[codigo].astro` | Verificación de certificado. | Busca por `codigo_verificacion`. |
| `go/[slug].astro` | Enlace corto. | Redirige a `/r/[slug]` o `/p/[slug]`. |
| `p/[slug].astro` | Detalle de recurso. | Carga detalle público y sesión de estudiante. |
| `aula/[programa]/[leccion].astro` | Aula por programa y lección. | RUTA OPERATIVA DEL AULA. |
| `auth/login.astro` | Autenticación de estudiante. | RUTA DE AUTENTICACIÓN. |
| `auth/magic.astro` | Autenticación mágica. | RUTA DE AUTENTICACIÓN. |
| `auth/sso.astro` | Acceso SSO. | RUTA DE AUTENTICACIÓN. |
| `mi-aprendizaje/*` | Aprendizaje del estudiante. | RUTA DE APRENDIZAJE. |
| `operacion/*` | Panel operativo. | RUTA OPERATIVA. |

Esta convención separa claramente el plano público del plano operativo. Las rutas públicas no deben exponer controles internos ni credenciales. Las rutas operativas deben validar sesión administrativa antes de mostrar formularios críticos.

**Fuentes de sección**
- [index.astro:1-31](file://src/pages/index.astro#L1-L31)
- [explorar.astro:1-41](file://src/pages/explorar.astro#L1-L41)
- [mis-cursos.astro:1-4](file://src/pages/mis-cursos.astro#L1-L4)
- [comunidad/index.astro:1-34](file://src/pages/comunidad/index.astro#L1-L34)
- [portafolio/index.astro:1-23](file://src/pages/portafolio/index.astro#L1-L23)
- [verificar/[codigo].astro:1-24](file://src/pages/verificar/[codigo].astro#L1-L24)
- [go/[slug].astro:1-33](file://src/pages/go/[slug].astro#L1-L33)
- [p/[slug].astro:1-21](file://src/pages/p/[slug].astro#L1-L21)

### Consumo de loaders y núcleos desde `.astro`

Las páginas públicas consumen loaders y núcleos directamente durante el renderizado SSR. Ejemplos reales presentes en el repositorio:

- `index.astro` importa `loadPublicCatalog` desde `kh-catalog-loader` y usa `CATEGORIAS_MARKETPLACE` desde `tema-marca`.
- `explorar.astro` importa `filterPublicResources` desde `kh-catalog-core.mjs` y `loadPublicCatalog` desde `kh-catalog-loader`.
- `comunidad/index.astro` importa funciones de `kh-comunidad-core.mjs` y usa `strapiFetch` desde `strapi.ts`.
- `portafolio/index.astro` importa `projectPublicPortfolioCard` desde `kh-portfolio-core.mjs` y consulta `entregas-practicas`.
- `verificar/[codigo].astro` importa `isOpenBadge3Eligible` desde `kh-openbadges-core.mjs` y consulta `certificados`.
- `p/[slug].astro` importa `loadPublicResourceDetail` desde `kh-catalog-loader`, `operatorMatchesResourceBrand` desde `kh-governance-core.mjs` y `resolveBrandTheme` desde `tema-marca`.

Estos patrones cumplen la regla de que los núcleos `.mjs` no pasan por compilación TypeScript; son módulos ESM consumidos directamente desde Astro.

**Fuentes de sección**
- [index.astro:1-31](file://src/pages/index.astro#L1-L31)
- [explorar.astro:1-41](file://src/pages/explorar.astro#L1-L41)
- [comunidad/index.astro:1-34](file://src/pages/comunidad/index.astro#L1-L34)
- [portafolio/index.astro:1-23](file://src/pages/portafolio/index.astro#L1-L23)
- [verificar/[codigo].astro:1-24](file://src/pages/verificar/[codigo].astro#L1-L24)
- [p/[slug].astro:1-21](file://src/pages/p/[slug].astro#L1-L21)

### Patrón de composición de componentes React dentro de Astro

`p/[slug].astro` es el ejemplo más claro de composición React dentro de Astro. Importa `AdaptiveResourceDetail.astro` y le pasa:

- `recurso`
- `activosDetalle`
- `modulos`
- `matricula`
- `activeGrantEntry`
- `session`
- `isOperator`
- `isDraftPreview`
- `isFavorited`
- `userCollections`
- `initialSlots`
- `theme`
- `reservasPublicUrl`
- `appPublicUrl`
- `accesoRequerido`

Esto demuestra que Astro actúa como orquestador SSR y React como capa de presentación interactiva.

```mermaid
classDiagram
class PaginaRecurso {
+slug string
+session any
+opSession any
+detail any
+theme any
+reservasPublicUrl string
+appPublicUrl string
}
class AdaptiveResourceDetail {
+recurso any
+activosDetalle any
+modulos any
+matricula any
+activeGrantEntry any
+session any
+isOperator boolean
+isDraftPreview boolean
+isFavorited boolean
+userCollections any
+initialSlots any
+theme any
+reservasPublicUrl string
+appPublicUrl string
+accesoRequerido boolean
}
PaginaRecurso --> AdaptiveResourceDetail : "envía props"
```

**Fuentes del diagrama**
- [p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)

**Fuentes de sección**
- [p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)

### Accesibilidad básica

El sistema implementa accesibilidad mínima pero consistente:

- `FieldLabel.astro` usa `forId` y `aria-label` en el indicador de ayuda.
- `HelpSectionCard.astro` usa `tabindex="0"` en chips de variable.
- `PortalLayout.astro` usa `role="tooltip"` y `aria-hidden` en el tooltip global.
- `OperacionSidebar.astro` usa `aria-label` en aside y botones de colapso.
- Los enlaces externos usan `target="_blank"` con `rel="noopener noreferrer"`.

El tooltip global responde a hover, foco, Escape, scroll y resize, lo cual mejora la experiencia sin depender de librerías externas.

**Fuentes de sección**
- [FieldLabel.astro:20-32](file://src/components/FieldLabel.astro#L20-L32)
- [HelpSectionCard.astro:44-62](file://src/components/HelpSectionCard.astro#L44-L62)
- [PortalLayout.astro:160-305](file://src/components/PortalLayout.astro#L160-L305)
- [OperacionSidebar.astro:246-284](file://src/components/OperacionSidebar.astro#L246-L284)

### Interacción con Tailwind CSS y global.css

`PortalLayout.astro` importa `../styles/global.css`. `global.css` importa Tailwind y añade estilos específicos:

- Clases `help-badge` y `help-var-chip` para indicadores de ayuda.
- Clase `hub-tooltip` para el tooltip operativo.
- Estilos para contenido enriquecido.
- Estilos para la barra lateral operativa colapsable.
- Estilos para la cinta del editor enriquecido.

Tailwind se configura mediante `@tailwindcss/vite` en `astro.config.mjs`. Esto significa que las clases utilitarias provienen de Tailwind y los comportamientos específicos provienen de `global.css`.

**Fuentes de sección**
- [global.css:1-524](file://src/styles/global.css#L1-L524)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Problemas comunes al mezclar layouts públicos con operativos

Los errores más frecuentes son:

| Problema | Síntoma | Solución recomendada |
| --- | --- | --- |
| Mostrar sidebar operativa en ruta pública | Navegación operativa visible para usuarios no autorizados. | Validar `activeNav === 'operacion'` y verificar sesión administrativa. |
| Exponer sesión de operador en vista pública | Datos operativos aparecen en HTML o props. | No pasar `opSession` a componentes públicos. |
| Usar `activeNav` incorrecto | Botón activo equivocado en header. | Usar valores `'explorar'`, `'portafolio'`, `'comunidad'`, `'mi-aprendizaje'` u `'operacion'`. |
| Ignorar redirección de `go/[slug].astro` | Enlaces cortos rotos. | Validar slug limpio y redirigir a `/r/[slug]` o `/p/[slug]`. |
| No manejar fallback de Strapi | Página en blanco si Strapi no responde. | Envolver llamadas en `try/catch` y mostrar estado vacío. |
| Mezclar rutas de aula con rutas públicas | Confusión entre `/aula/*` y `/p/*`. | Mantener `/aula/*` como ruta de aula y `/p/*` como vista pública. |

**Fuentes de sección**
- [PortalLayout.astro:26-39](file://src/components/PortalLayout.astro#L26-L39)
- [go/[slug].astro:1-33](file://src/pages/go/[slug].astro#L1-L33)
- [p/[slug].astro:15-29](file://src/pages/p/[slug].astro#L15-L29)

## Análisis de dependencias

Las páginas dependen de loaders, núcleos y APIs internas. La siguiente figura muestra esas relaciones.

```mermaid
graph LR
Index["index.astro"] --> CatalogLoader["kh-catalog-loader.ts"]
Index --> Tema["tema-marca"]
Explorar["explorar.astro"] --> CatalogLoader
Explorar --> CatalogCore["kh-catalog-core.mjs"]
Explorar --> Tema
Comunidad["comunidad/index.astro"] --> ComunidadCore["kh-comunidad-core.mjs"]
Comunidad --> Strapi["strapi.ts"]
Portafolio["portafolio/index.astro"] --> PortfolioCore["kh-portfolio-core.mjs"]
Portafolio --> Strapi
Verificar["verificar/[codigo].astro"] --> OpenBadges["kh-openbadges-core.mjs"]
Verificar --> Strapi
Go["go/[slug].astro"] --> Strapi
Recurso["p/[slug].astro"] --> CatalogLoader
Recurso --> Governance["kh-governance-core.mjs"]
Recurso --> MiBiblioteca["mi-biblioteca-loader.ts"]
Recurso --> Strapi
Recurso --> Tema
```

**Fuentes del diagrama**
- [index.astro:1-5](file://src/pages/index.astro#L1-L5)
- [explorar.astro:1-6](file://src/pages/explorar.astro#L1-L6)
- [comunidad/index.astro:1-10](file://src/pages/comunidad/index.astro#L1-L10)
- [portafolio/index.astro:1-4](file://src/pages/portafolio/index.astro#L1-L4)
- [verificar/[codigo].astro:1-4](file://src/pages/verificar/[codigo].astro#L1-L4)
- [go/[slug].astro:1-2](file://src/pages/go/[slug].astro#L1-L2)
- [p/[slug].astro:1-11](file://src/pages/p/[slug].astro#L1-L11)

**Fuentes de sección**
- [index.astro:1-31](file://src/pages/index.astro#L1-L31)
- [explorar.astro:1-41](file://src/pages/explorar.astro#L1-L41)
- [comunidad/index.astro:1-34](file://src/pages/comunidad/index.astro#L1-L34)
- [portafolio/index.astro:1-23](file://src/pages/portafolio/index.astro#L1-L23)
- [verificar/[codigo].astro:1-24](file://src/pages/verificar/[codigo].astro#L1-L24)
- [go/[slug].astro:1-33](file://src/pages/go/[slug].astro#L1-L33)
- [p/[slug].astro:1-21](file://src/pages/p/[slug].astro#L1-L21)

## Consideraciones de rendimiento

Las páginas públicas aplican buenas prácticas SSR:

- `portafolio/index.astro` establece `Cache-Control: no-store` porque los portafolios dependen de privacidad y aprobación.
- `explorar.astro` filtra en servidor usando `filterPublicResources` antes de renderizar tarjetas.
- `p/[slug].astro` hace una llamada a disponibilidad con timeout de 4 segundos para no bloquear el render.
- `index.astro` y `explorar.astro` envuelven llamadas a catálogo en `try/catch` para evitar fallos en cascada.
- `verificar/[codigo].astro` normaliza el código y limita la búsqueda a un registro.

Recomendaciones adicionales:

- Mantener las llamadas a Strapi dentro de `try/catch`.
- No exponer sesiones operativas en props públicas.
- Usar `loadPublicCatalog` y `loadPublicResourceDetail` en lugar de consultas directas cuando sea posible.
- Evitar cálculos pesados en el árbol de renderizado.
- Reutilizar `PortalLayout` para compartir estilos y metadatos.

[No se requieren fuentes porque esta sección ofrece orientación general basada en patrones observados]

## Guía de solución de problemas

### El tooltip operativo no aparece

Verifica que:

- El elemento tenga `data-help-text`.
- El botón de ayuda tenga clase `help-badge` o sea un chip con clase `help-var-chip`.
- El tooltip esté presente en el DOM.
- `localStorage.hubHelpTooltips` no esté configurado como `off`.

**Fuentes de sección**
- [PortalLayout.astro:162-305](file://src/components/PortalLayout.astro#L162-L305)
- [FieldLabel.astro:20-32](file://src/components/FieldLabel.astro#L20-L32)
- [HelpSectionCard.astro:44-62](file://src/components/HelpSectionCard.astro#L44-L62)

### La barra lateral operativa no se muestra

Verifica que:

- `activeNav === 'operacion'`.
- La ruta no sea `/operacion/login`.
- La sesión administrativa sea válida.
- `showOperacionSidebar` sea verdadero.

**Fuentes de sección**
- [PortalLayout.astro:26-39](file://src/components/PortalLayout.astro#L26-L39)
- [PortalLayout.astro:130-145](file://src/components/PortalLayout.astro#L130-L145)

### La redirección de `go/[slug].astro` falla

Verifica que:

- El slug esté limpio.
- El recurso exista.
- El recurso no esté retirado ni archivado.
- Se construya correctamente la query string para `/r/[slug]`.

**Fuentes de sección**
- [go/[slug].astro:1-33](file://src/pages/go/[slug].astro#L1-L33)

### El portafolio está vacío

Verifica que:

- Las entregas tengan `estado_revision === 'aprobada'`.
- La privacidad permita publicación.
- `projectPublicPortfolioCard` devuelva un objeto válido.
- Strapi responda correctamente.

**Fuentes de sección**
- [portafolio/index.astro:1-23](file://src/pages/portafolio/index.astro#L1-L23)

### El certificado no se verifica

Verifica que:

- El código esté en mayúsculas y sin espacios.
- El certificado exista.
- No tenga `revocado_at`.
- `isOpenBadge3Eligible` evalúe correctamente.

**Fuentes de sección**
- [verificar/[codigo].astro:1-24](file://src/pages/verificar/[codigo].astro#L1-L24)

## Conclusión

`PortalLayout.astro` centraliza el contenedor del portal, la detección de operador, la navegación y el tooltip operativo. `FieldLabel.astro` y `HelpSectionCard.astro` reutilizan la misma convención de ayuda contextual. `OperacionSidebar.astro` concentra la navegación operativa y sus acciones HTTP.

Las páginas `.astro` siguen una convención canónica que separa claramente rutas públicas, de aula, de autenticación, de aprendizaje y operativas. Consumen loaders y núcleos de dominio directamente desde `.astro`, renderizan con SSR bajo `@astrojs/node` y combinan Tailwind con estilos específicos en `global.css`.

El patrón más importante es mantener separados los planos de presentación pública y operativa, validar sesiones antes de mostrar controles sensibles y envolver todas las llamadas externas en `try/catch` para preservar la experiencia del usuario incluso cuando Strapi o servicios externos no están disponibles.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar archivos específicos]