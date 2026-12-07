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
| G014-4 | Regresión integral aplicable, seguridad, accesibilidad manual+automatizada, rendimiento; sin críticos | QA + técnica | Pendiente |
| G014-5 | Release candidato, smoke/rollback ensayados, aprobación de entorno y ventana | Promotor + operación | Pendiente |
| G014-6 | Seguimiento posterior, incidencias, métricas y acta DEC-EXP | Operación + promotor | Pendiente |

Los GI son puertas internas propuestas, no sustituyen G014-*. PASS requiere evidencia, CONDICIONAL solo autoriza acciones expresamente delimitadas, FAIL detiene flujo/franja. NOT_RUN y NA no son PASS. No usar aprobación conceptual como autorización de producción. G014-2 puede aprobar el plan antes de corregir P0, pero I1 permanece bloqueado hasta GI05. Cada gate incorpora control de PM-06 y rollback PM-07.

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
