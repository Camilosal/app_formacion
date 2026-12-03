# Arquitectura del sistema: BFF Astro, CMS Strapi y Nginx

<cite>
**Archivos referenciados en este documento**
- [astro.config.mjs](file://astro.config.mjs)
- [package.json](file://package.json)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [strapi/config/admin.ts](file://strapi/config/admin.ts)
- [strapi/config/database.ts](file://strapi/config/database.ts)
- [strapi/config/middlewares.ts](file://strapi/config/middlewares.ts)
- [strapi/config/plugins.ts](file://strapi/config/plugins.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento y escalabilidad](#consideraciones-de-rendimiento-y-escalabilidad)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este sistema está compuesto por tres servicios independientes que se comunican a través de un gateway Nginx:

- **BFF Astro 7**: servidor de renderizado SSR con adaptador `@astrojs/node` en modo `standalone`, React como integración y Tailwind CSS vía Vite. Sirve el portal público, las rutas editoriales protegidas y las API internas del BFF.
- **CMS Strapi v5**: capa de gestión de contenido y modelo de dominio persistente sobre PostgreSQL. Expone su panel administrativo y sus APIs REST al BFF y al administrador.
- **Nginx**: puerta de entrada pública que aplica cabeceras de seguridad, límites de tasa, bloqueo de rutas sensibles, caché de activos públicos y proxy inverso hacia Astro y Strapi.

El patrón es **BFF + CMS**: Astro no reemplaza a Strapi; actúa como fachada orientada al usuario final y al operador editorial, mientras Strapi concentra el modelo de datos, los content-types, los controladores, los servicios y los scripts de provisión. Los núcleos `kh-*` viven en `src/lib` como una capa de dominio compartida entre rutas API y operaciones editoriales.

Los dos entornos de ejecución son separados y deben desplegarse por separado: el contenedor del BFF ejecuta Astro más Nginx, y Strapi corre en su propio contenedor con base de datos PostgreSQL.

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Estructura del proyecto

La organización refleja capas bien diferenciadas:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Puerta de entrada | Ruteo, seguridad perimetral, rate limiting y proxy | `nginx.conf` |
| Fachada BFF | Páginas Astro, rutas API, autenticación de estudiante y operador, generación de PDFs, descargas privadas | `src/pages`, `src/pages/api` |
| Dominio compartido | Núcleos `kh-*`, utilidades HMAC, almacenamiento privado, ACL, Redis, cliente Strapi | `src/lib` |
| CMS Strapi | Content-types, controladores, rutas, servicios, lifecycles, configuración y scripts de seed | `strapi/src`, `strapi/config`, `strapi/scripts` |
| Infraestructura | Dockerfile del BFF, variables de entorno, comandos de desarrollo y prueba | `Dockerfile`, `package.json` |

```mermaid
graph TB
Navegador["Navegador o cliente"] --> Nginx["Nginx<br/>Puerta pública"]
Nginx --> Astro["BFF Astro 7<br/>SSR standalone"]
Nginx --> StrapiAdmin["Strapi Admin<br/>Panel editorial"]
Nginx --> StrapiPublic["Strapi uploads públicos"]
Astro --> StrapiAPI["Strapi API REST"]
Astro --> Redis["Redis<br/>Caché opcional"]
Astro --> FSPrivado["Sistema de archivos<br/>private-files"]
StrapiAPI --> BaseDatos["PostgreSQL"]
```

**Fuentes de diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [package.json:1-40](file://package.json#L1-L40)

## Componentes principales

### BFF Astro 7

Astro se configura como aplicación SSR con salida `server` y adaptador `@astrojs/node` en modo `standalone`. Esto produce un servidor Node ejecutable desde `dist/server/entry.mjs`, arrancado por el script de inicio del contenedor. React está habilitado como integración y Tailwind CSS se aplica mediante el plugin de Vite. La verificación de origen se desactiva explícitamente porque Nginx ya gestiona el encabezado `Host` y los orígenes confiables.

El ciclo de vida del proceso es:

1. El contenedor crea directorios privados para recursos y evidencias.
2. Arranca Astro en segundo plano con `HOST=127.0.0.1` y `PORT=4328`.
3. Espera brevemente para asegurar que el servidor esté listo.
4. Ejecuta Nginx en primer plano con `daemon off`.
5. El healthcheck de Docker verifica `http://127.0.0.1/api/health`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [package.json:1-40](file://package.json#L1-L40)

### Gateway Nginx

Nginx es el único punto de entrada público. Sus responsabilidades son:

- Definir zonas de límite de tasa para tráfico general y autenticación mágica.
- Servir `/api/health` directamente al BFF sin aplicar limitación.
- Bloquear rutas administrativas sensibles de Strapi como `users-permissions` y `content-type-builder`.
- Bloquear acceso directo a `/uploads/privado`, `/private-files` y `/app/private-files`.
- Hacer proxy inverso al panel Strapi Admin y a sus rutas internas requeridas.
- Exponer `/uploads` como activos públicos con caché larga.
- Enrutar el resto del tráfico al BFF Astro con límite de tasa general.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### Cliente Strapi del BFF

El módulo `src/lib/strapi.ts` centraliza la comunicación con Strapi. Construye encabezados, añade token Bearer cuando está disponible, serializa consultas complejas, aplica timeouts y eleva errores HTTP como excepciones. Incluye:

- Verificación de salud mediante `/_health`.
- Operaciones CRUD genéricas sobre endpoints `/api/<endpoint>`.
- Acción genérica para métodos personalizados.
- Carga de archivos mediante `/api/upload`.

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Almacenamiento privado y ACL

El almacenamiento privado vive fuera de `public/uploads` y solo se expone mediante endpoints del BFF tras validar permisos:

- `src/lib/private-storage.mjs` resuelve rutas seguras, sanitiza nombres, detecta MIME types, calcula SHA-256 y escribe archivos bajo `PRIVATE_FILES_DIR`, por defecto `/app/private-files`.
- `src/lib/downloads-acl.mjs` permite descargas según estado de matrícula.
- `src/lib/evidencias-acl.mjs` implementa acceso propietario, revisión operatoria con alcance por marca o programa, y rechazo cuando no hay sesión válida.

**Fuentes de sección**
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Autenticación y firma HMAC

Existen dos planos de autenticación:

- Sesión de operador con bcrypt y Redis, cookie `formacion_op_session`, roles `superadmin`, `revisor`, `operador` y roles editoriales derivados de `kh-governance-core`.
- Acceso de estudiante mediante `src/pages/auth`: login, magic link y SSO.

Las integraciones externas se firman con HMAC sobre un mensaje canónico construido con timestamp, método, ruta y cuerpo. La verificación incluye skew temporal y validación estricta de firma mediante comparación segura.

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Caché Redis

Redis es opcional y degrada silenciosamente si no está disponible. El cliente se inicializa con estrategia de reintento limitado, prefijo configurable y operaciones de lectura, escritura con TTL e invalidación por patrón.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "Perímetro público"
Navegador["Navegador"]
Nginx["Nginx<br/>Seguridad, rate limit, proxy"]
end
subgraph "BFF Astro 7"
AstroEntrada["Rutas públicas y editoriales"]
AstroAPI["API interna del BFF"]
Dominio["Capa kh-*<br/>Dominio compartido"]
StrapiCliente["Cliente Strapi"]
StoragePrivado["Almacenamiento privado"]
RedisCache["Redis"]
end
subgraph "CMS Strapi v5"
StrapiAdmin["Panel administrativo"]
StrapiAPI["API REST"]
StrapiModelo["Content-types, controladores,<br/>servicios, lifecycles"]
Postgres["PostgreSQL"]
end
Navegador --> Nginx
Nginx --> AstroEntrada
Nginx --> StrapiAdmin
Nginx --> StrapiAPI
AstroEntrada --> AstroAPI
AstroAPI --> Dominio
Dominio --> StrapiCliente
Dominio --> StoragePrivado
Dominio --> RedisCache
StrapiCliente --> StrapiAPI
StrapiAPI --> StrapiModelo
StrapiModelo --> Postgres
```

**Fuentes de diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)

## Análisis detallado por componente

### Configuración de astro.config.mjs

El archivo define sitio, salida `server`, adaptador `@astrojs/node` en modo `standalone`, integración React, plugin Tailwind CSS y desactivación de `checkOrigin`. Esta configuración produce un servidor Node independiente que Nginx enruta desde `127.0.0.1:4328`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Ciclo de vida del proceso Astro y health.ts

El endpoint `/api/health` realiza comprobaciones paralelas de Strapi y Redis. Si Strapi responde correctamente, el estado es saludable; Redis puede fallar sin degradar la respuesta principal. El healthcheck de Docker depende de este endpoint.

```mermaid
sequenceDiagram
participant Monitor as "Monitor de salud"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant Strapi as "Strapi"
participant Redis as "Redis"
Monitor->>Nginx : GET /api/health
Nginx->>Astro : Proxy sin rate limit
Astro->>Strapi : strapiHealth()
Astro->>Redis : pingRedis()
Strapi-->>Astro : Estado de salud
Redis-->>Astro : PONG o error silencioso
Astro-->>Nginx : JSON ok, strapi, redis, timestamp
Nginx-->>Monitor : 200 o 503
```

**Fuentes de diagrama**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)
- [nginx.conf:33-40](file://nginx.conf#L33-L40)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [Dockerfile:38-39](file://Dockerfile#L38-L39)

### Estructura MVC interna de Strapi

Strapi organiza cada recurso en una carpeta bajo `strapi/src/api` con la siguiente estructura:

| Elemento | Propósito |
|---|---|
| `content-types/<nombre>/schema.json` | Modelo de datos y relaciones |
| `controllers/<nombre>.ts` | Manejo de solicitudes y respuestas |
| `routes/<nombre>.ts` | Ruteo de endpoints |
| `services/<nombre>.ts` | Lógica de negocio reutilizable |
| `lifecycles.ts` | Hooks antes/después de eventos del content-type |
| `scripts/*.mjs` | Provisto de datos iniciales y migraciones editoriales |

Los lifecycles están presentes en varios content-types, lo que indica que el sistema reacciona a cambios de datos para mantener consistencia editorial. Los scripts de seed incluyen semillas para piloto, marcas, fase uno, fase dos y fase tres.

**Fuentes de sección**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)

### Ruteo y seguridad de Nginx

Nginx aplica reglas en orden preciso. Las reglas más específicas se evalúan antes que el catch-all hacia Astro. El flujo crítico es:

```mermaid
flowchart TD
Entrada["Solicitud entrante"] --> Salud{"¿Es /api/health?"}
Salud --> |Sí| AstroDirecto["Proxy directo a Astro<br/>Sin rate limit"]
Salud --> |No| Sensible{"¿Es ruta administrativa sensible?"}
Sensible --> |Sí| Rechazo403["Devolver 403"]
Sensible --> |No| Privado{"¿Es /uploads/privado,<br/>private-files o app/private-files?"}
Privado --> |Sí| Rechazo403
Privado --> |No| Admin{"¿Es /admin o rutas internas de Strapi?"}
Admin --> |Sí| ProxyStrapi["Proxy a Strapi Admin"]
Admin --> |No| Uploads{"¿Es /uploads?"}
Uploads --> |Sí| ProxyUploads["Proxy a Strapi con caché pública"]
Uploads --> |No| AstroGeneral["Proxy a Astro con rate limit general"]
```

**Fuentes de diagrama**
- [nginx.conf:33-138](file://nginx.conf#L33-L138)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### Descargas privadas y control de acceso

Las descargas privadas siguen un flujo estricto que nunca expone URLs directas al almacenamiento privado.

```mermaid
flowchart TD
Solicitud["Solicitud de descarga privada"] --> ValidarACL["Validar ACL del BFF"]
ValidarACL --> Matricula{"Requiere matrícula activa o completada?"}
Matricula --> |No| AccesoDirecto["Permitir acceso"]
Matricula --> |Sí| RevisarEntrega["Resolver evidencia y sesión"]
RevisarEntrega --> Propietario{"¿Es propietario o revisor autorizado?"}
Propietario --> |Sí| LeerArchivo["Leer archivo desde private-files"]
Propietario --> |No| Denegar["Denegar acceso"]
LeerArchivo --> Sanitizar["Sanitizar nombre y tipo MIME"]
Sanitizar --> Devolver["Devolver archivo binario"]
```

**Fuentes de diagrama**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

### Firma HMAC y SSO

La firma HMAC protege las integraciones externas contra manipulación y replay attacks. El mensaje canónico combina timestamp, método, ruta y hash del cuerpo. La verificación rechaza mensajes fuera del skew permitido y usa comparación segura.

```mermaid
flowchart TD
Inicio["Recibir solicitud firmada"] --> Extraer["Extraer timestamp, signature y cuerpo"]
Extraer --> ValidarCampos{"¿Existen credenciales?"}
ValidarCampos --> |No| Rechazar["Rechazar: missing_credentials"]
ValidarCampos --> |Sí| ValidarTiempo{"¿Timestamp dentro del skew?"}
ValidarTiempo --> |No| RechazarExpirado["Rechazar: timestamp_expired"]
ValidarTiempo --> |Sí| Calcular["Calcular firma esperada"]
Calcular --> Comparar{"¿Firmas iguales?"}
Comparar --> |No| RechazarFirma["Rechazar: signature_mismatch"]
Comparar --> |Sí| Aceptar["Aceptar solicitud"]
```

**Fuentes de diagrama**
- [src/lib/hmac.mjs:10-56](file://src/lib/hmac.mjs#L10-L56)

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Análisis de dependencias

```mermaid
graph LR
Health["health.ts"] --> StrapiLib["lib/strapi.ts"]
Health --> RedisLib["lib/redis.ts"]
StrapiLib --> StrapiConfig["strapi/config/server.ts"]
PrivateStorage["lib/private-storage.mjs"] --> DownloadsACL["lib/downloads-acl.mjs"]
PrivateStorage --> EvidenciasACL["lib/evidencias-acl.mjs"]
Nginx["nginx.conf"] --> Astro["BFF Astro"]
Nginx --> Strapi["Strapi"]
Astro --> StrapiLib
Astro --> PrivateStorage
Astro --> RedisLib
```

**Fuentes de diagrama**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Consideraciones de rendimiento y escalabilidad

- **Separación de servicios**: Astro y Strapi tienen ciclos de vida, memoria y patrones de carga distintos. Desplegarlos por separado permite escalar el BFF horizontalmente sin afectar al CMS.
- **Nginx como capa de protección**: El límite de tasa protege tanto al BFF como a Strapi. La zona `general` aplica 300 solicitudes por minuto con rebote de 60, y la zona `auth_magic` aplica 20 solicitudes por minuto con rebote de 10.
- **Caché de activos públicos**: `/uploads` se sirve con `expires 30d` y `Cache-Control public, immutable`, reduciendo la carga sobre Strapi.
- **Timeouts definidos**: Las llamadas a Strapi aplican timeouts de 10 segundos para operaciones CRUD y 15 segundos para acciones personalizadas. La verificación de salud tiene un timeout de 3 segundos.
- **Redis opcional**: La caché mejora la latencia, pero el sistema sigue funcionando si Redis no está disponible.
- **Base de datos PostgreSQL**: Strapi configura pool mínimo de 2 y máximo de 10 conexiones, ajustable mediante variables de entorno.
- **Observabilidad recomendada**: Registrar accesos en Nginx, métricas de tiempo de respuesta del BFF, errores de Strapi y fallos de conexión a Redis. Centralizar logs y activar trazado distribuido cuando haya múltiples instancias de Astro.
- **Separación de secretos**: Las claves JWT, tokens de API, salt de transferencia, clave de cifrado y credenciales de base de datos deben provenir de variables de entorno o un gestor de secretos, nunca del código.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `/api/health` devuelve 503 | Strapi no responde | Verificar `STRAPI_URL`, red Docker y servicio Strapi |
| `/api/health` devuelve 200 pero Redis falla | Redis no disponible | Redis degrada silenciosamente; revisar `REDIS_URL` |
| 403 en rutas editoriales | Nginx bloquea rutas sensibles | Confirmar que la ruta no sea `users-permissions` ni `content-type-builder` |
| 403 en descargas privadas | ACL o sesión inválida | Revisar `downloads-acl.mjs` y `evidencias-acl.mjs` |
| Error de firma HMAC | Timestamp fuera de skew o firma incorrecta | Sincronizar relojes y verificar `secret` |
| Subida de archivo falla | Token o tamaño excedido | Verificar `STRAPI_TOKEN` y límites de `middlewares.ts` |
| Panel Strapi no carga | Proxy o cabeceras faltantes | Revisar ubicación `/admin` y encabezados `X-Forwarded-*` |

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-213](file://src/lib/strapi.ts#L57-L213)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [nginx.conf:42-109](file://nginx.conf#L42-L109)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

## Conclusión

El sistema adopta un patrón BFF + CMS claro y seguro. Astro actúa como fachada SSR, ruteo editorial y orquestación de dominios `kh-*`. Strapi concentra el modelo de datos, los content-types y la administración editorial. Nginx protege el perímetro, aplica límites de tasa y decide qué tráfico va a Astro y qué tráfico va a Strapi.

Los archivos privados nunca se exponen directamente. Solo los endpoints del BFF pueden leerlos tras validar matrícula, propiedad o permiso editorial. La separación de servicios, la configuración explícita de timeouts, la firma HMAC y la configuración de Strapi permiten un despliegue predecible, escalable y auditable.

## Apéndices

### Compatibilidad de tecnologías

| Tecnología | Versión o requisito | Rol |
|---|---|---|
| Node | `>=26.0.0` | Entorno de ejecución declarado en `engines` |
| Astro | `^7.1.3` | Framework BFF SSR |
| `@astrojs/node` | `^11.0.2` | Adaptador standalone |
| React | `^19.0.0` | Integración UI |
| Tailwind CSS | `^4.3.3` | Estilos vía Vite |
| ioredis | `^5.4.2` | Caché opcional |
| Strapi | v5 | CMS y capa de datos |
| PostgreSQL | Variable `DATABASE_HOST` | Base de datos de Strapi |

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)

### Variables de entorno relevantes

| Variable | Servicio | Uso |
|---|---|---|
| `APP_URL` | Astro y Strapi | Sitio público y URL base |
| `STRAPI_URL` | BFF | Endpoint de Strapi |
| `STRAPI_TOKEN` | BFF | Autorización de API interna |
| `REDIS_URL` | BFF | Conexión a Redis |
| `REDIS_KEY_PREFIX` | BFF | Prefijo de claves de caché |
| `PRIVATE_FILES_DIR` | BFF | Directorio de archivos privados |
| `DATABASE_*` | Strapi | Conexión a PostgreSQL |
| `ADMIN_JWT_SECRET` | Strapi | Autenticación del panel |
| `API_TOKEN_SALT` | Strapi | Tokens de API |
| `TRANSFER_TOKEN_SALT` | Strapi | Transferencia de datos |
| `ENCRYPTION_KEY` | Strapi | Cifrado de secretos |
| `JWT_SECRET` | Strapi | Plugin users-permissions |

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)