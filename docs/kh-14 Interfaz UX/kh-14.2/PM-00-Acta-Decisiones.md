# PM-00 — Acta propuesta de decisiones y autorización

Versión 0.1.0 · 2026-12-07 · Fuente documental `81999ca6f8b6621761e9fe83327cd2e2f404df60` · Estado: **firmada por el promotor el 2026-12-07** (mensaje de apertura del ciclo KH-14.2; registro en ACTA-I0-KH14-2.md y `../REC-06-Decisiones.csv`).

Este documento no declara aprobaciones que no consten en el repositorio. La solicitud de elaborar el plan autoriza planificación, no ejecución ni despliegue. Las opciones siguientes son propuestas para firma. Preservar ADR-014 original y registrar aprobación mediante acta versionada y referencias.

| Decisión | Propuesta | Alcance / condición | Firma, fecha, evidencia |
|---|---|---|---|
| G014-0 | Aprobar ADR-014 conceptualmente | Identidad Knowledge Studio, IDS y seis momentos; sin mutación implícita del dominio | Firmada 2026-12-07 · promotor · `../REC-06-Decisiones.csv`, status ADR-014 |
| DEC-EXP | E | Nuevo dominio experimental excluido; preservar pedagogía y documentación soportadas | Firmada 2026-12-07 · promotor · reafirmada en apertura KH-14.2 |
| DEC-IDS | B | Módulos locales; sin paquete externo prematuro; migración según consumidor | Firmada 2026-12-07 · promotor · idem |
| DEC-SCOPE | A | Plan integral I0–I5; autorización incremental | Firmada 2026-12-07 · promotor · idem |
| AUT-I0 | Autorizar baseline aislada | Antes del cierre G014-1; resolver circularidad; no producción | Concedida 2026-12-07 (AUT-I0-14.2) · ejecutada en worktree `ce872ee` · `BASELINE.md` |
| AUT-I0.5 | Aprobar programación P0 | Ejecutar solo con baseline aceptada y autorización específica | Programación aprobada 2026-12-07; **ejecución no autorizada** |
| G014-1 | Condicional | PASS cuando decisiones firmadas, baseline aceptada, P0 programado y correcciones documentales aplicadas | Propuesta PASS 2026-12-07 (ACTA-I0 §5); suelta al aceptar `BASELINE.md` |
| G014-2 | Aprobar alcance y plan | Matriz y exclusiones, riesgos, contratos, estimaciones revisadas; no es autorización de producción | Pendiente de firma del promotor |

## Condiciones de entrada

- Fijar SHA de implementación distinto del SHA documental si procede; verificar cambios desde `6d4c6f8` y separar KH-13 concurrente. Registrar dependencias, lockfile, imágenes y origen de datos. → Cumplido en `BASELINE.md` §0 (candidato `ce872ee`; KH-13 concurrente excluido y documentado).
- Registrar las precisiones AJ-01–AJ-05 de PM-01 y PM-08. No reescribir retrospectivamente evidencia de REC-02; usar capa de interpretación y acta. → Cumplido; la acta añade AJ-07…AJ-12.
- Si baseline presenta fallos, clasificar cada uno; no conceder PASS por ausencia de ejecución. Los flujos críticos deben estar verdes antes de liberar cambios que los afecten. Las excepciones no críticas requieren responsable, fecha y mitigación. → Cumplido: D-01…D-06 clasificados; ningún PASS por omisión.
- AUT-I0 permite pruebas en aislamiento sin esperar G014-1; I0.5 requiere G014-1 y autorización explícita de su alcance y contrato. I1+ requiere G014-2 y P0 verificado. Toda publicación requiere gate propio y autorización de entorno. → Vigente.

## Firma del promotor

- Nombre / rol: Camilo Salazar — Promotor de Iwagé Conocimiento
- Fecha y SHA del acta: 2026-12-07; commit de trabajo `ce872ee3be071393f94f407091f963aee7e9233a`; esta acta se publica en el commit KH-14.2-I0 posterior (referenciable por `git log -- docs/kh-14*kh-14.2`)
- Decisiones aprobadas / modificadas: G014-0, DEC-EXP=E, DEC-IDS=B, DEC-SCOPE=A reafirmadas; AUT-I0 concedida y ejecutada; AUT-I0.5 aprobada solo como programación
- Alcance de ejecución autorizado: exclusivamente I0-00 (baseline en entorno aislado, sin modificación de producción). Nada más
- Condiciones, responsables, vencimientos: I0.5, IDS y despliegues requieren autorizaciones específicas posteriores; G014-2 pendiente; deuda D-05/D-06 asignada a EP-14 con fecha en GI correspondiente
- Gate resultante (PASS / CONDICIONAL / FAIL): **G014-1 propuesto PASS** sujeto a aceptación de `BASELINE.md` y esta acta; G014-2 CONDICIONAL-pendiente
