# REC-06 — Acta de reconciliación KH-14 (cierre I0.2)

## Encabezado

| Campo | Valor |
|---|---|
| KH confirmado | KH-14 (docs/kh-14 Interfaz UX); numeración validada sin colisión |
| ADR-014 y versiones | **Aceptada** — status actualizado a `Aceptada — G014-0 constancia promotor (2026-12-07)` en el bloque de encabezado. Versiones IC-UX-001@0.1.0, IC-UX-002@0.1.0, IC-UX-003@0.2.0, IC-UX-004@0.1.0, IC-UX-005@0.1.0. |
| Rama / commit base / release / entorno | main / `119a9e1` (HEAD local) sobre `origin/main=81999ca` / sin release tag / código fuente (solo lectura) |
| Ciclo I0 (reconciliación inicial) | Ejecutado sobre `6d4c6f8`. Entregables REC-00..06 escritos. Commit: `64328cf`. |
| Ciclo I0.1 (normalización) | Ejecutado tras I0. Corregida estructura CSV (41 filas REC-02 + EVI-10 + encabezado REC-04) + separación R02 en I0.5 + reescritura DEC-SCOPE. Commit: `81999ca`. |
| **Ciclo I0.2 (cierre documental)** | **Este**. Aceptación expresa del promotor sobre DEC-EXP/IDS/SCOPE + autorización I0-00 ejecutada + reclasificación IX13/AX13/D014-10/V17/V18/K10/K11/K12/K13 conforme a precisiones del promotor. |
| Fecha y responsables | 2026-12-07 / Agente reconciliador (ejecución) + **Promotor Camilo** (decisor, acepta y autoriza) |
| Autoridad y restricciones de pruebas | I0/I0.1: solo lectura. I0.2: se autoriza **ejecución de `npm test` en entorno aislado** (sin staging, sin producción, sin credenciales externas); `verify-kh*.mjs` y Playwright **quedan diferidos** por no haber entorno. |
| G014-0 | **CERRADA** — constancia registrada en ADR-014 status header y en `REC-06-Decisiones.csv` (fila G014-0). |
| G014-1 | **PASS (con evidencia de baseline)**. Ver §Veredicto abajo. |
| G014-2–6 | No cerrados por este KH. Fuera de alcance. G014-2 habilitará I1+. |

## Artefactos y revisión (post-cierre)

| ID | Evidencias / ubicación | Resultado | Pendientes / responsable |
|---|---|---|---|
| REC-00 | 10 sha256 verificados en commit `6d4c6f8`; EVI-09 | **PASS** | — |
| REC-01 | 24 filas inventario (11 cols ✓) + 10 evidencias (12 cols ✓ tras reparar EVI-10); EVI-01..10 | **COMPLETO** | — |
| REC-02 | 135 IDs cubiertos; **todas** las filas con 16 cols ✓ tras normalización I0.1 + **reclasificación** I0.2 (9 filas actualizadas: IX13, AX13, D014-10, V17, V18, K10, K11, K12, K13) | **COMPLETO** | — |
| REC-03 | 7 líneas compatibilidad (11 cols ✓); 5 COMPATIBLE, 2 NO APLICA | **COMPLETO** | — |
| REC-04 | 12 riesgos (11 cols ✓); 3 CONFIRMADO, 1 CONFIRMADO-P0 (R02), 8 HIPÓTESIS/Diferido | **COMPLETO** | R02 P0 → I0.5-01 pre-IDS (autorizado) |
| REC-05 | 16 incrementos I0-00, I0.5-01, I0.5-02, I1..I5 (14 cols ✓); separa estabilización del rediseño; baseline + regresión por incremento | **PROPUESTO → AUTORIZADO I0-00** | I0.5/I1+ requieren Plan Maestro KH-14.2 |
| REC-06-Decisiones | 6 filas × 10 cols ✓ (3 DEC originales + G014-0 + I0-00 + I0.5) | **RESUELTAS POR PROMOTOR** | — |
| REC-06-Acta | Este documento | **ENTREGADO** | — |
| REPORTE-NORMALIZACION | Ciclo I0.1 detallado | **ENTREGADO** | Referencia trazabilidad |
| **I0-00-BASELINE** | **NUEVO** — ejecución `npm test` en HEAD `119a9e1` + sha256 lockfiles + aislamiento KH-13 | **EVIDENCIA ARCHIVADA** | 1 fallo externo e2e documentado; no es regresión |
| INFORME-RECONCILIACION | Este informe reconciliado con decisiones y baseline | **ACTUALIZADO** | Cierre G014-1 → PASS |

## Cobertura y reclasificación (cifras post-I0.2)

### Evidencia

| Categoría | Filas | Δ vs I0.1 | Comentario |
|---|---:|---:|---|
| OBS (evidencia estática) | 112 | — | Invariante: la reclasificación afecta `clasificacion`, no `estado_evidencia`. |
| PRU (pruebas ejecutadas) | **17** | **+17** | Los 6 NOT_RUN (V06, V08-V11, V16) pasan a PRU tras ejecutar `npm test` en `119a9e1`; 11 IDs adicionales (S05, S12, S13, IX01, IX03, IX04, IX06, IX07, IX11, IX12, V13) tienen test que cubre el contrato y corrieron verde. Ver `I0-00-BASELINE.md`. |
| NV-EVI (ausencia comprobada) | **8** | **-2** | V17 y V18 salen de NV por reclasificación a "Adaptar" (metodología ejecutable con capacidades existentes). Permanecen: P06, P08, K10, K11, K12, K13, AX13, D014-10. |
| NV-sin (pendiente auditoría) | 7 | — | Sin cambio: B04, B08, AX08, D014-14, UX-08, UX-11, UX-12. |
| NOT_RUN | 0 | **-6** | V06-V16 se movieron a PRU; el único que falla (`e2e-integrations.test.mjs`) es dependencia externa, no contrato. |
| **Total** | **135** | — | |

### Clasificación de acción

| Clasificación | Filas | Δ vs I0.1 |
|---|---:|---:|
| Adaptar | 66 | +5 (IX13, V17, K10, K12, K13) |
| Reutilizar | 44 | +1 (V18) |
| Diferir | 10 | -2 (V17, V18 salen) |
| Crear | 5 | -6 (K10, K12, K13, IX13, AX13, D014-10 salen; K11 se mantiene Crear) |
| Componer | 5 | — |
| No aplica | 2 | — |
| **Adaptar (parcial)** | 2 | +2 (nuevo bucket: AX13, D014-10) |
| Bloqueado | 1 | — |
| **Total** | **135** | — |

### Detalle de la reclasificación I0.2 (precisiones #1-#3 del promotor)

Regla aplicada: *diferir ÚNICAMENTE las capacidades que requieren un verdadero subsistema experimental; no eliminar la documentación contextual ni las actividades pedagógicas de experimentación compatibles con el modelo actual*.

| ID | I0.1 | I0.2 | Justificación |
|---|---|---|---|
| **IX13** (Contrato experimentación) | Crear / NV | **Adaptar** / OBS | El contrato se satisface por composición de `hitos-proyecto` + `entregas-practicas` + `metadata_json` + `progreso-leccion`. El propio texto del contrato dice "persistidas según capacidades y reglas vigentes" — no exige content-type nuevo. |
| **AX13** (Diferenciación semántica) | Crear / NV | **Adaptar (parcial)** / NV→OBS | La diferenciación prueba acotada / iteración / implementación es aplicable vía metadata + tipo de hito + etiquetas UI en superficies existentes. **Parcial** porque el journal formal versionado (K11) sí requiere subsistema. |
| **D014-10** (Experimentación y escalamiento explícitos) | Crear / NV | **Adaptar (parcial)** / NV→OBS | La dirección de diseño "no nuevas capacidades implícitas" es aplicable hoy como restricción; el escalamiento explícito se gestiona vía hito-proyecto tipo decisión. **Parcial** porque la persistencia formal del ciclo experimental (K11) difiere. |
| **V17** (Prueba acotada y decisión) | Diferir / NV | **Adaptar** / NV→OBS | Escenario metodológico ejecutable con superficies existentes + metadata. Difiere: registro versionado de iteraciones (K11). |
| **V18** (Documentación contextual) | Diferir / NV | **Reutilizar** / NV→OBS | Cobertura ya existe en hitos-proyecto + entregas-practicas + metadata_json + portafolio + ACL. Falta SOLO documentar la composición (no construir). |
| **K10** (ExperimentBrief UI) | Crear / Diferir | **Adaptar** | Componente UI sobre metadata_json (hipótesis, escala, línea base, protocolo, criterio) de lección o hito-proyecto. Sin content-type nuevo. |
| **K11** (IterationLog versionado) | Crear / Diferir | **Crear / Diferido** (sin cambio) | Único componente que requiere subsistema real: registro versionado con medidas cuantitativas comparables y trazabilidad de criterio. No se resuelve limpiamente en metadata_json. Fuera del alcance UX/UI KH-14. |
| **K12** (DecisionPoint UI) | Crear / Diferir | **Adaptar** | Modelable como hito-proyecto tipo "decisión" + metadata_json (criterio, evidencia, resultado). Dentro del alcance KH-14. |
| **K13** (ImplementationFollowup UI) | Crear / Diferir | **Adaptar** | Modelable como hito-proyecto tipo "seguimiento" + enlace externo. Dentro del alcance KH-14. |

**Nota**: la clasificación de `P06, P08` (componentes UI interportal y consent) **NO cambia**: son `Crear` en ambos ciclos. No requieren subsistema experimental; son simplemente superficies nuevas.

### Metodología Explorar–Comprender–Preparar–Experimentar–Implementar–Compartir

Precisión **#1** del promotor: **la metodología se mantiene intacta como dirección pedagógica transversal**. El cambio en DEC-EXP=E no elimina el momento "Experimentar"; lo **redistribuye** sobre superficies existentes:

| Momento | Superficie(s) | Cómo se ejerce sin subsistema nuevo |
|---|---|---|
| Explorar | S02 (Explorador), S03 (Colección rutas) | Filtros IX01, URL params, búsqueda |
| Comprender | S04 (Ficha recurso), S06 (Aula), S15 (Ayuda) | Lecciones, recursos, Ayuda inline |
| Preparar | S05 (Ficha ruta), S07 (Mapa personal) | Readiness gate (I0.5-01), K06 RouteMap (I3-01) |
| **Experimentar** | **S06 (Aula), S08 (Evidencia/bitácora), S14 (Mi espacio)** | **hitos-proyecto tipo ensayo + metadata_json con protocolo/criterio + entregas-practicas para artefactos** |
| Implementar | S06, S08, S11 (Portafolio) | hitos-proyecto tipo implementación + progreso-leccion |
| Compartir | S10 (Comunidad), S11 (Portafolio), S04 pública | Publicación opcional + ACL + consentimiento IX12 |

**Acción documental pendiente para KH-14.2 (Plan Maestro)**: redactar la guía transversal "cómo ejecutar los 6 momentos con las capacidades actuales" y enlazarla desde S15 Ayuda. Esto está dentro del alcance UX/UI (documentación + UI), no requiere subsistema.

## Decisiones del promotor (2026-12-07)

Ver `REC-06-Decisiones.csv` filas 2–7.

| ID | Opción aprobada | Fecha |
|---|---|---|
| **G014-0** | Constancia registrada en ADR-014 status header | 2026-12-07 |
| **DEC-EXP** | **E** — evolución funcional independiente FUERA del alcance UX/UI KH-14 (con precisiones #1–#3) | 2026-12-07 |
| **DEC-IDS** | **B** — módulos locales dentro de la arquitectura Astro existente | 2026-12-07 |
| **DEC-SCOPE** | **A** — planificación integral I0–I5 con autorización incremental por gates | 2026-12-07 |
| **I0-00** | **Autorizado** para ejecutar/documentar línea base con entorno aislado, sin producción | 2026-12-07 |
| **I0.5** | **Aprobado** como corrección P0 obligatoria anterior a I1; cambios de código esperarán autorización específica en KH-14.2 | 2026-12-07 |

## Precisiones obligatorias del promotor (registro íntegro)

1. **Mantener la metodología Explorar, Comprender, Preparar, Experimentar, Implementar y Compartir, con documentación transversal.**  
   → Acta §Metodología E-C-P-E-I-S arriba. Acción para KH-14.2: guía transversal + enlace desde S15 Ayuda.

2. **Diferir únicamente las capacidades que requieren un verdadero subsistema experimental. No eliminar la documentación contextual ni las actividades pedagógicas de experimentación compatibles con el modelo actual.**  
   → K11 IterationLog es el ÚNICO diferido por subsistema. K10/K12/K13 + IX13 + V17 reclasificados a Adaptar; V18 a Reutilizar. D014-10 y AX13 con etiqueta `Adaptar (parcial)` — la dirección permanece, sólo el journal formal difiere.

3. **Revisar la clasificación de IX13 y la aplicabilidad parcial de AX13, D014-10, V17 y V18.**  
   → Ver tabla §Reclasificación I0.2 arriba. Los 5 IDs quedaron `Adaptar` / `Adaptar (parcial)` / `Reutilizar`.

4. **Resolver la dependencia circular entre G014-1 e I0-00 mediante la autorización expresa de las pruebas de línea base.**  
   → Promotor autorizó I0-00 explícitamente. Baseline ejecutado en HEAD `119a9e1` (ver `I0-00-BASELINE.md`). G014-1 pasa de CONDICIONAL a PASS.

5. **Mantener la corrección R02 como prerrequisito obligatorio del rediseño.**  
   → I0.5-01 queda como gate no-negociable antes de I1. Regla anti-regresión (rollback nunca reintroduce "iniciable sin gate") registrada en REC-05 y ratificada aquí.

6. **No introducir cambios funcionales antes de aprobar el Plan Maestro y el gate correspondiente.**  
   → Este ciclo I0.2 NO toca código. Solo escrituras en `docs/kh-14 Interfaz UX/`. I0.5-01 queda **autorizado conceptualmente** pero **sin implementación** hasta KH-14.2 (o un gate específico posterior).

7. **Fijar el commit exacto de la línea base y aislar los trabajos concurrentes de KH-13.**  
   → Baseline commit: `119a9e1b6101d2d25b83465831d9e3934b7d0a1d`. Aislamiento KH-13 en `I0-00-BASELINE.md` §Aislamiento KH-13: 5 commits concurrentes registrados; ninguno interfiere con la reconciliación KH-14.

8. **Registrar las decisiones en REC-06 y actualizar el estado documental de ADR-014, sin alterar su historial.**  
   → `REC-06-Decisiones.csv` actualizado (6 filas). ADR-014 status: `Propuesta` → `Aceptada (G014-0 constancia promotor)`. **Solo se cambió el bloque de encabezado + línea `**Estado:**`**; los §§ 0-13 del cuerpo histórico no fueron alterados.

## Veredicto G014-1: **PASS (con evidencia)**

**Fundamento**:

- **112 OBS + 17 PRU + 8 NV-EVI + 7 NV-sin + 0 NOT_RUN / 135 IDs** tras baseline `npm test`.
- **417/418 tests verdes** en HEAD `119a9e1` (1 fallo externo por credenciales).
- **5/5 condiciones de cierre cumplidas**: DEC-EXP/IDS/SCOPE aprobadas, constancia G014-0 registrada, baseline I0-00 archivado, I0.5 autorizado como pre-IDS.
- **Reclasificación** conforme a precisiones #1–#3: 9 filas ajustadas (IX13, AX13, D014-10, V17, V18, K10, K11, K12, K13). Sólo K11 (IterationLog) permanece diferido por requerir subsistema real.
- **Metodología E-C-P-E-I-S** preservada y distribuida sobre superficies existentes.
- **R02 P0** separado del IDS y autorizado como I0.5-01 pre-IDS con rollback no-regresivo.
- **No se alteró** código, datos, contratos, ADR/KH previos ni infraestructura.

## Condiciones de transición a G014-2

G014-2 habilita I1+ (IDS fundación). Requisitos acumulados:

1. **KH-14.2 (Plan Maestro)** aprobado por promotor: épicas/stories, criterios de aceptación, asignación, gates internos I1-I5, numeración trazable.
2. **I0.5-01 + I0.5-02 autorizados para implementación** (gate específico distinto de G014-1).
3. **I0-00 evidencias actualizadas** tras cualquier commit a `main` que toque `src/` o `tests/` (regenerar `I0-00-BASELINE.md` con nuevo SHA).
4. **Playwright + verifiers staging** ejecutados cuando haya entorno (posteriormente; no bloquea G014-2 conceptual).

## Declaración de no mutación funcional (reiterada en I0.2)

Los tres ciclos I0, I0.1 e I0.2 **NO modificaron** ningún archivo en `src/`, `strapi/`, `tests/`, `scripts/`, `public/`, `dist/`, `nginx/`, `astro.config.mjs`, `package.json`, `package-lock.json`, `docker-compose*.yml`, `.env*`. Las únicas escrituras están bajo `docs/kh-14 Interfaz UX/`. Ninguna ADR/KH existente fue alterada. Ninguna decisión D014-xx re-etiquetada. Ninguna superficie, componente, contrato o escenario reasignado fuera de la taxonomía IC-UX-003 v0.2.0.

**Único cambio en ADR-014**: bloque de frontmatter (`status:`) y línea `**Estado:**` actualizados de `Propuesta` a `Aceptada (G014-0 constancia promotor)`. Cuerpo histórico intacto.

Verificable con:

```bash
# Cambios I0.2 vs HEAD I0.1
git diff --name-only 81999ca..HEAD | grep -v '^docs/kh-14' && echo "MUTACIÓN FUERA DE DOCS" || echo "OK — sólo docs/kh-14"

# Cambios totales I0→I0.2
git diff --name-only 6d4c6f8..HEAD | grep -v '^docs/kh-14' && echo "REVISAR" || echo "OK"
```

## R02/UX-05 — P0 separado del rediseño visual (reiterado con autorización)

La corrección del readiness gate en `iniciar_ruta` **NO** es parte del rediseño IDS. Es un incremento de estabilización (I0.5-01) **autorizado por el promotor el 2026-12-07** como pre-IDS obligatorio. **Cambios de código** esperarán autorización específica en KH-14.2 (precisión #6).

**Rollback seguro** (regla no-negociable, ratificada):

- Si debe retirarse el gate server-side, el endpoint `POST /api/mi-aprendizaje/rutas` **no puede volver al estado anterior** (iniciable sin verificación). Dos opciones admitidas:
  - **(a) Quitar UI pero mantener API gate**: el botón sigue deshabilitado client-side o ausente; el API sigue rechazando 409.
  - **(b) Retirar API gate**: simultáneamente devolver 410 Gone en `iniciar_ruta` hasta reintroducirlo.
- Está **prohibido** hacer `git revert` simple del commit I0.5-01 sin aplicar (a) o (b).

**Tests anti-regresión obligatorios al implementar I0.5-01**:

- `kh12-routes-core.test.mjs` y `kh12-commerce.test.mjs` deben incluir un caso que verifique que `iniciar_ruta` rechaza cuando un nodo obligatorio está en `estado_editorial ∈ {retirado, archivado}` o `madurez_tecnica='experimental'` no autorizada.
- El test se marca como **contrato no-revertible**: su eliminación en un PR debe requerir aprobación explícita del promotor con justificación escrita.

## Recordatorio: subsistema de experimentación persistida (con actualización por precisiones)

> **obligación del protocolo §13.3**: retomar DEC-EXP al cierre del frente UX, incluso si se difiere.

- **Estado tras I0.2**: DEC-EXP=E **resuelta y ratificada**. El subsistema queda FUERA del alcance UX/UI KH-14; **únicamente K11** (IterationLog versionado con medidas cuantitativas comparables) difiere por requerir content-type + API + UI dedicada.
- **Lo que NO difiere** (precisión #2 y #3): la metodología E-C-P-E-I-S, la documentación contextual, las actividades pedagógicas de experimentación, los componentes K10/K12/K13 (como UI sobre metadata + hitos existentes), los contratos IX13 (vía composición), la dirección D014-10 (como restricción de diseño) y los escenarios V17/V18.
- **Condición de reapertura para K11**: si un caso pedagógico concreto requiere hipótesis, variables, tratamientos, iteraciones y criterios de validación **PERSISTIDOS con versionado y medidas cuantitativas comparables** más allá de lo que `metadata_json` + `hitos-proyecto` + `entregas-practicas` permiten, se abre discovery + ADR propia como ciclo KH independiente (KH-15 o posterior).
- **Esta obligación NO es una automatización ni un recordatorio calendarizado.** Queda como acta para referencia humana.

## Delta consolidado I0 → I0.1 → I0.2

| Elemento | I0 | I0.1 | **I0.2 (cierre)** |
|---|---|---|---|
| REC-02 filas malformadas | 41 | **0** | 0 |
| OBS | 108 | 112 | 112 |
| PRU | 0 | 0 | **17** (baseline `npm test`) |
| NV total | 23 | 17 (10+7) | **15** (8+7) |
| NOT_RUN | 0 (mezclado) | 6 | **0** (ejecutados) |
| Tests pasados | no ejecutados | no ejecutados | **417/418** en `119a9e1` |
| IX13 / AX13 / D014-10 / V17 / V18 | Crear/Diferir | Crear/Diferir | **Adaptar / Adaptar (parcial) / Reutilizar** |
| K10 / K12 / K13 | Crear | Crear | **Adaptar** (UI sobre metadata) |
| K11 | Crear | Crear | **Crear / Diferido** (único que requiere subsistema real) |
| I0-00 | No existía | Fijado en REC-05 | **EJECUTADO** + BASELINE.md |
| I0.5 | No existía | Separado como pre-IDS | **APROBADO** (sin implementación, esperará KH-14.2) |
| I3-01 | Contenía readiness gate | K06 visual | K06 visual |
| DEC-EXP | Diferir (D) | Evolución fuera (E) | **APROBADA** (opción E) |
| DEC-IDS | B módulos locales | B sin cambio | **APROBADA** (opción B) |
| DEC-SCOPE | I1-I3 recortado | Plan integral A | **APROBADA** (opción A) |
| G014-0 | Pendiente | Pendiente | **CERRADA** |
| **G014-1** | **CONDICIONAL** | **CONDICIONAL** | **PASS (con evidencia)** |
| ADR-014 status | Propuesta | Propuesta | **Aceptada (G014-0 constancia)** |

## Cierre formal

**G014-1 → PASS** con evidencia. Ciclo KH-14.1 (I0 + I0.1 + I0.2) cerrado.

Siguiente acción corresponde al promotor:

1. **No se inicia implementación UX/UI** en este ciclo.
2. El siguiente ciclo es **KH-14.2 — Plan Maestro** (épicas, backlog, estrategia UX/UI, gates internos I1-I5, criterios de aceptación, asignación).
3. Antes de I0.5-01 code: gate específico de autorización.
4. Antes de I1: G014-2 (ADR-014 aprobada formalmente con cuerpo estable) + DEC-IDS operativa + I0.5-01 en main.
5. Los `verify-kh*.mjs` + Playwright runtime se ejecutarán en un entorno staging aislado cuando el Plan Maestro lo programe.
6. `.tmp-kh14-1/` queda sin versionar (política `.tmp-*` ya aplicada a `.tmp-ux/`).

---

*Fin del acta. KH-14.1 (I0 + I0.1 + I0.2) cerrado. G014-1 **PASS**. Baseline ejecutado en `119a9e1`. Decisiones promotor: EXP=E, IDS=B, SCOPE=A, G014-0 constancia registrada, I0.5 aprobado pre-IDS. Pendiente: KH-14.2 (Plan Maestro).*
