# Acta de Aceptación Integral, Seguridad, Piloto y Gate G4 — KH-11.10

**Fecha de ejecución:** 2026-12-06  
**Estado de Gate G4:** **NO-GO para ventas en vivo y despliegue a producción** (implementación KH-11.1–KH-11.10 completada y verificada en desarrollo/staging aislado; condicionada a cierre de prerrequisitos externos detallados en la sección 5).

---

## 1. Metadatos de entorno y trazabilidad (`KH-11.10.01`)

| Parámetro | Valor observado |
|---|---|
| Repositorio Formación (`app_formacion`) | Rama `main`, commit base `56c3a922f4cf9e1de63539144f9ae8f8a0a241ff` + cambios locales de trabajo KH-11.1–KH-11.10 sin commit |
| Repositorio Reservas (`app_reservas`) | Rama `main`, commit base `d8d3b6071ca1f4a94ff59fcd605e81a4dae13f7b` + cambios locales de trabajo KH-11.2, 11.3, 11.5, 11.9 sin commit |
| Staging aislado KH-11 | Proyecto Docker `kh11_staging`, `network_mode: none`, puertos locales loopback `127.0.0.1:4338` (Formación) y `127.0.0.1:4339` (Reservas), bases PostgreSQL y Redis temporales en memoria |
| Banderas de liberación | `KH11_CHECKOUT_ENABLED=false`, `KH11_BOOKING_ENABLED=false`, `WOMPI_ONLINE_ENABLED=false`, despacho outbox `identityVersion='v2'` bloqueado |
| Regresión `app_formacion` (`tests/*.test.mjs`) | **250 pruebas ejecutadas: 250 PASS, 0 FAIL, 0 SKIPPED** |
| Regresión `app_reservas` (suites de dominio, KH-06, KH-09, Wompi, outbox v2, biblioteca y KH-11) | **64 pruebas ejecutadas: 64 PASS, 0 FAIL, 0 SKIPPED** |
| Script integral en staging (`verify-kh11-acceptance.mjs`) | **6 de 6 verificaciones PASS, 0 FAIL** |

---

## 2. Matriz de aceptación de 23 IDs (`KH-11.10.02`)

La clasificación distingue entre comportamiento verificado completamente con código + DB/staging (`PASS`) y escenarios que requieren infraestructura externa o aprobación comercial/jurídica (`PASS_PARCIAL_STAGING` / `BLOCKED_PRERREQUISITO_EXTERNO`), sin afirmar pruebas no ejecutadas.

| ID | Criterio | Estado observado | Evidencia / brecha externa |
|---|---|---|---|
| COM-01 | Ofertas con SKU, precio y componentes independientes sin colisión | `PASS` | `tests/kh11-2-commerce-outbox.test.mjs`, `tests/kh11-2-commerce-snapshots.test.mjs` (`buildImmutableOfferSku`, `detectOfferSyncCollisions`) |
| COM-02 | Cambio de precio no altera snapshot válidamente firmado | `PASS` | `tests/kh11-2-commerce-snapshots.test.mjs`, `tests/kh11-10-acceptance-security.test.mjs` (`verifyAcquisitionSnapshot` revalida totales congelados) |
| COM-03 | Dos líneas del mismo recurso no colisionan en outbox/activación | `PASS` | `tests/kh11-2-commerce-outbox.test.mjs`, `tests/formacion-outbox-identity-v2.test.mjs` (`computeOriginDedupKey` con `lineaId`/`componenteId`) |
| COM-04 | Totales, descuentos, centavos y atribución reconcilian exactamente | `PASS` | `tests/kh11-2-commerce-snapshots.test.mjs`, `tests/kh11-9-settlement-refunds.test.mjs` (`FINANCE_RECON_ENDPOINT` en staging: `9500000` exacto) |
| COM-05 | Compra autónoma, incluida, posterior y solo activación autorizada | `PASS_PARCIAL_STAGING` | UI/dominio verificados en `kh11-6-catalog-ficha-ui.test.mjs`; webhook real con pasarela sandbox externa pendiente de habilitar `WOMPI_ONLINE_ENABLED` |
| DER-01 | Duplicados, reintentos y replay no conceden unidades extra | `PASS` | `verify-kh11-acceptance.mjs` (`DERECHOS_PG_CONCURRENCY`: reintento `otorgar` sobre PostgreSQL real mantiene `unidades_otorgadas: 1`) |
| DER-02 | Dos retenciones simultáneas sobre última unidad no generan saldo negativo | `PASS` | `verify-kh11-acceptance.mjs` (`DERECHOS_PG_CONCURRENCY`: carrera `Promise.all` → `[200, 409]`, saldo final `disponibles: 0, retenidas: 1`) |
| DER-03 | Vigencia, expiración, compras separadas y conciliación | `PASS` | `tests/kh11-4-entitlements-ledger.test.mjs`, `tests/kh11-7-mi-acompanamiento.test.mjs` |
| AGE-01 | Especialista único no se solapa entre marcas; distintos especialistas sí | `PASS` | `verify-kh11-acceptance.mjs` (`RESERVAS_PG_AGENDA_CONCURRENCY`: `[200, 409]` mismo prestador, `200` distinto prestador) y `tests/kh11-3-provider-capacity.test.mjs` |
| AGE-02 | Agendar prepagado no genera segundo cobro ni derecho gratuito | `PASS` | `verify-kh11-acceptance.mjs`: reserva creada con `cobertura: 'derecho_preadquirido'` e `importe_cobrar_minor: 0` |
| AGE-03 | Timeout conserva retención; solo libera con `closed_absent` durable | `PASS` | `tests/kh11-10-acceptance-security.test.mjs` + `verify-kh11-acceptance.mjs` (`tombstoneLate: 409` tras `cerrarSiAusente: true`) |
| AGE-04 | Reprogramación atómica conserva una unidad sin duplicar reserva | `PASS` | `verify-kh11-acceptance.mjs` (`reprogramar` → `estado: 'reprogramada'`), `tests/kh11-5-booking-saga.test.mjs` |
| AGE-05 | Cancelación, inasistencia y prestación aplican política; liberación segura | `PASS_PARCIAL_STAGING` | Transiciones probadas en `kh11-5` / `kh11-9`; aprobación humana final de políticas comerciales/jurídicas (`DP-009`) pendiente |
| REV-01 | Cancelar/consumir encuentro no revoca licencia independiente de contenido | `PASS` | `tests/kh11-7-mi-acompanamiento.test.mjs`, `tests/kh11-10-acceptance-security.test.mjs` (`concesionIndependiente.preservada: true`) |
| REV-02 | Devolución parcial respeta capacidad real de pasarela y preserva historia | `PASS` | `tests/kh11-9-settlement-refunds.test.mjs` + staging `FINANCE_RECON_ENDPOINT` (`422 wompi_partial_void_unsupported` sin procedimiento aprobado) |
| LIQ-01 | Sesiones pendientes no se liquidan ni duplican ingreso | `PASS` | `tests/kh11-9-settlement-refunds.test.mjs` (`LIQ-01`: excluye `confirmada`/`reprogramada` y compra diferida; deduplica por `settlement_item_id`) |
| LIQ-02 | Autor, aliado y prestador reciben atribución reconciliada | `PASS_PARCIAL_STAGING` | Cálculo en centavos y aislamiento de expediente verificados (`200` en staging); porcentajes definitivos por servicio (`DP-006`) pendientes de firma |
| SEG-01 | IDOR, aislamiento multimarca y restricción por asignación | `PASS` | `tests/kh11-8-studio-expediente.test.mjs`, `tests/kh11-10-acceptance-security.test.mjs` y staging (`401` sin sesión, `403 audit_reason_required`) |
| SEG-02 | Firmas HMAC, bloqueo RAG privado, rutas `/uploads/` y flags cerradas | `PASS` | `tests/kh11-10-acceptance-security.test.mjs` + staging `FLAGS_DEFAULT_OFF` (`409 kh11_checkout_disabled` y `kh11_booking_disabled`) |
| PED-01 | Expediente separado en 3 canales; asistencia no emite competencia | `PASS` | `verify-kh11-acceptance.mjs` (`EXPEDIENTE_SECURITY_AND_CLOSURE`: `422 competency_cannot_be_emitted_by_attendance`, `cerrada` con `competencia_emitida: false`) |
| RES-01 | Eventos fuera de orden, fallos y recuperación auditable | `PASS_PARCIAL_STAGING` | Monotonía y saga verificadas en pruebas unitarias; entrega continua del receptor outbox `v2` bloqueada hasta integrar receptor durable en producción |
| REG-01 | Cursos, talleres, reservas, pagos, Wompi y licencias actuales intactos | `PASS` | **250/250** tests en `app_formacion` y **64/64** tests de regresión en `app_reservas` aprobados |
| REG-02 | Rollback y feature flags detienen ventas conservando obligaciones previas | `PASS` | Verificado en staging (`FLAGS_DEFAULT_OFF`: `409` en checkout/booking con lectura intacta de derechos, concesiones y expedientes) |

---

## 3. Ensayo de migración aditiva y rollback por banderas (`KH-11.10.03`)

1. **Compatibilidad aditiva verificada:** Todas las nuevas colecciones (`habilitaciones_especialistas`, `derechos_acompanamiento`, `movimientos_derechos`, `reservas_acompanamiento`, `expedientes_acompanamiento`) y campos (`tipo_recurso: 'acompanamiento'`, `acompanamiento_json`, `prestador_operativo_id`) coexisten sin alterar registros legacy ni índices previos; probado mediante destrucción y reconstrucción completa de `kh11_staging` (`staging.sh down && staging.sh up`) sin errores en Astro ni en Strapi v5 TypeScript.
2. **Rollback operativo sin pérdida de obligaciones:** Apagar `KH11_CHECKOUT_ENABLED=false` y `KH11_BOOKING_ENABLED=false` detiene de inmediato nuevas cotizaciones/reservas (`409 kh11_checkout_disabled` y `409 kh11_booking_disabled`) conservando intactos derechos adquiridos (`Mi Acompañamiento`), concesiones de contenido (`/mi-aprendizaje`), expedientes cerrados/en curso y partidas económicas elegibles para conciliación posterior.
3. **Condición previa a migración real:** Antes de tocar bases existentes fuera del staging temporal, ejecutar respaldo verificado de PostgreSQL de Formación y Reservas, probar restauración en copia aislada y aplicar migraciones de esquema en ventana controlada.

---

## 4. Plan de piloto controlado (`KH-11.10.04`)

Cualquier piloto futuro autorizado requerirá explícitamente:
- **Alcance acotado:** máximo 1–2 recursos `acompanamiento` con ficha completa validada por curaduría (`revisor_tecnico` + `revisor_editorial`), oferta controlada y especialistas con `habilitacion_especialista` en estado `activa`.
- **Soporte y contingencia:** procedimiento operativo aprobado para cancelación tardía, sustitución de especialista y devolución parcial manual conciliada cuando aplique sobre pagos Wompi.
- **Métricas de seguimiento (Plan Maestro sec. 7.1 y 9.1):** tasa de realización, tiempo hasta primer slot, acciones aplicadas/seguimiento voluntario a 30/60/90 días, retenciones ambiguas, eventos outbox en revisión y conciliación diaria de obligaciones pendientes.

---

## 5. Decisión de Gate G4 (`KH-11.10.05`)

- **Veredicto técnico:** **LISTO EN DESARROLLO / STAGING AISLADO** (250/250 pruebas en Formación, 64/64 regresiones en Reservas, 6/6 verificaciones en vivo con PostgreSQL real y compilación completa de ambos proyectos).
- **Veredicto comercial y de despliegue (`Gate G4`):** **NO-GO para ventas en vivo ni despliegue automático a producción**. Para emitir un GO independiente posterior se requiere cerrar explícitamente:
  1. Aprobación nominal de políticas económicas, devoluciones y SLA (`DP-006`–`DP-011`).
  2. Integración y prueba end-to-end del receptor durable outbox `v2` con transacciones de prueba en **Wompi Sandbox** real.
  3. Ensayo formal de backup y restauración sobre copia real de base de datos previo a producción.
  4. Autorización expresa y separada del responsable para habilitar gradualmente banderas en entorno productivo.
