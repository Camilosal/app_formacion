# Generación binaria del certificado PDF desde certificados/[codigo]/pdf.ts

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/certificados/[codigo]/pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [src/lib/certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [src/lib/certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [src/pages/api/operacion/certificados/emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [src/pages/api/operacion/cursos/certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del endpoint `pdf.ts`](#analisis-detallado-del-endpoint-pdfts)
6. [Uso compartido por emisión individual y por lote](#uso-compartido-por-emisión-individual-y-por-lote)
7. [Análisis de dependencias](#análisis-de-dependencias)
8. [Consideraciones de rendimiento, streaming y reintentos](#consideraciones-de-rendimiento-streaming-y-reintentos)
9. [Guía de solución de problemas](#guía-de-solución-de-problemas)
10. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema genera un certificado PDF binario a partir de un código único de verificación. El punto de entrada público es el archivo `src/pages/api/certificados/[codigo]/pdf.ts`, que actúa como adaptador HTTP: valida el parámetro `codigo`, consulta Strapi, verifica que el certificado no esté revocado, construye los datos del estudiante y del programa, invoca la lógica de generación PDF y devuelve una respuesta binaria con cabeceras adecuadas.

El objetivo es documentar con precisión:

- El contrato de entrada y salida del endpoint.
- Los campos de plantilla y datos del estudiante que alimentan el PDF.
- La relación entre emisión, hash de integridad, Open Badge 3 y descarga PDF.
- Cómo el mismo núcleo de emisión se reutiliza desde `/operacion`.
- Los casos de error cuando falta certificado, plantilla o datos del estudiante.
- Las limitaciones actuales de rendimiento, streaming y rollback.

## Estructura del proyecto relacionada con certificados

La generación de certificados involucra tres capas claras:

| Capa | Archivo principal | Responsabilidad |
|---|---|---|
| Adaptador HTTP público | `src/pages/api/certificados/[codigo]/pdf.ts` | Resuelve `codigo`, valida acceso básico, obtiene certificado desde Strapi y responde con `application/pdf`. |
| Núcleo de generación PDF | `src/lib/certificados-core.mjs` | Crea el documento PDF, dibuja texto, bordes, metadatos y código QR verificable. |
| Lógica de emisión | `src/lib/certificado-emision.ts` | Determina elegibilidad, genera código, calcula horas, firma hash, crea registro Strapi y notificaciones. |
| Operación administrativa | `src/pages/api/operacion/certificados/emitir.ts` y `src/pages/api/operacion/cursos/certificados-lote.ts` | Emiten certificados para matrícula única o por lote tras validar sesión de administrador. |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> PdfEndpoint["GET /api/certificados/[codigo]/pdf"]
PdfEndpoint --> StrapiCertificados["Strapi: certificados"]
PdfEndpoint --> CorePdf["buildCertificatePdfBytes"]
CorePdf --> PdfLib["pdf-lib"]
CorePdf --> QrCode["qrcode"]
EmisorIndividual["POST /api/operacion/certificados/emitir"] --> EmisionCore["issueCertificateForMatricula"]
EmisorLote["POST /api/operacion/cursos/certificados-lote"] --> EmisionCore
EmisionCore --> StrapiMatriculas["Strapi: matriculas"]
EmisionCore --> StrapiCertificados
EmisionCore --> Notificacion["notificarEventoFormacion"]
EmisionCore --> XAPI["emitLearningEvent"]
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L49)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [src/pages/api/operacion/certificados/emitir.ts:6-49](file://src/pages/api/operacion/certificados/emitir.ts#L6-L49)
- [src/pages/api/operacion/cursos/certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [src/lib/certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)

## Componentes principales

### Endpoint público de descarga PDF

El archivo `src/pages/api/certificados/[codigo]/pdf.ts` expone un método `GET` que:

1. Extrae `params.codigo`.
2. Lo normaliza eliminando espacios y convirtiéndolo a mayúsculas.
3. Devuelve estado `400` si el código está vacío.
4. Consulta Strapi por `certificados` usando el filtro `codigo_verificacion`.
5. Devuelve `404` si no hay certificado.
6. Devuelve `410` si el campo `revocado_at` está presente.
7. Construye `appUrl` desde `APP_URL` y llama a `buildCertificatePdfBytes`.
8. Responde con `Content-Type: application/pdf`, `Content-Disposition: inline` y `Cache-Control: private, max-age=60`.
9. Envuelve todo en un bloque `try/catch` que devuelve `500` con el mensaje de error.

Este archivo es el único punto de salida pública del PDF. No debe confundirse con la lógica de emisión; su función es resolver un código existente y generar bytes PDF listos para descargar o visualizar en línea.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L49)

### Función de generación de bytes PDF

`buildCertificatePdfBytes` en `src/lib/certificados-core.mjs` recibe un objeto con los datos visibles del certificado y produce un buffer binario mediante `pdf-lib`. Los parámetros más relevantes son:

| Parámetro | Uso en el PDF | Comportamiento clave |
|---|---|---|
| `codigo` | Código de verificación visible y base del QR | Se muestra en pie de página y se codifica en el código QR. |
| `nombreTitular` | Nombre del estudiante | Se trunca a 64 caracteres y se normaliza a fuente WinAnsi. |
| `tituloPrograma` | Programa formativo | Se trunca a 78 caracteres y se normaliza. |
| `marcaNombre` | Proyecto comercial | Se usa en línea meta junto con intensidad y fecha. |
| `horasCertificadas` | Intensidad declarada | Se muestra solo si existe. |
| `horasDigitalesMinutos` | Horas digitales verificables | Activa línea de desglose D-06 si es mayor que cero. |
| `horasPracticaMinutos` | Horas de práctica verificada | Activa línea de desglose D-06 si es mayor que cero. |
| `competenciasValidadas` | Competencias destacadas | Muestra hasta tres nombres o códigos. |
| `nivelRubrica` | Nivel LTEM Tier 6 | Muestra nivel de ejecución y promedio si contiene `scores.B_ejecucion`. |
| `emitidoAt` | Fecha de emisión | Se corta a formato día/mes/año. |
| `verifyUrl` | Enlace de verificación | Se imprime y se convierte en imagen QR PNG incrustada. |

El PDF resultante incluye:

- Fondo claro.
- Marco verde oscuro.
- Marco dorado interior.
- Encabezado institucional.
- Título “CERTIFICADO DE PARTICIPACION Y APROBACION”.
- Nombre del titular.
- Programa formativo.
- Línea meta con proyecto, intensidad y fecha.
- Desglose opcional de horas, rúbrica y competencias.
- Código de verificación.
- URL de verificación.
- Código QR generado a partir de la URL de verificación.

**Fuentes de la sección**
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Lógica de emisión de certificado

`issueCertificateForMatricula` en `src/lib/certificado-emision.ts` es el núcleo compartido por las operaciones administrativas. Sus responsabilidades incluyen:

- Reutilizar un certificado ya emitido si `mat.certificado.codigo_verificacion` existe.
- Rechazar matrículas en estados `revocada`, `expirada` o `pendiente_pago`.
- Calcular horas conciliadas con `computeConciliatedProgramHours`.
- Aplicar reglas de elegibilidad con `evaluateCertificateEligibility`.
- Generar código único con `generateCertificateCode`.
- Calcular hash de integridad con `computeIntegrityHash`.
- Construir resumen de competencias validadas.
- Crear aserción Open Badge 3.
- Guardar certificado en Strapi.
- Actualizar matrícula a `completada` cuando corresponde.
- Enviar notificación `certificado.emitido`.
- Emitir evento XAPI `awarded_credential`.
- Retornar `codigo_verificacion`, `verifyUrl` y `pdfUrl`.

Esta función no genera directamente el PDF; su responsabilidad es crear el certificado persistente y sus metadatos. El PDF se genera después, desde el endpoint público o desde cualquier consumidor que necesite bytes binarios.

**Fuentes de la sección**
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Astro as "API Route pdf.ts"
participant Strapi as "Strapi certificados"
participant Core as "buildCertificatePdfBytes"
participant Pdf as "pdf-lib"
participant Qr as "qrcode"
Navegador->>Astro : GET /api/certificados/{codigo}/pdf
Astro->>Astro : Normalizar codigo
Astro->>Strapi : Buscar por codigo_verificacion
Strapi-->>Astro : Certificado o vacio
Astro->>Astro : Validar existencia y revocacion
Astro->>Core : buildCertificatePdfBytes(datos)
Core->>Pdf : Crear documento A4 horizontal
Core->>Qr : Generar PNG desde verifyUrl
Qr-->>Core : Buffer PNG
Core->>Pdf : Incrustar QR e imprimir campos
Pdf-->>Core : Bytes PDF
Core-->>Astro : Buffer binario
Astro-->>Navegador : application/pdf + Content-Disposition inline
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L49)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

## Análisis detallado del endpoint `pdf.ts`

### Flujo de resolución del código

El flujo comienza con la ruta dinámica `[codigo]`. El adaptador:

1. Limpia y convierte a mayúsculas el valor recibido.
2. Rechaza valores vacíos con `400`.
3. Usa `strapiFetch` con `filters.codigo_verificacion.$eq` y `pagination.pageSize = 1`.
4. Lee `res.data[0]`.
5. Si no existe, responde `404`.
6. Si `cert.revocado_at` está presente, responde `410`.

Esto significa que el endpoint no emite certificados nuevos; solo resuelve uno ya registrado.

```mermaid
flowchart TD
Inicio["Entrada GET /api/certificados/[codigo]/pdf"] --> Limpiar["Limpiar y convertir codigo a mayusculas"]
Limpiar --> Vacio{"codigo esta vacio?"}
Vacio --> |Si| Error400["Response 400: codigo requerido"]
Vacio --> |No| Buscar["Consultar Strapi por codigo_verificacion"]
Buscar --> Encontrado{"Existe certificado?"}
Encontrado --> |No| Error404["Response 404: certificado no encontrado"]
Encontrado --> |Si| Revocado{"revocado_at esta presente?"}
Revocado --> |Si| Error410["Response 410: certificado revocado"]
Revocado --> |No| Generar["Construir appUrl y llamar buildCertificatePdfBytes"]
Generar --> Binario["Devolver buffer PDF con cabeceras seguras"]
Binario --> Fin(["Fin"])
Error400 --> Fin
Error404 --> Fin
Error410 --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:5-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L49)

### Parámetros de plantilla y datos del estudiante

El endpoint mapea campos de Strapi a los parámetros esperados por `buildCertificatePdfBytes`:

| Campo de Strapi | Parámetro PDF | Observación |
|---|---|---|
| `codigo_verificacion` | `codigo` | Identificador único imprimible y base del QR. |
| `nombre_titular_snapshot` | `nombreTitular` | Nombre visible del estudiante. |
| `titulo_programa_snapshot` | `tituloPrograma` | Programa formativo. |
| `marca_snapshot` | `marcaNombre` | Marca comercial del proyecto. |
| `horas_certificadas` | `horasCertificadas` | Intensidad declarada. |
| `horas_digitales_minutos` | `horasDigitalesMinutos` | Valor directo o fallback desde `desglose_horas_json.digitalMinutes`. |
| `horas_practica_minutos` | `horasPracticaMinutos` | Valor directo o fallback desde `desglose_horas_json.practiceMinutes`. |
| `competencias_validadas_json` | `competenciasValidadas` | Lista opcional de competencias. |
| `nivel_rubrica_alcanzado` | `nivelRubrica` | Objeto de rúbrica opcional. |
| `emitido_at` | `emitidoAt` | Fecha ISO usada para mostrar el día de emisión. |
| `codigo_verificacion` | `verifyUrl` | Se concatena con `APP_URL` y `/verificar/`. |

Los valores numéricos pueden ser `null`, por lo que la capa PDF debe tolerar ausencia de horas, competencias o rúbrica sin fallar.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:24-37](file://src/pages/api/certificados/[codigo]/pdf.ts#L24-L37)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Recursos emitidos y firma implícita

Aunque el endpoint PDF no firma cada respuesta, el certificado asociado sí incluye elementos de integridad definidos en la emisión:

- `codigo_verificacion` generado por `generateCertificateCode`.
- `hash_integridad` calculado por `computeIntegrityHash` sobre código, email, título del programa y fecha de emisión.
- `open_badge_json`, `open_badge_emitido_at` y `open_badge_version` creados por `buildOpenBadge3Assertion`.
- `emitido_at` como marca temporal.
- Campos snapshot del titular, programa y marca.

El PDF añade otra capa de verificabilidad al incluir `verifyUrl` y un código QR generado desde esa misma URL. Esto no sustituye el hash de integridad ni la aserción Open Badge; complementa la verificación visual y web.

**Fuentes de la sección**
- [src/lib/certificado-emision.ts:101-151](file://src/lib/certificado-emision.ts#L101-L151)
- [src/lib/certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [src/pages/api/certificados/[codigo]/pdf.ts:24-37](file://src/pages/api/certificados/[codigo]/pdf.ts#L24-L37)

### Cabeceras de seguridad y respuesta binaria

La respuesta exitosa incluye:

| Cabecera | Valor | Propósito |
|---|---|---|
| `Content-Type` | `application/pdf` | Indica contenido PDF binario. |
| `Content-Disposition` | `inline; filename="{codigo}.pdf"` | Sugiere visualización en línea con nombre descargable. |
| `Cache-Control` | `private, max-age=60` | Evita caché compartido y limita tiempo de caché privado. |

El cuerpo es un `Buffer` creado a partir del resultado de `pdfDoc.save()`. No hay streaming; el documento completo se construye en memoria antes de responder.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:39-46](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L46)

### Manejo de errores

El bloque `try/catch` del endpoint cubre errores inesperados durante la generación y devuelve `500` con el mensaje disponible. Los errores esperados tienen respuestas explícitas:

| Condición | Estado | Cuerpo |
|---|---:|---|
| `codigo` vacío o nulo | `400` | `Código requerido` |
| Certificado no encontrado | `404` | `Certificado no encontrado` |
| Certificado revocado | `410` | `Este certificado fue revocado` |
| Excepción durante generación PDF | `500` | Mensaje de error o `Error generando PDF` |

Es importante notar que el endpoint no distingue entre “plantilla faltante” y “datos del estudiante faltantes”, porque la plantilla está codificada dentro de `buildCertificatePdfBytes`. Si algún dato esperado es `null`, la implementación actual intenta renderizarlo con valores por defecto o líneas opcionales. Un error real ocurrirá si la llamada a Strapi falla, si `buildCertificatePdfBytes` lanza una excepción o si `pdfDoc.save()` falla.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:7-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L7-L49)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

## Uso compartido por emisión individual y por lote

### Emisión individual desde `/operacion/certificados/emitir`

El endpoint `POST /api/operacion/certificados/emitir` valida sesión de administrador, parsea JSON, extrae `matriculaDocumentId` y opcionalmente `forzar`, carga la matrícula con `CERTIFICATE_POPULATE_GRAPH` y llama a `issueCertificateForMatricula`. Su respuesta es JSON con `ok`, `codigo_verificacion`, `verifyUrl`, `pdfUrl` y otros metadatos.

Este endpoint no devuelve PDF. Su propósito es registrar el certificado y devolver URLs canónicas. El PDF se obtiene después desde `/api/certificados/{codigo}/pdf`.

**Fuentes de la sección**
- [src/pages/api/operacion/certificados/emitir.ts:6-49](file://src/pages/api/operacion/certificados/emitir.ts#L6-L49)
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

### Emisión por lote desde `/operacion/cursos/certificados-lote`

El endpoint `POST /api/operacion/cursos/certificados-lote` también valida sesión de administrador, pero opera sobre un conjunto de matrículas:

1. Recibe `programaDocumentId` y opcionalmente `edicionDocumentId`.
2. Filtra matrículas por programa y edición.
3. Ordena por `createdAt:asc`.
4. Pagina con `pageSize: 200`.
5. Itera cada matrícula y llama a `issueCertificateForMatricula`.
6. Clasifica resultados en:
   - `emitidos`: certificados nuevos.
   - `yaCertificados`: certificados existentes reutilizados.
   - `noElegibles`: matrículas rechazadas por reglas.
   - `omitidosEstado`: matrículas en estado no emisible.
   - `errores`: excepciones por matrícula.

Este endpoint reutiliza exactamente la misma lógica de emisión que el endpoint individual. La diferencia es el alcance: uno es por matrícula, otro es por programa y cohorte.

```mermaid
sequenceDiagram
participant Admin as "Operador"
participant Lote as "certificados-lote.ts"
participant Emision as "issueCertificateForMatricula"
participant Strapi as "Strapi matriculas"
participant Result as "JSON de lote"
Admin->>Lote : POST programaDocumentId y edicionDocumentId
Lote->>Strapi : Consultar matrulas paginadas
Strapi-->>Lote : Lista de matriculas
loop Por cada matricula
Lote->>Emision : issueCertificateForMatricula(mat)
Emision-->>Lote : ok, existing, codigo_verificacion, urls
end
Lote-->>Admin : emitidos, yaCertificados, noElegibles, omitidosEstado, errores
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

## Análisis de dependencias

```mermaid
graph LR
PdfRoute["pdf.ts"] --> CorePdf["certificados-core.mjs"]
PdfRoute --> Strapi["lib/strapi.ts"]
CorePdf --> PdfLib["pdf-lib"]
CorePdf --> Qr["qrcode"]
Emision["certificado-emision.ts"] --> CorePdf
Emision --> Competencias["kh-competencias-rubrica.mjs"]
Emision --> OpenBadge["kh-openbadges-core.mjs"]
Emision --> Evidencias["evidencias-acl.mjs"]
Emision --> XAPI["kh-xapi.ts"]
Emision --> Notif["notificar.ts"]
Emision --> Strapi
Emitir["operacion/certificados/emitir.ts"] --> Emision
Lote["operacion/cursos/certificados-lote.ts"] --> Emision
```

**Fuentes del diagrama**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-3](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L3)
- [src/lib/certificados-core.mjs:1-3](file://src/lib/certificados-core.mjs#L1-L3)
- [src/lib/certificado-emision.ts:1-12](file://src/lib/certificado-emision.ts#L1-L12)
- [src/pages/api/operacion/certificados/emitir.ts:1-4](file://src/pages/api/operacion/certificados/emitir.ts#L1-L4)
- [src/pages/api/operacion/cursos/certificados-lote.ts:1-4](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L4)

Las dependencias externas más importantes son:

- `pdf-lib` para creación de PDF.
- `qrcode` para generar el código QR.
- Strapi para certificados, matrículas y recursos relacionados.
- Módulos internos de dominio para competencias, Open Badge, eventos XAPI y notificaciones.

No hay bucles directos entre `pdf.ts` y `certificado-emision.ts`; el primer archivo consume únicamente `buildCertificatePdfBytes`. Eso mantiene clara la separación entre descarga y emisión.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:1-3](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L3)
- [src/lib/certificado-emision.ts:1-12](file://src/lib/certificado-emision.ts#L1-L12)
- [src/lib/certificados-core.mjs:1-3](file://src/lib/certificados-core.mjs#L1-L3)

## Consideraciones de rendimiento, streaming y reintentos

### Rendimiento actual

La generación de PDF tiene características costosas:

- Se crea un documento nuevo por solicitud.
- Se incrustan fuentes Helvetica Bold y Helvetica.
- Se dibujan rectángulos, textos y metadatos.
- Se genera un PNG desde la URL de verificación.
- Se incrusta la imagen QR en el PDF.
- Se serializa el documento completo con `pdfDoc.save()`.
- Se envía el buffer completo como cuerpo de respuesta.

Esto implica consumo de memoria proporcional al tamaño del PDF y CPU proporcional al número de operaciones de dibujo y codificación QR. Para solicitudes individuales, el costo es aceptable. Para lotes masivos, el riesgo es mayor porque cada certificado puede generar trabajo de PDF independiente.

### Streaming

El endpoint actual **no implementa streaming**. La respuesta se construye completamente antes de enviarse. Esto significa que:

- El cliente espera hasta que el PDF esté listo.
- No hay `Transfer-Encoding: chunked`.
- No hay `ReadableStream` ni `response.body`.
- Un PDF grande puede aumentar el tiempo de conexión y el uso de memoria del proceso Node.

Si se requiere streaming, sería necesario cambiar la estrategia de construcción del PDF para escribir por fragmentos. Actualmente, `pdf-lib` devuelve un buffer completo desde `save()`, por lo que el cambio implicaría adaptar tanto `buildCertificatePdfBytes` como el adaptador HTTP.

### Reintentos

No hay reintentos automáticos en:

- La consulta a Strapi.
- La generación de PDF.
- La escritura de imagen QR.
- La respuesta final.

Un fallo transitorio de Strapi o de generación PDF producirá inmediatamente el estado correspondiente (`404`, `410` o `500`). Los clientes externos deben implementar reintentos con backoff exponencial si necesitan resiliencia.

### Rollback ante fallos de generación

El endpoint PDF no realiza cambios persistentes; por eso no necesita rollback. Sin embargo, la emisión sí modifica Strapi y envía notificaciones. En `issueCertificateForMatricula`:

- Se crea el certificado en Strapi.
- Se actualiza la matrícula a `completada`.
- Se envía notificación.
- Se emite evento XAPI.

Estas operaciones no están envueltas en una transacción atómica visible en este archivo. Si una operación posterior falla, podría quedar un certificado creado sin notificación completa o sin evento XAPI. El código actual maneja promesas de notificación y XAPI con `.catch(() => {})`, lo que hace que esos pasos sean tolerantes a fallos, pero no garantiza consistencia fuerte entre todos los sistemas.

Para mejorar la robustez, se recomienda:

- Agrupar escritura de certificado y actualización de matrícula en una transacción Strapi cuando sea posible.
- Registrar intentos de notificación y XAPI en una cola observable.
- Separar generación de PDF de persistencia para que un fallo de PDF no afecte el certificado ya emitido.
- Documentar claramente qué parte es idempotente y cuál no.

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:39-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L49)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/certificado-emision.ts:146-196](file://src/lib/certificado-emision.ts#L146-L196)

## Guía de solución de problemas

| Síntoma | Posible causa | Acción recomendada |
|---|---|---|
| `400 Código requerido` | `codigo` vacío, nulo o solo espacios. | Verificar que la URL incluya un código válido. |
| `404 Certificado no encontrado` | No hay registro con ese `codigo_verificacion`. | Confirmar que el certificado fue emitido primero. |
| `410 Este certificado fue revocado` | `revocado_at` está presente. | No regenerar PDF; informar al usuario que el certificado ya no es válido. |
| `500 Error generando PDF` | Fallo interno durante generación, Strapi o QR. | Inspeccionar logs del servidor y verificar datos del certificado. |
| PDF sin nombre de estudiante | `nombre_titular_snapshot` vacío. | Corregir datos de matrícula o snapshot del estudiante. |
| PDF sin programa | `titulo_programa_snapshot` vacío. | Verificar el recurso conocimiento o programa asociado. |
| PDF sin horas | Campos de horas nulos. | Revisar `horas_certificadas`, `desglose_horas_json` y reglas D-06. |
| PDF sin competencias | `competencias_validadas_json` vacío. | Verificar reglas de certificación y entregas aprobadas. |
| PDF sin rúbrica | `nivel_rubrica_alcanzado` vacío. | Revisar evaluación de entrega práctica. |
| QR incorrecto | `verifyUrl` mal formada o `APP_URL` incorrecta. | Validar variable de entorno `APP_URL` y ruta `/verificar/`. |
| Lote lento | Cada certificado genera PDF o llamadas a Strapi. | Reducir tamaño de página, optimizar consultas y considerar colas asíncronas. |
| Memoria alta en producción | PDFs grandes y construcción en memoria. | Evaluar límites de memoria, timeouts y eventual migración a streaming. |

**Fuentes de la sección**
- [src/pages/api/certificados/[codigo]/pdf.ts:7-49](file://src/pages/api/certificados/[codigo]/pdf.ts#L7-L49)
- [src/lib/certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [src/lib/certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

## Conclusión

El archivo `src/pages/api/certificados/[codigo]/pdf.ts` es un adaptador claro y pequeño cuyo rol es resolver un código único, validar acceso básico, obtener el certificado desde Strapi y devolver un PDF binario. La generación real ocurre en `buildCertificatePdfBytes`, que construye un documento A4 horizontal con identidad institucional, datos del estudiante, horas, competencias, rúbrica y código QR verificable.

La emisión y la descarga están separadas por diseño. `issueCertificateForMatricula` gestiona elegibilidad, código único, hash de integridad, Open Badge 3, persistencia y notificaciones. El endpoint PDF solo consume los datos necesarios para dibujar el certificado.

El endpoint administrativo individual y el endpoint por lote comparten la misma lógica de emisión, pero difieren en alcance y respuesta. El lote clasifica resultados por matrícula, lo que facilita auditoría y diagnóstico.

Actualmente, la generación no usa streaming, no reintenta automáticamente y no aplica rollback transaccional visible. Para entornos de producción con alto volumen, se recomienda evaluar límites de memoria, tiempos de espera, colas asíncronas y, eventualmente, una estrategia de streaming si el tamaño de PDF o la latencia se vuelven críticos.