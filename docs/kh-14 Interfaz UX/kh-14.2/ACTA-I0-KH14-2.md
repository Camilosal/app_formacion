# ACTA-I0 — KH-14.2: verificación del paquete, baseline ejecutado y ajustes

**Iwagé Conocimiento · 2026-12-07 · Capa de interpretación y acta (no reescribe PM-00…PM-10 v0.1.0 ni REC-02)**
Commit de trabajo fijado: `ce872ee3be071393f94f407091f963aee7e9233a`. Autorización: AUT-I0-14.2 expresa del promotor (entorno aislado, sin modificar producción).

## 1. Verificación del paquete documental

- MANIFEST.sha256: **16/16 OK** contra el árbol de trabajo.
- Matrices: PM-02 16 épicas; PM-03 40 HU únicas (esfuerzos M:23 L:16 S:1), épicas válidas, referencias sin huérfanas; PM-04 61 aristas todas válidas, **DAG acíclico confirmado**; PM-05 135 IDs = conjunto exacto de REC-02, coincidentes con la transcripción de `81999ca`; PM-01 cubre las 17 superficies con HU primaria existente y distinta.
- CSVs con ancho constante y sin duplicados (csv.reader).

## 2. Contraste con el estado actual del repositorio

- Evidencia (`estado_evidencia` REC-02): **sin deriva** entre `81999ca` y `ce872ee` (OBS 112, NV 17, NOT_RUN 6) — la matriz fuente no cambió; las corridas de baseline se registran en `BASELINE.md` y `../I0-00-BASELINE.md`, no reetiquetan REC-02.
- Clasificación: **8 IDs con corrimiento** por la reclasificación del promotor publicada en `ce872ee` (I0.2): IX13 Crear→Adaptar; K10/K12/K13 Crear→Adaptar; V17 Diferir→Adaptar; V18 Diferir→Reutilizar; AX13 y D014-10 Crear→**Adaptar (parcial)**. PM-05 conserva las columnas `*_original` de `81999ca` por diseño; la interpretación vigente es la de `../REC-06-Acta.md` + `../REC-06-Decisiones.csv`.
- Archivos candidatos del backlog: verificados; los rutas existen (`src/pages/api/mi-aprendizaje/rutas.ts`, `src/components/ui/StatusBadge.astro`, `src/styles/tokens.css`, `src/lib/kh12-routes-core.mjs`, `src/lib/kh12-commerce-core.mjs`, tokens IC-UX-004). Dos falsos negativos eran artefactos del regex de verificación (`package.json`, `tokens.json`), no huecos del plan.
- Inventarios corregidos: 93 archivos de prueba (no ~90), 47 componentes `.astro` (no 26), 36 content-types Strapi ✓, 10 verificadoras staging, 10 specs Playwright.

## 3. Decisiones del promotor registradas (2026-12-07)

| Gate/Decisión | Estado | Evidencia |
|---|---|---|
| G014-0 (ADR-014 aceptada) | **FIRMADA** (reafirmada en este ciclo) | `../ADR-014-…md` status; `../REC-06-Decisiones.csv`; mensaje promotor 2026-12-07 |
| DEC-EXP = E | **FIRMADA** — con precisión: solo K11 difiere subsistema; metodología E-C-P-E-I-S transversal | `../REC-06-Decisiones.csv` |
| DEC-IDS = B | **FIRMADA** — módulos locales en Astro | idem |
| DEC-SCOPE = A | **FIRMADA** — plan integral I0–I5, gates incrementales | idem |
| AUT-I0-14.2 | **CONCEDIDA y EJECUTADA** — baseline en worktree `ce872ee`, producción no modificada (solo GETs) | `BASELINE.md` |
| AUT-I0.5 | **APROBADA como programación P0**; ejecución sigue bloqueada (requiere G014-1 + autorización específica del alcance) | PM-00, `../REC-06-Decisiones.csv` |
| G014-1 | **PROPUESTA DE CIERRE: PASS** (ver §5) | esta acta + `BASELINE.md` + `../REC-06-Acta.md` |
| G014-2 | **PENDIENTE** — aprobar plan/costos/estimaciones revisadas es decisión separada del promotor | PM-09 |

## 4. Resultado del baseline en una línea por capa

Técnica PASS (build 22.7 s) · contratos 417/418 (1 FAIL de entorno preexistente) · navegador 85 PASS / 13 FAIL = 5 defectos D-01…D-05 (3 de deriva de datos en el catálogo/ficha viva, 1 de selector obsoleto ante cambio deliberado de UI, 1 de a11y real en `/operacion/recursos`) / 22 SKIP por cuenta de prueba inexistente · visual 10 superficies × 4 anchos PASS, 5 gates de sesión verificados, 2 NA · rendimiento: laboratorio registrado, campo = NA sin telemetría · a11y: axe 0 violaciones en 9 superficies públicas, 2 defectos con evidencia (D-05, D-06). Detalle completo en `BASELINE.md`.

## 5. Propuesta de cierre G014-1

Condiciones PM-09 para G014-1:
1. REC normalizado → ✓ (`81999ca`, verificado estructuralmente en §1).
2. DEC E/B/A firmadas + G014-0 → ✓ (§3).
3. BASELINE.md aceptado → **en manos del promotor** (`BASELINE.md` + esta acta; ningún PASS declarado por ausencia de ejecución).
4. P0 (R02/I0.5-01) programado → ✓ (HU-01-01…03 en PM-03; regla anti-regresión en `../REC-06-Acta.md`).

**Propuesta: G014-1 = PASS** al aceptar el promotor este acta y `BASELINE.md`. El PASS autoriza *presentar* G014-2 y *planificar* I0.5; no autoriza ejecutar I0.5, IDS ni despliegues (AUT-I0.5 de ejecución y G014-2 siguen pendientes).

## 6. Ajustes al Plan Maestro propuestos (capa de interpretación; no reescriben v0.1.0)

| ID | Ajuste | Impacto en PM |
|---|---|---|
| AJ-07 | Alinear §9 de PM-01 y `disposicion` de PM-05 con la reclasificación vigente (`ce872ee`): K10/K12/K13/IX13/V17 = Adaptar sobre `metadata_json` + hitos-proyecto; **solo K11** excluido por requerir subsistema; V18 = Reutilizar | PM-01 §9, PM-05 (8 filas), historias HU-11-*/HU-09-* que heredan la exclusión amplia |
| AJ-08 | Registrar HU-00-01, HU-00-02 y HU-00-03 como **Ejecutadas 2026-12-07** con evidencia `BASELINE.md` (no cambia su esfuerzo M; la ejecución fue de una sesión, la revisión humana sigue) | PM-03 estado (via acta, no editando el CSV v0.1.0) |
| AJ-09 | Nuevas dependencias de prerequisites: (a) **cuenta de prueba de estudiante en staging** — desbloquea 22 skips, V06/V08/V13/V15 y capturas autenticadas; (b) **entorno staging levantado** — desbloquea `verify-kh*`, Wompi sandbox y el FAIL-entorno de `e2e-integrations`; (c) **fixtures/conjuntos de datos congelados** — D-01…D-03 fallan por deriva del catálogo vivo | PM-04 (3 aristas/nodos previos), PM-06, GI05 |
| AJ-10 | EP-14 recibe deuda concreta desde I0: D-05 (`/operacion/recursos` aria-allowed-attr/aria-required-children) y D-06 (S05 label-content-name-mismatch). Ninguna superficie pública adicional viola axe en laboratorio | PM-08, HU-14-01/02 |
| AJ-11 | Rendimiento: LCP laboratorio > 2.5 s en S01/S04 por TTFB SSR sin caché; confirmar que el presupuesto EP-14 se mide contra nginx+caché de campo, no contra este laboratorio crudo | PM-06 §No funcionales |
| AJ-12 | Inventario real (47 componentes, 93 archivos de prueba): la afirmación "26 componentes" de PM-01 se corrige; EP-03 planifica sobre el inventario real | PM-01 §1, PM-02 EP-03 |

## 7. Lo que NO se hizo (límites de la autorización)

Sin cambios en `src/`, `tests/`, `scripts/`, `strapi/`, configuraciones o contratos. Sin ejecutar I0.5 ni IDS. Sin despliegues ni levantamiento de staging. Sin tocar producción: el proceso preview fue local (127.0.0.1:4499) y las llamadas fueron GET de solo lectura. La concurrencia KH-13 se manejó así: los dos archivos sucios al iniciar (`docker-compose.staging.yml`, `scripts/kh11-staging/README.md`) no fueron tocados ni commiteados por esta sesión — la propia sesión KH-13 los publicó después en `2f22827`/`777e8d7`/`2911ac2`, sin afectar `src/`, `tests/` ni lockfiles; el commit de trabajo del baseline quedó fijado en `ce872ee` (ver BASELINE.md §0). Los artefactos pesados de evidencia (45 PNG, 21 MB; logs crudos en `/tmp`) no se versionan; quedan reproducibles con §9 de `BASELINE.md`.
