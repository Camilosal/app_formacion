# Emisión de certificados PDF y Open Badges verificables

<cite>
**Archivos referenciados en este documento**
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
- [schema.json del content-type certificado](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices: ejemplos de contratos](#apendices-ejemplos-de-contratos)

## Introducción

Este documento describe el flujo completo de emisión, verificación y publicación de certificados académicos del sistema de formación. El objetivo es explicar cómo se genera un certificado como contenido Strapi, cómo se produce el archivo binario PDF, cómo se publica una insignia pública Open Badges 3.0 y cómo se verifica públicamente cada código único.

El sistema combina dos planos técnicos separados:

- Un BFF Astro en servidor Node que expone rutas API y páginas SSR.
- Un Strapi 5 sobre PostgreSQL que almacena los registros `certificados` y las relaciones con matrículas, programas, marcas y entregas.

La emisión no es solo un PDF. Cada emisión crea un registro persistente, calcula integridad, valida reglas pedagógicas, construye un assertion Open Badges 3.0 cuando aplica, actualiza el estado de matrícula, notifica eventos y registra un evento XAPI. La página de verificación y la respuesta JSON son públicas; el PDF requiere encontrar el certificado correspondiente y rechazar los revocados.

## Estructura del proyecto relacionada con certificados

Los archivos clave están organizados por capa:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Núcleo de dominio | [certificados-core.mjs](file://src/lib/certificados-core.mjs) | Código único, hash de integridad, conciliación D-06, elegibilidad y generación binaria del PDF. |
| Núcleo Open Badges | [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs) | Elegibilidad OB3, pseudonimización del sujeto y construcción del assertion JSON-LD. |
| Orquestador de emisión | [certificado-emision.ts](file://src/lib/certificado-emision.ts) | Flujo principal desde matrícula hasta persistencia, notificaciones y eventos. |
| Endpoint PDF | [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts) | Devuelve bytes `application/pdf` para un código verificado. |
| Endpoint badge público | [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts) | Devuelve JSON-LD Open Badges 3.0 sin autenticación. |
| Página de verificación | [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro) | Interfaz humana de verificación, enlaces a PDF y badge. |
| Operación masiva | [certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts) | Llama al emisor por lote tras validar sesión de administrador. |
| Modelo Strapi | [schema.json del content-type certificado](file://strapi/src/api/certificado/content-types/certificado/schema.json) | Campos únicos, snapshots, horas, rúbrica, hash y metadatos Open Badges. |
| Pruebas | [certificates.test.mjs](file://tests/certificates.test.mjs) | Valida código único, hash determinístico y encabezado `%PDF-`. |

```mermaid
graph TB
Operador["Operador<br/>Panel de operación"] --> Lote["Endpoint de emisión por lote<br/>certificados-lote.ts"]
Lote --> Emisor["Orquestador de emisión<br/>certificado-emision.ts"]
Emisor --> Core["Lógica de dominio<br/>certificados-core.mjs"]
Emisor --> ObCore["Núcleo Open Badges<br/>kh-openbadges-core.mjs"]
Emisor --> Strapi["Strapi<br/>content-type certificado"]
Core --> Pdf["Generador PDF binario<br/>buildCertificatePdfBytes"]
ObCore --> BadgeJson["Respuesta pública<br/>badge.json.ts"]
Strapi --> PdfApi["Endpoint PDF<br/>pdf.ts"]
Strapi --> Verificar["Página de verificación<br/>verificar/[codigo].astro"]
Strapi --> BadgePublico["Badge JSON-LD público<br/>badge.json.ts"]
```

**Fuentes del diagrama**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:22-368](file://src/lib/certificados-core.mjs#L22-L368)
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [verificar/[codigo].astro:6-117](file://src/pages/verificar/[codigo].astro#L6-L117)
- [certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)

**Fuentes de sección**
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [schema.json del content-type certificado:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [certificates.test.mjs:1-84](file://tests/certificates.test.mjs#L1-L84)

## Componentes principales

### Núcleo de certificación

El módulo [certificados-core.mjs](file://src/lib/certificados-core.mjs) concentra la lógica más sensible:

- Genera códigos únicos con prefijo `HUB-CERT-` y seis caracteres seleccionados de un alfabeto seguro.
- Calcula un hash SHA-256 determinístico a partir de código, correo normalizado, título del programa, fecha de emisión y secreto de entorno.
- Concilia horas digitales, práctica de campo e intensidad declarada según la regla D-06.
- Evalúa elegibilidad según progreso, asistencia, entrega aprobada, rúbrica LTEM Tier 6 y reflexión metacognitiva.
- Construye el PDF binario con pdf-lib, texto seguro WinAnsi, bordes, metadatos, QR verificable y cabecera `%PDF-`.

Las pruebas validan que el código cumple el patrón esperado, que el hash es estable ante diferencias menores de correo y que el PDF generado comienza con `%PDF-`.

### Núcleo Open Badges 3.0

El módulo [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs) define la versión `3.0`, los contextos W3C e IMS Global y dos funciones críticas:

- `isOpenBadge3Eligible` rechaza certificados revocados o con nivel de ejecución inferior a 3.
- `buildOpenBadge3Assertion` construye el assertion JSON-LD con emisor, sujeto pseudonimizado, logro, competencias alineadas, evidencias públicas autorizadas y URL de verificación.

El endpoint público reconstruye las evidencias en tiempo real para respetar revocaciones recientes de consentimiento.

### Orquestador de emisión

[certificado-emision.ts](file://src/lib/certificado-emision.ts) es el punto central del proceso:

1. Resuelve la URL base desde `APP_URL`.
2. Reutiliza un código existente si ya está asociado a la matrícula.
3. Rechaza matrículas revocadas, expiradas o pendientes de pago.
4. Calcula horas conciliadas.
5. Aplica reglas D-06 y evaluación de elegibilidad.
6. Genera código único y hash de integridad.
7. Construye resumen de competencias validadas.
8. Crea el assertion Open Badges 3.0.
9. Persiste el certificado en Strapi.
10. Actualiza la matrícula a completada cuando aplica.
11. Notifica el evento de formación.
12. Registra un evento XAPI `awarded_credential`.
13. Retorna URLs de verificación, PDF y badge.

### Endpoint PDF

[pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts) es un adaptador Astro que:

- Normaliza el código.
- Busca el certificado en Strapi.
- Rechaza certificados revocados con estado `410 Gone`.
- Llama a `buildCertificatePdfBytes`.
- Devuelve `Content-Type: application/pdf` con nombre de archivo basado en el código.
- Usa caché privado de corta duración.

### Endpoint badge público

[badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts) expone credenciales verificables sin autenticación:

- Requiere código válido.
- Carga certificado y grafo de matrícula, estudiante, entregas y recurso.
- Rechaza certificados revocados con `410 Gone`.
- Reconstruye el assertion OB3 en vivo.
- Devuelve `application/ld+json` con `Cache-Control: no-store`.
- Informa errores específicos como `certificate_revoked` o umbral de rúbrica insuficiente.

### Página de verificación

[verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro) muestra:

- Estado encontrado o no encontrado.
- Estado vigente o revocado.
- Titular, programa, marca, horas, desglose D-06, rúbrica y competencias.
- Enlace directo al PDF.
- Enlace a la insignia Open Badges 3.0 solo cuando la elegibilidad lo permite.

### Operación por lote

[certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts) valida sesión administrativa, filtra matrículas por programa y edición, llama al emisor por matrícula y devuelve un reporte agrupado:

- Emitidos.
- Ya certificados.
- No elegibles.
- Omitidos por estado.
- Errores individuales.

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Lote as "certificados-lote.ts"
participant Emisor as "certificado-emision.ts"
participant Core as "certificados-core.mjs"
participant Ob as "kh-openbadges-core.mjs"
participant Strapi as "Strapi certificados"
participant Notificacion as "notificar"
participant Xapi as "XAPI"
Operador->>Lote : POST programaDocumentId y edicionDocumentId
Lote->>Lote : Validar sesión administrativa
Lote->>Strapi : Consultar matrículas con grafo de emisión
loop Por matrícula
Lote->>Emisor : issueCertificateForMatricula(matricula)
Emisor->>Core : evaluateCertificateEligibility
Core-->>Emisor : elegibilidad y mejor rúbrica
Emisor->>Core : generateCertificateCode
Emisor->>Core : computeIntegrityHash
Emisor->>Ob : buildOpenBadge3Assertion
Ob-->>Emisor : assertion OB3 o razón de rechazo
Emisor->>Strapi : Persistir certificado
Emisor->>Notificacion : Evento certificado.emitido
Emisor->>Xapi : awarded_credential
end
Lote-->>Operador : Reporte emitidos, existentes, no elegibles y errores
```

**Fuentes del diagrama**
- [certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)

## Análisis detallado por componente

### Flujo de emisión desde matrícula

El orquestador implementa un flujo idempotente por matrícula:

```mermaid
flowchart TD
Inicio["issueCertificateForMatricula"] --> Url["Resolver APP_URL"]
Url --> Existente{"¿Ya tiene codigo_verificacion?"}
Existente --> |Sí| Reutilizar["Retornar URL de verificación y PDF existentes"]
Existente --> |No| Estado{"Estado revocado, expirado o pendiente de pago?"}
Estado --> |Sí| Rechazo409["Error 409 con motivo de estado"]
Estado --> |No| Horas["Calcular horas conciliadas D-06"]
Horas --> GuiaKit{"Modalidad guia_kit o certificable falso?"}
GuiaKit --> |Sí| Rechazo422["Error 422 por regla D-06"]
GuiaKit --> |No| Elegibilidad["Evaluar progreso, asistencia, práctica y rúbrica"]
Elegibilidad --> Elegible{"¿Elegible o forzado?"}
Elegible --> |No| Rechazo422
Elegible --> |Sí| Generar["Generar código único y hash de integridad"]
Generar --> Competencias["Resumir competencias validadas"]
Competencias --> Badge["Construir assertion Open Badges 3.0"]
Badge --> Persistir["Crear registro certificado en Strapi"]
Persistir --> Completar["Actualizar matrícula a completada si aplica"]
Completar --> Notificar["Notificar evento de formación"]
Notificar --> Xapi["Registrar evento XAPI"]
Xapi --> Resultado["Retornar URLs de verificación, PDF y badge"]
```

**Fuentes del diagrama**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

**Fuentes de sección**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

### Modelo Strapi certificado

El content-type `certificado` define campos requeridos, únicos y relacionales:

| Campo | Tipo | Propósito |
|---|---|---|
| `codigo_verificacion` | string, único | Identificador público del certificado. |
| `matricula` | relación oneToOne | Vínculo al registro de matrícula. |
| `nombre_titular_snapshot` | string | Nombre congelado en el momento de emisión. |
| `titulo_programa_snapshot` | string | Título congelado del programa. |
| `marca_snapshot` | string | Marca o proyecto congelado. |
| `horas_certificadas` | integer | Intensidad horaria certificada. |
| `horas_digitales_minutos` | integer | Minutos digitales verificados. |
| `horas_practica_minutos` | integer | Minutos de práctica verificada. |
| `desglose_horas_json` | json | Desglose interno D-06. |
| `competencias_validadas_json` | json | Competencias y niveles alcanzados. |
| `nivel_rubrica_alcanzado` | json | Rúbrica LTEM Tier 6 evaluada. |
| `emitido_at` | datetime | Fecha ISO de emisión. |
| `revocado_at` | datetime | Marca de revocación. |
| `hash_integridad` | string | Firma determinística del certificado. |
| `open_badge_json` | json | Assertion OB3 almacenado. |
| `open_badge_emitido_at` | datetime | Fecha de emisión del badge. |
| `open_badge_version` | string | Versión Open Badges, por defecto `3.0`. |

**Fuentes de sección**
- [schema.json del content-type certificado:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

### Generación del PDF

[pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts) actúa como adaptador ligero. La generación real ocurre en [certificados-core.mjs](file://src/lib/certificados-core.mjs), donde `buildCertificatePdfBytes`:

- Crea un documento A4 horizontal.
- Inserta fuentes Helvetica estándar.
- Dibuja fondo y doble borde institucional.
- Imprime titular, programa, marca, intensidad y fecha.
- Añade desglose horario, rúbrica y competencias cuando existen.
- Incluye código de verificación y URL.
- Incrusta un QR apuntando a la página de verificación.
- Devuelve bytes listos para `application/pdf`.

Las pruebas aseguran que el resultado supera 1000 bytes y comienza con `%PDF-`.

```mermaid
flowchart TD
Entrada["Parámetros del certificado"] --> Documento["Crear documento PDF A4 horizontal"]
Documento --> Fuentes["Incrustar Helvetica y HelveticaBold"]
Fuentes --> Marco["Dibujar fondo y marcos institucionales"]
Marco --> TextoPrincipal["Imprimir titular y programa"]
TextoPrincipal --> Metadatos["Imprimir marca, horas y fecha"]
Metadatos --> Extras["Imprimir desglose, rúbrica y competencias"]
Extras --> Pie["Imprimir código y URL de verificación"]
Pie --> QR["Generar QR PNG y incrustarlo"]
QR --> Bytes["Devolver bytes PDF"]
```

**Fuentes del diagrama**
- [certificados-core.mjs:198-368](file://src/lib/certificados-core.mjs#L198-L368)
- [pdf.ts:24-46](file://src/pages/api/certificados/[codigo]/pdf.ts#L24-L46)

**Fuentes de sección**
- [certificados-core.mjs:198-368](file://src/lib/certificados-core.mjs#L198-L368)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificates.test.mjs:34-83](file://tests/certificates.test.mjs#L34-L83)

### Insignia Open Badges 3.0

[kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs) aplica reglas claras antes de publicar:

- El certificado debe existir.
- No puede estar revocado.
- Debe tener nivel de ejecución mayor o igual a 3.
- El sujeto se pseudonimiza con `subject_key` cuando existe; de lo contrario, usa un identificador derivado del código.
- Las evidencias públicas solo se incluyen si tienen privacidad autorizada y cumplen elegibilidad de portafolio.
- El assertion incluye contexto W3C e IMS Global, emisor, logro, criterios, competencias alineadas y URL de verificación.

El endpoint público responde con `application/ld+json` y nunca cachea respuestas sensibles.

```mermaid
classDiagram
class Certificado {
+string codigo_verificacion
+string nombre_titular_snapshot
+string titulo_programa_snapshot
+string marca_snapshot
+integer horas_certificadas
+datetime emitido_at
+datetime revocado_at
+string hash_integridad
+json competencias_validadas_json
+json nivel_rubrica_alcanzado
}
class Matricula {
+string documentId
+object estudiante
+object programa
+array entregas
}
class Recurso {
+string slug
+object marca
}
class AssertionOB3 {
+array context
+string id
+array type
+object issuer
+object credentialSubject
+array evidence
+object verification
}
Certificado --> Matricula : "relacionado"
Matricula --> Recurso : "programa.recurso_conocimiento"
AssertionOB3 --> Certificado : "construido desde"
```

**Fuentes del diagrama**
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [schema.json del content-type certificado:13-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L13-L78)

**Fuentes de sección**
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)

### Página de verificación

[verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro) es la cara pública del certificado:

- Normaliza el código.
- Consulta Strapi.
- Determina validez mediante ausencia de `revocado_at`.
- Muestra datos consolidados.
- Ofrece descarga directa del PDF.
- Muestra enlace al badge JSON-LD solo si `isOpenBadge3Eligible` es verdadero.

Esta página no firma ni valida criptográficamente el hash; su rol es mostrar el estado oficial almacenado en Strapi y facilitar acceso a los recursos públicos.

**Fuentes de sección**
- [verificar/[codigo].astro:6-117](file://src/pages/verificar/[codigo].astro#L6-L117)

### Operación por lote

[certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts) protege el flujo con sesión administrativa y agrupa resultados:

- `emitidos`: nuevos certificados con código de verificación.
- `yaCertificados`: matrículas que ya tenían código.
- `noElegibles`: razones específicas por matrícula.
- `omitidosEstado`: matrículas rechazadas por estado.
- `errores`: excepciones capturadas por matrícula.

El endpoint carga hasta 200 matrículas ordenadas por creación y procesa cada una dentro de un bloque try individual para que un fallo no detenga todo el lote.

**Fuentes de sección**
- [certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)

## Análisis de dependencias

```mermaid
graph LR
PdfApi["pdf.ts"] --> Core["certificados-core.mjs"]
PdfApi --> StrapiLib["strapi.ts"]
BadgeJson["badge.json.ts"] --> ObCore["kh-openbadges-core.mjs"]
BadgeJson --> StrapiLib
Verificar["verificar/[codigo].astro"] --> ObCore
Verificar --> StrapiLib
Lote["certificados-lote.ts"] --> Emisor["certificado-emision.ts"]
Lote --> StrapiLib
Emisor --> Core
Emisor --> ObCore
Emisor --> StrapiLib
Emisor --> Notificar["notificar.ts"]
Emisor --> Xapi["kh-xapi.ts"]
Emisor --> Evidencias["evidencias-acl.mjs"]
```

**Fuentes del diagrama**
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [certificados-lote.ts:1-91](file://src/pages/api/operacion/cursos/certificados-lote.ts#L1-L91)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

Las dependencias son acopladas pero bien delimitadas:

- Los endpoints son adaptadores ligeros.
- El núcleo de dominio concentra reglas y generación.
- El orquestador coordina persistencia, notificaciones y telemetría.
- Open Badges depende de portafolio para evidencias públicas.
- La verificación depende únicamente de Strapi y del núcleo OB3.

**Fuentes de sección**
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)

## Consideraciones de rendimiento

- El PDF se genera bajo demanda. Cada solicitud resuelve certificado, renderiza fuente, dibuja elementos y codifica PNG del QR. Esto implica CPU y memoria por petición.
- El endpoint PDF usa `Cache-Control: private, max-age=60`, adecuado para contenido personal pero no para CDN compartida.
- El badge público usa `Cache-Control: no-store` porque reconstruye evidencias en tiempo real y puede cambiar tras revocaciones de consentimiento.
- El lote carga hasta 200 matrículas con grafo completo. Si el grafo es grande, esto puede aumentar latencia y consumo de Strapi.
- Las notificaciones y XAPI se ejecutan con `.catch(() => {})`, por lo que un fallo asíncrono no bloquea la emisión, pero también silencia fallos silenciosos.
- El hash de integridad es determinístico y rápido; no es una firma digital asimétrica, sino un HMAC-like interno basado en SHA-256 y un secreto de entorno.

Recomendaciones generales:

- Mantener el grafo de consulta ajustado a los campos realmente necesarios.
- Evitar generar PDFs repetidos para el mismo código sin necesidad.
- Monitorear tiempos de generación de PDF y tamaño de evidencias públicas.
- Separar claramente entornos de producción y staging para secretos y `APP_URL`.

## Guía de solución de problemas

### Error 409: matrícula en estado inválido

Si la matrícula está `revocada`, `expirada` o `pendiente_pago`, el emisor devuelve un error 409. Revisa el estado antes de emitir.

**Fuentes de sección**
- [certificado-emision.ts:57-59](file://src/lib/certificado-emision.ts#L57-L59)

### Error 422: recurso o modalidad no certificable

Cuando la modalidad es `guia_kit` o `certificable` es falso, el emisor rechaza la emisión con motivo D-06.

**Fuentes de sección**
- [certificado-emision.ts:73-80](file://src/lib/certificado-emision.ts#L73-L80)

### Error 422: elegibilidad no cumplida

Las razones provienen de `evaluateCertificateEligibility`. Pueden incluir progreso insuficiente, asistencia faltante, entrega práctica no aprobada, rúbrica insuficiente, reflexión metacognitiva faltante o desfase horario D-06.

**Fuentes de sección**
- [certificado-emision.ts:82-99](file://src/lib/certificado-emision.ts#L82-L99)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Error 404: certificado no encontrado

Tanto el PDF como el badge devuelven 404 cuando no hay registro con ese código.

**Fuentes de sección**
- [pdf.ts:16-19](file://src/pages/api/certificados/[codigo]/pdf.ts#L16-L19)
- [badge.json.ts:29-35](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L29-L35)

### Error 410: certificado revocado

El PDF devuelve `410 Gone` y el badge devuelve `410 Gone` con código `certificate_revoked`.

**Fuentes de sección**
- [pdf.ts:20-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L20-L22)
- [badge.json.ts:37-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L42)

### Error 409: insignia OB3 no elegible

Si el certificado no alcanza nivel de ejecución mayor o igual a 3, el badge devuelve 409 con razón específica.

**Fuentes de sección**
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [badge.json.ts:58-67](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L58-L67)

### Problemas de plantilla o caracteres especiales

`toWinAnsiSafe` normaliza saltos, comillas tipográficas, guiones largos, puntos suspensivos, emojis y caracteres fuera del rango seguro. Si el PDF falla por codificación, revisa que los valores pasados a `buildCertificatePdfBytes` sean strings limpios.

**Fuentes de sección**
- [certificados-core.mjs:7-20](file://src/lib/certificados-core.mjs#L7-L20)
- [certificates.test.mjs:69-83](file://tests/certificates.test.mjs#L69-L83)

### Fallos silenciosos en notificaciones y XAPI

Las llamadas a `notificarEventoFormacion` y `emitLearningEvent` usan `.catch(() => {})`. Un fallo no interrumpe la emisión, pero tampoco queda registrado en el retorno del emisor. Para auditoría, monitorea los canales externos por separado.

**Fuentes de sección**
- [certificado-emision.ts:160-196](file://src/lib/certificado-emision.ts#L160-L196)

### Problemas en emisión por lote

El endpoint por lote captura errores por matrícula y los agrupa en `errores`. Revisa ese campo para identificar matrículas fallidas sin detener el resto del lote.

**Fuentes de sección**
- [certificados-lote.ts:53-89](file://src/pages/api/operacion/cursos/certificados-lote.ts#L53-L89)

## Conclusión

El sistema de emisión de certificados combina tres capas claras:

1. **Modelo Strapi**: registro único, persistente y auditable con snapshot de datos, hash de integridad y metadatos Open Badges.
2. **Núcleo de dominio**: reglas pedagógicas, conciliación D-06, código único, hash determinístico y generación binaria de PDF.
3. **Capa pública**: página de verificación, endpoint PDF y endpoint JSON-LD Open Badges 3.0.

La emisión es idempotente por matrícula, respeta estados prohibidos, aplica reglas D-06, evalúa rúbricas LTEM Tier 6 y expone verificación pública. La insignia OB3 es opcional y depende de umbral de ejecución. El PDF es un artefacto visual vinculado a la misma URL de verificación. El lote permite reemisiones controladas con reporte detallado.

Para mantener integridad:

- Conservar `hash_integridad` junto con `emitido_at`, `codigo_verificacion`, correo y título del programa.
- Tratar `revocado_at` como señal definitiva tanto para PDF como para badge.
- No exponer claves privadas en logs ni en respuestas.
- Validar `APP_URL` y secretos de entorno por entorno.
- Usar el endpoint por lote para auditoría masiva y reportes estructurados.

## Apéndices: ejemplos de contratos

### Payload de emisión por lote

El endpoint espera un cuerpo JSON con al menos `programaDocumentId`. Puede incluir `edicionDocumentId` para filtrar cohorte.

| Campo | Obligatorio | Tipo | Descripción |
|---|---|---|---|
| `programaDocumentId` | Sí | string | Documento del programa formativo. |
| `edicionDocumentId` | No | string | Documento de la edición o cohorte. |

La respuesta agrupa resultados en `emitidos`, `yaCertificados`, `noElegibles`, `omitidosEstado` y `errores`.

**Fuentes de sección**
- [certificados-lote.ts:19-89](file://src/pages/api/operacion/cursos/certificados-lote.ts#L19-L89)

### Respuesta exitosa de emisión

El orquestador retorna:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `existing` | boolean | Verdadero si ya existía código asociado. |
| `codigo_verificacion` | string | Código único HUB-CERT. |
| `verifyUrl` | string | URL pública de verificación. |
| `pdfUrl` | string | URL del PDF. |
| `openBadgeUrl` | string | URL del badge JSON-LD cuando aplica. |
| `horasConciliacion` | object | Desglose D-06. |
| `competenciasValidadas` | array | Resumen de competencias. |

**Fuentes de sección**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

### Respuesta PDF

El endpoint devuelve bytes con:

- `Content-Type: application/pdf`.
- `Content-Disposition: inline; filename="<codigo>.pdf"`.
- `Cache-Control: private, max-age=60`.

Errores comunes:

- `400` cuando falta código.
- `404` cuando no existe certificado.
- `410` cuando está revocado.
- `500` cuando falla la generación.

**Fuentes de sección**
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

### Respuesta badge JSON-LD

El endpoint devuelve `application/ld+json; charset=utf-8` con `Cache-Control: no-store`.

Campos clave del assertion:

| Campo | Descripción |
|---|---|
| `@context` | Contextos W3C y Open Badges 3.0. |
| `id` | URL pública del badge. |
| `issuer.id` | URL de la marca. |
| `credentialSubject.id` | Sujeto pseudonimizado. |
| `verification.verificationUrl` | URL de verificación. |
| `verification.integrityHashPrefix` | Prefijo del hash de integridad. |

Errores comunes:

- `400` cuando falta código.
- `404` cuando no existe certificado.
- `410` cuando está revocado.
- `409` cuando no cumple umbral OB3.
- `500` en errores internos.

**Fuentes de sección**
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [kh-openbadges-core.mjs:82-119](file://src/lib/kh-openbadges-core.mjs#L82-L119)

### URL de verificación

La URL canónica sigue el patrón:

`<APP_URL>/verificar/<codigo_verificacion>`

Desde el PDF, la página de verificación y el assertion OB3, todas apuntan al mismo código.

**Fuentes de sección**
- [certificado-emision.ts:52-53](file://src/lib/certificado-emision.ts#L52-L53)
- [certificado-emision.ts:202-204](file://src/lib/certificado-emision.ts#L202-L204)
- [kh-openbadges-core.mjs:112-116](file://src/lib/kh-openbadges-core.mjs#L112-L116)
- [verificar/[codigo].astro:6-23](file://src/pages/verificar/[codigo].astro#L6-L23)