# Gestión institucional: aliados, licencias y comunidad

<cite>
**Archivos referenciados en este documento**
- [aliados.ts](file://src/pages/api/operacion/aliados.ts)
- [licencias.ts](file://src/pages/api/operacion/licencias.ts)
- [comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [mi-aprendizaje/licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [strapi.ts](file://src/lib/strapi.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el panel operativo gestiona tres ejes institucionales:

- **Aliados**: marcas aliadas, perfiles de productor y vinculación con recursos de conocimiento.
- **Licencias institucionales**: convenios organizacionales, cupos, asignación directa, canje por código, concesiones, matrículas y certificados.
- **Comunidad**: cola de contribuciones, roles de participante, publicación moderada y consentimiento.

El sistema está compuesto por dos entornos separados: un BFF Astro 7 que sirve las rutas operativas y de aprendizaje, y Strapi 5 sobre PostgreSQL como capa de datos. Las operaciones se validan con lógica de dominio en `src/lib`, se persisten en Strapi mediante helpers centralizados y, cuando corresponde, registran auditoría editorial o emiten eventos de acceso.

Las rutas operativas requieren sesión de operador; las rutas de `mi-aprendizaje` requieren sesión de estudiante. No deben mezclarse.

## Estructura del proyecto

Las rutas relevantes viven bajo `src/pages/api`:

| Ruta | Propósito | Autenticación |
|---|---|---|
| `src/pages/api/operacion/aliados.ts` | CRUD de marcas aliadas, productores y enlace a recursos | Sesión de operador |
| `src/pages/api/operacion/licencias.ts` | Convenios institucionales, cupos, asignación y revocación | Superadmin |
| `src/pages/api/operacion/comunidad.ts` | Listado y moderación de contribuciones comunitarias | Sesión de operador con alcance de marca |
| `src/pages/api/mi-aprendizaje/licencias.ts` | Canje de código, resumen de licencia y gestión de asiento desde el portal | Sesión de estudiante |

Los núcleos de dominio están en `src/lib/*.mjs`. Los accesos a Strapi usan `src/lib/strapi.ts`. La autenticación operativa usa `src/lib/operacion-recursos-auth.ts` y `src/lib/auth.ts`. La auditoría editorial se registra mediante `src/lib/kh-governance-audit.ts`.

```mermaid
graph TB
Operador["Operador<br/>sesión formacion_op_session"] --> Aliados["API operativa<br/>aliados.ts"]
Operador --> LicenciasOperativas["API operativa<br/>licencias.ts"]
Operador --> Comunidad["API operativa<br/>comunidad.ts"]
Estudiante["Estudiante<br/>sesión portal"] --> LicenciasPortal["Mi aprendizaje<br/>licencias.ts"]
Aliados --> DominioAliados["kh-aliados-core.mjs"]
LicenciasOperativas --> DominioLicencias["kh-licencias-core.mjs"]
LicenciasPortal --> DominioLicencias
Comunidad --> DominioComunidad["kh-comunidad-core.mjs"]
Aliados --> Strapi["Strapi<br/>strapi.ts"]
LicenciasOperativas --> Strapi
LicenciasPortal --> Strapi
Comunidad --> Strapi
Aliados --> Auditoria["Auditoría editorial<br/>kh-governance-audit.ts"]
Comunidad --> Auditoria
```

**Fuentes del diagrama**
- [aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [kh-aliados-core.mjs:1-228](file://src/lib/kh-aliados-core.mjs#L1-L228)
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

**Fuentes de sección**
- [aliados.ts:1-256](file://src/pages/api/operacion/aliados.ts#L1-L256)
- [licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)
- [mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)

## Componentes principales

### Rutas operativas

Cada ruta sigue un patrón claro:

1. Validar sesión de operador con `requireOperator`.
2. Parsear el cuerpo JSON.
3. Determinar la acción desde `action`.
4. Validar campos con los núcleos de dominio.
5. Consultar o actualizar Strapi con `strapiFetch`, `strapiCreate` o `strapiUpdate`.
6. Devolver respuesta uniforme con `opJson`.

#### Aliados

La ruta expone:

- `GET`: marcas aliadas, productores y, para superadmin, licencias institucionales.
- `POST`: acciones `upsert_marca_aliado`, `set_confianza`, `upsert_productor` y `link_recurso_productores`.

Las marcas solo son visibles si están activas y curadas, o si el operador coincide con su marca. Los productores también se filtran por alcance de marca. Solo superadmin puede cambiar `nivel_confianza` o `estado_curaduria`.

#### Licencias institucionales

La ruta requiere rol `superadmin` para crear o modificar convenios. Soporta:

- `create_licencia`: crea convenio, valida entidad, cupo, recursos publicados y genera código de redención.
- `set_estado`: cambia estado entre `activa`, `pausada`, `expirada` o `revocada`.
- `assign_seat`: asigna asiento directo y activa concesiones.
- `revoke_seat`: revoca asiento activo y envía evento de revocación por recurso.

#### Comunidad

La ruta permite:

- `GET`: listar contribuciones filtradas por estado de moderación y filtradas por marca del recurso.
- `POST`: actualizar estado de moderación y rol de participante. Bloquea publicación sin consentimiento vigente.

#### Mi aprendizaje: licencias

Esta ruta no es operativa. Requiere sesión de estudiante y soporta:

- `GET`: lista licencias asignadas al estudiante y convenios donde es coordinador.
- `redeem`: canjea código institucional, valida cupo, activa concesiones y actualiza asientos.
- `cohort_evidence`: agrega evidencias por edición vinculada al convenio.
- `assign_seat` / `revoke_seat`: gestión de asiento para coordinadores autorizados.

**Fuentes de sección**
- [aliados.ts:18-255](file://src/pages/api/operacion/aliados.ts#L18-L255)
- [licencias.ts:21-256](file://src/pages/api/operacion/licencias.ts#L21-L256)
- [comunidad.ts:12-118](file://src/pages/api/operacion/comunidad.ts#L12-L118)
- [mi-aprendizaje/licencias.ts:21-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L327)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant UI as "Panel operativo"
participant API as "Ruta operativa"
participant Core as "Núcleo de dominio"
participant Strapi as "Strapi"
participant Grants as "Concesiones"
participant Audit as "Auditoría editorial"
UI->>API : POST action + payload
API->>API : requireOperator()
API->>Core : validar entrada
Core-->>API : ok o error
API->>Strapi : consultar o persistir
Strapi-->>API : registro guardado
API->>Grants : grant.activated o grant.revoked
Grants-->>API : subjectKey o grantCodigo
API->>Audit : recordGovernanceAudit()
Audit-->>API : registro registrado
API-->>UI : opJson resultado
```

**Fuentes del diagrama**
- [aliados.ts:66-255](file://src/pages/api/operacion/aliados.ts#L66-L255)
- [licencias.ts:62-256](file://src/pages/api/operacion/licencias.ts#L62-L256)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [strapi.ts:66-177](file://src/lib/strapi.ts#L66-L177)

## Análisis detallado por componente

### Aliados: marcas, productores y recursos

La ruta de aliados gestiona tres entidades relacionadas:

- `marcas-origen`: marca aliada o hub, con curaduría, nivel de confianza y vínculo opcional a reservas.
- `perfiles-productores`: productor vinculado a una marca.
- `recursos-conocimiento`: recurso que puede tener varios productores asociados.

```mermaid
flowchart TD
Inicio["POST /api/operacion/aliados"] --> Accion{"¿Acción?"}
Accion --> |upsert_marca_aliado| Marca["Validar marca aliada<br/>crear o actualizar"]
Accion --> |set_confianza| Confianza["Solo superadmin<br/>validar curaduría y confianza"]
Accion --> |upsert_productor| Productor["Validar productor<br/>vincular marca y generar código"]
Accion --> |link_recurso_productores| Enlace["Buscar recurso<br/>verificar capacidad editorial<br/>actualizar productores"]
Marca --> Auditoria["Registrar auditoría editorial"]
Confianza --> Auditoria
Productor --> Respuesta["Devolver productor serializado"]
Enlace --> Respuesta
Auditoria --> Respuesta
```

**Fuentes del diagrama**
- [aliados.ts:66-255](file://src/pages/api/operacion/aliados.ts#L66-L255)
- [kh-aliados-core.mjs:93-179](file://src/lib/kh-aliados-core.mjs#L93-L179)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

#### Registro de aliado

Un aliado se representa como marca aliada. El flujo mínimo es:

1. Enviar `action = upsert_marca_aliado`.
2. Incluir `nombre`, `slug`, `tipo_marca`, `estado_curaduria`, `nivel_confianza` y, si es tipo `aliado`, `reservas_aliado_id`.
3. Si existe el slug, se actualiza; si no, se crea.
4. Se registra auditoría editorial con acción `cambio_curaduria_marca`.

Si el aliado ya tiene un identificador en reservas, ese valor se propaga al producto asociado cuando se crea un productor.

#### Asignación de licencia institucional

La asignación institucional no se hace directamente sobre el productor. Sigue este orden:

1. Crear o usar un convenio institucional con `create_licencia`.
2. Asociar al menos un recurso publicado.
3. Usar `assign_seat` con `codigo` y `email`.
4. El sistema valida disponibilidad con `evaluateInstitutionalSeatAvailability`.
5. Se activa una concesión por cada recurso vinculado.
6. Se actualizan `asientos_json` y `cupos_usados`.

```mermaid
sequenceDiagram
participant Panel as "Panel operativo"
participant Licencias as "licencias.ts"
participant Core as "kh-licencias-core.mjs"
participant Strapi as "Strapi"
participant Concesiones as "Concesiones"
Panel->>Licencias : assign_seat(codigo, email, nombre)
Licencias->>Strapi : buscar licencia por codigo
Strapi-->>Licencias : licencia con recursos
Licencias->>Core : evaluateInstitutionalSeatAvailability()
Core-->>Licencias : disponible o error
Licencias->>Concesiones : grant.activated por recurso
Concesiones-->>Licencias : subjectKey, grantCodigo
Licencias->>Strapi : actualizar asientos_json y cupos_usados
Licencias-->>Panel : licencia actualizada
```

**Fuentes del diagrama**
- [licencias.ts:159-249](file://src/pages/api/operacion/licencias.ts#L159-L249)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [strapi.ts:66-177](file://src/lib/strapi.ts#L66-L177)

#### Publicación de contribución comunitaria

Una contribución no se publica automáticamente. El flujo es:

1. El estudiante envía la contribución con consentimiento explícito.
2. Queda en estado `pendiente`.
3. El operador filtra por estado y revisa el contenido.
4. El operador actualiza `estado_moderacion` a `publicada` o `resuelta`.
5. El endpoint verifica que exista `consentimiento_publicacion_at` y que no haya revocación vigente.
6. Se registra auditoría editorial con acción `moderacion_comunidad`.

```mermaid
flowchart TD
Entrada["POST /api/operacion/comunidad"] --> Buscar["Buscar contribución por codigo"]
Buscar --> Encontrada{"¿Existe?"}
Encontrada --> |No| Error404["Contribución no encontrada"]
Encontrada --> |Sí| Alcance["Verificar alcance de marca del operador"]
Alcance --> Permiso{"¿Tiene alcance?"}
Permiso --> |No| Error403["Alcance denegado"]
Permiso --> |Sí| Estado{"¿Publicada o resuelta?"}
Estado --> |Sí| Consentimiento{"¿Consentimiento vigente?"}
Consentimiento --> |No| Error409["Consentimiento faltante o revocado"]
Consentimiento --> |Sí| Actualizar["Actualizar estado y rol"]
Estado --> |No| Actualizar
Actualizar --> Auditoria["Registrar auditoría editorial"]
Auditoria --> Respuesta["Devolver contribución proyectada"]
```

**Fuentes del diagrama**
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)
- [kh-comunidad-core.mjs:28-69](file://src/lib/kh-comunidad-core.mjs#L28-L69)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

### Relación con mi-aprendizaje/licencias.ts

La ruta operativa y la ruta de aprendizaje comparten núcleo de licencias, pero tienen responsabilidades distintas:

| Aspecto | Operativo | Mi aprendizaje |
|---|---|---|
| Autenticación | Sesión de operador | Sesión de estudiante |
| Rol requerido | Superadmin para crear convenios | Estudiante autorizado |
| Canje | No aplica | Sí, con `redeem` |
| Asignación directa | Sí, por correo | Sí, para coordinadores |
| Revisión de progreso | Sí, con resumen | Sí, si es coordinador |
| Revocación | Sí | Sí, si es coordinador |

```mermaid
classDiagram
class LicenciasOperativas {
+GET()
+POST()
+create_licencia()
+set_estado()
+assign_seat()
+revoke_seat()
}
class LicenciasPortal {
+GET()
+POST()
+redeem()
+cohort_evidence()
+assign_seat()
+revoke_seat()
}
class KhLicenciasCore {
+normalizeInstitutionalSeats()
+evaluateInstitutionalSeatAvailability()
+isInstitutionalCoordinator()
+summarizeInstitutionalProgress()
+hashRedemptionCode()
+generateInstitutionalRedemptionCode()
}
LicenciasOperativas --> KhLicenciasCore : "usa"
LicenciasPortal --> KhLicenciasCore : "usa"
```

**Fuentes del diagrama**
- [licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### Cómo las licencias afectan concesiones, matrículas y acceso

El modelo institucional conecta cuatro capas:

1. **Convenio**: `licencias-institucionales` con `codigo`, `cupo_maximo`, `asientos_json`, `recursos` y vigencia.
2. **Asiento**: registro por correo o identidad con estado `activo` o `revocado`.
3. **Concesión**: evento `grant.activated` o `grant.revoked` enviado a `concesiones-acceso/procesar-evento`.
4. **Matrícula y certificado**: el resumen institucional cruza `matriculas` y `certificados` para calcular progreso promedio y certificados emitidos.

```mermaid
flowchart TD
Convenio["Convenio institucional"] --> Asiento["Asiento activo"]
Asiento --> Concesion["Concesión por recurso"]
Concesion --> Acceso["Acceso a recurso"]
Acceso --> Matricula["Matrícula posible"]
Matricula --> Certificado["Certificado emitido"]
Asiento --> Resumen["Resumen institucional"]
Resumen --> Reporte["Reporte de progreso"]
```

**Fuentes del diagrama**
- [licencias.ts:29-56](file://src/pages/api/operacion/licencias.ts#L29-L56)
- [licencias.ts:159-249](file://src/pages/api/operacion/licencias.ts#L159-L249)
- [mi-aprendizaje/licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [kh-licencias-core.mjs:202-241](file://src/lib/kh-licencias-core.mjs#L202-L241)

### Permisos editoriales

Los permisos editoriales no dependen únicamente del rol de operador. Dependen también del alcance de marca y de la capacidad editorial sobre el recurso.

- `assertOperatorBrandScope` rechaza operaciones fuera de la marca del recurso.
- `assertOperatorCapability` verifica la capacidad editorial específica.
- `link_recurso_productores` exige `EDIT_RESOURCE_DRAFT`.
- `set_confianza` exige `superadmin`.
- `create_licencia` exige `superadmin`.
- `assign_seat` y `revoke_seat` exigen `superadmin` en la ruta operativa, pero permiten coordinación en la ruta de aprendizaje.

**Fuentes de sección**
- [aliados.ts:80-165](file://src/pages/api/operacion/aliados.ts#L80-L165)
- [aliados.ts:204-248](file://src/pages/api/operacion/aliados.ts#L204-L248)
- [licencias.ts:62-67](file://src/pages/api/operacion/licencias.ts#L62-L67)
- [operacion-recursos-auth.ts:27-59](file://src/lib/operacion-recursos-auth.ts#L27-L59)

### Auditoría de cambios

Las operaciones sensibles registran auditoría editorial:

- Cambio de curaduría o confianza de marca aliada.
- Creación o actualización de marca aliada.
- Moderación de contribución comunitaria.

La auditoría se escribe en `registros-editoriales` mediante `recordGovernanceAudit`. Si falla, el comportamiento depende de la opción `strict`; por defecto, no bloquea la operación principal.

**Fuentes de sección**
- [aliados.ts:119-162](file://src/pages/api/operacion/aliados.ts#L119-L162)
- [comunidad.ts:101-109](file://src/pages/api/operacion/comunidad.ts#L101-L109)
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)

### Sincronización con reservas

El campo `reservas_aliado_id` conecta la marca aliada con el sistema de reservas. Cuando se crea o actualiza un productor, el endpoint copia ese identificador si está presente en el cuerpo o en la marca. Esto permite que el aliado tenga un identificador estable entre sistemas, aunque la sincronización completa de reservas queda fuera del control directo de estas rutas.

**Fuentes de sección**
- [aliados.ts:191-201](file://src/pages/api/operacion/aliados.ts#L191-L201)
- [kh-aliados-core.mjs:117-119](file://src/lib/kh-aliados-core.mjs#L117-L119)

### Errores al vincular licencias a identidades existentes

Los errores más comunes provienen de validación de dominio y de disponibilidad de cupo:

| Código o situación | Causa | Acción recomendada |
|---|---|---|
| `institutional_license_inactive` | El convenio no está en estado `activa` | Activar el convenio antes de asignar. |
| `institutional_not_started` | `vigencia_desde` es futuro | Esperar la fecha de inicio o ajustar vigencia. |
| `institutional_expired` | `vigencia_hasta` es pasado | Extender vigencia o recrear convenio. |
| `institutional_quota_exceeded` | Se alcanzó `cupo_maximo` | Ampliar cupo, revocar asiento inactivo o esperar liberación. |
| Idempotencia | Ya existe asiento activo para correo o `subjectKey` | No reintentar creación; usar el asiento existente. |
| `coordinator_forbidden` | Intento de asignación sin ser coordinador | Verificar `coordinadores_subject_keys_json`. |
| `invalid_institutional_code` | Código de redención no encontrado | Verificar hash y origen del código. |
| `consent_revoked_or_missing` | Publicación sin consentimiento vigente | Solicitar consentimiento y evitar revocación previa. |

**Fuentes de sección**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [licencias.ts:204-210](file://src/pages/api/operacion/licencias.ts#L204-L210)
- [mi-aprendizaje/licencias.ts:125-135](file://src/pages/api/mi-aprendizaje/licencias.ts#L125-L135)
- [comunidad.ts:81-90](file://src/pages/api/operacion/comunidad.ts#L81-L90)

## Análisis de dependencias

```mermaid
graph LR
Aliados["aliados.ts"] --> AliadosCore["kh-aliados-core.mjs"]
LicenciasOp["licencias.ts"] --> LicenciasCore["kh-licencias-core.mjs"]
Comunidad["comunidad.ts"] --> ComunidadCore["kh-comunidad-core.mjs"]
MiAprendizaje["mi-aprendizaje/licencias.ts"] --> LicenciasCore
Aliados --> Auth["operacion-recursos-auth.ts"]
LicenciasOp --> Auth
Comunidad --> Auth
Aliados --> Strapi["strapi.ts"]
LicenciasOp --> Strapi
Comunidad --> Strapi
MiAprendizaje --> Strapi
Aliados --> Auditoria["kh-governance-audit.ts"]
Comunidad --> Auditoria
```

**Fuentes del diagrama**
- [aliados.ts:1-12](file://src/pages/api/operacion/aliados.ts#L1-L12)
- [licencias.ts:1-15](file://src/pages/api/operacion/licencias.ts#L1-L15)
- [comunidad.ts:1-10](file://src/pages/api/operacion/comunidad.ts#L1-L10)
- [mi-aprendizaje/licencias.ts:1-12](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L12)

### Acoplamiento y cohesión

- Cada ruta opera sobre un único eje temático, lo que mantiene alta cohesión.
- Las rutas dependen de núcleos de dominio puros, lo que facilita pruebas y reutilización.
- El acceso a Strapi está centralizado, evitando llamadas dispersas.
- La auditoría es opcional y no crítica para el flujo principal, salvo cuando se configure estrictamente.

### Dependencias externas

- Strapi se accede mediante `STRAPI_URL` y `STRAPI_TOKEN`.
- Las concesiones se activan mediante `strapiAction('concesiones-acceso/procesar-evento', ...)`.
- Las sesiones de operador usan cookies `formacion_op_session`.
- Las sesiones de estudiante usan `getPortalSession` y `getPortalSessionToken`.

**Fuentes de sección**
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [strapi.ts:155-177](file://src/lib/strapi.ts#L155-L177)
- [operacion-recursos-auth.ts:15-25](file://src/lib/operacion-recursos-auth.ts#L15-L25)
- [mi-aprendizaje/licencias.ts:21-24](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L24)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita. Evitan cargar todo el catálogo en memoria.
- `Promise.all` paraleliza lecturas independientes en `GET` de licencias y aliados.
- `normalizeInstitutionalSeats` y `summarizeInstitutionalProgress` trabajan sobre arrays locales, evitando múltiples llamadas por asiento.
- Los errores de Strapi incluyen fragmento del cuerpo para diagnóstico, pero no exponen secretos.
- Las respuestas operativas usan `Cache-Control: no-store` para evitar caché de datos sensibles.

Recomendaciones adicionales:

- Monitorear tiempos de `strapiAction` hacia concesiones, ya que son puntos críticos de integración.
- Limitar `pageSize` según carga real de producción.
- Evitar reintentos ciegas sobre `assign_seat`; el sistema ya responde idempotente cuando el asiento existe.
- Revisar logs de auditoría cuando un cambio editorial no se persiste por fallo silencioso.

[No se requieren fuentes porque esta sección ofrece orientación general basada en patrones observados]

## Guía de solución de problemas

### Problema: no se puede publicar una contribución

**Síntoma:** error con mensaje sobre consentimiento faltante o revocado.

**Causa probable:** falta `consentimiento_publicacion_at` o existe `consentimiento_revocado_at` anterior al intento de publicación.

**Solución:** verificar el consentimiento del titular antes de cambiar a `publicada` o `resuelta`.

**Fuentes de sección**
- [comunidad.ts:81-90](file://src/pages/api/operacion/comunidad.ts#L81-L90)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)

### Problema: cupo institucional excedido

**Síntoma:** error indicando tope de cupos activos.

**Causa probable:** `activeSeats.length >= cupo_maximo`.

**Solución:** ampliar `cupo_maximo`, revocar asientos inactivos o corregir duplicados.

**Fuentes de sección**
- [kh-licencias-core.mjs:124-133](file://src/lib/kh-licencias-core.mjs#L124-L133)
- [licencias.ts:204-210](file://src/pages/api/operacion/licencias.ts#L204-L210)

### Problema: enlace de recurso a productores falla por permiso editorial

**Síntoma:** error de rol editorial o alcance de marca.

**Causa probable:** el operador no tiene `EDIT_RESOURCE_DRAFT` o no coincide con la marca del recurso.

**Solución:** verificar rol editorial, marca del recurso y estado del recurso (publicado o borrador).

**Fuentes de sección**
- [aliados.ts:228-248](file://src/pages/api/operacion/aliados.ts#L228-L248)
- [operacion-recursos-auth.ts:40-59](file://src/lib/operacion-recursos-auth.ts#L40-L59)

### Problema: código institucional no válido

**Síntoma:** error `invalid_institutional_code`.

**Causa probable:** el hash no coincide con `codigo_redencion_hash` o el convenio está pausado, expirado o sin recursos.

**Solución:** verificar el código original, el hash almacenado, la vigencia y la presencia de recursos vinculados.

**Fuentes de sección**
- [mi-aprendizaje/licencias.ts:108-142](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L142)
- [kh-licencias-core.mjs:20-42](file://src/lib/kh-licencias-core.mjs#L20-L42)

### Problema: revocación no afecta el acceso inmediato

**Síntoma:** el usuario aún accede tras revocar asiento.

**Causa probable:** el evento `grant.revoked` se envió por recurso, pero el consumidor de concesiones aún no procesó el evento.

**Solución:** revisar colas de concesiones, logs de `concesiones-acceso/procesar-evento` y reintentar si el servicio es asíncrono.

**Fuentes de sección**
- [licencias.ts:183-194](file://src/pages/api/operacion/licencias.ts#L183-L194)
- [mi-aprendizaje/licencias.ts:259-270](file://src/pages/api/mi-aprendizaje/licencias.ts#L259-L270)

## Conclusión

La gestión institucional del panel operativo combina tres capas claras:

- **Rutas operativas y de aprendizaje**, con autenticación separada y acciones bien definidas.
- **Núcleos de dominio**, que validan entradas, calculan disponibilidad y normalizan estructuras.
- **Persistencia y eventos**, con Strapi como fuente de verdad y concesiones como canal de acceso.

Los aliados requieren curaduría y alcance de marca. Las licencias institucionales conectan convenios, cupos, asientos, concesiones, matrículas y certificados. La comunidad requiere consentimiento y moderación explícita. La auditoría editorial acompaña los cambios sensibles, y la integración con reservas se expresa mediante `reservas_aliado_id`.

Para operar con seguridad, seguir el orden: validar sesión, validar dominio, consultar Strapi, emitir eventos cuando corresponda y registrar auditoría. Para diagnosticar errores, revisar primero el código de dominio, luego la disponibilidad de cupo y finalmente la integridad de la concesión.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]