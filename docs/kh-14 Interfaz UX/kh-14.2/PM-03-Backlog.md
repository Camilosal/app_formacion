# PM-03 — Backlog de implementación

Historias propuestas; tamaño S/M/L relativo, no horas ni compromiso. Archivos son candidatos sujetos a verificación en I0. Cada historia incluye análisis de contrato, adaptación o reutilización, prueba, revisión y evidencia; no duplicar componentes por nomenclatura. Las dependencias no sustituyen gates.

## HU-00-01 — Congelar línea base y aislar KH-13

**EP-00 / I0 · P0 · M**

Como equipo de Iwagé, necesitamos congelar línea base y aislar KH-13 para cumplir las referencias indicadas sin regresión del producto.

- Referencias: D014-16; AX12
- Dependencias: Ninguna técnica; autorización aplicable
- Archivos candidatos: git worktree; lockfile; configuración staging
- Aceptación y prueba: SHA completo del candidato, árbol limpio o diff atribuido, inventario de imágenes y entorno sin secretos; comparar con 6d4c6f8 y 81999ca
- Reversión: Descartar worktree aislado; no tocar rama ajena
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-00-02 — Ejecutar baseline de contratos y compilación

**EP-00 / I0 · P0 · M**

Como equipo de Iwagé, necesitamos ejecutar baseline de contratos y compilación para cumplir las referencias indicadas sin regresión del producto.

- Referencias: V16
- Dependencias: HU-00-01
- Archivos candidatos: package.json; tests/; scripts/verify-kh*.mjs
- Aceptación y prueba: Inventariar comandos reales; build, unit/integration y verificadores aprobados en entorno aislado; resultados, duración, exit code, SKIP y causa
- Reversión: Eliminar fixtures propios; conservar logs redacted
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-00-03 — Capturar baseline de interfaces y métricas

**EP-00 / I0 · P1 · M**

Como equipo de Iwagé, necesitamos capturar baseline de interfaces y métricas para cumplir las referencias indicadas sin regresión del producto.

- Referencias: UX-08
- Dependencias: HU-00-01
- Archivos candidatos: 17 superficies; Playwright config
- Aceptación y prueba: Capturas 320/390/768/1280, 17 superficies o bloqueo explícito; datos de prueba, estado sesión, métricas reproducibles
- Reversión: Conservar capturas previas; eliminar fixtures propios
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-01-01 — Especificar contrato único de readiness

**EP-01 / I0.5 · P0 · M**

Como equipo de Iwagé, necesitamos especificar contrato único de readiness para cumplir las referencias indicadas sin regresión del producto.

- Referencias: AX05; D014-08; UX-05; IX04
- Dependencias: HU-00-02
- Archivos candidatos: src/pages/api/mi-aprendizaje/rutas.ts; kh12-routes-core.mjs; kh12-commerce-core
- Aceptación y prueba: Definir viabilidad y elegibilidad por ADR-010; diferenciar dependencia obligatoria/opcional, estado editorial, madurez autorizada, derecho, disponibilidad, datos desconocidos y ruta sin nodos; sin duplicar evaluación
- Reversión: No desplegar si contrato ambiguo; volver a especificación
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-01-02 — Aplicar gate server-side antes de crear proyecto

**EP-01 / I0.5 · P0 · L**

Como equipo de Iwagé, necesitamos aplicar gate server-side antes de crear proyecto para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S05; V06
- Dependencias: HU-01-01
- Archivos candidatos: rutas.ts; servicios KH-12; tests/kh12*
- Aceptación y prueba: Caso válido permite inicio autorizado; inválido/desconocido impide mutación; 409 ped01_readiness_required candidato compatible; auth/ACL, reintentos, carrera de estado, ruta ya iniciada y llamadas directas comprobadas
- Reversión: Conservar gate o suspender solamente iniciar_ruta con respuesta temporal acordada; nunca volver a inicio sin control
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-01-03 — Mostrar bloqueo y alternativas mínimas

**EP-01 / I0.5 · P0 · S**

Como equipo de Iwagé, necesitamos mostrar bloqueo y alternativas mínimas para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S16; AX06
- Dependencias: HU-01-02
- Archivos candidatos: src/pages/rutas/[slug].astro; StatusBadge.astro
- Aceptación y prueba: Botón no inicia si bloqueo; razón y alternativa real; estado API prevalece, foco y error accesibles; V06 caso viable/inviable y stale
- Reversión: Retirar UI nueva conservando API; fallback honesto
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-02-01 — Reconciliar tokens y generación determinista

**EP-02 / I1 · P1 · M**

Como equipo de Iwagé, necesitamos reconciliar tokens y generación determinista para cumplir las referencias indicadas sin regresión del producto.

- Referencias: D014-07; D014-06
- Dependencias: HU-01-03
- Archivos candidatos: src/styles/tokens.css; IC-UX-004 tokens.json
- Aceptación y prueba: Alias sin ciclos, CSS reproducible, compatibilidad Tailwind v4, roles semánticos y contraste probado; no cambio de contratos
- Reversión: Revertir tokens del incremento, conservar gate
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-02-02 — Unificar marca y tipografía

**EP-02 / I1 · P1 · M**

Como equipo de Iwagé, necesitamos unificar marca y tipografía para cumplir las referencias indicadas sin regresión del producto.

- Referencias: D014-01; AX01; UX-01; P01
- Dependencias: HU-02-01
- Archivos candidatos: PortalLayout.astro; ShellFrame.astro; auth/login; layouts; tokens
- Aceptación y prueba: Iwagé Conocimiento en título/header/footer/login y operación; preservar enlaces y marca legal; Fraunces/Manrope solo con licencias y presupuesto LCP
- Reversión: Restaurar estilos/plantillas anteriores sin alterar auth ni readiness
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-03-01 — Normalizar acciones y formularios

**EP-03 / I1 · P1 · L**

Como equipo de Iwagé, necesitamos normalizar acciones y formularios para cumplir las referencias indicadas sin regresión del producto.

- Referencias: B01; B02; B03; B04
- Dependencias: HU-02-01
- Archivos candidatos: src/components/ui/; forms existentes
- Aceptación y prueba: Variantes principal/secundaria/error/disabled/busy; label persistente, ayuda, error asociado, controles nativos y foco; tests de teclado y envío único
- Reversión: Retirar adaptadores y restaurar componentes previos
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-03-02 — Unificar estados, overlays y divulgación

**EP-03 / I1 · P1 · L**

Como equipo de Iwagé, necesitamos unificar estados, overlays y divulgación para cumplir las referencias indicadas sin regresión del producto.

- Referencias: B05; B06; B07; B11
- Dependencias: HU-03-01
- Archivos candidatos: src/components/ui/; EmptyState; Alert; Badge
- Aceptación y prueba: Estados diferenciados, diálogo con foco/escape/retorno, tabs/disclosure accesibles, skeleton y reintento sin afirmar éxito; axe + teclado
- Reversión: Volver a primitivas existentes sin alterar semántica del backend
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.
- **Cerrada:** Primitivas `Dialog.astro` (B06: `<dialog>` nativo, foco atrapado, Escape con freno en `aria-busy`, retorno al disparador, velo con `::backdrop`), `Tabs.astro` (B07: roving tabindex, flechas, Home/End, paneles vía `aria-controls`), `Skeleton.astro` (B11: `role="status"` + `aria-busy`, formas vacías, `prefers-reduced-motion`), `EmptyState.astro` ampliado (6 estados B11, reintento con `<ActionLink>` que conserva filtros). Consumidores migrados: `ShellFrame.astro` (menú móvil → Dialog), `/p/[slug].astro` y `/rutas/[slug].astro` (tablist manuales → Tabs), `ResourceCommunityTabs.astro` (ids + aria-labelledby), `operacion/index.astro` (Skeleton + mensaje honesto). CSS en `components.css`; token `--color-overlay` añadido en `tokens.css` y `ids-tokens.mjs`. Contraste medido: 21 pares, 0 fallos. Guarda: `tests/ui-estados-overlays.test.mjs` (14 pruebas: 9 auditores estáticos con 19 mutaciones + 5 pruebas de navegador con axe). **498/498** en el suite completo.

## HU-03-03 — Formalizar medios, progreso y datos

**EP-03 / I1 · P1 · M**

Como equipo de Iwagé, necesitamos formalizar medios, progreso y datos para cumplir las referencias indicadas sin regresión del producto.

- Referencias: B08; B09; B10
- Dependencias: HU-03-01
- Archivos candidatos: src/components/ui/; componentes actuales
- Aceptación y prueba: Medios con alternativa, procedencia y ratio; progreso con denominador; tabla/data list solo si uso real, si no diferir con causa; responsive
- Reversión: Mantener patrones nativos; no crear tabla genérica sin consumidor
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.
- **Cerrada:** Tablas con `<caption>` (sr-only) y `scope="col"` en 5 tablas operativas (aliados, gobernanza, cursos, matrículas, StudioEstudiantesTab). Progress bar de ruta con `role="progressbar"`, `aria-valuenow/min/max`, `aria-label`. Imágenes con `alt` verificadas en ResourceSharePanel, ResourceMediaShowcase, ResourceRecommendations. 498/498 tests.

## HU-03-04 — Navegación contextual y filtros compartidos

**EP-03 / I1 · P1 · M**

Como equipo de Iwagé, necesitamos navegación contextual y filtros compartidos para cumplir las referencias indicadas sin regresión del producto.

- Referencias: P02; P03
- Dependencias: HU-03-02
- Archivos candidatos: src/components/patrones/; explorar.astro
- Aceptación y prueba: Breadcrumb y regreso preservan URL; facetas y conteo coherentes; probar reload/back y teclado
- Reversión: Restaurar filtros y navegación actuales
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.
- **Cerrada:** Componente `Breadcrumb.astro` (P02) con `aria-current="page"`, separadores `aria-hidden`, orden DOM correcto. Migrados: `/p/[slug]` (Inicio → Explorar → recurso), `/rutas/[slug]` (reemplaza breadcrumb manual por Inicio → Explorar → Rutas → ruta). Filtros de `/explorar` ya cumplen P03: facetas con conteo, filtros activos con remove, drawer móvil, preservar contexto en búsqueda. 498/498 tests.

## HU-04-01 — Componer portada Knowledge Studio

**EP-04 / I2 · P1 · L**

Como equipo de Iwagé, necesitamos componer portada Knowledge Studio para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S01; K01; D014-05; D014-02; UX-02; V01; V02
- Dependencias: HU-02-02; HU-03-04
- Archivos candidatos: src/pages/index.astro; componentes editoriales
- Aceptación y prueba: Hero editorial, propósitos, seis momentos flexibles, rutas prioritarias, CTA búsqueda, sin cifras ficticias; revisión visual móvil y tareas V01/V02
- Reversión: Restaurar portada anterior; mantener identidad/URLs y gate
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-04-02 — Preparar biblioteca de activos editoriales

**EP-04 / I2 · P1 · M**

Como equipo de Iwagé, necesitamos preparar biblioteca de activos editoriales para cumplir las referencias indicadas sin regresión del producto.

- Referencias: D014-15
- Dependencias: HU-04-01
- Archivos candidatos: public/; inventario de medios; IC-UX-002
- Aceptación y prueba: Fotografías propias con permisos/autoría/alt y optimización; SVG explícitamente ilustrativo; comparar prototipo por intención, no pixel perfect
- Reversión: Retirar medios no aprobados; fallback ilustrativo accesible
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-05-01 — Explorador y biblioteca compacta

**EP-05 / I2 · P1 · L**

Como equipo de Iwagé, necesitamos explorador y biblioteca compacta para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S02; AX02; D014-04; IX01; UX-03; V03
- Dependencias: HU-03-04
- Archivos candidatos: src/pages/explorar.astro; CatalogFilterForm
- Aceptación y prueba: Dos vistas mismo inventario; filtros existentes, URL, paginación, disponibilidad, búsqueda vacía y retorno; pruebas con consultas reales
- Reversión: Restaurar explorador previo; mantener filtros y URLs
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-05-02 — Tarjetas y filas por tipo de conocimiento

**EP-05 / I2 · P1 · M**

Como equipo de Iwagé, necesitamos tarjetas y filas por tipo de conocimiento para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K02; UX-10
- Dependencias: HU-05-01
- Archivos candidatos: src/components/recurso/; explorar.astro
- Aceptación y prueba: Curso/guía/plantilla/formato/encuentro diferenciados con taxonomía real; precio/estado solo de fuente autorizada; no duplicar catálogo
- Reversión: Usar tarjetas actuales
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-06-01 — Ficha orientada a tarea y confianza

**EP-06 / I2 · P1 · L**

Como equipo de Iwagé, necesitamos ficha orientada a tarea y confianza para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S04; K03; P05; AX03; UX-09; V04
- Dependencias: HU-05-02
- Archivos candidatos: src/pages/p/[slug].astro; ResourceProvenance; componentes/recurso
- Aceptación y prueba: Resultado, condiciones, requisitos, contenido y confianza en orden; licencia, versión, madurez y disponibilidad independientes; SEO y redirects canónicos intactos
- Reversión: Revertir layout conservando rutas y ResourceProvenance
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-06-02 — Pertinencia de recomendaciones

**EP-06 / I2 · P1 · M**

Como equipo de Iwagé, necesitamos pertinencia de recomendaciones para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K04; AX04; D014-11; UX-04; V05
- Dependencias: HU-06-01
- Archivos candidatos: servicios recomendaciones existentes; ficha
- Aceptación y prueba: Caso BioCorral con relación justificada; recurso no pertinente no se muestra; vacío honesto; test con catálogo de prueba y datos autorizados
- Reversión: Volver a política anterior segura o suprimir sección
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-06-03 — Acceso, guardado y descarga

**EP-06 / I2 · P0 · M**

Como equipo de Iwagé, necesitamos acceso, guardado y descarga para cumplir las referencias indicadas sin regresión del producto.

- Referencias: P04; K18; IX02; IX03; IX11; J03
- Dependencias: HU-06-01
- Archivos candidatos: EnrollmentDialog; downloads; private-storage; biblioteca
- Aceptación y prueba: ACL, derecho distinto de pago/sesión; descarga autorizada y denegada, guardado idempotente; no URL privada pública; regresión checkout
- Reversión: Revertir presentación conservando ACL y contratos
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-07-01 — Centro de ayuda y orientación contextual

**EP-07 / I2 · P1 · M**

Como equipo de Iwagé, necesitamos centro de ayuda y orientación contextual para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S15; P07; AX09; IX10; UX-13; V12
- Dependencias: HU-06-01
- Archivos candidatos: InlineHelp; api/public/contextual-guides; KH-13
- Aceptación y prueba: Ayuda canónica y retorno a tarea; contenido solo publicado y flag KH-13 respetado; Gina no suplanta experto; fallback real si no disponible
- Reversión: Retirar nuevos enlaces/contexto sin alterar editorial
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-08-01 — Colección y ficha de rutas por objetivo

**EP-08 / I3 · P1 · L**

Como equipo de Iwagé, necesitamos colección y ficha de rutas por objetivo para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S03; K05; J01; J02
- Dependencias: HU-04-01; HU-06-01; HU-01-03
- Archivos candidatos: src/pages/rutas/index.astro; rutas/[slug].astro
- Aceptación y prueba: Objetivo, etapas, requisitos, costo conocido/no conocido y acciones elegibles; rutas viables y bloqueadas; J01/J02 con fixtures
- Reversión: Restaurar colección/ficha manteniendo gate I0.5
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-08-02 — Mapa de ruta y dependencias

**EP-08 / I3 · P1 · M**

Como equipo de Iwagé, necesitamos mapa de ruta y dependencias para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K06
- Dependencias: HU-08-01
- Archivos candidatos: rutas/[slug]; componentes de mapa
- Aceptación y prueba: Nodos requeridos/opcionales, bienes/servicios/recursos según dominio; explicación del gate sin recalcular decisión en cliente; V06 runtime
- Reversión: Restaurar mapa previo manteniendo gate y aviso
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-09-01 — Aula y estaciones adaptables

**EP-09 / I3 · P1 · L**

Como equipo de Iwagé, necesitamos aula y estaciones adaptables para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S06; K08; IX05
- Dependencias: HU-03-02; HU-08-01
- Archivos candidatos: src/pages/aula/; components/aula/
- Aceptación y prueba: Temario, lectura, herramientas contextuales, modo enfoque móvil y retorno; progreso/entrega desde fuente real; regresión KH-05
- Reversión: Revertir composición, no mutar avance
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-09-02 — Actividades aplicadas y metodología experimental

**EP-09 / I3 · P1 · M**

Como equipo de Iwagé, necesitamos actividades aplicadas y metodología experimental para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K09; AX13; D014-10; IX13; V17
- Dependencias: HU-09-01
- Archivos candidatos: aula; hitos-proyecto; entregas-practicas; recursos
- Aceptación y prueba: Actividades pueden orientar hipótesis, ensayo acotado, reflexión y decisión sin motor persistido nuevo; no obligar a experimentar ni habilitar escalamiento automático; V17 parcial pedagógico, verificar capacidad real
- Reversión: Retirar orientación nueva si no cabe en modelo; no crear entidades
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-09-03 — Distinguir aprendizaje, ejecución y verificación

**EP-09 / I3 · P1 · M**

Como equipo de Iwagé, necesitamos distinguir aprendizaje, ejecución y verificación para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K07; AX10; D014-09; UX-14; V13
- Dependencias: HU-09-01
- Archivos candidatos: canCloseLogro; hitos; aula; componentes progreso
- Aceptación y prueba: Tres medidas con unidad y denominador; servidor conserva regla de cierre 422 y hitos; estado desconocido no es 0; V13 runtime
- Reversión: Restaurar indicador previo sin alterar PED-01
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-10-01 — Mi espacio y siguiente acción

**EP-10 / I4 · P1 · L**

Como equipo de Iwagé, necesitamos mi espacio y siguiente acción para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S14; K17; AX11; V15; J05; D014-03
- Dependencias: HU-09-03
- Archivos candidatos: src/pages/mi-aprendizaje/index.astro; nextActions
- Aceptación y prueba: Acción elegible, motivo, bloqueos, proyectos y retorno; no CTA que exceda derechos; V15 con estado interrumpido
- Reversión: Retirar widget, mantener dashboard existente
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-10-02 — Biblioteca personal y licencias

**EP-10 / I4 · P1 · M**

Como equipo de Iwagé, necesitamos biblioteca personal y licencias para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S17
- Dependencias: HU-10-01; HU-06-03
- Archivos candidatos: mi-aprendizaje/licencias; guardados
- Aceptación y prueba: Distinguir guardado, adquirido, vigente/expirado; consultar/descargar solo si autorizado; J03 y estado vacío
- Reversión: Restaurar vistas previas sin alterar grants
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-10-03 — Mapa personal de ejecución

**EP-10 / I4 · P1 · M**

Como equipo de Iwagé, necesitamos mapa personal de ejecución para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S07
- Dependencias: HU-10-01; HU-08-02
- Archivos candidatos: proyectos-usuario; rutas hydrated; K07
- Aceptación y prueba: Siguiente acción, hitos y estado real; no subsistema experimental ni seguimiento operativo paralelo; diferenciar avance de implementación
- Reversión: Retirar vista nueva, conservar proyectos y registros
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-11-01 — Bitácora contextual con capacidades existentes

**EP-11 / I4 · P1 · L**

Como equipo de Iwagé, necesitamos bitácora contextual con capacidades existentes para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S08; K14; V18
- Dependencias: HU-09-02; HU-10-01
- Archivos candidatos: entregas-practicas; hitos-proyecto; metadata_json; APIs evidencia
- Aceptación y prueba: Registrar observación/decisión/evidencia solo si campos y ACL lo soportan; mostrar origen, visibilidad y confirmación; V18 parcial; si no hay soporte, diferir brecha documentada sin inventar persistencia
- Reversión: Retirar interfaz, no borrar datos; conservar acceso existente
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-11-02 — Revisión de evidencia y consentimiento

**EP-11 / I4 · P0 · L**

Como equipo de Iwagé, necesitamos revisión de evidencia y consentimiento para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K15; P08; IX06; IX12; V14; J07
- Dependencias: HU-11-01
- Archivos candidatos: portafolio; consentimiento.ts; APIs evidencia
- Aceptación y prueba: Entrega, revisión, autorización y publicación separadas; revocación visible y efectiva según contrato; ACL cruzada, adjuntos, registro privado y test usuario no autorizado
- Reversión: Ocultar nueva UI, mantener API/ACL y canal real de revocación
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-12-01 — Acompañamiento y sesiones

**EP-12 / I4 · P1 · M**

Como equipo de Iwagé, necesitamos acompañamiento y sesiones para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S09; K16; IX08; J06
- Dependencias: HU-10-01
- Archivos candidatos: mi-aprendizaje/acompanamiento; booking saga
- Aceptación y prueba: Oferta, modalidad, disponibilidad y solicitud distinta de confirmación; fallo de agenda no crea cita ficticia; fixtures KH-11
- Reversión: Restaurar interfaz sin tocar reservas
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-12-02 — Continuidad de cuenta y destinos

**EP-12 / I4 · P0 · L**

Como equipo de Iwagé, necesitamos continuidad de cuenta y destinos para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S12; P06; AX07; IX07; IX09; D014-12; UX-07; V08
- Dependencias: HU-12-01
- Archivos candidatos: auth/login; go/[slug]; portal-auth; buildReservasPortalUrls
- Aceptación y prueba: SSO, destino/propósito, retorno allowlist, sesión expirada, denegación y recuperación; no cuenta duplicada ni open redirect
- Reversión: Restaurar UI manteniendo SSO/allowlist
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-12-03 — Checkout, retorno y reservas

**EP-12 / I4 · P0 · L**

Como equipo de Iwagé, necesitamos checkout, retorno y reservas para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S13; V09; J04
- Dependencias: HU-12-02; HU-06-03
- Archivos candidatos: EnrollmentDialog; Wompi sandbox; entitlements; reservas
- Aceptación y prueba: Prueba aprobado/pendiente/rechazado/revocado y retorno con acceso solo por grant vigente; reserva solicitada≠confirmada; sin dinero real
- Reversión: Restaurar UI transaccional, conservar derechos y outbox
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-13-01 — Comunidad y encuentros

**EP-13 / I4 · P1 · M**

Como equipo de Iwagé, necesitamos comunidad y encuentros para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S10; UX-06; V07
- Dependencias: HU-12-01; HU-07-01
- Archivos candidatos: src/pages/comunidad; encuentros
- Aceptación y prueba: Disponibilidad y estados vacíos honestos; rutas hacia encuentros reales; sin inventar comunidad
- Reversión: Restaurar vista y navegación previa
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-13-02 — Portafolio público y casos

**EP-13 / I4 · P1 · M**

Como equipo de Iwagé, necesitamos portafolio público y casos para cumplir las referencias indicadas sin regresión del producto.

- Referencias: S11
- Dependencias: HU-11-02; HU-13-01
- Archivos candidatos: src/pages/portafolio; portafolio/[id]
- Aceptación y prueba: Solo evidencias autorizadas y publicadas; autoría/permiso/versión y vacío útil; prueba despublicación/revocación
- Reversión: Retirar presentación nueva sin restaurar contenido revocado
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-14-01 — Accesibilidad incremental

**EP-14 / Transversal · P1 · L**

Como equipo de Iwagé, necesitamos accesibilidad incremental para cumplir las referencias indicadas sin regresión del producto.

- Referencias: AX08; D014-14; UX-11; V10
- Dependencias: HU-00-03
- Archivos candidatos: todas las superficies; herramientas a11y
- Aceptación y prueba: Teclado, foco, contraste, zoom/reflow 320, controles táctiles, lector de pantalla y axe; revisión manual por incremento, no declarar AA solo por axe
- Reversión: No liberar superficie con barreras críticas; restaurar versión accesible
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-14-02 — Rendimiento y recuperación en campo

**EP-14 / Transversal · P1 · L**

Como equipo de Iwagé, necesitamos rendimiento y recuperación en campo para cumplir las referencias indicadas sin regresión del producto.

- Referencias: UX-12; V11
- Dependencias: HU-00-03
- Archivos candidatos: assets; Astro; formularios; pruebas red
- Aceptación y prueba: Medir LCP/INP/CLS, JS y red lenta; sin falso guardado offline; recuperar formularios según soporte; no PWA nueva implícita
- Reversión: Retirar fuentes/assets pesados o interacción defectuosa
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-15-01 — Validación integral y cobertura final

**EP-15 / I5 · P0 · L**

Como equipo de Iwagé, necesitamos validación integral y cobertura final para cumplir las referencias indicadas sin regresión del producto.

- Referencias: D014-13
- Dependencias: HU-04-02; HU-05-02; HU-06-02; HU-07-01; HU-08-02; HU-09-02; HU-10-02; HU-10-03; HU-11-02; HU-12-03; HU-13-02; HU-14-01; HU-14-02
- Archivos candidatos: tests; e2e; staging; matrices
- Aceptación y prueba: Todos escenarios aplicables con evidencia atribuible; V17/V18 parcial y exclusiones explícitas; sin fallos críticos; pruebas usuarios y auditoría WCAG
- Reversión: Bloquear release; corregir y repetir
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-15-02 — Liberación, rollback y monitoreo

**EP-15 / I5 · P0 · M**

Como equipo de Iwagé, necesitamos liberación, rollback y monitoreo para cumplir las referencias indicadas sin regresión del producto.

- Referencias: Liberación y gobierno
- Dependencias: HU-15-01
- Archivos candidatos: runbooks; CI/CD existente; staging
- Aceptación y prueba: Candidato SHA e imágenes, aprobación G014-5, smoke, alertas, reversión ensayada y gate readiness intacto; seguimiento G014-6
- Reversión: Revertir a candidato seguro o desactivar flujo afectado sin bypass
- Responsable sugerido: QA + Técnica
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

## HU-15-03 — Cierre DEC-EXP y propuesta discovery

**EP-15 / I5 · P2 · M**

Como equipo de Iwagé, necesitamos cierre DEC-EXP y propuesta discovery para cumplir las referencias indicadas sin regresión del producto.

- Referencias: K10; K11; K12; K13
- Dependencias: HU-15-02
- Archivos candidatos: acta; repos Granja Iwagé y Conocimiento (discovery futuro)
- Aceptación y prueba: Recordar al promotor: evaluar hipótesis/variables/tratamientos/iteraciones/criterios persistidos y dueño de dominio; exclusión formal del release; ADR independiente si procede
- Reversión: No se implementa subsistema ni se modifica repo de otro producto
- Responsable sugerido: QA + Diseño/Dominio
- Evidencia: SHA, comando/fixture, resultado esperado/observado, captura o log sanitizado, decisión de gate.

---

## Cierre de incrementos

### I1 — IDS y primitivos accesibles (completado)
- HU-03-01 a HU-03-04 cerradas
- Commit: `3031e43` — KH-14.2 HU-03-03 y HU-03-04: tablas accesibles, progress ARIA, breadcrumb P02
- SHA backlog: `98eb9ae`

### I2 — Portada, explorador y ficha editorial (completado)
- HU-04-01 a HU-06-03 cerradas
- Commit: `74245da` — KH-14.2 HU-04-01 y HU-05-01: portada editorial con rutas y búsqueda, explorador con vista lista y paginación
- Commit: `b09e582` — KH-14.2 HU-05-02: tarjetas y filas diferenciadas por tipo de recurso
- Commit: `8856dbd` — KH-14.2 HU-06-01: ficha orientada a tarea — requisitos y contexto antes del contenido

### I3 — Rutas y aula adaptable (completado)
- HU-08-01 a HU-09-03 cerradas
- Commit: `bc5635b` — KH-14.2 HU-08-01: breadcrumb P02 en colección y ficha de rutas
- Commit: `7db613e` — KH-14.2 HU-08-02: criticidad visible en nodos del mapa de ruta
- Commit: `661c452` — KH-14.2 HU-09-01/02/03: aula con tres medidas de progreso (aprendizaje/ejecución/verificación), estado desconocido no es 0%
- Suite: 452/452 pruebas sin fallos

### I4 — Espacio personal, bitácora y continuidad transaccional (completado)

Tres historias requirieron cambios de código; las siete restantes se verificaron contra los criterios de
aceptación y se cerraron sin tocar el código, dejando evidencia de la capacidad real que ya existía.

**HU-10-01 — Mi espacio y siguiente acción (implementada)**
- Commit: `e474712`
- `src/lib/learning-dashboard.mjs`: `getLearningHighlights()` ahora recibe `nextLessonByProgSlug` y resuelve la
  siguiente lección **no completada** (antes enlazaba siempre a la primera). Añade `motivo` contextual
  (comienza/retoma/completado) y `ajustesPendientes`.
- `src/pages/mi-aprendizaje/index.astro`: construye el mapa `nextLessonByProgSlug` recorriendo módulos/lecciones y
  descartando las que ya figuran como `estado === 'completada'` en `progresos`. El título de pendientes distingue
  «Entregas con ajustes pendientes» (estado interrumpido, V15).
- Criterio «no CTA que exceda derechos»: el enlace se deriva de matrículas con `accesoVigente`.

**Historias verificadas sin cambios (capacidad ya existente)**

| Historia | Superficie verificada | Criterio confirmado |
| --- | --- | --- |
| HU-10-02 | `src/pages/mi-aprendizaje/licencias.astro` | Distingue guardado / adquirido / vigente / expirado; descarga condicionada a autorización; estado vacío propio |
| HU-10-03 | `src/pages/mi-aprendizaje/proyectos.astro` | Tablero de 5 etapas diferenciadas, hitos, pulso semanal e insignias; avance de implementación separado de avance de aprendizaje |
| HU-11-01 | `src/pages/api/aula/entregas.ts` + `src/lib/private-storage.mjs` | **Corregida** — los campos y el ACL ya existían, pero la bitácora no mostraba origen ni visibilidad. Ahora `aula/[programa]/[leccion].astro` renderiza origen (`ENTREGA_ORIGEN_LABELS`), visibilidad (`ENTREGA_PRIVACY_LABELS`) y enlace de gestión; la confirmación ya se mostraba como badge de `estado_revision` |
| HU-11-02 | `api/mi-aprendizaje/evidencias/consentimiento.ts`, `api/portafolio/evidencias/[entregaId]/archivo.ts`, `portafolio/[id].astro` | Entrega / revisión / autorización / publicación separadas; revocación efectiva (el portafolio filtra por `privacidad` + `estado_revision` y el endpoint de adjunto responde 403 al revocarse); almacenamiento privado; validación de titularidad |
| HU-12-01 | `src/pages/mi-aprendizaje/acompanamiento.astro` | Oferta, modalidad y saldos por adquisición; reserva gobernada por `KH11_BOOKING_ENABLED`; `en_revision` ≠ `confirmada`; fallo de agenda degrada a aviso sin crear cita ficticia; reconciliación disponible |
| HU-12-02 | `src/lib/portal-auth.ts`, `src/lib/hmac.mjs`, `src/pages/api/auth/ir-portal.ts` | SSO firmado con nonce anti-replay; `sanitizeRedirectPath()` rechaza rutas absolutas, `//` y `\`; `upsertEstudiante()` + `resolveIdentityCandidate()` evitan cuenta duplicada; recuperación por magic link |
| HU-12-03 | `src/pages/api/checkout/iniciar.ts`, `src/lib/kh11-commerce-core.mjs` | Gate de readiness y de oferta en servidor; preventa y acompañamientos bloqueados por flag; snapshot KH-11 firmado con HMAC; reserva creada como solicitud, no como confirmación |
| HU-13-01 | `src/pages/comunidad/index.astro`, `src/lib/comunidad-tabs-core.mjs`, `src/lib/kh-comunidad-core.mjs` | Disponibilidad real (`cuposDisponibles` solo se muestra si no es `null`); tres `EmptyState` honestos con alternativa real (encuentros, contribuciones, directorio); rutas hacia encuentros reales con `externalBooking`; contenido solo de colecciones reales filtradas por moderación/publicación — sin comunidad inventada. **Dependencia HU-07-01: ahora en implementación (superficie pública `/ayuda`)** |
| HU-13-02 | `src/lib/kh-portfolio-core.mjs`, `src/pages/portafolio/[id].astro` | **Corregida** — la despublicación ya era efectiva en el core (`isEntregaPublicPortfolioEligible` invalida cuando `revokedAt >= grantedAt`), pero la versión del recurso no se mostraba. Ahora el caso detallado resuelve programa → recurso-conocimiento → `version-recurso` vigente y muestra `Versión v{semver}`; si la cadena no existe no se inventa valor. Autoría diferenciada y vacío útil ya existían |

- Suite: 452/452 pruebas sin fallos (`npm test`, `node --test tests/*.test.mjs`)
- Build: `npx astro build` completo sin errores

---

## Reconciliación contra código (2026-12-08)

`docs/` es procedencia, no fuente de verdad. El estado real de cada historia se verificó contra `src/`, `strapi/`
y `tests/`, no contra el texto de este backlog.

**Divergencia de fuentes (resuelta el 2026-12-08):** las 40 filas de `PM-03-Backlog.csv` estaban marcadas
«Propuesto — no autorizado» mientras esta sección y los cierres de incremento declaraban I1–I4 cerrados. La
autorización real provino de la instrucción de ejecución ligera I1→I5 en sesión, no del CSV. Se reconcilió la
columna `estado` del CSV contra el estado real verificado (vocabulario: Baseline ejecutado / Implementada /
Cerrada / En implementación / Verificada sin cambios / Corregida / Parcial / No implementada / No iniciada),
preservando las otras 12 columnas. Ahora ambas fuentes coinciden; ante conflicto, mandan el código y los tests.

### Estado reconciliado por historia

| Historia | Inc. | Estado real | Evidencia |
| --- | --- | --- | --- |
| HU-00-01 / 02 / 03 | I0 | Baseline ejecutado, sin cierre documentado | `_archivo-evidencia/tmp-ux/` (capturas, inventarios; antes `.tmp-ux/` en el repo); suite y build verificados en cada incremento |
| HU-01-01 | I0.5 | Implementada | Contrato de readiness en `kh12-routes-core.mjs` / `kh12-commerce-core.mjs` |
| HU-01-02 | I0.5 | Implementada | `ped01_readiness_required` (409) en `api/mi-aprendizaje/rutas.ts` |
| HU-01-03 | I0.5 | Implementada | Manejo del código en `rutas/[slug].astro` |
| HU-02-01 … HU-03-04 | I1 | Cerradas | `3031e43` |
| HU-04-01 … HU-06-03 | I2 | Cerradas | `74245da`, `b09e582`, `8856dbd` |
| **HU-07-01** | I2 | **En implementación** | Superficie pública `/ayuda` + artículo canónico; ver abajo |
| HU-08-01 … HU-09-03 | I3 | Cerradas | `bc5635b`, `7db613e`, `661c452` |
| HU-10-01 | I4 | Implementada | `e474712` |
| HU-10-02 / HU-10-03 | I4 | Verificadas sin cambios | `licencias.astro`, `proyectos.astro` |
| HU-11-01 | I4 | **Corregida** | Origen + visibilidad en bitácora de aula |
| HU-11-02 | I4 | Verificada sin cambios | Consentimiento, ACL de adjunto, revocación efectiva |
| HU-12-01 / 02 / 03 | I4 | Verificadas sin cambios | Acompañamiento, SSO/allowlist, checkout |
| HU-13-01 | I4 | Verificada sin cambios | Comunidad; dependencia HU-07-01 ahora satisfecha |
| HU-13-02 | I4 | **Corregida** | Versión del recurso en caso detallado |
| **HU-14-01** | Transversal | **Parcial** | Ver abajo |
| **HU-14-02** | Transversal | **Implementada (laboratorio)** | Lab CWV LCP/CLS/INP + red lenta y guardas offline/no-PWA; RUM diferido (ver abajo) |
| **HU-15-01** | I5 | **En implementación (matriz + guardas)** | Matriz V01–V18 atribuible + guardia antifabricación; suite verde (708); residuales manuales → G014-4 Condicional (ver abajo) |
| HU-15-02 / 03 | I5 | No iniciadas | Dependencias con brechas; HU-15-02 depende de HU-15-01 |

### HU-07-01 — Centro de ayuda y orientación contextual: en implementación

Antes de esta iteración no existía superficie pública de ayuda: `REC-01-Inventario.csv` marcaba S15 «Existe
parcial» («Solo para operacion/studio. No hay superficie pública de ayuda centralizada») y `REC-02-Cobertura.csv`
repetía «Solo operador. No público». La capa editorial KH-13 (`articulo-editorial` + `revisiones-articulo`) ya
estaba implementada (proyección pública con `proyeccionPermitida`, URL canónica `canonicalUrl`), pero
`/articulos/{familia}/{slug}` daba 404 (no existía la página) y no había índice `/ayuda`.

Superficie pública construida reutilizando la editorial KH-13, sin duplicarla:

- `src/lib/kh13-help-core.mjs` — capa de presentación: familias (`ayuda`, `politica`, `glosario`), proyección de
  artículo y agrupación. Sin reglas de negocio ni persistencia nuevas.
- `src/pages/ayuda/index.astro` — Centro de Ayuda público: lista artículos `publicada`+`es_vigente` agrupados por
  familia, con retorno a tarea (`?volver=` sanitizado con `sanitizeRedirectPath`) y fallback real.
- `src/pages/articulos/[familia]/[slug].astro` — página canónica del artículo (antes 404). Misma puerta
  `proyeccionPermitida` que la API pública; renderiza `cuerpo` con `renderRichHtmlForAula`, muestra revisión nº y
  huella (`digest`); 404 honesto cuando no está publicado o el flag está apagado.
- `src/components/shells/ShellFrame.astro` — enlace «Ayuda» estable en el pie (IC-UX-003 §6).

Criterios de aceptación cubiertos en código: ayuda canónica ✓, retorno a tarea ✓, contenido solo publicado + flag
KH-13 (`KH13_EDITORIAL_PUBLIC_ENABLED`) ✓, «Gina no suplanta experto» (nota de confianza en ambas páginas) ✓,
fallback real si no disponible ✓.

Pendiente para que sirva contenido real (por eso «en implementación» y no «cerrada»): poblar y publicar artículos
en `revisiones-articulo` y habilitar `KH13_EDITORIAL_PUBLIC_ENABLED=true`. Sin eso, la superficie muestra el
estado honesto «Estamos preparando el Centro de Ayuda».

### HU-14-01 — Accesibilidad incremental: parcial

Trabajo real verificado: `tests/tema-contraste.test.mjs`, `tests/ui-hero-contrast.test.mjs`,
`tests/e2e/hero-contrast.spec.ts` (contraste píxel a píxel sobre imagen + scrim, umbral ≥ 4.5:1),
`tests/e2e/ficha-verificacion.spec.ts`, y axe `wcag2a`/`wcag2aa` en `tests/e2e/public-flows.spec.ts` y
`tests/e2e/operations-flows.spec.ts`.

Sin evidencia de: prueba con lector de pantalla ni verificación de zoom/reflow a 320 px más allá del nombre del
spec `responsive-a11y.spec.ts`. El criterio exige además revisión manual por incremento y advierte explícitamente
«no declarar AA solo por axe».

### HU-14-02 — Rendimiento y recuperación en campo: implementada (nivel laboratorio)

Criterio: medir LCP/INP/CLS con JS y red lenta; sin falso guardado offline; recuperar formularios según
soporte; no PWA nueva implícita.

Qué había realmente en código antes de esta iteración (verificado, no asumido):

- **La recuperación de formularios y la honestidad offline ya existían** en el aula
  (`src/pages/aula/[programa]/[leccion].astro` + `src/lib/aula-offline-core.mjs`): `restoreLocalDraft` restaura
  el borrador al cargar; `savePartialProgress` escribe en `localStorage` y muestra «Sin conexión · avance
  guardado en este dispositivo» cuando `navigator.onLine === false` o la respuesta no es `ok`, y SOLO afirma
  «Avance sincronizado ✓» (tono `success`) tras una 2xx. No había ninguna prueba que protegiera esos invariantes.
- **No había medición de rendimiento** (ni `web-vitals`, ni `PerformanceObserver`, ni prueba de red lenta).

Esta iteración aporta la evidencia y las guardas, sin subsistema nuevo ni despliegue en producción:

- `tests/hu14-02-performance-recovery-playwright.test.mjs` — mide **LCP/CLS/INP** sobre el SSR aislado con
  `PerformanceObserver` NATIVOS (sin librería ni runtime de analítica desplegado) y ejercita **red lenta** con
  CDP `Network.emulateNetworkConditions` (Slow 3G) sobre `/ayuda`. Valores observados en esta máquina (4 núcleos,
  calentando el SSR para medir render en estado estable): LCP ≈ 1400–2600 ms, CLS = 0.0000, INP ≈ 128–312 ms,
  todos dentro de los presupuestos (LCP ≤ 3000 ms, CLS ≤ 0.10, INP ≤ 500 ms = frontera «Poor» de CWV). Bajo red
  lenta `/ayuda` conserva encabezado, nota de confianza y su fallback honesto, sin errores JS ni respuestas ≥500.
- `tests/hu14-02-static-guards.test.mjs` — cuatro guardas deterministas (corren siempre, sin navegador ni build):
  (1) no hay service worker ni manifest → no PWA implícita; (2) viewport responsive y cero fuentes web/`@font-face`
  → la base medida que sostiene CLS≈0; (3) el aula solo afirma «sincronizado» tras `res.ok` y todo estado offline
  es `warning` → sin falso guardado offline; (4) persistencia + restauración del borrador con claves estables
  (`buildAulaDraftKey`) → recuperación de formularios según soporte.

**Hallazgo de la medición**: las tipografías son stacks del sistema (`Iowan Old Style`, Georgia… en
`src/styles/tokens.css`), no fuentes web; no existe intercambio de fuente que empuje CLS. `Fraunces/Manrope` (HU
de branding) sigue sin adoptarse, lo que mantiene libre el presupuesto LCP que ese criterio condicionaba.

**Residual deliberado (no brecha del criterio)**: la medición en campo (RUM con usuarios reales) corresponde a
otra iniciativa según el ADR de KH-14 («las mejoras de rendimiento y seguridad se entregan en una iniciativa
aparte»); el mandato de este epic excluye subsistemas nuevos y despliegue, por lo que la medición es de
laboratorio. Decidir cerrar del todo (añadir RUM) queda en el responsable.

**Verificación (2026-12-08)**: `node --test --test-concurrency=1 tests/*.test.mjs` sobre el SSR compilado → 690
pruebas, **0 fallos, 0 omitidas** (duración ≈ 8 min). Los 6 casos nuevos de HU-14-02 (4 guardas estáticas + 2 de
navegador) pasan; en la corrida la métrica observada fue LCP=1240 ms, CLS=0.0000, INP=176 ms. La batería ejecutada
en paralelo (valor por defecto de `node --test`) sí produjo fallos intermitentes en este equipo de 4 núcleos por
contención al arrancar varios servidores SSR + Chromium a la vez (`waitForServer` > 15 s); no son defectos de
código: en serie todo queda verde. La línea «452/452» de iteraciones anteriores queda desactualizada tras añadir
estas pruebas; el número real y auditable es el de la corrida anterior.

### Dependencias hacia I5 (estado tras esta iteración)

- **HU-07-01** pasa a «en implementación»: la superficie pública ya existe y cumple los criterios; queda pendiente
  contenido editorial publicado + flag para servir artículos. La dependencia de **HU-13-01** queda satisfecha.
- **HU-14-02** pasa a **Implementada (laboratorio)**: la medición CWV (LCP/CLS/INP) y el comportamiento bajo red
  lenta ya están fijados como prueba, y las guardas deterministas protegen el no-falso-guardado-offline, la
  recuperación de formularios y el no-PWA. El único residual es el RUM en campo, diferido a otra iniciativa por el
  ADR (no es brecha del criterio). **HU-14-01** sigue **parcial** (falta revisión manual accesibilidad por
  incremento). **HU-15-01** declara depender de las tres: ahora HU-14-02 aporta evidencia de laboratorio; la
  brecha transversal pendiente queda en la revisión manual de HU-14-01, que debe completarse o excluirse
  formalmente antes de cerrar I5.

### HU-15-01 — Validación integral y cobertura final: en implementación (matriz + guardas automatizadas)

Criterio: todos los escenarios aplicables con evidencia atribuible; V17/V18 parcial y exclusiones explícitas;
sin fallos críticos; pruebas de usuarios y auditoría WCAG. Esta historia no añade funciones de producto: es la
**puerta de validación** (gate G014-4 «regresión integral aplicable, seguridad, accesibilidad manual+automatizada,
rendimiento; sin críticos»). Su entregable honesto es una matriz de evidencia reproducible y un contrato que
impide fabricar conformidad, no más código de la app.

Qué se construyó en esta iteración (sin subsistema nuevo, sin desplegar producción ni tocar staging):

- `docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5/matriz-validacion.csv` — matriz V01–V18 con las seis columnas del
  contrato de evidencia de PM-06 (escenario, HU, capa automatizada, parte manual, estado, exclusión/NA). Estado
  resultante: **10 PASS + 8 PARCIAL = 18** escenarios. Ninguno se marca PASS si tiene componente manual o
  diferido; eso queda como PARCIAL con la exclusión escrita (p. ej. V17/V18 → motor persistido K11 excluido por
  DEC-EXP; V11 → RUM en campo diferido por ADR; V10 → «no declarar AA solo por axe»).
- `tests/hu15-01-cobertura-validacion.test.mjs` — **8 guardas deterministas** que auditan la matriz contra el
  filesystem real (corren siempre, sin app ni navegador): los 18 V están presentes y sin duplicados; estados solo
  del vocabulario normativo (PASS/PARCIAL/NOT_RUN/NA); ningún escenario con parte manual puede ser PASS; toda capa
  citada existe en `tests/`; V06 (bloqueante) queda cubierto; V17/V18 conservan la exclusión K11 y no son PASS;
  V10/V11 no se inflan a PASS. Se verificó su poder destructivo: al pintar V01=PASS con parte manual, la guarda 3
  falla; al citar un archivo inexistente o romper el ancho, el módulo falla en cascada (fail-closed).
- `docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5/scripts/gen-evidencias-i5.sh` — regenera build + suite completa
  **en serie** y archiva logs fechados con procedencia (SHA, comando, entorno, conteos) e índice SHA-256, mismo
  idioma que `evidencias/i0.5/scripts/gen-evidencias-i05.sh`.

Evidencia de esta corrida (reproducible con el script): `npm run build` → **exit 0** (solo avisos de
deprecación de vite, preexistentes). `node --test --test-concurrency=1 tests/*.test.mjs` → **708 pruebas, 0
fallos, 0 omitidas, 35 suites** (~286 s; Node v22.23.4, nproc 4). Los casos de HU-14-02 (84–88) y HU-15-01
(89–96) pasan. SHA de referencia al capturar `fafac265`; el árbol de trabajo llevaba además cambios KH-13 de una
sesión paralela (no forman parte de este commit), por eso el conteo (708) difiere del verde previo (690 en
`5218406`).

**Residual que bloquea el PASS completo de G014-4 (NO es NOT_RUN disfrazado de verde):** la propia aceptación
pide «pruebas de usuarios y auditoría WCAG», que son inherentemente humanas y no automatizables aquí:

- Prueba moderada con usuario (V01, V07) — requiere sesión con participante real; sin ella, PARCIAL.
- Auditoría WCAG con lector de pantalla, teclado, zoom y reflow a 320 px (V10) — la parte automatizable queda
  **verde y reproducible**: barrido axe sobre 14 superficies × anchos (320/390/768/1280) en el harness aislado →
  **48 cargas, 0 violaciones WCAG2 A/AA** (`evidencias/i5/v10-axe-2026-12-08.txt`). El barrido destapó 2 defectos
  **reales** ya corregidos: `aria-pressed` inválido sobre `<a>` en el filtro de `/operacion/gobernanza` (→ `aria-current`)
  y `.ui-table-wrap` desplazable no enfocable (→ `tabindex=0 role=region aria-label`). El único residual es la escucha
  humana con lector de pantalla (axe no declara AA, PM-06): un spot-check breve, no un subsistema.
- Nota honesta del barrido: `/mis-cursos` (302 → `/mi-aprendizaje`) barrido **anónimo** rebota al login externo de
  reservas (dominio del store, no del portal KH-14). El script lo descarta con guarda off-origin y no lo imputa.
- Regresión en vivo sobre staging con Wompi sandbox (V09, V16) — los contratos corren en el laboratorio; el flujo
  real no se ejecuta sin entorno de staging ni cuenta de prueba (mandato: no producción, no transacción real).
- RUM p75 en campo (V11) y motor persistido de experimentación K11 (V17/V18) — diferidos por ADR/DEC-EXP.

Decisión del gate: **G014-4 = CONDICIONAL** (regresión automatizada integral verde + matriz atribuible blindada;
los tramos manuales quedan como acción explícita del responsable QA+Técnica antes del release, no como PASS). El
cierre total de HU-15-01 exige que el promotor ejecute (o excluya formalmente con justificación) los cuatro
residuales; hasta entonces la historia queda **en implementación**, coherente con «NOT_RUN y NA no son PASS».

Los residuales están convertidos en una rúbrica breve de repasos propios de release (no comités ni subsistemas)
en `evidencias/i5/rubrica-cierre-g014-4.md`: 3 comprobaciones ejecutables (dogfooding V01/V07, escucha con lector
V10, compra live sandbox V09/V16) + V11 confirmado como exclusión por `BASELINE.md` §6. Al marcarlas con fecha y
sin críticos, G014-4 pasa a PASS y HU-15-01 a «Aceptada».

### Correcciones aplicadas en esta reconciliación

- **HU-11-01** — `aula/[programa]/[leccion].astro` ahora muestra origen y visibilidad de la entrega junto a la confirmación, con enlace de gestión a `/mi-aprendizaje/proyectos`. Se añadió `ENTREGA_ORIGEN_LABELS` y se reutiliza `ENTREGA_PRIVACY_LABELS` de `kh-portfolio-core.mjs`.
- **HU-13-02** — `portafolio/[id].astro` resuelve programa → `recurso-conocimiento` → `version-recurso` vigente y muestra `Versión v{semver}` en las insignias de procedencia. Si la cadena no existe, no se inventa valor.

### Iteración 2026-12-08 — HU-07-01 y reconciliación del CSV

- **HU-07-01** — superficie pública de ayuda construida sobre la editorial KH-13 (detalle arriba): `/ayuda`,
  artículo canónico `/articulos/{familia}/{slug}`, nota de confianza y retorno a tarea.
- **`PM-03-Backlog.csv`** — columna `estado` reconciliada contra el estado real (antes 40 filas «Propuesto — no
  autorizado»); las otras 12 columnas quedaron intactas.

Suite tras todos los cambios: 452/452 sin fallos. Build sin errores.

### Iteración 2026-12-08 — HU-14-02 (laboratorio) y HU-15-01 (validación integral)

- **HU-14-02** → Implementada (laboratorio): lab CWV LCP/CLS/INP + red lenta y guardas offline/no-PWA
  (`tests/hu14-02-*.test.mjs`); commit `5218406`; RUM en campo diferido por el ADR.
- **HU-15-01** → En implementación: matriz V01–V18 atribuible (`evidencias/i5/matriz-validacion.csv`) + guardia
  antifabricación (`tests/hu15-01-cobertura-validacion.test.mjs`); gate **G014-4 Condicional** (verde automatizado;
  pruebas con usuario, auditoría WCAG manual, staging live y RUM quedan NOT_RUN explícito).
- Suite actual tras estos tests: **708 pruebas · 0 fallos · 0 omitidas** (serie, `fafac265`); build exit 0. La
  cifra «452/452» de la sección anterior queda como procedencia de su propia iteración; el número auditable hoy es
  el de `evidencias/i5/regresion-2026-12-08.txt`.

# Apéndice A — Dependencias KH-13 verificadas en ejecución

Medido el 2026-12-08 sobre la rama `kh14.2-i1` (commit 7f3277c). KH-13 está en 2 de 13 fases
(`docs/kh-13/README.md:15`): 13.0 y 13.1 ejecutadas, 13.2–13.12 no iniciadas. Este apéndice no abre
subsistema ni reconciliación nueva: fija qué se puede consumir hoy y qué historia queda bloqueada.

**Frontera de archivos para evitar colisión con `kh13-1-r1-endurecimiento`** (35 archivos en su diff,
verificado con `git diff --name-only main..kh13-1-r1-endurecimiento`): KH-14.2 no edita
`src/lib/kh13-*`, `src/lib/editorial-auth.ts`, `src/pages/api/**/editorial/**`,
`src/pages/api/public/articulos/**`, `src/components/editorial/**`,
`strapi/src/api/{articulo,revision}-articulo/**` ni `tests/kh13-*.test.mjs`.

| Capacidad | Estado verificado | Evidencia | Consecuencia en KH-14.2 |
| --- | --- | --- | --- |
| Modelo, ciclo de vida, ACL y auditoría editorial (13.1) | Disponible | `node --test tests/kh13-*.test.mjs` → 63/63; `src/lib/kh13-editorial-core.mjs` (203 L) | Se reutiliza el contrato; no se reimplementa |
| Contenido editorial publicado | **Cero** | `select count(*)` en la BD Strapi de producción: `articulos_editoriales=0`, `revisiones_articulo=0` | EP-04/05/06 no tienen datos editoriales que mostrar: vacío honesto, nunca relleno |
| Lector público `/articulos/{familia}/{slug}` | **No existe la página** | `canonicalUrl()` en `kh13-editorial-taxonomia.mjs:46`; sin ruta equivalente en `src/pages` | KH-14.2 no enlaza artículos: la URL canónica es pendiente de KH-13 |
| Proyección API de un artículo | Existe pero apagada | `KH13_EDITORIAL_PUBLIC_ENABLED=false` en `formacion_web`, `.env.example:24`, `docker-compose.staging.yml:117` | Ningún flujo KH-14 depende de la API pública editorial |
| Colección, facetas y búsqueda editorial (13.2) | **No implementada** | Solo `api/public/articulos/[familia]/[slug].ts`; no hay endpoint de lista | Explorador y buscador se construyen sobre el catálogo KH-12 |
| Ayuda contextual (13.3) | Parcial, sobre KH-12 | `api/public/contextual-guides.ts` lee `recursos-conocimiento`; `InlineHelp.astro`, `src/lib/operacion-help.mjs` | HU-07-01 entrega interfaz y respaldo; el contenido canónico publicado sigue en KH-13 |
| Confianza (13.4), Identidad (13.6), PQR (13.9), Producción de contenidos (13.10), Gates (13.11), IA (13.12) | No iniciadas | `docs/kh-13/README.md:15` | Los criterios de aceptación que las citan no se declaran superados |
| Catálogo de conocimiento (KH-12) | Disponible | `loadPublicCatalog()` + `api/public/recursos` con `q`, `categoria`, `tipo`, `total`, `facets` | Fuente autorizada para EP-05, EP-06 y HU-03-04 |

## A.1 — Disposición por historia

- **Continúan (independientes de KH-13):** HU-02-01 (cerrada en 7f3277c), HU-02-02 (cerrada en
  622c039), HU-03-01 (cerrada en 2796d73), HU-03-02 (cerrada en 155c77e), HU-03-03 (cerrada en 3031e43), HU-03-04 (cerrada en 3031e43), HU-05-01, HU-05-02,
  HU-06-03, HU-08-01, HU-08-02, HU-09-01,
  HU-09-02, HU-09-03, HU-10-01, HU-10-02, HU-10-03, HU-12-01, HU-12-02, HU-12-03, HU-13-01,
  HU-13-02, HU-14-01, HU-14-02.
- **Parciales, con estado no disponible explícito:** HU-04-01 (se compone con rutas y recursos
  reales; el bloque editorial queda en vacío verificable, sin cifras ficticias), HU-06-01
  (licencia, versión y madurez salen del contrato KH-12; la procedencia editorial no se inventa),
  HU-06-02 (vacío honesto cuando no hay relación autorizada), HU-07-01 (interfaz y respaldo; la
  ayuda canónica depende de 13.2), HU-11-01 y HU-11-02 (solo con capacidades existentes).
- **Difieren por dependencia efectiva:** HU-04-02 (activos con autoría y licencia reales corresponden
  a 13.10; no se sustituyen con material de relleno), HU-15-01 en su tramo de cobertura editorial,
  HU-15-02 y HU-15-03: la liberación exige las dependencias KH-13 pendientes y los controles de
  comercio aplicables (GN-4), más los pendientes obligatorios de I0.6.

## A.2 — Defectos y mejoras registrados sin detener el ciclo

- D-14-01 (KH-13): `src/components/editorial/ArticleCard.astro` enlaza `/articulos/...`, que hoy
  resuelve en 404, y usa paleta `neutral-*` al margen del IDS. No se interviene: es superficie KH-13.
- D-14-02 (KH-14): `--color-border` (1.24:1 sobre la hoja) delimitaba controles; corregido en
  7f3277c con `--color-border-control`. Quedan 662 usos de `var(--color-border)` en 59 archivos,
  todos separadores decorativos; se re-examinan con EP-14.
- D-14-03 (KH-14): 3 033 referencias `var(--token)` inline en páginas y componentes frente a 62
  tokens distintos; la migración a primitivas del IDS se hace por épica y por consumidor real.
- D-14-04 (KH-14): `--shadow-lg` estaba referenciado en 4 componentes y nunca declarado; declarado
  en la capa de tokens.
- D-14-05 (HU-02-02, pendiente de lanzamiento): Fraunces/Manrope están declaradas primero en la pila
  tipográfica con reserva del sistema, pero no hay `@font-face` ni archivos de fuente: la licencia OFL
  y el presupuesto LCP del webfont autohospedado no están resueltos. La guarda
  `tests/marca-producto-unificada.test.mjs` bloquea que se carguen desde un tercero mientras tanto.
- D-14-06 (HU-02-02, fuera de alcance deliberado): `src/lib/correo.ts` sigue firmando "Formación Hub
  Iwagé". Se unifica con la recuperación del correo de bienvenida, no en este ciclo.
- D-14-07 (HU-03-01, corregido en 2796d73): el manejador de `#form-com-aporte` nunca deshabilitó el
  botón de envío, así que un doble clic creaba dos aportes en moderación. Medido en Chrome antes de
  la corrección: tres clics = tres POST. El primitivo `Form.astro` lo cierra y la guarda lo prueba.
- D-14-08 (HU-03-04): el formulario de aporte solo existe en la pestaña clínica
  (`/comunidad?tab=clinica`); `/comunidad` a secas abre en encuentros y no ofrece acceso explícito a
  aportar. No se cambia la ruta por compatibilidad con enlaces existentes; la navegación contextual de
  HU-03-04 debe cubrirlo.
- D-14-09 (método de guarda): los auditores estáticos de `tests/ui-forms-acciones.test.mjs` aceptaban
  un contrato leyendo la palabra clave dentro de un comentario del propio archivo. Se despojan
  comentarios antes de auditar lógica. Aplica a cualquier guarda que analice fuente: si puede
  satisfacerse con prosa, no está guardando nada.
- D-14-10 (huella conocida): quedan 264 ocurrencias de `class="ui-control"` escritas a mano y solo
  `/comunidad` consume Button/Field/Form. La migración se hace por épica y por consumidor real
  (criterio de D-14-03), no en un solo barrido.
- D-14-11 (HU-03-02, conocido): los dos drawers de `src/pages/aula/[programa]/[leccion].astro`
  siguen declarando `aria-modal="true"` sin `<dialog>` ni trampa de foco manual — son los únicos
  usuarios restantes de `.ui-drawer`. La migración a `Dialog.astro` queda para el siguiente ciclo
  porque el componente de lección tiene su propio ciclo de vida (hydratación de bloques editoriales)
  que no debe mezclarse con HU-03-02.
- D-14-12 (HU-03-02, corregido): `operacion/index.astro` afirmaba «Buscador IA actualizado» sin
  leer la respuesta del servidor; el endpoint devuelve 207 con `ok:false` cuando parte de los
  recursos falló. Corregido para branchear en `res.ok && j?.ok !== false` y mostrar el tono y
  detalle correspondientes.
- D-14-13 (método de guarda, extensión de D-14-09): las mutaciones del banco de pruebas de
  HU-03-02 no detectaban degradaciones cuando el reemplazo caía en un comentario del propio archivo
  o cuando el regex no cubría todos los caminos (p.ej., dos bloques `finally` en un mismo archivo).
  Se despojan comentarios antes de mutar y se cuentan todos los caminos de cierre, no solo uno.
