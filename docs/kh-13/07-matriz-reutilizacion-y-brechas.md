# KH-13.0-E — Matriz de reutilización y brechas

**Corte:** 2026-12-06. Clasificación de diseño, no autorización de cambio. REUTILIZAR = conservar contrato; EXTENDER = agregar capacidad compatible; REFACTORIZAR = separar responsabilidad sin pérdida; CONSTRUIR = capacidad no localizada; DIFERIR = fuera de la ruta crítica o sujeta a otra autorización. «Existe» se refiere a código salvo que se cite una observación; no implica operación productiva o cumplimiento.

| ID | Capacidad y evidencia disponible | Clasificación | Brecha / acción propuesta y dependencia |
|---|---|---|---|
| U-01 | `SECTION_HELP`/`FIELD_HELP` en [operacion-help.mjs](../../src/lib/operacion-help.mjs), [InlineHelp](../../src/components/InlineHelp.astro) y [HelpSectionCard](../../src/components/HelpSectionCard.astro). | EXTENDER | Inventariar clave→pantalla/rol→AY; enlazar texto público aprobado y fallback seguro. El texto interno no es artículo público. |
| U-02 | [Studio de recursos](../../src/pages/operacion/recursos/index.astro), roles y flujo editorial existentes. | EXTENDER | Permisos editoriales por ámbito, revisión de privacidad/jurídica y preview privado; no conceder permisos legales a todo autor. |
| U-03 | [registro-editorial](../../strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json) asociado a recurso. | REFACTORIZAR | Reusar patrón de auditoría sin registrar políticas como recursos ficticios; decidir si un sujeto genérico o auditoría separada satisface ACL e inmutabilidad. |
| U-04 | [recurso-conocimiento](../../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json) y taxonomía ADR-010. | REUTILIZAR | Mantener identidad, licencias y URLs pedagógicas; reconciliar enum residual y alias TAX-01 con dueño KH-12. No usarlo como CMS jurídico. |
| U-05 | Catálogo, filtros y búsqueda de recursos; Qdrant de KH-09 observado en ejecución. | EXTENDER | Búsqueda L0 de documentos publicados por texto y alias, control de acceso y fallback. Qdrant no se necesita para el primer alcance y no debe indexar contenido privado. |
| U-06 | [version-recurso](../../strapi/src/api/version-recurso/content-types/version-recurso/schema.json) y flujo de publicación. | REUTILIZAR | Reusar patrón de versiones; no presumir inmutabilidad de políticas ni que la versión pedagógica sea contractual. |
| U-07 | Sesión, SSO HMAC y nonce Redis en [portal-auth](../../src/lib/portal-auth.ts). | EXTENDER | Autorizar en servidor por sujeto, finalidad y rol; seguimiento de PQR sin cuenta mediante mecanismo seguro. No crear identidad paralela. |
| U-08 | Portafolio con privacidad, opt-in y retiro en componentes de KH-08. | EXTENDER | Preservar su finalidad y autoridad; agregar evidencias y propagación de revocación si corresponden. Nunca convertirlo en consentimiento general. |
| U-09 | Snapshots comerciales firmados `kh11.quote.v1` y `politicas_ref` en [commerce](../../src/lib/kh11-commerce-core.mjs), con validación bilateral en Reservas. | EXTENDER | Contrato versionado y compatible de referencias/hash de política y aceptación por oferta/componente, TTL y sujeto; sin sobrescribir snapshots históricos. DA-05. |
| U-10 | Saga, disponibilidad, cancelación y movimientos de derecho KH-11; [reconciliación de liquidación](../../../app_reservas/src/lib/kh11-settlement-core.mjs). | REUTILIZAR | Preservar idempotencia, autorización y ledger. Cancelación, `void`, devolución parcial, retracto y reversión son procesos distintos; probar transiciones autorizadas. |
| U-11 | Webhook Wompi, evento de pago, reintentos y revisión especializada en Reservas. | EXTENDER | Correlacionar caso, pago, devolución, prestación y contabilidad; verificar ejecución efectiva, permisos y conciliación, sin convertir revisión financiera en PQR general. |
| U-12 | Chatwoot y Sidekiq observados activos, sin evidencia de integración ni capacidades de radicación por KH-13. | DIFERIR | DA-04/DN-12 deben evaluar propiedad, plazos, ACL, exportación, retención, contingencia y costos. Puede ser canal, no fuente de verdad por defecto. |
| U-13 | No se localizó registro único de PQR y derechos de datos con reloj verificable. | CONSTRUIR | Autoridad única por resolver, ID estable, acuse, seguimiento privado, clasificación, plazos versionados, responsables y auditoría; contemplar atención sin cuenta y operación manual de contingencia. |
| U-14 | No se localizó registro de versiones de política inmutables y vigencias por alcance. | CONSTRUIR | Identidad documental y revisiones aprobadas, bytes canónicos + hash, precedencia, fechas e historial; impedir edición/borrado de lo publicado. DA-02. |
| U-15 | Snapshots y opt-in de portafolio no constituyen aceptación contractual ni autorización general. | CONSTRUIR | Registros durables independientes de aceptación, autorización por finalidad y preferencia; revocación, versión y auditoría. Ubicación DA-03/05 pendiente. |
| U-16 | [PortalLayout](../../src/components/PortalLayout.astro), navegación y componentes UI existentes. | EXTENDER | Ayuda, Confianza, Nosotros, contacto y breadcrumbs; respetar destinos existentes en Reservas y propiedad del dominio raíz. |
| U-17 | Meta básica y `noindex` de staging en shell/código; rutas SSR actuales. | EXTENDER | Canonical, sitemap por allowlist de publicados, robots, metadatos accesibles y `no-store` de privado; robots no es ACL. Verificar rutas reales antes de redirigir. |
| U-18 | Modelos de proyectos, portafolio, rutas y recursos son autoridades pedagógicas existentes. | REUTILIZAR | Documentar capacidades con su estado probado; no copiar saldos, expedientes, concesiones, inventario ni información privada a la capa pública. |
| U-19 | Correo Nodemailer y notificaciones existentes; presencia de configuración SMTP observada. | EXTENDER | Definir acuse duradero, reintentos, plantillas, canal alterno y seguimiento; no inferir entrega por configuración. |
| U-20 | No se identificó catálogo público canónico para AY/INS/GLO y flujo de revisión por competencia. | CONSTRUIR | Mínimo lógico contenido/revisión/relaciones, público separado de privado y diccionario de IDs; justificar cada colección física en DA-02. |
| U-21 | Integraciones de tiendas y eventos de KH-12 2C en fuente. | REUTILIZAR | Enlazar a la autoridad externa, distinguir precio/disponibilidad referenciales y validar casos con datos sintéticos; no prometer seguimiento externo no verificado. |
| U-22 | Backups, logs y montajes observados; existe documentación de laboratorio KH-11. | EXTENDER | Inventariar RPO/RTO, restauración y reconciliación bilateral en copia sintética; no usar volúmenes activos como laboratorio. |
| U-23 | IA/RAG KH-09 y Qdrant existentes para otra finalidad. | DIFERIR | KH-13.12 fuera del camino crítico; solo corpus público aprobado, control de acceso, citas, abstención y transferencia humana tras evaluación específica. |
| U-24 | Iwagé Conecta aparece como horizonte institucional. | DIFERIR | Sin implementación, datos, SSO transversal ni nuevas integraciones bajo KH-13; cualquier ampliación requiere DN-14/GN-5 y autorización independiente. |

## Trazabilidad de requisitos y hallazgos

| Requisito | Disposición | Hallazgos relacionados |
|---|---|---|
| REQ-01 | U-01/04/18, inventario y comprobación por ámbito | HE-01/13/14 |
| REQ-02 | U-04/20, taxonomía editorial separada | HE-03/13 |
| REQ-03 | U-05/20, búsqueda pública mínima | HE-02/03 |
| REQ-04 | U-01, mapeo de contexto | HE-02 |
| REQ-05 | U-14/09, política/versiones y snapshot | HE-05/06 |
| REQ-06 | U-14/13, política→control→procedimiento→evidencia | HE-05/15 |
| REQ-07 | U-08/09/15, actos y finalidades separados | HE-06/07/08 |
| REQ-08 | U-16/20, WP sujeto a aprobación factual | HE-03/14 |
| REQ-09 | U-02/03/06/20, workflow y auditoría | HE-04 |
| REQ-10 | U-16/17, navegación y publicación selectiva | HE-11/12 |
| REQ-11 | U-16/17, accesibilidad y baja conectividad | HE-11 |
| REQ-12 | U-12/13/19, atención verificable | HE-09/10 |
| REQ-13 | U-12/13, feedback minimizado y medición | HE-09/16 |
| REQ-14 | U-01/04/18/20, contenido por estado | HE-02/13/14 |
| REQ-15 | U-10/11/22 y gates por alcance | HE-14/15 |
| REQ-16 | U-23, posterior y opcional | HE-16 |

No se propone otro portal, motor de búsqueda, cola o servicio como prerrequisito. El diseño justifica posibles registros nuevos por autoridad y retención, no por preferencia tecnológica. El código y las decisiones existentes de KH-11/KH-12 quedan intactos durante esta orden.
