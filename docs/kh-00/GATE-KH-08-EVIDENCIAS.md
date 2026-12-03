# GATE-KH-08-EVIDENCIAS — Cierre Técnico KH-08 (V3 Fase 1 en Staging y Puentes Multi-App)

- **Versión / Checkpoint:** `0.3.0-kh08` (Primer bloque de V3 bajo [`ADR-006`](./adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md))
- **Fecha de cierre técnico:** `2026-12-02`
- **Estado:** **VALIDADO EN STAGING (`formacion_staging` + repos `app_gallinero` y `app_espacios_plus`) — SIN DESPLIEGUE A PRODUCCIÓN**

---

## 1. Alcance Implementado (`KH-08.1`, `KH-08.2`, `KH-08.3`)

### 1.1 Esquemas Aditivos Strapi v5 e Identidad de Token (`formacion_staging`)
- Nuevas colecciones (`draftAndPublish: false`) en `app_formacion/strapi/src/api/`:
  - [`proyecto-usuario`](/home/ubuntu/negocio/data/app_formacion/strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json) (`proyectos_usuario`)
  - [`hito-proyecto`](/home/ubuntu/negocio/data/app_formacion/strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json) (`hitos_proyecto`)
  - [`evento-aprendizaje`](/home/ubuntu/negocio/data/app_formacion/strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json) (`eventos_aprendizaje`)
- Extensión aditiva de [`entrega-practica`](/home/ubuntu/negocio/data/app_formacion/strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json): inclusión de `espacios_plus` en `origen.enum`, relaciones `proyecto` y `hito`, campos `consentimiento_publicacion_at`, `consentimiento_revocado_at`, `autor_alias_publico` y `revisiones_pares_json`.
- Índices únicos/búsqueda en [`strapi/src/index.ts`](/home/ubuntu/negocio/data/app_formacion/strapi/src/index.ts) sobre `proyectos_usuario.codigo`, `hitos_proyecto.codigo`, `eventos_aprendizaje.event_id` y `(actor_subject_key, verb, occurred_at DESC)`.
- Aprovisionamiento granular en [`provision-staging-token.js`](/home/ubuntu/negocio/data/app_formacion/strapi/scripts/provision-staging-token.js): token `formacion-staging-bff-granular` (`id: 9`, `permissionsCount: 102`, vigencia hasta `2027-03-01T23:50:09.227Z`) con CRUD sobre `proyecto-usuario`/`hito-proyecto` y *append-only* (`find`, `findOne`, `create`) sobre `evento-aprendizaje`.
- Respaldo previo tomado en staging: `/tmp/kh08-pre-staging.dump` (`632K`).

### 1.2 `KH-08.1` — Laboratorio de Proyectos 30/60/90, LTEM y Recomendador Anti-Burbujas
- Lógica pura y cargador: [`kh-projects-core.mjs`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-projects-core.mjs), [`kh-projects-core.d.mts`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-projects-core.d.mts), [`kh-projects-loader.ts`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-projects-loader.ts).
  - Presets de hitos `30/60/90`, `15/45/90` y `30/60/120`.
  - Agregación LTEM anti-vanidad en 5 capas y recomendador tipo École 42 (máximo 3 recomendaciones sobre `relacion-recurso`).
- API y vistas: [`/api/mi-aprendizaje/proyectos`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/mi-aprendizaje/proyectos.ts), [`/mi-aprendizaje/proyectos`](/home/ubuntu/negocio/data/app_formacion/src/pages/mi-aprendizaje/proyectos.astro) y enlaces en [`/mi-aprendizaje`](/home/ubuntu/negocio/data/app_formacion/src/pages/mi-aprendizaje/index.astro).

### 1.3 `KH-08.2` — Portafolio Abierto Consentido, Revisión entre Pares y Telemetría `xAPI-ready`
- Telemetría W3C `xAPI-ready` sin PII: [`kh-xapi-core.mjs`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-xapi-core.mjs), [`kh-xapi.ts`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-xapi.ts), [`/api/mi-aprendizaje/eventos`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/mi-aprendizaje/eventos.ts), instrumentado en [`progreso.ts`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/aula/progreso.ts), [`entregas.ts`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/aula/entregas.ts), [`revisar.ts`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/operacion/entregas/revisar.ts), [`certificado-emision.ts`](/home/ubuntu/negocio/data/app_formacion/src/lib/certificado-emision.ts) y [`checkin.ts`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/operacion/asistencia/checkin.ts).
- Portafolio público con consentimiento explícito y revocable + archivo protegido: [`kh-portfolio-core.mjs`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-portfolio-core.mjs), [`/api/mi-aprendizaje/evidencias/consentimiento`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts), [`/api/aula/peer-review`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/aula/peer-review.ts), [`/api/portafolio/evidencias/[entregaId]/archivo`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts), [`/portafolio`](/home/ubuntu/negocio/data/app_formacion/src/pages/portafolio/index.astro) y enlace en [`PortalLayout.astro`](/home/ubuntu/negocio/data/app_formacion/src/components/PortalLayout.astro).

### 1.4 `KH-08.3` — Contratos Ecosistema Multi-App (`IwaGranja` + `Espacios Plus`) y Estaciones QR
- **`app_formacion`:** [`kh-ecosistema-core.mjs`](/home/ubuntu/negocio/data/app_formacion/src/lib/kh-ecosistema-core.mjs), receptor HMAC-SHA256 [`/api/integrations/ecosistema/practice-event`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/integrations/ecosistema/practice-event.ts) (persistencia en `eventos-inbox`), API contextual [`/api/public/contextual-guides`](/home/ubuntu/negocio/data/app_formacion/src/pages/api/public/contextual-guides.ts), estación QR móvil [`/r/[slug]`](/home/ubuntu/negocio/data/app_formacion/src/pages/r/[slug].astro), redirección QR [`/go/[slug]`](/home/ubuntu/negocio/data/app_formacion/src/pages/go/[slug].astro) y ajuste de URL en [`[leccion].astro`](/home/ubuntu/negocio/data/app_formacion/src/pages/aula/[programa]/[leccion].astro).
- **`app_gallinero`:** [`formacion-practice-bridge.ts`](/home/ubuntu/negocio/data/app_gallinero/src/lib/formacion-practice-bridge.ts), [`/api/escuela/practica`](/home/ubuntu/negocio/data/app_gallinero/src/app/api/escuela/practica/route.ts) y enlace QR de estación en [`escuela/[routeId]/[lessonId]/page.tsx`](/home/ubuntu/negocio/data/app_gallinero/src/app/(app)/escuela/[routeId]/[lessonId]/page.tsx).
- **`app_espacios_plus`:** [`formacion-bridge.ts`](/home/ubuntu/negocio/data/app_espacios_plus/src/lib/formacion-bridge.ts), integrado en [`RecursosDigitalesRelacionados.astro`](/home/ubuntu/negocio/data/app_espacios_plus/src/components/RecursosDigitalesRelacionados.astro), [`mobiliario/guias/[slug].astro`](/home/ubuntu/negocio/data/app_espacios_plus/src/pages/mobiliario/guias/[slug].astro), [`como-usar-el-configurador.astro`](/home/ubuntu/negocio/data/app_espacios_plus/src/pages/mobiliario/guias/como-usar-el-configurador.astro) y [`cursos-talleres/index.astro`](/home/ubuntu/negocio/data/app_espacios_plus/src/pages/mobiliario/cursos-talleres/index.astro).

### 1.5 Decisiones Pedagógicas y Arquitectónicas (`ADR-006`)
- **`D-PED-05` (*offline-first* / `IndexedDB` + sync `KH-PED-020`):** diferida hasta recopilar fricción real en Piloto 1 (`KH-08` opera 100% en línea).
- **`D-PED-06` (preparatoria para `KH-09`):** acotada sobre `qdrant` existente con prefiltrado estricto por `AccessGrant` (modos Socrático, Resistencia y Facilitador), credenciales Open Badges 3.0 JSON-LD sin LRS externo aún y telemetría Home Assistant únicamente agregada/solo lectura.

---

## 2. Evidencias de Pruebas, Builds y UI

| Repositorio / Entorno | Verificación ejecutada | Resultado observado |
| :--- | :--- | :--- |
| **`app_formacion`** (`node:26-alpine`) | `node --test tests/*.test.mjs` (incluyendo [`kh08-v3-projects-portfolio-ecosistema.test.mjs`](/home/ubuntu/negocio/data/app_formacion/tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)) | **`69` tests · `69` PASS · `0` FAIL · `0` SKIP** (`22191.61ms`) |
| **`formacion_staging`** (E2E + Playwright) | [`scripts/verify-kh08-staging.mjs`](/home/ubuntu/negocio/data/app_formacion/scripts/verify-kh08-staging.mjs) (`127.0.0.1:4338`) | **`4/4` PASS**: `KH08-PROJECTS-LTEM-REC-1` (`PRY-2026-B8667908`), `KH08-PORTFOLIO-CONSENT-PEER-XAPI-2`, `KH08-ECOSISTEMA-APPS-QR-3`, `KH08-UI-PLAYWRIGHT-4` |
| **`formacion_staging`** (Regresiones V1/V2) | `verify-kh01`, `verify-kh05`, `verify-kh06`, `verify-kh07` | `KH-01`: **`5/5`**, `KH-05`: **`4/4`** (`HUB-CERT-76B8VM`), `KH-06`: **`4/4`** (`EVT-KH06-MX5D9E72`, `CON-2026-185899F3`), `KH-07`: **`4/4`** (`kh07-guia-riego-mx5daj47`) |
| **`formacion_staging_db`** | Conteo post-E2E en PostgreSQL staging | `112` filas totales en `programas`, **`3`** proyectos, **`9`** hitos, **`37`** eventos xAPI |
| **UI Staging (Chromium)** | Inspección visual de capturas `screenshots-kh08-ui/` | [`01-laboratorio-proyectos-ltem.png`](file:///home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh08-ui/01-laboratorio-proyectos-ltem.png), [`02-portafolio-abierto-consentimiento.png`](file:///home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh08-ui/02-portafolio-abierto-consentimiento.png), [`03-estacion-qr-movil.png`](file:///home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh08-ui/03-estacion-qr-movil.png) |
| **`app_gallinero`** | `DATABASE_URL="postgresql://test:test@127.0.0.1:59999/gallinero_unit_test" npx vitest run tests/formacion-practice-bridge.test.ts` + `npm run typecheck` + `npm run build` | Unitarias puente **`3/3` PASS** (`6.30s`), `typecheck` `0` errores, `next build` (`16.4.6` Turbopack) `exit 0` con `/api/escuela/practica` compilada |
| **`app_espacios_plus`** | `npx tsx --test tests/formacion-bridge.test.mjs`, suite `test:configurador` (`--test-force-exit`), `npm run check:configurador`, `npm run typecheck`, `npm run build` | Puente **`3/3` PASS** (`1221.64ms`), configurador **`272` tests · `270` PASS · `0` FAIL · `2` SKIP** (subpruebas aisladas preexistentes Strapi/MCP), `check:configurador` **`0` anomalías** (30 configurables / 12 vivienda), `astro build` `exit 0` (`31.35s`) |

---

## 3. Aislamiento de Producción, Capacidad y Siguiente Paso (`KH-09`)

- **Producción intacta:** no se modificaron `formacion_web`, `formacion_strapi`, `gallinero_web`, `espacios_plus_web`, `docker-compose.yml` raíz ni `.env` raíz.
  - Salud verificada: `formacion_web` (`healthy`, `{"ok":true,"service":"app_formacion","strapi":true,"redis":true}`), `formacion_strapi` (`healthy`), `espacios_plus_web` (`healthy`), `gallinero_web` (`200 {"ok":true}`).
  - Conteo en DB productiva `formacion` (`sostenibilidad_db`): `programas` publicados = **`43`** (`86` filas draft/published), `estudiantes` = **`1`**, `matriculas` = **`0`**.
- **Disco y memoria tras limpieza (`formacion_kh08_verify` eliminada):** `/dev/sda1` con **`12G` libres (`94%` usado)**; RAM `23Gi` totales / `7.6Gi` disponibles.
- **Staging activo:** `formacion_staging_app` (`127.0.0.1:4338`) y `formacion_staging_strapi` (`127.0.0.1:1351`) saludables.
- **Próximo bloque V3 (`KH-09`):** Comunidad curada y red de aliados (`ADR-006`), credenciales Open Badges 3.0 JSON-LD, IA pedagógica Socrática/Resistencia/Facilitador sobre `qdrant` prefiltrado por `AccessGrant` y telemetría agregada Home Assistant solo lectura.
