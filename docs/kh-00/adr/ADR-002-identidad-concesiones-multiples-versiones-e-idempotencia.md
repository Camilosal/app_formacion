# ADR-002 (Revisado KH-00R.1): Identidad Estable, Cardinalidad N:1 AccessGrant-Matrícula, Alcance por Versión e Idempotencia Dual

- **Estado:** Aprobado (alcance exclusivo: staging — 2026-11-28)
- **Fecha:** 2026-11-27
- **Reemplaza/Amplía:** [`./v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md`](./v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)

## Contexto

La revisión `KH-00R.1` identificó ambigüedad en la cardinalidad entre `AccessGrant` y `matricula` (`1:1` o `N:1`), la necesidad de incluir `recurso_id` dentro de `origin_dedup_key` para ofertas compuestas/paquetes, reglas detalladas de identidad ante cambios o conflictos de correo, y precisión semántica de las cuatro políticas de acceso por versión (`AJ-02`, `AJ-07`). Asimismo, se mantiene el adelanto a **`KH-03` (P0)** del outbox durable `pago_eventos`.

## Decisión Propuesta

1. **Identidad delegada con `subject_key` inmutable (`AJ-02`):**
   - `app_reservas` sigue siendo la única fuente de verdad de autenticación por contraseña y perfil base.
   - `estudiante` en `formacion_strapi` adopta **`subject_key`** (identificador interno estable `SUB-<nanoid>`) más llaves externas: `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email` normalizado. El correo **no** es la única llave de identidad ni prueba suficiente de titularidad.
   - **Reglas de resolución y conflicto de identidad:**
     - *Cambio de correo:* actualización sincronizada desde Reservas por `reservas_user_id` / `reservas_cliente_id` preservando intacto el `subject_key` y todas sus concesiones y matrículas.
     - *Vinculación desde Reservas / IwaGranja:* prioridad de búsqueda por identificador externo (`reservas_user_id` -> `reservas_cliente_id` -> `iwagranja_user_id`) antes de usar `email`.
     - *Identidades duplicadas / conflictos entre IDs externos:* si un evento trae un `email` existente pero un `reservas_user_id` o `iwagranja_user_id` distinto al registrado, **no fusionar automáticamente**; marcar en `eventos_inbox` como `revision` y escalar a soporte/operación.
     - *Adquisiciones gratuitas de usuarios no autenticados:* crean/aseguran cliente en Reservas (`asegurar-formacion`) y emiten `AccessGrant` en `pendiente` o `activo` sujeto a verificación por Magic Link/Mi Cuenta antes de exponer activos privados si la política exige registro verificado.

2. **Cardinalidad estricta `N:1` opcional desde `AccessGrant` hacia `matricula` (`AJ-02`):**
   - Se adopta **exclusivamente** relación **`N:1` opcional (`concesion-acceso -> matricula`)**. Queda descartada cualquier restricción `1:1`.
   - **Diez reglas de dominio:**
     1. Una persona puede tener múltiples concesiones independientes sobre un mismo recurso.
     2. Cada concesión representa un origen de acceso independiente.
     3. Una concesión puede existir sin matrícula (ej. planos, formatos, guías).
     4. Una matrícula puede estar respaldada por múltiples concesiones.
     5. Una matrícula **no** debe eliminarse ni perder su progreso por la revocación de una concesión.
     6. El acceso académico efectivo permanece habilitado mientras exista **al menos una** concesión válida que lo autorice.
     7. Cuando no exista ninguna concesión válida, se restringe el acceso al contenido protegido conservando el historial académico.
     8. Una nueva adquisición posterior reactiva el acceso sin duplicar innecesariamente el progreso.
     9. Contexto de matrícula en cohortes: una matrícula se identifica unívocamente por `(estudiante/subject_key, programa, edicion)` cuando el programa tiene edición/cohorte, o `(estudiante/subject_key, programa)` cuando es asíncrono sin edición.
     10. Preservar certificados y evidencias históricas; la pérdida de acceso por expiración/revocación comercial no invalida automáticamente una competencia ya demostrada (salvo fraude/revocación disciplinaria explícita).

3. **Políticas de acceso por versión y congelamiento de condiciones (`AJ-07`):**
   - **`fixed_version`:** acceso exclusivamente a la versión adquirida (`version_inicial`).
   - **`minor_updates`:** acceso a la versión adquirida y versiones **posteriores** de la **misma versión mayor** usando comparación **semver** (ej. adquirir `1.2.0` incluye `1.2.0`, `1.2.1`, `1.3.0`; **no** incluye `1.0.0`, `1.1.0` anteriores por defecto ni `2.0.0`).
   - **`all_versions`:** acceso a todas las versiones publicadas autorizadas mientras la concesión esté vigente.
   - **`time_boxed`:** acceso durante ventana temporal explícita (`otorgado_at`..`expira_at`), separando vigencia temporal del alcance de versiones congelado en la adquisición (`version_scope_base`: `fixed_version | minor_updates | all_versions`). Si el campo heredado `version_scope` recibe `time_boxed`, debe acompañarse obligatoriamente de `expira_at` y `version_scope_base` (default `minor_updates`).
   - **Snapshot inmutable:** cada `concesion-acceso` congela al emitirse: `oferta_codigo`, `version_inicial`, `version_scope`, `licencia_snapshot`, `otorgado_at`, `expira_at`, `condiciones_comerciales_json` y `origen_activacion`. Las versiones publicadas **nunca** se sobrescriben silenciosamente; las versiones archivadas conservan acceso para compradores históricos salvo retiro justificado por seguridad/causa legal.

4. **Idempotencia dual con unicidad en PostgreSQL (`AJ-02`):**
   - `eventos_inbox.event_id` (`UNIQUE`): idempotencia de transporte por webhook.
   - `concesiones_acceso.origin_dedup_key` (`UNIQUE` efectiva en PostgreSQL, no solo en código):
     `origin_dedup_key = sha256(origen_activacion + "|" + referencia_externa + "|" + codigo_oferta + "|" + subject_key + "|" + recurso_id)`
   - **Eventos fuera de orden (`AJ-13`):** la máquina de estados impide que un evento tardío `enrollment.paid` / `grant.activated` con menor marca temporal o igual referencia reactive una concesión previamente marcada `revocado` por `refunded`/`cancelled`.

5. **Outbox durable P0 adelantado a `KH-03`:**
   - Reutiliza `pago-evento` + `reintentar-resultados.ts` + `payment-retry-lock.ts` de `app_reservas` en **`KH-03.5`**.
   - Ninguna venta nueva puede habilitarse sin `release_readiness` (`AJ-06`) y outbox durable validado.

6. **Pruebas obligatorias (`AJ-02` + `AJ-07`):**
   - Compra individual + suscripción al mismo curso; compra individual + paquete; revocación de una sola concesión; expiración de suscripción; recuperación de acceso tras nueva compra; conservación del progreso; evento duplicado; eventos distintos para misma transacción; oferta multi-recurso; cambio de correo sin pérdida de derechos; concurrencia de eventos equivalentes; y los 9 casos de versiones (`1.2.0` vs `1.0.0`, `1.1.0`, `1.2.1`, `1.3.0`, `2.0.0`, archivada, cambio posterior de licencia, expirada, revocada y múltiples concesiones con distinto alcance).

## Consecuencias

- Elimina toda ambigüedad de esquema entre `concesion-acceso` y `matricula`.
- Bloquea duplicación lógica en paquetes y regresiones de estado ante webhooks tardíos.
