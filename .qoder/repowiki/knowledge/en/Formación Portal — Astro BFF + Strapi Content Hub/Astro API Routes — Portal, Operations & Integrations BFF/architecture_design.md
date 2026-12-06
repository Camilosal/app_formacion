Each file under `src/pages/api/` is an Astro `APIRoute` handler (`export const GET|POST|PATCH|DELETE`) that acts as a thin BFF: it validates input, authenticates via cookies or HMAC, delegates business logic to `src/lib/*.mjs` modules, and persists through `src/lib/strapi.ts` against Strapi content types.

Directory-level boundaries:
- `auth/` — magic-link login, logout, and portal redirect helpers; session is read from cookies via `getPortalSessionToken` / `getPortalSession` in `portal-auth.mjs`.
- `checkout/` — route acquisition checkout (`ruta.ts`) composes `quoteRouteAcquisition`, `loadUserRouteHydrationSources`, `ensureClienteEnReservas`, then POSTs a signed snapshot to the Reservas Hub `/api/ordenes` endpoint.
- `mi-aprendizaje/` — student-facing journey endpoints (evidencias, eventos, insignias, licencias, proyectos, rutas, telemetria); `rutas.ts` drives project/milestone lifecycle on `proyectos-usuario` + `hitos-proyecto`.
- `operacion/rutas/` — operator-only CRUD for `rutas-conocimiento`: list (`index.ts`), get/update/publish/archive by slug (`[slug].ts`), ecosystem-reserva catalog lookup (`ecosistema-reservas.ts`). All use `requireOperator` + `assertOperatorCapability` from `operacion-recursos-auth.mjs` and `GOVERNANCE_CAPABILITIES` from `kh-governance-core.mjs`.
- `integrations/reservas/route-node-sync.ts` — inbound webhook from Reservas Hub: verifies HMAC via `verifyCanonicalRequest`, deduplicates with Redis (`REDIS_KEY_PREFIX`), resolves student, applies `applyStoreNodeSyncToProject` and writes `metadata_json` on `proyectos-usuario`.
- `integrations/ecosistema/` — Biocorral/Iwagranja commitment endpoints that persist idempotent events into `eventos-inbox` and validate evidence against milestone metadata.
- `public/`, `certificados/[codigo]/pdf.ts`, `agenda/[codigo].ics.ts`, `assets/[assetKey]/download.ts` — public read-only assets (PDF badges, ICS calendar, asset downloads).
- `health.ts` — liveness probe checking Strapi health and Redis ping.

Dependency direction is one-way: routes depend on `lib/kh12-*`, `lib/kh-*-core`, `lib/portal-auth`, `lib/strapi`, `lib/hmac`, `lib/redis`; no route imports another route. Feature flags such as `KH11_CHECKOUT_ENABLED` gate new checkout flows.