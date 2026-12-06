# Diseño UX Guiado del Studio de Operación (`app_formacion`)

**Fecha:** 2026-12-06  
**Alcance:** Reconstrucción integral de la experiencia del Studio (`/operacion/*`) en `app_formacion`, incorporación del rol `especialista_acompanamiento` con acceso de doble vía, asistente guiado `+ Crear`, editor en 4 pasos con checklist vivo *"¿Qué falta para publicar?"* y eliminación de jerga técnica en la interfaz. Sin cambios de base de datos ni de Strapi.

---

## 1. Tres vistas de trabajo por rol

El menú deja de listar herramientas técnicas dispersas y organiza el Studio según lo que cada persona viene a hacer:

| Vista | Roles | Experiencia principal |
|---|---|---|
| **Contenido** | Superadmin, Director de marca, Autor, Coautor, Revisores técnico/editorial, Curador | Tablero *"Mi trabajo"* con pendientes propios, botón `+ Crear`, **Catálogo unificado** y **Revisiones**. |
| **Sesiones** | Facilitador / mediador, Operadores | Agenda/Asistencia QR, Entregas prácticas e Inscripciones/certificados. |
| **Mis acompañamientos** | Especialista de acompañamiento (y accesible desde Seguimiento para equipo interno) | Sesiones asignadas con enlace de sala, preparación y expedientes de sus acompañamientos. Sin catálogo, precios ni otros estudiantes. |

Quien acumula varios roles ve las vistas combinadas en un menú corto (máximo 5 ítems visibles principales) y las utilidades secundarias plegadas bajo **Más herramientas**.

---

## 2. Asistente de creación (`+ Crear`) y editor en 4 pasos con checklist vivo

1. **Puerta única `+ Crear` (`/operacion/nuevo`):**
   - Selección en lenguaje llano de 4 tipos: **Curso o Ruta**, **Guía, Plantilla o Kit descargable**, **Taller o Evento en vivo** y **Acompañamiento con especialista**.
   - Formulario corto inicial con generación automática de enlace URL (`slugifyTitle`) y selección de Marca/Escuela.
   - Para descargables y acompañamientos crea automáticamente la versión inicial `1.0.0` publicada/vigente, ahorrando un paso técnico al autor.
2. **Catálogo unificado (`/operacion/recursos`):**
   - Reúne cursos y recursos en un solo lugar con pestañas rápidas (`Todos · Cursos · Descargables · Talleres y eventos · Acompañamientos`), buscador y filtro de estado.
   - Cada tarjeta abre el estudio curricular (`/operacion/cursos/<slug>`) cuando corresponde o el editor de recurso (`/operacion/recursos/<slug>`).
3. **Editor en 4 pasos (`/operacion/recursos/[slug]`):**
   - **Paso 1 · Descripción y público** (identidad, resumen, licencia, público objetivo y alcance de acompañamiento si aplica).
   - **Paso 2 · Entrega y equipo** (adaptado al tipo: selector/alta rápida de especialista activo + política para acompañamientos; archivos privados para descargables; fechas/cupos para talleres; ruta sugerida/prerrequisitos plegada).
   - **Paso 3 · Precio y acceso** (oferta gratuita o precio COP y sincronización con Reservas).
   - **Paso 4 · Revisión y publicación** (checklist educativo de 8 criterios, transiciones por rol e historial legible).
4. **Panel fijo *"¿Qué falta para publicar?"*:**
   - Traduce cada bloqueo técnico (`evaluateBundleReadiness`) a un pendiente accionable que lleva directo al paso (`1..4`) donde se corrige.

---

## 3. Rol `especialista_acompanamiento` y acceso de doble vía

- **Definición:** décimo rol en `EDITORIAL_ROLES` con capacidad única `OPERATE_OWN_ACOMPANAMIENTOS`.
- **Doble vía (`resolveStudioSession`):**
  1. Login tradicional de operación (`/operacion/login`).
  2. Automático si el usuario tiene sesión activa en el portal cuyo `subjectKey` coincide con al menos una `habilitacion-especialista` en estado `activa` y vigente por fecha en Strapi.
- **Aislamiento:** si su único rol es especialista, `/operacion` redirige a `/operacion/acompanamientos`, la barra lateral muestra solo *"Mis acompañamientos"* y se ocultan botones globales administrativos.
- **Alta visual de especialistas:** conectada directamente en el Paso 2 de acompañamientos y en **Aliados y especialistas** (`/operacion/aliados`) sobre `/api/operacion/recursos/habilitaciones`.

---

## 4. Limpieza de jerga técnica en `/operacion`

| Término interno retirado | Etiqueta humana en la interfaz |
|---|---|
| `Studio Modular KH-05`, `KH-02 / D-PED-02` | `Catálogo`, `Descripción y público` |
| `Gobernanza Editorial KH-07`, `Compuerta KH-PED-016` | `Revisiones y publicación`, `Checklist de calidad educativa (8 puntos)` |
| `Relaciones DAG (relacion-recurso)` | `Ruta sugerida y prerrequisitos` |
| `Eventos Inbox HMAC / Outbox` | `Pagos y activaciones recientes` |
| `Marcas Hub` / `Rúbrica LTEM (D-PED-04)` | `Marcas / Escuelas` / `Criterios de evaluación práctica` |
| `KH-06`, `KH-09.*`, `KH-11.*` en títulos/eyebrows | Redactados según la tarea real (`Asistencia QR`, `Aliados y especialistas`, `Acompañamientos`) |

---

## 5. Arquitectura y pruebas

- Módulos clave: `src/lib/kh-governance-core.mjs`, `src/lib/auth.ts`, `src/lib/studio-ux-core.mjs`, `src/lib/ui-navigation.mjs`, `src/components/PortalLayout.astro`, `src/components/OperacionSidebar.astro`, páginas `/operacion/*`.
- Suite automatizada verificando checklist humano, generación de slugs, cola por rol, aislamiento del especialista, ausencia de siglas internas en `/operacion/*` y no regresión de rutas y contratos existentes (`tests/studio-ux-guided.test.mjs`, `tests/ui-navigation.test.mjs`, `tests/kh07-governance-audit.test.mjs`).
