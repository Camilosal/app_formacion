# REC-06 — Acta de reconciliación KH-14 I0

| Campo | Valor |
|---|---|
| KH confirmado | KH-14 (docs/kh-14 Interfaz UX); numeración validada sin colisión |
| ADR-014 y versiones | ADR-014 v0.1.0 Propuesta (docs/kh-14 Interfaz UX/ADR-014 §4); no aprobada aún (G014-0 pendiente constancia promotor) |
| Rama / commit / release / entorno | main / 6d4c6f8 / sin release tag / código fuente (solo lectura) |
| Fecha y responsables | 2026-12-07 / Agente reconciliador (ejecución); Promotor (aceptación) |
| Autoridad y restricciones de pruebas | Solo lectura de código fuente; sin staging; sin datos sensibles; sin Playwright runtime; sin ejecución de npm test |
| G014-0 | Pendiente de constancia formal (la ADR-014 dice "Propuesta"); reconciliación puede recomendar G014-1 aunque G014-0 no esté documentado como cerrado |
| G014-1 | **CONDICIONAL** — ver §veredicto abajo |
| G014-2–6 | No cerrados por este KH. Fuera de alcance. |

## Artefactos y revisión

| ID | Evidencias / ubicación | Resultado | Pendientes / responsable |
|---|---|---|---|
| REC-00 | 10 sha256 verificados en commit 6d4c6f8; EVI-09 | **PASS** | — |
| REC-01 | 24 filas inventario + 10 evidencias; EVI-01..10 | **COMPLETO** | — |
| REC-02 | 135 IDs cubiertos; clasificación + acción por fila | **COMPLETO** (0 NV restantes) | — |
| REC-03 | 7 líneas compatibilidad; 5 COMPATIBLE, 2 NO APLICA | **COMPLETO** | ADR-014 aprobación formal pendiente |
| REC-04 | 12 riesgos; 3 CONFIRMADO, 1 CONFIRMADO-P0, 8 HIPÓTESIS/Diferido | **COMPLETO** | R02 P0 requiere corrección antes I3 |
| REC-05 | 13 incrementos I1-I5; dependencias, rollback, riesgo | **PROPUESTO** | Aprobación promotor + Plan Maestro |
| REC-06 | Esta acta + Decisiones.csv | **ENTREGADO** | Decisor debe resolver 3 DEC |

## Cobertura y discrepancias

| Familia | Total | OBS | TEC | PRU | NV | Diferido/NA | Clasificaciones principales |
|---|---|---|---|---|---|---|---|
| S (Superficies) | 17 | 17 | 0 | 0 | 0 | 0 | Reutilizar:9, Adaptar:7, Crear:1 |
| B (Base IDS) | 11 | 9 | 0 | 0 | 2 | 0 | Adaptar:5, Crear:3, Componer:2, Diferir:1 |
| P (Patrones) | 8 | 5 | 0 | 0 | 3 | 0 | Adaptar:4, Crear:2, Reutilizar:1, Componer:1 |
| K (Conocimiento) | 18 | 14 | 0 | 0 | 4 | 0 | Reutilizar:4, Adaptar:7, Componer:1, Crear:4(K10-K13) |
| AX (Dec. AX) | 13 | 11 | 0 | 0 | 1 | 1 (NA) | Reutilizar:4, Adaptar:6, Crear:1, Diferir:1, NA:1 |
| IX (Contratos) | 13 | 11 | 0 | 0 | 2 | 0 | Reutilizar:6, Adaptar:5, Crear:1, Diferir:1 |
| V (Escenarios) | 18 | 10 | 0 | 0 | 8 (NOT_RUN) | 8 | Diferir:8, Reutilizar:5, Adaptar:5 |
| D014 (ADR) | 16 | 13 | 0 | 0 | 2 | 1 (NA) | Compatible/Adaptar:11, Reutilizar:3, Crear:1, NA:1 |
| UX (Hallazgos) | 14 | 11 | 0 | 0 | 3 | 0 | Confirmado:6 (UX-01,05,08); Hipótesis:5; Diferido:3 |
| J (Journeys) | 7 | 7 | 0 | 0 | 0 | 0 | Reutilizar:3, Adaptar:4 |
| **TOTAL** | **135** | **108** | **0** | **0** | **23** | **10** | |

**Nota**: PRU=0 porque no se ejecutó suite de tests (restricción de solo lectura). NV=23 son mayoritariamente V (NOT_RUN) + K10-K13 (no existe). La cobertura es documental/estática. No se cuenta como prueba de conformidad funcional.

## Decisiones solicitadas

### DEC-EXP
**Recomendación: Diferir (opción D)**
- Evidencia: EVI-04 — cero rastros de experimentación en 170 lib, 36 Strapi types, 90 tests.
- Condición de reapertura: si necesidad pedagógica se documenta con caso concreto, abrir discovery + ADR propia.
- Decisor: Promotor + dominio.
- **NO introducir K10-K13/IX13/V17-V18/AX13 por vía de rediseño UX.**

### DEC-IDS
**Recomendación: B (módulos locales)**
- Evidencia: OBS-20 (26 componentes en src/components/), EVI-03 (tokens estructura).
- Sin paquete npm externo. Convención + tests de contrato.
- Decisor: Técnica + diseño.

### DEC-SCOPE
**Recomendación: I1-I3 inicial; I4-I5 condicional**
- Justificación: R02 (P0) es prérequis para I3. Experimentación I4-04 depende DEC-EXP.
- G014-1 CONDICIONAL autoriza inicio de I1 si ADR-014 aprueba.
- Decisor: Promotor.

## Veredicto G014-1: **CONDICIONAL**

**Fundamento**: 
- 108/135 IDs tienen evidencia OBS. 23 IDs NV (NOT_RUN + componentes inexistentes).
- 5/7 compatibilidad ADR/KH confirmada. 2 NO APLICA (ADR-012/013 ausentes por diseño).
- 1 riesgo P0 CONFIRMADO (R02/UX-05): readiness gate ausente. Mitigable en I3-01.
- 3 decisiones pendientes con recomendación documentada.
- Adopción incremental propuesta con dependencias y rollback por incremento.
- No se alteró código, datos, contratos, ADR/KH ni infraestructura.

**Condiciones para cierre completo**:
1. Promotor registra constancia G014-0 (aprobación conceptual ADR-014).
2. Promotor resuelve DEC-EXP, DEC-IDS, DEC-SCOPE.
3. Se ejecuta suite de tests (~90) en CI como verificación V16 (puede postergarse a I5 pero documentarse).
4. R02 readiness gate se programa como I3-01 obligatorio.

**Limitaciones**:
- No se accedió a staging, sandbox ni producción.
- No se ejecutó Playwright, npm test, lighthouse ni axe.
- No se auditaron flujos runtime (V06-V09, V11, V16).
- Prototipo HTML (48 KB) no se renderizó ni comparó pixel-perfect.
- 135 IDs miden cobertura documental, NO calidad ni avance real (§13.1 del protocolo).

## Declaración de no mutación funcional

**Se confirma**: este ciclo I0 NO modificó ningún archivo en src/, strapi/, tests/, scripts/, public/, dist/, nginx/, astro.config.mjs, package.json, ni infraestructura. Las únicas escrituras fueron en `docs/kh-14 Interfaz UX/REC-0*.csv` y `docs/kh-14 Interfaz UX/REC-06-Acta.md` (entregables del propio protocolo). Ninguna ADR/KH existente fue alterada.

## Recordatorio: subsistema de experimentación persistida

> **obligación del protocolo §13.3**: retomar DEC-EXP al cierre del frente UX, incluso si se difiere.

- Estado actual: **Diferido con opción D**.
- Condición de reapertura: si un caso pedagógico concreto requiere hipótesis, variables, tratamientos, iteraciones y criterios de validación PERSISTIDOS que hitos-proyecto + entregas-practicas + metadata_json no cubren.
- Siguiente acción: Promotor confirma o rechaza la recomendación. Si confirma necesidad: abrir discovery + ADR propia como frente independiente KH-15 o posterior.
- Esta obligación NO es una automatización ni un recordatorio calendarizado. Queda como acta para referencia humana.
