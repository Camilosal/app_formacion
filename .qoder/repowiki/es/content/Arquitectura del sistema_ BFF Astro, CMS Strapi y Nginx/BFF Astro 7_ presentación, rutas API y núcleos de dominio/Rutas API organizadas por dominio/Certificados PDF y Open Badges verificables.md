# Certificados PDF y Open Badges verificables

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/certificados/[codigo]/pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [src/lib/certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [src/lib/kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [src/lib/certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [strapi/src/api/certificado/content-types/certificado/schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [strapi/src/api/certificado/services/certificado.ts](file://strapi/src/api/certificado/services/certificado.ts)
- [src/pages/verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [nginx.conf](file://nginx.conf)
- [tests/certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Índice
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de las rutas API](#análisis-detallado-de-las-rutas-api)
6. [Generación de PDFs por certificado-emisión.ts](#generación-de-pdfs-por-certificado-emissionts)
7. [Producción de badges JSON públicos por kh-openbadges-core.mjs](#producción-de-badges-json-públicos-por-kh-openbadges-coremjs)
8. [Relación con el content-type Strapi certificado](#relación-con-el-content-type-strapi-certificado)
9. [Auditoría de emisión y ciclo de vida del certificado](#auditoría-de-emisión-y-ciclo-de-vida-del-certificado)
10. [Ejemplos reales de solicitudes y respuestas](#ejemplos-reales-de-solicitudes-y-respuestas)
11. [Errores comunes](#errores-comunes)
12. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
13. [Guía de solución de problemas](#guía-de-solución-de-problemas)
14. [Conclusiones](#conclusiones)

## Introducción

Este documento describe cómo se emiten, verifican y exponen los certificados verificables del sistema de formación. El flujo tiene dos caras:

- **Emisión**: un proceso interno calcula elegibilidad, genera un código único, firma integridad, crea el registro `certificados` en Strapi y construye un badge JSON Open Badges 3.0 cuando aplica.
- **Exposición pública**: una ruta devuelve un PDF descargable y otra expone un JSON-LD público que puede verificar cualquier verificador compatible con Open Badges 3.0.

El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 en servidor SSR que sirve el portal y las rutas API bajo `/api/*`.
- Un Strapi 5 sobre PostgreSQL que almacena los registros de certificados y sus metadatos.

Ambos están detrás de un nginx que aplica cabeceras de seguridad, compresión gzip, límites de tasa generales y bloqueos explícitos a rutas sensibles de Strapi.

## Estructura del proyecto relacionada con certificados

La funcionalidad se distribuye entre tres capas:

| Capa | Responsable | Archivos clave |
|---|---|---|
| Rutas API públicas | Astro API Routes | `src/pages/api/certificados/[codigo]/pdf.ts`, `src/pages/api/public/certificados/[codigo]/badge.json.ts` |
| Lógica de emisión | Módulo de glue TypeScript | `src/lib/certificado-emision.ts` |
| Núcleos de dominio | Módulos ESM `.mjs` | `src/lib/certificados-core.mjs`, `src/lib/kh-openbadges-core.mjs` |
| Modelo de datos | Strapi content-type | `strapi/src/api/certificado/content-types/certificado/schema.json` |
| Página de verificación | Astro page | `src/pages/verificar/[codigo].astro` |
| Infraestructura | nginx | `nginx.conf` |
| Pruebas | Node test runner | `tests/certificates.test.mjs` |

```mermaid
graph TB
Cliente["Cliente o verificador externo"] --> Nginx["nginx<br/>rate limit y cabeceras de seguridad"]
Nginx --> Astro["BFF Astro SSR<br/>rutas /api/*"]
Astro --> PdfRoute["Ruta PDF<br/>/api/certificados/[codigo]/pdf"]
Astro --> BadgeRoute["Ruta badge JSON<br/>/api/public/certificados/[codigo]/badge.json"]
Astro --> VerificarPage["Página de verificación<br/>/verificar/[codigo]"]
PdfRoute --> CorePdf["Núcleo PDF<br/>certificados-core.mjs"]
BadgeRoute --> ObCore["Núcleo Open Badges<br/>kh-openbadges-core.mjs"]
PdfRoute --> Strapi["Strapi<br/>content-type certificado"]
BadgeRoute --> Strapi
Emision["Lógica de emisión<br/>certificado-emision.ts"] --> Strapi
Emision --> ObCore
Emision --> CorePdf
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Componentes principales

### Ruta de descarga de PDF

La ruta `GET /api/certificados/[codigo]/pdf` es el punto de salida para descargar el certificado como archivo PDF.

| Aspecto | Detalle |
|---|---|
| Método HTTP | `GET` |
| Parámetro de URL | `codigo` |
| Normalización | Se trim y convierte a mayúsculas |
| Código requerido | `400` si falta |
| Certificado no encontrado | `404` |
| Certificado revocado | `410` |
| Éxito | `200` con `Content-Type: application/pdf` |
| Error interno | `500` |
| Autenticación | No requiere sesión ni token; depende de la validez del código |
| Caché | `private, max-age=60` |

La ruta consulta Strapi por `codigo_verificacion`, valida que no esté revocado, construye el PDF con `buildCertificatePdfBytes` y responde con nombre de archivo basado en el código de verificación.

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

### Ruta pública de insignia Open Badges 3.0

La ruta `GET /api/public/certificados/[codigo]/badge.json` expone un JSON-LD público verificable.

| Aspecto | Detalle |
|---|---|
| Método HTTP | `GET` |
| Parámetro de URL | `codigo` |
| Normalización | Se trim y convierte a mayúsculas |
| Código requerido | `400` con cuerpo JSON |
| Certificado no encontrado | `404` con cuerpo JSON |
| Certificado revocado | `410` con código `certificate_revoked` |
| Umbral de rúbrica insuficiente | `409` con razón específica |
| Éxito | `200` con `Content-Type: application/ld+json; charset=utf-8` |
| Error interno | `500` con cuerpo JSON |
| Autenticación | Ninguna; es pública |
| Caché | `no-store` |

La ruta carga el certificado junto con matrícula, estudiante, entregas, programa, marca y recurso de conocimiento. Si el nivel de rúbrica cumple el umbral mínimo, construye la credencial Open Badges 3.0 mediante `buildOpenBadge3Assertion`.

**Fuentes de sección**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)

## Vista general de la arquitectura

El flujo de emisión y exposición sigue un patrón claro:

1. La lógica de emisión calcula elegibilidad y horas conciliadas.
2. Genera un código único y un hash de integridad.
3. Crea el registro `certificados` en Strapi.
4. Intenta construir un badge Open Badges 3.0 y lo guarda como campo opcional.
5. Las rutas públicas consultan ese registro y devuelven PDF o JSON-LD según corresponda.

```mermaid
sequenceDiagram
participant Operador as "Operación interna"
participant Emision as "certificado-emision.ts"
participant Strapi as "Strapi certificados"
participant ObCore as "kh-openbadges-core.mjs"
participant PdfRoute as "Ruta PDF"
participant BadgeRoute as "Ruta badge.json"
Operador->>Emision : issueCertificateForMatricula(matricula)
Emision->>Emision : evaluar reglas D-06 y rúbrica
Emision->>Emision : generar código y hash de integridad
Emision->>ObCore : buildOpenBadge3Assertion(certificado, matricula, recurso, entregas)
ObCore-->>Emision : ok o motivo de no elegibilidad
Emision->>Strapi : crear certificado con open_badge_json opcional
Emision-->>Operador : codigo_verificacion, verifyUrl, pdfUrl, openBadgeUrl
Cliente->>PdfRoute : GET /api/certificados/{codigo}/pdf
PdfRoute->>Strapi : buscar por codigo_verificacion
Strapi-->>PdfRoute : certificado vigente
PdfRoute-->>Cliente : PDF application/pdf
Verificador->>BadgeRoute : GET /api/public/certificados/{codigo}/badge.json
BadgeRoute->>Strapi : buscar certificado con populate
Strapi-->>BadgeRoute : certificado + matrícula + entregas
BadgeRoute->>ObCore : buildOpenBadge3Assertion(certificado, matricula, recurso, entregas)
ObCore-->>BadgeRoute : credencial JSON-LD o motivo
BadgeRoute-->>Verificador : application/ld+json o error estructurado
```

**Fuentes del diagrama**
- [src/lib/certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)
- [src/lib/kh-openbadges-core.mjs:14-121](file://src/lib/kh-openbadges-core.mjs#L14-L121)
- [src/pages/api/certificados/[codigo]/pdf.ts:5-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L83)

## Análisis detallado de las rutas API

### GET /api/certificados/[codigo]/pdf

#### Parámetros

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `codigo` | string | Sí | Se normaliza con `trim()` y `toUpperCase()`. Si queda vacío, retorna `400`. |

#### Respuestas exitosas

| Estado | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | Bytes de PDF | `Content-Type: application/pdf`, `Content-Disposition: inline; filename="{codigo}.pdf"`, `Cache-Control: private, max-age=60` |

#### Respuestas de error

| Estado | Cuerpo | Significado |
|---|---|---|
| `400` | Texto plano | Código faltante o vacío tras normalización. |
| `404` | Texto plano | No existe certificado con ese código. |
| `410` | Texto plano | El certificado tiene `revocado_at` establecido. |
| `500` | Texto plano | Error interno durante la generación del PDF. |

#### Flujo interno

```mermaid
flowchart TD
Inicio["Entrada GET /api/certificados/[codigo]/pdf"] --> Normalizar["Normalizar codigo a mayúsculas y sin espacios"]
Normalizar --> Validar{"codigo vacío?"}
Validar --> |Sí| Error400["Responder 400: código requerido"]
Validar --> |No| Buscar["Consultar Strapi por codigo_verificacion"]
Buscar --> Encontrado{"Certificado encontrado?"}
Encontrado --> |No| Error404["Responder 404: certificado no encontrado"]
Encontrado --> |Sí| Revocado{"revocado_at presente?"}
Revocado --> |Sí| Error410["Responder 410: certificado revocado"]
Revocado --> |No| Construir["Construir bytes PDF con buildCertificatePdfBytes"]
Construir --> Responder["Responder 200 con application/pdf"]
Responder --> Fin(["Fin"])
Error400 --> Fin
Error404 --> Fin
Error410 --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L51)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

### GET /api/public/certificados/[codigo]/badge.json

#### Parámetros

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|
| `codigo` | string | Sí | Se normaliza con `trim()` y `toUpperCase()`. Si queda vacío, retorna `400` con JSON. |

#### Respuestas exitosas

| Estado | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | JSON-LD de credencial Open Badges 3.0 | `Content-Type: application/ld+json; charset=utf-8`, `Cache-Control: no-store` |

#### Respuestas de error

| Estado | Cuerpo | Significado |
|---|---|---|
| `400` | `{ ok: false, error: "Código de certificado requerido." }` | Falta o vació el parámetro `codigo`. |
| `404` | `{ ok: false, error: "Certificado no encontrado." }` | No hay registro con ese código. |
| `410` | `{ ok: false, code: "certificate_revoked", error: "Certificado revocado." }` | El certificado tiene `revocado_at`. |
| `409` | `{ ok: false, code: "...", error: "Este certificado no cumple umbral de rúbrica Tier 6 (>= 3)..." }` | `isOpenBadge3Eligible` rechaza el certificado. |
| `500` | `{ ok: false, error: "Error consultando insignia OB3." }` | Excepción interna. |

#### Flujo interno

```mermaid
flowchart TD
Inicio["Entrada GET /api/public/certificados/[codigo]/badge.json"] --> Normalizar["Normalizar codigo a mayúsculas y sin espacios"]
Normalizar --> Validar{"codigo vacío?"}
Validar --> |Sí| Error400["Responder 400 con JSON"]
Validar --> |No| Buscar["Consultar Strapi con populate de matrícula, estudiante, entregas, programa, marca, recurso"]
Buscar --> Encontrado{"Certificado encontrado?"}
Encontrado --> |No| Error404["Responder 404 con JSON"]
Encontrado --> |Sí| Revocado{"revocado_at presente?"}
Revocado --> |Sí| Error410["Responder 410 con code certificate_revoked"]
Revocado --> |No| Construir["buildOpenBadge3Assertion(certificado, matricula, recurso, entregas, appUrl)"]
Construir --> Elegible{"ob3.ok?"}
Elegible --> |No| Error409["Responder 409 con reason de rúbrica"]
Elegible --> |Sí| Responder["Responder 200 con application/ld+json"]
Responder --> Fin(["Fin"])
Error400 --> Fin
Error404 --> Fin
Error410 --> Fin
Error409 --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L83)

**Fuentes de sección**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)

## Generación de PDFs por certificado-emisión.ts

El módulo `certificado-emision.ts` no es una ruta HTTP directa; es el orquestador de emisión. Su función principal es `issueCertificateForMatricula`.

### Responsabilidades

1. **Reutilización idempotente**: si la matrícula ya tiene `certificado.codigo_verificacion`, devuelve esa referencia sin duplicar.
2. **Bloqueo por estado**: matrículas en estados `revocada`, `expirada` o `pendiente_pago` retornan `409`.
3. **Cálculo de horas**: usa `computeConciliatedProgramHours` para digital, práctica, total, exactas, recomendadas y validación D-06.
4. **Reglas D-06**: recursos o modalidades no certificables retornan `422` con razón explícita.
5. **Elegibilidad**: evalúa progreso, asistencia, aprobación de entrega práctica, rúbrica y reflexión metacognitiva.
6. **Código y firma**: genera código único y `hash_integridad` con SHA-256 determinístico.
7. **Competencias**: construye resumen de competencias validadas desde la rúbrica o etiquetas del recurso.
8. **Badge Open Badges 3.0**: intenta construirlo antes de persistir; si falla, el campo `open_badge_json` queda nulo.
9. **Persistencia**: crea el registro `certificados` en Strapi.
10. **Actualización de matrícula**: si no estaba `completada`, la actualiza a completada con timestamp.
11. **Notificaciones y eventos**: envía evento `certificado.emitido` y evento xAPI `awarded_credential`.

```mermaid
flowchart TD
Entrada["issueCertificateForMatricula(matricula, opciones)"] --> YaEmitido{"mat.certificado.codigo_verificacion?"}
YaEmitido --> |Sí| DevolverExistente["Devolver referencia existente"]
YaEmitido --> |No| Estado{"estado revocada/expirada/pendiente_pago?"}
Estado --> |Sí| Error409["Retornar 409 con estado"]
Estado --> |No| Horas["computeConciliatedProgramHours"]
Horas --> D06{"modalidad guia_kit o certificable false?"}
D06 --> |Sí| Error422D06["Retornar 422: no emite certificado D-06"]
D06 --> |No| Elegibilidad["evaluateCertificateEligibility"]
Elegibilidad --> Elegible{"elegible o forzar?"}
Elegible --> |No| Error422["Retornar 422 con razones"]
Elegible --> |Sí| Generar["generateCertificateCode + computeIntegrityHash"]
Generar --> Rubrica["buildValidatedCompetenciesSummary"]
Rubrica --> Badge["buildOpenBadge3Assertion"]
Badge --> Persistir["strapiCreate certificados"]
Persistir --> Completar{"mat.estado != completada?"}
Completar --> |Sí| Actualizar["strapiUpdate matriculas a completada"]
Completar --> |No| Notificar
Actualizar --> Notificar["notificarEventoFormacion certificado.emitido"]
Notificar --> XAPI["emitLearningEvent awarded_credential"]
XAPI --> Resultado["Retornar codigo, verifyUrl, pdfUrl, openBadgeUrl"]
```

**Fuentes del diagrama**
- [src/lib/certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)
- [src/lib/certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [src/lib/certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [src/lib/certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

**Fuentes de sección**
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

## Producción de badges JSON públicos por kh-openbadges-core.mjs

El núcleo `kh-openbadges-core.mjs` define la versión `OPEN_BADGE_VERSION = '3.0'` y expone dos funciones clave:

- `isOpenBadge3Eligible(certificado)`
- `buildOpenBadge3Assertion({ certificado, matricula, recurso, entregas, appUrl })`

### Reglas de elegibilidad

| Condición | Resultado |
|---|---|
| Certificado nulo o no objeto | `{ eligible: false, reason: "missing_certificate" }` |
| `revocado_at` presente | `{ eligible: false, reason: "certificate_revoked" }` |
| `nivel_rubrica_alcanzado` ausente o no objeto | `{ eligible: false, reason: "rubric_tier6_missing" }` |
| `scores.B_ejecucion` menor que 3 | `{ eligible: false, reason: "rubric_below_level_3" }` |
| Cumple umbral | `{ eligible: true, reason: "ok", execScore, promedio }` |

### Campos construidos en la credencial

| Campo | Origen | Observación |
|---|---|---|
| `id` | Ruta pública del badge | Usa `appUrl` y el código codificado. |
| `issuer.id` | Slug de marca | Fallback a slug genérico. |
| `credentialSubject.id` | `subject_key` del estudiante o código | Pseudonimizado con SHA-256 truncado a 24 caracteres. |
| `validFrom` | `emitido_at` | Fallback a fecha actual. |
| `name` | Título del programa | Fallback a título genérico. |
| `description` | Descripción LTEM Tier 6 | Incluye ejecución y horas. |
| `achievement.criteria.narrative` | Rúbrica | Muestra niveles mínimos alcanzados. |
| `evidence` | Entregas públicas autorizadas | Solo si `privacidad === "publicable_autorizada"` y cumplen portafolio público. |
| `verification.verificationUrl` | Página de verificación | Apunta a `/verificar/{codigo}`. |
| `verification.integrityHashPrefix` | `hash_integridad` | Primeras 24 caracteres. |

```mermaid
classDiagram
class KhOpenBadgesCore {
+string OPEN_BADGE_VERSION
+array OPEN_BADGE_CONTEXTS
+isOpenBadge3Eligible(certificado) object
+buildOpenBadge3Assertion(params) object
}
class Certificado {
+string codigo_verificacion
+string nombre_titular_snapshot
+string titulo_programa_snapshot
+string marca_snapshot
+integer horas_certificadas
+datetime emitido_at
+datetime revocado_at
+json nivel_rubrica_alcanzado
+json competencias_validadas_json
+string hash_integridad
}
class Matricula {
+string documentId
+object programa
+object estudiante
+array entregas
}
class Recurso {
+string slug
+object marca
+array competencias_tags_json
}
KhOpenBadgesCore --> Certificado : "lee elegibilidad y metadatos"
KhOpenBadgesCore --> Matricula : "lee estudiante, programa y entregas"
KhOpenBadgesCore --> Recurso : "lee slug, marca y competencias"
```

**Fuentes del diagrama**
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

**Fuentes de sección**
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)

## Relación con el content-type Strapi certificado

El content-type `api::certificado.certificado` define el modelo persistente donde vive cada certificado emitido.

| Campo | Tipo | Restricción | Uso en el sistema |
|---|---|---|---|
| `codigo_verificacion` | string | requerido, único | Clave pública usada por PDF y badge JSON. |
| `matricula` | relación oneToOne | apunta a `api::matricula.matricula` | Vincula certificado al estudiante y programa. |
| `nombre_titular_snapshot` | string | requerido | Nombre visible en PDF y verificación. |
| `titulo_programa_snapshot` | string | requerido | Programa formativo asociado. |
| `marca_snapshot` | string | requerido | Marca o proyecto emisor. |
| `horas_certificadas` | integer | mínimo 0 | Intensidad horaria declarada. |
| `horas_digitales_minutos` | integer | mínimo 0 | Minutos digitales verificados. |
| `horas_practica_minutos` | integer | mínimo 0 | Minutos de práctica verificada. |
| `desglose_horas_json` | json | opcional | Desglose D-06 completo. |
| `competencias_validadas_json` | json | opcional | Competencias y niveles alcanzados. |
| `nivel_rubrica_alcanzado` | json | opcional | Rúbrica LTEM Tier 6 usada para elegibilidad OB3. |
| `emitido_at` | datetime | requerido | Fecha de emisión. |
| `revocado_at` | datetime | opcional | Indica revocación. |
| `hash_integridad` | string | requerido | Firma determinística usada por verificación. |
| `open_badge_json` | json | opcional | Badge generado durante emisión. |
| `open_badge_emitido_at` | datetime | opcional | Fecha de generación del badge. |
| `open_badge_version` | string | default `"3.0"` | Versión de Open Badges. |

El servicio de Strapi es un wrapper estándar creado con `factories.createCoreService('api::certificado.certificado')`; la lógica de negocio reside en el BFF Astro y en los núcleos de dominio.

```mermaid
erDiagram
CERTIFICADO {
string codigo_verificacion PK
string nombre_titular_snapshot
string titulo_programa_snapshot
string marca_snapshot
integer horas_certificadas
integer horas_digitales_minutos
integer horas_practica_minutos
json desglose_horas_json
json competencias_validadas_json
json nivel_rubrica_alcanzado
datetime emitido_at
datetime revocado_at
string hash_integridad
json open_badge_json
datetime open_badge_emitido_at
string open_badge_version
}
MATRICULA {
string documentId PK
string codigo
string estado
datetime completada_at
}
CERTIFICADO ||--|| MATRICULA : "matricula"
```

**Fuentes del diagrama**
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

**Fuentes de sección**
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [strapi/src/api/certificado/services/certificado.ts:1-4](file://strapi/src/api/certificado/services/certificado.ts#L1-L4)

## Auditoría de emisión y ciclo de vida del certificado

### Ciclo de vida

1. **Preemisión**: la matrícula debe estar en un estado habilitado y cumplir reglas D-06.
2. **Evaluación**: progreso, asistencia, entrega aprobada, rúbrica y reflexión metacognitiva se validan.
3. **Generación**: código único, hash de integridad, resumen de competencias y posible badge Open Badges 3.0.
4. **Persistencia**: creación del registro `certificados` en Strapi.
5. **Completado**: actualización opcional de la matrícula a `completada`.
6. **Exposición**: PDF y badge JSON disponibles por código.
7. **Revocación**: presencia de `revocado_at` invalida tanto PDF como badge JSON.
8. **Verificación**: página `/verificar/[codigo]` muestra estado, metadatos, hash y enlaces a PDF y badge si aplica.

### Eventos y trazabilidad

| Evento | Origen | Propósito |
|---|---|---|
| `certificado.emitido` | `notificarEventoFormacion` | Notificación operativa con código, matrícula, programa, horas, competencias y URLs. |
| `awarded_credential` | `emitLearningEvent` | Registro xAPI orientado a aprendizaje y analítica. |

### Hash de integridad

El hash se calcula con SHA-256 sobre un payload canónico formado por código, correo normalizado, título del programa y fecha de emisión, más un secreto de entorno. Esto permite verificar que el certificado no fue alterado después de su emisión.

**Fuentes de sección**
- [src/lib/certificado-emision.ts:101-151](file://src/lib/certificado-emision.ts#L101-L151)
- [src/lib/certificado-emision.ts:160-196](file://src/lib/certificado-emision.ts#L160-L196)
- [src/lib/certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

## Ejemplos reales de solicitudes y respuestas

### Descarga de PDF

**Solicitud**

```text
GET /api/certificados/HUB-CERT-ABCDEF/pdf
```

**Respuesta exitosa**

| Campo | Valor |
|---|---|
| Estado | `200` |
| `Content-Type` | `application/pdf` |
| `Content-Disposition` | `inline; filename="HUB-CERT-ABCDEF.pdf"` |
| `Cache-Control` | `private, max-age=60` |
| Cuerpo | Bytes binarios de PDF |

**Respuesta de error**

| Estado | Cuerpo |
|---|---|
| `400` | `Código requerido` |
| `404` | `Certificado no encontrado` |
| `410` | `Este certificado fue revocado` |
| `500` | Mensaje de error interno o `Error generando PDF` |

### Insignia Open Badges 3.0

**Solicitud**

```text
GET /api/public/certificados/HUB-CERT-ABCDEF/badge.json
```

**Respuesta exitosa**

| Campo | Valor |
|---|---|
| Estado | `200` |
| `Content-Type` | `application/ld+json; charset=utf-8` |
| `Cache-Control` | `no-store` |
| Cuerpo | Objeto JSON-LD con `@context`, `type`, `issuer`, `credentialSubject`, `verification`, y campos opcionales como `evidence` |

**Respuestas de error**

| Estado | Cuerpo relevante |
|---|---|
| `400` | `{ ok: false, error: "Código de certificado requerido." }` |
| `404` | `{ ok: false, error: "Certificado no encontrado." }` |
| `410` | `{ ok: false, code: "certificate_revoked", error: "Certificado revocado." }` |
| `409` | `{ ok: false, code: "...", error: "Este certificado no cumple umbral de rúbrica Tier 6 (>= 3) para emisión Open Badges 3.0." }` |
| `500` | `{ ok: false, error: "Error consultando insignia OB3." }` |

### Página de verificación

La página `/verificar/[codigo]` realiza la misma búsqueda por `codigo_verificacion` y muestra:

- Estado auténtico o revocado.
- Titular, programa, marca, horas, desglose D-06, rúbrica y competencias.
- Enlace a PDF.
- Enlace a badge JSON solo si `isOpenBadge3Eligible` es verdadero.

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L83)
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

## Errores comunes

| Error | Código | Causa probable | Acción recomendada |
|---|---|---|---|
| Código no encontrado | `404` | El código no existe en Strapi o está mal escrito. | Verificar mayúsculas, espacios y origen del código. |
| Certificado no emitido | `422` | Falta progreso, asistencia, práctica aprobada, rúbrica o reflexión. Revisar reglas D-06. | Corregir matrícula, entregas y reglas del programa. |
| Matrícula en estado inválido | `409` | Estado `revocada`, `expirada` o `pendiente_pago`. | Revisar estado de matrícula antes de emitir. |
| Recurso no certificable | `422` | Modalidad `guia_kit` o `certificable === false`. | Ajustar configuración del programa según política D-06. |
| Umbral de rúbrica insuficiente | `409` | `B_ejecucion < 3` o rúbrica incompleta. | Mejorar evaluación práctica o revisar rúbrica. |
| Certificado revocado | `410` | `revocado_at` está poblado. | No exponer enlace público; informar al titular. |
| Formato inválido en entrada | `400` | `codigo` vacío tras `trim()` y `toUpperCase()`. | Validar entrada antes de llamar la ruta. |
| Error interno de generación | `500` | Fallo en Strapi, PDF o construcción del badge. | Revisar logs, variables de entorno y dependencias. |

Las pruebas unitarias confirman comportamientos esperados:

- Los códigos siguen el patrón `HUB-CERT-` seguido de seis caracteres alfanuméricos.
- El hash es determinístico ante correos normalizados.
- El PDF comienza con `%PDF-`.
- Textos con tildes, ñ, comillas tipográficas y emojis se manejan mediante sanitización WinAnsi.

**Fuentes de sección**
- [tests/certificates.test.mjs:11-84](file://tests/certificates.test.mjs#L11-L84)
- [src/lib/certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

## Consideraciones de rendimiento

### Generación de PDFs

- Cada solicitud PDF ejecuta `PDFDocument.create()`, incrusta fuentes Helvetica, dibuja rectángulos, texto, imagen PNG y genera un QR Code.
- El caché es `private, max-age=60`, útil para navegadores pero no para CDNs compartidos.
- Recomendaciones:
  - Evitar llamadas repetidas al mismo código desde el cliente.
  - Usar caché a nivel de proxy o CDN solo si se respeta la privacidad del usuario final.
  - Monitorear tiempo de generación del QR y tamaño del PDF.
  - Limitar ancho de banda con límites de tasa generales aplicados por nginx.

### Exposición pública de badges

- La ruta badge JSON siempre responde `no-store`, lo cual impide caché agresivo.
- La construcción incluye consultas amplias a Strapi con `populate` de matrícula, estudiante, entregas, programa, marca y recurso.
- Recomendaciones:
  - Mantener índices únicos en `codigo_verificacion`.
  - Evitar repeticiones excesivas del mismo código desde clientes externos.
  - Considerar caché intermedio seguro si se implementa un verificador externo.
  - Validar que `revocado_at` sea evaluado rápidamente antes de construir el badge.

### Límites de nginx

- Zona general: `300r/m` con burst `60`.
- Zona `auth_magic`: `20r/m` con burst `10`.
- Bloqueos explícitos a `/uploads/privado`, `/private-files` y `/app/private-files`.
- Rutas administrativas sensibles de Strapi bloqueadas perimetralmente.

Estos límites protegen contra abuso, pero también pueden afectar picos legítimos de verificación masiva.

**Fuentes de sección**
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:14-27](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L14-L27)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Guía de solución de problemas

### Diagnóstico rápido

1. **El PDF devuelve `404`**
   - Verificar que `codigo_verificacion` exista en Strapi.
   - Confirmar que no haya `revocado_at`.
   - Revisar que la búsqueda use filtro `$eq` y paginación `pageSize: 1`.

2. **El badge JSON devuelve `409`**
   - Revisar `nivel_rubrica_alcanzado.scores.B_ejecucion`.
   - Confirmar que sea número finito y mayor o igual a 3.
   - Verificar que `promedio` también sea numérico.

3. **El badge JSON devuelve `410`**
   - El certificado tiene `revocado_at`.
   - No exponer enlace público hasta resolver la revocación.

4. **La emisión devuelve `422`**
   - Revisar reglas del programa: progreso, asistencia, práctica aprobada, rúbrica y reflexión.
   - Verificar horas declaradas vs minutos verificables según D-06.

5. **El PDF no contiene caracteres especiales correctamente**
   - El núcleo aplica `toWinAnsiSafe` antes de dibujar texto.
   - Caracteres fuera del rango WinAnsi se eliminan o reemplazan.

6. **El hash no coincide entre sistemas**
   - El correo debe estar normalizado a minúsculas y sin espacios.
   - El título del programa y la fecha de emisión deben coincidir exactamente.
   - El secreto de entorno debe ser consistente entre emisores y verificadores.

### Herramientas disponibles

- Pruebas unitarias con `npm test`, que ejecuta `node --test tests/*.test.mjs`.
- Verificadores de evidencia por incremento en `scripts/verify-khNN-staging.mjs`, diseñados como gates de salida hacia staging.
- Página `/verificar/[codigo]` como superficie humana de diagnóstico.

**Fuentes de sección**
- [tests/certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [src/lib/certificados-core.mjs:7-20](file://src/lib/certificados-core.mjs#L7-L20)

## Conclusiones

Las rutas de certificación están bien segmentadas:

- La ruta PDF protege la descarga privada mediante validación de código y revocación, con caché privado de corto plazo.
- La ruta badge JSON expone un formato interoperable Open Badges 3.0, pero aplica filtros estrictos de elegibilidad basados en rúbrica y consentimiento público.
- La emisión centraliza reglas D-06, integridad, notificaciones y eventos xAPI.
- El modelo Strapi mantiene un snapshot estable del certificado, incluyendo hash, horas, competencias y versión de badge.
- nginx aporta protección perimetral, compresión y límites de tasa que deben considerarse al escalar verificaciones públicas.

Para operaciones estables, conviene mantener:

- Códigos únicos y visibles en PDF, verificación y badge.
- Hash determinístico vinculado a datos inmutables del certificado.
- Evaluación clara de elegibilidad OB3 basada en rúbrica.
- Respuestas estructuradas para errores comunes.
- Monitoreo de generación de PDF y consultas amplias a Strapi.