# Invariantes, diagrama ER, migración y retención de datos

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
- [seed-kh-backfill.mjs](file://scripts/seed-kh-backfill.mjs)
- [kh-backfill-core.mjs](file://src/lib/kh-backfill-core.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento es una referencia técnica sobre el modelo de datos de Strapi utilizado por el sistema de formación. Su objetivo es consolidar las invariantes obligatorias, presentar un diagrama entidad-relación conceptual, definir políticas de retención y ofrecer una guía de migración sin pérdida con estrategia de retroceso.

El sistema está compuesto por dos entornos independientes:

- Un BFF Astro 7 en servidor con renderizado del lado del servidor.
- Un CMS Strapi 5 sobre PostgreSQL.

Ambos se encuentran detrás de un proxy nginx y no deben tratarse como una única aplicación. El BFF consume los recursos del CMS mediante contratos API firmados con HMAC y expone endpoints protegidos para descargas privadas y evidencias.

Las convenciones del proyecto son relevantes para esta documentación:

- Los núcleos de dominio viven en `src/lib` como módulos ESM `.mjs` con sus declaraciones TypeScript manuales `.d.mts`.
- Node 26 o superior es un requisito declarado.
- Las pruebas se ejecutan con el runner nativo de Node.
- La fuente normativa de gobierno está en `docs/kh-00` y `docs/kh-ped-01`.

## Estructura del proyecto

La parte del modelo reside principalmente en `strapi/src/api`, donde cada content-type tiene su propio directorio con esquema, controlador, servicio y rutas. Los esquemas JSON definen atributos, relaciones, enumeraciones y metadatos editoriales.

```mermaid
graph TB
subgraph "BFF Astro"
Astro["Servidor Astro SSR"]
ACLDescargas["Control de acceso a descargas"]
ACLEvidencias["Control de acceso a evidencias"]
HMAC["Firma HMAC canonical request"]
end
subgraph "CMS Strapi"
Postgres["Base de datos PostgreSQL"]
Recurso["Recurso de Conocimiento"]
Version["Versión de Recurso"]
Activo["Activo de Conocimiento"]
Oferta["Oferta Comercial"]
Matricula["Matrícula"]
Concesion["Concesión de Acceso"]
EventoInbox["Evento Inbox"]
Programa["Programa Formativo"]
Modulo["Módulo"]
Leccion["Lección"]
Progreso["Progreso de Lección"]
Entrega["Entrega Práctica"]
Certificado["Certificado"]
Proyecto["Proyecto de Usuario"]
Hito["Hito de Proyecto"]
end
Astro --> HMAC
Astro --> ACLDescargas
Astro --> ACLEvidencias
Astro --> Postgres
Postgres --> Recurso
Postgres --> Version
Postgres --> Activo
Postgres --> Oferta
Postgres --> Matricula
Postgres --> Concesion
Postgres --> EventoInbox
Postgres --> Programa
Postgres --> Modulo
Postgres --> Leccion
Postgres --> Progreso
Postgres --> Entrega
Postgres --> Certificado
Postgres --> Proyecto
Postgres --> Hito
```

**Fuentes del diagrama**
- [Dockerfile](file://Dockerfile)
- [astro.config.mjs](file://astro.config.mjs)
- [nginx.conf](file://nginx.conf)
- [package.json](file://package.json)

**Fuentes de sección**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)

## Componentes principales

El modelo gira alrededor de tres ejes:

1. **Contenido editorial**: recurso, versión, activo, programa, módulo, lección.
2. **Acceso comercial y pedagógico**: oferta, matrícula, concesión, evento inbox.
3. **Aprendizaje y evidencia**: progreso, entrega, proyecto, hito, certificado.

Los atributos más importantes desde el punto de vista de integridad son:

| Entidad | Clave o identificador relevante | Invariante asociada |
|---|---|---|
| `recurso-conocimiento` | `slug`, `estado_editorial`, `estado_produccion` | Control editorial y procedencia |
| `version-recurso` | `semver`, `es_vigente`, `estado` | Versión semántica inmutable y única vigente |
| `activo-conocimiento` | `asset_key`, `visibilidad`, `storage_driver` | Activos protegidos o externos versionados |
| `oferta-comercial` | `codigo`, `version_scope` | Alcance comercial de versiones |
| `matricula` | `codigo`, `estado`, `origen_activacion` | Inscripción vinculada a programa o edición |
| `concesion-acceso` | `codigo`, `origin_dedup_key`, `estado`, `otorgado_at` | Idempotencia y derecho efectivo |
| `evento-inbox` | `event_id`, `origen`, `estado` | Registro idempotente de eventos entrantes |
| `relacion-recurso` | `origen`, `destino`, `tipo_relacion` | Grafo semántico sin ciclos |
| `entrega-practica` | `privacidad`, `archivo_privado_*` | Titularidad y privacidad de evidencias |
| `certificado` | `codigo_verificacion`, `hash_integridad` | Integridad verificable |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)

## Vista general de la arquitectura

El flujo de acceso a contenido privado pasa por el BFF, que valida identidad, concesión y firma antes de exponer un archivo almacenado fuera de `public/uploads`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "BFF Astro"
participant HMAC as "Validación HMAC"
participant Strapi as "CMS Strapi"
participant Almacen as "Almacenamiento privado"
Cliente->>Astro : Solicitud de descarga o evidencia
Astro->>HMAC : Validar canonical request
HMAC-->>Astro : Firma válida o rechazada
Astro->>Strapi : Consultar concesión activa
Strapi-->>Astro : Estado de acceso
Astro->>Almacen : Leer ruta privada o URL externa
Almacen-->>Astro : Archivo binario
Astro-->>Cliente : Respuesta protegida
```

**Fuentes del diagrama**
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)

## Análisis detallado de componentes

### Diagrama entidad-relación conceptual

El siguiente diagrama muestra las entidades solicitadas y sus relaciones conceptuales. No representa claves foráneas físicas ni índices; solo el modelo de dominio.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
string estado_editorial
string estado_produccion
}
VERSION_RECURSO {
string semver PK
boolean es_vigente
string estado
datetime publicada_at
datetime archivada_at
}
ACTIVO_CONOCIMIENTO {
string asset_key PK
string formato
string visibilidad
string storage_driver
string ruta_privada
string url_externa
}
OFERTA_COMERCIAL {
string codigo PK
decimal precio_cop
string moneda
string version_scope
string disponibilidad_comercial
}
MATRICULA {
string codigo PK
string estado
string origen_activacion
integer progreso_pct
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string origin_dedup_key UK
string estado
datetime otorgado_at
datetime expira_at
string version_scope
}
RELACION_RECURSO {
string tipo_relacion
integer orden
}
EVENTO_INBOX {
string event_id PK
string origen
string tipo_evento
string estado
}
PROGRAMA {
string slug PK
string titulo
string modalidad
string nivel_acceso
}
MODULO {
string titulo
integer orden
}
LECCION {
string slug PK
string titulo
integer orden
string nivel_acceso
}
PROGRESO_LECCION {
string estado
integer puntaje_quiz
integer tiempo_segundos
}
ENTREGA_PRACTICA {
string privacidad
string archivo_privado_ruta
string archivo_privado_sha256
string estado_revision
}
CERTIFICADO {
string codigo_verificacion PK
string nombre_titular_snapshot
string hash_integridad
datetime emitido_at
}
PROYECTO_USUARIO {
string codigo PK
string subject_key
string titulo
string estado
}
HITO_PROYECTO {
string codigo PK
string subject_key
string titulo
string estado
}
COLECCION_USUARIO {
string nombre
}
CONTRIBUCION_COMUNIDAD {
string titulo
}
PERFIL_PRODUCTOR {
string nombre
}
REGISTRO_EDITORIAL {
string accion
datetime creado_at
}
LICENCIA_INSTITUCIONAL {
string codigo
string titular
}
ESTUDIANTE {
string subject_key PK
string email
}
MARCA_ORIGEN {
string slug PK
string nombre
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "tiene"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "comercializa"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "registra"
RECURSO_CONOCIMIENTO ||--o{ CONTRIBUCION_COMUNIDAD : "recibe"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "otorga"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "vincula"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "versión inicial"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "genera"
PROGRAMA ||--o{ MODULO : "agrupa"
MODULO ||--o{ LECCION : "ordena"
PROGRAMA ||--o{ MATRICULA : "inscribe"
MATRICULA ||--o{ PROGRESO_LECCION : "avanza"
MATRICULA ||--o{ ENTREGA_PRACTICA : "envía"
MATRICULA ||--o{ CERTIFICADO : "emite"
MATRICULA ||--o{ CONCESION_ACCESO : "activa"
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "orquesta"
PROYECTO_USUARIO ||--o{ HITO_PROYECTO : "define"
PROYECTO_USUARIO ||--o{ ENTREGA_PRACTICA : "contiene"
HITO_PROYECTO ||--o{ ENTREGA_PRACTICA : "valida"
ESTUDIANTE ||--o{ MATRICULA : "posee"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "titular"
ESTUDIANTE ||--o{ PROYECTO_USUARIO : "crea"
ESTUDIANTE ||--o{ COLECCION_USUARIO : "colecciona"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "marca"
MARCA_ORIGEN ||--o{ PROGRAMA : "marca"
LICENCIA_INSTITUCIONAL ||--o{ CONCESION_ACCESO : "sustenta"
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)

### Invariantes obligatorias

#### Versión semver válida

Cada versión debe cumplir la convención semántica y solo una versión puede ser vigente por recurso. El campo `semver` es obligatorio y `es_vigente` actúa como bandera de publicación efectiva.

#### `release_readiness` antes de publicación

Un recurso no debe publicarse hasta que su preparación de lanzamiento esté completa. Esto implica validar estados editoriales, metadatos, activos vinculados y relaciones antes de cambiar `estado_editorial` a `publicado` o activar una versión.

#### Grafo de relaciones sin ciclos

Las relaciones entre recursos forman un grafo dirigido. Cada relación tiene `origen`, `destino` y `tipo_relacion`. Antes de insertar o actualizar, el sistema debe verificar que no se creen autorreferencias ni ciclos.

#### Concesión activa para descarga

Una descarga solo debe proceder si existe una concesión activa correspondiente al estudiante, recurso u oferta. El estado puede ser `pendiente`, `activo`, `expirado`, `suspendido` o `revocado`.

#### Titularidad de evidencias

Las evidencias pertenecen al estudiante titular. Los campos de privacidad, consentimiento y ruta privada aseguran que el acceso público requiere autorización explícita.

#### Idempotencia por `origin_dedup_key`

Cada concesión debe tener una clave de deduplicación única. Si un evento entra repetidamente, el registro existente debe reutilizarse en lugar de crear duplicados.

#### Tabla `eventos_inbox`

Cada evento entrante debe registrarse con `event_id` único, `origen`, `tipo_evento` y `estado`. Los estados incluyen `procesado`, `ignorado_duplicado`, `ignorado_fuera_de_orden`, `revision` y `fallido`.

```mermaid
flowchart TD
Inicio(["Creación o actualización"]) --> ValidarSemver["Validar semver"]
ValidarSemver --> SemverValido{"¿Semver válido?"}
SemverValido --> |No| Rechazar["Rechazar operación"]
SemverValido --> |Yes| VerificarReadiness["Verificar release_readiness"]
VerificarReadiness --> ReadinessOk{"¿Listo para publicar?"}
ReadinessOk --> |No| BloquearPublicacion["Bloquear publicación"]
ReadinessOk --> |Yes| VerificarCiclos["Verificar grafo de relaciones"]
VerificarCiclos --> Ciclo{"¿Existe ciclo?"}
Ciclo --> |Sí| RechazarRelacion["Rechazar relación"]
Ciclo --> |No| VerificarConcesion["Verificar concesión activa"]
VerificarConcesion --> ConcesionActiva{"¿Concesión activa?"}
ConcesionActiva --> |No| DenegarDescarga["Denegar descarga"]
ConcesionActiva --> |Yes| VerificarTitularidad["Verificar titularidad de evidencia"]
VerificarTitularidad --> TitularidadOk{"¿Titular autorizado?"}
TitularidadOk --> |No| DenegarAcceso["Denegar acceso"]
TitularidadOk --> |Yes| VerificarIdempotencia["Verificar origin_dedup_key"]
VerificarIdempotencia --> Duplicado{"¿Ya existe?"}
Duplicado --> |Sí| Reutilizar["Reutilizar registro"]
Duplicado --> |No| RegistrarInbox["Registrar evento inbox"]
RegistrarInbox --> Final(["Operación completada"])
Reutilizar --> Final
DenegarDescarga --> Final
DenegarAcceso --> Final
RechazarRelacion --> Final
BloquearPublicacion --> Final
Rechazar --> Final
```

**Fuentes del diagrama**
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)

**Fuentes de sección**
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)

### Políticas de retención

| Entidad | Retención recomendada | Justificación |
|---|---|---|
| Concesiones activas | Indefinida mientras estén vigentes | Derecho de acceso legalmente vinculante |
| Concesiones expiradas o revocadas | Mínimo 3 años después del cierre contractual | Auditoría fiscal y soporte postventa |
| Evidencias privadas | Mientras exista matrícula activa o consentimiento vigente | Privacidad del titular y cumplimiento normativo |
| Evidencias sin consentimiento vigente | Anonimización o eliminación tras vencimiento | Protección de datos personales |
| Eventos inbox procesados | Mínimo 2 años | Trazabilidad de integración con Reservas e IwaGranja |
| Eventos fallidos | Hasta corrección o 1 año | Diagnóstico de errores de integración |
| Registros editoriales | Indefinido | Historial de gobernanza editorial |
| Certificados | Indefinido | Verificabilidad académica permanente |
| Proyectos y hitos | Según política de portafolio del estudiante | Autonomía del usuario con respaldo mínimo |

Estas políticas deben implementarse como trabajos programados que revisen fechas de expiración, consentimiento revocado y estados administrativos.

### Guía de migración sin pérdida

La migración debe seguir un enfoque incremental:

1. **Preparar destino**. Crear tablas temporales o nuevas versiones de content-types sin eliminar datos existentes.
2. **Validar origen**. Ejecutar verificaciones contra staging usando los scripts `verify-khNN-staging.mjs`.
3. **Migrar en lotes**. Procesar recursos, versiones, activos, ofertas, matrículas, concesiones y eventos en orden dependiente.
4. **Validar integridad**. Comprobar claves únicas, relaciones, estados editoriales y concesiones activas.
5. **Activar canario**. Redirigir tráfico pequeño al nuevo modelo.
6. **Monitorear**. Observar errores de HMAC, accesos denegados y eventos fallidos.
7. **Expandir gradualmente**. Incrementar tráfico según métricas de estabilidad.
8. **Cerrar ciclo**. Eliminar columnas obsoletas solo tras validación prolongada.

#### Estrategia de rollback

El rollback debe garantizar cero pérdida:

- Mantener copia de seguridad inmediata antes de cada lote.
- Conservar punteros al modelo anterior durante al menos un ciclo completo de producción.
- Desactivar escrituras nuevas antes de revertir.
- Restaurar transacciones atómicas por lote.
- Reconciliar concesiones y eventos inbox antes de volver al modelo original.
- Validar checksums de activos privados antes de restaurar almacenamiento.

#### Backfill con `seed-kh-backfill.mjs`

El script `seed-kh-backfill.mjs` junto con `src/lib/kh-backfill-core.mjs` debe usarse para rellenar datos faltantes sin sobrescribir valores válidos. El backfill debe:

- Ser idempotente.
- Registrar qué registros se crearon, actualizó o saltó.
- Respetar `origin_dedup_key`.
- No modificar concesiones ya activas sin aprobación explícita.
- Generar informe de diferencias antes de aplicar cambios.

**Fuentes de sección**
- [seed-kh-backfill.mjs](file://scripts/seed-kh-backfill.mjs)
- [kh-backfill-core.mjs](file://src/lib/kh-backfill-core.mjs)

### Índices recomendados por clave de consulta

Los índices deben alinearse con las consultas reales del BFF y del CMS. A continuación se sugieren claves prioritarias:

| Tabla | Índice recomendado | Motivo |
|---|---|---|
| `concesiones_acceso` | `origin_dedup_key` | Idempotencia rápida |
| `concesiones_acceso` | `estudiante + estado` | Consulta de acceso activo |
| `concesiones_acceso` | `recurso + estado` | Verificación por recurso |
| `concesiones_acceso` | `oferta + estado` | Origen comercial |
| `concesiones_acceso` | `matricula + estado` | Vinculación pedagógica |
| `concesiones_acceso` | `otorgado_at + expira_at` | Expiración y auditoría |
| `eventos_inbox` | `event_id` | Idempotencia de eventos |
| `eventos_inbox` | `origen + estado` | Cola de procesamiento |
| `eventos_inbox` | `procesado_at` | Limpieza y monitoreo |
| `versiones_recurso` | `recurso_document_id + es_vigente` | Versión vigente por recurso |
| `versiones_recurso` | `semver` | Resolución semántica |
| `activos_conocimiento` | `asset_key` | Identificador único de activo |
| `activos_conocimiento` | `version + orden` | Orden de entregables |
| `activos_conocimiento` | `visibilidad` | Filtro de exposición |
| `matriculas` | `codigo` | Identificador comercial |
| `matriculas` | `estudiante + programa` | Consulta pedagógica |
| `matriculas` | `estado` | Filtrado operativo |
| `relaciones_recurso` | `origen + tipo_relacion` | Grafo saliente |
| `relaciones_recurso` | `destino + tipo_relacion` | Grafo entrante |
| `entregas_practicas` | `matricula + leccion` | Progreso por lección |
| `entregas_practicas` | `privacidad` | Filtro de acceso |
| `certificados` | `codigo_verificacion` | Verificación pública |
| `certificados` | `matricula` | Emisión única |
| `proyectos_usuario` | `subject_key` | Identidad de usuario |
| `hitos_proyecto` | `proyecto + estado` | Seguimiento |
| `recursos_conocimiento` | `slug` | URL canónica |
| `recursos_conocimiento` | `estado_editorial` | Publicación |
| `programas` | `slug` | URL canónica |
| `lecciones` | `modulo + orden` | Orden pedagógico |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json](file://strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)

### Advertencias sobre integridad referencial entre BFF Astro y CMS Strapi

- No confiar ciegamente en relaciones de Strapi sin validarlas desde el BFF.
- Las relaciones pueden quedar huérfanas si un recurso se elimina sin propagar el cambio a concesiones, ofertas o evidencias.
- El BFF debe rechazar solicitudes cuando la concesión no resuelve a un recurso publicado.
- Las firmas HMAC deben incluir el canonical request completo y controlar skew temporal.
- Las URLs públicas directas a `strapi/private-files` no existen; todo acceso debe pasar por los endpoints del BFF.
- Las evidencias privadas deben validarse con `evidencias-acl.mjs` antes de servir archivos.
- Las descargas de activos deben validarse con `downloads-acl.mjs`.
- Los estados editoriales y comerciales deben consultarse en tiempo real, no cachearse indefinidamente.
- Los eventos inbox deben procesarse en orden y registrar fallos sin silenciarlos.
- Las versiones semánticas no deben mutarse una vez publicadas.
- Las concesiones revocadas no deben reaparecer por replicación o reintento de evento.

**Fuentes de sección**
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)

## Análisis de dependencias

Las dependencias críticas son:

- BFF Astro depende de Strapi mediante contratos API firmados.
- Strapi depende de PostgreSQL para integridad relacional.
- Los scripts de backfill dependen de ambos servicios.
- Las pruebas dependen del runner nativo de Node.
- Nginx orquesta el tráfico entre cliente, BFF y CMS.

```mermaid
graph LR
Cliente["Cliente"] --> Nginx["Nginx"]
Nginx --> Astro["BFF Astro"]
Nginx --> Strapi["CMS Strapi"]
Astro --> HMAC["Firma HMAC"]
Astro --> ACL["ACL descargas y evidencias"]
Astro --> Strapi
Strapi --> Postgres["PostgreSQL"]
Scripts["Scripts de migración y backfill"] --> Strapi
Scripts --> Postgres
Pruebas["Pruebas nativas de Node"] --> Scripts
Pruebas --> Astro
```

**Fuentes del diagrama**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)

**Fuentes de sección**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)

## Consideraciones de rendimiento

- Indexar primero las claves usadas en filtros de concesiones y eventos inbox.
- Evitar lecturas anidadas profundas desde el BFF; preferir respuestas precalculadas cuando sea seguro.
- Cachear únicamente datos públicos y con invalidación explícita.
- Limitar el tamaño de payloads JSON grandes, especialmente en `metadata_json` y `checklist_marcado_json`.
- Usar paginación en consultas de recursos, entregas y progresos.
- Monitorear tiempos de procesamiento de eventos inbox fallidos.
- Separar lectura de escritura en operaciones pesadas de migración.
- Revisar regularmente índices poco usados o duplicados.

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| Descarga denegada | Concesión inexistente, expirada o revocada | Verificar `concesion-acceso.estado` y `otorgado_at` |
| Firma HMAC rechazada | Canonical request o skew temporal incorrecto | Revisar variables de entorno y reloj del servidor |
| Evento inbox duplicado | Reintento sin deduplicación | Consultar `event_id` y `origin_dedup_key` |
| Relación rota | Eliminación sin propagación | Reconciliar con backfill y revisar grafo |
| Versión vigente duplicada | Actualización manual incorrecta | Revertir a versión válida y auditar historial |
| Evidencia inaccesible | Falta de permiso o ruta privada inválida | Validar ACL y metadatos de archivo |
| Certificado no verificable | Hash inconsistente | Regenerar desde matrícula y snapshot |
| Migración parcial | Transacción incompleta | Rollback inmediato y restaurar copia de seguridad |

**Fuentes de sección**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)

## Conclusión

El modelo de Strapi combina contenido editorial, acceso comercial y aprendizaje práctico. Su integridad depende de invariantes claras: semver válido, preparación antes de publicación, grafo acíclico, concesión activa, titularidad de evidencias, idempotencia por `origin_dedup_key` y registro en `eventos_inbox`.

La migración debe ser incremental, reversible y respaldada por backfill idempotente. Las políticas de retención deben equilibrar cumplimiento legal, privacidad y trazabilidad. Finalmente, la integridad entre BFF Astro y CMS Strapi exige validación activa, firmas HMAC y acceso exclusivo por endpoints protegidos.

## Apéndices

### Resumen de entidades requeridas

| Entidad | Rol principal | Clave crítica |
|---|---|---|
| Recurso de conocimiento | Identidad editorial | `slug`, `estado_editorial` |
| Versión de recurso | Estabilidad del entregable | `semver`, `es_vigente` |
| Activo de conocimiento | Binario o enlace versionado | `asset_key`, `visibilidad` |
| Oferta comercial | Precio y alcance | `codigo`, `version_scope` |
| Matrícula | Inscripción pedagógica | `codigo`, `estado` |
| Concesión de acceso | Derecho efectivo | `origin_dedup_key`, `estado` |
| Relación de recurso | Grafo semántico | `origen`, `destino`, `tipo_relacion` |
| Evento inbox | Orquestación idempotente | `event_id`, `origen` |
| Programa formativo | Ruta de aprendizaje | `slug`, `modalidad` |
| Módulo | Agrupación temática | `orden` |
| Lección | Unidad didáctica | `slug`, `orden` |
| Progreso de lección | Avance estudiantil | `matricula`, `leccion` |
| Entrega práctica | Evidencia formativa | `privacidad`, `archivo_privado_ruta` |
| Certificado | Credencial verificable | `codigo_verificacion`, `hash_integridad` |
| Proyecto de usuario | Aplicación personal | `subject_key`, `estado` |
| Hito de proyecto | Meta medible | `codigo`, `estado` |
| Colección de usuario | Curación personal | `usuario`, `recurso` |
| Contribución comunitaria | Aporte abierto | `recurso`, `autor` |
| Perfil de productor | Autoría editorial | `nombre`, `recursos` |
| Registro editorial | Gobernanza | `recurso`, `accion` |
| Licencia institucional | Contrato organizacional | `codigo`, `titular` |
| Estudiante | Titular de datos | `subject_key` |
| Marca de origen | Identidad corporativa | `slug` |

[No se añaden fuentes específicas porque esta tabla resume entidades ya analizadas en secciones anteriores]