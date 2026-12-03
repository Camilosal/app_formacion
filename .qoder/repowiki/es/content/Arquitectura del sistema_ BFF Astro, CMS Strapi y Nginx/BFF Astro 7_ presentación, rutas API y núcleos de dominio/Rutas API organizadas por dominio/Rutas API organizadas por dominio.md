# Rutas API organizadas por dominio

<cite>
**Archivos referenciados en este documento**
- [health.ts](file://src/pages/api/health.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [logout.ts](file://src/pages/api/auth/logout.ts)
- [checkout/iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [checkout/disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [aula/inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [aula/asistente.ts](file://src/pages/api/aula/asistente.ts)
- [aula/entregas.ts](file://src/pages/api/aula/entregas.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por dominio](#análisis-detallado-por-dominio)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe las rutas API del BFF Astro organizadas por dominio, siguiendo la convención canónica: los archivos dentro de `src/pages/api` representan endpoints REST servidos por el adaptador `@astrojs/node`, y el nombre del archivo define la ruta relativa. El servidor se compila con `output: 'server'` y el adaptador `node({ mode: 'standalone' })`, por lo que cada archivo exportado como `GET`, `POST`, `PUT`, `DELETE` o `PATCH` se convierte en un endpoint manejado por Astro bajo Node 26 o superior.

El sistema tiene dos entornos separados:

- **BFF Astro 7 en SSR**, detrás de nginx, que expone las rutas documentadas aquí.
- **Strapi 5 sobre PostgreSQL**, que actúa como capa de datos y no debe confundirse con el BFF.

Las integraciones externas firmadas usan HMAC sobre un mensaje canónico definido en `src/lib/hmac.mjs`. Los archivos privados de evidencias y recursos viven fuera de `strapi/public/uploads/` y solo se exponen mediante los controladores del BFF con ACL.

## Estructura del proyecto

La organización sigue un patrón basado en dominios dentro de `src/pages/api`:

| Plano lógico | Ubicación canónica | Responsabilidad principal |
|---|---|---|
| Salud | `src/pages/api/health.ts` | Verificación de Strapi y Redis |
| Público | `src/pages/api/public/*` | Recursos, programas y certificados públicos |
| Adquisición gratuita | `src/pages/api/recursos/adquirir-gratis.ts` y `src/pages/api/aula/inscribir-gratis.ts` | Acceso sin pago |
| Checkout | `src/pages/api/checkout/*` | Validación comercial, disponibilidad e inicio de pago |
| Aula | `src/pages/api/aula/*` | Asistente pedagógico, progreso, entregas y peer review |
| Autenticación de estudiante | `src/pages/api/auth/*` | Enlace mágico, redirección al portal y cierre de sesión |
| Descargas privadas | `src/pages/api/descargas/*` y `src/pages/api/assets/*` | Activos protegidos por matrícula |
| Evidencias | `src/pages/api/evidencias/*` y `src/pages/api/portafolio/evidencias/*` | Archivos protegidos por titularidad u operador autorizado |
| Certificados | `src/pages/api/certificados/[codigo]/pdf.ts` | Emisión y descarga de PDF |
| Biblioteca | `src/pages/api/mi-biblioteca/*` | Colecciones personales |
| Integraciones externas | `src/pages/api/integrations/*` | Webhooks firmados con HMAC |
| Internas | `src/pages/api/internal/*` | Invalidación de caché interna |
| Mi aprendizaje | `src/pages/api/mi-aprendizaje/*` | Eventos, licencias, proyectos y telemetría |
| Operación editorial | `src/pages/api/operacion/*` | Herramientas editoriales y administrativas |

```mermaid
graph TB
Cliente["Cliente web o cliente externo"] --> Nginx["Nginx"]
Nginx --> Astro["BFF Astro 7<br/>adaptador @astrojs/node"]
Astro --> Health["Ruta salud"]
Astro --> Publico["Rutas públicas"]
Astro --> Autenticacion["Autenticación de estudiante"]
Astro --> Aula["Aula"]
Astro --> Checkout["Checkout"]
Astro --> Descargas["Descargas privadas"]
Astro --> Evidencias["Evidencias"]
Astro --> Biblioteca["Mi biblioteca"]
Astro --> Aprendizaje["Mi aprendizaje"]
Astro --> Integraciones["Integraciones externas"]
Astro --> Interno["Internas"]
Astro --> Operacion["Operación editorial"]
Astro --> Strapi["Strapi 5<br/>PostgreSQL"]
Astro --> Redis["Redis"]
Astro --> Reservas["Servicio Reservas"]
```

**Fuentes del diagrama**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

## Componentes principales

### Adaptador y entorno de ejecución

Astro compila el servidor con modo `standalone` y requiere Node mayor o igual a 26. Cada archivo bajo `src/pages/api` se resuelve como una ruta relativa. No hay compilación TypeScript para los núcleos `kh-*` en `.mjs`; esos módulos se importan directamente como ESM.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

### Capa Strapi

`src/lib/strapi.ts` centraliza las llamadas a Strapi:

- `strapiHealth` verifica `/api/_health`.
- `strapiFetch` y `strapiFetchOne` realizan lecturas GET.
- `strapiCreate`, `strapiUpdate` y `strapiDelete` realizan escrituras.
- `strapiAction` permite acciones personalizadas como `concesiones-acceso/procesar-evento`.
- `strapiUploadFile` sube archivos binarios.

Todos los métodos aplican un token `Authorization: Bearer` cuando está disponible y lanzan errores descriptivos cuando la respuesta no es exitosa.

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Firma HMAC

`src/lib/hmac.mjs` implementa:

- Construcción de mensaje canónico.
- Firma y verificación de solicitudes entrantes.
- Control de skew temporal.
- Firma y verificación de payloads SSO.
- Sanitización de rutas de redirección.

Los webhooks externos deben enviar encabezados de timestamp y firma; el BFF rechaza solicitudes con credenciales faltantes, marcas de tiempo inválidas o firmas no coincidentes.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### ACL de descargas

`src/lib/downloads-acl.mjs` aplica una regla simple: si una descarga requiere matrícula, solo se permite cuando el estado es `activa` o `completada`.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### ACL de evidencias

`src/lib/evidencias-acl.mjs` resuelve un identificador seguro del estudiante y valida acceso según:

- Titularidad del estudiante.
- Sesión de portal válida.
- Permiso `canReviewEvidencias` del operador.
- Alcance por marca o programa.

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Manejador de concesiones de Reservas

`src/lib/reservas-grant-handler.ts` procesa eventos firmados, actualiza concesiones en Strapi, envía correo de bienvenida cuando corresponde y publica un evento de formación. Las fallas de correo no invalidan la concesión, pero las fallas de Strapi devuelven un error de servicio.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "BFF Astro"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi"
participant Reservas as "Reservas"
participant Email as "Correo"
Cliente->>Astro : "POST /api/integrations/reservas/access-grant"
Astro->>HMAC : "verifyCanonicalRequest"
HMAC-->>Astro : "ok o motivo de rechazo"
Astro->>Strapi : "concesiones-acceso/procesar-evento"
Strapi-->>Astro : "resultado de concesión"
Astro->>Email : "correo de bienvenida (opcional)"
Astro-->>Cliente : "estado de inscripción"
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Análisis detallado por dominio

### Dominio de salud

**Ruta:** `GET /api/health`

**Método esperado:** `GET`

**Parámetros:** ninguno.

**Cuerpo de solicitud:** ninguno.

**Respuesta exitosa:** objeto JSON con `ok`, `service`, `strapi`, `redis` y `timestamp`.

**Códigos habituales:**

- `200` cuando Strapi responde correctamente.
- `503` cuando Strapi no está disponible.
- Redis degrada silenciosamente; su indisponibilidad no invalida la salud general.

**Autenticación requerida:** ninguna.

**Dependencias:** `src/lib/redis.ts` y `src/lib/strapi.ts`.

**Ejemplo conceptual de respuesta:**

```json
{
  "ok": true,
  "service": "app_formacion",
  "strapi": true,
  "redis": true,
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

**Fuentes de sección**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

### Dominio público

Las rutas públicas sirven recursos, programas, certificados y guías contextuales sin autenticación explícita. Deben evitar exponer secretos y no deben asumir identidad de usuario salvo que el flujo lo requiera.

**Recomendación:** validar slugs, limitar tiempos de espera y devolver respuestas pequeñas para reducir carga en SSR.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Dominio de adquisición gratuita

**Ruta principal:** `POST /api/aula/inscribir-gratis.ts`

**Método esperado:** `POST`

**Cuerpo esperado:** campos necesarios para identificar recurso, programa, estudiante y origen.

**Respuesta exitosa:** resultado de `handleFreeAcquisition`, incluyendo código de matrícula o concesión cuando corresponda.

**Códigos habituales:**

- `200` cuando la inscripción se procesa.
- `400` cuando el cuerpo es inválido.
- `409` cuando ya existe una inscripción duplicada.
- `500` o `502` cuando falla Strapi o un servicio externo.

**Autenticación requerida:** depende del núcleo de adquisición gratuita; puede permitir acceso anónimo controlado o requerir sesión de estudiante.

**Dependencias:** `src/lib/free-acquisition-handler.ts`.

**Flujo conceptual:**

```mermaid
flowchart TD
Inicio["Solicitud POST"] --> LeerCuerpo["Leer y validar cuerpo"]
LeerCuerpo --> Validar{"Datos válidos?"}
Validar --> |No| Error400["Devolver error 400"]
Validar --> |Sí| Procesar["Invocar handleFreeAcquisition"]
Procesar --> Strapi["Actualizar matrícula o concesión en Strapi"]
Strapi --> Resultado{"Resultado exitoso?"}
Resultado --> |No| Error5xx["Devolver error 500 o 502"]
Resultado --> |Sí| Respuesta["Devolver código de inscripción"]
```

**Fuentes de sección**
- [aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

### Dominio de checkout

#### `POST /api/checkout/iniciar`

**Método esperado:** `POST`

**Parámetros esperados en el cuerpo:**

- `recursoSlug` o `programaSlug`.
- `nombre`.
- `email`.
- `telefono`.
- `cantidadPersonas`.
- `offerCode`.
- `edicionCodigo`.
- `disponibilidadId` para actividades presenciales.

**Validaciones clave:**

- Se requiere al menos `recursoSlug` o `programaSlug`.
- El nombre debe tener al menos dos caracteres.
- El correo debe ser válido.
- El teléfono debe tener al menos siete dígitos numéricos.
- La oferta debe estar habilitada y no ser preventa.
- El recurso debe estar listo para adquisición.
- Los recursos gratuitos deben usar `adquirir-gratis`.
- Las actividades presenciales requieren `disponibilidadId`.

**Respuesta exitosa:** incluye `codigo`, `estado`, `precioTotal`, `moneda`, `offerCode`, `versionInicial`, `licenciaTipo`, `checkoutUrl` y metadatos de cuenta de portal.

**Códigos habituales:**

- `200` cuando el inicio de reserva o pago es aceptado.
- `400` cuando los datos son inválidos o el recurso es gratuito.
- `404` cuando el recurso no se encuentra.
- `409` cuando la preventa está deshabilitada, el recurso no está listo o hay conflicto de identidad.
- `502` cuando falla Reservas Hub o la carga del recurso.

**Autenticación requerida:** la sesión de estudiante mejora la experiencia, pero el endpoint también acepta datos explícitos del cuerpo.

**Dependencias:** `src/lib/kh-resource-loader.ts`, `src/lib/portal-auth.ts`, `src/lib/reservas-sync.ts` y el servicio Reservas.

**Secuencia conceptual:**

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Checkout as "checkout/iniciar"
participant Catalogo as "kh-resource-loader"
participant Portal as "portal-auth"
participant Reservas as "Reservas"
Cliente->>Checkout : "POST iniciar"
Checkout->>Catalogo : "cargar paquete del recurso"
Catalogo-->>Checkout : "paquete y ofertas"
Checkout->>Portal : "validar o crear estudiante"
Portal-->>Checkout : "sesión o conflicto"
Checkout->>Reservas : "iniciar orden o reserva"
Reservas-->>Checkout : "URL de pago o código"
Checkout-->>Cliente : "resultado del checkout"
```

**Fuentes del diagrama**
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

**Fuentes de sección**
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

#### `GET /api/checkout/disponibilidad`

**Método esperado:** `GET`

**Query parameters:**

- `recurso`: slug obligatorio.
- `dias`: número entre 7 y 90; valor por defecto 45.

**Respuesta exitosa:** lista filtrada de slots con capacidad disponible.

**Códigos habituales:**

- `200` cuando la consulta es correcta.
- `400` cuando `recurso` falta o no coincide con el patrón permitido.
- `502` cuando falla el servicio Reservas.

**Autenticación requerida:** ninguna.

**Dependencias:** servicio Reservas.

**Fuentes de sección**
- [checkout/disponibilidad.ts:1-49](file://src/pages/api/checkout/disponibilidad.ts#L1-L49)

### Dominio de aula

#### `POST /api/aula/asistente`

**Método esperado:** `POST`

**Cuerpo esperado:**

- `query`: texto mínimo de cuatro caracteres.
- `mode`: `tutor_socratico` o `resistencia_calibrada`.
- `recursoSlug` y `leccionSlug` opcionales.

**Respuesta exitosa:** incluye `qdrantAvailable`, `filterApplied`, `assistant` y `telemetry`.

**Códigos habituales:**

- `200` cuando la consulta socrática se resuelve.
- `400` cuando el JSON es inválido o la consulta es demasiado corta.
- `401` cuando falta la sesión de estudiante.
- `403` cuando el modo no está permitido o no hay concesiones vigentes.
- `500` cuando falla el motor pedagógico o RAG.

**Autenticación requerida:** sesión de estudiante obligatoria.

**Dependencias:** `src/lib/kh-ha.ts`, `src/lib/kh-rag-core.mjs`, `src/lib/kh-rag-qdrant.ts`, `src/lib/kh-xapi.ts`, `src/lib/mi-biblioteca-loader.ts` y `src/lib/portal-auth.ts`.

**Fuentes de sección**
- [aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

#### `POST /api/aula/entregas`

**Método esperado:** `POST`

**Formato soportado:**

- `multipart/form-data` con campo `archivo` opcional.
- JSON con los mismos campos lógicos.

**Campos esperados:**

- `matriculaDocumentId`.
- `leccionDocumentId`.
- `evidenciaTexto`.
- `externalPracticeRef`.
- `reflexionMetacognitiva`.
- `errorObservadoEmt`.
- `archivo` (solo multipart).

**Validaciones clave:**

- Sesión de estudiante obligatoria.
- Matrícula activa o completada.
- Campos pedagógicos validados según reglas del programa.
- Entrega aprobada previamente bloquea reenvío.
- El archivo se escribe en almacenamiento privado y se registra en la entrega.

**Respuesta exitosa:** incluye `documentId`, `estado_revision`, `privacidad`, `archivoUrl`, `archivoNombre` y metadatos relacionados.

**Códigos habituales:**

- `200` cuando la entrega se crea o actualiza.
- `400` cuando el formato o los campos son inválidos.
- `401` cuando falta la sesión.
- `403` cuando la matrícula no pertenece al estudiante o no está activa.
- `409` cuando la entrega ya fue aprobada.
- `500` cuando falla Strapi o el almacenamiento privado.

**Autenticación requerida:** sesión de estudiante.

**Dependencias:** `src/lib/entregas-core.mjs`, `src/lib/evidencias-acl.mjs`, `src/lib/kh-competencias-rubrica.mjs`, `src/lib/kh-xapi.ts`, `src/lib/notificar.ts`, `src/lib/private-storage.mjs` y `src/lib/strapi.ts`.

**Flujo conceptual:**

```mermaid
flowchart TD
Entrada["POST entregas"] --> Sesion{"¿Sesión válida?"}
Sesion --> |No| NoAutorizado["401"]
Sesion --> |Sí| Formatear["Formatear formulario o JSON"]
Formatear --> Validar{"Campos válidos?"}
Validar --> |No| Error400["400"]
Validar --> |Sí| ConsultarMatricula["Consultar matrícula en Strapi"]
ConsultarMatricula --> MatriculaOk{"¿Matrícula válida y activa?"}
MatriculaOk --> |No| Error403["403"]
MatriculaOk --> |Sí| GuardarEntrega["Crear o actualizar entrega"]
GuardarEntrega --> Archivo{"¿Archivo adjunto?"}
Archivo --> |Sí| EscribirPrivado["Escribir evidencia privada"]
Archivo --> |No| Notificar["Notificar evento"]
EscribirPrivado --> Notificar
Notificar --> Telemetria["Registrar evento XAPI"]
Telemetria --> Respuesta["200 con entrega"]
```

**Fuentes del diagrama**
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)

**Fuentes de sección**
- [aula/entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)

### Dominio de autenticación de estudiante

#### `POST /api/auth/magic-request`

**Método esperado:** `POST`

**Cuerpo esperado:**

- `email`: correo electrónico válido.
- `redirectTo`: ruta sanitizada; valor por defecto `/mi-aprendizaje`.

**Respuesta exitosa:** mensaje indicando que se envió el enlace mágico.

**Códigos habituales:**

- `200` cuando el correo se envía o el límite de tasa se aplica.
- `400` cuando el correo no es válido.
- `500` cuando falla el proceso interno.

**Autenticación requerida:** ninguna.

**Dependencias:** `src/lib/portal-auth.ts`, `src/lib/correo.ts`, `src/lib/redis.ts` y `src/lib/hmac.mjs`.

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)

#### `POST /api/auth/logout`

**Método esperado:** `POST`

**Cabeceras esperadas:** cookie con token de sesión de portal.

**Respuesta exitosa:** `{ ok: true }` con cookie limpiada.

**Códigos habituales:**

- `200` cuando el cierre de sesión se completa.
- `500` si ocurre un error inesperado.

**Autenticación requerida:** la sesión existente se destruye; no se requiere autorización adicional más allá del token de sesión.

**Dependencias:** `src/lib/portal-auth.ts`.

**Fuentes de sección**
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

### Dominio de descargas privadas

Las descargas privadas no tienen URLs públicas directas. El BFF debe verificar matrícula, titularidad o permiso de operador antes de servir contenido desde `strapi/private-files/`.

**Reglas generales:**

- Validar matrícula activa o completada para activos académicos.
- Validar titularidad o rol de revisión para evidencias.
- Usar `sanitizeSegment` para construir claves seguras.
- Devolver `401` cuando falta autenticación.
- Devolver `403` cuando la ACL deniega el acceso.
- Devolver `404` cuando el recurso no existe.

**Dependencias:** `src/lib/downloads-acl.mjs`, `src/lib/evidencias-acl.mjs` y `src/lib/private-storage.mjs`.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Dominio de evidencias

**Ruta representativa:** `GET /api/evidencias/[entregaId]/archivo`

**Método esperado:** `GET`

**Parámetros de URL:**

- `entregaId`: identificador de la entrega práctica.

**Respuesta exitosa:** archivo binario asociado a la entrega.

**Códigos habituales:**

- `200` cuando el titular o un operador autorizado descarga el archivo.
- `401` cuando falta la sesión.
- `403` cuando la ACL deniega el acceso.
- `404` cuando la entrega no existe.

**Autenticación requerida:** sesión de estudiante o sesión de operador con permiso de revisión.

**Dependencias:** `src/lib/evidencias-acl.mjs` y `src/lib/private-storage.mjs`.

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Dominio de certificados

**Ruta representativa:** `GET /api/certificados/[codigo]/pdf`

**Método esperado:** `GET`

**Parámetros de URL:**

- `codigo`: código único del certificado.

**Respuesta exitosa:** PDF del certificado.

**Códigos habituales:**

- `200` cuando el certificado existe y puede emitirse.
- `404` cuando el código no corresponde a un certificado válido.
- `500` cuando falla la generación del PDF.

**Autenticación requerida:** depende del flujo; la emisión operativa suele requerir sesión de operador.

**Dependencias:** `src/lib/certificado-emision.ts` y `src/lib/strapi.ts`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Dominio de biblioteca

**Ruta representativa:** `GET /api/mi-biblioteca/colecciones`

**Método esperado:** `GET`

**Autenticación requerida:** sesión de estudiante.

**Respuesta exitosa:** colecciones personales vinculadas al sujeto del estudiante.

**Dependencias:** `src/lib/mi-biblioteca-loader.ts` y `src/lib/strapi.ts`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Dominio de integraciones externas

**Ruta representativa:** `POST /api/integrations/reservas/access-grant`

**Método esperado:** `POST`

**Encabezados esperados:**

- `x-formacion-timestamp` o `x-timestamp`.
- `x-formacion-signature` o `x-signature`.

**Cuerpo esperado:** payload de evento de Reservas con `cliente`, `programaSlug`, `origen` y otros campos usados por `concesiones-acceso/procesar-evento`.

**Respuesta exitosa:** estado de inscripción, códigos de concesión o matrícula, y metadatos de grants.

**Códigos habituales:**

- `200` cuando el webhook se procesa.
- `400` cuando el JSON es inválido.
- `401` cuando la firma HMAC no es válida.
- `503` cuando falla Strapi.

**Autenticación requerida:** firma HMAC obligatoria.

**Dependencias:** `src/lib/hmac.mjs`, `src/lib/strapi.ts`, `src/lib/portal-auth.ts`, `src/lib/correo.ts` y `src/lib/notificar.ts`.

**Secuencia conceptual:**

```mermaid
sequenceDiagram
participant Externo as "Servicio externo"
participant BFF as "BFF Astro"
participant HMAC as "Verificación HMAC"
participant Strapi as "Strapi"
participant Correo as "Correo"
Externo->>BFF : "POST access-grant con firma"
BFF->>HMAC : "verificar timestamp y signature"
HMAC-->>BFF : "ok o razón de rechazo"
BFF->>Strapi : "procesar evento de concesión"
Strapi-->>BFF : "resultado de inscripción"
BFF->>Correo : "enviar bienvenida (si aplica)"
BFF-->>Externo : "respuesta final"
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Dominio interno

**Ruta representativa:** `POST /api/internal/cache-invalidate`

**Método esperado:** `POST`

**Uso:** invalidación de caché interna tras cambios editoriales.

**Autenticación requerida:** debe restringirse a operadores autorizados.

**Dependencias:** utilidades internas de caché.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Dominio de mi aprendizaje

**Rutas representativas:**

- `GET /api/mi-aprendizaje/eventos`
- `GET /api/mi-aprendizaje/licencias`
- `GET /api/mi-aprendizaje/proyectos`
- `POST /api/mi-aprendizaje/telemetria`

**Autenticación requerida:** sesión de estudiante.

**Respuestas esperadas:** datos personales del estudiante, licencias activas, hitos de proyecto y eventos de aprendizaje.

**Dependencias:** núcleos `kh-*` y `src/lib/strapi.ts`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Dominio de operación editorial

**Rutas representativas:**

- `POST /api/operacion/login`
- `POST /api/operacion/logout`
- `GET /api/operacion/recursos/index`
- `POST /api/operacion/cursos/lecciones/subir-imagen`
- `POST /api/operacion/certificados/emitir`

**Autenticación requerida:** sesión de operador con roles editoriales derivados de gobernanza.

**Responsabilidades:** gestión de recursos, ediciones, lecciones, certificaciones masivas, aliados, comunidad y sincronización con reservas.

**Dependencias:** `src/lib/strapi.ts`, núcleos `kh-*` y utilidades operacionales.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

## Análisis de dependencias

```mermaid
graph LR
Ruta["Ruta API"] --> Auth["portal-auth"]
Ruta --> Strapi["strapi.ts"]
Ruta --> Hmac["hmac.mjs"]
Ruta --> Acl["downloads-acl.mjs"]
Ruta --> EvidenciaAcl["evidencias-acl.mjs"]
Ruta --> ReservasHandler["reservas-grant-handler.ts"]
Ruta --> Core["núcleos kh-*"]
Strapi --> Postgres["PostgreSQL vía Strapi"]
ReservasHandler --> Reservas["Servicio Reservas"]
```

**Fuentes del diagrama**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Consideraciones de rendimiento

- Usa `AbortSignal.timeout` en todas las llamadas externas. El código ya aplica timeouts cortos para Strapi y más largos para acciones críticas.
- Evita cargar grandes bloques de contenido en SSR sin paginación.
- Prefiere consultas selectivas en Strapi usando filtros y `populate` mínimo.
- Mantén las respuestas JSON pequeñas y usa `Cache-Control: no-store` donde haya datos sensibles o dinámicos.
- Reutiliza sesiones de estudiante y evita múltiples lecturas redundantes de la misma matrícula.
- Para cargas pesadas, considera colas asíncronas para correos y eventos de formación.
- Monitorea el tiempo de vida de la sesión de Redis y limpia tokens huérfanos.
- Limita la cantidad de slots consultados en disponibilidad y filtra capacidades disponibles antes de responder.

[No se añaden fuentes porque esta sección ofrece orientación general]

## Guía de solución de problemas

### Sesión inválida

**Síntomas:** respuestas `401` en rutas protegidas por estudiante.

**Causas comunes:**

- Cookie ausente o expirada.
- Token de sesión corrupto.
- Cierre de sesión previo.

**Acciones:**

- Redirigir al flujo mágico o SSO.
- Limpiar cookies locales.
- Volver a solicitar un enlace mágico respetando límites de tasa.

**Fuentes de sección**
- [magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [logout.ts:1-20](file://src/pages/api/auth/logout.ts#L1-L20)

### Firma HMAC rechazada

**Síntomas:** respuestas `401` con razones como `missing_credentials`, `invalid_timestamp`, `timestamp_expired` o `signature_mismatch`.

**Causas comunes:**

- Falta de encabezados de timestamp o firma.
- Reloj del emisor desfasado más allá del skew permitido.
- Cuerpo canónico diferente al firmado.
- Algoritmo o codificación incorrectos.

**Acciones:**

- Enviar `x-formacion-timestamp` y `x-formacion-signature`.
- Firmar exactamente el método, ruta con query y cuerpo crudo.
- Sincronizar relojes.
- Revisar la construcción del mensaje canónico.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### ACL denegada

**Síntomas:** respuestas `403` con motivos como `not_owner`, `operator_without_review_permission` u `operator_out_of_scope`.

**Causas comunes:**

- Estudiante intentando acceder a otra matrícula.
- Operador sin `canReviewEvidencias`.
- Operador fuera del alcance de marca o programa.

**Acciones:**

- Verificar `subject_key` o `documentId` del estudiante.
- Confirmar permisos editoriales.
- Ajustar alcances de operador.

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Errores de Strapi

**Síntomas:** mensajes con `Strapi GET`, `Strapi POST`, `Strapi PUT`, `Strapi DELETE` o `Strapi Action HTTP`.

**Causas comunes:**

- Token inválido o ausente.
- Endpoint inexistente.
- Payload mal formado.
- Tiempo de espera agotado.

**Acciones:**

- Verificar `STRAPI_URL` y `STRAPI_TOKEN`.
- Revisar content-types y rutas personalizadas.
- Aumentar timeout solo cuando sea necesario.
- Registrar el primer fragmento del cuerpo de error.

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Checkout fallido

**Síntomas:** `resource_not_ready`, `presale_disabled_v1`, `reservas_mapping_missing` o `identity_conflict`.

**Acciones:**

- Confirmar que la oferta está habilitada.
- Verificar mapeo de recurso comercial en Reservas.
- Resolver conflictos de identidad antes de continuar.
- Usar `adquirir-gratis` para recursos gratuitos.

**Fuentes de sección**
- [checkout/iniciar.ts:1-253](file://src/pages/api/checkout/iniciar.ts#L1-L253)

## Conclusión

Las rutas API del BFF Astro están organizadas por dominio y siguen una convención canónica basada en archivos dentro de `src/pages/api`. Cada grupo tiene responsabilidades claras: salud, público, adquisición, checkout, aula, autenticación de estudiante, descargas privadas, evidencias, certificados, biblioteca, integraciones externas, internas, mi aprendizaje y operación editorial. La seguridad depende de tres capas: sesión de estudiante u operador, firma HMAC para integraciones externas y ACL para descargas y evidencias. El rendimiento en SSR bajo Node 26 mejora con timeouts, consultas selectivas, respuestas mínimas y desacoplamiento de tareas asíncronas.

[No se añaden fuentes porque esta sección resume sin analizar archivos específicos]

## Apéndices

### Cómo añadir una nueva ruta siguiendo la estructura actual

1. Crea el archivo bajo `src/pages/api/<dominio>/<nombre>.ts`.
2. Exporta el método HTTP correspondiente: `GET`, `POST`, `PUT`, `DELETE` o `PATCH`.
3. Valida el cuerpo o los parámetros de URL antes de tocar datos.
4. Usa `src/lib/strapi.ts` para interacciones con Strapi.
5. Aplica `src/lib/hmac.mjs` para integraciones externas.
6. Aplica `src/lib/downloads-acl.mjs` o `src/lib/evidencias-acl.mjs` cuando haya contenido privado.
7. Devuelve respuestas JSON estables con `Content-Type: application/json` y `Cache-Control: no-store` cuando corresponda.
8. Registra errores sin exponer secretos internos.
9. Añade pruebas unitarias bajo `tests/*.test.mjs` cuando el comportamiento sea crítico.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)