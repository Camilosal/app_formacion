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
