# Gobernanza, ADRs, roadmap y Plan Maestro

<cite>
**Archivos Referenciados en Este Documento**
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [INDICE-DOCUMENTACION-VIGENTE.md](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md)
- [GATE-ENTRADA-KH01.md](file://docs/kh-00/GATE-ENTRADA-KH01.md)
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md)
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md)
- [ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md](file://docs/kh-00/adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md)
- [ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md](file://docs/kh-00/adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md)
- [README.md](file://docs/kh-ped-01/README.md)
- [03-modelo-misiones-vivas.md](file://docs/kh-ped-01/03-modelo-misiones-vivas.md)
- [BACKLOG-PEDAGOGICO.md](file://docs/kh-ped-01/BACKLOG-PEDAGOGICO.md)
</cite>

## Tabla de Contenidos

1. [Introducción](#introduccion)
2. [Estructura del Proyecto Documental](#estructura-del-proyecto-documental)
3. [Componentes Normativos Clave](#componentes-normativos-clave)
4. [Vista General de la Arquitectura Documental](#vista-general-de-la-arquitectura-documental)
5. [Análisis Detallado por Componente](#analisis-detallado-por-componente)
6. [Análisis de Dependencias entre Documentos](#analisis-de-dependencias-entre-documentos)
7. [Consideraciones de Rendimiento Operativo](#consideraciones-de-rendimiento-operativo)
8. [Guía de Resolución de Problemas de Gobernanza](#guia-de-resolucion-de-problemas-de-gobernanza)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe el sistema de gobernanza, las decisiones de diseño registradas como ADR, el roadmap reconciliado y el plan maestro vigente para Iwagé Conocimiento. El objetivo es que cualquier persona técnica o no técnica pueda identificar qué documento tiene precedencia normativa, cómo se promueve un gate KH-01 a KH-09, cómo registrar una nueva decisión de arquitectura y por qué `docs/kh-ped-01` debe tratarse como contexto pedagógico normativo y no como código implementado.

El proyecto opera dos entornos separados: un BFF Astro 7 en SSR detrás de Nginx y un Strapi 5 sobre PostgreSQL. La documentación canónica vive en `docs/kh-00`, mientras que `docs/kh-ped-01` define el modelo pedagógico de misiones vivas sin modificar los gates V1 ni la implementación técnica aprobada.

## Estructura del Proyecto Documental

La jerarquía documental vigente establece cinco niveles de precedencia: actas y decisiones aprobadas por dirección, ADR vigentes y aprobados, el Plan Maestro vigente, contratos técnicos vigentes, y roadmap con backlog reconciliado. La documentación histórica de KH-00 queda congelada con advertencia y no sustituye los documentos actuales.

```mermaid
flowchart TD
Decisiones["Actas y decisiones aprobadas<br/>D-01..D-07, A-01..A-06"] --> ADR["ADRs vigentes y aprobados"]
ADR --> PlanMaestro["Plan Maestro v0.2.1"]
PlanMaestro --> Contratos["Contratos API y vocabulario"]
Contratos --> Roadmap["Roadmap y backlog reconciliado"]
Roadmap --> Historico["Documentación histórica KH-00<br/>con advertencia"]
```

**Fuentes del diagrama**
- [INDICE-DOCUMENTACION-VIGENTE.md:7-19](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L7-L19)
- [PLAN-MAESTRO.md:349-357](file://docs/kh-00/PLAN-MAESTRO.md#L349-L357)

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)
- [PLAN-MAESTRO.md:311-335](file://docs/kh-00/PLAN-MAESTRO.md#L311-L335)

## Componentes Normativos Clave

### Plan Maestro v0.2.1

El Plan Maestro es la fuente única editable para visión, modelo de dominio, seguridad, migración, piloto vertical ampliado y correspondencia entre épicas y archivos reales. Su versión actual es **0.2.1**, con estado de cierre documental KH-00R.1 y condición explícita de aprobación para Gate Entrada KH-01. No autoriza producción por sí solo.

El documento define tres versiones de producto:

| Versión | Objetivo principal | Épicas asociadas | Criterio de salida observable |
|---|---|---|---|
| **V1 — Infraestructura y gestión** | Descubrir, adquirir y gestionar con seguridad | KH-01, KH-02, KH-03, KH-04 | Biblioteca unificada, catálogo adaptativo, outbox durable, descarga segura y piloto vertical aprobado |
| **V2 — Aprendizaje y experiencias** | Desarrollar capacidades y participar | KH-05, KH-06, KH-07 | Studio modular, agenda directa y gobernanza editorial completa |
| **V3 — Apropiación y colaboración** | Aplicar, evidenciar, compartir y mejorar | KH-08, KH-09 | Proyectos personales, evidencias privadas, aliados curados, comunidad e IA con pre-filtrado por AccessGrant |

El horizonte incluye once etapas documentales: KH-00, KH-00R, KH-00R.1, KH-01 hasta KH-09, más un frente paralelo de activos que contabiliza 43 registros sin doble conteo.

**Fuentes de sección**
- [PLAN-MAESTRO.md:1-27](file://docs/kh-00/PLAN-MAESTRO.md#L1-L27)
- [PLAN-MAESTRO.md:64-71](file://docs/kh-00/PLAN-MAESTRO.md#L64-L71)
- [PLAN-MAESTRO.md:222-237](file://docs/kh-00/PLAN-MAESTRO.md#L222-L237)

### Roadmap reconciliado V1, V2 y V3

El roadmap reconcilia las fases originales con las épicas KH-00 a KH-09 y mantiene los sprints nominales únicamente como referencia lógica no vinculante. Cada liberación tiene requisitos de entrada, alcance técnico y criterio de salida verificable.

```mermaid
flowchart LR
Base["KH-00 / KH-00R / KH-00R.1"] --> EntradaKH01["Gate Entrada KH-01"]
EntradaKH01 --> KH01["KH-01 Seguridad y Staging"]
KH01 --> SalidaKH01["Gate Salida KH-01"]
SalidaKH01 --> KH02["KH-02 Modelo y Backfill"]
KH02 --> EntradaKH03["Gate Entrada KH-03"]
EntradaKH03 --> KH03["KH-03 Outbox P0 y AccessGrant"]
KH03 --> EntradaKH04["Gate Entrada KH-04"]
EntradaKH04 --> KH04["KH-04 Catálogo y Piloto Ampliado"]
KH04 --> GateV1["Gate V1"]
GateV1 --> V2["KH-05 + KH-06 + KH-07"]
V2 --> GateV2["Gate V2"]
GateV2 --> V3["KH-08 + KH-09"]
V3 --> GateV3["Gate V3"]
```

**Fuentes del diagrama**
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)

Las reglas de gobernanza exigen gates escalonados, autorización independiente de producción y actualización real de estimaciones tras completar KH-01 y KH-02. Ninguna aprobación de staging autoriza despliegue productivo.

**Fuentes de sección**
- [ROADMAP.md:1-69](file://docs/kh-00/ROADMAP.md#L1-L69)

### Índice documental vigente

El índice actúa como guía de navegación normativa. Indica qué archivo reemplaza a otro, su propósito, ubicación canónica, responsable de aprobación y épica relacionada. Por ejemplo, la referencia externa `docs/Plan Maestro de Iwagé Conocimiento.md` no debe editarse; la copia editable única está en `docs/kh-00/PLAN-MAESTRO.md`.

Reglas operativas obligatorias:

1. Los ADR en estado `Propuesto` no autorizan implementación.
2. Un conflicto no resuelto debe registrarse como bloqueo y escalar a la decisión correspondiente.
3. Solo existe una copia editable del Plan Maestro.
4. El índice debe actualizarse cada vez que se añade, reemplaza o cambia el estado de un documento normativo.

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)

### Autoridad normativa: DECISIONES-Y-AUTORIZACIONES-KH01.md y GATE-ENTRADA-KH01.md

`DECISIONES-Y-AUTORIZACIONES-KH01.md` es la matriz central de decisiones de producto y autorizaciones escalonadas. Registra D-01 a D-07 y A-01 a A-06, indicando recomendación, gate requerido y estado. En este momento, muchas permanecen como aprobadas solo para staging y no como autorización general de producción.

`GATE-ENTRADA-KH01.md` es el documento de entrada formal para iniciar KH-01. Establece ocho requisitos obligatorios, orden obligatorio de ejecución y restricciones activas hasta cerrar GATE-KH-01.

| Requisito | Tipo | Estado normativo actual |
|---|---|---|
| D-07: retiro del enlace público `/admin` | Decisión de producto | Aprobado solo para staging |
| A-01: montaje de volumen privado en staging | Autorización de infraestructura | Aprobado solo para staging |
| A-02: entorno aislado en 13 componentes | Autorización de infraestructura | Aprobado solo para staging |
| A-03: endurecimiento de Nginx tras inspección | Autorización de seguridad | Aprobado solo para staging |
| A-04: token granular Strapi con expiración | Autorización de seguridad | Aprobado solo para staging |
| A-06: runtime Node.js 26 Active LTS | Autorización de seguridad y runtime | Aprobado por directiva, solo staging |
| ADR-003: almacenamiento privado y perímetro | ADR | Aprobado solo para staging |
| ADR-005: aislamiento integral de staging | ADR | Aprobado solo para staging |

Restricciones activas antes de cerrar GATE-KH-01:

- No iniciar KH-02 ni modificar esquemas Strapi en producción.
- No habilitar nuevas adquisiciones comerciales en producción.
- No desplegar cambios de KH-01 a producción sin autorización explícita de liberación productiva.

**Fuentes de sección**
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:1-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L1-L71)
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)

## Vista General de la Arquitectura Documental

Los ADR registrados en `docs/kh-00/adr` representan decisiones de diseño revisadas durante KH-00R.1. Cinco están aprobados exclusivamente para staging y uno, ADR-007, está propuesto para staging en KH-09.

```mermaid
graph TB
Plan["Plan Maestro v0.2.1"] --> Modelo["ADR-001<br/>Modelo, taxonomía y relaciones"]
Plan --> Identidad["ADR-002<br/>Identidad, AccessGrant e idempotencia"]
Plan --> Privacidad["ADR-003<br/>Almacenamiento privado y perímetro"]
Plan --> URLs["ADR-004<br/>URLs canónicas y rollback"]
Plan --> Staging["ADR-005<br/>Staging, pruebas y piloto"]
Modelo --> Estrategia["Estrategia de promoción y gates"]
Identidad --> Estrategia
Privacidad --> Estrategia
URLs --> Estrategia
Staging --> Estrategia
```

**Fuentes del diagrama**
- [PLAN-MAESTRO.md:301-305](file://docs/kh-00/PLAN-MAESTRO.md#L301-L305)
- [INDICE-DOCUMENTACION-VIGENTE.md:44-50](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L44-L50)

## Análisis Detallado por Componente

### Modelo de conocimiento, taxonomía y relaciones (ADR-001)

ADR-001 resuelve el problema detectado en KH-00: forzar los 43 registros existentes bajo `programa -> modulo -> leccion` obligaba a crear módulos y lecciones ficticias para descargables como guías y kits. La decisión adopta seis colecciones aditivas sobre Strapi v5 y conserva once colecciones existentes.

| Entidad conceptual | Content type de Strapi | Propósito normativo |
|---|---|---|
| `KnowledgeResource` | `recurso-conocimiento` | Identidad canónica, tipo, modalidad, licencia, madurez y procedencia |
| `ResourceVersion` | `version-recurso` | Versionado semántico, estado y versión vigente |
| `KnowledgeAsset` | `activo-conocimiento` | Activo entregable individual con firma y ruta privada |
| `CommercialOffer` | `oferta-comercial` | Condiciones comerciales, precio y política de versiones |
| `AccessGrant` | `concesion-acceso` | Derecho efectivo independiente del usuario |
| `ResourceRelation` | `relacion-recurso` | Relación semántica tipada entre recursos |

Las ocho invariantes obligatorias prohíben suponer que una relación semántica sustituye el orden pedagógico, actividades obligatorias o prerrequisitos internos de un programa. Además, solo puede existir una versión vigente por recurso y las relaciones deben identificar origen, destino y tipo.

La elegibilidad comercial mediante `release_readiness` se implementa como servicio calculado en backend, no como booleano persistido. Esto impide comercializar descargables sin entregables reales sin bloquear la visibilidad informativa de las fichas.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "versiona"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contiene"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "comercializa"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "origen"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "destino"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "autoriza"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "origina"
```

**Fuentes del diagrama**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:13-27](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L13-L27)
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:29-45](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L29-L45)

**Fuentes de sección**
- [ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md:1-51](file://docs/kh-00/adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md#L1-L51)

### Identidad, concesiones múltiples, versiones e idempotencia (ADR-002)

ADR-002 elimina la ambigüedad entre `AccessGrant` y `matricula`. Adopta cardinalidad estricta `N:1` opcional desde `AccessGrant` hacia `matricula`, descartando cualquier restricción `1:1`.

Puntos normativos clave:

- `subject_key` es un identificador interno estable vinculado a `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y correo normalizado.
- El correo no es la única llave de identidad.
- Conflictos entre IDs externos no provocan fusión automática; el evento se marca `revision` y escala a soporte u operación.
- Una revocación de concesión no borra matrícula ni progreso.
- La pérdida de acceso restringe contenido protegido pero conserva historial, evidencias y competencias ya demostradas.
- Una nueva compra posterior reactiva el acceso sin duplicar progreso.

Las políticas de acceso por versión son `fixed_version`, `minor_updates`, `all_versions` y `time_boxed`. Cada adquisición congela un snapshot inmutable con oferta, versión inicial, alcance de versión, licencia, vigencia y origen.

La idempotencia dual combina unicidad en `eventos_inbox.event_id` con `origin_dedup_key` derivado de origen, referencia externa, código de oferta, `subject_key` y `recurso_id`. Eventos tardíos no reactivan concesiones ya revocadas.

**Fuentes de sección**
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:1-60](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L1-L60)

### Almacenamiento privado y protección de evidencias (ADR-003)

ADR-003 corrige la exposición crítica detectada en KH-00: `formacion_app` no monta `/app/private-files`, y tanto subidas de recursos como evidencias estudiantiles podían escribirse en `/public/uploads` sin ACL adecuada.

La decisión exige segregación estricta:

- `/app/private-files/recursos/<recursoSlug>/<semver>/<uuid>-<archivo>` para activos KnowledgeAsset.
- `/app/private-files/evidencias/<subjectKey>/<entregaId>/<uuid>-<archivo>` para entregas prácticas.
- `/public/uploads` exclusivamente para portadas y activos públicos.

No existen URLs públicas directas a ese contenido privado. El acceso a evidencias requiere titularidad por `subject_key` o permiso explícito por rol, marca o programa asignado.

La matriz de rutas perimetrales distingue `/admin`, `/users-permissions`, `/content-type-builder`, `/uploads`, `/app/private-files`, endpoints de descarga, endpoints de evidencias, `/operacion` y API interna Strapi. Antes de aplicar bloqueos en Nginx, debe realizarse inspección previa de dependencias reales de Admin, Studio, BFF Astro y `/operacion`.

**Fuentes de sección**
- [ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md:1-51](file://docs/kh-00/adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md#L1-L51)

### URLs canónicas, fuente maestra y rollback sin pérdida (ADR-004)

ADR-004 consolida la estrategia de compatibilidad y recuperación ante incidentes post-corte.

Decisiones normativas:

- `/p/<slug>` permanece como URL canónica de ficha para todo `KnowledgeResource`.
- `/r/<slug>` responde `301` hacia `/p/<slug>`.
- Se preservan rutas legadas de lectura e integración durante la transición.
- La fuente maestra editable única es `data/app_formacion/docs/kh-00/PLAN-MAESTRO.md`.
- La copia fuera de `kh-00/` es solo referencia.

La estrategia de rollback diferencia dos escenarios:

| Escenario | Procedimiento permitido |
|---|---|
| Antes de generar adquisiciones reales | Backup completo, restauración, migración por lote, validación de integridad y scripts con `--dry-run` |
| Después de generar adquisiciones reales | Prohibida restauración destructiva como rollback ordinario; revertir código conservando concesiones y tablas aditivas intactas; reconciliar eventos pendientes desde `app_reservas.pago_eventos` o `pagos` |

Cada lote de backfill debe registrar batch_id, script_version, executed_at, source_count, id_mapping_table, created_count, updated_count, exceptions, validation_result y rollback_procedure. El criterio de cobertura `43/43` significa que los 43 registros originales fueron contabilizados y migrados o resueltos mediante decisión explícita.

**Fuentes de sección**
- [ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md:1-47](file://docs/kh-00/adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md#L1-L47)

### Aislamiento de staging, pruebas y piloto ampliado (ADR-005)

ADR-005 define el aislamiento integral de staging en 13 componentes: runtime Node.js 26 Active LTS, base de datos independiente, Strapi independiente, instancia Astro, Redis, sesiones, volúmenes privados y públicos, Wompi sandbox, SMTP capturado, flujos n8n aislados, secretos SSO independientes, Cloudflare/Nginx no indexable y logs sin secretos.

Reglas críticas:

- La suite original de 23 casos constituye únicamente el mínimo de regresión.
- Todo gate de épica exige aprobar los 23 casos base más todas las pruebas nuevas correspondientes.
- No se eliminan pruebas para lograr resultado positivo.
- No se cuentan como aprobadas pruebas no ejecutadas.
- Cualquier gate bloquea si existen fallos críticos o bloqueantes.

El piloto vertical ampliado cubre CA-1 a CA-10, incluyendo almacenamiento privado, ACL, idempotencia, biblioteca unificada, revocación inmediata ante reembolso, recuperación transaccional, múltiples derechos independientes, políticas de acceso por versión e integridad del binario descargable.

**Fuentes de sección**
- [ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md:1-54](file://docs/kh-00/adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md#L1-L54)

### Contexto normativo pedagógico: docs/kh-ped-01

`docs/kh-ped-01` define el modelo pedagógico de misiones vivas, principios rectores, taxonomía ligera, evaluación LTEM, interoperabilidad xAPI-ready y pilotos experimentales. Sin embargo, su README declara explícitamente que es una especificación complementaria al Plan Maestro vigente, que no sustituye la arquitectura técnica aprobada, que no modifica los gates de V1 y que no interrumpe la ejecución de KH-01.

Por lo tanto, este conjunto documental debe tratarse como **contexto normativo pedagógico**, no como código implementado. Sus decisiones pendientes D-PED-01 a D-PED-06 requieren aprobación explícita y no se activan automáticamente por estar escritas.

Reglas importantes:

- Las Misiones Vivas componen recursos canónicos mediante `relacion-recurso` y `concesion-acceso`; nunca bloquean venta o descarga individual.
- No se crean colecciones nuevas en Strapi durante KH-PED-01 ni KH-01.
- La taxonomía propuesta en `KH-02` usa atributos opcionales y retrocompatibles en `recurso-conocimiento`.
- El backlog pedagógico complementa al backlog técnico desde KH-02 hasta KH-09 y no pertenece a KH-01.

```mermaid
flowchart TD
Pedagogico["Contexto pedagógico<br/>docs/kh-ped-01"] --> Taxonomia["Taxonomía ligera<br/>recurso-conocimiento"]
Pedagogico --> Misiones["Misiones Vivas<br/>composición pedagógica"]
Pedagogico --> Evaluacion["LTEM y rúbricas"]
Taxonomia --> Tecnico["Modelo técnico<br/>6 colecciones + 11 existentes"]
Misiones --> Tecnico
Evaluacion --> Tecnico
Tecnico --> Gates["Gates V1/V2/V3<br/>no modifican KH-01"]
```

**Fuentes del diagrama**
- [README.md:3-19](file://docs/kh-ped-01/README.md#L3-L19)
- [03-modelo-misiones-vivas.md:3-5](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L3-L5)
- [BACKLOG-PEDAGOGICO.md:3-6](file://docs/kh-ped-01/BACKLOG-PEDAGOGICO.md#L3-L6)

**Fuentes de sección**
- [README.md:1-85](file://docs/kh-ped-01/README.md#L1-L85)
- [03-modelo-misiones-vivas.md:1-83](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L1-L83)
- [BACKLOG-PEDAGOGICO.md:1-70](file://docs/kh-ped-01/BACKLOG-PEDAGOGICO.md#L1-L70)

## Análisis de Dependencias entre Documentos

Los documentos normativos forman un grafo de dependencia donde las decisiones de dirección y los ADR aprobados condicionan la apertura de cada gate.

```mermaid
graph TB
D07["D-07<br/>Retiro /admin"] --> EntradaKH01["Gate Entrada KH-01"]
A01["A-01..A-06"] --> EntradaKH01
ADR003["ADR-003"] --> EntradaKH01
ADR005["ADR-005"] --> EntradaKH01
EntradaKH01 --> SalidaKH01["Gate Salida KH-01"]
SalidaKH01 --> EntradaKH02["Gate Entrada KH-02"]
EntradaKH02 --> EntradaKH03["Gate Entrada KH-03"]
EntradaKH03 --> EntradaKH04["Gate Entrada KH-04"]
EntradaKH04 --> GateV1["Gate V1"]
GateV1 --> GateV2["Gate V2"]
GateV2 --> GateV3["Gate V3"]
```

**Fuentes del diagrama**
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:23-60](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L23-L60)
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)

Las dependencias cruzadas más relevantes son:

- ADR-001 condiciona KH-02, KH-03 y KH-05.
- ADR-002 condiciona KH-03 y KH-04.
- ADR-003 condiciona KH-01 y KH-03.
- ADR-004 condiciona KH-01 a KH-04.
- ADR-005 condiciona KH-01, KH-03.4 y KH-04.
- El contexto pedagógico condiciona KH-02 a KH-09 sin tocar KH-01.

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:44-50](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L44-L50)
- [PLAN-MAESTRO.md:222-237](file://docs/kh-00/PLAN-MAESTRO.md#L222-L237)

## Consideraciones de Rendimiento Operativo

La gobernanza afecta directamente el rendimiento operativo del sistema. Tres aspectos merecen atención continua:

1. **Validación de gates:** cada gate exige ejecutar el mínimo de regresión más pruebas nuevas dentro del contenedor Node 26 Active LTS. Los resultados deben incluir commit evaluado, entorno, comando ejecutado, casos ejecutados, aprobados, fallidos, omitidos con justificación, evidencias y riesgos residuales.

2. **Reconciliación de eventos:** el outbox durable P0 adelantado a KH-03 protege contra caída de servicio, eventos fuera de orden y reintento controlado. La regla anti-regresión impide que un evento tardío reactive una concesión previamente revocada.

3. **Rollback post-corte:** después de generar adquisiciones reales, el rollback ordinario queda prohibido. El procedimiento obligatorio suspende operaciones riesgosas, revierte código conservando concesiones y reconcilia eventos pendientes desde `app_reservas`.

Estas reglas reducen riesgo operacional, pero aumentan la carga de evidencia. La compensación es intencional: la plataforma gestiona conocimiento sensible, derechos adquiridos y evidencias estudiantiles.

[No se incluyen fuentes específicas porque esta sección sintetiza reglas ya referenciadas en secciones anteriores.]

## Guía de Resolución de Problemas de Gobernanza

### Cómo registrar una nueva ADR

Un nuevo ADR debe seguir este flujo:

1. Crear el archivo en `docs/kh-00/adr/` con numeración correlativa.
2. Declarar estado inicial como `Propuesto — pendiente aprobación explícita`.
3. Incluir contexto, decisión propuesta, consecuencias y épica(s) afectada(s).
4. Vincular el ADR en `INDICE-DOCUMENTACION-VIGENTE.md`.
5. Actualizar `DECISIONES-Y-AUTORIZACIONES-KH01.md` cuando la decisión impacte un gate.
6. No implementar código basado en un ADR en estado `Propuesto`.

Si el ADR reemplaza una decisión anterior, conservar el archivo histórico en `adr/v1-kh00/` y declararlo como sustituido.

### Cómo actualizar el índice documental

Cada cambio normativo debe actualizar `INDICE-DOCUMENTACION-VIGENTE.md` con:

- Documento.
- Versión.
- Estado.
- Propósito.
- Ubicación canónica.
- Documento que sustituye.
- Épica relacionada.
- Responsable de aprobación.

El índice debe reflejar inmediatamente cualquier cambio de estado de ADR, Plan Maestro, contrato API, roadmap o evidencia de gate.

### Cómo validar promoción mediante evidencias

La promoción de un gate requiere cuatro elementos combinados:

1. **Requisitos de entrada cumplidos.** Verificar cada checkbox de `DECISIONES-Y-AUTORIZACIONES-KH01.md` y `GATE-ENTRADA-KH01.md`.
2. **Pruebas aprobadas.** Mínimo de regresión más pruebas nuevas verdes en contenedor Node 26 Active LTS.
3. **Evidencia estructurada.** Informe con formato AJ-09, capturas reales cuando aplique y riesgos residuales documentados.
4. **Aprobación explícita.** Ninguna aprobación de staging equivale a aprobación de producción.

Para KH-01 en particular, la secuencia obligatoria es KH-01.4, KH-01.1, KH-01.2, KH-01.3, KH-01.5 y GATE-KH-01. Cambiar este orden invalida la garantía de seguridad perimetral y de almacenamiento privado.

```mermaid
flowchart TD
Inicio["Solicitud de promoción"] --> Requisitos["Verificar requisitos de entrada"]
Requisitos --> Pruebas["Ejecutar pruebas en Node 26 Active LTS"]
Pruebas --> Evidencia["Generar informe AJ-09"]
Evidencia --> Aprobacion["Obtener aprobación explícita"]
Aprobacion --> Promocionado{"¿Es producción?"}
Promocionado --> |No| GateAbierto["Gate abierto para staging"]
Promocionado --> |Si| Produccion["Runbook, reversión probada y firma de dirección"]
```

**Fuentes del diagrama**
- [GATE-ENTRADA-KH01.md:24-31](file://docs/kh-00/GATE-ENTRADA-KH01.md#L24-L31)
- [ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md:34-41](file://docs/kh-00/adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md#L34-L41)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:63-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L63-L71)

### Conflictos frecuentes

| Síntoma | Causa probable | Acción correcta |
|---|---|---|
| Implementación basada en ADR propuesto | Confusión entre estado `Propuesto` y `Aprobado` | Bloquear implementación y escalar a dirección/arquitectura |
| Dos copias editables del Plan Maestro | Edición de `docs/Plan Maestro de Iwagé Conocimiento.md` | Editar únicamente `docs/kh-00/PLAN-MAESTRO.md` |
| Cambio de orden en KH-01 | Ignorar AJ-04 | Revertir y ejecutar KH-01.4 primero |
| Producción sin aprobación separada | Asumir que staging autoriza producción | Exigir runbook, evidencias, riesgos, reversión y firma |
| Fusión automática de identidades conflictivas | Ignorar regla de resolución de ADR-002 | Marcar `revision` en `eventos_inbox` y escalar |

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:16-19](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L16-L19)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:16-20](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L16-L20)
- [GATE-ENTRADA-KH01.md:24-31](file://docs/kh-00/GATE-ENTRADA-KH01.md#L24-L31)
- [DECISIONES-Y-AUTORIZACIONES-KH01.md:63-71](file://docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md#L63-L71)

## Conclusión

Iwagé Conocimiento ha consolidado una gobernanza clara alrededor de cinco capas: decisiones de dirección, ADR vigentes, Plan Maestro v0.2.1, contratos técnicos y roadmap reconciliado. El modelo de conocimiento adopta seis colecciones aditivas y once existentes, con ocho invariantes que protegen la integridad pedagógica y comercial. La identidad delegada mediante `subject_key`, la cardinalidad `N:1` opcional de AccessGrant, la idempotencia dual y el outbox durable P0 protegen derechos adquiridos y concesiones. El almacenamiento privado y el perímetro endurecido evitan exposición pública de propiedad intelectual y evidencias estudiantiles.

El roadmap V1, V2 y V3 mantiene gates escalonados y separa explícitamente trabajo en staging de despliegue productivo. `docs/kh-ped-01` aporta contexto pedagógico normativo sin alterar la implementación técnica aprobada ni los gates V1. Registrar nuevas ADR, actualizar el índice y validar promoción mediante evidencias estructuradas cierra el ciclo de gobernanza y hace trazable cada avance hacia KH-09.

[Esta sección resume hallazgos sin analizar archivos específicos adicionales.]

## Apéndices

### Resumen rápido de responsabilidades

| Documento | Responsabilidad principal |
|---|---|
| Plan Maestro v0.2.1 | Dirección y Producto |
| Índice documental vigente | Arquitectura |
| Decisiones y autorizaciones KH01 | Dirección y Producto |
| Gate Entrada KH01 | Dirección, DevOps y Seguridad |
| ADR-001 a ADR-005 | Arquitectura y Dirección |
| Contexto pedagógico KH-PED-01 | Producto y Educación |
| Evidencias de gates | QA, Backend, Frontend, DevOps y Seguridad |

### Estados normativos comunes

| Estado | Significado |
|---|---|
| Propuesto | No autoriza implementación |
| Aprobado solo para staging | Habilita trabajo en `formacion_staging`, no producción |
| Vigente | Documento activo según jerarquía normativa |
| Histórico con advertencia | Línea base congelada, no sustituye documentos vigentes |
| Pendiente de aprobación explícita | Requiere firma de dirección o área competente |

[No se incluyen fuentes específicas porque esta tabla resume estados ya definidos en documentos normativos citados anteriormente.]