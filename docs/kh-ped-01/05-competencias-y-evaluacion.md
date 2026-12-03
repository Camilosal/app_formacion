# 05 — Competencias, Modelo LTEM y Evaluación de Transferencia (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 6**).  
> **Política anti-vanidad:** Las tasas de finalización o engagement reportadas por plataformas comerciales (ej. 91% 360Learning, 96% altMBA, 83% Axonify, 85% HackU) **no se adoptan como metas garantizadas**. Todo indicador en `app_formacion` mide desempeño observable y transferencia real calibrada en pilotos propios.

---

## 1. Modelo de Evaluación de Seis Capas Inspirado en LTEM v13

Adoptando el marco *Learning-Transfer Evaluation Model* (LTEM v13, Thalheimer 2024), integrado con los *Required Drivers* de Kirkpatrick Nivel 3 y los ciclos de creación de valor de Wenger-Trayner (2011), se establecen **seis capas diferenciadas**. Ninguna capa inferior puede presentarse como evidencia de una capa superior:

| # | Capa del modelo | Equivalencia LTEM v13 / Wenger | Qué valida (y qué **NO** valida) | Instrumento operativo en `app_formacion` | Uso permitido en tablero del Hub |
|---|---|---|---|---|---|
| **1** | **Participación** | LTEM Tiers 1–2 y 3B *(Asistencia, Actividad, Satisfacción clásica)* | Mide fricción operativa, asistencia y permanencia. **NO valida aprendizaje ni competencia.** | `progreso-leccion`, `matricula.asistencia_confirmada_at`, alertas al mediador tras **10 días sin actividad** (antes del umbral de 28 días) y pulso breve de 3 preguntas (*¿qué fue confuso?, ¿qué ajustarías?, ¿qué harás distinto?*). | Semáforo diagnóstico UX y retención temprana; **prohibido** reportarlo como "aprendizaje logrado". |
| **2** | **Comprensión** | LTEM Tiers 3A y 4A *(Percepción de aplicabilidad + Conocimiento fundacional)* | Valida comprensión causal de principios necesarios para decidir y detectar barreras ambientales. Descarta trivia memorística (Tier 4B). | `leccion.quiz` con preguntas situadas y micro-retos de recuperación espaciada + retroalimentación explicativa. | Compuerta formativa en *Pre-Lab* y refuerzo post-sesión. |
| **3** | **Toma de decisiones** | LTEM Tier 5 *(Competencia en toma de decisiones)* | Valida si el participante sabe **qué decidir** ante dilemas técnicos realistas con restricciones (presupuesto, norma NSR-10, sanidad biológica). | Casos ramificados en aula/taller, simulaciones con *resistencia calibrada* (presencial o futura IA `KH-09`), aplicados idealmente con retardo >=7 días para medir retención. | Criterio de avance intermedio dentro de una Misión Viva. |
| **4** | **Desempeño observable** | LTEM Tier 6 / *Valor Aplicado* | Valida si la persona **puede ejecutar** la tarea o producir un artefacto funcional real con criterios de calidad. | `entrega-practica` con artefacto tangible o digital + evaluación mediante **rúbrica de 4 niveles** por facilitador y revisión entre pares. | **Requisito mínimo indispensable** para aprobar misión, emitir `certificado` (`D-06`) o futura credencial portable. |
| **5** | **Transferencia (30/60/90 días)** | LTEM Tier 7 + *Required Drivers* | Valida apropiación sostenida en el entorno real del usuario fuera del aula (diferenciando transferencia **asistida** vs **autónoma**). | Seguimiento configurable a **30, 60 y 90 días** (WhatsApp + clínica día 30 + evidencia real) verificando uso de ayudas QR, soporte de pares y evidencia fotográfica/métrica (ya que autorreporte solo correlaciona r=0,26–0,28 según Blume et al. 2010). | Indicador principal de eficacia pedagógica en pilotos y V3. |
| **6** | **Impacto** | LTEM Tier 8 / *Valor Realizado* | Valida efectos operativos, económicos o ambientales en actores del Hub, examinando también **efectos no deseados**. | Cruce controlado en V3 con indicadores reales: reducción de retrabajos/garantías en Espacios Plus, estabilidad de colonias/trazabilidad en Meliponas/Granja o ahorro/ingresos documentados en proyectos. | Reservado a misiones insignia en V3 con evaluación pre/post o series temporales. |

---

## 2. Rúbrica Estándar de Cuatro Niveles (`Tec21` Adaptada)

Toda evidencia práctica en una Misión Viva (`entrega-practica`) se evalúa en una escala uniforme de cuatro niveles (`1` a `4`), evitando evaluaciones binarias opacas (*aprobado/reprobado sin feedback*) o notas escolares arbitrarias:

| Dimensión evaluable | 1. Incipiente | 2. Básico | 3. Sólido *(Mínimo aprobatorio)* | 4. Destacado |
|---|---|---|---|---|
| **A. Diagnóstico y criterio técnico** | Ejecuta sin identificar restricciones del contexto ni variables críticas. | Reconoce variables básicas del caso, pero omite restricciones clave o seguridad. | Diagnostica correctamente contexto, restricciones técnicas/normativas y criterios de seguridad. | Optimiza el diagnóstico articulando variables sistémicas y anticipando trade-offs. |
| **B. Ejecución del artefacto o procedimiento** | Entregable incompleto o no funcional respecto al reto planteado. | Entregable funcional parcial con desviaciones que requieren corrección guiada. | Entregable funcional, seguro y completo acorde con los requisitos del reto. | Entregable funcional con acabado superior, reproducible por terceros y adaptado al entorno real. |
| **C. Gestión de errores e iteración (EMT)** | Oculta fallos o repite el mismo error sin diagnóstico causal. | Identifica el fallo solo con ayuda del facilitador y aplica un ajuste puntual. | Documenta al menos un fallo real, analiza su causa raíz y verifica la corrección. | Capitaliza errores propios/de pares en reglas preventivas útiles para futuros equipos. |
| **D. Documentación y potencial de transferencia** | Sin registro comprensible ni plan de aplicación fuera de la sesión. | Registro parcial que requiere explicación oral para entenderse; plan vago. | Documenta paso a paso con lista de chequeo/evidencia clara y define próxima aplicación real. | Documentación abierta ejemplar (bajo consentimiento) reutilizable como referencia para la comunidad. |

### Reglas de Aprobación y Privacidad en Evaluación
- **Umbral aprobatorio de misión:** alcanzar **mínimo Nivel 3 (`Sólido`) en B (Ejecución) y al menos Nivel 2 (`Básico`) en A, C y D** (sin faltas críticas de seguridad física/bioseguridad). Quien quede en Nivel 1 o 2 recibe `estado_revision = ajustes_solicitados` con `feedback_instructor` accionable para reintento formativo.
- **Anti-*free-riding* en entregas grupales:** la evaluación combina calificación del artefacto del equipo (con **expositor seleccionado aleatoriamente**) + **reflexión metacognitiva individual obligatoria** en `entrega-practica`.
- **Persistencia incremental:** en V1–Piloto 1 no se altera el esquema de `entrega-practica`; en **`KH-05`** se propone añadir campo JSON estructurado (`rubrica_evaluacion_json`) conservando intactos `estado_revision`, `feedback_instructor` y `privacidad = privada_titular`.

---

## 3. Hipótesis Configurable de Seguimiento a 30, 60 y 90 Días

La investigación propone cortes a 30, 60 y 90 días basados en el decaimiento temporal de la transferencia documentado por Saks y Belcourt y el umbral de retención. En `app_formacion` esta cadencia se adopta explícitamente como **hipótesis inicial configurable por tipo de misión**, **no** como dogma rígido:

| Ventana | Objetivo del punto de control | Formato ligero de captura | Pregunta / verificación central |
|---|---|---|---|
| **Día 30** *(Hito clínico)* | Consolidar primer ciclo de uso autónomo y destrabar barreras tempranas | Clínica sincrónica breve (30–45 min) o chequeo WhatsApp + 1 foto/registro en `entrega-practica` | *"Muéstrame un caso real donde aplicaste el protocolo o herramienta y qué obstáculo apareció."* |
| **Día 60** *(Ajuste opcional según ciclo productivo)* | Verificar persistencia sin acompañamiento semanal del facilitador | Micro-pulso de 2 min por WhatsApp + revisión opcional de *Required Drivers* (ayudas QR usadas) | *"¿Qué parte del procedimiento sigues usando sin guía y qué adaptaste a tu contexto?"* |
| **Día 90** *(Cierre de transferencia)* | Validar apropiación sostenida (LTEM Tier 7) y recoger evidencia pre-Tier 8 | Evidencia verificable (foto de estado, registro en app operativa o validación de par/cliente) | Contrastar autoevaluación frente a artefacto real o registro operativo; clasificar como transferencia *asistida*, *autónoma* o *no transferida*. |

> [!NOTE]
> **Configurabilidad por dominio (`D-PED-04`):** en ciclos biológicos rápidos (ej. revisión de colmenas o lotes de Granja) la ventana puede configurarse en **15 / 45 / 90 días**; en proyectos de obra o mobiliario a medida (Espacios Plus) puede requerir **30 / 60 / 120 días** según entrega de proyecto real.

---

## 4. Conciliación con Competencias y Certificados (`D-06` en `KH-05`)

Actualmente en `app_formacion` se detectó desfase entre `horas_certificadas` declaradas en Strapi y la duración real de las lecciones digitales (ej. `taller-meliponicultura-basica`: `14h` vs `345 min`; `escuela-operacion-iwagranja`: `8h` vs `36 min`, pendiente de decisión **`D-06`** en [`../kh-00/PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md)).

El enfoque `KH-PED-01` resuelve esa brecha de fondo:
1. Las horas certificadas solo pueden incluir **carga digital verificable + carga práctica presencial/de campo evaluada mediante rúbrica Tier 6** (nunca horas infladas por lectura pasiva).
2. Cada certificado emitido (`certificado`) deberá detallar en su metadata/reverso de verificación las **competencias validadas** y el **nivel mínimo de rúbrica superado**, preparando sin ruptura la evolución futura hacia Open Badges 3.0 en `KH-09`.
