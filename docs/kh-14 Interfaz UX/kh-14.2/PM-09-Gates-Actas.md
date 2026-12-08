# PM-09 — Gates y actas de cierre

| Gate | Condición mínima | Autoridad | Estado inicial |
|---|---|---|---|
| G014-0 | Aprobación conceptual ADR-014 y precisiones | Promotor | Pendiente |
| AUT-I0 | Autorización limitada baseline aislada antes de G014-1 | Promotor | Pendiente |
| G014-1 | REC normalizado, E/B/A firmadas, G014-0, BASELINE.md aceptado, P0 programado | Promotor + QA | Condicional |
| GI05 | G014-1, autorización I0.5, V06 runtime, pruebas negativas/positivas, regresión y rollback no regresivo | Técnica + QA + promotor | Pendiente |
| G014-2 | Alcance y plan aprobados, exclusiones, dependencias, estimación revisada; I1 exige GI05 verde | Promotor | Pendiente |
| GI1 | Tokens deterministas, marca, componentes con consumidores, controles a11y y regresión | Diseño + QA | Pendiente |
| GI2 | Portada y fichas, V01–V05/V12 aplicables, SEO, ACL y aprobación visual | Diseño + QA + editorial | Pendiente |
| GI3 | Rutas y aula, V06/V13/V17 parcial y contratos PED-01 | Dominio + QA | Pendiente |
| GI4 | Mi espacio, comunidad, privacidad, V07–V09/V14–V15/V18 parcial, continuidad | Dominio + seguridad + QA | Pendiente |
| G014-3 | IDS y experiencia validados, evidencias de recorridos y revisión con usuarios | Diseño + promotor | Pendiente |
| G014-4 | Regresión integral aplicable, seguridad, accesibilidad manual+automatizada, rendimiento; sin críticos | QA + técnica | **Condicional** (HU-15-01) |
| G014-5 | Release candidato, smoke/rollback ensayados, aprobación de entorno y ventana | Promotor + operación | Pendiente |
| G014-6 | Seguimiento posterior, incidencias, métricas y acta DEC-EXP | Operación + promotor | Pendiente |

Los GI son puertas internas propuestas, no sustituyen G014-*. PASS requiere evidencia, CONDICIONAL solo autoriza acciones expresamente delimitadas, FAIL detiene flujo/franja. NOT_RUN y NA no son PASS. No usar aprobación conceptual como autorización de producción. G014-2 puede aprobar el plan antes de corregir P0, pero I1 permanece bloqueado hasta GI05. Cada gate incorpora control de PM-06 y rollback PM-07.

> **G014-4 · Condicional (HU-15-01, 2026-12-08).** Regresión automatizada integral verde y reproducible
> (`node --test --test-concurrency=1 tests/*.test.mjs` → 708 pruebas · 0 fallos · 0 omitidas; `npm run build` exit 0)
> y accesibilidad automatizada también verde: barrido axe V10 sobre 14 superficies × 4 anchos → **48 cargas · 0
> violaciones WCAG2 A/AA** (`evidencias/i5/v10-axe-2026-12-08.txt`), con 2 defectos **reales** destapados y ya
> corregidos en este incremento (`aria-current` en el filtro de `/operacion/gobernanza`; `.ui-table-wrap` enfocable).
> Conformidad auditada por contrato: `evidencias/i5/matriz-validacion.csv` (V01–V18: 10 PASS + 8 PARCIAL) y
> `tests/hu15-01-cobertura-validacion.test.mjs` (8 guardas antifabricación). **Sigue Condicional** sólo por lo
> genuinamente no automatizable —y que, siendo una sola persona, son chequeos propios de release y no barreras
> formales que imponerse a uno mismo—: dogfooding de los flujos (V01/V07), escucha puntual con lector de pantalla
> (V10), una compra live en staging con Wompi sandbox (V09/V16) y RUM p75 en campo (V11, diferido por ADR).
> NOT_RUN ≠ PASS: G014-4 pasa a PASS al ejecutarlos (o excluirlos con una nota breve), que es un repaso corto del
> propio responsable, no un subsistema nuevo ni un comité. Rúbrica con los pasos y casillas a rellenar:
> `evidencias/i5/rubrica-cierre-g014-4.md` (3 repasos ejecutables + V11 como exclusión documentada).

## Plantilla de acta por franja

- Gate / fecha / responsable / aprobador:
- SHA base y candidato, entorno, imágenes, lockfile, diff atribuible:
- Historias previstas y completadas; IDs PM-05 cubiertos y exclusiones justificadas:
- Pruebas y resultados PASS/FAIL/NOT_RUN/NA; evidencia vinculada:
- Comparación visual, a11y y rendimiento:
- Defectos y riesgos abiertos; responsables y fechas:
- Contratos preservados; P0 readiness permanece protegido:
- Rollback ensayado, candidato seguro y limitaciones:
- Decisión PASS/CONDICIONAL/FAIL; alcance autorizado siguiente (si existe):
- Firma del promotor y aprobadores:

## Cierre final

Registrar G014-6 con evidencia posterior al release. Incluir recordatorio obligatorio DEC-EXP, decisión de iniciar discovery o diferir con condición de reapertura. No dar por creado el subsistema ni aprobarlo implícitamente.
