# 04. Modelo de Dominio Reconciliado, Capacidades Reutilizables y Matriz de Brechas

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

---

## 1. Evaluación del Modelo Objetivo y Reconciliación con Strapi AS-IS

El modelo objetivo propuesto consta de 7 entidades conceptuales: `KnowledgeResource`, `KnowledgeAsset`, `ResourceVersion`, `CommercialOffer`, `AccessGrant`, `LearningProgram` y `EventEdition`.

Para evitar duplicaciones, migraciones destructivas o sistemas paralelos, la reconciliación sobre `formacion_strapi` aplica la siguiente estrategia:

| Entidad Objetivo | Equivalente / Estado AS-IS | Decisión de Reconciliación | Justificación |
|---|---|---|---|
| **`KnowledgeResource`** (`recurso-conocimiento`) | No existe; hoy todo se fuerza dentro de `programa` (`modalidad=guia_kit`, etc.) | **Crear colección raíz nueva** (`recursos-conocimiento`) y vincularla 1:1 opcional a `programa` | Desacopla ficha, taxonomía (`tipo_recurso`: `curso`, `guia`, `protocolo`, `plano`, `formato`, `kit_tecnico`, `programa_ruta`, `taller`, `evento`, `actividad`), marca y descubrimiento sin obligar a crear módulos/lecciones falsos |
| **`ResourceVersion`** (`version-recurso`) | No existe (no hay versionado ni changelog) | **Crear colección nueva** (`versiones-recurso`) vinculada N:1 a `recurso-conocimiento` | Permite publicar `v1.0.0`, `v1.1.0`, mantener notas de cambio, marcar una versión `es_vigente=true` y preservar acceso histórico |
| **`KnowledgeAsset`** (`activo-conocimiento`) | Disperso entre `leccion.recurso-descargable` (0 filas), `programa.portada`, y referencias externas | **Crear colección nueva** (`activos-conocimiento`) vinculada N:1 a `version-recurso` (y opcionalmente a `leccion`) | Identificador estable `asset_key`, almacenamiento privado en `/app/private-files`, hash `sha256`, `mime_type`, tamaño y política `visibilidad` (`publico`, `preview`, `solo_grant`) |
| **`CommercialOffer`** (`oferta-comercial`) | Incrustado en `programa` (`requiere_pago`, `precio_cop`, `moneda`, `reservas_recurso_slug`, `entitlement_requerido`) | **Crear colección nueva** (`ofertas-comerciales`) vinculada N:1 a `recurso-conocimiento` y opcional a `edicion-cohorte` | Permite múltiples ofertas por recurso (ej. descarga individual paga + incluido en suscripción BioCorral + cohorte presencial) y sincronización explícita con `reservas.recursos_reservables` |
| **`AccessGrant`** (`concesion-acceso`) | Parcialmente cubierto por `matricula` + `estudiante.entitlements_json` | **Crear colección nueva** (`concesiones-acceso`) y vincularla opcionalmente 1:1 a `matricula` | Unifica el derecho de acceso tanto para recursos sin aula (planos, formatos, kits) como para cursos/talleres con aula, manteniendo `matricula` como registro académico |
| **`LearningProgram`** (`programa`) | **Ya existe:** `programa` -> `modulo` -> `leccion` (+ `progreso`, `entrega`, `certificado`) | **Conservar y extender** con relación inversa `recurso_conocimiento (1:1)` | Evita reescribir el Studio (`/operacion/cursos`), el aula interactiva, el importador Markdown y la emisión de certificados |
| **`EventEdition`** (`edicion-cohorte`) | **Ya existe:** `edicion-cohorte` | **Conservar y extender** con `tipo_evento` (`taller`, `jornada`, `charla`, `cohorte`, `actividad`) y relación opcional directa a `recurso-conocimiento` | Permite talleres/eventos/actividades asociados a un recurso de conocimiento sin requerir estructura curricular completa si es solo asistencia |

---

## 2. Diagrama ER del Modelo de Dominio Reconciliado

```mermaid
erDiagram
    MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : publica
    MARCA_ORIGEN ||--o{ PROGRAMA : mantiene
    RECURSO_CONOCIMIENTO ||--o| PROGRAMA : "estructura curricular opcional"
    RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "versiona"
    VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene"
    RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "comercializa"
    RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "programa ediciones"
    OFERTA_COMERCIAL }o--o| EDICION_COHORTE : "aplica a edicion"
    PROGRAMA ||--o{ MODULO : "agrupa"
    MODULO ||--o{ LECCION : "ordena"
    PROGRAMA ||--o{ EDICION_COHORTE : "mantiene cohortes"
    ESTUDIANTE ||--o{ CONCESION_ACCESO : "posee derechos"
    RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "otorga acceso"
    OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "origina"
    VERSION_RECURSO }o--o| CONCESION_ACCESO : "fija version opcional"
    CONCESION_ACCESO ||--o| MATRICULA : "activa aula opcional"
    MATRICULA ||--o{ PROGRESO_LECCION : "registra"
    MATRICULA ||--o{ ENTREGA_PRACTICA : "recibe"
    MATRICULA ||--o| CERTIFICADO : "emite"
    EVENTO_INBOX ||--o{ CONCESION_ACCESO : "garantiza idempotencia"
```

---

## 3. Especificación de Entidades en Strapi v5

### 3.1 Nuevas Colecciones Aditivas
1. **`recurso-conocimiento` (`recursos_conocimiento`, `draftAndPublish: true`):**
   - `slug` (`uid`, unique, requerido — inicialmente igual al `programa.slug` migrado para preservar `/p/<slug>`).
   - `titulo` (`string`, requerido), `subtitulo` (`string`), `resumen` (`text`), `contenido_ficha` (`richtext`).
   - `tipo_recurso` (`enum`: `curso`, `programa_ruta`, `microleccion`, `guia`, `protocolo`, `plano`, `formato`, `kit_tecnico`, `taller`, `evento`, `actividad`).
   - `categoria_slug` (`string` alineado a `CATEGORIAS_MARKETPLACE`).
   - `marca` (`manyToOne -> marca-origen`).
   - `portada` (`media`, imagen pública), `tags_json` (`json`), `nivel` (`basico|intermedio|avanzado|todos`).
   - `fuente_externa_tipo` (`string`), `fuente_externa_id` (`string`), `url_vitrina_origen` (`string`).
   - `programa_aprendizaje` (`oneToOne -> programa`, opcional).
   - `versiones` (`oneToMany -> version-recurso`), `ofertas` (`oneToMany -> oferta-comercial`), `ediciones` (`oneToMany -> edicion-cohorte`), `concesiones` (`oneToMany -> concesion-acceso`).
2. **`version-recurso` (`versiones_recurso`, `draftAndPublish: true`):**
   - `recurso` (`manyToOne -> recurso-conocimiento`), `version_semver` (`string`, ej. `1.0.0`), `estado` (`borrador|publicada|archivada`), `es_vigente` (`boolean`), `changelog` (`text`), `publicado_at` (`datetime`), `activos` (`oneToMany -> activo-conocimiento`).
3. **`activo-conocimiento` (`activos_conocimiento`, `draftAndPublish: false`):**
   - `asset_key` (`string`, unique, `nanoid`/slug estable; reemplaza la fragilidad de `bloqueIndex`).
   - `version` (`manyToOne -> version-recurso`).
   - `titulo` (`string`), `formato` (`enum`: `pdf`, `dxf`, `xlsx`, `csv`, `docx`, `zip`, `md`, `video_externo`, `enlace_externo`, `otro`).
   - `visibilidad` (`enum`: `publico`, `preview`, `solo_grant`, default `solo_grant`).
   - `storage_driver` (`enum`: `private_fs`, `external_url`), `ruta_relativa_privada` (`string`, bajo `/app/private-files`), `url_externa` (`string`).
   - `nombre_archivo_descarga` (`string`), `mime_type` (`string`), `tamano_bytes` (`biginteger`), `sha256` (`string`), `orden` (`integer`).
4. **`oferta-comercial` (`ofertas_comerciales`, `draftAndPublish: true`):**
   - `codigo_oferta` (`string`, unique), `recurso` (`manyToOne -> recurso-conocimiento`), `edicion` (`manyToOne -> edicion-cohorte`, opcional).
   - `modelo_acceso` (`enum`: `gratis`, `pago_unico`, `evento_cupo`, `entitlement`, `beca_manual`).
   - `precio_cop` (`decimal`), `moneda` (`string`, default `COP`), `entitlement_requerido` (`string`).
   - `reservas_recurso_slug` (`string`, unique cuando aplica), `activa` (`boolean`, default `true`), `vigente_desde` (`datetime`), `vigente_hasta` (`datetime`).
5. **`concesion-acceso` (`concesiones_acceso`, `draftAndPublish: false`):**
   - `codigo` (`string`, unique, ej. `ACC-2026-XXXXXX`), `estudiante` (`manyToOne -> estudiante`), `recurso` (`manyToOne -> recurso-conocimiento`), `oferta` (`manyToOne -> oferta-comercial`, opcional), `version_concedida` (`manyToOne -> version-recurso`, opcional).
   - `estado` (`enum`: `pendiente_pago`, `activo`, `expirado`, `revocado`, `en_revision`).
   - `origen_activacion` (`enum`: `gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin`), `referencia_externa` (`string`), `event_id` (`string`).
   - `otorgado_at` (`datetime`), `expira_at` (`datetime`), `revocado_at` (`datetime`), `matricula` (`oneToOne -> matricula`, opcional), `metadata` (`json`).

### 3.2 Extensiones Mínimas sobre Entidades Existentes
- `programa`: añadir relación `recurso_conocimiento` (`oneToOne`) y campo `legacy_wrapper` (`boolean`, default `false`) para distinguir los 23 `guia_kit` heredados tras migrar.
- `edicion-cohorte`: añadir `tipo_evento` (`enum`: `taller`, `cohorte`, `evento`, `jornada`, `actividad`, default `taller`) y relación opcional `recurso` (`manyToOne -> recurso-conocimiento`).
- `leccion.recurso-descargable`: añadir `activo_conocimiento` (`relation` o `asset_key` string) para unificar descargas dentro del aula con el endpoint seguro.

---

## 4. Capacidades Existentes y Componentes Reutilizables

| Componente / Módulo AS-IS | Archivo real | Reutilización en TO-BE |
|---|---|---|
| Firma/verificación HMAC-SHA256 y SSO anti-replay | `src/lib/hmac.mjs`, `src/lib/portal-auth.ts` | **Reutilizable 100%:** se mantiene el mismo mecanismo para `access-grant`, `mi-biblioteca` y SSO desde Reservas/BioCorral |
| Cliente HTTP Strapi v5 + Upload | `src/lib/strapi.ts` | **Reutilizable con extensión:** añadir helper de streaming/gestión de archivos privados y consultas a nuevas colecciones |
| Sincronización e integración con `app_reservas` | `src/lib/reservas-sync.ts`, `app_reservas/src/lib/formacion-enrollment-outbox.ts` | **Reutilizable con evolución:** extender `metadata` en sync y añadir dispatch a `access-grant` manteniendo compatibilidad |
| Reglas de acceso a descargas | `src/lib/downloads-acl.mjs` | **Base para evolucionar:** extender `canAccessResource()` para evaluar `AccessGrant` (`activo`) + vigencia temporal + visibilidad |
| Categorización y theming multimarca | `src/lib/categorias-marketplace.mjs`, `src/lib/tema-marca.ts` | **Reutilizable 100%:** soporta las 6 categorías del Hub y tematización de las 9 marcas |
| Motor de certificados PDF + QR + hash | `src/lib/certificados-core.mjs`, `src/pages/api/certificados/[codigo]/pdf.ts`, `src/pages/verificar/[codigo].astro` | **Reutilizable 100%:** sigue sirviendo programas certificables y talleres/eventos |
| Importador Markdown y Constructor de bloques | `src/lib/curso-markdown-importer.mjs`, `src/lib/bloques-builder-core.mjs`, `src/lib/rich-text-core.mjs` | **Reutilizable 100%:** para cursos, rutas y lecciones con KaTeX |
| Emisión de webhooks CRM/n8n | `src/lib/notificar.ts`, `src/lib/notificar-core.mjs` | **Reutilizable con nuevos eventos:** sumar `recurso.acceso_otorgado`, `activo.descargado`, `version.publicada` |

---

## 5. Matriz de Brechas Funcionales (AS-IS vs TO-BE)

| ID | Área | Estado AS-IS | Estado Objetivo TO-BE | Severidad | Dependencia crítica | Fase sugerida |
|---|---|---|---|---|---|---|
| **G-01** | Almacenamiento y ACL de archivos | `/app/private-files` no montado en `formacion_web`; `/uploads/*` público sin ACL | Montaje compartido `/app/private-files` (o S3 privado); descarga únicamente vía `/api/assets/[assetKey]/download` verificando `AccessGrant` | **Crítica** | `docker-compose.yml`, `nginx.conf` | **KH-01** |
| **G-02** | Entregables binarios ausentes | 0 archivos reales en `formacion.files`, `private-files`, `espacios_plus` y `marca_personal` | Activos binarios reales (`PDF`, `DXF`, `XLSX`, `ZIP`) ingestados con `sha256` en `KnowledgeAsset` | **Crítica** | Entrega de archivos por propietarios de marca | **KH-01 / Piloto** |
| **G-03** | Modelo único `Programa` | Planos, formatos y guías modelados como cursos falsos (1 módulo, 1 lección, link externo) | `KnowledgeResource` desacoplado de `LearningProgram`; aula opcional solo para cursos/rutas | **Alta** | Nuevos content types Strapi | **KH-02** |
| **G-04** | Versionado de conocimiento | Sin historial de versiones ni changelog | `ResourceVersion` (`semver`, `changelog`, `es_vigente`) y trazabilidad de versión descargada | **Alta** | `KnowledgeResource` + `KnowledgeAsset` | **KH-02** |
| **G-05** | Modelo comercial rígido | 1 precio / 1 modalidad por `programa`; sin combos ni múltiples ofertas | `CommercialOffer` desacoplado; soporte múltiple (gratis + pago único + entitlement + evento) | **Alta** | Sync con `reservas.recursos_reservables` | **KH-02 / KH-03** |
| **G-06** | Biblioteca personal unificada | `/mi-aprendizaje` y `/mi-cuenta/aprendizaje` muestran solo matrículas de cursos | Biblioteca transversal: cursos, guías, planos, kits, protocolos, descargas directas, versiones y eventos | **Alta** | `AccessGrant` + endpoint `mi-biblioteca` | **KH-04** |
| **G-07** | Eventos y actividades no-curso | `edicion-cohorte` requiere `programa` padre con lecciones | `EventEdition` vinculable directamente a `KnowledgeResource` (talleres, charlas, jornadas) | **Media** | `edicion-cohorte` extendido | **KH-04** |
| **G-08** | Studio editorial monolítico | `operacion/cursos/[slug].astro` (104.8 KB) acoplado solo a cursos | Panel operativo modular con gestión de recursos, versiones, carga privada de activos y ofertas | **Media** | Endpoints `/api/operacion/recursos/*` | **KH-05** |
| **G-09** | Confiabilidad del outbox de pagos | `dispatchFormacionEnrollment` solo hace 2 intentos en memoria al recibir webhook Wompi | Cola/reintento persistente en `app_reservas` o reconciliación programada contra `eventos_inbox` | **Alta** | `app_reservas` outbox / `pagos/reintentar-resultados` | **KH-03** |
| **G-10** | Seguridad perimetral Strapi/Tokens | `/users-permissions` expuesto en Nginx; API token `full-access` sin expiración | Restringir `/users-permissions` en Nginx; emitir token granular con alcance mínimo | **Media** | `nginx.conf`, Strapi API tokens | **KH-01** |
