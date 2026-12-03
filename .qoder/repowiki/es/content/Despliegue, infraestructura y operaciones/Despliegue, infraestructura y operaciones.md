# Despliegue, infraestructura y operaciones

<cite>
**Archivos referenciados en este documento**
- [Dockerfile](file://Dockerfile)
- [strapi/Dockerfile](file://strapi/Dockerfile)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [nginx.conf](file://nginx.conf)
- [nginx/security-headers.conf](file://nginx/security-headers.conf)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [scripts/seed-kh-backfill.mjs](file://scripts/seed-kh-backfill.mjs)
- [src/lib/kh-backfill-core.mjs](file://src/lib/kh-backfill-core.mjs)
- [scripts/staging-sink.mjs](file://scripts/staging-sink.mjs)
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [strapi/config/database.ts](file://strapi/config/database.ts)
- [strapi/package.json](file://strapi/package.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción
Este documento describe cómo construir, desplegar y operar el sistema formado por dos servicios independientes: un BFF Astro 7 en modo servidor (SSR con adaptador `@astrojs/node`) y un Strapi 5 sobre PostgreSQL, ambos accesibles a través de nginx. El objetivo es proporcionar una guía operativa completa para entornos staging y producción, incluyendo construcción de imágenes, variables de entorno, puertos internos, arranque de procesos, health checks, logs, métricas recomendadas, procedimientos de despliegue, backfill, reconciliación y recuperación ante fallos.

El sistema no debe tratarse como una única aplicación; cada servicio tiene su propio ciclo de vida, configuración y superficie de operación. La autenticación también opera en dos planos separados: sesión de operador y acceso de estudiante. Los archivos privados no tienen URLs públicas directas y solo se exponen mediante endpoints del BFF con control de acceso.

## Estructura del proyecto
La raíz contiene el BFF Astro, su Dockerfile de producción, configuración de nginx y scripts operativos. El directorio `strapi` contiene el CMS Strapi v5 con su propio Dockerfile, configuración de base de datos y servidor, y scripts de seed. `docker-compose.staging.yml` orquesta los servicios de staging: base de datos PostgreSQL, Redis, sink de pruebas, Strapi y la aplicación Astro.

```mermaid
graph TB
Nginx["Nginx<br/>puerto 80"] --> Astro["BFF Astro SSR<br/>node ./dist/server/entry.mjs<br/>puerto interno 4328"]
Nginx --> StrapiAdmin["Strapi Admin y rutas internas<br/>proxy a formacion_strapi:1337"]
Astro --> StrapiAPI["Strapi API<br/>http://formacion_staging_strapi:1337"]
Astro --> Redis["Redis<br/>redis://formacion_staging_redis:6379/1"]
Astro --> PrivateFiles["Archivos privados<br/>/app/private-files"]
StrapiAPI --> Postgres["PostgreSQL<br/>formacion_staging_db:5432"]
Nginx --> Sink["Staging Sink<br/>SMTP + HTTP simulador<br/>puerto 8025"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Componentes principales
- **BFF Astro**: construye un servidor Node con `output: server` y adaptador `@astrojs/node` en modo standalone. Expone `/api/health`, gestiona sesiones de operador, integra con Strapi vía token, usa Redis para caché y degradación silenciosa, y sirve contenido privado mediante ACL.
- **Strapi**: compila el panel admin con heap ampliado, copia esquemas JSON necesarios y expone la API REST y el panel admin en puerto 1337. Configura conexión a PostgreSQL y opciones de proxy.
- **Nginx**: actúa como puerta de entrada, aplica cabeceras de seguridad, rate limiting, bloquea rutas sensibles de Strapi, redirige al backend Astro y al panel Strapi, y gestiona gzip y cacheo.
- **Health check**: el endpoint `/api/health` verifica Strapi y Redis; Strapi es requerido para datos, Redis degrada silenciosamente.
- **Backfill y reconciliación**: `scripts/seed-kh-backfill.mjs` planifica y ejecuta migraciones desde programas históricos hacia recursos, versiones, ofertas y relaciones, con soporte de dry-run, reporte, rollback por batch y saneamiento opcional de ediciones.
- **Sink de staging**: `scripts/staging-sink.mjs` simula SMTP, webhooks n8n y un simulador determinista de reservas para pruebas sin dependencias externas.

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [src/lib/kh-backfill-core.mjs:1-175](file://src/lib/kh-backfill-core.mjs#L1-L175)
- [scripts/staging-sink.mjs:1-200](file://scripts/staging-sink.mjs#L1-L200)

## Vista general de la arquitectura
El flujo de tráfico comienza en nginx, que enruta salud, administración y contenido público. Las rutas generales van al BFF Astro, que renderiza SSR y llama a Strapi cuando necesita datos persistentes. Strapi accede a PostgreSQL. Redis proporciona caché y degradación silenciosa si falla. Los archivos privados residen fuera de las rutas públicas y son servidos por el BFF tras validación.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant Strapi as "Strapi API"
participant Redis as "Redis"
participant DB as "PostgreSQL"
Cliente->>Nginx : GET /api/health
Nginx->>Astro : Proxy a /api/health
Astro->>Strapi : GET /_health
Strapi-->>Astro : OK o error
Astro->>Redis : pingRedis()
Redis-->>Astro : PONG o error
Astro-->>Nginx : {ok, strapi, redis, timestamp}
Nginx-->>Cliente : 200 o 503
Note over Astro,DB : Flujo normal de datos
Cliente->>Nginx : GET /aula/[programa]/[leccion]
Nginx->>Astro : Proxy SSR
Astro->>Strapi : GET /api/... con Authorization Bearer
Strapi->>DB : Consulta SQL
DB-->>Strapi : Datos
Strapi-->>Astro : Respuesta JSON
Astro-->>Nginx : HTML renderizado
Nginx-->>Cliente : Página SSR
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Análisis detallado por componente

### Construcción y ejecución del BFF Astro
El Dockerfile de producción usa una etapa de build con `node:26-alpine`, instala dependencias, construye con `npm run build` y elimina dependencias de desarrollo. La etapa final copia `dist`, `node_modules`, `public` y configuraciones de nginx, crea usuarios y directorios privados, asigna capacidades para escuchar puertos bajos y define un script de inicio que arranca el servidor Astro en segundo plano y luego ejecuta nginx.

Variables clave:
- `HOST=127.0.0.1` y `PORT=4328` para el proceso Node.
- `STAGING_NOINDEX=1` activa cabeceras anti-indexado en staging.
- `APP_URL` define el sitio base.
- `NODE_ENV=production`.

Puertos:
- Expose 80 para nginx.
- Proceso Astro escucha internamente en 4328.

Arranque:
- `/start.sh` prepara directorios, aplica configuración de robots según entorno, inicia Astro y luego nginx.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Construcción y ejecución de Strapi
El Dockerfile de Strapi instala dependencias, construye el panel admin con heap ampliado, copia archivos JSON de esquemas y componentes a `dist/src`, expone el puerto 1337 y ejecuta `npm run start`.

Configuración crítica:
- `strapi/config/server.ts`: host, puerto, claves de app, URL base y proxy activado.
- `strapi/config/database.ts`: cliente postgres, pool, SSL y credenciales por variables de entorno.
- `strapi/package.json`: scripts `develop`, `start`, `build` y engine de Node.

Puertos:
- 1337 expuesto para la API y el panel admin.

**Fuentes de sección**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

### Orquestación de staging
`docker-compose.staging.yml` define:
- Base de datos PostgreSQL con healthcheck `pg_isready`.
- Redis con healthcheck `redis-cli ping`.
- Sink de staging con mapeo de puerto local `127.0.0.1:8029:8025`.
- Strapi con volúmenes para uploads y archivos privados, variables de entorno para tokens, secretos y URLs, y dependencia saludable sobre la base de datos.
- Aplicación Astro con volúmenes compartidos, variables de entorno para caché, cookies, HMAC, SSO, SMTP, Qdrant y límites de memoria.

Redes:
- `formacion_staging_net` bridge.
- `negocio_negocio_default` externa para integración con otros servicios.

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

### Health check y observabilidad
El endpoint `/api/health` realiza llamadas paralelas a Strapi y Redis. Si Strapi responde correctamente, el estado es `ok=true`; Redis puede fallar sin afectar la disponibilidad percibida. El código devuelve un JSON con campos `ok`, `service`, `strapi`, `redis` y `timestamp`, más cabeceras `Content-Type` y `Cache-Control: no-store`.

Métricas recomendadas:
- Latencia del endpoint `/api/health`.
- Estado de Strapi y Redis.
- Tasa de errores 5xx en nginx.
- Uso de memoria y CPU de los contenedores.
- Longitud de cola de mensajes SMTP capturados por el sink.
- Eventos n8n recibidos y firmas válidas.

Logs:
- Logs de nginx en `/var/log/nginx`.
- Logs de Node/Astro en stdout/stderr del contenedor.
- Logs de Strapi en su salida estándar.
- Mensajes SMTP y eventos n8n consultables vía el sink.

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [scripts/staging-sink.mjs:1-200](file://scripts/staging-sink.mjs#L1-L200)

### Backfill y reconciliación
`scripts/seed-kh-backfill.mjs` implementa:
- Parseo de argumentos: `--dry-run`, `--batch-id`, `--rollback-batch`, `--report`, `--sanitize-editions`, `--env-file`.
- Carga de variables desde archivo `.env` local.
- Conexión a Strapi mediante token y base URL.
- Planificación basada en `buildBackfillPlan` de `kh-backfill-core.mjs`.
- Creación de recursos, versiones, ofertas y relaciones con trazabilidad por `batch_id`.
- Diagnóstico de ediciones y saneamiento opcional.
- Rollback por batch eliminando entidades marcadas.

Flujo algorítmico:

```mermaid
flowchart TD
Inicio(["Inicio del script"]) --> LeerArgs["Leer argumentos y entorno"]
LeerArgs --> TokenOK{"¿STRAPI_TOKEN presente?"}
TokenOK --> |No| ErrorToken["Error: falta token"]
TokenOK --> |Sí| CargarEnv["Cargar STAGING_ENV_FILE"]
CargarEnv --> Conectar["Conectar a Strapi"]
Conectar --> Planificar["buildBackfillPlan(programas, ediciones)"]
Planificar --> IterarRecursos["Iterar recursos planificados"]
IterarRecursos --> CrearOActualizar["Crear recurso/version/oferta/relación"]
CrearOActualizar --> DiagnósticoEdiciones["Diagnóstico de ediciones"]
DiagnósticoEdiciones --> Saneamiento{"--sanitize-editions?"}
Saneamiento --> |Sí| AplicarCambios["Patch de estado y slugs verificados"]
Saneamiento --> |No| Reporte["Generar reporte JSON"]
AplicarCambios --> Reporte
Reporte --> Fin(["Fin o rollback por batch"])
```

**Fuentes del diagrama**
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [src/lib/kh-backfill-core.mjs:1-175](file://src/lib/kh-backfill-core.mjs#L1-L175)

**Fuentes de sección**
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [src/lib/kh-backfill-core.mjs:1-175](file://src/lib/kh-backfill-core.mjs#L1-L175)

### Seguridad perimetral y control de acceso
Nginx aplica:
- Cabeceras de seguridad desde `security-headers.conf`.
- Rate limiting global y específico para magic link.
- Bloqueo de rutas administrativas sensibles de Strapi.
- Bloqueo estricto de descargables privados y rutas `/private-files` y `/app/private-files`.
- Proxy al panel admin con timeouts ampliados y cabeceras de forwarded.
- Cacheo inmutable para `/uploads`.

El BFF gestiona autenticación de operadores con bcrypt y Redis, usando cookies específicas por entorno. Los archivos privados no tienen URLs públicas directas; solo se exponen mediante endpoints del BFF con ACL.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

### Integración HMAC y sincronización de reservas
Las integraciones entre servicios firman solicitudes canónicas mediante HMAC con skew temporal. Las variables implicadas incluyen secretos de reservas, SSO y caché. El sink de staging captura webhooks n8n y mensajes SMTP, permitiendo verificación determinista en pruebas.

**Fuentes de sección**
- [scripts/staging-sink.mjs:1-200](file://scripts/staging-sink.mjs#L1-L200)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

## Análisis de dependencias
El BFF depende de Strapi para datos persistentes y de Redis para caché. Strapi depende de PostgreSQL. Nginx depende de ambos servicios para enrutar tráfico. El sink de staging es independiente y se usa para pruebas.

```mermaid
graph LR
Astro["BFF Astro"] --> Strapi["Strapi API"]
Astro --> Redis["Redis"]
Strapi --> Postgres["PostgreSQL"]
Nginx["Nginx"] --> Astro
Nginx --> Strapi
StagingSink["Staging Sink"] -.->|"SMTP + Webhooks"| Astro
```

**Fuentes del diagrama**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Consideraciones de rendimiento
- **Nginx**: gzip activo con nivel 6 y tipos optimizados; rate limiting protege contra abuso; cacheo inmutable para activos públicos.
- **Astro**: servidor standalone con Node >= 26; límite de memoria 512M en staging; tiempo de arranque protegido por sleep antes de iniciar nginx.
- **Strapi**: heap de 4 GB para build del admin; pool de conexiones configurable; timeout de lectura amplio para admin.
- **Redis**: reintentos limitados y degradación silenciosa; patrón de invalidación por prefijo.
- **Escalabilidad horizontal**: duplicar contenedores de Astro detrás de un balanceador externo; compartir volúmenes de archivos privados con almacenamiento persistente; usar Redis compartido; asegurar consistencia de caché mediante invalidación por patrón.
- **Reinicios seguros**: nginx mantiene conexiones existentes mientras el nuevo contenedor Astro alcanza `/api/health`; aplicar rolling update con healthcheck.
- **Migraciones de base de datos**: ejecutar cambios de esquema en Strapi antes de promover la imagen; validar con healthcheck de PostgreSQL; mantener backups antes de backfills masivos.
- **Rotación de logs**: configurar rotación de logs de nginx y contenedores; centralizar en sistema de logging; limpiar mensajes del sink periódicamente.
- **Alertas operativas**: alertar sobre estado 503 de `/api/health`, errores de Strapi, caída de Redis, crecimiento de cola SMTP y eventos n8n sin firma válida.

## Guía de resolución de problemas
- **Health check falla**: verificar conectividad a Strapi y Redis; revisar logs de contenedores; confirmar que `STRAPI_URL` y `REDIS_URL` apuntan a servicios sanos.
- **Acceso denegado a rutas privadas**: confirmar que nginx bloquea `/private-files` y `/app/private-files`; verificar ACL en endpoints del BFF.
- **Backfill incompleto**: revisar reporte JSON generado; ejecutar con `--dry-run` primero; usar `--rollback-batch` para revertir cambios por batch.
- **Sincronización de reservas**: inspeccionar `/smtp/messages` y `/n8n/events` del sink; validar firmas HMAC y skews temporales.
- **Problemas de sesión de operador**: verificar cookies `formacion_staging_op_session`, hash de contraseña y roles derivados de gobernanza.
- **Errores de subida de archivos**: confirmar volúmenes `formacion_staging_uploads` y `formacion_staging_private_files`; revisar permisos de usuario `astro`.

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)
- [scripts/staging-sink.mjs:1-200](file://scripts/staging-sink.mjs#L1-L200)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Conclusión
El sistema combina un BFF Astro SSR y un Strapi CMS bajo nginx, con Redis y PostgreSQL como dependencias críticas. La operación requiere atención a health checks, variables de entorno, límites de recursos y seguridad perimetral. Los procedimientos de backfill y reconciliación están diseñados para ser trazables, reversibles y verificables mediante reportes y dry-runs. Para producción, se recomienda escalabilidad horizontal, reinicios seguros basados en healthchecks, migraciones de base de datos validadas, rotación de logs y alertas operativas centradas en disponibilidad y seguridad.

## Apéndices

### Procedimientos de despliegue de staging
1. Asegurar variables de entorno en archivo `.env` o entorno del sistema: `STAGING_DB_PASSWORD`, `STAGING_APP_KEYS`, `STAGING_API_TOKEN_SALT`, `STAGING_ADMIN_JWT_SECRET`, `STAGING_TRANSFER_TOKEN_SALT`, `STAGING_JWT_SECRET`, `STAGING_ENCRYPTION_KEY`, `STAGING_CACHE_SECRET`, `STAGING_RESERVAS_SYNC_TOKEN`, `STAGING_STRAPI_TOKEN`, `STAGING_ADMIN_PASS_HASH`, `STAGING_OPERADORES_JSON`, `QDRANT_API_KEY`.
2. Ejecutar `docker compose -f docker-compose.staging.yml up -d --build`.
3. Verificar healthchecks de PostgreSQL, Redis, Strapi y aplicación.
4. Acceder a `http://127.0.0.1:4338` para el portal y `http://127.0.0.1:1351/admin` para el panel Strapi.
5. Validar `/api/health` y logs de nginx.

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

### Procedimientos de despliegue de producción
1. Construir imágenes con `node:26-alpine` y `npm ci`/`npm run build`.
2. Publicar imágenes en registro seguro.
3. Desplegar nginx con `nginx.conf` y `security-headers.conf`.
4. Desplegar Strapi con variables de producción y base de datos segura.
5. Desplegar BFF Astro con `HOST=127.0.0.1`, `PORT=4328` y `STAGING_NOINDEX` desactivado.
6. Aplicar healthchecks y monitoreo.
7. Promover cambios con rolling update y validación de `/api/health`.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### Recuperación ante fallos
- **Caída de Redis**: el BFF continúa sirviendo contenido sin caché; restaurar Redis y repoblar caché mediante invalidación por patrón.
- **Caída de Strapi**: el health check devuelve 503; restaurar Strapi y base de datos; revalidar integridad de datos con backfill en dry-run.
- **Corrupción de estado del sink**: reiniciar contenedor; el estado temporal se recarga desde archivo JSON si existe.
- **Backfall fallido**: revisar reporte JSON; ejecutar rollback por batch; corregir origen de datos y reintentar.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [scripts/staging-sink.mjs:1-200](file://scripts/staging-sink.mjs#L1-L200)
- [scripts/seed-kh-backfill.mjs:1-382](file://scripts/seed-kh-backfill.mjs#L1-L382)