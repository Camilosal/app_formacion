---
title: "Iwagé Conocimiento — Plan maestro de evolución de Formación Hub"
project: "Iwagé Conocimiento"
portal: "https://formacion.iwage.co"
version: "0.2.1"
status: "Cierre documental KH-00R.1; pendiente aprobación explícita de dirección (Gate Entrada KH-01)"
date: 2026-11-27
language: es-CO
---

# Iwagé Conocimiento

## Plan maestro de evolución del Portal de Formación

**Documento canónico de referencia para producto, arquitectura, desarrollo, operación editorial y aseguramiento de calidad.**

| Campo | Valor |
|---|---|
| Ubicación canónica única | `data/app_formacion/docs/kh-00/PLAN-MAESTRO.md` |
| Portal de partida | [Formación Hub Iwagé](https://formacion.iwage.co) |
| Versión del documento | **0.2.1** |
| Fecha | 27 de noviembre de 2026 |
| Estado | **Cierre documental KH-00R.1** — Pendiente aprobaciones explícitas para **Gate Entrada KH-01** |
| Estrategia | Evolución incremental y aditiva (`Astro 7.1.3 SSR + Nginx + Strapi v5 + PostgreSQL 16 + Redis 7`) |
| Horizonte | Tres versiones (V1, V2, V3), once etapas/épicas (`KH-00`, `KH-00R`, `KH-00R.1`, `KH-01`–`KH-09`) y frente paralelo de activos |
| Primer resultado | Publicar, descubrir, adquirir y consultar/descargar recursos con `AccessGrant`, `release_readiness` y outbox durable |

> **Decisión estratégica:** transformar Formación Hub en la infraestructura transversal de gestión, transferencia, aplicación y apropiación del conocimiento de Iwagé, sin reconstruir el portal ni duplicar capacidades de identidad, pagos o reservas de otros sistemas.

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Visión, alcance y principios](#2-visión-alcance-y-principios)
3. [Línea base verificada y diagnóstico AS-IS](#3-línea-base-verificada-y-diagnóstico-as-is)
4. [Experiencia de producto y arquitectura de información](#4-experiencia-de-producto-y-arquitectura-de-información)
5. [Arquitectura tecnológica y fuentes de verdad](#5-arquitectura-tecnológica-y-fuentes-de-verdad)
6. [Modelo de dominio, seis colecciones e invariantes](#6-modelo-de-dominio-seis-colecciones-e-invariantes)
7. [Identidad, concesiones N:1, versiones, elegibilidad y seguridad](#7-identidad-concesiones-n1-versiones-elegibilidad-y-seguridad)
8. [Contratos de integración vigentes](#8-contratos-de-integración-vigentes)
9. [Ruta detallada de implementación y orden KH-01](#9-ruta-detallada-de-implementación-y-orden-kh-01)
10. [Migración, continuidad y rollback sin pérdida](#10-migración-continuidad-y-rollback-sin-pérdida)
11. [Piloto vertical ampliado y estrategia de pruebas](#11-piloto-vertical-ampliado-y-estrategia-de-pruebas)
12. [Gobernanza, producción de activos y sostenibilidad](#12-gobernanza-producción-de-activos-y-sostenibilidad)
13. [Roadmap, correspondencia de backlog y jerarquía documental](#13-roadmap-correspondencia-de-backlog-y-jerarquía-documental)
14. [Indicadores y seguimiento](#14-indicadores-y-seguimiento)
15. [Riesgos, ADRs propuestos y decisiones escalonadas](#15-riesgos-adrs-propuestos-y-decisiones-escalonadas)
16. [Liberación y operación](#16-liberación-y-operación)
17. [Estado de arranque hacia KH-01](#17-estado-de-arranque-hacia-kh-01)
18. [Fuentes, jerarquía documental y control de cambios](#18-fuentes-jerarquía-documental-y-control-de-cambios)

---

## 1. Resumen ejecutivo

Iwagé busca reunir en un único espacio todos los contenidos vinculados con la generación y apropiación del conocimiento: cursos, descargables, guías, fichas, formatos, planos, protocolos, kits, herramientas, talleres, eventos, experiencias y actividades. El portal debe permitir descubrirlos, adquirirlos y administrarlos desde una identidad transversal, independientemente de qué marca los genere.

La auditoría técnica **KH-00** y su cierre documental **KH-00R / KH-00R.1** confirman una base reutilizable (`Astro 7.1.3 SSR + Strapi v5 + PostgreSQL 16 + Redis 7`) articulada con `app_reservas` (`https://reservas.iwage.co/mi-cuenta`) como único sistema de identidad final, pasarela Wompi y cupos presenciales. Antes de habilitar nuevas adquisiciones comerciales o iniciar **KH-02**, deben cerrarse en **KH-01** (exclusivamente sobre entorno aislado `staging` primero) los bloqueadores críticos detectados:

1. **Cero activos binarios entregables reales:** `formacion.files = 0`, `components_leccion_recurso_descargables = 0` y `/app/private-files` vacío.
2. **Fallas críticas en archivos privados y evidencias:** `formacion_app` no monta `/app/private-files` en `docker-compose.yml`, mientras `subir-recurso.ts` y `aula/entregas.ts` suben recursos y evidencias estudiantiles a `/public/uploads` sin ACL.
3. **Outbox de pagos sin persistencia:** `dispatchFormacionEnrollment` realiza solo 2 intentos en memoria; en `KH-03` (`KH-03.5`, P0) se adopta el patrón durable `pago_eventos` de `app_reservas`.
4. **Ventana limpia de migración:** `9` marcas, `43` programas publicados, `54` módulos, `63` lecciones, `3` ediciones y **`0` estudiantes, `0` matrículas, `0` progresos, `0` entregas y `0` certificados**.

### Liberaciones de valor

| Versión | Objetivo | Resultado observable |
|---|---|---|
| **V1 — Infraestructura y gestión** | Descubrir, adquirir y gestionar con seguridad | Staging y seguridad (`KH-01`), **6 colecciones aditivas** (`KH-02`), outbox durable + `AccessGrant` `N:1` + `release_readiness` + descarga segura + pub. mínima (`KH-03`), biblioteca unificada + catálogo adaptativo + piloto ampliado (`KH-04`) |
| **V2 — Aprendizaje y experiencias** | Desarrollar capacidades y participar | Studio modular y programas reutilizables (`KH-05`), agenda y `EventEdition` directa (`KH-06`), gobernanza editorial completa (`KH-07`) convergentes en **Gate V2** |
| **V3 — Apropiación y colaboración** | Aplicar, evidenciar, compartir y mejorar | Proyectos personales y evidencias privadas (`KH-08`), aliados curados, comunidad e IA con pre-filtrado por `AccessGrant` (`KH-09`) |

---

## 2. Visión, alcance y principios

*(Visión estratégica, lema «Aprende. Experimenta. Transforma.», dominio `formacion.iwage.co` y los 12 principios rectores preservados íntegramente desde v0.1.0).*

```mermaid
flowchart TD
    A["Granja y proyectos experimentales"] --> K["Iwagé Conocimiento (formacion.iwage.co)"]
    B["Meliponario y Café Iwagé"] --> K
    C["Turismo rural y Hospeda"] --> K
    D["Tierras e inmobiliaria rural"] --> K
    E["Espacios Plus, Marca Personal y aliados"] --> K
    K --> M["Marketplace y catálogo público"]
    K --> L["Academia y agenda"]
    M --> U["Mi espacio de conocimiento (Mi Cuenta + /mi-aprendizaje)"]
    L --> U
    U --> P["Proyectos personales y aplicación (V3)"]
    P --> V["Evidencias y contribuciones autorizadas (V3)"]
    V --> A
```

**Fuera del alcance inicial:** No crear proveedor de identidad, pasarela, motor de reservas ni microservicios paralelos. No habilitar `preventa` en V1 (`AJ-06`). No iniciar `KH-02` ni nuevas ventas antes de cerrar `GATE-KH-01`.

---

## 3. Línea base verificada y diagnóstico AS-IS

### 3.1. Inventario cuantitativo verificado (`sostenibilidad_db`)
- **`formacion`:** `9` marcas origen, **`43`** programas publicados (`Arquitectura y Mobiliario`: 16, `Agroecología y Granja`: 9, `Tierras y Finanzas`: 6, `Tecnología e IA`: 6, `Turismo y Naturaleza`: 4, `Café y Origen`: 2), `54` módulos, `63` lecciones (`25` preview), `3` ediciones (`CAFE-2026-12`, `MELI-2026-11` vencida, `NAT-2026-12`), `0` estudiantes, `0` matrículas, `0` progresos, `0` entregas, `0` certificados, `1` `evento_inbox`, `0` archivos en `files`.
- **`reservas`:** `22` `recursos_reservables` sincronizados (`19` `frm-*` + `3` talleres).
- **`espacios_plus` y `marca_personal`:** `14` recursos y `9` productos digitales con solo portadas `.jpg`/`.webp` y `0` binarios descargables.
- **`iwage`:** `58` bitácoras publicadas.

### 3.2. Hallazgos críticos y acciones

| Severidad | Hallazgo verificado | Evidencia | Épica / Historia |
|---|---|---|---|
| **Crítica** | `formacion_app` sin mount `/app/private-files` | `docker-compose.yml` | `KH-01.1` (Orden 2 tras `KH-01.4`) |
| **Crítica** | Activos y evidencias estudiantiles subidos a `/public/uploads` sin ACL | `subir-recurso.ts`, `aula/entregas.ts:88-90`, `nginx.conf:78-84` | `KH-01.2` y `KH-01.3` |
| **Crítica** | Cero binarios descargables reales para los 23 `guia_kit` | `formacion.files = 0` | Frente paralelo de activos + `release_readiness` (`AJ-06`, `AJ-12`) |
| **Alta** | `dispatchFormacionEnrollment` con solo 2 reintentos en memoria | `app_reservas/src/lib/formacion-enrollment-outbox.ts` | Outbox durable `pago_eventos` en **`KH-03.5`** (P0) |
| **Alta** | Duplicado *5 Principios*, edición vencida `MELI-2026-11` y slugs nulos en ediciones | PostgreSQL `formacion` | `D-01` + saneamiento `KH-02.3` |
| **Alta** | Desfase horario en 20 certificables | `horas_certificadas` vs `sum(duracion_minutos)` | `D-06` (Gate Certificación / `KH-05.4`) |
| **Alta** | Falta entorno staging y `npm test` falla en host en `5/13` archivos | `tests/*.test.mjs` (`18/23` en host) | **`KH-01.4`** (Orden 1 en `KH-01`) |
| **Media** | Enlace público `/admin`, exposición `/users-permissions` y token `full-access` | `PortalLayout.astro:132`, `nginx.conf:64` | `KH-01.5` (`D-07`) |
| **Media** | Duplicación 8 lecciones BioCorral + monolito `cursos/[slug].astro` (`104.8 KB`) | `lecciones_cmps`, `operacion/cursos/[slug].astro` | `KH-03.4` (pub. mínima) + `KH-05` |

---

## 4. Experiencia de producto y arquitectura de información

Se preservan los 6 componentes funcionales (**Marketplace**, **Biblioteca**, **Academia**, **Agenda**, **Laboratorio V3**, **Comunidad V3**), la distinción entre **Biblioteca pública** y **Mi biblioteca**, las fichas adaptativas con CTAs contextuales y **Mi espacio de conocimiento**.
- Cuando una ficha publicada no cumpla `release_readiness` (`AJ-06`), permanecerá visible como ficha informativa mostrando **`Próximamente`**, **`En preparación`** o **`Temporalmente no disponible`**, sin botón de compra activo.
- Vocabulario normalizado completo en [`VOCABULARIO-Y-ESTADOS.md`](./VOCABULARIO-Y-ESTADOS.md).

---

## 5. Arquitectura tecnológica y fuentes de verdad

```mermaid
flowchart TD
    User["Usuario / Productor"] -->|"formacion.iwage.co"| CF["Cloudflare Tunnel"]
    User -->|"Mi Cuenta Unificada"| ReservasWeb["reservas_web (Identidad + Wompi + Reservas + Outbox pago_eventos)"]
    Apps["app_iwage / app_gallinero / Espacios Plus / Marca Personal"] -->|"Catálogo + SSO HMAC"| FormacionNginx
    CF --> FormacionNginx["formacion_web: Nginx (:80) - perímetro endurecido"]
    FormacionNginx -->|"/uploads/* (solo portadas y públicos)"| FormacionStrapi["formacion_strapi (Strapi v5)"]
    FormacionNginx -->|"/api/assets/*/download, /api/evidencias/*, /p/*, /mi-aprendizaje"| FormacionAstro["formacion_web: Astro SSR (:4328)"]
    FormacionAstro -->|"Token granular con expiración"| FormacionStrapi
    FormacionAstro -->|"Lectura/escritura autenticada"| PrivateVol["/app/private-files (recursos/ + evidencias/)"]
    FormacionStrapi -->|"Gestión CMS"| PrivateVol
    FormacionStrapi -->|"DB formacion"| Postgres["sostenibilidad_db"]
    FormacionAstro -->|"Sesiones, Nonces, Caché ACL"| Redis["redis_app"]
    ReservasWeb <-->|"Sync ofertas + Outbox durable + AccessGrant HMAC"| FormacionAstro
    FormacionAstro -->|"Eventos no críticos"| N8N["n8n_app"]
```

*(Matriz completa de Fuentes de Verdad en [`02-arquitectura-as-is-y-to-be.md`](./02-arquitectura-as-is-y-to-be.md) y actualización de contratos en [`CONTRATOS-API-VIGENTES.md`](./CONTRATOS-API-VIGENTES.md)).*

---

## 6. Modelo de dominio, seis colecciones e invariantes

### 6.1. Núcleo aditivo: seis colecciones nuevas + once existentes (`AJ-01`)

| Entidad conceptual | Content type Strapi | Estado |
|---|---|---|
| `KnowledgeResource` | `recurso-conocimiento` | Nueva (núcleo aditivo) |
| `ResourceVersion` | `version-recurso` | Nueva (núcleo aditivo) |
| `KnowledgeAsset` | `activo-conocimiento` | Nueva (núcleo aditivo) |
| `CommercialOffer` | `oferta-comercial` | Nueva (núcleo aditivo) |
| `AccessGrant` | `concesion-acceso` | Nueva (núcleo aditivo) |
| `ResourceRelation` | `relacion-recurso` | Nueva (núcleo aditivo) |

**Once colecciones existentes conservadas y extendidas:** `programa`, `modulo`, `leccion`, `edicion-cohorte`, `estudiante`, `matricula`, `progreso-leccion`, `entrega-practica`, `certificado`, `marca-origen`, `evento-inbox`.  
La relación entre `recurso-conocimiento` y `programa` es **opcional**; un descargable no requiere módulos, lecciones ni matrículas ficticias.

```mermaid
erDiagram
    MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : publica
    RECURSO_CONOCIMIENTO ||--o| PROGRAMA : "programa_aprendizaje opcional"
    RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : versiona
    VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : contiene
    RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : origen
    RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : destino
    RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : comercializa
    RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : programa_ediciones
    OFERTA_COMERCIAL }o--o| EDICION_COHORTE : "aplica a edicion"
    ESTUDIANTE ||--o{ CONCESION_ACCESO : posee
    RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : autoriza
    OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : origina
    VERSION_RECURSO }o--o| CONCESION_ACCESO : fija_version
    CONCESION_ACCESO }o--o| MATRICULA : "N:1 opcional"
    PROGRAMA ||--o{ MODULO : agrupa
    MODULO ||--o{ LECCION : ordena
    MATRICULA ||--o{ PROGRESO_LECCION : registra
    MATRICULA ||--o{ ENTREGA_PRACTICA : recibe
    MATRICULA ||--o| CERTIFICADO : emite
    EVENTO_INBOX ||--o{ CONCESION_ACCESO : deduplica
```

### 6.2. Ocho invariantes obligatorias (`AJ-01`)
1. Un recurso puede tener múltiples versiones.
2. Un recurso puede tener múltiples ofertas.
3. Una versión puede contener múltiples activos.
4. Solo puede existir **una** versión vigente (`es_vigente = true`) por recurso.
5. Una relación semántica (`relacion-recurso`) debe identificar origen, destino y tipo.
6. Impedir relaciones duplicadas, autorreferencias inválidas y ciclos DAG (`part_of`, `requires`, `supersedes`).
7. Las relaciones semánticas **no** sustituyen automáticamente el orden pedagógico, las actividades obligatorias ni los prerrequisitos de un programa.
8. Los recursos pueden reutilizarse en múltiples programas y experiencias.

---

## 7. Identidad, concesiones N:1, versiones, elegibilidad y seguridad

1. **Identidad estable (`subject_key`, `AJ-02`):** `estudiante.subject_key` inmutable vinculado a `reservas_user_id`, `reservas_cliente_id` e `iwagranja_user_id`. El correo no es la única llave de identidad; ante conflicto entre IDs externos y correo no se fusiona automáticamente (`revision` en `eventos_inbox`).
2. **Cardinalidad estricta `N:1` opcional (`AccessGrant -> matricula`, `AJ-02`):** múltiples concesiones independientes pueden coexistir sobre un mismo recurso o respaldar una misma matrícula; revocar una concesión no borra la matrícula ni su progreso; la pérdida de acceso restringe contenido protegido conservando historial, evidencias y competencias ya demostradas; una nueva compra posterior reactiva el acceso sin duplicar progreso. En cohortes, la matrícula se contextualiza por `(subject_key, programa, edicion)`.
3. **Políticas de acceso por versión y snapshot (`AJ-07`):** `fixed_version`, `minor_updates` (`>= versión adquirida` en misma versión mayor mediante comparación semver; versiones anteriores no incluidas por defecto), `all_versions`, `time_boxed` (ventana temporal + alcance base congelado). Cada adquisición guarda un snapshot inmutable (`oferta`, `version_inicial`, `version_scope`, `licencia`, `vigencia`, `origen`).
4. **Idempotencia dual (`AJ-02`):** `eventos_inbox.event_id` (`UNIQUE`) + `concesiones_acceso.origin_dedup_key` (`UNIQUE` efectiva en PostgreSQL incorporando `(origen_activacion, referencia_externa, codigo_oferta, subject_key, recurso_id)`). Eventos tardíos `paid` no reactivan concesiones ya revocadas (`AJ-13`).
5. **Elegibilidad comercial (`release_readiness`, `AJ-06`):** servicio calculado en backend (no booleano persistido) que valida antes de activar ofertas, sincronizar a Reservas o iniciar checkout. `preventa` queda deshabilitado en V1.
6. **Seguridad perimetral y evidencias (`AJ-10`):** matriz de 9 rutas en `ADR-003`, inspección previa de Admin/Studio antes de bloquear en Nginx, tokens granulares con expiración, y acceso a evidencias estudiantiles delimitado por **rol, marca/programa asignado, responsabilidad de revisión y titularidad**.

---

## 8. Contratos de integración vigentes

La especificación normativa vigente reconciliada reside en [`CONTRATOS-API-VIGENTES.md`](./CONTRATOS-API-VIGENTES.md) (conservando [`05-especificacion-contratos-api.md`](./05-especificacion-contratos-api.md) como referencia histórica `KH-00`). Cubre las 6 colecciones, cardinalidad `N:1`, `subject_key`, idempotencia dual con `recurso_id`, políticas de versión + snapshot, `release_readiness` en backend, protección granular de `/api/evidencias/[entregaId]/archivo`, outbox durable con eventos fuera de orden y retrocompatibilidad completa.

---

## 9. Ruta detallada de implementación y orden KH-01

- **Base completada:** `KH-00` -> `KH-00R` -> `KH-00R.1`.
- **Orden obligatorio de `KH-01` (`AJ-04`, NO seguir orden numérico):**
  1. `KH-01.4` (staging integral en 13 componentes `AJ-08`, upgrade a **Node.js 26 Active LTS `node:26-alpine`** por seguridad bajo `A-06`, backups y mínimo de regresión + pruebas nuevas).
  2. `KH-01.1` (mount `/app/private-files`).
  3. `KH-01.2` (cierre `/uploads` y protección de activos).
  4. `KH-01.3` (protección de evidencias estudiantiles por rol/marca/titularidad).
  5. `KH-01.5` (perímetro Nginx tras inspección, retiro `/admin` sujeto a `D-07`, token granular).
  6. `GATE-KH-01`.
- **Frente paralelo de activos (`AJ-12`):** Ola 0 (2 piloto) + Ola 1 (15 pagos) + Ola 2 (7 gratuitos/`D-01`) + Ola 3 (19 cursos/talleres) = `43` registros contabilizados sin doble conteo.
- **`KH-02`:** 6 colecciones aditivas + invariantes + backfill auditado (`43/43` contabilizados/resueltos).
- **`KH-03`:** `subject_key`, `AccessGrant` `N:1`, `version_scope`, idempotencia dual `UNIQUE`, `release_readiness`, **outbox durable `pago_eventos` (P0)**, descarga segura y **Publicación Mínima `KH-03.4`**.
- **`KH-04`:** Catálogo `/api/public/recursos`, fichas con estado si no hay `release_readiness`, Biblioteca Unificada, colecciones y **Piloto Vertical ampliado**.
- **`KH-05` + `KH-06` + `KH-07` -> `Gate V2`:** Studio modular, `EventEdition` directa y gobernanza editorial (los tres obligatorios para `Gate V2`).
- **`KH-08` y `KH-09` -> `Gate V3`:** Laboratorio/apps y comunidad/asistente IA autorizado.

---

## 10. Migración, continuidad y rollback sin pérdida

Consolidado según [`ADR-004`](../ADR/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md) (`AJ-13`):
- **Antes de adquisiciones reales (staging / pre-corte):** permitidos ensayos destructivos con backup/restore, comparación de inventarios y scripts `--dry-run`. Cada lote registra los 10 campos obligatorios (`batch_id`, `script_version`, `executed_at`, `source_count`, `id_mapping_table`, `created_count`, `updated_count`, `exceptions`, `validation_result`, `rollback_procedure`).
- **Después de adquisiciones reales:** prohibida la restauración destructiva como rollback ordinario; se suspenden operaciones riesgosas, se revierte código conservando concesiones y tablas aditivas intactas, y se reconcilian eventos pendientes desde `app_reservas.pago_eventos` / `pagos`.

---

## 11. Piloto vertical ampliado y estrategia de pruebas

### 11.1. Piloto Vertical (`tierras-protocolo-vap-propietarios` gratis + `ep-guia-acabados-barnizado` COP 25.000)
Supera `CA-1` a `CA-10` en staging (`ADR-005`), incluyendo recuperación tras caída en `pago_eventos`, eventos fuera de orden, múltiples derechos `N:1` sin pérdida de progreso, matriz completa de versiones (`1.2.0` vs `1.0.0`, `1.1.0`, `1.2.1`, `1.3.0`, `2.0.0`, archivada, snapshot inmutable, expirada, revocada) e integridad `sha256` del PDF legible.

### 11.2. Estrategia de pruebas (`AJ-09`)
- **Principio:** la suite original de **23 casos (`13` archivos `tests/*.test.mjs`) constituye únicamente el mínimo de regresión**; cada épica exige aprobar los 23 casos base **más todas las pruebas nuevas** de su alcance en contenedor **Node 26 Active LTS (`node:26-alpine`)** con dependencias reales.
- Toda ejecución emite informe estructurado (commit, entorno, comando, ejecutados, aprobados, fallidos, omitidos con justificación, evidencias y riesgos residuales).

---

## 12. Gobernanza, producción de activos y sostenibilidad

*(Se conservan el ciclo del conocimiento, los 9 roles editoriales, la madurez independiente y los 5 niveles comerciales de v0.1.0, añadiendo la ficha estándar de producción de **22 campos** y los **9 estados de producción** en [`INVENTARIO-ACTIVOS-PENDIENTES.md`](./INVENTARIO-ACTIVOS-PENDIENTES.md)).*

---

## 13. Roadmap, correspondencia de backlog y jerarquía documental

```mermaid
flowchart LR
    KH00["KH-00 Auditoría"] --> KH00R["KH-00R Reconciliación"]
    KH00R --> KH00R1["KH-00R.1 Cierre v0.2.1"]
    KH00R1 --> G1["Gate Entrada KH-01"]
    G1 --> KH01["KH-01 (01.4->01.1->01.2->01.3->01.5)"]
    G1 --> ACT["Frente Activos (Olas 0-3)"]
    KH01 --> KH02["KH-02 (6 colecciones + backfill)"]
    KH02 --> KH03["KH-03 (Outbox P0 + AccessGrant N:1 + Pub. Mínima)"]
    ACT --> KH04
    KH03 --> KH04["KH-04 (Biblioteca + Piloto V1)"]
    KH04 --> GV1["Gate V1"]
    GV1 --> KH05["KH-05 Studio y Academia"]
    GV1 --> KH06["KH-06 Agenda y Eventos"]
    KH05 --> KH07["KH-07 Gobernanza Editorial"]
    KH05 --> GV2["Gate V2 (KH-05 + KH-06 + KH-07)"]
    KH06 --> GV2
    KH07 --> GV2
    GV2 --> KH08["KH-08 Laboratorio V3"]
    KH08 --> KH09["KH-09 Comunidad e IA V3"]
```

- Correspondencia 1 a 1 de `KH-001`–`KH-037`: [`MATRIZ-BACKLOG-RECONCILIADO.md`](./MATRIZ-BACKLOG-RECONCILIADO.md).
- Los 19 sprints originales se conservan únicamente como referencia lógica no vinculante (`AJ-11`).

---

## 14. Indicadores y seguimiento

*(Se conservan las 13 dimensiones y eventos analíticos previos, agregando `evidence_download_authorized` y `outbox_reconciliation_recovered`).*

---

## 15. Riesgos, ADRs propuestos y decisiones escalonadas

- **ADRs vigentes (todos en estado `Propuesto — pendiente aprobación explícita`):**
  [`ADR-001`](../ADR/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md), [`ADR-002`](../ADR/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md), [`ADR-003`](../ADR/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md), [`ADR-004`](../ADR/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md), [`ADR-005`](../ADR/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md).
- **Aprobación escalonada (`AJ-05`):** ver matriz completa de gates (`Entrada KH-01`, `Entrada KH-02`, `Entrada KH-03`, `Entrada KH-04`, `Certificación D-06`, y `Despliegue Productivo`) en [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md) y [`GATE-ENTRADA-KH01.md`](./GATE-ENTRADA-KH01.md).

---

## 16. Liberación y operación

### Estructura documental canónica vigente
```text
data/app_formacion/docs/
├── Curso_Maestro_BioCorral_Lecciones_y_Actividades.md
├── GUIA-REVISION-EDITORIAL-29-LECCIONES.md
├── n8n-workflow-formacion-crm.json
├── ADR/                            # ADR-001..ADR-010 vigentes (antes en kh-00/adr/)
├── Planeacion/                     # White Paper maestro y matriz de formulación
├── plans/                          # planes de diseño fechados
├── kh-00/                          # fase fundacional (v0.2.1) — este directorio
│   ├── INDICE-DOCUMENTACION-VIGENTE.md   # jerarquía y catálogo maestro vigente
│   ├── PLAN-MAESTRO.md                   # fuente maestra única (este documento)
│   ├── README.md · CHANGELOG.md · ROADMAP.md
│   ├── MATRIZ-BACKLOG-RECONCILIADO.md · MATRIZ-AJUSTES-KH00R1.md
│   ├── VOCABULARIO-Y-ESTADOS.md · CONTRATOS-API-VIGENTES.md
│   ├── BACKLOG-KH-01-DETALLADO.md · GATE-ENTRADA-KH01.md
│   ├── DECISIONES-Y-AUTORIZACIONES-KH01.md · INVENTARIO-ACTIVOS-PENDIENTES.md
│   ├── INFORME-CIERRE-KH00R1.md
│   ├── GATE-KH-01..10-EVIDENCIAS.md
│   ├── PLAN-PROMOCION-PRODUCCION-V2.md · PLAN-PROMOCION-PRODUCCION-V3.md
│   ├── ACTA-PROMOCION-V3.2-2026-12-05.md
│   └── 01-... a 07-...                   # Documentación histórica congelada (con advertencia)
├── kh-11/                          # Reconciliación de entorno y gate KH-11
├── kh-12/                          # Rutas de Conocimiento Aplicado como agregadores
├── kh-13/                          # Arquitectura editorial y estrategia de contenidos
└── kh-ped-01/                      # Arquitectura pedagógica y evolución phygital
```

> Los ADR se publican ahora en `../ADR/` (directorio de serie, no por incremento). Las
> propuestas iniciales `v1` de KH-00 se retiraron del repositorio al aprobarse su
> versión final; quedan únicamente en el historial de git.

---

## 17. Estado de arranque hacia KH-01

- **KH-00:** Completada (evidencia histórica en `01-`..`07-`).
- **KH-00R y KH-00R.1:** Completadas (`v0.2.1`).
- **Estado del Gate de Entrada `KH-01`:** **`APTO CON CONDICIONES`** (documentación consistente; pendiente aprobación explícita de `D-07`, `A-01`..`A-04`, `A-06`, `ADR-003` y `ADR-005`). **No iniciar `KH-01` ni `KH-02` sin dicha aprobación.**

---

## 18. Fuentes, jerarquía documental y control de cambios

### 18.1. Jerarquía y precedencia documental (`AJ-03`)
1. Actas y decisiones formalmente aprobadas por dirección.
2. ADR vigentes y aprobados.
3. Plan Maestro vigente (`docs/kh-00/PLAN-MAESTRO.md`).
4. Contratos técnicos y especificaciones vigentes.
5. Roadmap y backlog reconciliados.
6. Documentación histórica de KH-00.

*(Los ADR en estado `Propuesto` no autorizan implementación. Ante conflicto no resuelto, registrar bloqueo y escalar).*

### 18.2. Control de cambios

| Versión | Fecha | Cambio | Estado |
|---|---|---|---|
| 0.1.0 | 2026-11-27 | Consolidación inicial de visión, taxonomía y 37 historias | Superada |
| 0.2.0 | 2026-11-27 | Reconciliación KH-00R con evidencia KH-00, outbox P0, evidencias y unificación documental | Superada |
| **0.2.1** | **2026-11-27** | **Cierre KH-00R.1 (`AJ-01`–`AJ-14`): 6 colecciones, `N:1`, jerarquía documental, orden `KH-01`, gates escalonados, `release_readiness`, staging integral y contratos vigentes** | **Vigente — Pendiente Gate Entrada KH-01** |

---

**Fin del documento — Iwagé Conocimiento, v0.2.1.**

## Referencia aditiva de programa — KH-13 (2026-12-06)

La propuesta editorial, de orientación, confianza y transparencia se documenta en [KH-13](../kh-13/README.md), con [ADR-011 en su ubicación canónica](../kh-13/ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md). [KH-13.0-E](../kh-13/06-reconciliacion-entorno-efectivo.md) registra entorno, discrepancias y pruebas aisladas; el [gate de entrada](../kh-13/GATE-ENTRADA-KH13.md) mantiene la construcción pendiente de condiciones y autorización expresa. Esta referencia no modifica ADR-009/KH-11 ni ADR-010/KH-12.
