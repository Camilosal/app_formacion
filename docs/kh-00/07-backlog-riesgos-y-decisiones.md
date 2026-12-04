# 07. Backlog Priorizado, Riesgos, Bloqueadores y Decisiones Pendientes

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

---

## 1. Backlog Revisado, Priorizado y Asociado a Componentes Reales

### Épica KH-01 — Endurecimiento de Infraestructura, Seguridad y Pruebas Base (P0)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-01.1** | Montar volumen privado en `formacion_app` y corregir descarga privada | `docker-compose.yml` (servicio `formacion_app`), `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` | `formacion_web` lee `/app/private-files` en staging y entrega archivo con `200` |
| **KH-01.2** | Bloquear descarga directa en `/uploads` de archivos protegidos y restringir `/users-permissions` en Nginx | `nginx.conf`, `src/pages/api/operacion/cursos/lecciones/subir-recurso.ts` | Recursos privados se almacenan fuera de `/public/uploads`; `/users-permissions` bloqueado desde internet |
| **KH-01.3** | Provisionar entorno staging aislado + ejecución completa de suite de pruebas en Docker | `docker-compose` staging (ADR-005), `tests/*.test.mjs` | Los 13 archivos de test (`23/23` casos) pasan sin errores de módulos faltantes |
| **KH-01.4** | Rotar/granular API Token de Strapi con permisos mínimos necesarios | Strapi Admin / `strapi_api_tokens`, `.env` (staging primero) | `formacion_app` opera con token scoped en lugar de `full-access` ilimitado |

### Épica KH-02 — Modelo Reconciliado en Strapi y Backfill Idempotente (P0)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-02.1** | Crear Content Types `recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso` | `strapi/src/api/*`, `strapi/src/utils/cache-invalidate.ts` | Esquemas compilados en Strapi v5 + lifecycles invalidando caché Redis |
| **KH-02.2** | Extender `programa`, `edicion-cohorte` y `leccion.recurso-descargable` de forma aditiva | `strapi/src/api/programa/...`, `edicion-cohorte/...`, `components/leccion/recurso-descargable.json` | Migración aditiva sin pérdida de datos ni cambio de columnas existentes |
| **KH-02.3** | Script de saneamiento + backfill idempotente de los 43 programas publicados | `strapi/scripts/seed-kh-backfill.mjs` (nuevo), `MELI-2026-11`, `CAFE-2026-12`, `NAT-2026-12` | 43/43 programas mapeados con `--dry-run` e idempotencia verificada |

### Épica KH-03 — Contratos de Comercio, `AccessGrant` y Descarga Segura (P0 - Habilita Piloto)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-03.1** | Controlador transaccional `activarAccessGrantDesdeEvento` e integración HMAC | `strapi/src/api/concesion-acceso/`, `src/pages/api/integrations/reservas/access-grant.ts`, `src/pages/api/integrations/reservas/enrollment.ts` | Idempotencia por `eventId`, revocación y compatibilidad con `matricula` |
| **KH-03.2** | Endpoint de descarga segura por `assetKey` con `sha256` y ACL `AccessGrant` | `src/pages/api/assets/[assetKey]/download.ts`, `src/lib/downloads-acl.mjs` | `401/403/200` verificados, prevención path traversal, `no-store` |
| **KH-03.3** | Evolución de `reservas-sync.ts`, `checkout/iniciar.ts` y `adquirir-gratis.ts` | `src/lib/reservas-sync.ts`, `src/pages/api/checkout/iniciar.ts`, `src/pages/api/recursos/adquirir-gratis.ts`, `app_reservas/src/lib/formacion-enrollment-outbox.ts` | Sincronización de `CommercialOffer` y activación automática tras pago Wompi sandbox |

### Épica KH-04 — Biblioteca Personal Unificada, Descubrimiento y Piloto Vertical (P1)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-04.1** | Endpoint `GET /api/integrations/reservas/mi-biblioteca` y `GET /api/mi-biblioteca` | `src/pages/api/integrations/reservas/mi-biblioteca.ts`, `src/pages/api/integrations/reservas/mis-cursos.ts` | Retorna recursos, versiones, descargas directas y progreso de aula |
| **KH-04.2** | Evolución de `/mi-aprendizaje` y `app_reservas/src/pages/mi-cuenta/aprendizaje.astro` | `src/pages/mi-aprendizaje/index.astro`, `app_reservas/src/pages/mi-cuenta/aprendizaje.astro` | Usuario ve y descarga recursos no-curso desde su biblioteca personal unificada |
| **KH-04.3** | Catálogo transversal `/api/public/recursos`, `/explorar` y `/p/[slug]` | `src/pages/api/public/recursos.ts`, `src/pages/explorar.astro`, `src/pages/p/[slug].astro` | Filtrado por `tipo_recurso` y descarga/adquisición directa en recursos sin aula |
| **KH-04.4** | Ejecución y validación del Piloto Vertical (2 recursos reales) | `tierras-protocolo-vap-propietarios`, `ep-guia-acabados-barnizado` | Los 6 Criterios de Aceptación (CA-1..CA-6) aprobados en staging |

### Épica KH-05 — Studio Operativo Modular y Eventos/Actividades (P1/P2)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-05.1** | Refactorizar monolito `operacion/cursos/[slug].astro` (105 KB) y crear `/operacion/recursos/*` | `src/pages/operacion/cursos/[slug].astro`, `src/pages/operacion/recursos/*`, `src/pages/api/operacion/recursos/*` | Carga privada de activos, versionado semver y ofertas sin usar Strapi Admin |
| **KH-05.2** | Soporte completo de `EventEdition` independiente de `LearningProgram` | `src/pages/p/[slug].astro`, `src/pages/operacion/asistencia.astro` | Eventos/charlas/jornadas con reserva de cupo y check-in QR sin módulos ficticios |

### Épica KH-06 — Resiliencia de Outbox y Observabilidad (P2)
| ID | Historia / Tarea técnica | Archivos / Componentes afectados | Criterio de terminado (DoD) |
|---|---|---|---|
| **KH-06.1** | Cola/reconciliación persistente en `app_reservas` ante caídas transitorias de `formacion_app` | `app_reservas/src/lib/formacion-enrollment-outbox.ts`, `app_reservas/src/pages/api/pagos/reintentar-resultados.ts` | Cero pagos aprobados sin `AccessGrant` tras reinicios o timeouts |

---

## 2. Informe de Riesgos

| ID | Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|---|
| **R-01** | Fuga de activos pagos si se suben vía `/api/upload` estándar a `/uploads/*` | **Alta** | **Crítico** | Subir activos pagos exclusivamente a `/app/private-files` (o subcarpeta bloqueada con `403` en Nginx) y servir vía `/api/assets/[assetKey]/download` |
| **R-02** | Fallo de descarga privada en producción por ausencia de mount `/app/private-files` en `formacion_app` | **Confirmado (100%)** | **Crítico** | Agregar el volumen en `docker-compose.yml` en KH-01 antes de publicar cualquier recurso descargable |
| **R-03** | Imposibilidad de activar el piloto si los archivos binarios reales (PDF/DXF/ZIP) no existen en repositorio ni Strapi | **Alta** | **Crítico** | Solicitar y validar los binarios reales para los 2 recursos del piloto antes de iniciar KH-04 |
| **R-04** | Pérdida de notificación de pago Wompi -> `AccessGrant` (hoy `dispatchFormacionEnrollment` solo hace 2 intentos en memoria) | **Media** | **Alto** | Agregar persistencia/estado de sincronización en `pagos` de `app_reservas` y tarea de reconciliación idempotente |
| **R-05** | Desincronización de precios entre `espacios_plus`/`marca_personal`, `formacion` y `reservas` | **Media** | **Alto** | Establecer `formacion` (`CommercialOffer`) como única fuente de definición comercial de productos digitales sincronizada a `reservas` |
| **R-06** | Degradación de mantenimiento por monolito `operacion/cursos/[slug].astro` (104.8 KB) | **Media** | **Medio** | Extraer componentes y evitar ampliar este archivo; construir la gestión de recursos en rutas dedicadas `/operacion/recursos/*` |
| **R-07** | Confusión de usuario y SEO por duplicado `mp-5-principios-*` y duplicación BioCorral | **Media** | **Medio** | Ejecutar saneamiento editorial previo al backfill de KH-02 |

---

## 3. Bloqueadores para Iniciar Implementación (KH-01+)

1. **Entrega de archivos binarios del Piloto Vertical:** No hay archivos PDF/DXF/ZIP en `formacion`, `espacios_plus` ni `marca_personal`. Sin los 2 PDFs reales (`tierras-protocolo-vap-propietarios` y `ep-guia-acabados-barnizado`), el piloto vertical no puede completarse con contenido real.
2. **Aprobación de cambios en infraestructura (`docker-compose.yml` y `nginx.conf`):** Requiere autorización explícita según política global del repositorio (`GEMINI.md` / `AGENTS.md`) para montar `/app/private-files` en `formacion_app` y levantar el entorno staging.

---

## 4. Decisiones Pendientes para Dirección / Producto

| # | Decisión pendiente | Opciones | Impacto |
|---|---|---|---|
| **D-01** | Resolución del duplicado `"5 Principios de Tecnología Consciente"` (`mp-5-principios-tecnologia-consciente` gratis vs `mp-principios-tecnologia-consciente` $10.000 COP) | A) Archivar versión gratis con `301` hacia versión paga · B) Mantener versión gratis como resumen abierto y paga como edición completa | Matriz de migración y catálogo Marca Personal |
| **D-02** | Fuente de verdad futura para recursos de *Espacios Plus* y *Marca Personal* | A) **Recomendada:** `formacion` (`KnowledgeResource`) pasa a ser SoR única y las vitrinas (`espaciosplus.com`, `camilosaldarriaga.com`) consumen su API · B) Mantener edición en Strapi origen y sincronizar unidireccionalmente | Evita doble edición y desincronización de precios |
| **D-03** | Alcance de acceso para suscriptores de pago de BioCorral (`iwagranja:paid`) | Definir qué recursos de otras marcas (`iwage_meliponas`, `iwage_tierras`, `espacios_plus`) quedan incluidos por `entitlement` sin cobro adicional | Diseño inicial de `CommercialOffer` por entitlement |
| **D-04** | Política de retención tras reembolso cuando un usuario ya descargó un activo digital | En cursos con certificado pasa a `en_revision`; para descargables digitales definir si un reembolso revoca descargas futuras/actualizaciones (`revocado`) inmediatamente | Lógica de `grant.revoked` en `AccessGrant` |
