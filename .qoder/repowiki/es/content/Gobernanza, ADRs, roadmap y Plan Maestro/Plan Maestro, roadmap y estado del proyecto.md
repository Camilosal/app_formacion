# Plan Maestro, roadmap y estado del proyecto

<cite>
**Archivos Referenciados en Este Documento**
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [INDICE-DOCUMENTACION-VIGENTE.md](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md)
- [INFORME-CIERRE-KH00R1.md](file://docs/kh-00/INFORME-CIERRE-KH00R1.md)
- [MATRIZ-AJUSTES-KH00R1.md](file://docs/kh-00/MATRIZ-AJUSTES-KH00R1.md)
- [BACKLOG-KH-01-DETALLADO.md](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md)
- [README.md (kh-ped-01)](file://docs/kh-ped-01/README.md)
- [package.json](file://package.json)
</cite>

## Tabla de Contenidos

1. [Introducción](#introducción)
2. [Estructura del Proyecto](#estructura-del-proyecto)
3. [Componentes Centrales](#componentes-centrales)
4. [Vista General de la Arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis Detallado por Componente](#análisis-detallado-por-componente)
6. [Análisis de Dependencias](#análisis-de-dependencias)
7. [Consideraciones de Rendimiento](#consideraciones-de-rendimiento)
8. [Guía de Solución de Problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe el **Plan Maestro v0.2.1**, el **roadmap reconciliado V1/V2/V3** y el **índice documental vigente** de `docs/kh-00`. Su propósito es que un desarrollador, operador o revisor pueda responder rápidamente a preguntas como:

- ¿Qué debe entregar cada versión?
- ¿A qué sistemas pertenece realmente una funcionalidad?
- ¿Qué está permitido en V1 y qué queda para V2 o V3?
- ¿Cuál es la fuente normativa actual antes de proponer un cambio técnico?
- Cómo se relacionan el BFF Astro, Strapi, Nginx, reservas, ecosistema, n8n y Qdrant con la hoja de ruta.

El sistema no es una sola aplicación. Según la documentación canónica, hay dos entornos de ejecución separados:

1. Un **BFF Astro 7 en SSR** (`@astrojs/node`, Dockerfile raíz) que sirve el portal `formacion.iwage.co`.
2. Un **Strapi 5 sobre PostgreSQL** (`strapi/Dockerfile`) que actúa como CMS y almacén de contenido.

Ambos están detrás de `nginx.conf` y comparten responsabilidades con otros sistemas externos: identidad, pagos, cupos y reservas en `app_reservas`, automatizaciones en `n8n`, y búsqueda contextual en `qdrant`. El Plan Maestro v0.2.1 declara explícitamente que Formación Hub debe consolidarse como infraestructura transversal sin reconstruir el portal ni duplicar capacidades de identidad, pagos o reservas de otros sistemas.

El estado normativo actual es **cierre documental KH-00R.1 con versión 0.2.1**, pero el Gate de Entrada `KH-01` requiere aprobación explícita de dirección. Por tanto, este documento no autoriza producción; solo explica qué dice la documentación vigente y cómo usarla antes de tomar decisiones técnicas.

**Fuentes de sección**
- [PLAN-MAESTRO.md:1-28](file://docs/kh-00/PLAN-MAESTRO.md#L1-L28)
- [package.json:1-12](file://package.json#L1-L12)

## Estructura del Proyecto

La documentación normativa vive principalmente en `docs/kh-00/`. Esa carpeta contiene:

- La fuente maestra única: `PLAN-MAESTRO.md`.
- El roadmap reconciliado: `ROADMAP.md`.
- El índice normativo: `INDICE-DOCUMENTACION-VIGENTE.md`.
- Los gates, evidencias y matrices de cierre: `GATE-*`, `INFORME-CIERRE-KH00R1.md`, `MATRIZ-AJUSTES-KH00R1.md`, `MATRIZ-BACKLOG-RECONCILIADO.md`.
- El backlog operativo de `KH-01`: `BACKLOG-KH-01-DETALLADO.md`.
- Contratos vigentes, vocabulario e inventario de activos pendientes.
- ADRs revisados bajo `adr/` y ADRs históricos sustituidos bajo `adr/v1-kh00/`.

El código productivo se organiza según la convención declarada: los núcleos de dominio son módulos ESM `.mjs` con su declaración TypeScript `.d.mts` escrita a mano, más archivos `.ts` de integración. No existe un paso de compilación sobre los `.mjs`; por eso esta documentación no describe un build de TypeScript para esos módulos.

```mermaid
graph TB
A["docs/kh-00"] --> B["PLAN-MAESTRO.md<br/>Fuente maestra v0.2.1"]
A --> C["ROADMAP.md<br/>Secuencia KH-00 a KH-09"]
A --> D["INDICE-DOCUMENTACION-VIGENTE.md<br/>Jerarquía normativa"]
A --> E["BACKLOG-KH-01-DETALLADO.md<br/>Orden obligatorio KH-01"]
A --> F["Matrices y cierres<br/>KH-00R.1"]
A --> G["Contratos API y vocabulario"]
A --> H["ADRs vigentes y históricos"]
I["src/lib/*.mjs + *.ts"] --> J["Núcleos de dominio y glue"]
K["src/pages/*"] --> L["BFF Astro SSR"]
M["strapi/*"] --> N["CMS Strapi 5"]
O["nginx.conf"] --> P["Perímetro y proxy"]
```

**Diagrama fuentes**
- [PLAN-MAESTRO.md:311-335](file://docs/kh-00/PLAN-MAESTRO.md#L311-L335)
- [INDICE-DOCUMENTACION-VIGENTE.md:23-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L23-L62)

**Fuentes de sección**
- [PLAN-MAESTRO.md:311-335](file://docs/kh-00/PLAN-MAESTRO.md#L311-L335)
- [INDICE-DOCUMENTACION-VIGENTE.md:1-20](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L20)

## Componentes Centrales

Los componentes centrales desde la perspectiva de gobierno y hoja de ruta son:

| Componente | Rol en el plan | Estado normativo relevante |
|---|---|---|
| Plan Maestro v0.2.1 | Fuente estratégica única | Vigente; pendiente Gate Entrada `KH-01` |
| Roadmap reconciliado | Secuencia lógica de épicas y gates | Vigente; sprints nominales solo referencia |
| Índice documental vigente | Precedencia y catálogo maestro | Vigente; define jerarquía de 6 niveles |
| Informe de cierre KH-00R.1 | Dictamen final | `APTO CON CONDICIONES` |
| Matriz de ajustes KH-00R.1 | Trazabilidad de `AJ-01`–`AJ-14` | Vigente |
| Backlog detallado `KH-01` | Orden real de ejecución | P0 bloqueante |
| Modelo pedagógico `kh-ped-01` | Contexto normativo complementario | Propuesto; no modifica `KH-01` |

El Plan Maestro establece tres versiones claras:

- **V1 — Infraestructura y gestión:** descubrir, adquirir y gestionar con seguridad. Incluye `KH-01`, `KH-02`, `KH-03` y `KH-04`.
- **V2 — Aprendizaje y experiencias:** desarrollar capacidades y participar. Requiere convergencia de `KH-05`, `KH-06` y `KH-07` en el Gate V2.
- **V3 — Apropiación y colaboración:** aplicar, evidenciar, compartir y mejorar. Incluye proyectos personales, evidencias privadas, aliados curados, comunidad e inteligencia contextual.

El alcance inicial excluye crear proveedor de identidad, pasarela, motor de reservas o microservicios paralelos. Tampoco habilita `preventa` en V1.

**Fuentes de sección**
- [PLAN-MAESTRO.md:53-71](file://docs/kh-00/PLAN-MAESTRO.md#L53-L71)
- [PLAN-MAESTRO.md:94-95](file://docs/kh-00/PLAN-MAESTRO.md#L94-L95)
- [ROADMAP.md:40-54](file://docs/kh-00/ROADMAP.md#L40-L54)

## Vista General de la Arquitectura

La arquitectura tecnológica descrita en el Plan Maestro muestra que `formacion.iwage.co` no es autosuficiente. El flujo normal involucra:

- Usuarios y productores acceden al portal.
- Nginx protege el perímetro y enruta tráfico público, activos públicos y rutas protegidas.
- El BFF Astro en SSR aplica autenticación, políticas de acceso, generación de páginas y llamadas seguras.
- Strapi gestiona contenido y puede acceder a almacenamiento privado.
- `app_reservas` es el sistema final de identidad, compras, cupos y outbox durable de pagos.
- n8n recibe eventos no críticos.
- Qdrant participa en la búsqueda contextual de V3 con pre-filtrado por concesión de acceso.

```mermaid
flowchart TD
Usuario["Usuario o Productor"] --> Portal["Portal formacion.iwage.co"]
Portal --> Nginx["Nginx: perímetro endurecido"]
Nginx --> Astro["BFF Astro SSR"]
Nginx --> Strapi["Strapi v5: CMS"]
Astro --> Strapi
Astro --> Privado["Almacenamiento privado"]
Strapi --> BaseDatos["PostgreSQL"]
Astro --> Redis["Redis: sesiones y caché"]
Reservas["app_reservas"] --> Astro
Astro --> N8N["n8n: eventos no críticos"]
Astro --> Qdrant["Qdrant: búsqueda contextual V3"]
```

**Diagrama fuentes**
- [PLAN-MAESTRO.md:132-147](file://docs/kh-00/PLAN-MAESTRO.md#L132-L147)

Esta representación no implica que todos los componentes estén completamente implementados en producción. El informe de cierre señala riesgos residuales, como la ausencia de mount `/app/private-files` hasta ejecutar `KH-01`, la exposición potencial de `/uploads/*` sin ACL y la falta de persistencia durable del outbox de pagos hasta `KH-03.5`.

**Fuentes de sección**
- [PLAN-MAESTRO.md:130-149](file://docs/kh-00/PLAN-MAESTRO.md#L130-L149)
- [INFORME-CIERRE-KH00R1.md:64-69](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L64-L69)

## Análisis Detallado por Componente

### Plan Maestro v0.2.1

El Plan Maestro es el documento canónico de referencia para producto, arquitectura, desarrollo, operación editorial y aseguramiento de calidad. Contiene visión, línea base verificada, modelo de dominio, contratos, ruta detallada, migración, piloto vertical, gobernanza, indicadores, riesgos y liberación.

Su versión actual es **0.2.1**, fechada el 27 de noviembre de 2026, con estado “Cierre documental KH-00R.1” y dependencia de aprobaciones explícitas para el Gate de Entrada `KH-01`.

Entre sus elementos más relevantes para este documento están:

- La estrategia evolutiva aditiva sobre Astro 7.1.3 SSR, Nginx, Strapi v5, PostgreSQL 16 y Redis 7.
- Las tres versiones V1, V2 y V3 con objetivos observables.
- El diagnóstico AS-IS, incluyendo cero activos binarios descargables reales y cero estudiantes, matrículas, progresos, entregas ni certificados.
- Las seis colecciones aditivas y las once conservadas.
- La cardinalidad estricta opcional `N:1` entre `AccessGrant` y matrícula.
- La elegibilidad comercial calculada en backend mediante `release_readiness`.
- El orden obligatorio de `KH-01`.
- La política de rollback diferenciado antes y después de adquisiciones reales.

**Fuentes de sección**
- [PLAN-MAESTRO.md:15-27](file://docs/kh-00/PLAN-MAESTRO.md#L15-L27)
- [PLAN-MAESTRO.md:53-71](file://docs/kh-00/PLAN-MAESTRO.md#L53-L71)
- [PLAN-MAESTRO.md:98-119](file://docs/kh-00/PLAN-MAESTRO.md#L98-L119)
- [PLAN-MAESTRO.md:153-218](file://docs/kh-00/PLAN-MAESTRO.md#L153-L218)
- [PLAN-MAESTRO.md:222-237](file://docs/kh-00/PLAN-MAESTRO.md#L222-L237)
- [PLAN-MAESTRO.md:241-247](file://docs/kh-00/PLAN-MAESTRO.md#L241-L247)

### Roadmap reconciliado V1, V2 y V3

El roadmap reconcilia las fases originales y los sprints nominales con las épicas `KH-00` a `KH-09`. Los sprints originales se mantienen únicamente como referencia no vinculante.

#### V1 — Infraestructura y gestión

V1 cubre:

- `KH-01`: staging aislado, Node 26 Active LTS, almacenamiento privado, protección de activos y evidencias, y perímetro Nginx.
- Frente paralelo de activos: olas 0 a 3 con ficha estándar de 22 campos y conciliación de 43 registros.
- `KH-02`: seis colecciones aditivas, extensiones, saneamiento y backfill auditado.
- `KH-03`: identidad estable, concesiones `N:1`, idempotencia dual, `release_readiness`, outbox durable, descarga segura y publicación mínima.
- `KH-04`: catálogo público, fichas adaptativas, biblioteca unificada y piloto vertical ampliado.

El Gate V1 exige piloto aprobado, pruebas E2E en staging y autorización explícita de producción.

#### V2 — Aprendizaje y experiencias

V2 converge tres épicas obligatorias:

- `KH-05`: studio modular, reutilización de recursos canónicos y conciliación de competencias y certificados.
- `KH-06`: edición directa de eventos sin curso, agenda personal, check-in y disponibilidad compartida con reservas.
- `KH-07`: gobernanza editorial completa por marca.

El Gate V2 requiere aprobación integral de las tres épicas.

#### V3 — Apropiación y colaboración

V3 incluye:

- `KH-08`: proyectos personales, hitos, evidencias privadas por defecto, consentimiento revocable e integración operativa con aplicaciones del ecosistema.
- `KH-09`: aliados curados, comunidad moderada, licencias institucionales e inteligencia contextual con autorización previa por concesión de acceso e identidad estable.

El Gate V3 exige cero fuga de datos y métricas validadas.

```mermaid
flowchart LR
Base["Base KH-00, KH-00R, KH-00R.1"] --> EntradaKH01["Gate Entrada KH-01"]
EntradaKH01 --> V1["V1: KH-01, Activos, KH-02, KH-03, KH-04"]
V1 --> GateV1["Gate V1"]
GateV1 --> V2["V2: KH-05 + KH-06 + KH-07"]
V2 --> GateV2["Gate V2"]
GateV2 --> V3["V3: KH-08 + KH-09"]
V3 --> GateV3["Gate V3"]
```

**Diagrama fuentes**
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)
- [PLAN-MAESTRO.md:268-288](file://docs/kh-00/PLAN-MAESTRO.md#L268-L288)

**Fuentes de sección**
- [ROADMAP.md:1-3](file://docs/kh-00/ROADMAP.md#L1-L3)
- [ROADMAP.md:40-54](file://docs/kh-00/ROADMAP.md#L40-L54)
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)

### Índice documental vigente

El índice documental vigente define la precedencia normativa. El orden es:

1. Actas y decisiones formalmente aprobadas por dirección.
2. ADR vigentes y aprobados.
3. Plan Maestro vigente.
4. Contratos técnicos y especificaciones vigentes.
5. Roadmap y backlog reconciliados.
6. Documentación histórica de `KH-00`.

Las reglas operativas obligatorias incluyen:

- Los ADR en estado `Propuesto` no autorizan implementación.
- Ante un conflicto no resuelto, se registra el bloqueo y se solicita la decisión correspondiente.
- La copia fuera de `kh-00/` es solo referencia; no deben editarse dos copias independientes.

Cuando cambia un gate o una ADR, el índice debe actualizarse para reflejar:

- Versión y estado del documento.
- Propósito actualizado.
- Ubicación canónica.
- Documento que sustituye.
- Épica relacionada.
- Responsable de aprobación.

Esto evita que un desarrollador implemente sobre un ADR propuesto o sobre un gate aún pendiente.

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:7-20](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L7-L20)
- [INDICE-DOCUMENTACION-VIGENTE.md:23-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L23-L62)

### Informe de cierre KH-00R.1

El informe de cierre KH-00R.1 es la evidencia de que la reconciliación documental llegó a la versión 0.2.1. Su clasificación final es **`APTO CON CONDICIONES`**. Esto significa que la documentación es consistente y no presenta contradicciones conocidas, pero **no autoriza iniciar producción ni siquiera staging sin aprobaciones explícitas**.

El cierre aplicó documentalmente los 14 ajustes `AJ-01` a `AJ-14`, incluyendo:

- Modelo unificado de seis colecciones aditivas y once conservadas.
- Cardinalidad estricta opcional `N:1`.
- Jerarquía documental de seis niveles.
- Orden obligatorio de `KH-01`.
- Aprobación escalonada por gates.
- Elegibilidad comercial calculada en backend.
- Políticas de versión y snapshot inmutable.
- Aislamiento integral de staging.
- Estrategia de pruebas basada en mínimo de regresión más pruebas nuevas.
- Seguridad perimetral y delimitación de evidencias.
- Convergencia de V2 en `KH-05 + KH-06 + KH-07`.
- Ficha estándar de 22 campos sin doble conteo.
- Rollback diferenciado pre y post adquisiciones reales.
- Consistencia cruzada entre documentos.

El resultado de validación automática confirmó cero menciones residuales incorrectas, advertencia histórica en los doce archivos históricos, trazabilidad completa de historias, registro completo de ajustes, cero enlaces rotos, cero diagramas obsoletos, cero secretos y cero cambios productivos.

**Fuentes de sección**
- [INFORME-CIERRE-KH00R1.md:1-14](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L1-L14)
- [INFORME-CIERRE-KH00R1.md:15-39](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L15-L39)
- [INFORME-CIERRE-KH00R1.md:53-82](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L53-L82)
- [INFORME-CIERRE-KH00R1.md:84-90](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L84-L90)

### Matriz de ajustes KH-00R.1

La matriz de ajustes KH-00R.1 es la traza técnica de lo que cambió en la documentación durante el cierre. Cada fila vincula un ajuste con el documento afectado, el cambio aplicado, la evidencia y el estado.

Un detalle importante es la regla `AJ-14`: ningún cambio solo documental se marca como `Implementado`. Los estados válidos reflejan estrictamente su situación documental o de aprobación pendiente. Esto impide confundir documentación actualizada con despliegue productivo.

Los ajustes más relevantes para este documento son:

| Ajuste | Impacto principal |
|---|---|
| `AJ-01` | Seis colecciones aditivas, once conservadas y ocho invariantes |
| `AJ-02` | Cardinalidad `N:1` opcional, identidad estable e idempotencia dual |
| `AJ-03` | Fuente maestra única y jerarquía de seis niveles |
| `AJ-04` | Orden obligatorio de `KH-01` |
| `AJ-05` | Gates escalonados y separación staging vs producción |
| `AJ-06` | `release_readiness` calculada en backend y `preventa` deshabilitado en V1 |
| `AJ-07` | Políticas de versión, snapshot inmutable y archivado |
| `AJ-08` | Aislamiento integral de staging y Node 26 Active LTS |
| `AJ-09` | Mínimo de regresión más pruebas nuevas por épica |
| `AJ-10` | Perímetro Nginx, token granular y permisos por rol/marca/titularidad |
| `AJ-11` | Corrección del roadmap y convergencia en Gate V2 |
| `AJ-12` | Ficha estándar de 22 campos y conciliación de 43 registros |
| `AJ-13` | Rollback diferenciado y auditoría de lotes |
| `AJ-14` | Consistencia cruzada y creación de contratos vigentes |

**Fuentes de sección**
- [MATRIZ-AJUSTES-KH00R1.md:1-22](file://docs/kh-00/MATRIZ-AJUSTES-KH00R1.md#L1-L22)

### Backlog detallado KH-01

El backlog detallado de `KH-01` es la fuente de trabajo vinculada a los gates `KH-01` a `KH-09` porque fija la primera barrera crítica. Su prioridad es P0 y su restricción de salida es clara: no se puede iniciar `KH-02` ni habilitar nuevas adquisiciones comerciales hasta aprobar todas las historias y el `GATE-KH-01`.

El orden obligatorio de ejecución es:

1. `KH-01.4`: entorno `formacion_staging` aislado, upgrade a Node 26 Active LTS, respaldos y línea base de pruebas.
2. `KH-01.1`: montaje de `/app/private-files` y lectura segura.
3. `KH-01.2`: cierre del bypass ACL en `/uploads` y protección de activos descargables.
4. `KH-01.3`: protección de evidencias privadas estudiantiles.
5. `KH-01.5`: seguridad perimetral Nginx, retiro de enlace `/admin` y token granular Strapi.
6. `GATE-KH-01`: validación integral de cierre.

El cierre de `KH-01` exige un informe de pruebas con formato obligatorio, incluyendo commit, entorno, comando, casos ejecutados, aprobados, fallidos, omitidos con justificación, evidencias y riesgos residuales. La aprobación de `GATE-KH-01` habilita `KH-02` en staging; cualquier paso a producción requiere autorización separada.

**Fuentes de sección**
- [BACKLOG-KH-01-DETALLADO.md:1-20](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md#L1-L20)
- [BACKLOG-KH-01-DETALLADO.md:23-69](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md#L23-L69)
- [BACKLOG-KH-01-DETALLADO.md:72-78](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md#L72-L78)

### Modelo pedagógico kh-ped-01

El directorio `docs/kh-ped-01/` define el modelo pedagógico de misiones y experiencia phygital. Debe tratarse como **contexto normativo del producto**, no como código implementado.

El README de `kh-ped-01` declara explícitamente que:

- Es una especificación pedagógica y experiencial complementaria al Plan Maestro vigente.
- No sustituye la arquitectura técnica aprobada.
- No modifica los gates de V1.
- No interrumpe la ejecución de `KH-01`.

Sus fundamentos incluyen:

- Preservar marketplace, biblioteca y compra independiente.
- Diferenciar conocimiento disponible, capacidades desarrolladas y conocimiento apropiado.
- Diseñar desde problemas, acciones y resultados.
- Aprendizaje activo, colaborativo y basado en evidencia.
- Rechazo de neuromitos, gamificación manipulativa y métricas de vanidad.
- Espacios físicos y aplicaciones operativas como eje phygital.
- Validación experimental antes de infraestructura compleja.
- Soberanía, privacidad, interoperabilidad y control de derechos.

El modelo propone componer Misiones Vivas reutilizando entidades existentes como programa, módulo, lección, edición de cohorte, entrega práctica y certificado, sin crear entidades redundantes. También diferencia lo adoptado inmediatamente a nivel editorial, lo adaptado al modelo de colecciones y lo descartado o diferido.

Por ejemplo, se descartan SaaS comunitarios de pago, instalación de un LMS paralelo, sustitución de `app_reservas`, clasificación por VAK y flotas VR tempranas. Lo offline-first, Open Badges 3.0, evaluador de LRS y modos pedagógicos de IA se diferieron a etapas posteriores tras evidencia experimental.

**Fuentes de sección**
- [README.md (kh-ped-01):1-19](file://docs/kh-ped-01/README.md#L1-L19)
- [README.md (kh-ped-01):22-34](file://docs/kh-ped-01/README.md#L22-L34)
- [README.md (kh-ped-01):37-46](file://docs/kh-ped-01/README.md#L37-L46)
- [README.md (kh-ped-01):49-62](file://docs/kh-ped-01/README.md#L49-L62)
- [README.md (kh-ped-01):73-85](file://docs/kh-ped-01/README.md#L73-L85)

### Relación con BFF Astro, Strapi, Nginx, reservas, ecosistema, n8n y Qdrant

La relación entre estos sistemas y la hoja de ruta es contractual, no conceptual:

| Sistema | Relación con la hoja de ruta |
|---|---|
| BFF Astro | Sirve el portal en SSR, aplica autenticación, genera rutas públicas y protegidas, y orquesta llamadas seguras a Strapi, reservas y almacenamiento privado. |
| Strapi | Gestiona contenido y content-types; no es el único sistema de identidad ni de concesiones. |
| Nginx | Define el perímetro endurecido, expone rutas públicas y protege rutas sensibles. |
| Reservas | Es el sistema final de identidad, compras, cupos y outbox durable de pagos. |
| Ecosistema | Participa en V3 mediante aliados curados, licencias institucionales, comunidad e integraciones HMAC. |
| n8n | Recibe eventos no críticos; no es el canal crítico de transacciones comerciales. |
| Qdrant | Participa en búsqueda contextual de V3 con pre-filtrado por concesión de acceso e identidad estable. |

El Plan Maestro indica que la integración entre servicios se firma con HMAC sobre un canonical request y que las variables de entorno implicadas no deben reproducirse como secretos.

**Fuentes de sección**
- [PLAN-MAESTRO.md:130-149](file://docs/kh-00/PLAN-MAESTRO.md#L130-L149)
- [PLAN-MAESTRO.md:216-218](file://docs/kh-00/PLAN-MAESTRO.md#L216-L218)

## Análisis de Dependencias

Las dependencias normativas son tan importantes como las dependencias técnicas. El roadmap muestra que varios gates dependen de otros gates y de decisiones específicas.

```mermaid
flowchart TD
KH00["KH-00 Completada"] --> KH00R["KH-00R Completada"]
KH00R --> KH00R1["KH-00R.1 Completada"]
KH00R1 --> EntradaKH01["Entrada KH-01: decisiones y ADRs"]
EntradaKH01 --> KH01["KH-01"]
KH01 --> SalidaKH01["Salida KH-01 / Entrada KH-02"]
SalidaKH01 --> KH02["KH-02"]
KH02 --> EntradaKH03["Entrada KH-03: contratos y ADR-002"]
EntradaKH03 --> KH03["KH-03"]
KH03 --> EntradaKH04["Entrada KH-04: pub. mínima y piloto"]
EntradaKH04 --> KH04["KH-04"]
KH04 --> GateV1["Gate V1"]
GateV1 --> KH05["KH-05"]
GateV1 --> KH06["KH-06"]
KH05 --> KH07["KH-07"]
KH06 --> GateV2["Gate V2"]
KH07 --> GateV2
GateV2 --> KH08["KH-08"]
KH08 --> KH09["KH-09"]
KH09 --> GateV3["Gate V3"]
```

**Diagrama fuentes**
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)

Las dependencias clave son:

- `KH-01` depende de decisiones `D-07`, `A-01` a `A-04`, `A-06`, `ADR-003` y `ADR-005`.
- `KH-02` depende del Gate `KH-01` aprobado y de decisiones y ADRs adicionales.
- `KH-03` depende de contratos vigentes y `ADR-002`.
- `KH-04` depende de `KH-03`, publicación mínima, activos piloto y outbox durable comprobado.
- `Gate V2` depende de `KH-05`, `KH-06` y `KH-07`.
- `Gate V3` depende de proyectos aplicados, comunidad curada, licencias e inteligencia contextual validada.

**Fuentes de sección**
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)

## Consideraciones de Rendimiento

Desde la perspectiva de este documento, las consideraciones de rendimiento están ligadas a la estabilidad del rollout y a la integridad de los datos, no solo a tiempos de respuesta.

Aspectos relevantes declarados en la documentación vigente incluyen:

- El runtime requerido es **Node.js 26 Active LTS**, declarado en `engines.node` como `>=26.0.0`.
- Las pruebas usan el runner nativo: `npm test` equivale a `node --test tests/*.test.mjs`.
- El mínimo de regresión son 23 casos base más pruebas nuevas por épica.
- El aislamiento de staging debe verificar que no puede leer ni escribir en datos productivos.
- El outbox durable de pagos es prioritario en `KH-03.5`.
- El rollback antes de adquisiciones reales permite ensayos destructivos con backup y comparación de inventarios.
- Después de adquisiciones reales, prohibida la restauración destructiva como rollback ordinario.

Estas reglas protegen el rendimiento operativo evitando rollbacks manuales sobre datos reales y reduciendo el riesgo de pérdida de concesiones, matrículas, progresos, evidencias o certificados.

**Fuentes de sección**
- [package.json:36-38](file://package.json#L36-L38)
- [package.json:6-12](file://package.json#L6-L12)
- [PLAN-MAESTRO.md:241-247](file://docs/kh-00/PLAN-MAESTRO.md#L241-L247)
- [PLAN-MAESTRO.md:254-257](file://docs/kh-00/PLAN-MAESTRO.md#L254-L257)
- [BACKLOG-KH-01-DETALLADO.md:25-34](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md#L25-L34)

## Guía de Solución de Problemas

Esta guía responde a errores comunes cuando un equipo intenta avanzar sin consultar primero la documentación normativa.

### Un desarrollador quiere proponer un cambio técnico

Antes de abrir un issue o un pull request, sigue este orden:

1. Abre `docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md` y verifica la precedencia normativa.
2. Confirma si el cambio afecta V1, V2 o V3 según `ROADMAP.md`.
3. Verifica si el cambio toca un contrato técnico definido en `CONTRATOS-API-VIGENTES.md`.
4. Revisa si existe un ADR relacionado y su estado: `Propuesto` no autoriza implementación.
5. Si el cambio altera un gate, actualiza también el índice documental con versión, estado, propósito, ubicación canónica, documento que sustituye, épica responsable y aprobador.
6. Si el cambio afecta `KH-01`, respeta el orden obligatorio y no asumes que `KH-01.1` puede ejecutarse antes de `KH-01.4`.

### Un operador necesita saber si una funcionalidad pertenece a V1, V2 o V3

Usa estas preguntas rápidas:

- ¿Descubrir, adquirir, gestionar, proteger activos o evidencias? → Probablemente V1.
- ¿Studio modular, agenda, eventos directos o gobernanza editorial? → Probablemente V2.
- ¿Proyectos personales, evidencias privadas, aliados curados, comunidad o IA contextual? → Probablemente V3.
- ¿Compra independiente o descarga de recurso sin cursar cohorte completa? → Pertenece al alcance preservado de V1.
- ¿Crear identidad, pasarela o motor de reservas propio? → Fuera del alcance inicial.

Si la respuesta genera duda, consulta primero el roadmap reconciliado y el índice documental vigente antes de asumir que el código existente ya autoriza producción.

### Un gate está bloqueado

Los bloqueadores típicos son:

- ADR en estado `Propuesto`.
- Decisiones pendientes `D-01` a `D-07` o `A-01` a `A-06`.
- Falta de pruebas verdes en staging.
- Ausencia de informe de cambios, riesgos residuales y plan de reversión.
- Aprobación de staging interpretada como aprobación de producción.

La regla es clara: ninguna aprobación de staging autoriza despliegue productivo.

**Fuentes de sección**
- [INDICE-DOCUMENTACION-VIGENTE.md:7-20](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L7-L20)
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)
- [BACKLOG-KH-01-DETALLADO.md:1-6](file://docs/kh-00/BACKLOG-KH-01-DETALLADO.md#L1-L6)
- [INFORME-CIERRE-KH00R1.md:44-52](file://docs/kh-00/INFORME-CIERRE-KH00R1.md#L44-L52)

## Conclusión

El Plan Maestro v0.2.1, el roadmap reconciliado y el índice documental vigente forman un conjunto coherente de normas para app_formacion. Sus mensajes principales son:

- Formación Hub busca ser el portal centralizador de formación del Hub Iwagé sin duplicar identidad, pagos ni reservas.
- V1 estabiliza infraestructura, seguridad, concesiones, catálogo y biblioteca.
- V2 consolida aprendizaje, experiencias y gobernanza editorial.
- V3 avanza hacia apropiación, colaboración, ecosistema e inteligencia contextual.
- La documentación normativa tiene precedencia clara y los ADRs propuestos no autorizan implementación.
- `KH-01` es la primera barrera crítica y su orden real no coincide con sus identificadores numéricos.
- El modelo pedagógico de `kh-ped-01` es contexto normativo complementario, no código implementado.
- Staging y producción requieren autorizaciones separadas.

Antes de proponer cualquier cambio técnico, la pregunta correcta no es “¿qué puedo implementar?”, sino “¿qué dice el Plan Maestro vigente, el roadmap y el índice documental sobre este cambio?”.

[No se añaden fuentes aquí porque esta sección resume hallazgos sin analizar nuevos archivos]

## Apéndices

### Ejemplo práctico: flujo de consulta antes de un cambio técnico

```mermaid
flowchart TD
Inicio["Inicio: propuesta de cambio"] --> Nivel["Consultar nivel normativo superior"]
Nivel --> Version["Verificar versión del Plan Maestro"]
Version --> Alcance{"¿Pertenece a V1, V2 o V3?"}
Alcance --> |V1| V1["Revisar KH-01 a KH-04"]
Alcance --> |V2| V2["Revisar KH-05, KH-06 y KH-07"]
Alcance --> |V3| V3["Revisar KH-08 y KH-09"]
V1 --> Contrato{"¿Alterar contrato API?"}
V2 --> Contrato
V3 --> Contrato
Contrato --> |Sí| ContratoAPI["Actualizar CONTRATOS-API-VIGENTES.md"]
Contrato --> |No| ADR{"¿Existe ADR relacionado?"}
ContratoAPI --> ADR
ADR --> |Propuesto| Bloqueo["Registrar bloqueo y escalar"]
ADR --> |Aprobado| Implementar["Implementar con pruebas y evidencia"]
Bloqueo --> EsperarDecisión["Esperar decisión formal"]
Implementar --> Cierre["Cerrar con evidencia y riesgos residuales"]
```

[Este diagrama ilustra un flujo de trabajo derivado de las reglas documentales; no mapea funciones específicas del código]

### Ejemplo práctico: verificación rápida de pertenencia a versión

```mermaid
flowchart TD
Funcionalidad["Funcionalidad nueva"] --> Pregunta1{"¿Es descubrimiento, adquisición o gestión segura?"}
Pregunta1 --> |Sí| V1["Clasificar como V1"]
Pregunta1 --> |No| Pregunta2{"¿Es studio, agenda, evento directo o gobernanza editorial?"}
Pregunta2 --> |Sí| V2["Clasificar como V2"]
Pregunta2 --> |No| Pregunta3{"¿Es proyecto personal, evidencia privada, aliado, comunidad o IA contextual?"}
Pregunta3 --> |Sí| V3["Clasificar como V3"]
Pregunta3 --> |No| Externo{"¿Implica identidad, pasarela o motor de reservas propio?"}
Externo --> |Sí| FueraAlcance["Fuera del alcance inicial"]
Externo --> |No| Revisar["Revisar roadmap y contrato vigente"]
```

[Este diagrama refleja reglas declaradas en el Plan Maestro y el roadmap; no representa un componente ejecutable]