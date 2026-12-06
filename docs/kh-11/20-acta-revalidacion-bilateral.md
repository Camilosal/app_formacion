# 20 — Acta de revalidación bilateral KH-11.10-R1

**Fecha (UTC):** `2026-12-06`  
**Documento auditado:** Orden de endurecimiento y revalidación `KH-11.10-R1` (ADR-009 v0.2.0)

---

## 1. Commits bilaterales revalidados y publicados en `origin/main`

| Repositorio | Remoto | Commit anterior (auditoría) | Commit revalidado KH-11.10-R1 | Estado de árbol | Despliegue en producción |
|---|---|---|---|---|---|
| **`app_reservas`** | `https://github.com/Camilosal/Portal-Reservas.git` (`main`) | `e376a07d55853572879eca042421606b5a2d6d37` | `e4164a4e44f09941de23d4823041fcd34a680ce1` (`e4164a4`) | Limpio | **Pendiente de autorización separada** |
| **`app_formacion`** | `https://github.com/Camilosal/app_formacion.git` (`main`) | `5a762f1b1876267c53a6ea9e7af8f968c760a57e` (sobre línea base `4727fa0`) | Commit de cierre KH-11.10-R1 registrado en este push (`main`) | Limpio tras commit | **Pendiente de autorización separada** |

---

## 2. Resultados verificables de compilación y pruebas (R1-09)

### 2.1 `app_reservas` (`/home/ubuntu/negocio/data/app_reservas`, sobre commit `e4164a4`)
- `npm run build`: **Exitoso** (`Server built in 14.20s`, código `0`).
- `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY node --test tests/kh11*.test.mjs`: **`13/13` aprobadas, `0` fallos, `0` omitidas** (`8200ms`), incluyendo [`tests/kh11-r1-reservas-auth.test.mjs`](../../../app_reservas/tests/kh11-r1-reservas-auth.test.mjs) sobre el endpoint HTTP real `POST /api/integrations/formacion/reservas-prepagadas` + controlador Strapi real (HMAC 401/200, ownership cruzado 403 en `consultar`/`reprogramar`/`cancelar`, duración/fecha pasada 422 y cancelación idempotente repetida 200).
- `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY node --test tests/*.test.mjs`: **`166` aprobadas, `0` fallos, `3` omitidas** (`169` totales, `80282ms`). Las 3 omitidas corresponden exclusivamente a `payment-intents-api-postgres.test.mjs` sin BD PostgreSQL activa en el entorno de pruebas aislado.

### 2.2 `app_formacion` (`/home/ubuntu/negocio/data/app_formacion`)
- `npm run build`: **Exitoso** (`Server built in 9.13s`, código `0`).
- `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY node --test tests/kh11-r1-hardening-endpoints.test.mjs`: **`4/4` subpruebas aprobadas (`1` suite), `0` fallos, `0` omitidas** (`3195ms`) ejecutando solicitudes HTTP reales contra `dist/server/entry.mjs`, Redis en memoria, Reservas HMAC mock y ledger Strapi con correlación real:
  - Acceso/modificación cruzada, manipulación de beneficiario/especialista, proyecto/hito ajenos (`403`) y bloqueo de grabación en piloto (`422`) en `/api/operacion/recursos/expedientes`.
  - Cancelación/reprogramación de reservas ajenas (`403`), reconciliación de operación ajena (`403`), prestador suspendido (`403`), duración inválida (`422`) y manipulación de `inicioIso`/`hoursBeforeStart` ignorada por cálculo contra reserva persistida (`penalizar`).
  - Fallos inyectados de `comprometer` tras confirmación (`202 pending_reconciliation` -> reconciliación `200`), fallo de `liberar` tras rechazo (`202` -> reconciliación `200 released`) y cancelación repetida tras interrupción (`202` -> `200 restituir` -> `200 idempotentReplay: true`).
  - Correlación unitaria en ledger (`hold_already_settled`, `commitment_reference_not_found`) y extensibilidad con `estado: 'activo'`, `expira_at` y cuotas sin asignación duplicada.
- `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY node --test --test-concurrency=2 tests/*.test.mjs`: **`323/323` aprobadas (`5` suites), `0` fallos, `0` omitidas** (`81297ms`), incluyendo:
  - Todas las suites KH-11 (`53` casos previos + `4` suites R1).
  - Regresión completa del ciclo comercial y pedagógico (`e2e-lifecycle.test.mjs`, `e2e-integrations.test.mjs`).
  - Validación real en navegador Chromium vía Playwright de Studio y experiencias nuevas (`e2e-studio-playwright.test.mjs`, `e2e-portal-ux-playwright.test.mjs`).

---

## 3. Verificación del criterio de cierre

- **Hallazgos P0 (`AUD-R1-02` a `AUD-R1-07`):** 6/6 resueltos, con decisión sustentada y pruebas HTTP reales aprobadas sin fallos.
- **Hallazgos P1 (`AUD-R1-01`, `AUD-R1-08`, `AUD-R1-09`):** resueltos en código, extensibilidad y cobertura; deudas operativas P1 (despliegue pendiente de autorización, Wompi Sandbox no público, pruebas PG reales de `app_reservas`, orquestador Fase 2 diferido) documentadas explícitamente en [`19-correcciones-kh11-10-r1.md`](19-correcciones-kh11-10-r1.md).

---

## 4. Dictamen y recomendación

**Recomendación: `GO CONDICIONADO`**

1. El código endurecido de ambos repositorios queda aprobado técnicamente para **autorizar el despliegue controlado (reconstrucción de contenedores `formacion_web`, `formacion_strapi`, `reservas_web` y `reservas_strapi`) previo respaldo fresco**.
2. **Condiciones obligatorias vigentes:**
   - Solicitar autorización separada antes de reconstruir/recrear contenedores en producción.
   - Mantener `KH11_RECORDING_PILOT_ENABLED=false` (grabaciones deshabilitadas en piloto).
   - No habilitar comercialización pública con Wompi Sandbox ni ejecutar compras reales.
   - Mantener `dp-013`/`dp-014` y el orquestador de Fase 2 fuera de implementación hasta nuevo ADR.


---

## 5. Cierre de Adenda KH-11.10-R1 (R1-11 a R1-14 y matriz V-01 a V-13)

- **Commits bilaterales actualizados en `origin/main`:**
  - `app_reservas`: `3f3feda74bbf6719fc4281ea8a9397f0323f305e` (`3f3feda`, que sucede a `e4164a4`). Árbol limpio.
  - `app_formacion`: commit de cierre de esta Adenda sobre `main` tras `837ac9c`.
- **Resultados verificables finales (Adenda):**
  - `app_reservas`: `npm run build` exitoso (`6.94s`); `tests/kh11*.test.mjs`: **`15/15` aprobadas** (incluye `tests/kh11-r1-adenda-reservas.test.mjs`); suite completa `tests/*.test.mjs`: **`168` aprobadas, `0` fallos, `3` omitidas** (las 3 de `payment-intents-api-postgres.test.mjs` que requieren contenedor PG dedicado).
  - `app_formacion`: `npm run build` exitoso (`7.51s`); `tests/kh11-r1-adenda-events-availability.test.mjs` + `tests/kh11-r1-adenda-playwright.test.mjs`: **`3/3` pruebas aprobadas** (`2` suites, incluyendo reinicio completo del servidor Astro y flujo Playwright en Chromium con 2 identidades + usuario ajeno); suite completa `--test-concurrency=2 tests/*.test.mjs`: **`326/326` aprobadas (`7` suites), `0` fallos, `0` omitidas**.
- **Estado V-01 a V-13:** **13/13 hallazgos verificados y cerrados en código fuente**; única salvedad operativa de despliegue es reconstruir las imágenes productivas previa autorización explícita del responsable y respaldo previo de ambas bases.
- **Dictamen final:** **`GO CONDICIONADO`** a autorización separada para reconstruir y desplegar en producción, preservando `KH11_RECORDING_PILOT_ENABLED=false`, sin ventas públicas con Wompi Sandbox y sin implementar Iwagé Conecta ni orquestador de Fase 2.
