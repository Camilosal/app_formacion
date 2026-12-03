# Gestión de recursos, versiones y activos

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/operacion/recursos/index.ts](file://src/pages/api/operacion/recursos/index.ts)
- [src/pages/api/operacion/recursos/versiones.ts](file://src/pages/api/operacion/recursos/versiones.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/kh-domain-core.d.mts](file://src/lib/kh-domain-core.d.mts)
- [src/lib/kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [strapi/src/api/version-recurso/content-types/version-recurso/schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [tests/kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción
Este documento describe la gestión editorial de recursos de conocimiento, sus versiones semver y los activos asociados. Se centra en:
- Los endpoints operativos de `src/pages/api/operacion/recursos/index.ts` y `src/pages/api/operacion/recursos/versiones.ts`.
- Las políticas semánticas implementadas en `src/lib/kh-domain-core.mjs`: `parseSemver`, `compareSemver`, `defaultVersionScopeForResourceType`, `evaluateVersionAccess` y `evaluateReleaseReadiness`.
- Los content-types de Strapi: `recurso-conocimiento`, `version-recurso` y `activo-conocimiento`.
- El ciclo editorial, el alcance de versión (`version_scope`), la disponibilidad comercial (`release_readiness`) y las reglas de acceso según política.
- Ejemplos reales de creación de versión, promoción a vigente, bloqueo por preventa y resolución de acceso.
- Validación semver, inconsistencia entre versión activa y oferta comercial, activos huérfanos y recuperación tras rollback sin pérdida de URL canónica.

## Estructura del proyecto
El sistema opera con dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Los puntos relevantes para esta documentación son:
- Endpoints operativos en `src/pages/api/operacion/recursos/`.
- Núcleo de dominio en `src/lib/kh-domain-core.mjs` y su contrato en `src/lib/kh-domain-core.d.mts`.
- Carga de bundles y selección de ofertas en `src/lib/kh-resource-loader.ts`.
- Modelos de datos en Strapi bajo `strapi/src/api/*/content-types/`.

```mermaid
graph TB
Operador["Operador (sesión formacion_op_session)"] --> APIRecursos["API operativa<br/>recursos/index.ts"]
Operador --> APIVersiones["API operativa<br/>recursos/versiones.ts"]
APIRecursos --> Dominio["Dominio<br/>kh-domain-core.mjs"]
APIVersiones --> Dominio
APIRecursos --> Carga["Carga de bundle<br/>kh-resource-loader.ts"]
APIVersiones --> Carga
Carga --> Strapi["Strapi 5<br/>PostgreSQL"]
Strapi --> ModeloRecurso["Content-type<br/>recurso-conocimiento"]
Strapi --> ModeloVersion["Content-type<br/>version-recurso"]
Strapi --> ModeloActivo["Content-type<br/>activo-conocimiento"]
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [src/pages/api/operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [strapi/src/api/version-recurso/content-types/version-recurso/schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [src/pages/api/operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

## Componentes principales
- Endpoint GET `/api/operacion/recursos`:
  - Autenticación: requiere sesión de operador.
  - Parámetros: `slug` opcional; si está presente devuelve el bundle completo con `readiness`; si no, lista recursos publicados y borradores con metadatos editoriales y oferta principal.
  - Respuesta: `{ ok: true, recurso? | recursos[] }` con campos como `documentId`, `slug`, `titulo`, `tipo_recurso`, `modalidad_entrega`, `estado_editorial`, `madurez_tecnica`, `estado_produccion`, `licencia_tipo`, `marcaSlug`, `programaSlug`, `versionVigente`, `activosCount`, `ofertaPrincipal` y `readiness`.
  - Errores esperados: `404` cuando no se encuentra el recurso; `500` con mensaje genérico ante excepciones.

- Endpoint POST `/api/operacion/recursos`:
  - Cuerpo esperado: `titulo`, `slug` o `documentId`, `tipo_recurso`, `modalidad_entrega`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, más metadatos pedagógicos y relaciones opcionales (`marcaDocumentId`/`marcaSlug`, `programaDocumentId`/`programaSlug`).
  - Validaciones: catálogo de tipos, modalidades, licencias, niveles de madurez y estados editoriales; validación pedagógica y escaneo VAK.
  - Políticas: transiciones de `estado_editorial` requieren flujo auditado salvo superadmin; actualización de `madurez_tecnica` requiere capacidad específica.
  - Publicación: si `estado_editorial` es `publicado`, `en_actualizacion`, `archivado` o `retirado`, o si `publicar === true`, el registro se guarda como `published`; de lo contrario `draft`.
  - Sincronización: intenta sincronizar con Reservas cuando hay oferta pagada o `reservas_recurso_slug`.
  - Respuesta: `{ ok: true, recurso, readiness, reservasSync }`.

- Endpoint POST `/api/operacion/recursos/versiones`:
  - Cuerpo esperado: `recursoSlug` o `recursoDocumentId`, `semver`, `estado`, `es_vigente`, `versionDocumentId` (opcional), más campos opcionales como `titulo_version`, `changelog`, `motivo_retiro_seguridad`.
  - Validaciones: formato semver MAJOR.MINOR.PATCH; estado debe ser `borrador`, `publicada` o `archivada`.
  - Promoción: al marcar una versión como vigente, desmarca la anterior y, si estaba publicada, la archiva con marca temporal.
  - Respuesta: `{ ok: true, version, readiness }`.

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/index.ts:34-113](file://src/pages/api/operacion/recursos/index.ts#L34-L113)
- [src/pages/api/operacion/recursos/index.ts:115-321](file://src/pages/api/operacion/recursos/index.ts#L115-L321)
- [src/pages/api/operacion/recursos/versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)

## Vista general de la arquitectura
Los endpoints operativos actúan como fachada de control editorial. Delegan en:
- `kh-domain-core.mjs` para políticas semánticas y accesibilidad.
- `kh-resource-loader.ts` para cargar el bundle completo (recurso, versiones, activos, ofertas, ediciones).
- Strapi para persistencia y validaciones de integridad mediante lifecycles.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant API as "API operativa<br/>recursos/versiones.ts"
participant Dominio as "Dominio<br/>kh-domain-core.mjs"
participant Loader as "Bundle loader<br/>kh-resource-loader.ts"
participant Strapi as "Strapi"
Operador->>API : POST /api/operacion/recursos/versiones
API->>API : requireOperator()
API->>API : validar cuerpo y semver
API->>Loader : loadKnowledgeResourceBundle(...)
Loader-->>API : bundle {recurso, versiones, activos, ofertas}
API->>Dominio : evaluateVersionAccess(...)
Dominio-->>API : {allowed, reason}
API->>Strapi : strapiCreate/Update('versiones-recurso')
API->>Loader : evaluateBundleReadiness(bundle, oferta)
Loader->>Dominio : evaluateReleaseReadiness(...)
Dominio-->>Loader : {eligible, blockers, estadoDisponibilidadVisible}
Loader-->>API : readiness
API-->>Operador : {ok, version, readiness}
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [src/lib/kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

## Análisis detallado por componente

### Núcleo de dominio: `kh-domain-core.mjs`
Implementa las funciones críticas para versionado y publicación:
- `parseSemver(value)`: valida y normaliza `MAJOR.MINOR.PATCH`; retorna `null` si no coincide.
- `compareSemver(a, b)`: compara dos versiones semver; retorna `-1`, `0`, `1` o `null` si alguno no es válido.
- `defaultVersionScopeForResourceType(tipoRecurso)`: asigna `'fixed_version'` para `plano` y `kit_tecnico`; por defecto `'minor_updates'` para guías, formatos, protocolos, plantillas y cursos/rutas.
- `evaluateVersionAccess({ targetSemver, versionEstado, grant, now })`: evalúa acceso según política:
  - `grant_inactive`, `version_draft`, `grant_expired`, `time_boxed_missing_expiry`.
  - `all_versions`: siempre permitido.
  - `fixed_version`: igual exacto a `version_inicial`.
  - `minor_updates`: mismo major y mayor o igual que `version_inicial`.
  - `unsupported_scope` para valores no soportados.
- `evaluateReleaseReadiness({ recurso, versionVigente, activos, oferta, ediciones })`: determina elegibilidad y bloqueadores:
  - `recurso_no_publicado`, `licencia_no_definida`, `sin_version_vigente_publicada`, `sin_oferta_comercial`, `preventa_deshabilitada_v1`, `oferta_*`, `politica_version_no_definida`, `sin_activos_privados_reales`, `sin_ediciones_abiertas`.
  - Calcula `estadoDisponibilidadVisible`: `disponible`, `proximamente`, `en_preparacion`, `temporalmente_no_disponible`.

```mermaid
flowchart TD
Inicio(["evaluateVersionAccess"]) --> GrantActivo{"grant.activo?"}
GrantActivo --> |No| RechazoGrant["allowed=false<br/>reason=grant_inactive"]
GrantActivo --> |Sí| VersionDraft{"versionEstado='borrador'?"}
VersionDraft --> |Sí| RechazoDraft["allowed=false<br/>reason=version_draft"]
VersionDraft --> |No| Expiracion{"grant.expira_at <= now?"}
Expiracion --> |Sí| RechazoExpirado["allowed=false<br/>reason=grant_expired"]
Expiracion --> |No| Scope{"scope='time_boxed'?"}
Scope --> |Sí| FaltaExpiry{"expira_at ausente?"}
FaltaExpiry --> |Sí| RechazoTimeBoxed["allowed=false<br/>reason=time_boxed_missing_expiry"]
FaltaExpiry --> |No| BaseScope["effectiveScope = version_scope_base"]
Scope --> |No| EffectiveScope["effectiveScope = scope"]
BaseScope --> AllVersions{"effectiveScope='all_versions'?"}
AllVersions --> |Sí| PermitidoAll["allowed=true<br/>reason=all_versions"]
AllVersions --> |No| SemverValid{"target e initial válidos?"}
SemverValid --> |No| RechazoSemver["allowed=false<br/>reason=invalid_semver"]
SemverValid --> |Sí| Fixed{"effectiveScope='fixed_version'?"}
Fixed --> |Sí| MatchFixed{"target == initial?"}
MatchFixed --> |Sí| PermitidoFixed["allowed=true<br/>reason=fixed_version_match"]
MatchFixed --> |No| RechazoFixed["allowed=false<br/>reason=fixed_version_mismatch"]
Fixed --> |No| Minor{"effectiveScope='minor_updates'?"}
Minor --> |Sí| SameMajor{"mismo major?"}
SameMajor --> |Sí| GteInitial{"target >= initial?"}
GteInitial --> |Sí| PermitidoMinor["allowed=true<br/>reason=minor_updates_match"]
GteInitial --> |No| RechazoMinor["allowed=false<br/>reason=minor_updates_out_of_scope"]
SameMajor --> |No| RechazoMinor
Minor --> |No| Unsupported["allowed=false<br/>reason=unsupported_scope"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:64-83](file://src/lib/kh-domain-core.mjs#L64-L83)
- [src/lib/kh-domain-core.mjs:85-92](file://src/lib/kh-domain-core.mjs#L85-L92)
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de la sección**
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [src/lib/kh-domain-core.d.mts:1-56](file://src/lib/kh-domain-core.d.mts#L1-L56)
- [tests/kh-domain-core.test.mjs:12-18](file://tests/kh-domain-core.test.mjs#L12-L18)
- [tests/kh-domain-core.test.mjs:20-63](file://tests/kh-domain-core.test.mjs#L20-L63)
- [tests/kh-domain-core.test.mjs:105-135](file://tests/kh-domain-core.test.mjs#L105-L135)

### Content-type `recurso-conocimiento`
Define la identidad canónica y taxonomía multidimensional:
- Campos clave: `titulo`, `slug`, `subtitulo`, `resumen`, `descripcion`, `portada`, `tipo_recurso`, `modalidad_entrega`, `nivel`, `categoria_slug`, `etiquetas_json`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, `procedencia_json`, `metadatos_legacy_json`, `momentos_necesidad`, `contextos_uso`, `objetivos_aplicacion_json`, `competencias_tags_json`, `modalidad_ayuda_inmediata`.
- Relaciones: `marca`, `programa_aprendizaje`, `versiones`, `ofertas`, `concesiones`, `ediciones`, `relaciones_salientes`, `relaciones_entrantes`, `gobernanza_json`, `registros_editoriales`, `productores`, `contribuciones`.
- Ciclo editorial: habilitado con `draftAndPublish`; los estados editoriales están definidos en `EDITORIAL_STATES`.
- Lifecycles: validación pedagógica antes de crear y actualizar.

**Fuentes de la sección**
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)

### Content-type `version-recurso`
Versión semántica inmutable con única versión vigente por recurso:
- Campos clave: `recurso`, `recurso_document_id`, `semver`, `titulo_version`, `changelog`, `estado`, `es_vigente`, `publicada_at`, `archivada_at`, `motivo_retiro_seguridad`, `metadatos_json`, `activos`, `concesiones_iniciales`.
- Estados: `borrador`, `publicada`, `archivada`.
- Invariantes en lifecycles:
  - Formato semver obligatorio.
  - Asociación obligatoria a un `recurso-conocimiento`.
  - Unicidad de `semver` por recurso.
  - Exclusividad de `es_vigente` por recurso.

```mermaid
classDiagram
class RecursoConocimiento {
+string titulo
+string slug
+enumeration tipo_recurso
+enumeration modalidad_entrega
+enumeration estado_editorial
+enumeration licencia_tipo
+relation versiones
+relation ofertas
+relation ediciones
}
class VersionRecurso {
+string semver
+string titulo_version
+text changelog
+enumeration estado
+boolean es_vigente
+datetime publicada_at
+datetime archivada_at
+relation activos
+relation concesiones_iniciales
}
class ActivoConocimiento {
+string asset_key
+string titulo
+enumeration formato
+enumeration rol_entregable
+enumeration visibilidad
+enumeration storage_driver
+string ruta_privada
+string url_externa
+integer orden
+boolean activo
}
RecursoConocimiento "1" --> "many" VersionRecurso : "tiene"
VersionRecurso "1" --> "many" ActivoConocimiento : "contiene"
```

**Fuentes del diagrama**
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json:163-231](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L163-L231)
- [strapi/src/api/version-recurso/content-types/version-recurso/schema.json:13-65](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L13-L65)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json:14-92](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L14-L92)

**Fuentes de la sección**
- [strapi/src/api/version-recurso/content-types/version-recurso/schema.json:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)

### Content-type `activo-conocimiento`
Entregable binario protegido o referencia externa versionada dentro de `version-recurso`:
- Campos clave: `asset_key`, `version`, `titulo`, `descripcion`, `formato`, `rol_entregable`, `visibilidad`, `storage_driver`, `ruta_privada`, `url_externa`, `nombre_archivo`, `mime_type`, `tamano_bytes`, `sha256`, `orden`, `activo`.
- Restricciones en lifecycles:
  - Validación de ruta privada.
  - `solo_grant` no puede usar `external_url` sin control privado.
  - `url_externa` debe comenzar por `https://` o `http://`.

**Fuentes de la sección**
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)

### Flujo de publicación y evaluación de disponibilidad
La evaluación de disponibilidad combina el estado editorial del recurso, la versión vigente, la oferta comercial y los activos privados.

```mermaid
flowchart TD
Entrada(["evaluateReleaseReadiness"]) --> RecursoPublicado{"recurso.estado_editorial='publicado'?"}
RecursoPublicado --> |No| BloqueoRecurso["blocker=recurso_no_publicado"]
RecursoPublicado --> |Sí| Licencia{"licencia_tipo definida?"}
Licencia --> |No| BloqueoLicencia["blocker=licencia_no_definida"]
Licencia --> |Sí| VersionVigente{"versionVigente.es_vigente && estado='publicada'?"}
VersionVigente --> |No| BloqueoVersion["blocker=sin_version_vigente_publicada"]
VersionVigente --> |Sí| Oferta{"oferta existe?"}
Oferta --> |No| BloqueoOferta["blocker=sin_oferta_comercial"]
Oferta --> |Sí| Disponibilidad{"disponibilidad_comercial='disponible'?"}
Disponibilidad --> |No| BloqueoDisp["blocker=oferta_* o preventa_deshabilitada_v1"]
Disponibilidad --> |Sí| Politica{"version_scope definido?"}
Politica --> |No| BloqueoPolitica["blocker=politica_version_no_definida"]
Politica --> |Sí| TipoDescargable{"tipo descargable?"}
TipoDescargable --> |Sí| ActivosPrivados{"hay activos private_fs 'recursos/*'?"}
ActivosPrivados --> |No| BloqueoActivos["blocker=sin_activos_privados_reales"]
ActivosPrivados --> |Sí| Ediciones{"tipo taller/evento/actividad?"}
Ediciones --> |Sí| Abiertas{"ediciones abiertas?"}
Abiertas --> |No| BloqueoEdiciones["blocker=sin_ediciones_abiertas"]
Abiertas --> |Sí| Elegible["eligible=true"]
TipoDescargable --> |No| Ediciones
BloqueoActivos --> NoElegible["eligible=false"]
BloqueoEdiciones --> NoElegible
BloqueoOferta --> NoElegible
BloqueoDisp --> NoElegible
BloqueoPolitica --> NoElegible
BloqueoVersion --> NoElegible
BloqueoLicencia --> NoElegible
BloqueoRecurso --> NoElegible
NoElegible --> EstadoVisible["estadoDisponibilidadVisible según bloqueadores"]
Elegible --> Fin(["Resultado final"])
EstadoVisible --> Fin
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de la sección**
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [src/lib/kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)

### Ejemplos reales

- Creación de una nueva versión:
  - Llamar a `POST /api/operacion/recursos/versiones` con `recursoSlug` o `recursoDocumentId`, `semver="1.0.0"`, `estado="borrador"` u `"publicada"`, y campos opcionales como `titulo_version` y `changelog`.
  - El endpoint valida semver, carga el bundle, aplica capacidades editoriales y crea o actualiza la versión. Si se publica, registra `publicada_at`.

- Promoción de versión activa:
  - Enviar `es_vigente=true` junto con `versionDocumentId`. El endpoint desmarca la versión vigente anterior y, si estaba publicada, la archiva con `archivada_at`. Luego recalcula `readiness`.

- Bloqueo de preventa en V1:
  - Si la oferta comercial tiene `disponibilidad_comercial="preventa"`, `evaluateReleaseReadiness` añade el bloqueador `preventa_deshabilitada_v1`, impidiendo la elegibilidad.

- Resolución de acceso según `version_scope`:
  - `fixed_version`: solo coincide exactamente con `version_inicial`.
  - `minor_updates`: mismo major y mayor o igual que `version_inicial`.
  - `all_versions`: siempre permitido.
  - `time_boxed`: requiere `expira_at` y aplica `version_scope_base` (por defecto `minor_updates`).

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [tests/kh-domain-core.test.mjs:20-63](file://tests/kh-domain-core.test.mjs#L20-L63)

## Análisis de dependencias
Las dependencias clave entre componentes son:
- `index.ts` depende de `kh-domain-core.mjs`, `kh-governance-core.mjs`, `kh-governance-audit`, `kh-resource-loader.ts`, `operacion-recursos-auth`, `reservas-sync` y `strapi`.
- `versiones.ts` depende de `kh-domain-core.mjs`, `kh-governance-core.mjs`, `kh-governance-audit`, `kh-resource-loader.ts`, `operacion-recursos-auth` y `strapi`.
- `kh-resource-loader.ts` depende de `kh-domain-core.mjs` y `strapi`.
- Los lifecycles de Strapi dependen de utilidades internas para validación semver y rutas privadas.

```mermaid
graph LR
Index["recursos/index.ts"] --> Dominio["kh-domain-core.mjs"]
Index --> Governance["kh-governance-core.mjs"]
Index --> Audit["kh-governance-audit"]
Index --> Loader["kh-resource-loader.ts"]
Index --> Auth["operacion-recursos-auth"]
Index --> Reservas["reservas-sync"]
Index --> Strapi["strapi"]
Versiones["recursos/versiones.ts"] --> Dominio
Versiones --> Governance
Versiones --> Audit
Versiones --> Loader
Versiones --> Auth
Versiones --> Strapi
Loader --> Dominio
Loader --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [src/pages/api/operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/index.ts:1-322](file://src/pages/api/operacion/recursos/index.ts#L1-L322)
- [src/pages/api/operacion/recursos/versiones.ts:1-127](file://src/pages/api/operacion/recursos/versiones.ts#L1-L127)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

## Consideraciones de rendimiento
- Las consultas a Strapi se agrupan mediante `Promise.all` para versiones, ofertas y ediciones, reduciendo latencia.
- La paginación limita resultados a conjuntos manejables (50 registros para versiones/ofertas, 20 para ediciones).
- La selección de oferta prioriza disponibilidad comercial y opciones gratuitas cuando se solicita.
- La evaluación de disponibilidad es local sobre el bundle cargado, evitando llamadas adicionales.

[Esta sección proporciona orientación general sin análisis específico de archivos]

## Guía de resolución de problemas
Errores comunes y cómo resolverlos:
- JSON inválido:
  - Asegurar que el cuerpo sea JSON válido; el endpoint responde `400` con mensaje genérico.
- Semver inválido:
  - Usar formato `MAJOR.MINOR.PATCH`; el endpoint valida con `parseSemver` y lifecycles aplican regex adicional.
- Estado de versión no válido:
  - Solo `borrador`, `publicada` o `archivada` son aceptados.
- Transición editorial prohibida:
  - Cambiar `estado_editorial` fuera del flujo auditado genera `editorial_workflow_required` (409).
- Actualización de madurez técnica prohibida:
  - Sin capacidad específica, se responde `maturity_role_forbidden` (403).
- Preventa deshabilitada:
  - Si la oferta tiene `disponibilidad_comercial="preventa"`, `evaluateReleaseReadiness` añade `preventa_deshabilitada_v1`.
- Activos huérfanos:
  - Para tipos descargables, se requiere al menos un activo privado real con `storage_driver="private_fs"` y `ruta_privada` comenzando por `recursos/`.
- Rollback sin pérdida de URL canónica:
  - Mantener `slug` invariante en `recurso-conocimiento`; las URLs canónicas dependen del slug, no del semver. Al archivar versiones, conservar `documentId` y `recurso_document_id` para trazabilidad.

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/index.ts:115-321](file://src/pages/api/operacion/recursos/index.ts#L115-L321)
- [src/pages/api/operacion/recursos/versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)
- [strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts:1-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L1-L84)
- [strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [src/lib/kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

## Conclusión
El sistema gestiona recursos de conocimiento con un modelo editorial robusto, versionado semántico inmutable y activos protegidos. Los endpoints operativos aplican políticas de gobernanza, validación pedagógica y evaluación de disponibilidad. Las políticas `fixed_version`, `minor_updates` y `all_versions` determinan el acceso según la concesión. La prevención de preventa en V1 y la exigencia de activos privados reales aseguran coherencia comercial y técnica. El mantenimiento del `slug` garantiza estabilidad de URL canónicas durante rollbacks.

[Esta sección resume sin analizar archivos específicos]

## Apéndices

### Contratos de entrada y salida resumidos

- GET `/api/operacion/recursos`:
  - Parámetros: `slug` (opcional).
  - Respuesta: `{ ok: true, recurso? | recursos[] }` con metadatos editoriales, oferta principal y `readiness`.

- POST `/api/operacion/recursos`:
  - Cuerpo: `titulo`, `slug` o `documentId`, `tipo_recurso`, `modalidad_entrega`, `licencia_tipo`, `madurez_tecnica`, `estado_editorial`, `estado_produccion`, más metadatos y relaciones opcionales.
  - Respuesta: `{ ok: true, recurso, readiness, reservasSync }`.

- POST `/api/operacion/recursos/versiones`:
  - Cuerpo: `recursoSlug` o `recursoDocumentId`, `semver`, `estado`, `es_vigente`, `versionDocumentId` (opcional), más campos opcionales.
  - Respuesta: `{ ok: true, version, readiness }`.

**Fuentes de la sección**
- [src/pages/api/operacion/recursos/index.ts:34-113](file://src/pages/api/operacion/recursos/index.ts#L34-L113)
- [src/pages/api/operacion/recursos/index.ts:115-321](file://src/pages/api/operacion/recursos/index.ts#L115-L321)
- [src/pages/api/operacion/recursos/versiones.ts:9-126](file://src/pages/api/operacion/recursos/versiones.ts#L9-L126)