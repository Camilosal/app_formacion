# REC-06 — Acta de reconciliación KH-14 I0 + normalización I0.1

| Campo | Valor |
|---|---|
| KH confirmado | KH-14 (docs/kh-14 Interfaz UX); numeración validada sin colisión |
| ADR-014 y versiones | ADR-014 v0.1.0 Propuesta (docs/kh-14 Interfaz UX/ADR-014 §4); no aprobada aún (G014-0 pendiente constancia promotor) |
| Rama / commit base / release / entorno | main / `6d4c6f8` / sin release tag / código fuente (solo lectura) |
| Ciclo I0 (reconciliación inicial) | Ejecutado sobre `6d4c6f8`. Entregables REC-00..06 escritos. |
| Ciclo I0.1 (normalización) | Ejecutado tras I0. Corregida estructura CSV (41 filas REC-02 + EVI-10 + encabezado REC-04) + separación R02 en I0.5 + re-escritura DEC-SCOPE. |
| Fecha y responsables | 2026-12-07 / Agente reconciliador (ejecución) + Promotor (aceptación) |
| Autoridad y restricciones de pruebas | Solo lectura de código fuente; sin staging; sin datos sensibles; sin Playwright runtime; sin ejecución de npm test |
| G014-0 | Pendiente de constancia formal (ADR-014 dice "Propuesta"); reconciliación puede recomendar G014-1 aunque G014-0 no esté documentado como cerrado |
| G014-1 | **CONDICIONAL** — ver §veredicto abajo |
| G014-2–6 | No cerrados por este KH. Fuera de alcance. |

## Artefactos y revisión

| ID | Evidencias / ubicación | Resultado | Pendientes / responsable |
|---|---|---|---|
| REC-00 | 10 sha256 verificados en commit 6d4c6f8; EVI-09 | **PASS** | — |
| REC-01 | 24 filas inventario (11 cols ✓) + 10 evidencias (12 cols ✓ tras reparar EVI-10); EVI-01..10 | **COMPLETO ESTRUCTURAL** | — |
| REC-02 | 135 IDs cubiertos; **todas** las filas con 16 cols ✓ tras normalización I0.1 (antes 41 filas desplazadas) | **COMPLETO ESTRUCTURAL** | Huecos marcados con `""` requieren revisión del promotor si se desea valor específico |
| REC-03 | 7 líneas compatibilidad (11 cols ✓); 5 COMPATIBLE, 2 NO APLICA | **COMPLETO** | ADR-014 aprobación formal pendiente |
| REC-04 | 12 riesgos (11 cols ✓ tras normalizar encabezado); 3 CONFIRMADO, 1 CONFIRMADO-P0, 8 HIPÓTESIS/Diferido | **COMPLETO** | R02 P0 → I0.5-01 (pre-IDS) |
| REC-05 | 16 incrementos I0-00, I0.5-01, I0.5-02, I1..I5 (14 cols ✓); separa estabilización del rediseño | **PROPUESTO** | Aprobación promotor + Plan Maestro |
| REC-06 | Esta acta + Decisiones.csv | **ENTREGADO** | Decisor resuelve 3 DEC |
| REPORTE-NORMALIZACION | Ciclo I0.1 detallado | **ENTREGADO** | Referencia para trazabilidad |

## Cobertura y discrepancias (cifras recalculadas post-normalización)

| Familia | Total | OBS (evidencia estática) | PRU (pruebas ejecutadas) | NV-EVI (ausencia comprobada) | NV-sin (pendiente auditoría) | NOT_RUN (pendiente runtime) | Clasificaciones principales |
|---|---:|---:|---:|---:|---:|---:|---|
| S (Superficies) | 17 | 17 | 0 | 0 | 0 | 0 | Reutilizar:9, Adaptar:7, Crear:1 |
| B (Base IDS) | 11 | 9 | 0 | 0 | 2 (B04, B08) | 0 | Adaptar:5, Crear:3, Componer:2, Diferir:1 |
| P (Patrones) | 8 | 5 | 0 | 2 (P06, P08) | 1 | 0 | Adaptar:4, Crear:2, Reutilizar:1, Componer:1 |
| K (Conocimiento) | 18 | 14 | 0 | 4 (K10–K13) | 0 | 0 | Reutilizar:4, Adaptar:7, Componer:1, Crear:4 |
| AX (Dec. AX) | 13 | 11 | 0 | 1 (AX13) | 1 (AX08) | 0 (1 NA) | Reutilizar:4, Adaptar:6, Crear:1, Diferir:1, NA:1 |
| IX (Contratos) | 13 | 13 (tras derivación mecánica) | 0 | 0 | 0 | 0 | Reutilizar:6, Adaptar:5, Crear:1, Diferir:1 |
| V (Escenarios) | 18 | 10 | 0 | 2 (V17, V18) | 0 | 6 (V06,V08–V11,V16) | Diferir:8, Reutilizar:5, Adaptar:5 |
| D014 (ADR) | 16 | 13 | 0 | 1 (D014-10) | 1 (D014-14) | 0 (1 NA) | Compatible/Adaptar:11, Reutilizar:3, Crear:1, NA:1 |
| UX (Hallazgos) | 14 | 11 | 0 | 0 | 3 (UX-08,11,12) | 0 | Confirmado:6; Hipótesis:5; Diferido:3 |
| J (Journeys) | 7 | 7 | 0 | 0 | 0 | 0 | Reutilizar:3, Adaptar:4 |
| **TOTAL** | **135** | **112 (83.0 %)** | **0** | **10 (7.4 %)** | **7 (5.2 %)** | **6 (4.4 %)** | |

**Lectura de la columna PRU**: cero (0) porque el ciclo I0/I0.1 no ejecutó la suite de tests por restricción de solo lectura. La normalización no cambia ese hecho. El Plan Maestro deberá ejecutar I0-00 como baseline real.

**Lectura de NV-EVI vs NV-sin**: NV-EVI son IDs donde se **confirmó activamente la ausencia** mediante grep/lectura (evidencia EVI-XX). NV-sin son IDs marcados NV por defecto sin búsqueda exhaustiva; requieren confirmación en I5.

**Lectura de NOT_RUN**: seis escenarios V que tienen código subyacente pero no pueden validarse sin runtime.

## Decisiones solicitadas (recomendaciones I0.1)

### DEC-EXP — Subsistema de experimentación persistida
**Recomendación I0.1: E — evolución funcional independiente FUERA del alcance UX/UI KH-14** (refinamiento de D).
- Evidencia: EVI-04 — cero rastros de subsistema de experimentación en 170 lib, 36 content-types Strapi, 90 tests. `madurez_tecnica='experimental'` es un enum de contenido, no un subsistema.
- Fundamento pedagógico: la METODOLOGÍA de experimentación (hipótesis, protocolo, iteración, decisión) ya puede ejercerse con `hitos-proyecto + entregas-practicas + metadata_json + progreso-leccion`. No se requiere subsistema nuevo para la práctica educativa.
- Consecuencia: K10–K13, AX13, IX13, V17–V18, D014-10 quedan **explícitamente excluidos** del alcance UX/UI KH-14. El incremento I4-04 ya NO construye content-types ni endpoints; sólo presenta K07 Milestone visual con 3 dimensiones.
- Reapertura: si en el futuro aparece un caso pedagógico no cubierto por las capacidades actuales, se abre discovery + ADR propia como ciclo KH independiente (KH-15 o posterior).
- Decisor: Promotor + dominio + técnica.
- **Nunca introducir subsistema de experimentación por vía de rediseño UX** (viola D014-16 reutilización incremental).

### DEC-IDS — Distribución del IDS
**Recomendación: B — módulos locales (conservada sin cambios)**.
- Evidencia: OBS-20 (11 archivos en `src/components/ui/`), EVI-03 (tokens CSS + JSON).
- Sin paquete npm externo. Convención + tests de contrato.
- Fraunces/Manrope sólo si D014-14 (rendimiento/LCP) lo permite en campo.
- Decisor: Técnica + diseño.

### DEC-SCOPE — Alcance planificado y liberado
**Recomendación I0.1: A — Planificar I1-I5 completo con autorización y liberación INCREMENTAL por gates internos**.
- Antes (I0): "I1-I3 inicial; I4-I5 condicional" — recortaba la planificación.
- Ahora (I0.1): la planificación integral se hace de una vez (épicas/stories trazables, presupuesto de diseño completo); la **ejecución** se libera por franjas con gates.
- Gates internos:
  - I0-00 + I0.5-01 + I0.5-02 → autorizados al cerrar G014-1 (esta acta).
  - I1+ → requiere G014-2 (ADR-014 aprobada formalmente) + DEC-IDS resuelta + I0.5-01 operativo en main.
  - I4-04 → requiere DEC-EXP resuelta (si recomendación E se acepta, I4-04 queda reducido a K07 visual).
  - I5 → requiere I1-I4 completos + auditoría WCAG 2.2 AA externa.
- Cada incremento declara `prueba_linea_base` y `prueba_regresion` propias — **no se posterga toda la validación a I5**.
- Decisor: Promotor.

## Veredicto G014-1: **CONDICIONAL** (con cifras normalizadas)

**Fundamento**:
- 112/135 IDs (83.0%) con evidencia estática OBS.
- 10 IDs con **ausencia comprobada** (EVI-XX que certifica búsqueda activa).
- 7 IDs pendientes de auditoría (NV sin EVI).
- 6 IDs pendientes de runtime (NOT_RUN).
- 0 IDs con PRU (no se ejecutó suite — restricción de solo lectura; baseline I0-00 la ejecutará).
- 5/7 compatibilidad ADR/KH confirmada. 2 NO APLICA (ADR-012/013 ausentes por diseño).
- 1 riesgo P0 CONFIRMADO (R02/UX-05): readiness gate ausente en `iniciar_ruta`. **Mitigable ANTES del IDS** (I0.5-01).
- 3 decisiones pendientes con recomendación documentada y refinada en I0.1.
- Adopción incremental reestructurada: I0-00 (baseline) → I0.5 (estabilización P0) → I1-I5 (IDS + superficies).
- No se alteró código, datos, contratos, ADR/KH previos ni infraestructura.

**Condiciones para cierre completo a PASS**:
1. Promotor resuelve DEC-EXP (recomendación E), DEC-IDS (recomendación B), DEC-SCOPE (recomendación A).
2. Promotor registra constancia G014-0 (aprobación conceptual ADR-014).
3. Se ejecuta I0-00 baseline (npm test, playwright, verifiers, sha256 lockfile) y se archiva `BASELINE.md`.
4. I0.5-01 readiness gate se aprueba como pre-IDS obligatorio y se programa antes de I1.

**Limitaciones**:
- No se accedió a staging, sandbox ni producción.
- No se ejecutó Playwright, npm test, lighthouse ni axe en este ciclo.
- No se auditaron flujos runtime (V06–V11, V16).
- Prototipo HTML (48 KB) no se renderizó ni comparó pixel-perfect.
- 135 IDs miden cobertura documental, NO calidad ni avance real (§13.1 protocolo).
- 20 IDs OBS con `url_ruta_real='Sin prueba'` o sin evidencia EVI específica requieren validación cruzada en I5.

## Declaración de no mutación funcional (reiterada en I0.1)

**Se confirma**: los ciclos I0 e I0.1 **NO modificaron** ningún archivo en `src/`, `strapi/`, `tests/`, `scripts/`, `public/`, `dist/`, `nginx/`, `astro.config.mjs`, `package.json`, `package-lock.json`, `docker-compose*.yml`, `.env*`. Las únicas escrituras están bajo `docs/kh-14 Interfaz UX/`. Ninguna ADR/KH existente fue alterada. Ninguna decisión D014-xx re-etiquetada. Ninguna superficie, componente, contrato o escenario reasignado fuera de la taxonomía IC-UX-003 v0.2.0.

Verificable con:
```bash
git diff --name-only <HEAD_I0>..HEAD | grep -v '^docs/kh-14' && echo "MUTACIÓN FUERA DE DOCS" || echo "OK — sólo docs/kh-14"
```

## R02/UX-05 — P0 separado del rediseño visual

La corrección del readiness gate en `iniciar_ruta` **NO** es parte del rediseño IDS. Es un incremento de estabilización (I0.5-01) que puede ejecutarse inmediatamente tras cerrar G014-1.

**Rollback seguro** (regla no-negociable):
- Si debe retirarse el gate server-side, el endpoint `POST /api/mi-aprendizaje/rutas` **no puede volver al estado anterior** (iniciable sin verificación). Las dos opciones admitidas:
  - **(a) Quitar UI pero mantener API gate**: el botón sigue deshabilitado client-side o ausente; el API sigue rechazando 409/410.
  - **(b) Retirar API gate**: simultáneamente devolver 410 Gone en `iniciar_ruta` hasta reintroducirlo.
- Está **prohibido** hacer `git revert` simple del commit I0.5-01 sin aplicar (a) o (b).

**Tests anti-regresión**:
- `kh12-routes-core.test.mjs` y `kh12-commerce.test.mjs` deben incluir un caso que verifique que `iniciar_ruta` rechaza cuando un nodo obligatorio está en `estado_editorial ∈ {retirado, archivado}` o `madurez_tecnica='experimental'` no autorizada.
- El test se marca como **contrato no-revertible**: su eliminación en un PR debe requerir aprobación explícita del promotor con justificación escrita.

## Recordatorio: subsistema de experimentación persistida

> **obligación del protocolo §13.3**: retomar DEC-EXP al cierre del frente UX, incluso si se difiere.

- Estado tras I0.1: **recomendación E** — evolución funcional **fuera** del alcance UX/UI KH-14; la metodología pedagógica se cubre con capacidades existentes (`hitos-proyecto + entregas-practicas + metadata_json + progreso-leccion`).
- Condición de reapertura: si un caso pedagógico concreto requiere hipótesis, variables, tratamientos, iteraciones y criterios de validación PERSISTIDOS más allá de lo que las capacidades actuales entregan.
- Siguiente acción: Promotor confirma o rechaza la recomendación E. Si confirma necesidad: abrir discovery + ADR propia como frente KH independiente (KH-15 o posterior). **No introducir subsistema en KH-14.**
- Esta obligación NO es una automatización ni un recordatorio calendarizado. Queda como acta para referencia humana.

## Cambios entre I0 y I0.1 (delta documentado)

| Elemento | I0 | I0.1 (normalización) |
|---|---|---|
| REC-02 columnas | 41 filas malformadas (15, 14, 17 cols) | **0 filas malformadas** (135×16 ✓) |
| OBS total | 108 | **112** (derivación IX + re-cálculo) |
| NV total | 23 (mezcla) | **17** (10 ausencia comprobada + 7 pendiente) |
| NOT_RUN | 0 (mezclado en NV) | **6** (separado explícitamente) |
| PRU | 0 | **0** (invariante) |
| REC-04 | 12 filas con 11 cols / encabezado de 10 | Encabezado re-etiquetado (11 cols) |
| EVI-10 | 11 cols / falta `esperado` | Insertado vacío (12 cols ✓) |
| I3-01 | Contenía readiness gate API + UI | **Sólo K06 visual**; API gate movido a I0.5-01 |
| I0.5 | No existía | **NUEVO** — estabilización pre-IDS con rollback no-regresivo |
| Pruebas | Concentradas en I5 | **Distribuidas**: `prueba_linea_base` + `prueba_regresion` por incremento |
| DEC-SCOPE | Recorte I1-I3 / I4-I5 condicional | **Plan integral I1-I5** con liberación incremental por gates |
| DEC-EXP | Diferir (D) | **Evolución fuera del alcance UX/UI** (E) — refinamiento |
| DEC-IDS | B módulos locales | **B conservada**, sin cambio |
| Veredicto G014-1 | CONDICIONAL | **CONDICIONAL** (invariante, pero con cifras correctas y P0 separado) |

## Cierre

El ciclo KH-14.1 termina aquí. **No se inicia implementación UX/UI**. Queda pendiente:

1. Aprobación del promotor sobre DEC-EXP / DEC-IDS / DEC-SCOPE.
2. Constancia formal G014-0.
3. Programación de I0-00 (baseline) e I0.5-01 (readiness gate P0).
4. Recién entonces: abrir ciclo **Plan Maestro** (épicas/stories I1-I5 con criterios de aceptación, asignación, gates por franja).
