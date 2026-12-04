# GATE-KH-05 — Evidencias Técnicas y Validación en Staging (`2026-12-01`)

> [!IMPORTANT]
> **Alcance:** Implementación y validación integral de **KH-05** (*Studio Modular, Reutilización Canónica BioCorral, Competencias/Rúbrica LTEM 4 Niveles y Certificados Conciliados `D-06`*) **exclusivamente en staging aislado** (`formacion_staging_app` + `formacion_staging_strapi`).  
> **Producción (`https://formacion.iwage.co`):** Intacta (`prod_recursos=43`, `ofertas_pausadas=43`, `estudiantes=0`, `certificados=0`, `docker-compose.yml` y `.env` raíz sin cambios).

---

## 1. Decisiones y Prerrequisitos Formalizados en Chat (Solo Staging)

1. **`D-06` (Conciliación horaria de los 20 programas certificables):** Aprobada Opción **Híbrida** en alcance staging (`DECISIONES-Y-AUTORIZACIONES-KH01.md`):
   - Retirar `certificable` en los **3 descargables (`guia_kit`)** (`cafe-metodos-extraccion-origen`, `meli-prae-educativo-escolar`, `tierras-protocolo-vap-propietarios`).
   - Ajustar horas reales en rutas cortas (`hosp-estandar-operacion-turistica-rural`, `nat-anfitrion-turismo-regenerativo` -> `1h`; `iwg-ruta-*` -> consolidación sin hora certificada individual; `escuela-operacion-iwagranja` -> `4h` = `36 min` digitales + `204 min` práctica de campo).
   - Documentar `minutos_practica_campo` verificables en cursos asíncronos y talleres presenciales para cerrar cualquier desfase (`digital + práctica = horas_certificadas * 60`).
2. **`D-PED-04` (Modelo LTEM + Rúbrica 4 Niveles):** Aprobada en alcance staging (`docs/kh-ped-01/README.md`):
   - Añadir `rubrica_evaluacion_json` (dimensiones `A` Diagnóstico, `B` Ejecución, `C` Gestión de errores EMT, `D` Documentación, niveles `1–4`), `error_observado_emt` y `reflexion_metacognitiva` individual anti-*free-riding* en `entrega-practica`, y exigir mínimo **Nivel 3 (`Sólido`) en Ejecución** y **Nivel 2 (`Básico`) en A/C/D** para emitir certificado.
3. **Unificación Canónica BioCorral (`KH-05.2` / `KH-PED-010`):** Enlazar las **8 cápsulas `iwg-ruta-*`** mediante `relacion-recurso` (`tipo_relacion = 'part_of'`, `orden = 1..8`) hacia `escuela-operacion-iwagranja`, conservando intactas las URLs `/p/iwg-ruta-*` y el SSO para `app_gallinero`.

---

## 2. Resumen Técnico de Cambios Implementados

### 2.1 Evolución Aditiva de Esquemas Strapi (`0` colecciones nuevas, `AJ-01`)
- [`strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json`](../../strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json): añadidos `reflexion_metacognitiva`, `error_observado_emt`, `rubrica_evaluacion_json`, `metadata_json`.
- [`strapi/src/api/certificado/content-types/certificado/schema.json`](../../strapi/src/api/certificado/content-types/certificado/schema.json): añadidos `horas_digitales_minutos`, `horas_practica_minutos`, `desglose_horas_json`, `competencias_validadas_json`, `nivel_rubrica_alcanzado`.
- [`strapi/src/api/programa/content-types/programa/schema.json`](../../strapi/src/api/programa/content-types/programa/schema.json): añadido `minutos_practica_campo` (`integer`, default `0`).
- [`strapi/src/components/leccion/campo-10-pasos.json`](../../strapi/src/components/leccion/campo-10-pasos.json): añadidos opcionales multi-marca (`marca_contexto`, `error_frecuente_emt`, `advertencia_seguridad`) y ampliación retrocompatible de enums (`block8_follow_up_insight_family`, `block9_network_category`), reflejada en [`src/lib/bloques-builder-core.mjs`](../../src/lib/bloques-builder-core.mjs).

### 2.2 Núcleo de Dominio, Certificación y Conciliación (`src/lib/`)
- [`src/lib/kh-competencias-rubrica.mjs`](../../src/lib/kh-competencias-rubrica.mjs) (+ `.d.mts`): `RUBRIC_DIMENSIONS`, `RUBRIC_LEVELS`, `evaluateFourLevelRubric`, `buildValidatedCompetenciesSummary`, `classifyLtemLayerProgress`, `validateEntregaPedagogicaFields`.
- [`src/lib/certificados-core.mjs`](../../src/lib/certificados-core.mjs) (+ `.d.mts`): `computeConciliatedProgramHours`, ampliación de `evaluateCertificateEligibility` (Rúbrica 4N + Reflexión + compuerta `D-06`) y `buildCertificatePdfBytes` (imprime desglose digital/práctica, nivel Tier 6 y competencias en PDF).
- [`src/lib/certificado-emision.ts`](../../src/lib/certificado-emision.ts): helper unificado `issueCertificateForMatricula` reutilizado por [`emitir.ts`](../../src/pages/api/operacion/certificados/emitir.ts) y [`certificados-lote.ts`](../../src/pages/api/operacion/cursos/certificados-lote.ts) sin duplicación.
- [`src/lib/cursos-studio-core.mjs`](../../src/lib/cursos-studio-core.mjs) (+ `.d.mts`) y [`src/lib/curso-markdown-importer.mjs`](../../src/lib/curso-markdown-importer.mjs) (+ `.d.mts`): soporte de `minutos_practica_campo`, reglas `requiereRubrica4N` / `requiereReflexionMetacognitiva` y métricas LTEM diferenciadas en `buildGradebookRows`.
- [`src/lib/kh05-reconciliation-core.mjs`](../../src/lib/kh05-reconciliation-core.mjs) (+ `.d.mts`) + [`scripts/reconcile-kh05.mjs`](../../scripts/reconcile-kh05.mjs): reconciliación auditable e idempotente `D-06` + `relacion-recurso`.

### 2.3 Studio Modular, Gestor de Recursos/DAG, Aula y Verificador
- Refactor de monolito [`src/pages/operacion/cursos/[slug].astro`](../../src/pages/operacion/cursos/[slug].astro) (`103 KB` -> `< 22 KB`) extrayendo 5 módulos en [`src/components/operacion/studio/`](../../src/components/operacion/studio/): `StudioFichaTab.astro`, `StudioCurriculoTab.astro`, `StudioEdicionesTab.astro`, `StudioEstudiantesTab.astro` y `StudioScripts.astro`.
- Nuevo Studio por recurso [`src/pages/operacion/recursos/[slug].astro`](../../src/pages/operacion/recursos/[slug].astro) y API DAG [`src/pages/api/operacion/recursos/relaciones.ts`](../../src/pages/api/operacion/recursos/relaciones.ts) (bloqueo `409` en autorreferencia, duplicado y ciclo DAG), más actualización de [`operacion/recursos/index.astro`](../../src/pages/operacion/recursos/index.astro), [`OperacionSidebar.astro`](../../src/components/OperacionSidebar.astro) y [`operacion/index.astro`](../../src/pages/operacion/index.astro) (y corrección `status` Strapi v5 en [`api/operacion/recursos/index.ts`](../../src/pages/api/operacion/recursos/index.ts)).
- Soporte EMT/seguridad multi-marca en [`lecciones/[leccionId].astro`](../../src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro), [`src/pages/aula/[programa]/[leccion].astro`](../../src/pages/aula/[programa]/[leccion].astro) y [`src/pages/api/aula/entregas.ts`](../../src/pages/api/aula/entregas.ts).
- Revisión con Rúbrica 4 Niveles en [`src/pages/operacion/entregas.astro`](../../src/pages/operacion/entregas.astro) y [`src/pages/api/operacion/entregas/revisar.ts`](../../src/pages/api/operacion/entregas/revisar.ts).
- Verificación pública y PDF enriquecidos en [`src/pages/verificar/[codigo].astro`](../../src/pages/verificar/[codigo].astro) y [`src/pages/api/certificados/[codigo]/pdf.ts`](../../src/pages/api/certificados/[codigo]/pdf.ts).

---

## 3. Conciliación Ejecutada en Staging e Idempotencia

- **Backup previo en staging:** `/tmp/kh05-pre-staging.dump` (`584 KB`).
- **Lote aplicado (`batch_id: kh05_20261201001642`, `--dry-run` previo + ejecución real):**
  - `totalEvaluados: 20`, `descargablesNoCertificables: 3`, `microRutasConsolidadas: 8`, `cursosYTalleresConciliados: 9`, `relacionesNuevas: 8` (`part_of` hacia `escuela-operacion-iwagranja`), `recursos_metadata: 20`, `validation_result: PASS_KH05_RECONCILED`.
- **Segunda ejecución `--dry-run` (verificación de idempotencia):**
  - `validation: "PASS_KH05_RECONCILED"`, `updated_programs: 0`, `created_rels: 0`, `relacionesNuevas: 0`.

---

## 4. Evidencias de Pruebas Ejecutadas (`AJ-09`, `2026-12-01`)

| Verificación | Entorno / Runtime | Resultado exacto | Detalle observado |
|---|---|---|---|
| Suite unitaria completa (`tests/*.test.mjs`) | Contenedor Node 26 LTS (`formacion_staging-formacion_staging_app`) | **`58 / 58` PASS** (`0` fail, `0` skipped, `19.09s`) | Incluye las 23+ pruebas base/regresión (`KH-01`..`KH-04`) y las 6 pruebas nuevas en [`tests/kh05-studio-rubric-cert.test.mjs`](../../tests/kh05-studio-rubric-cert.test.mjs) |
| Verificación integral E2E + UI [`scripts/verify-kh05-staging.mjs`](../../scripts/verify-kh05-staging.mjs) | Staging vivo (`http://127.0.0.1:4338`) + Chromium headless | **`4 / 4` PASS** (`ok: true`) | `KH05-STUDIO-1` (Studio, DAG `409`, `/p/iwg-ruta-*`), `KH05-D06-2` (`9` certificables `0` desfase + `11` retirados/consolidados), `KH05-RUBRIC-CERT-3` (entrega EMT+reflexión -> `422` sin rúbrica / Ejecución=2 -> emisión `HUB-CERT-5XYDR7` + verificador + PDF `%PDF-`), `KH05-UI-4` (`5` capturas, móvil `390x844` sin overflow, `0` errores JS/console/HTTP>=500) |
| Regresión [`scripts/verify-kh01-staging.mjs`](../../scripts/verify-kh01-staging.mjs) | Staging vivo (`http://127.0.0.1:4338`) | **`5 / 5` PASS** | Health + `noindex`, SMTP sink, almacenamiento privado, ACL granular evidencias `AJ-10` y perímetro Nginx `D-07` intactos |
| Salud pública + compatibilidad catálogo staging | `127.0.0.1:4338` | **PASS** | `/api/health` (`200`, `strapi:true, redis:true`), `/api/public/recursos` (`staging_recursos_total=76`) |
| Verificación parcial [`scripts/verify-kh02-staging.mjs`](../../scripts/verify-kh02-staging.mjs) | Staging vivo | `DB-SCHEMA-INDEXES` PASS / conteo exacto `43` N/A en staging actual (`53`) | El script asume exactamente `43` programas en BD limpia de backfill y la instancia staging conserva `53` (`+10` registros sintéticos de pruebas `KH-01`/`KH-03`) |

### Capturas UI Reales Verificadas (`KH-05`)
Ubicadas en `/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh05-ui/`:
- `01-studio-ficha-d06.png` — Pestaña 1 modular con conciliación `D-06 Conciliado ✓` (`36 + 204 = 240 min`) y reglas `D-PED-04`.
- `02-studio-estudiantes-ltem.png` — Pestaña 4 con separación LTEM (`Participación` vs `Comprensión Quiz Tier 4A` vs `Desempeño Rúbrica 4N Tier 6`).
- `03-studio-recursos-dag.png` — Studio `/operacion/recursos/escuela-operacion-iwagranja` con los 8 enlaces `part_of` de BioCorral y competencias `COMP-IWG-01..02`.
- `04-entregas-rubrica-4n.png` — `/operacion/entregas` con evaluación de 4 dimensiones (1–4), EMT y reflexión metacognitiva.
- `05-verificar-certificado-d06.png` — `/verificar/HUB-CERT-5XYDR7` con desglose `36 min + 204 min`, LTEM Tier 6, competencias validadas y PDF.

---

## 5. Estado de Infraestructura, Riesgos Residuales y Siguiente Paso en Roadmap (`Gate V2`)

1. **Riesgo operativo de capacidad de disco (`/dev/sda1`):** **`5.3 GB` libres (`98%` usado sobre `194 GB`)** tras los builds de imágenes y `build cache` (`7.428 GB` en `docker system df`). Se recomienda ejecutar limpieza de build cache (`docker builder prune`) / ampliación de volumen antes de iniciar `KH-06` y `KH-07`.
2. **Alcance y restricciones cumplidas:** No se desplegó en producción, no se habilitaron ventas reales, ni se iniciaron funcionalidades exclusivas de `KH-06` (`EventEdition` independiente sin curso / agenda compartida en Reservas), `KH-07` (flujo editorial por estados/roles multi-marca) o `KH-08`/`KH-09`.
3. **Siguiente hito hacia `Gate V2`:** Iniciar **`KH-06`** (`EventEdition` directa, agenda personal, check-in QR y disponibilidad compartida con `app_reservas`) y posteriormente **`KH-07`** (gobernanza editorial por marca) en staging, tras atender el margen de disco del servidor.
