# Acta de Cierre Técnico y Aceptación de Piloto Controlado — Portal de Formación

**Fecha de emisión:** 2026-12-03  
**Entorno productivo evaluado:** `https://formacion.iwage.co` (`formacion_web`, `gitSha: b913f1b`) y `https://reservas.iwage.co` (`reservas_web`)  
**Alcance:** Atención integral de los 12 hallazgos (4 **P0** y 8 **P1**) reportados en [`AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md`](./AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md) y activación controlada del set piloto de 5 ofertas.

---

## 1. Decisiones de Alcance y Gobierno Aplicadas

1. **Reprogramación de talleres presenciales a enero 2027 (`America/Bogota`):**
   - `NAT-2026-12` (`nat-diseno-experiencias-bosque-niebla`): sábado **2027-01-16**, `08:00–15:00 COT` (`2027-01-16T13:00:00.000Z` – `2027-01-16T20:00:00.000Z`).
   - `CAFE-2026-12` (`cafe-cata-calibracion-taza`): domingo **2027-01-17**, `09:00–13:00 COT` (`2027-01-17T14:00:00.000Z` – `2027-01-17T18:00:00.000Z`).
2. **Catálogo piloto restringido a 5 recursos adquiribles:** los otros 37 recursos publicados permanecen con oferta comercial en pausa (`disponibilidad_comercial: pausada`).
3. **Consolidación D-01 (`5 Principios de Tecnología Consciente`):** canónico `mp-principios-tecnologia-consciente`, duplicado `mp-5-principios-tecnologia-consciente` archivado (`archivado` / `retirado`) y redirección HTTP `301` activa en Nginx y SSR.
4. **Control de versiones e integraciones Ola 2:** repositorios Git locales sin remoto (`v3.0.0-audit-baseline` → `v3.1.0-piloto-ready` en `app_formacion`); `Qdrant` y `SMTP` activos en Ola 1; puentes externos (`gallinero_app`, `app_espacios_plus`), `n8n` y `Home Assistant` permanecen en estado `disabled_by_config` para Ola 2.

---

## 2. Matriz de Cierre de Hallazgos (4 P0 + 8 P1)

| Severidad | Área / Hallazgo | Acción Ejecutada | Verificación Observada |
|---|---|---|---|
| **P0** | Reproducibilidad de build (`package-lock.json` y `Dockerfile`) | Lockfile regenerado con `node:26-alpine` (`missingInLock: []`), `Dockerfile` actualizado a `npm ci --legacy-peer-deps` e inyección de `ARG GIT_SHA` / `ENV APP_GIT_SHA`. | Build limpio en contenedor (`npm ci --legacy-peer-deps && npm test && npm run build`) salió con código `0`; `/api/health` reporta `"gitSha": "b913f1b"`. |
| **P0** | Talleres vencidos, zona horaria Bogotá y franjas huérfanas | `kh-events-core.mjs` (`formatBogotaDateParts`, `resolveEditionAvailabilityRange`), filtro estricto en `/api/checkout/disponibilidad` y `/api/checkout/iniciar` (`409 slot_out_of_edition_window`), y `reconciliarSlotsRecurso` en `app_reservas` cerrando franjas fuera de ventana con `estado: 'cancelado'`. | DB `reservas` verificada: `NAT-2026-12` tiene `2 abierto` (`2027-01-16`) + `61 cancelado`; `CAFE-2026-12` tiene `1 abierto` (`2027-01-17`) + `61 cancelado`. E2E staging devolvió `409 slot_out_of_edition_window` ante franja fuera de rango. |
| **P0** | Consolidación de duplicado D-01 | `mp-5-principios-tecnologia-consciente` marcado `archivado`/`retirado` con oferta `retirada` y removido de Qdrant; redirección `301` añadida en `nginx.conf` y rutas `/p`, `/r`, `/go`. | `curl -I https://formacion.iwage.co/p/mp-5-principios-tecnologia-consciente` responde `HTTP/2 301` → `location: /p/mp-principios-tecnologia-consciente`. Catálogo `/api/public/recursos?limit=100` lista 42 títulos únicos (`dups: []`). |
| **P0** | Activos PDF reales faltantes para descargables piloto y URLs legacy 404 | Generados PDFs reales v1.0.0 (`ast-vap-protocolo-v1-0-0`, `ast-ep-barnizado-v1-0-0`) en `private-files/recursos/` con propietario `astro:astro`; respaldadas y limpiadas 9 URLs `iwagranja.com/cursos` en `procedencia_json.url_vitrina_legacy`. | `/api/public/recursos` muestra `activosCount: 1` en ambos descargables piloto y `legacy404InCatalog: 0`. |
| **P1** | Brecha Studio → Publicación (programas huérfanos sin expediente) | `ensureLinkedKnowledgeExpediente` en `/api/operacion/cursos/programa` (automático al crear y botón explícito en `operacion/cursos/[slug].astro` con barra `Ruta a publicación`). | Flujo validado en UI/API; `/p/[slug]` diferencia `503` de backend frente a `404` diagnóstico cuando existe programa sin expediente. |
| **P1** | Promoción atómica de versiones y derechos históricos | Endpoint custom Strapi `POST /api/versiones-recurso/promover-vigente` con `knex.transaction` + `FOR UPDATE`, bloqueo Redis en `/api/operacion/recursos/versiones` y permiso `api::version-recurso.version-recurso.promoverVigente` otorgado idempotente en `strapi/src/index.ts`. | Verificado en prod DB (token `id=6`) y staging DB (token `id=10`). En staging E2E: promoción `1.0.0 → 1.1.0` dejó `1.0.0` `archivada` (`es_vigente = f`), `1.1.0` `publicada` (`es_vigente = t`, `vigenteCount = 1`) y conservó descarga `200` de `1.0.0` con SHA-256 idéntico (`747d35cb...`). |
| **P1** | Conciliación de sincronización con Reservas y alcance de operador | Campos aditivos `sincronizado_reservas_*` en `oferta-comercial` y `edicion-cohorte`; HTTP `207` ante fallos parciales; `/api/operacion/sync-reservas` restringe sincronización global a superadmin o `X-Sync-Token`. | Staging E2E verificó `401` anónimo y `403 global_sync_requires_superadmin` para `rev_granja`. Prod sync global completó `200` (`synced: 24, skipped: 19, errors: []`). Diagnostico reporta `offersError: 0, editionsError: 0`. |
| **P1** | Navegación móvil, pie de página y retorno SSO completo | Menú hamburguesa (`mobile-portal-menu-btn`), enlaces completos en footer y propagación de `volver=/api/portal/sso-formacion?redirect=/p/{slug}` entre Formación y Reservas. | `https://formacion.iwage.co/` y `/explorar` contienen `mobile-portal-menu-btn`, `Portafolio`, `Comunidad` y `/mi-aprendizaje`. `https://reservas.iwage.co/mi-cuenta/login?volver=...` responde `200`. Staging E2E `/auth/sso` redirigió `302` exacto a `/p/e2e-piloto-...`. |
| **P1** | Estados vacíos vs error `503` en `/explorar` | `src/pages/explorar.astro` separa error de conexión Strapi (`503`), catálogo vacío y filtros sin coincidencias. | Verificado por compilación, tests y carga HTTP `200` en `/explorar`. |
| **P1** | CTAs contextuales según modalidad de recurso | `AdaptiveResourceDetail.astro` adapta el CTA del detalle (`Descargar recurso` / `Reservar cupo` / `Iniciar ruta` / `Inscribirme`) manteniendo `Inscribirme` en el envío del modal. | Verificado visualmente / compilado en build prod; las 5 páginas `/p/{slug}` del piloto responden `200`. |
| **P1** | Indexación Qdrant (paginación, solo publicados y auto-purga) | `kh-rag-qdrant.ts` filtra `estado_editorial IN ['publicado', 'en_actualizacion']`, pagina completo y expone `deleteResourceChunksFromQdrant`; `gobernanza.ts` purga al archivar/retirar. | Prod `kh09_prod_conocimiento`: `104` puntos activos (42 recursos indexados, `mp-5-principios-tecnologia-consciente` eliminado). Staging E2E confirmó auto-purga (`1 → 0` puntos al archivar). |
| **P1** | Observabilidad operativa (SMTP, Outbox/Inbox, Qdrant, Ola 2) | Creados `/api/operacion/diagnostico`, `/api/admin/formacion-outbox-status` en `app_reservas`, `verifySmtpConnection()` en `correo.ts` y tarjeta "Salud Operativa" en `/operacion`. | Llamada interna a `formacion_web` `/api/operacion/diagnostico` devolvió `200`, `ok: true` con `strapi`, `redis`, `privateFiles`, `reservas`, `reservasSync`, `outboxAndInbox`, `qdrant` y `smtp` en `ok`. |

---

## 3. Estado del Catálogo Piloto Activado en Producción

Verificado contra `GET https://formacion.iwage.co/api/public/recursos?limit=100` (`total: 42`, `uniqueTitles: 42`, `dups: []`, `activeCount: 5`):

| Slug | Tipo / Modalidad | Condición / Precio COP | Estado Editorial / Prod | Activos / Edición Activa | URL Pública HTTPS |
|---|---|---|---|---|---|
| `escuela-operacion-iwagranja` | `programa_ruta` / `asincrono` | Gratuito (`$0`) | `publicado` / `publicado` | 8 módulos de ruta | `HTTP 200` |
| `tierras-protocolo-vap-propietarios` | `protocolo` / `descargable` | Gratuito (`$0`) | `publicado` / `publicado` | 1 activo PDF real (`v1.0.0`) | `HTTP 200` |
| `ep-guia-acabados-barnizado` | `guia` / `descargable` | Pago (`$25,000 COP`) | `publicado` / `publicado` | 1 activo PDF real (`v1.0.0`) | `HTTP 200` |
| `nat-diseno-experiencias-bosque-niebla` | `taller` / `presencial` | Pago (`$85,000 COP`) | `publicado` / `publicado` | `NAT-2026-12` (`2027-01-16`, `2 abierto`) | `HTTP 200` |
| `cafe-cata-calibracion-taza` | `taller` / `presencial` | Pago (`$70,000 COP`) | `publicado` / `publicado` | `CAFE-2026-12` (`2027-01-17`, `1 abierto`) | `HTTP 200` |

*Los 37 recursos publicados restantes permanecen con `adquirible: false` (`disponibilidad_comercial: pausada`) y el duplicado D-01 `mp-5-principios-tecnologia-consciente` se encuentra archivado con redirección `301`.*

---

## 4. Evidencia de Pruebas E2E en Staging (`formacion_staging`)

Ejecutado contra Nginx + Astro SSR + `formacion_staging_strapi` + `formacion_staging_db` + `formacion_staging_sink` + `qdrant` (`kh09_staging_conocimiento`) y luego desmontado limpiamente sin pérdida ni contaminación a producción:

- `GET /api/health`: `200`, `ok: true`, `gitSha: "b913f1b"`, `strapi: true`, `redis: true`.
- `GET /api/operacion/diagnostico` (sesión `stg_admin`): `200`, `strapi: ok`, `redis: ok`, `privateFiles: ok`.
- `GET /p/mp-5-principios-tecnologia-consciente?utm_source=e2e`: `301` → `/p/mp-principios-tecnologia-consciente?utm_source=e2e`.
- `POST /api/operacion/sync-reservas`: `401` sin sesión; `403` (`code: global_sync_requires_superadmin`) con `rev_granja`.
- **Ciclo atómico de versiones y descarga histórica (`t3viebbbwtfre763efyyarg9` / `e2e-piloto-1796327264472`):**
  - `v1.0.0` (`39bbd197cbb1a36d9e6cb986`) publicada con PDF `e2e-v100-1796327264472` (`SHA-256: 747d35cb4e5df5fff7c471cb8855415bd1b5276286267c900227a2dd9e008806`).
  - Adquisición gratuita + SSO hacia `/p/e2e-piloto-1796327264472` (`302` exacto) + descarga `v1.0.0` `200` con SHA-256 verificado.
  - Promoción atómica de `v1.1.0` (`8adfe8f9e4d8319ac585e0f0`): verificación en Strapi y PostgreSQL `formacion_staging_db` confirmó `1.0.0 → archivada (es_vigente = f)`, `1.1.0 → publicada (es_vigente = t)` y total vigentes `= 1`.
  - Redescarga del PDF archivado `v1.0.0` con la misma sesión concesionaria: `HTTP 200` y SHA-256 idéntico (`747d35cb...`).
- `POST /api/checkout/iniciar` con `disponibilidadId` fuera de la ventana `2027-01-16`: `409` (`code: slot_out_of_edition_window`).
- `Qdrant` (`kh09_staging_conocimiento`): `1` chunk indexado al publicar → `0` chunks tras transición a `archivado`; colección productiva `kh09_prod_conocimiento` intacta (`104` puntos).

---

## 5. Verificación Final de Suites y Estado Productivo

- **`app_formacion` (`node --test tests/*.test.mjs` sobre imagen `negocio-formacion_web`):** `78` tests ejecutados, `78` pasados, `0` fallidos, `0` omitidos.
- **`app_reservas` (suite focal de 6 archivos tocados):** `19` tests ejecutados, `19` pasados, `0` fallidos, `0` omitidos (`kh06-shared-availability`, `admin-recursos-sync`, `disponibilidad-cache`, `formacion-mi-biblioteca`, `portal-ui`, `formacion-enrollment-outbox`).
- **Diagnóstico interno `formacion_web` (`/api/operacion/diagnostico`):** `HTTP 200`, `ok: true`:
  - Ola 1 (`ok`): `strapi`, `redis`, `privateFiles` (`/app/private-files`), `reservas` (`HTTP 200`), `reservasSync` (`offersError: 0, offersPending: 0, editionsError: 0, editionsPending: 0`), `outboxAndInbox` (`pending: 0, delivered: 0, inboxTotal: 1`), `qdrant` (`kh09_prod_conocimiento`, `104` puntos), `smtp` (`email-smtp.us-east-2.amazonaws.com:587`).
  - Ola 2 (`disabled_by_config`): `n8n`, `homeAssistant`, `bridgeIwaGranja`, `bridgeEspaciosPlus`.
