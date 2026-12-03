# Política de versiones semver, version_scope y snapshots inmutables

<cite>
**Archivos referenciados en este documento**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [kh-backfill-core.mjs](file://src/lib/kh-backfill-core.mjs)
- [kh-ecosistema-core.mjs](file://src/lib/kh-ecosistema-core.mjs)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
- [schema.json (version-recurso)](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts (version-recurso)](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [schema.json (recurso-conocimiento)](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json (activo-conocimiento)](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el versionado](#estructura-del-proyecto-relacionada-con-el-versionado)
3. [Componentes centrales de la política de versión](#componentes-centrales-de-la-política-de-versión)
4. [Vista general de la arquitectura de resolución de versión](#vista-general-de-la-arquitectura-de-resolución-de-versión)
5. [Análisis detallado de los componentes](#análisis-detallado-de-los-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica la política de versionado semántico aplicada a recursos formativos y concesiones. El sistema separa claramente tres capas:

- **Identidad del recurso**: `recurso-conocimiento` define qué se ofrece, su taxonomía, licencia y estado editorial.
- **Snapshot inmutable**: `version-recurso` fija una versión semántica única por recurso, con activos vinculados y un único registro vigente.
- **Derecho efectivo**: `concesion-acceso` registra el derecho del estudiante a acceder a una versión inicial bajo un `version_scope`, que puede ser `fixed_version`, `minor_updates`, `all_versions` o `time_boxed`.

La lógica de comparación y acceso reside en `src/lib/kh-domain-core.mjs`. Las funciones `parseSemver`, `compareSemver` y `defaultVersionScopeForResourceType` son la base; `evaluateVersionAccess` aplica esas reglas al decidir si una matrícula o concesión permite leer una versión concreta.

El objetivo es que tanto operadores como estudiantes entiendan:

- Qué versión se resuelve para un recurso.
- Por qué las versiones publicadas son inmutables.
- Cuándo cada `version_scope` es seguro o restrictivo.
- Cómo un cambio en `release_readiness` puede bloquear o liberar a un estudiante sin romper su matrícula histórica.

## Estructura del proyecto relacionada con el versionado

El versionado no vive en un solo archivo. Se construye desde varias capas:

| Capa | Responsabilidad principal | Archivos clave |
|---|---|---|
| Núcleo de dominio | Parseo, comparación y políticas de versión | `src/lib/kh-domain-core.mjs` |
| Resolución de concesiones | Evaluación final de acceso por estudiante u operador | `src/lib/kh-grant-core.mjs` |
| Catálogo público | Listado ordenado por semver y metadatos visibles | `src/lib/kh-catalog-core.mjs` |
| Migración y backfill | Asignación de `version_scope` según tipo de recurso | `src/lib/kh-backfill-core.mjs` |
| Ecosistema y estaciones | Filtrado de activos protegidos por concesión | `src/lib/kh-ecosistema-core.mjs` |
| Modelo Strapi | Inmutabilidad, vigencia única y relaciones | `strapi/src/api/version-recurso/...` |
| Pruebas | Reglas verificadas contra semver, time_boxed y readiness | `tests/kh-domain-core.test.mjs` |

```mermaid
graph TB
Recurso["recurso-conocimiento<br/>identidad y estado editorial"] --> Version["version-recurso<br/>semver inmutable"]
Version --> Activo["activo-conocimiento<br/>entregable vinculado"]
Version --> Concesion["concesion-acceso<br/>derecho con version_scope"]
Dominio["kh-domain-core.mjs<br/>parseSemver / compareSemver / evaluateVersionAccess"] --> Acceso["kh-grant-core.mjs<br/>resolución final"]
Catalogo["kh-catalog-core.mjs<br/>listado y semver"] --> Dominio
Backfill["kh-backfill-core.mjs<br/>defaultVersionScopeForResourceType"] --> Catalogo
Ecosistema["kh-ecosistema-core.mjs<br/>activos protegidos"] --> Dominio
```

**Fuentes del diagrama**
- [schema.json (recurso-conocimiento):175-180](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L175-L180)
- [schema.json (version-recurso):14-19](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L14-L19)
- [schema.json (version-recurso):54-65](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L54-L65)
- [schema.json (concesion-acceso):41-46](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L41-L46)
- [kh-domain-core.mjs:64-92](file://src/lib/kh-domain-core.mjs#L64-L92)
- [kh-grant-core.mjs:361-382](file://src/lib/kh-grant-core.mjs#L361-L382)
- [kh-catalog-core.mjs:246-255](file://src/lib/kh-catalog-core.mjs#L246-L255)
- [kh-backfill-core.mjs:47-49](file://src/lib/kh-backfill-core.mjs#L47-L49)
- [kh-ecosistema-core.mjs:244-255](file://src/lib/kh-ecosistema-core.mjs#L244-L255)

**Fuentes de sección**
- [schema.json (recurso-conocimiento):1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json (version-recurso):1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json (activo-conocimiento):1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Componentes centrales de la política de versión

### parseSemver

`parseSemver` convierte un valor en una estructura numérica con campos `major`, `minor`, `patch` y `raw`. Si el formato no coincide exactamente con `MAJOR.MINOR.PATCH`, devuelve `null`. Esto hace que cualquier entrada inválida sea rechazada antes de compararse.

Comportamiento clave:

- Solo acepta tres números separados por puntos.
- Normaliza el valor devuelto mediante `Number()`, evitando cadenas inconsistentes.
- Devuelve `null` para valores vacíos, nulos o mal formados.

Esto protege `compareSemver` y `evaluateVersionAccess` de comparaciones silenciosas sobre datos corruptos.

### compareSemver

`compareSemver` compara dos versiones semánticas siguiendo el orden natural:

1. Compara `major`.
2. Si son iguales, compara `minor`.
3. Si son iguales, compara `patch`.
4. Si todo es igual, devuelve `0`.

Si alguna versión no es válida, devuelve `null`. Los consumidores deben tratar `null` como caso no comparable.

Las pruebas verifican casos como:

- `1.2.0` frente a `1.2.1`.
- `1.2.0` frente a `2.0.0`.
- Uso dentro de `evaluateVersionAccess` para decidir rangos permitidos.

### defaultVersionScopeForResourceType

Esta función asigna un `version_scope` por defecto según el tipo de recurso:

| Tipo de recurso | `version_scope` por defecto | Justificación operativa |
|---|---|---|
| `plano` | `fixed_version` | Un plano técnico debe fijarse para reproducibilidad. |
| `kit_tecnico` | `fixed_version` | Un kit técnico debe tener contenido estable y auditable. |
| `guia` | `minor_updates` | Las guías pueden recibir correcciones menores dentro de la misma rama mayor. |
| `protocolo` | `minor_updates` | Los protocolos aceptan mejoras menores sin cambiar la identidad mayor. |
| `formato` | `minor_updates` | Los formatos admiten ajustes menores. |
| Otros tipos | `minor_updates` | Valor por defecto para recursos formativos generales. |

La migración hacia el nuevo modelo usa esta regla para construir ofertas con un comportamiento coherente antes de que un operador ajuste manualmente la política comercial.

**Fuentes de sección**
- [kh-domain-core.mjs:64-92](file://src/lib/kh-domain-core.mjs#L64-L92)
- [kh-backfill-core.mjs:47-49](file://src/lib/kh-backfill-core.mjs#L47-L49)
- [kh-domain-core.test.mjs:12-18](file://tests/kh-domain-core.test.mjs#L12-L18)

## Vista general de la arquitectura de resolución de versión

La resolución de versión sigue un flujo claro:

1. El catálogo filtra y ordena versiones publicadas por semver descendente.
2. La oferta comercial expone un `version_scope`.
3. La concesión almacena `version_inicial` y `version_scope`.
4. Al solicitar un activo o recurso, `evaluateVersionAccess` decide si la versión solicitada está dentro del alcance de la concesión.
5. Si hay múltiples concesiones, el primer acceso permitido gana.
6. Si ninguna concede acceso, el sistema devuelve un motivo denegado explícito.

```mermaid
sequenceDiagram
participant Cliente as "Cliente o estación"
participant Catalogo as "kh-catalog-core.mjs"
participant Dominio as "kh-domain-core.mjs"
participant Concesiones as "kh-grant-core.mjs"
participant Base as "Strapi version-recurso"
Cliente->>Catalogo : "Solicitar recurso y versiones"
Catalogo->>Base : "Leer versiones publicadas"
Catalogo->>Catalogo : "Ordenar por semver descendente"
Catalogo-->>Cliente : "Metadatos y versión vigente"
Cliente->>Concesiones : "Acceder a activo protegido"
Concesiones->>Dominio : "evaluateVersionAccess(targetSemver, grant)"
Dominio->>Dominio : "parseSemver + compareSemver"
Dominio-->>Concesiones : "allowed + reason"
Concesiones-->>Cliente : "Acceso concedido o denegado con código"
```

**Fuentes del diagrama**
- [kh-catalog-core.mjs:246-255](file://src/lib/kh-catalog-core.mjs#L246-L255)
- [kh-grant-core.mjs:361-382](file://src/lib/kh-grant-core.mjs#L361-L382)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

## Análisis detallado de los componentes

### evaluateVersionAccess y los cuatro valores de version_scope

`evaluateVersionAccess` es el núcleo de la política. Evalúa primero condiciones externas y luego aplica el alcance de versión.

#### Condiciones previas al alcance

El acceso se niega cuando:

- No hay concesión activa.
- La versión está en estado borrador.
- La concesión ha expirado.
- `time_boxed` no tiene fecha de expiración.
- Las versiones semánticas no son válidas.

#### fixed_version

`fixed_version` exige coincidencia exacta entre la versión objetivo y `version_inicial`.

Casos claros:

- Concesión `1.2.0` con `fixed_version` permite solo `1.2.0`.
- `1.2.1` se niega aunque sea técnicamente posterior.
- Es el modo más restrictivo y adecuado para planos y kits técnicos.

#### minor_updates

`minor_updates` permite la misma rama mayor y versiones mayores o iguales a la inicial.

Reglas aplicadas:

- El `major` debe coincidir.
- La versión objetivo debe ser mayor o igual que `version_inicial`.
- `1.2.0` permite `1.2.0`, `1.2.1`, `1.3.0`, pero no `2.0.0`.

Este modo equilibra estabilidad y evolución menor.

#### all_versions

`all_versions` permite cualquier versión publicada. Es útil cuando el derecho compra el catálogo completo del recurso, pero también es el más permisivo.

#### time_boxed

`time_boxed` combina un plazo temporal con un `version_scope_base`.

Reglas importantes:

- Debe tener `expira_at`.
- Si falta la expiración, el acceso se niega con razón específica.
- El alcance real se calcula sobre `version_scope_base`, que por defecto es `minor_updates`.
- Después de la expiración, el acceso se niega incluso si la versión está dentro del rango semántico.

```mermaid
flowchart TD
Inicio(["Entrada: targetSemver, versionEstado, grant"]) --> GrantActivo{"grant.activo?"}
GrantActivo --> |No| DenegadoGrant["Denegar: grant_inactive"]
GrantActivo --> |Sí| EstadoBorrador{"versionEstado === 'borrador'?"}
EstadoBorrador --> |Sí| DenegadoBorrador["Denegar: version_draft"]
EstadoBorrador --> |No| Expirado{"grant.expira_at vencido?"}
Expirado --> |Sí| DenegadoExpirado["Denegar: grant_expired"]
Expirado --> |No| ScopeTimeBoxed{"scope === 'time_boxed'?"}
ScopeTimeBoxed --> |Sí| FaltaExpiracion{"falta expira_at?"}
FaltaExpiracion --> |Sí| DenegadoTimeBoxed["Denegar: time_boxed_missing_expiry"]
FaltaExpiracion --> |No| ScopeBase["Usar version_scope_base"]
ScopeTimeBoxed --> |No| ScopeDirecto["Usar scope directo"]
ScopeBase --> AllVersions{"scope === 'all_versions'?"}
ScopeDirecto --> AllVersions
AllVersions --> |Sí| PermitidoAll["Permitir: all_versions"]
AllVersions --> |No| SemverValido{"target e inicial válidos?"}
SemverValido --> |No| DenegadoSemver["Denegar: invalid_semver"]
SemverValido --> |Sí| Fixed{"scope === 'fixed_version'?"}
Fixed --> |Sí| CoincidenciaExacta{"target === initial?"}
CoincidenciaExacta --> |Sí| PermitidoFixed["Permitir: fixed_version_match"]
CoincidenciaExacta --> |No| DenegadoFixed["Denegar: fixed_version_mismatch"]
Fixed --> |No| Minor{"scope === 'minor_updates'?"}
Minor --> |Sí| MismoMayorYMayorIgual{"mismo major y target >= initial?"}
MismoMayorYMayorIgual --> |Sí| PermitidoMinor["Permitir: minor_updates_match"]
MismoMayorYMayorIgual --> |No| DenegadoMinor["Denegar: minor_updates_out_of_scope"]
Minor --> |No| DenegadoSoporte["Denegar: unsupported_scope"]
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-domain-core.test.mjs:20-63](file://tests/kh-domain-core.test.mjs#L20-L63)

### Relación entre version-recurso, recurso-conocimiento y activo-conocimiento

`version-recurso` es el snapshot inmutable. Su esquema establece:

- Relación muchos-a-uno con `recurso-conocimiento`.
- Campo `semver` obligatorio.
- Estados `borrador`, `publicada`, `archivada`.
- Campo `es_vigente` con restricción implícita por ciclo de vida.
- Relación uno-a-muchos con `activo-conocimiento`.
- Relación uno-a-muchos con `concesiones_iniciales`.

`recurso-conocimiento` mantiene la identidad canónica y expone la relación entrante `versiones`.

`activo-conocimiento` representa entregables binarios o referencias externas vinculados a una versión. Incluye:

- `asset_key` único.
- `storage_driver` entre almacenamiento privado y URL externa.
- `ruta_privada` para archivos protegidos.
- `visibilidad` entre `publico`, `preview` y `solo_grant`.
- `rol_entregable` entre `obligatorio`, `complementario` y `muestra_preview`.

La evaluación de disponibilidad requiere activos privados reales para ciertos tipos descargables. Si no hay activos privados válidos, el recurso queda marcado como no disponible o próximamente.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
enum tipo_recurso
enum estado_editorial
}
VERSION_RECURSO {
string semver PK
string titulo_version
enum estado
boolean es_vigente
datetime publicada_at
}
ACTIVO_CONOCIMIENTO {
string asset_key PK
string titulo
enum formato
enum rol_entregable
enum visibilidad
enum storage_driver
string ruta_privada
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string version_inicial
enum version_scope
enum version_scope_base
datetime expira_at
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "bloquea concesiones iniciales"
```

**Fuentes del diagrama**
- [schema.json (recurso-conocimiento):175-180](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L175-L180)
- [schema.json (version-recurso):14-65](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L14-L65)
- [schema.json (activo-conocimiento):14-91](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L14-L91)
- [schema.json (concesion-acceso):41-115](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L41-L115)

**Fuentes de sección**
- [schema.json (version-recurso):1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json (recurso-conocimiento):175-192](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L175-L192)
- [schema.json (activo-conocimiento):1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

### Inmutabilidad de las versiones publicadas

Las versiones son inmutables por diseño. El ciclo de vida de `version-recurso` aplica invariantes críticos:

1. `semver` debe cumplir el formato semántico.
2. No puede existir otra versión con el mismo `semver` para el mismo `recurso_document_id`.
3. Solo puede haber una versión vigente por recurso.
4. El campo `es_vigente` no puede activarse si ya existe otra vigente.

Estas reglas impiden:

- Reescribir una versión publicada.
- Tener dos versiones vigentes simultáneas.
- Romper la trazabilidad de una matrícula histórica.

Cuando una versión debe retirarse por seguridad, el sistema prefiere estados como `archivada` o retirada con motivo documentado, en lugar de modificar el contenido de una versión ya consumida.

**Fuentes de sección**
- [lifecycles.ts (version-recurso):10-74](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L10-L74)
- [schema.json (version-recurso):33-41](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L33-L41)

### Promoción mínima y conflictos entre fixed_version y minor_updates

La promoción mínima significa que no se debe promover una versión nueva sin garantizar:

- Licencia definida.
- Versión vigente publicada.
- Oferta comercial habilitada.
- `version_scope` definido.
- Activos privados reales cuando el recurso es descargable.
- Ediciones abiertas cuando el recurso es taller, evento o actividad.

El conflicto más importante ocurre entre `fixed_version` y `minor_updates`:

- Una concesión `fixed_version` queda atada a la versión exacta.
- Una actualización menor no amplía ese derecho.
- Si el recurso publica `1.2.1` y la concesión era `1.2.0` con `fixed_version`, el acceso a `1.2.1` se niega.
- Si la concesión era `minor_updates`, `1.2.1` dentro de la misma rama mayor sí se permite.

Por eso, `plano` y `kit_tecnico` usan `fixed_version` por defecto, mientras que guías, protocolos y formatos usan `minor_updates`.

**Fuentes de sección**
- [kh-domain-core.mjs:85-92](file://src/lib/kh-domain-core.mjs#L85-L92)
- [kh-domain-core.mjs:146-156](file://src/lib/kh-domain-core.mjs#L146-L156)
- [kh-domain-core.test.mjs:20-36](file://tests/kh-domain-core.test.mjs#L20-L36)

### Bloqueo y liberación por release_readiness

`evaluateReleaseReadiness` determina si un recurso puede mostrarse como disponible. Sus bloqueadores incluyen:

- Recurso no publicado.
- Licencia no definida.
- Sin versión vigente publicada.
- Oferta comercial ausente o en preventa.
- Política de versión no definida.
- Recursos descargables sin activos privados reales.
- Talleres, eventos o actividades sin ediciones abiertas.

El resultado incluye:

- `eligible`: indica si el recurso cumple todos los requisitos.
- `blockers`: lista de razones concretas.
- `estadoDisponibilidadVisible`: estado visible para el usuario, como `disponible`, `proximamente`, `en_preparacion` o `temporalmente_no_disponible`.

Un estudiante puede quedar bloqueado cuando:

- El recurso pasa a `proximamente` porque faltan activos privados.
- La oferta cambia a `pausada` o `retirada`.
- La versión vigente deja de estar publicada.

Puede quedar liberado cuando:

- Se adjunta un activo privado obligatorio.
- La oferta vuelve a `disponible`.
- La versión vigente se publica correctamente.
- Se abren ediciones para recursos presenciales.

```mermaid
flowchart TD
Entrada(["evaluateReleaseReadiness"]) --> RecursoPublicado{"recurso.publicado?"}
RecursoPublicado --> |No| Bloqueador1["recurso_no_publicado"]
RecursoPublicado --> |Sí| Licencia{"licencia_tipo presente?"}
Licencia --> |No| Bloqueador2["licencia_no_definida"]
Licencia --> |Sí| VersionVigente{"versionVigente.es_vigente y publicada?"}
VersionVigente --> |No| Bloqueador3["sin_version_vigente_publicada"]
VersionVigente --> |Sí| Oferta{"oferta disponible y version_scope definido?"}
Oferta --> |No| Bloqueador4["oferta o politica_version_no_definida"]
Oferta --> |Sí| Descargable{"tipo descargable?"}
Descargable --> |Sí| ActivosPrivados{"hay activos privados obligatorios?"}
ActivosPrivados --> |No| Bloqueador5["sin_activos_privados_reales"]
ActivosPrivados --> |Sí| Taller{"taller, evento o actividad?"}
Descargable --> |No| Taller
Taller --> |Sí| EdicionesAbiertas{"hay ediciones abiertas?"}
EdicionesAbiertas --> |No| Bloqueador6["sin_ediciones_abiertas"]
EdicionesAbiertas --> |Sí| Disponible["eligible = true"]
Bloqueador1 --> Resultado["estadoDisponibilidadVisible"]
Bloqueador2 --> Resultado
Bloqueador3 --> Resultado
Bloqueador4 --> Resultado
Bloqueador5 --> Resultado
Bloqueador6 --> Resultado
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Fuentes de sección**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [kh-domain-core.test.mjs:105-135](file://tests/kh-domain-core.test.mjs#L105-L135)

### Ejemplos de comparación semver

Los siguientes ejemplos describen comportamientos verificados por las pruebas y por la implementación:

| Caso | Versión inicial | Versión objetivo | Alcance | Resultado esperado |
|---|---|---|---|---|
| Igualdad exacta | `1.2.0` | `1.2.0` | `fixed_version` | Permitido |
| Parche con fijación | `1.2.0` | `1.2.1` | `fixed_version` | Denegado |
| Rama menor permitida | `1.2.0` | `1.2.1` | `minor_updates` | Permitido |
| Rama menor superior | `1.2.0` | `1.3.0` | `minor_updates` | Permitido |
| Salto mayor prohibido | `1.2.0` | `2.0.0` | `minor_updates` | Denegado |
| Versión anterior | `1.2.0` | `1.1.0` | `minor_updates` | Denegado |
| Time box dentro del plazo | `1.2.0` | `1.3.0` | `time_boxed` con `minor_updates` | Permitido |
| Time box fuera del plazo | `1.2.0` | `1.3.0` | `time_boxed` expirado | Denegado |

Estos casos muestran que semver no es solo un identificador: es una política de evolución controlada.

**Fuentes de sección**
- [kh-domain-core.test.mjs:20-63](file://tests/kh-domain-core.test.mjs#L20-L63)
- [kh-domain-core.mjs:75-83](file://src/lib/kh-domain-core.mjs#L75-L83)

### Integración con concesiones y catálogos

`kh-grant-core.mjs` recorre las concesiones asociadas y llama a `evaluateVersionAccess`. Si alguna concede acceso, devuelve el código de concesión correspondiente. Si ninguna lo hace, devuelve `grant_denied` con el último motivo de denegación.

`kh-catalog-core.mjs` filtra versiones publicadas, las ordena por semver descendente y expone metadatos limpios para el catálogo público. También proyecta `version_scope` desde la oferta principal.

`kh-backfill-core.mjs` asigna `version_scope` durante la migración usando `defaultVersionScopeForResourceType`, asegurando coherencia entre el tipo de recurso y la política esperada.

`kh-ecosistema-core.mjs` aplica la misma evaluación al filtrar activos protegidos en contextos de ecosistema o estaciones.

```mermaid
classDiagram
class Dominio {
+parseSemver(value)
+compareSemver(a, b)
+defaultVersionScopeForResourceType(tipoRecurso)
+evaluateVersionAccess(params)
+evaluateReleaseReadiness(params)
}
class Catalogo {
+buildCatalogResource(params)
+filterPublicResources(items, query)
}
class Concesiones {
+checkAccess(params)
}
class Backfill {
+classifyLegacyPrograma(programa)
+buildBackfillPlan(plan)
}
class Ecosistema {
+resolveStationAssets(params)
}
Catalogo --> Dominio : "usa compareSemver y evaluateReleaseReadiness"
Concesiones --> Dominio : "usa evaluateVersionAccess"
Backfill --> Dominio : "usa defaultVersionScopeForResourceType"
Ecosistema --> Dominio : "usa evaluateVersionAccess"
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:64-159](file://src/lib/kh-domain-core.mjs#L64-L159)
- [kh-catalog-core.mjs:235-255](file://src/lib/kh-catalog-core.mjs#L235-L255)
- [kh-grant-core.mjs:361-382](file://src/lib/kh-grant-core.mjs#L361-L382)
- [kh-backfill-core.mjs:47-49](file://src/lib/kh-backfill-core.mjs#L47-L49)
- [kh-ecosistema-core.mjs:244-255](file://src/lib/kh-ecosistema-core.mjs#L244-L255)

**Fuentes de sección**
- [kh-grant-core.mjs:340-404](file://src/lib/kh-grant-core.mjs#L340-L404)
- [kh-catalog-core.mjs:235-255](file://src/lib/kh-catalog-core.mjs#L235-L255)
- [kh-backfill-core.mjs:35-118](file://src/lib/kh-backfill-core.mjs#L35-L118)
- [kh-ecosistema-core.mjs:230-284](file://src/lib/kh-ecosistema-core.mjs#L230-L284)

## Análisis de dependencias

Las dependencias principales son:

- `kh-domain-core.mjs` es el módulo central de políticas.
- `kh-grant-core.mjs` depende de `evaluateVersionAccess`.
- `kh-catalog-core.mjs` depende de `compareSemver` y `evaluateReleaseReadiness`.
- `kh-backfill-core.mjs` depende de `defaultVersionScopeForResourceType`.
- `kh-ecosistema-core.mjs` depende de `evaluateVersionAccess`.
- Los esquemas de Strapi definen las relaciones y restricciones de integridad.

```mermaid
graph LR
Dominio["kh-domain-core.mjs"] --> Grant["kh-grant-core.mjs"]
Dominio --> Catalogo["kh-catalog-core.mjs"]
Dominio --> Ecosistema["kh-ecosistema-core.mjs"]
Dominio --> Backfill["kh-backfill-core.mjs"]
SchemaVersion["version-recurso schema"] --> Dominio
SchemaRecurso["recurso-conocimiento schema"] --> SchemaVersion
SchemaActivo["activo-conocimiento schema"] --> SchemaVersion
SchemaConcesion["concesion-acceso schema"] --> Dominio
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:1-37](file://src/lib/kh-domain-core.mjs#L1-L37)
- [kh-grant-core.mjs:361-382](file://src/lib/kh-grant-core.mjs#L361-L382)
- [kh-catalog-core.mjs:246-255](file://src/lib/kh-catalog-core.mjs#L246-L255)
- [kh-backfill-core.mjs:47-49](file://src/lib/kh-backfill-core.mjs#L47-L49)
- [kh-ecosistema-core.mjs:244-255](file://src/lib/kh-ecosistema-core.mjs#L244-L255)
- [schema.json (version-recurso):1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json (recurso-conocimiento):175-192](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L175-L192)
- [schema.json (activo-conocimiento):14-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L14-L24)
- [schema.json (concesion-acceso):41-115](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L41-L115)

**Fuentes de sección**
- [kh-domain-core.mjs:1-37](file://src/lib/kh-domain-core.mjs#L1-L37)
- [kh-grant-core.mjs:361-382](file://src/lib/kh-grant-core.mjs#L361-L382)
- [kh-catalog-core.mjs:246-255](file://src/lib/kh-catalog-core.mjs#L246-L255)
- [kh-backfill-core.mjs:47-49](file://src/lib/kh-backfill-core.mjs#L47-L49)
- [kh-ecosistema-core.mjs:244-255](file://src/lib/kh-ecosistema-core.mjs#L244-L255)

## Consideraciones de rendimiento

Las operaciones de versión están diseñadas para ser baratas:

- `parseSemver` realiza una expresión regular simple sobre una cadena corta.
- `compareSemver` compara tres números enteros.
- `evaluateVersionAccess` opera sobre estructuras pequeñas y devuelve resultados tempranos.
- El catálogo ordena versiones publicadas por semver, pero el número de versiones por recurso suele ser pequeño.
- Las concesiones se iteran hasta encontrar la primera que concede acceso.

Recomendaciones operativas:

- Evitar crear versiones duplicadas o innecesarias.
- Mantener `version_inicial` consistente con la política comercial.
- Usar `minor_updates` cuando el contenido evoluciona sin romper compatibilidad mayor.
- Usar `fixed_version` cuando la reproducibilidad técnica es crítica.
- Documentar cambios en `release_readiness` antes de publicar.

[Esta sección proporciona orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Problema: un estudiante queda bloqueado tras actualizar a 1.2.1

Causa probable:

- La concesión usaba `fixed_version` con `version_inicial = 1.2.0`.
- La versión objetivo es `1.2.1`.
- `evaluateVersionAccess` devuelve `fixed_version_mismatch`.

Solución:

- Verificar `version_scope` de la concesión.
- Si se desea permitir parches, usar `minor_updates`.
- No reescribir la versión `1.2.0`; crear una nueva versión `1.2.1` con semver válido.

### Problema: un recurso aparece como proximamente

Causa probable:

- Faltan activos privados obligatorios.
- La versión vigente no está publicada.
- La oferta está pausada o en preventa.

Solución:

- Adjuntar activos privados con `storage_driver = private_fs` y `ruta_privada` válida.
- Publicar la versión vigente.
- Cambiar la oferta a `disponible`.

### Problema: time_boxed niega acceso inesperadamente

Causa probable:

- `expira_at` ya pasó.
- O bien falta `expira_at` y el sistema devuelve `time_boxed_missing_expiry`.

Solución:

- Actualizar `expira_at`.
- Verificar `version_scope_base`.
- Confirmar que `version_scope_base` permite la versión objetivo.

### Advertencia sobre rollback sin pérdida de matrícula

No se debe modificar una versión ya consumida. En su lugar:

- Archivar la versión problemática.
- Publicar una nueva versión con semver mayor.
- Ajustar `version_scope` en nuevas concesiones.
- Mantener las concesiones históricas intactas.
- Registrar el motivo de retiro de seguridad o calidad.

### Auditoría de cambios de versión

Lo mínimo que debe conservarse:

- `semver` inmutable.
- `titulo_version`.
- `changelog` o notas de cambio.
- `publicada_at`.
- `es_vigente`.
- `motivo_retiro_seguridad` cuando aplica.
- Relación con `activo-conocimiento`.
- Relación con `concesiones_iniciales`.

Estos campos permiten reconstruir qué vio un estudiante en un momento dado y por qué cambió su acceso.

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [lifecycles.ts (version-recurso):10-74](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L10-L74)
- [schema.json (version-recurso):23-65](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L23-L65)

## Conclusión

La política de versionado semver de este sistema combina tres ideas fuertes:

1. **Semver como contrato**, no solo como etiqueta.
2. **Inmutabilidad como garantía**, para que una matrícula histórica siga siendo válida.
3. **Alcance explícito**, donde `fixed_version`, `minor_updates`, `all_versions` y `time_boxed` comunican claramente cuánto puede evolucionar el recurso para un estudiante.

`parseSemver`, `compareSemver` y `defaultVersionScopeForResourceType` son la base técnica. `evaluateVersionAccess` traduce esa base en decisiones seguras. `version-recurso` protege el pasado. `concesion-acceso` registra el derecho presente. Y `evaluateReleaseReadiness` comunica el estado futuro al usuario.

Operar con esta política significa publicar versiones nuevas, no reescribir versiones antiguas; definir `version_scope` con intención; y registrar motivos cuando se archiva o retira contenido.

## Apéndices

### Resumen rápido de version_scope

| `version_scope` | ¿Qué permite? | ¿Cuándo es seguro? | ¿Cuándo es restrictivo? |
|---|---|---|---|
| `fixed_version` | Solo la versión exacta de `version_inicial`. | Planos, kits técnicos y entregables que requieren reproducibilidad absoluta. | Cualquier parche o mejora menor rompe el acceso. |
| `minor_updates` | Misma rama mayor y versiones mayores o iguales. | Guías, protocolos y formatos que reciben correcciones menores. | Salta a una nueva rama mayor o retrocede a una versión menor. |
| `all_versions` | Cualquier versión publicada. | Derechos comerciales que compran el catálogo completo. | Puede exponer cambios mayores no previstos por el estudiante. |
| `time_boxed` | Rango semántico dentro de un plazo. | Accesos temporales con fecha de expiración clara. | Falta `expira_at` o la fecha ya venció. |

[Esta sección resume conceptos ya analizados y no añade análisis nuevo de archivos específicos.]