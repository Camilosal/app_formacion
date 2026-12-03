# Informe de Evidencias y Cierre — `GATE-KH-02` (`AJ-09`)

- **Fecha:** `2026-11-28`
- **Commit base de referencia:** `3fd9271` (worktree con implementación `KH-01` + `KH-02` sobre línea base `v0.2.1` / `0.2.3-kh02`)
- **Entorno evaluado:** `formacion_staging` (`formacion_staging_db`, `formacion_staging_strapi`, `formacion_staging_app` en `Node.js v26.13.1 Active LTS`)
- **Veredicto `GATE-KH-02`:** **`APROBADO EN STAGING`** *(Habilita evaluación de `Gate Entrada KH-03` tras aprobar `D-03`, `D-04` y contratos transaccionales. **NO autoriza despliegue productivo ni habilita cobros reales.**)*

---

## 1. Auditoría de Capacidad del Servidor (Precondición Operativa 3)

### 1.1 Mediciones Verificadas Antes y Después de `KH-02`
- **Sistema de archivos raíz (`/dev/sda1`):**
  - Tamaño total: `194 GB` · Libre al inicio de `KH-02`: **`13 GB` (`94%` uso)** (`12.2 GB` antes del rebuild Strapi).
  - Libre tras rebuild Strapi/Astro, clonación read-only y cierre `KH-02`: **`11 GB` (`95%` uso)** — por encima del margen mínimo fijado (`>= 5 GB`).
- **Desglose `docker system df` medido antes de `KH-02`:**
  - `Images`: `43` totales (`39` activas), `40.31 GB` (`923.1 MB` reclamables). Entre ellas: `n8nio/n8n` (`2.17 GB`), `documenso/documenso` (`2.20 GB`), `nextcloud:32` (`2.09 GB`), `negocio-espacios_plus_app` (`2.14 GB`), `twentycrm/twenty` (`1.81 GB`), `negocio-espacios_plus_strapi` (`1.71 GB`), `negocio-gallinero_app` (`1.55 GB`), `iwagranja-staging:local` (`1.51 GB`), `formacion_staging-formacion_staging_strapi` (`1.30 GB`), `negocio-formacion_strapi` (`1.32 GB`).
  - `Build Cache`: `3.282 GB` (`9/15` activos).
  - `Local Volumes`: `1.864 GB` (`383 MB` reclamables en volúmenes no montados).
  - `Containers` (capas RW): `2.288 GB` (`60` contenedores).
- **Directorios pesados en host:**
  - `/tmp`: `2.5 GB` · `/var/log`: `1.1 GB` · `backups/`: `95 MB` · `data/app_espacios_plus`: `2.7 GB` · `data/nextcloud`: `1.7 GB` · `data/app_marca_personal`: `1.6 GB` · `data/app_iwage`: `1.4 GB` · `data/app_gallinero`: `1.3 GB` · `data/app_reservas`: `1.1 GB` · `data/app_formacion`: `6.3 MB`.
- **Consumo real del build y migración `KH-02`:** `~2.0 GB` pico temporal durante el rebuild de `formacion_staging_strapi` (`11 GB` finales libres; `0` archivos `.dump` dejados atrás).

### 1.2 Propuestas de Recuperación y Ampliación de Almacenamiento *(sin ejecuciones destructivas no autorizadas)*
1. **Limpieza selectiva de caché y volúmenes huérfanos previa autorización:** revisar `3.28 GB` de Build Cache obsoleto, `923 MB` de imágenes huérfanas y `383 MB` de volúmenes sin contenedor asociado (especialmente residuos de sandboxes QA previos como `iwagranja-r4-*`/`r5-*`), además de auditar qué ocupa los `2.5 GB` en `/tmp`.
2. **Rotación/acotación de logs (`1.1 GB`):** verificar tamaño de `journald` (`/var/log/journal`) y límites de rotación Docker (`max-size`/`max-file`).
3. **Ampliación de capacidad para `KH-03`–`KH-09`:** considerar ampliar el volumen raíz o montar un disco adicional de al menos `+50 GB` dedicado a Docker/volúmenes privados de medios digitales antes de iniciar la carga de binarios de las Olas 1–3 y nuevas imágenes de `KH-03`/`KH-04`.

---

## 2. Contraste de Metadatos Pedagógicos (`D-PED-02`)

En cumplimiento de `D-PED-02`, se contrastaron los cinco metadatos propuestos en [`03-modelo-misiones-vivas.md`](../kh-ped-01/03-modelo-misiones-vivas.md) frente a los campos existentes y las aprobaciones vigentes:

| Atributo en `recurso-conocimiento` | Tipo Strapi | Decisión aplicada en `KH-02` |
|---|---|---|
| `momentos_necesidad` | `json` *(array controlado)* | **Incorporado (aprobado explícitamente).** Valores válidos: `nuevo`, `mas`, `aplicar`, `cambiar`, `resolver`. |
| `contextos_uso` | `json` *(array controlado)* | **Incorporado (aprobado explícitamente).** Valores válidos: `campo`, `taller`, `hogar_espacio`, `oficina_gestion`, `aula_digital`, `visita_fisica`. |
| `objetivos_aplicacion_json` | `json` *(lista corta)* | **Incorporado (aprobado explícitamente).** Estructura `{ accionObservable, barreraPrincipal? }`. |
| `competencias_tags_json` | `json` *(etiquetas ligeras)* | **Incorporado sin duplicidad ni nuevas colecciones.** Prepara etiquetado de capacidades antes de `KH-05` (`D-06`). |
| `modalidad_ayuda_inmediata` | `enumeration` *(nullable)* | **Incorporado como enum ligero.** Identifica ayudas rápidas (`ficha_visual`, `checklist_interactivo`, `microvideo_90s`, `guia_diagnostico`, `consulta_whatsapp`, `qr_estacion`, `no_aplica`) sin activar misiones, LRS, offline-first, comunidades ni IA. |

- **Regla anti-neuromitos y cero inventos:** `recurso-conocimiento/lifecycles.ts` bloquea activamente claves VAK (`estilo_vak`, `vak`, `vark`, `learning_style`), y el script de backfill deja los 5 atributos en **`null`** para los 43 registros migrados hasta completar su curaduría editorial.

---

## 3. Evidencias de Implementación y Pruebas (`AJ-09`)

### 3.1 Suite Unitaria y de Esquemas Consolidada (`KH-01` + `KH-02`)
- **Comando ejecutado:**
  `docker run --rm -v /home/ubuntu/negocio/data/app_formacion/strapi/src:/app/strapi/src:ro formacion_staging_test sh -c 'node -v && npm test'`
- **Runtime:** **`Node.js v26.13.1`** (`node:26-alpine`)
- **Resultado:** **`43` casos ejecutados, `43` aprobados, `0` fallidos, `0` omitidos** (duración `14.25 s`).
  - Mantiene intactas las `36` pruebas consolidadas de `KH-01` (incluidas las `32` originales en `13` archivos) y suma `7` casos nuevos en `tests/kh-schemas-strapi.test.mjs`, `tests/kh-domain-core.test.mjs` y `tests/kh-backfill-core.test.mjs`.

### 3.2 Migración / Backfill Idempotente sobre los 43 Registros en Staging
- **Origen:** snapshot read-only de `sostenibilidad_db.formacion` (`9` marcas, `43` programas, `54` módulos, `63` lecciones, `3` ediciones; `0` modificaciones en producción).
- **Lote ejecutado (`kh02_stg_main`):** `node scripts/seed-kh-backfill.mjs --batch-id kh02_stg_main --sanitize-editions --report /tmp/kh02-backfill-report.json`
  - **Dry-run previo:** `43` recursos planificados, `0` filas escritas (`RECURSOS_AFTER_DRY_RUN=0`).
  - **Cobertura (`43/43` trazables):** `43` `recursos_conocimiento` (`guia`: 10, `microleccion`: 8, `plano`: 6, `formato`: 5, `curso`: 3, `kit_tecnico`: 3, `programa_ruta`: 3, `taller`: 3, `protocolo`: 2), `43` `versiones_recurso` (`v1.0.0`, `es_vigente = true`), `43` `ofertas_comerciales` (todas con **`disponibilidad_comercial = 'pausada'`**, `0` activadas automáticamente) y `1` `relacion-recurso` (`mp-principios-tecnologia-consciente -[derived_from]-> mp-5-principios-tecnologia-consciente`, `D-01`).
  - **Ediciones saneadas / excepciones registradas:** `MELI-2026-11` saneada de `abierta` a `finalizada`; `CAFE-2026-12` y `NAT-2026-12` asociadas a su recurso manteniendo la excepción de `reservas_recurso_slug` nulo sin inventar datos.
  - **Necesidades editoriales registradas (cero inventos):** `43` recursos con `licencia_tipo = null`, `madurez_tecnica = null` y metadatos `D-PED-02 = null` pendientes de curaduría antes de `KH-03`/`KH-04`.
  - **Idempotencia (2da corrida):** `created = { recursos: 0, versiones: 0, ofertas: 0, relaciones: 0 }`.
  - **Reversión selectiva canaria (`--rollback-batch kh02_stg_canary`):** eliminó `1` recurso, `1` versión y `1` oferta canarios conservando intactos `43/43` recursos del lote principal.

### 3.3 Verificación E2E `KH-02` + Regresión Integral `KH-01`
- **`node scripts/verify-kh02-staging.mjs` -> `4/4` grupos aprobados (`0` fallos):**
  1. `DB-SCHEMA-INDEXES`: verificadas las `6` tablas nuevas, los `5` índices únicos PostgreSQL (`uq_versiones_recurso_unica_vigente`, `uq_versiones_recurso_semver`, `uq_relaciones_recurso_triple`, `uq_concesiones_acceso_dedup`, `uq_estudiantes_subject_key`) y `chk_relaciones_recurso_no_self`.
  2. `BACKFILL-43-OF-43`: verificados `43` `programas`, `43` `recursos_conocimiento`, `43` `ofertas_comerciales` (`0` en `disponible`/`preventa`), `MELI-2026-11 = finalizada` y relación `D-01`.
  3. `DOMAIN-INVARIANTS-AND-STUDIO`: validado en vivo vía API Strapi con token granular (`80` permisos): rechazo de segunda versión `es_vigente = true`, rechazo de `ruta_privada` con `../`, bloqueo de `disponibilidad_comercial = 'preventa'`, rechazo de autorreferencia/duplicado/ciclo DAG `requires`, rechazo de `estilo_vak`, autogeneración `SUB-*` en `estudiante`, emisión de **2 `concesion-acceso` independientes `N:1` sobre la misma `matricula`** + **1 `concesion-acceso` sin matrícula** + bloqueo `UNIQUE` ante `origin_dedup_key` duplicada, y flujo completo de creación/publicación/versionado/asociación de activo/oferta/relación/programa/edición.
  4. `BACKWARD-COMPATIBILITY`: `GET /explorar`, `/p/tierras-protocolo-vap-propietarios`, `/p/ep-guia-acabados-barnizado`, `/p/mp-5-principios-tecnologia-consciente`, `/p/mp-principios-tecnologia-consciente`, `/mi-aprendizaje`, `/verificar/CODIGO-INEXISTENTE`, `/aula/escuela-operacion-iwagranja/bienvenida`, `GET /api/public/programas` (`43` programas) y `GET /api/public/programas/ep-guia-acabados-barnizado` sin regresiones.
- **`pg_dump` / `pg_restore` post-`KH-02`:** paridad **`95/95` tablas** y **`43/43` recursos** en `formacion_staging_restore_kh02`.
- **Regresión `KH-01` (`node scripts/verify-kh01-staging.mjs`):** **`5/5` grupos E2E aprobados (`0` regresiones)**.
- **Producción intacta:** tabla `recursos_conocimiento` inexistente (`0`) en `sostenibilidad_db.formacion`; `formacion_web` (`Up 34h`) y `formacion_strapi` (`Up 3d`) sin cambios ni reinicios.

---

## 4. Riesgos Residuales

1. **Vacíos editoriales en los 43 recursos migrados (`4.4`):** todos los recursos conservan `licencia_tipo = null`, `madurez_tecnica = null`, metadatos `D-PED-02 = null` y `0` activos binarios reales descargables. Ninguno podrá pasar a `disponible` cuando se active `release_readiness` en `KH-03` hasta completar la carga privada real (Olas 0–3).
2. **Slugs nulos en `CAFE-2026-12` y `NAT-2026-12`:** las ediciones mantienen `reservas_recurso_slug = null` en origen; requieren conciliación antes de habilitar reservas/inscripciones de esas ediciones en `KH-03`/`KH-06`.
3. **Capacidad en disco del servidor (`11 GB` libres en `/`):** aunque suficiente para completar `KH-02`, el margen exige limpieza autorizada o ampliación de disco antes de almacenar binarios de producción o ejecutar los próximos builds de `KH-03`/`KH-04`.
4. **Permisos en producción:** ningún esquema, índice ni cambio de runtime Node 26 ha sido desplegado a producción; requiere autorización de liberación separada (`AJ-05`).
