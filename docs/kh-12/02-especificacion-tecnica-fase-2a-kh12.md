# KH-12.02 — Especificación Técnica de Fase 2A: Rutas Agregadoras, Clasificación Bilateral y Saneamiento

## 0. Control documental y alcance

| Metadato | Valor |
|---|---|
| Documento | `KH-12.02 — Especificación Técnica de Fase 2A` |
| Versión | `0.1.0` |
| Fecha | `2026-12-06` |
| Estado | Propuesto para revisión — **sin implementación ejecutada todavía** |
| Documentos rectores | [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) y [KH-12.01 — Matriz de Reclasificación Inicial](./01-matriz-reclasificacion-inicial-kh12.md) |
| Repositorios afectados | `app_reservas` (`Portal-Reservas`) y `app_formacion` |

### Qué entra en Fase 2A vs qué queda fuera (diferido a Fase 2B/2C)

| Incluido en Fase 2A | Diferido a Fase 2B / 2C |
|---|---|
| Campo obligatorio `clasificacion_ecosistema` en `app_reservas` + saneamiento inicial (`D-KH12-09`) + backfill 100 % de los `223` registros + gobierno de recursos nuevos. | Paquetes comerciales de ruta con precio único y checkout incremental multi-componente (`Fase 2B`). |
| Reclasificación de los `6` `document_id` (`12` filas) de `programa_ruta` y `kit_tecnico` en `app_formacion` y posterior retiro de ambos literales del enum `tipo_recurso`. | Consulta de inventario/precios en vivo a tiendas externas y actualización automática por webhook tras compra física (`Fase 2C`). |
| Colecciones normalizadas Strapi en `app_formacion`: `ruta-conocimiento`, `etapa-ruta` y `nodo-ruta` + enlace en `proyecto-usuario`. | Anidamiento de rutas dentro de rutas (prohibido en v1 por `D-KH12-08`). |
| Motor puro `kh12-routes-core.mjs`, endpoints API BFF, ficha `/rutas/[slug]`, tarjeta *"Mis rutas"* en `/mi-aprendizaje`, integración en `/explorar` y constructor `/operacion/rutas`. | Modificación de liquidaciones de aliados existentes en `app_reservas`. |

---

## 1. Bloque 1 (`app_reservas`) — `clasificacion_ecosistema`, saneamiento e higiene (`D-KH12-09`)

### 1.1. Extensión aditiva de esquema (`recurso-reservable`)

Archivo destino: [`strapi/src/api/recurso-reservable/content-types/recurso-reservable/schema.json`](file:///home/ubuntu/negocio/data/app_reservas/strapi/src/api/recurso-reservable/content-types/recurso-reservable/schema.json)

Añadir el atributo:

```json
"clasificacion_ecosistema": {
  "type": "enumeration",
  "enum": [
    "asociado_formacion",
    "bien_fisico_tienda",
    "servicio_fisico_tienda",
    "servicio_tecnico_pendiente_formacion"
  ]
}
```

**Nota de migración segura:** en el despliegue inicial el campo nace nullable en JSON schema para que Strapi cree la columna en `recursos_reservables` sin fallar sobre las `223` filas previas; la obligatoriedad se exige inmediatamente en la capa de validación (`kh12-ecosistema-classifier.mjs` + lifecycle/API) desde la puesta en marcha y, tras completar el backfill (`0` nulos), se mantiene validado de forma estricta en servidor.

### 1.2. Validador puro y reglas determinísticas (`src/lib/kh12-ecosistema-classifier.mjs`)

Nuevo módulo puro (con su `.d.mts`) reutilizable por endpoints, lifecycles y tests:

- **`CLASIFICACIONES_ECOSISTEMA`**: `['asociado_formacion', 'bien_fisico_tienda', 'servicio_fisico_tienda', 'servicio_tecnico_pendiente_formacion']`.
- **`suggestEcosystemClassification({ origen, tipo, slug, url_publica, metadata })`**:
  - Si `metadata?.formacion_recurso_id` o `metadata?.formacion_recurso_slug` existe, o `url_publica` apunta a `formacion.iwage.co` -> sugiere `'asociado_formacion'`.
  - Si `origen === 'iwage_complementos'` y `tipo === 'complemento'` -> sugiere `'bien_fisico_tienda'` para productos tangibles (`complemento-cafe-origen-llevar`, `complemento-mercado-artesanias`) y `'servicio_fisico_tienda'` para el resto.
  - Si `tipo` está en `['producto', 'pedido_cafe', 'modelo_vivienda']` -> sugiere `'bien_fisico_tienda'`.
  - Si `tipo` está en `['propiedad_estancia', 'propiedad_visita', 'experiencia', 'paquete', 'polinizacion']` -> sugiere `'servicio_fisico_tienda'`.
  - Si `tipo` está en `['servicio', 'consulta_gratuita', 'taller']` sin enlace a Formación -> sugiere `'servicio_tecnico_pendiente_formacion'`.
- **`validateEcosystemClassificationInvariant(payload)`**:
  1. Exige que `clasificacion_ecosistema` pertenezca al enum cerrado `CLASIFICACIONES_ECOSISTEMA`.
  2. **Invariante Grupo 1:** si `payload.metadata?.formacion_recurso_id` o `payload.url_publica` contiene `formacion.iwage.co`, **solo** permite `clasificacion_ecosistema === 'asociado_formacion'` (rechaza con código `ecosystem_classification_conflict`).
  3. **Invariante inversa:** si `clasificacion_ecosistema === 'asociado_formacion'` en recursos creados por humanos/portales, exige que exista referencia o sincronización con Formación (`formacion_recurso_slug`/`url_publica` o flujo `admin/recursos/sync` con origen Formación).
  4. **Invariante 2c:** impide clasificar tipos puramente de producto físico (`pedido_cafe`, `modelo_vivienda`) como `servicio_tecnico_pendiente_formacion`, e impide que servicios de consultoría/asistencia técnica (`servicio`, `consulta_gratuita`) se camuflen como `bien_fisico_tienda`.

### 1.3. Puntos de captura obligatoria para todo recurso nuevo o editado

1. **Sincronización automática desde `app_formacion`:**
   - Archivo [`app_formacion/src/lib/reservas-sync.ts`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/reservas-sync.ts) (`syncRecursoToReservas`): incluir `clasificacion_ecosistema: 'asociado_formacion'` dentro del payload enviado a `POST /api/admin/recursos/sync`.
   - Archivo [`app_reservas/src/pages/api/admin/recursos/sync.ts`](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/admin/recursos/sync.ts): si el payload trae `metadata?.formacion_recurso_id` o `clasificacion_ecosistema === 'asociado_formacion'`, fijar `asociado_formacion`; para sincronizaciones externas desde tiendas/portales (`espacios_plus`, `iwage_meliponas`, `iwage_granja`, etc.), exigir `clasificacion_ecosistema` válida en el body o rechazar con `HTTP 422 { error: 'clasificacion_ecosistema_required' }` (o derivarla explícitamente solo cuando las tiendas heredadas hayan sido actualizadas, aplicando validación de invariante).
2. **Portal de aliados y wizard admin:**
   - [`app_reservas/src/lib/portal-recursos.ts`](file:///home/ubuntu/negocio/data/app_reservas/src/lib/portal-recursos.ts) (`validarCamposRecurso`): aceptar y validar `clasificacion_ecosistema` obligatorio en `POST /api/portal/recursos` y `PUT /api/portal/recursos/[id]`, impidiendo que un aliado marque `asociado_formacion` sin vinculación real (solo `bien_fisico_tienda`, `servicio_fisico_tienda` o `servicio_tecnico_pendiente_formacion` en altas autónomas de aliado).
   - [`app_reservas/src/pages/api/admin/recursos/index.ts`](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/admin/recursos/index.ts) y `[id].ts`: añadir selector obligatorio en el formulario `/recursos/nuevo` y edición `/recursos/[id]`, validado en el endpoint antes de `strapiCreate`/`strapiUpdate`.
3. **Respaldo en Strapi (`lifecycles.ts`):**
   - Añadir `strapi/src/api/recurso-reservable/content-types/recurso-reservable/lifecycles.ts` (`beforeCreate` / `beforeUpdate`) para validar invariantes de `clasificacion_ecosistema` incluso ante ediciones desde el panel Strapi.
4. **Endpoint de lectura filtrado para Formación:**
   - [`app_reservas/src/pages/api/recursos/index.ts`](file:///home/ubuntu/negocio/data/app_reservas/src/pages/api/recursos/index.ts) (o endpoint interno dedicado `GET /api/integrations/formacion/catalogo-ecosistema` autenticado con `X-Sync-Token`): permitir consultar recursos por `clasificacion_ecosistema`, entregando por defecto para Rutas únicamente `activo = true`, `estado_publicacion = 'publicado'` y `clasificacion_ecosistema IN ('bien_fisico_tienda', 'servicio_fisico_tienda')`.

### 1.4. Script de saneamiento inicial y backfill (`scripts/kh12-sanear-y-clasificar-reservas.mjs`)

Ejecución obligatoria en dos modos (`--dry-run` por defecto que genera reporte JSON, y `--apply` tras respaldo fresco de BD):

1. **Verificación previa de integridad referencial:** para cada uno de los registros marcados en [KH-12.01](./01-matriz-reclasificacion-inicial-kh12.md) como prueba/smoke (`22`), demo (`1`), descargable legado duplicado de `frm-*` (`16`) y par mobiliario duplicado (`14` pares), consultar `reservas_recurso_lnk` y líneas de `ordenes_compra` antes de modificar estado.
2. **Pausa segura (`activo = false`, `estado_publicacion = 'pausado'`, nunca `DELETE` si hay enlaces):**
   - Pausar los `22` registros `zz-*` / `test-*` / `smoke-test` y anotar `metadata.kh12_hygiene_status = 'test_smoke_paused'`.
   - Pausar o marcar `demo-finca-viva-ambala-coincidencias` con `metadata.kh12_hygiene_status = 'demo_excluded'`.
   - Pausar los `16` descargables legados que duplican `frm-*` anotando `metadata.kh12_canonical_slug = 'frm-<slug>'`.
   - Para los `7` descargables legados sin espejo `frm-*` (`6` de `espaciosplus.com/catalogo-descargable` + `mp-5-principios-tecnologia-consciente`), normalizar `url_publica` y `metadata.formacion_recurso_slug` o ejecutar resincronización desde `app_formacion` para converger en un solo registro activo.
   - Para los `14` pares `espacios-<slug>` vs `<slug>`, cruzar `created_at` y `reservas_recurso_lnk` / `ordenes` para conservar el registro canónico y pausar el duplicado con `metadata.kh12_duplicate_of = '<canonical_slug>'`.
3. **Backfill del 100 % de `clasificacion_ecosistema` (`223 / 223`):** aplicar la tabla validada en `KH-12.01` verificando post-condición `COUNT(*) FILTER (WHERE clasificacion_ecosistema IS NULL) = 0`.

---

## 2. Bloque 2 (`app_formacion`) — Reclasificación y retiro de `programa_ruta` y `kit_tecnico`

### 2.1. Script idempotente `scripts/kh12-reclasificar-enums-formacion.mjs`

1. Reclasifica los `6` `document_id` (`12` filas draft + published) preservando `document_id`, `slug`, `programa_aprendizaje`, ofertas, concesiones y matrículas:
   - `escuela-operacion-iwagranja` -> `curso`
   - `hosp-estandar-operacion-turistica-rural` -> `curso` *(salvo instrucción editorial previa de pasarlo a `protocolo`)*
   - `nat-anfitrion-turismo-regenerativo` -> `curso`
   - `mp-boilerplate-jardin-digital-grafo` -> `formato`
   - `mp-kit-edge-computing-rural-esp32` -> `guia`
   - `mp-starter-kit-stack-soberano-router-llm` -> `guia`
2. Verifica `SELECT count(*) FROM recursos_conocimiento WHERE tipo_recurso IN ('programa_ruta', 'kit_tecnico')` == `0` antes de permitir el retiro en el schema Strapi.

### 2.2. Archivos a actualizar tras confirmar conteo `0`

| Archivo | Cambio |
|---|---|
| [`recurso-conocimiento/schema.json`](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json) | Eliminar `'programa_ruta'` y `'kit_tecnico'` de `tipo_recurso.enum`. |
| [`src/lib/kh-domain-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh-domain-core.mjs) | Eliminar `'programa_ruta'` y `'kit_tecnico'` de `RESOURCE_TYPES`. |
| [`src/lib/kh-catalog-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh-catalog-core.mjs) | Retirar sus etiquetas de `RESOURCE_TYPE_LABELS` (y filtros/facetas de recurso individual). |
| [`src/lib/studio-ux-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/studio-ux-core.mjs) | Limpiar referencias de `programa_ruta` / `kit_tecnico` en familias y selectores de creación individual. |
| [`src/lib/resource-structure-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/resource-structure-core.mjs) | Simplificar agrupación de estructura a `curso` (y mantener migrador/tolerancia si aparece string legado en test fixture). |
| [`src/lib/kh-backfill-core.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh-backfill-core.mjs) | Cambiar fallback `'programa_ruta'` -> `'curso'`. |
| [`src/pages/api/operacion/recursos/gobernanza.ts`](file:///home/ubuntu/negocio/data/app_formacion/src/pages/api/operacion/recursos/gobernanza.ts), [`src/pages/operacion/recursos/[slug].astro`](file:///home/ubuntu/negocio/data/app_formacion/src/pages/operacion/recursos/[slug].astro), [`src/components/recurso/ResourceAccessPanel.astro`](file:///home/ubuntu/negocio/data/app_formacion/src/components/recurso/ResourceAccessPanel.astro) | Limpiar ramas condicionales de `programa_ruta`. |

---

## 3. Bloque 3 (`app_formacion`) — Esquemas Strapi de Ruta Agregadora (`D-KH12-02`)

### 3.1. `ruta-conocimiento` (`collectionName: "rutas_conocimiento"`, `draftAndPublish: true`)

| Atributo | Tipo Strapi | Regla / Propósito |
|---|---|---|
| `titulo` | `string` (required) | Nombre orientado a objetivo (ej. *"Implementar mi meliponario"*) |
| `slug` | `uid` (`targetField: "titulo"`, required) | URL pública `/rutas/[slug]` |
| `subtitulo` | `string` | Propuesta de valor corta |
| `objetivo_central` | `text` (required) | Qué problema real resuelve / qué construye o implementa el usuario |
| `resultado_esperado` | `text` (required) | Entregable o transformación tangible al cerrar la ruta |
| `resumen` | `text` | Resumen editorial |
| `portada` | `media` (images, single) | Imagen principal |
| `categoria_slug` | `enumeration` (mismo enum que `recurso-conocimiento`) | Categoría temática |
| `nivel` | `enumeration` (`basico`, `intermedio`, `avanzado`, `todos`, default `todos`) | Nivel recomendado |
| `duracion_estimada_texto` | `string` | Ej. `"6 a 8 semanas a tu ritmo"` |
| `estado_editorial` | `enumeration` (`borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado`, default `borrador`) | Ciclo editorial propio |
| `madurez_tecnica` | `enumeration` (`experimental`, `preliminar`, `revisado`, `validado`, `consolidado`, default `preliminar`) | Madurez técnica |
| `momentos_necesidad`, `contextos_uso`, `actores_objetivo`, `competencias_tags_json`, `etiquetas_json`, `gobernanza_json` | `json` | Paridad taxonómica y de gobernanza |
| `marca` | `manyToOne` -> `api::marca-origen.marca-origen` | Marca ancla |
| `etapas` | `oneToMany` -> `api::etapa-ruta.etapa-ruta` (`mappedBy: "ruta"`) | Etapas ordenadas |
| `proyectos_usuario` | `oneToMany` -> `api::proyecto-usuario.proyecto-usuario` (`mappedBy: "ruta_conocimiento"`) | Proyectos creados al iniciar la ruta |
| `inscripciones_metadata_hint` | *(no requerido en Strapi)* | El inicio de ruta en Fase 2A se respalda en `proyecto-usuario` (`ruta_conocimiento`) y `metadata_json.ruta_progreso` (sin tabla extra de matrícula de ruta) |

### 3.2. `etapa-ruta` (`collectionName: "etapas_ruta"`, `draftAndPublish: false`)

| Atributo | Tipo Strapi | Regla / Propósito |
|---|---|---|
| `codigo` | `string` (required, unique) | Ej. `ruta-meliponario-etapa-1` |
| `titulo` | `string` (required) | Título de etapa |
| `orden` | `integer` (required, min `1`, default `1`) | Posición secuencial |
| `objetivo_etapa` | `text` | Qué habilita completar esta etapa |
| `criterio_cierre` | `text` | Condición práctica para avanzar |
| `requiere_etapa_previa` | `boolean` (default `false`) | Guía sugerida (en v1 informativa, no bloquea exploración libre) |
| `duracion_estimada_texto` | `string` | Ej. `"1 semana"` |
| `ruta` | `manyToOne` -> `api::ruta-conocimiento.ruta-conocimiento` (`inversedBy: "etapas"`) | Padre |
| `nodos` | `oneToMany` -> `api::nodo-ruta.nodo-ruta` (`mappedBy: "etapa"`) | Nodos ordenados |

### 3.3. `nodo-ruta` (`collectionName: "nodos_ruta"`, `draftAndPublish: false`)

| Atributo | Tipo Strapi | Regla / Propósito |
|---|---|---|
| `codigo` | `string` (required, unique) | Identificador estable del nodo |
| `orden` | `integer` (required, min `1`, default `1`) | Posición dentro de la etapa |
| `tipo_nodo` | `enumeration` (required) | `['recurso_interno', 'acompanamiento', 'bien_fisico_tienda', 'servicio_fisico_tienda', 'hito_aplicacion', 'cierre_logro']` |
| `criticidad` | `enumeration` (default `obligatorio`) | `['obligatorio', 'recomendado', 'opcional']` |
| `titulo_override` | `string` | Opcional; obligatorio solo para `hito_aplicacion` y `cierre_logro` (para nodos referenciados el título canónico viene de la fuente) |
| `rol_en_ruta` | `text` (required) | Explica *para qué sirve este elemento en esta etapa* |
| `etapa` | `manyToOne` -> `api::etapa-ruta.etapa-ruta` (`inversedBy: "nodos"`) | Etapa padre |
| `recurso` | `manyToOne` -> `api::recurso-conocimiento.recurso-conocimiento` | Obligatorio cuando `tipo_nodo` es `recurso_interno` o `acompanamiento` (prohibido apuntar a otro `programa_ruta`) |
| `reserva_recurso_slug` | `string` | Obligatorio cuando `tipo_nodo` es `bien_fisico_tienda` o `servicio_fisico_tienda` |
| `reserva_recurso_id` | `string` | `documentId` o ID estable en `app_reservas` |
| `reserva_origen` | `string` | Ej. `iwage_meliponas`, `espacios_plus`, `iwage_gestion`, `iwage_tierras` |
| `reserva_subgrupo` | `enumeration` | `['bien_fisico_2a', 'servicio_fisico_2b']` |
| `config_json` | `json` | Metadatos específicos sin clonar contenidos/precios: `{ unidades_sugeridas, edicion_sugerida, hito_template: { codigo, titulo, descripcion, evidencia_esperada, dia_objetivo }, cierre: { insignia_codigo, requiere_proyecto_publicado } }` |

### 3.4. Extensión aditiva en `proyecto-usuario` y `contribucion-comunidad`

- En [`proyecto-usuario/schema.json`](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json): añadir relación opcional `ruta_conocimiento` (`manyToOne` -> `api::ruta-conocimiento.ruta-conocimiento`, `inversedBy: "proyectos_usuario"`). El progreso autodeclarado de nodos `bien_fisico_tienda` / `servicio_fisico_tienda` se guarda en `proyecto-usuario.metadata_json.ruta_nodos_externos[nodoCodigo] = { estado, actualizadoAt, nota }` (sin crear otra colección de estado).
- En [`contribucion-comunidad/schema.json`](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json): añadir relación opcional `ruta_conocimiento` (`manyToOne` -> `api::ruta-conocimiento.ruta-conocimiento`) para preguntas directas sobre la ruta general además de las agregadas de sus recursos hijos.

---

## 4. Bloque 4 (`app_formacion`) — Motor puro y contratos API

### 4.1. Módulo de dominio puro: `src/lib/kh12-routes-core.mjs` (+ `.d.mts`)

1. **`validateRouteStructureAndReadiness({ ruta, etapas, reservasCatalogBySlug })`**:
   - Verifica mínimo `1` etapa con mínimo `1` nodo.
   - Valida que no exista anidamiento de rutas en `recurso_interno` (`D-KH12-08`).
   - Verifica que `acompanamiento` apunte a un `recurso-conocimiento` con `tipo_recurso === 'acompanamiento'`.
   - Verifica que `bien_fisico_tienda` / `servicio_fisico_tienda` apunten a un recurso en `app_reservas` con `activo === true`, `estado_publicacion === 'publicado'` y `clasificacion_ecosistema` exactamente coincidente (`bien_fisico_tienda` o `servicio_fisico_tienda`, rechazando `2c`).
   - Calcula bloqueadores de publicación (nodos `obligatorio` con recurso no publicado/retirado o sin `hito_template`).
2. **`hydrateRoutePersonalStatus({ rutaHidratada, concesiones, derechos, matriculas, progresosLeccion, proyectoUsuario, hitosProyecto, entregas })`**:
   - Reutiliza **`evaluatePriorRightsRecognition`** de [`src/lib/kh11-extensibility-contract.mjs`](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh11-extensibility-contract.mjs) para marcar automáticamente qué `recurso_interno` y `acompanamiento` ya posee el usuario vs qué le falta adquirir.
   - Deriva el estado normalizado de cada nodo:
     - `recurso_interno`: `no_adquirido | adquirido_sin_iniciar | en_progreso | completado`.
     - `acompanamiento`: `no_adquirido | derecho_disponible | sesion_prestada`.
     - `bien_fisico_tienda`: `pendiente | en_gestion | adquirido | ya_lo_tenia`.
     - `servicio_fisico_tienda`: `pendiente | reservado | realizado | no_aplica`.
     - `hito_aplicacion`: `pendiente | en_progreso | completado` (desde `hito-proyecto` + `entrega-practica`).
     - `cierre_logro`: `bloqueado_por_hitos | listo_para_cerrar | completado_privado | publicado`. **Invariante `PED-01`:** nunca pasa a `listo_para_cerrar` si hay `hito_aplicacion` obligatorio sin evidencia verificada.
   - Calcula porcentaje global ponderado únicamente sobre nodos `obligatorio` (opcionales/recomendados se muestran sin penalizar el cierre) y devuelve `1` a `3` **`siguientesAcciones`** ordenadas por etapa.

### 4.2. Endpoints y rutas HTTP (Fase 2A)

| Ruta / Endpoint | Auth | Contrato y comportamiento |
|---|---|---|
| `GET /rutas` y `GET /rutas/[slug]` | Pública (enriquece si hay `formacion_session`) | Render SSR de catálogo y ficha completa de ruta. Hidrata nodos `2a`/`2b` mediante consulta cacheada (TTL corto `60s`) a `app_reservas` con degradación segura si Reservas no responde. |
| `GET /api/mi-aprendizaje/rutas` | `formacion_session` (`401` si falta) | Lista las rutas iniciadas por el estudiante (vía `proyecto-usuario` con `ruta_conocimiento != null`) con progreso derivado y `1–3` siguientes pasos. |
| `POST /api/mi-aprendizaje/rutas` | `formacion_session` (`401` si falta) | Acciones discriminadas:<br>• `action: 'iniciar_ruta'` (`rutaSlug`, `tituloProyecto?`): crea o vincula `proyecto-usuario` + genera los `hito-proyecto` de todos los nodos `hito_aplicacion` de la ruta de forma idempotente.<br>• `action: 'actualizar_nodo_externo'` (`proyectoDocumentId`, `nodoCodigo`, `estado`, `nota?`): actualiza estado autodeclarado para nodos `2a`/`2b` verificando titularidad `subject_key`.<br>• `action: 'publicar_logro_ruta'` (`proyectoDocumentId`, `resumenLogro`, `publicarEnComunidad`): verifica `cierre_logro` elegible, exige consentimiento explícito del titular y actualiza `consentimiento_portafolio` + crea registro moderable/publicado de logro de ruta. |
| `GET / POST /api/operacion/rutas` | `formacion_op_session` (`401`/`403`) | Listar rutas del Studio y crear nueva `ruta-conocimiento` en `borrador`. |
| `GET / PATCH / DELETE /api/operacion/rutas/[slug]` | `formacion_op_session` (`401`/`403`) | Guardar/reordenar etapas y nodos (`ruta-conocimiento` + `etapa-ruta` + `nodo-ruta`), ejecutar `validateRouteStructureAndReadiness`, proyectar aristas auxiliares a `relacion-recurso` y publicar cuando pase readiness (`422` con lista de bloqueadores si falla). |
| `GET /api/operacion/rutas/ecosistema-reservas` | `formacion_op_session` (`401`/`403`) | Proxy BFF al catálogo filtrado de `app_reservas` (`bien_fisico_tienda` y `servicio_fisico_tienda` activos/publicados) con búsqueda por `origen` y texto. |

---

## 5. Bloque 5 — Diseño de UX/UI en las superficies de `app_formacion`

1. **Ficha pública de ruta (`/rutas/[slug]`):**
   - **Cabecera de objetivo:** insignia *"Ruta de conocimiento aplicado"*, título, objetivo central, resultado esperado, duración estimada y conteo real por tipo de pieza (*ej. 1 curso · 2 guías · 1 taller · 2 acompañamientos · 4 elementos de tienda · 2 hitos*).
   - **Barra lateral inteligente:**
     - Visitante o sin iniciar: CTA primario **"Iniciar esta ruta y crear mi proyecto"** + resumen de piezas requeridas.
     - Usuario autenticado: resumen visual **"Ya disponible en tu cuenta (X/Y)"** frente a **"Pendiente por adquirir o gestionar"** + botón al `proyecto-usuario` activo.
   - **Tres pestañas principales (siguiendo el mismo lenguaje visual tipo tabs de la ficha de recurso):**
     1. **Mapa de la ruta:** acordeón secuencial por `etapa-ruta`. Cada nodo muestra badge tipado (`Curso / Guía`, `Taller`, `Acompañamiento`, `Tienda · Bien físico`, `Ecosistema · Servicio físico`, `Hito de campo`, `Cierre y logro`), el texto `rol_en_ruta`, indicador de estado personal y acción contextual (*Ir al aula*, *Descargar*, *Inscribirme / Adquirir*, *Agendar*, *Ir a Tienda [utm_source=formacion]* + selector de estado *"Ya lo tengo / Adquirido"*, *Registrar evidencia de hito*).
     2. **Proyectos y logros:** vitrina de proyectos finalizados o en avance de la ruta (más casos destacados de recursos miembros con badge de su etapa origen).
     3. **Clínica y dudas:** preguntas y respuestas de `contribucion-comunidad` agregadas de la ruta y de todos sus nodos `recurso_interno`/`acompanamiento`, con filtro por etapa/recurso y botón para preguntar enlazando el recurso exacto.
2. **Catálogo `/explorar`:**
   - Añadir bloque destacado superior o filtro dedicado **"Rutas por objetivo"** separado de los tipos de recurso individuales (sin mezclar rutas dentro del selector `tipo_recurso` de piezas individuales).
3. **Espacio personal `/mi-aprendizaje`:**
   - Nueva sección **"Mis rutas de implementación"** en [`src/pages/mi-aprendizaje/index.astro`](file:///home/ubuntu/negocio/data/app_formacion/src/pages/mi-aprendizaje/index.astro) mostrando barra de progreso por etapas, enlace al proyecto maestro y **1 a 3 siguientes pasos recomendados** (botón directo a la acción siguiente).
4. **Studio (`/operacion/rutas` y `/operacion/rutas/[slug]`):**
   - Listado separado de Recursos Individuales en el menú de Studio.
   - Editor por etapas: añadir/reordenar etapas, añadir nodo eligiendo entre las 4 fuentes permitidas (Buscador de Recursos Formación, Buscador de Tiendas/Servicios `2a`/`2b` en Reservas, Plantilla de Hito, Cierre y Logro), campo obligatorio *"¿Para qué sirve en esta etapa?"* y panel lateral de Readiness antes de publicar.

---

## 6. Bloque 6 — Pruebas obligatorias y secuencia segura de implementación/despliegue

### 6.1. Batería mínima de pruebas antes de cerrar Fase 2A (`Gate KH-12A`)

1. **Unitarias `app_reservas` (`tests/kh12-ecosistema-classifier.test.mjs`):** cobertura de reglas determinísticas `1`, `2a`, `2b`, `2c`, rechazo de conflictos (`ecosystem_classification_conflict`) y prohibición de `2c` como tienda.
2. **Integración `app_reservas` (`tests/kh12-backfill-integrity.test.mjs`):** verificación de idempotencia del script de saneamiento/backfill sobre snapshot fixture, `0` nulos y preservación intacta de `reservas_recurso_lnk` ante registros pausados.
3. **Unitarias `app_formacion` (`tests/kh12-routes-core.test.mjs`):**
   - Rechazo de anidamiento de rutas, rechazo de nodos `2c`, bloqueo de publicación con hijos no publicados.
   - Progreso derivado correcto + preservación estricta `PED-01` (sesión de acompañamiento `prestada` o insumo `adquirido` **no** desbloquea `cierre_logro` sin `hito-proyecto` + `entrega-practica` verificada).
   - Máximo `3` siguientes acciones ordenadas.
4. **Endpoints reales `app_formacion` (`tests/kh12-routes-endpoints.test.mjs`):**
   - Guardias `401`/`403` en `/api/operacion/rutas*` y `/api/mi-aprendizaje/rutas`.
   - Flujo completo: crear ruta -> validar readiness -> iniciar ruta (`proyecto-usuario` + hitos generados idempotentes) -> actualizar estado de insumo `2a` -> verificar aislamiento de titularidad cruzada (`403` si otro usuario intenta editar el nodo o publicar logro ajeno) -> verificar agregación de Clínica de Campo y Proyectos en `/rutas/[slug]`.
5. **E2E Playwright:** carga del piloto *"Implementar mi meliponario"* en `/rutas/implementar-mi-meliponario` con usuario autenticado que ya posee 1 recurso previo (comprobando *"Ya disponible en tu cuenta"*), marca un insumo de tienda `2a` y valida persistencia tras recargar página y cerrar/reabrir sesión.

### 6.2. Secuencia segura de implementación y promoción

1. **Respaldo fresco obligatorio** (`pg_dump -Fc`) de las bases `reservas` y `formacion` antes de ejecutar cualquier script o cambio de esquema.
2. **Despliegue de `app_reservas` (Paso 1):** añadir `clasificacion_ecosistema`, validador, lifecycle y filtros -> ejecutar `kh12-sanear-y-clasificar-reservas.mjs --dry-run` -> revisión editorial rápida de los pares duplicados -> ejecutar `--apply` -> verificar `COUNT(*) WHERE clasificacion_ecosistema IS NULL == 0` y pasar pruebas.
3. **Saneamiento de enums en `app_formacion` (Paso 2):** ejecutar `kh12-reclasificar-enums-formacion.mjs` -> verificar `COUNT(*) = 0` para `programa_ruta` y `kit_tecnico` -> retirar ambos literales del schema y código.
4. **Despliegue de Rutas en `app_formacion` (Paso 3):** crear colecciones `ruta-conocimiento`, `etapa-ruta`, `nodo-ruta` y relación en `proyecto-usuario` -> desplegar motor, APIs y UI (`reservas-sync.ts` ya enviando `asociado_formacion`) -> ejecutar batería completa de pruebas.
5. **Alta piloto (Paso 4):** construir y publicar desde el Studio `/operacion/rutas` la primera ruta agregadora real **"Implementar mi meliponario"** articulando las piezas ya verificadas en `KH-12.01`.
