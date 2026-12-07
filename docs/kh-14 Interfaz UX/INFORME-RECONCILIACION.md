# INFORME DE RECONCILIACIÓN ARQUITECTÓNICA — KH-14 Ciclo I0

**Proyecto**: Iwagé Conocimiento — ADR-014 Arquitectura de Experiencia y Sistema de Diseño  
**Protocolo**: KH-Reconciliación v0.1.0  
**Modo**: Solo lectura  
**Fecha**: 2026-12-07  
**Commit base**: 6d4c6f8 (main)  

---

## 1. Resumen ejecutivo y veredicto G014-1

**Veredicto**: **G014-1 CONDICIONAL**

La reconciliación I0 sobre el paquete IC-UX-001–005 y ADR-014 v0.1.0 confirma que:

- El producto **ya implementa** las 17 superficies de experiencia (S01–S17) con cobertura sustancial.
- Los contratos ADR-010/KH-12 (rutas), KH-11 (acompañamiento/comercio), ADR-011/KH-13 (editorial) son **compatibles** con las 16 decisiones D014-01–16.
- **No se encontraron conflictos** con ADR-012/013 (no existen — verificado por diseño).
- Se identificó **1 brecha P0 confirmada** (R02/UX-05: readiness gate ausente en iniciar_ruta).
- Se confirmaron **3 hallazgos P1** (UX-01 identidad, R06/R08 tokens/divergencia, R10/R11 duplicación/experimentación sin ADR).
- **No existe** subsistema de experimentación persistida (K10-K13, IX13). La recomendación DEC-EXP es **diferir** con ADR propia si se confirma necesidad.

**Condiciones para cierre**: constancia G014-0 del promotor + resolución 3 decisiones + programación R02 como I3-01.

**Alcance**: este informe reconcilia documentos propuestos contra repositorio. **No autoriza implementación**. G014-2–6 quedan fuera.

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

### 4.1 Resumen de cobertura (ver REC-02-Cobertura.csv completo)

- **135 IDs totales** (S:17 + B:11 + P:8 + K:18 + AX:13 + IX:13 + V:18 + D014:16 + UX:14 + J:7)
- **108 OBS** (evidencia en código fuente)
- **0 PRU** (no se ejecutaron tests)
- **23 NV** (8 NOT_RUN escenarios V + 4 K10-K13 + 2 B sin componente + 3 P + 2 D014 + 3 UX sin prueba + 1 AX + 2 IX)
- **0 CONFLICTO directo** con ADR/KH vigentes

### 4.2 Clasificación agregada (135 filas)

| Clasificación | Cantidad | Contexto |
|---|---|---|
| Reutilizar | 39 | Superficies, contratos y componentes que funcionan y se mantienen |
| Adaptar | 50 | Existentes pero requieren mejora/ajuste para alinearse con ADR-014 |
| Componer | 5 | Piezas parciales que se ensamblan en componente formal IDS |
| Crear | 16 | B04, P06, P08, K10-K13, IX13, V17-V18, etc. |
| Diferir | 18 | V NOT_RUN + K10-K13 + B08 + AX08 + R09/R11 |
| No aplica | 7 | AX12 (solo lectura) + ADR-012/013 + D014-15 prototipo |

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

| Contrato | Esperado (IC-UX-003) | Observado (código) | Resultado |
|---|---|---|---|
| IX04 iniciar ruta | Verificar viabilidad global | No gate. Solo ruta existe + sesión | **FALLO P0** |
| IX03 adquisición | Derecho ≠ pago | readiness check en checkout | PASS (estático) |
| IX12 consentimiento | Revocación visible | API sin UI | PARCIAL |
| IX07 transición | P06 handoff | SSO + volver + redirect | Funcional sin UI |
| IX13 experimentación | Ciclo persistido | No existe | NV |
| V13 PED-01 | Lección ≠ hito | canCloseLogro + 422 | PASS (estático) |
| V16 regresión | Tests pasan | ~90 tests. No ejecutados | NOT_RUN |
| V06 meliponario | Bloqueo si inviable | Botón siempre activo | **FALLO P0** |
| V08 interportal | Sin cuenta duplicada | SSO. No probó expiración | NOT_RUN |
| V09 pago | Estado fuente verdad | Wompi + entitlements | NOT_RUN |

---

## 6. DEC-EXP, IDS, alcance y demás decisiones abiertas

### DEC-EXP (Experimentación persistida)

**Evidencia**: Cero. 170 lib modules, 36 Strapi content types, 90 tests — ninguno modela hipótesis, variables, tratamientos, iteraciones o criterios de validación experimental. `hitos-proyecto` + `metadata_json` son genéricos pero no un ciclo experimental. `madurez_tecnica: experimental` es una etiqueta editorial de contenido, no un modelo de datos de investigación.

**Recomendación**: **Diferir (opción D)**. NO introducir vía rediseño UX. Si necesidad pedagógica se confirma con caso concreto, abrir discovery + ADR propia como frente independiente.

**Consecuencia en la adopción**: K10-K13, IX13, V17-V18, AX13, D014-10 → todos Diferidos hasta DEC-EXP. I4-04 (componente experimental) condicionado a resolución.

### DEC-IDS (Distribución del IDS)

**Recomendación**: **B — módulos locales** en `src/components/ui/`, `src/components/patrones/`, `src/components/conocimiento/`. Sin paquete npm. Tokens generados desde JSON (patrón existente). Gobernanza por convención + tests de contrato.

**Justificación**: Un solo consumidor (app Astro). React 19 disponible pero no se usa como librería de componentes. Tailwind v4 + CSS custom properties es la base. Crear paquete externo añade complejidad sin beneficio actual.

### DEC-SCOPE (Alcance autorizado)

**Recomendación**: **I1-I3 como alcance inicial** post-aprobación ADR-014. I4-I5 condicional a: (1) G014-2, (2) DEC-EXP, (3) pruebas I1-I3.

### Decisiones pendientes del promotor

| ID | Pregunta | Acción requerida |
|---|---|---|
| G014-0 | ¿Aprueba conceptualmente ADR-014? | Constancia formal |
| DEC-EXP | ¿Confirma diferir experimentación? | Sí/No + condición reapertura |
| DEC-IDS | ¿Aprueba módulos locales como distribución? | Sí/No/Alternativa |
| DEC-SCOPE | ¿Autoriza I1-I3 inicial? | Sí/No/Modificación |

---

## 7. Propuesta de adopción e incrementos

### 7.1 Mapa de incrementos

```
I0 (este) → I1 (IDS fundación) → I2 (descubrimiento/fichas) → I3 (rutas/aula/continuidad) → I4 (espacio personal/privacidad) → I5 (calidad/staging/release)
```

### 7.2 Detalle (ver REC-05-Adopcion.csv completo)

| Incremento | Contenido | Esfuerzo | Riesgo | Dependencia |
|---|---|---|---|---|
| **I1** | Tokens + identidad + B01-B05/B11 + P02-P03 | Medio-Alto | Bajo | G014-2 + DEC-IDS |
| **I2** | K01-K04 + ficha + ayuda + vacío | Alto | Medio (R06) | I1 |
| **I3** | **Readiness gate P0** + K05-K06 + aula + rutas | Alto | **Alto sin prueba (R02)** | I1 + I2 |
| **I4** | K17 + S08 + P06/P08 + K14/K15 + interportal | Medio-Alto | Medio | I3 + DEC-EXP |
| **I5** | WCAG + Playwright + tests + performance | Alto | Ninguno | I1-I4 |

### 7.3 Reversibilidad

Cada incremento es revertible:
- **I1**: un archivo tokens.css + cambios textuales en PortalLayout/ShellFrame.
- **I2-I3**: componentes nuevos (aditivos). No eliminan APIs. Test como guardia.
- **I3-01 (P0)**: readiness check en API → revertir = quitar condición del if. Comportamiento pre-existente.
- **I4**: páginas/componentes nuevos. APIs preexistentes intactas.
- **I5**: solo pruebas. No mutación.

### 7.4 Condición P0 no negociable

**I3-01 (readiness gate) es prérequis para cualquier despliegue en producción.** El riesgo R02 (usuario inicia ruta sin dependencias) está CONFIRMADO como P0. No puede postergarse más allá de I3.

---

## 8. Acta y solicitudes concretas al promotor

### Entregables generados

| Archivo | Contenido |
|---|---|
| REC-00-Manifest-Insumos.csv | 10 hashes (verificados) |
| REC-01-Inventario.csv | 24 filas superficies + arquitectura |
| REC-01-Evidencias.csv | 10 observaciones reproducibles |
| REC-02-Cobertura.csv | 135 IDs con clasificación + evidencia |
| REC-03-Compatibilidad.csv | 7 filas ADR/KH |
| REC-04-Riesgos.csv | 12 riesgos con severidad confirmada |
| REC-05-Adopcion.csv | 13 incrementos con rollback |
| REC-06-Decisiones.csv | 3 decisiones con recomendación |
| REC-06-Acta.md | Acta formal + veredicto + recordatorio |
| **INFORME-RECONCILIACION.md** | Este documento |

### Solicitudes al promotor

1. **Constancia G014-0**: Aprobar o rechazar ADR-014 conceptualmente.
2. **Decidir DEC-EXP**: ¿Se difiere la experimentación? ¿Bajo qué condición se reabre?
3. **Decidir DEC-IDS**: ¿Se aceptan módulos locales como distribución del IDS?
4. **Decidir DEC-SCOPE**: ¿Se autoriza I1-I3 como alcance inicial?
5. **Priorizar R02**: El readiness gate (I3-01) es P0. ¿Se programa como corrective urgente o dentro de I3?
6. **Handoff**: Si se aprueba G014-1 CONDICIONAL, el siguiente paso es el **Plan Maestro** (épicas, stories, criterios, gates internos, asignación, numeración KH-14.1+).

---

## 9. Declaración de no modificación funcional y resumen de limitaciones

### Declaración

Este ciclo I0 de reconciliación se ejecutó en **modo de solo lectura respecto al producto**. Se confirma:

- **NO** se modificó código en `src/`, `strapi/`, `scripts/`, `public/`, `dist/`, `nginx/`.
- **NO** se alteró configuración (`astro.config.mjs`, `package.json`, `docker-compose*`, `.env*`).
- **NO** se ejecutaron despliegues, migraciones, seeds ni operaciones sobre bases de datos.
- **NO** se alteraron ADR-010, ADR-011, KH-11, KH-12, KH-13 ni sus artefactos.
- **NO** se modificaron tests existentes ni sus resultados.
- **ÚNICA escritura**: entregables REC-01–06 y este informe dentro de `docs/kh-14 Interfaz UX/`.

### Limitaciones

1. **Sin acceso runtime**: no se verificó comportamiento real de superficies (requiere staging).
2. **Sin ejecución de tests**: los ~90 tests no se ejecutaron. V16 = NOT_RUN.
3. **Sin auditoría a11y**: D014-14 (WCAG 2.2 AA) no se verificó. V10/V11 = NOT_RUN.
4. **Sin sandbox Wompi**: V09 (pago) no se probó.
5. **Prototipo no renderizado**: IC-UX-005 (48 KB HTML) no se comparó visualmente con producción.
6. **Datos reales no consultados**: recomendaciones, disponibilidad y estado editorial se evaluaron estructuralmente, no con datos en vivo.
7. **23/135 IDs sin evidencia**: mayoritariamente escenarios NOT_RUN + componentes inexistentes (K10-K13). Cobertura 80% = límite de este método.

### Siguiente acción segura

El promotor revisa este informe → resuelve 3 decisiones → registra constancia G014-0/G014-1 → autoriza o condiciona inicio del Plan Maestro. Ninguna implementación comienza sin aprobación explícita.

---

*Fin del informe. KH-14 I0 ejecutado. G014-1 CONDICIONAL recomendado. Pendiente decisión promotor.*
