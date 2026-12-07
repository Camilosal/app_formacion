# ACTA-I0.5 · KH-14.2 — Estabilización P0 de viabilidad de rutas (HU-01-01 · HU-01-02 · HU-01-03)

Plantilla de acta por franja de `PM-09-Gates-Actas.md`. Toda afirmación de esta acta apunta a un archivo de
`evidencias/` reproducible con el comando indicado.

## 0. Identificación

- **Gate evaluado:** GI05 (Técnica + QA + promotor, PM-09).
- **Fecha:** 2026-12-07.
- **Responsable de ejecución:** sesión KH-14.2 (esta acta). **Aprobador:** el promotor (firma en §9).
- **Autorización vigente:** «Se autoriza **exclusivamente** el incremento I0.5 — Estabilización P0 de viabilidad de rutas», con los prerequisitos P1…P6 y la ejecución de HU-01-01, HU-01-02 y HU-01-03.
- **Base exacta de intervención:** `ff20fecae4aaff4ebbe46b617a3501e28f16a2ab` (= `origin/main` al iniciar).
- **Aislamiento:** worktree `.kh1405-wt`, rama **`kh14.2-i05`**. El árbol principal y su trabajo concurrente KH-13 no fueron tocados ni comiteados por esta sesión (P1).

## 1. Prerequisitos exigidos antes de modificar código

| # | Mandato | Resultado | Evidencia |
|---|---|---|---|
| P1 | Fijar commit exacto y aislar KH-13 | **Hecho y verificado dos veces.** Base `ff20fec`. Al capturar la línea base, `main` local llevaba 7 commits KH-13 sin publicar; tras el push, `origin/main` (= `c5926c9`) ya había publicado 11 commits sobre esa base y `main` local conserva 3 más (`43a3b53`, `0678b7a`, `a81a3da`). Todos tocan solo `docs/kh-13/` y `tests/kh13-evidence-table.test.mjs`: intersección **vacía** con el diff de I0.5 y `git merge-base origin/main kh14.2-i05` = `ff20fec` | `evidencias/i0.5/diff-atribuible-2026-12-07.txt` (addendum de traslape) |
| P2 | Registro HU-00-01…03 y documentación de I0-R | **Hecho.** Capa fechada nueva `PM-11-Registro-Ejecucion.md` (no se reescribió el paquete v0.1.0, conforme a AJ-08) | `PM-11-Registro-Ejecucion.md` §1–§2 |
| P3 | Staging aislado + datos de prueba + cuenta de estudiante | **Hecho con límite explícito** (§5.3). Servidor SSR real del worktree contra Strapi/Redis/SMTP/Qdrant simulados, 3 rutas sembradas y **cuenta de estudiante real** creada por magic link (correo capturado → token consumido → cookie de sesión) | `evidencias/i0.5/v06-runtime-2026-12-07.txt` |
| P4 | Verificar discrepancia Node ejecutada vs declarada | **Confirmada y medida:** host v22.23.4 / npm 10.9.9 vs `engines.node >=26.0.0` vs contenedor `formacion_web` v26.14.0 / npm 11.21.3 (`Dockerfile FROM node:26-alpine`) | `evidencias/i0.5/entorno-node-2026-12-07.txt` |
| P5 | Archivar evidencias de la línea base | **Hecho.** `evidencias/i0-00/` (build, contratos 418, navegador 85/13/22, listado de 22 SKIP), `evidencias/i0-r/` (422/422, 98/0/22, D-07 x3 + inyección Redis) e `evidencias/i0.5/` (9 archivos + 3 scripts versionados en `i0.5/scripts/`, para que la capa de navegador sea reproducible desde la rama). Índice con SHA-256 y comando de origen | `evidencias/README.md`, `evidencias/i0.5/scripts/README.md` |
| P6 | Registrar el riesgo del correo de bienvenida sin Redis | **Registrado sin ampliar el alcance** (R-I05-01). No se implementó cola de reintento ni persistencia del despacho | `PM-08-Riesgos-Decisiones.md` addendum I0.5 |

## 2. Regla única autorizada de viabilidad (HU-01-01)

`evaluateRouteLaunchReadiness({ ruta, etapas, reservasCatalogBySlug, reservasDegraded })` en
`src/lib/kh12-routes-core.mjs` es ahora **la única** fuente de la decisión de inicio. Devuelve
`{ iniciable, unknownState, blockers[], warnings[], derechosRequeridos[], stats }`. UI y API consumen la
misma función: no hay segunda implementación ni cálculo de permiso en la capa de interfaz (hay guarda que lo
verifica, §4).

Diferenciación exigida por la autorización:

| Dimensión | Códigos | ¿Bloquea? |
|---|---|---|
| `estructura` | `ruta_no_encontrada`, `ruta_sin_nodos`, `nodo_hijo_sin_referencia`, `externo_sin_slug`, `nodo_tipo_invalido` | Sí, si el nodo es `criticidad: 'obligatorio'` |
| `estado_editorial` | `ruta_estado_<estado>`, `hijo_no_publicado` (retirado, borrador, revisión…) | Sí (obligatorio) |
| `madurez` | `madurez_experimental` | Sí (la ruta experimental no se inicia) |
| `disponibilidad` | `externo_grupo_2c`, `externo_no_disponible` | Sí (negativo **confirmado** por el catálogo) |
| `desconocido` | `estado_editorial_desconocido`, `hijo_estado_desconocido`, `disponibilidad_desconocida`, `externo_fuente_ausente` | Sí (fail-closed) y marca `unknownState: true` para no afirmar «no existe» cuando no se pudo confirmar |
| dependencias **opcionales** (`criticidad: 'recomendado'`) | los mismos códigos, en `warnings` | **No** bloquean |
| **derechos de acceso** (`acompanamiento`) | `derechosRequeridos[]` (advisory) | **No** bloquean el inicio (viaje modular, D-KH12-04): informan |

Un proyecto **ya iniciado no se re-gatea** (D-KH12-08.3): el endpoint devuelve el proyecto activo sin
reevaluar, y la ficha muestra «Proyecto activo».

## 3. Gate server-side y contratos (HU-01-02)

- `POST /api/mi-aprendizaje/rutas` (`action: 'iniciar_ruta'`) evalúa la regla **antes de cualquier
  escritura**. Respuesta de bloqueo: **HTTP 409** con
  `{ ok: false, code: 'ped01_readiness_required', error, blockers: [{ dimension, code, message, nodoCodigo? }], unknownState }`.
- Orden verificado: autenticación (401 `auth_required`) → evaluación → re-chequeo de proyecto existente →
  creación. No hay escrituras parciales: `proyectos-usuario` y `hitos-proyecto` quedan en cero tras el 409.
- Idempotencia: reintento sobre ruta viable → 200 con `created: false`, un solo proyecto; carrera dentro de
  la misma instancia → sin duplicados (re-chequeo server-side).
- Contrato reutilizado, no duplicado: `validateRouteStructureAndReadiness`, hidratación de derechos y
  PED-01 de KH-12 siguen intactos (13/13 en `evidencias/i0.5/contratos-adr010-kh12-2026-12-07.txt`).

## 4. Interfaz mínima de comunicación del bloqueo (HU-01-03)

Solo lo necesario para comunicar el bloqueo, sin tokens, sin componentes IDS y sin nuevos estados visuales:

- **Render (SSR)** en `src/pages/rutas/[slug].astro`: panel `#ruta-bloqueo` (`role="alert"`, `tabindex="-1"`)
  con el motivo (hasta 3, texto del servidor), alternativas reales (recursos/rutas relacionados o
  `/explorar` + `/rutas`) y el botón de inicio **deshabilitado** con `aria-disabled="true"` y
  `aria-describedby="ruta-bloqueo"`.
- **Cambio de estado entre render y clic** (caso V06): el `409` del API **prevalece**. Esto exigió un ajuste
  mínimo adicional, encontrado con evidencia y no de pasada: el handler genérico re-habilitaba el botón tras
  cualquier error, de modo que la UI invitaba a reintentar una acción ya denegada y no comunicaba el bloqueo
  más que como texto rojo (diagnóstico en `evidencias/i0.5/hu03-navegador-axe-2026-12-07.txt`, notas finales).
  Hoy, ante `ped01_readiness_required`, la acción queda deshabilitada, se lista el motivo devuelto por el
  API, aparecen las salidas y el foco va al aviso (`#ruta-bloqueo-api`). Los errores transitorios conservan
  el comportamiento anterior (aviso en `#msg-iniciar-ruta` y botón recuperado).
- `#msg-iniciar-ruta` mantiene `role="status" aria-live="polite"` para el feedback del intento.

## 5. Pruebas y resultados (PASS / FAIL / NOT_RUN / NA)

### 5.1 PASS

| Capa | Resultado | Evidencia |
|---|---|---|
| Regla única + endpoint + guardas (node --test) | **15 / 15 PASS** | `evidencias/i0.5/hu01-hu02-unidades-2026-12-07.txt` |
| Escenario V06 en runtime SSR aislado | **9 / 9 PASS** | `evidencias/i0.5/v06-runtime-2026-12-07.txt` |
| Contratos ADR-010 / KH-12 / auth reutilizados | **13 / 13 PASS** | `evidencias/i0.5/contratos-adr010-kh12-2026-12-07.txt` |
| Regresión completa `npm test` (4 corridas) | **444/444**, 443/444 (1 FAIL = D-08, §6), **444/444**, **446/446** (corrida final con el diff completo) | `evidencias/i0.5/regresion-npmtest-2026-12-07.txt` |
| `npm run build` | **exit 0** (build de verificación y build final reconstruido tras el experimento de rollback) | `/tmp/kh1405-build-final.log` |
| Navegador + axe de la interfaz nueva (320/390/768/1280) | **0 violaciones axe** en las 16 mediciones (4 superficies × 4 anchos) y **todas las aserciones de comportamiento en PASS**; incluye el panel de bloqueo revelado tras el 409 | `evidencias/i0.5/hu03-navegador-axe-2026-12-07.txt` |
| Suite Playwright contra preview del dist de I0.5 (:4501) | **98 PASS / 0 FAIL / 22 SKIP** — idéntico al estado aceptado de I0-R | `evidencias/i0.5/playwright-preview-2026-12-07.txt` |

### 5.2 Condiciones del enunciado, cubiertas una a una

| Exigencia del promotor | Cómo se verificó |
|---|---|
| Reutilizar contratos ADR-010 y KH-12 | §3 y 13/13 de contratos; ningún enum ni content-type nuevo |
| Única regla autorizada de viabilidad | §2; guarda textual que exige `evaluateRouteLaunchReadiness` en API y ficha |
| Gate antes de crear proyectos de usuario | unidades 9–12 + runtime 3–4 (cero escrituras tras 409) |
| Diferenciar obligatorio/opcional, disponibilidad y derechos | §2 (blocking por `criticidad`, `disponibilidad` vs `desconocido`, `derechosRequeridos` advisory) |
| Rutas viables e inviables | runtime 1–4, 7–9 |
| Peticiones directas al API | runtime 3 (POST sin UI), unidad 10 |
| Cambios de disponibilidad | runtime 8 (reparar hijo → iniciable) y §4 (409 post-render en navegador) |
| Idempotencia | runtime 7 (201 → 200 `created:false`), unidad 12 |
| Ausencia de escrituras parciales | runtime 3 y 4 (`proyectos-usuario`/`hitos-proyecto` en cero) |
| Rollback no reintroduce inicio sin validación | §7 |

### 5.3 NOT_RUN / NA (no son PASS)

- **22 SKIP de Playwright** (flujos de estudiante con `E2E_STORAGE_STATE`): siguen **NOT_RUN**. Desbloquearlas
  exige la pila `docker-compose.staging.yml` con datos de prueba; crear la cuenta contra `formacion_strapi`
  (instancia viva) escribiría datos de producción, fuera de la autorización. → BH-I05-01.
- **`scripts/verify-kh*-staging.mjs` y Wompi sandbox**: **NOT_RUN** (la pila de staging no fue levantada en
  este incremento; P3 se satisfizo con el entorno aislado del harness, no con `docker-compose.staging.yml`).
- **P75 de campo / Lighthouse de campo**: **NA** (sin telemetría de campo autorizada, igual que en `BASELINE.md` §6).
- **Auditoría manual WCAG 2.2 AA con lector de pantalla** (V10): **NOT_RUN** — la evidencia de axe es
  automatizada y complementaria; no se declara cumplimiento AA.

## 6. Defectos y riesgos abiertos (ninguno resuelto dentro de I0.5)

| ID | Riesgo | Responsable / franja propuesta |
|---|---|---|
| R-I05-01 | Correo de bienvenida sin Redis: degrada sin reintento ni persistencia del despacho (HTTP 500 visible). **No se amplió el alcance** | Dominio + Operación · BH-I05-05 |
| R-I05-02 | Ventana de carrera **entre instancias** del gate (evalúa-then-escrive); cerrarla exige restricción única `(subject_key, ruta_conocimiento)` en Strapi, cambio de modelo de datos no autorizado | Dominio + Técnica · BH-I05-02 |
| R-I05-03 | Pruebas verdes en Node 22.23.4 frente a `engines.node >=26.0.0` y `node:26-alpine` en producción | Operación + Técnica · BH-I05-04 |
| R-I05-04 (D-08) | `tests/e2e-portal-ux-playwright.test.mjs:210` lee el aviso del portapapeles sin esperar a condición: FAIL bajo carga de la suite completa, 2/2 PASS aislado. Misma clase que D-07; **no endurecido** aquí | QA · BH-I05-03 |
| — | 22 SKIP de navegador y verificadores de staging | QA + Operación · BH-I05-01 |

## 7. Rollback ensayado (requisito «ningún rollback reintroduce la posibilidad de iniciar una ruta sin validación»)

Experimento destructivo controlado y revertido, documentado en `evidencias/i0.5/guarda-antirollback-2026-12-07.txt`:

1. **Fuentes revertidas a `ff20fec` (solo `src/`) → `node --test` de la suite I0.5:** 5 FAIL, incluidas las
   tres guardas (`el gate de viabilidad precede textualmente a la creación de proyectos-usuario`,
   `la ficha consume evaluateRouteLaunchReadiness…`, `un bloqueo del API deja la acción de inicio inhabilitada…`).
2. **Fuentes revertidas + `npm run build` + runtime V06:** 5 FAIL (4/9 pasan). El API vuelve a aceptar el
   inicio sin validar (201/200 donde debe haber 409) y la ficha no comunica el bloqueo: exactamente el
   defecto P0 que I0.5 cierra, ahora bajo red de prueba.
3. **Restauración verificada por SHA-256** (`api=OK ficha=OK`) y `dist` reconstruido con el código de I0.5.

Las guardas viven en `tests/*.test.mjs`, es decir, dentro del comando `npm test` que el repo usa como
regresión: quitar el gate deja la suite en rojo antes de que el cambio llegue a integrarse. **Limitación
honesta:** la guarda es de orden textual + conductual, no una restricción de base de datos; la garantía
definitiva multi-instancia sigue siendo R-I05-02.

## 8. Decisiones y límites de alcance

- **No** se inició I1; **no** hay tokens de diseño, componentes del IDS, content-types/modelos de datos
  nuevos, ni funcionalidades experimentales. Diff total: 4 archivos modificados (333 inserciones, 24
  borrados) y 2 archivos de prueba nuevos (§1 del documento de diff).
- **No** se tocó producción, `nginx/`, `docker-compose*`, `strapi/` ni lockfiles (SHA-256 idénticos a la
  línea base, ver `entorno-node-2026-12-07.txt`).
- El `BASELINE.md` y las actas I0/I0-R se conservan como registro histórico; esta acta es la capa fechada de I0.5.
- Publicación: el incremento se empuja en la rama **`kh14.2-i05`**, en commits sucesivos sobre la base
  autorizada: `5c080e3` código+pruebas, `2367390` documento+evidencias, `e71f5cb` precisión de publicación,
  `3d51239` scripts de evidencia y este ajuste de registro. **No** se
  fusionó ni empujó `main`: llevaba commits de KH-13 aún no publicados (`43a3b53`, `0678b7a`, `a81a3da`)
  y la sesión concurrente de KH-13 lo siguió avanzando durante esta publicación (**5** commits locales sin
  emitir al verificar esta nota: añade `a124e66`, `1675439`), de modo que empujarlo publicaría trabajo ajeno
  a este ciclo sin autorización. `origin/main` avanzó a `c5926c9` mientras se
  ejecutaba I0.5; la intersección de archivos con este diff es vacía (§1, P1), de modo que la integración
  a `main` es limpia y queda a decisión del promotor.

## 9. Propuesta de cierre GI05 y firmas

**Propuesta: GI05 = PASS con limitaciones.**

- Satisfacen las condiciones de PM-09: G014-1 aceptado, autorización I0.5 expresa, **V06 runtime** verde con
  cuenta de estudiante en entorno aislado, pruebas negativas y positivas, regresión (446/446) y **rollback
  no regresivo** ensayado con red de prueba.
- Las limitaciones (§5.3 y §6) quedan explícitas: 22 SKIP NOT_RUN, staging `docker-compose` no levantado,
  R-I05-01…04 abiertos y runtime de pruebas en Node 22.
- Conforme a PM-09, NOT_RUN no cuenta como PASS; por eso la propuesta es «con limitaciones» y no PASS pleno.
- **I1 permanece bloqueado hasta que el promotor firme esta acta** (PM-09: «I1 exige GI05 verde»).

| Rol | Nombre | Decisión | Fecha |
|---|---|---|---|
| Técnica KH-12 | (sesión KH-14.2) | PASS con limitaciones propuesto | 2026-12-07 |
| QA | pendiente de firma | — | — |
| Promotor | pendiente de firma | — | — |

Ciclo detenido aquí: no se inicia I1 ni ninguna otra franja hasta la revisión del promotor.
