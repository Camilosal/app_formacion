# API de emisión de certificados y Open Badges públicos

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/certificados/[codigo]/pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [src/lib/certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [src/lib/certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [src/lib/kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [src/lib/kh-openbadges-core.d.mts](file://src/lib/kh-openbadges-core.d.mts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los endpoints](#analisis-detallado-de-los-endpoints)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe dos puntos de entrada expuestos por el BFF Astro:

- `GET /api/certificados/[codigo]/pdf`: devuelve un PDF descargable e imprimible asociado a un certificado emitido.
- `GET /api/public/certificados/[codigo]/badge.json`: devuelve una credencial verificable Open Badges 3.0 construida sobre el mismo certificado.

Ambos endpoints resuelven el certificado mediante el campo `codigo_verificacion` almacenado en Strapi, rechazan explícitamente los certificados revocados y dependen de módulos internos para generar el PDF y la insignia. El endpoint público no requiere autenticación de sesión; su seguridad se basa en que el código es secreto por sí mismo y en la verificación externa.

El sistema opera como dos despliegues separados: un BFF Astro detrás de nginx y un Strapi sobre PostgreSQL. No deben documentarse como una única aplicación monolítica.

## Estructura del proyecto relacionada con certificados

Los archivos relevantes para esta documentación son:

| Archivo | Responsabilidad |
|---|---|
| `src/pages/api/certificados/[codigo]/pdf.ts` | Endpoint privado que genera y devuelve el PDF firmado visualmente. |
| `src/pages/api/public/certificados/[codigo]/badge.json.ts` | Endpoint público que devuelve el JSON verificable Open Badges 3.0. |
| `src/lib/certificados-core.mjs` | Generación del código, hash de integridad, cálculo de horas D-06 y construcción del PDF binario. |
| `src/lib/kh-openbadges-core.mjs` | Evaluación de elegibilidad Tier 6 y construcción del assertion Open Badges 3.0. |
| `src/lib/kh-openbadges-core.d.mts` | Declaraciones TypeScript del módulo Open Badges. |
| `src/lib/certificado-emision.ts` | Flujo de emisión que crea el certificado, calcula el hash, guarda el badge y expone las URLs públicas. |
| `src/lib/strapi.ts` | Cliente HTTP hacia Strapi con token `Authorization`, timeouts y errores normalizados. |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> PdfEndpoint["GET /api/certificados/[codigo]/pdf"]
Cliente --> BadgeEndpoint["GET /api/public/certificados/[codigo]/badge.json"]
PdfEndpoint --> StrapiClient["strapiFetch"]
BadgeEndpoint --> StrapiClient
StrapiClient --> Strapi["Strapi /api/certificados"]
PdfEndpoint --> CertificadosCore["certificados-core<br/>buildCertificatePdfBytes"]
BadgeEndpoint --> OpenBadgesCore["kh-openbadges-core<br/>buildOpenBadge3Assertion"]
Emision["certificado-emision"] --> StrapiClient
Emision --> OpenBadgesCore
Emision --> CertificadosCore
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Componentes principales

### Endpoint PDF de certificado

El archivo `src/pages/api/certificados/[codigo]/pdf.ts` implementa un handler `GET` de Astro. Su flujo es:

1. Extrae `params.codigo`.
2. Aplica `trim()` y `toUpperCase()`.
3. Devuelve `400` si el código está vacío.
4. Busca el certificado por `codigo_verificacion` usando `strapiFetch`.
5. Devuelve `404` si no existe.
6. Devuelve `410` si `revocado_at` está presente.
7. Construye `verifyUrl` desde `APP_URL` más `/verificar/[codigo]`.
8. Llama a `buildCertificatePdfBytes` con los campos del certificado.
9. Responde con `application/pdf`, cabecera `Content-Disposition inline` y `Cache-Control: private, max-age=60`.
10. Captura excepciones y responde `500` con un mensaje derivado del error.

No aplica autenticación de sesión ni roles. La protección es implícita: solo quien conoce `codigo_verificacion` puede obtener el PDF.

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

### Endpoint público badge.json

El archivo `src/pages/api/public/certificados/[codigo]/badge.json.ts` implementa otro handler `GET` de Astro. Su flujo es:

1. Limpia y normaliza `params.codigo`.
2. Devuelve `400` si el código está vacío.
3. Consulta Strapi con populate de `matricula.estudiante`, `matricula.entregas.leccion`, `matricula.programa.marca` y `matricula.programa.recurso_conocimiento`.
4. Devuelve `404` si no hay certificado.
5. Devuelve `410` con `code: certificate_revoked` si está revocado.
6. Construye `appUrl` desde `APP_URL` o `url.origin`.
7. Llama a `buildOpenBadge3Assertion`.
8. Si `generated.ok` es falso, devuelve `409` con razón de elegibilidad.
9. Responde `200` con `application/ld+json; charset=utf-8` y `Cache-Control: no-store`.
10. Captura excepciones y responde `500`.

Nuevamente, no hay autenticación de sesión. El contexto operativo público se protege por secreto del código y por verificación externa.

**Fuentes de sección**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)

### Módulo de generación de PDF

`src/lib/certificados-core.mjs` contiene `buildCertificatePdfBytes`. Sus responsabilidades incluyen:

- Crear un documento PDF con `pdf-lib`.
- Usar página A4 horizontal.
- Incrustar fuentes Helvetica estándar.
- Dibujar marco institucional.
- Escribir titular, programa, marca, fecha y metadatos.
- Incluir desglose horario cuando corresponda.
- Incluir nivel de rúbrica cuando esté disponible.
- Incluir competencias validadas limitadas a tres entradas visibles.
- Escribir código de verificación y URL pública.
- Generar un QR PNG con la URL de verificación.
- Devolver bytes binarios del PDF.

El PDF no usa firma criptográfica XAdES/PAdES. Su integridad visual depende del código único, la URL de verificación y el hash guardado en el certificado.

**Fuentes de sección**
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Módulo Open Badges 3.0

`src/lib/kh-openbadges-core.mjs` exporta:

- `OPEN_BADGE_VERSION = '3.0'`.
- `OPEN_BADGE_CONTEXTS` con contextos W3C y Open Badges.
- `isOpenBadge3Eligible(certificado)`.
- `buildOpenBadge3Assertion(...)`.

La elegibilidad exige:

- Certificado válido.
- Sin `revocado_at`.
- `nivel_rubrica_alcanzado` como objeto.
- Puntuación ejecutable mayor o igual a 3.

La construcción del assertion incluye:

- `@context` doble.
- `id` apuntando al endpoint público.
- `issuer` basado en marca.
- `credentialSubject` con pseudónimo o identificador local.
- `achievement` con criterios vinculados a `/verificar/[codigo]`.
- `alignment` opcional desde competencias.
- `evidence` solo si la entrega tiene privacidad publicable y cumple portafolio público.
- `verification.type = HostedVerification`.
- `verification.verificationUrl`.
- `verification.integrityHashPrefix` con los primeros 24 caracteres del hash.

**Fuentes de sección**
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/kh-openbadges-core.d.mts:1-20](file://src/lib/kh-openbadges-core.d.mts#L1-L20)

### Flujo de emisión y relación con los endpoints

`src/lib/certificado-emision.ts` define `issueCertificateForMatricula`. Este flujo:

- Reutiliza un certificado existente si ya tiene `codigo_verificacion`.
- Rechaza matrículas en estados `revocada`, `expirada` o `pendiente_pago`.
- Calcula horas conciliadas según modalidad y duración verificable.
- Evalúa elegibilidad con reglas, progreso, asistencia, práctica aprobada y rúbrica.
- Genera código único.
- Calcula `hash_integridad` con `computeIntegrityHash`.
- Construye resumen de competencias.
- Construye assertion Open Badges antes de persistir.
- Persiste certificado con `open_badge_json`, `open_badge_emitido_at` y `open_badge_version`.
- Actualiza matrícula a `completada` cuando corresponde.
- Envía notificación y evento xAPI.
- Devuelve `pdfUrl` y `openBadgeUrl`.

Esto conecta directamente con ambos endpoints:

- `pdfUrl` apunta a `/api/certificados/[codigo]/pdf`.
- `openBadgeUrl` apunta a `/api/public/certificados/[codigo]/badge.json`.

**Fuentes de sección**
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant PdfApi as "GET /api/certificados/[codigo]/pdf"
participant BadgeApi as "GET /api/public/certificados/[codigo]/badge.json"
participant Strapi as "Strapi /api/certificados"
participant Core as "certificados-core"
participant OB as "kh-openbadges-core"
Note over Cliente,PdfApi : "Flujo PDF"
Cliente->>PdfApi : "GET /api/certificados/HUB-CERT-XXXXXX/pdf"
PdfApi->>Strapi : "Buscar por codigo_verificacion"
Strapi-->>PdfApi : "Certificado o vacío"
PdfApi->>PdfApi : "Validar código y revocación"
PdfApi->>Core : "buildCertificatePdfBytes(payload)"
Core-->>PdfApi : "bytes PDF"
PdfApi-->>Cliente : "application/pdf + Content-Disposition inline"
Note over Cliente,BadgeApi : "Flujo badge.json"
Cliente->>BadgeApi : "GET /api/public/certificados/HUB-CERT-XXXXXX/badge.json"
BadgeApi->>Strapi : "Buscar certificado con matricula y entregas"
Strapi-->>BadgeApi : "Certificado populated"
BadgeApi->>BadgeApi : "Validar código y revocación"
BadgeApi->>OB : "buildOpenBadge3Assertion(...)"
OB-->>BadgeApi : "badge o reason"
BadgeApi-->>Cliente : "application/ld+json o error 409"
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

## Análisis detallado de los endpoints

### GET /api/certificados/[codigo]/pdf

#### Propósito

Devolver un PDF descargable asociado a un certificado emitido.

#### Ruta

```text
GET /api/certificados/[codigo]/pdf
```

#### Parámetros

| Parámetro | Ubicación | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|---|
| `codigo` | ruta | cadena | Sí | Se aplica `trim()` y `toUpperCase()`. Si queda vacío, respuesta `400`. |

#### Autenticación

No se valida sesión, cookie `formacion_op_session`, rol `superadmin`, `revisor` u `operador`. La protección es por secreto del código.

#### Payload consultado en Strapi

El endpoint busca un registro del content-type `certificados` por:

- `filters.codigo_verificacion.$eq = codigo`.
- `pagination.pageSize = 1`.

Campos usados para construir el PDF:

| Campo | Uso en el PDF |
|---|---|
| `codigo_verificacion` | Código visible y nombre del archivo. |
| `nombre_titular_snapshot` | Nombre del titular. |
| `titulo_programa_snapshot` | Título del programa. |
| `marca_snapshot` | Proyecto o marca. |
| `horas_certificadas` | Intensidad certificada. |
| `horas_digitales_minutos` | Desglose horario digital. |
| `desglose_horas_json.digitalMinutes` | Valor alternativo si el campo principal falta. |
| `horas_practica_minutos` | Desglose horario práctico. |
| `desglose_horas_json.practiceMinutes` | Valor alternativo si el campo principal falta. |
| `competencias_validadas_json` | Competencias visibles. |
| `nivel_rubrica_alcanzado` | Nivel LTEM Tier 6. |
| `emitido_at` | Fecha de emisión. |

#### Respuesta exitosa

| Elemento | Valor |
|---|---|
| Estado | `200` |
| `Content-Type` | `application/pdf` |
| `Content-Disposition` | `inline; filename="[codigo].pdf"` |
| `Cache-Control` | `private, max-age=60` |
| Cuerpo | Bytes binarios del PDF generado por `buildCertificatePdfBytes`. |

#### Errores

| Condición | Estado | Cuerpo |
|---|---|---|
| `codigo` vacío tras limpieza | `400` | Texto plano indicando que se requiere código. |
| Certificado no encontrado | `404` | Texto plano indicando que no se encontró el certificado. |
| `revocado_at` presente | `410` | Texto plano indicando que fue revocado. |
| Excepción interna | `500` | Mensaje del error o texto genérico de generación de PDF. |

#### Ejemplo de llamada

```bash
curl --fail-with-body \
  --output certificado.pdf \
  "https://formacion.iwage.co/api/certificados/HUB-CERT-XXXXXX/pdf"
```

Si el cliente espera descarga directa, debe respetar `Content-Disposition: inline`. Algunos navegadores pueden abrirlo en pestaña; otros pueden descargarlo según configuración.

#### Diagrama de flujo del endpoint PDF

```mermaid
flowchart TD
Inicio["Entrada GET /api/certificados/[codigo]/pdf"] --> Limpiar["Limpiar y normalizar codigo"]
Limpiar --> Vacio{"codigo vacío?"}
Vacio --> |Sí| Error400["Respuesta 400"]
Vacio --> |No| Buscar["strapiFetch certificados por codigo_verificacion"]
Buscar --> Encontrado{"certificado encontrado?"}
Encontrado --> |No| Error404["Respuesta 404"]
Encontrado --> |Sí| Revocado{"revocado_at presente?"}
Revocado --> |Sí| Error410["Respuesta 410"]
Revocado --> |No| Generar["buildCertificatePdfBytes(payload)"]
Generar --> Binario["Response application/pdf"]
Binario --> Fin(["Salida"])
Error400 --> Fin
Error404 --> Fin
Error410 --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### GET /api/public/certificados/[codigo]/badge.json

#### Propósito

Devolver una credencial verificable Open Badges 3.0 asociada a un certificado emitido.

#### Ruta

```text
GET /api/public/certificados/[codigo]/badge.json
```

#### Parámetros

| Parámetro | Ubicación | Tipo | Obligatorio | Comportamiento |
|---|---|---|---|---|
| `codigo` | ruta | cadena | Sí | Se aplica `String()`, `trim()` y `toUpperCase()`. Si queda vacío, respuesta `400`. |

#### Autenticación

No se valida sesión ni token. El acceso es público por diseño del path `public/`. La seguridad proviene del secreto del código y de la verificación externa.

#### Payload consultado en Strapi

Además de `codigo_verificacion`, el endpoint hace populate profundo:

- `matricula.estudiante`.
- `matricula.entregas.leccion`.
- `matricula.programa.marca`.
- `matricula.programa.recurso_conocimiento`.

Estos datos son necesarios para construir issuer, achievement, alignment y evidencias públicas.

#### Esquema del badge JSON

El objeto devuelto es un assertion Open Badges 3.0 con estructura mínima:

| Campo | Tipo | Descripción |
|---|---|---|
| `@context` | array | Contextos W3C y Open Badges 3.0. |
| `id` | string | URL absoluta al endpoint público del badge. |
| `type` | array | Incluye `VerifiableCredential` y `OpenBadgeCredential`. |
| `issuer.id` | string | Perfil de marca. |
| `issuer.name` | string | Nombre de la marca. |
| `issuer.url` | string | Base de la aplicación. |
| `validFrom` | string | Fecha de emisión del certificado. |
| `name` | string | Título del programa. |
| `description` | string | Descripción complementaria con referencia a LTEM Tier 6. |
| `credentialSubject.id` | string | Pseudónimo o identificador local. |
| `credentialSubject.type` | array | `AchievementSubject`. |
| `credentialSubject.name` | string | Titular del certificado. |
| `credentialSubject.achievement.id` | string | Identificador del logro. |
| `credentialSubject.achievement.name` | string | Título del programa. |
| `credentialSubject.achievement.description` | string | Descripción con horas conciliadas. |
| `credentialSubject.achievement.criteria.narrative` | string | Referencia a verificación y puntuación ejecutable. |
| `credentialSubject.achievement.alignment` | array | Opcional; competencias alineadas. |
| `evidence` | array | Opcional; evidencias públicas autorizadas. |
| `verification.type` | string | `HostedVerification`. |
| `verification.verificationUrl` | string | URL `/verificar/[codigo]`. |
| `verification.integrityHashPrefix` | string | Primeros 24 caracteres de `hash_integridad`. |

#### Respuesta exitosa

| Elemento | Valor |
|---|---|
| Estado | `200` |
| `Content-Type` | `application/ld+json; charset=utf-8` |
| `Cache-Control` | `no-store` |
| Cuerpo | JSON indentado con el assertion completo. |

#### Errores

| Condición | Estado | Cuerpo relevante |
|---|---|---|
| `codigo` vacío | `400` | `{ ok: false, error }` |
| Certificado no encontrado | `404` | `{ ok: false, error }` |
| Certificado revocado | `410` | `{ ok: false, code: "certificate_revoked", error }` |
| No cumple umbral Tier 6 | `409` | `{ ok: false, code: generated.reason, error }` |
| Excepción interna | `500` | `{ ok: false, error }` |

#### Ejemplo de llamada

```bash
curl --fail-with-body \
  --header "Accept: application/ld+json" \
  "https://formacion.iwage.co/api/public/certificados/HUB-CERT-XXXXXX/badge.json"
```

#### Diagrama de secuencia del badge

```mermaid
sequenceDiagram
participant Cliente as "Verificador externo"
participant BadgeApi as "badge.json.ts"
participant Strapi as "Strapi certificados"
participant OB as "kh-openbadges-core"
Cliente->>BadgeApi : "GET /api/public/certificados/[codigo]/badge.json"
BadgeApi->>BadgeApi : "Normalizar codigo"
BadgeApi->>Strapi : "Buscar certificado con matricula y entregas"
Strapi-->>BadgeApi : "Certificado populated"
BadgeApi->>BadgeApi : "Validar existencia y revocación"
BadgeApi->>OB : "buildOpenBadge3Assertion(certificado, matricula, recurso, entregas, appUrl)"
OB-->>BadgeApi : "badge o reason"
BadgeApi-->>Cliente : "application/ld+json o error 409"
```

**Fuentes del diagrama**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

**Fuentes de sección**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)

### Relación entre certificado, PDF y badge

```mermaid
classDiagram
class Certificado {
+string codigo_verificacion
+string nombre_titular_snapshot
+string titulo_programa_snapshot
+string marca_snapshot
+number horas_certificadas
+number horas_digitales_minutos
+number horas_practica_minutos
+object desglose_horas_json
+array competencias_validadas_json
+object nivel_rubrica_alcanzado
+string emitido_at
+string hash_integridad
+string revocado_at
}
class PdfGenerator {
+buildCertificatePdfBytes(payload) Buffer
}
class OpenBadgeBuilder {
+isOpenBadge3Eligible(certificado) object
+buildOpenBadge3Assertion(input) object
}
class BadgeJsonEndpoint {
+GET(params, url) Response
}
class PdfEndpoint {
+GET(params) Response
}
PdfEndpoint --> Certificado : "lee por codigo_verificacion"
PdfEndpoint --> PdfGenerator : "genera bytes PDF"
BadgeJsonEndpoint --> Certificado : "lee por codigo_verificacion"
BadgeJsonEndpoint --> OpenBadgeBuilder : "construye assertion"
OpenBadgeBuilder --> Certificado : "evalúa elegibilidad"
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

## Análisis de dependencias

### Dependencias directas de los endpoints

| Archivo | Importa | Propósito |
|---|---|---|
| `src/pages/api/certificados/[codigo]/pdf.ts` | `APIRoute`, `buildCertificatePdfBytes`, `strapiFetch` | Endpoint PDF. |
| `src/pages/api/public/certificados/[codigo]/badge.json.ts` | `APIRoute`, `buildOpenBadge3Assertion`, `strapiFetch` | Endpoint badge. |
| `src/lib/certificados-core.mjs` | `node:crypto`, `pdf-lib`, `qrcode` | Código, hash, horas, PDF y QR. |
| `src/lib/kh-openbadges-core.mjs` | `node:crypto`, `isEntregaPublicPortfolioEligible` | Elegibilidad y assertion Open Badges. |
| `src/lib/strapi.ts` | `fetch` | Cliente HTTP con token y timeouts. |
| `src/lib/certificado-emision.ts` | `certificados-core`, `kh-openbadges-core`, `strapiCreate`, `strapiUpdate`, `notificar`, `kh-xapi` | Emisión completa. |

### Acoplamiento

- Los endpoints están acoplados a `strapiFetch` para lectura de `certificados`.
- El endpoint PDF está acoplado a `buildCertificatePdfBytes`.
- El endpoint badge está acoplado a `buildOpenBadge3Assertion`.
- `buildOpenBadge3Assertion` depende de `isEntregaPublicPortfolioEligible`.
- `certificado-emision` orquesta tanto la generación del PDF como la del badge antes de persistir.

### Riesgos estructurales

- Ambos endpoints dependen de Strapi sin caché local explícita en la ruta.
- El PDF se regenera en cada petición dentro del `max-age=60` de caché.
- El badge se reconstruye en tiempo real para respetar revocaciones recientes de consentimiento.
- Las respuestas de error de `strapiFetch` lanzan excepciones que terminan en `500` si no se manejan específicamente.

```mermaid
graph LR
PdfEndpoint["pdf.ts"] --> Strapi["strapi.ts"]
PdfEndpoint --> Core["certificados-core.mjs"]
BadgeEndpoint["badge.json.ts"] --> Strapi
BadgeEndpoint --> OB["kh-openbadges-core.mjs"]
OB --> Portfolio["kh-portfolio-core.mjs"]
Emision["certificado-emision.ts"] --> Strapi
Emision --> Core
Emision --> OB
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

## Consideraciones de rendimiento

- El PDF se genera por petición. Con `Cache-Control: private, max-age=60`, el proxy o navegador pueden reutilizar la respuesta privada durante 60 segundos.
- El badge JSON tiene `Cache-Control: no-store`, lo que impide caché intermedio y favorece coherencia frente a revocaciones.
- La consulta Strapi del badge hace populate profundo; esto aumenta latencia y carga en Strapi comparado con el endpoint PDF.
- `buildCertificatePdfBytes` incrusta fuente Helvetica y un QR PNG; esto implica CPU y memoria por petición.
- `buildOpenBadge3Assertion` realiza hashing SHA-256 para pseudonimización y recorre entregas para filtrar evidencias públicas.
- No hay rate limiting explícito en estos handlers; nginx o el adaptador Node pueden aplicar políticas externas.
- Para alto tráfico, considerar caché CDN solo para contenido público estable y mantener `no-store` en el badge mientras haya riesgo de revocación reciente.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de resolución de problemas

### Código inválido

**Síntoma:** `400` con mensaje indicando que se requiere código.

**Causa probable:** `params.codigo` quedó vacío tras `trim()`.

**Acción:**

- Verificar que la ruta incluya un valor no vacío.
- Confirmar que el cliente no envíe espacios o saltos de línea.
- Recordar que el endpoint aplica `toUpperCase()`, pero no valida formato `HUB-CERT-*`.

### Certificado no encontrado

**Síntoma:** `404` con mensaje indicando que no se encontró el certificado.

**Causa probable:** No hay registro con `codigo_verificacion` igual al proporcionado.

**Acción:**

- Verificar mayúsculas y espacios.
- Confirmar que el certificado fue emitido por `issueCertificateForMatricula`.
- Revisar permisos de `STRAPI_TOKEN` si `strapiFetch` falla silenciosamente antes de llegar a la lógica de negocio.

### Certificado revocado

**Síntoma:** `410` con mensaje indicando revocación.

**Causa probable:** El campo `revocado_at` está presente.

**Acción:**

- No entregar el PDF ni el badge.
- Registrar motivo de revocación fuera de la respuesta HTTP.
- En el caso del badge, usar `code: certificate_revoked` para consumidores automatizados.

### Umbral Open Badges no cumplido

**Síntoma:** `409` con `reason` de elegibilidad.

**Causa probable:** `nivel_rubrica_alcanzado` ausente o `B_ejecucion < 3`.

**Acción:**

- Revisar evaluación de rúbrica LTEM Tier 6.
- Confirmar que la entrega práctica aprobada tenga scores válidos.
- No confundir `409` con `404`; aquí el certificado existe, pero no cumple requisitos de insignia.

### Error interno 500

**Síntoma:** `500` con mensaje derivado de excepción.

**Causa probable:** Fallo de Strapi, problema de generación de PDF o error inesperado en `buildOpenBadge3Assertion`.

**Acción:**

- Inspeccionar logs del adaptador Node.
- Validar conexión a Strapi.
- Verificar variables `APP_URL` y `STRAPI_URL`.
- Confirmar que `pdf-lib` y `qrcode` estén disponibles en el entorno de ejecución.

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

## Conclusión

Los dos endpoints cubren necesidades distintas:

- El PDF es un artefacto descargable e imprimible, protegido por secreto del código y con caché privado corto.
- El badge JSON es una credencial verificable Open Badges 3.0, pública, sin caché intermedio y con umbral explícito de desempeño observable.

La integridad no se apoya en firma criptográfica del PDF, sino en:

- Código único.
- URL de verificación.
- Hash de integridad almacenado en el certificado.
- Prefix de hash incluido en `verification.integrityHashPrefix`.
- Verificación externa contra `/verificar/[codigo]`.

Para auditoría, integración o cumplimiento, el verificador externo debe consultar el badge JSON, validar el contexto, issuer, sujeto, criterios y URL de verificación, y recomendar verificar el estado final en el endpoint de verificación oficial.

[Esta sección resume hallazgos sin analizar líneas específicas de código.]

## Apéndices

### Resumen rápido de códigos de estado

| Ruta | Condición | Estado | Contenido clave |
|---|---|---|---|
| `/api/certificados/[codigo]/pdf` | Código vacío | `400` | Texto plano. |
| `/api/certificados/[codigo]/pdf` | Certificado no encontrado | `404` | Texto plano. |
| `/api/certificados/[codigo]/pdf` | Certificado revocado | `410` | Texto plano. |
| `/api/certificados/[codigo]/pdf` | Éxito | `200` | `application/pdf`, `Content-Disposition inline`, `Cache-Control private, max-age=60`. |
| `/api/public/certificados/[codigo]/badge.json` | Código vacío | `400` | `{ ok: false, error }`. |
| `/api/public/certificados/[codigo]/badge.json` | Certificado no encontrado | `404` | `{ ok: false, error }`. |
| `/api/public/certificados/[codigo]/badge.json` | Certificado revocado | `410` | `{ ok: false, code: "certificate_revoked", error }`. |
| `/api/public/certificados/[codigo]/badge.json` | No cumple Tier 6 | `409` | `{ ok: false, code: reason, error }`. |
| `/api/public/certificados/[codigo]/badge.json` | Éxito | `200` | `application/ld+json; charset=utf-8`, `Cache-Control no-store`. |

### Pasos recomendados para verificación externa

1. Obtener el badge JSON desde `/api/public/certificados/[codigo]/badge.json`.
2. Validar `@context`, `type`, `issuer` y `credentialSubject`.
3. Leer `verification.verificationUrl`.
4. Consultar `/verificar/[codigo]` para confirmar estado actual.
5. Comparar `verification.integrityHashPrefix` con el hash esperado si el consumidor mantiene copia local.
6. Rechazar el badge si el estado de verificación indica revocación o inconsistencia.

[Esta sección es guía operativa y no requiere análisis directo de líneas de código adicionales.]