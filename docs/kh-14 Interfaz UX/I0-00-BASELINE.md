# I0-00 — BASELINE DE CALIDAD (KH-14.1)

**Ciclo**: KH-14.1 — cierre documental y ejecución autorizada de I0-00  
**Fecha**: 2026-12-07  
**Promotor**: Camilo (autoriza I0-00 explícitamente para romper circularidad G014-1 ↔ baseline, precisión #4)  
**Entorno**: local, aislado, sin acceso a producción ni staging. Solo se ejecutan pruebas unitarias y de integración local (`node --test tests/*.test.mjs`).

## Commit de línea base

| Campo | Valor |
|---|---|
| HEAD | `119a9e1b6101d2d25b83465831d9e3934b7d0a1d` |
| Mensaje HEAD | `docs(kh13): E-13E-18 — erratum del indice inerte, RH-13-07..10 y Cond.5 cumplida` |
| Rama | `main` |
| origin/main (último push) | `81999ca6f8b6621761e9fe83327cd2e2f404df60` |
| Commits locales sin push | 1 (`119a9e1` — KH-13 concurrente) |

**Aislamiento KH-13** (precisión #7): los commits KH-13 concurrentes presentes entre la reconciliación I0 (`64328cf`) y HEAD son:

| Commit | Toca | ¿Afecta baseline KH-14? |
|---|---|---|
| `cbc018a` | `scripts/kh11-staging/staging.sh` (gate preflight) | No. Es gate staging-only. |
| `16e9381` | `scripts/verify-kh13-staging.mjs` + `tests/kh13-verify-gate.test.mjs` | Sí. La suite kh13-verify-gate.test.mjs se ejecuta en baseline y está en verde. |
| `4ae041f` | `src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts` (docblock) | No. Comentario; sin cambio de comportamiento. |
| `2bf0a9c` | `docs/kh-13/14-runbook-despliegue-kh13-1.md` | No. Documentación. |
| `119a9e1` | `docs/kh-13/GATE-KH-13-EVIDENCIAS.md` | No. Documentación. |

Ninguno interfiere con la reconciliación KH-14.

## Estado del working tree al capturar baseline

```
 M scripts/kh11-staging/README.md   (2 líneas, no relacionado con KH-14)
?? .tmp-kh14-1/                     (scripts aux del ciclo, no versionados por convención)
```

El baseline corresponde a HEAD `119a9e1` con el working tree **limpio respecto a src/, tests/ y strapi/**.

## Herramientas y versiones

| Herramienta | Versión | Nota |
|---|---|---|
| Node.js (host donde se ejecutó) | `v22.23.4` | `package.json` requiere `>=26.0.0`. `node --test` funcionó igual; se anota como **discrepancia de engine**. Docker usa `node:26-alpine`. |
| npm | 10.x | no invocado directamente; `npm test` delega a `node --test` |
| Tailwind v4 | instalada vía `@tailwindcss/vite` | sin ejecución CSS durante baseline |
| Playwright | instalado como devDep | **no ejecutado** — requiere servidor corriendo en `E2E_BASE_URL`. Difiere a Plan Maestro. |

## Lockfile SHA-256 (contrato de reproducibilidad)

| Archivo | SHA-256 |
|---|---|
| `package-lock.json` (BFF) | `7855f86dbe1205058b442686be4de8d6fb3f6da7c7622f5ba266aa4fc04048bd` |
| `strapi/package-lock.json` (CMS) | `4982f16583d3cd51f227308b17fee675358ae3b793bbd48e89667aae91b70a52` |

Estos hashes son el contrato de integridad de dependencias. Los scripts `docs/kh-11/laboratorio/comprobar-dependencias-*` y `scripts/kh11-staging/staging.sh` los comparan en staging.

## Ejecución de `npm test`

```
$ npm test
```

### Resultados agregados

| Métrica | Valor |
|---|---:|
| Suites | 9 |
| Tests | **418** |
| **Pass** | **417** |
| **Fail** | **1** |
| Cancelled | 0 |
| Skipped | 0 |
| Todo | 0 |
| Duración | ~115 s (114 675 ms) |

**Tasa de paso**: **99.76 %** (417/418).

### Test fallido

| # | Nombre | Ubicación | Causa raíz | ¿Regresión KH-14? |
|---|---|---|---|---|
| 1 | `E2E Reservas + SMTP: sincronización saliente, rechazo HMAC inválido, webhook access-grant idempotente y correo real` | `tests/e2e-integrations.test.mjs:47:5` | Aserción en línea 235: `'debe entregar el correo real de bienvenida al comprador'` → espera `true`, recibe `false`. Requiere SMTP real + servicio Reservas HMAC accesible. **No hay credenciales ni endpoints disponibles en este entorno aislado.** | **No.** Es condición de entorno; no una regresión introducida por KH-14. Existente antes de este ciclo. |

Este test estaba marcado `NOT_RUN` (V09 pago + V16 regresión en `REC-02-Cobertura.csv`). Al ejecutar `npm test` local sin credenciales, corre y falla por ambiente. **Decisión**: el baseline queda con **1 fallo documentado por entorno externo**, no cuenta como regresión.

### Suites con cobertura efectiva en este baseline

`node --test` cargó y pasó 417 de 418 casos entre las 9 suites locales:

- `asset-inline-preview`
- `aula-minimal-ux`
- `biocorral-taxonomy`
- `bloques-builder`
- `campo-10-pasos-schema`
- `certificates`
- `curso-markdown-importer`
- `cursos-studio-core`
- `downloads-acl`
- **`e2e-integrations` (1 fallo — externo)**
- `e2e-portal-ux-playwright` (config tests; no lanza navegador)
- `e2e-recurso-lifecycle`
- `e2e-studio-playwright` (config; no lanza navegador)
- `entregas-validation`
- `evidencias-acl`
- `explorar-filtros-categoria`
- `ficha-compartir-qr`
- `ficha-derivaciones`
- `ficha-precio-version`
- `ficha-preview-modal`
- `hmac`
- `home-necesidades`
- `kh-backfill-core`
- `kh-domain-core`
- `kh-schemas-strapi`
- `kh03-domain-and-outbox`
- `kh04-catalog-collections-ui`
- `kh05-studio-rubric-cert`
- `kh06-events-agenda-checkin`
- `kh07-governance-audit`
- `kh08-v3-projects-portfolio-ecosistema`
- `kh09-aliados-licencias-comunidad`
- `kh09-ob3-rag-ha`
- `kh10-actores-anclas`
- `kh10-editor-actores`
- `kh10-roles-reflejo`
- `kh10-vocabulario-normativo`
- `kh11-1-acompanamiento` … `kh11-11-extensibility-contract` (11 archivos kh11-*)
- `kh11-e2e-p1/p2/p3-*`
- `kh11-jitsi-meeting-notifications`
- `kh11-r1-adenda-events-availability` / `-playwright` / `-hardening-endpoints`
- `kh12-phase2b-commerce` / `kh12-phase2c-store-integration` / `kh12-routes-core` / `kh12-routes-endpoints` / `kh12-routes-playwright`
- `kh13-build-guards` / `kh13-editorial-core` / `kh13-editorial-taxonomia` / `kh13-endpoints-http` / `kh13-importador` / `kh13-proyeccion-publica` / **`kh13-verify-gate`** (KH-13 concurrente, en verde) / `kh13-workflow-acl`
- `learning-dashboard`
- `lesson-structure`
- `nginx-config`
- `notificar-core`
- `operacion-help`
- `portafolio-catalogo-detalle`
- `portal-auth`
- `portal-layout-security`
- `private-storage`
- `recurso-comunidad-tabs`
- … y 16 archivos adicionales listados en `tests/`

Ver anexo: `docs/kh-14 Interfaz UX/`, fichero de salida cruda `npm-test.txt` (referenciado, no versionado; se regenera con `npm test`).

## Scripts `verify-kh*.mjs` (diferidos)

**No ejecutados en este baseline**. Razón: cada `scripts/verify-khNN-staging.mjs` requiere un entorno staging con:
- Strapi accesible en `STRAPI_URL`
- Base de datos Postgres con datos semilla
- Redis (`REDIS_URL`)
- Integraciones externas (Wompi sandbox, Reservas API, Qdrant, Home Assistant, SMTP real)

`scripts/verify-kh03-staging.mjs:1-20` declara explícitamente: *"USO EXCLUSIVO EN STAGING. Jamás ejecutar contra producción."*

**Decisión**: los verifiers se ejecutarán en el Plan Maestro (KH-14.2+) contra staging aislado cuando el promotor autorice el entorno. Este baseline captura la evidencia reproducible **sin staging**; el cierre de G014-1 no depende de ellos.

## Playwright (diferido)

**No ejecutado**. `playwright.config.ts` requiere `E2E_BASE_URL` apuntando a un servidor local o staging. Arrancarlo requeriría `npm run build && node dist/server/entry.mjs` (Astro standalone SSR) o un staging accesible. El baseline **unitario + integración local** es el que corre con `npm test`; el **baseline de navegación (playwright + axe)** se difiere a una fase posterior del Plan Maestro cuando haya servidor disponible.

Los tests que **declaran configuración Playwright** sí se cargaron en `npm test` (por ejemplo `e2e-portal-ux-playwright.test.mjs`, `kh11-r1-adenda-playwright.test.mjs`, `kh12-routes-playwright.test.mjs`) — pasan como "config valid" sin lanzar navegador.

## Estado de superficies / contratos críticos cubiertos por el baseline

| Área | Test(s) que la cubren | Resultado |
|---|---|---|
| Rutas + checkout (KH-12) | `kh12-routes-core.test.mjs`, `kh12-routes-endpoints.test.mjs`, `kh12-phase2b-commerce.test.mjs`, `kh12-phase2c-store-integration.test.mjs` | **PASS** |
| Portal auth (S12) | `portal-auth.test.mjs`, `portal-layout-security.test.mjs` | **PASS** |
| ACL / private storage | `downloads-acl.test.mjs`, `evidencias-acl.test.mjs`, `private-storage.test.mjs` | **PASS** |
| KH-13 editorial (concurrente) | `kh13-build-guards.test.mjs`, `kh13-editorial-core.test.mjs`, `kh13-workflow-acl.test.mjs`, `kh13-verify-gate.test.mjs`, … | **PASS** (16e9381 aplicado) |
| KH-11 acompañamiento | 11 archivos `kh11-*` + `kh11-jitsi-meeting-notifications` + 3 e2e | **PASS** |
| KH-10 actores/anclas | `kh10-actores-anclas.test.mjs`, `kh10-editor-actores.test.mjs`, `kh10-roles-reflejo.test.mjs`, `kh10-vocabulario-normativo.test.mjs` | **PASS** |
| KH-09 aliados / RAG-HA | `kh09-aliados-licencias-comunidad.test.mjs`, `kh09-ob3-rag-ha.test.mjs` | **PASS** |
| Contratos UX (S04 ficha) | `recurso-comunidad-tabs.test.mjs`, `ficha-*` (5 archivos) | **PASS** |
| Contratos UX (S06 aula) | `aula-minimal-ux.test.mjs`, `lesson-structure.test.mjs`, `campo-10-pasos-schema.test.mjs` | **PASS** |
| Nginx security headers | `nginx-config.test.mjs` | **PASS** |
| HMAC / signatures | `hmac.test.mjs` | **PASS** |
| Certificados | `certificates.test.mjs` | **PASS** |

## Contratos P0 y su evidencia de baseline

| Contrato | Riesgo asociado | ¿Cubierto por baseline? |
|---|---|---|
| IX04 (`iniciar_ruta`) | **R02 P0** — no gatea viabilidad | El baseline **confirma** la ausencia: `kh12-routes-core.test.mjs` no tiene assertion de readiness (sólo de autenticación + ownership). I0.5-01 debe **añadir** un test nuevo. |
| IX03 (checkout) | D-KH12-08 (ADR-010 no nesting + readiness) | Cubierto por `kh12-phase2b-commerce.test.mjs` — PASS. |
| IX11 (descarga) | ACL | Cubierto por `downloads-acl.test.mjs` — PASS. |
| IX12 (consentimiento) | Parcial backend | Cubierto por `private-storage.test.mjs` (backend). UI revocación **no existe** (ver V14 en REC-02). |

## Consecuencias para G014-1

Las 4 condiciones de cierre quedaron:

1. **Promotor resuelve DEC-EXP=E, DEC-IDS=B, DEC-SCOPE=A** — ✅ Cumplida (ver `REC-06-Decisiones.csv`, filas DEC-EXP / DEC-IDS / DEC-SCOPE con `decision="APROBADA"` y `fecha=2026-12-07`).
2. **Constancia G014-0 registrada** — ✅ Cumplida (ADR-014 status: `Aceptada — G014-0 constancia promotor (2026-12-07)`).
3. **I0-00 baseline ejecutado y `I0-00-BASELINE.md` archivado** — ✅ **Esta documento**.
4. **I0.5-01 aprobado como pre-IDS obligatorio** — ✅ Autorización registrada en `REC-06-Decisiones.csv` fila `I0.5`. Cambio de código pendiente autorización específica en KH-14.2.

**Transición**: `G014-1 CONDICIONAL` → `G014-1 PASS (con evidencia)`. Cierre formal en `REC-06-Acta.md`.

## Notas y advertencias residuales

- **Discrepancia engine**: Node 22 usado vs. `>=26` declarado. Docker es `node:26-alpine`. En el Plan Maestro, correr `npm test` también contra Node 26 (staging) para confirmar paridad.
- **1 test con dependencia externa** (`e2e-integrations.test.mjs`) falla por entorno; no es regresión. Si se introduce credencial sandbox en CI, puede pasar. El Plan Maestro decidirá si marca como `skip if no env` explícito.
- **KH-13 concurrente**: se registró pero no interfiere. `119a9e1` sigue sin subir a `origin/main`; se recomienda push atómico en un commit KH-13 propio antes del próximo ciclo KH-14.
- **`.tmp-kh14-1/`** era directorio de trabajo no versionado (misma política que `.tmp-ux/`). El 2026-12-10 se archivó en `/home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-1/`; los manifiestos sin datos personales de la migración de estudio quedaron versionados en `docs/kh-studio-unificacion/`.

---

## Anexo — Comandos reproducibles

```bash
# Reproducible desde cualquier checkout con node >=22 (idealmente 26)
git rev-parse HEAD                          # → 119a9e1…
sha256sum package-lock.json                 # → 7855f86d…
sha256sum strapi/package-lock.json          # → 4982f165…
npm ci                                      # instala desde lockfile
npm test                                    # 418 tests; esperar 417 pass + 1 fail e2e externo
# Verificadores staging (no correr sin entorno aislado):
#   node scripts/verify-kh01-staging.mjs … node scripts/verify-kh13-staging.mjs
```
