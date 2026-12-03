# Procedimientos operativos, backfill y recuperación ante fallos

<cite>
**Archivos referenciados en este documento**
- [scripts/seed-kh-backfill.mjs](file://scripts/seed-kh-backfill.mjs)
- [scripts/reconcile-kh05.mjs](file://scripts/reconcile-kh05.mjs)
- [scripts/verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs)
- [scripts/verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs)
- [src/lib/kh-backfill-core.mjs](file://src/lib/kh-backfill-core.mjs)
- [src/lib/kh05-reconciliation-core.mjs](file://src/lib/kh05-reconciliation-core.mjs)
- [src/pages/api/internal/cache-invalidate.ts](file://src/pages/api/internal/cache-invalidate.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/pages/api/operacion/qdrant/indexar.ts](file://src/pages/api/operacion/qdrant/indexar.ts)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [src/lib/kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [src/pages/api/operacion/certificados/emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
</cite>

## Tabla de contenidos

1. [Propósito del runbook](#propósito-del-runbook)
2. [Alcance y entornos](#alcance-y-entornos)
3. [Scripts de mantenimiento y gate KH-01 a KH-09](#scripts-de-mantenimiento-y-gate-kh-01-a-kh-09)
4. [Procedimiento de backfill con seed-kh-backfill.mjs](#procedimiento-de-backfill-con-seed-kh-backfillmjs)
5. [Procedimiento de reconciliación KH-05](#procedimiento-de-reconciliación-kh-05)
6. [Verificadores verify-khNN-staging.mjs como herramienta de gate](#verificadores-verify-khnn-stagingmjs-como-herramienta-de-gate)
7. [Limpieza de caché Redis](#limpieza-de-caché-redis)
8. [Reindexación Qdrant](#reindexación-qdrant)
9. [Sincronización con reservas y emisión masiva de certificados](#sincronización-con-reservas-y-emisión-masiva-de-certificados)
10. [Recuperación ante fallos](#recuperación-ante-fallos)
11. [Alertas, severidad y playbooks por incidente](#alertas-severidad-y-playbooks-por-incidente)
12. [Registro de auditoría operativa](#registro-de-auditoría-operativa)
13. [Matriz rápida de decisiones](#matriz-rápida-de-decisiones)

## Propósito del runbook

Este runbook describe cómo ejecutar operaciones de mantenimiento, reconciliación y recuperación sobre el sistema formado por:

- Un BFF Astro 7 en servidor SSR que sirve `formacion.iwage.co`.
- Un Strapi 5 sobre PostgreSQL.
- Redis para sesiones y caché.
- Almacenamiento privado bajo `strapi/private-files/` o el directorio indicado por `PRIVATE_FILES_DIR`.
- Qdrant para búsqueda vectorial del conocimiento.
- Reservas como sistema externo sincronizado mediante token de sincronización.

El objetivo es permitir que un operador técnico ejecute los scripts de forma segura, entienda sus efectos secundarios, verifique la integridad antes de promover cambios y aplique recuperaciones sin perder concesiones ni evidencias privadas.

Los verificadores `scripts/verify-khNN-staging.mjs` son herramientas de salida por incremento KH-01 a KH-09 contra staging. No son tests unitarios ejecutados por `npm test`. Su propósito es registrar evidencia de gate, no validar unidades aisladas del código.

## Alcance y entornos

| Elemento | Entorno | Comportamiento operativo |
|---|---|---|
| Aplicación BFF | Staging por defecto si no se sobrescribe `STAGING_APP_URL` | Los scripts leen `/tmp/formacion-staging.env` por defecto. |
| Strapi | Staging por defecto si no se sobrescribe `STARGI_STRAPI_URL` | Los scripts usan `STRAPI_TOKEN` o `STAGING_STRAPI_TOKEN`. |
| Sesión de operador | Redis | La cookie `formacion_staging_op_session` depende de Redis. |
| Sesión de estudiante | Redis | La cookie `formacion_staging_session` depende de Redis. |
| Activos privados | `strapi/private-files/` o `PRIVATE_FILES_DIR` | No hay URL pública directa; solo endpoints BFF con ACL. |
| Caché público | Redis con prefijo `frm:` | Se limpia con `cache-invalidate.ts`. |
| Índice vectorial | Qdrant | Se reconstruye con `operacion/qdrant/indexar.ts`. |
| Reservas | API externa configurada por `RESERVAS_API_URL` | Sincronización opcional según `RESERVAS_SYNC_TOKEN`. |

No confundir el entorno de ejecución de un script local con el entorno de producción. Los scripts modifican Strapi directamente cuando no usan `--dry-run`, por lo que deben ejecutarse primero contra staging y documentarse con su reporte JSON.

## Scripts de mantenimiento y gate KH-01 a KH-09

| Script | Rol principal | Modifica datos | Uso recomendado |
|---|---|---|---|
| `scripts/seed-kh-backfill.mjs` | Rellena recursos, versiones, ofertas y relaciones faltantes tras migraciones KH-02. | Sí, salvo `--dry-run`. | Después de una migración incompleta o antes de abrir comercialmente un recurso heredado. |
| `scripts/reconcile-kh05.mjs` | Reconcilia programas, metadatos de recursos y relaciones canónicas IwaGranja. | Sí, salvo `--dry-run`. | Antes de emitir certificados basados en horas certificadas y reglas D-06. |
| `scripts/verify-kh01-staging.mjs` | Verifica almacenamiento privado, ACL, evidencias, perímetro Nginx y flujo E2E básico. | Crea entidades sintéticas en staging. | Gate de salida KH-01 contra staging. |
| `scripts/verify-kh09-staging.mjs` | Verifica aliados, licencias institucionales, comunidad curada, OB3, Qdrant y capturas UI. | Crea entidades sintéticas en staging. | Gate de salida KH-09 contra staging. |
| `scripts/verify-kh02-staging.mjs` a `scripts/verify-kh08-staging.mjs` | Verificadores intermedios por incremento. | Depende del incremento. | Cada gate debe pasar antes de promocionar al siguiente. |

Los scripts de verificación pueden crear marcas, programas, módulos, lecciones, matrículas, licencias, contribuciones y otros datos temporales en staging. El operador debe asumir que estos datos son sintéticos y deben limpiarse manualmente si el entorno no se recrea entre ejecuciones.

```mermaid
flowchart TD
Inicio["Operador inicia mantenimiento"] --> DecisionMigracion{"¿Hay datos faltantes tras migración?"}
DecisionMigracion --> |Sí| Backfill["Ejecutar seed-kh-backfill.mjs con --dry-run primero"]
DecisionMigracion --> |No| DecisionHoras{"¿Las horas certificadas y reglas D-06 están coherentes?"}
DecisionHoras --> |No| Reconciliar["Ejecutar reconcile-kh05.mjs con --dry-run primero"]
DecisionHoras --> |Sí| VerificarGate["Ejecutar verify-khNN-staging.mjs correspondiente"]
Backfill --> ReporteBackfill["Revisar reporte JSON y rollback_procedure"]
Reconciliar --> ReporteReconciliar["Revisar id_mapping_table y validation_result"]
ReporteBackfill --> VerificarGate
ReporteReconciliar --> VerificarGate
VerificarGate --> Promocionar["Promover cambio tras aprobación del gate"]
```

**Diagram sources**
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [scripts/reconcile-kh05.mjs:1-184](file://scripts/reconcile-kh05.mjs#L1-L184)
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

**Section sources**
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [scripts/reconcile-kh05.mjs:1-184](file://scripts/reconcile-kh05.mjs#L1-L184)
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Procedimiento de backfill con seed-kh-backfill.mjs

### Cuándo ejecutarlo

Ejecute `scripts/seed-kh-backfill.mjs` cuando:

- Una migración dejó recursos, versiones, ofertas comerciales o relaciones explícitas faltantes.
- Un programa heredado necesita un recurso `recursos-conocimiento`, una versión inicial `1.0.0` y una oferta comercial pausada.
- Las ediciones de cohorte necesitan asociarse a un recurso o sanearse con `--sanitize-editions`.
- Se requiere trazabilidad mediante `batch_id` y `script_version`.

### Parámetros esperados

| Parámetro | Valor por defecto | Efecto |
|---|---|---|
| `--dry-run` | `false` | Calcula el plan y cuenta cambios sin modificar Strapi. |
| `--batch-id` | Generado con prefijo `kh02_` | Agrupa creación, actualización y eliminación en una operación rastreable. |
| `--rollback-batch` | vacío | Elimina recursos, versiones, ofertas y relaciones marcadas con ese `batch_id`. |
| `--report` | vacío | Escribe el reporte JSON en la ruta indicada. |
| `--env-file` | `/tmp/formacion-staging.env` | Archivo de variables de entorno de staging. |
| `--sanitize-editions` | `false` | Asocia ediciones a recursos y aplica saneamientos recomendados. |

El script obtiene `STRAPI_BASE` de `STRAPI_URL` y `STRAPI_TOKEN` de variable de entorno o del archivo de entorno de staging. Si falta el token, el proceso termina con error.

### Flujo interno del backfill

```mermaid
flowchart TD
LeerEnv["Leer STRAPI_URL y STRAPI_TOKEN"] --> ValidarToken{"¿Existe STRAPI_TOKEN?"}
ValidarToken --> |No| Fallar["Terminar con error"]
ValidarToken --> |Sí| CargarPlan["Cargar programas y ediciones publicadas desde Strapi"]
CargarPlan --> ConstruirPlan["Construir plan con kh-backfill-core"]
ConstruirPlan --> RecursoExistente{"¿Recurso por slug ya existe?"}
RecursoExistente --> |No| CrearRecurso["Crear recurso publicado con metadatos legacy"]
RecursoExistente --> |Si| UsarRecurso["Usar recurso existente"]
CrearRecurso --> VersionV1["Crear versión 1.0.0 si no existe"]
UsarRecurso --> VersionV1
VersionV1 --> OfertaPausada["Crear oferta comercial pausada si no existe"]
OfertaPausada --> Relaciones["Crear relaciones explícitas si no existen"]
Relaciones --> Ediciones["Asociar y sanear ediciones si corresponde"]
Ediciones --> Reporte["Generar reporte JSON con batch_id y tabla de mapeo"]
```

**Diagram sources**
- [scripts/seed-kh-backfill.mjs:146-367](file://scripts/seed-kh-backfill.mjs#L146-L367)
- [src/lib/kh-backfill-core.mjs:120-174](file://src/lib/kh-backfill-core.mjs#L120-L174)

### Efectos secundarios sobre Strapi

- Puede crear `recursos-conocimiento` en estado `published`.
- Puede crear `versiones-recurso` con semver `1.0.0`.
- Puede crear `ofertas-comerciales` con `disponibilidad_comercial = 'pausada'`.
- Puede crear `relaciones-recurso` con notas que incluyen `[batch:<batch_id>]`.
- Puede actualizar `ediciones-cohortes` cuando se usa `--sanitize-editions`.

La regla 4.6 impide activar disponibilidad comercial automáticamente durante la migración de metadatos.

### Cómo revertir o reintentar

El script expone `--rollback-batch <batch_id>` para eliminar las entidades creadas por ese lote. El reporte incluye `rollback_procedure` con el comando exacto.

Para reintentar:

1. Ejecutar nuevamente con `--dry-run` y comparar el reporte anterior.
2. Si el reporte indica `PASS_43_OF_43_TRACED`, el mapeo está completo.
3. Si hay excepciones, revisar `exceptions` antes de aplicar cambios reales.
4. Si ya se aplicó parcialmente, usar `--rollback-batch` con el mismo `batch_id` y volver a ejecutar.

### Límites y precauciones

- El script hace paginación por lotes de 100 o 200 elementos según el endpoint.
- Las relaciones se crean solo si no existe la combinación origen-destino-tipo.
- Las ediciones con problemas no verificados se registran como excepciones.
- Nunca borre un `batch_id` sin verificar primero el reporte JSON.

**Section sources**
- [scripts/seed-kh-backfill.mjs:7-54](file://scripts/seed-kh-backfill.mjs#L7-L54)
- [scripts/seed-kh-backfill.mjs:96-144](file://scripts/seed-kh-backfill.mjs#L96-L144)
- [scripts/seed-kh-backfill.mjs:146-367](file://scripts/seed-kh-backfill.mjs#L146-L367)
- [src/lib/kh-backfill-core.mjs:9-118](file://src/lib/kh-backfill-core.mjs#L9-L118)
- [src/lib/kh-backfill-core.mjs:120-174](file://src/lib/kh-backfill-core.mjs#L120-L174)

## Procedimiento de reconciliación KH-05

### Cuándo ejecutarlo

Ejecute `scripts/reconcile-kh05.mjs` cuando:

- Las horas certificadas, la modalidad y las reglas de certificado no coinciden con la duración real de lecciones.
- Las rutas cortas IwaGranja necesitan consolidarse como cápsulas dentro de `escuela-operacion-iwagranja`.
- Falten relaciones canónicas `part_of` entre rutas y el recurso principal.
- Se necesite corregir `certificable`, `horas_certificadas`, `minutos_practica_campo` y `reglas_certificado_json`.

### Parámetros esperados

| Parámetro | Valor por defecto | Efecto |
|---|---|---|
| `--dry-run` | `false` | Calcula actualizaciones sin escribir Strapi. |
| `--batch-id` | Generado con prefijo `kh05_` | Identificador de lote en el reporte. |
| `--report` | vacío | Escribe reporte JSON con `id_mapping_table`. |
| `--env-file` | `/tmp/formacion-staging.env` | Archivo de configuración de staging. |

### Lógica de conciliación

El núcleo calcula tres escenarios principales:

1. Programas tipo `guia_kit` pasan a modo descargable no certificable.
2. Rutas IwaGranja consolidan minutos digitales sin horas certificadas adicionales.
3. Programas académicos o presenciales ajustan horas, práctica, rúbrica y reglas de certificación.

También genera relaciones canónicas preservando compatibilidad con rutas `/p/iwg-ruta-*` y SSO de aplicaciones externas.

```mermaid
flowchart TD
LeerProgramas["Leer programas, recursos y relaciones existentes"] --> EvaluarPrograma["Evaluar modalidad y slug"]
EvaluarPrograma --> GuiaKit{"¿Modalidad guia_kit?"}
GuiaKit --> |Sí| NoCertificable["Marcar no certificable y limpiar horas"]
GuiaKit --> |No| IwaRuta{"¿Ruta IwaGranja?"}
IwaRuta --> |Sí| Consolidar["Consolidar microlecciones sin horas certificadas"]
IwaRuta --> |No| Academico{"¿Programa académico o presencial?"}
Academico --> |Sí| AjustarHoras["Ajustar horas, práctica, rúbrica y reglas D-06"]
Academico --> |No| SinCambios["Sin cambios requeridos"]
NoCertificable --> Metadatos["Actualizar metadatos legacy y competencias"]
Consolidar --> Metadatos
AjustarHoras --> Metadatos
Metadatos --> Relaciones["Crear relaciones part_of faltantes"]
Relaciones --> Reporte["Generar reporte con resumen y validación"]
```

**Diagram sources**
- [scripts/reconcile-kh05.mjs:74-177](file://scripts/reconcile-kh05.mjs#L74-L177)
- [src/lib/kh05-reconciliation-core.mjs:71-205](file://src/lib/kh05-reconciliation-core.mjs#L71-L205)
- [src/lib/kh05-reconciliation-core.mjs:211-311](file://src/lib/kh05-reconciliation-core.mjs#L211-L311)

### Efectos secundarios sobre Strapi

- Actualiza campos de `programas`: `certificable`, `horas_certificadas`, `minutos_practica_campo`, `reglas_certificado_json`.
- Actualiza campos de `recursos-conocimiento`: `competencias_tags_json`, `metadatos_legacy_json`.
- Crea `relaciones-recurso` con tipo `part_of` cuando no existen.

### Cómo revertir o reintentar

El reporte incluye `rollback_procedure`. La estrategia declarada es restaurar un snapshot previo de PostgreSQL o revertir manualmente los campos afectados y las relaciones creadas.

Para reintentar:

1. Ejecutar con `--dry-run`.
2. Comparar `updated_count.programas_d06`, `updated_count.recursos_metadata` y `created_count.relaciones_canonicas`.
3. Si `validation_result` es `PASS_KH05_RECONCILED`, no hay excepciones pendientes.
4. Si hay excepciones, investigar `exceptions` antes de aplicar.

**Section sources**
- [scripts/reconcile-kh05.mjs:7-50](file://scripts/reconcile-kh05.mjs#L7-L50)
- [scripts/reconcile-kh05.mjs:74-177](file://scripts/reconcile-kh05.mjs#L74-L177)
- [src/lib/kh05-reconciliation-core.mjs:71-205](file://src/lib/kh05-reconciliation-core.mjs#L71-L205)
- [src/lib/kh05-reconciliation-core.mjs:211-311](file://src/lib/kh05-reconciliation-core.mjs#L211-L311)

## Verificadores verify-khNN-staging.mjs como herramienta de gate

### Naturaleza de los verificadores

Los archivos `scripts/verify-khNN-staging.mjs` son scripts Node.js que:

- Leen variables desde `STAGING_ENV_FILE`.
- Autentican operadores y estudiantes.
- Interactúan con el BFF, Strapi y servicios auxiliares de staging.
- Usan aserciones estrictas para fallar rápidamente ante desviaciones.
- Producen registros console y, en algunos casos, capturas UI.

No deben confundirse con los tests unitarios ejecutados por `npm test`. Estos verificadores validan comportamiento end-to-end contra un entorno compartido y pueden crear datos sintéticos.

### Verificador KH-01

KH-01 verifica:

- Healthcheck con `strapi=true` y `redis=true`.
- Captura SMTP aislada sin envío externo.
- Almacenamiento privado fuera de `public/uploads`.
- ACL de descarga por matrícula.
- Protección contra path traversal.
- Evidencias privadas con ACL granular por titular, rol y marca.
- Perímetro Nginx, navegación pública sin `/operacion` y acceso a `/admin`.

### Verificador KH-09

KH-09 verifica:

- Guardrails 401 anónimos en endpoints operativos.
- Aliados, productores, confianza progresiva y publicación autónoma verificada.
- Licencias institucionales con cupo, redención y asignación coordinadora.
- Comunidad curada, moderación, reconocimiento White Hat y revocación de consentimiento.
- Indexación restringida por marca en Qdrant.
- Asistente con modos permitidos y filtrado por grant.
- Open Badges 3.0 JSON-LD y página de verificación.
- Caída silenciosa de telemetría HA en modo read-only.
- Capturas reales con Playwright Chromium.

### Ejecución recomendada

```text
STAGING_ENV_FILE=/tmp/formacion-staging.env \
STAGING_APP_URL=http://127.0.0.1:4338 \
STAGING_STRAPI_URL=http://127.0.0.1:1351 \
node scripts/verify-kh01-staging.mjs
```

Para KH-09, además se requiere Chromium instalado y, opcionalmente, `KH09_SCREENSHOT_DIR` para las capturas.

### Interpretación de resultados

- Éxito: todas las aserciones pasan y el script termina con código cero.
- Fallo: la primera aserción que falla imprime el contexto y termina con código uno.
- Datos sintéticos: el entorno puede contener marcas, programas, lecciones, licencias y contribuciones temporales.

**Section sources**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Limpieza de caché Redis

### Endpoint interno

El endpoint `POST /api/internal/cache-invalidate` elimina claves públicas de Redis usando el patrón `public:*`. Requiere cabecera `Authorization: Bearer <FORMACION_CACHE_SECRET>`.

La comparación del token usa `timingSafeEqual`, por lo que no se debe exponer públicamente sin protección adicional.

### Comportamiento

| Entrada | Resultado |
|---|---|
| Token inválido o ausente | `401 Unauthorized`. |
| Token válido | `200 OK` con campo `cleared` indicando claves eliminadas. |
| Redis caído | El cliente devuelve `null` y la operación no escribe errores visibles en la respuesta. |

### Procedimiento operativo

1. Confirmar que `FORMACION_CACHE_SECRET` está configurado.
2. Llamar al endpoint con `Authorization: Bearer <token>`.
3. Registrar `cleared` en el log operativo.
4. Si `cleared` es cero, verificar conexión Redis y patrón de claves.
5. No usar este endpoint como mecanismo de autenticación general; es una operación interna de limpieza.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant BFF as "BFF Astro"
participant Cache as "Redis frm : "
Operador->>BFF : POST /api/internal/cache-invalidate
BFF->>BFF : Validar FORMACION_CACHE_SECRET
alt Token válido
BFF->>Cache : scan public : * y delete
Cache-->>BFF : claves borradas
BFF-->>Operador : { ok : true, cleared }
else Token inválido
BFF-->>Operador : 401 Unauthorized
end
```

**Diagram sources**
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)

**Section sources**
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Reindexación Qdrant

### Endpoint operativo

`POST /api/operacion/qdrant/indexar` indexa chunks de conocimiento en Qdrant. Requiere sesión de operador válida y alcance de marca.

### Filtros soportados

| Campo | Uso |
|---|---|
| `recursoDocumentId` | Indexa un recurso específico. |
| `recursoSlug` | Indexa un recurso por slug. |
| `allPublished` | Indexa todos los recursos publicados hasta el límite de paginación. |

### Seguridad

- El endpoint exige `requireOperator`.
- Si se especifica un recurso concreto, se aplica `assertOperatorBrandScope`.
- El filtro final aplica `operatorMatchesResourceBrand`, por lo que un aliado no puede indexar recursos de otra marca.
- Si no encuentra el recurso solicitado, responde `404`.
- Los errores internos devuelven `500` con mensaje de error.

### Procedimiento de reindexación

1. Autenticarse como operador con rol adecuado.
2. Determinar si se indexa un recurso único o todos los publicados.
3. Llamar al endpoint con `recursoSlug` o `recursoDocumentId`.
4. Revisar `indexedResources`, `totalUpserted` y `results`.
5. Si hay errores, reintentar por recurso en lugar de reiniciar todo el índice.
6. Limpiar caché público después de reindexar contenido sensible.

```mermaid
flowchart TD
Request["POST /api/operacion/qdrant/indexar"] --> Auth["Require operator session"]
Auth --> ParseBody["Parsear recursoDocumentId, recursoSlug o allPublished"]
ParseBody --> QueryStrapi["Consultar recursos-conocimiento con populate"]
QueryStrapi --> NotFound{"¿Recurso encontrado?"}
NotFound --> |No| Error404["Responder 404"]
NotFound --> |Si| BrandScope["Validar scope de marca del operador"]
BrandScope --> Forbidden{"¿Acceso permitido?"}
Forbidden --> |No| Error403["Responder 403"]
Forbidden --> |Si| Upsert["Upsert chunks en Qdrant"]
Upsert --> Response["Responder totalUpserted y results"]
```

**Diagram sources**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)

**Section sources**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)

## Sincronización con reservas y emisión masiva de certificados

### Sincronización con reservas

El módulo `src/lib/reservas-sync.ts` traduce recursos, ofertas y ediciones de Formación al modelo de Reservas.

Funciones clave:

- `ensureClienteEnReservas`: asegura un cliente externo con token de sincronización.
- `syncRecursoToReservas`: publica o actualiza un recurso según readiness.
- `syncProgramaToReservas`: carga bundle y sincroniza con oferta principal o edición.
- `syncAllFormacionToReservas`: recorre recursos publicados y sincroniza uno a uno.

La función `resolveReservasRecursoSlug` prioriza `reservas_recurso_slug` de edición, oferta o programa, y genera un slug derivado cuando no existe.

### Estados de disponibilidad

La sincronización respeta `disponibilidad_comercial`, `estado_editorial`, `edadicion.codigo`, `cupo_maximo`, precios, moneda, comisión override y metadata de origen. Si no hay token de sincronización, la operación se salta con razón `missing_reservas_sync_token`.

### Emisión masiva de certificados

La emisión masiva se accede desde `src/pages/api/operacion/certificados/emitir.ts`. Este archivo es el punto de entrada operativo; la lógica de dominio de certificados vive en `src/lib/certificado-emision.ts` y `src/lib/certificados-core.mjs`.

El runbook no reproduce el cuerpo de `emitir.ts`; el operador debe tratarlo como endpoint administrativo que:

- Requiere sesión de operador.
- Procesa lotes de certificados.
- Debe integrarse con outbox durable para garantizar entrega eventual.
- Debe registrar auditoría por lote, certificado y resultado.

### Flujo de sincronización y emisión

```mermaid
flowchart TD
Origen["Recursos, ofertas y ediciones en Strapi"] --> Bundle["Cargar knowledge resource bundle"]
Bundle --> Oferta["Seleccionar oferta principal o por edición"]
Oferta --> Readiness["Evaluar release readiness"]
Readiness --> SyncReservas["POST /api/admin/recursos/sync a Reservas"]
SyncReservas --> UpdateEdition["Actualizar ediciones-cohortes.sincronizado_reservas_at"]
UpdateEdition --> Outbox["Registrar evento en outbox durable"]
Outbox --> Delivery["Entrega eventual con reintento exponencial"]
Delivery --> Certificados["Emisión masiva vía /api/operacion/certificados/emitir"]
```

**Diagram sources**
- [src/lib/reservas-sync.ts:134-334](file://src/lib/reservas-sync.ts#L134-L334)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [src/pages/api/operacion/certificados/emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)

**Section sources**
- [src/lib/reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [src/pages/api/operacion/certificados/emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)

## Recuperación ante fallos

### Caída de Strapi

**Síntomas:**

- Healthcheck devuelve `strapi=false`.
- Scripts de backfill y reconciliación fallan al llamar a Strapi.
- Endpoints operativos devuelven errores HTTP.

**Procedimiento:**

1. Detener operaciones escritoras que dependen de Strapi.
2. Verificar base de datos PostgreSQL y servicio Strapi.
3. No reintentar escrituras en bucle cerrado.
4. Esperar recuperación y verificar healthcheck.
5. Reejecutar scripts con `--dry-run` antes de aplicar cambios.
6. Si hay transacciones parciales, usar `--rollback-batch` con el `batch_id` registrado.

### Pérdida de sesión en Redis

**Síntomas:**

- Operadores pierden sesión.
- Estudiantes pierden sesión.
- Healthcheck devuelve `redis=false`.
- `pingRedis()` retorna falso.

**Procedimiento:**

1. Verificar `REDIS_URL` y servicio Redis.
2. Reiniciar Redis si es necesario.
3. Recordar que Redis es volátil: las sesiones se recrean con login.
4. No restaurar un dump de Redis con sesiones caducadas.
5. Tras recuperación, limpiar caché público con `cache-invalidate.ts` si hay inconsistencia.
6. Monitorear `connectionFailed` implícito en el cliente Redis.

### Corrupción de activos privados

**Síntomas:**

- Descargas devuelven `404` o `403`.
- SHA-256 esperado no coincide con archivo leído.
- Ruta privada apunta a ubicación incorrecta.

**Procedimiento:**

1. No exponer nunca `private-files` por URL directa.
2. Validar ruta con `resolvePrivateFilePath`.
3. Rechazar rutas absolutas, nulos, barras invertidas, `.` y `..`.
4. Verificar `realpath` contra directorio base.
5. Rechazar enlaces simbólicos y rutas fuera del directorio autorizado.
6. Recalcular SHA-256 y comparar con metadatos.
7. Restaurar archivo desde backup y revalidar checksum.

```mermaid
flowchart TD
Acceso["Solicitud de archivo privado"] --> Sanitizar["Sanitizar segmento y nombre"]
Sanitizar --> Resolver["Resolver ruta relativa"]
Resolver --> Validar{"Ruta válida?"}
Validar --> |No| Denegar403["Denegar 403"]
Validar --> |Si| Stat["Verificar existencia y tipo"]
Stat --> Link{"¿Enlace simbólico o fuera del directorio?"}
Link --> |Sí| Denegar403
Link --> |No| Leer["Leer buffer"]
Leer --> Checksum{"¿Archivo presente?"}
Checksum --> |No| NoEncontrado404["Devolver 404"]
Checksum --> |Si| Servir["Servir con MIME y tamaño"]
```

**Diagram sources**
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)

**Section sources**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

### Reintento de outbox durable

El outbox define:

- Retrasos acumulativos: `30s`, `120s`, `600s`, `1800s`, `7200s`, `86400s`.
- Intentos automáticos máximos: número de retrasos más uno.
- Lease de `90000ms`.
- Clasificación de respuestas en `retryable`, `review_required`, `accepted` o `integration_error`.

**Procedimiento:**

1. No forzar reenvío inmediato de eventos clasificados como `review_required`.
2. Reintentar automáticamente eventos `retryable`.
3. Escalar a revisión humana eventos `integration_error`.
4. Usar `computeNextRetryIso` para programar el próximo intento.
5. Registrar `eventId`, `eventType`, `reference` y `targetSlug` para traza.
6. No duplicar eventos; el ID se deriva de valores canónicos.

### Rollback seguro sin pérdida de concesiones

Las concesiones no deben perderse por un rollback de metadatos o relaciones.

Reglas:

- El backfill marca entidades con `batch_id`.
- El rollback elimina solo entidades vinculadas a ese `batch_id`.
- Las matriculas y concesiones existentes no se borran por backfill.
- La reconciliación KH-05 actualiza campos deterministas y registra `id_mapping_table`.
- La sincronización con reservas es atómica por recurso y registra motivo de salto.
- La emisión de certificados debe apoyarse en outbox durable para evitar pérdida por caída.

**Secuencia de rollback seguro:**

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Script as "seed-kh-backfill.mjs"
participant Strapi as "Strapi"
participant Backup as "Backup PostgreSQL"
Operador->>Script : --rollback-batch <batch_id>
Script->>Strapi : Buscar relaciones, ofertas, versiones y recursos draft
Strapi-->>Script : Entidades marcadas con batch_id
Script->>Strapi : DELETE por documentId
Script-->>Operador : Reporte JSON con deleted.counts
Note over Script,Strapi : Solo se eliminan entidades creadas por el batch
Operador->>Backup : Restaurar snapshot si hubo daño estructural
Backup-->>Operador : Base restaurada
```

**Diagram sources**
- [scripts/seed-kh-backfill.mjs:96-144](file://scripts/seed-kh-backfill.mjs#L96-L144)
- [src/lib/kh-outbox-core.mjs:39-109](file://src/lib/kh-outbox-core.mjs#L39-L109)

**Section sources**
- [scripts/seed-kh-backfill.mjs:96-144](file://scripts/seed-kh-backfill.mjs#L96-L144)
- [src/lib/kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Alertas, severidad y playbooks por incidente

| Incidente | Severidad | Señal recomendada | Acción inmediata | Seguimiento |
|---|---|---|---|---|
| Strapi caído | Alta | Healthcheck `strapi=false` | Detener escrituras, recuperar servicio, verificar base de datos. | Reintentar scripts con `--dry-run` y reportar. |
| Redis caído | Media-Alta | Healthcheck `redis=false` | Recuperar Redis, reiniciar sesiones, limpiar caché público. | Verificar `pingRedis()` y logs de conexión. |
| Activos privados corruptos | Alta | Descarga `404` o `403` inesperada | Bloquear acceso temporal, restaurar archivo, validar checksum. | Auditar ruta privada y metadatos. |
| Outbox estancado | Media | Eventos antiguos sin entregar | Revisar clasificación `retryable` vs `review_required`. | Escalar integración fallida a soporte. |
| Reconciliación KH-05 inconsistente | Media | Horas certificadas != duración verificable | Ejecutar `--dry-run`, corregir reglas D-06 y relaciones. | Validar antes de emitir certificados. |
| Verificador de gate falla | Alta | Código de salida distinto de cero | No promover. Investigar aserción fallida. | Adjuntar logs y reporte JSON. |
| Indexación Qdrant bloqueada por marca | Media | `403` en indexar recurso ajeno | Verificar scope de operador y marca del recurso. | Reindexar solo recursos autorizados. |

### Playbooks resumidos

**Playbook Strapi caído:**

1. Verificar PostgreSQL y Strapi.
2. Detener operaciones escritoras.
3. Recuperar servicio.
4. Validar healthcheck.
5. Reintentar operaciones con `--dry-run`.
6. Aplicar cambios solo tras validación.

**Playbook Redis caído:**

1. Verificar `REDIS_URL`.
2. Recuperar Redis.
3. Reautenticar operadores y estudiantes.
4. Limpiar caché público.
5. Monitorear latencia de lectura.

**Playbook activos privados corruptos:**

1. No exponer ruta privada directamente.
2. Validar ruta con utilidades de almacenamiento privado.
3. Restaurar archivo desde backup.
4. Validar SHA-256.
5. Revalidar descarga con usuario autorizado.

**Playbook outbox estancado:**

1. Consultar eventos pendientes.
2. Clasificar respuesta.
3. Reintentar automáticamente solo `retryable`.
4. Escalar `integration_error` a revisión humana.
5. Registrar eventId y timestamp.

**Playbook reconciliación KH-05:**

1. Ejecutar `--dry-run`.
2. Revisar `programUpdates`, `recursoMetadataUpdates` y `relationsToCreate`.
3. Aplicar cambios.
4. Verificar `validation_result`.
5. Reindexar Qdrant si cambió contenido indexable.

**Playbook verificador de gate fallido:**

1. No promover el incremento.
2. Copiar logs completos.
3. Identificar aserción fallida.
4. Repetir contra staging limpio.
5. Adjuntar evidencia al ticket de gate.

## Registro de auditoría operativa

Todo cambio realizado por scripts operativos debe quedar registrado con:

- `script_version`.
- `batch_id`.
- `executed_at`.
- `dry_run`.
- Contadores de creación, actualización y eliminación.
- `id_mapping_table`.
- `exceptions`.
- `validation_result`.
- `rollback_procedure`.

Los verificadores de gate deben adjuntar:

- Fecha y hora de ejecución.
- Entorno usado.
- Variables de entorno no secretas relevantes.
- Estado de cada check.
- Capturas UI cuando estén disponibles.
- Logs de error completo.

El outbox debe registrar:

- `eventId`.
- `eventType`.
- `occurredAt`.
- `reference`.
- `targetSlug`.
- Clasificación de entrega.
- Número de intentos.
- Próximo reintento ISO.

## Matriz rápida de decisiones

| Situación | Script o endpoint | Modo seguro | Reintento o rollback |
|---|---|---|---|
| Recursos faltantes tras migración | `seed-kh-backfill.mjs` | `--dry-run` primero | `--rollback-batch <batch_id>` |
| Horas certificadas inconsistentes | `reconcile-kh05.mjs` | `--dry-run` primero | Restaurar snapshot o revertir campos |
| Caché público obsoleto | `/api/internal/cache-invalidate` | Token válido | Ninguno; operación atómica |
| Índice Qdrant desactualizado | `/api/operacion/qdrant/indexar` | Por recurso o `allPublished` | Reintentar por recurso |
| Sincronización con reservas fallida | `reservas-sync.ts` | Verificar token y readiness | Reintentar por recurso |
| Emisión masiva de certificados | `/api/operacion/certificados/emitir.ts` | Lote pequeño primero | Reintentar por lote con outbox |
| Verificador de gate fallido | `verify-khNN-staging.mjs` | Entorno staging limpio | Investigar y repetir |

Este runbook debe mantenerse junto a los gates KH-01 a KH-09 y a `docs/kh-00/CONTRATOS-API-VIGENTES.md`. Cualquier cambio en contratos, tokens, prefijos de Redis o rutas privadas debe actualizar tanto el código como este documento operativo.