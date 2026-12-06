# Evidencias de Verificación — GATE KH-07 y Convergencia Gate V2 (Staging)

**Fecha de verificación:** 2026-12-01  
**Commit referencia repo (`app_formacion`):** `3fd9271` + cambios locales de `KH-07` verificados en staging  
**Entorno validado:** `formacion_staging` (`http://127.0.0.1:4338`, Strapi `http://127.0.0.1:1351`, Sink `http://127.0.0.1:8029`, PostgreSQL `formacion_staging_db` y Redis `formacion_staging_redis`)  
**Runtime verificado:** Node.js `v26.13.1` (`node:26-alpine`) para compilación y suite completa; Chromium `/snap/bin/chromium` para pruebas E2E UI  
**Respaldo previo en staging:** `/tmp/kh07-pre-staging.dump` (`607K`) y `/tmp/formacion-staging.env.bak-kh07`  
**Estado:** **APROBADO EN STAGING (`GATE-KH-07` cubierto al 100%; convergencia `Gate V2 = KH-05 + KH-06 + KH-07` validada técnicamente en staging)**

---

## 1. Resumen Ejecutivo

La épica **KH-07** formalizó en `formacion_staging` la **Gobernanza Editorial Multi-Marca**, la **Compuerta Editorial Pedagógica de 8 criterios (`KH-PED-016`)**, la **independencia entre madurez técnica y estado editorial/comercial** y una **bitácora append-only de trazabilidad auditada (`registros_editoriales`)**:

- **`66/66` pruebas unitarias PASS** en contenedor `node:26-alpine` (`tests/*.test.mjs`, `16216.185 ms`, `0` fallidas, `0` omitidas), incluyendo `4/4` en `tests/kh07-governance-audit.test.mjs` y validación aditiva Strapi en `tests/kh-schemas-strapi.test.mjs`.
- **`4/4` verificaciones E2E PASS** en `scripts/verify-kh07-staging.mjs` contra `formacion_staging` vivo (`KH07-RBAC-ROLES-1`, `KH07-WORKFLOW-PEDAGOGICAL-GATE-2`, `KH07-INDEPENDENCE-ARCHIVE-AUDIT-3`, `KH07-UI-PLAYWRIGHT-4`), con `4` capturas Chromium sin errores de consola JS ni HTTP `>= 500`.
- **Regresiones completas PASS tras los cambios de `KH-07`:**
  - `verify-kh01-staging.mjs`: **`5/5 PASS`** (`ALL_E2E_CHECKS_PASSED: 5/5`)
  - `verify-kh05-staging.mjs`: **`4/4 PASS`**
  - `verify-kh06-staging.mjs`: **`4/4 PASS`**
- **Base de datos de auditoría staging (`registros_editoriales`):** `45` registros persistidos en `formacion_staging_db` cubriendo las 12 clases de evento (`cambio_oferta`, `cambio_version`, `creacion_recurso`, `transicion_editorial`, `actualizacion_ficha`, `aprobacion_tecnica`, `devolucion`, `publicacion`, `archivo`, `cambio_madurez`, `cambio_relacion`, `edicion_evento`).
- **Producción intacta:** `127.0.0.1:4328/api/health` -> `200 OK` (`strapi: true`, `redis: true`) y DB `formacion` en `sostenibilidad_db` sin alteraciones (`prod_programas=43`, `prod_estudiantes=0`, `prod_matriculas=0`).

---

## 2. Alcance Implementado (Solo Staging / Código Fuente)

### 2.1 Esquemas Strapi v5 y Token Granular (`AJ-01` / `AJ-10`)
- [`strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json`](../../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json): ampliación aditiva con `gobernanza_json` (responsables, dictamen técnico, compuerta pedagógica de 8 criterios y ficha estándar de 22 campos `AJ-12`) y relación inversa `registros_editoriales`.
- [`strapi/src/api/registro-editorial/`](../../strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json): nueva colección aditiva (`collectionName: registros_editoriales`, `draftAndPublish: false`) con `event_key` único, `accion`, `actor_username`, `actor_role`, `editorial_role`, `estado_editorial_anterior/nuevo`, `madurez_anterior/nueva`, `estado_produccion_anterior/nuevo`, `observaciones`, `snapshot_compuerta_json`, `metadata_json` y `ocurrido_at`.
- [`strapi/scripts/provision-staging-token.js`](../../strapi/scripts/provision-staging-token.js): rotación del token granular `formacion-staging-bff-granular` (`permissionsCount: 89`, tipo `custom`, expiración 90d hasta `2027-03-01`) añadiendo permisos exclusivamente *append-only* (`find`, `findOne`, `create`) sobre `api::registro-editorial.registro-editorial`.

### 2.2 Motor de Gobernanza, 9 Roles por Marca y Auditoría (`app_formacion`)
- [`src/lib/kh-governance-core.mjs`](../../src/lib/kh-governance-core.mjs) (+ `.d.mts`):
  - **9 roles canónicos (`EDITORIAL_ROLES`):** `superadmin`, `director_marca`, `autor_productor`, `coautor`, `revisor_tecnico`, `revisor_editorial`, `curador_catalogo`, `facilitador_mediador`, `auditor_lectura` con matriz explícita `ROLE_CAPABILITIES_MATRIX` (17 capacidades granulares) y mapeo retrocompatible para sesiones previas (`superadmin`, `revisor`, `operador`).
  - **Máquina de estados (`EDITORIAL_TRANSITIONS`):** flujo obligatorio `borrador -> revision_tecnica -> revision_editorial -> publicado -> en_actualizacion -> archivado/retirado`, con devoluciones auditadas mediante observaciones obligatorias y bloqueo `409 invalid_editorial_transition` ante atajos.
  - **Compuerta Pedagógica `KH-PED-016` (`PEDAGOGICAL_GATE_CRITERIA`):** exige los **8 criterios** (`proposito_conductual`, `clasificacion_necesidad`, `techo_carga_cognitiva`, `cero_neuromitos`, `anticipacion_errores_emt`, `accesibilidad_movil_claro`, `seguridad_tecnica`, `verificacion_minima`) y escaneo anti-VAK/neuromitos (`scanForbiddenVakContent`).
  - **Independencia de madurez y Ficha 22:** `evaluateMaturityTransition` actualiza `madurez_tecnica` (`experimental..consolidado`) sin alterar `estado_editorial` ni disponibilidad comercial; `evaluateFicha22Completeness` calcula la cobertura de los 22 campos de [`INVENTARIO-ACTIVOS-PENDIENTES.md`](./INVENTARIO-ACTIVOS-PENDIENTES.md).
- [`src/lib/auth.ts`](../../src/lib/auth.ts), [`src/lib/operacion-recursos-auth.ts`](../../src/lib/operacion-recursos-auth.ts) y [`src/lib/kh-governance-audit.ts`](../../src/lib/kh-governance-audit.ts): sesiones de operador con `editorialRoles` y alcance multi-marca, validación de capacidades (`assertOperatorCapability`) y registro/consulta filtrada en `registros-editoriales`.

### 2.3 APIs, Catálogo Público y UI Operativa
- [`src/pages/api/operacion/recursos/gobernanza.ts`](../../src/pages/api/operacion/recursos/gobernanza.ts): `GET` (cola por marca, compuerta pedagógica, Ficha 22, transiciones habilitadas e historial auditado) y `POST` (`transition_editorial`, `update_maturity`, `update_production`, `save_checklist` / `update_ficha_22`).
- Refuerzo RBAC por capacidad + auditoría en `src/pages/api/operacion/recursos/` (`index.ts`, `versiones.ts`, `activos/upload.ts`, `ofertas.ts`, `relaciones.ts`, `ediciones.ts`).
- [`src/lib/kh-catalog-loader.ts`](../../src/lib/kh-catalog-loader.ts) y [`src/pages/p/[slug].astro`](../../src/pages/p/[slug].astro): el descubrimiento público muestra únicamente `estado_editorial IN ['publicado', 'en_actualizacion']`; borradores y en revisión solo son visibles en vista previa por operadores con alcance de marca, y `archivado`/`retirado` desaparecen de vitrina pública manteniendo vigentes los `AccessGrant` previos.
- `src/components/recurso/AdaptiveResourceDetail.astro` (evidencia de la época del gate; el componente se retiró después en `98b1774`): insignia visual diferenciada `Madurez técnica` (ámbar en `experimental`/`preliminar`, esmeralda en `validado`/`consolidado`).
- [`src/pages/operacion/gobernanza.astro`](../../src/pages/operacion/gobernanza.astro), [`src/pages/operacion/recursos/[slug].astro`](../../src/pages/operacion/recursos/%5Bslug%5D.astro) (Sección 5 `#gobernanza-kh07`), [`src/pages/operacion/recursos/index.astro`](../../src/pages/operacion/recursos/index.astro), [`src/pages/operacion/index.astro`](../../src/pages/operacion/index.astro) y [`src/components/OperacionSidebar.astro`](../../src/components/OperacionSidebar.astro).

---

## 3. Evidencia Detallada de Pruebas

### 3.1 Suite Unitaria Completa (`node:26-alpine`)
Comando:
```bash
cd /home/ubuntu/negocio/data/app_formacion && docker build -q --target build -t formacion_kh07_verify . && docker run --rm -v /home/ubuntu/negocio/data/app_formacion/strapi:/app/strapi:ro formacion_kh07_verify node --test tests/*.test.mjs
```
Resultado observado:
- `tests 66 | pass 66 | fail 0 | cancelled 0 | skipped 0 | duration_ms 16216.185`
- Incluye `4/4` en `tests/kh07-governance-audit.test.mjs` y `2/2` en `tests/kh-schemas-strapi.test.mjs`.

### 3.2 Verificación E2E KH-07 (`scripts/verify-kh07-staging.mjs`)
Resultado observado (`4/4 PASS`):
1. **`[PASS] KH07-RBAC-ROLES-1`:** roles granulares en `/tmp/formacion-staging.env` (`autor_granja`, `rev_tec_granja`, `rev_ed_granja`, `auditor_granja` en `iwage_granja` + `rev_espacios` en `espacios_plus`); `autor_granja` crea borrador (`200`), bloqueado al intentar atajo directo a `publicado` (`409`), `rev_espacios` bloqueado en lectura cruzada (`403`), `auditor_granja` consulta (`200`) y es bloqueado en transición (`403`).
2. **`[PASS] KH07-WORKFLOW-PEDAGOGICAL-GATE-2`:** recurso `kh07-guia-riego-mx54osai` oculto del catálogo y `/p/[slug]` mientras está en borrador/revisión (`302`), ciclo `borrador -> revision_tecnica -> devolucion (observaciones obligatorias) -> revision_tecnica -> revision_editorial -> rechazo 409 con 7/8 criterios -> rechazo 409 con texto VAK -> publicado con 8/8 criterios` y aparición inmediata en `/api/public/recursos`.
3. **`[PASS] KH07-INDEPENDENCE-ARCHIVE-AUDIT-3`:** `madurez_tecnica` escala `experimental -> validado` vía `rev_tec_granja` manteniendo `estado_editorial = publicado` (bloqueado `403` para `autor_granja`); tras adquirir `AccessGrant` gratuito, `rev_ed_granja` archiva el recurso (`publicado -> archivado`), desaparece de `/api/public/recursos` mientras la descarga `/api/assets/[key]/download` responde `200 OK` al titular; `13` eventos verificados en `registros_editoriales`.
4. **`[PASS] KH07-UI-PLAYWRIGHT-4`:** `4` capturas Chromium reales en `/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh07-ui/` inspeccionadas visualmente con `0` errores JS ni respuestas HTTP `>= 500`:
   - `01-tablero-gobernanza-kh07.png` (`/operacion/gobernanza` como `rev_ed_granja`, `14` recursos de `iwage_granja`, badges de estado, madurez independiente, compuerta `KH-PED-016` y Ficha 22).
   - `02-studio-compuerta-pedagogica.png` (`/operacion/recursos/kh07-guia-riego-mx54osai#gobernanza-kh07`, compuerta 8/8, controles independientes de madurez y bitácora de `13` eventos).
   - `03-ficha-publica-madurez-experimental.png` (`/p/kh07-prototipo-exp-mx54osai`, recurso publicado mostrando `Madurez técnica: Experimental`).
   - `04-tablero-auditor-solo-lectura.png` (`/operacion/gobernanza` como `auditor_granja`, `0` botones mutantes `.gov-quick-tr-btn`).

### 3.3 Regresiones E2E Staging Post-Cambio
- `verify-kh01-staging.mjs`: **`ALL_E2E_CHECKS_PASSED: 5/5`**
- `verify-kh05-staging.mjs`: **`4/4 PASS`** (`certCode: HUB-CERT-T8XC7Y`)
- `verify-kh06-staging.mjs`: **`4/4 PASS`** (`edicionCodigo: EVT-KH06-MX54STAH`, `grantCodigo1: CON-2026-4792E172`)

---

## 4. Verificación de Producción, Almacenamiento y Estado Gate V2

- **Producción (`formacion_web` / `sostenibilidad_db`):**
  - `GET http://127.0.0.1:4328/api/health` -> `200 OK` (`{"ok":true,"service":"app_formacion","strapi":true,"redis":true}`).
  - Base `formacion`: `prod_programas=43`, `prod_estudiantes=0`, `prod_matriculas=0`.
- **Almacenamiento (`/dev/sda1`):** `194G` total, `182G` usados (`94%`), **`12G` libres** (margen ajustado; realizar ampliación de disco o limpieza adicional antes de reconstrucciones masivas o promoción a producción).
- **Convergencia `Gate V2` (`AJ-11`):** con `KH-05`, `KH-06` y `KH-07` implementados y verificados en staging sin regresiones sobre `V1`, **Gate V2 queda técnicamente validado en staging**. Siguiente frente: recepción/validación de activos piloto reales (`A-05`) o avance a `KH-08` (V3) / autorización explícita para despliegue productivo.
