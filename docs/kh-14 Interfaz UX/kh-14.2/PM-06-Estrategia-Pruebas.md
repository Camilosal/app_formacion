# PM-06 — Estrategia de pruebas y validación

## Línea base I0

En worktree aislado fijar commit exacto, SHA de lockfile, Node/npm, build, imágenes, configuración sin secretos, entorno objetivo y fixtures sintéticos o autorizados. Inspeccionar scripts y comandos en package.json antes de ejecutar: npm test, build, Playwright y verificadores KH se ejecutan únicamente si existen, son compatibles y apuntan a laboratorio/staging explícito. Nunca lanzar un glob de verificadores contra producción; confirmar destino, flags y efectos de escritura, incluidos Wompi sandbox y servicios auxiliares. Registrar exit code, número de pruebas, PASS/FAIL/SKIP/NOT_RUN, motivo, logs sanitizados, capturas, fecha y SHA. Capturar 17 superficies × 4 anchos (320, 390, 768, 1280) cuando accesibles; estados autenticados con cuenta de prueba. BASELINE.md debe incluir diferencias contra 6d4c6f8, fallos existentes, datos no consultados y decisión de aceptación. No afirmar 90 suites exactas sin inventario.

## Escenarios de aceptación

| ID | Caso y evidencia mínima | Franja |
|---|---|---|
| V01 | Visitante nuevo identifica propósito, marca, búsqueda y siguiente acción; prueba moderada y captura | I2 |
| V02 | Accede a ruta desde inicio, identifica objetivo y requisitos | I2/I3 |
| V03 | Filtrar recurso utilizable; cero resultados, volver y reload mantienen filtros | I2 |
| V04 | Diferencia guía, curso, formato/plano, licencia, acceso, costo y disponibilidad | I2 |
| V05 | Recomendación BioCorral pertinente, evidencia de relación; caso sin coincidencias | I2 |
| V06 | Meliponario viable/inviable, nodo requerido faltante, retirado/revisión/experimental no autorizado, sin nodos, estado desconocido, petición directa, sesión expirada, carrera/reintento; no crear proyecto al bloquear | I0.5/I3 |
| V07 | Comunidad/portafolio/clínica vacíos sin contenido ficticio, CTA real | I4 |
| V08 | Entrada y retorno interportal con sesión válida/expirada, destino inválido, rechazo, allowlist | I4 |
| V09 | Wompi sandbox y reservas: aprobado, pendiente, rechazado, revocado; acceso confirmado por grant; no transacción real | I4 |
| V10 | WCAG: teclado, lector de pantalla, foco, zoom, contraste, controles y reflow; axe + revisión manual | Cada franja/I5 |
| V11 | Red lenta, interrupción, reintento y estado de guardado honesto; no afirmar sincronización | Cada franja/I5 |
| V12 | Ayuda contextual publicada y vuelta al punto de origen, flag editorial intacto | I2 |
| V13 | Aula y progreso; lección, ejecución, hito y logro diferenciados; regla 422 | I3/I4 |
| V14 | Evidencia privada, ACL cruzada, consentimiento y revocación, revisión/publicación separadas | I4 |
| V15 | Mi espacio retoma proyecto interrumpido y acción elegible; no acceso sin derecho | I4 |
| V16 | Regresión de contratos auth, ACL, pagos, rutas, matrículas, editorial, evidencia y acompañamiento | I0 y cada franja |
| V17 | Parcial: actividad de ensayo acotado y decisión pedagógica usando contratos existentes; no escalamiento automático. Motor persistido NA por DEC-EXP | I3/I4 |
| V18 | Parcial: documentación contextual, privacidad y distinción observación/decisión/evidencia donde exista soporte; persistencia experimental especializada NA | I4 |

V17/V18 se reportan como dos partes separadas, con PASS/FAIL/NOT_RUN para la parte aplicable y NA explícito para la excluida; si el soporte actual no basta, documentar brecha y limitar alcance con decisión. No etiquetar todos los escenarios PASS por la mera existencia de código. V06 es bloqueante; V08/V09/V14/V16 y seguridad no se difieren cuando el flujo se libera.

## Controles por incremento

Antes: baseline del candidato, capturas y contratos relevantes. Durante: unitarias/contrato, integración con fixtures, a11y, pruebas negativas y validación de diseño. Después: build, suite acordada, regresión crítica completa, cambios visuales atribuibles, métricas y rollback ensayado. No confundir un snapshot aprobado con prueba de negocio. Verificar que cambios editoriales KH-13 y sus flags no se alteren.

## Objetivos no funcionales

WCAG 2.2 AA objetivo: contraste normal 4.5:1, controles aplicables 3:1, objetivos táctiles preferentes 44×44 CSS px y mínimo WCAG según excepción aplicable, 320 CSS px sin scroll horizontal salvo contenido intrínseco, teclado y foco visible, formularios etiquetados, movimiento reducido. Auditoría manual con teclado/lector, axe como complemento. Core Web Vitals p75 cuando existan datos de campo: LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1; laboratorio no equivale a p75 real. Presupuesto inicial candidato: no empeorar métricas frente a baseline fuera de tolerancia aprobada; registrar perfil dispositivo/red, número de corridas, mediana y dispersión. Fuentes y medios bajo presupuesto; revisar carga diferida sin perjudicar LCP. Si no existe telemetría autorizada, registrar ausencia y medir laboratorio sin afirmar cumplimiento real.

## Evidencia y defectos

Cada ejecución: ID prueba/HU/V, SHA, entorno, fixture, comando, esperado, observado, estado, evidencia, responsable, fecha. Defecto: severidad, reproducibilidad, alcance, causa, corrección, regresión, decisión. P0/P1 críticos o flujos no probados bloquean salida afectada. P2/P3 pueden quedar con aprobación, fecha, mitigación y responsable. No publicar secretos, tokens, PII ni datos reales de pago.
