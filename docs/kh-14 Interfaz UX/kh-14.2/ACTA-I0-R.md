# ACTA-I0-R · KH-14.2 — Incremento de saneamiento de la suite (D-01…D-06)

- **Fecha:** 2026-12-07 · **Base:** `2e2286c` (main tras cierre documental de I0) · **Rama de trabajo:** `kh14.2-i0r` (worktree aislado, merge `--no-ff`)
- **Autorización:** el promotor aprobó la **opción A** de la revisión de I0-00: "I0-R Saneamiento" con alcance acotado a los defectos D-01…D-06 del `BASELINE.md`, antes de G014-2. Fuera de ese alcance no se tocó código funcional, datos, contratos ni despliegues.

## 1. Causa raíz por defecto (Fase 1 de depuración sistemática)

| ID | Causa raíz verificada con evidencia | Tipo |
|---|---|---|
| D-01 | `explorar.astro` renderiza la sección editorial `section[aria-labelledby="explorar-rutas-title"]` ("Rutas de conocimiento aplicado") con tarjetas `a.ui-card` fuera de los grupos por categoría; la spec contaba **toda** tarjeta de `main`. Tarjeta huérfana identificada: `/rutas/implementar-mi-meliponario` | Prueba (aserción que no conoce el bloque destacado) |
| D-02 | El chip `v1.0.0` visible vive en `article.ui-card[aria-label="Versión del recurso"]` (sidebar del rediseño), no en `versions-title`/`provenance-title`; la lista blanca de la spec quedó desactualizada | Prueba (selector obsoleto) |
| D-03 | Las tarjetas laterales del rediseño (Favoritos, Compartir recurso, Versión del recurso) no llevan encabezado visible: se nombran con `aria-label`. La spec exigía icono a toda tarjeta, incluidas las que no tienen encabezado | Prueba (invariante mal formulada) |
| D-04 | `.ui-button-ghost` ya no existe en la ficha (0 ocurrencias) y `share-title` desapareció: el enlace con `<code>` vive dentro de `#share-modal` (cerrado, excluido por el helper de visibilidad). Además subsistía una aserción a un `h2 "Compartir"` que hoy es `h2#share-modal-title "Compartir este recurso"` dentro del modal | Prueba (diseño vigente ≠ spec) |
| D-05 | `operacion/recursos/index.astro`: `div[role="tablist"]` con botones **sin `role="tab"`** → axe: `aria-selected` no permitido en button genérico (`aria-allowed-attr`) e hijos requeridos `tab` ausentes (`aria-required-children`). Reproduced con nodos exactos en preview local | **Producto (a11y)** |
| D-06 | El botón "Ver detalle del paso N" de `rutas/[slug].astro` usaba `<span aria-hidden="true">ⓘ</span>`: axe cuenta el glifo como texto visible y "ⓘ Detalle" no está contenido en el nombre accesible → `label-content-name-mismatch`. **Corrección al baseline:** la violación no provenía del campo "nombre" del formulario de checkout (carece de etiqueta pero no gatillaba esta regla); evidencia en `.tmp-kh14-2/evidencia/d06-axe-nodos.json` (5+ nodos, mismo patrón) | **Producto (a11y)** |

## 2. Correcciones aplicadas

- **Producto (2 toques mínimos):** `role="tab"` en los botones del tablist de filtros (`src/pages/operacion/recursos/index.astro`) y sustitución del glifo `ⓘ` por un SVG inline `aria-hidden` (`src/pages/rutas/[slug].astro`). Commit `293cc24`. Ningún contrato, ruta de API ni comportamiento cambió.
- **Pruebas (2 specs):** `explorar-filters.spec.ts` (las rutas destacadas entran a la cuenta como bloque conocido) y `ficha-verificacion.spec.ts` (whitelist de versión, tarjetas `aria-label`, medición de contraste con el modal de compartir abierto, encabezados vigente). Commit `1065e5b`. Los refuerzos preservan la intención original de cada aserción; no se eliminó ninguna cobertura.
- **D-04 adicional:** hallazgo nuevo durante la verificación — la aserción `h2 "Compartir"` estaba igualmente obsoleta; se actualizó a botón `Compartir recurso` + encabezado del modal `Compartir este recurso`.

## 3. Verificación (entorno aislado, mismo protocolo que I0)

| Capa | Antes (I0-00) | Después (I0-R) |
|---|---|---|
| `npm run build` | OK 22.7 s | OK 9.4–11.1 s |
| `npm test` (418) | 417 PASS / 1 FAIL entorno | **418 PASS / 0 FAIL** (el fallo de `e2e-integrations` dependiente de Reservas externo no se reprodujo; se mantiene como Flaky-entorno bajo observación) |
| Playwright 10 specs × 3 viewports | 85 PASS / 13 FAIL / 22 SKIP | **98 PASS / 0 FAIL / 22 SKIP** (5.4 min) |
| axe `/operacion/recursos` (sesión operativa) | 2 violaciones | **0 violaciones** |
| axe S05 `/rutas/implementar-mi-meliponario` @1280 | 1 violación | **0 violaciones** |

Los 22 SKIP persisten por la cuenta de estudiante de prueba inexistente (AJ-09a) — no es un retroceso.

## 4. Límites y gobernanza

- Worktree desechable; producción (`formacion_web`) no fue tocada ni Redeployada: los fixes viven en `main` tras el merge; el despliegue queda sujeto a los procedimientos autorizados de cada gate.
- No se modificaron datos de Strapi, lockfiles, `nginx/`, `docker-compose*` ni `scripts/`.
- El `BASELINE.md` se conserva como registro histórico; esta acta es su capa de interpretación fechada (regla de no reescritura retrospectiva).
- Trazas de diagnóstico: `.tmp-kh14-2/diag-d06.mjs`, `.tmp-kh14-2/diag-saneamiento.mjs`, `.tmp-kh14-2/evidencia/d06-axe-nodos.json`, logs `/tmp/kh14r-*.log`.

## 5. Efecto sobre gates

- La condición PM-06 "suite acordada verde" queda **alcanzada de hecho** sin exenciones: el PASS de G014-1 propuesto en el ACTA-I0 se refuerza con este saneamiento.
- G014-2 (aprobación del Plan Maestro v0.1.0 + autorización I0.5) puede firmarse sobre base sana. AJ-09a (cuenta de estudiante) y AJ-09b (staging) siguen pendientes como prerequisitos de GI05/GI2, no de G014-2.
