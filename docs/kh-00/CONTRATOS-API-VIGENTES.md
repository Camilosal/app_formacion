# Contratos API Vigentes (v0.2.1 — KH-00R.1)

Esta especificación normativa sustituye las definiciones preliminares de [`05-especificacion-contratos-api.md`](./05-especificacion-contratos-api.md) (conservado como referencia histórica de `KH-00`), incorporando: las **6 colecciones aditivas (`AJ-01`)**, cardinalidad **`N:1` opcional (`AJ-02`)**, `subject_key`, idempotencia dual con `recurso_id` y restricción `UNIQUE`, políticas de versión con snapshot (`AJ-07`), elegibilidad comercial `release_readiness` en backend (`AJ-06`), protección granular de evidencias (`AJ-10`), outbox durable con eventos fuera de orden (`AJ-13`) y retrocompatibilidad completa.

---

## 1. Convenciones Transversales y Seguridad

- **Formato:** `application/json; charset=utf-8` (salvo streams binarios y PDFs).
- **Error estándar:** `{ "ok": false, "error": "<mensaje>", "code": "<opcional>" }`.
- **Identidad en sesión (`formacion_session`):** resuelve `subjectKey`, `reservasUserId`, `reservasClienteId`, `iwagranjaUserId` y `email` actual.
- **Firma servicio-a-servicio (`app_reservas` <-> `app_formacion`):** HMAC-SHA256 canónico (`timestamp.METHOD.pathAndQuery.sha256(rawBody)`) en `x-formacion-timestamp` y `x-formacion-signature` (ventana `±300s`).
- **Regla de permisos en evidencias (`AJ-10`):** `formacion_op_session` **no** otorga acceso indiscriminado; el token/sesión de operador incluye rol y marcas/programas asignados.

---

## 2. Catálogo Público y Elegibilidad (`release_readiness`)

### 2.1 `GET /api/public/recursos` y `GET /api/public/recursos/[slug]`
- Proyecta desde las **6 colecciones** (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `relacion-recurso`) + `programa_aprendizaje` y `edicion-cohorte`.
- **Campos clave por recurso:** `documentId`, `slug`, `titulo`, `tipoRecurso`, `modalidadEntrega`, `madurezTecnica`, `estadoEditorial`, `licenciaTipo`, `procedencia`, `versionVigente`, `relaciones` (`ResourceRelation`), `ofertas` (solo ofertas activas con `adquirible: boolean` y `estadoDisponibilidadVisible: "disponible" | "proximamente" | "en_preparacion" | "temporalmente_no_disponible"` calculado por `release_readiness` en backend).
- **Query params (base `KH-04`; `KH-10` añade `actor` y `ancla`):** `q` (búsqueda de texto sobre título, subtítulo, resumen, nombre de marca, nombre de categoría, etiqueta de tipo, `objetivosAplicacion` y `competenciasTags`), `marca` (slug de `marca-origen`), `categoria` (slug), `tipo` (una de las once claves de `tipo_recurso` en el orden del schema: `curso|programa_ruta|microleccion|guia|protocolo|formato|plano|kit_tecnico|taller|evento|actividad`, que son exactamente las llaves de `RESOURCE_TYPE_LABELS`), `modalidad` (`modalidadEntrega`), `acceso` (`condicionAcceso`), `disponibilidad` (`estadoDisponibilidadVisible`), `momento` (miembro de `momentosNecesidad`), `contexto` (miembro de `contextosUso`), `objetivo` (miembro de `objetivosAplicacion`), `ayuda` (`modalidadAyudaInmediata`), `actor` (una clave de `ACTORES_OBJETIVO`, miembro de `actoresObjetivo`, `KH-10`), `ancla` (una clave de `ANCLAS_SITIO` en forma `marca/pagina`, miembro de `anclasSitio`, `KH-10`). Más `limit`: entero `1..50`; ausente, no numérico, `0` o negativo se lee como "no informado" y devuelve el catálogo completo; no hay offset ni `page` porque la paginación no tiene consumidor. **No existen `nivel` ni `gratis` como filtros**: la elegibilidad de precio se lee en `ofertas[]`.
- **Forma de la respuesta `200` (`KH-10`):** `{ ok, total, totalCatalogo, items, facets }` — `total` = coincidencias tras los filtros (no la longitud de `items` cuando hay `limit`), `totalCatalogo` = tamaño del catálogo sin filtrar, `facets` con las doce llaves `marcas, categorias, tipos, modalidades, accesos, disponibilidades, momentos, contextos, actores, anclas, objetivos, ayudas`, cada una como `{ value, label, count }[]` ordenada por `count` descendente y `label` ascendente en `es`. Un valor de `actor` o `ancla` fuera de catálogo devuelve `200` con `items: []`, no `400`.
- **Nunca** expone rutas físicas bajo `/app/private-files`, ni `origin_dedup_key`, ni `preventa` activa en V1.

### 2.2 Retrocompatibilidad obligatoria
- `GET /api/public/programas` y `GET /api/public/programas/[slug]` se mantienen intactos para `app_iwage` (`src/lib/formacion-hub.ts`) y consumidores actuales.

---

## 3. Adquisición, Comercio, `release_readiness` e Idempotencia Dual

### 3.1 `POST /api/recursos/adquirir-gratis` *(y alias `/api/aula/inscribir-gratis`)*
- **Validación backend (`release_readiness`):** rechaza con `409 Conflict` (`code: "resource_not_ready"`) si la oferta gratuita o sus activos obligatorios no cumplen `release_readiness`.
- **Identidad no autenticada:** asegura cliente en `app_reservas` (`/api/clientes/asegurar-formacion`) y emite `AccessGrant` vinculado a `subject_key`. Si la política exige verificación de titularidad antes de descargar activos privados, retorna instrucciones de Magic Link / Mi Cuenta (`hasActiveSession: false`).

### 3.2 `POST /api/checkout/iniciar` *(y `GET /api/checkout/disponibilidad`)*
- Acepta `{ "recursoSlug", "offerCode", ... }` o `{ "programaSlug", "edicionCodigo", "disponibilidadId", ... }`.
- **Validación backend (`release_readiness`):** evalúa en servidor disponibilidad de versión/activos/edición/cupos antes de crear orden o reserva en `app_reservas` (`409` si no elegible; nunca confiar en ocultar el botón en frontend).
- Rechaza cualquier oferta con `disponibilidad_comercial = "preventa"` en V1 (`409`, `code: "presale_disabled_v1"`).

### 3.3 `POST /api/integrations/reservas/access-grant` *(y alias `/api/integrations/reservas/enrollment`)*
- **Auth:** HMAC-SHA256 canónico (`FORMACION_RESERVAS_HMAC_SECRET`).
- **Payload soporta ofertas simples o multi-recurso (paquetes):**
```json
{
  "eventId": "res_evt_...",
  "eventType": "grant.activated",
  "occurredAt": "2026-11-27T15:30:00Z",
  "origenActivacion": "pago_reservas",
  "reference": "ORD-2026-00012",
  "offerCode": "OF-ep-guia-acabados-barnizado-1",
  "recursos": [
    { "recursoSlug": "ep-guia-acabados-barnizado" }
  ],
  "cliente": {
    "email": "usuario@ejemplo.com",
    "nombre": "Ana Pérez",
    "reservasUserId": "42",
    "reservasClienteId": "cli_doc_...",
    "iwagranjaUserId": null
  }
}
```
- **Reglas transaccionales obligatorias (`AJ-02`, `AJ-07`, `AJ-13`):**
  1. **Resolución de identidad:** buscar en `estudiantes` por `reservas_user_id` -> `reservas_cliente_id` -> `iwagranja_user_id` -> `email`. Si el `email` existe pero los IDs externos entran en conflicto, **no fusionar**: registrar en `eventos_inbox` con `estado = "revision"` y retornar `{ ok: true, reviewRequired: true }`.
  2. **Idempotencia dual en BD:** verificar `eventos_inbox.event_id` (`UNIQUE`) y crear cada concesión con `origin_dedup_key = sha256(origenActivacion | reference | offerCode | subjectKey | recursoId)` protegido por restricción **`UNIQUE` en PostgreSQL**.
  3. **Cardinalidad `N:1` opcional (`concesion-acceso -> matricula`):** si el recurso tiene `programa_aprendizaje`, buscar/crear `matricula` por `(subjectKey, programa)` (o `(subjectKey, programa, edicion)` en cohortes) y vincular la nueva concesión en relación `N:1` sin duplicar la matrícula ni resetear progreso.
  4. **Snapshot inmutable:** congelar al crear la concesión `oferta_codigo`, `version_inicial`, `version_scope`, `version_scope_base`, `licencia_snapshot`, `otorgado_at`, `expira_at`, `condiciones_comerciales_json`, `origen_activacion`.
  5. **Eventos fuera de orden (`AJ-13`):** si llega `grant.activated` / `enrollment.paid` con `occurredAt` anterior o para una `origin_dedup_key` ya marcada `revocado` por reembolso/cancelación, **no reactivar automáticamente** (registrar `ignorado_fuera_de_orden` en `eventos_inbox`).
  6. **Revocación parcial:** `grant.revoked` / `enrollment.refunded` revoca únicamente los `AccessGrant` de esa `reference` / `origin_dedup_key`; la `matricula` asociada conserva progreso, certificados y evidencias, y mantiene acceso activo si existe otra concesión válida respaldándola.

---

## 4. Biblioteca Personal, Descarga Segura de Activos y Evidencias Estudiantiles

### 4.1 `GET /api/integrations/reservas/mi-biblioteca?email=...` *(y `mis-cursos` retrocompatible)* y `GET /api/mi-biblioteca`
- Consolida todas las concesiones por `subject_key` agrupando en la UI un único ítem por `KnowledgeResource` con sus múltiples orígenes trazables, versiones accesibles según `version_scope`, snapshot de licencia, progreso y certificados.

### 4.2 `GET /api/assets/[assetKey]/download`
- Verifica en backend (y nunca expone ruta física):
  1. Si `visibilidad` es `publico` o `preview`: permite descarga.
  2. Si es `solo_grant`: exige `formacion_session` (`401`) y al menos un `AccessGrant` `activo` dentro de vigencia cuyo `(version_inicial, version_scope, version_scope_base)` autorice mediante **comparación semver** la `ResourceVersion` del activo (`403` si denegado). Si la versión está `archivada`, el comprador histórico autorizado conserva acceso salvo revocación por seguridad/causa legal.
  3. Autorización legacy por `matricula` solo aplica a recursos aún no migrados y **nunca** elude una concesión `revocado` o `suspendido`.
- Responde stream desde `/app/private-files/recursos/` con `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag: "<sha256>"`.

### 4.3 `GET /api/evidencias/[entregaId]/archivo` *(Nuevo `KH-01.3`, `AJ-10`)*
- Sirve archivos subidos en `POST /api/aula/entregas` desde `/app/private-files/evidencias/<subjectKey>/<entregaId>/`.
- **Autorización estricta:**
  - `401` si no hay sesión.
  - Si es estudiante (`formacion_session`): `200` únicamente si `entrega.matricula.estudiante.subject_key === session.subjectKey` (`403` en otro caso).
  - Si es operador (`formacion_op_session`): `200` únicamente si su **rol + marca/programa asignado + responsabilidad de revisión** cubren la entrega (`403` en caso contrario).

---

## 5. Outbox Durable en `app_reservas` y Publicación Mínima (`KH-03.4` / `KH-03.5`)

- **`app_reservas` -> `pago-evento`:** reutiliza tabla `pago_eventos`, lock Redis (`acquirePaymentRetryLock`) y worker de reintento (`reintentar-resultados.ts`) para entregas hacia `/api/integrations/reservas/access-grant`, con visibilidad operativa de pendientes/errores persistentes y reenvío manual auditado.
- **`POST /api/operacion/recursos/activos/upload` (`KH-03.4`):** requiere `formacion_op_session` con alcance de marca, escribe en `/app/private-files/recursos/<slug>/<semver>/`, calcula `sha256` y `tamano_bytes`, crea `activo-conocimiento` y evalúa `release_readiness` sin sobrescribir versiones publicadas previas.
