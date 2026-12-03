# Evidencias de Verificación — GATE KH-06 (Staging)

**Fecha de verificación:** 2026-12-01  
**Entorno validado:** `formacion_staging` (`http://127.0.0.1:4338`, Strapi `http://127.0.0.1:1351`, Sink `http://127.0.0.1:8029`, PostgreSQL `formacion_staging_db` y Redis `formacion_staging_redis`) + pruebas unitarias en `app_reservas`  
**Runtime verificado:** Node.js `v26.13.1` (`node:26-alpine`) en contenedores de `app_formacion`; host Node `v22.23.4` en pruebas de `app_reservas`  
**Respaldo previo en staging:** `/tmp/kh06-pre-staging.dump` (`597K`)  
**Estado:** **APROBADO EN STAGING (`GATE-KH-06` cubierto al 100%; pendiente `KH-07` para Gate V2)**

---

## 1. Resumen Ejecutivo

La épica **KH-06** habilitó en `formacion_staging` el flujo completo de **`EventEdition` directa sin curso obligatorio** (eventos, talleres y actividades sobre `recurso-conocimiento`), **agenda personal consolidada con exportación `.ics`**, **pase y check-in QR directo sobre `AccessGrant` sin `matricula`** y **disponibilidad compartida por ventana de fechas con `app_reservas`**:

- **`62/62` pruebas unitarias PASS** en `app_formacion` (`node:26-alpine`, `tests/*.test.mjs`, `14507.14 ms`), incluyendo `4/4` en `tests/kh06-events-agenda-checkin.test.mjs` y validación aditiva de esquemas en `tests/kh-schemas-strapi.test.mjs`.
- **`8/8` pruebas unitarias PASS** en la corrida dirigida de `app_reservas` (`tests/kh06-shared-availability.test.mjs`, `tests/formacion-outbox-kh03.test.mjs`, `tests/disponibilidad-cache.test.mjs`; nota explícita: `tests/formacion-outbox.test.mjs` quedó excluida en ejecución sobre host por error de permisos `EACCES` en `app_reservas/node_modules/.vite/deps/_metadata.json`).
- **`4/4` verificaciones E2E PASS** en `scripts/verify-kh06-staging.mjs` contra `formacion_staging` vivo, con `4` capturas Chromium reales sin errores JS ni HTTP `>= 500`.
- **`5/5` verificaciones regresivas `KH-01` PASS** en `scripts/verify-kh01-staging.mjs`.
- **Producción intacta:** `formacion_web` (`127.0.0.1:4328/api/health` -> `200 OK`) y base `formacion` en `sostenibilidad_db` sin alteraciones (`prod_recursos=43`, `prod_ofertas_pausadas=43`, `prod_estudiantes=0`, `prod_concesiones=0`, `prod_certificados=0`).

---

## 2. Alcance Implementado (Solo Staging / Código Fuente)

### 2.1 Esquemas Strapi v5 y Controlador Transaccional (`AJ-01` / `AJ-02`)
- `strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json`: ampliación aditiva con `modalidad`, `requiere_qr`, `agenda_sesiones_json`, `config_disponibilidad_json`, `notas_logistica`, `sincronizado_reservas_at` y relación inversa `concesiones`.
- `strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json`: ampliación aditiva con relación opcional `edicion`, campo único `qr_token`, `asistencia_confirmada_at` y `checkin_metadata_json`.
- `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts`: vincula `edicion` sin exigir `programa`, emite `qr_token` cuando corresponde, registra metadatos de edición/slot y actualiza automáticamente `abierta -> llena` al alcanzar `cupo_maximo`.

### 2.2 Motor de Eventos, Agenda, `.ics` y Catálogo (`app_formacion`)
- `src/lib/kh-domain-core.mjs`: `evaluateReleaseReadiness` exige ediciones abiertas/en curso para `taller`, `evento` y `actividad`.
- `src/lib/kh-events-core.mjs` + `src/lib/kh-events-core.d.mts`: implementadas `classifyEventBookingMode`, `validateAgendaSesiones`, `normalizeConfigDisponibilidad`, `validateAndBuildRecursoEdicionPayload`, `buildReservasAvailabilityConfigFromEdition`, `computeEditionCapacitySnapshot`, `buildIcsCalendarEvent` y `buildPersonalAgendaEntries`.
- `src/lib/kh-catalog-core.mjs`: `edicionesAbiertas` expone `tipoEvento`, `modalidad`, `estado`, `horarioTexto`, `ubicacion`, `instructor`, `requiereQr`, `agendaSesiones` y `notasLogistica`.
- `src/lib/mi-biblioteca-loader.ts`: puebla `edicion` en concesiones vigentes, resuelve `qrToken`/`asistenciaConfirmadaAt` y exporta `agenda` construida con `buildPersonalAgendaEntries`.
- `src/lib/reservas-sync.ts`, `src/lib/free-acquisition-handler.ts`, `src/pages/api/checkout/iniciar.ts`: sincronización bidireccional de franjas con Reservas sandbox/destino y propagación de `edicionCodigo`/`reservaSlot` tanto en flujo gratuito como de checkout.

### 2.3 APIs y Vistas UI (`app_formacion` y `app_reservas`)
- `src/pages/api/operacion/recursos/ediciones.ts`: `GET`/`POST` para crear y sincronizar `EventEdition` directa sin curso.
- `src/pages/api/agenda/[codigo].ics.ts`: descarga `.ics` protegida por sesión y titularidad (`401` anónimo, `403` tercero, `200` titular).
- `src/pages/api/operacion/asistencia/checkin.ts`: `GET` roster completo por `edicionCodigo` y `POST` check-in QR/código compatible con `MAT-`, `CON-` y `QR-` de forma idempotente.
- Páginas actualizadas/creadas: `src/pages/operacion/recursos/[slug].astro`, `src/pages/operacion/asistencia.astro`, `src/pages/p/[slug].astro`, `src/components/recurso/AdaptiveResourceDetail.astro`, `src/pages/mi-aprendizaje/index.astro` y `src/pages/mi-aprendizaje/agenda.astro`.
- `app_reservas`: soporte de ventana `fecha_desde`/`fecha_hasta` en `src/lib/disponibilidad.ts`, `tipoEvento` y `reservaSlot` opcional en `src/lib/formacion-outbox-core.mjs`, actualización de `src/lib/formacion-enrollment-outbox.ts` y vista `src/pages/mi-cuenta/aprendizaje.astro`.
- Ajuste auxiliar de laboratorio en `scripts/staging-sink.mjs`: generación de `clienteId` mediante hash SHA-256 del correo para evitar colisiones de identidad entre usuarios simulados en E2E.

---

## 3. Detalle de Pruebas Ejecutadas

### 3.1 Suite Unitaria `app_formacion` (Contenedor `node:26-alpine`)
Comando:
```bash
cd /home/ubuntu/negocio/data/app_formacion && docker build -q --target build -t formacion_kh06_verify . && docker run --rm -v /home/ubuntu/negocio/data/app_formacion/strapi:/app/strapi:ro formacion_kh06_verify node --test tests/*.test.mjs
```
Resultado observado tras el último cambio:
- `tests 62 | pass 62 | fail 0 | cancelled 0 | skipped 0 | duration_ms 14507.14`
- Incluye `4/4` en `tests/kh06-events-agenda-checkin.test.mjs` (`classifyEventBookingMode`, `validateAgendaSesiones`, `validateAndBuildRecursoEdicionPayload`, `buildReservasAvailabilityConfigFromEdition`, `computeEditionCapacitySnapshot`, `buildIcsCalendarEvent`, `buildPersonalAgendaEntries` y readiness de actividad).

### 3.2 Suite Dirigida `app_reservas` (`Node v22.23.4`)
Comando:
```bash
cd /home/ubuntu/negocio/data/app_reservas && timeout 45s node --test-force-exit --test tests/kh06-shared-availability.test.mjs tests/formacion-outbox-kh03.test.mjs tests/disponibilidad-cache.test.mjs
```
Resultado observado:
- `tests 8 | pass 8 | fail 0 | cancelled 0 | skipped 0 | duration_ms 16790.07`
- Cubre `generateSlotsForDate` con ventana `fecha_desde`/`fecha_hasta`, `extractFormacionTarget` y `buildOutboxEventForFormacion` sin programa, invalidación de caché de disponibilidad y recuperación outbox HMAC-SHA256.
- Alcance explícito: `tests/formacion-outbox.test.mjs` no se incluyó en esta corrida en host debido a error `EACCES` preexistente sobre `app_reservas/node_modules/.vite/deps/_metadata.json`.

### 3.3 Verificación Integral E2E KH-06 (`scripts/verify-kh06-staging.mjs`)
Resultado observado (`4/4 PASS`):
1. **`[PASS] KH06-STANDALONE-EDITION-1`:** `EventEdition EVT-KH06-MX527FNA` sin programa creada sobre recurso `kh06-jornada-campo-mx527fna`, sincronizada en sink (`evt-kh06-jornada-campo-mx527fna`) con `1` franja viva.
2. **`[PASS] KH06-FREE-QUOTA-AND-QR-2`:** cupo máximo=`2` respetado (`CON-2026-D8858AE4` + segundo asistente registrados; tercer intento rechazado con HTTP `409`), pase `QR-1d337fd0166198364ebf4fa4` emitido sin `matricula` y descarga `.ics` verificada (`200` titular, `401` anónimo, `403` otro estudiante).
3. **`[PASS] KH06-CHECKIN-QR-3`:** consulta de roster de edición (`2` inscritos) y check-in QR directo idempotente sobre `CON-2026-D8858AE4`.
4. **`[PASS] KH06-UI-4`:** `4` capturas Playwright Chromium en `/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh06-ui/`, vista móvil sin overflow horizontal y `0` errores de consola JS o respuestas HTTP `>= 500`:
   - `01-ficha-evento-sin-curso.png`
   - `02-studio-event-edition.png`
   - `03-mi-agenda-qr-ics.png`
   - `04-operacion-asistencia-roster.png`

### 3.4 Regresión KH-01 (`scripts/verify-kh01-staging.mjs`)
Resultado observado: **`ALL_E2E_CHECKS_PASSED: 5/5`** (`KH-01.4-health`, `KH-01.4-smtp`, `KH-01.1+KH-01.2`, `KH-01.3`, `KH-01.5`).

---

## 4. Verificación de Producción y Almacenamiento

- **Producción (`formacion_web` / `sostenibilidad_db`):**
  - `GET http://127.0.0.1:4328/api/health` -> `200 OK` (`{"ok":true,"service":"app_formacion","strapi":true,"redis":true}`).
  - Conteo PostgreSQL `formacion`: `prod_recursos=43`, `prod_ofertas_pausadas=43`, `prod_estudiantes=0`, `prod_concesiones=0`, `prod_certificados=0`.
- **Disco `/dev/sda1`:** `194G` tamaño total, `181G` usados (`94%`), `14G` disponibles.
