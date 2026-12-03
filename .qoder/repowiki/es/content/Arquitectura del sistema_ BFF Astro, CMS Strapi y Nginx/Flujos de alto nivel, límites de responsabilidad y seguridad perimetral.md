# Flujos de alto nivel, límites de responsabilidad y seguridad perimetral

<cite>
**Archivos referenciados en este documento**
- [nginx.conf](file://nginx.conf)
- [Dockerfile](file://Dockerfile)
- [astro.config.mjs](file://astro.config.mjs)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/pages/api/assets/[assetKey]/download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [src/pages/api/evidencias/[entregaId]/archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [src/pages/api/auth/magic-request.ts](file://src/pages/api/auth/magic-request.ts)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [src/lib/reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento y escalabilidad](#consideraciones-de-rendimiento-y-escalabilidad)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe el flujo de alto nivel entre el navegador, Nginx, el BFF Astro y Strapi, y explica dónde se toman las decisiones de seguridad en cada capa. El sistema no es una sola aplicación: es un entorno con dos despliegues separados, un BFF Astro 7 en servidor de nodo y un Strapi 5 sobre PostgreSQL, ambos detrás de un proxy Nginx.

Nginx actúa como puerta perimetral: filtra tráfico, aplica cabeceras de seguridad, limita solicitudes y bloquea rutas sensibles de Strapi. Astro resuelve identidad, elegibilidad, semver, ACL y orquesta servicios. Strapi define contenido, valida esquemas y persiste datos. Los archivos privados nunca deben exponerse mediante URLs públicas directas; su acceso debe pasar por los endpoints del BFF que aplican autorización.

Los secretos se gestionan mediante variables de entorno. Las integraciones externas firman peticiones con HMAC canónico. La sesión de operador usa la cookie `formacion_op_session`. Las evidencias y recursos privados viven en `strapi/private-files/` o en el directorio privado del contenedor, y solo se sirven tras validar la identidad y los permisos.

## Estructura del proyecto

El proyecto organiza el código por capas y responsabilidades:

- **Capa de entrada**: `nginx.conf` enruta al BFF Astro, a Strapi Admin y a rutas internas, y aplica políticas perimetrales.
- **BFF Astro**: páginas SSR, rutas API bajo `src/pages/api`, librerías de dominio bajo `src/lib`, y configuración de servidor en `astro.config.mjs`.
- **Strapi**: content-types, controladores, servicios y scripts de aprovisionamiento bajo `strapi/`.
- **Contenedor**: `Dockerfile` construye el BFF, copia configuraciones de Nginx, prepara el directorio privado y arranca Astro antes de servir con Nginx.

```mermaid
graph TB
Navegador["Navegador"]
Nginx["Nginx<br/>políticas perimetrales"]
Astro["BFF Astro<br/>SSR y API"]
Strapi["Strapi 5<br/>contenido y esquema"]
Postgres["PostgreSQL"]
Redis["Redis<br/>sesiones operativas"]
FS["Sistema de archivos<br/>private-files"]
Navegador --> Nginx
Nginx --> Astro
Nginx --> Strapi
Astro --> Strapi
Strapi --> Postgres
Astro --> Redis
Astro --> FS
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

## Componentes principales

### Nginx como filtro perimetral

Nginx expone un único punto de entrada público. Aplica cabeceras de seguridad, compresión gzip, resolución DNS interna y encabezados reales de cliente. Bloquea explícitamente:

- Rutas administrativas sensibles de Strapi como `users-permissions` y `content-type-builder`.
- Descargables privados bajo `/uploads/privado`.
- Directorios privados de Strapi bajo `/private-files` y `/app/private-files`.
- Rutas internas requeridas por el panel Strapi v5 solo hacia el upstream interno.

También aplica límites de tasa generales y uno específico para `magic-request`. El endpoint `/api/health` está exento de caché y límite de tasa para permitir verificaciones de salud.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### BFF Astro como orquestador de identidad, elegibilidad y descarga segura

Astro sirve el portal en modo servidor y expone rutas API que centralizan la lógica de negocio:

- Descubrimiento de catálogo público.
- Adquisición gratuita.
- Autenticación mágica.
- Inicio de sesión operativo.
- Descarga segura de activos.
- Acceso a evidencias.

Las decisiones de semver, estado editorial, marca pública, oferta, edición, cupo, concesión y ACL se resuelven en el BFF antes de leer cualquier archivo privado.

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [src/pages/api/auth/magic-request.ts:1-49](file://src/pages/api/auth/magic-request.ts#L1-L49)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

### Strapi como definidor de contenido y validador de esquemas

Strapi expone APIs REST que el BFF consume mediante un cliente reutilizable. El cliente añade token, construye consultas, aplica timeouts y normaliza respuestas. Strapi mantiene content-types como `recurso-conocimiento`, `version-recurso`, `oferta-comercial`, `edicion-cohorte`, `relacion-recurso`, `concesion-acceso`, `entrega-practica` y otros.

La subida pública de archivos puede ir a Strapi, pero los archivos privados se escriben en el sistema de archivos protegido y se acceden exclusivamente desde el BFF.

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Almacenamiento privado y protección de rutas

El almacenamiento privado implementa sanitización estricta de segmentos, nombres y rutas. No permite rutas absolutas, saltos de directorio, enlaces simbólicos ni archivos fuera del directorio base. Cada lectura valida el path real y devuelve errores específicos cuando el archivo no existe o la ruta es inválida.

**Fuentes de sección**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Vista general de la arquitectura

El flujo típico comienza en el navegador y termina en una decisión autorizada dentro del BFF. Nginx filtra antes de llegar a Astro. Astro resuelve identidad y permisos. Strapi provee metadatos y estados. El archivo privado se lee solo si todas las comprobaciones pasan.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant Strapi as "Strapi"
participant FS as "Almacenamiento privado"
Navegador->>Nginx : "Petición HTTP"
Nginx->>Nginx : "Cabeceras, límites y bloqueo perimetral"
Nginx->>Astro : "Proxy a /api/* y rutas SSR"
Astro->>Strapi : "Consultar recurso, versión, oferta y concesiones"
Strapi-->>Astro : "Metadatos y estados"
Astro->>Astro : "Resolver identidad, semver, elegibilidad y ACL"
Astro->>FS : "Leer archivo privado con ruta sanitizada"
FS-->>Astro : "Buffer o error de ruta"
Astro-->>Navegador : "Respuesta autorizada o rechazo"
```

**Fuentes del diagrama**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/pages/api/assets/[assetKey]/download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

## Análisis detallado por componente

### Flujo de descubrimiento de catálogo público

El cargador de catálogo consulta múltiples tipos de contenido de Strapi en paralelo: recursos, versiones, ofertas, ediciones, relaciones y marcas activas. Agrupa versiones por recurso, selecciona la versión vigente, proyecta el recurso público, calcula facetas y construye la lista de activos.

Las decisiones clave son:

- Solo recursos publicados o en actualización.
- Solo marcas asociadas consideradas públicas.
- Selección de versión vigente según estado y semver.
- Exposición de URL de descarga privada únicamente cuando el activo requiere concesión.

```mermaid
flowchart TD
Inicio["Inicio del catálogo público"] --> Consultar["Consultar recursos, versiones, ofertas, ediciones, relaciones y marcas"]
Consultar --> FiltrarRecursos["Filtrar por estado editorial y marca pública"]
FiltrarRecursos --> Agrupar["Agrupar versiones, ofertas y ediciones por recurso"]
Agrupar --> SeleccionarVersion["Seleccionar versión vigente"]
SeleccionarVersion --> Proyectar["Proyectar recurso público y relaciones"]
Proyectar --> Facetas["Construir facetas y marcas activas"]
Facetas --> Activos["Calcular activos y URL de descarga privada"]
Activos --> Fin["Devolver catálogo público"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-loader.ts:278-290](file://src/lib/kh-catalog-loader.ts#L278-L290)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

### Flujo de adquisición gratuita

La adquisición gratuita valida entrada, carga el paquete de conocimiento, selecciona oferta, evalúa disponibilidad, verifica cupo, sincroniza cliente con reservas, activa concesión y envía correo de bienvenida o enlace mágico.

Las decisiones de seguridad ocurren en varias capas:

- Validación estricta de nombre, correo y códigos.
- Rechazo de preventa deshabilitada.
- Evaluación de prontitud del recurso.
- Verificación de oferta gratuita.
- Control de cupo por edición.
- Sincronización con servicio externo de reservas.
- Activación vía acción de Strapi.
- Notificación asíncrona sin bloquear la respuesta principal.

```mermaid
flowchart TD
Entrada["Entrada de adquisición"] --> Validar["Validar nombre, correo, recurso y oferta"]
Validar --> CargarPaquete["Cargar paquete de conocimiento"]
CargarPaquete --> SeleccionarOferta["Seleccionar oferta y edición"]
SeleccionarOferta --> EvaluarDisponibilidad["Evaluar disponibilidad y cupo"]
EvaluarDisponibilidad --> SincronizarReservas["Sincronizar cliente y reserva"]
SincronizarReservas --> ActivarConcesion["Activar concesión en Strapi"]
ActivarConcesion --> Correo{"¿Autenticado?"}
Correo --> |Sí| RespuestaDirecta["Devolver resultado y enlaces"]
Correo --> |No| MagicLink["Generar enlace mágico y enviar correo"]
MagicLink --> RespuestaVerificacion["Devolver resultado con verificación requerida"]
```

**Fuentes del diagrama**
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

**Fuentes de sección**
- [src/lib/free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)

### Concesión de acceso firmada por integración externa

El webhook de reservas firma la petición con HMAC canónico. El handler verifica secreto, timestamp, firma, skew temporal, parsea cuerpo JSON, delega la activación a Strapi y envía notificaciones posteriores.

La firma canónica combina timestamp, método, ruta más consulta y hash SHA-256 del cuerpo. La verificación rechaza credenciales faltantes, timestamps inválidos, desviación temporal excesiva y firmas distintas.

```mermaid
sequenceDiagram
participant Reservas as "Servicio Reservas"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant HMAC as "HMAC canónico"
participant Strapi as "Strapi"
Reservas->>Nginx : "POST firmado con x-formacion-timestamp y x-formacion-signature"
Nginx->>Astro : "Proxy a integrations/reservas/access-grant"
Astro->>HMAC : "Verificar secret, timestamp, firma y skew"
HMAC-->>Astro : "Resultado de verificación"
Astro->>Strapi : "Delegar procesamiento de evento"
Strapi-->>Astro : "Estado de matrícula y concesión"
Astro-->>Reservas : "Respuesta con estado, duplicado y revisión"
```

**Fuentes del diagrama**
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [src/lib/hmac.mjs:10-56](file://src/lib/hmac.mjs#L10-L56)

**Fuentes de sección**
- [src/lib/reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Descarga segura de activos privados

La descarga de activos valida el identificador del activo, resuelve sesión de estudiante y sesión operativa, consulta el activo y sus versiones, evalúa concesiones y semver, y finalmente lee el archivo privado.

Si el activo no existe, se responde 404. Si la sesión no tiene permiso, se responde 401 o 403. Si el archivo no existe o la ruta es inválida, se responde con error específico. Si el SHA-256 del archivo no coincide con el valor esperado, se rechaza por fallo de integridad.

```mermaid
flowchart TD
Inicio["GET /api/assets/{assetKey}/download"] --> ValidarClave["Validar assetKey"]
ValidarClave --> ResolverSesiones["Resolver sesión de estudiante y sesión operativa"]
ResolverSesiones --> ConsultarActivo["Consultar activo, versión y recurso"]
ConsultarActivo --> ActivoExiste{"¿Activo encontrado?"}
ActivoExiste --> |No| Error404["Responder 404"]
ActivoExiste --> |Sí| EvaluarAcceso["Evaluar semver, marca, operatoria y concesiones"]
EvaluarAcceso --> PermisoOk{"¿Permiso concedido?"}
PermisoOk --> |No| ErrorAcceso["Responder 401 o 403"]
PermisoOk --> |Sí| LeerArchivo["Leer archivo privado con ruta sanitizada"]
LeerArchivo --> ArchivoOk{"¿Archivo disponible?"}
ArchivoOk --> |No| ErrorArchivo["Responder error de archivo"]
ArchivoOk --> VerificarHash["Comparar SHA-256 esperado vs real"]
VerificarHash --> HashOk{"¿Coincide?"}
HashOk --> |No| ErrorIntegridad["Responder error de integridad"]
HashOk --> |Sí| Servir["Servir archivo con cabeceras seguras"]
```

**Fuentes del diagrama**
- [src/pages/api/assets/[assetKey]/download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Acceso a evidencias

El acceso a evidencias valida entrega, sesión de estudiante u operador, y aplica ACL específica. El estudiante propietario puede acceder si coinciden documento o subject key. El operador puede acceder si tiene permiso explícito y pertenece a la marca o programa autorizado.

```mermaid
flowchart TD
Inicio["GET evidencia por entrega"] --> ValidarEntrega["Validar entrega y sesiones"]
ValidarEntrega --> Propietario{"¿Estudiante propietario?"}
Propietario --> |Sí| PermitirPropietario["Permitir acceso como propietario"]
Propietario --> |No| Operador{"¿Operador con revisión habilitada?"}
Operador --> |Sí| Escopo{"¿Marca o programa permitido?"}
Escopo --> |Sí| PermitirOperador["Permitir acceso como revisor con alcance"]
Escopo --> |No| RechazarOperador["Rechazar operador fuera de alcance"]
Operador --> |No| RechazarNoAutorizado["Rechazar por falta de autenticación o propiedad"]
PermitirPropietario --> ServirArchivo["Servir archivo privado o reenviar a origen"]
PermitirOperador --> ServirArchivo
RechazarOperador --> Error403["Responder 403"]
RechazarNoAutorizado --> Error401["Responder 401"]
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Fuentes de sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Sesión de operador y cookie formacion_op_session

La sesión de operador se configura mediante variables de entorno y se almacena en Redis. La cookie `formacion_op_session` contiene un token que el BFF recupera para construir la sesión operativa. El rol puede ser `superadmin`, `revisor` u `operador`, y los roles editoriales derivados determinan permisos adicionales.

La cookie se establece con `HttpOnly`, `SameSite=Lax` y `Secure` cuando la URL de aplicación usa HTTPS.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)

### Protección de secretos y firma HMAC

Los secretos no deben codificarse en el código. El BFF lee claves como `STRAPI_TOKEN`, `ADMIN_COOKIE_NAME`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `OPERADORES_JSON_B64`, `APP_URL`, `PRIVATE_FILES_DIR`, `FORMACION_RESERVAS_HMAC_SECRET` y otras desde el entorno.

La firma HMAC canónica protege las integraciones externas contra replay, modificación de cuerpo y reloj desfasado.

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Análisis de dependencias

```mermaid
graph LR
Nginx["nginx.conf"] --> Astro["BFF Astro"]
Nginx --> StrapiAdmin["Strapi Admin"]
Astro --> StrapiAPI["Strapi API"]
Astro --> PrivateStorage["private-storage.mjs"]
Astro --> Auth["auth.ts"]
Astro --> Hmac["hmac.mjs"]
Astro --> CatalogLoader["kh-catalog-loader.ts"]
Astro --> FreeAcquisition["free-acquisition-handler.ts"]
Astro --> EvidenceDownload["evidencias archivo"]
Astro --> AssetDownload["assets download"]
StrapiAPI --> Postgres["PostgreSQL"]
Auth --> Redis["Redis"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Consideraciones de rendimiento y escalabilidad

### Escalabilidad horizontal de Astro

Astro se ejecuta como servidor Node en modo standalone. Para escalar horizontalmente:

- Ejecutar varios procesos Astro detrás de un balanceador.
- Mantener Redis compartido para sesiones operativas y límites de tasa.
- Usar almacenamiento privado compartido o sistema de archivos distribuido con consistencia verificable.
- Aplicar límites de tasa en Nginx por dirección IP y por ruta sensible.
- Exponer `/api/health` para verificaciones de salud sin caché ni límite de tasa.
- Evitar cachear respuestas privadas con `Cache-Control: private, no-store`.

### Tolerancia a fallos de Strapi y PostgreSQL

El cliente de Strapi aplica timeouts y lanza errores cuando la respuesta no es exitosa. Los endpoints de descarga y evidencia manejan errores locales y remotos devolviendo códigos HTTP apropiados. Para mayor resiliencia:

- Implementar reintento con retroceso exponencial para lecturas no críticas.
- Devolver degradación controlada cuando Strapi no responde.
- Registrar errores con contexto mínimo y sin PII.
- Separar rutas de lectura de escritura para aislar picos.
- Monitorear tiempos de respuesta y tasas de error por endpoint.

### Observabilidad recomendada

Se recomienda registrar:

- Petición entrante, ruta, método y dirección IP.
- Resultado de autenticación y autorización.
- Origen de la sesión: estudiante, operador o integración externa.
- Tiempo de respuesta por capa: Nginx, Astro, Strapi, sistema de archivos.
- Errores de firma HMAC, integridad de archivo y ACL.
- Métricas de catálogo, adquisición, descargas y evidencias.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

### Problema: Nginx devuelve 403 en rutas privadas

**Causa probable:** Nginx bloquea explícitamente `/private-files`, `/app/private-files` y `/uploads/privado`.

**Acción:** Asegurar que el acceso pase por `/api/assets/{assetKey}/download` o `/api/evidencias/{entregaId}/archivo`.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

### Problema: Descarga de activo falla por integridad

**Causa probable:** El SHA-256 del archivo no coincide con el valor registrado en el activo.

**Acción:** Verificar que el archivo privado no haya sido modificado y que el registro del activo refleje el hash correcto.

**Fuentes de sección**
- [src/pages/api/assets/[assetKey]/download.ts:107-111](file://src/pages/api/assets/[assetKey]/download.ts#L107-L111)

### Problema: Webhook de reservas rechazado

**Causa probable:** Falta o expira el timestamp, o la firma no coincide con el canonical request.

**Acción:** Verificar `FORMACION_RESERVAS_HMAC_SECRET`, encabezados `x-formacion-timestamp` y `x-formacion-signature`, y el cuerpo exacto enviado.

**Fuentes de sección**
- [src/lib/reservas-grant-handler.ts:14-30](file://src/lib/reservas-grant-handler.ts#L14-L30)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Problema: Evidencia accesible para otro estudiante

**Causa probable:** La comparación de `documentId` o `subject_key` no coincide con la sesión.

**Acción:** Revisar `canAccessEvidencia` y asegurarse de que la sesión de estudiante tenga `estudianteDocumentId` o `subjectKey` correctos.

**Fuentes de sección**
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

### Problema: Sesión de operador no persistente

**Causa probable:** Redis no está disponible o la clave de sesión expiró.

**Acción:** Verificar conexión a Redis, prefijo de clave, TTL de 24 horas y cookie `formacion_op_session`.

**Fuentes de sección**
- [src/lib/auth.ts:130-193](file://src/lib/auth.ts#L130-L193)

## Conclusión

Nginx filtra el tráfico y aplica políticas perimetrales. Astro resuelve identidad, elegibilidad, semver, ACL y orquesta servicios. Strapi define contenido, valida esquemas y persiste datos. Los secretos están en variables de entorno. Las integraciones externas usan firma HMAC canónica. La sesión de operador vive en `formacion_op_session`. Los archivos privados no tienen URLs públicas directas.

Para nuevas funcionalidades, la regla práctica es clara:

- Coloca en **Strapi** lo que sea modelo de contenido, esquema, estado editorial, relación de datos o persistencia.
- Coloca en **BFF Astro** lo que requiera identidad, política de acceso, semver, integración externa, firma HMAC, generación de enlaces seguros o lectura de archivos privados.
- Usa **Nginx** para protección perimetral, cabeceras, límites de tasa y bloqueo de rutas sensibles.
- Nunca confíes en la ruta del archivo como mecanismo de seguridad; siempre valida en el BFF antes de leer.