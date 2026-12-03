# Decisiones de diseño (ADRs) y decisiones autorizadas

<cite>
**Archivos Referenciados en Este Documento**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md)
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md)
- [ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md](file://docs/kh-00/adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md)
- [ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md](file://docs/kh-00/adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md)
- [ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md](file://docs/kh-00/adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md)
- [ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md](file://docs/kh-00/adr/v1-kh00/ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
</cite>

## Tabla de Contenidos

1. [Introducción](#introduccion)
2. [Estructura del Proyecto](#estructura-del-proyecto)
3. [Componentes Principales](#componentes-principales)
4. [Vista General de la Arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis Detallado por Componente](#analisis-detallado-por-componente)
6. [Análisis de Dependencias](#analisis-de-dependencias)
7. [Consideraciones de Rendimiento](#consideraciones-de-rendimiento)
8. [Guía de Solución de Problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento explica el conjunto de **Decisiones de Diseño Registradas (ADRs)** y las **decisiones autorizadas** que gobiernan `formacion_strapi` y su capa BFF Astro en `app_formacion`. El sistema se compone de dos entornos de ejecución separados: un BFF Astro 7 en SSR detrás de `nginx.conf`, y un Strapi 5 sobre PostgreSQL, cada uno con su propio despliegue Docker.

Las ADRs de `docs/kh-00/adr/` son la fuente normativa para el modelo de conocimiento, taxonomía, relaciones semánticas, identidad estable, concesiones múltiples, versionado, idempotencia dual, almacenamiento privado, URLs canónicas, rollback sin pérdida, staging aislado, laboratorio de proyectos, ecosistema V3, aliados, comunidad, Open Badges e IA segura. Cada ADR documenta contexto, decisión propuesta y consecuencias, y está vinculada a archivos fuente reales que implementan o validan esa decisión.

El archivo `docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md` actúa como autoridad normativa escalonada: valida cambios antes de promoción, registra decisiones `D-01` a `D-07`, autorizaciones `A-01` a `A-06`, y exige aprobación explícita de dirección para pasar de `staging` a producción.

## Estructura del Proyecto

La documentación de gobierno vive principalmente en `docs/kh-00/`:

- `docs/kh-00/adr/` contiene las ADRs vigentes (`ADR-001` a `ADR-007`).
- `docs/kh-00/adr/v1-kh00/` conserva versiones históricas relevantes para migración y reconciliación.
- `docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md` centraliza decisiones de producto y gates de entrada.
- `docs/kh-00/CONTRATOS-API-VIGENTES.md` define contratos estables entre servicios complementarios a las ADRs.

```mermaid
graph TB
docs["docs/kh-00"]
adr["docs/kh-00/adr"]
v1["docs/kh-00/adr/v1-kh00"]
decision["DECISIONES-Y-AUTORIZACIONES-KH01.md"]
contrato["CONTRATOS-API-VIGENTES.md"]
src["src/lib y src/pages/api"]
strapi["strapi/src/api"]
docs --> adr
docs --> decision
docs --> contrato
adr --> v1
adr --> src
adr --> strapi
```

**Fuentes del diagrama**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)

**Fuentes de sección**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)

## Componentes Principales

Las ADRs se apoyan en componentes de dominio, seguridad y almacenamiento:

| Componente | Propósito normativo | Archivo fuente vinculado |
|---|---|---|
| Modelo de conocimiento | Define tipos, modalidades, madurez, estados editoriales, alcances de versión y relaciones semánticas | [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs) |
| Content type `recurso-conocimiento` | Persiste identidad canónica, licencia, procedencia y relaciones en Strapi | [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json) |
| Firma HMAC | Autentica integraciones multi-app con ventana temporal | [hmac.mjs](file://src/lib/hmac.mjs) |
| Almacenamiento privado | Resuelve rutas seguras, calcula SHA-256 y escribe activos/evidencias fuera de `/uploads` | [private-storage.mjs](file://src/lib/private-storage.mjs) |
| Descarga protegida | Aplica sesión, concesión, versión y verificación de integridad antes de servir archivo | [download.ts](file://src/pages/api/assets/[assetKey]/download.ts) |

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

## Vista General de la Arquitectura

Las ADRs describen una evolución desde un modelo forzado por Strapi hacia seis colecciones aditivas sobre `programa -> modulo -> leccion`, más once colecciones conservadas. La implementación real combina:

- Un núcleo de dominio en `src/lib/kh-domain-core.mjs`.
- Esquemas Strapi en `strapi/src/api/*/content-types/*/schema.json`.
- Endpoints BFF en `src/pages/api/*`.
- Firmas HMAC para integración entre aplicaciones.
- Almacenamiento privado en `strapi/private-files/` accesible solo mediante ACL.

```mermaid
graph TB
subgraph "BFF Astro"
download["Descarga de activos<br/>assets/[assetKey]/download.ts"]
domain["Dominio<br/>kh-domain-core.mjs"]
hmac["Firma HMAC<br/>hmac.mjs"]
storage["Almacenamiento privado<br/>private-storage.mjs"]
end
subgraph "Strapi 5"
recurso["recurso-conocimiento<br/>schema.json"]
private["strapi/private-files"]
end
download --> domain
download --> storage
download --> recurso
domain --> hmac
storage --> private
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)

## Análisis Detallado por Componente

### ADR-001: Modelo de Conocimiento, Taxonomía y Relaciones

`ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md` establece la base de las seis colecciones aditivas sobre Strapi existente:

| Entidad conceptual | Content type Strapi | Propósito |
|---|---|---|
| `KnowledgeResource` | `recurso-conocimiento` | Identidad canónica, tipo, modalidad, licencia, madurez, procedencia y publicación |
| `ResourceVersion` | `version-recurso` | Versionado semántico, `changelog`, estado y marca `es_vigente` |
| `KnowledgeAsset` | `activo-conocimiento` | Activo entregable individual con `asset_key`, formato, visibilidad, driver, ruta privada, `sha256` y tamaño |
| `CommercialOffer` | `oferta-comercial` | Condiciones comerciales, precio COP, disponibilidad comercial y alcance de versión |
| `AccessGrant` | `concesion-acceso` | Derecho efectivo independiente del usuario sobre un recurso |
| `ResourceRelation` | `relacion-recurso` | Relación semántica tipada entre recursos |

Además, once colecciones existentes se conservan sin destrucción: `programa`, `modulo`, `leccion`, `edicion-cohorte`, `estudiante`, `matricula`, `progreso-leccion`, `entrega-practica`, `certificado`, `marca-origen` y `evento-inbox`. La relación entre `recurso-conocimiento` y `programa` es opcional; un recurso descargable no requiere módulos, lecciones ni matrículas ficticias.

La elegibilidad comercial se implementa como servicio de dominio calculado en backend, evaluando recurso publicado, versión vigente apta, oferta activa completa, licencia definida, política de actualizaciones definida, entregables obligatorios disponibles, coherencia comercial y ausencia de bloqueos.

```mermaid
classDiagram
class KnowledgeResource {
+string titulo
+string slug
+enumeration tipo_recurso
+enumeration modalidad_entrega
+enumeration licencia_tipo
+enumeration madurez_tecnica
+enumeration estado_editorial
+json procedencia_json
}
class ResourceVersion {
+string version_semver
+boolean es_vigente
+string changelog
+string estado
}
class KnowledgeAsset {
+string asset_key
+string formato
+string visibilidad
+string storage_driver
+string ruta_privada
+string sha256
+number sizeBytes
}
class CommercialOffer {
+string codigo
+number precioCOP
+string disponibilidad_comercial
+string version_scope
}
class AccessGrant {
+string subject_key
+string origen_activacion
+string version_inicial
+string version_scope
+datetime expira_at
}
class ResourceRelation {
+string origen
+string destino
+string tipo_relacion
+number orden
}
KnowledgeResource "1" --> "*" ResourceVersion : "tiene versiones"
KnowledgeResource "1" --> "*" CommercialOffer : "puede tener ofertas"
ResourceVersion "1" --> "*" KnowledgeAsset : "contiene activos"
KnowledgeResource "1" --> "*" ResourceRelation : "relaciones salientes"
ResourceRelation "1" --> "*" ResourceRelation : "relaciones entrantes"
```

**Fuentes del diagrama**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:13-45](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L13-L45)
- [schema.json:38-231](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L38-L231)

**Fuentes de sección**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)

### ADR-002: Identidad Estable, Concesiones Múltiples, Versiones e Idempotencia Dual

`ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md` resuelve ambigüedad entre `AccessGrant` y `matricula`, adoptando cardinalidad estricta `N:1` opcional desde `AccessGrant` hacia `matricula`. La identidad delegada usa `subject_key` inmutable más llaves externas: `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email` normalizado.

Las políticas de acceso por versión incluyen:

- `fixed_version`: acceso exclusivamente a la versión adquirida.
- `minor_updates`: acceso a la versión adquirida y posteriores de la misma versión mayor mediante comparación semver.
- `all_versions`: acceso a todas las versiones publicadas mientras la concesión esté vigente.
- `time_boxed`: acceso durante ventana temporal explícita con `expira_at` y `version_scope_base`.

La idempotencia dual se garantiza con unicidad en PostgreSQL: `eventos_inbox.event_id` para idempotencia de transporte y `concesiones_acceso.origin_dedup_key` derivado de `origin_activacion`, `referencia_externa`, `codigo_oferta`, `subject_key` y `recurso_id`.

```mermaid
flowchart TD
Start(["Inicio de evaluación"]) --> CheckGrant{"¿Concesión activa?"}
CheckGrant --> |No| DenyInactive["Denegar: grant_inactive"]
CheckGrant --> |Sí| CheckDraft{"¿Versión borrador?"}
CheckDraft --> |Sí| DenyDraft["Denegar: version_draft"]
CheckDraft --> |No| CheckExpiry{"¿Expira_at dentro de ventana?"}
CheckExpiry --> |No| DenyExpired["Denegar: grant_expired"]
CheckExpiry --> |Sí| CheckScope{"¿Scope time_boxed sin expira_at?"}
CheckScope --> |Sí| DenyMissingExpiry["Denegar: time_boxed_missing_expiry"]
CheckScope --> |No| CheckType{"¿Tipo de scope?"}
CheckType --> |all_versions| AllowAll["Permitir: all_versions"]
CheckType --> |fixed_version| CompareFixed["Comparar versión exacta"]
CheckType --> |minor_updates| CompareMinor["Comparar misma versión mayor y >= inicial"]
CompareFixed --> FixedResult{"¿Coincide exactamente?"}
FixedResult --> |Sí| AllowFixed["Permitir: fixed_version_match"]
FixedResult --> |No| DenyFixed["Denegar: fixed_version_mismatch"]
CompareMinor --> MinorResult{"¿Misma major y >= inicial?"}
MinorResult --> |Sí| AllowMinor["Permitir: minor_updates_match"]
MinorResult --> |No| DenyMinor["Denegar: minor_updates_out_of_scope"]
```

**Fuentes del diagrama**
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:36-48](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L36-L48)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:1-60](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L1-L60)

### ADR-003: Almacenamiento Privado de Activos y Evidencias Estudiantiles

`ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md` establece que `strapi/private-files/` no tiene URLs públicas directas. Solo los endpoints del BFF con ACL exponen ese contenido:

- `src/lib/downloads-acl.mjs` controla descarga de activos.
- `src/lib/evidencias-acl.mjs` controla acceso a evidencias estudiantiles.

La matriz de rutas perimetrales prohíbe exposición HTTP directa a `/app/private-files`, restringe `/admin`, `/users-permissions`, `/content-type-builder` y `/uploads`, y exige autorización por sesión y concesión válida para `/api/assets/[assetKey]/download` y titularidad o permiso explícito de revisión para `/api/evidencias/[entregaId]/archivo`.

```mermaid
sequenceDiagram
participant Browser as "Navegador"
participant BFF as "BFF Astro"
participant Grant as "Evaluación de Concesión"
participant Storage as "Private Storage"
participant Strapi as "Strapi API"
Browser->>BFF : GET /api/assets/[assetKey]/download
BFF->>BFF : Validar assetKey
BFF->>Strapi : Buscar activo-conocimiento
Strapi-->>BFF : Activo con version y recurso
BFF->>Grant : evaluateAssetDownloadAccess()
Grant-->>BFF : allowed = true/false
alt Acceso permitido
BFF->>Storage : readPrivateFileSafe()
Storage-->>BFF : Buffer + SHA-256
BFF->>BFF : Verificar integridad
BFF-->>Browser : Archivo con headers privados
else Acceso denegado
BFF-->>Browser : 401/403/404 JSON
end
```

**Fuentes del diagrama**
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:16-45](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L16-L45)
- [download.ts:21-134](file://src/pages/api/assets/[assetKey]/download.ts#L21-L134)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:1-51](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L1-L51)

### ADR-004: URLs Canónicas, Compatibilidad y Rollback Sin Pérdida

`ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md` preserva `/p/<slug>` como URL canónica de ficha para todo `KnowledgeResource`, mantiene alias `/r/<slug>` con `301`, y conserva contratos legacy durante la transición.

La estrategia de migración diferencia dos escenarios:

- **Antes de generar adquisiciones reales:** ensayos completos de rollback usando backups `pg_dump -Fc`, restauraciones, migraciones por lote, comparación de inventarios, validación de integridad y scripts idempotentes con `--dry-run`.
- **Después de generar adquisiciones reales:** prohibido usar restauraciones destructivas de base de datos anteriores al corte como procedimiento ordinario de rollback. Procedimiento obligatorio en siete pasos: suspender operaciones comerciales afectadas, revertir versión de código, conservar registros transaccionales y `AccessGrant` válidos, mantener compatibles las seis tablas aditivas nuevas, reconciliar eventos pendientes, recuperar servicio en producción y validar derechos y operaciones posteriores al corte.

**Fuentes de sección**
- [ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md:1-47](file://docs/kh-00/adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md#L1-L47)

### ADR-005: Staging Aislado, Pruebas, Publicación Mínima y Piloto Ampliado

`ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md` exige aislamiento integral de `staging` en trece componentes: runtime Node.js 26 Active LTS, PostgreSQL independiente, Strapi independiente, Astro independiente, Redis aislado, sesiones independientes, volúmenes privados y públicos independientes, credenciales Wompi sandbox, SMTP capturado, flujos n8n aislados, secretos SSO independientes, Cloudflare/Nginx restringido, logs sin secretos y datos sintéticos o anonimizados.

La suite original de 23 casos constituye únicamente el mínimo de regresión; todo gate de épica exige aprobar los 23 casos base más todas las pruebas nuevas correspondientes a dicha épica.

**Fuentes de sección**
- [ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md:1-54](file://docs/kh-00/adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md#L1-L54)

### ADR-006: Laboratorio, Proyectos Personales, Portafolio Revocable, xAPI-ready e Integración Multi-App

`ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md` introduce tres colecciones aditivas para `KH-08`:

| Content Type Strapi | Tabla PostgreSQL | Propósito e invariantes |
|---|---|---|
| `proyecto-usuario` | `proyectos_usuario` | Proyecto personal aplicado ligado a `subject_key` y `estudiante`; referencia opcional a `recurso-conocimiento` y `matricula`; ciclo configurable de seguimiento |
| `hito-proyecto` | `hitos_proyecto` | Hitos privados dentro de un `proyecto-usuario` con `codigo`, `titulo`, `orden`, `estado`, `dia_objetivo`, `app_origen`, `external_ref`, `evidencia_entrega` |
| `evento-aprendizaje` | `eventos_aprendizaje` | Bitácora interna append-only compatible con Actor–Verbo–Objeto–Resultado–Contexto (xAPI-ready) |

La regla de titularidad estricta por `subject_key` impide que ningún endpoint de proyectos, consentimiento o eventos xAPI exponga o permita mutar registros de otro `subject_key`. La privacidad por defecto es `privada_titular` y la revocación es inmediata en portafolio.

**Fuentes de sección**
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:1-72](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L1-L72)

### ADR-007: Red de Aliados Multi-Marca, Licencias Institucionales, Comunidad Curada, Open Badges 3.0 e IA Segura

`ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md` define la visión V3 — Apropiación y colaboración. Las decisiones clave incluyen:

- Identidad multi-marca por aliado con `marca-origen` extendida y colección `perfil-productor`.
- Gobernanza con confianza progresiva reutilizando nueve roles editoriales por marca.
- Entrada unificada vía `app_reservas` + SSO HMAC hacia Studio.
- Comercio y liquidaciones digitales + presenciales con `oferta-comercial.reservas_aliado_id` y `comision_override_pct`.
- Licencias `institucional` con modelo híbrido y Coordinador opcional.
- Comunidad curada sin SaaS externos.
- Open Badges 3.0 (JSON-LD) complementario sin desplegar LRS externo todavía.
- RAG pedagógico en `qdrant` con pre-filtro obligatorio server-side por `AccessGrant` y `subject_key`.

**Fuentes de sección**
- [ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md:1-124](file://docs/kh-00/adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md#L1-L124)

### ADR Histórica: Reconciliación del Modelo de Conocimiento sobre Strapi v5

`ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md` dentro de `v1-kh00` es un documento histórico de auditoría que describe la decisión original de introducir cinco colecciones aditivas en Strapi v5 y conservar intactas las colecciones existentes. Esta decisión histórica es relevante para migración y reconciliación porque establece la línea base sobre la cual `ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md` amplía a seis colecciones aditivas y once conservadas.

**Fuentes de sección**
- [ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md:1-16](file://docs/kh-00/adr/v1-kh00/ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md#L1-L16)

### DECISIONES-Y-AUTORIZACIONES-KH01.md como Autoridad Normativa

`DECISIONES-Y-AUTORIZACIONES-KH01.md` registra decisiones `D-01` a `D-07` y autorizaciones `A-01` a `A-06`, estableciendo gates escalonados:

| Gate | Requisito principal |
|---|---|
| Entrada `KH-01` | Habilita trabajo exclusivamente en `staging` tras `D-07`, `A-01` a `A-04`, `A-06`, `ADR-003` y `ADR-005` |
| Entrada `KH-02` | Modelo y backfill en `staging` tras `GATE-KH-01`, `D-01`, `D-02`, `D-05` y `ADR-001` a `ADR-005` |
| Entrada `KH-03` | Comercio, outbox P0, `AccessGrant` y descarga segura tras modelo reconciliado y `ADR-002` |
| Entrada `KH-04` | Catálogo, biblioteca y piloto vertical tras `KH-03` validado y publicación mínima operativa |
| Certificación `D-06` y Entrada `KH-05` | Conciliación verificada en Gate V2 antes de habilitar comercialmente programas certificables |

La sección 3 establece que ninguna autorización otorgada para `staging` constituye autorización de despliegue en producción; cada pase a producción exige evidencias de pruebas, informe detallado de cambios, riesgos residuales, plan de reversión sin pérdida y firma explícita de liberación por dirección.

**Fuentes de sección**
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)

## Instrucciones para Registrar una Nueva ADR

Para registrar una nueva ADR en `docs/kh-00/adr/`, sigue esta estructura:

1. **Título**: Usa formato `ADR-NNN-descripcion-corta.md`, incrementando el número secuencial.
2. **Metadatos iniciales**: Incluye `Estado`, `Fecha`, `Reemplaza/Amplía` (si aplica), `Épicas cubiertas` y `Referencias`.
3. **Contexto**: Describe el problema detectado, la situación actual y por qué se necesita la decisión.
4. **Opciones consideradas**: Lista alternativas viables con ventajas y desventajas.
5. **Decisión propuesta**: Enumera opciones concretas, content types Strapi, invariantes, reglas de dominio y consecuencias técnicas.
6. **Consecuencias**: Explica impacto en migración, seguridad, rendimiento, contratos y promoción.
7. **Estado**: Marca como `Propuesto`, `Aprobado`, `Aprobado (alcance exclusivo: staging)` o equivalente según aprobación.
8. **Revisión**: Vincula con gates KH-NN, decisiones D-NN, autorizaciones A-NN y archivos fuente reales.

Ejemplo de enlace a implementación real:

- Modelo de dominio: `src/lib/kh-domain-core.mjs`
- Content type Strapi: `strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json`
- Almacenamiento privado: `src/lib/private-storage.mjs`
- Firma HMAC: `src/lib/hmac.mjs`
- Endpoint de descarga: `src/pages/api/assets/[assetKey]/download.ts`

**Fuentes de sección**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:1-72](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L1-L72)
- [ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md:1-124](file://docs/kh-00/adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md#L1-L124)

## Cómo CONTRATO-S-API-VIGENTES.md Complementa las ADRs

`CONTRATOS-API-VIGENTES.md` define contratos estables entre servicios, complementando las ADRs al especificar interfaces consumidas por `app_iwage`, `app_reservas` y otros servicios del ecosistema. Mientras las ADRs documentan decisiones de diseño y restricciones de dominio, el contrato de API define formatos de solicitud, respuesta, códigos de error, autenticación y compatibilidad legada.

En particular:

- `ADR-004` preserva contratos legacy de lectura/integración durante la transición.
- `ADR-002` exige contratos transaccionales vigentes y especificación de elegibilidad comercial como referencia normativa de staging.
- `ADR-006` y `ADR-007` referencian `CONTRATOS-API-VIGENTES.md` como dependencia normativa para integración multi-app, SSO HMAC y liquidaciones.

**Fuentes de sección**
- [ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md:7-17](file://docs/kh-00/adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md#L7-L17)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:41-48](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L41-L48)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:1-7](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L1-L7)
- [ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md:1-7](file://docs/kh-00/adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md#L1-L7)

## Análisis de Dependencias

Las ADRs dependen de capas técnicas concretas:

```mermaid
graph LR
adr001["ADR-001"] --> domain["kh-domain-core.mjs"]
adr001 --> schema["schema.json"]
adr002["ADR-002"] --> domain
adr002 --> hmac["hmac.mjs"]
adr003["ADR-003"] --> storage["private-storage.mjs"]
adr003 --> download["download.ts"]
adr006["ADR-006"] --> domain
adr007["ADR-007"] --> hmac
adr007 --> domain
decision["DECISIONES-KH01"] --> adr001
decision --> adr002
decision --> adr003
decision --> adr004
decision --> adr005
```

**Fuentes del diagrama**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:1-60](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L1-L60)
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:1-51](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L1-L51)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:1-72](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L1-L72)
- [ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md:1-124](file://docs/kh-00/adr/ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md#L1-L124)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

## Consideraciones de Rendimiento

Las ADRs imponen restricciones que afectan rendimiento:

- La evaluación de versionado semver en `evaluateVersionAccess` compara versiones mayores, menores y parches antes de permitir acceso.
- La validación de grafos de relaciones en `validateRelationGraph` realiza búsqueda BFS para detectar ciclos en relaciones direccionales jerárquicas/prerrequisito.
- La elegibilidad comercial en `evaluateReleaseReadiness` evalúa múltiples bloqueadores antes de activar oferta.
- El almacenamiento privado calcula SHA-256 tanto al escribir como al descargar, añadiendo overhead de hash pero garantizando integridad.
- El aislamiento de staging exige trece componentes independientes, lo que incrementa consumo de recursos pero elimina riesgo de contaminación.

Estas decisiones priorizan seguridad, trazabilidad y estabilidad sobre velocidad pura, especialmente en flujos comerciales y descarga de activos.

[Esta sección proporciona orientación general sin analizar archivos específicos]

## Guía de Solución de Problemas

Problemas comunes relacionados con las ADRs:

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| Descarga devuelve `401` | Falta sesión portal o operador | Verificar cookie `formacion_session` o `formacion_op_session` |
| Descarga devuelve `403` | Concesión inválida, expirada o revocada | Revisar `AccessGrant.estado`, `expira_at` y `version_scope` |
| Descarga devuelve `404` | Activo no encontrado o archivo privado ausente | Verificar `activo-conocimiento.ruta_privada` y existencia en `strapi/private-files` |
| Error `integrity_mismatch` | SHA-256 del archivo no coincide con registro | Regenerar activo o corregir `activo.sha256` |
| Evento tardío reactiva concesión revocada | Violación de regla anti-regresión por desorden | Implementar máquina de estados que impida reactivación posterior a `refunded`/`cancelled` |
| Ruta privada rechazada | Intento de path traversal o symlink | Usar `resolvePrivateFilePath` y `readPrivateFileSafe` |
| Firma HMAC rechazada | Timestamp fuera de ventana ±300s o signature mismatch | Verificar `timestamp`, `method`, `pathAndQuery` y `rawBody` canonical |

**Fuentes de sección**
- [download.ts:21-134](file://src/pages/api/assets/[assetKey]/download.ts#L21-L134)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

## Conclusión

Las ADRs de `docs/kh-00/adr/` constituyen la memoria técnica y normativa del proyecto. Desde `ADR-001` hasta `ADR-007`, documentan la evolución desde un modelo forzado por Strapi hacia un sistema de seis colecciones aditivas, once conservadas, identidad estable, concesiones múltiples, versionado semver, idempotencia dual, almacenamiento privado seguro, URLs canónicas, rollback sin pérdida, staging aislado, laboratorio de proyectos, ecosistema V3, aliados, comunidad, Open Badges e IA segura.

`DECISIONES-Y-AUTORIZACIONES-KH01.md` actúa como autoridad normativa que valida cambios antes de promoción, mientras que `CONTRATOS-API-VIGENTES.md` complementa las ADRs definiendo contratos estables entre servicios. Cada ADR debe vincularse con archivos fuente reales como `src/lib/kh-domain-core.mjs`, `src/lib/hmac.mjs`, `src/lib/private-storage.mjs`, `strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json` y `src/pages/api/assets/[assetKey]/download.ts` para garantizar que la decisión registrada tenga implementación verificable.

[Esta sección resume sin analizar archivos específicos]

## Apéndices

### Resumen de Archivos Fuente Vinculados

| Archivo | Responsabilidad | Vinculado a ADR |
|---|---|---|
| `src/lib/kh-domain-core.mjs` | Dominio: tipos, modalidades, versionado, relaciones, elegibilidad | ADR-001, ADR-002 |
| `strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json` | Content type Strapi canónico | ADR-001 |
| `src/lib/hmac.mjs` | Firma HMAC y SSO payload | ADR-002, ADR-006, ADR-007 |
| `src/lib/private-storage.mjs` | Escritura y lectura segura de archivos privados | ADR-003 |
| `src/pages/api/assets/[assetKey]/download.ts` | Descarga protegida con ACL e integridad | ADR-003 |
| `docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md` | Autoridad normativa de gates y promociones | Todas |

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [schema.json:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)