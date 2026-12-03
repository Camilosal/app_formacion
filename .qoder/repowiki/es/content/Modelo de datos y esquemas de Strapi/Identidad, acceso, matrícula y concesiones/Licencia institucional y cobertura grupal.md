# Licencia institucional y cobertura grupal

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/mi-aprendizaje/licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [src/pages/api/operacion/licencias.ts](file://src/pages/api/operacion/licencias.ts)
- [src/lib/kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts](file://strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts)
- [strapi/src/api/licencia-institucional/services/licencia-institucional.ts](file://strapi/src/api/licencia-institucional/services/licencia-institucional.ts)
- [src/pages/mi-aprendizaje/licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [src/lib/kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con licencias institucionales](#estructura-del-proyecto-relacionada-con-licencias-institucionales)
3. [Modelo de licencia institucional](#modelo-de-licencia-institucional)
4. [Componentes principales](#componentes-principales)
5. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
6. [Análisis detallado por componente](#análisis-detallado-por-componente)
7. [Análisis de dependencias](#análisis-de-dependencias)
8. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
9. [Guía de solución de problemas](#guía-de-solución-de-problemas)
10. [Conclusión](#conclusión)

## Introducción

Una **licencia institucional** es un convenio organizacional que otorga acceso grupal a recursos educativos sin exigir una compra individual por estudiante. En este sistema, la licencia define:

- La organización o institución titular.
- El tipo de entidad: educativa, SENA/gremio, empresa o colectivo rural.
- Un cupo máximo de asientos activos.
- Los recursos vinculados al convenio.
- Las cohortes o ediciones asociadas.
- La vigencia desde y hasta.
- El estado operativo: activa, pausada, expirada o revocada.
- Los coordinadores autorizados por `subjectKey` o correo electrónico.
- Los asientos asignados a estudiantes o programas completos.

El objetivo técnico de esta documentación es explicar cómo se resuelve la cobertura para un `subject_key`, cómo interactúa el portal `mi-aprendizaje` con `/api/mi-aprendizaje/licencias`, cómo opera el panel administrativo en `/api/operacion/licencias`, cómo se relaciona con ofertas comerciales y concesiones individuales, y qué reglas aplican al renovar, revocar o mantener datos institucionales.

La licencia no reemplaza la matrícula ni el certificado; actúa como origen de activación de acceso a recursos mediante una concesión de acceso derivada del evento `grant.activated`.

## Estructura del proyecto relacionada con licencias institucionales

El sistema tiene dos planos separados:

| Plano | Responsable | Ubicación principal |
|---|---|---|
| Portal de aprendizaje | BFF Astro con rutas SSR | `src/pages/api/mi-aprendizaje/licencias.ts` y `src/pages/mi-aprendizaje/licencias.astro` |
| Panel de operación | BFF Astro protegido por sesión de operador | `src/pages/api/operacion/licencias.ts` |
| Modelo de dominio | Strapi sobre PostgreSQL | `strapi/src/api/licencia-institucional/*` |
| Núcleo de licencias | Módulo ESM compartido | `src/lib/kh-licencias-core.mjs` |
| Concesiones de acceso | Núcleo de dominio de concesiones | `src/lib/kh-grant-core.mjs` |

```mermaid
graph TB
Estudiante["Estudiante autenticado"] --> MiAprendizaje["Vista /mi-aprendizaje/licencias.astro"]
MiAprendizaje --> ApiMiAprendizaje["/api/mi-aprendizaje/licencias.ts"]
Operador["Operador Hub"] --> ApiOperacion["/api/operacion/licencias.ts"]
ApiMiAprendizaje --> CoreLicencias["kh-licencias-core.mjs"]
ApiOperacion --> CoreLicencias
ApiMiAprendizaje --> StrapiLicencias["Strapi licencias-institucionales"]
ApiOperacion --> StrapiLicencias
ApiMiAprendizaje --> StrapiMatriculas["Strapi matriculas"]
ApiMiAprendizaje --> StrapiCertificados["Strapi certificados"]
ApiOperacion --> StrapiMatriculas
ApiOperacion --> StrapiCertificados
ApiMiAprendizaje --> Concesiones["concesiones-acceso/procesar-evento"]
ApiOperacion --> Concesiones
Concesiones --> GrantCore["kh-grant-core.mjs"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [src/pages/api/operacion/licencias.ts:21-60](file://src/pages/api/operacion/licencias.ts#L21-L60)
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/pages/mi-aprendizaje/licencias.astro:1-281](file://src/pages/mi-aprendizaje/licencias.astro#L1-L281)

## Modelo de licencia institucional

El content-type `licencia-institucional` almacena el convenio institucional como un registro sin borrador ni publicación. Los campos más relevantes son:

| Campo | Tipo | Propósito |
|---|---|---|
| `codigo` | string único | Identificador público del convenio institucional. |
| `organizacion_nombre` | string requerido | Nombre de la institución u organización titular. |
| `organizacion_nit_o_ref` | string opcional | Referencia fiscal o administrativa de la organización. |
| `tipo_entidad` | enumeración | Clasificación institucional: educativa, sena_gremio, empresa, colectivo_rural. |
| `codigo_redencion_hash` | string único | Hash SHA-256 del código de redención; el valor legible no se guarda. |
| `codigo_cola` | string | Cola derivada del código de redención. |
| `cupo_maximo` | entero mínimo 1 | Límite de asientos activos permitidos. |
| `cupos_usados` | entero mínimo 0 | Contador de asientos activos actualizado tras asignar o revocar. |
| `recursos` | relación muchos a muchos | Recursos de conocimiento cubiertos por el convenio. |
| `ediciones` | relación muchos a muchos | Cohortes o ediciones vinculadas al convenio. |
| `vigencia_desde` | datetime | Inicio de vigencia del convenio. |
| `vigencia_hasta` | datetime | Fin de vigencia del convenio. |
| `coordinadores_subject_keys_json` | json | Lista de `subjectKey` o correos autorizados como coordinadores. |
| `asientos_json` | json | Lista normalizada de asientos activos, revocados y su historial inmediato. |
| `metadata_json` | json | Metadatos adicionales del convenio. |
| `estado` | enumeración | Estado operativo: activa, pausada, expirada, revocada. |

```mermaid
erDiagram
LICENCIA_INSTITUCIONAL {
string codigo PK
string organizacion_nombre
string organizacion_nit_o_ref
enum tipo_entidad
string codigo_redencion_hash UK
string codigo_cola
integer cupo_maximo
integer cupos_usados
datetime vigencia_desde
datetime vigencia_hasta
json coordinadores_subject_keys_json
json asientos_json
json metadata_json
enum estado
}
RECURSO_CONOCIMIENTO {
string slug
string documentId
}
EDICION_COHORTE {
string documentId
string titulo
}
LICENCIA_INSTITUCIONAL ||--o{ RECURSO_CONOCIMIENTO : "vincula"
LICENCIA_INSTITUCIONAL ||--o{ EDICION_COHORTE : "asocia"
```

**Fuentes del diagrama**
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

**Fuentes de sección**
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

## Componentes principales

### Núcleo de licencias institucionales

El módulo `kh-licencias-core.mjs` centraliza las reglas de dominio:

- Tipos de entidad institucional.
- Estados válidos.
- Generación y hash de códigos de redención.
- Normalización de asientos.
- Evaluación de disponibilidad de cupos.
- Verificación de coordinación institucional.
- Construcción de payloads de concesión institucional.
- Resumen de progreso institucional.

Este núcleo no depende directamente de la sesión del usuario; recibe los parámetros necesarios y devuelve resultados deterministas. Eso permite que tanto `mi-aprendizaje` como `operacion` compartan la misma lógica de negocio.

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### Endpoint `/api/mi-aprendizaje/licencias`

Este endpoint sirve al estudiante y al coordinador institucional dentro del portal de aprendizaje.

| Acción | Método | Autorización | Uso principal |
|---|---|---|---|
| Leer licencias | GET | Sesión de estudiante | Devuelve licencias asignadas y convenios coordinados. |
| Canjear código | POST `redeem` | Sesión de estudiante | Activa un asiento institucional por código. |
| Reporte de evidencias | POST `cohort_evidence` | Coordinador autorizado | Consulta evidencias compartidas por cohorte. |
| Asignar asiento | POST `assign_seat` | Coordinador autorizado | Asigna un cupo a un correo. |
| Revocar asiento | POST `revoke_seat` | Coordinador autorizado | Revoca un asiento activo. |

El flujo de canje valida el código, busca la licencia por hash, evalúa disponibilidad, crea una concesión de acceso, actualiza `asientos_json` y emite un evento de aprendizaje cuando hay `subjectKey`.

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/licencias.ts:21-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L328)

### Endpoint `/api/operacion/licencias`

Este endpoint sirve al panel de operación del Hub. Requiere sesión de operador y restringe operaciones sensibles al rol `superadmin`.

| Acción | Método | Rol requerido | Uso principal |
|---|---|---|---|
| Listar licencias | GET | `superadmin` o `revisor` | Muestra licencias, asientos y resumen de progreso. |
| Crear licencia | POST `create_licencia` | `superadmin` | Crea un convenio institucional con recursos y vigencia. |
| Cambiar estado | POST `set_estado` | `superadmin` | Pausa, expira o revoca un convenio. |
| Asignar asiento | POST `assign_seat` | `superadmin` | Asigna un cupo directo a un correo. |
| Revocar asiento | POST `revoke_seat` | `superadmin` | Revoca un asiento activo. |

Las operaciones de creación validan `organizacion_nombre`, `tipo_entidad`, `cupo_maximo`, recursos publicados y generan un código de redención si no se proporciona.

**Fuentes de sección**
- [src/pages/api/operacion/licencias.ts:21-257](file://src/pages/api/operacion/licencias.ts#L21-L257)

### Vista `mi-aprendizaje/licencias.astro`

La vista renderiza:

- Formulario de canje de código institucional.
- Licencias ya asignadas al estudiante.
- Panel de métricas para coordinadores.
- Formularios de asignación y revocatoria.
- Consulta de evidencias por cohorte.

La vista llama a `/api/mi-aprendizaje/licencias` con acciones `redeem`, `assign_seat`, `cohort_evidence` y `revoke_seat`.

**Fuentes de sección**
- [src/pages/mi-aprendizaje/licencias.astro:1-281](file://src/pages/mi-aprendizaje/licencias.astro#L1-L281)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Estudiante o coordinador"
participant Astro as "Astro API mi-aprendizaje"
participant Core as "kh-licencias-core.mjs"
participant Strapi as "Strapi licencias-institucionales"
participant Concesiones as "concesiones-acceso/procesar-evento"
participant XAPI as "Evento de aprendizaje"
Usuario->>Astro : POST redeem con código
Astro->>Strapi : Buscar licencia por hash
Strapi-->>Astro : Licencia institucional
Astro->>Core : evaluateInstitutionalSeatAvailability
Core-->>Astro : Disponibilidad e idempotencia
Astro->>Concesiones : grant.activated
Concesiones-->>Astro : subjectKey y grantCodigo
Astro->>Strapi : Actualizar asientos_json y cupos_usados
Astro->>XAPI : Emitir accessed con contexto institucional
Astro-->>Usuario : Licencia activada o respuesta idempotente
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

## Análisis detallado por componente

### Resolución de cobertura para un `subject_key`

La resolución de cobertura sigue este orden lógico:

1. Validar la sesión del estudiante.
2. Obtener la licencia institucional correspondiente.
3. Normalizar los asientos existentes.
4. Buscar un asiento activo por `subjectKey` o correo.
5. Validar estado, vigencia desde y vigencia hasta.
6. Comprobar si ya existe un asiento activo para evitar duplicados.
7. Verificar que no se haya alcanzado el cupo máximo.
8. Si no existe, crear la concesión de acceso y actualizar el asiento.

```mermaid
flowchart TD
Inicio["Entrada con subject_key y correo"] --> Sesion["Validar sesión de estudiante"]
Sesion --> BuscarLicencia["Buscar licencia institucional"]
BuscarLicencia --> Estado{"Estado activa?"}
Estado --> |No| ErrorLicencia["Error convenio inactivo"]
Estado --> |Sí| VigenciaDesde{"Vigencia desde válida?"}
VigenciaDesde --> |No| ErrorInicio["Error convenio aún no inicia"]
VigenciaDesde --> |Sí| VigenciaHasta{"Vigencia hasta no expirada?"}
VigenciaHasta --> |No| ErrorExpirada["Error convenio expirado"]
VigenciaHasta --> |Sí| YaAsignado{"Ya existe asiento activo por subject_key o email?"}
YaAsignado --> |Sí| Idempotente["Retornar idempotente"]
YaAsignado --> |No| Cupo{"Cupos usados menores que cupo máximo?"}
Cupo --> |No| ErrorCupo["Error cupo excedido"]
Cupo --> |Sí| Activar["Activar concesión y actualizar asiento"]
Activar --> Fin["Cobertura resuelta"]
ErrorLicencia --> Fin
ErrorInicio --> Fin
ErrorExpirada --> Fin
ErrorCupo --> Fin
```

**Fuentes del diagrama**
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [src/pages/api/mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [src/pages/api/mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)

### Relación entre licencia grupal y concesión individual

La licencia institucional es un contenedor grupal. Cada estudiante puede recibir una **concesión individual** derivada de esa licencia. El sistema usa:

- `licencia: 'institucional'` como origen comercial.
- `origenActivacion: 'paquete'`.
- `reference: INST-{codigo}`.
- `versionScope: all_versions`.
- `expiraAt: vigencia_hasta`.
- `metadata.licencia_tipo: 'institucional'`.

Esto significa que la cobertura grupal no elimina la necesidad de una concesión individual; la convierte en su origen. Cuando un recurso requiere acceso, el sistema debe resolver primero la concesión individual y luego verificar que provenga de una licencia institucional vigente.

```mermaid
classDiagram
class LicenciaInstitucional {
+string codigo
+string organizacion_nombre
+enum tipo_entidad
+integer cupo_maximo
+integer cupos_usados
+datetime vigencia_desde
+datetime vigencia_hasta
+json asientos_json
+enum estado
}
class Asiento {
+string email
+string subjectKey
+string nombre
+enum estado
+string via
+string assignedAt
+string revokedAt
}
class ConcesionIndividual {
+string eventId
+string eventType
+string reference
+string licencia
+string versionScope
+string expiraAt
+object cliente
+object metadata
}
LicenciaInstitucional "1" --> "0..*" Asiento : "contiene"
LicenciaInstitucional "1" --> "0..*" ConcesionIndividual : "activa"
```

**Fuentes del diagrama**
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json:13-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L79)
- [src/lib/kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [src/pages/api/mi-aprendizaje/licencias.ts:137-154](file://src/pages/api/mi-aprendizaje/licencias.ts#L137-L154)
- [src/pages/api/operacion/licencias.ts:212-228](file://src/pages/api/operacion/licencias.ts#L212-L228)

### Interacción con oferta-comercial

El código vincula la licencia institucional con el concepto de oferta mediante:

- `reference: INST-{codigo}`.
- `ofertaCodigo: LIC-INST-{codigo}`.
- `licenciaSnapshot: 'institucional'`.
- `metadata.licencia_codigo` y `metadata.licencia_tipo`.

Esto permite que el motor de concesiones trate la licencia institucional como una oferta comercial institucional. Sin embargo, el archivo analizado no muestra un content-type `oferta-comercial` consumido directamente por `kh-licencias-core.mjs`; la integración ocurre a través del payload de concesión y del identificador `LIC-INST-{codigo}`.

Por lo tanto, la relación con `oferta-comercial` debe interpretarse como:

- La licencia institucional genera un código de oferta institucional.
- La concesión individual registra ese código como referencia comercial.
- El motor de concesiones puede usarlo para deduplicar, auditar y reportar orígenes comerciales.

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)

### Ciclo de vida al renovar o revocar

El ciclo de vida incluye:

| Fase | Acción | Efecto |
|---|---|---|
| Creación | `create_licencia` | Crea convenio, recursos, vigencia, coordinadores y estado `activa`. |
| Canje | `redeem` | Asigna un asiento por código y activa concesión individual. |
| Asignación directa | `assign_seat` | Asigna un asiento por correo desde `mi-aprendizaje` u `operacion`. |
| Reasignación implícita | Re-canje por mismo `subject_key` | Retorna idempotente sin duplicar cupo. |
| Revocatoria | `revoke_seat` | Marca asiento como `revocado`, envía `grant.revoked` y reduce cupos activos. |
| Cambio de estado | `set_estado` | Pausa, expira o revoca el convenio completo. |
| Renovación | Modificar `vigencia_hasta` y volver a `activa` | Extiende vigencia sin cambiar `codigo`. |

La renovación no está implementada como acción explícita en `operacion/licencias.ts`; se realiza actualizando `vigencia_hasta` y restaurando `estado` a `activa`. La evaluación de vigencia se hace en tiempo real durante la resolución de cobertura.

```mermaid
stateDiagram-v2
[*] --> Activa
Activa --> Pausada : "set_estado"
Activa --> Expirada : "set_estado o vigencia_hasta"
Pausada --> Activa : "set_estado"
Expirada --> Activa : "renovar vigencia y reactivar"
Activa --> Revocada : "set_estado"
Revocada --> Activa : "recrear o restaurar convenio"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/licencias.ts:143-157](file://src/pages/api/operacion/licencias.ts#L143-L157)
- [src/lib/kh-licencias-core.mjs:76-102](file://src/lib/kh-licencias-core.mjs#L76-L102)

**Fuentes de sección**
- [src/pages/api/operacion/licencias.ts:143-157](file://src/pages/api/operacion/licencias.ts#L143-L157)
- [src/lib/kh-licencias-core.mjs:76-102](file://src/lib/kh-licencias-core.mjs#L76-L102)

### Retención de datos institucionales

Los datos institucionales incluyen:

- Información de la organización.
- Código de redención solo en forma de hash.
- Código de cola derivado del hash.
- Colectivo de asientos con correo, nombre, `subjectKey`, vía, fechas de asignación y revocatoria.
- Recursos y ediciones vinculadas.
- Metadatos opcionales.

El código de redención legible **no se persiste**. Solo se calcula su hash SHA-256 con prefijo `inst-v1:`. Esto protege el código contra exposición accidental en bases de datos o logs.

Los asientos retienen historial inmediato:

- `assignedAt` al asignar.
- `revokedAt` al revocar.
- `via` indica si fue por código o asignación directa.
- `grantCodigo` vincula el asiento a la concesión individual.

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:20-42](file://src/lib/kh-licencias-core.mjs#L20-L42)
- [src/lib/kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json:31-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L31-L79)

### Errores típicos al resolver cobertura para un `subject_key`

| Código | Estado | Causa |
|---|---|---|
| `license_not_found` | 404 | No se encontró la licencia institucional. |
| `institutional_license_inactive` | 409 | El convenio está pausado, expirado o revocado. |
| `institutional_not_started` | 409 | La vigencia aún no ha comenzado. |
| `institutional_expired` | 409 | La vigencia ya terminó. |
| `institutional_quota_exceeded` | 409 | Se alcanzó el cupo máximo. |
| `invalid_institutional_code` | 404 | El código de redención no corresponde a ninguna licencia. |
| `coordinator_forbidden` | 403 | El usuario no es coordinador autorizado. |
| `JSON inválido` | 400 | El cuerpo de la petición no es JSON válido. |
| `Acción no soportada` | 400 | El campo `action` no está implementado. |

Estos errores deben manejarse en el frontend mostrando mensajes claros al estudiante y al coordinador, y evitando recargas innecesarias cuando la respuesta es idempotente.

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:72-142](file://src/lib/kh-licencias-core.mjs#L72-L142)
- [src/pages/api/mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [src/pages/api/operacion/licencias.ts:79-141](file://src/pages/api/operacion/licencias.ts#L79-L141)

## Análisis de dependencias

```mermaid
graph LR
MiAprendizajeApi["/api/mi-aprendizaje/licencias.ts"] --> Core["kh-licencias-core.mjs"]
OperacionApi["/api/operacion/licencias.ts"] --> Core
MiAprendizajeApi --> Strapi["Strapi licencias-institucionales"]
OperacionApi --> Strapi
MiAprendizajeApi --> Concesiones["concesiones-acceso/procesar-evento"]
OperacionApi --> Concesiones
Concesiones --> GrantCore["kh-grant-core.mjs"]
MiAprendizajeView["mi-aprendizaje/licencias.astro"] --> MiAprendizajeApi
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/licencias.ts:1-13](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L13)
- [src/pages/api/operacion/licencias.ts:1-16](file://src/pages/api/operacion/licencias.ts#L1-L16)
- [src/pages/mi-aprendizaje/licencias.astro:1-10](file://src/pages/mi-aprendizaje/licencias.astro#L1-L10)

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [src/pages/api/operacion/licencias.ts:1-257](file://src/pages/api/operacion/licencias.ts#L1-L257)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación controlada: 100 registros para licencias y 250 para matrículas y certificados.
- Las tres consultas principales se ejecutan en paralelo con `Promise.all`.
- La normalización de asientos es lineal respecto al número de asientos.
- La búsqueda de asiento activo por `subjectKey` o correo es lineal dentro de `asientos_json`.
- El conteo de cupos activos se recalcula al actualizar `cupos_usados`.
- El evento de aprendizaje se emite con `.catch(() => {})`, por lo que un fallo no bloquea la activación del asiento.
- La consulta de evidencias itera por páginas hasta completar el total devuelto por Strapi.

Recomendaciones:

- Monitorear el tamaño de `asientos_json` por licencia.
- Evitar llamadas repetidas sin caché local cuando la página se refresca tras canje exitoso.
- Limitar el número de recursos vinculados por licencia si el payload de concesión crece demasiado.
- Registrar errores de `emitLearningEvent` en un canal de auditoría si se necesita trazabilidad completa.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| El estudiante ve “Código institucional no encontrado” | El hash no coincide con ninguna licencia. | Verificar `codigo_redencion_hash` y limpiar espacios antes de enviar. |
| El estudiante ve “Convenio institucional aún no inicia su vigencia” | `vigencia_desde` es futura. | Ajustar `vigencia_desde` o esperar la fecha. |
| El estudiante ve “Convenio institucional ya expiró” | `vigencia_hasta` es pasada. | Renovar vigencia y reactivar el convenio. |
| El estudiante ve “Se alcanzó el tope de N cupos activos” | `cupos_usados` llegó a `cupo_maximo`. | Revocar asientos inactivos o aumentar el cupo. |
| El coordinador no puede asignar un asiento | Falta autorización por `subjectKey` o correo. | Agregar el `subjectKey` o correo a `coordinadores_subject_keys_json`. |
| La revocatoria no quita acceso inmediatamente | La concesión individual aún no procesó `grant.revoked`. | Verificar el procesamiento de concesiones y reintentar. |
| El reporte de evidencias está vacío | No hay eventos `iwagranja.commitment.evidence` procesados para esa cohorte. | Confirmar sincronización y filtrado por `referencia`. |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/licencias.ts:108-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L328)
- [src/pages/api/operacion/licencias.ts:79-257](file://src/pages/api/operacion/licencias.ts#L79-L257)
- [src/lib/kh-licencias-core.mjs:66-155](file://src/lib/kh-licencias-core.mjs#L66-L155)

## Conclusión

La licencia institucional es un modelo híbrido entre convenio grupal y activación individual. Define el ámbito, la vigencia, el cupo y los recursos, pero la cobertura final para un `subject_key` se materializa mediante una concesión individual derivada de `grant.activated`. El endpoint `mi-aprendizaje` expone la experiencia del estudiante y del coordinador institucional, mientras que `operacion` expone la administración completa del convenio. La prioridad entre licencia grupal y concesión individual se resuelve evaluando primero la licencia institucional vigente y luego verificando la existencia de un asiento activo o una concesión individual vinculada. La renovación se hace modificando vigencia y estado; la revocatoria marca el asiento como revocado y notifica la revocatoria de la concesión individual. Los datos institucionales se retienen con protección del código de redención y con historial inmediato de asignación y revocatoria.

[Esta sección resume hallazgos sin analizar archivos específicos.]