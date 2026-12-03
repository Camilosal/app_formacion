# 06. Estrategia de Migración, Rollback, Pruebas y Piloto Vertical

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

---

## 1. Estrategia de Migración Incremental, Reproducible y Reversible

Dado que la base `formacion` actual tiene **0 estudiantes, 0 matrículas, 0 progresos, 0 entregas, 0 certificados y 0 archivos subidos**, la evolución puede ejecutarse de forma aditiva y con riesgo controlado siguiendo 5 fases:

### Fase 0 — Preparación, Staging y Remediación Base
1. Provisionar entorno de pruebas aislado (`formacion_staging_app`, `formacion_staging_strapi`, BD `formacion_staging`, `reservas_staging` o sandbox Wompi).
2. Respaldar producción antes de cualquier cambio de esquema o volumen:
   - `pg_dump -Fc -U admin -d formacion > backup_formacion_pre_kh01.dump`
   - Respaldo completo de `data/app_formacion/strapi/public/uploads` y `private-files`.
3. Corregir en `docker-compose.yml` el montaje de `./data/app_formacion/strapi/private-files:/app/private-files:ro` (o `:rw` en staging/operación si Astro escribe activos privados) para `formacion_app`, y restringir `/users-permissions` en `nginx.conf`.

### Fase 1 — Esquemas Aditivos en Strapi v5 (Cero Ruptura)
1. Crear los 5 nuevos Content Types en `strapi/src/api/` (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`) y las relaciones opcionales en `programa`, `edicion-cohorte` y `leccion.recurso-descargable`.
2. **Regla estricta:** No eliminar ni renombrar columnas existentes en `programas`, `modulos`, `lecciones`, `ediciones_cohortes`, `matriculas` ni `estudiantes`.
3. Actualizar `strapi/Dockerfile` / rebuild controlado verificando conteos intactos de las 11 tablas previas (`9` marcas, `43` programas, `54` módulos, `63` lecciones, `3` ediciones).

### Fase 2 — Saneamiento y Backfill Idempotente (Script `seed-kh-backfill.mjs`)
1. Ejecutar saneamiento aprobado de catálogo (cerrar edición `MELI-2026-11` -> `finalizada`, poblar `reservas_recurso_slug` faltante en `CAFE-2026-12` y `NAT-2026-12`, resolver duplicado `mp-5-principios-*`).
2. Ejecutar script idempotente con soporte `--dry-run` que para cada uno de los `43` programas publicados cree/actualice:
   - 1 `recurso-conocimiento` con el mismo `slug` y `marca`.
   - 1 `version-recurso` inicial `1.0.0` (`estado: publicada`, `es_vigente: true`).
   - 1 `oferta-comercial` equivalente al estado actual (`gratis`, `pago_unico`, `evento_cupo`, etc.).
   - Vínculo `programa_aprendizaje` (excepto marcar `legacy_wrapper=true` cuando corresponda en `guia_kit` sin lecciones reales).
   - Vínculo de `edicion-cohorte` al `recurso-conocimiento`.

### Fase 3 — Integración Bidireccional y Doble Compatibilidad
1. Desplegar `/api/integrations/reservas/access-grant` y `/api/integrations/reservas/mi-biblioteca`, manteniendo `/api/integrations/reservas/enrollment` y `/api/integrations/reservas/mis-cursos` activos como adaptadores retrocompatibles.
2. Actualizar `syncAllFormacionToReservas()` para sincronizar desde `CommercialOffer` preservando `metadata.formacion_slug` y agregando `knowledge_resource_id` y `commercial_offer_id`.
3. Verificar que `app_reservas/src/pages/mi-cuenta/aprendizaje.astro` consuma `grants` + `matriculas` sin perder compatibilidad.

### Fase 4 — Corte Progresivo de Descargas Seguras y Biblioteca Personal
1. Cargar activos privados reales (`KnowledgeAsset`) con verificación de hash `sha256` vía Studio o script de ingesta.
2. Habilitar `/api/assets/[assetKey]/download` y actualizar `/p/[slug]`, `/mi-aprendizaje` y `/aula/[programa]/[leccion]` para leer de `KnowledgeResource` + `AccessGrant`.
3. Mantener `/api/descargas/[leccionId]/[bloqueIndex]` delegando internamente al nuevo resolvedor de activos mientras existan referencias antiguas.

### Procedimiento de Rollback por Fase
| Fase | Condición de Rollback | Procedimiento Reversible |
|---|---|---|
| Fase 0 / Infra | Error de arranque de contenedor o Nginx | `git checkout` en `nginx.conf` / `docker-compose.yml` y recrear `formacion_app` con imagen previa |
| Fase 1 / Esquemas | Fallo de Strapi al levantar o pérdida de conteos | Restaurar imagen Docker anterior de `formacion_strapi` + restaurar `backup_formacion_pre_kh01.dump` |
| Fase 2 / Backfill | Datos inconsistentes en nuevos recursos/ofertas | Truncar exclusivamente las 5 tablas nuevas (`recursos_conocimiento`, `versiones_recurso`, `activos_conocimiento`, `ofertas_comerciales`, `concesiones_acceso`) sin tocar las 11 tablas AS-IS |
| Fase 3 / Integración | Fallo en webhook pago o SSO Reservas | Feature flag / revertir imagen `formacion_web` y `reservas_web`; endpoints legacy siguen leyendo tablas AS-IS |
| Fase 4 / Activos | Error sirviendo descargas | Revertir ruta en UI a estado previo; archivos en `private-files` permanecen intactos en disco |

---

## 2. Estrategia de Pruebas (4 Niveles)

### 2.1 Pruebas Unitarias (`node --test`, ejecutadas en contenedor Node/CI con dependencias completas)
- **Validadores de dominio:** `recurso-conocimiento`, `version-recurso` (unicidad de `es_vigente=true` por recurso), `oferta-comercial` (consistencia de precio y `modelo_acceso`).
- **ACL de descargas (`downloads-acl.mjs`):** matriz completa de estados de `AccessGrant` (`activo`, `pendiente_pago`, `expirado`, `revocado`, `en_revision`), vigencia por fecha `expira_at`, `visibilidad` (`publico`, `preview`, `solo_grant`) y sesión operador.
- **Seguridad de archivos:** sanitización de nombres, prevención de path traversal en `PRIVATE_ROOT`, cálculo y validación `sha256`.
- **HMAC / SSO / Certificados / Studio:** asegurar que los 13 archivos actuales de `tests/*.test.mjs` corran al 100% dentro del entorno de build/CI con `katex`, `pdf-lib` y `vite` disponibles.

### 2.2 Pruebas de Integración (Staging: Astro + Strapi + PostgreSQL + Redis)
- Idempotencia de `POST /api/integrations/reservas/access-grant` ante reenvíos duplicados con mismo `eventId` (200 `duplicate: true`, 1 sola fila en `eventos_inbox` y 1 solo `AccessGrant`).
- Transición de revocación/reembolso: `grant.revoked` revoca `AccessGrant`; si hay certificado emitido asociado, marca `en_revision`.
- Transmisión binaria desde `/app/private-files`: verificar `200`, `Content-Type`, `Content-Disposition`, `Cache-Control: private, no-store` y byte-match con `sha256`.
- Aislamiento Nginx: confirmar que petición directa a `/uploads/privado/*` retorna `403` y los activos privados nunca existen dentro de `/app/public/uploads`.

### 2.3 Pruebas de Regresión del Ecosistema
- **Preservación de URLs:** verificar HTTP `200` en las 43 fichas `/p/<slug>`, `/explorar`, `/marca/<marca>` (las 9 marcas) y `/verificar/<codigo>`.
- **Consumidores externos:** validar respuesta de `GET /api/public/programas?marca=...` consumido por `app_iwage` (`src/lib/formacion-hub.ts`).
- **SSO cruzado:** probar flujo SSO desde `reservas_staging` (`/api/portal/sso-formacion`) y `app_gallinero` (`/api/escuela/sso`), verificando bloqueo de replay con mismo nonce.

### 2.4 Pruebas Extremo a Extremo (Playwright sobre Staging)
1. **Caso Gratuito:** Operador publica recurso + versión + activo PDF privado -> Usuario descubre en `/explorar` -> adquiere gratis -> entra a `/mi-aprendizaje` y `reservas/mi-cuenta/aprendizaje` -> descarga PDF (`200`).
2. **Caso Pago (Wompi Sandbox):** Usuario inicia checkout en `/p/<slug>` -> paga en sandbox -> webhook activa `AccessGrant` -> usuario accede por SSO desde Mi Cuenta -> descarga archivo (`200`).
3. **Caso Negativo de Seguridad:** Usuario anónimo o sin grant intenta `GET /api/assets/<assetKey>/download` -> recibe `401` / `403`. Tras reembolso administrativo -> descarga previa pasa a `403`.

---

## 3. Diseño del Piloto Vertical (Actividad 13)

### 3.1 Recursos Seleccionados para el Piloto
Para validar todo el ciclo sin tocar los 41 recursos restantes:
1. **Recurso Gratuito con Aula + Activo Descargable:** `tierras-protocolo-vap-propietarios` (*Guía de Autoevaluación VAP: Documentación y Valoración de Predios Rurales*, marca `iwage_tierras`, gratis). Se adjunta un **PDF real de Protocolo VAP** en `KnowledgeAsset` v1.0.0 (`solo_grant`).
2. **Recurso Pago Descargable sin Aula Completa:** `ep-guia-acabados-barnizado` (*Guía de acabados en barnizado*, marca `espacios_plus`, **$25.000 COP**). Se adjunta la **Guía PDF real** en `KnowledgeAsset` v1.0.0 (`solo_grant`) con `CommercialOffer` sincronizada a `reservas` (`frm-ep-guia-acabados-barnizado`).

### 3.2 Recorrido Punta a Punta del Piloto
1. **Publicar:** Desde el panel operativo (`/operacion/recursos`), cargar el PDF privado de ambos recursos, generar `ResourceVersion 1.0.0` (`sha256` calculado) y verificar `CommercialOffer`.
2. **Descubrir:** Localizar ambos recursos en `/explorar` y abrir sus fichas `/p/tierras-protocolo-vap-propietarios` y `/p/ep-guia-acabados-barnizado` con vista previa de metadatos de archivo y versión `1.0.0`.
3. **Adquirir:**
   - Adquirir `tierras-protocolo-vap-propietarios` en 1 clic (`POST /api/recursos/adquirir-gratis`).
   - Adquirir `ep-guia-acabados-barnizado` vía `/api/checkout/iniciar` -> sandbox Wompi -> webhook `access-grant`.
4. **Consultar y Descargar desde Biblioteca Personal:** Visualizar ambos en `formacion.iwage.co/mi-aprendizaje` y en `reservas.iwage.co/mi-cuenta/aprendizaje` (con SSO de 1 clic) y descargar ambos archivos vía `/api/assets/[assetKey]/download`.

### 3.3 Criterios de Aceptación Verificables del Piloto (Gate para Pasar a Implementación)
- **CA-1 (Publicación segura):** El archivo subido queda guardado únicamente en `/app/private-files`, con `sha256` registrado, y **no** es accesible por `/uploads/*` (`403`/`404`).
- **CA-2 (Control de acceso estricto):** Sin sesión retorna `401`; autenticado sin `AccessGrant` retorna `403`; con `AccessGrant` activo retorna `200` con `Cache-Control: private, no-store` y checksum íntegro.
- **CA-3 (Idempotencia comercial):** Reenviar el mismo webhook Wompi/Reservas 3 veces genera exactamente 1 `AccessGrant` y 1 fila en `eventos_inbox`.
- **CA-4 (Biblioteca unificada):** El usuario visualiza el recurso adquirido tanto en `/mi-aprendizaje` como en `reservas/mi-cuenta/aprendizaje` bajo la misma identidad por correo, sin crear cuenta paralela.
- **CA-5 (Reversibilidad):** Al emitir evento de reembolso (`grant.revoked`), el botón de descarga desaparece en la biblioteca y la URL directa de descarga responde `403`.
- **CA-6 (Cero regresión):** Las 43 URLs `/p/<slug>` y `GET /api/public/programas` mantienen respuesta `200` y esquema compatible con `app_iwage`.
