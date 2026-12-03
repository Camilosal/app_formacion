# 05. Especificación de Contratos API (Iwagé Conocimiento)

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

---

## 1. Convenciones Transversales

- **Formato:** `application/json; charset=utf-8` (excepto descargas binarias y PDFs).
- **Respuestas estándar de error:** `{ "ok": false, "error": "<mensaje legible>", "code": "<opcional>" }`.
- **Autenticación por consumidor:**
  1. **Público CORS:** orígenes permitidos `*.iwage.co`, `espaciosplus.com`, `camilosaldarriaga.com`, `localhost`.
  2. **Usuario autenticado BFF:** cookie `HttpOnly` `formacion_session` validada contra Redis `frm:session:<token>`.
  3. **Operador Studio:** cookie `HttpOnly` `formacion_op_session` validada contra Redis `frm:admin_session:<token>`.
  4. **Servicio a Servicio (`app_reservas` <-> `app_formacion`):** firma HMAC-SHA256 canónica (`timestamp.METHOD.pathAndQuery.sha256(rawBody)`) en headers `x-formacion-timestamp` y `x-formacion-signature`, con ventana máxima de `±300s` (`src/lib/hmac.mjs`) y secreto `FORMACION_RESERVAS_HMAC_SECRET`.
  5. **Idempotencia:** todo evento mutador de acceso exige `eventId` único persistido en `eventos_inbox`.

---

## 2. Catálogo y Descubrimiento Público

### 2.1 `GET /api/public/recursos` *(Nuevo)*
- **Query params:** `tipo` (`guia|plano|formato|protocolo|kit_tecnico|curso|programa_ruta|taller|evento|actividad`), `categoria`, `marca`, `nivel`, `gratis` (`true|false`), `q` (búsqueda texto), `limit` (default `50`, máx `100`), `page`.
- **Respuesta `200`:**
```json
{
  "ok": true,
  "items": [
    {
      "documentId": "doc_...",
      "slug": "ep-guia-acabados-barnizado",
      "titulo": "Guía de acabados en barnizado",
      "resumen": "...",
      "tipoRecurso": "guia",
      "nivel": "todos",
      "portadaUrl": "/images/cursos/card-mobiliario.webp",
      "marca": { "slug": "espacios_plus", "nombre": "Espacios Plus" },
      "categoria": { "slug": "arquitectura-mobiliario-espacios", "nombreCorto": "Arquitectura y Mobiliario" },
      "versionVigente": { "versionSemver": "1.0.0", "publicadoAt": "2026-11-27T00:00:00Z" },
      "ofertas": [
        {
          "codigoOferta": "OF-ep-guia-acabados-barnizado-1",
          "modeloAcceso": "pago_unico",
          "precioCop": 25000,
          "moneda": "COP",
          "reservasRecursoSlug": "frm-ep-guia-acabados-barnizado"
        }
      ],
      "tieneAula": false,
      "urlCanonica": "https://formacion.iwage.co/p/ep-guia-acabados-barnizado"
    }
  ],
  "pagination": { "page": 1, "pageSize": 50, "total": 43 }
}
```

### 2.2 `GET /api/public/recursos/[slug]` *(Nuevo)*
- Retorna el detalle completo del `KnowledgeResource`, su `versionVigente`, lista pública de metadatos de `activos` (sin rutas privadas; solo `assetKey`, `titulo`, `formato`, `tamanoBytes`, `visibilidad`), `ofertas` activas, `ediciones` abiertas y `estructuraCurricular` resumida si `programa_aprendizaje` existe.

### 2.3 Compatibilidad `GET /api/public/programas` y `GET /api/public/programas/[slug]` *(Existentes)*
- **Obligación:** Se mantienen operativos sin cambios destructivos de contrato para `app_iwage` (`src/lib/formacion-hub.ts`) y consumidores externos. Internamente pueden proyectar desde `KnowledgeResource` + `LearningProgram` durante la transición.

---

## 3. Adquisición, Comercio y Sincronización con `app_reservas`

### 3.1 `POST /api/recursos/adquirir-gratis` *(Nuevo; `/api/aula/inscribir-gratis` mantenido como alias)*
- **Auth:** Cookie `formacion_session` o datos válidos (`nombre`, `email`, `telefono` opcional) para usuarios no logueados.
- **Request:** `{ "recursoSlug": "tierras-protocolo-vap-propietarios", "offerCode": "opcional", "nombre": "...", "email": "..." }`
- **Comportamiento:**
  1. Valida que el recurso tenga una oferta activa gratuita (`modelo_acceso = "gratis"`).
  2. Asegura cliente en `app_reservas` (`POST /api/clientes/asegurar-formacion`) y hace upsert de `estudiante`.
  3. Otorga `AccessGrant` (y `matricula` si el recurso tiene `programa_aprendizaje`) de forma idempotente (`eventId = free_<estId>_<resId>`).
- **Response `200`:** `{ "ok": true, "hasActiveSession": true, "grantCodigo": "ACC-2026-...", "matriculaCodigo": "MAT-2026-...", "recursoSlug": "...", "loginUrl": "...", "registroUrl": "..." }`

### 3.2 `POST /api/checkout/iniciar` *(Evolución retrocompatible)*
- **Request:** Acepta `{ "recursoSlug": "...", "offerCode": "..." }` o legado `{ "programaSlug": "...", "edicionCodigo": "...", "disponibilidadId": "...", "cantidadPersonas": 1, "nombre": "...", "email": "...", "telefono": "..." }`.
- **Comportamiento:** Resuelve `CommercialOffer` -> `reservas_recurso_slug`. Delega en `reservas_app` (`POST /api/reservas` si es `evento_cupo`/`taller_presencial` o `POST /api/ordenes` si es `pago_unico`/`guia_kit`/`curso_asincrono`) enviando `origen_url = https://formacion.iwage.co/p/<slug>`.
- **Response `200`:** `{ "ok": true, "codigo": "ORD-...|RSV-...", "estado": "pendiente_pago", "precioTotal": 25000, "checkoutUrl": "https://checkout.wompi.co/...", "hasPortalAccount": true, "portalUrls": { ... } }`

### 3.3 `POST /api/admin/recursos/sync` en `app_reservas` *(Contrato extendido)*
- En `metadata` del payload enviado por `reservas-sync.ts` se mantienen las llaves legacy (`formacion_programa_id`, `formacion_slug`, `formacion_edicion_id`, `formacion_edicion_codigo`) y se agregan:
  - `knowledge_resource_id`, `knowledge_resource_slug`, `commercial_offer_id`, `commercial_offer_code`, `tipo_recurso`.

---

## 4. Integración Bidireccional Reservas <-> Conocimiento (HMAC)

### 4.1 `POST /api/integrations/reservas/access-grant` *(Nuevo; `/api/integrations/reservas/enrollment` mantenido como alias)*
- **Auth:** HMAC-SHA256 canónico (`FORMACION_RESERVAS_HMAC_SECRET`).
- **Request:**
```json
{
  "eventId": "res_sha256...",
  "eventType": "grant.activated",
  "origenActivacion": "pago_reservas",
  "reference": "ORD-2026-00012",
  "recursoSlug": "ep-guia-acabados-barnizado",
  "offerCode": "OF-ep-guia-acabados-barnizado-1",
  "programaSlug": "ep-guia-acabados-barnizado",
  "edicionCodigo": null,
  "cliente": {
    "email": "usuario@ejemplo.com",
    "nombre": "Ana Pérez",
    "telefono": "3001234567",
    "reservasClienteId": "cli_doc_..."
  }
}
```
- **Eventos aceptados:** `grant.activated` / `enrollment.paid`, `grant.revoked` / `enrollment.cancelled` / `enrollment.refunded`.
- **Comportamiento transaccional:** Verifica `eventos_inbox.event_id`, hace upsert de `estudiante`, crea/actualiza `concesion-acceso` (y `matricula` si `recurso` tiene `programa_aprendizaje`), y si se revoca un curso con `certificado` emitido pasa a `en_revision`.
- **Response `200`:** `{ "ok": true, "duplicate": false, "grantStatus": "active", "grantCodigo": "ACC-2026-...", "enrollmentStatus": "active", "matriculaCodigo": null }`

### 4.2 `GET /api/integrations/reservas/mi-biblioteca?email=<email>` *(Nuevo; `mis-cursos` enriquecido)*
- **Auth:** HMAC-SHA256 canónico (`FORMACION_RESERVAS_HMAC_SECRET`).
- **Response `200`:**
```json
{
  "ok": true,
  "grants": [
    {
      "grantCodigo": "ACC-2026-9F1A2B",
      "estado": "activo",
      "origenActivacion": "pago_reservas",
      "otorgadoAt": "2026-11-27T15:00:00Z",
      "expiraAt": null,
      "recurso": {
        "slug": "ep-guia-acabados-barnizado",
        "titulo": "Guía de acabados en barnizado",
        "tipoRecurso": "guia",
        "marcaNombre": "Espacios Plus",
        "portadaUrl": "/images/cursos/card-mobiliario.webp",
        "versionVigente": "1.0.0",
        "urlDetalle": "https://formacion.iwage.co/p/ep-guia-acabados-barnizado"
      },
      "activosDescargables": [
        {
          "assetKey": "ast_ep_barnizado_v1_pdf",
          "titulo": "Guía técnica de acabados en barnizado (PDF)",
          "formato": "pdf",
          "tamanoBytes": 1842310,
          "downloadPath": "/api/assets/ast_ep_barnizado_v1_pdf/download"
        }
      ],
      "aprendizaje": null
    }
  ],
  "matriculas": [],
  "recomendados": []
}
```
*(Nota: `matriculas` y `recomendados` se conservan idénticos al contrato actual para que `app_reservas/src/pages/mi-cuenta/aprendizaje.astro` no se rompa durante el rollout).*

---

## 5. Biblioteca Personal y Descarga Segura de Activos

### 5.1 `GET /api/mi-biblioteca` *(Nuevo)*
- **Auth:** Cookie `formacion_session` (`401` si ausente).
- **Response `200`:** Lista consolidada de `AccessGrant` del estudiante con filtros opcionales (`tipo`, `marca`, `estado`), versiones disponibles, links directos de descarga con sesión activa, progreso en aula y certificados.

### 5.2 `GET /api/assets/[assetKey]/download` *(Nuevo; reemplaza progresivamente `/api/descargas/[leccionId]/[bloqueIndex]`)*
- **Auth & ACL:**
  1. Si `visibilidad === "publico"` o `"preview"`: descarga permitida sin sesión.
  2. Si es sesión operador (`formacion_op_session`): descarga permitida (incluye borradores).
  3. Si `visibilidad === "solo_grant"`: requiere cookie `formacion_session` (`401` si ausente) y verificación en Strapi de `concesion-acceso` en estado `activo` (no expirada) para el `recurso` propietario de la `version`, **o** `matricula` legacy en estado `activa`/`completada` (`403` si no posee derecho).
- **Seguridad de filesystem:** Resuelve `path.resolve(PRIVATE_ROOT, activo.ruta_relativa_privada)` verificando que permanezca estrictamente dentro de `PRIVATE_ROOT` (prevención Path Traversal).
- **Headers de respuesta `200`:**
  - `Content-Type`: MIME real del activo (`application/pdf`, `application/dxf`, `application/zip`, etc.).
  - `Content-Disposition`: `attachment; filename="<nombre_archivo_sanitizado>"` (o `inline` opcional con `?disposition=inline` solo para PDF/imagen).
  - `Cache-Control`: `private, no-store`
  - `X-Content-Type-Options`: `nosniff`
  - `ETag`: `"<sha256>"`
- **Auditoria:** Emite evento asíncrono no bloqueante `activo.descargado` hacia n8n/logs (`assetKey`, `recursoSlug`, `email` hash/id, `version`).

---

## 6. Operación / Publicación de Conocimiento (`/api/operacion/recursos/*`)

Todos requieren cookie `formacion_op_session` (`401` si ausente):
- `POST /api/operacion/recursos` y `PUT /api/operacion/recursos/[documentId]`: Crear/editar `KnowledgeResource`.
- `POST /api/operacion/recursos/[documentId]/versiones`: Crear nueva `ResourceVersion` y marcar opcionalmente `es_vigente`.
- `POST /api/operacion/recursos/activos/upload`: Recibe `multipart/form-data`, valida extensión/MIME/tamaño (máx 50 MB), escribe en `/app/private-files/recursos/<recursoSlug>/<version>/<uuid>-<nombre>` (nunca en `/public/uploads`), calcula `sha256` y crea `activo-conocimiento`.
- `POST /api/operacion/recursos/[documentId]/ofertas`: Crear/actualizar `CommercialOffer` y disparar sync a `app_reservas` si `modelo_acceso` requiere cobro o cupo.
- `POST /api/operacion/accesos/manual`: Otorgar/revocar manualmente un `AccessGrant` (`beca_manual` / `codigo_bono`) con idempotencia.
