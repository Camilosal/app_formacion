# Contribución comunitaria

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json)
- [contribucion-comunidad.ts](file://strapi/src/api/contribucion-comunidad/controllers/contribucion-comunidad.ts)
- [contribucion-comunidad.ts](file://strapi/src/api/contribucion-comunidad/services/contribucion-comunidad.ts)
- [contribucion-comunidad.ts](file://strapi/src/api/contribucion-comunidad/routes/contribucion-comunidad.ts)
- [index.ts](file://src/pages/api/comunidad/index.ts)
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [kh-comunidad-core.d.mts](file://src/lib/kh-comunidad-core.d.mts)
- [comunidad.astro](file://src/pages/operacion/comunidad.astro)
- [comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [schema.json](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json)
- [schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

El content-type `contribucion-comunidad` modela aportes, preguntas y reportes de campo que son moderados y consentidos, y que pueden vincularse a recursos de conocimiento, hitos o proyectos de usuario. El sistema separa dos planos:

- Un **BFF Astro 7** expone el endpoint público `/api/comunidad` para lectura y participación, y un endpoint protegido `/api/operacion/comunidad` para revisión editorial.
- Un **Strapi 5 sobre PostgreSQL** almacena las contribuciones y sus relaciones con recursos, marcas y registros editoriales.

La publicación pública no es automática. Una contribución entra como `pendiente`, se proyecta al panel de operación cuando hay consentimiento vigente y alcance de marca, y solo se vuelve visible públicamente cuando alcanza `publicada` o `resuelta` y cumple las reglas de consentimiento.

Este documento describe los campos, el flujo desde la publicación hasta la aprobación o rechazo, las reglas de visibilidad, los roles editoriales, las relaciones opcionales, los errores esperados y cómo auditar cambios mediante el registro editorial.

## Estructura del proyecto

El contenido relevante vive en tres capas:

| Capa | Responsable | Archivos clave |
|---|---|---|
| Modelo Strapi | Content-type, rutas, controlador y servicio genéricos | `strapi/src/api/contribucion-comunidad/**` |
| BFF público | Endpoint `/api/comunidad` y lógica de validación, consentimiento y proyección pública | `src/pages/api/comunidad/index.ts`, `src/lib/kh-comunidad-core.mjs` |
| Panel de operación | Página y endpoint `/api/operacion/comunidad` con auditoría editorial | `src/pages/operacion/comunidad.astro`, `src/pages/api/operacion/comunidad.ts` |

```mermaid
graph TB
Frontend["Frontend portal"] --> APIComunidad["Endpoint público<br/>/api/comunidad"]
Operador["Operador autorizado"] --> APIOperacion["Endpoint protegido<br/>/api/operacion/comunidad"]
APIComunidad --> CoreComunidad["Lógica comunitaria<br/>kh-comunidad-core.mjs"]
APIComunidad --> StrapiPublico["Strapi colección<br/>contribuciones-comunidad"]
APIOperacion --> StrapiPublico
APIOperacion --> Auditoria["Registro editorial<br/>registros_editoriales"]
StrapiPublico --> Recurso["Recurso de conocimiento"]
Recurso --> Marca["Marca de origen"]
```

**Fuentes del diagrama**
- [index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)
- [schema.json:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

**Fuentes de sección**
- [index.ts:1-222](file://src/pages/api/comunidad/index.ts#L1-L222)
- [comunidad.astro:1-114](file://src/pages/operacion/comunidad.astro#L1-L114)
- [comunidad.ts:1-119](file://src/pages/api/operacion/comunidad.ts#L1-L119)

## Componentes principales

### Content-type `contribucion-comunidad`

El content-type define una colección sin borradores ni publicación automática. Los campos más relevantes son:

| Campo | Tipo | Obligatorio | Valor por defecto | Propósito |
|---|---|---:|---|---|
| `codigo` | string | Sí | Ninguno | Identificador único canónico de la contribución. |
| `recurso` | relación manyToOne | No | Ninguno | Vincula la contribución a un recurso de conocimiento. |
| `hito` | relación manyToOne | No | Ninguno | Vincula la contribución a un hito de proyecto. |
| `proyecto` | relación manyToOne | No | Ninguno | Vincula la contribución a un proyecto de usuario. |
| `parent_contribucion` | relación manyToOne | No | Ninguno | Permite respuestas o subcontribuciones. |
| `actor_subject_key` | string | Sí | Ninguno | Identidad técnica del autor dentro del sistema. |
| `autor_alias_publico` | string | No | Ninguno | Alias visible en la vista pública. |
| `rol_participante` | enumeración | No | `aprendiz` | Rol editorial o participativo: aprendiz, peer_mentor, mediador, aliado. |
| `tipo` | enumeración | No | `aporte` | Pregunta, aporte, reporte_campo o respuesta. |
| `contenido_md` | text | Sí | Ninguno | Cuerpo Markdown de la contribución. |
| `estado_moderacion` | enumeración | No | `pendiente` | Pendiente, publicada, oculta o resuelta. |
| `consentimiento_publicacion_at` | datetime | No | Ninguno | Marca temporal del consentimiento explícito. |
| `consentimiento_revocado_at` | datetime | No | Ninguno | Marca temporal de revocación; oculta la contribución. |
| `moderado_por` | string | No | Ninguno | Usuario operador que aplicó la última acción editorial. |
| `moderado_at` | datetime | No | Ninguno | Fecha de la última acción editorial. |
| `reconocimientos_white_hat` | integer | No | `0` | Contador de reconocimientos constructivos. |
| `reconocedores_subject_keys_json` | json | No | Array vacío | Lista idempotente de reconocedores. |
| `metadata_json` | json | No | Objeto vacío | Metadatos extensibles, por ejemplo convocatoria de colaboradores. |

**Fuentes de sección**
- [schema.json:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)

### Núcleo comunitario `kh-comunidad-core.mjs`

Este módulo centraliza reglas de dominio:

- Tipos permitidos: `pregunta`, `aporte`, `reporte_campo`, `respuesta`.
- Estados de moderación: `pendiente`, `publicada`, `oculta`, `resuelta`.
- Roles participantes: `aprendiz`, `peer_mentor`, `mediador`, `aliado`.
- Sanitización del alias público.
- Regla estricta de publicación pública basada en estado y consentimiento.
- Proyección segura hacia el frontend público.
- Validación de entrada con longitud mínima y máxima de contenido.
- Reconocimiento White Hat anti-autovoto e idempotente.
- Resumen de escalera de participación 90-9-1 sin exponer identidad privada.

**Fuentes de sección**
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [kh-comunidad-core.d.mts:1-32](file://src/lib/kh-comunidad-core.d.mts#L1-L32)

### Endpoint público `/api/comunidad`

El endpoint público tiene dos responsabilidades claras:

- **GET**: devuelve contribuciones publicadas o resueltas, filtradas por recurso y tipo, aplicando `isContributionPublic` y proyectando solo campos públicos.
- **POST**: soporta acciones `create`, `revoke_consent` y `recognize`.

La creación requiere sesión de portal, identidad verificable, recurso publicado, consentimiento explícito y genera un código `COM-YYYY-HEX`. La contribución se guarda como `pendiente` y emite un evento XAPI asociado al recurso y, opcionalmente, al proyecto.

**Fuentes de sección**
- [index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [index.ts:165-221](file://src/pages/api/comunidad/index.ts#L165-L221)

### Panel de operación y endpoint `/api/operacion/comunidad`

La página de operación carga todas las contribuciones, filtra por marca según el operador y muestra botones para publicar, marcar resuelta, ocultar o destacar como peer mentor. El endpoint protegido valida el operador, el código, el estado y el rol, aplica el cambio y registra una auditoría editorial con acción `moderacion_comunidad`.

**Fuentes de sección**
- [comunidad.astro:1-114](file://src/pages/operacion/comunidad.astro#L1-L114)
- [comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Usuario as "Estudiante autenticado"
participant BFF as "/api/comunidad"
participant Core as "kh-comunidad-core.mjs"
participant Strapi as "Strapi contribuciones-comunidad"
participant XAPI as "Evento XAPI"
Usuario->>BFF : POST create con recursoSlug, tipo, contenido_md y consentimiento
BFF->>Core : validateContributionInput()
Core-->>BFF : resultado válido o error 400
BFF->>Strapi : buscar recurso publicado por slug
Strapi-->>BFF : recurso o error 404
BFF->>Strapi : crear contribución pendiente
Strapi-->>BFF : contribución creada
BFF->>XAPI : emitir evento submitted_artifact o logged_error
BFF-->>Usuario : 201 con mensaje de moderación curada
```

**Fuentes del diagrama**
- [index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)

```mermaid
sequenceDiagram
participant Operador as "Operador autorizado"
participant Panel as "Panel operacion/comunidad.astro"
participant APIOp as "/api/operacion/comunidad"
participant Strapi as "Strapi contribuciones-comunidad"
participant Audit as "Registro editorial"
Operador->>Panel : cargar cola comunitaria
Panel->>APIOp : GET con filtro opcional por estado
APIOp->>Strapi : listar contribuciones con recurso y marca
Strapi-->>APIOp : lista escopada por marca
APIOp-->>Panel : items con consentimiento vigente
Operador->>Panel : hacer clic en Publicar, Marcar resuelta u Ocultar
Panel->>APIOp : POST con codigo y estado_moderacion
APIOp->>Strapi : actualizar estado y metadatos editoriales
APIOp->>Audit : registrar moderacion_comunidad
APIOp-->>Panel : item actualizado
```

**Fuentes del diagrama**
- [comunidad.astro:85-112](file://src/pages/operacion/comunidad.astro#L85-L112)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

## Análisis detallado por componente

### Modelo de datos y relaciones

```mermaid
erDiagram
CONTRIBUCION_COMUNIDAD {
string codigo PK
string actor_subject_key
string autor_alias_publico
enum rol_participante
enum tipo
text contenido_md
enum estado_moderacion
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string moderado_por
datetime moderado_at
int reconocimientos_white_hat
json reconocedores_subject_keys_json
json metadata_json
}
RECURSO_CONOCIMIENTO {
string documentId PK
string titulo
string slug
enum estado_editorial
enum estado_produccion
json procedencia_json
}
MARCA_ORIGEN {
string documentId PK
string nombre
string slug
enum estado_curaduria
enum nivel_confianza
}
REGISTRO_EDITORIAL {
string event_key PK
string recurso_slug
string accion
string actor_username
string actor_role
string editorial_role
text observaciones
json metadata_json
datetime ocurrido_at
}
CONTRIBUCION_COMUNIDAD ||--o{ CONTRIBUCION_COMUNIDAD : "parent_contribucion"
CONTRIBUCION_COMUNIDAD }o--|| RECURSO_CONOCIMIENTO : "recurso"
RECURSO_CONOCIMIENTO }o--|| MARCA_ORIGEN : "marca"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "registros_editoriales"
```

**Fuentes del diagrama**
- [schema.json:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [schema.json:106-220](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L106-L220)
- [schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [schema.json:1-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L1-L103)

#### Campos de autoría

- `actor_subject_key` es el identificador técnico obligatorio.
- `autor_alias_publico` es el alias visible y se sanitiza para eliminar direcciones electrónicas y truncarse a sesenta caracteres.
- `rol_participante` puede evolucionar desde `aprendiz` hasta `peer_mentor`, `mediador` o `aliado` mediante el panel de operación.

#### Título y contenido

- El título visible proviene del recurso vinculado, no del content-type de contribución.
- `contenido_md` debe tener entre diez y tres mil caracteres.

#### Tipo de contribución

Los tipos válidos son `pregunta`, `aporte`, `reporte_campo` y `respuesta`. El valor por defecto es `aporte`.

#### Estado editorial y revisión

El estado de moderación puede ser `pendiente`, `publicada`, `oculta` o `resuelta`. Solo `publicada` y `resuelta` pueden aparecer en la vista pública, siempre que el consentimiento esté vigente.

#### Atribución y reconocimiento

- `reconocimientos_white_hat` cuenta reconocimientos únicos.
- `reconocedores_subject_keys_json` evita votos duplicados por sujeto.
- El autor no puede reconocer su propia contribución.

#### Metadatos

`metadata_json` permite almacenar información extensible, como `convocatoriaColaboradores`, sin alterar el esquema rígido.

**Fuentes de sección**
- [schema.json:1-91](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L1-L91)
- [kh-comunidad-core.mjs:19-142](file://src/lib/kh-comunidad-core.mjs#L19-L142)

### Flujo de publicación y aprobación

```mermaid
flowchart TD
Inicio["Entrada por /api/comunidad"] --> ValidarSesion["Verificar sesión de portal y subject_key"]
ValidarSesion --> ValidarPayload["validateContributionInput"]
ValidarPayload --> Consentimiento{"Consentimiento explícito?"}
Consentimiento --> |No| ErrorConsentimiento["400 consent_required"]
Consentimiento --> |Si| BuscarRecurso["Buscar recurso publicado por slug"]
BuscarRecurso --> RecursoEncontrado{"Recurso encontrado?"}
RecursoEncontrado --> |No| ErrorRecurso["404 recurso no encontrado o no publicado"]
RecursoEncontrado --> |Si| CrearContribucion["Crear contribución con estado pendiente"]
CrearContribucion --> EmitirEvento["Emitir evento XAPI"]
EmitirEvento --> RespuestaCreacion["201 enviado a moderación curada"]
RespuestaCreacion --> PanelOperacion["Panel de operación filtra por marca"]
PanelOperacion --> AccionEditorial{"Acción editorial válida?"}
AccionEditorial --> |Publicada o Resuelta| VerificarConsentimiento{"Consentimiento vigente?"}
VerificarConsentimiento --> |No| RechazoConsentimiento["409 consentimiento revocado o faltante"]
VerificarConsentimiento --> |Si| ActualizarEstado["Actualizar estado y metadatos editoriales"]
AccionEditorial --> |Ocultar| ActualizarOcultar["Marcar oculta"]
ActualizarEstado --> RegistrarAuditoria["Registrar moderacion_comunidad"]
ActualizarOcultar --> RegistrarAuditoria
RegistrarAuditoria --> Fin["Contribución auditada y disponible según estado"]
```

**Fuentes del diagrama**
- [index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

### Reglas de visibilidad pública y privada

Una contribución es pública únicamente si:

1. Su `estado_moderacion` es `publicada` o `resuelta`.
2. Tiene `consentimiento_publicacion_at` parseable.
3. No tiene `consentimiento_revocado_at` posterior o igual a la fecha de publicación.

El endpoint público aplica estos filtros antes de proyectar los datos. El endpoint de operación también verifica el consentimiento antes de permitir `publicada` o `resuelta`.

**Fuentes de sección**
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [comunidad.ts:81-90](file://src/pages/api/operacion/comunidad.ts#L81-L90)

### Roles editoriales y alcance de marca

Los roles editoriales provienen de `kh-governance-core.mjs`. Para la moderación comunitaria, el panel de operación filtra las contribuciones usando `operatorMatchesResourceBrand`, lo que limita la visibilidad a la marca del recurso salvo que el operador sea superadmin.

Los roles editoriales incluyen superadmin, director_marca, autor_productor, coautor, revisor_tecnico, revisor_editorial, curador_catalogo, facilitador_mediador y auditor_lectura. La moderación comunitaria usa principalmente facilitador_mediador y otros operadores con alcance de marca.

**Fuentes de sección**
- [kh-governance-core.mjs:19-41](file://src/lib/kh-governance-core.mjs#L19-L41)
- [kh-governance-core.mjs:253-260](file://src/lib/kh-governance-core.mjs#L253-L260)
- [comunidad.astro:13-24](file://src/pages/operacion/comunidad.astro#L13-L24)
- [comunidad.ts:33-38](file://src/pages/api/operacion/comunidad.ts#L33-L38)

### Relación con recursos, marcas de origen y registros editoriales

- `recurso` vincula la contribución a un recurso de conocimiento.
- `recurso.marca` determina el alcance de marca del operador.
- `registros_editoriales` se crea mediante `recordGovernanceAudit` con acción `moderacion_comunidad`.
- `proyecto` y `hito` son relaciones opcionales que permiten contextualizar la contribución en un proyecto de usuario o hito.
- `parent_contribucion` permite respuestas o hilos.

**Fuentes de sección**
- [schema.json:19-39](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L19-L39)
- [schema.json:211-220](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L211-L220)
- [schema.json:35-56](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L35-L56)
- [comunidad.ts:101-109](file://src/pages/api/operacion/comunidad.ts#L101-L109)

### Ejemplos de payload JSON

#### Creación pública

```json
{
  "action": "create",
  "recursoSlug": "compostaje-vivo",
  "tipo": "aporte",
  "contenido_md": "Medimos pH inicial en 5.2 y tras 14 días subió a 6.4 en sustrato de prueba.",
  "consentimiento_publico": true,
  "autor_alias_publico": "Elena R.",
  "parentCodigo": null,
  "proyectoCodigo": null,
  "convocatoriaColaboradores": false
}
```

#### Revocación de consentimiento

```json
{
  "action": "revoke_consent",
  "codigo": "COM-2026-A1B2C3D4"
}
```

#### Reconocimiento White Hat

```json
{
  "action": "recognize",
  "codigo": "COM-2026-A1B2C3D4"
}
```

#### Moderación editorial

```json
{
  "codigo": "COM-2026-A1B2C3D4",
  "estado_moderacion": "publicada"
}
```

**Fuentes de sección**
- [index.ts:77-163](file://src/pages/api/comunidad/index.ts#L77-L163)
- [index.ts:165-215](file://src/pages/api/comunidad/index.ts#L165-L215)
- [comunidad.ts:57-99](file://src/pages/api/operacion/comunidad.ts#L57-L99)

### Errores esperados

| Situación | Código HTTP | Mensaje o código interno |
|---|---:|---|
| Sesión de portal ausente | 401 | Inicia sesión para participar en la comunidad. |
| Identidad de estudiante no verificable | 403 | No se pudo verificar tu identidad de estudiante. |
| JSON inválido | 400 | JSON inválido. |
| Falta `recursoSlug` | 400 | recursoSlug es requerido para contextualizar la contribución. |
| Tipo inválido | 400 | tipo de contribución inválido. |
| Contenido fuera de rango | 400 | El aporte debe tener entre 10 y 3000 caracteres. |
| Consentimiento faltante | 400 | consent_required. |
| Recurso no encontrado o no publicado | 404 | Recurso no encontrado o no publicado. |
| Contribución no encontrada | 404 | Contribución no encontrada. |
| Auto-reconocimiento | 409 | self_recognition_forbidden. |
| Publicar sin consentimiento vigente | 409 | consent_revoked_or_missing. |
| Acción no soportada | 400 | Acción no soportada. |
| Error interno | 500 | Error procesando contribución comunitaria. |

**Fuentes de sección**
- [index.ts:57-221](file://src/pages/api/comunidad/index.ts#L57-L221)
- [kh-comunidad-core.mjs:71-142](file://src/lib/kh-comunidad-core.mjs#L71-L142)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

### Problemas comunes

| Problema | Causa probable | Solución recomendada |
|---|---|---|
| Atribución incorrecta | `autor_alias_publico` contiene correo o texto demasiado corto | Dejar que `sanitizePublicAlias` aplique el fallback Particpante Hub o enviar un alias limpio de dos a sesenta caracteres. |
| Estado inválido | Se envía un estado no incluido en `MODERATION_STATES` | Usar `pendiente`, `publicada`, `oculta` o `resuelta`. |
| Contribución duplicada | Mismo `codigo` reenviado | El campo `codigo` es único en Strapi; el BFF genera un código nuevo por creación. |
| Voto duplicado | Reenvío del mismo `recognize` | `applyWhiteHatAppreciation` responde `idempotent: true` sin duplicar reconocedores. |
| Auto-voto | El autor reconoce su propia contribución | Bloqueado con `self_recognition_forbidden`. |
| Publicación bloqueada | `consentimiento_revocado_at` presente o `consentimiento_publicacion_at` faltante | Mantener consentimiento vigente antes de publicar o resolver. |
| Visibilidad nula | Estado distinto de `publicada` o `resuelta`, o consentimiento revocado | Esperar aprobación editorial o restaurar consentimiento vigente. |
| Alcance de marca incorrecto | Operador sin rol superadmin y recurso de otra marca | Limitar la operación a la marca del recurso o asignar superadmin. |

**Fuentes de sección**
- [kh-comunidad-core.mjs:23-26](file://src/lib/kh-comunidad-core.mjs#L23-L26)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)
- [comunidad.ts:62-90](file://src/pages/api/operacion/comunidad.ts#L62-L90)

### Consumo desde el frontend

El frontend debe:

1. Enviar `POST /api/comunidad` con `action: "create"` y consentimiento explícito.
2. Mostrar el mensaje de moderación curada mientras `estado_moderacion` sea `pendiente`.
3. Leer `GET /api/comunidad` para mostrar solo contribuciones públicas.
4. Filtrar por `recursoSlug` y `tipo` cuando corresponda.
5. Usar `reconocimientos_white_hat` y `reconocedores_subject_keys_json` solo como datos de presentación, sin exponer `actor_subject_key`.
6. Permitir revocar consentimiento mediante `action: "revoke_consent"`.
7. Permitir reconocer mediante `action: "recognize"` solo si la contribución es pública y el actor no es el autor.

**Fuentes de sección**
- [index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [index.ts:57-221](file://src/pages/api/comunidad/index.ts#L57-L221)
- [kh-comunidad-core.mjs:43-69](file://src/lib/kh-comunidad-core.mjs#L43-L69)

### Auditoría mediante registro editorial

Cada acción editorial válida en `/api/operacion/comunidad` escribe un registro con:

- Acción `moderacion_comunidad`.
- Operador, rol y rol editorial.
- Estado anterior y nuevo.
- Rol participante nuevo.
- Observaciones legibles.
- Metadatos con `codigo`, `estadoAnterior`, `estadoNuevo` y `rolNuevo`.

Esto permite auditar quién aprobó, resolvió u ocultó una contribución y bajo qué contexto de marca.

**Fuentes de sección**
- [comunidad.ts:92-109](file://src/pages/api/operacion/comunidad.ts#L92-L109)
- [schema.json:35-103](file://strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L35-L103)

## Análisis de dependencias

```mermaid
graph LR
APIComunidad["/api/comunidad"] --> Core["kh-comunidad-core.mjs"]
APIComunidad --> Strapi["Strapi contribuciones-comunidad"]
APIComunidad --> ACL["evidencias-acl.mjs"]
APIComunidad --> XAPI["kh-xapi"]
APIOperacion["/api/operacion/comunidad"] --> Core
APIOperacion --> Gobernanza["kh-governance-core.mjs"]
APIOperacion --> Auditoria["kh-governance-audit"]
APIOperacion --> Strapi
Panel["operacion/comunidad.astro"] --> APIOperacion
Panel --> Core
```

**Fuentes del diagrama**
- [index.ts:1-14](file://src/pages/api/comunidad/index.ts#L1-L14)
- [comunidad.ts:1-11](file://src/pages/api/operacion/comunidad.ts#L1-L11)
- [comunidad.astro:1-7](file://src/pages/operacion/comunidad.astro#L1-L7)

Las dependencias críticas son:

- `kh-comunidad-core.mjs` para validación, proyección pública y reconocimiento.
- `kh-governance-core.mjs` para normalización de roles y alcance de marca.
- `kh-governance-audit` para trazabilidad editorial.
- `strapiFetch`, `strapiCreate` y `strapiUpdate` para comunicación con Strapi.
- `kh-xapi` para emisión de eventos de aprendizaje.

**Fuentes de sección**
- [index.ts:1-14](file://src/pages/api/comunidad/index.ts#L1-L14)
- [comunidad.ts:1-11](file://src/pages/api/operacion/comunidad.ts#L1-L11)

## Consideraciones de rendimiento

- El endpoint público limita la paginación a cien elementos y ordena por fecha descendente.
- El panel de operación limita la paginación a ciento cincuenta elementos.
- La proyección pública elimina campos privados antes de devolver datos.
- El reconocimiento White Hat es idempotente y evita escrituras redundantes cuando ya existe el reconocedor.
- El filtro por marca se aplica en memoria después de obtener los datos de Strapi; para volúmenes muy grandes podría convenir agregar índices o filtros adicionales en Strapi.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

| Síntoma | Verificación rápida | Acción correctiva |
|---|---|---|
| La contribución nunca aparece en `/api/comunidad` | Revisar `estado_moderacion` y `consentimiento_publicacion_at` | Aprobar como `publicada` o `resuelta` y mantener consentimiento vigente. |
| El frontend recibe `consent_required` | Revisar `consentimiento_publico` en el payload | Exigir casilla explícita antes de enviar. |
| El operador no ve la contribución | Revisar `recurso.marca` y el rol del operador | Confirmar que el operador coincide con la marca o usar superadmin. |
| El reconocimiento no aumenta el contador | Revisar `reconocedores_subject_keys_json` | Confirmar que el actor no es el autor y que no votó previamente. |
| La revocación no oculta la contribución | Revisar `consentimiento_revocado_at` | Confirmar que la actualización fue exitosa y que el frontend aplica la regla de publicación. |
| Hay duplicados de código | Revisar generación de `codigo` | No reutilizar códigos manuales; dejar que el BFF genere `COM-YYYY-HEX`. |

**Fuentes de sección**
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [kh-comunidad-core.mjs:71-142](file://src/lib/kh-comunidad-core.mjs#L71-L142)
- [index.ts:57-221](file://src/pages/api/comunidad/index.ts#L57-L221)
- [comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

## Conclusión

El content-type `contribucion-comunidad` implementa un flujo seguro y auditable: el estudiante envía una contribución con consentimiento explícito, el BFF valida y persiste como pendiente, el panel de operación filtra por marca y aplica estados editoriales, y la vista pública solo muestra contribuciones aprobadas con consentimiento vigente. Las reglas de atribución, reconocimiento White Hat, alcance de marca y registro editorial hacen que el modelo cumpla con privacidad, trazabilidad y calidad editorial.

## Apéndices

### Resumen de escalera de participación

`summarizeParticipationLadder` calcula métricas públicas sin exponer identidad privada:

- Total publicadas.
- Resueltas.
- Convocatorias abiertas.
- Participantes activos.
- Contribuyentes regulares.
- Mentores o mediadores.

**Fuentes de sección**
- [kh-comunidad-core.mjs:144-181](file://src/lib/kh-comunidad-core.mjs#L144-L181)
- [kh09-aliados-licencias-comunidad.test.mjs:208-277](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L208-L277)