# 01 — Fundamentos Pedagógicos y Criterios Editoriales (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 5**).  
> **Alcance:** Criterios pedagógicos y editoriales aplicables a recursos, microlecciones, guías de campo y futuras Misiones Vivas en `app_formacion`, alineados con [`../kh-00/PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md).

---

## 1. Diagnóstico: Por Qué Fracasan las Galerías Pasivas

Publicar videos pregrabados y PDFs en un catálogo sin estructura de aplicación reproduce cuatro fallas documentadas por la literatura empírica (citada en la investigación base):

1. **Deserción previa al inicio y abandono longitudinal:** en el estudio longitudinal de Reich y Ruipérez-Valiente (*Science*, sobre 12,67 millones de registros en 565 iteraciones de HarvardX y MITx), el **52%** de los inscritos nunca abrió el material y las bajas tasas de finalización no mejoraron en seis años `[Evidencia académica]`. Katy Jordan (2015, 221 MOOCs) halló una mediana de finalización del **12,6%** (rango 0,7%–52,1%) `[Evidencia académica]`, y un experimento aleatorizado con acceso y certificados gratuitos en Coursera en Costa Rica registró **10%** de finalización `[Evidencia académica]`.
2. **Umbral crítico de desconexión a 28 días:** análisis temporales de abandono en cursos autodirigidos (*Computers & Education*, 2020) observaron que más del **96%** de quienes acumulan cuatro semanas seguidas (28 días) sin actividad abandona definitivamente `[Evidencia académica]`.
3. **Paradoja de la elección y escasez de tiempo:** cuando el usuario dispone de ventanas cortas (consultoría de Bersin by Deloitte estima ~1% de la semana laboral, ~24 min `[Resultado observacional]`), una galería sobrecargada sin rutas sugeridas induce parálisis decisoria.
4. **Deterioro de transferencia (*scrap learning*):** completar un contenido no equivale a cambiar la práctica. Brinkerhoff estima que una alta proporción de la formación tradicional no se traduce en práctica sostenida `[Resultado observacional]`; Saks y Belcourt (*Human Resource Management*, 2006) reportaron caídas en la transferencia percibida desde 62% al cierre hasta 44% a los 6 meses y 34% al año cuando falta refuerzo en el entorno `[Resultado observacional]`. Crucialmente, el meta-análisis de Blume et al. (*Journal of Management*, 2010, 89 estudios) probó que en **habilidades abiertas** (co-diseño, sostenibilidad sistémica, gestión rural o proyectos), el clima de transferencia, el apoyo de pares y la disponibilidad de herramientas pesan mucho más que en habilidades cerradas de repetición mecánica `[Evidencia académica]`.

---

## 2. Blindaje Explícito contra Neuromitos y Pseudociencia

> [!CAUTION]
> **Regla editorial inviolable:** En `app_formacion` queda **prohibido** clasificar participantes, segmentar rutas o etiquetar recursos usando estilos de aprendizaje **VAK (Visual, Auditivo, Kinestésico)**, dominancia hemisférica ("cerebro izquierdo/derecho"), *Brain Gym* o afirmaciones neurocientíficas sin respaldo empírico directo.

### Evidencia que sustenta esta prohibición
- La OCDE (2002) define los neuromitos como malinterpretaciones de hallazgos cerebrales usadas para justificar intervenciones educativas `[Informe oficial]`.
- Dekker et al. (2012, *Frontiers in Psychology*, N=242 docentes) mostró creencias del 93%–96% en estilos VAK y 86%–91% en dominancia hemisférica, además de hallar que saber datos generales del cerebro sin formación crítica incluso correlacionó positivamente con creer en neuromitos ($\beta = 0,24$) `[Evidencia académica]`.
- Una compilación meta-analítica reciente (IQ Metrics Research, 2026, 41 encuestas, N=23.424 docentes en 25 países, incluyendo Chile 95% y Argentina 86%) confirma la persistencia del 93% en estilos de aprendizaje y 70% en dominancia hemisférica `[Evidencia académica / Compilación observacional]`.
- Las revisiones empíricas refutan la hipótesis de emparejamiento (*meshing hypothesis*): adaptar el formato al estilo autodeclarado no mejora el aprendizaje y duplica costos de producción. En contraste, **combinar representaciones verbales y visuales con práctica motora pertinente para todos los participantes** sí mejora comprensión y retención `[Evidencia académica]`.

### Traducción a las marcas del Hub Iwagé
Este blindaje armoniza directamente con el principio editorial ya adoptado por Espacios Plus: diseñar *"sin promesas neuro: luz, textura, orden y rutina"*. Cualquier recurso titulado históricamente con términos como "neurodiseño" deberá explicitar sus variables observables (iluminación natural, ergonomía, carga visual, acústica, orden espacial y rutinas) sin atribuciones neurocientíficas infundadas.

---

## 3. Los 10 Pilares Pedagógicos de `app_formacion`

La arquitectura pedagógica de Iwagé Conocimiento integra diez corrientes complementarias con respaldo empírico, organizadas en un ciclo cerrado que conecta el portal digital con el territorio físico:

```mermaid
flowchart TD
    M["1. Action Mapping y 5 Momentos de Necesidad (Meta observable)"] --> D["2. Diagnóstico inicial y Pre-Lab móvil (sin VAK)"]
    D --> R["3. Reto real (ABR) + Recuperación espaciada"]
    R --> P["4. Práctica encarnada en equipo + Gestión de errores (EMT)"]
    P --> C["5. Artefacto verificable (Construccionismo) + Metacognición"]
    C --> T["6. Comunidad de práctica + Seguimiento 30/60/90 días"]
    T -. "Retroalimenta nuevos retos" .-> M
```

| # | Pilar pedagógico | Referentes principales | Evidencia de respaldo | Regla operativa en Iwagé Conocimiento |
|---|---|---|---|---|
| **1** | **Action Mapping** | Cathy Moore | Enfoque pragmático orientado a desempeño: parte de meta medible -> acciones observables -> barreras (entorno, conocimiento, habilidad, motivación) | Ningún módulo ni guía se aprueba por "acumulación de teoría"; todo bloque declara qué acción concreta destraba en taller, finca o vivienda. |
| **2** | **5 Momentos de Necesidad** | Bob Mosher & Conrad Gottfredson | Modelo operativo de *workflow learning* | Separar UX de **Aplicar / Cambiar / Resolver** (ayudas inmediatas de 2 min en 2 toques o QR) frente a **Nuevo / Más** (rutas y misiones de 3–5 semanas). |
| **3** | **Aprendizaje Basado en Retos (ABR)** | Modelo Tec21 / LXD | Estudios institucionales reportan mayor compromiso y desarrollo de competencias frente a materias aisladas `[Resultado observacional]`, advirtiendo exigencia en rol docente | Abrir siempre con un problema situado real (*problem-first*, estilo Brilliant) antes de entregar definiciones abstractas *just-in-time*. |
| **4** | **Recuperación espaciada e intercalado** | Adesope et al. (2017); Cepeda et al. (2006) | Meta-análisis Adesope: g=0,70; aulas reales (53 estudios): g=0,37 recuperación, g=0,20 espaciado, g=0,40 intercalado; meta-análisis 2025: requiere retroalimentación explicativa (g=0,50) `[Evidencia académica]` | Incluir micro-retos de recuperación (días 1, 7, 21 y 30 post-sesión) con retroalimentación explicativa inmediata; prohibir exámenes de memoria literal sin contexto. |
| **5** | **Dificultades deseables y Gestión de errores (EMT)** | Robert Bjork; Keith & Frese (2008) | Meta-análisis EMT (24 estudios, N=2.183): Cohen's d=0,44 global, d=0,56 post-entrenamiento y **d=0,80 en transferencia adaptativa** `[Evidencia académica]` | Incorporar registro guiado de errores reales y diagnóstico ("qué falló, por qué y cómo se corrige") con andamiaje suficiente para evitar frustración. |
| **6** | **Carga Cognitiva (CLT) y Codificación Dual** | John Sweller; Allan Paivio; Richard Mayer | Memoria de trabajo limitada (~4 bloques simultáneos); señalización y contigüidad potencian aprendizaje multimedia, sujeto a refuerzo espaciado `[Evidencia académica]` | Aplicar **coherencia** (cero fotos decorativas), **señalización** (flechas/etiquetas sobre planos/esquemas), **contigüidad** y techo de **<=7 elementos clave** por ficha visual. |
| **7** | **Cognición Encarnada y Neurociencia Afectiva** | Meta-análisis aprendizaje encarnado; Mary Helen Immordino-Yang | Encarnación activa en grupos pequeños g=0,406 vs pasiva g=0,112 n.s. `[Evidencia académica]`; emoción y relevancia personal orientan procesamiento profundo | Acoplar cada explicación a manipulación física o caso del propio espacio/finca del aprendiz; evitar gestos o dinámicas desconectadas del concepto. |
| **8** | **Aprendizaje Activo, Colaborativo y Gamificación *White Hat*** | Freeman et al. (2014); Sailer & Homner (2020); Deci et al. (1999); BJ Fogg (`B=MAP`); Octalysis | Freeman (225 estudios STEM): +0,47 DE y caída reprobación 33,8%->21,8% `[Evidencia académica]`; Sailer & Homner: narrativa g=0,76 y colaboración+competencia g=0,73 vs competencia pura conductual g=-0,01 `[Evidencia académica]` | Priorizar narrativa territorial (*Epic Meaning*), propiedad de artefactos y logros de equipo; prohibir *pointsification* y recompensas punitivas (*Black Hat*). |
| **9** | **Construccionismo y Heutagogía con Andamiaje PAH** | Seymour Papert; Stewart Hase, Chris Kenyon, Lisa Marie Blaschke | Continuo Pedagogía -> Andragogía -> Heutagogía; el artefacto público compartible consolida esquemas mentales | Toda misión cierra con un artefacto real compartible (bajo consentimiento) y andamiaje progresivo: **nunca** autonomía total sin guías en novatos ni en tareas de riesgo físico (maquinaria/eléctrico). |
| **10** | **Metacognición, CoP, *Community of Inquiry* y Seguridad Psicológica** | Edmondson (1999); Lave & Wenger; Garrison, Anderson & Archer | Edmondson (51 equipos): seguridad psicológica media aprendizaje grupal y desempeño `[Evidencia académica]`; CoI requiere Presencia Social + Cognitiva + Docente (~3 h/sem ref.) | Equipos de 3–4 personas con acuerdos explícitos de seguridad psicológica, reflexión individual de doble bucle (*¿qué supuesto cambió?*), y escalera de *participación periférica legítima* (regla 90-9-1). |

---

## 4. Puente con los Bloques Existentes en Strapi (`leccion.campo-10-pasos`)

El inventario AS-IS (`docs/kh-00/01-inventario-tecnico-as-is.md`) y el esquema real en `strapi/src/components/leccion/campo-10-pasos.json` confirman que `app_formacion` ya posee un activo pedagógico reutilizable valioso: `leccion.campo-10-pasos` (actualmente presente en 16 lecciones de BioCorral). Su estructura nativa ya conversa con varios de estos pilares:

| Campo existente en `leccion.campo-10-pasos` | Rol pedagógico en `KH-PED-01` | Brecha o evolución editorial |
|---|---|---|
| `block1_field_question` | Detonante *problem-first* / Momento *Resolver* | Generalizar su redacción a retos urbanos/taller (no solo avícola). |
| `block2_learning_benefit` | Relevancia afectiva y propósito observable | Vincular explícitamente a una acción del *Action Mapping*. |
| `block3_plain_explanation` | Carga cognitiva controlada (lenguaje llano) | Acompañar con diagrama señalizado (Codificación Dual). |
| `block4_species_stage_example` | Caso situado con parámetros reales | Ampliar semántica editorial en V2 a "contexto / proyecto / especie". |
| `block5_checklist_json` | Descarga cognitiva / ayuda de desempeño | Habilitar uso en 2 toques y modo ligero móvil. |
| `block6_practice_task` | Práctica encarnada + oportunidad de EMT | Incorporar pregunta explícita de diagnóstico de error típico. |
| `block7_practice_module_href` | Puente directo a aplicación operativa | Reutilizable en `app_gallinero`, `app_espacios_plus` y formularios propios. |
| `block8_follow_up_insight_family` / `block9_network_category` | Seguimiento de transferencia y red de pares | Evaluar generalización de enumeraciones avícolas en `KH-05` sin romper retrocompatibilidad. |

---

## 5. Compuerta Editorial Pedagógica (Checklist Pre-Publicación)

Como proceso editorial operativo (aplicable desde ya a las Olas 1–3 del [`../kh-00/INVENTARIO-ACTIVOS-PENDIENTES.md`](../kh-00/INVENTARIO-ACTIVOS-PENDIENTES.md) y formalizable en `KH-07`), ningún recurso educativo o guía aplicada debería aprobar revisión editorial sin cumplir estos ocho criterios:

1. **Propósito conductual declarado:** especifica qué hará distinto el usuario tras consultarlo (*Action Mapping*).
2. **Clasificación de necesidad:** identifica si atiende *Aplicar/Cambiar/Resolver* (ayuda breve) o *Nuevo/Más* (ruta/misión).
3. **Techo de carga cognitiva:** máximo 7 elementos clave por esquema o ficha; sin párrafos ornamentales ni fotos genéricas sin señalización.
4. **Cero neuromitos:** cero referencias a estilos VAK, hemisferios cerebrales ni afirmaciones neurocientíficas sin cita primaria verificada.
5. **Anticipación de errores reales:** incluye al menos 1–2 fallos frecuentes en campo/taller y su criterio de diagnóstico (EMT).
6. **Accesibilidad móvil y lenguaje llano:** legible en pantalla de smartphone (ancho 360px), español colombiano claro y peso optimizado para redes rurales.
7. **Seguridad y advertencia técnica:** declara elementos de protección personal, bioseguridad o límites normativos (ej. NSR-10 o manejo de herramientas) cuando corresponda.
8. **Verificación mínima:** incluye una lista de chequeo, pregunta de recuperación o evidencia observable asociada al nivel LTEM declarado.
