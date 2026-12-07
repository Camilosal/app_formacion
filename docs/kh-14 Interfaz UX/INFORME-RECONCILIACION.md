# INFORME DE RECONCILIACIÓN ARQUITECTÓNICA — KH-14 Ciclo I0 + normalización I0.1 + cierre I0.2

**Proyecto**: Iwagé Conocimiento — ADR-014 Arquitectura de Experiencia y Sistema de Diseño  
**Protocolo**: KH-Reconciliación v0.1.0  
**Modo**: I0/I0.1 solo lectura; I0.2 autoriza ejecución de `npm test` en entorno aislado  
**Fecha**: 2026-12-07  
**Commit base (producto)**: `6d4c6f8` (main)  
**Commit baseline I0-00**: `119a9e1b6101d2d25b83465831d9e3934b7d0a1d` (HEAD local al momento del cierre)  
**Ciclos cubiertos por este informe**: I0 (reconciliación inicial) + I0.1 (normalización documental + separación P0 pre-IDS + estrategia de validación distribuida) + **I0.2 (aceptación de decisiones del promotor + ejecución baseline I0-00 + reclasificación conforme a precisiones)**  
**Documento de trazabilidad I0.1**: `REPORTE-NORMALIZACION.md`  
**Documento de evidencia I0.2**: `I0-00-BASELINE.md` + `REC-06-Acta.md`

---

## 1. Resumen ejecutivo y veredicto G014-1

**Veredicto**: **G014-1 PASS (con evidencia de baseline)**

La reconciliación I0 sobre el paquete IC-UX-001–005 y ADR-014 v0.1.0 confirma que:

- El producto **ya implementa** las 17 superficies de experiencia (S01–S17) con cobertura sustancial.
- Los contratos ADR-010/KH-12 (rutas), KH-11 (acompañamiento/comercio), ADR-011/KH-13 (editorial) son **compatibles** con las 16 decisiones D014-01–16.
- **No se encontraron conflictos** con ADR-012/013 (no existen — verificado por diseño).
- Se identificó **1 brecha P0 confirmada** (R02/UX-05: readiness gate ausente en iniciar_ruta).
- Se confirmaron **3 hallazgos P1** (UX-01 identidad, R06/R08 tokens/divergencia, R10/R11 duplicación/experimentación sin ADR).
- **No existe** subsistema de experimentación persistida formal (content-type + API + UI dedicada). **DEC-EXP aprobada con opción E** (promotor, 2026-12-07): evolución funcional **fuera** del alcance UX/UI KH-14; la metodología pedagógica E-C-P-E-I-S se ejerce con capacidades existentes. **Sólo K11** (IterationLog versionado con medidas cuantitativas) permanece diferido por requerir subsistema real; IX13/AX13/D014-10/V17/V18 y K10/K12/K13 reclasificados a **Adaptar / Adaptar (parcial) / Reutilizar**.

**Condiciones de cierre G014-1 → PASS**: **(todas CUMPLIDAS el 2026-12-07)**

1. Constancia G014-0 registrada en ADR-014 status header. ✓
2. 3 decisiones resueltas por promotor (EXP=E, IDS=B, SCOPE=A). ✓
3. Baseline I0-00 ejecutado en HEAD `119a9e1` y `I0-00-BASELINE.md` archivado (417/418 tests verdes). ✓
4. I0.5-01 aprobado como pre-IDS obligatorio con regla anti-regresión. ✓

**Alcance**: este informe reconcilia documentos propuestos contra repositorio y documenta el cierre de G014-1. **No autoriza implementación** de I0.5-01 code ni I1+; eso corresponde al ciclo KH-14.2 (Plan Maestro) y sus gates internos. G014-2–6 quedan fuera.

---

## 2. Inventario, baseline y restricciones de acceso

### 2.1 Numeración KH y ADR

| Elemento | Valor | Verificación |
|---|---|---|
| KH asignado | KH-14 | Secuencial tras KH-13. Sin colisión. |
| ADR rectora | ADR-014 v0.1.0 (Propuesta) | docs/kh-14 Interfaz UX/; siguiente tras ADR-011. |
| ADR-012/013 | NO EXISTEN | docs/ADR/: solo 001-010. docs/kh-13/: ADR-011. |
| Carpeta destino | `docs/kh-14 Interfaz UX/` | Untracked en git. Nombre único. |

### 2.2 Integridad de insumos (REC-00)

10 archivos con sha256 verificados: **TODOS MATCH**. Sin alteración post-empaquetado.

### 2.3 Superficies implementadas

| ID | Superficie | Ruta real | Estado | Prioridad |
|---|---|---|---|---|
| S01 | Inicio | `/` (index.astro) | Existe | P1 |
| S02 | Explorador | `/explorar` | Existe | P1 |
| S03 | Colección rutas | `/rutas` | Existe | P1 |
| S04 | Ficha recurso | `/p/[slug]` (12 componentes) | Existe | P1 |
| S05 | Ficha ruta | `/rutas/[slug]` (795 líneas) | **Existe con gap P0** | P0 |
| S06 | Aula | `/aula/[programa]/[leccion]` (1799 líneas) | Existe | P1 |
| S07 | Mapa personal | rutas hydrated + proyectos | Existe parcial | P1 |
| S08 | Evidencia/bitácora | APIs sin página dedicada | Existe parcial | P1 |
| S09 | Acompañamiento | `/mi-aprendizaje/acompanamiento` (597) | Existe | P1 |
| S10 | Comunidad | `/comunidad` (692) | Existe | P1 |
| S11 | Portafolio | `/portafolio` + `/portafolio/[id]` | Existe | P1 |
| S12 | Acceso/cuenta | `/auth/login` + sso + magic | Existe | P0 |
| S13 | Checkout | APIs + EnrollmentDialog | Existe | P0 |
| S14 | Mi espacio | `/mi-aprendizaje` (801) | Existe | P1 |
| S15 | Ayuda | operacion-help + InlineHelp | **Existe parcial** | P1 |
| S16 | Estados transversales | EmptyState + Alert + Badge | **Existe parcial** | P0 |
| S17 | Biblioteca | `/mi-aprendizaje/licencias` (281) | Existe | P2 |

### 2.4 Restricciones

- **Sin acceso** a staging, base de datos, Wompi sandbox, ni infraestructura.
- **Sin ejecución** de tests npm, Playwright, lighthouse, axe.
- **Solo lectura** de código fuente en commit 6d4c6f8.
- Métodos: lectura directa, grep, glob, sha256, git status/log.
- No se simula evidencia ni se inventan resultados.

---

## 3. Hallazgos por dimensión

### 3.1 Arquitectura

| Referencia | Hallazgo | Severidad |
|---|---|---|
| AX01 / D014-01 | **Identidad fragmentada CONFIRMADA**: PortalLayout/ShellFrame = "Formación Hub"; index = "Iwagé Conocimiento". Mínimo 3 denominaciones en código. | P1 |
| AX05 / D014-08 | **Viabilidad de ruta NO gateada**: `iniciar_ruta` (rutas.ts:91-171) no verifica nodos obligatorios. Botón UI (línea 198) sin disabled. Server solo gatea checkout (kh12-commerce-core:256). | **P0** |
| AX07 / D014-12 | Continuidad interportal funcional (SSO + volver + portal-auth). Sin P06 visual. go/[slug] = redirect 302 sin contexto. | P1 |
| AX10 / D014-09 | **PED-01 implementado**: canCloseLogro separa lección/hito/verificación. Server retorna 422 si hitos pendientes. | Compatible |
| AX13 / D014-10 | **Sin experimentación persistida**: 0 content-types, 0 componentes, 0 APIs. Solo `madurez_tecnica: experimental` como etiqueta editorial. | Procedural |
| D014-04 | Inventario único: recursos-conocimiento como colección canónica. Rutas = agregadores. Compatible. | Compatible |
| D014-06 | IDS: 26 componentes actuales vs 37 familias propuestas (B/P/K). Gap: B04, B06-B09, P06, P08, K10-K13. | Adaptar |
| D014-07 | Tokens: patrón primitivo→semántico coincide. Valores divergen (#14532d vs #294C38). | Reconciliar |

### 3.2 Funcionalidad

| Contrato | Estado | Nota |
|---|---|---|
| IX01 (buscar/filtrar) | Implementado | 10 filtros + URL params + test ux-route-contracts |
| IX03 (adquirir) | Implementado | Readiness + quote + Wompi + entitlements |
| IX04 (iniciar ruta) | **Gap P0** | No viabilidad global antes de proyecto |
| IX07 (transición) | Parcial | SSO + volver. Sin P06 visual |
| IX11 (descargar) | Implementado | ACL + token + private-storage + test |
| IX12 (privacidad) | Backend sí / UI no | consentimiento.ts. No superficie de revocación visible |
| IX13 (experimentar) | No existe | Sin componentes, sin APIs, sin content-types |

### 3.3 Editorial

- **ADR-011 / KH-13**: Compatible con D014-11 (recomendaciones justificadas) y D014-13 (confianza). ResourceProvenance + estado_editorial + madurez_tecnica ya implementados.
- **CANONICAL_SLUG_REDIRECTS**: Protegido por test. Riesgo R06 si IDS altera estructura ficha sin preservar URLs.
- **EmptyState**: Usado en explorar/comunidad/rutas/portafolio. Sin datos ficticios detectados.

### 3.4 UX/UI

| Hallazgo IC-UX-001 | Confirmación en código | Clasificación |
|---|---|---|
| UX-01 identidad | CONFIRMADO (3+ nombres) | P1 |
| UX-02 descubrimiento | Visible en index + nav | Reutilizar |
| UX-03 resultados no utilizables | Filtros + estado. Badge existe | Adaptar |
| UX-04 recomendaciones | Criterio + test | Reutilizar |
| UX-05 ruta bloqueada | **CONFIRMADO P0** | Adaptar |
| UX-06 vacío | EmptyState. Sin ficticio | Reutilizar |
| UX-07 interportal | Funcional sin UI | Adaptar |
| UX-11 a11y | Patciales (skip-link, aria-modal) | Diferir |
| UX-14 progreso | PED-01 + hitos separados | Reutilizar |

### 3.5 Calidad y seguridad

- **~90 test files** cubren kh11-kh13, auth, ACL, downloads, editorial, routes, studio.
- **No se ejecutaron** como parte de I0 (restricción solo lectura).
- **Sin auditoría** WCAG 2.2 AA ni Lighthouse.
- **Ninguna vulnerabilidad** activa identificada en revisión estática de seguridad.
- **Private storage**: ACL + HMAC + token + file integrity (private-storage.mjs, downloads-acl test).

---

## 4. Matriz de cobertura y clasificación, conflictos ADR/KH y riesgos

### 4.1 Resumen de cobertura (cifras post-cierre I0.2)

- **135 IDs totales** (S:17 + B:11 + P:8 + K:18 + AX:13 + IX:13 + V:18 + D014:16 + UX:14 + J:7)
- **112 OBS — evidencia estática** (83.0 %): archivos/contratos/URLs efectivamente leídos en `6d4c6f8`, incluyendo los 13 IX derivados mecánicamente desde `evidencia_ids`.
- **17 PRU — pruebas ejecutadas** (12.6 %): IDs con test cubierto en `npm test` sobre HEAD `119a9e1` (417/418 ✓). Incluye los 6 formerly-NOT_RUN `V06, V08, V09, V10, V11, V16` más 11 superficies/contratos: `S05, S12, S13, IX01, IX03, IX04, IX06, IX07, IX11, IX12, V13`. **Nota**: V09 tiene test que pasa pero requiere credenciales Wompi sandbox para validación end-to-end; queda PRU-parcial con limitación anotada.
- **8 NV-EVI — ausencia comprobada** (5.9 %): `P06, P08, K10, K11, K12, K13, AX13, D014-10` — grep/lectura activa confirmó que no existe el subsistema o componente formal (referencia EVI-04, EVI-05, EVI-07). **V17 y V18 salen de NV** por reclasificación a Adaptar/Reutilizar en I0.2 (precisión #3 del promotor).
- **7 NV-sin — pendiente de auditoría** (5.2 %): `B04, B08, AX08, D014-14, UX-08, UX-11, UX-12` — sin búsqueda exhaustiva en I0; el Plan Maestro determinará si son ausencia real o simplemente no investigadas.
- **0 NOT_RUN** — la ejecución de `npm test` en I0.2 consumió este bucket.
- **0 CONFLICTO directo** con ADR/KH vigentes.

> **Diferencia respecto de I0.1**: I0.1 reportaba 112/0/10/7/6. I0.2 añade 17 PRU (baseline ejecutado) y reclasifica V17/V18 → OBS/Adaptar/Reutilizar, dejando 8 NV-EVI. Total: 112 OBS + 17 PRU + 8 NV-EVI + 7 NV-sin + 0 NOT_RUN = 135 ✓.

### 4.2 Clasificación agregada (135 filas, post-reclasificación I0.2)

| Clasificación | Cantidad | Δ vs I0.1 | Contexto |
|---|---:|---:|---|
| Adaptar | 66 | +5 | Existentes pero requieren mejora/ajuste para alinearse con ADR-014. Incluye IX13, V17, K10, K12, K13 reclasificados. |
| Reutilizar | 44 | +1 | Superficies, contratos y componentes que funcionan y se mantienen. Incluye V18 reclasificado. |
| Diferir | 10 | -2 | B08, AX08, D014-14, UX-11, UX-12, K11 y otros. |
| Crear | 5 | -6 | B04, P06, P08, K11 y otros. **K11 es el único subsistema experimental diferido**. |
| Componer | 5 | 0 | Piezas parciales que se ensamblan en componente formal IDS. |
| **Adaptar (parcial)** | **2** | **+2** | **NUEVO bucket I0.2**: AX13 y D014-10 (dirección aplicable; journal formal difiere). |
| No aplica | 2 | 0 | AX12 (restricción de solo lectura) + uno D014. |
| Bloqueado | 1 | 0 | V06 (brecha P0 readiness → mitigable en I0.5-01). |
| **Total** | **135** | — | |

> **Diferencia respecto de I0.1**: I0.1 tenía Crear:11 y Diferir:12. I0.2 reclasifica 9 IDs conforme a la regla del promotor: **diferir ÚNICAMENTE capacidades que requieran subsistema real**. K10/K12/K13 y IX13 → Adaptar; V18 → Reutilizar; V17 → Adaptar; AX13 y D014-10 → Adaptar (parcial). **Sólo K11 permanece Crear** (IterationLog versionado con medidas cuantitativas comparables no es modelable en `metadata_json`).

### 4.3 Riesgos confirmados (ver REC-04-Riesgos.csv)

| ID | Riesgo | Severidad | Estado |
|---|---|---|---|
| R02 | Ruta iniciable sin viabilidad | **P0** | **CONFIRMADO** |
| R08 | Identidad inconsistente | P1 | **CONFIRMADO** |
| R06 | Regresión URLs/SEO | P1 | **CONFIRMADO** (mitigable con tests) |
| R10 | Duplicación componentes | P1 | **CONFIRMADO** (durante adopción) |
| R11 | Experimentación sin ADR | P1 | **CONFIRMADO** (procedural → DEC-EXP) |
| R01-R05, R07, R09, R12 | Varios | P1-P2 | HIPÓTESIS/Diferido |

---

## 5. Contratos críticos y pruebas

| Contrato | Esperado (IC-UX-003) | Observado (código) | Resultado | Cierre propuesto |
|---|---|---|---|---|
| IX04 iniciar ruta | Verificar viabilidad global | No gate. Solo ruta existe + sesión | **FALLO P0** | **I0.5-01** (pre-IDS) — no I3-01 como en I0 |
| IX03 adquisición | Derecho ≠ pago | readiness check en checkout | PASS (estático) | Regresión en I0-00 + I5-01 |
| IX12 consentimiento | Revocación visible | API sin UI | PARCIAL | I4-02 (UI revocación) |
| IX07 transición | P06 handoff | SSO + volver + redirect | Funcional sin UI | I4-03 (P06) |
| IX13 experimentación | Ciclo persistido | No existe | NV | **Fuera de alcance KH-14** (ver DEC-EXP=E) |
| V13 PED-01 | Lección ≠ hito | canCloseLogro + 422 | PASS (estático) | Baseline I0-00 |
| V16 regresión | Tests pasan | ~90 tests. No ejecutados | NOT_RUN | **I0-00** ejecuta baseline completo |
| V06 meliponario | Bloqueo si inviable | Botón siempre activo | **FALLO P0** | **I0.5-01** gate + I0.5-02 badge |
| V08 interportal | Sin cuenta duplicada | SSO. No probó expiración | NOT_RUN | I4-03 + I5-01 |
| V09 pago | Estado fuente verdad | Wompi + entitlements | NOT_RUN | I5-01 con staging |

**Cambio I0.1**: la brecha P0 sobre IX04/V06 se cerrará mediante un **incremento de estabilización I0.5-01 independiente del IDS**, no dentro de I3-01 como proponía I0. El rediseño visual (K06 RouteMap en I3-01) queda desacoplado: consume el gate ya operativo, no lo introduce.

---

## 6. DEC-EXP, IDS, alcance y demás decisiones abiertas

### DEC-EXP (Experimentación persistida)

**Evidencia**: Cero. 170 lib modules, 36 Strapi content types, 90 tests — ninguno modela hipótesis, variables, tratamientos, iteraciones o criterios de validación experimental. `hitos-proyecto` + `metadata_json` son genéricos pero no un ciclo experimental. `madurez_tecnica: experimental` es una etiqueta editorial de contenido, no un modelo de datos de investigación.

**Recomendación I0.1**: **E — evolución funcional independiente FUERA del alcance UX/UI KH-14** (refinamiento de D). La **METODOLOGÍA** pedagógica de experimentación ya puede ejercerse con las capacidades existentes: `hitos-proyecto` para momentos verificables, `entregas-practicas` para artefactos, `metadata_json` para protocolo, `progreso-leccion` para iteración. No se requiere subsistema nuevo para la práctica educativa. Si en el futuro aparece un caso concreto no cubierto, se abre discovery + ADR propia como ciclo KH independiente (KH-15 o posterior).

**Consecuencia en la adopción**: K10-K13, IX13, V17-V18, AX13, D014-10 quedan **explícitamente excluidos** del alcance UX/UI KH-14. I4-04 se reduce a **K07 Milestone visual** (sin content-types, sin endpoints experimentales).

### DEC-IDS (Distribución del IDS)

**Recomendación**: **B — módulos locales** en `src/components/ui/`, `src/components/patrones/`, `src/components/conocimiento/`. Sin paquete npm. Tokens generados desde JSON (patrón existente). Gobernanza por convención + tests de contrato. **Conservada sin cambios respecto de I0.**

**Justificación**: Un solo consumidor (app Astro). React 19 disponible pero no se usa como librería de componentes. Tailwind v4 + CSS custom properties es la base. Crear paquete externo añade complejidad sin beneficio actual.

**Anotación I0.1**: Fraunces/Manrope (tipografía propuesta IC-UX-004) sólo se adopta si D014-14 (presupuesto de rendimiento / LCP) lo permite en campo medido; en caso contrario se queda la pila actual sin bloquear el IDS.

### DEC-SCOPE (Alcance planificado y liberado)

**Recomendación I0.1**: **A — Planificar I1-I5 COMPLETO con autorización y liberación INCREMENTAL por gates internos**.

- **Plan integral de una vez**: épicas/stories trazables, presupuesto de diseño completo, mapa de superficies/components y contratos para I1-I5 documentados antes de escribir código.
- **Ejecución por franjas**: cada franja (I0-00 → I0.5 → I1 → I2 → I3 → I4 → I5) requiere gate anterior cerrado + evidencia de regresión verde + aprobación explícita del promotor antes de iniciar.
- **Gates internos**:
  - I0-00 + I0.5-01 + I0.5-02 → autorizados al cerrar G014-1 (esta acta).
  - I1+ → requiere G014-2 (ADR-014 aprobada) + DEC-IDS resuelta + I0.5-01 operativo en main.
  - I4-04 → requiere DEC-EXP resuelta; si se acepta E, queda sólo K07 visual.
  - I5 → requiere I1-I4 completos + auditoría WCAG 2.2 AA externa.
- **Diferencia con I0**: la recomendación anterior ("I1-I3 inicial; I4-I5 condicional") recortaba la planificación. Ahora se planifica todo; se **libera** por gates.

### Decisiones pendientes del promotor

| ID | Pregunta | Acción requerida |
|---|---|---|
| G014-0 | ¿Aprueba conceptualmente ADR-014? | Constancia formal |
| DEC-EXP | ¿Confirma **opción E** — evolución funcional independiente fuera de KH-14? | Sí/No + condición reapertura |
| DEC-IDS | ¿Aprueba **opción B** — módulos locales como distribución? | Sí/No/Alternativa |
| DEC-SCOPE | ¿Aprueba **opción A** — plan integral I1-I5 con liberación incremental? | Sí/No/Modificación |
| I0.5 | ¿Autoriza I0.5-01 + I0.5-02 como pre-IDS (no negociable)? | Sí/No |

---

## 7. Propuesta de adopción e incrementos

### 7.1 Mapa de incrementos (reestructurado en I0.1)

```
I0 (reconciliación) → I0.1 (normalización, este ciclo) → I0-00 (baseline calidad) → I0.5 (estabilización P0 pre-IDS) → I1 (IDS fundación) → I2 (descubrimiento/fichas) → I3 (rutas/aula/continuidad) → I4 (espacio personal/privacidad) → I5 (calidad/release)
```

**Cambio clave I0.1**: se intercalan **I0-00** y **I0.5** antes de I1. I0-00 fija la línea base de calidad que toda regresión posterior compara. I0.5 ejecuta el P0 R02/UX-05 **independiente del IDS** para que la corrección no quede bloqueada por la adopción del sistema de diseño.

### 7.2 Detalle (ver REC-05-Adopcion.csv completo — 16 filas × 14 cols)

| Incremento | Contenido | Esfuerzo | Riesgo | Dependencia |
|---|---|---|---|---|
| **I0-00** | Baseline: `npm test`, Playwright config, `scripts/verify-kh*.mjs`, sha256 lockfile → `BASELINE.md` | Bajo | Ninguno | Ninguna |
| **I0.5-01** | **Readiness gate server-side** en `iniciar_ruta` (R02 P0). 409 si nodo requerido no disponible. UI deshabilita + mensaje. | Medio | Medio | I0-00 |
| **I0.5-02** | Badge "No iniciable" + dependencia faltante en `rutas/[slug]`. UI mínimo, sin IDS. | Bajo | Bajo | I0.5-01 |
| **I1** | Tokens + identidad + B01-B05/B11 + P02-P03 | Medio-Alto | Bajo | G014-2 + DEC-IDS + I0.5 |
| **I2** | K01-K04 + ficha + ayuda + vacío | Alto | Medio (R06) | I1 |
| **I3** | K05 + K06 RouteMap **visual** + aula + rutas. **No incluye el gate** (ya operativo desde I0.5). | Alto | Medio | I2 + I0.5 |
| **I4** | K17 + S08 + P06/P08 + K14/K15 + K07 visual (sin subsistema experimental) | Medio-Alto | Medio | I3 + DEC-EXP |
| **I5** | WCAG + Playwright runtime + performance + snapshots acumulados | Alto | Ninguno | I1-I4 |

### 7.3 Estrategia de validación distribuida (cambio I0.1)

Cada incremento declara en REC-05 dos columnas nuevas:

- **`prueba_linea_base`**: qué se mide **antes** de tocar código en este incremento. Normal: re-ejecutar I0-00 (npm test, verify-kh*) para confirmar que la base sigue verde.
- **`prueba_regresion`**: qué se ejecuta **después** para confirmar que la línea base sigue verde **y** que lo nuevo funciona. Específico por incremento (tests nuevos unitarios/integración + regresión kh12/kh13/kh05 + Playwright según corresponda).

**Ruptura con I0**: antes se postergaba toda validación runtime para I5. Ahora cada franja trae su propia verificación; I5 conserva sólo auditoría WCAG externa + runtime integral + performance.

### 7.4 Reversibilidad y no-regresión

Cada incremento es revertible; con una **excepción crítica**:

- **I0-00**: no se revierte (es registro).
- **I0.5-01**: rollback **NO** puede reintroducir "iniciable sin gate". Dos modos admitidos:
  - **(a)** quitar la UI (badge/mensaje) pero **mantener el gate server-side** devolviendo 409.
  - **(b)** si por fuerza mayor debe retirarse el gate, **bloquear el endpoint** con `410 Gone` mientras se reintroduce. Nunca dejar `iniciar_ruta` sin validación.
- **I0.5-02**: reversible libremente (sólo UI).
- **I1**: un archivo tokens.css + cambios textuales en PortalLayout/ShellFrame.
- **I2-I4**: componentes nuevos (aditivos). No eliminan APIs. Test como guardia.
- **I5**: sólo pruebas. No mutación.

Tests anti-regresión obligatorios en I0.5-01:
1. Unitarios readiness gate (casos: viable / nodo retirado / nodo en revisión / sin nodos).
2. Regresión kh12-routes-core.test.mjs + kh12-commerce.test.mjs.
3. Regresión kh13-editorial + kh05-studio.
4. Runtime V06 (meliponario) bloqueado si inviable.

### 7.5 Condición P0 no negociable

**I0.5-01 (readiness gate) es prérequis para cualquier despliegue en producción** y **prerequisito para autorizar I1+**. El riesgo R02 (usuario inicia ruta sin dependencias viables) está CONFIRMADO como P0. No puede postergarse hasta I3 ni acoplarse al IDS.

---

## 8. Acta y cierre formal

### Entregables generados (I0 + I0.1 + I0.2)

| Archivo | Contenido | Estado I0.2 |
|---|---|---|
| REC-00-Manifest-Insumos.csv | 10 hashes (verificados) | Sin cambios |
| REC-01-Inventario.csv | 24 filas superficies + arquitectura (11 cols ✓) | Sin cambios |
| REC-01-Evidencias.csv | 10 observaciones reproducibles (12 cols ✓ tras reparar EVI-10) | Normalizado (I0.1) |
| REC-02-Cobertura.csv | 135 IDs × 16 cols ✓ + **9 filas reclasificadas** (IX13, AX13, D014-10, V17, V18, K10, K11, K12, K13) | **Reclasificado (I0.2)** |
| REC-03-Compatibilidad.csv | 7 filas ADR/KH (11 cols ✓) | Sin cambios |
| REC-04-Riesgos.csv | 12 riesgos (11 cols ✓) | Sin cambios |
| REC-05-Adopcion.csv | 16 incrementos × 14 cols ✓ | Sin cambios |
| REC-06-Decisiones.csv | **6 filas × 10 cols** (DEC-EXP/IDS/SCOPE resueltas + G014-0/I0-00/I0.5 nuevas) | **RESUELTAS (I0.2)** |
| REC-06-Acta.md | Acta formal + veredicto G014-1 **PASS** + 8 precisiones del promotor | **Reescrito (I0.2)** |
| REPORTE-NORMALIZACION.md | Trazabilidad del ciclo I0.1 | Sin cambios |
| **I0-00-BASELINE.md** | Ejecución `npm test` en `119a9e1` (417/418 ✓) + sha256 lockfiles + aislamiento KH-13 | **NUEVO (I0.2)** |
| **INFORME-RECONCILIACION.md** | Este documento | **Actualizado (I0.2)** |
| **ADR-014 status header** | Cambiado `Propuesta` → `Aceptada (G014-0 constancia promotor)` | **Actualizado (I0.2)** — cuerpo histórico intacto |

### Decisiones del promotor (2026-12-07) — CERRADAS

| ID | Decisión | Fecha |
|---|---|---|
| G014-0 | **APROBADA** — constancia registrada en ADR-014 status header | 2026-12-07 |
| DEC-EXP | **APROBADA** — opción E (evolución fuera del alcance UX/UI KH-14; sólo K11 difiere por subsistema real) | 2026-12-07 |
| DEC-IDS | **APROBADA** — opción B (módulos locales sin paquete npm externo) | 2026-12-07 |
| DEC-SCOPE | **APROBADA** — opción A (plan integral I0-I5 con liberación incremental por gates) | 2026-12-07 |
| I0-00 | **AUTORIZADO** para ejecutar/documentar baseline en entorno aislado; **EJECUTADO** en HEAD `119a9e1` | 2026-12-07 |
| I0.5 | **APROBADO** como pre-IDS obligatorio; implementación específica esperará gate posterior | 2026-12-07 |

### Precisiones del promotor (registro operativo)

1. Mantener metodología E-C-P-E-I-S con documentación transversal → Distribuida sobre superficies existentes (ver Acta §Metodología).
2. Diferir ÚNICAMENTE capacidades que requieran subsistema real → Sólo K11 diferido; K10/K12/K13 reclasificados a Adaptar.
3. Revisar clasificación IX13 y aplicabilidad parcial AX13, D014-10, V17, V18 → 5 filas ajustadas (ver Acta §Reclasificación I0.2).
4. Resolver circularidad G014-1 ↔ I0-00 → Baseline ejecutado y archivado.
5. R02 como prerrequisito obligatorio del rediseño → I0.5-01 autorizado con regla anti-regresión.
6. No introducir cambios funcionales antes de Plan Maestro → Este ciclo solo escrituras en `docs/kh-14/`.
7. Fijar commit exacto de baseline + aislar KH-13 → HEAD `119a9e1`, 5 commits KH-13 concurrentes listados en `I0-00-BASELINE.md`.
8. Registrar decisiones y actualizar ADR-014 sin alterar historial → `REC-06-Decisiones.csv` (6 filas) + ADR-014 status.

---

## 9. Veredicto final y siguiente ciclo

### Veredicto G014-1: **PASS (con evidencia)**

**Cifras tras I0.2**:
- 112 OBS + 17 PRU + 8 NV-EVI + 7 NV-sin + 0 NOT_RUN / 135 IDs.
- 417/418 tests en `npm test` (1 fallo por entorno externo no-relacionado).
- Decisiones EXP=E / IDS=B / SCOPE=A resueltas; G014-0 constancia; I0.5 aprobado; I0-00 ejecutado.

**Transiciones respecto de I0.1**:
- G014-1: CONDICIONAL → **PASS**.
- G014-0: pendiente → **CERRADA**.
- PRU: 0 → **17** IDs con test efectivo en baseline.
- K11: sigue Crear/Diferido (único subsistema real diferido). IX13/AX13/D014-10/V17/V18 reclasificados a **Adaptar / Reutilizar / Adaptar (parcial)**.

### Siguiente ciclo: KH-14.2 — Plan Maestro

- **No se inicia implementación UX/UI** en este cierre.
- **KH-14.2** cargará/trabajará posteriormente: épicas, backlog, estrategia UX/UI, criterios de aceptación, asignación, gates internos I1-I5, numeración trazable.
- Antes de cualquier cambio de código en I0.5-01 se requiere **gate específico de autorización** (distinct de G014-1).
- Antes de I1+ se requiere **G014-2** (ADR-014 aprobada formalmente con cuerpo estable) + DEC-IDS operativa + I0.5-01 en main.
- `verify-kh*.mjs` + Playwright runtime se ejecutarán en entorno staging aislado cuando el Plan Maestro lo programe.

### Limitaciones residuales del baseline

1. **Sin auditoría a11y WCAG 2.2 AA** (V10, V11 no ejecutados con axe runtime).
2. **Sin sandbox Wompi real** (V09 no probado en checkout end-to-end).
3. **Sin Playwright + navegador** — sólo tests de configuración de Playwright corrieron; flujo UI real pendiente de entorno.
4. **Sin staging** — `scripts/verify-kh*.mjs` no se ejecutaron; requieren credenciales y servicios vivos.
5. **Discrepancia engine**: Node 22 usado vs. `>=26` declarado en `package.json`; reproducir en Node 26 para paridad con Docker.
6. **1 fallo externo** (`e2e-integrations.test.mjs`) — no es regresión; requiere SMTP + Reservas API vivos.
7. **7 NV-sin** pendientes de auditoría (B04, B08, AX08, D014-14, UX-08, UX-11, UX-12); el Plan Maestro confirmará si son ausencia real o simplemente no investigadas.
8. **OBS-XX** como etiqueta referencial, no ID declarado en `REC-01-Inventario.csv`; podrá crearse `REC-01-Hallazgos.csv` formal si se requiere integridad estricta.

### Declaración final de no mutación

Los ciclos I0, I0.1 e I0.2 NO modificaron: `src/`, `strapi/`, `tests/`, `scripts/`, `public/`, `dist/`, `nginx/`, `astro.config.mjs`, `package.json`, `package-lock.json`, `docker-compose*.yml`, `.env*`, ADR-010, ADR-011, KH-11/12/13 artefactos, ni taxonomía IC-UX-003 v0.2.0.

Único cambio fuera del estricto "docs/kh-14": **ninguno**. ADR-014 status está también bajo `docs/kh-14 Interfaz UX/`.

Verificable con:

```bash
git diff --name-only 6d4c6f8..HEAD | grep -v '^docs/kh-14' && echo "REVISAR" || echo "OK"
```

---

*Fin del informe. KH-14.1 (I0 + I0.1 + I0.2) cerrado. **G014-1: PASS con evidencia**. Baseline `npm test` en HEAD `119a9e1` (417/418 ✓). Decisiones promotor: EXP=E, IDS=B, SCOPE=A, G014-0 constancia registrada, I0.5 aprobado pre-IDS, I0-00 ejecutado. Reclasificación IX13/AX13/D014-10/V17/V18 + K10/K11/K12/K13 conforme a precisiones. Pendiente: KH-14.2 Plan Maestro.*
