# 08 — Impacto en el Roadmap y Coexistencia con el Plan Maestro (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 9**).  
> **Regla inviolable:** **`KH-01` permanece 100% intacto y sin ampliaciones de alcance.** Los gates vigentes de V1 (`Gate Entrada KH-01`, `Gate KH-01`, `Gate KH-02`, `Gate KH-03`, `Gate Entrada KH-04`, `Gate V1`) definidos en [`../kh-00/ROADMAP.md`](../kh-00/ROADMAP.md) **no se modifican ni se condicionan** a la evolución pedagógica.

---

## 1. Arquitectura de Dos Pistas: Núcleo Técnico y Evolución Phygital

```mermaid
flowchart LR
    subgraph PistaTecnica ["Pista Técnica Vigente (Plan Maestro v0.2.1 — Intacta)"]
        KH01["KH-01 Seguridad, Staging, Node 26 LTS (SIN CAMBIOS)"] --> KH02["KH-02 6 Colecciones + Backfill (+ Taxonomía ligera si D-PED-02)"]
        KH02 --> KH03["KH-03 Outbox P0, AccessGrant N:1, Descargas"]
        KH03 --> KH04["KH-04 Catálogo, Biblioteca, Piloto Técnico V1"]
        KH04 --> GateV1["Gate V1 (Sin bloqueos pedagógicos)"]
        GateV1 --> KH05["KH-05 Studio, Misiones, Rúbricas 4N, D-06"]
        GateV1 --> KH06["KH-06 Agenda, EventEdition, Pre-Lab, QR"]
        KH05 --> KH07["KH-07 Gobernanza + Compuerta Pedagógica"]
        KH06 --> KH08["KH-08 Proyectos, Evidencias, Offline Flujo 1, xAPI-ready"]
        KH07 --> KH08
        KH08 --> KH09["KH-09 CoP, Open Badges 3.0, IA Socrática, IoT"]
    end

    subgraph PistaPedagogica ["Pista Editorial y Piloto Pedagógico (Paralela, Cero Bloqueo V1)"]
        ED0["Compuerta Editorial Action Mapping / Sin VAK (Olas 1-3)"] --> PIL1["Piloto Pedagógico 1: Granja / Meliponas (Independiente de KH-04)"]
        PIL1 -. "Evidencia real 30/60/90d" .-> KH05
        PIL1 -. "Fricción offline real" .-> KH08
    end
```

---

## 2. Mapeo Detallado de Capacidades Pedagógicas sobre `KH-02` a `KH-09`

| Épica Plan Maestro | Capacidades pedagógicas integradas (`KH-PED-01`) | Clasificación | Impacto en código / esquema respecto a `KH-00R.1` | Prerequisito de aprobación |
|---|---|---|---|---|
| **`KH-01`** | **Ninguna.** Se protege íntegramente `KH-01.4 -> 01.1 -> 01.2 -> 01.3 -> 01.5` y Node 26 LTS (`A-06`). | — | **Cero impacto** (0 historias añadidas). | Sin cambios (`Gate Entrada KH-01`). |
| **`Olas 1–3` (Editorial)** | Aplicar Compuerta Editorial (Action Mapping, sin VAK, CLT <=7 ítems, EMT) a fichas y PDFs en producción. | **Imprescindible** | **Cero código** (proceso editorial en frente de activos). | `D-PED-01`. |
| **`KH-02`** | Evaluar 5 metadatos taxonómicos ligeros en `recurso-conocimiento` (`momentos_necesidad`, `contextos_uso`, `objetivos_aplicacion_json`, `competencias_tags_json`, `modalidad_ayuda_inmediata`). | **Imprescindible** *(taxonomía)* | **Muy bajo (`XS`):** campos opcionales en esquema `recurso-conocimiento`; **0 colecciones nuevas**; backfill 43 intacto. | `D-PED-02` antes de `Gate Entrada KH-02`. |
| **`KH-03`** | Cero cambios al núcleo transaccional P0; respetar compatibilidad futura de `AccessGrant` `N:1`, `visibilidad` para QR de estación y `origin_dedup_key`. | **Imprescindible** *(arquitectura)* | **Cero impacto adicional** (ya cubierto por `AJ-02`, `AJ-06`, `AJ-07`). | Ninguno extra. |
| **`KH-04`** | Preservar piloto técnico independiente; opcionalmente priorizar maquetación limpia móvil (`<=44px` toque, lectura liviana) dentro del diseño ya previsto de `/explorar`, `/p/[slug]` y `/mi-aprendizaje`. | **Imprescindible** *(UX móvil base)* | **Muy bajo (`XS`):** criterios CSS/UX responsivos sin nuevas integraciones ni cambios de Gate V1. | Sin bloqueo a `Gate V1`. |
| **`Piloto Pedagógico 1`** *(Paralelo)* | Ejecutar cohorte piloto *Sistemas vivos y trazabilidad* (12–18 pax, Granja/Meliponas) reutilizando portal, QR estático y WhatsApp manual/`n8n`. | **Experimental** | **Cero cambios de core**; valida hipótesis `H-PED-1..5` antes de programar V2/V3. | `D-PED-03`. |
| **`KH-05`** | Componer Misiones Vivas en Studio modular; eliminar duplicación BioCorral; generalizar `campo-10-pasos`; añadir `rubrica_evaluacion_json` (4 niveles) en `entrega-practica`; conciliar competencias y `certificado` (`D-06`). | **Imprescindible** *(core V2)* | **Medio (`+M` sobre `KH-05`):** extiende refactor ya planificado de `operacion/cursos/[slug].astro` sin crear entidades paralelas. | `Gate V1` + `D-06` + `D-PED-04`. |
| **`KH-06`** | Compuerta *Pre-Lab* para `edicion-cohorte`; QR de estación física (`/r/[slug]?ctx=qr`) respetando `visibilidad`/`AccessGrant`; equipos ligeros en `matricula.metadata`. | **Imprescindible** *(phygital V2)* | **Bajo-Medio (`+S/M` sobre `KH-06`):** aprovecha `EventEdition` y `qr_token` ya planificados. | `Gate V1` + `D-PED-04`. |
| **`KH-07`** | Formalizar Compuerta Editorial Pedagógica (checklist anti-VAK, CLT/Mayer, EMT, seguridad) en el flujo `borrador -> revision_tecnica -> revision_editorial -> publicado`. | **Imprescindible** *(gobernanza)* | **Bajo (`+S` sobre `KH-07`):** campos de checklist en revisión editorial por marca. | `Gate V1` + `D-PED-01`. |
| **`KH-08`** | Seguimiento estructurado 30/60/90d (configurable); portafolio abierto opcional (`publicable_autorizada`); grafo acotado (1–3 sugerencias) vía `relacion-recurso`; eventos `xAPI-ready` en PostgreSQL; **piloto técnico *offline-first* (1 flujo único)**. | **Experimental / Imprescindible V3** | **Medio-Alto (`+M/L` sobre `KH-08`):** el flujo *offline-first* (`IndexedDB` + sync idempotente) es el mayor delta técnico y depende de evidencia del Piloto 1. | `Gate V2` + `D-PED-05`. |
| **`KH-09`** | Mediación cultural + *Peer Mentors*; gamificación *White Hat*; evaluación de **Open Badges 3.0**; modos IA **Tutor Socrático** y **Resistencia Calibrada** con pre-filtro `AccessGrant`; lectura opcional Home Assistant; evaluación de LRS solo si hay demanda multi-sistema. | **Futuro / Condicionada** | **Alto (`+L` en `KH-09`):** modular y activable por pieza solo tras demostrar uso y presupuesto. | `Gate V2` + `D-PED-06`. |

---

## 3. Impacto Estimado sobre Esfuerzo y los 19 Sprints Históricos de Referencia

> [!NOTE]
> **Preservación de línea base (`AJ-11`):** Los **19 sprints nominales (`0–18`)** documentados en [`../kh-00/ROADMAP.md`](../kh-00/ROADMAP.md) se conservan **intactos como referencia histórica no vinculante** hasta la re-estimación real posterior a `KH-01` y `KH-02`.

| Tramo del Roadmap | Sprints históricos ref. *(preservados)* | Delta de esfuerzo por `KH-PED-01` | Explicación del impacto |
|---|---:|---|---|
| **V1 (`KH-01` a `KH-04`)** | `1–8` | **+0 a +0,5 sprint ref. equivalente** *(solo 5 campos en `KH-02` + UX móvil liviana)* | `KH-01` queda intacto; `KH-03` intacto; el trabajo fuerte pedagógico ocurre en la pista editorial paralela sin retrasar `Gate V1`. |
| **V2 (`KH-05` a `KH-07`)** | `9–12` | **+1 a +1,5 sprints ref. estimados** | Se concentran la composición de Misiones Vivas, compuerta *Pre-Lab*, QR de estación, generalización de `campo-10-pasos` y rúbricas de 4 niveles. |
| **V3 (`KH-08` a `KH-09`)** | `13–18` | **+1,5 a +2,5 sprints ref. estimados** *(sujeto a validación de Piloto 1)* | Absorbe el flujo único *offline-first* (solo si `D-PED-05` lo justifica), seguimiento 30/60/90d, vocabulario `xAPI-ready`, IA socrática y Open Badges 3.0. |

### Dependencias Críticas y Salvaguardas
1. **Ninguna dependencia inversa hacia V1:** si cualquiera de las hipótesis experimentales (`H-PED-1..5`) falla en el Piloto 1, V1 (`KH-01`–`KH-04`) sigue operando como plataforma comercial, biblioteca unificada y aula digital estable.
2. **Descarte explícito de deuda externa:** al no contratar Circle/Discord/Moodle/Open edX/LRS temprano, se evita pagar integraciones desechables y se concentra todo esfuerzo incremental en código propio auditable.
