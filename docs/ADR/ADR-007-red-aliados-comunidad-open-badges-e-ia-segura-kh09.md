# ADR-007: Red de Aliados Multi-Marca, Licencias Institucionales, Comunidad Curada, Open Badges 3.0 e IA Segura (`V3 / KH-09`)

- **Estado:** Propuesto para implementación secuencial en staging (`2026-12-02`) — decisiones de diseño alineadas con dirección (`/grill-me` `KH-09.1` + lineamientos `D-PED-06` de `ADR-006`)
- **Fecha:** `2026-12-02`
- **Épicas cubiertas:** `KH-09` (`KH-09.1`, `KH-09.2`, `KH-09.3`), historias `KH-035`, `KH-036`, `KH-037` y `KH-PED-022`, `KH-PED-023`, `KH-PED-024`
- **Referencias:** [`PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md), [`ROADMAP.md`](../kh-00/ROADMAP.md), [`CONTRATOS-API-VIGENTES.md`](../kh-00/CONTRATOS-API-VIGENTES.md), [`VOCABULARIO-Y-ESTADOS.md`](../kh-00/VOCABULARIO-Y-ESTADOS.md), [`ADR-006`](./ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md), [`../../kh-ped-01/06-interoperabilidad-y-tecnologia.md`](../kh-ped-01/06-interoperabilidad-y-tecnologia.md)

---

## 1. Contexto y Decisiones Ratificadas (`2026-12-02`)

Con **Gate V2** (`KH-05 + KH-06 + KH-07`) operando en producción sin ventas activas y **Gate `KH-08`** (`ADR-006`, `KH-08.1`–`KH-08.3`) validado técnicamente en `formacion_staging` junto con `app_gallinero` y `app_espacios_plus`, `KH-09` completa la visión **V3 — Apropiación y colaboración** bajo las siguientes decisiones cerradas con dirección:

1. **Identidad multi-marca por aliado (`KH-09.1`):** cada aliado curado recibe su propia **`marca-origen`** en `app_formacion` (extendida con metadatos de curaduría y vínculo a `app_reservas`), acompañada de una colección **`perfil-productor`** (`N:1 -> marca-origen`) para atribución individual de uno o varios autores, instructores o colectivos (incluyendo alianzas como SENA / Tecnoparque Tolima / CCI).
2. **Gobernanza con confianza progresiva:** reutiliza los **9 roles editoriales por marca** (`kh-governance-core.mjs`, `KH-07`). Todo aliado inicia en nivel **`curado`** con rol **`autor_productor`** acotado a su `marca-origen` (requiere aprobación del Hub `revision_tecnica -> revision_editorial`). Tras validación del Hub, puede ascender explícitamente a **`verificado_autonomo`** con rol **`director_marca`** acotado exclusivamente a su propia marca, sujeto a la Compuerta Pedagógica automática de 8 criterios anti-VAK y auditoría *append-only* en `registro-editorial`, con suspensión reversible inmediata por el Hub.
3. **Entrada unificada vía `app_reservas` + SSO HMAC hacia Studio:** el aliado entra por su portal autenticado en **`app_reservas` (`/mi-cuenta`)** —donde conserva su gestión financiera y liquidaciones— y mediante un puente **SSO firmado HMAC** (`/api/portal/sso-formacion.ts`) accede con un clic al Studio de `app_formacion` autenticado con su rol y `marca-origen` acotados, evitando duplicar editores de cursos o repositorios de archivos en `app_reservas`.
4. **Comercio y liquidaciones digitales + presenciales:** `oferta-comercial` en `app_formacion` incorpora `reservas_aliado_id` y `comision_override_pct` (opcional), propagados a `recurso-reservable` en `app_reservas` vía `reservas-sync.ts`. En `app_reservas`, `liquidacionAliado` (`/api/portal/liquidaciones` y `/api/admin/liquidaciones`) se extiende para sumar tanto **`reservas` presenciales** como **`ordenes` pagadas digitales** (con desglose separado), usando `comision_override_pct` cuando exista o `aliado.comision_porcentaje` por defecto.
5. **Licencias `institucional` con modelo híbrido + Coordinador opcional:** la nueva colección **`licencia-institucional`** soporta tope de cupos `N` con doble vía compartida (código/enlace institucional sin exigir dominio corporativo + asignación/revocación directa por correo/lista) emitiendo `AccessGrant` individuales por `subject_key`. Un Coordinador Institucional opcional (vía `Mi Cuenta`) puede administrar asientos dentro de `N` y consultar un tablero agregado de avance/certificados LTEM sin acceso a evidencias `privada_titular`.
6. **Comunidad curada sin SaaS externos (`KH-09.2`):** contribuciones moderadas por recurso (`pregunta`, `aporte`, `reporte_campo`, `respuesta`), mediación cultural, *Peer Mentors*, escalera `90-9-1` y reconocimiento *White Hat* sin rachas punitivas ni *pointsification*, ni contratación de plataformas externas (Circle/Discord).
7. **Lineamientos `D-PED-06` (`KH-09.3`):** emisión complementaria de **Open Badges 3.0 (JSON-LD / W3C Verifiable Credentials)** desde certificados aprobados Tier 6 (`Nivel >= 3`) sin retirar PDF+QR y **sin desplegar LRS externo** todavía; asistencia IA sobre **`qdrant`** existente con **pre-filtro obligatorio server-side por `AccessGrant` y `subject_key`** en los 3 modos no-resolutivos (*Tutor Socrático*, *Resistencia Calibrada*, *Copiloto de Aumentación*); y conector opcional **Home Assistant solo lectura agregada (`read-only`)**.

---

## 2. Arquitectura de Datos Aditiva (`KH-09`)

Conservando intactas todas las colecciones y tablas de V1, V2 y `KH-08`, se incorporan extensiones aditivas sobre `app_formacion/strapi` y `app_reservas`:

### 2.1 Extensiones sobre colecciones existentes (`app_formacion`)

| Colección | Atributos aditivos | Propósito e invariantes |
|---|---|---|
| `marca-origen` | `tipo_marca` (`enum: hub \| aliado`, default `hub`), `reservas_aliado_id` (`string`), `estado_curaduria` (`enum: pendiente \| activo \| suspendido`, default `activo`), `nivel_confianza` (`enum: curado \| verificado_autonomo`, default `curado`) | Distingue marcas propias del Hub frente a marcas de aliados curados; vincula la vitrina `/marca/[slug]` y el alcance RBAC (`operatorMatchesResourceBrand`) con el `aliado` financiero en `app_reservas`. Solo se muestra en `/explorar` cuando `estado_curaduria === 'activo'`. |
| `oferta-comercial` | `reservas_aliado_id` (`string`), `comision_override_pct` (`decimal`, nullable, `0..100`) | Permite atribuir ofertas digitales (`curso`, `guia`, `plano`, `kit_tecnico`, etc.) a un aliado en `app_reservas` y fijar opcionalmente un split distinto al porcentaje base de `aliado.comision_porcentaje`. |
| `recurso-conocimiento` | `productores` (`manyToMany` o `manyToOne -> perfil-productor`) | Atribución visible de autoría/producción externa e institucional en fichas `/p/[slug]` y `/marca/[slug]` sin romper la jerarquía `marca -> recurso`. |
| `certificado` | `open_badge_json` (`json`), `open_badge_emitido_at` (`datetime`), `open_badge_version` (`string`, default `'3.0'`) | Almacena la aserción JSON-LD complementaria compatible con Open Badges 3.0 sin alterar `codigo_verificacion`, `hash_integridad` ni el PDF+QR vigente. |

### 2.2 Nuevas colecciones aditivas (`app_formacion`, todas `draftAndPublish: false`)

| Content Type Strapi | Tabla PostgreSQL | Campos principales e invariantes |
|---|---|---|
| `perfil-productor` | `perfiles_productores` | `codigo` (único), `nombre_publico`, `slug` (único), `marca` (`manyToOne -> marca-origen`, requerido), `subject_key` (`string`, opcional), `reservas_aliado_id` (`string`, opcional), `tipo_productor` (`experto \| colectivo \| institucion \| maestro_campo`), `bio_corta`, `especialidad`, `territorio`, `sitio_url`, `redes_json`, `estado` (`activo \| suspendido`). |
| `licencia-institucional` | `licencias_institucionales` | `codigo` (único), `organizacion_nombre`, `organizacion_nit_o_ref`, `tipo_entidad` (`educativa \| sena_gremio \| empresa \| colectivo_rural`), `codigo_redencion_hash` (único, opcional; mismo patrón hash de seguridad sin guardar secreto en claro reutilizable), `cupo_maximo` (`integer >= 1`), `cupos_usados` (`integer`, recalculado/controlado transaccionalmente), `recursos` (`manyToMany -> recurso-conocimiento`), `ediciones` (`manyToMany -> edicion-cohorte`), `vigencia_desde`, `vigencia_hasta`, `coordinadores_subject_keys_json` (`json`), `asientos_json` (`json` o relación normalizada de asignaciones `subject_key/email/estado`), `estado` (`activa \| pausada \| expirada \| revocada`). |
| `contribucion-comunidad` | `contribuciones_comunidad` | `codigo` (único), `recurso` (`manyToOne -> recurso-conocimiento`, requerido), `hito` (`manyToOne -> hito-proyecto`, opcional), `proyecto` (`manyToOne -> proyecto-usuario`, opcional), `parent_contribucion` (`manyToOne -> contribucion-comunidad`, hilos acotados), `actor_subject_key` (requerido), `autor_alias_publico`, `rol_participante` (`aprendiz \| peer_mentor \| mediador \| aliado`), `tipo` (`pregunta \| aporte \| reporte_campo \| respuesta`), `contenido_md` (`text`), `estado_moderacion` (`pendiente \| publicada \| oculta \| resuelta`, default `pendiente`), `consentimiento_publicacion_at`, `consentimiento_revocado_at`, `moderado_por`, `moderado_at`, `reconocimientos_white_hat` (`integer`, default `0`). |

### 2.3 Extensiones en `app_reservas` (`recurso-reservable`, `liquidacion-aliado` y puente SSO)

| Componente `app_reservas` | Cambio aditivo requerido | Propósito |
|---|---|---|
| `recurso-reservable` (Strapi) | Asegurar `comision_override_pct` (`decimal`, nullable) junto a `aliado` (`manyToOne -> aliado`) y `origen`. | Recibir el aliado y override de comisión al sincronizar ofertas digitales desde `app_formacion` vía `reservas-sync.ts`. |
| `liquidacion-aliado` (Strapi) | Campos aditivos opcionales: `total_ordenes` (`integer`, default `0`), `bruto_reservas` (`float`), `bruto_ordenes` (`float`), `desglose_json` (`json`). | Conservar `total_bruto`, `comision`, `neto` y `total_reservas` retrocompatibles mientras refleja el desglose entre talleres (`reservas`) y ventas digitales (`ordenes`). |
| `api/portal/sso-formacion.ts` | Emitir token SSO HMAC con claims adicionales `studioScope: { mode: 'aliado', reservasAliadoId, marcaSlugs, role }` cuando `session.rol === 'aliado'`, verificando contra `marca-origen.reservas_aliado_id`. | Permitir entrada directa desde `/mi-cuenta` en `app_reservas` al Studio de `app_formacion` sin contraseñas duplicadas ni permisos fuera de su marca. |

### 2.4 Índices PostgreSQL (`app_formacion/strapi/src/index.ts`) y Token Granular

- Índices requeridos:
  1. `UNIQUE` sobre `perfiles_productores.codigo` y `perfiles_productores.slug`.
  2. `UNIQUE` sobre `licencias_institucionales.codigo` y `licencias_institucionales.codigo_redencion_hash` (cuando no nulo).
  3. `UNIQUE` sobre `contribuciones_comunidad.codigo` e índice compuesto sobre `(recurso_id, estado_moderacion, created_at DESC)`.
  4. Índice sobre `marcas_origen(reservas_aliado_id)` donde `reservas_aliado_id IS NOT NULL`.
- **Token granular Strapi (`provision-staging-token.js` / producción):** añadir únicamente acciones mínimas (`find`, `findOne`, `create`, `update`) sobre `perfil-productor`, `licencia-institucional` y `contribucion-comunidad` (sin `delete` destructivo en `licencia-institucional`, manteniendo revocación lógica por `estado`).

---

## 3. Contratos, Seguridad, Privacidad y Reglas Pedagógicas (`KH-09`)

### 3.1 Red de Aliados Multi-Marca (`KH-09.1`)
1. **Aislamiento estricto por marca (`AJ-10`):** el SSO desde `app_reservas` valida que `marca-origen.estado_curaduria === 'activo'` (o `pendiente` solo para ver perfil/borradores si así se habilita) y vincula la sesión del Studio **únicamente** con las marcas cuyo `reservas_aliado_id` coincide con el `aliadoId` de `app_reservas`. Ningún aliado puede consultar, editar ni aprobar recursos de otra marca (`403 Forbidden`).
2. **Ascenso y degradación reversible (`curado` ↔ `verificado_autonomo`):**
   - En nivel `curado`, el usuario obtiene `autor_productor`: crea borradores, versiones, activos y propuestas de oferta; solo `revisor_tecnico` y `revisor_editorial` del Hub ejecutan `revision_editorial -> publicado`.
   - En nivel `verificado_autonomo`, el usuario obtiene `director_marca` limitado a su marca; la API de gobernanza exige igualmente pasar la **Compuerta Pedagógica de 8 criterios + escaneo anti-VAK (`kh-governance-core.mjs`)** antes de transicionar a `publicado`.
   - Todo cambio de `nivel_confianza` o `estado_curaduria` queda registrado en `registro-editorial` (append-only). Si `estado_curaduria` pasa a `suspendido`, el SSO al Studio se bloquea de inmediato y las ofertas del aliado se excluyen de nuevas ventas respetando `AccessGrant` ya adquiridos (`AJ-06`).
3. **Liquidación unificada (`app_reservas`):**
   - `liquidacionAliado` y `POST /api/admin/liquidaciones` suman reservas (`estado IN ['confirmada', 'completada']`) más ítems/órdenes pagadas (`estado === 'pagada'`) cuyo `recurso-reservable` pertenezca al `aliado`.
   - La tasa aplicada por línea es `comision_override_pct ?? aliado.comision_porcentaje`, guardando el snapshot del desglose en `desglose_json` al aprobar/pagar la liquidación mensual.

### 3.2 Licencias Institucionales (`institucional`)
1. **Control transaccional de cupo `N`:** toda redención por código/enlace institucional o asignación directa por correo decrementa/ocupa asiento en un bloque atómico verificando `cupos_usados < cupo_maximo` y `vigencia_desde <= now <= vigencia_hasta`; al alcanzar `N`, retorna `409 institutional_quota_exceeded`.
2. **Emisión individual por `subject_key`:** cada beneficiario recibe su `concesion-acceso` (`origen_activacion: 'paquete'` o `'beca_admin'`, snapshot `licencia: 'institucional'`) con `origin_dedup_key` único (`UNIQUE`), sin requerir dominio de correo institucional.
3. **Límite de privacidad del Coordinador Institucional (`Ley 1581`):** el coordinador autenticado vía `Mi Cuenta` puede asignar/revocar correos dentro del convenio (`ocupando/liberando` asientos futuros o revocando la concesión ligada al convenio) y ver métricas agregadas de avance y certificaciones del grupo, pero **jamás** accede a `entrega-practica` con `privacidad = 'privada_titular'` ni a archivos privados de los aprendices.

### 3.3 Comunidad Curada (`KH-09.2`)
1. **Consentimiento y moderación explícita:** las contribuciones asociadas a `recurso-conocimiento` solo se muestran públicamente en fichas/comunidad cuando `estado_moderacion IN ['publicada', 'resuelta']` y `consentimiento_publicacion_at` está vigente (sin `consentimiento_revocado_at`).
2. **Sin PII en vistas comunitarias:** solo se expone `autor_alias_publico` y `rol_participante`, nunca correo, teléfono ni documento.
3. **Reconocimiento *White Hat* (`KH-PED-022`):** admite agradecimientos útiles/validaciones por pares y destaque de *Peer Mentors* / soluciones documentadas EMT, prohibiendo expresamente rachas punitivas, tablas de puntos inflacionarias (*pointsification*) o métricas de vanidad LTEM.
4. **Eventos `xAPI-ready`:** toda contribución publicada o resuelta emite evento sanitizado en `eventos_aprendizaje` sin PII.

### 3.4 Open Badges 3.0, RAG en `qdrant` y Home Assistant (`KH-09.3` / `D-PED-06`)
1. **Open Badges 3.0 (JSON-LD complementario):**
   - Generado únicamente para `certificado` emitido cuyo respaldo cumpla rúbrica Tier 6 (`Nivel >= 3` en ejecución y criterios mínimos aprobados).
   - Expuesto en endpoint verificable público (ej. `/api/public/certificados/[codigo]/badge.json` en `application/ld+json`), conservando `/verificar/[codigo]` y descarga PDF+QR sin cambios.
   - El campo de evidencia dentro del JSON-LD **solo** apunta a `/portafolio` o evidencia pública cuando el titular mantiene consentimiento explícito `'publicable_autorizada'`.
   - **No** se despliega un servidor LRS externo mientras no se cumplan los 3 disparadores de [`06-interoperabilidad-y-tecnologia.md`](../kh-ped-01/06-interoperabilidad-y-tecnologia.md#L59-L62).
2. **RAG Pedagógico en `qdrant` con Pre-Filtro `AccessGrant`:**
   - Todo chunk indexado en `qdrant` almacena obligatoriamente en payload: `recurso_id`, `recurso_slug`, `marca_slug`, `version_semver`, `visibilidad` (`publico | preview | solo_grant`), `asset_scope`.
   - Antes de consultar vectores en `qdrant`, el BFF de `app_formacion` resuelve en servidor los `AccessGrant` vigentes (`estado === 'activo'`, ventana temporal y `version_scope` semver) del `subject_key` autenticado e inyecta un **filtro obligatorio `must`/`should`** en la consulta Qdrant que restringe los resultados exclusivamente a recursos `publico`/`preview` más los `(recurso_id, version_semver)` autorizados para ese `subject_key`.
   - **Guardrails de respuesta (`OECD 2026`):** los endpoints del asistente (`/api/aula/asistente` y `/api/operacion/asistente-cohorte`) operan bajo plantillas estrictas de sistema para los 3 modos permitidos (*Tutor Socrático*, *Simulador de Resistencia Calibrada*, *Copiloto de Aumentación para Facilitadores*), bloquean generar entregables completos listos para copiar y nunca modifican estados de aprobación o certificación automáticamente.
   - **Presupuesto y privacidad en prompts:** nunca enviar correos, documentos ni llaves internas en embeddings o prompts externos; registrar cuota y auditoría básica sin exponer contenido de terceros.
3. **Home Assistant (`Granja Iwagé`) solo lectura agregada (`read-only`):**
   - Servicio server-side con whitelist estricta de entidades/métricas agregadas permitidas (ej. promedios de temperatura/humedad de meliponario o consumo hídrico de reto pedagógico), cacheado con TTL corto en Redis y degradación silenciosa si Home Assistant no está disponible.
   - **Prohibido** exponer tokens de Home Assistant al navegador o llamar servicios de escritura/actuadores (`POST /api/services/*`).

---

## 4. Secuencia de Implementación y Criterios de `Gate V3`

Siguiendo la política [`AJ-05`](../kh-00/ROADMAP.md#L58-L68), la implementación se ejecuta primero en **`formacion_staging`** y entornos de prueba aislados de **`app_reservas`**, sin modificar producción hasta aprobar **`Gate V3`**:

1. **Bloque `KH-09.1` (Red de Aliados Multi-Marca + Liquidaciones + Licencias Institucionales):**
   - Esquemas aditivos en `formacion_staging` y `app_reservas` + migración de token Strapi.
   - SSO aliado `/api/portal/sso-formacion.ts` -> Studio acotado en `app_formacion`, UI `/marca/[slug]` y directorio `/explorar` con sello *Aliado curado*.
   - Propagación `oferta-comercial.reservas_aliado_id` / `comision_override_pct` -> `reservas-sync.ts` -> `liquidacionAliado` unificada (`reservas` + `ordenes`).
   - API/UI de `licencia-institucional` (redención por código/enlace + asignación directa + vista agregada de coordinador).
2. **Bloque `KH-09.2` (Comunidad Curada y Mediación Cultural):**
   - Colección `contribucion-comunidad`, hilos contextuales por `recurso-conocimiento`, moderación por marca/rol, consentimiento revocable y métricas *White Hat* + emisión `xAPI-ready`.
3. **Bloque `KH-09.3` (Open Badges 3.0 + RAG Qdrant Seguro + Home Assistant Read-Only):**
   - Emisión Open Badges 3.0 JSON-LD en certificados aprobados (`Nivel >= 3`).
   - Indexador incremental hacia `qdrant` existente + endpoint de tutoría Socrática / Resistencia Calibrada / Aumentación docente con pre-filtro `AccessGrant`.
   - Adaptador `read-only` agregado de Home Assistant para retos de Granja.
4. **Criterios obligatorios de salida (`Gate V3`):**
   - Suite unitaria completa en `node:26-alpine` (`tests/*.test.mjs`, incluyendo pruebas específicas de aislamiento multi-marca, liquidación `reservas + ordenes`, tope institucional `N`, moderación comunitaria, esquema Open Badges 3.0 y **tests adversarios anti-fuga de RAG Qdrant** entre usuarios con y sin `AccessGrant`).
   - Suite E2E `verify-kh09-staging.mjs` + captura visual Chromium de portal aliado SSO, convenio institucional, comunidad curada, insignia Open Badges 3.0 y asistente Socrático en `formacion_staging`.
   - Suites completas de `app_reservas` en verde incluyendo pruebas de liquidación mixta (`reservas + ordenes`) y SSO aliado.
   - Regresiones completas en `formacion_staging`: `KH-01`, `KH-05`, `KH-06`, `KH-07` y `KH-08` en verde antes de plantear plan de promoción a producción.
