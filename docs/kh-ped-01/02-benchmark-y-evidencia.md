# 02 — Benchmark, Clasificación Epistémica de Evidencia y Análisis de Brechas (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 1** y rigor epistémico).  
> **Fuente analizada:** *Portal Formativo Inmersivo y Colaborativo — Arquitectura Pedagógica, Referentes y Diseño Estratégico para el Portal de Formación Phygital del Hub Iwagé* (Google Doc `18XtkwUBW6S1hIFSAkfllzRAXNuHgSXF0EkLcgOUIqvI`, 27 de noviembre de 2026).

---

## 1. Taxonomía Epistémica Obligatoria de Fuentes

La investigación de base advierte expresamente que varias cifras llamativas del sector EdTech provienen de reportes comerciales sin grupos de control aleatorizados. Para impedir decisiones de inversión basadas en marketing externo, este marco impone cuatro etiquetas obligatorias:

| Etiqueta | Qué respalda | Qué uso está **permitido** | Qué uso está **prohibido** |
|---|---|---|---|
| **`[Evidencia académica]`** | Meta-análisis revisados por pares, ensayos aleatorizados y artículos científicos | Fundamentar decisiones pedagógicas estructurales (práctica activa, EMT, recuperación espaciada, CLT, rechazo VAK) | Extrapolar tamaños de efecto de aulas escolares/universitarias como garantías numéricas automáticas en adultos rurales |
| **`[Informe oficial]`** | Estadísticas públicas y multilaterales (DANE, MinTIC ONTIC, UNESCO, OCDE, WEF, BID/CEPAL) | Fijar restricciones de acceso, hardware, conectividad, riesgos de IA y prioridades productivas territoriales | Asumir indicadores promedio nacionales como sustituto de medición propia en cohortes del Hub |
| **`[Resultado observacional]`** | Reportes de uso de plataformas (ej. Ruzuku N=1,3M), estudios de caso institucionales (Tec21, Ruta N, ECA) o encuestas no experimentales | Formular hipótesis de diseño (ej. cohortes con fechas fijas o hilos contextuales) para validar en piloto propio | Atribuir causalidad aislada ignorando precio, autoselección, mediación humana o subsidio |
| **`[Afirmación comercial]`** | Cifras publicadas por vendedores en blogs o páginas de ventas (360Learning, Axonify, NovoEd, Disco, HackU, PwC corporativo) | Identificar patrones funcionales a probar como hipótesis experimentales en el Hub | **Usar tasas de finalización o engagement de proveedores (ej. 83%, 91%, 96%) como KPIs comprometidos o metas garantizadas** |

---

## 2. Restricciones Fijadas por Informes Globales y Realidad Territorial (2023–2026)

### 2.1 Cuatro informes internacionales clave `[Informe oficial]`
1. **UNESCO GEM Report 2023:** la tecnología educativa debe complementar —nunca reemplazar— la interacción presencial y adoptarse solo cuando sea apropiada, equitativa, escalable y sostenible. Advierte que costos de mantenimiento/soporte suelen subestimarse y que menos de 1 de cada 5 de las 100 herramientas EdTech más usadas cumplía estándares de evidencia rigurosa en EE. UU.
2. **OECD Digital Education Outlook 2026:** documenta la desalineación entre desempeño aparente y aprendizaje real (*performance gains alongside learning losses*) cuando la IA se orienta al resultado (*output-oriented*) generando descarga cognitiva nociva. Exige diseñar IA orientada al proceso (tutoría socrática, usos lentos, aumentación docente) y destaca modelos pequeños *offline* (SLMs).
3. **WEF Future of Jobs Report 2025 & LinkedIn Workplace Learning Report:** proyecta transformación del **39%** de habilidades (2025–2030) y sitúa la **gestión ambiental (*environmental stewardship*)** por primera vez entre las 10 habilidades de mayor crecimiento; LinkedIn señala que el principal freno operativo no es desinterés, sino falta de tiempo y respaldo operativo (50% falta de apoyo a líderes, 45% personas sin respaldo en su rutina).
4. **BID y CEPAL (2024–2026):** en América Latina y el Caribe, ~46% accede a empleo formal y ~46% trabaja por cuenta propia o en microempresas ($\le 5$ personas). El Fondo TVET del BID subraya articular formación técnica con economía verde, gestión hídrica y cadenas rurales mediante mentoría territorial.

### 2.2 Realidad digital de Colombia y el Tolima `[Informe oficial]`
Según el **DANE (ECV 2025, 87.060 hogares)** y el **Observatorio Nacional TIC del MinTIC (Índice de Brecha Digital — IBD 2025, publicado en agosto de 2026)**:
- **Acceso por dispositivo:** el **97,0%** de los usuarios de internet en Colombia (**97,8%** en centros poblados y rural disperso) se conecta por teléfono celular; el **89,4%** de quienes tienen celular en zona rural usa *smartphone*. En contraste, en área rural apenas el **12,4%** se conecta por portátil y **11,2%** por computador de escritorio (y análisis secundarios estiman ~63 de cada 100 hogares sin PC).
- **Cuello de botella en el Tolima:** el departamento registró IBD de **0,387** (puesto 13 nacional, mejora frente a 0,398 en 2024), con una **brecha motivacional muy baja (0,062, puesto 12)**, pero una **brecha elevada en Habilidades Digitales (0,581, puesto 13)** —dimensión que explica el **36,1%** de la brecha digital nacional.
- **Mandato de ingeniería para `app_formacion`:** (a) experiencia nativa de smartphone (*mobile-first*, nunca escritorio adaptado); (b) interfaz intuitiva que opere como *alfabetizador digital silencioso* (ley de Jakob, baja fricción cognitiva); (c) diseño progresivo tolerante a desconexión (*offline-first* en campo) para zonas de ladera y fincas (corredor Ambalá–Calambeo, Cañón del Combeima).

---

## 3. Evaluación Comparada de los 15 Referentes de la Investigación

| Referente | Patrón clave reportado | Evidencia / Cifra citada y su calificación | Riesgo o límite crítico | Decisión para Iwagé Conocimiento |
|---|---|---|---|---|
| **NovoEd** | Galería de proyectos con revisión entre pares e hilos contextuales | Cofundador reportó >90% retención pagos / 50%–70% gratuitos tras primera tarea (`[Afirmación comercial]`, 2015); bajas notas en personalización (68/100) en reseñas | Licencia enterprise costosa y opaca | **Adoptar patrón:** galería abierta opcional + discusión por recurso (`KH-08`/`KH-09`). **Descartar:** SaaS. |
| **Maven / altMBA / Disco / Circle / Heartbeat** | Cohortes cortas con fechas fijas, fechas límite y pares | altMBA 96% finalización (`[Resultado observacional]` reseña sector); Disco 76% engagement (`[Afirmación comercial]`); Ruzuku +13,6 pp con hilo contextual y 53,4% en cohortes (`[Resultado observacional]`, sin control causal) | Por encima de 50 personas cae calidad sin co-facilitadores; Maven cobra 10% tras Stripe; SaaS externo resta soberanía | **Adoptar patrón:** cohortes 12–25 personas, 3–5 semanas sobre `edicion-cohorte`. **Descartar:** contratar SaaS externos o pagar comisiones. |
| **360Learning vs Degreed** | Coautoría ágil de expertos internos vs LXP agregador | 360Learning declara 91% finalización (`[Afirmación comercial]`) | LXP agregador genera fatiga de catálogo; si expertos dejan de curar, contenidos envejecen | **Adoptar patrón:** coautoría de maestros del taller/granja en Studio (`KH-05`/`KH-07`). **Descartar:** LXP pasivo. |
| **IDEO U & Acumen Academy** | Retos en el mundo real (*In the Field*), guías descargables, *debriefing* | Acumen/IDEO.org operan ciclos de 7 semanas con alta adopción (`[Resultado observacional]`) | Precio alto en IDEO U (USD 899), caída de profundidad cuando falta mentoría | **Adoptar patrón:** guías de campo accionables y ciclos "construir para pensar". **Descartar:** series largas de video sin práctica. |
| **Mursion** | Juego de roles con *resistencia diseñada* y bucle Preparar -> Practicar -> Reflexionar (*feed-forward*) | Estudio citado en blog del proveedor sobre 4 sesiones de 10 min (`[Afirmación comercial]`); revisión CITE Journal alerta barreras de costo/cultura (`[Evidencia académica]`) | Licenciamiento costoso y baja contextualización cultural | **Adoptar principio:** resistencia calibrada en role-play humano o futura IA (`KH-09`). **Descartar:** plataforma propietaria. |
| **Labster & VR (PwC)** | *Pre-lab* preparatorio + simulaciones inmersivas | Estudio independiente: mejora en simulación 89% (p=2,43e-08) (`[Evidencia académica]`); PwC VR 4x rapidez (`[Afirmación comercial]` / estudio corporativo sin control público completo) | PwC fija paridad VR recién en **375 aprendices** vs aula y **1.950** vs e-learning; Labster desde USD 5.000/año y poca oferta en español | **Adoptar principio:** compuerta *Pre-Lab* móvil de 60–90 min antes del taller/finca. **Descartar:** Labster y cascos VR tempranos. |
| **Axonify** | Microaprendizaje móvil de 3 min y recuperación espaciada | 83% engagement y -41% reclamos de seguridad (`[Afirmación comercial]`) | Orientado a tareas cerradas de retail; alta carga administrativa de taxonomía | **Adoptar principio:** micro-retos espaciados de 3 min en seguridad/mantenimiento. **Descartar:** plataforma cerrada. |
| **Duolingo & Brilliant.org** | Arranque *problem-first* (Brilliant) y micro-fricción diaria | >3M usuarios racha >365 días (`[Afirmación comercial]`); estudios escolares muestran beneficio solo como complemento (`[Evidencia académica]`) | Rachas sustituyen maestría real; ejercicios aislados del entorno productivo | **Adoptar patrón:** acertijo/reto antes de explicación (*problem-first*). **Descartar:** rachas punitivas (*Black Hat*). |
| **École 42** | Grafo visual acotado (*Holy Graph*) y evaluación entre pares | Destacada por UNESCO (`[Informe oficial]`); en 2014 al quitar plazos >=50% perdió constancia (`[Resultado observacional]`) | Sin plazos ni facilitadores ni restricción de opciones, novatos colapsan | **Adoptar patrón:** mostrar solo 1–3 rutas desbloqueables tras diagnóstico. **Descartar:** eliminar facilitadores y plazos. |
| **MIT Fab Academy** | Cadencia semanal diseñar–fabricar–documentar en laboratorio físico | >150 Fab Labs, portafolio de >=20 artefactos (`[Resultado observacional]`) | Exige 30 h/semana, inglés y Git/terminal | **Adoptar patrón:** artefacto + BOM + documentación abierta ligera. **Descartar:** exigir Git/terminal a públicos rurales. |
| **LABIC-SEGIB / Medialab-Prado / LABNL** | Doble convocatoria (proyectos + colaboradores) y mediación cultural | Replicado en ~20 países iberoamericanos (`[Resultado observacional]`) | Riesgo de disolución tras la residencia sin plan de continuidad | **Adoptar patrón:** rol formal de mediación cultural y prototipo abierto (`KH-09`). **Descartar:** eventos aislados sin pos-seguimiento. |
| **Tec21 (Tec de Monterrey)** | Bloques alrededor de un reto real + rúbricas de 4 niveles | Reportes institucionales y estudios SciELO positivos (`[Evidencia académica / Resultado observacional]`) | Sin método único de evaluación formativa; exige reconversión docente | **Adoptar patrón:** estructura reto + micro-módulos *just-in-time* + rúbrica de 4 niveles (`KH-05`). |
| **Laboratoria** | Sprints con ceremonias ágiles y espacio seguro | Reportado en blog BID: >3.500 graduadas, 82% inserción (`[Resultado observacional / autorreporte ONG]`) | Alta intensidad de coaches humanos | **Adoptar patrón:** ceremonias ligeras en cohortes (*Kickoff, Check-in, Sprint Demo, Retrospectiva*). |
| **HackU (Colombia)** | Microcápsulas, retos y validaciones vía WhatsApp | >1,5M cápsulas enviadas, 85% mejora transferencia (`[Afirmación comercial]`) | Insuficiente por sí solo para diseño espacial o construcción física | **Adoptar canal:** WhatsApp vía `n8n`/Chatwoot como capa de activación y recuperación espaciada. **Descartar:** limitar todo a chat. |
| **Ruta N / ECA-FAO / Tecnoparque SENA Tolima** | Compuerta virtual previa (Ruta N), finca como aula (ECA), prototipado local gratuito (SENA Tolima) | ECA con validación global FAO (`[Informe oficial]`); Ruta N >13.000 formados (`[Informe oficial / institucional]`); Nodo Tolima activo en Ibagué | Dependencia de convocatorias, dedicación en comités | **Adoptar patrones:** compuerta nivelación digital (Ruta N), ECA en Granja/Meliponario y alianza territorial con Tecnoparque Nodo Tolima / CCI. |

---

## 4. Matriz de Análisis de Brechas: Propuestas vs Sistema Real y Plan Maestro (`Actividad 1`)

Cada propuesta de la investigación queda clasificada en exactamente una de las seis categorías solicitadas para no perturbar la línea base de `KH-00R.1`:

| # | Propuesta de la investigación | Situación actual AS-IS (`app_formacion` / ecosistema) | Clasificación (`Actividad 1`) | Épica / Destino en Plan Maestro |
|---|---|---|---|---|
| 1 | Ecosistema multimarca bajo identidad unificada y catálogo + biblioteca propios | Ya diseñado y en ruta: `subject_key`, `6` colecciones aditivas, `/explorar`, `/mi-aprendizaje` integrado con `app_reservas` | **Existente y reutilizable** *(en ruta V1)* | `KH-02`–`KH-04` (intacto) |
| 2 | Estructura modular de práctica de campo en 10 pasos con enlaces profundos a app operativa | `leccion.campo-10-pasos` ya existe en Strapi (16 lecciones) + SSO HMAC con `app_gallinero` (`/api/escuela/sso`) | **Existente y reutilizable** | `KH-05` (generalización multi-marca) |
| 3 | Check-in presencial con QR y verificación pública de certificados | `matricula.qr_token` (`/operacion/asistencia`), `certificado` PDF+QR (`/verificar/[codigo]`) | **Existente que requiere extensión** | `KH-05` (`D-06`) y `KH-06` (`EventEdition`) |
| 4 | Canal de seguimiento diario y recuperación espaciada por WhatsApp | `n8n` ya recibe webhooks HMAC y existen conectores Chatwoot/WhatsApp en el ecosistema | **Existente que requiere extensión** | Piloto 1 (operativo) + `KH-08` |
| 5 | Ayudas de desempeño inmediato en 2 toques y QR de estación física | Existen fichas textuales y 14 `guia_kit` sin binarios; falta QR de estación vinculado a `visibilidad` y activos reales | **Existente que requiere extensión** | Activos Olas 0–2 + `KH-04`/`KH-06` |
| 6 | Criterios editoriales *Action Mapping*, CLT/Mayer, EMT y prohibición de VAK | No hay checklist pedagógico formal en producción de activos ni en Strapi | **Proceso editorial u operativo sin desarrollo** | Inmediato en Olas 1–3; formalizado en `KH-07` |
| 7 | Taxonomía del conocimiento (5 momentos, contextos, objetivos, modalidades de ayuda) | No existe en `programa` ni en la especificación `KH-02` actual | **Nueva capacidad** *(ligera)* | Evaluada para `KH-02` (`D-PED-02`, sin colecciones nuevas) |
| 8 | Composición de *Misiones Vivas* con compuerta *Pre-Lab*, equipos, rúbricas de 4 niveles y LTEM | `programa`/`edicion-cohorte`/`entrega-practica` existen, pero sin rúbrica estructurada ni flujo Pre-Lab/co-evaluación | **Nueva capacidad** | `KH-05` / `KH-06` / `KH-08` |
| 9 | Tablero LTEM y seguimiento configurable de transferencia a 30/60/90 días | Hoy solo existe `progreso_pct` y `entrega-practica` (`0` registros); requiere validación en campo antes de automatizar | **Hipótesis experimental** | Piloto Pedagógico 1 -> `KH-08` |
| 10 | Registro *offline-first* en campo (IndexedDB + UUID idempotente) acotado a un flujo de bitácora | No implementado en `app_formacion` (`app_gallinero` tiene precedentes offline, no el portal) | **Hipótesis experimental** | Evaluado en Piloto 1; piloto técnico en `KH-08` |
| 11 | Vocabulario de eventos `xAPI-ready` y compatibilidad futura Open Badges 3.0 | Eventos internos mínimos (`evento_inbox`); `certificado` es PDF+QR | **Nueva capacidad** *(preparación de esquema sin LRS ni reemplazo de PDF)* | `KH-08` (`xAPI-ready`) y `KH-09` (Open Badges 3.0) |
| 12 | Modos pedagógicos de IA (Tutor Socrático y Simulador de Resistencia Calibrada) y lectura de sensores (Home Assistant) | Hay capacidades IA en el ecosistema y HA en Granja, pero cero integración autorizada por `AccessGrant` | **Nueva capacidad** *(condicionada)* | `KH-09` (tras `Gate V2`) |
| 13 | Contratar SaaS de cohortes (Circle, Disco, Heartbeat, Maven), Axonify, Labster, cascos VR, instalar Moodle/Open edX o desplegar LRS desde el día 1 | Violan restricciones de no duplicar identidad/comercio, no crear LMS paralelo ni contratar plataformas externas | **Diferida o descartada** | **Descartada** (y LRS independiente diferido a revisión post-`KH-08`) |
| 14 | Clasificación o personalización por estilos de aprendizaje VAK y puntos/rachas punitivas (*pointsification*) | No existe en código | **Diferida o descartada** | **Descartada permanentemente** |

---

## 5. Referencias Trazables de la Investigación Base

Las fuentes empíricas e institucionales citadas en este documento corresponden al inventario bibliográfico verificado en el documento fuente (`18XtkwUBW6S1hIFSAkfllzRAXNuHgSXF0EkLcgOUIqvI`), destacando:
- Reich & Ruipérez-Valiente (*Science*, 2019 — *The MOOC pivot*); Jordan (2015 — mediana 12,6% MOOCs); Blume, Ford, Baldwin & Huang (*Journal of Management*, 2010 — transferencia en habilidades abiertas vs cerradas); Saks & Belcourt (*Human Resource Management*, 2006).
- Dekker et al. (*Frontiers in Psychology*, 2012) & IQ Metrics Research (2026 — neuromitos); Adesope et al. (2017 — recuperación); Cepeda et al. (2006 — práctica distribuida); Keith & Frese (*Journal of Applied Psychology*, 2008 — EMT); Freeman et al. (*PNAS*, 2014 — aprendizaje activo STEM); Edmondson (1999 — seguridad psicológica); Sailer & Homner (*Educational Psychology Review*, 2020 — gamificación); Means et al. (2010/2013 — *blended learning*).
- UNESCO GEM Report (2023); OECD Digital Education Outlook (2026); WEF Future of Jobs (2025); BID/CEPAL (2024–2026); DANE ECV (2025); MinTIC ONTIC IBD (2025/2026); Thalheimer LTEM v13 (2024).
