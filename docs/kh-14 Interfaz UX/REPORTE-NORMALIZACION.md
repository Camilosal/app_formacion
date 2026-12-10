# REPORTE DE NORMALIZACIÓN — KH-14.1

**Ciclo**: KH-14.1 — Normalización documental y preparación del cierre de reconciliación de ADR-014  
**Fecha**: 2026-12-07  
**Commit base (invariante de producto)**: `6d4c6f8` — HEAD previo a este ciclo; tras el ciclo: `c8e5379` o HEAD de la rama al momento de commitear (sólo cambia `docs/kh-14 Interfaz UX/`, nunca `src/`, `strapi/`, `tests/`, `scripts/`, `nginx/`, `astro.config.mjs`, `package.json`).  
**Restricción verificada post-normalización**: `git diff --name-only HEAD~..HEAD | grep -v '^docs/kh-14'` debe devolver vacío.  
**Modo**: solo lectura del producto; escrituras limitadas a `docs/kh-14 Interfaz UX/`.

---

## 1. Objeto

Este ciclo no re-ejecuta la reconciliación (KH-14 I0). Su único objeto es:

1. **Normalizar estructuralmente** los entregables REC-00 → REC-06 producidos en I0, particularmente `REC-02-Cobertura.csv` que tenía 41 filas con número de columnas distinto al encabezado.
2. **Recalcular las estadísticas** de cobertura/evidencia/clasificación/acción de forma reproducible desde CSV, no desde narrativa.
3. **Distinguir** en el informe: (a) evidencia estática observada, (b) pruebas ejecutadas, (c) ausencia comprobada, (d) pendientes de verificación.
4. **Separar** la corrección P0 `R02 / UX-05` (readiness gate en `iniciar_ruta`) del rediseño IDS y proponerla como incremento de estabilización **previo a I1**.
5. **Reestructurar la estrategia de validación**: línea base + regresión por incremento en lugar de postergar todo a I5.
6. **Conservar las recomendaciones** DEC-IDS (opción B) y DEC-EXP (evolución independiente fuera del alcance UX/UI); **ajustar DEC-SCOPE** para habilitar planificación integral I1-I5 con liberación incremental por gates.

Nada de esto altera el producto, su código, sus contratos ni su infraestructura.

---

## 2. Diagnóstico estructural pre-normalización

Validador: `validar_csv.py` (csv.reader estándar, recuento por fila), archivado en
`/home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-1/` — antes vivía en `.tmp-kh14-1/`.

| Archivo | Columnas encabezado | Filas datos | Filas con recuento != encabezado | Duplicados |
|---|---:|---:|---:|---|
| REC-01-Inventario.csv | 11 | 24 | 0 | 0 |
| REC-01-Evidencias.csv | 12 | 10 | **1 (EVI-10)** | 0 |
| REC-02-Cobertura.csv | 16 | 135 | **41** | 0 |
| REC-03-Compatibilidad.csv | 11 | 7 | 0 | 0 |
| REC-04-Riesgos.csv | 10 (encabezado) | 12 | **12 (filas con 11 cols)** | 0 |
| REC-05-Adopcion.csv | 13 | 13 | 0 | 0 |
| REC-06-Decisiones.csv | 10 | 3 | 0 | 0 |

**Diagnóstico REC-02** (distribución por conteo de columnas):

- `16` cols: 94 filas OK.
- `15` cols: 38 filas (un campo perdido — swap `prioridad`↔`origen` en IX, prioridad omitida en V, contrato omitido en UX/J, fusión `accion/responsable` en B01).
- `14` cols: 2 filas (V05, V06 — prioridad Y contrato omitidos simultáneamente).
- `17` cols: 1 fila (UX-09 — campo extra `'I2'` duplicado).

**Diagnóstico REC-04**: todas las 12 filas tienen **11** columnas de datos mientras el encabezado sólo declara **10**. Causa: se escribió un campo adicional `justificación_confirmada` entre `severidad_confirmada` (col 5) y `alcance_afectado` (col 7) pero no se actualizó el encabezado.

**Diagnóstico EVI-10**: la fila tiene 11 campos mientras el encabezado declara 12. Falta `esperado` (col 7). El campo que sí existe en posición 7 (`'git log -1: 6d4c6f8…'`) es en realidad contenido de `observado`.

---

## 3. Cambios aplicados

### 3.1 `REC-02-Cobertura.csv`

Reparación automatizada (`reparar_rec02.py`) + derivación mecánica de estado vacío (`deriva_estado.py`).

| Regla aplicada | Filas afectadas | Descripción de la transformación |
|---|---:|---|
| `ok` | 94 | Sin cambio. |
| `B01-split-accion-resp` | 1 | Separa `accion_propuesta` fusionado `'X/Diseño'` en `accion='X'`, `responsable='Diseño'`; añade `decision_id=''`. |
| `IX-swap+insert-estado` | 13 | Intercambia `prioridad_propuesta`↔`origen` (estaban invertidos) e inserta `estado_evidencia=''` (luego derivado, ver 3.2). Añade `decision_id=''`. |
| `V-insert-prio` | 16 | Inserta `prioridad_propuesta=''` en col 4 (nunca se escribió) y `decision_id=''` al final. |
| `V-insert-prio+contrato` | 2 | V05, V06: inserta `prioridad_propuesta=''` en col 4 Y `contrato_fuente_verdad=''` en col 9. |
| `UX-insert-contrato` | 3 | UX-04, UX-05, UX-07: inserta `contrato_fuente_verdad=''` en col 9 (se omitió y desplazó las siguientes 5 columnas). |
| `UX-09-drop-dup-I2` | 1 | Elimina campo extra `'I2'` duplicado del `accion_propuesta`. |
| `J-insert-contrato` | 5 | J03–J07: inserta `contrato_fuente_verdad=''` en col 9 y `decision_id=''` al final. |
| **Total reparadas** | **41** | |

Post-reparación: 135 filas × 16 columnas exactas, verificadas con `csv.reader` y `csv.writer` estándar.

**Nota**: la reparación NO inventa contenido. Inserta cadenas vacías donde el valor nunca fue escrito y reordena campos ya presentes. Los huecos quedan marcados como pendientes de completar por el promotor o en el Plan Maestro.

### 3.2 Estado de evidencia en filas IX (derivación mecánica)

13 filas IX (IX01–IX13) tenían `estado_evidencia=''` tras la reparación. Se aplicó una regla mecánica sin invención:

```
si evidencia_ids o archivo_lineas_commit contienen 'OBS-<n>' o 'EVI-<n>' → estado='OBS'
si url_ruta_real o archivo_lineas_commit contienen 'No existe' / 'No hay' → estado='NV'
```

Resultado: 13/13 clasificadas como `OBS` (todas referencian evidencia existente del inventario OBS-XX).

### 3.3 `REC-04-Riesgos.csv` — encabezado

Añadida columna `justificacion_confirmada` entre `severidad_confirmada` y `alcance_afectado` (11 columnas declaradas = 11 columnas reales). Los datos ya existían; sólo se re-etiquetó el encabezado.

### 3.4 `REC-01-Evidencias.csv` — EVI-10

Insertada cadena vacía en columna `esperado` (col 7). Anotación: el campo esperado debió ser `'git diff --name-only HEAD no lista src/ ni strapi/'` en la sesión I0; se preserva vacío para no inventar contenido que no fue verbatim del ciclo anterior.

### 3.5 `REC-05-Adopcion.csv` — separación P0 R02/UX-05

Estructura ampliada de 13 → 14 columnas (nueva columna `prueba_linea_base` antes de `prueba_regresion`; la columna `prueba` original se separó en estas dos).

Nuevos / reordenados incrementos:

| ID | Rol | Cambios clave |
|---|---|---|
| **I0-00** | **NUEVO** | Fijar línea base de calidad antes de cualquier cambio UX/UI. Ejecutar `npm test` (~90 suites), Playwright (config), `scripts/verify-kh*.mjs`, sha256 lockfile. Registrar en `docs/kh-14 Interfaz UX/BASELINE.md`. |
| **I0.5-01** | **NUEVO** — sustituye el rol de I3-01 | **Corregir R02/UX-05**: gate server-side en `iniciar_ruta`. Depende SOLO de I0-00 (no requiere IDS). Rollback **prohibido** a 'iniciable sin gate': o se quita UI manteniendo API, o se bloquea el endpoint (410 Gone) hasta reintroducirlo. |
| **I0.5-02** | **NUEVO** | Badge 'No iniciable' en `rutas/[slug]` cuando el gate rechaza. UI mínimo, sin IDS. |
| I1-01 | Ajustado | Requiere I0.5-01 completado + G014-2 (ADR-014 aprobada) + DEC-IDS. |
| I1-02 | Ajustado | Depende I1-01. Baseline snapshot incluido. |
| I1-03 | Ajustado | Depende I1-02. |
| I2-01, I2-02 | Ajustado | Dependencia explícita: `I0.5-01 gate operativo`. |
| **I3-01** | **REDEFINIDO** | Antes contenía el readiness gate. Ahora es SOLO `K06 RouteMap visual` alineado al gate ya operativo. NO toca API. |
| I3-02, I3-03 | Ajustado | Dependencias reenumeradas. |
| I4-01, I4-02, I4-03 | Ajustado | Baseline + regresión por fila. |
| **I4-04** | **REDEFINIDO** | Antes: si DEC-EXP confirma → construir content-types + API + UI (dentro de KH-14). Ahora: **sólo** K07 Milestone visual; cualquier subsistema de experimentación queda FUERA del alcance UX/UI (ver DEC-EXP=recomendación E). |
| I5-01 | Ajustado | Auditoría WCAG + runtime. Conserva gate I0.5-01 como no-revertible. |

Cada incremento declara ahora:
- `prueba_linea_base`: qué se mide antes de tocar código en este incremento (normalmente: re-ejecutar I0-00).
- `prueba_regresion`: qué se ejecuta después para confirmar que la línea base sigue verde y que lo nuevo funciona.

### 3.6 `REC-06-Decisiones.csv`

| ID | Antes | Después |
|---|---|---|
| DEC-EXP | Recomendación D (diferir con ADR propia) | Recomendación **E — evolución funcional independiente FUERA del alcance UX/UI KH-14**. Refinamiento: la METODOLOGÍA de experimentación puede ejercerse con hitos-proyecto + entregas-practicas + metadata_json + progreso-leccion. K10-K13 / AX13 / IX13 / V17-V18 / D014-10 se excluyen explícitamente del alcance. |
| DEC-IDS | Recomendación B (módulos locales) | **Conservada B**. Añadida nota sobre Fraunces/Manrope sólo si D014-14 (rendimiento/LCP) lo permite. |
| DEC-SCOPE | Recomendación: I1-I3 inicial; I4-I5 condicional | Recomendación **A — Planificar I1-I5 COMPLETO con liberación INCREMENTAL por gates internos**. La PLANIFICACIÓN es integral; la EJECUCIÓN se autoriza por franja (I0-00, I0.5, I1, I2, I3, I4, I5). Cada franja requiere: gate anterior cerrado + evidencia de regresión verde. |

---

## 4. Estadísticas recalculadas desde CSV

Recalculadas con `recalc_estadisticas.py` post-normalización.

### 4.1 Distribución por familia (135 IDs)

| Familia | Filas |
|---|---:|
| Familia IDS (B+P+K) | 37 |
| Escenario V | 18 |
| Superficie (S) | 17 |
| Decisión ADR (D014-xx) | 16 |
| Hallazgo UX | 14 |
| Decisión AX | 13 |
| Contrato IX | 13 |
| Journey | 7 |
| **Total** | **135** |

### 4.2 Evidencia — taxonomía requerida por el usuario

| Categoría | Definición operativa | Filas | % |
|---|---|---:|---:|
| **Evidencia estática (OBS)** | El archivo, componente, endpoint o test fue **leído directamente** en `6d4c6f8` y su estado actual está registrado en `archivo_lineas_commit` o `evidencia_ids` (`OBS-XX` / `EVI-XX`). | **112** | 83.0 % |
| **Pruebas ejecutadas (PRU)** | Suite corrida con salida capturada en este ciclo I0/I0.1. | **0** | 0.0 % |
| **Ausencia comprobada (NV-EVI)** | Fila marcada `NV` **Y** con referencia a `EVI-XX` que certifica la búsqueda activa (grep, lectura de `src/components/ui/*`, enumeración de content-types Strapi). | **10** | 7.4 % |
| **Pendiente de auditoría (NV-sin)** | Fila `NV` sin evidencia específica (`evidencia_ids='-'`). Requiere ejecución futura para determinar si es ausencia real o simplemente no se investigó. | **7** | 5.2 % |
| **Pendiente de runtime (NOT_RUN)** | Escenario V marcado `NOT_RUN`: el código existe pero la validación requiere `npm test`, Playwright o staging. | **6** | 4.4 % |
| **Total** | | **135** | 100 % |

**Filas en "Ausencia comprobada"**: `P06, P08, K10, K11, K12, K13, AX13, V17, V18, D014-10` — todas referenciadas por EVI-04 (grep experimentación), EVI-05 (consentimiento UI), o EVI-07 (go/[slug] sin UI de handoff).

**Filas en "Pendiente de auditoría"**: `B04, B08, AX08, D014-14, UX-08, UX-11, UX-12` — sin evidencia concreta capturada; el ciclo I0 las registró como NV por defecto.

**Filas en "Pendiente de runtime"**: `V06, V08, V09, V10, V11, V16` — seis escenarios que requieren ejecución real.

### 4.3 Clasificación de acción

| Clasificación | Filas |
|---|---:|
| Adaptar | 61 |
| Reutilizar | 43 |
| Diferir | 12 |
| Crear | 11 |
| Componer | 5 |
| No aplica | 2 |
| Bloqueado | 1 |
| **Total** | **135** |

### 4.4 Prioridad (valores declarativos en `prioridad_propuesta`)

- `P0`: 22
- `P1`: 54
- `P0/P1`: 7
- `P1/P2`: 7
- `P2`: 1
- `P0 gate`: 1
- `Por determinar`: 7
- Vacío / descriptivo libre: 36

**Nota**: muchas filas (D014, AX, UX) usan campos descriptivos (`'Compatible'`, `'Dirección creativa'`, `'Requiere reconciliación'`) en lugar de P0/P1/P2 estrictos. Esto refleja cómo IC-UX-003 / ADR-014 especifican esos IDs, no un error de clasificación.

### 4.5 Comparación contra informe I0 original

| Métrica | I0 (narrativa) | I0.1 (recalculado) | Delta |
|---|---:|---:|---:|
| Total IDs cubiertos | 135 | 135 | — |
| OBS | 108 | **112** | +4 (derivación IX) |
| NV | 23 (mezcla) | **17** (más 6 NOT_RUN separados) | Reagrupado |
| PRU | 0 | **0** | — |
| TEC | 0 | **0** | — |
| Filas con columnas malformadas | 41 | **0** | -41 |

**Corrección aplicada en el Acta e INFORME**: las cifras 108/23 fueron reemplazadas por 112/17/6 (OBS/NV/NOT_RUN), y el desglose por familia se recalculó desde CSV.

---

## 5. Integridad referencial

- **IDs EVI**: 10 definidos en `REC-01-Evidencias.csv` (EVI-01..EVI-10). ✓
- **IDs S/ARCH**: 24 definidos en `REC-01-Inventario.csv` (S01..S17 + ARCH-01..07). ✓
- **IDs OBS**: 20 referenciados en `evidencia_ids` dentro de REC-02. **Advertencia**: el identificador `OBS-XX` se usa como *referencia al inventario* pero no está formalmente declarado como ID en `REC-01-Inventario.csv` (allí la columna `id` usa S/ARCH). Los `OBS-XX` son etiquetas de hallazgo, no IDs de fila. **Acción**: se anota; no se inventan nuevas filas. El Plan Maestro podrá declarar un `REC-01-Hallazgos.csv` separado si se requiere.
- **IDs cruzados en `decision_id`**: DEC-EXP, DEC-IDS, DEC-SCOPE referenciados en REC-02 y REC-05; los tres están definidos en `REC-06-Decisiones.csv`. ✓
- **IDs cruzados en `cobertura_ids`** (REC-05): todos referencian IDs S/B/P/K/AX/IX/V/D014/UX/J/R conocidos. ✓

---

## 6. Veredicto G014-1 tras normalización

**Mantiene el estado: `CONDICIONAL`**, pero con estas precisiones:

1. La cobertura real es **112 OBS + 17 NV + 6 NOT_RUN** sobre 135 IDs (83% con evidencia estática leída).
2. El P0 `R02/UX-05` (readiness gate) **se ejecuta antes del IDS**, como I0.5-01, con rollback explícitamente no-regresivo.
3. Cada incremento I1-I5 declara línea base + regresión propia (no se posterga todo a I5).
4. DEC-EXP recomienda evolución **fuera** del alcance UX/UI; I4-04 queda sólo con K07 visual.
5. DEC-SCOPE permite planificación integral I1-I5 con liberación por gates.

**Condiciones de cierre completo**:

1. Promotor resuelve DEC-EXP, DEC-IDS, DEC-SCOPE.
2. Promotor registra constancia G014-0 (aprobación conceptual ADR-014).
3. I0-00 baseline se ejecuta y `BASELINE.md` se archiva.
4. I0.5-01 se autoriza y programa como prérequis no-negociable de producción (independiente de I1).

Si se cumplen 1–4, G014-1 pasa de `CONDICIONAL` a `PASS` y se habilita el Plan Maestro (épicas/stories I1–I5).

---

## 7. Qué NO cambió

- Ningún archivo bajo `src/`, `strapi/`, `tests/`, `scripts/`, `public/`, `dist/`, `nginx/`, `astro.config.mjs`, `package.json`, `docker-compose*.yml`, `.env*`.
- Ningún ADR/KH previa (docs/ADR/*, docs/kh-00/*, docs/kh-11/*, docs/kh-12/*, docs/kh-13/*, docs/kh-ped-01/*).
- Ninguna decisión D014-xx reetiquetada.
- Ninguna superficie S, componente B/P/K, contrato IX o escenario V reasignado fuera de la taxonomía de IC-UX-003 v0.2.0.
- Ningún insumo del manifiesto REC-00 modificado (sha256 verificados en I0; no se re-verificaron en I0.1 porque no se tocaron).

---

## 8. Validación cruzada de los entregables post-normalización

```
$ python3 /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-1/validar_csv.py
REC-01-Inventario.csv:   cols=11, filas=24,  mal=0,  duplicados=[]
REC-01-Evidencias.csv:   cols=12, filas=10,  mal=0,  duplicados=[]
REC-02-Cobertura.csv:    cols=16, filas=135, mal=0,  duplicados=[]
REC-03-Compatibilidad.csv: cols=11, filas=7, mal=0,  duplicados=[]
REC-04-Riesgos.csv:      cols=11, filas=12,  mal=0,  duplicados=[]
REC-05-Adopcion.csv:     cols=14, filas=16,  mal=0,  duplicados=[]
REC-06-Decisiones.csv:   cols=10, filas=3,   mal=0,  duplicados=[]
```

Todas las matrices son parseables por `csv.reader` con recuento exacto. No hay IDs duplicados ni filas con desplazamiento.

---

## 9. Archivos modificados en este ciclo

| Archivo | Tipo de cambio |
|---|---|
| `docs/kh-14 Interfaz UX/REC-02-Cobertura.csv` | Reparación estructural (41 filas). |
| `docs/kh-14 Interfaz UX/REC-01-Evidencias.csv` | Reparación EVI-10 (1 fila, campo vacío en `esperado`). |
| `docs/kh-14 Interfaz UX/REC-04-Riesgos.csv` | Encabezado re-etiquetado (10 → 11 cols). |
| `docs/kh-14 Interfaz UX/REC-05-Adopcion.csv` | Reestructurado: nuevo esquema 14 cols + I0-00, I0.5-01, I0.5-02 + separación I3-01 API vs I3-01 visual + I4-04 sin subsistema. |
| `docs/kh-14 Interfaz UX/REC-06-Decisiones.csv` | DEC-EXP → recomendación E; DEC-IDS conserva B; DEC-SCOPE → recomendación A. |
| `docs/kh-14 Interfaz UX/REC-06-Acta.md` | Actualizado con cifras I0.1 y nuevo veredicto condicional. |
| `docs/kh-14 Interfaz UX/INFORME-RECONCILIACION.md` | Actualizado §3.4 (hallazgos), §4 (cobertura), §5 (validación), §7 (propuesta incremental con I0.5), §8 (decisiones ajustadas). |
| `docs/kh-14 Interfaz UX/REPORTE-NORMALIZACION.md` | **NUEVO** — este documento. |
| `validar_csv.py` etc. | Scripts de apoyo (fuera de `docs/`; no forman parte del entregable versionado). Archivados en `/home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh14-1/`. |

---

## 10. Siguientes pasos (bajo aprobación del promotor)

1. Revisar este REPORTE-NORMALIZACION.md y las tres decisiones (DEC-EXP / DEC-IDS / DEC-SCOPE) con sus recomendaciones actualizadas.
2. Registrar constancia G014-0 si la dirección ADR-014 v0.1.0 se aprueba conceptualmente.
3. Cerrar G014-1 a `PASS` si se aceptan las condiciones §6.
4. Autorizar I0-00 (baseline) e I0.5-01 (readiness gate server-side P0) como pre-IDS.
5. Recién entonces: abrir ciclo **Plan Maestro** (épicas/stories I1-I5, criterios de aceptación, asignación, gates internos por franja).

Ninguna implementación UX/UI (tokens, componentes IDS, rediseño visual) comienza hasta I0.5-01 + G014-2 estén cerrados.
