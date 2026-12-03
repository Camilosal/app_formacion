# Certificados PDF y Open Badges verificables

<cite>
**Archivos referenciados en este documento**
- [src/lib/certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [src/lib/certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [src/lib/kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [src/pages/api/certificados/[codigo]/pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [src/pages/api/operacion/cursos/certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
- [src/pages/api/operacion/certificados/emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [strapi/src/api/certificado/content-types/certificado/schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [strapi/src/api/certificado/services/certificado.ts](file://strapi/src/api/certificado/services/certificado.ts)
- [src/pages/verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [tests/certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Modelo certificado por código único](#modelo-certificado-por-código-único)
4. [Arquitectura general](#arquitectura-general)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de errores](#guía-de-resolución-de-errorres)
9. [Recomendaciones de seguridad para plantillas y secretos](#recomendaciones-de-seguridad-para-plantillas-y-secretos)
10. [Conclusión](#conclusión)

## Introducción

Este documento describe el flujo completo de certificación del sistema: generación de un código único, validación de elegibilidad, emisión persistente en Strapi, descarga privada del PDF, verificación pública mediante una credencial Open Badges 3.0, auditoría de emisión y operación por lote. El objetivo es que tanto operadores como integradores externos puedan entender cómo se construye, firma, verifica y revoca un certificado sin necesidad de leer el código fuente directamente.

El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 en servidor que expone las rutas `GET /api/certificados/[codigo]/pdf`, `GET /api/public/certificados/[codigo]/badge.json` y los endpoints operativos de emisión.
- Un Strapi 5 sobre PostgreSQL que almacena la colección `certificados` y mantiene la relación uno a uno con `matriculas`.

La emisión no es automática por defecto: se valida progreso, asistencia, práctica aprobada, rúbrica LTEM Tier 6 y conciliación horaria D-06 antes de crear el registro. La reemisión es idempotente cuando ya existe un código de verificación asociado a la matrícula.

## Estructura del proyecto relacionada con certificados

Los archivos relevantes se organizan por capa:

| Capa | Archivo | Responsabilidad principal |
|---|---|---|
| Modelo Strapi | `strapi/src/api/certificado/content-types/certificado/schema.json` | Campos únicos, instantáneas firmadas, horas, competencias, versión Open Badge y hash de integridad. |
| Servicio Strapi | `strapi/src/api/certificado/services/certificado.ts` | Servicio base generado por Strapi; la lógica crítica vive en el BFF. |
| Núcleo de emisión | `src/lib/certificado-emision.ts` | Orquesta elegibilidad, código único, hash, Open Badge 3.0, persistencia, notificaciones y telemetría XAPI. |
| Núcleo de certificado | `src/lib/certificados-core.mjs` | Código `HUB-CERT-*`, hash SHA-256, cálculo de horas D-06, evaluación de elegibilidad y construcción del PDF. |
| Núcleo Open Badges | `src/lib/kh-openbadges-core.mjs` | Validación de umbral Tier 6 y construcción de la credencial JSON-LD v3.0. |
| Ruta PDF privado | `src/pages/api/certificados/[codigo]/pdf.ts` | Busca certificado, rechaza revocados y genera bytes PDF. |
| Ruta badge público | `src/pages/api/public/certificados/[codigo]/badge.json.ts` | Reconstruye la insignia OB3 desde datos actuales y aplica políticas públicas. |
| Emisión individual | `src/pages/api/operacion/certificados/emitir.ts` | Endpoint protegido por sesión administrativa para emitir por matrícula. |
| Emisión por lote | `src/pages/api/operacion/cursos/certificados-lote.ts` | Procesa hasta 200 matrículas por programa o edición y clasifica resultados. |
| Página de verificación | `src/pages/verificar/[codigo].astro` | Interfaz humana que muestra estado, horas, rúbrica, competencias y enlaces a PDF o badge. |
| Pruebas | `tests/certificates.test.mjs` | Valida formato de código, hash determinista y encabezado `%PDF-`. |

```mermaid
graph TB
Operador["Operador administrativo"]
Estrategia["Ruta operativa<br/>emitir.ts y certificados-lote.ts"]
Emisor["Núcleo de emisión<br/>certificado-emision.ts"]
Modelo["Core de certificado<br/>certificados-core.mjs"]
OpenBadge["Core Open Badges<br/>kh-openbadges-core.mjs"]
Strapi["Strapi certificados"]
Pdf["Ruta PDF<br/>pdf.ts"]
Badge["Ruta badge público<br/>badge.json.ts"]
Verificador["Página verificar<br/>[codigo].astro"]
Operador --> Estrategia
Estrategia --> Emisor
Emisor --> Modelo
Emisor --> OpenBadge
Emisor --> Strapi
Pdf --> Strapi
Pdf --> Modelo
Badge --> Strapi
Badge --> OpenBadge
Verificador --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/operacion/certificados/emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

**Fuentes de sección**
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

## Modelo certificado por código único

Un certificado se identifica principalmente por su campo `codigo_verificacion`. Este valor se genera como `HUB-CERT-` seguido de seis caracteres seleccionados de un alfabeto excluido de dígitos ambiguos. El código es único a nivel de colección y debe usarse como identificador canónico en URLs, QR, auditoría y verificación.

### Atributos principales

| Campo | Tipo | Significado operativo |
|---|---|---|
| `codigo_verificacion` | string único | Identificador público canónico del certificado. |
| `matricula` | relación uno a uno | Matrícula origen; evita duplicados al reintentar emisión. |
| `nombre_titular_snapshot` | string obligatorio | Nombre congelado en el momento de emisión. |
| `titulo_programa_snapshot` | string obligatorio | Programa formativo congelado en el momento de emisión. |
| `marca_snapshot` | string obligatorio | Marca o proyecto emisor congelado. |
| `horas_certificadas` | entero no negativo | Intensidad declarada o conciliada según D-06. |
| `horas_digitales_minutos` | entero no negativo | Minutos digitales calculados por lecciones. |
| `horas_practica_minutos` | entero no negativo | Minutos de práctica verificada. |
| `desglose_horas_json` | json | Detalle interno de conciliación horaria D-06. |
| `competencias_validadas_json` | json | Competencias evaluadas y niveles alcanzados. |
| `nivel_rubrica_alcanzado` | json | Rúbrica LTEM Tier 6 usada para decisión y badge. |
| `emitido_at` | datetime obligatorio | Instante de emisión. |
| `revocado_at` | datetime opcional | Indica revocación; bloquea PDF y badge. |
| `hash_integridad` | string obligatorio | Firma determinista de código, correo, título y fecha. |
| `open_badge_json` | json | Insignia OB3 generada durante emisión. |
| `open_badge_emitido_at` | datetime | Fecha de generación del badge. |
| `open_badge_version` | string | Versión Open Badges; por defecto `3.0`. |

El esquema no usa borrador ni publicación, lo que refuerza que cada certificado emitido es un registro definitivo sujeto a revocación explícita.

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
CERTIFICADO ||--o| MATRICULA : "relaciona con"
```

**Fuentes del diagrama**
- [strapi/src/api/certificado/content-types/certificado/schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

### Firma y hash de integridad

El hash combina cuatro valores normalizados más un secreto:

1. Código de verificación.
2. Correo del estudiante normalizado a minúsculas y sin espacios.
3. Título del programa.
4. Fecha ISO de emisión.
5. Secreto provisto por `FORMACION_CACHE_SECRET` o `FORMACION_RESERVAS_HMAC_SECRET`; si falta, se usa un valor local por defecto.

El resultado es un hexadecimal SHA-256 de longitud fija. Las pruebas verifican que correos con diferente capitalización produzcan el mismo hash, lo que garantiza estabilidad ante variaciones superficiales del correo.

El hash se imprime parcialmente en la página de verificación y se incluye como prefijo en el campo `verification.integrityHashPrefix` de la credencial Open Badges 3.0.

**Fuentes de sección**
- [src/lib/certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [src/lib/certificado-emision.ts:101-136](file://src/lib/certificado-emision.ts#L101-L136)
- [src/lib/kh-openbadges-core.mjs:112-116](file://src/lib/kh-openbadges-core.mjs#L112-L116)
- [tests/certificates.test.mjs:34-53](file://tests/certificates.test.mjs#L34-L53)

## Arquitectura general

El flujo de emisión sigue un orden estricto: primero se resuelve la matrícula, luego se evalúa elegibilidad, después se genera código y hash, se construye el badge Open Badges 3.0, se persisten los datos y finalmente se actualiza la matrícula, se notifica y se registra el evento XAPI.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Emitir as "POST /api/operacion/certificados/emitir"
participant Lote as "POST /api/operacion/cursos/certificados-lote"
participant Emision as "issueCertificateForMatricula"
participant Core as "certificados-core.mjs"
participant OB as "kh-openbadges-core.mjs"
participant Strapi as "Strapi certificados"
participant Notificacion as "Notificaciones y XAPI"
Operador->>Emitir : "matriculaDocumentId y forzar opcional"
Emitir->>Emision : "valida sesión y carga matrícula"
Operador->>Lote : "programaDocumentId y edicionDocumentId opcionales"
Lote->>Emision : "itera matrículas filtradas"
Emision->>Core : "evalúa elegibilidad y hora D-06"
Core-->>Emision : "resultado y desglose"
Emision->>OB : "construye assertion OB3"
OB-->>Emision : "credencial JSON-LD o razón de rechazo"
Emision->>Strapi : "crea certificado con snapshot y badge"
Emision->>Strapi : "actualiza matrícula a completada"
Emision->>Notificacion : "certificado.emitido y awarded_credential"
Notificacion-->>Emision : "resultados asíncronos"
Emision-->>Emitir : "código, URL de verificación y URL de PDF"
Emision-->>Lote : "emitidos, ya certificados, no elegibles y errores"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/certificados/emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [src/lib/certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)
- [src/lib/certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [src/lib/kh-openbadges-core.mjs:38-121](file://src/lib/kh-openbadges-core.mjs#L38-L121)

## Análisis detallado de componentes

### Emisión por matrícula

La función `issueCertificateForMatricula` es el orquestador central. Su comportamiento clave es:

- Si la matrícula ya tiene `codigo_verificacion`, devuelve ese certificado existente en lugar de crear otro.
- Rechaza matrículas en estados `revocada`, `expirada` o `pendiente_pago` con estado HTTP 409.
- Calcula horas digitales por lecciones y minutos de práctica.
- Rechaza programas no certificables o modalidad `guia_kit` con estado HTTP 422.
- Evalúa reglas configurables: progreso mínimo, asistencia, práctica aprobada, rúbrica y reflexión metacognitiva.
- Genera código único, instante de emisión, instantáneas firmadas y hash de integridad.
- Construye la insignia Open Badges 3.0 y la guarda junto con la versión.
- Actualiza la matrícula a `completada` si aún no lo estaba.
- Envía notificación `certificado.emitido` y evento XAPI `awarded_credential`.

```mermaid
flowchart TD
Inicio["Entrada con matrícula"] --> YaCertificado{"¿Ya tiene código?"}
YaCertificado --> |Sí| DevolverExistente["Devolver certificado existente"]
YaCertificado --> |No| EstadoValido{"Estado válido?"}
EstadoValido --> |No| Error409["Retornar 409 por estado inválido"]
EstadoValido --> |Sí| Horas["Calcular horas digitales y práctica"]
Horas --> Certificable{"Programa certificable?"}
Certificable --> |No| Error422["Retornar 422 por regla D-06"]
Certificable --> |Sí| Elegible{"Cumple reglas?"}
Elegible --> |No| Error422Reglas["Retornar 422 con razones faltantes"]
Elegible --> |Sí| Generar["Generar código, hash y snapshot"]
Generar --> Badge{"Badge OB3 válido?"}
Badge --> |Sí| Persistir["Crear certificado y actualizar matrícula"]
Badge --> |No| PersistirSinBadge["Persistir certificado sin badge"]
Persistir --> Notificar["Notificar y registrar XAPI"]
PersistirSinBadge --> Notificar
Notificar --> Resultado["Código, verifyUrl y pdfUrl"]
```

**Fuentes del diagrama**
- [src/lib/certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)

**Fuentes de sección**
- [src/lib/certificado-emision.ts:30-209](file://src/lib/certificado-emision.ts#L30-L209)

### Descarga privada del PDF

La ruta `GET /api/certificados/[codigo]/pdf` realiza estas comprobaciones:

1. Normaliza el código y rechaza valores vacíos con estado 400.
2. Busca el certificado por `codigo_verificacion`.
3. Responde 404 si no existe.
4. Responde 410 si `revocado_at` está presente.
5. Construye los bytes PDF con `buildCertificatePdfBytes`.
6. Devuelve `application/pdf` con `Content-Disposition inline` y caché privado de 60 segundos.

El PDF se genera dinámicamente con `pdf-lib`: fondo claro, marco institucional, título del programa, titular, intensidad horaria, fecha de emisión, desglose D-06, competencias validadas, nivel de rúbrica, código de verificación, URL de verificación y un código QR apuntando a `/verificar/[codigo]`.

```mermaid
flowchart TD
Request["GET /api/certificados/[codigo]/pdf"] --> ValidarCodigo["Normalizar código"]
ValidarCodigo --> Buscar["Consultar Strapi por codigo_verificacion"]
Buscar --> Encontrado{"¿Existe?"}
Encontrado --> |No| NotFound["404 Certificado no encontrado"]
Encontrado --> |Sí| Revocado{"¿revocado_at presente?"}
Revocado --> |Sí| Gone["410 Certificado revocado"]
Revocado --> |No| Generar["buildCertificatePdfBytes"]
Generar --> Respuesta["application/pdf + Cache-Control private"]
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Verificación pública Open Badges 3.0

La ruta `GET /api/public/certificados/[codigo]/badge.json` expone una credencial JSON-LD conforme a Open Badges 3.0. No devuelve el PDF; devuelve el objeto de credencial con contexto, emisor, sujeto, logro, evidencia pública y política de verificación.

Campos críticos del esquema devuelto:

| Campo | Valor esperado | Observación |
|---|---|---|
| `@context` | Contextos W3C y OB v3p0 | Credencial verificable estándar. |
| `id` | URL pública del badge | Debe coincidir con la URL solicitada. |
| `type` | `VerifiableCredential` y `OpenBadgeCredential` | Tipo oficial. |
| `issuer.id` | URL de marca | Identificador del emisor. |
| `issuer.name` | Nombre de marca | Visible en visualizadores OB3. |
| `validFrom` | `emitido_at` | Fecha de validez. |
| `credentialSubject.id` | Pseudónimo o identificador del titular | Derivado de `subject_key` o código. |
| `credentialSubject.achievement.criteria.narrative` | Umbral Tier 6 | Explica el criterio aprobado. |
| `verification.type` | `HostedVerification` | Verificación alojada. |
| `verification.verificationUrl` | `/verificar/[codigo]` | URL canónica de verificación. |
| `verification.integrityHashPrefix` | Primeras 24 posiciones del hash | Prefijo de integridad. |

Si el certificado no existe, responde 404. Si está revocado, responde 410 con `code: certificate_revoked`. Si no cumple el umbral de ejecución mayor o igual a 3, responde 409 con razón `rubric_below_level_3`.

Las evidencias públicas solo se incluyen cuando la entrega tiene privacidad `publicable_autorizada` y pasa la elegibilidad de portafolio público. Esto protege información sensible aunque el certificado sea público.

```mermaid
sequenceDiagram
participant Verificador as "Consumidor externo"
participant Badge as "badge.json.ts"
participant Strapi as "Strapi certificados"
participant OB as "kh-openbadges-core.mjs"
Verificador->>Badge : "GET /api/public/certificados/[codigo]/badge.json"
Badge->>Strapi : "Buscar certificado con matricula, programa y entregas"
Strapi-->>Badge : "certificado y relaciones"
Badge->>OB : "buildOpenBadge3Assertion"
OB-->>Badge : "credencial JSON-LD o razón"
Badge-->>Verificador : "application/ld+json o error 404/410/409"
```

**Fuentes del diagrama**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/kh-openbadges-core.mjs:14-121](file://src/lib/kh-openbadges-core.mjs#L14-L121)

**Fuentes de sección**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/kh-openbadges-core.mjs:14-121](file://src/lib/kh-openbadges-core.mjs#L14-L121)

### Operación por lote

El endpoint `POST /api/operacion/cursos/certificados-lote` requiere sesión administrativa válida. Recibe `programaDocumentId` y opcionalmente `edicionDocumentId`. Filtra matrículas, carga el grafo de certificado y procesa hasta 200 registros por llamada.

Para cada matrícula:

- Si ya tiene código, lo agrupa en `yaCertificados`.
- Si la matrícula está en estado prohibido, lo agrupa en `omitidosEstado`.
- Si no cumple reglas, lo agrupa en `noElegibles` con razones.
- Si emite correctamente, lo agrupa en `emitidos` con código y correo.
- Si falla inesperadamente, lo agrupa en `errores`.

Esto permite auditoría completa sin detener todo el lote por un solo caso fallido.

```mermaid
flowchart TD
Solicitud["POST certificados-lote"] --> Autenticar["Validar sesión administrativa"]
Autenticar --> Cargar["Filtrar matrículas por programa y edición"]
Cargar --> Iterar["Procesar hasta 200 matrículas"]
Iterar --> Resultado{"Resultado por matrícula"}
Resultado --> |Ya certificado| Ya["Agregar a yaCertificados"]
Resultado --> |Estado prohibido| Omitido["Agregar a omitidosEstado"]
Resultado --> |No elegible| NoElegible["Agregar a noElegibles"]
Resultado --> |Éxito| Emitido["Agregar a emitidos"]
Resultado --> |Excepción| Error["Agregar a errores"]
Emitido --> Resumen["Devolver resumen agrupado"]
Ya --> Resumen
Omitido --> Resumen
NoElegible --> Resumen
Error --> Resumen
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)

### Reemisión controlada

La reemisión está diseñada para ser segura y predecible:

- Si la matrícula ya tiene `codigo_verificacion`, la emisión devuelve el certificado existente en lugar de crear un duplicado.
- Si la matrícula está en estado `revocada`, `expirada` o `pendiente_pago`, la emisión rechaza la solicitud con estado 409.
- El parámetro `forzar` permite saltar la evaluación de elegibilidad, pero no elimina la protección contra códigos existentes ni los estados prohibidos.
- La actualización a `completada` ocurre solo si la matrícula aún no estaba completada.

Esta estrategia convierte la emisión en una operación casi idempotente desde la perspectiva del operador, siempre que use la misma matrícula.

**Fuentes de sección**
- [src/lib/certificado-emision.ts:46-59](file://src/lib/certificado-emision.ts#L46-L59)
- [src/lib/certificado-emision.ts:92-99](file://src/lib/certificado-emision.ts#L92-L99)
- [src/lib/certificado-emision.ts:153-158](file://src/lib/certificado-emision.ts#L153-L158)
- [src/pages/api/operacion/certificados/emitir.ts:25-45](file://src/pages/api/operacion/certificados/emitir.ts#L25-L45)

### Políticas anti-duplicados

Las protecciones contra duplicados actúan en tres niveles:

1. **Base de datos:** `codigo_verificacion` es único en la colección `certificados`.
2. **Aplicación:** `issueCertificateForMatricula` detecta un código existente antes de intentar crear un nuevo registro.
3. **Operación:** el lote clasifica los casos existentes en `yaCertificados` en lugar de generar múltiples códigos.

Si se intenta insertar manualmente un código repetido, Strapi rechazará la operación por restricción única. Por eso, la aplicación nunca debe aceptar un código proporcionado externamente para emisión nueva.

**Fuentes de sección**
- [strapi/src/api/certificado/content-types/certificado/schema.json:14-18](file://strapi/src/api/certificado/content-types/certificado/schema.json#L14-L18)
- [src/lib/certificado-emision.ts:46-55](file://src/lib/certificado-emision.ts#L46-L55)
- [src/pages/api/operacion/cursos/certificados-lote.ts:65-67](file://src/pages/api/operacion/cursos/certificados-lote.ts#L65-L67)

### Auditoría de emisión

Cada emisión exitosa produce tres trazas complementarias:

| Trazo | Responsable | Contenido relevante |
|---|---|---|
| Registro Strapi | `strapiCreate('certificados', ...)` | Snapshot firmado, horas, competencias, badge y versión. |
| Notificación | `notificarEventoFormacion` | Evento `certificado.emitido` con código, matrícula, programa, horas, competencias y URLs. |
| Telemetría XAPI | `emitLearningEvent` | Evento `awarded_credential` con actor, objeto, canal y resultado de rúbrica. |

Las llamadas de notificación y XAPI usan `.catch(() => {})`, lo que significa que un fallo asíncrono no impide la emisión. Eso mejora disponibilidad, pero reduce visibilidad inmediata de fallos de integración externa.

**Fuentes de sección**
- [src/lib/certificado-emision.ts:146-196](file://src/lib/certificado-emision.ts#L146-L196)

## Análisis de dependencias

```mermaid
graph LR
Emitir["emitir.ts"] --> Auth["lib/auth.ts"]
Emitir --> Emision["certificado-emision.ts"]
Lote["certificados-lote.ts"] --> Auth
Lote --> Emision
Emision --> Core["certificados-core.mjs"]
Emision --> OB["kh-openbadges-core.mjs"]
Emision --> Rubrica["kh-competencias-rubrica.mjs"]
Emision --> ACL["evidencias-acl.mjs"]
Emision --> XAPI["kh-xapi.ts"]
Emision --> Notificar["notificar.ts"]
Emision --> Strapi["lib/strapi.ts"]
Pdf["pdf.ts"] --> Core
Pdf --> Strapi
Badge["badge.json.ts"] --> OB
Badge --> Strapi
Verificar["verificar/[codigo].astro"] --> OB
Verificar --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/operacion/certificados/emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

Las dependencias son acopladas hacia núcleos funcionales y hacia Strapi. No hay bucles directos entre los módulos analizados. El riesgo principal es la dependencia compartida de `APP_URL` y del secreto de hash, ambos definidos por variables de entorno.

**Fuentes de sección**
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)

## Consideraciones de rendimiento

- La ruta PDF consulta Strapi una vez por código y genera el PDF en memoria. Con caché privado de 60 segundos, es adecuada para descargas frecuentes del mismo certificado, pero no debe exponerse como recurso público sin autenticación adicional si el tráfico es muy alto.
- La ruta badge reconstruye la insignia en tiempo real desde Strapi. Usa `Cache-Control: no-store`, lo que prioriza frescura sobre velocidad. Es apropiado para verificación pública, pero puede saturarse si un consumidor hace polling agresivo.
- El lote carga hasta 200 matrículas por llamada y procesa secuencialmente. Para cohortes grandes, conviene dividir por edición y monitorear tiempos de respuesta.
- El cálculo de horas recorre módulos y lecciones; el impacto depende del tamaño del programa y de cuántas lecciones tengan duración.
- El PDF incrusta una imagen QR y fuentes Helvetica. Cada generación consume CPU y memoria temporales; no se recomienda cachear el archivo binario en disco sin control de caducidad.

[No se añaden fuentes porque esta sección ofrece orientación general basada en el comportamiento observado en las rutas analizadas.]

## Guía de resolución de errores

| Escenario | Comportamiento actual | Código recomendado | Acción sugerida |
|---|---|---|---|
| Código vacío en PDF | Respuesta 400 con mensaje textual. | Mantener 400. | Validar el código antes de llamar la ruta. |
| Certificado inexistente en PDF | Respuesta 404. | Mantener 404. | Confirmar que el código pertenece a un certificado emitido. |
| Certificado revocado en PDF | Respuesta 410. | Mantener 410. | Tratar como certificado anulado; no permitir descarga. |
| Certificado inexistente en badge | Respuesta 404 con `ok: false`. | Mantener 404. | Informar al verificador que no existe. |
| Badge revocado | Respuesta 410 con `code: certificate_revoked`. | Mantener 410. | Marcar la credencial como anulada en sistemas externos. |
| Badge sin umbral Tier 6 | Respuesta 409 con razón `rubric_below_level_3`. | Mantener 409. | No publicar insignia OB3; mantener PDF si corresponde. |
| Matrícula en estado prohibido | Emisión retorna 409. | Mantener 409. | Revisar estado de matrícula antes de emitir. |
| Programa no certificable | Emisión retorna 422 con razón D-06. | Mantener 422. | Configurar `modalidad` y `certificable` correctamente. |
| Falta progreso, asistencia o práctica | Emisión retorna 422 con razones. | Mantener 422. | Mostrar `missingReasons` al operador. |
| JSON inválido en operaciones | Respuesta 400. | Mantener 400. | Validar payload antes de enviar. |
| Sesión administrativa inválida | Respuesta 401. | Mantener 401. | Renovar cookie `formacion_op_session`. |
| Error interno | Respuesta 500 con mensaje genérico. | Mantener 500. | Revisar logs del BFF y de Strapi. |

La página de verificación también refleja el estado humano: muestra “Certificado auténtico y vigente” o “Certificado revocado”, y oculta los botones de descarga y badge cuando el certificado fue revocado.

**Fuentes de sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L49)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/certificado-emision.ts:46-99](file://src/lib/certificado-emision.ts#L46-L99)
- [src/pages/api/operacion/certificados/emitir.ts:13-48](file://src/pages/api/operacion/certificados/emitir.ts#L13-L48)
- [src/pages/api/operacion/cursos/certificados-lote.ts:13-89](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L89)
- [src/pages/verificar/[codigo].astro:22-112](file://src/pages/verificar/[codigo].astro#L22-L112)

## Recomendaciones de seguridad para plantillas y secretos

El PDF se genera dinámicamente con `pdf-lib` y no lee una plantilla desde disco en la ruta analizada. Sin embargo, el diseño actual imprite texto institucional, títulos, marcas, horas, competencias, nivel de rúbrica y un QR verificable. Cualquier cambio futuro que introduzca plantillas externas debe cumplir estas reglas:

1. **Almacenar plantillas fuera del directorio público.** Usar almacenamiento privado o un repositorio seguro, no `strapi/public/uploads/`.
2. **Restringir acceso por ACL.** Solo el BFF autorizado debe poder leer la plantilla.
3. **No incluir secretos en plantillas.** El secreto de hash debe venir exclusivamente de variables de entorno.
4. **Validar entradas antes de renderizar.** Los campos `nombre_titular_snapshot`, `titulo_programa_snapshot` y `marca_snapshot` ya son instantáneas persistentes, pero deben seguir sanitizándose antes de insertarse en cualquier motor de plantillas.
5. **Controlar versiones de plantilla.** Asociar cada certificado a una versión de plantilla para evitar cambios silenciosos en certificados históricos.
6. **Proteger la ruta PDF con autorización adicional si el contenido es sensible.** Actualmente la ruta acepta cualquier código válido; si se considera información confidencial, añadir validación de sesión o token.
7. **Rotar secretos de forma planificada.** Cambiar `FORMACION_CACHE_SECRET` o `FORMACION_RESERVAS_HMAC_SECRET` invalidará hashes antiguos; esto debe coordinarse con sistemas externos que consuman `integrityHashPrefix`.
8. **Limitar exposición del badge público.** El badge contiene pseudónimo, nombre visible, título, horas, competencias y evidencia pública autorizada. No debe contener correos completos, direcciones, números de identificación ni evidencia no autorizada.
9. **Monitorear accesos a `/api/public/certificados/[codigo]/badge.json`.** Aunque es público, un consumo excesivo puede indicar scraping o abuso.
10. **Registrar intentos de verificación de códigos inexistentes o revocados.** Actualmente las respuestas son correctas, pero la auditoría podría mejorar con métricas específicas.

**Fuentes de sección**
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/certificado-emision.ts:105-136](file://src/lib/certificado-emision.ts#L105-L136)
- [src/lib/kh-openbadges-core.mjs:57-80](file://src/lib/kh-openbadges-core.mjs#L57-L80)
- [src/pages/api/certificados/[codigo]/pdf.ts:24-46](file://src/pages/api/certificados/[codigo]/pdf.ts#L24-L46)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:44-75](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L44-L75)

## Conclusión

El sistema de certificados combina tres capas de confianza:

1. **Datos firmados:** código único, instantáneas persistentes, hash SHA-256 y versión Open Badges.
2. **Políticas claras:** elegibilidad por progreso, asistencia, práctica, rúbrica y conciliación horaria D-06.
3. **Verificación dual:** PDF descargable vía ruta privada y credencial JSON-LD Open Badges 3.0 vía ruta pública.

La emisión es idempotente frente a reintentos con la misma matrícula, protege contra duplicados por código único y estado de matrícula, y separa claramente lo público de lo privado. La revocación bloquea tanto PDF como badge.

Para producción, se recomienda reforzar la autorización de la ruta PDF, auditar accesos al badge público, versionar plantillas futuras, proteger secretos exclusivamente en variables de entorno y mantener la coherencia entre `APP_URL`, la URL de verificación y la URL del badge.

[No se añaden fuentes porque esta sección resume hallazgos sin analizar archivos nuevos.]