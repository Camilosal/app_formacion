# 18 — Auditoría independiente KH-11 (Trazabilidad bilateral y hallazgos R1)

**Fecha (UTC):** `2026-12-06`  
**Alcance:** Auditoría de endurecimiento posterior al despliegue del piloto KH-11 (`KH-11.10-R1`), preservando las funcionalidades de ADR-009 v0.2.0 sin realizar compras reales, sin habilitar cobro público con Wompi Sandbox y sin migraciones destructivas.

---

## 1. Trazabilidad bilateral (R1-01)

### 1.1 Línea base de entrada vs. estado efectivo del servidor y GitHub

| Repositorio | Línea base / acta de despliegue | Remoto GitHub al inicio de R1 | Diferencias observadas |
|---|---|---|---|
| **Formación** (`Camilosal/app_formacion`) | Línea base auditada `4727fa0b5ba2079eeb8b804c27811285b433ee55` (`4727fa0`); despliegue posterior registrado en `formacion_web` (`APP_GIT_SHA=5a762f1`). | `5a762f1b1876267c53a6ea9e7af8f968c760a57e` (`main...origin/main`, árbol limpio). | Commits adicionales entre `4727fa0` y `5a762f1`: `2c3e2e3` (UX ficha/Studio PDF) y `5a762f1` (reorganización documental). Imágenes activas: `negocio-formacion_app` (`5a762f1`, `Up`), `negocio-formacion_strapi` (`Up`). |
| **Reservas** (`Camilosal/Portal-Reservas`) | Acta de despliegue reportó `e376a07d55853572879eca042421606b5a2d6d37` (`e376a07`). | Al inicio de la línea base existía rezago en GitHub (`663a82d453acd92f88fde7f4ae9ace4a480b5ad7`); previamente a R1-02..R1-10 se sincronizaron `d8d3b60` y `e376a07` hacia `origin/main`. | En el arranque de la orden, el checkout local ya coincidía con `origin/main` en `e376a07` (`Up 13 hours` en `reservas_web`, `negocio-reservas_app`; `reservas_strapi` en `node:20-alpine`). |

> **Nota sobre diferencia servidor vs. nuevo endurecimiento R1:** Los contenedores productivos (`formacion_web`, `reservas_web`, `formacion_strapi`, `reservas_strapi`) no se reconstruyeron durante KH-11.10-R1 conforme a la restricción de solicitar autorización separada antes de desplegar en producción.

---

## 2. Catálogo consolidado de hallazgos de auditoría

| ID | Severidad | Componente / Archivo previo | Brecha / Riesgo detectado | Requisito R1 | Estado tras R1 |
|---|---|---|---|---|---|
| **AUD-R1-01** | **P1** | Sincronización `app_reservas` (`663a82d` vs `e376a07`) | GitHub iba dos commits por detrás del acta de despliegue (`d8d3b60`, `e376a07`), rompiendo reproducibilidad externa. | R1-01 | **Cerrado** (publicado en `origin/main` y actualizado con commit R1 `e4164a4`). |
| **AUD-R1-02** | **P0** | `src/pages/api/operacion/recursos/expedientes.ts` | `action: 'preparar'` validaba la coincidencia contra campos enviados en el `body` del cliente (`beneficiario_subject_key`, `especialista_asignado_subject_key`, `derechoDocumentId`, `recursoDocumentId`, `proyectoUsuarioDocumentId`, `hitoProyectoDocumentId`) sin consultar Reservas ni Strapi como fuente autoritativa. Permitía crear o alterar expedientes con identidades/proyectos arbitrarios. | R1-02 / R1-07 | **Cerrado**. |
| **AUD-R1-03** | **P0** | `src/pages/api/mi-aprendizaje/acompanamiento.ts` + Reservas `reserva-acompanamiento.ts` | En `reservar` no validaba habilitación activa/modalidad/bloques del especialista, duración contratada ni vigencia temporal del derecho. En `reprogramar`, `cancelar` y `reconciliar` no verificaba que `codigo` / `operacionId` pertenecieran realmente al derecho o beneficiario autenticado ni validaba titularidad en Reservas (`reprogramar`/`cancelar`/`consultarOperacion`). | R1-03 | **Cerrado** en ambos repositorios. |
| **AUD-R1-04** | **P0** | `src/pages/api/mi-aprendizaje/acompanamiento.ts` (`action: 'cancelar'`) | Calculaba `hoursBeforeStart` tomando `body.inicioIso` o `body.hoursBeforeStart` declarados por el navegador, permitiendo eludir penalización por cancelación tardía. | R1-04 | **Cerrado**. |
| **AUD-R1-05** | **P0** | `strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts` y `kh11-entitlements-core.mjs` | `applyTransition` operaba solo sobre contadores agregados (`unidades_retenidas`, `unidades_comprometidas`), permitiendo que `comprometer`/`liberar` afectaran otra retención y que `penalizar`/`restituir` hicieran fallback silencioso a `unidades_retenidas`/`unidades_disponibles` o actuaran sobre `reservaRef` ajenas. | R1-05 | **Cerrado**. |
| **AUD-R1-06** | **P0** | `src/lib/kh11-booking-saga.mjs` y `acompanamiento.ts` (`cancelar`) | `executePrepaidBookingSaga` y `reconcileUncertainBooking` no capturaban errores ni verificaban `!commit?.ok` / `!release?.ok`, y `cancelar` devolvía `200 ok: true` aun si fallaba el movimiento del ledger; además `cancelar` en Reservas fallaba con `409` al reintentarse tras interrupción. | R1-06 | **Cerrado** (`202 pending_reconciliation` e idempotencia bilateral). |
| **AUD-R1-07** | **P0** | `src/lib/kh11-expediente-core.mjs` y `expedientes.ts` | Faltaba validar titularidad real en servidor de `proyecto_usuario`, `hito_proyecto` y evidencias referenciadas (`entregaDocumentId` / `contribucionDocumentId`), y bloquear grabación durante el piloto cuando `KH11_RECORDING_PILOT_ENABLED !== 'true'`. | R1-07 | **Cerrado**. |
| **AUD-R1-08** | **P1** | `src/lib/kh11-extensibility-contract.mjs` y `kh11-mi-acompanamiento-core.mjs` | `concesion-acceso` en Strapi usa `estado: 'activo'` y `expira_at`, mientras el evaluador buscaba `'activa'` y `vigencia_hasta ?? expira_en`; además no descontaba cuantitativamente unidades asignadas entre nodos de una misma ruta. | R1-08 | **Cerrado**. |
| **AUD-R1-09** | **P1** | Cobertura de pruebas KH-11 previas | Varias validaciones KH-11 descansaban sobre funciones puras o regex de código fuente y faltaban pruebas HTTP reales extremo a extremo de autorización cruzada y recuperación de fallos. | R1-09 | **Cerrado** (`kh11-r1-reservas-auth.test.mjs` y `kh11-r1-hardening-endpoints.test.mjs`). |

---

## 3. Reglas y restricciones verificadas

- Sin compras reales ni activación pública de Wompi Sandbox.
- Sin migraciones destructivas en Strapi ni alteración de `.env` / `docker-compose.yml`.
- Sin implementación de orquestador de Fase 2 ni de Iwagé Conecta en esta orden.


---

## 4. Actualización Adenda KH-11.10-R1 — Correspondencia de imágenes desplegadas y Matriz V-01 a V-13

### 4.1 Verificación efectiva de imágenes desplegadas vs. código

| Servicio en producción | Imagen / Digest efectivo (`docker inspect`) | Fecha de creación imagen | Estado frente a la Adenda R1 |
|---|---|---|---|
| `formacion_web` | `negocio-formacion_app` (`sha256:984e213146e9847ae577a97d2b3faa613e1b5bf27702fdd0a46677837953456b`) | `2026-12-06T15:47:14Z` (`APP_GIT_SHA=5a762f1`) | No reconstruida durante R1 (despliegue pendiente de autorización). |
| `formacion_strapi` | `negocio-formacion_strapi` (`sha256:d5d54dcd217b86cfe0d01cf85a1e338693ba080aec99996778279548149abf9b`) | `2026-12-06T12:52:27Z` | Conserva esquema estable; cambios del controlador de ledger requieren rebuild autorizado. |
| `reservas_web` | `negocio-reservas_app` (`sha256:d3a0e536d2424487f15c1790100f7c0f45cc43f4856d4c24ff59cab995d23e04`) | `2026-12-06T03:04:24Z` (`e376a07`) | Commit `e376a07` ya publicado en GitHub; correcciones R1 (`3f3feda`) esperan autorización de rebuild. |
| `reservas_strapi` | `node:20-alpine` (`sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293`) | `2026-12-06T03:00:11Z` | Requiere reinicio/rebuild autorizado para cargar el controlador y esquema aditivo de `reserva-acompanamiento`. |

### 4.2 Matriz consolidada de hallazgos V-01 a V-13

| ID | Severidad | Hallazgo | Resolución implementada | Evidencia / Cobertura | Estado |
|---|---|---|---|---|---|
| **V-01** | **P0** | Autorización débil e identidades confiadas del cliente en `expedientes.ts` | Resolución autoritativa en Reservas + Strapi; rechazo de reasignaciones y verificación de proyecto/hito/evidencia. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-02** | **P0** | Autorización incompleta de agenda (`acompanamiento.ts` y `reserva-acompanamiento.ts`) | Verificación bilateral de titularidad (`beneficiarioSubjectKey`, `derechoId`), vigencia, modalidad y habilitación activa. | `kh11-r1-hardening-endpoints.test.mjs`, `kh11-r1-reservas-auth.test.mjs` | **Cerrado** |
| **V-03** | **P0** | Manipulación posible de horas/fecha en cancelación desde el navegador | Cálculo estricto en servidor contra `inicio_iso` persistida en Reservas y reloj `Date.now()`. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-04** | **P0** | Movimientos de ledger sobre saldos agregados sin correlación con retención/compromiso | `validateMovementCorrelation` y transición estricta por `baseOperacionId` y `reserva_ref` sin fallbacks silenciosos. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-05** | **P0** | Falta de verificación de fallos en commit/release/cancelación de la saga | Manejo explícito y estado durable `202 pending_reconciliation` más cancelación idempotente bilateral. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-06** | **P0** | Privacidad de evidencias, proyectos, notas y bloqueo de grabaciones en piloto | Guard de titularidad real y rechazo `422 recording_disabled_in_pilot` por defecto. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-07** | **P1** | Desfase entre campos reales de `concesion-acceso` (`activo`, `expira_at`) y contrato de extensibilidad | Reconciliación con esquema real y descuento cuantitativo de unidades entre nodos sin doble asignación. | `kh11-r1-hardening-endpoints.test.mjs` | **Cerrado** |
| **V-08** | **P1** | Validación insuficiente sobre endpoints HTTP compilados y navegador real | Pruebas HTTP sobre `dist/server/entry.mjs` y Playwright en Chromium real con identidades múltiples. | `tests/kh11-r1-*.test.mjs` | **Cerrado** |
| **V-09** | **P1** | Desalineación entre GitHub (`663a82d`) y el commit de despliegue (`e376a07`) en Reservas | Código fuente publicado en `origin/main`; imágenes efectivas inventariadas (rebuild productivo pendiente de autorización). | `git ls-remote`, `docker inspect` | **Cerrado en fuente** (rebuild productivo sujeto a autorización) |
| **V-10** | **P0** | Tope de 500 filas en consulta de conflictos y ausencia de validación de bloqueos/excepciones | Consulta temporal paginada sin límite de 500 + validación de `bloqueos`, `excepciones`, `bloques_disponibilidad`, duración y vigencia. | `kh11-r1-adenda-reservas.test.mjs`, `kh11-r1-adenda-events-availability.test.mjs` | **Cerrado** |
| **V-11** | **P0** | Evento `prestacion` limitado a respuesta HTTP no durable sin outbox transaccional ni receptor | Outbox durable `eventos_outbox_json` en 7 transiciones transaccionales + `kh11-booking-events-dispatcher.mjs` + receptor `POST /api/integrations/reservas/booking-event`. | `kh11-r1-adenda-reservas.test.mjs`, `kh11-r1-adenda-events-availability.test.mjs` | **Cerrado** |
| **V-12** | **P0** | Proyección volátil de sesiones entre vistas, especialista sin visibilidad previa y enlace Jitsi no sincronizado | `kh11-sessions-projection.ts` unifica Reservas + derechos + acuerdos compartidos para `/mi-aprendizaje/acompanamiento` y `/operacion/acompanamientos`, con alerta visible ante fallo. | `kh11-r1-adenda-playwright.test.mjs` (2 identidades + ajeno) | **Cerrado** |
| **V-13** | **P0** | `kh11-reconciliacion.ts` silenciaba errores con `.catch` y usaba campos no alineados | Eliminación de `.catch` (`502 finance_upstream_query_failed`), esquema alineado con atribución/fechas/política, etapas de devolución explícitas y liquidación incremental idempotente. | `kh11-r1-adenda-reservas.test.mjs` | **Cerrado** |
