# Content-type certificado en Strapi y ciclo de vida de emisión

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [certificado.ts (controlador)](file://strapi/src/api/certificado/controllers/certificado.ts)
- [certificado.ts (rutas)](file://strapi/src/api/certificado/routes/certificado.ts)
- [certificado.ts (servicio)](file://strapi/src/api/certificado/services/certificado.ts)
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [schema.json (matrícula)](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con certificados](#estructura-del-proyecto-relacionada-con-certificados)
3. [Esquema JSON del content-type certificado](#esquema-json-del-content-type-certificado)
4. [Campos obligatorios, relaciones e integridad referencial](#campos-obligatorios-relaciones-e-integridad-referencial)
5. [Estados editoriales y metadatos de emisión](#estados-editoriales-y-metadatos-de-emision)
6. [Cómo el controlador, las rutas y el servicio exponen la entidad](#como-el-controlador-las-rutas-y-el-servicio-exponen-la-entidad)
7. [Ciclo de vida de emisión desde matrícula](#ciclo-de-vida-de-emision-desde-matricula)
8. [Operaciones expuestas al BFF y a operaciones internas](#operaciones-expuestas-al-bff-y-a-operaciones-internas)
9. [Ejemplos de creación, consulta por código único y eliminación segura](#ejemplos-de-creacion-consulta-por-codigo-unico-y-eliminacion-segura)
10. [Validaciones, auditoría básica y errores esperados](#validaciones-auditoria-basica-y-errores-esperados)
11. [Análisis de dependencias](#analisis-de-dependencias)
12. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
13. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
14. [Conclusión](#conclusion)

## Introducción

El content-type `certificado` representa un registro verificable emitido por cumplimiento académico dentro del sistema de formación. No es una plantilla editable; es un registro final que fija datos instantáneos sobre un estudiante, su matrícula, el programa formativo y los metadatos de emisión.

El diseño cumple tres propósitos:

- **Inmutabilidad semántica**: los campos `*_snapshot` guardan el nombre del titular, el título del programa y la marca tal como existían al emitir.
- **Verificabilidad**: cada certificado tiene un `codigo_verificacion` único y un `hash_integridad` calculado sobre datos determinísticos más un secreto.
- **Interoperabilidad**: el mismo registro alimenta PDF descargables, verificación web y aserciones Open Badges 3.0.

Este documento explica el esquema, las relaciones con matrícula, estudiante, recurso o programa, el flujo de emisión, las operaciones expuestas por Strapi y los errores esperados cuando un certificado no existe o está vinculado a una identidad inexistente.

## Estructura del proyecto relacionada con certificados

La implementación se divide en dos planos claramente separados:

| Plano | Responsable | Ubicación principal |
|---|---|---|
| Modelo y acceso CRUD básico | Strapi 5 sobre PostgreSQL | `strapi/src/api/certificado/...` |
| Lógica de emisión, generación de PDF, insignias y notificaciones | BFF Astro 7 | `src/lib/certificado-emision.ts`, `src/lib/certificados-core.mjs` |
| Endpoints públicos de verificación | BFF Astro 7 | `src/pages/api/public/certificados/[codigo]/badge.json.ts` |
| Generación de PDF para descarga | BFF Astro 7 | `src/pages/api/certificados/[codigo]/pdf.ts` |

```mermaid
graph TB
Operador["Operador o proceso interno"] --> Emisor["Lógica de emisión<br/>certificado-emision.ts"]
Emisor --> Core["Certificados core<br/>certificados-core.mjs"]
Emisor --> Strapi["Strapi certificados"]
Strapi --> BaseDatos[("PostgreSQL")]
Verificador["Verificador público"] --> Badge["Endpoint badge.json<br/>badge.json.ts"]
Descargador["Descarga PDF"] --> Pdf["Endpoint PDF<br/>pdf.ts"]
Badge --> Strapi
Pdf --> Strapi
Badge --> Core
Pdf --> Core
```

**Fuentes del diagrama**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

**Fuentes de sección**
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

## Esquema JSON del content-type certificado

El content-type es una colección llamada `certificados`. No usa borradores ni publicación, porque un certificado emitido es un estado final.

Los atributos principales son:

| Campo | Tipo | Obligatorio | Restricción visible | Propósito |
|---|---|---:|---|---|
| `codigo_verificacion` | string | Sí | Único | Identificador canónico del certificado. |
| `matricula` | relación oneToOne | No explícito en el schema | Apunta a `api::matricula.matricula` | Vincula el certificado a la inscripción aprobada. |
| `nombre_titular_snapshot` | string | Sí | — | Nombre congelado del titular. |
| `titulo_programa_snapshot` | string | Sí | — | Título congelado del programa. |
| `marca_snapshot` | string | Sí | — | Marca congelada asociada al programa. |
| `horas_certificadas` | integer | No | Mínimo 0 | Horas declaradas como certificables. |
| `horas_digitales_minutos` | integer | No | Mínimo 0 | Minutos digitales validados. |
| `horas_practica_minutos` | integer | No | Mínimo 0 | Minutos de práctica verificada. |
| `desglose_horas_json` | json | No | — | Desglose completo usado por D-06. |
| `competencias_validadas_json` | json | No | — | Competencias alcanzadas. |
| `nivel_rubrica_alcanzado` | json | No | — | Mejor nivel de rúbrica evaluado. |
| `emitido_at` | datetime | Sí | — | Instante de emisión. |
| `revocado_at` | datetime | No | — | Marca de revocación. |
| `hash_integridad` | string | Sí | — | Firma determinística del certificado. |
| `open_badge_json` | json | No | — | Aserción Open Badges 3.0 almacenada. |
| `open_badge_emitido_at` | datetime | No | — | Fecha de emisión de la insignia. |
| `open_badge_version` | string | No | Valor por defecto `3.0` | Versión del estándar Open Badges. |

```mermaid
erDiagram
CERTIFICADO {
string codigo_verificacion PK
datetime emitido_at
datetime revocado_at
string hash_integridad
string open_badge_version
}
MATRICULA {
string codigo PK
string estado
datetime completada_at
}
ESTUDIANTE {
string documentId PK
string email
string nombre
}
PROGRAMA {
string documentId PK
string titulo
string slug
}
RECURSO_CONOCIMIENTO {
string documentId PK
string slug
}
CERTIFICADO ||--|| MATRICULA : "vincula"
MATRICULA }o--|| ESTUDIANTE : "pertenece a"
MATRICULA }o--|| PROGRAMA : "inscribe en"
PROGRAMA ||--o| RECURSO_CONOCIMIENTO : "representa"
```

**Fuentes del diagrama**
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [schema.json (matrícula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

**Fuentes de sección**
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

## Campos obligatorios, relaciones e integridad referencial

### Relación con matrícula

La relación entre `certificado` y `matricula` es uno a uno. El campo `matricula` apunta a `api::matricula.matricula` y está invertido por `certificado`. La matrícula, a su vez, expone un campo `certificado` mapeado hacia atrás.

Esto significa que:

- Un certificado debe apuntar a una matrícula existente.
- Una matrícula puede tener como máximo un certificado asociado.
- El emisor escribe `matricula: mat.documentId`, lo que indica que la referencia debe existir antes de crear el certificado.

### Relación implícita con estudiante, recurso y programa

Aunque el schema de certificado no contiene relaciones directas a `estudiante`, `recurso_conocimiento` o `programa`, la emisión resuelve esos datos desde la matrícula:

- `matricula.estudiante` aporta nombre y correo.
- `matricula.programa` aporta título, marca, slug y reglas de certificación.
- `matricula.entregas` aportan evaluación práctica, reflexión metacognitiva y rúbricas.

```mermaid
flowchart TD
Entrada["Matrícula cargada"] --> ValidarEstado{"Estado permite emisión?"}
ValidarEstado --> |No| Rechazar["Rechazar con estado inválido"]
ValidarEstado --> |Sí| CalcularHoras["Calcular horas digitales y prácticas"]
CalcularHoras --> Reglas{"Cumple reglas D-06?"}
Reglas --> |No| RechazarD06["Rechazar por desfase horario o modalidad no certificable"]
Reglas --> |Sí| Evaluar{"Progreso, asistencia y práctica aprobados?"}
Evaluar --> |No| RechazarReglas["Rechazar con razones faltantes"]
Evaluar --> |Sí| GenerarCodigo["Generar HUB-CERT-XXXXXX"]
GenerarCodigo --> Hash["Calcular hash_integridad"]
Hash --> Guardar["Guardar certificado en Strapi"]
Guardar --> ActualizarMatricula["Actualizar matrícula a completada si aplica"]
ActualizarMatricula --> Notificar["Notificar evento de formación"]
Notificar --> XAPI["Registrar evento xAPI awarded_credential"]
```

**Fuentes del diagrama**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

**Fuentes de sección**
- [schema.json:19-24](file://strapi/src/api/certificado/content-types/certificado/schema.json#L19-L24)
- [schema.json (matrícula):88-99](file://strapi/src/api/matricula/content-types/matricula/schema.json#L88-L99)
- [certificado-emision.ts:122-158](file://src/lib/certificado-emision.ts#L122-L158)

## Estados editoriales y metadatos de emisión

El content-type `certificado` no define un campo `estado` editorial propio. En cambio, el estado editorial se expresa mediante marcas temporales y campos booleanos lógicos:

| Concepto editorial | Representación técnica | Significado |
|---|---|---|
| Certificado pendiente de emisión | Ausencia de registro en `certificados` | Aún no hay código único ni hash. |
| Certificado emitido | Existencia de registro con `emitido_at` y `hash_integridad` | El certificado es válido mientras no esté revocado. |
| Certificado revocado | Presencia de `revocado_at` | El certificado ya no debe considerarse vigente. |
| Matrícula completada | `matricula.estado === 'completada'` y `completada_at` | La emisión puede actualizar este estado. |

Los metadatos de emisión incluyen:

- `emitido_at`: instante ISO de emisión.
- `hash_integridad`: firma SHA-256 construida sobre código, correo normalizado, título del programa, fecha de emisión y un secreto.
- `open_badge_json`, `open_badge_emitido_at`, `open_badge_version`: metadatos opcionales de interoperabilidad Open Badges 3.0.

```mermaid
stateDiagram-v2
[*] --> Pendiente
Pendiente --> Emitido : "codigo_verificacion + emitido_at + hash_integridad"
Emitido --> Revocado : "revocado_at"
Revocado --> [*]
```

**Fuentes del diagrama**
- [schema.json:58-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L58-L78)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)

**Fuentes de sección**
- [schema.json:58-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L58-L78)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)

## Cómo el controlador, las rutas y el servicio exponen la entidad

Los tres archivos bajo `strapi/src/api/certificado` son envoltorios mínimos generados por Strapi:

| Archivo | Responsabilidad | Comportamiento relevante |
|---|---|---|
| `controllers/certificado.ts` | Controlador CRUD | Usa `createCoreController('api::certificado.certificado')`. |
| `routes/certificado.ts` | Rutas REST | Usa `createCoreRouter('api::certificado.certificado')`. |
| `services/certificado.ts` | Servicio interno | Usa `createCoreService('api::certificado.certificado')`. |

Esto implica que:

- Las rutas `/api/certificados` están disponibles para lectura y escritura según la configuración de permisos de Strapi.
- No hay lógica personalizada en estos archivos; la lógica real vive en `src/lib/certificado-emision.ts` y `src/lib/certificados-core.mjs`.
- Los consumidores internos pueden usar `strapiCreate` y `strapiUpdate` para escribir certificados sin exponer directamente la base de datos.

```mermaid
classDiagram
class ControladorCertificado {
+CRUD_basico()
}
class RutasCertificado {
+GET_listado()
+GET_uno()
+POST_creacion()
+PUT_actualizacion()
+DELETE_eliminacion()
}
class ServicioCertificado {
+logica_servicio()
}
class EmisionCertificado {
+issueCertificateForMatricula(matricula)
}
class CertificadosCore {
+generateCertificateCode()
+computeIntegrityHash()
+evaluateCertificateEligibility()
+buildCertificatePdfBytes()
}
RutasCertificado --> ControladorCertificado : "expone"
ControladorCertificado --> ServicioCertificado : "puede usar"
EmisionCertificado --> CertificadosCore : "depende"
EmisionCertificado --> ControladorCertificado : "usa Strapi"
```

**Fuentes del diagrama**
- [certificado.ts (controlador):1-4](file://strapi/src/api/certificado/controllers/certificado.ts#L1-L4)
- [certificado.ts (rutas):1-4](file://strapi/src/api/certificado/routes/certificado.ts#L1-L4)
- [certificado.ts (servicio):1-4](file://strapi/src/api/certificado/services/certificado.ts#L1-L4)
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)

**Fuentes de sección**
- [certificado.ts (controlador):1-4](file://strapi/src/api/certificado/controllers/certificado.ts#L1-L4)
- [certificado.ts (rutas):1-4](file://strapi/src/api/certificado/routes/certificado.ts#L1-L4)
- [certificado.ts (servicio):1-4](file://strapi/src/api/certificado/services/certificado.ts#L1-L4)

## Ciclo de vida de emisión desde matrícula

La función `issueCertificateForMatricula` es el punto central del ciclo de vida. Su comportamiento puede resumirse así:

1. Si la matrícula ya tiene `certificado.codigo_verificacion`, devuelve el certificado existente.
2. Si la matrícula está `revocada`, `expirada` o `pendiente_pago`, rechaza con estado 409.
3. Calcula horas digitales y prácticas desde módulos, lecciones y práctica de campo.
4. Rechaza modalidades no certificables o recursos marcados como no certificables.
5. Evalúa progreso, asistencia, entrega aprobada, rúbrica y regla D-06.
6. Genera un código único `HUB-CERT-XXXXXX`.
7. Calcula `hash_integridad`.
8. Construye resumen de competencias y aserción Open Badges 3.0.
9. Guarda el certificado en Strapi.
10. Actualiza la matrícula a `completada` si aún no lo estaba.
11. Envía notificación de formación y registra evento xAPI.

```mermaid
sequenceDiagram
participant Operador as "Operador o proceso interno"
participant Emisor as "issueCertificateForMatricula"
participant Core as "certificados-core.mjs"
participant Strapi as "Strapi certificados"
participant Matricula as "Strapi matrículas"
participant Notificacion as "notificarEventoFormacion"
participant XAPI as "emitLearningEvent"
Operador->>Emisor : "Enviar matrícula"
Emisor->>Emisor : "Validar certificado existente y estado"
Emisor->>Core : "Evaluar elegibilidad y horas"
Core-->>Emisor : "Resultado de elegibilidad"
Emisor->>Core : "Generar código y hash"
Emisor->>Strapi : "Crear certificado"
Emisor->>Matricula : "Actualizar a completada si aplica"
Emisor->>Notificacion : "Notificar certificado.emitido"
Emisor->>XAPI : "Registrar awarded_credential"
Emisor-->>Operador : "Código, URLs y desglose"
```

**Fuentes del diagrama**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

**Fuentes de sección**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

## Operaciones expuestas al BFF y a operaciones internas

### Operaciones internas

Las operaciones internas usan `src/lib/certificado-emision.ts`. Esta función:

- Recibe una matrícula ya cargada.
- Decide si reutiliza un certificado existente.
- Aplica reglas pedagógicas y D-06.
- Crea el certificado mediante `strapiCreate('certificados', ...)`.
- Actualiza la matrícula mediante `strapiUpdate('matriculas', ...)`.
- Dispara notificaciones y telemetría sin bloquear la respuesta principal.

### Operaciones públicas del BFF

| Endpoint | Método | Propósito | Estado esperado |
|---|---|---|---|
| `/api/public/certificados/{codigo}/badge.json` | GET | Devuelve aserción Open Badges 3.0 | 200, 400, 404, 409, 410, 500 |
| `/api/certificados/{codigo}/pdf` | GET | Devuelve PDF incrustable | 200, 400, 404, 410, 500 |

El endpoint de insignia valida el código, busca el certificado por `codigo_verificacion`, rechaza certificados revocados con 410 y reconstruye la aserción en tiempo real para respetar revocaciones recientes de consentimiento.

El endpoint de PDF valida el código, busca el certificado, rechaza certificados revocados con 410 y genera bytes PDF con QR verificable.

```mermaid
flowchart TD
Solicitud["Solicitud pública con código"] --> Normalizar["Normalizar código mayúsculas y trim"]
Normalizar --> Buscar["Consultar Strapi por codigo_verificacion"]
Buscar --> Encontrado{"¿Existe certificado?"}
Encontrado --> |No| NotFound["404 Certificado no encontrado"]
Encontrado --> |Sí| Revocado{"¿Tiene revocado_at?"}
Revocado --> |Sí| RevocadoRespuesta["410 Certificado revocado"]
Revocado --> |No| Generar["Generar PDF o insignia"]
Generar --> Respuesta["200 con contenido"]
```

**Fuentes del diagrama**
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

**Fuentes de sección**
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

## Ejemplos de creación, consulta por código único y eliminación segura

### Creación

La creación no debe hacerse directamente con un payload arbitrario. El camino seguro es llamar a `issueCertificateForMatricula` con una matrícula válida. Internamente, esa función:

- Valida estados prohibidos.
- Calcula horas.
- Aplica reglas D-06.
- Genera código único.
- Calcula hash de integridad.
- Guarda el registro en Strapi.

Un ejemplo conceptual sería:

```text
POST /api/certificados
{
  "codigo_verificacion": "HUB-CERT-XXXXXX",
  "matricula": "<documentId_de_matricula>",
  "nombre_titular_snapshot": "Nombre congelado",
  "titulo_programa_snapshot": "Programa formativo",
  "marca_snapshot": "Marca institucional",
  "horas_certificadas": 14,
  "emitido_at": "2026-01-01T00:00:00.000Z",
  "hash_integridad": "<sha256_deterministico>"
}
```

Sin embargo, el valor recomendado es delegar en `issueCertificateForMatricula`, que construye ese objeto de forma consistente.

### Consulta por código único

La consulta canónica no es una búsqueda genérica, sino una búsqueda por `codigo_verificacion`. El endpoint público hace exactamente eso:

```text
GET /api/public/certificados/HUB-CERT-XXXXXX/badge.json
```

Otra variante interna es consultar Strapi con filtro:

```text
GET /api/certificados?filters[codigo_verificacion][$eq]=HUB-CERT-XXXXXX&pagination[pageSize]=1
```

### Eliminación segura

El content-type no implementa un lifecycle de eliminación personalizado. Por tanto, eliminar un certificado debe hacerse con precaución:

- Eliminar el registro borra el código único y el hash de integridad.
- No elimina automáticamente la relación inversa en `matricula.certificado`; esa relación queda huérfana.
- Si el certificado fue revocado, la eliminación adicional no cambia el hecho histórico de revocación, pero sí quita el registro verificable.
- La operación segura recomendada es marcar `revocado_at` en lugar de eliminar físicamente, siempre que exista un proceso administrativo que actualice ese campo.

```mermaid
flowchart TD
Inicio["Solicitar eliminación"] --> Verificar{"¿El certificado existe?"}
Verificar --> |No| Error["Error 404"]
Verificar --> |Sí| RevisarRelacion{"¿Hay matrícula vinculada?"}
RevisarRelacion --> |Sí| Advertir["Advertir que la relación puede quedar huérfana"]
RevisarRelacion --> |No| Confirmar["Confirmar eliminación"]
Advertir --> Confirmar
Confirmar --> Eliminar["Eliminar registro certificado"]
Eliminar --> Fin["Registro eliminado"]
```

**Fuentes del diagrama**
- [schema.json:19-24](file://strapi/src/api/certificado/content-types/certificado/schema.json#L19-L24)
- [schema.json (matrícula):94-99](file://strapi/src/api/matricula/content-types/matricula/schema.json#L94-L99)

**Fuentes de sección**
- [certificado-emision.ts:146-151](file://src/lib/certificado-emision.ts#L146-L151)
- [schema.json:14-18](file://strapi/src/api/certificado/content-types/certificado/schema.json#L14-L18)

## Validaciones, auditoría básica y errores esperados

### Validaciones aplicadas

| Validación | Origen | Comportamiento |
|---|---|---|
| Código único | Schema Strapi | `codigo_verificacion` es requerido y único. |
| Integridad | `computeIntegrityHash` | SHA-256 sobre código, correo, título y fecha. |
| Duración verificable | `computeConciliatedProgramHours` | Valida minutos digitales, práctica y desfase menor a 30 minutos. |
| Elegibilidad | `evaluateCertificateEligibility` | Progreso, asistencia, práctica aprobada y rúbrica. |
| Modalidad certificable | `issueCertificateForMatricula` | Rechaza `guia_kit` o `certificable === false`. |
| Revocación | Endpoints públicos | `revocado_at` produce 410. |

### Auditoría básica

El sistema registra varios rastros:

- `emitido_at` en el certificado.
- `completada_at` en la matrícula.
- `revocado_at` como marca de revocación.
- Evento `certificado.emitido` enviado por `notificarEventoFormacion`.
- Evento xAPI `awarded_credential` enviado por `emitLearningEvent`.
- Pruebas unitarias que verifican formato de código, hash determinístico y encabezado `%PDF-`.

### Errores esperados

| Escenario | Código o resultado esperado |
|---|---|
| Código vacío en endpoint público | 400 con mensaje indicando que el código es requerido. |
| Certificado no encontrado | 404. |
| Certificado revocado | 410 con motivo `certificate_revoked`. |
| Matrícula en estado `revocada`, `expirada` o `pendiente_pago` | 409 desde `issueCertificateForMatricula`. |
| Programa no certificable o modalidad `guia_kit` | 422 con razón D-06. |
| Umbral de rúbrica insuficiente para Open Badges 3.0 | 409 desde el endpoint de insignia. |
| Error consultando Strapi o generando insignia | 500 con mensaje genérico. |

**Fuentes de sección**
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificates.test.mjs:11-84](file://tests/certificates.test.mjs#L11-L84)

## Análisis de dependencias

El content-type `certificado` depende de:

- **Schema Strapi**: define estructura, unicidad y tipos.
- **Controlador y rutas Strapi**: exponen endpoints CRUD básicos.
- **Servicio Strapi**: disponible para lógica interna si se extiende.
- **Certificados core**: genera códigos, hashes, horas y PDF.
- **Emisión**: orquesta matrícula, reglas, Strapi, notificaciones y xAPI.
- **Endpoints BFF**: consumen Strapi y generan respuestas públicas.

```mermaid
graph LR
Schema["Schema certificado"] --> Strapi["Strapi certificados"]
Controlador["Controlador certificado"] --> Strapi
Rutas["Rutas certificado"] --> Controlador
Servicio["Servicio certificado"] --> Strapi
Emision["certificado-emision.ts"] --> Strapi
Emision --> Core["certificados-core.mjs"]
Badge["badge.json.ts"] --> Strapi
Badge --> Core
Pdf["pdf.ts"] --> Strapi
Pdf --> Core
```

**Fuentes del diagrama**
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)
- [certificado.ts (controlador):1-4](file://strapi/src/api/certificado/controllers/certificado.ts#L1-L4)
- [certificado.ts (rutas):1-4](file://strapi/src/api/certificado/routes/certificado.ts#L1-L4)
- [certificado.ts (servicio):1-4](file://strapi/src/api/certificado/services/certificado.ts#L1-L4)
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

**Fuentes de sección**
- [certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)
- [certificados-core.mjs:1-370](file://src/lib/certificados-core.mjs#L1-L370)

## Consideraciones de rendimiento

- La consulta pública usa `pagination[pageSize]=1`, lo que evita cargar listas innecesarias.
- El PDF se genera en memoria con `pdf-lib` y se devuelve como bytes binarios.
- La insignia se reconstruye en tiempo real para respetar cambios recientes de consentimiento.
- El hash de integridad es determinístico y rápido, pero depende de valores estables como `emitido_at`.
- Las notificaciones y eventos xAPI se ejecutan con `.catch(() => {})`, evitando que fallos secundarios impidan la emisión.

Recomendaciones generales:

- Mantener `codigo_verificacion` como índice único.
- Evitar consultas sin filtro por `codigo_verificacion`.
- No exponer `hash_integridad` como dato editable por operadores externos.
- Usar `revocado_at` para revocaciones administrativas en lugar de eliminar registros críticos.

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| 404 al verificar código | No existe certificado con ese `codigo_verificacion`. | Verificar mayúsculas, trim y origen del código. |
| 410 certificate_revoked | El certificado tiene `revocado_at`. | Consultar administración y revisar política de revocación. |
| 409 matrícula en estado prohibido | Matrícula `revocada`, `expirada` o `pendiente_pago`. | Corregir estado de matrícula antes de emitir. |
| 422 modalidad no certificable | Programa marcado como no certificable o modalidad `guia_kit`. | Revisar reglas del programa y recurso de conocimiento. |
| 422 reglas faltantes | Progreso, asistencia o práctica no cumplidos. | Completar requisitos pedagógicos antes de emitir. |
| 409 umbral rúbrica insuficiente | Nivel inferior a Tier 6 >= 3. | Mejorar evaluación práctica o ajustar reglas. |
| 500 error consultando insignia | Fallo en Strapi o construcción de aserción. | Revisar logs, conexión a Strapi y datos de matrícula. |
| Relación huérfana tras eliminación | Se eliminó certificado sin limpiar `matricula.certificado`. | Revisar matrícula y corregir manualmente si es necesario. |

**Fuentes de sección**
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [schema.json (matrícula):94-99](file://strapi/src/api/matricula/content-types/matricula/schema.json#L94-L99)

## Conclusión

El content-type `certificado` es un registro final, no un borrador editable. Su valor reside en la combinación de código único, hash de integridad, instantes de emisión y revocación, y en su capacidad de alimentar PDFs verificables y aserciones Open Badges 3.0.

La separación entre Strapi y el BFF es clara: Strapi guarda el modelo y expone CRUD básico, mientras que `src/lib/certificado-emision.ts` y `src/lib/certificados-core.mjs` aplican reglas pedagógicas, integridad y generación de activos. Las operaciones seguras deben pasar por la emisión desde matrícula, usar `codigo_verificacion` como identificador canónico y preferir revocación sobre eliminación física cuando sea posible.