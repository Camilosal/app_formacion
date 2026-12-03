# Identidad, acceso, matrícula y concesiones

<cite>
**Archivos referenciados en este documento**
- [schema.json (estudiante)](file://strapi/src/api/estudiante/content-types/estudiante/schema.json)
- [schema.json (matricula)](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json (licencia-institucional)](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [schema.json (coleccion-usuario)](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json)
- [ADR-002 identidad y concesiones](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md)
- [ADR-002 histórico sin identidad paralela](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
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

Este documento describe el modelo de dominio que separa cuatro conceptos que suelen confundirse:

- **Identidad estudiantil:** `estudiante` es un registro estable con `subject_key`, datos personales, metadatos y relaciones hacia matrículas y concesiones. No es una cuenta con contraseña local.
- **Matrícula:** `matricula` vincula temporal o permanentemente a un estudiante con un programa y, cuando aplica, una edición, además de registrar estado académico, progreso, asistencia y certificados.
- **Concesión de acceso:** `concesion-acceso` es el derecho efectivo e independiente sobre un recurso u oferta, con política de versión congelada, instantánea comercial y fechas válidas. Su relación con `matricula` es opcional y N:1 desde la concesión.
- **Cobertura institucional y colección personal:** `licencia-institucional` cubre cupos organizacionales; `coleccion-usuario` organiza favoritos y colecciones privadas sin otorgar derechos de acceso.

El sistema opera como dos despliegues independientes: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. La identidad final vive en `app_reservas`; `formacion_strapi` adopta `subject_key` como identidad delegada estable y emite concesiones idempotentes.

## Estructura del proyecto

Los esquemas relevantes están declarados como content-types de Strapi bajo `strapi/src/api/<nombre>/content-types/<nombre>/schema.json`. Los controladores web expuestos por el BFF Astro se encuentran en `src/pages/api/integrations/reservas/` y los orquestadores en `src/lib/`.

```mermaid
graph TB
subgraph "BFF Astro"
WebHooks["Webhooks de reservas<br/>access-grant.ts / enrollment.ts"]
MiBiblioteca["Mi Biblioteca<br/>mi-biblioteca.ts"]
MisCursos["Mis Cursos<br/>mis-cursos.ts"]
Handler["Orquestador<br/>reservas-grant-handler.ts"]
Sync["Sincronización<br/>reservas-sync.ts"]
ACL["ACL descargas<br/>downloads-acl.mjs"]
end
subgraph "Strapi PostgreSQL"
Estudiante["estudiante"]
Matricula["matricula"]
Concesion["concesion-acceso"]
Licencia["licencia-institucional"]
Coleccion["coleccion-usuario"]
end
WebHooks --> Handler
Handler --> Concesion
Handler --> Matricula
Handler --> Estudiante
MiBiblioteca --> Concesion
MiBiblioteca --> Matricula
MisCursos --> Matricula
Sync --> Concesion
Sync --> Matricula
ACL --> Matricula
Licencia --> Concesion
Coleccion --> Estudiante
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [schema.json (estudiante):1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json (licencia-institucional):1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

## Componentes principales

### Identidad estudiantil

`estudiante` representa la identidad única del estudiante en el Hub. Sus atributos clave son:

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `nombre` | string | requerido | Nombre visible del estudiante. |
| `subject_key` | string | único | Identificador interno estable que no cambia al actualizar correo ni otros datos externos. |
| `email` | email | requerido y único | Contacto principal; no es la única llave de titularidad. |
| `telefono` | string | opcional | Teléfono de contacto. |
| `documento_tipo` | string | opcional | Tipo de documento legal. |
| `documento_numero` | string | opcional | Número de documento legal. |
| `reservas_user_id` | string | opcional | Identificador externo de Reservas para resolución prioritaria. |
| `reservas_cliente_id` | string | opcional | Identificador externo de cliente de Reservas. |
| `iwagranja_user_id` | string | opcional | Identificador externo de IwaGranja. |
| `twenty_contact_id` | string | opcional | Referencia externa adicional. |
| `entitlements_json` | json | opcional | Derechos consolidados recibidos por SSO u otro canal. |
| `metadata` | json | opcional | Metadatos operativos. |
| `matriculas` | relación oneToMany | apuntando a `matricula` | Historial académico. |
| `concesiones` | relación oneToMany | apuntando a `concesion-acceso` | Derechos efectivos. |

La identidad delegada evita fusionar automáticamente identidades duplicadas cuando coinciden `email` pero difieren `reservas_user_id` o `iwagranja_user_id`. En ese caso, el evento debe marcarse como revisión operativa.

**Fuentes de sección**
- [schema.json (estudiante):1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)
- [ADR-002 identidad y concesiones:11-21](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L11-L21)

### Matrícula académica

`matricula` es la inscripción de un estudiante a un programa o edición. No es sinónimo de derecho de descarga; puede existir sin concesión activa mientras se conserva el historial académico.

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `codigo` | string | requerido y único | Código legible de la matrícula. |
| `estudiante` | manyToOne | apuntando a `estudiante` | Titular académico. |
| `programa` | manyToOne | apuntando a `programa` | Programa de aprendizaje. |
| `edicion` | manyToOne | opcional | Cohorte o edición específica. |
| `estado` | enumeración | default `activa` | Estado académico: pendiente pago, activa, completada, expirada, revocada, en revisión. |
| `origen_activacion` | enumeración | default `gratis` | Origen: gratis, pago_reservas, suscripcion_iwagranja, codigo_bono, beca_admin. |
| `referencia_externa` | string | opcional | Referencia del sistema origen. |
| `progreso_pct` | integer | 0 a 100 | Progreso acumulado. |
| `asistencia_confirmada_at` | datetime | opcional | Marca de confirmación presencial o virtual. |
| `completada_at` | datetime | opcional | Fecha de finalización académica. |
| `qr_token` | string | único | Token asociado a asistencia o verificación. |
| `metadata` | json | opcional | Metadatos operativos. |
| `progresos` | oneToMany | apuntando a `progreso-leccion` | Detalle por lección. |
| `entregas` | oneToMany | apuntando a `entrega-practica` | Entregas prácticas. |
| `certificado` | oneToOne | opcional | Certificado emitido. |
| `concesiones` | oneToMany | apuntando a `concesion-acceso` | Derechos que respaldan esta matrícula. |

Una matrícula identificada por `(estudiante, programa, edicion)` o `(estudiante, programa)` no pierde progreso ni certificado por revocar una sola concesión. El acceso académico efectivo requiere al menos una concesión válida.

**Fuentes de sección**
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [ADR-002 identidad y concesiones:22-34](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L22-L34)

### Concesión de acceso

`concesion-acceso` es el registro maestro de derechos efectivos. Cada fila congela condiciones comerciales, versión inicial y alcance de versiones.

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `codigo` | string | requerido y único | Código de la concesión. |
| `subject_key` | string | requerido | Identidad delegada del titular. |
| `estudiante` | manyToOne | opcional | Relación directa con identidad. |
| `recurso` | manyToOne | opcional | Recurso de conocimiento concedido. |
| `oferta` | manyToOne | opcional | Oferta comercial vinculada. |
| `version_inicial_ref` | manyToOne | opcional | Versión de referencia inicial. |
| `matricula` | manyToOne | opcional | Matrícula académica asociada. |
| `edicion` | manyToOne | opcional | Edición o cohorte. |
| `qr_token` | string | único | Token de verificación. |
| `asistencia_confirmada_at` | datetime | opcional | Marca de asistencia. |
| `checkin_metadata_json` | json | opcional | Metadatos de checkin. |
| `evento_inbox` | manyToOne | opcional | Evento de entrada idempotente. |
| `estado` | enumeración | default `pendiente` | Pendiente, activo, expirado, suspendido, revocado. |
| `origen_activacion` | enumeración | requerido | Origen de activación. |
| `referencia_externa` | string | opcional | Referencia del sistema origen. |
| `origin_dedup_key` | string | requerido y único | Clave de deduplicación efectiva. |
| `oferta_codigo` | string | opcional | Código de oferta congelado. |
| `version_inicial` | string | opcional | Versión congelada al adquirir. |
| `version_scope` | enumeración | requerido | fixed_version, minor_updates, all_versions, time_boxed. |
| `version_scope_base` | enumeración | opcional | Base semántica de versión. |
| `licencia_snapshot` | string | opcional | Instantánea contractual. |
| `otorgado_at` | datetime | requerido | Inicio de vigencia. |
| `expira_at` | datetime | opcional | Fin de vigencia. |
| `revocado_at` | datetime | opcional | Fecha de revocación. |
| `motivo_revocacion` | text | opcional | Justificación de revocación. |
| `condiciones_comerciales_json` | json | opcional | Condiciones congeladas. |

Las políticas de versión son:

| Política | Comportamiento |
|---|---|
| `fixed_version` | Acceso solo a la versión adquirida. |
| `minor_updates` | Acceso a la versión adquirida y posteriores de la misma versión mayor mediante comparación semver. |
| `all_versions` | Acceso a todas las versiones autorizadas mientras la concesión esté vigente. |
| `time_boxed` | Acceso durante ventana temporal explícita; debe acompañarse de `expira_at` y `version_scope_base`. |

La deduplicación usa `origin_dedup_key`, construido a partir de `origen_activacion`, `referencia_externa`, `oferta_codigo`, `subject_key` y `recurso_id`. Esto impide duplicar concesiones ante eventos repetidos o fuera de orden.

**Fuentes de sección**
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [ADR-002 identidad y concesiones:36-47](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L36-L47)

### Licencia institucional

`licencia-institucional` modela convenios organizacionales con cupo máximo, recursos y ediciones asociados, coordinación por `subject_key` y estados contractuales.

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `codigo` | string | requerido y único | Código del convenio. |
| `organizacion_nombre` | string | requerido | Nombre de la organización. |
| `organizacion_nit_o_ref` | string | opcional | NIT o referencia fiscal. |
| `tipo_entidad` | enumeración | default `educativa` | Educativa, sena_gremio, empresa, colectivo_rural. |
| `codigo_redencion_hash` | string | único | Hash de redención híbrido. |
| `codigo_cola` | string | opcional | Cola administrativa. |
| `cupo_maximo` | integer | requerido, mínimo 1 | Cupo total autorizado. |
| `cupos_usados` | integer | default 0 | Cupos consumidos. |
| `recursos` | manyToMany | opcional | Recursos cubiertos. |
| `ediciones` | manyToMany | opcional | Ediciones cubiertas. |
| `vigencia_desde` | datetime | opcional | Inicio de vigencia contractual. |
| `vigencia_hasta` | datetime | opcional | Fin de vigencia contractual. |
| `coordinadores_subject_keys_json` | json | opcional | Coordinadores institucionales. |
| `asientos_json` | json | opcional | Asientos administrativos. |
| `metadata_json` | json | opcional | Metadatos contractuales. |
| `estado` | enumeración | default `activa` | Activa, pausada, expirada, revocada. |

Esta entidad no otorga acceso directo; habilita la creación de concesiones o matrículas según reglas de cupo y vigencia.

**Fuentes de sección**
- [schema.json (licencia-institucional):1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

### Colección de usuario

`coleccion-usuario` es una capa de presentación y organización personal. No otorga derechos de acceso.

| Campo | Tipo | Restricción | Propósito |
|---|---|---|---|
| `nombre` | string | requerido | Nombre de la colección. |
| `slug` | string | requerido | Identificador legible. |
| `descripcion` | text | opcional | Descripción pública interna. |
| `es_favoritos` | boolean | default false | Marcador de favoritos. |
| `subject_key` | string | requerido | Titular de la colección. |
| `orden` | integer | default 0 | Orden visual. |
| `estudiante` | manyToOne | opcional | Relación con identidad. |
| `recursos` | manyToMany | opcional | Recursos guardados. |

La colección se consolida desde concesiones válidas y matrículas activas, pero su contenido puede contener recursos sin acceso real si la concesión correspondiente expira o revoca.

**Fuentes de sección**
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

## Vista general de la arquitectura

El flujo de concesión comienza en `app_reservas`, firma el webhook con HMAC, llega al BFF Astro, valida la solicitud canónica, invoca el servicio de Strapi y actualiza concesiones, matrículas y notificaciones.

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant Astro as "BFF Astro"
participant Handler as "reservas-grant-handler.ts"
participant Strapi as "Strapi concesiones-acceso"
participant DB as "PostgreSQL"
participant Email as "Correo y notificaciones"
Reservas->>Astro : POST access-grant o enrollment
Astro->>Handler : Delegar webhook
Handler->>Handler : verifyCanonicalRequest()
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi->>DB : Insertar o rechazar origin_dedup_key
DB-->>Strapi : Concesión creada o duplicada
Strapi-->>Handler : Resultado idempotente
Handler->>Email : Enviar enlace mágico y bienvenida
Handler-->>Reservas : Estado de matrícula y concesión
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Análisis detallado por componente

### Modelo entidad-relación

```mermaid
erDiagram
ESTUDIANTE {
string subject_key PK
string email UK
string nombre
string telefono
string reservas_user_id
string reservas_cliente_id
string iwagranja_user_id
string twenty_contact_id
json entitlements_json
json metadata
}
MATRICULA {
string codigo PK
string qr_token UK
string estado
string origen_activacion
string referencia_externa
int progreso_pct
datetime asistencia_confirmada_at
datetime completada_at
json metadata
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string qr_token UK
string estado
string origen_activacion
string referencia_externa
string origin_dedup_key UK
string oferta_codigo
string version_inicial
string version_scope
string version_scope_base
string licencia_snapshot
datetime otorgado_at
datetime expira_at
datetime revocado_at
text motivo_revocacion
json condiciones_comerciales_json
}
LICENCIA_INSTITUCIONAL {
string codigo PK
string organizacion_nombre
string organizacion_nit_o_ref
string tipo_entidad
string codigo_redencion_hash UK
string codigo_cola
int cupo_maximo
int cupos_usados
datetime vigencia_desde
datetime vigencia_hasta
json coordinadores_subject_keys_json
json asientos_json
json metadata_json
string estado
}
COLECCION_USUARIO {
string nombre
string slug
string descripcion
boolean es_favoritos
string subject_key
int orden
}
ESTUDIANTE ||--o{ MATRICULA : "inscribe"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "titular"
ESTUDIANTE ||--o{ COLECCION_USUARIO : "posee"
MATRICULA ||--o{ CONCESION_ACCESO : "respalda"
LICENCIA_INSTITUCIONAL ||--o{ CONCESION_ACCESO : "habilita cupo"
```

**Fuentes del diagrama**
- [schema.json (estudiante):1-68](file://strapi/src/api/estudiante/content-types/estudiante/schema.json#L1-L68)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [schema.json (licencia-institucional):1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

### Ciclo de vida de una concesión

```mermaid
stateDiagram-v2
[*] --> Pendiente : "webhook recibido"
Pendiente --> Activo : "pago o aprobación válidos"
Pendiente --> Expirado : "sin validación antes de expirar"
Activo --> Expirado : "llega expira_at"
Activo --> Suspendido : "bloqueo temporal"
Activo --> Revocado : "reembolso, fraude o causa legal"
Suspendido --> Activo : "desbloqueo"
Suspendido --> Revocado : "decisión definitiva"
Expirado --> Activo : "renovación válida"
Revocado --> Activo : "reactivación permitida por nueva adquisición"
Expirado --> [*] : "retiro conforme a retención"
Revocado --> [*] : "conservación histórica según auditoría"
```

**Fuentes del diagrama**
- [schema.json (concesion-acceso):75-134](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L134)
- [ADR-002 identidad y concesiones:43-47](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L43-L47)

### Políticas de versión

```mermaid
flowchart TD
Inicio(["Evaluar versión"]) --> Politica{"¿Política de versión?"}
Politica --> |"fixed_version"| Fijada["Permitir solo version_inicial"]
Politica --> |"minor_updates"| Menor["Comparar semver<br/>permitir mayores dentro de la misma versión menor"]
Politica --> |"all_versions"| Todas["Permitir todas las versiones autorizadas mientras esté vigente"]
Politica --> |"time_boxed"| Temporal["Verificar expira_at<br/>y aplicar version_scope_base"]
Fijada --> VerificarVigencia{"¿Dentro de vigencia?"}
Menor --> VerificarVigencia
Todas --> VerificarVigencia
Temporal --> VerificarVigencia
VerificarVigencia --> |Sí| Permitir["Acceso permitido"]
VerificarVigencia --> |No| Denegar["Acceso denegado"]
```

**Fuentes del diagrama**
- [schema.json (concesion-acceso):104-125](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L104-L125)
- [ADR-002 identidad y concesiones:36-41](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L36-L41)

### Resolución de identidad y conflicto de correo

```mermaid
flowchart TD
Entrada(["Evento de identidad"]) --> BuscarID{"¿reservas_user_id o reservas_cliente_id o iwagranja_user_id?"}
BuscarID --> |Sí| BuscarExterno["Buscar estudiante por ID externo"]
BuscarID --> |No| BuscarEmail["Buscar estudiante por email normalizado"]
BuscarExterno --> Coincide{"¿Coincide con email existente?"}
BuscarEmail --> TieneOtroID{"¿Email existe pero ID externo distinto?"}
Coincide --> |Sí| UsarEstudiante["Usar estudiante existente"]
Coincide --> |No| CrearEstudiante["Crear estudiante nuevo"]
TieneOtroID --> |Sí| MarcarRevision["Marcar evento como revisión operativa"]
TieneOtroID --> |No| UsarEstudiante
UsarEstudiante --> Continuar["Continuar con concesión o matrícula"]
CrearEstudiante --> Continuar
MarcarRevision --> Escalar["Escalar a soporte u operación"]
```

**Fuentes del diagrama**
- [ADR-002 identidad y concesiones:13-21](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L13-L21)

### Sincronización con reservas

La sincronización de recursos y ediciones hacia reservas calcula disponibilidad, precio, comisión, marca, modalidad y metadatos. Si falta el token de sincronización, la operación se omite de forma segura.

```mermaid
flowchart TD
Inicio(["Sincronizar recurso o programa"]) --> Token{"¿RESERVAS_SYNC_TOKEN presente?"}
Token --> |No| Omitir["Retornar omitido por token faltante"]
Token --> |Sí| LeerRecurso["Leer recurso, oferta y edición"]
LeerRecurso --> Readiness["Evaluar release_readiness"]
Readiness --> Slug{"¿reservas_recurso_slug disponible?"}
Slug --> |No| Saltar["Saltar por slug faltante"]
Slug --> |Sí| ConstruirPayload["Construir payload de sync"]
ConstruirPayload --> LlamarAPI["POST admin/recursos/sync"]
LlamarAPI --> ActualizarStrapi["Actualizar sincronizado_reservas_at"]
ActualizarStrapi --> Resultado["Retornar acción, elegibilidad y slots"]
```

**Fuentes del diagrama**
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)
- [reservas-sync.ts:284-335](file://src/lib/reservas-sync.ts#L284-L335)

### ACL de descargas

Las descargas de activos privados requieren evaluación explícita. Por defecto, un recurso que requiere matrícula solo permite acceso cuando la matrícula está activa o completada.

```mermaid
flowchart TD
Request(["Solicitud de descarga"]) --> Requiere{"¿requiereMatricula?"}
Requiere --> |No| Permitir["Permitir descarga"]
Requiere --> |Sí| Estado{"¿matriculaEstado activa o completada?"}
Estado --> |Sí| Permitir
Estado --> |No| Denegar["Denegar descarga"]
```

**Fuentes del diagrama**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Análisis de dependencias

```mermaid
graph LR
AccessGrant["access-grant.ts"] --> GrantHandler["reservas-grant-handler.ts"]
Enrollment["enrollment.ts"] --> GrantHandler
MiBiblioteca["mi-biblioteca.ts"] --> LibraryLoader["loadPersonalLibraryByIdentity"]
MisCursos["mis-cursos.ts"] --> StrapiFetch["strapiFetch"]
GrantHandler --> StrapiAction["strapiAction concesiones-acceso"]
GrantHandler --> PortalAuth["portal-auth"]
GrantHandler --> Correo["correo"]
GrantHandler --> Notificar["notificar-core"]
ReservasSync["reservas-sync.ts"] --> DomainCore["kh-domain-core.mjs"]
ReservasSync --> EventsCore["kh-events-core.mjs"]
ReservasSync --> ResourceLoader["kh-resource-loader"]
ReservasSync --> StrapiUpdate["strapiUpdate"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

Las dependencias más sensibles son:

- Validación HMAC antes de cualquier escritura.
- Idempotencia garantizada por `origin_dedup_key` en PostgreSQL.
- Separación entre matrícula académica y concesión comercial.
- Cálculo de `release_readiness` antes de exponer o sincronizar recursos.
- ACL explícita para descargas privadas.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

## Consideraciones de rendimiento

- Indexar `subject_key`, `resource_key`, `origin_dedup_key`, `codigo`, `email`, `qr_token`, `estudiante`, `matricula`, `recurso`, `oferta` y `version_inicial_ref` para consultas frecuentes de acceso y deduplicación.
- Evitar lecturas anidadas profundas en `mis-cursos.ts`; paginar matrículas y limitar poblaciones de programas y módulos.
- Mantener `origin_dedup_key` como restricción única en base de datos para evitar duplicados lógicos bajo concurrencia.
- Usar `release_readiness` antes de sincronizar recursos a reservas para reducir payloads innecesarios.
- Limitar el tamaño de `metadata`, `condiciones_comerciales_json` y `entitlements_json` a lo necesario para auditoría y UI.
- Revisar timeouts de llamadas externas: `ensureClienteEnReservas` usa ocho segundos y `syncRecursoToReservas` quince segundos.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

### Problema: concesión duplicada tras reenvío de webhook

**Causa probable:** el mismo evento llegó dos veces o llegó fuera de orden.

**Solución:** verificar `origin_dedup_key` y `event_id`. El ADR exige unicidad efectiva en PostgreSQL y una máquina de estados que impida reactivar una concesión previamente revocada por reembolso o cancelación.

**Fuentes de sección**
- [ADR-002 identidad y concesiones:43-47](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L43-L47)

### Problema: estudiante con dos correos distintos

**Causa probable:** cambio de correo desde Reservas o conflicto entre `reservas_user_id` e `email`.

**Solución:** resolver primero por `reservas_user_id`, luego `reservas_cliente_id`, luego `iwagranja_user_id`. No fusionar automáticamente si hay discrepancia; marcar revisión operativa.

**Fuentes de sección**
- [ADR-002 identidad y concesiones:13-21](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L13-L21)

### Problema: matrícula activa pero sin acceso a recurso protegido

**Causa probable:** ninguna concesión válida apunta al recurso o la concesión está expirada, suspendida o revocada.

**Solución:** revisar `concesion-acceso.estado`, `otorgado_at`, `expira_at` y `version_scope`. Recordar que el acceso efectivo requiere al menos una concesión válida aunque la matrícula siga activa.

**Fuentes de sección**
- [schema.json (concesion-acceso):75-125](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L125)
- [ADR-002 identidad y concesiones:22-34](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L22-L34)

### Problema: versión incorrecta después de actualización del recurso

**Causa probable:** confusión entre `version_inicial` y `version_scope`.

**Solución:** aplicar la política congelada al momento de la adquisición. `fixed_version` no incluye futuras versiones; `minor_updates` sigue semver dentro de la misma versión mayor; `all_versions` depende de vigencia; `time_boxed` combina ventana temporal con `version_scope_base`.

**Fuentes de sección**
- [schema.json (concesion-acceso):104-125](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L104-L125)
- [ADR-002 identidad y concesiones:36-41](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L36-L41)

### Problema: mi biblioteca vacía o desactualizada

**Causa probable:** fallo en `mi-biblioteca.ts` o consulta por `subjectKey` o email inválido.

**Solución:** validar HMAC, verificar parámetros `subjectKey` o email, y confirmar que `loadPersonalLibraryByIdentity` encuentra concesiones y matrículas vigentes.

**Fuentes de sección**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)

### Problema: mis cursos devuelve lista incompleta

**Causa probable:** filtro por email sin estudiante previo o paginación limitada.

**Solución:** buscar estudiante por email normalizado, obtener matrículas con población controlada y respetar pageSize.

**Fuentes de sección**
- [mis-cursos.ts:30-75](file://src/pages/api/integrations/reservas/mis-cursos.ts#L30-L75)

### Problema: sincronización de recursos no activa el producto en reservas

**Causa probable:** falta de `RESERVAS_SYNC_TOKEN`, slug faltante o `release_readiness` no cumplida.

**Solución:** verificar token, `reservas_recurso_slug`, oferta, edición y readiness antes de llamar `/api/admin/recursos/sync`.

**Fuentes de sección**
- [reservas-sync.ts:134-251](file://src/lib/reservas-sync.ts#L134-L251)

### Problema: descarga bloqueada por ACL

**Causa probable:** `requiereMatricula` es verdadero y `matriculaEstado` no es `activa` ni `completada`.

**Solución:** validar matrícula y concesión antes de servir el activo privado.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Conclusión

El modelo separa claramente identidad, matrícula, concesión y cobertura institucional. `estudiante` aporta identidad estable con `subject_key`; `matricula` registra el vínculo académico; `concesion-acceso` congela derechos, versiones y condiciones comerciales; `licencia-institucional` gestiona cupos organizacionales; y `coleccion-usuario` organiza la experiencia personal sin otorgar acceso. La idempotencia dual, la deduplicación por `origin_dedup_key`, la cardinalidad N:1 opcional y las políticas de versión reducen ambigüedad y protegen tanto al estudiante como al productor de conocimiento.

## Apéndices

### Reglas de idempotencia dual

1. `eventos_inbox.event_id` garantiza idempotencia de transporte.
2. `concesiones_acceso.origin_dedup_key` garantiza idempotencia lógica.
3. Un evento tardío no puede reactivar una concesión ya revocada por reembolso o cancelación.
4. Una nueva adquisición posterior puede reactivar acceso sin duplicar progreso.

**Fuentes de sección**
- [ADR-002 identidad y concesiones:43-47](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L43-L47)

### Retención de datos sensibles

- Conservar certificados, evidencias y concesiones históricas incluso tras expiración comercial.
- Registrar `revocado_at` y `motivo_revocacion` para auditoría.
- No exponer URLs públicas directas a `strapi/private-files/`; usar endpoints del BFF con ACL.
- Limitar exposición de `metadata`, `condiciones_comerciales_json` y `entitlements_json` a contextos autorizados.

[Esta sección resume políticas derivadas de los esquemas y ADR sin analizar archivos adicionales.]