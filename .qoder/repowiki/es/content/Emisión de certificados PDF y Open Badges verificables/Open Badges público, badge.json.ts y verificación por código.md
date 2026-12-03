# Open Badges público, badge.json.ts y verificación por código

<cite>
**Archivos referenciados en este documento**
- [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [kh-openbadges-core.d.mts](file://src/lib/kh-openbadges-core.d.mts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [kh09-ob3-rag-ha.test.mjs](file://tests/kh09-ob3-rag-ha.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con Open Badges](#estructura-del-proyecto-relacionada-con-open-badges)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los componentes](#análisis-detallado-de-los-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica cómo el sistema expone insignias verificables según Open Badges v3 mediante tres piezas complementarias:

- La respuesta pública `badge.json.ts`, que proyecta metadatos del certificado como credencial verificable.
- El núcleo ESM `kh-openbadges-core.mjs`, que construye el payload, calcula identificadores, aplica políticas de elegibilidad y decide qué evidencias se incluyen.
- La página SSR `verificar/[codigo].astro`, que muestra estado, metadatos y enlaces para descargar el PDF o abrir la insignia JSON-LD.

El flujo no es un archivo único: una petición a `/api/public/certificados/{codigo}/badge.json` consulta Strapi, valida revocación, reconstruye el objeto Open Badge 3.0 en tiempo real y devuelve `application/ld+json`. La página de verificación reutiliza la misma lógica de elegibilidad para mostrar al usuario si puede compartir la insignia.

Los datos sensibles no viajan directamente hacia el exterior: las identidades se pseudonimizan cuando existe `subject_key`, y solo las entregas con consentimiento público explícito y sin revocación aparecen en `evidence`.

## Estructura del proyecto relacionada con Open Badges

La funcionalidad se organiza en dos planos:

| Plano | Responsable | Ubicación principal |
|---|---|---|
| Núcleo de dominio Open Badges | Construcción del payload, elegibilidad, contexto y versión | `src/lib/kh-openbadges-core.mjs` |
| Extensión TypeScript | Tipos manuales para el módulo ESM | `src/lib/kh-openbadges-core.d.mts` |
| Endpoint público OB3 | Ruta Astro API que responde JSON-LD | `src/pages/api/public/certificados/[codigo]/badge.json.ts` |
| Página de verificación | Renderizado SSR del estado del certificado | `src/pages/verificar/[codigo].astro` |
| Emisión de certificados | Persistencia del certificado y enlace a la URL pública OB3 | `src/lib/certificado-emision.ts` |
| Pruebas OB3 | Reglas de umbral Tier 6, privacidad de evidencias y estructura del badge | `tests/kh09-ob3-rag-ha.test.mjs` |

```mermaid
graph TB
Cliente["Cliente externo<br/>Verificador o navegador"] --> ApiBadge["Ruta API<br/>badge.json.ts"]
ApiBadge --> CoreOB["Núcleo Open Badges<br/>kh-openbadges-core.mjs"]
ApiBadge --> Strapi["Strapi 5<br/>certificados y matriculas"]
Verificar["Página verificar<br/>[codigo].astro"] --> CoreOB
Verificar --> Strapi
Emision["Emisión de certificado<br/>certificado-emision.ts"] --> CoreOB
Emision --> Strapi
CoreOB --> Portfolio["Portafolio<br/>isEntregaPublicPortfolioEligible"]
```

**Fuentes del diagrama**
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [certificado-emision.ts:120-209](file://src/lib/certificado-emision.ts#L120-L209)

**Fuentes de sección**
- [kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [kh-openbadges-core.d.mts:1-20](file://src/lib/kh-openbadges-core.d.mts#L1-L20)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [certificado-emision.ts:120-209](file://src/lib/certificado-emision.ts#L120-L209)

## Componentes principales

### Núcleo ESM `kh-openbadges-core.mjs`

Este módulo es la fuente de verdad del formato Open Badges 3.0. Expone:

- `OPEN_BADGE_VERSION`, fijado en `3.0`.
- `OPEN_BADGE_CONTEXTS`, con el contexto W3C Credentials v2 y el contexto IMSGlobal Open Badges v3p0.
- `isOpenBadge3Eligible(certificado)`, que decide si un certificado puede convertirse en insignia OB3.
- `buildOpenBadge3Assertion(...)`, que construye el objeto `credential` completo.

La elegibilidad requiere:

1. Que exista un objeto certificado.
2. Que no tenga `revocado_at`.
3. Que tenga `nivel_rubrica_alcanzado`.
4. Que el puntaje de ejecución sea finito y mayor o igual a 3.

El constructor calcula:

- Base URL desde `appUrl`.
- Código de verificación limpio.
- Marca desde matrícula o recurso.
- Identificador del sujeto usando `subject_key` cuando está disponible; de lo contrario, usa un identificador derivado del código.
- Competencias alineadas como `Alignment`.
- Evidencias públicas filtradas por privacidad y consentimiento.
- `verification.type` como `HostedVerification`.
- `verification.verificationUrl` apuntando a la página de verificación.
- `verification.integrityHashPrefix` truncado a 24 caracteres.

**Fuentes de sección**
- [kh-openbadges-core.mjs:4-8](file://src/lib/kh-openbadges-core.mjs#L4-L8)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)

### Respuesta pública `badge.json.ts`

Esta ruta Astro API implementa el contrato público de Open Badges:

| Escenario | Estado | Cuerpo relevante |
|---|---|---|
| Código vacío | `400` | Error indicando que se requiere el código. |
| Certificado no encontrado | `404` | Error indicando que no se encontró el certificado. |
| Certificado revocado | `410` | Código `certificate_revoked` y mensaje de revocación. |
| No cumple umbral Tier 6 | `409` | Código de razón y mensaje sobre el umbral de rúbrica. |
| Éxito | `200` | Objeto `credential` Open Badges 3.0. |

El endpoint:

1. Limpia y normaliza el parámetro `codigo`.
2. Consulta Strapi con filtro por `codigo_verificacion`.
3. Poblaza matrícula, estudiante, entregas, programa, marca y recurso.
4. Rechaza certificados con `revocado_at`.
5. Reconstruye appUrl desde `APP_URL` o `url.origin`.
6. Llama a `buildOpenBadge3Assertion`.
7. Devuelve `application/ld+json` con `Cache-Control: no-store`.

**Fuentes de sección**
- [badge.json.ts:5-12](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L12)
- [badge.json.ts:14-35](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L14-L35)
- [badge.json.ts:37-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L42)
- [badge.json.ts:44-67](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L44-L67)
- [badge.json.ts:69-81](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L69-L81)

### Página SSR `verificar/[codigo].astro`

Esta página renderiza en servidor la experiencia humana de verificación:

- Si no hay certificado, muestra “Código no encontrado”.
- Si hay certificado pero tiene `revocado_at`, muestra “Certificado revocado”.
- Muestra titular, programa, marca, horas certificadas, desglose D-06, niveles de rúbrica, competencias validadas y fecha de emisión.
- Muestra un enlace al PDF cuando el certificado es válido.
- Muestra un enlace a `/api/public/certificados/{codigo}/badge.json` solo cuando `isOpenBadge3Eligible` indica elegibilidad.

La página no emite el JSON-LD directamente; delega esa responsabilidad al endpoint público. Esto separa presentación humana de contrato máquina.

**Fuentes de sección**
- [verificar/[codigo].astro:6-24](file://src/pages/verificar/[codigo].astro#L6-L24)
- [verificar/[codigo].astro:29-36](file://src/pages/verificar/[codigo].astro#L29-L36)
- [verificar/[codigo].astro:38-89](file://src/pages/verificar/[codigo].astro#L38-L89)
- [verificar/[codigo].astro:91-112](file://src/pages/verificar/[codigo].astro#L91-L112)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Usuario o verificador"
participant Astro as "Ruta badge.json.ts"
participant Strapi as "Strapi certificados"
participant Core as "kh-openbadges-core.mjs"
participant Portfolio as "Política portafolio"
Usuario->>Astro : GET /api/public/certificados/{codigo}/badge.json
Astro->>Astro : Validar codigo
Astro->>Strapi : Buscar certificado por codigo_verificacion
Strapi-->>Astro : Certificado y relaciones
Astro->>Astro : Comprobar revocado_at
Astro->>Core : buildOpenBadge3Assertion
Core->>Core : isOpenBadge3Eligible
Core->>Portfolio : isEntregaPublicPortfolioEligible
Portfolio-->>Core : Autorización de evidencia
Core-->>Astro : credential o razón
Astro-->>Usuario : application/ld+json o error estructurado
```

**Fuentes del diagrama**
- [badge.json.ts:5-81](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L81)
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

## Análisis detallado de los componentes

### Modelo de datos del certificado y relación con Open Badges

El certificado contiene campos clave para la proyección OB3:

| Campo | Uso en Open Badges | Observación |
|---|---|---|
| `codigo_verificacion` | Identificador canónico y URL de verificación | Se limpia y codifica antes de construir URLs. |
| `nombre_titular_snapshot` | `credentialSubject.name` | Snapshot emitido, no necesariamente correo ni identidad interna. |
| `titulo_programa_snapshot` | `name` y `achievement.name` | Título visible del programa. |
| `marca_snapshot` | Nombre del emisor | Fallback a nombre de marca de matrícula o recurso. |
| `emitido_at` | `validFrom` | Fecha ISO usada como momento de validez inicial. |
| `hash_integridad` | `verification.integrityHashPrefix` | Solo los primeros 24 caracteres se exponen. |
| `nivel_rubrica_alcanzado.scores.B_ejecucion` | Umbral de elegibilidad | Debe ser finito y mayor o igual a 3. |
| `nivel_rubrica_alcanzado.promedio` | Descripción y criterio | Se incluye en narrativa del achievement. |
| `competencias_validadas_json` | `alignment` | Cada competencia se convierte en `Alignment`. |
| `revocado_at` | Rechazo inmediato | Devuelve `410` en la API y estado revocado en la página. |

```mermaid
erDiagram
CERTIFICADO {
string codigo_verificacion
string nombre_titular_snapshot
string titulo_programa_snapshot
string marca_snapshot
datetime emitido_at
string hash_integridad
datetime revocado_at
number horas_certificadas
json nivel_rubrica_alcanzado
json competencias_validadas_json
}
MATRICULA {
string documentId
string codigo
string estado
json estudiante
json programa
array entregas
}
RECURSO {
string slug
json marca
}
ENTREGA {
string documentId
string privacidad
boolean consentimiento_revocable
datetime consentimiento_revocado_at
json leccion
string evidencia_texto
}
CERTIFICADO ||--|| MATRICULA : "pertenece a"
MATRICULA ||--o{ ENTREGA : "contiene"
MATRICULA ||--|| RECURSO : "programa vinculado"
```

**Fuentes del diagrama**
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [badge.json.ts:14-56](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L14-L56)
- [verificar/[codigo].astro:11-89](file://src/pages/verificar/[codigo].astro#L11-L89)

**Fuentes de sección**
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [badge.json.ts:14-56](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L14-L56)
- [verificar/[codigo].astro:11-89](file://src/pages/verificar/[codigo].astro#L11-L89)

### Flujo de construcción del payload OB3

```mermaid
flowchart TD
Inicio["Entrada buildOpenBadge3Assertion"] --> Elegibilidad["Evaluar isOpenBadge3Eligible"]
Elegibilidad --> EsValido{"Elegible?"}
EsValido --> |No| Rechazar["Devolver ok false con reason"]
EsValido --> |Si| Limpiar["Limpiar baseUrl y codigo"]
Limpiar --> Marca["Resolver marca desde matricula o recurso"]
Marca --> Sujeto["Calcular subjectKey o identificador por codigo"]
Sujeto --> Competencias["Convertir competencias_validadas_json en Alignment"]
Competencias --> Evidencias["Filtrar entregas publicables"]
Evidencias --> Credencial["Construir credential Open Badges 3.0"]
Credencial --> Verificacion["Añadir verification con HostedVerification"]
Verificacion --> Resultado["Devolver badge y evidenceCount"]
```

**Fuentes del diagrama**
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

**Fuentes de sección**
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

### Ejemplo de respuesta pública

Un resultado exitoso sigue esta forma conceptual:

```json
{
  "@context": [
    "https://www.w3.org/ns/credentials/v2",
    "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json"
  ],
  "id": "https://formacion.iwage.co/api/public/certificados/CRT-2026-OB3/badge.json",
  "type": ["VerifiableCredential", "OpenBadgeCredential"],
  "issuer": {
    "id": "https://formacion.iwage.co/marca/iwage_hub",
    "type": ["Profile"],
    "name": "Iwagé Conocimiento",
    "url": "https://formacion.iwage.co"
  },
  "validFrom": "2026-12-02T01:00:00.000Z",
  "name": "Meliponicultura Avanzada",
  "description": "Credencial complementaria Open Badges 3.0 respaldada por desempeño observable LTEM Tier 6.",
  "credentialSubject": {
    "id": "urn:iwage:subject:<identificador_pseudonimizado>",
    "type": ["AchievementSubject"],
    "name": "María Fernanda Gómez",
    "achievement": {
      "id": "https://formacion.iwage.co/p/meliponicultura-avanzada#achievement",
      "type": ["Achievement"],
      "name": "Meliponicultura Avanzada",
      "criteria": {
        "id": "https://formacion.iwage.co/verificar/CRT-2026-OB3",
        "narrative": "Evaluación Tier 6 superada con nivel >= 3 en ejecución práctica."
      }
    }
  },
  "verification": {
    "type": "HostedVerification",
    "verificationUrl": "https://formacion.iwage.co/verificar/CRT-2026-OB3",
    "integrityHashPrefix": "<24 caracteres>"
  }
}
```

Cuando hay evidencias autorizadas, el campo `evidence` se añade con objetos `Evidence` que contienen `id`, `type`, `name` y `narrative`.

**Fuentes de sección**
- [kh-openbadges-core.mjs:82-119](file://src/lib/kh-openbadges-core.mjs#L82-L119)
- [kh09-ob3-rag-ha.test.mjs:57-94](file://tests/kh09-ob3-rag-ha.test.mjs#L57-L94)

### URL pública y carga en plataformas compatibles

La URL pública sigue el patrón:

```
{baseUrl}/api/public/certificados/{codigo}/badge.json
```

Donde `baseUrl` proviene de `APP_URL` o del origen de la petición. El enlace canónico también aparece dentro del propio JSON en `credential.id`.

Para cargar la insignia en plataformas compatibles con Open Badges 3.0:

1. Copiar la URL pública.
2. Pegarla en el verificador o plataforma que acepte JSON-LD.
3. Confirmar que el verificador resuelve `issuer`, `credentialSubject`, `validFrom` y `verification.verificationUrl`.
4. Usar la URL de verificación para inspección humana cuando el verificador automático no muestre detalles completos.

Si la plataforma espera un archivo descargable, usar el mismo enlace público; el contenido es `application/ld+json`.

**Fuentes de sección**
- [badge.json.ts:44-75](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L44-L75)
- [kh-openbadges-core.mjs:50-115](file://src/lib/kh-openbadges-core.mjs#L50-L115)

### Mensajes de error por código

| Código | Significado | Acción recomendada |
|---|---|---|
| `400` | Código de certificado requerido | Reintentar con un valor no vacío. |
| `404` | Certificado no encontrado | Verificar spelling, mayúsculas y entorno. |
| `410` | Certificado revocado | No reintentar; informar al titular y revisar revocación. |
| `409` | No cumple umbral Tier 6 | El certificado existe, pero no alcanza el nivel mínimo de ejecución. |
| `500` | Error interno consultando insignia OB3 | Revisar logs, conexión a Strapi y variables de entorno. |

Las respuestas usan `Cache-Control: no-store`, lo que impide caché intermedio de estados transitorios o sensibles.

**Fuentes de sección**
- [badge.json.ts:5-12](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L12)
- [badge.json.ts:29-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L29-L42)
- [badge.json.ts:58-81](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L58-L81)

### Caducidad, integridad y reemisión

#### Caducidad

El modelo actual no define un campo `validTo`. La caducidad efectiva depende de:

- Ausencia de `revocado_at`.
- Vigencia implícita del certificado emitido.
- Posibles políticas externas de la plataforma receptora.

Por tanto, un verificador debe tratar la ausencia de `validFrom` futuro como señal de emisión, no como vencimiento. Si se necesita caducidad explícita, debe añadirse un campo `validTo` en una evolución futura del constructor.

#### Integridad

La integridad se expresa mediante:

- `verification.integrityHashPrefix`, truncado a 24 caracteres.
- `hash_integridad` almacenado en el certificado.
- Enlace canónico a la página de verificación.

El prefijo es suficiente para comparación rápida en contextos limitados, pero no sustituye una verificación criptográfica completa. Los verificadores externos deben considerar que el campo expuesto es un identificador parcial, no el hash completo.

#### Reemisión

La reemisión implica:

1. Generar un nuevo `codigo_verificacion`.
2. Volver a ejecutar `buildOpenBadge3Assertion`.
3. Persistir el nuevo certificado.
4. Actualizar `open_badge_version` y `open_badge_emitido_at` cuando la construcción sea exitosa.
5. Exponer la nueva URL pública.

El código de emisión ya llama a `buildOpenBadge3Assertion` y guarda el resultado cuando es posible, pero la ruta pública siempre reconstruye el JSON en tiempo real, por lo que cambios recientes en matrícula, entregas o consentimiento se reflejan inmediatamente.

**Fuentes de sección**
- [kh-openbadges-core.mjs:92-116](file://src/lib/kh-openbadges-core.mjs#L92-L116)
- [certificado-emision.ts:138-151](file://src/lib/certificado-emision.ts#L138-L151)
- [badge.json.ts:49-56](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L49-L56)

### Privacidad y compatibilidad con verificadores externos

La implementación protege datos personales de varias formas:

- El identificador del sujeto usa `subject_key` cuando está disponible.
- Cuando no hay `subject_key`, se deriva un identificador a partir del código de verificación.
- Las evidencias privadas o con consentimiento revocado no se incluyen.
- El texto de evidencia se limita a 240 caracteres.
- El hash de integridad se trunca.
- La página de verificación muestra información útil sin exponer claves internas.

Los verificadores externos deben:

- Respetar `@context` y `type`.
- Validar `issuer.id` y `issuer.url`.
- Usar `verification.verificationUrl` para inspección humana.
- No asumir que `credentialSubject.id` es un correo o identificador legible.
- Considerar que `evidence` puede estar ausente.
- Tratar `410` como revocación definitiva.

**Fuentes de sección**
- [kh-openbadges-core.mjs:57-80](file://src/lib/kh-openbadges-core.mjs#L57-L80)
- [kh-openbadges-core.mjs:112-116](file://src/lib/kh-openbadges-core.mjs#L112-L116)
- [kh09-ob3-rag-ha.test.mjs:61-94](file://tests/kh09-ob3-rag-ha.test.mjs#L61-L94)

## Análisis de dependencias

```mermaid
graph LR
BadgeJson["badge.json.ts"] --> CoreOB["kh-openbadges-core.mjs"]
BadgeJson --> Strapi["strapiFetch"]
Verificar["verificar/[codigo].astro"] --> CoreOB
Verificar --> Strapi
Emision["certificado-emision.ts"] --> CoreOB
CoreOB --> Portfolio["kh-portfolio-core.mjs"]
CoreOB --> Crypto["node:crypto"]
```

**Fuentes del diagrama**
- [badge.json.ts:1-3](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L3)
- [verificar/[codigo].astro:1-4](file://src/pages/verificar/[codigo].astro#L1-L4)
- [certificado-emision.ts:120-151](file://src/lib/certificado-emision.ts#L120-L151)
- [kh-openbadges-core.mjs:1-2](file://src/lib/kh-openbadges-core.mjs#L1-L2)

**Fuentes de sección**
- [badge.json.ts:1-3](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L3)
- [kh-openbadges-core.mjs:1-2](file://src/lib/kh-openbadges-core.mjs#L1-L2)
- [certificado-emision.ts:120-151](file://src/lib/certificado-emision.ts#L120-L151)

## Consideraciones de rendimiento

- La ruta pública no cachea respuestas con `no-store`, lo que prioriza frescura sobre velocidad.
- La consulta a Strapi usa `pagination.pageSize: 1`, evitando cargas innecesarias.
- Las evidencias se filtran en memoria tras la carga de matrícula y entregas.
- El cálculo de identidad pseudonimizada usa SHA-256 determinístico.
- La página de verificación realiza una sola consulta mínima por código.

Optimizaciones futuras razonables incluyen:

- Cachear resultados solo después de aplicar política de revocación.
- Indexar `codigo_verificacion` en Strapi si aún no está optimizado.
- Separar carga de evidencias públicas de metadatos cuando haya muchos registros.
- Medir latencia de Strapi por ruta de certificación.

## Guía de solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| `400` con mensaje de código requerido | Parámetro vacío o mal formado | Enviar `{codigo}` en mayúsculas y sin espacios. |
| `404` Certificado no encontrado | Código inexistente o copia incorrecta | Comparar con el código registrado en Strapi. |
| `410` Certificado revocado | `revocado_at` presente | No reintentar; contactar al emisor. |
| `409` Umbral no cumplido | `B_ejecucion` menor a 3 o no numérico | Revisar evaluación de desempeño. |
| `500` Error consultando insignia OB3 | Fallo de red, Strapi o variable `APP_URL` | Revisar logs, entorno y conectividad. |
| JSON-LD correcto pero verificador rechaza | Plataforma incompatible con OB3 o contexto | Usar `verification.verificationUrl` para revisión humana. |
| Evidencia faltante | Privacidad no pública o consentimiento revocado | Revisar `privacidad` y `consentimiento_revocado_at`. |

**Fuentes de sección**
- [badge.json.ts:5-12](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L12)
- [badge.json.ts:29-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L29-L42)
- [badge.json.ts:58-81](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L58-L81)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)

## Conclusión

El sistema expone Open Badges 3.0 mediante una separación clara entre núcleo de dominio, ruta pública y página de verificación. `kh-openbadges-core.mjs` aplica reglas estrictas de elegibilidad, pseudonimización y privacidad. `badge.json.ts` traduce esos datos en un JSON-LD canónico con `issuer`, `recipient` representado por `credentialSubject`, `credential`, `issuanceDate` representado por `validFrom`, y `verificationUrl`. `verificar/[codigo].astro` ofrece una capa humana que muestra estado, metadatos y acceso condicional a la insignia.

Las decisiones más importantes son:

- No exponer hashes completos.
- No incluir evidencias sin consentimiento público explícito.
- Tratar `revocado_at` como revocación definitiva.
- Mantener `Cache-Control: no-store` para respuestas sensibles.
- Permitir que verificadores externos usen `verification.verificationUrl` cuando necesiten contexto humano.

## Apéndices

### Campos obligatorios del estándar Open Badges 3.0 en esta implementación

| Campo | Valor generado | Notas |
|---|---|---|
| `@context` | Contextos W3C y OB v3p0 | Fijos en `OPEN_BADGE_CONTEXTS`. |
| `id` | URL pública del badge | Incluye `encodeURIComponent(codigo)`. |
| `type` | `VerifiableCredential`, `OpenBadgeCredential` | Obligatorio para verificador. |
| `issuer` | Perfil de marca | Usa slug y nombre de marca. |
| `validFrom` | `emitido_at` | Fecha ISO. |
| `name` | Título del programa | Visible en credencial. |
| `credentialSubject` | Titular y achievement | Incluye identidad pseudonimizada. |
| `verification` | `HostedVerification` | Incluye `verificationUrl` y prefijo de integridad. |

**Fuentes de sección**
- [kh-openbadges-core.mjs:82-119](file://src/lib/kh-openbadges-core.mjs#L82-L119)