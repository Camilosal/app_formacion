# CHANGELOG — Plan Maestro de Iwagé Conocimiento

Todos los cambios relevantes entre la especificación inicial (`0.1.0`), la reconciliación técnica (`0.2.0`), el cierre documental (`0.2.1` / `KH-00R.1`) y la ejecución técnica se registran aquí.

---

## [0.4.1-adr008] - 2026-12-04 (ADR-008 Aprobado — Entrada KH-10 Autorizada en Staging)

### Aprobaciones y Gobierno
- **`ADR-008` aprobado (alcance: `KH-10.1`–`KH-10.3` en sus entornos de staging, sin producción):** aprobado por Arquitectura / Dirección el `2026-12-04`. `AJ-03` satisfecho: el ADR deja de estar en `Propuesto` y constituye autorización de implementación para **`KH-10.1`** (roles funcionales en `app_reservas`), **`KH-10.2`** (actor y anclas en `app_formacion`) y **`KH-10.3`** (vinculación página→recurso en `app_iwage`). **`KH-10.4`** (producción de contenido por marca) **queda fuera** de esta autorización: cada marca conserva su propio ciclo spec → plan.
- **Registro en los documentos de gobierno:** actualizada la fila de `ADR-008` en `INDICE-DOCUMENTACION-VIGENTE.md` (`0.4.1`, `Aprobado`) y el marcador de estado de la épica **`KH-10` (`V4`)** en `ROADMAP.md`, tanto en la tabla de liberaciones como en el nodo `KH10` del diagrama de secuencia, para que ninguno de los dos contradiga al ADR.
- **Lo que NO autoriza esta aprobación:** ningún despliegue productivo (`AJ-05` reserva producción para un acta de promoción independiente, con evidencias, riesgos residuales, plan de reversión y aprobación explícita); el redactado del contenido formativo de `KH-10.4`; las reseñas de `Hospeda` (bloqueadas hasta existir la entidad `reseña` y el flujo post-estadía, §5); y la apertura de ninguna épica posterior a `KH-10`. Esta entrada es documental: no modifica `src/`, `strapi/` ni `tests/`, y no ejecuta migraciones ni backfills.

---

## [0.4.0-adr008] - 2026-12-04 (Propuesta ADR-008: Direccionamiento por Actor, Anclas de Sitio y Roles de Aliado — `KH-10`)

### Propuesta y Registro Documental (`Propuesto`, sin autorización de implementación por `AJ-03`)
- **`adr/ADR-008-direccionamiento-por-actor-anclas-sitio-y-roles-aliado-kh10.md`:** redactado el ADR que introduce el eje **actor** junto a los de marca y momento. Origen: `app_iwage/docs/superpowers/specs/2026-12-04-contenido-formativo-actores-iwage-design.md`, aprobado en brainstorming con dirección.
- **Diagnóstico que lo motiva:** `VOCABULARIO-Y-ESTADOS.md` no definía ninguna dimensión de audiencia y `/api/public/recursos` filtraba solo por `marca` y `categoria`, por lo que un propietario de `iwage_hospeda` e `iwage_naturaleza` no podía recibir su contenido sin recibir el de otras marcas.
- **Regla de no colisión de roles (§2):** declaradas explícitamente las tres vocabularios preexistentes — 9 roles editoriales de `kh-governance-core.mjs` (`KH-07`), `session.rol` y el claim `studioScope.role` del SSO (`ADR-007` §2.3) y el nuevo `ROLES_ALIADO` — con nombres de campo separados (`roles`, `aliado_roles`, `actores_objetivo`) para que ninguna lectura existente de `role` cambie de significado.
- **Modelo aditivo (`3` campos, `4` catálogos, `0` colecciones nuevas):** `aliado.roles` en `app_reservas` (fuente de verdad, conviviendo con `tipo`), `recurso-conocimiento.actores_objetivo` y `.anclas_sitio`, `marca-origen.aliado_roles` como reflejo sincronizado. Núcleo de 6+11 colecciones de `ADR-001` intacto.
- **Decisión de acoplamiento (§3.4):** los roles se consumen por reflejo sincronizado y **no** ampliando el token SSO HMAC, para no congelar permisos variables en el login sobre un claim ya auditado.
- **Bloque dependiente (§5):** el contenido de reseñas de Hospeda queda registrado como `borrador` + `disponibilidad_comercial: pausada` con relación `requires` al flujo post-estadía, no omitido.

### Ajustes Documentales Derivados
- **`INDICE-DOCUMENTACION-VIGENTE.md`:** registrada la fila de `ADR-008` (`0.4.0`, `Propuesto`) en el registro maestro.
- **`ROADMAP.md`:** añadida la épica **`KH-10` (`V4`)** a la tabla y al diagrama, declarando que excede las 10 fases originales (`00–09`) y los 19 sprints nominales (`0–18`) en lugar de renumerarlos.
- **`ROADMAP.md` — corrección de diagrama:** eliminado el nodo duplicado `GateInKH01` definido dos veces con etiquetas distintas. Vigente la variante `D-07 + A-01..A-04, A-06 + ADR-003, ADR-005`, que coincide con `GATE-ENTRADA-KH01.md` (condición nº 6 = `A-06`, upgrade a `node:26-alpine`).
- **Gramática del renombre `IwaGranja` → `BioCorral`:** corregido `e BioCorral` -> `y BioCorral` en el encabezado `[0.2.7-kh05]` (la conjunción `e` correspondía al topónimo empezado en *i*, no a `BioCorral`). Verificado que el renombre conserva los identificadores literales no renombrables: `escuela-operacion-iwagranja`, `iwg-ruta-*`, `app_iwagranja`, `iwage_granja` y `source=iwagranja`. Los demás archivos de `docs/kh-00/` con este renombre quedan pendientes de su propio commit.

---

## [0.3.2-v3-prod] - 2026-12-02 (Promoción Controlada de Núcleo V3 Hub a Producción)

### Ejecución V3 en Producción (`PLAN-PROMOCION-PRODUCCION-V3.md`)
- **Respaldo y Migración (`sostenibilidad_db`):** detenido temporalmente `formacion_staging` (volúmenes preservados), creado respaldo `RPO=0` en `/home/ubuntu/negocio/backups/pre-kh-v3-202612020456/`, reconstruido `formacion_strapi` (`7` tablas y columnas V3 en `formacion`), rotado `STRAPI_FORMACION_TOKEN` a `formacion-prod-bff-granular` (`id=6`, `116` permisos `custom`, `.env` intacto con `401` líneas), y aplicadas columnas V3 de `app_reservas` (`recursos_reservables.comision_override_pct` y `liquidaciones_aliados`).
- **Infraestructura y Arranque (`docker-compose.yml`):** añadidas `QDRANT_URL=http://qdrant:6333`, `QDRANT_COLLECTION=kh09_prod_conocimiento` y placeholders opcionales en `formacion_app`; con autorización explícita en línea `1388`, guardado `npm install` de `reservas_strapi` tras `[ -x node_modules/.bin/strapi ]` para evitar bloqueo >25 min sobre `node:20-alpine`.
- **Despliegue y Verificación `PROD-V3-1..7`:** reconstruidos y levantados `formacion_web`, `reservas_web` y `reservas_payment_retry_worker` (manteniendo excluidos `gallinero_web` y `espacios_plus_web`). Verificado `200 OK` en `/api/health`, `qdrant:6333`, `reservas_strapi` (`/admin/init` `200`), `:4326/api/recursos`, `/api/disponibilidad`, `43/43` ofertas conservadas en `pausada`, `9/9` APIs V3 anónimas en `401`, `4/4` Nginx en `403`, y `2.674GB` de build cache podados (`/dev/sda1` `11G` libres, `95%`).

---

## [0.3.2-plan-v3] - 2026-12-02 (Plan de Promoción Controlada V3 y Validación Completa PostgreSQL de `app_reservas`)

### Auditoría Pre-Despliegue y Documentación V3
- **Plan de Promoción V3 ([`PLAN-PROMOCION-PRODUCCION-V3.md`](./PLAN-PROMOCION-PRODUCCION-V3.md)):** redactado el runbook incremental V2 → V3 delimitando el pase al **Núcleo V3 Hub** (`formacion_strapi`, `reservas_strapi`, `formacion_app` con `QDRANT_URL` + `QDRANT_COLLECTION=kh09_prod_conocimiento`, `reservas_app` y `reservas_payment_retry_worker`), rotando `STRAPI_FORMACION_TOKEN` (`89 -> 116` permisos `custom`) y excluyendo `gallinero_app`/`espacios_plus_app` por sus WIP ajenos a V3 (`drizzle/0023..0029` en `app_gallinero` y cotizaciones/Odoo en `app_espacios_plus`).
- **Corrección y Validación Completa `app_reservas`:** añadido `fallbackPeriodo` en `src/lib/liquidaciones-core.mjs` / `api/admin/liquidaciones/index.ts` e inyectado el módulo en `tests/experiencias-hospedajes-fase3.test.mjs`; corrida completa contra PostgreSQL 16 temporal (`tests/*.test.mjs`): **`123` PASS, `0` FAIL, `1` SKIP** (subprueba externa Strapi) y `astro build` `exit 0` (`11.09s`).

---

## [0.3.1-kh09] - 2026-12-02 (Cierre Técnico KH-09 y Gate V3 en Staging — Multi-Marca Aliada, Licencias Institucionales, Comunidad 90-9-1, Open Badges 3.0 y Qdrant RAG)

### Implementación `KH-09` (`formacion_staging` + `qdrant` + `app_reservas`)
- **Esquemas Strapi v5 y Token Staging (`116` permisos):** creadas `perfil-productor`, `licencia-institucional` y `contribucion-comunidad` (`draftAndPublish: false`), extendidas `marca-origen`, `oferta-comercial`, `recurso-conocimiento`, `registro-editorial` y `certificado`, añadidos `7` índices en `strapi/src/index.ts`, respaldo `/tmp/kh09-pre-staging.dump` (`711K`) y token granular `formacion-staging-bff-granular` (`id: 10`, `116` permisos); extendidos esquemas locales de `app_reservas` (`recurso-reservable` y `liquidacion-aliado`).
- **`KH-09.1` Aliados Multi-Marca, SSO, Liquidaciones y Licencias:** en `app_formacion`, `kh-aliados-core.mjs`, `kh-licencias-core.mjs`, confianza progresiva `curado -> verificado_autonomo` en `kh-governance-core.mjs`, SSO aliado en `hmac.mjs` + `portal-auth.ts` + `/auth/sso`, `/api/operacion/aliados`, `/operacion/aliados`, `/marca/[marca]`, `/api/operacion/licencias`, `/api/mi-aprendizaje/licencias` y `/mi-aprendizaje/licencias`; en `app_reservas`, `liquidaciones-core.mjs`, `/api/admin/liquidaciones`, `/api/admin/recursos/sync`, `/api/portal/sso-formacion`, `/mi-cuenta/liquidaciones` y `/aliados`.
- **`KH-09.2` Comunidad Curada (`90-9-1`):** `kh-comunidad-core.mjs`, `/api/comunidad` (identidad `subject_key`/`documentId` corregida), `/api/operacion/comunidad`, `/comunidad` y `/operacion/comunidad` (consentimiento revocable, cero PII pública, *White Hat* anti-autovoto y rol `peer_mentor`/`mediador`).
- **`KH-09.3` (`D-PED-06`) Open Badges 3.0, Qdrant RAG y Home Assistant:** `kh-openbadges-core.mjs`, `certificado-emision.ts`, `/api/public/certificados/[codigo]/badge.json`, botón en `/verificar/[codigo]`; `kh-rag-core.mjs`, `kh-rag-qdrant.ts` (red `negocio_negocio_default` hacia `qdrant:6333`), `/api/aula/asistente`, panel en `[leccion].astro`, `/api/operacion/qdrant/indexar`, `/api/operacion/asistente-cohorte`, `/operacion/asistente`; `kh-ha-core.mjs`, `kh-ha.ts` y `/api/mi-aprendizaje/telemetria` (`GET`-only + fallback).

### Evidencia (`GATE-KH-09-EVIDENCIAS.md`)
- **`app_formacion`:** `76/76` pruebas unitarias non-vite (`7908.74ms`, montando `strapi/` y `nginx.conf`) + `1/1` `portal-auth.test.mjs` en etapa `build` (`Magic Link + SSO HMAC`), E2E `verify-kh09-staging.mjs` **`6/6` PASS** (`red-agro-mx5l5we3`, `CONV-INSTITUTO-SE-NUUR`, `COM-2026-E25A580F`, `CRT-KH09-MX5L5WE3`), `kh09_staging_conocimiento` en Qdrant con `10` puntos (`status: green`), regresiones `KH-01` `5/5`, `KH-05` `4/4`, `KH-06` `4/4`, `KH-07` `4/4`, `KH-08` `4/4` y `5` capturas Chromium en `screenshots-kh09-ui/`.
- **`app_reservas`:** `npm run build` OK (`13.80s`) y **`77/77` PASS** en batería no-Postgres (`36826.36ms`, incluyendo `kh09-aliados-liquidaciones.test.mjs`). Producción intacta (`formacion_web` healthy `43` publicados, `prod_ests=1`, `/dev/sda1` `14G` libres `94%`).

---

## [0.3.1-adr007] - 2026-12-02 (Formalización Arquitectónica de KH-09 en ADR-007)

### Documentación V3 (`ADR-007`)
- **Especificación completa `KH-09` ([`adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md`](../ADR/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md)):** formalizadas las decisiones de diseño de `KH-09.1` (marca-origen propia por aliado + `perfil-productor`, confianza progresiva `curado -> verificado_autonomo`, puente SSO HMAC desde `/mi-cuenta` en `app_reservas` hacia Studio acotado, `oferta-comercial.reservas_aliado_id` + `comision_override_pct` y liquidaciones unificadas `reservas + ordenes`, más `licencia-institucional` híbrida con coordinador opcional), `KH-09.2` (`contribucion-comunidad` moderada *White Hat* `90-9-1`) y `KH-09.3` (Open Badges 3.0 JSON-LD sin LRS externo, RAG `qdrant` prefiltrado por `AccessGrant` en 3 modos no-resolutivos y Home Assistant `read-only` agregado). Solo documentación, sin despliegue ni código aún.

---

## [0.3.0-kh08] - 2026-12-02 (Inicio V3: Implementación KH-08 en Staging — Laboratorio 30/60/90, Portafolio Consentido, xAPI-ready y Puentes Multi-App)

### Diseño y Arquitectura V3 (`ADR-006`)
- **Decisiones formalizadas (`ADR-006`):** redactada la especificación V3 ([`adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md`](../ADR/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md)) definiendo `KH-08` secuencial en staging (`KH-08.1 -> KH-08.2 -> KH-08.3`), el aplazamiento de `D-PED-05` (*offline-first* / `IndexedDB`) hasta Piloto 1 y los guardrails de `D-PED-06` para `KH-09` (`qdrant` prefiltrado por `AccessGrant`, Open Badges 3.0 JSON-LD, sin LRS externo aún y Home Assistant agregado solo lectura).

### Implementación `KH-08` (`formacion_staging` + `app_gallinero` + `app_espacios_plus`)
- **Esquemas Strapi v5 y Token Staging (`102` permisos):** creadas `proyecto-usuario`, `hito-proyecto` y `evento-aprendizaje` (`draftAndPublish: false`), extendida `entrega-practica` (`espacios_plus`, relaciones `proyecto`/`hito`, consentimiento/revocación y `revisiones_pares_json`), añadidos `4` índices en `strapi/src/index.ts`, respaldo previo `/tmp/kh08-pre-staging.dump` (`632K`) y token granular `formacion-staging-bff-granular` (`id: 9`, `permissionsCount: 102`).
- **`KH-08.1` Proyectos y Recomendador Anti-Burbujas:** `kh-projects-core.mjs`, `kh-projects-loader.ts`, `/api/mi-aprendizaje/proyectos` y `/mi-aprendizaje/proyectos` (presets `30/60/90`, `15/45/90`, `30/60/120`, agregación LTEM 5 capas y recomendador École 42 máx. 3 sobre `relacion-recurso`).
- **`KH-08.2` Portafolio y `xAPI-ready`:** `kh-xapi-core.mjs`, `kh-xapi.ts`, `/api/mi-aprendizaje/eventos`, instrumentación en `progreso`/`entregas`/`revisar`/`certificado-emision`/`checkin`, `kh-portfolio-core.mjs`, `/api/mi-aprendizaje/evidencias/consentimiento`, `/api/aula/peer-review`, `/api/portafolio/evidencias/[entregaId]/archivo` y `/portafolio`.
- **`KH-08.3` Ecosistema Multi-App y Estaciones QR:** en `app_formacion`, `kh-ecosistema-core.mjs`, webhook HMAC `/api/integrations/ecosistema/practice-event`, `/api/public/contextual-guides`, `/r/[slug]` y `/go/[slug]`; en `app_gallinero`, `src/lib/formacion-practice-bridge.ts`, `/api/escuela/practica` y enlace QR en `escuela/[routeId]/[lessonId]/page.tsx`; en `app_espacios_plus`, `src/lib/formacion-bridge.ts` integrado en guías, configurador y `cursos-talleres`.

### Evidencia (`GATE-KH-08-EVIDENCIAS.md`)
- **`app_formacion`:** `69/69` unitarias en `node:26-alpine` (`22191.61ms`), E2E `verify-kh08-staging.mjs` `4/4` (`PRY-2026-B8667908`), regresiones staging `KH-01` `5/5`, `KH-05` `4/4`, `KH-06` `4/4`, `KH-07` `4/4`, `3` proyectos / `9` hitos / `37` eventos xAPI en `formacion_staging_db` y `3` capturas Chromium en `screenshots-kh08-ui/`.
- **`app_gallinero` y `app_espacios_plus`:** en `app_gallinero`, `formacion-practice-bridge.test.ts` `3/3`, `typecheck` `0` errores y `next build` verde; en `app_espacios_plus`, `formacion-bridge.test.mjs` `3/3`, `test:configurador` `270` PASS / `0` FAIL / `2` SKIP (aisladas preexistentes), `check:configurador` `0` anomalías, `typecheck` `0` errores y `astro build` verde (`31.35s`). Producción intacta (`programas_pub=43`, `estudiantes=1`, `matriculas=0`, `/dev/sda1` `12G` libres `94%`).

---

## [0.2.10-v2-prod] - 2026-12-01 (Promoción Controlada de Gate V2 a Producción Sin Ventas Reales)

### Validación Previa, Capacidad y Despliegue (`PLAN-PROMOCION-PRODUCCION-V2.md`)
- **`app_reservas` (`tests/*.test.mjs`):** actualizadas las 3 aserciones regex UI en `tests/experiencias-hospedajes-fase2.test.mjs` y `tests/portal-ui.test.mjs` alineándolas al rediseño `/mi-cuenta` del `2026-11-29`. Suite verificada en Docker Node 22 con PostgreSQL temporal y `pg` de `strapi/node_modules`: `npm run build` limpio y **`120` PASS, `0` FAIL, `1` SKIP** (subprueba Strapi externo `ok 67`).
- **Espacio y Respaldos:** detenidos `formacion_staging_*` (conservando volúmenes) y podada caché/imágenes colgantes (`16G` libres en `/dev/sda1`, `93%`). Respaldo completo en `/home/ubuntu/negocio/backups/pre-kh-v2-202612012122/` (`formacion.dump`, `reservas.dump`, `.env.bak`, `docker-compose.yml.bak`, `formacion_private_uploads.tar.gz`).
- **Migración, Token y Reconciliación V2:** reconstruido `formacion_strapi` (`16` columnas V2 + `registros_editoriales`), rotado token productivo `formacion-prod-bff-granular` (`id=5`, `89` permisos `custom`), ejecutado `reconcile-kh05.mjs` (`D-06` híbrida + `8` relaciones `part_of` BioCorral, segunda pasada `--dry-run` `0` cambios), y reconstruidos `formacion_web`, `reservas_web` y `reservas_payment_retry_worker`.
- **Verificación `PROD-V2-1..6`:** `formacion` y `reservas` saludables, `43/43` ofertas conservadas en `pausada` (`adquiribles=0`), `409 resource_not_ready` en checkout piloto, `403`/`401`/`302` perimetrales, `0` estudiantes/concesiones/certificados, y worker billing sano.

---

## [0.2.9-kh07] - 2026-12-01 (Implementación KH-07 en Staging y Cierre Técnico Gate V2: Gobernanza Editorial Multi-Marca, Compuerta Pedagógica y Auditoría)

### Documentación Operativa V2
- **Plan de Promoción Controlada V2 ([`PLAN-PROMOCION-PRODUCCION-V2.md`](./PLAN-PROMOCION-PRODUCCION-V2.md)):** redactado runbook incremental desde la línea base **V1 productiva** (verificada en `sostenibilidad_db`: `43` recursos/versiones/ofertas `pausada`, token `id=4` de `86` permisos, `0` estudiantes) hacia **Gate V2 (`KH-05 + KH-06 + KH-07`)** sin activar ventas ni modificar infraestructura sin autorización (`AJ-05`), incluyendo rotación de token a `89` permisos, reconciliación `reconcile-kh05.mjs`, validación previa del delta pendiente en `app_reservas`, mitigación de disco (`12–14 GB` libres) y rollback diferenciado `ADR-004`.

### Implementación `KH-07` (`formacion_staging`)
- **Esquemas aditivos Strapi v5 (`AJ-01`):** añadida colección *append-only* `registro-editorial` (`registros_editoriales`, `draftAndPublish: false`) y campos `gobernanza_json` + relación `registros_editoriales` en `recurso-conocimiento`. Actualizado `provision-staging-token.js` (`permissionsCount: 89`, añadiendo únicamente `find`/`findOne`/`create` sobre `registro-editorial`).
- **Gobernanza Editorial y 9 Roles (`app_formacion`):** creados `src/lib/kh-governance-core.mjs` (+ `.d.mts`) y `src/lib/kh-governance-audit.ts` implementando los 9 roles editoriales por marca (`superadmin`, `director_marca`, `autor_productor`, `coautor`, `revisor_tecnico`, `revisor_editorial`, `curador_catalogo`, `facilitador_mediador`, `auditor_lectura`), máquina de estados estricta `borrador -> revision_tecnica -> revision_editorial -> publicado -> en_actualizacion -> archivado/retirado`, **Compuerta Pedagógica de 8 criterios + escaneo anti-VAK (`KH-PED-016`)**, independencia de `madurez_tecnica` y evaluación de Ficha Estándar 22 campos (`AJ-12`).
- **APIs, Visibilidad Pública y UI Operativa:** ampliados `auth.ts` y `operacion-recursos-auth.ts`, creados `/api/operacion/recursos/gobernanza` y `/operacion/gobernanza.astro`, incorporada Sección 5 `#gobernanza-kh07` e historial auditado en `/operacion/recursos/[slug].astro`, reforzado RBAC + registro de auditoría en endpoints `/api/operacion/recursos/*`, filtrada vitrina pública en `kh-catalog-loader.ts` y `p/[slug].astro`, e insignia diferenciada de madurez en `AdaptiveResourceDetail.astro`.

### Evidencia (`GATE-KH-07-EVIDENCIAS.md`)
- `66/66` pruebas unitarias en `node:26-alpine` (`16216.185 ms`, incluyendo `4/4` `kh07-governance-audit.test.mjs`), `4/4` E2E `verify-kh07-staging.mjs` (con `4` capturas Chromium reales y `45` registros en `registros_editoriales`), y regresiones completas `5/5` `verify-kh01-staging.mjs`, `4/4` `verify-kh05-staging.mjs` y `4/4` `verify-kh06-staging.mjs`. Producción intacta (`prod_programas=43`, `prod_estudiantes=0`, `127.0.0.1:4328/api/health` 200 OK) y `/dev/sda1` con `12G` libres (`94%`). Con `KH-05 + KH-06 + KH-07` aprobados, **Gate V2 queda validado en staging**.

---

## [0.2.8-kh06] - 2026-12-01 (Implementación KH-06 en Staging: EventEdition Directa, Agenda `.ics`, Check-in QR sin Matrícula y Cupos Compartidos)

### Implementación `KH-06` (`formacion_staging` + pruebas en `app_reservas`)
- **Esquemas aditivos Strapi v5 y controlador:** ampliados `edicion-cohorte` (`modalidad`, `requiere_qr`, `agenda_sesiones_json`, `config_disponibilidad_json`, `notas_logistica`, `sincronizado_reservas_at`, `concesiones`) y `concesion-acceso` (`edicion`, `qr_token` único, `asistencia_confirmada_at`, `checkin_metadata_json`). Actualizado `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts` para vincular `edicion` sin `programa`, emitir `qr_token` y marcar `abierta -> llena` al alcanzar `cupo_maximo`.
- **Motor de eventos y catálogo (`app_formacion`):** creado `src/lib/kh-events-core.mjs` (+ `.d.mts`) con clasificación de reservas, validación de agenda de sesiones, normalización de disponibilidad, snapshot de cupo, generador `.ics` y constructor de agenda personal; ampliados `src/lib/kh-domain-core.mjs` (`evaluateReleaseReadiness`), `src/lib/kh-catalog-core.mjs` (`edicionesAbiertas`) y `src/lib/mi-biblioteca-loader.ts`.
- **Endpoints y vistas UI:** creados `/api/operacion/recursos/ediciones`, `/api/agenda/[codigo].ics` (`401`/`403`/`200`) y `/mi-aprendizaje/agenda.astro`; actualizados `/api/operacion/asistencia/checkin` (roster por `edicionCodigo` + check-in `MAT-`/`CON-`/`QR-`), `/operacion/asistencia.astro`, `/operacion/recursos/[slug].astro`, `/p/[slug].astro`, `AdaptiveResourceDetail.astro`, `/mi-aprendizaje/index.astro`, `reservas-sync.ts`, `free-acquisition-handler.ts` y `/api/checkout/iniciar`.
- **Disponibilidad compartida en `app_reservas`:** soporte de ventana `fecha_desde`/`fecha_hasta` en `src/lib/disponibilidad.ts`, `tipoEvento` y `reservaSlot` opcional en `formacion-outbox-core.mjs` / `formacion-enrollment-outbox.ts` y `mi-cuenta/aprendizaje.astro`. Ajustado `scripts/staging-sink.mjs` con ID de cliente determinístico por SHA-256.

### Evidencia (`GATE-KH-06-EVIDENCIAS.md`)
- `62/62` unitarias `app_formacion` en `node:26-alpine` (`14507.14 ms`), `8/8` corrida dirigida en `app_reservas` (excluyendo `tests/formacion-outbox.test.mjs` por `EACCES` en `.vite` sobre host), `4/4` `verify-kh06-staging.mjs` (con `4` capturas Chromium), `5/5` regresión `verify-kh01-staging.mjs`. Producción intacta (`prod_recursos=43`, `prod_ofertas_pausadas=43`, `estudiantes=0`) y `/dev/sda1` al `94%` (`14G` libres).

---

## [0.2.7-kh05] - 2026-12-01 (Implementación KH-05 en Staging: Studio Modular, D-06, LTEM/Rúbrica 4N y BioCorral Canónico)

### Decisiones y Alcance (`staging`)
- **Aprobación formal en chat (`D-06` Híbrida y `D-PED-04`, solo staging):** registradas en `DECISIONES-Y-AUTORIZACIONES-KH01.md` y `docs/kh-ped-01/README.md` sin alterar producción (`prod_recursos=43`, `ofertas_pausadas=43`, `estudiantes=0`, `certificados=0`).

### Implementación `KH-05`
- **Esquemas aditivos Strapi (`0` colecciones nuevas):** ampliados `entrega-practica` (`reflexion_metacognitiva`, `error_observado_emt`, `rubrica_evaluacion_json`, `metadata_json`), `certificado` (`horas_digitales_minutos`, `horas_practica_minutos`, `desglose_horas_json`, `competencias_validadas_json`, `nivel_rubrica_alcanzado`), `programa` (`minutos_practica_campo`) y `leccion.campo-10-pasos` multi-marca (`error_frecuente_emt`, `advertencia_seguridad`, `marca_contexto` + enumeraciones retrocompatibles).
- **Studio Modular y Recursos/DAG (`KH-05.1`):** refactor de `src/pages/operacion/cursos/[slug].astro` (`103 KB` -> `< 22 KB`) en 5 componentes bajo `src/components/operacion/studio/`, más `/operacion/recursos/[slug].astro`, `api/operacion/recursos/relaciones.ts` (validación DAG `409` sin ciclos ni duplicados) y soporte EMT/seguridad en `lecciones/[leccionId].astro`.
- **Evaluación LTEM y Certificados (`KH-05.3` / `KH-05.4`):** creados `src/lib/kh-competencias-rubrica.mjs` y `src/lib/certificado-emision.ts`, ampliado `certificados-core.mjs`, actualizados `aula/[programa]/[leccion].astro`, `/api/aula/entregas`, `/operacion/entregas`, `/api/operacion/entregas/revisar`, `/api/operacion/certificados/emitir`, `/api/operacion/cursos/certificados-lote`, `/verificar/[codigo]` y PDF.
- **Reconciliación `D-06` y Consolidación BioCorral (`KH-05.2`):** creado `src/lib/kh05-reconciliation-core.mjs` + `scripts/reconcile-kh05.mjs` (`batch_id: kh05_20261201001642`, idempotente `0/0` en segunda pasada): retirados 3 descargables de certificación, consolidadas 8 cápsulas `iwg-ruta-*` vía `relacion-recurso` (`part_of -> escuela-operacion-iwagranja`) preservando `/p/iwg-ruta-*` y SSO, y conciliados 9 programas certificables sin desfase horario.

### Evidencia (`GATE-KH-05-EVIDENCIAS.md`)
- `58/58` unitarias en Node 26 (`tests/*.test.mjs`), `4/4` `verify-kh05-staging.mjs` (con emisión real `HUB-CERT-5XYDR7`, PDF `%PDF-` y 5 capturas Chromium), `5/5` regresión `verify-kh01-staging.mjs`. Alerta residual en servidor: `/dev/sda1` al `98%` (`5.3 GB` libres).

---

## [0.2.6-kh04] - 2026-11-29 (Implementación KH-04 y Cierre Técnico KH-03 en Staging)

### Implementación `KH-04` (Exclusivamente en Staging)
- **Catálogo público y filtros (`KH-04.1`):** implementados `src/lib/kh-catalog-core.mjs`, `src/lib/kh-catalog-loader.ts`, `GET /api/public/recursos` y `GET /api/public/recursos/[slug]`, renovadas `index.astro` y `explorar.astro` con filtros reales por marca, temática, tipo, modalidad, acceso, disponibilidad, momentos, contextos y objetivos sin inventar metadatos vacíos.
- **Fichas adaptativas y ayuda QR (`KH-04.3`, `ADR-004`):** componentes reutilizables `AvailabilityBadge.astro`, `ResourceCard.astro` y `AdaptiveResourceDetail.astro` en `/p/[slug]` + ruta QR `/go/[slug]`, suprimiendo acciones de adquisición en recursos no elegibles y temarios ficticios en descargables.
- **Mi Biblioteca Unificada (`KH-04.2`):** renovación de `/mi-aprendizaje` (origen, versiones incluidas, historial revocados/expirados, aviso de actualización, descarga `assetKey`, redirección `/mis-cursos`) e integración HMAC `fetchMiBibliotecaFormacion` en `app_reservas/src/pages/mi-cuenta/aprendizaje.astro`.
- **Favoritos y Colecciones Privadas (`KH-04.5`):** colección Strapi `coleccion-usuario`, índice `ux_colecciones_usuario_subject_slug`, API `/api/mi-biblioteca/colecciones` (`86` permisos en token granular) y separación estricta respecto a `AccessGrant`.

### Verificación y Cierre Técnico (`AJ-09`)
- **Evidencia (`GATE-KH-04-EVIDENCIAS.md`):** `52/52` unitarias `app_formacion`, `66/66` unitarias `app_reservas`, `1/1` integración PostgreSQL `pago_eventos`, `5/5` `verify-kh04-staging.mjs` (con 7 capturas Chromium reales y móvil `390x844`), prueba explícita de persistencia/recuperación de `pago_eventos` tras `docker restart` (`ORD-VEJCUEEH`), y regresiones completas `5/5` `KH-01`, `6/6` `KH-03`, `6/6` Wompi Sandbox y `43/43` ofertas migradas en `pausada`. Producción intacta y piloto real `A-05` pendiente del Frente B.

---

## [0.2.5-kh03-sandbox] - 2026-11-29 (Validación en Vivo `reservas_staging` + Wompi Sandbox + Integración PostgreSQL y UI)

### Capacidad y Entorno Integrado en Staging
- **Capacidad recuperada:** tras limpiezas autorizadas y despliegue del stack aislado `reservas_staging` (`app` + `strapi` + `db` + `redis` + `retry_worker`, token granular `65` permisos) conectado a `formacion_staging` y Pasarela Wompi Sandbox real (`https://sandbox.wompi.co/v1`), `/dev/sda1` cerró con **`23 GB` libres (`89%`)**.

### Correcciones Aplicadas Durante Integración
- **`app_reservas`:** `dispatchFormacionPaid` convertido en `async` con `await` en `src/pages/api/pagos/webhook.ts`; corregido `populate` plano `string[]` en `src/pages/api/admin/pagos/[id]/reembolsar.ts` (evitando HTTP 400 Strapi v5) junto a metadatos completos en `enrollment.refunded` (`pagos` y `reservas`); respetado estado `activo`/`estado_publicacion` en `src/pages/api/admin/recursos/sync.ts`; ampliada cobertura en `tests/formacion-outbox-kh03.test.mjs`.
- **`app_formacion`:** incorporada sincronización automática *best-effort* (`syncRecursoToReservas`) en `src/pages/api/operacion/recursos/ofertas.ts` e `index.ts` y creado script E2E real `scripts/verify-live-reservas-wompi-staging.mjs`.

### Evidencia Validada Tras Edición Final (`AJ-09`)
- **Suites completas:** `49/49` unitarias `app_formacion`, `64/64` unitarias `app_reservas` (`node:22-alpine`), `1/1` integración real PostgreSQL + Strapi (`tests/pago-evento-postgres.test.mjs` en base temporal aislada), `6/6` `verify-kh03-staging.mjs`, `5/5` regresión `verify-kh01-staging.mjs`, `6/6` `verify-live-reservas-wompi-staging.mjs` con Wompi Sandbox real (`DECLINED`, `APPROVED` bajo caída + outbox recovery, `/void` -> `VOIDED` + revocación `D-04`, reenvío manual auditado y SMTP sink) y `4/4` UI headless Chromium (`0` errores JS/HTTP `>= 500`). Producción intacta y `KH-04` pendiente de `A-05`.

---

## [0.2.4-kh03] - 2026-11-29 (Aprobación GATE-KH-02 e Implementación KH-03 en Staging)

### Aprobaciones de Dirección (Solo Staging)
- **Aprobado `GATE-KH-02`** sujeto a verificación de capacidad del servidor; **aprobadas `D-03`** (BioCorral restringida a `escuela-operacion-iwagranja` y rutas configurables sin revocar compras independientes), **`D-04`** (revocación de descargas/actualizaciones futuras preservando otros derechos, progreso, certificados, evidencias e historial) y **ratificada `D-05`**.

### Implementación y Verificación (`GATE-KH-03` en Staging)
- **Capacidad del servidor:** verificados `13 GB` libres iniciales (`12 GB` libres al cierre, `94%`); bloqueado despliegue de `reservas_staging` por espacio insuficiente hasta ampliar `>= +50 GB`.
- **Núcleo transaccional y seguridad:** creados `src/lib/kh-grant-core.mjs`, `src/lib/kh-outbox-core.mjs`, `src/lib/kh-resource-loader.ts`, controlador transaccional `POST /api/concesiones-acceso/procesar-evento` (`81` permisos en token granular), `/api/integrations/reservas/access-grant`, `/api/recursos/adquirir-gratis`, endurecimiento de `/api/checkout/iniciar`, `reservas-sync.ts`, descarga segura `GET /api/assets/[assetKey]/download` con SHA-256/`ETag` y biblioteca consolidada `/api/mi-biblioteca` + `/api/integrations/reservas/mi-biblioteca`.
- **Publicación mínima `KH-03.4` y mapeo `5.8`:** implementados `/api/operacion/recursos/*` + `/operacion/recursos`; mapeados `CAFE-2026-12` (`cafe-cata-calibracion-taza-cafe-2026-12`) y `NAT-2026-12` (`nat-diseno-experiencias-bosque-niebla-nat-2026-12`) manteniendo las `43` ofertas migradas en `pausada`.
- **Outbox durable P0 `KH-03.5` (`app_reservas`):** extendida colección `pago-evento` con `target_app`, `enqueue-formacion`, enrutamiento en `reintentar-resultados.ts`, `outbox-formacion.ts`, `reintentar-formacion-manual.ts` y guardrail `assertFormacionResourceEligibleForCheckout` en `ordenes`/`reservas`.
- **Evidencia (`AJ-09`):** [`GATE-KH-03-EVIDENCIAS.md`](./GATE-KH-03-EVIDENCIAS.md) — `49/49` pruebas unitarias `app_formacion`, `2/2` `app_reservas`, `6/6` E2E `KH-03`, `4/4` regresión `KH-02`, `5/5` regresión `KH-01` y reinicio resiliente en staging; Wompi sandbox en vivo pendiente de espacio para `reservas_staging`. Producción intacta.

---

## [0.2.3-kh02] - 2026-11-28 (Aprobación GATE-KH-01 e Inicio KH-02 en Staging)

### Aprobaciones de Dirección (Solo Staging)
- **Aprobado `GATE-KH-01`** y autorizada la apertura de **`KH-02` exclusivamente en `formacion_staging`**.
- **Aprobadas:** `D-01` (diferenciación guía gratuita vs edición comercial con pago deshabilitado hasta activo real), `D-02` (Iwagé Conocimiento fuente maestra distribuible; Reservas identidad/órdenes/pagos/cupos), `D-05` (políticas por versión + snapshot), `D-PED-02` (metadatos ligeros en `recurso-conocimiento` sin misiones/LRS/offline/comunidad/IA), y **`ADR-001`**, **`ADR-002`**, **`ADR-004`**.

### Implementación y Verificación (`GATE-KH-02` Aprobado en Staging)
- **Precondición de almacenamiento:** inspeccionados `13 GB` libres iniciales (`11 GB` tras cierre `KH-02`), `docker system df` (`40.31 GB` imágenes, `3.28 GB` Build Cache), logs y respaldos sin eliminar activos sin autorización.
- **Modelo de dominio Strapi v5:** creadas las 6 colecciones aditivas (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`, `relacion-recurso`) con sus lifecycles de invariantes y metadatos ligeros `D-PED-02`; extendidos aditivamente `marca-origen`, `programa`, `edicion-cohorte`, `estudiante` (autogeneración `subject_key`), `matricula`, `evento-inbox`, `entrega-practica` y `leccion.recurso-descargable`; creados los 5 índices únicos y `chk_relaciones_recurso_no_self` en `strapi/src/index.ts`.
- **Dominio y Backfill:** creados `src/lib/kh-domain-core.mjs`, `src/lib/kh-backfill-core.mjs` y `scripts/seed-kh-backfill.mjs` (`--dry-run`, lotes auditados `AJ-13`, `--rollback-batch`, `--sanitize-editions`); migrados `43/43` registros sobre snapshot read-only en staging (`ofertas` en `pausada`, relación `D-01`, `MELI-2026-11` -> `finalizada`, cero valores inventados).
- **Evidencia (`AJ-09`):** [`GATE-KH-02-EVIDENCIAS.md`](./GATE-KH-02-EVIDENCIAS.md) — `43/43` pruebas unitarias en Node `v26.13.1`, `4/4` verificaciones E2E `KH-02`, `5/5` regresión `KH-01` y `pg_dump`/`pg_restore` (`95/95` tablas). Producción intacta.

---

## [0.2.2-kh01] - 2026-11-28 (Gate Entrada KH-01 Aprobado — Inicio en Staging)

### Aprobaciones y Gobierno
- **Gate de Entrada `KH-01` aprobado (alcance exclusivo: `formacion_staging`):** aprobados `D-07`, `A-01`, `A-02`, `A-03`, `A-04`, `A-06` (Node.js 26 Active LTS), `ADR-003` y `ADR-005`. Sin autorización de despliegue productivo ni apertura de `KH-02`.

### Implementación y Verificación (`GATE-KH-01` Aprobado en Staging)
- **`KH-01.4`:** Provisionado entorno aislado `formacion_staging` (`docker-compose.staging.yml`, `scripts/staging-sink.mjs`) sobre **Node.js `v26.13.1` Active LTS (`node:26-alpine`)**, verificado aislamiento de red/volúmenes/SMTP/n8n/`noindex`, `pg_dump`/`pg_restore` (`74` tablas) y regresión base en contenedor.
- **`KH-01.1` / `KH-01.2`:** Implementado `src/lib/private-storage.mjs`, actualización de `subir-recurso.ts`, `[bloqueIndex].ts`, `bloques-builder-core.mjs` y constructor de lecciones para almacenar y servir recursos descargables desde `/app/private-files/recursos/` (`0` bytes en `/public/uploads`).
- **`KH-01.3`:** Extendido aditivamente `entrega-practica/schema.json`, implementado `src/lib/evidencias-acl.mjs`, `GET /api/evidencias/[entregaId]/archivo`, guardado privado en `/app/private-files/evidencias/<subjectKey>/<entregaId>/` en `entregas.ts`, y control por titularidad/rol/marca en `auth.ts`, `entregas.astro` y `revisar.ts` (`AJ-10`).
- **`KH-01.5`:** Endurecido `nginx.conf` (`403` en `/users-permissions`, `/content-type-builder`, `/private-files`, `/app/private-files`), retirado `href="/admin"` del footer y ocultado `/operacion` a no operadores en `PortalLayout.astro` (`D-07`), y provisionado token `custom` con expiración 90d mediante `strapi/scripts/provision-staging-token.js`.
- **Evidencia (`AJ-09`):** [`GATE-KH-01-EVIDENCIAS.md`](./GATE-KH-01-EVIDENCIAS.md) — `36/36` pruebas unitarias en Node 26 + `5/5` verificaciones E2E en vivo aprobadas en `formacion_staging`. Producción intacta.

---

## [0.2.1] - 2026-11-27 (KH-00R.1 — Cierre Documental y Precisión Normativa)

### Ajustes de Arquitectura y Modelo
- **Unificación de 6 colecciones aditivas (`AJ-01`):** corregida toda referencia residual a "5 colecciones" dejando explícito el núcleo de 6 colecciones nuevas (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`, `relacion-recurso`) + 11 conservadas/extendidas, con sus 8 invariantes obligatorias.
- **Cardinalidad estricta `N:1` opcional (`AJ-02`):** eliminada la ambigüedad `1:1 o N:1` entre `AccessGrant` y `matricula`; documentadas las 10 reglas de dominio, resolución de identidad (`subject_key`, cambio de correo, conflictos sin auto-fusión, vinculación Reservas/BioCorral, gratuitas no autenticadas) y `origin_dedup_key` incluyendo `recurso_id` con restricción `UNIQUE` en PostgreSQL.
- **Políticas de versión y snapshot inmutable (`AJ-07`):** precisado `minor_updates` (`>= versión adquirida` en misma versión mayor mediante comparación semver; versiones anteriores no incluidas por defecto) y separación de `time_boxed` (ventana temporal + alcance base congelado), además de reglas para versiones archivadas.
- **Elegibilidad de liberación comercial (`release_readiness`, `AJ-06`):** definida como servicio calculado en backend (con reglas por tipo de recurso), manteniendo `preventa` deshabilitado en V1 y avisos visibles en fichas no adquiribles (*Próximamente*, *En preparación*, *Temporalmente no disponible*).

### Correcciones Documentales, Dependencias y Gobernanza
- **Jerarquía y fuente maestra única (`AJ-03`):** establecida jerarquía de 6 niveles, convertida `docs/kh-00/PLAN-MAESTRO.md` en fuente maestra única editable, convertida la copia externa en referencia, insertada advertencia histórica en los 12 documentos originales de `KH-00`, y creado `INDICE-DOCUMENTACION-VIGENTE.md`.
- **Orden obligatorio de `KH-01` (`AJ-04`):** fijada secuencia `KH-01.4 -> KH-01.1 -> KH-01.2 -> KH-01.3 -> KH-01.5 -> GATE-KH-01` conservando los IDs.
- **Aprobación escalonada (`AJ-05`):** definidos Gate de entrada `KH-01` (`D-07`, `A-01`..`A-04`, `A-06`, `ADR-003`, `ADR-005`), Gate `KH-02` (`D-01`, `D-02`, `D-05`, `ADR-001`..`005`), Gate `KH-03` (`D-03`, `D-04`, `D-05`, `ADR-002`, `release_readiness`), Gate `KH-04`, Gate Certificación (`D-06`) y autorización separada para producción.
- **Roadmap y Gate V2 (`AJ-11`):** `Gate V2` exige ahora explícitamente `KH-05 + KH-06 + KH-07`; los 19 sprints se mantienen solo como referencia no vinculante.
- **Producción de activos (`AJ-12`):** incorporada ficha estándar de 22 campos, 9 estados de producción y reconciliación sin doble conteo de los 43 registros originales.
- **Rollback y eventos fuera de orden (`AJ-13`):** diferenciación *antes* vs *después* de adquisiciones reales, 10 campos por lote de backfill y bloqueo a reactivación tardía tras revocación.
- **Contratos vigentes (`CONTRATOS-API-VIGENTES.md`) y trazabilidad (`MATRIZ-AJUSTES-KH00R1.md`, `GATE-ENTRADA-KH01.md`, `INFORME-CIERRE-KH00R1.md`) (`AJ-14`).**

### Cambios en Criterios de Aceptación y Pruebas
- **Aislamiento integral de staging (`AJ-08`):** 13 componentes obligatorios con pruebas negativas en `KH-01.4`.
- **Estrategia de pruebas (`AJ-09`):** los 23 casos originales son el **mínimo de regresión** + todas las pruebas nuevas por épica, con formato obligatorio de evidencia.
- **Seguridad perimetral, evidencias y runtime (`AJ-10` + requisito Node LTS):** matriz de 9 rutas, inspección previa Admin/Studio, permisos granulares en evidencias estudiantiles y requisito de upgrade en `KH-01.4` a **Node.js 26 Active LTS (`node:26-alpine`)** (`A-06`) por seguridad.
- **Pruebas ampliadas del piloto (`AJ-02` + `AJ-07`):** incorporados los 11 casos de `AccessGrant`/idempotencia y los 9 casos de versiones.

---

## [0.2.0] - 2026-11-27 (KH-00R — Reconciliación Técnica y Cierre de Decisiones)
- Incorporación de línea base verificada en PostgreSQL/código, unificación de `docs/kh-00` y `docs/kh-00r`, adelanto de outbox durable `pago_eventos` a `KH-03` (P0), desacople de publicación mínima `KH-03.4`, identificación de fuga en `entregas.ts` y mapeo `KH-001`..`KH-037`.

---

## [0.1.0] - 2026-11-27 (Pre-auditoría)
- Consolidación inicial de visión, taxonomía conceptual y 37 historias (`KH-001`–`KH-037`).
