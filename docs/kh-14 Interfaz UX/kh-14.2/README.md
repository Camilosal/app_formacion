# KH-14.2 — paquete de planificación UX/UI v0.1.0

Iwagé Conocimiento · 2026-12-07 · propuesta; desde 2026-12-07 solo I0-00 autorizado (AUT-I0 en PM-00), nada de ejecución posterior.

Fuente: commit `81999ca6f8b6621761e9fe83327cd2e2f404df60` de Camilosal/app_formacion. Ubicación recomendada: `docs/kh-14 Interfaz UX/kh-14.2/` (confirmar convención antes de subir). No sobrescribir KH-14.1 ni ADR-014.

## Lectura

1. PM-01 Plan Maestro; PM-00 acta propuesta.
2. PM-02 épicas; PM-03 backlog (Markdown y CSV); PM-04 DAG; PM-05 trazabilidad.
3. PM-06 pruebas; PM-07 ejecución y rollback; PM-08 riesgos; PM-09 gates; PM-10 instrucciones; PM-11 registro de ejecución (capa fechada: estado real de historias y prerequisitos).
4. VALIDACION.md y MANIFEST.sha256 para integridad.

Datos: 16 épicas, 40 historias, 135 referencias originales únicas, 61 dependencias acíclicas. Clasificación y evidencia de REC-02 preservadas en PM-05; la lectura de IX13 se precisa sin alterar origen. Tamaños relativos sujetos a baseline. No se han ejecutado tests de producto ni modificado GitHub. Antes de I0, obtener autorización explícita y verificar entorno aislado; G014-1 continúa condicional. Recordar DEC-EXP al cerrar el frente UX.

## Estado 2026-12-07 (ciclo KH-14.2-I0)

- PM-00 **firmada por el promotor**: G014-0, DEC-EXP=E, DEC-IDS=B, DEC-SCOPE=A; AUT-I0 concedida y ejecutada; AUT-I0.5 solo programación.
- Verificación local y contraste con `ce872ee`: VALIDACION.md (última sección).
- Línea base I0-00 ejecutada: **BASELINE.md**. Acta con ajustes AJ-07…AJ-12 y propuesta de cierre G014-1: **ACTA-I0-KH14-2.md**.
- MANIFEST.sha256 regenerado tras la firma (incluye BASELINE.md y el acta).
- **I0-R Saneamiento (opción A del promotor, 2026-12-07):** D-01…D-06 resueltos con causa raíz documentada en **ACTA-I0-R.md**; suite e2e 98 PASS / 0 FAIL / 22 SKIP, contratos 418/418, axe limpio en `/operacion/recursos` y S05.

## Estado 2026-12-07 (incremento I0.5 — estabilización P0)

- Aceptado por el promotor: resultado de I0-00, I0-R (D-01…D-07 hasta `ff20fec`), **G014-1** como cierre de la reconciliación y **G014-2** sobre el Plan Maestro v0.1.0 con las precisiones de las actas y los addenda de BASELINE. Autorizado **exclusivamente** I0.5.
- Ejecución registrada en capa fechada (no se reescribió el paquete v0.1.0, AJ-08): **PM-11-Registro-Ejecucion.md** — estado real de HU-00-01…03, documentación de I0-R y resultados de los prerequisitos P1…P6.
- **HU-01-01 · HU-01-02 · HU-01-03** implementados en la rama `kh14.2-i05` (base `ff20fec`): regla única `evaluateRouteLaunchReadiness`, gate server-side 409 `ped01_readiness_required` antes de crear proyectos y comunicación mínima del bloqueo en la ficha.
- Evidencias archivadas en el repo: **evidencias/** (`i0-00/`, `i0-r/`, `i0.5/`), con índice y SHA-256 en **evidencias/README.md**.
- Acta y propuesta de cierre: **ACTA-I0.5.md** → GI05 **PASS con limitaciones**, pendiente de firma del promotor. Riesgos residuales en el addendum I0.5 de **PM-08-Riesgos-Decisiones.md** (R-I05-01…R-I05-04).
- Producción no desplegada; I1 no iniciado. MANIFEST.sha256 regenerado con PM-11, ACTA-I0.5 y las evidencias.

## Estado 2026-12-07 (incremento I0.6 — estabilización técnica final)

- **I0.5 aceptado** por el promotor con sus limitaciones y autorizado **I0.6** como incremento acotado antes de abrir I1, con siete mandatos (integración, Node 26, D-08, staging aislado, pruebas omitidas y verificadores, duplicación entre instancias, regresión).
- Ejecutado en la rama `kh14.2-i06` (worktree `.kh1406-wt`, base `69d4432`) e integrado en `main` **local**; `origin/main` no fue empujado. Registro en capa fechada: **PM-11-Registro-Ejecucion.md** §6–§7.
- Resultados: regresión **447/447** dentro de la imagen que se despliega (Node v26.14.0) y **452/452** cuatro veces en el anfitrión; navegador **98/0/22** sin regresión; D-08 corregido con sonda que demuestra que la prueba puede fallar; las 3 SKIP que eran deuda real corrieron con cuenta de estudiante en el laboratorio kh11-staging; unicidad de proyectos cerrada en la base con índice único parcial aplicado y validado.
- Correcciones al registro anterior: la puerta de viabilidad son **15** controles (no 20) y **19** de las 22 SKIP eran saltos por viewport ya verdes en otro proyecto (no deuda).
- Evidencias en **evidencias/i0.6/** (6 archivos + 4 scripts versionados), índice actualizado en **evidencias/README.md**.
- Acta y propuesta: **ACTA-I0.6.md** → GI06 **PASS con tres puntos abiertos** (correo de bienvenida como bloqueante de lanzamiento, BH-I06-01 verificadores de staging, BH-I06-02 **pendiente de aprobación**: aprovisionar el índice en el bootstrap de Strapi). Riesgos en el addendum I0.6 de **PM-08-Riesgos-Decisiones.md**.
- Producción no desplegada, laboratorio derribado tras las capturas, I1 no iniciado. MANIFEST.sha256 regenerado con PM-08, PM-11, ACTA-I0.6 y las evidencias de I0.6.
