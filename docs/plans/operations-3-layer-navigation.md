# Plan: Navegación de 3 Capas para Operaciones

## Objetivo
Implementar un sistema de navegación tipo Canva con 3 capas (Icon Rail + Panel Contextual + Área Principal) que permita navegar entre funcionalidades sin perder contexto.

## Estado Actual

### Arquitectura existente
- `ShellFrame.astro` → layout principal, renderiza `OperacionSidebar` para operaciones
- `OperacionSidebar.astro` → sidebar monolítico de 288px con:
  - Grupos de navegación (Inicio, Contenido, Seguimiento, Más herramientas)
  - Árbol contextual del curso (courseTree)
  - Botón de sincronización Reservas
  - Botón de logout
- `ui-navigation.mjs` → construye los grupos de navegación según rol y ruta

### Problemas identificados
1. **Navegación lineal**: Para cambiar de contexto (ej: de edición de lección a entregas) hay que volver a "Mi trabajo"
2. **Sidebar monolítico**: Todo está en un solo panel ancho, no hay separación entre secciones globales y contexto local
3. **Sin switcher de contexto**: No hay forma rápida de saltar entre cursos recientes
4. **Curso actual limitado**: El grupo "curso-actual" solo aparece cuando estás dentro de un curso, pero no permite cambiar entre cursos

### Qué NO duplicar
- La lógica de `ui-navigation.mjs` (construcción de grupos según rol)
- El renderizado del árbol de curso (ya existe en `OperacionSidebar.astro`)
- Los estilos base de `.op-sidebar-*` (reutilizar variables CSS)
- La lógica de permisos (`hasOperatorCapability`, `normalizeEditorialRoles`)

---

## Arquitectura Propuesta

### Capa 1: Icon Rail (60px, siempre visible)
```
┌────┐
│ 🏠 │ ← Mi trabajo
│ 📚 │ ← Cursos (dropdown de recientes)
│ 📦 │ ← Recursos
│ 🎓 │ ← Acompañamientos
│ ✅ │ ← Entregas (badge)
│ 📊 │ ← Gobernanza
│ ⚙️ │ ← Más (Aliados, Comunidad, Asistente, CMS)
└────┘
```

**Componente**: `OperationsIconRail.astro`
**Ancho**: 60px fijo
**Persistencia**: Siempre visible, incluso en móvil (como drawer)

### Capa 2: Panel Contextual (240px, dinámico)
```
┌─────────────────┐
│ [Según contexto] │
│                 │
│ • En curso: árbol de módulos/lecciones + tabs
│ • En recursos: lista de recursos + filtros
│ • En acompañamientos: sesiones activas
│ • En entregas: lista de entregas pendientes
│ • En home: dashboard de trabajo pendiente
└─────────────────┘
```

**Componente**: `OperationsContextPanel.astro`
**Ancho**: 240px, colapsable
**Persistencia**: Visible en desktop, oculto en móvil

### Capa 3: Área Principal (flex-1)
- El contenido actual de cada página
- Sin cambios estructurales, solo ajusta el layout

---

## Fases de Implementación

### Fase 1: Icon Rail Base (PR 1)

#### Archivos a crear
1. **`src/components/operations/OperationsIconRail.astro`**
   - Iconos para las 7 secciones principales
   - Badge de notificaciones en Entregas
   - Dropdown de "recientes" al hacer clic en Cursos
   - Estado activo según `currentPath`
   - Colapsable en móvil (drawer)

2. **`src/styles/operations-icon-rail.css`**
   - Estilos específicos del icon rail
   - Variables: `--op-rail-width: 60px`
   - Estados: hover, active, badge

#### Archivos a modificar
1. **`src/components/shells/ShellFrame.astro`**
   - Añadir `OperationsIconRail` cuando `shell === 'operations'`
   - Ajustar layout flex para 3 capas
   - No eliminar `OperacionSidebar` aún (convivencia temporal)

2. **`src/lib/ui-navigation.mjs`**
   - Añadir función `buildIconRailItems()` que retorna los 7 items del rail
   - Reutilizar la misma lógica de permisos que ya existe

#### Datos a exponer
- `recentCourses`: Array de últimos 5 cursos editados (desde Redis o localStorage)
- `pendingDeliveriesCount`: Número de entregas pendientes (desde API)

#### Criterios de aceptación
- [ ] Icon rail visible en todas las páginas de operación
- [ ] Cada icono lleva a la sección correcta
- [ ] Dropdown de cursos recientes funcional
- [ ] Badge de entregas pendientes se actualiza
- [ ] En móvil, icon rail se convierte en drawer
- [ ] No se rompe ninguna página existente

---

### Fase 2: Panel Contextual Dinámico (PR 2)

#### Archivos a crear
1. **`src/components/operations/OperationsContextPanel.astro`**
   - Renderiza contenido según `contextType`:
     - `course`: árbol de módulos/lecciones + tabs (Ficha, Currículo, Ediciones, Estudiantes)
     - `resource-list`: lista de recursos con filtros
     - `accompaniment`: sesiones activas
     - `delivery-list`: entregas pendientes
     - `dashboard`: widgets de trabajo pendiente
   - Reutiliza el renderizado de `courseTree` de `OperacionSidebar.astro`

2. **`src/styles/operations-context-panel.css`**
   - Variables: `--op-panel-width: 240px`
   - Estilos para árboles, tabs, listas

#### Archivos a modificar
1. **`src/components/shells/ShellFrame.astro`**
   - Reemplazar `OperacionSidebar` por `OperationsContextPanel`
   - Eliminar `OperacionSidebar.astro` (ya no se usa)

2. **`src/components/OperacionSidebar.astro`**
   - **Eliminar** (su lógica se migra a `OperationsContextPanel.astro` + `OperationsIconRail.astro`)

3. **`src/pages/operacion/**/*.astro`** (todas las páginas)
   - Pasar `contextType` y `contextData` al layout
   - Ejemplo: `cursos/[slug].astro` pasa `contextType="course"` y `contextData={courseTree, courseSlug}`

#### Criterios de aceptación
- [ ] Panel contextual muestra contenido correcto según la página
- [ ] En cursos, se ve el árbol de módulos/lecciones completo
- [ ] Tabs del curso (Ficha, Currículo, etc.) funcionales
- [ ] Panel colapsable (botón para ocultar/mostrar)
- [ ] En móvil, panel se oculta por defecto
- [ ] `OperacionSidebar.astro` eliminado sin romper nada

---

### Fase 3: Course Switcher (PR 3)

#### Archivos a modificar
1. **`src/components/operations/OperationsIconRail.astro`**
   - Añadir dropdown al hacer clic en icono 📚
   - Dropdown muestra:
     - "Cursos recientes" (últimos 5)
     - "Ver todos los cursos" (link a `/operacion/cursos`)
   - Al seleccionar un curso, navega a `/operacion/cursos/[slug]`

2. **`src/lib/recent-courses.mjs`** (nuevo)
   - Gestiona lista de cursos recientes en localStorage
   - `getRecentCourses()`: retorna últimos 5
   - `addRecentCourse(slug, title)`: añade/actualiza
   - `clearRecentCourses()`: limpia

3. **`src/pages/operacion/cursos/[slug].astro`**
   - Al cargar, llamar `addRecentCourse(slug, title)`

#### Criterios de aceptación
- [ ] Clic en icono 📚 abre dropdown
- [ ] Dropdown muestra cursos recientes
- [ ] Seleccionar curso navega correctamente
- [ ] Lista de recientes se actualiza al visitar cursos
- [ ] Persistencia en localStorage

---

### Fase 4: Quick Actions y Atajos (PR 4)

#### Archivos a crear
1. **`src/components/operations/QuickActionsFAB.astro`**
   - Botón "+" flotante en esquina inferior derecha
   - Menú contextual según `contextType`:
     - En curso: "Nueva lección", "Nuevo módulo"
     - En recursos: "Nuevo recurso"
     - En acompañamientos: "Nueva sesión"
   - Atajos de teclado: Ctrl+N (nuevo), Ctrl+S (guardar)

2. **`src/lib/keyboard-shortcuts.mjs`**
   - Gestor de atajos de teclado globales
   - `registerShortcut(keys, callback)`
   - `unregisterShortcut(keys)`

#### Archivos a modificar
1. **`src/components/shells/ShellFrame.astro`**
   - Añadir `QuickActionsFAB` cuando `shell === 'operations'`

#### Criterios de aceptación
- [ ] FAB visible en todas las páginas de operación
- [ ] Menú contextual muestra acciones correctas
- [ ] Atajos de teclado funcionales
- [ ] No interfiere con otros inputs (textareas, etc.)

---

### Fase 5: Breadcrumb y Estado (PR 5)

#### Archivos a crear
1. **`src/components/operations/Breadcrumb.astro`**
   - Muestra ruta jerárquica: `Cursos > Fotografía > Módulo 1 > Lección 2`
   - Cada nivel es clickeable
   - Se construye automáticamente según `currentPath`

2. **`src/lib/breadcrumb-builder.mjs`**
   - `buildBreadcrumb(path, courseTree)`: retorna array de `{label, href}`
   - Usa `courseTree` para obtener títulos de módulos/lecciones

#### Archivos a modificar
1. **`src/pages/operacion/**/*.astro`**
   - Añadir `Breadcrumb` en la cabecera de cada página

#### Criterios de aceptación
- [ ] Breadcrumb muestra ruta correcta
- [ ] Cada nivel es clickeable
- [ ] En cursos, muestra módulos/lecciones
- [ ] Responsive (se trunca en móvil)

---

## Migración de Datos y Estado

### Estado compartido
- **`navigation`**: Se mantiene en `ui-navigation.mjs`, pero se divide en:
  - `buildIconRailItems()`: para el rail
  - `buildContextPanelItems()`: para el panel contextual
- **`courseTree`**: Se pasa como prop desde las páginas, sin cambios
- **`recentCourses`**: Nuevo estado en localStorage

### API endpoints existentes a reutilizar
- `/api/operacion/sync-reservas`: Botón de sincronización (se mueve al panel contextual)
- `/api/operacion/logout`: Logout (se mueve al icon rail)

### Nuevos endpoints necesarios
- `/api/operacion/recent-courses`: GET para obtener cursos recientes (si decidimos usar Redis en vez de localStorage)
- `/api/operacion/pending-count`: GET para obtener conteo de entregas pendientes

---

## Styles y Design Tokens

### Variables CSS a añadir
```css
/* src/styles/operations-layout.css */
:root {
  --op-rail-width: 60px;
  --op-panel-width: 240px;
  --op-panel-collapsed-width: 0px;
  
  --op-rail-bg: var(--color-surface-raised);
  --op-rail-border: var(--color-border);
  --op-rail-icon-size: 24px;
  --op-rail-badge-bg: var(--color-danger);
  --op-rail-badge-text: white;
  
  --op-panel-bg: var(--color-surface);
  --op-panel-border: var(--color-border);
}
```

### Estilos a reutilizar
- `.op-sidebar-*`: Renombrar a `.op-panel-*` y mover a `operations-context-panel.css`
- `.sidebar-tree-*`: Se mantienen, se usan en el panel contextual
- `.op-sb-link`: Renombrar a `.op-nav-link` y usar en ambos componentes

---

## Testing

### Tests E2E a añadir
1. `tests/e2e-operations-nav.spec.ts`
   - Navegación entre secciones usando icon rail
   - Course switcher funcional
   - Panel contextual cambia según la página
   - Quick actions abren modales correctos
   - Breadcrumb muestra ruta correcta

### Tests unitarios
1. `tests/recent-courses.test.mjs`
   - `getRecentCourses()` retorna array vacío si no hay nada
   - `addRecentCourse()` agrega curso al inicio
   - `addRecentCourse()` mueve curso existente al inicio
   - `addRecentCourse()` limita a 5 cursos

2. `tests/breadcrumb-builder.test.mjs`
   - `buildBreadcrumb()` construye ruta correcta
   - Maneja cursos, módulos, lecciones
   - Maneja rutas desconocidas gracefully

---

## Rollout y Feature Flags

### Estrategia
- **Fase 1-2**: Detrás de feature flag `OPERATIONS_3_LAYER_NAV=false`
- **Fase 3-5**: Siempre activo una vez que Fase 1-2 está estable

### Feature flag
```typescript
// src/lib/feature-flags.mjs
export const OPERATIONS_3_LAYER_NAV = process.env.OPERATIONS_3_LAYER_NAV === 'true';
```

### Rollback plan
- Si hay problemas, desactivar feature flag
- El layout viejo queda intacto hasta que se confirme estabilidad

---

## Cronograma Estimado

| Fase | esfuerzo | Dependencias |
|------|----------|--------------|
| Fase 1: Icon Rail | 2-3 días | Ninguna |
| Fase 2: Panel Contextual | 3-4 días | Fase 1 |
| Fase 3: Course Switcher | 1-2 días | Fase 1 |
| Fase 4: Quick Actions | 2 días | Fase 2 |
| Fase 5: Breadcrumb | 1 día | Fase 2 |

**Total**: 9-12 días de desarrollo

---

## Riesgos y Mitigaciones

### Riesgo 1: Duplicación de lógica
**Mitigación**: Extraer funciones comunes a `ui-navigation.mjs` antes de crear nuevos componentes

### Riesgo 2: Romper páginas existentes
**Mitigación**: Feature flag + tests E2E antes de cada PR

### Riesgo 3: Performance (múltiples componentes renderizando)
**Mitigación**: Lazy loading del panel contextual, memoización de `courseTree`

### Riesgo 4: Confusión en móvil
**Mitigación**: En móvil, icon rail se convierte en drawer, panel contextual se oculta

---

## Definición de "Hecho"

### Fase 1
- [ ] Icon rail visible y funcional
- [ ] Navegación entre secciones
- [ ] Badge de entregas
- [ ] Tests E2E pasando
- [ ] Feature flag funcional

### Fase 2
- [ ] Panel contextual dinámico
- [ ] `OperacionSidebar.astro` eliminado
- [ ] Todas las páginas migradas
- [ ] Tests E2E pasando

### Fase 3-5
- [ ] Course switcher funcional
- [ ] Quick actions con atajos
- [ ] Breadcrumb jerárquico
- [ ] Documentación actualizada
- [ ] Feature flag removido

---

## Referencias

### Canva
- Icon rail persistente con secciones principales
- Panel contextual que cambia según selección
- Course switcher con recientes

### Notion
- Sidebar colapsable con iconos + texto
- Secciones anidadas con chevrons
- Quick actions con atajos

### Linear
- Icon rail minimalista
- Panel contextual con filtros
- Breadcrumb jerárquico

---

## Estrategia de Verificación por Fase

### Principios
1. **TDD**: Primero tests, luego implementación
2. **NOT_RUN/NA ≠ PASS**: Solo evidencia de ejecución cuenta
3. **Regression gates**: Cada fase verifica que lo existente no se rompa
4. **Visual verification**: Screenshots comparativos antes/después

### Matriz de Verificación por Fase

| Fase | Unit Tests | E2E Tests | Visual | Regression | Feature Flag |
|------|------------|-----------|--------|------------|--------------|
| **Fase 1** | `buildIconRailItems()` | Icon rail rendering + navegación | Screenshot del rail | Todas las páginas de `/operacion` cargan | `OPERATIONS_3_LAYER_NAV` |
| **Fase 2** | `buildContextPanelItems()` | Panel contextual dinámico | Screenshot del panel | `OperacionSidebar.astro` eliminado sin 404s | `OPERATIONS_3_LAYER_NAV` |
| **Fase 3** | `recent-courses.mjs` | Course switcher dropdown | Screenshot del dropdown | localStorage no interfiere con sesión | Siempre activo |
| **Fase 4** | `keyboard-shortcuts.mjs` | Quick actions + atajos | Screenshot del FAB | Atajos no interfieren con inputs | Siempre activo |
| **Fase 5** | `breadcrumb-builder.mjs` | Breadcrumb jerárquico | Screenshot del breadcrumb | Rutas desconocidas no rompen | Siempre activo |

### Gate de Aceptación por Fase

Cada fase debe cumplir ANTES de hacer merge:

```
□ Todos los unit tests pasan (node --test)
□ Todos los E2E tests pasan (playwright test)
□ Screenshots verificados visualmente
□ No hay regresión en páginas existentes
□ Feature flag funciona (ON/OFF)
□ Code review aprobado
□ Documentación actualizada
```

### Herramientas de Verificación

1. **Unit tests**: `node --test tests/unit-*.test.mjs`
2. **E2E tests**: `npx playwright test tests/e2e-operations-nav.spec.ts`
3. **Visual**: Screenshots con Playwright, guardados en `test-results/visual/`
4. **Regression**: Script `scripts/verify-operations-pages.sh` que hace curl a todas las páginas
5. **Feature flag**: Test que verifica ambos estados del flag

---

## Próximos Pasos

1. **Aprobar este plan**
2. **Crear rama**: `feat/operations-3-layer-nav`
3. **Fase 1 con TDD**:
   - Escribir tests unitarios para `buildIconRailItems()`
   - Escribir test E2E para icon rail
   - Implementar código hasta que los tests pasen
   - Verificar visualmente con screenshots
   - Verificar regresión
4. **PR para revisión**
5. **Merge y siguiente fase**
