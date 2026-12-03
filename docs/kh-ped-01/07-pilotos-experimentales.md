# 07 — Diseño del Piloto Pedagógico Experimental (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (`D-PED-03`, cubre **Actividad 8**).  
> **Independencia total de `KH-04`:** Este piloto pedagógico es **completamente independiente** del piloto técnico vertical `KH-04` (`tierras-protocolo-vap-propietarios` + `ep-guia-acabados-barnizado`), **no detiene `KH-01`** y **no bloquea ni altera `Gate V1`**.

---

## 1. Evaluación Comparativa de las Dos Misiones Candidatas

| Criterio de evaluación | Opción A: *Neurodiseño y evolución espacial* — `espacios_plus` | Opción B: *Sistemas vivos y trazabilidad* — `iwage_granja` + `iwage_meliponas` |
|---|---|---|
| **Disponibilidad real de recursos AS-IS** | **Baja hoy:** sus 14 `guia_kit` figuran en `formacion.programas`, pero tienen `0` PDFs/planos reales producidos (1 en Ola 0, 7 en Ola 1, 6 en Ola 2). | **Alta hoy:** existen programas estructurados en Strapi (`taller-meliponicultura-basica`, `meli-trazabilidad-cosecha-miel`, `meli-prae-educativo-escolar`, `escuela-operacion-iwagranja` + `leccion.campo-10-pasos`), 58 bitácoras en `app_iwage` y `app_gallinero` operativa. |
| **Escenario físico y capacidad de facilitación** | Taller de carpintería Espacios Plus en Ibagué con alta carga productiva comercial; requiere tiempo de maestros carpinteros y adecuación de estaciones de práctica. | Granja Iwagé (corredor Ambalá, Ibagué) y Meliponario ya están diseñados como aula viva territorial con experiencia guiada de campo. |
| **Seguridad física para participantes diversos** | **Riesgo medio-alto** si incluye corte/maquinaria o herramientas eléctricas sin *Pre-Lab* estricto ni supervisión estrecha; menor si se restringe a medición/diseño espacial. | **Riesgo bajo-medio:** las abejas nativas sin aguijón (*meliponinos*) no pican; requiere protocolo estándar de campo (calzado cerrado, hidratación, bioseguridad apícola y senderos). |
| **Posibilidad real de seguimiento a 30/60/90 días** | **Lenta/Compleja:** ejecutar una adecuación habitacional o compra/fabricación de mueble suele exceder 60–90 días y depende de presupuesto familiar o entrega de obra. | **Alta y observable:** los ciclos de inspección de colmena, registro de bitácora, control sanitario, humedad o trazabilidad de lote muestran cambios reales verificables exactamente a 30, 60 y 90 días. |
| **Alineación anti-neuromitos** | El término *"Neurodiseño"* exige refactor editorial previo hacia *"Diseño espacial basado en evidencia (luz, orden y rutina)"* para no inducir neuromitos. | Cero riesgo de pseudociencia: se basa en ecología productiva, trazabilidad verificable y ECA-FAO. |

### Decisión Propuesta (`D-PED-03`)
- **Misión seleccionada para Piloto Pedagógico 1:** **`Sistemas vivos y trazabilidad — Granja Iwagé e Iwagé Meliponas`**.
- **Segunda ola (Piloto Pedagógico 2, diferido):** *Evolución espacial y mobiliario basado en evidencia — Espacios Plus*, una vez completada la Ola 1/2 de sus guías reales y validado el protocolo de seguridad en taller o formato de diseño sin maquinaria.

---

## 2. Ficha Completa del Piloto Pedagógico 1: *Sistemas Vivos y Trazabilidad*

### 2.1 Hipótesis Experimentales Falsables (`H-PED-1` a `H-PED-5`)

| ID | Hipótesis por validar | Cómo se mide en el piloto | Criterio de validación / pivote |
|---|---|---|---|
| **`H-PED-1`** | La compuerta móvil *Pre-Lab* (60–90 min) reduce fricción operativa y errores básicos al llegar a Granja/Meliponario. | % inscritos que completan *Pre-Lab* antes de la jornada + calificación diagnóstica inicial en sitio. | Validada si >=75% de asistentes completa *Pre-Lab* desde celular y facilitador reporta reducción de tiempo de nivelación presencial. |
| **`H-PED-2`** | Los QR físicos en estaciones + fichas visuales (<=7 elementos clave) se consultan activamente en campo en <=2 toques. | Conteo de escaneos/consultas durante la jornada y verificación de comprensión en sitio. | Validada si >=70% de participantes usa al menos 2 fichas QR sin ayuda técnica de escritorio. |
| **`H-PED-3`** | El registro guiado de errores reales (EMT) en equipos de 3–4 personas mejora la capacidad diagnóstica frente a solo recibir charla expositiva. | Desempeño en Dimensión C (EMT) de la rúbrica de 4 niveles + evaluación de caso de falla al día 7+. | Validada si >=75% de participantes alcanza Nivel >=3 (`Sólido`) en ejecución y diagnóstico de error. |
| **`H-PED-4`** | Los micro-retos espaciados por WhatsApp (3 min) sostienen el vínculo entre sesiones sin requerir plataforma externa adicional. | Tasa de respuesta a pulsos semanales y días 7/21/30 + bajas voluntarias (`STOP`). | Validada si >=60% responde al menos 3 de 4 micro-retos y tasa de baja <10%. |
| **`H-PED-5`** | Una clínica día 30 y seguimiento configurable a 60/90 días detectan transferencia real (Tier 7) más allá de completar la cohorte. | Evidencia verificable (foto + bitácora o registro operativo) presentada en día 30 y día 90. | Validada si >=40% presenta evidencia observable de aplicación real al día 90 (umbral conservador propio, no meta comercial inflada). |

### 2.2 Población Objetivo y Conformación
- **Tamaño de cohorte:** **12 a 18 participantes** (máximo 4–5 equipos de **3 a 4 personas** para asegurar seguridad psicológica y evitar *social loafing*).
- **Perfil:** productores peri-urbanos/rurales del Tolima, custodios de meliponarios iniciales, emprendedores agroecológicos y clientes/visitantes de Granja Iwagé con acceso a smartphone (con nivelación digital silenciosa en Semana 0).
- **Mediación y facilitación:** 1 facilitador técnico (Meliponario/Granja) + 1 mediador de cohorte (~3 horas/semana dedicadas a seguimiento, seguridad psicológica y revisión).

### 2.3 Secuencia de Actividades (4 Semanas + Seguimiento 30/60/90 Días)

| Momento | Modalidad | Reto / Actividad central | Entregable y evidencia |
|---|---|---|---|
| **Semana 0 — Pre-Lab y Diagnóstico** | Móvil asíncrono + WhatsApp | Diagnóstico inicial (nociones previas y manejo móvil básico, **cero VAK**) + lectura de ficha de bioseguridad y anatomía básica de colonia/sistema vivo (`<=7` ítems) + chequeo de 5 preguntas. | `progreso-leccion` completado (`Pre-Lab` habilita asistencia presencial). |
| **Semana 1 — Detonante ECA en Granja** | Presencial (3 h en Granja Ambalá / Meliponario) | **Reto:** diagnosticar el estado real de 2 estaciones (una colmena / subsistema de trazabilidad) escaneando sus **QR físicos** para usar listas de chequeo en móvil. | Checklist de inspección de campo + 1 pregunta de hipótesis por equipo. |
| **Semana 2 — Práctica encarnada + EMT** | Presencial / campo + 2 micro-retos WhatsApp | Simulación y análisis de fallas frecuentes (humedad excesiva, ingreso de fóridos/plagas, pérdida de trazabilidad de lote) aplicando **EMT**: provocar diagnóstico sin castigo, documentar causa raíz y corrección. | Bitácora EMT del equipo + micro-reto individual de recuperación al día 7. |
| **Semana 3 — Prototipo de Trazabilidad** | Trabajo autónomo guiado + Daily/Check-in corto | Diseñar e implementar un **protocolo mínimo viable de bitácora y registro de lote/inspección** aplicable al proyecto o espacio propio del participante (formato físico/digital simple, cero Git obligatorio). | Borrador de protocolo + revisión cruzada entre 2 equipos usando rúbrica. |
| **Semana 4 — Sprint Demo y Doble Bucle** | Presencial o híbrida (2 h) | Presentación de 5 min con **expositor elegido al azar** del equipo + entrega de protocolo final + **reflexión metacognitiva individual** (*¿qué creía al inicio que hoy ajusté?*). | `entrega-practica` (`privada_titular` por defecto) evaluada con rúbrica de 4 niveles. |
| **Días 30, 60 y 90 — Transferencia** | WhatsApp + Clínica sincrónica día 30 | Días 7/21/30: micro-retos de 3 min por WhatsApp; Día 30: clínica de obstáculos (45 min) compartiendo fallos reales; Días 60 y 90: envío de foto/registro real de bitácora aplicada. | Verificación Tier 7 (asistida vs autónoma) + revisión de *Required Drivers*. |

### 2.4 Rúbrica Específica de 4 Niveles (Resumen Piloto 1)
- **A. Diagnóstico y bioseguridad:** identifica variables críticas de colonia/cultivo (temperatura, sellado, plagas, limpieza de lote) y aplica normas de seguridad sin intervención del facilitador en Nivel 3 (`Sólido`).
- **B. Ejecución de trazabilidad:** registra lote, fecha, estación, observaciones y acciones correctivas de forma completa y legible (`Sólido`), reproducible por otro miembro (`Destacado`).
- **C. Gestión de error (EMT):** documenta una anomalía real o simulada, formula hipótesis causal correcta y define medida preventiva (`Sólido`).
- **D. Documentación y transferencia:** define plan concreto de uso a 30 días en su finca/proyecto o en estación adoptada de la Granja (`Sólido`).

### 2.5 Presupuesto Estimado y Herramientas (Cero Licencias SaaS Nuevas)
El piloto opera reutilizando `app_formacion`, `app_reservas` (inscripción/cupos), `n8n`/WhatsApp y espacios físicos propios del Hub (`COP`):

| Rubro operativo | Estimación de esfuerzo / costo directo | Nota de control |
|---|---|---|
| Licencias de LMS o plataformas SaaS externas | **COP 0** | Prohibido contratar terceros. |
| Señalización QR laminada resistente a intemperie (6–8 estaciones) | **COP 120.000 – 200.000** | Placas físicas en Meliponario y estaciones de Granja. |
| Insumos didácticos de campo y bioseguridad básica (cohorte 15 pax) | **COP 350.000 – 600.000** | Guantes, bitácoras impresas de respaldo, envases muestra/lotes. |
| Refrigerio/logística encuentros presenciales (2–3 jornadas en Granja) | **COP 450.000 – 750.000** | Ajustable según tarifa de inscripción o alianza institucional. |
| Dedicación humana (facilitación técnica + mediación + seguimiento 90d) | **~24–30 horas totales** | Repartidas en 4 semanas (~4 h/sem) + clínica día 30 + revisión días 60/90. |
| **Costo directo incremental efectivo (excluyendo nómina base)** | **COP 920.000 – 1.550.000** | Financiable vía matrícula piloto acotada o presupuesto de validación sin riesgo de software. |

### 2.6 Privacidad, Seguridad y Evidencias del Piloto
- **Privacidad:** fotos de fincas o emprendimientos de participantes se almacenan bajo `privada_titular` (`AJ-10`); cualquier caso publicado en Portafolio Abierto exige autorización escrita expresa y anonimización de ubicación exacta si el participante lo solicita.
- **Seguridad en campo:** verificación obligatoria de alergias conocidas, uso de calzado cerrado/ropa protectora en senderos de Granja, manejo responsable de colmenas nativas sin extracción destructiva y suspensión climática segura en lluvias intensas del corredor Ambalá.
- **Indicadores de salida del piloto:** si >=70% completa los sprints y >=40% verifica transferencia a 90 días con baja fricción técnica, se promueve la estandarización en **`KH-05`** y **`KH-08`**; si aparece fricción severa por falta de señal celular en finca, se activa evidencia para evaluar **`D-PED-05`** (*offline-first* acotado).
