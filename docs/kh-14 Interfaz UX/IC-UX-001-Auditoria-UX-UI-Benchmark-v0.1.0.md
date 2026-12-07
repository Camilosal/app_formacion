---
id: IC-UX-001
titulo: Auditoría UX/UI y benchmark de experiencias digitales
producto: Iwagé Conocimiento
version: 0.1.0
fecha: 2026-12-07
estado: Propuesto — diagnóstico documental; validación visual y con usuarios pendiente
alcance: Portal público, experiencia transversal y referentes de diseño
url: https://formacion.iwage.co/
relaciones: [IC-UX-002, IC-UX-003, IC-UX-004, IC-UX-005, ADR-010, ADR-011, KH-13]
---

# IC-UX-001 — Auditoría UX/UI y benchmark de experiencias digitales

> **Del saber al campo. De la idea a la obra.**
>
> Iwagé Conocimiento debe hacer perceptible su naturaleza de entorno de conocimiento aplicado: una biblioteca técnica, un estudio de diseño, un laboratorio vivo y una escuela de campo conectados con el territorio.

## 0. Resumen ejecutivo

La revisión del portal público del 7 de diciembre de 2026 evidencia una evolución sustancial respecto de un marketplace de cursos: descubrimiento por necesidad, diversidad de recursos, rutas por objetivos, actividades de campo, portafolio de evidencias, comunidad, acompañamiento y acceso mediante cuenta única. No se propone rehacer la arquitectura pedagógica ni convertir el portal en un escaparate visual.

La oportunidad es cerrar la brecha entre la riqueza del modelo y la percepción de una interfaz generalista. El diseño debe ayudar a reconocer el propósito de cada objeto, tomar decisiones, iniciar un proyecto, aplicar conocimientos y obtener ayuda. La hipótesis de dirección artística **Knowledge Studio** combina expresión editorial de un estudio de diseño con precisión de herramientas técnicas y claridad pedagógica. Es una propuesta a contrastar, no una identidad aprobada ni un cambio de nombre.

### Hallazgos que condicionan el rediseño

| ID | Hallazgo | Evidencia | Prioridad propuesta |
|---|---|---|---|
| UX-01 | Coexistencia de las denominaciones Formación, Formación Hub e Iwagé Conocimiento | E01, E06 | P1 |
| UX-02 | Rutas por objetivos presentes en el explorador, sin sección explícita propia en la portada consultada | E01, E02 | P1 |
| UX-03 | Alta proporción de recursos en preparación en áreas de muestra | E02 | P1 |
| UX-04 | Complementos poco pertinentes en ficha BioCorral, incluso dentro de la oferta de inscripción | E03 | P1 |
| UX-05 | Dependencias obligatorias de la ruta meliponario cuyos recursos no están disponibles en el catálogo | E02, E04 | P0 lanzamiento de esa ruta |
| UX-06 | Estados vacíos en evidencias y clínica; no equivalen a ausencia de prácticas reales | E03, E05, E07 | P1 |
| UX-07 | Continuidad interportal requiere validación de comprensión, retorno y estados | E04, E06, E07 | P1 |
| UX-08 | Percepción estética básica/generalista reportada por el promotor; requiere inspección visual y pruebas | H01 | P1 |

**Recomendación:** iniciar la dirección artística y la arquitectura de experiencia en paralelo con el cierre de UX-04 y UX-05. No aplazar riesgos operativos bajo la etiqueta de rediseño gráfico.

## 1. Propósito, alcance y método

### 1.1 Objetivo

Determinar qué conservar, qué mejorar y qué verificar antes del lanzamiento, proporcionando un marco trazable para IC-UX-002 a IC-UX-005 y una futura reconciliación con la arquitectura vigente.

### 1.2 Alcance y límites de evidencia

- Revisión documental de páginas públicas y enlaces accesibles mediante extracción web; fecha de consulta 2026-12-07 (Colombia).
- Comparación de patrones funcionales publicados por referentes internacionales y colombianos. No se presenta como auditoría visual comparativa pixel a pixel.
- Revisión heurística preliminar inspirada en Nielsen Norman Group [M01].
- WCAG 2.2 AA [M02] y Core Web Vitals [M03] como objetivos de diseño y verificación, no como certificaciones obtenidas.
- No hubo navegador visual interactivo, capturas desktop/móvil, acceso a cuenta de prueba, compra, envío de datos, pruebas de teclado/lector, medición de rendimiento, analítica ni investigación con usuarios. Tampoco se inspeccionó código ni el estado actual de las ADR en GitHub. No se infiere cumplimiento de seguridad, accesibilidad o funcionalidad interna.
- Los hallazgos observados no son tasas de error ni resultados de usuarios. El inventario interno y las hipótesis deben contrastarse antes de implementar.

### 1.3 Convenciones

| Marca | Significado |
|---|---|
| O | Observación de contenido/estructura pública |
| H | Hipótesis o riesgo inferido, aún no probado |
| R | Recomendación de diseño |
| NV | No verificado |
| P0 | Bloqueo del flujo afectado; resolver o restringir su lanzamiento |
| P1 | Alto impacto esperado; priorizar en lanzamiento |
| P2 | Mejora importante no bloqueante |
| P3 | Exploración o evolución posterior |

La prioridad no implica frecuencia demostrada. La confirmación requiere reproducibilidad, alcance y evidencia de usuarios. Los IDs E corresponden a páginas consultadas, H a hipótesis y B a fuentes del benchmark.

## 2. Contexto estratégico y experiencia deseada

Iwagé Conocimiento no es solo un LMS, ni un repositorio de PDFs, ni una tienda. Su modelo articula recursos individuales y composiciones por objetivos, prácticas, encuentros, acompañamiento y evidencias. Debe mantener interoperabilidad con los servicios de Iwagé, sin asumir la propiedad de dominios ajenos. La red Iwagé Conecta constituye una relación de arquitectura propuesta y debe verificarse contra su modelo vigente.

```mermaid
flowchart LR
  N[Necesidad real] --> D[Descubrimiento y orientación]
  D --> K[Conocimiento y herramientas]
  K --> P[Práctica en campo o taller]
  P --> E[Evidencia y reflexión]
  E --> C[Continuidad y mejora]
  A[Acompañamiento y comunidad] -.-> D
  A -.-> P
  T[Servicios y actores territoriales] -.-> P
  E -.-> D
```

### 2.1 Principios de experiencia

| Principio | Implicación observable |
|---|---|
| Orientación por propósito | El visitante encuentra un siguiente paso sin conocer la taxonomía interna. |
| Conocimiento accionable | Cada recurso explica cuándo sirve, qué requiere y qué resultado permite. |
| Pluralidad sin dispersión | Las seis áreas tienen contexto e identidad, bajo una gramática común. |
| Honestidad de disponibilidad | No confundir licencia, madurez, publicación y acceso; no prometer pasos bloqueados. |
| Aprendizaje situado | Campo, taller, casa y aula son contextos de uso, no etiquetas ornamentales. |
| Continuidad | Es posible entender el cambio de portal, el estado y la acción de retorno. |
| Confianza por evidencia | Autoría, versión, licencia, alcance y consentimiento se mantienen accesibles. |
| Inclusión y sobriedad | Lectura cómoda, navegación predecible, conectividad limitada considerada desde el inicio. |

## 3. Inventario de superficies y evidencia pública

| Pantalla | URL/evidencia | Funciones identificadas | Estado de revisión |
|---|---|---|---|
| Inicio | E01 | Propuesta de valor, necesidades, áreas, selección, confianza | O documental |
| Explorar | E02 | Búsqueda, filtros, rutas, recursos por área | O documental |
| Ficha curso BioCorral | E03 | Temario, vistas previas, inscripción, licencia, QR, complementos, clínica | O documental |
| Ruta meliponario | E04 | Meta, etapas, seis elementos, hitos, proveedores externos y acceso | O documental |
| Portafolio | E05 | Consentimiento, rúbrica anunciada y estado vacío | O documental |
| Acceso / Mi aprendizaje | E06 | Cuenta única y alternativas de acceso/registro | O documental; autenticación NV |
| Comunidad | E07 | Encuentros, clínica y directorio, enlaces a Reservas | O documental |
| Fichas de plano, guía y taller | Enlaces E01/E02 | Variantes de dominio identificadas | NV individual |
| Aula y modo enfoque | Antecedentes del proyecto | Lecciones, navegación, actividades, evidencia | NV actual |
| Espacio personal | E06, antecedente | Cursos, progreso, entregas, certificados | NV autenticado |
| Centro de ayuda | Antecedentes ADR-011/KH-13 | Políticas, orientación, transparencia | NV actual |
| Pago, reserva, acompañamiento | E03/E07, antecedentes | Derivación e integración | NV transaccional |
| Estados de sistema | Transversales | Carga, error, offline, acceso denegado, expiración | NV |

### 3.1 Línea base observada

E02 indica 34 recursos en seis áreas: Agroecología y Granja (4), Arquitectura y Mobiliario (16), Café y Origen (2), Turismo y Naturaleza (4), Tierras y Finanzas (4), Tecnología e IA (4). La composición por área no mide demanda ni calidad. En Arquitectura y Mobiliario, la muestra visible presenta 15 elementos en preparación y una guía con precio; en Agroecología se muestra un curso gratuito, una guía próxima y dos recursos no disponibles. Es una señal de madurez desigual del catálogo, no un inventario completo de accesibilidad efectiva.

E04 publica una ruta de seis semanas y dos etapas. Combina dos recursos de conocimiento, un bien físico, un servicio recomendado y dos hitos. E07 muestra dos encuentros programados para enero de 2027, sin probar disponibilidad transaccional de cupos. E05 declara no tener evidencias públicas; la privacidad por defecto es una fortaleza a preservar.

## 4. Auditoría por superficie

### 4.1 Inicio: orientar antes de enumerar

**Conservar:** promesa de aprendizaje aplicado, preguntas por necesidades, seis áreas y señales de procedencia/versionado. El título y los textos ya son mucho más específicos que un LMS genérico.

**Brecha O:** la etiqueta de cabecera mantiene Formación y las rutas no tienen sección explícita en el contenido extraído de portada. Los accesos por área y recursos dominan la estructura. El menú aparece como control colapsado en el documento web; no se conoce su comportamiento por viewport.

**Hipótesis H01/H02:** la composición puede sentirse repetitiva o demasiado administrativa; un visitante podría no comprender que puede construir un proyecto completo. Requiere pruebas de cinco segundos y primer clic.

**R:** portada editorial con un objetivo predominante, buscador o acceso directo a exploración, rutas ejemplares, universos temáticos, selección utilizable, procesos/evidencias auténticas y ayuda. Imágenes propias donde aporten información; no fotografía rural genérica usada como relleno. El CTA hacia evidencias debe anticipar cuando la galería pública aún no tiene casos.

### 4.2 Explorador: descubrimiento y precisión

**Conservar:** búsqueda por título/tema/objetivo, filtros por tipo, necesidad y contexto, distinción entre contexto y modalidad, agrupación por área.

**Brecha O:** predominio de elementos no disponibles en áreas de muestra; ruta visible como colección intercalada. No se verificó si un filtro de disponibilidad existe en controles desplegables.

**R:** probar tres modos sobre el mismo inventario, sin duplicar objetos: exploración editorial, biblioteca técnica compacta y rutas por objetivo. Estado de disponibilidad como dimensión explícita, filtros activos recuperables en URL cuando corresponda, conteos y reinicio de búsqueda. No ocultar contenidos en preparación de forma irreversible; distinguirlos de recursos utilizables ahora.

### 4.3 Fichas: gramática común, variantes por objeto

**Conservar:** metadatos editoriales, licencia, madurez declarada, versión, QR, contexto, vistas previas, objetivos, temario y clínica. La ficha de BioCorral ya declara 14 módulos, cinco tramos y siete propósitos.

**Brechas O:** el contenido extraído presenta gran densidad de temario, información de oferta y estados; su jerarquía visual no está verificada. Complementos de bosque de niebla, valoración predial, barnizado y café aparecen junto a un curso de operación de granja; dos de ellos también en la inscripción. La pertinencia no está explicada.

**R:** separar resumen de decisión, contenido detallado, aplicación y confianza mediante jerarquización progresiva; mantener datos esenciales visibles y accesibles, incluso sin interacción compleja. Mostrar complementos por vínculo explícito de propósito, prerrequisito o aplicación; si no existen, omitir la sección o explicar que no hay complementos pertinentes. Evitar ventas cruzadas genéricas. Verificar que el nombre del recurso, los CTAs y el estado permanecen coherentes entre ficha, modal y cuenta.

| Tipo | Decisión que debe facilitar | Metadatos diferenciadores sugeridos |
|---|---|---|
| Curso | ¿Qué aprenderé y cómo lo aplicaré? | Nivel, tiempo, módulos, objetivos, evidencia |
| Guía/protocolo | ¿Me sirve para resolver esto ahora? | Alcance, contexto, pasos, riesgos, versión |
| Plantilla/formato | ¿Qué puedo rellenar, reutilizar o adaptar? | Formato, ejemplo, compatibilidad, licencia |
| Plano | ¿Qué puedo construir y bajo qué condiciones? | Alcance, dimensiones, materiales, supuestos, advertencias |
| Taller/encuentro | ¿Puedo asistir y qué haré? | Fecha, lugar, cupos, logística, materiales |
| Ruta | ¿Qué resultado alcanzaré y qué me falta? | Etapas, dependencias, hitos, acceso y costos conocidos |

La taxonomía real debe reconciliarse con ADR-010 y el esquema del CMS; los nombres de la tabla son patrones de interfaz, no nuevas entidades obligatorias.

### 4.4 Rutas: del catálogo al mapa de implementación

**Conservar:** resultado esperado, duración orientativa, obligatoriedad, tipos de elemento, vínculos externos, hitos y secciones de logros/clínica.

**Brecha O crítica:** la ruta meliponario incluye como obligatorios la guía PRAE y el curso de cosecha; E02 indica respectivamente próximo y no disponible. No se comprobó si existen alternativas, derechos previos o acceso exclusivo por ruta. El riesgo es iniciar un recorrido que el usuario no pueda completar en condiciones anunciadas.

**R:** reconciliar estado real de cada dependencia, derechos y alternativa válida antes de ofrecer el inicio. En caso de bloqueo, explicar la condición, permitir exploración sin confundirla con inscripción ejecutable y no emitir hitos ficticios. Presentar un mapa de etapas, progreso individual, siguiente paso, costo conocido y desconocido, elementos recomendados y actores que acompañan. No sumar costos faltantes como cero ni tratar servicios opcionales como requeridos. Diferenciar aprender, adquirir, aplicar y demostrar.

```mermaid
flowchart TD
  A[Objetivo y alcance] --> B{Dependencias obligatorias disponibles?}
  B -->|No| C[Explicar bloqueo y alternativa autorizada]
  B -->|Sí| D[Iniciar o retomar ruta]
  D --> E[Conocimiento o insumo]
  E --> F[Aplicar y registrar hito]
  F --> G{Hito verificado según regla?}
  G -->|No| H[Orientación y corrección]
  H --> F
  G -->|Sí| I[Siguiente paso o cierre]
  I --> J[Publicación solo con autorización]
```

### 4.5 Portafolio, comunidad y acompañamiento

**Conservar:** privacidad por defecto, consentimiento revocable, agenda con contexto territorial, separación de casos, clínica y directorio.

**Brecha O:** portafolio sin casos públicos; clínica y directorio con conteo cero. Los estados vacíos son transparentes pero requieren servir como punto de orientación, no como callejón sin salida.

**R:** diseñar estados vacíos con explicación y acción pertinente. Incorporar muestras propias documentadas y autorizadas cuando existan, diferenciando casos del equipo, demostraciones y evidencias de participantes; nunca fabricar testimonios o métricas. La clínica debe explicar alcance, canal y tiempos reales de atención, diferenciando comunidad, asesoría y urgencias que requieren profesionales. No convertir la comunidad en competencia de puntos ni ranking. Mantener revocación efectiva y permisos fuera de la capa de diseño.

### 4.6 Cuenta, aula y continuidad transversal

**Observación:** el acceso comunica cuenta única en Reservas y permite iniciar el flujo por correo. Encuentros y algunos elementos físicos derivan a otros servicios.

**R:** un lenguaje de navegación y estados coherente entre productos, indicar destino y acción esperada antes de la transición, preservar contexto/retorno conforme al mecanismo seguro vigente y diferenciar autenticación de adquisición de derechos. No crear una segunda cuenta ni sustituir la fuente de verdad de autorizaciones.

**NV:** aula y área privada. Hipótesis de evolución a espacio de trabajo: navegación de temario, contenido central y herramientas contextuales (notas, listas, evidencia, referencias, acompañamiento); modo enfoque y alternativas móviles. No añadir funciones hasta comprobar lo ya construido. Las necesidades de campo justifican evaluar bajo ancho de banda y recuperación de borradores, pero no prometer modo offline sin soporte técnico.

## 5. Registro de hallazgos y criterios de aceptación

| ID | Tipo/evidencia | Efecto o riesgo | Acción y aceptación verificable | Pri. |
|---|---|---|---|---|
| UX-01 | O E01/E06 | Identidad fragmentada | Inventariar denominaciones; cabecera, título, cuenta y navegación usan nombres aprobados; dominio legado puede mantenerse | P1 |
| UX-02 | O E01/E02 | Ruta difícil de descubrir desde inicio | Acceso visible a rutas; usuarios de prueba encuentran ruta sin conocer catálogo | P1 |
| UX-03 | O E02 | Descubrimiento con resultados no utilizables | Estado visible antes de abrir; modo/filtro para recursos utilizables, sin ambigüedad | P1 |
| UX-04 | O E03 | Recomendación irrelevante, distracción y menor confianza | Fixture BioCorral no ofrece recursos sin relación justificada; mismo criterio en ficha y oferta | P1 |
| UX-05 | O E02/E04 + riesgo H | Ruta potencialmente bloqueada | Todas las dependencias requeridas se verifican; si no, estado de bloqueo o alternativa aprobada con explicación antes de iniciar | P0 |
| UX-06 | O E03/E05/E07 | Estados vacíos sin continuidad suficiente | Mensaje honesto, acción útil, privacidad intacta; ningún caso ficticio | P1 |
| UX-07 | O E04/E06/E07 + H | Pérdida de contexto interportal | Pruebas de ida/retorno, cancelación y sesión expirada en staging; sin cuentas duplicadas | P1 |
| UX-08 | H01 | Percepción generalista | Capturas base; prueba de reconocimiento de identidad y comprensión; dos conceptos comparables | P1 |
| UX-09 | H E03 | Exceso de carga informativa | Pruebas para localizar objetivo, licencia y CTA; lectura progresiva con teclado | P1 |
| UX-10 | NV | Posible inconsistencia entre tipos | Inventario visual y patrones por tipo; metadatos esenciales nunca ocultos por plantilla | P1 |
| UX-11 | NV | Accesibilidad y rendimiento no comprobados | Auditoría WCAG 2.2 AA y medición de referencia; documentar incidencias, no emitir declaración sin pruebas | P0 gate de calidad para fallos bloqueantes |
| UX-12 | NV | Uso de campo y recuperación ante fallos | Ensayo móvil con red lenta, desconexión y reintento; comportamiento y límites claros | P1 |
| UX-13 | NV | Ayuda y orientación insuficiente | Verificar KH-13; acceso contextual a ayuda y políticas sin duplicar información | P1 |
| UX-14 | NV | Estados de progreso inconsistentes | Diferenciar lectura, práctica e hito verificado; prueba de avance/retorno | P1 |

## 6. Revisión heurística preliminar

Basada en las diez heurísticas de Nielsen [M01]. No se asignan notas numéricas sin observación interactiva; se documentan señales y pruebas.

| Heurística | Señal disponible | Estado | Verificación |
|---|---|---|---|
| H1 Visibilidad del estado | Disponibilidad, conteos, versión; riesgo de dependencias en ruta | Parcial, O | Compra/inscripción, bloqueo, progreso, carga |
| H2 Lenguaje del usuario | Necesidades y contextos explícitos | Fortaleza, O | Comprensión de madurez, ruta, licencia y clínica |
| H3 Control y libertad | Alternativas de acceso; no se probó retorno | NV | Atrás, cancelar, limpiar filtros, cerrar diálogos |
| H4 Consistencia y estándares | Nombre institucional no uniforme | Brecha, O | Inventario de tokens, patrones y semántica interportal |
| H5 Prevención de errores | Ruta con recursos obligatorios no disponibles | Riesgo, O/H | Prerrequisitos, estados de derechos, validación previa |
| H6 Reconocer antes que recordar | Áreas y necesidades visibles | Fortaleza, O | Primer clic, búsqueda, breadcrumbs, filtros activos |
| H7 Flexibilidad y eficiencia | Búsqueda y filtros presentes | Parcial, O | Consulta experta y principiante; teclado y móvil |
| H8 Estética y minimalismo | Percepción generalista y estructura densa | H | Capturas, jerarquía, lectura, comparación de conceptos |
| H9 Reconocer y recuperar errores | No se ejecutaron errores | NV | Red, formularios, sesión y estados de compra |
| H10 Ayuda/documentación | Clínica, procedencia y comunidad anunciadas | Parcial, O | Encontrabilidad de ayuda, políticas y límites de atención |

## 7. Perfiles y journeys (hipótesis de investigación)

Los perfiles son roles de trabajo, no segmentos cuantificados ni personas entrevistadas. Pueden coexistir en la misma persona.

| Rol | Trabajo que necesita resolver | Riesgo principal | Éxito esperado |
|---|---|---|---|
| Explorador rural | Entender cómo empezar un proyecto | Exceso de opciones o términos | Identifica un primer paso pertinente |
| Operador de campo/taller | Resolver una tarea ahora | Contenido no disponible o conexión inestable | Accede a guía adecuada y la aplica |
| Constructor de proyecto | Organizar dependencias y acompañamiento | Ruta incompleta o costos opacos | Conoce viabilidad y próximo hito |
| Aprendiz recurrente | Retomar, practicar, entregar evidencia | Pérdida de progreso/contexto | Regresa al punto correcto |
| Facilitador/aliado | Acompañar una práctica o aportar conocimiento | Roles, permisos y origen difusos | Encuentra canal y responsabilidades claras |
| Comprador o asistente | Acceder a recurso o reservar encuentro | Confusión entre portales o modalidades | Decide con información y confirma estado |

### Journey J01 — Empezar un meliponario

| Momento | Acción | Fricción a validar | Respuesta UX |
|---|---|---|---|
| Llegada | Explora por propósito | No conoce el tipo ruta | Acceso explícito por objetivo |
| Decisión | Revisa etapas y resultado | Dependencias no disponibles | Estado y requisitos antes de iniciar |
| Acceso | Ingresa con cuenta única | Cambio de portal | Continuidad y retorno |
| Aplicación | Consulta guía, insumo y servicio | Diferencias de acceso/obligatoriedad | Mapa y condiciones claras |
| Verificación | Documenta hito | Confunde completar con publicar | Evidencia privada y autorización separadas |
| Continuidad | Pide orientación | Clínica vacía | Canal y siguiente acción claros |

### Journey J02 — Mejorar la alimentación del corral

Inicio por problema concreto → búsqueda → selección del curso o herramienta → consulta de módulo pertinente → práctica → registro en el entorno operativo cuando corresponda → seguimiento. Probar si el usuario puede saltar al módulo adecuado sin perder la comprensión del recorrido, distinguir una recomendación técnica de una venta cruzada y acceder a ayuda con conectividad limitada.

### Journey J03 — Descargar una guía o plano

Necesidad → filtro por formato → ficha → verificación de alcance, compatibilidad y licencia → acceso o compra → descarga → retorno desde biblioteca. Probar estados gratuitos, pagos, no disponibles y errores; no hacer cobros reales en auditoría.

### Journey J04 — Reservar un encuentro y continuar aprendiendo

Comunidad → fecha y lugar → ficha del encuentro → transición a Reservas → confirmación o cancelación → retorno a actividad de aprendizaje. Verificar que el usuario entiende quién gestiona la reserva, qué incluye y dónde consultar el estado.

## 8. Benchmark de experiencias digitales

### 8.1 Selección de referentes

Se seleccionaron referentes por funciones transferibles, no por popularidad ni equivalencia directa. Se revisaron páginas públicas el 7 de diciembre de 2026. No se puntuó su estética renderizada, rendimiento ni accesibilidad. El benchmark territorial interno queda pendiente de inspección de los productos reales del ecosistema; no se confunde con un estudio de mercado local.

| Ref. | Referente y familia | Patrón observado en fuente pública | Transferencia a Iwagé | Riesgo de copia literal |
|---|---|---|---|---|
| B01 | IDEO — estudio de diseño/servicios | Portafolio de proyectos, investigación, métodos, experimentación y explicación del proceso | Casos problema–método–resultado; articular propósito y herramientas | Exceso de discurso corporativo |
| B02 | Pentagram — estudio de identidad | Archivo de trabajos filtrado por sector y disciplina | Colecciones editoriales y exploración transversal | Primar portafolio sobre tareas de usuarios |
| B03 | Studio Olafur Eliasson — estudio/laboratorio | Obras, publicaciones, archivo exploratorio, mapa de investigación y proyectos | Relacionar experimentos, materiales, evidencia y conocimiento | Navegación experimental difícil en campo |
| B04 | iFixit — conocimiento operativo | Guías paso a paso, categorías orientadas al objeto a reparar, foro y herramientas | Protocolos, materiales, pasos, ayuda contextual | Convertir todo aprendizaje en instrucciones lineales |
| B05 | Notion Marketplace — biblioteca modular | Búsqueda, colecciones, plantillas y autores/consultores | Biblioteca técnica y herramientas reutilizables | Reproducir marketplace masivo y homogeneidad visual |
| B06 | Brilliant — aprendizaje interactivo | Explicación guiada, práctica, ayuda y avance adaptado anunciados | Cápsulas, retroalimentación y siguiente paso | Gamificación o tutoría automática sin justificación pedagógica |
| B07 | FAO eLearning Academy — formación técnica | Modalidades diversas, objetivos medibles, recursos multilingües y evaluación | Solidez técnica, combinación virtual/presencial y orientación por competencias | Adoptar interfaz LMS institucional sin adaptación |
| B08 | Tangrama (Colombia) — estudio editorial | Portafolio editorial, identidad, web, fotografía y publicaciones | Gramática editorial local, mezcla de documentación y proyectos | Copiar estilo sin identidad Iwagé |
| B09 | Sitioestudio (Colombia) — fotografía de arquitectura | Reportaje de espacios, paisajismo y proyectos | Dirección de fotografía documental de campo, taller y hábitat | Imágenes de espacios sin explicar procesos o personas |
| B10 | Estudio huevofrito (Colombia) — diseño digital | Portafolio multidisciplinar con proyectos e investigación | Presentar decisiones, diseño de servicios y resultados | Convertir el portal en web de agencia |

### 8.2 Matriz de transferencia selectiva

La marca X indica que el patrón fue identificado como útil y transferible en la lectura documental; un guion significa que no se seleccionó para ese eje, no que el producto carezca de esa función.

| Referente | Relato de proyectos | Archivo/colecciones | Acción técnica | Aprendizaje | Investigación/evidencia | Apoyo |
|---|---|---|---|---|---|---|
| IDEO | X | X | X | X | X | — |
| Pentagram | X | X | — | — | — | — |
| Studio Olafur Eliasson | X | X | — | — | X | — |
| iFixit | — | X | X | X | — | X |
| Notion | — | X | X | — | — | X |
| Brilliant | — | — | X | X | — | X |
| FAO | — | X | X | X | — | X |
| Tangrama | X | X | — | — | — | — |
| Sitioestudio | X | — | — | — | X | — |
| huevofrito | X | X | — | — | X | — |

### 8.3 Síntesis: qué aprender y qué no copiar

```mermaid
flowchart TD
  S[Design Studio: IDEO, Pentagram, Tangrama] --> I[Knowledge Studio Iwagé]
  L[Laboratorio y archivo: Studio Olafur Eliasson] --> I
  K[Biblioteca y guías: iFixit, Notion] --> I
  P[Escuela aplicada: FAO, Brilliant] --> I
  F[Fotografía documental: Sitioestudio] --> I
  I --> O[Orientación + recursos + proyectos + práctica + confianza]
```

No se propone copiar un sitio, adoptar un framework visual por reputación ni añadir animaciones por moda. Iwagé debe transferir patrones y adaptarlos a su realidad de campo. La dirección visual queda pendiente de IC-UX-002 y de la inspección de pantallas de los referentes.

## 9. Hipótesis de dirección: Knowledge Studio

### 9.1 Comparación conceptual

| Concepto | Centro de gravedad | Ventaja | Limitación |
|---|---|---|---|
| Learning Platform | Curso y matrícula | Familiaridad, orientación académica | Puede reducir el modelo a consumo de contenido |
| Knowledge Hub | Recurso y colección | Diversidad, consulta, descubrimiento | Puede convertirse en repositorio pasivo |
| Knowledge Studio | Propósito, método, proyecto y evidencia | Identidad propia y aplicación real | Si se excede lo editorial, dificulta la navegación operativa |

**Hipótesis preferida:** Knowledge Studio como lenguaje de experiencia, Knowledge Hub como arquitectura de descubrimiento, patrones LMS donde aporten claridad pedagógica. Mantener Iwagé Conocimiento como identidad institucional salvo decisión posterior explícita. No significa incorporar un software editor de diseño ni crear una nueva marca o módulo.

### 9.2 Gramática visual a explorar (no aprobada)

| Dimensión | Hipótesis | Regla de contención |
|---|---|---|
| Retícula | Alternar composición editorial asimétrica y listas operativas | No sacrificar orden de lectura ni previsibilidad |
| Tipografía | Contraste entre voz editorial y voz funcional | Tamaño legible, sin exceso de fuentes ni títulos decorativos |
| Fotografía | Procesos, materiales, personas y territorio propios | Consentimiento, procedencia y optimización |
| Gráficos | Mapas de etapas, fichas, planos y anotaciones | No usar diagramas como único acceso a información |
| Superficies | Papel natural, colores territoriales y precisión técnica | Reconciliar tokens institucionales y contraste |
| Movimiento | Transiciones breves para comunicar estado | Respetar reducción de movimiento; no animar navegación esencial |
| Densidad | Portada expresiva, biblioteca compacta, aula enfocada | Cada superficie responde a una tarea predominante |

### 9.3 Wireframes de jerarquía, no diseños finales

```text
PORTADA                           BIBLIOTECA
┌─────────────────────────┐      ┌─────────────────────────┐
│ Iwagé / navegación      │      │ Buscar por necesidad    │
├─────────────┬───────────┤      ├────────┬────────────────┤
│ Propósito   │ Foto real │      │Filtros │ Resultados     │
│ Buscar/CTA  │ de proceso│      │ activos│ según tipo     │
├─────────────┴───────────┤      │        │ y disponibilidad│
│ ¿Qué necesitas resolver?│      │        │                │
│ Proyectos y rutas        │      ├────────┴────────────────┤
│ Universos / herramientas │      │ Cambiar modo / ayuda    │
│ Casos / encuentros       │      └─────────────────────────┘
└─────────────────────────┘

RUTA                              AULA
┌─────────────────────────┐      ┌─────────────────────────┐
│ Objetivo / estado        │      │ Curso / progreso       │
│ Requisitos / costos      │      ├──────┬──────────┬───────┤
├─────────────────────────┤      │Mapa  │ Lección  │Notas  │
│ Etapa 1 → paso → hito    │      │      │ Actividad│Práctica│
│ Etapa 2 → paso → hito    │      │      │          │Ayuda  │
├─────────────────────────┤      ├──────┴──────────┴───────┤
│ Próxima acción / ayuda   │      │ Anterior / siguiente    │
└─────────────────────────┘      └─────────────────────────┘
```

En móvil, conservar la tarea principal y trasladar paneles secundarios a controles accesibles. No fijar posiciones, tamaños o colores antes de probar el sistema de diseño.

## 10. Plan de validación y métricas

### 10.1 Captura reproducible de línea base

Ejecutar en staging representativo, registrar commit/build, URL, fecha, rol, navegador, viewport y condición de red. Capturar inicio, explorador, ruta, fichas de cada tipo, aula, acceso, espacio personal, ayuda, comunidad y portafolio, más estados de error/vacío. Viewports sugeridos 360×800, 390×844, 768×1024, 1440×900; adicionalmente comprobar reflow a 320 CSS px según WCAG. No incluir datos personales reales en capturas. Comparar antes/después con mismos escenarios.

### 10.2 Protocolo de pruebas de usabilidad

Realizar primera ronda cualitativa de 6–8 participantes, con perfiles de campo, técnicos y personas nuevas; incluir usuarios con conectividad limitada y personas con necesidades de accesibilidad en lo posible. No tomar la muestra como estadísticamente representativa. Consentimiento informado, tareas neutrales, prueba sin asistencia inicial, registro de éxito/abandono, tiempo y comentarios; cerrar con preguntas de comprensión.

| Tarea | Resultado esperado | Indicador |
|---|---|---|
| T01 Explicar qué ofrece Iwagé tras ver portada | Distingue conocimiento aplicado de cursos genéricos | Comprensión espontánea, sin sugerir respuesta |
| T02 Encontrar una guía disponible para una necesidad | Identifica recurso y condiciones | Éxito sin ayuda, primer clic, tiempo |
| T03 Evaluar ruta meliponario | Identifica resultado, bloqueo y pasos obligatorios | Comprensión de viabilidad |
| T04 Encontrar licencia, autor y versión | Distingue condiciones y madurez | Éxito y exactitud |
| T05 Retomar una lección en cuenta de prueba | Localiza progreso y siguiente acción | Éxito de reanudación |
| T06 Reservar en sandbox y retornar | Comprende estado y servicio responsable | Éxito transportal |
| T07 Registrar evidencia y revisar privacidad | Distingue envío privado de publicación | Cero publicaciones involuntarias |
| T08 Recuperarse de error o red interrumpida | Entiende error y puede reintentar | Recuperación, pérdida de datos |

### 10.3 Métricas y metas iniciales

Las metas son propuestas de aceptación; no representan métricas actuales. Primero levantar línea base. Para una muestra de 6–8, informar conteos además de porcentajes; no interpretar diferencias pequeñas como prueba estadística.

| Métrica | Definición | Meta inicial propuesta |
|---|---|---|
| Éxito en tareas esenciales | Tareas completadas sin ayuda / intentos válidos | Al menos 80%, sin fallos críticos de seguridad/privacidad |
| Comprensión de propuesta | Participantes que identifican aplicación real sin guía / total | Al menos 80% |
| Tiempo de descubrimiento | Mediana desde inicio a recurso pertinente | Mejora de 20% respecto a línea base, sin deterioro de exactitud |
| Pertinencia recomendación | Sugerencias justificadas por vínculo / sugerencias revisadas | 100% en fixtures críticos |
| Ruta ejecutable | Rutas ofrecidas como iniciables con dependencias válidas / rutas iniciables | 100% |
| Retorno interportal | Flujos de prueba que preservan contexto autorizado / flujos aplicables | 100% en casos críticos |
| Éxito de práctica | Hitos verificados / participantes que iniciaron la práctica elegible | Medir inicialmente, sin meta arbitraria |
| Rendimiento de campo | LCP, INP, CLS al p75 por dispositivo | LCP ≤2,5 s; INP ≤200 ms; CLS ≤0,1 [M03] |
| Accesibilidad | Cumplimiento de criterios aplicables WCAG 2.2 A/AA | Resolver bloqueos y documentar evaluación completa [M02] |

Instrumentación sugerida, previa evaluación de privacidad: `search_submitted`, `filter_applied`, `resource_viewed`, `resource_access_intent`, `route_viewed`, `route_blocked`, `route_started`, `lesson_resumed`, `practice_submitted`, `milestone_verified`, `handoff_started`, `handoff_returned`, `help_opened`. No enviar correo, texto de consultas sensibles, evidencias ni identificadores personales a analítica de comportamiento. No sustituir eventos de dominio existentes; reconciliar nombres y fuentes.

### 10.4 Accesibilidad y calidad técnica

- WCAG 2.2 AA: contraste de texto normal 4,5:1 y grande 3:1; contraste no textual según criterio aplicable; reflow, teclado, orden y visibilidad de foco, foco no oculto, nombre/rol/valor, alternativas de texto, etiquetas y mensajes de error, objetivos táctiles de 24×24 CSS px o excepciones del criterio; revisar autenticación accesible y ayuda consistente. Objetivo de diseño móvil recomendado: 44×44 cuando sea viable.
- Pruebas automáticas (axe/Lighthouse) complementadas por revisión manual con teclado, lector de pantalla, zoom, reducción de movimiento y estados dinámicos. Un puntaje automático no demuestra conformidad.
- Lighthouse en laboratorio para LCP/CLS y TBT como aproximación de bloqueo, no como INP real. Medir INP con interacción instrumentada o RUM, y reportar insuficiencia de muestra si aplica. Presupuestos de imágenes, fuentes y JavaScript se fijarán tras medir la línea base.
- Probar Android de gama media y red lenta simulada; evitar imágenes o videos indispensables para entender una instrucción sin alternativa equivalente.

## 11. Prioridades y secuencia propuesta

| Frente | Hallazgos | Entregable | Dependencia |
|---|---|---|---|
| A. Cierre de riesgos operativos | UX-04/05/06 | Ajustes de contenido y reglas de disponibilidad | CMS, relaciones, derechos y gobierno editorial |
| B. Auditoría visual complementaria | UX-08/09/10/11/12 | Anexo IC-UX-001 v0.2 | Acceso staging, capturas, fixtures y mediciones |
| C. Dirección artística | UX-01/08 | IC-UX-002 | Identidad institucional, activos propios, contraste de conceptos |
| D. Arquitectura de experiencia | UX-02/03/07/13/14 | IC-UX-003 | Inventario real, journeys, ADR-010/011 |
| E. Sistema de diseño | UX-09/10/11 | IC-UX-004 | Tokens, variantes, estados, accesibilidad |
| F. Prototipos | Todos | IC-UX-005 | Conceptos y arquitectura aprobados |
| G. Reconciliación y ejecución | Todos | ADR/KH por confirmar | Repositorio, pruebas de contratos y gates vigentes |

### 11.1 Límites de intervención

No migrar base de datos ni introducir nuevas entidades solo por un cambio visual. No cambiar reglas de matrícula, acceso, pagos, devolución, licencias, validación de evidencias, privacidad, reserva, roles, QR o integraciones sin decisión arquitectónica explícita. Preservar URLs canónicas y redirects existentes salvo migración revisada. Las recomendaciones semánticas y dependencias deben resolverse en la capa propietaria del dominio, no ocultarse con CSS.

## 12. Gate de salida IC-UX-001 y handoff

**Estado v0.1.0:** apto como base de discusión; no es aprobación de implementación ni auditoría certificada.

- [x] Inventario documental de superficies públicas principales.
- [x] Registro inicial de hallazgos verificables e hipótesis.
- [x] Benchmark de diez referentes y matriz de transferencia.
- [x] Journeys, prioridades y criterios de aceptación propuestos.
- [ ] Capturas reales y comparación visual de referentes.
- [ ] Revisión de componentes, tokens, rutas y estados en repositorio/staging.
- [ ] Pruebas de flujos autenticados y transaccionales con fixtures.
- [ ] Línea base de accesibilidad, rendimiento y usuarios.
- [ ] Reconciliación con ADR-010, ADR-011, KH-13 y contratos de Reservas/Conecta.
- [ ] Aprobación de dirección y priorización por responsable del producto.

**Handoff a IC-UX-002:** elaborar dos alternativas visuales comparables (Knowledge Studio editorial-técnico y una variante editorial más sobria), con la misma arquitectura y datos reales, para decidir identidad y no confundir estilo con cambios funcionales. Entregar moodboard documentado, activos propios requeridos, gramática tipográfica, color, retícula, imágenes, iconografía, movimiento y ejemplos de portada/ficha/ruta. No imponer paleta ni tipografía antes de reconciliar la marca Iwagé.

**Handoff a IC-UX-003:** mapa de navegación, journeys validados, modelo de orientación por necesidad, modos de exploración, ficha por tipo, continuidad interportal y estados. Los IDs UX-01 a UX-14 deben quedar trazados a historias y pruebas.

**Instrucción inicial sugerida al agente del repositorio:** realizar exclusivamente la fase de auditoría y reconciliación documental. Identificar build y commit, revisar rutas/componentes/tokens actuales, capturar estados públicos y autenticados en staging con datos ficticios, contrastar UX-01 a UX-14 y verificar dependencias de la ruta meliponario y pertinencia de complementos. Entregar anexo de evidencias, matriz confirmado/refutado/nuevo, métricas base y recomendaciones. No modificar producción, modelos, permisos, pagos ni identidad visual en esta instrucción. Proponer ubicación documental coherente con KH vigente; no crear ADR ni numeración KH definitiva sin revisión.

## 13. Fuentes y trazabilidad

Consultadas el 7 de diciembre de 2026. Referencias a páginas HTML públicas; los datos dinámicos pueden cambiar. Los nombres de producto, métodos y estados descritos son observaciones de las fuentes, no verificaciones transaccionales.

### Evidencia del portal

| ID | Fuente | Observación principal |
|---|---|---|
| E01 | [Inicio](https://formacion.iwage.co/) | Propuesta, necesidades, áreas, selección, identidad |
| E02 | [Explorar](https://formacion.iwage.co/explorar) | 34 recursos, filtros, rutas, disponibilidad |
| E03 | [BioCorral](https://formacion.iwage.co/p/escuela-operacion-biocorral) | Temario, confianza, complementos y oferta |
| E04 | [Implementar mi meliponario](https://formacion.iwage.co/rutas/implementar-mi-meliponario) | Dos etapas, seis elementos y dependencias |
| E05 | [Portafolio abierto](https://formacion.iwage.co/portafolio) | Estado vacío, consentimiento y privacidad |
| E06 | [Acceso a Mi aprendizaje](https://formacion.iwage.co/auth/login?volver=%2Fmi-aprendizaje) | Cuenta única y denominaciones |
| E07 | [Comunidad](https://formacion.iwage.co/comunidad) | Agenda, clínica y red territorial |
| H01 | Observación del promotor del producto, conversación 2026-12-07 | Percepción de interfaz básica y generalista |

### Referentes

- B01: [IDEO, Work](https://www.ideo.com/work), [Design Thinking](https://www.ideo.com/methodology/design-thinking).
- B02: [Pentagram, Work](https://www.pentagram.com/work).
- B03: [Studio Olafur Eliasson](https://olafureliasson.net/).
- B04: [iFixit, Repair Guides](https://www.ifixit.com/Guide).
- B05: [Notion Marketplace](https://www.notion.com/templates).
- B06: [Brilliant](https://brilliant.org/).
- B07: [FAO eLearning Academy, What we do](https://elearning.fao.org/mod/page/view.php?id=4550), [Academia en español](https://elearning.fao.org/?lang=es).
- B08: [Tangrama](https://tangrama.co/).
- B09: [Sitioestudio](https://sitioestudio.co/).
- B10: [Estudio huevofrito](https://huevofrito.com.co/).

### Marcos metodológicos

- M01: [Nielsen Norman Group — 10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/), revisión indicada 30-01-2024.
- M02: [W3C — Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/).
- M03: [web.dev — Web Vitals](https://web.dev/articles/vitals), actualización indicada 31-10-2024.

## 14. Control de cambios

| Versión | Fecha | Cambios | Estado |
|---|---|---|---|
| 0.1.0 | 2026-12-07 | Diagnóstico público, benchmark, journeys, criterios y protocolo de validación | Propuesto |

---

**Decisión pendiente:** ratificar Knowledge Studio como hipótesis de dirección, priorizar el cierre de dependencias y relaciones semánticas, y aprobar la auditoría complementaria. La transformación visual debe amplificar el conocimiento aplicado sin comprometer la operación existente.
