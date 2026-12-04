# KH-PED-01 — Arquitectura Pedagógica y Evolución Phygital de Iwagé Conocimiento

> [!IMPORTANT]
> **Estado del documento:** `Propuesto — pendiente de aprobación` (v0.1.0).  
> **Naturaleza:** Especificación pedagógica y experiencial **complementaria** al Plan Maestro vigente [`../kh-00/PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md) (`v0.2.1 — KH-00R.1`). No sustituye la arquitectura técnica aprobada, no modifica los gates de V1 ni interrumpe la ejecución de **`KH-01`**.

---

## 1. Propósito y Alcance de la Intervención

Esta serie documental reconcilia el estudio de investigación *"Portal Formativo Inmersivo y Colaborativo — Arquitectura Pedagógica, Referentes y Diseño Estratégico para el Portal de Formación Phygital del Hub Iwagé"* (Google Doc `18XtkwUBW6S1hIFSAkfllzRAXNuHgSXF0EkLcgOUIqvI`, 27 de noviembre de 2026) con el sistema real `app_formacion` (`https://formacion.iwage.co`) y la hoja de ruta técnica `KH-01`–`KH-09`.

El objetivo es resolver el tránsito desde una vitrina de cursos y guías pasivas hacia un **ecosistema de aprendizaje aplicado, colaborativo y phygital** sin introducir deuda arquitectónica prematura ni duplicar fuentes de verdad:

1. **Preservar** el marketplace de recursos descargables (`guia`, `formato`, `plano`, `kit_tecnico`, `protocolo`), la Biblioteca Unificada (`/mi-aprendizaje`) y la adquisición independiente sin obligar a cursar cohortes completas para resolver una duda puntual.
2. **Diferenciar** explícitamente entre *conocimiento disponible* (activos descargables), *capacidades desarrolladas* (desempeño observable bajo rúbrica) y *conocimiento apropiado* (transferencia verificada a los 30, 60 y 90 días).
3. **Articular** los escenarios físicos del Hub en Ibagué y el Tolima (Granja Iwagé en el corredor Ambalá, Meliponario, taller de carpintería y mobiliario Espacios Plus, Barra Café Iwagé, Corredor Bosque de Niebla) y sus aplicaciones operativas (`app_gallinero`, `app_espacios_plus`, `app_iwage`, `app_reservas`) como el aula y laboratorio real.
4. **Blindar** el diseño contra pseudociencia educativa (rechazo categórico de estilos de aprendizaje VAK y afirmaciones neurocientíficas sin respaldo) y contra métricas de vanidad (tasas comerciales de proveedores tomadas como metas garantizadas).

---

## 2. Los 8 Principios Rectores de `KH-PED-01`

| # | Principio rector | Traducción operativa en `app_formacion` |
|---|---|---|
| **P1** | **Preservar marketplace, biblioteca y compra independiente** | Las Misiones Vivas componen recursos canónicos ya catalogados mediante `relacion-recurso` y `concesion-acceso` (`N:1`); nunca bloquean la venta o descarga individual. |
| **P2** | **Diferenciar disponibilidad, capacidad y apropiación** | Separar `Asset` descargable (V1), rúbrica Tier 6 (V2) y transferencia Tier 7 a 30/60/90 días (piloto y V3). |
| **P3** | **Diseñar desde problemas, acciones y resultados** | Aplicar *Action Mapping* y *5 Momentos de Necesidad*: ayudas de desempeño de 2 minutos para *Aplicar/Cambiar/Resolver*; cohortes cortas para *Nuevo/Más*. |
| **P4** | **Aprendizaje activo, colaborativo y basado en evidencia** | Práctica encarnada, gestión de errores (EMT), recuperación espaciada y artefactos verificables sobre videos pasivos. |
| **P5** | **Cero neuromitos, gamificación manipulativa y vanidad** | Sin clasificación VAK ni rachas punitivas (*Black Hat*); tablero inspirado en LTEM y evaluación de transferencia real. |
| **P6** | **Espacios físicos y apps operativas como eje phygital** | QR en estaciones reales, SSO HMAC con BioCorral, configuradores de Espacios Plus y mensajería ligera por WhatsApp (`n8n`/Chatwoot). |
| **P7** | **Validación experimental antes de infraestructura compleja** | Ejecutar un Piloto Pedagógico independiente sobre herramientas existentes antes de evaluar LRS independiente, Open Badges 3.0 o PWA offline-first ampliada. |
| **P8** | **Soberanía, privacidad, interoperabilidad y control de derechos** | Cumplimiento estricto de `AccessGrant`, `version_scope`, `subject_key`, privacidad por defecto en `entrega-practica` (`privada_titular`) y Ley 1581 de 2012. |

---

## 3. Decisiones de Reconciliación con el Plan Maestro v0.2.1

La investigación original proponía rutas tecnológicas genéricas (incluyendo SaaS comunitarios de pago como Circle/Heartbeat/Disco o despliegue temprano de LRS y PWA completa). Al contrastarlas con el stack verificado de `app_formacion` (Astro 7 SSR + Strapi 5 + PostgreSQL 16 + Redis 7 + `app_reservas` + `n8n` + aplicaciones del ecosistema), se establecen las siguientes reglas:

- **Qué se adopta de inmediato a nivel editorial y de diseño (sin romper `KH-01`):** *Action Mapping*, separación de los *5 Momentos de Necesidad*, compuerta *Pre-Lab*, entrenamiento en gestión de errores (EMT), recuperación espaciada por WhatsApp, rúbricas de 4 niveles, modelo LTEM, diseño *mobile-first* adaptado a la realidad del Tolima (97,8% móvil rural) y eliminación explícita de neuromitos.
- **Qué se adapta al modelo de 6 colecciones + 11 existentes (`AJ-01`):** metadatos taxonómicos ligeros en `recurso-conocimiento` evaluados para `KH-02`; composición de *Misiones Vivas* reutilizando `programa`, `modulo`, `leccion`, `leccion.campo-10-pasos`, `edicion-cohorte`, `entrega-practica` y `certificado`; QR contextual conectado a `visibilidad` y `AccessGrant`; eventos internos `xAPI-ready` sobre PostgreSQL.
- **Qué se descarta o difiere explícitamente:**
  - **Descartado:** contratar SaaS externos por suscripción/comisión (Circle, Heartbeat, Disco, Maven, Labster, Axonify); instalar un LMS paralelo (Moodle, Open edX); sustituir `app_reservas`/Mi Cuenta; clasificar usuarios por VAK; flotas VR tempranas; exigir Git/terminal a públicos rurales.
  - **Diferido (solo tras evidencia de piloto y aprobación en `KH-08`/`KH-09`):** piloto *offline-first* acotado a un flujo único de bitácora en campo (`KH-08`), Open Badges 3.0 complementarios (`KH-09`), evaluador de LRS independiente (`KH-09`) y modos pedagógicos de IA socrática/resistencia calibrada (`KH-09`).

---

## 4. Mapa de Documentos de `KH-PED-01`

| # | Documento | Contenido principal | Actividades cubiertas |
|---:|---|---|---|
| 0 | `README.md` *(este archivo)* | Propósito, 8 principios, reglas de reconciliación y decisiones pendientes | Visión general |
| 1 | [`01-fundamentos-pedagogicos.md`](./01-fundamentos-pedagogicos.md) | Diagnóstico del fracaso de galerías pasivas, rechazo de VAK/neuromitos y 10 pilares editoriales accionables | Actividad 5 |
| 2 | [`02-benchmark-y-evidencia.md`](./02-benchmark-y-evidencia.md) | Calificación epistémica de fuentes, informes UNESCO/OCDE/WEF/BID/DANE/MinTIC, 15 referentes y matriz de brechas en 6 categorías | Actividad 1 y rigor epistémico |
| 3 | [`03-modelo-misiones-vivas.md`](./03-modelo-misiones-vivas.md) | Evaluación de taxonomía en `KH-02` (preservando 6 colecciones) y arquitectura de *Misiones Vivas* sin entidades redundantes | Actividades 2 y 3 |
| 4 | [`04-experiencia-phygital.md`](./04-experiencia-phygital.md) | Diseño phygital en 8 frentes: ayudas inmediatas, QR, Pre-Lab, apps operativas, campo/taller, WhatsApp, WCAG/mobile-first y piloto offline-first | Actividad 4 |
| 5 | [`05-competencias-y-evaluacion.md`](./05-competencias-y-evaluacion.md) | Modelo LTEM en 6 niveles, rúbricas de 4 niveles, seguimiento 30/60/90 días configurable y política anti-métricas de vanidad | Actividad 6 |
| 6 | [`06-interoperabilidad-y-tecnologia.md`](./06-interoperabilidad-y-tecnologia.md) | Vocabulario de eventos, preparación `xAPI-ready` sin LRS, ruta Open Badges 3.0, sync offline idempotente, IA socrática y privacidad/derechos | Actividad 7 |
| 7 | [`07-pilotos-experimentales.md`](./07-pilotos-experimentales.md) | Comparativa Espacios Plus vs Granja/Meliponas, selección de misión piloto independiente de `KH-04`, hipótesis, costos y rúbrica | Actividad 8 |
| 8 | [`08-impacto-en-roadmap.md`](./08-impacto-en-roadmap.md) | Mapeo sobre `KH-02`–`KH-09` sin tocar `KH-01` ni gates V1, clasificación imprescindible/experimental/futuro e impacto sobre 19 sprints ref. | Actividad 9 |
| 9 | [`BACKLOG-PEDAGOGICO.md`](./BACKLOG-PEDAGOGICO.md) | Backlog complementario `KH-PED-001`..`KH-PED-024`, matriz de trazabilidad y estado `Propuesto` | Síntesis ejecutable |

### Referencias Normativas Vigentes (`docs/kh-00/`)
- Plan Maestro vigente: [`../kh-00/PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md)
- Roadmap reconciliado: [`../kh-00/ROADMAP.md`](../kh-00/ROADMAP.md)
- Vocabulario y estados: [`../kh-00/VOCABULARIO-Y-ESTADOS.md`](../kh-00/VOCABULARIO-Y-ESTADOS.md)
- Contratos API vigentes: [`../kh-00/CONTRATOS-API-VIGENTES.md`](../kh-00/CONTRATOS-API-VIGENTES.md)
- Inventario de activos pendientes: [`../kh-00/INVENTARIO-ACTIVOS-PENDIENTES.md`](../kh-00/INVENTARIO-ACTIVOS-PENDIENTES.md)

---

## 5. Decisiones Pendientes de Aprobación (`D-PED-01` a `D-PED-06`)

Ninguna de estas decisiones está autorizada automáticamente. Su aprobación corresponde a dirección y producto sin detener `KH-01`:

| ID | Decisión propuesta | Momento requerido | Estado |
|---|---|---|---|
| `D-PED-01` | Aprobar la **Compuerta Editorial Pedagógica** (Action Mapping, sin VAK, CLT/Mayer) como estándar para nuevos recursos y Olas 1–3 | Antes de producción masiva de fichas | `Pendiente de aprobación` |
| `D-PED-02` | Aprobar la inclusión de los 5 metadatos taxonómicos ligeros en `recurso-conocimiento` (sin colecciones nuevas) | Antes de **`Gate Entrada KH-02`** | `Aprobado (alcance staging KH-02 — 2026-11-28)` |
| `D-PED-03` | Aprobar el arranque del **Piloto Pedagógico 1 (*Sistemas vivos y trazabilidad — Granja Iwagé e Iwagé Meliponas*)** de forma independiente a `KH-04` | Ventana operativa paralela post-`Gate V1` (o piloto editorial sin cambios de código) | `Pendiente de aprobación` |
| `D-PED-04` | Aprobar el **Modelo LTEM + Rúbrica de 4 Niveles** y la conciliación de criterios de aprobación en `certificado` (`D-06`) | Antes de **`KH-05`** | `Aprobado (alcance staging KH-05 — 2026-11-29)` |
| `D-PED-05` | Definir si se financia desarrollo de flujo único **offline-first** (`IndexedDB` + sync idempotente) tras evaluar fricción real en Piloto 1 | Antes de **`KH-08`** | `Diferido explícitamente (2026-12-01 — flujos 100% online en KH-08 hasta medir Piloto 1)` |
| `D-PED-06` | Evaluar viabilidad de **Open Badges 3.0**, modos pedagógicos de IA y despliegue eventual de LRS según demanda real | Antes de **`KH-09`** | `Lineamiento aprobado para KH-09 (2026-12-01 — Qdrant RAG pre-filtrado + OB3 complementario + lectura agregada HA; sin LRS externo)` |
