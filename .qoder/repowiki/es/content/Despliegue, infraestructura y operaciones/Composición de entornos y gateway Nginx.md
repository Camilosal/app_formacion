# Composición de entornos y gateway Nginx

<cite>
**Archivos referenciados en este documento**
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [nginx.conf](file://nginx.conf)
- [security-headers.conf](file://nginx/security-headers.conf)
- [Dockerfile](file://Dockerfile)
- [health.ts](file://src/pages/api/health.ts)
- [redis.ts](file://src/lib/redis.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [staging-sink.mjs](file://scripts/staging-sink.mjs)
</cite>

## Índice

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

Este documento describe la capa perimetral del entorno `staging` del sistema de formación: el archivo de composición `docker-compose.staging.yml`, el gateway `nginx.conf`, el health check esperado por el orquestador y el servicio auxiliar `scripts/staging-sink.mjs`. El objetivo es que un operador pueda levantar, verificar, aislar, probar y restaurar el entorno sin asumir que todo forma parte de una única aplicación.

El sistema se compone de dos despliegues separados:

- Un BFF Astro 7 con servidor SSR bajo Node, construido desde el `Dockerfile` raíz.
- Strapi 5 sobre PostgreSQL, con su propio `Dockerfile` dentro de `strapi/`.

Ambos están detrás de un contenedor Nginx que actúa como puerta única para el tráfico externo. En `staging`, los datos, sesiones, claves y caché deben estar aislados del resto del ecosistema mediante nombres de base de datos, prefijos de Redis, cookies y secretos específicos.

## Estructura del proyecto

La configuración operativa relevante reside en cuatro archivos:

| Archivo | Responsabilidad |
|---|---|
| `docker-compose.staging.yml` | Define servicios, redes, volúmenes, variables de entorno, health checks y puertos expuestos del entorno `staging`. |
| `nginx.conf` | Configura el proxy inverso, rate limiting, bloqueo de rutas sensibles, cabeceras de seguridad y redirección a Astro o Strapi Admin. |
| `nginx/security-headers.conf` | Cabeceras de seguridad aplicadas por Nginx al tráfico perimetral. |
| `Dockerfile` | Construye la imagen del BFF Astro, copia las configuraciones de Nginx, prepara directorios privados y define el proceso principal. |
| `src/pages/api/health.ts` | Health check esperado por el orquestador y por el `HEALTHCHECK` del contenedor. |
| `scripts/staging-sink.mjs` | Servicio auxiliar de staging que simula reservas, captura correos SMTP y eventos n8n. |

```mermaid
graph TB
Cliente["Cliente o herramienta de verificación"] --> Gateway["Nginx<br/>puerto 80"]
Gateway --> BFF["BFF Astro<br/>127.0.0.1:4328"]
Gateway --> StrapiAdmin["Strapi Admin<br/>formacion_strapi:1337"]
BFF --> StrapiAPI["Strapi API<br/>formacion_staging_strapi:1337"]
BFF --> Redis["Redis<br/>formacion_staging_redis:6379"]
BFF --> Sink["Staging sink<br/>formacion_staging_sink:8025"]
StrapiAPI --> Postgres["PostgreSQL<br/>formacion_staging_db:5432"]
BFF --> VolPrivado["Volúmenes<br/>private-files"]
StrapiAPI --> VolPrivado
StrapiAPI --> VolUploads["Volúmenes<br/>public/uploads"]
```

**Fuentes del diagrama**
- [docker-compose.staging.yml:4-159](file://docker-compose.staging.yml#L4-L159)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

## Componentes principales

### Servicio `formacion_staging_db`

Es una instancia PostgreSQL 16 Alpine con nombre explícito `formacion_staging`, usuario `formacion_stg_user` y contraseña provista por la variable `STAGING_DB_PASSWORD`. Los datos viven en el volumen `formacion_staging_pgdata`. El health check usa `pg_isready` con usuario y base de datos explícitos.

### Servicio `formacion_staging_redis`

Es una instancia Redis 7 Alpine. No expone puertos al host; solo es accesible por nombre dentro de la red `formacion_staging_net`. El health check ejecuta `redis-cli ping`.

### Servicio `formacion_staging_strapi`

Se construye desde `./strapi/Dockerfile`. Escucha internamente en `1337` y queda expuesto al host únicamente como `127.0.0.1:1351:1337`. Usa la misma base de datos `formacion_staging` y comparte el volumen `formacion_staging_private_files` con el BFF. Las claves de firma, JWT, tokens y cifrado provienen de variables `STAGING_*`. La URL pública declarada es `http://127.0.0.1:4338`, lo que indica que el acceso real debe pasar por Nginx.

### Servicio `formacion_staging_app`

Es el BFF Astro. Expone `127.0.0.1:4338:80` y escucha internamente en `4328`. Conecta a Strapi por nombre de servicio, a Redis con prefijo `frm_stg:` y a `formacion_staging_sink` para reservas, SMTP y webhooks. Comparte `formacion_staging_private_files` con Strapi.

### Servicio `formacion_staging_sink`

Contenedor `node:26-alpine` que ejecuta `scripts/staging-sink.mjs`. Expone `127.0.0.1:8029:8025` y responde `/health` para su propio health check. Simula endpoints de reservas, captura mensajes SMTP y eventos n8n, y mantiene estado temporal en memoria con persistencia opcional en un archivo de estado.

### Redes y volúmenes

La red `formacion_staging_net` conecta todos los servicios internos. El BFF también se adjunta a la red externa `negocio_negocio_default`, permitiendo comunicación con otros servicios del entorno `negocio`. Los volúmenes son:

| Volumen | Uso |
|---|---|
| `formacion_staging_pgdata` | Base de datos PostgreSQL de staging. |
| `formacion_staging_uploads` | Activos públicos de Strapi. |
| `formacion_staging_private_files` | Archivos privados compartidos entre Strapi y el BFF. |

**Fuentes de sección**
- [docker-compose.staging.yml:4-170](file://docker-compose.staging.yml#L4-L170)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "Puerta perimetral"
Nginx["nginx.conf<br/>puerto 80"]
Seguridad["security-headers.conf"]
end
subgraph "Entorno formacion_staging"
App["BFF Astro<br/>127.0.0.1:4328"]
Strapi["Strapi 5<br/>127.0.0.1:1351<br/>interior:1337"]
Postgres["PostgreSQL<br/>interior:5432"]
Redis["Redis<br/>interior:6379"]
Sink["Staging sink<br/>127.0.0.1:8029<br/>interior:8025"]
end
subgraph "Persistencia"
PgData["formacion_staging_pgdata"]
Uploads["formacion_staging_uploads"]
PrivateFiles["formacion_staging_private_files"]
end
Nginx --> App
Nginx --> Strapi
Nginx --> Seguridad
App --> Strapi
App --> Redis
App --> Sink
Strapi --> Postgres
Strapi --> PrivateFiles
Strapi --> Uploads
App --> PrivateFiles
Postgres --> PgData
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:4-170](file://docker-compose.staging.yml#L4-L170)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

## Análisis detallado por componente

### docker-compose.staging.yml

El archivo define el nombre del compose como `formacion_staging`, lo que aísla los recursos Docker de otros proyectos. Cada servicio tiene `restart: unless-stopped`, excepto cuando se requiere control manual durante pruebas dirigidas.

#### Puertos expuestos

| Servicio | Puerto interno | Exposición | Propósito |
|---|---:|---|---|
| `formacion_staging_strapi` | `1337` | `127.0.0.1:1351:1337` | Acceso local al panel y API interna de Strapi. |
| `formacion_staging_app` | `80` | `127.0.0.1:4338:80` | Portal público y APIs del BFF. |
| `formacion_staging_sink` | `8025` | `127.0.0.1:8029:8025` | SMTP y HTTP de staging sink. |

PostgreSQL y Redis no exponen puertos al host. Esto reduce la superficie de ataque y obliga a usar la red interna o el gateway Nginx.

#### Variables de entorno clave

Las variables `STAGING_*` permiten cambiar secretos, tokens y URLs sin modificar el archivo de composición. Algunos valores importantes son:

| Variable | Servicio | Comportamiento esperado |
|---|---|---|
| `STAGING_DB_PASSWORD` | PostgreSQL y Strapi | Contraseña de `formacion_stg_user`. |
| `STAGING_APP_KEYS` | Strapi | Claves de firma de sesión y contenido. |
| `STAGING_API_TOKEN_SALT` | Strapi | Sal de tokens de API. |
| `STAGING_ADMIN_JWT_SECRET` | Strapi | Firma del token de administrador. |
| `STAGING_TRANSFER_TOKEN_SALT` | Strapi | Sal de transfer tokens. |
| `STAGING_JWT_SECRET` | Strapi | Firma JWT genérica. |
| `STAGING_ENCRYPTION_KEY` | Strapi | Cifrado de campos sensibles. |
| `STAGING_STRAPI_TOKEN` | BFF | Token para llamadas internas a Strapi. |
| `STAGING_CACHE_SECRET` | BFF y Strapi | Firma de invalidación de caché. |
| `STAGING_RESERVAS_SYNC_TOKEN` | BFF y Strapi | Token de sincronización con staging sink. |
| `STAGING_RESERVAS_HMAC_SECRET` | BFF | Firma HMAC de integración de reservas. |
| `STAGING_IWAGRANJA_SSO_SECRET` | BFF | SSO con Iwagé. |
| `STAGING_RESERVAS_SSO_SECRET` | BFF | SSO de reservas. |
| `STAGING_ADMIN_PASS_HASH` | BFF | Hash bcrypt del operador de staging. |
| `STAGING_OPERADORES_JSON` | BFF | Operadores y roles. |
| `QDRANT_API_KEY` | BFF | Clave opcional de Qdrant. |

#### Aislamiento de datos y sesiones

El aislamiento se logra con tres mecanismos combinados:

1. **Base de datos exclusiva**: `POSTGRES_DB=formacion_staging` y `DATABASE_NAME=formacion_staging`.
2. **Prefijo de caché exclusivo**: `REDIS_KEY_PREFIX=frm_stg:`.
3. **Cookies exclusivas**: `PORTAL_COOKIE_NAME=formacion_staging_session` y `ADMIN_COOKIE_NAME=formacion_staging_op_session`.

Esto permite ejecutar otro entorno paralelo sin compartir sesiones ni caché. Para promover o restaurar un entorno aislado, el operador debe considerar:

- Promover significa copiar datos de staging hacia un destino más estable, asegurando que las claves, tokens y prefijos no entren en conflicto con producción.
- Restaurar implica reutilizar el volumen `formacion_staging_pgdata` o reconstruirlo desde un dump generado desde ese entorno.
- Al restaurar, las sesiones de usuario y operador no deben mezclarse con otros entornos porque usan nombres de cookie distintos.
- Las firmas HMAC y JWT dependen de las variables `STAGING_*`; si se cambian, las sesiones y tokens existentes pierden validez.

```mermaid
flowchart TD
Inicio["Levantar staging"] --> Base["Iniciar PostgreSQL"]
Base --> Redis["Iniciar Redis"]
Redis --> Strapi["Iniciar Strapi"]
Strapi --> App["Iniciar BFF Astro"]
App --> Health["Verificar /api/health"]
Health --> Ok{"Strapi disponible?"}
Ok --> |Sí| Listo["Entorno operativo"]
Ok --> |No| Degradado["Respuesta 503 parcial"]
Degradado --> Investigar["Revisar logs de Strapi y conexión"]
```

**Fuentes del diagrama**
- [docker-compose.staging.yml:83-151](file://docker-compose.staging.yml#L83-L151)
- [health.ts:5-24](file://src/pages/api/health.ts#L5-L24)

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

### nginx.conf

Nginx es la única entrada visible para el tráfico externo. El bloque `upstream astro_backend` apunta a `127.0.0.1:4328`, que es el puerto interno del BFF Astro.

#### Proxy inverso

| Ruta | Destino | Observación |
|---|---|---|
| `/api/health` | BFF | Sin cache ni rate limit global. |
| `/admin` | `formacion_strapi:1337` | Requiere cabeceras de upgrade para WebSocket. |
| `/content-manager`, `/upload`, `/i18n`, `/email` | `formacion_strapi:1337` | Rutas requeridas por Strapi v5. |
| `/uploads` | `formacion_strapi:1337` | Activos públicos con caché de 30 días. |
| `/` | BFF | Tráfico general con rate limit. |

#### Rate limiting

Hay dos zonas definidas:

| Zona | Límite | Aplicación |
|---|---|---|
| `general` | 300 solicitudes por minuto | Ubicación `/`. |
| `auth_magic` | 20 solicitudes por minuto | `/api/auth/magic-request`. |

La zona general permite un burst de 60 sin retraso inmediato. La zona de autenticación mágica permite un burst de 10 sin retraso inmediato.

#### Bloqueo de rutas sensibles

Nginx devuelve `403` para:

- `/(users-permissions|content-type-builder)(/|$)`
- `/uploads/privado`
- `/private-files`
- `/app/private-files`

Esto protege rutas administrativas de Strapi y evita exposición directa de activos privados.

#### Exclusiones de archivos privados

Los paths `/uploads/privado`, `/private-files` y `/app/private-files` están bloqueados antes de llegar a cualquier backend. Los archivos privados residen en `strapi/private-files/` y solo deben accederse mediante endpoints del BFF con ACL. No existen URLs públicas directas a ese contenido.

#### Cabeceras de seguridad

El archivo incluye `security-headers.conf`, que añade cabeceras como `X-Frame-Options`, `X-Content-Type-Options`, `X-XSS-Protection`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` y `Content-Security-Policy`. El bloque `/admin` excluye este include para evitar doble política CSP.

#### Redirección de certificados

El bloque actual escucha solo en `listen 80`. La redirección HTTPS debe implementarse en el nivel superior del servidor o en el balanceador anterior a Nginx. Si se añade un bloque `server` con `listen 443 ssl`, debe mantener `set_real_ip_from` y las reglas de bloqueo perimetral.

```mermaid
flowchart TD
Entrada["Tráfico entrante por puerto 80"] --> Salud["/api/health"]
Entrada --> Admin["/admin"]
Entrada --> Privado["/uploads/privado, /private-files, /app/private-files"]
Entrada --> SubAdmin["/content-manager, /upload, /i18n, /email"]
Entrada --> Magic["/api/auth/magic-request"]
Entrada --> General["/"]
Salud --> BFF["BFF Astro"]
Admin --> Strapi["Strapi Admin"]
SubAdmin --> Strapi
Magic --> BFF
General --> BFF
Privado --> Rechazo["403 prohibido"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

### src/pages/api/health.ts

Este endpoint es el health check esperado por el orquestador y por el `HEALTHCHECK` del contenedor. Ejecuta en paralelo:

- `strapiHealth()`, que consulta `${STRAPI_URL}/_health`.
- `pingRedis()`, que intenta `PING` contra Redis.

El resultado `ok` depende exclusivamente de Strapi. Redis se degrada silenciosamente: si no está disponible, `redisOk` puede ser falso, pero `ok` sigue siendo verdadero mientras Strapi responda correctamente.

#### Códigos HTTP esperados

| Condición | Código | Contenido esperado |
|---|---:|---|
| Strapi disponible | `200` | `ok=true`, `service=app_formacion`, `strapi=true`, `redis=true` o `false`, `timestamp`. |
| Strapi indisponible | `503` | `ok=false`, `strapi=false`, `redis` según disponibilidad. |
| Redis indisponible | `200` | `ok=true`, `strapi=true`, `redis=false`. |

El header `Cache-Control` es `no-store`, evitando que un proxy intermedio sirva un estado obsoleto.

```mermaid
sequenceDiagram
participant Orquestador as "Orquestador"
participant Nginx as "Nginx"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant Redis as "Redis"
Orquestador->>Nginx : GET /api/health
Nginx->>BFF : proxy_pass http : //astro_backend
BFF->>Strapi : GET /_health
BFF->>Redis : PING
Strapi-->>BFF : respuesta
Redis-->>BFF : PONG o error
BFF-->>Nginx : 200 o 503
Nginx-->>Orquestador : Estado final
```

**Fuentes del diagrama**
- [health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

**Fuentes de sección**
- [health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### scripts/staging-sink.mjs

El servicio `staging-sink` es un simulador determinista para pruebas de staging. Escucha en dos puertos:

| Protocolo | Puerto | Propósito |
|---|---:|---|
| HTTP | `8025` | Health, reservas, n8n, mensajes SMTP. |
| SMTP | `1025` | Captura de correos enviados por el BFF. |

#### Endpoints HTTP relevantes

| Método | Ruta | Comportamiento |
|---|---|---|
| `GET` | `/health` | Devuelve `ok=true` y `service=formacion_staging_sink`. |
| `GET` | `/smtp/messages` | Lista mensajes SMTP capturados. |
| `DELETE` | `/smtp/messages` | Limpia mensajes capturados. |
| `POST` | `/n8n/webhook` | Captura evento n8n. |
| `GET` | `/n8n/events` | Lista eventos capturados. |
| `DELETE` | `/n8n/events` | Limpia eventos capturados. |
| `POST` | `/reservas/api/admin/recursos/sync` | Registra recurso y genera slots si aplica. |
| `GET` | `/reservas/api/disponibilidad` | Devuelve slots disponibles. |
| `GET` | `/reservas/api/admin/recursos/synced` | Lista recursos sincronizados. |
| `POST` | `/reservas/api/clientes/asegurar-formacion` | Simula cliente sandbox. |
| `POST` | `/reservas/api/ordenes` | Crea orden sandbox. |
| `POST` | `/reservas/api/reservas` | Reserva slot sandbox. |

#### Drenaje de tráfico y pruebas dirigidas

Para drenar tráfico o realizar pruebas dirigidas:

1. Levantar el contenedor `formacion_staging_sink`.
2. Verificar salud con `GET http://127.0.0.1:8029/health`.
3. Sincronizar un recurso con `POST /reservas/api/admin/recursos/sync`.
4. Consultar disponibilidad con `GET /reservas/api/disponibilidad?recurso=<slug>`.
5. Crear una orden o reserva con los endpoints correspondientes.
6. Inspeccionar resultados en `/smtp/messages` o `/n8n/events`.
7. Limpiar estado con los métodos `DELETE` correspondientes.

El servicio mantiene un límite de 200 elementos por lista y guarda estado temporal en un archivo definido por `SINK_STATE_FILE`.

```mermaid
flowchart TD
Prueba["Prueba dirigida"] --> Sync["POST /reservas/api/admin/recursos/sync"]
Sync --> Disponibilidad["GET /reservas/api/disponibilidad"]
Disponibilidad --> Orden["POST /reservas/api/ordenes"]
Orden --> Reserva["POST /reservas/api/reservas"]
Reserva --> Inspeccionar["GET /smtp/messages o /n8n/events"]
Inspeccionar --> Limpiar["DELETE /smtp/messages o /n8n/events"]
```

**Fuentes del diagrama**
- [staging-sink.mjs:158-310](file://scripts/staging-sink.mjs#L158-L310)

**Fuentes de sección**
- [staging-sink.mjs:1-318](file://scripts/staging-sink.mjs#L1-L318)

### Dockerfile del BFF

El `Dockerfile` raíz construye el BFF Astro y empaqueta Nginx en la misma imagen. Copia `nginx/security-headers.conf` a `/etc/nginx/snippets/security-headers.conf` y `nginx.conf` a `/etc/nginx/http.d/default.conf`.

El script de inicio:

1. Crea directorios privados.
2. Asigna permisos a `astro:astro`.
3. Genera `/etc/nginx/snippets/staging-robots.conf` según `STAGING_NOINDEX`.
4. Inicia el servidor Astro en `127.0.0.1:4328`.
5. Espera brevemente.
6. Ejecuta Nginx en primer plano.

El `HEALTHCHECK` del contenedor llama a `http://127.0.0.1/api/health`.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

## Análisis de dependencias

```mermaid
graph LR
Nginx["nginx.conf"] --> Astro["BFF Astro"]
Nginx --> Strapi["Strapi Admin"]
Astro --> StrapiAPI["Strapi API"]
Astro --> Redis["Redis"]
Astro --> Sink["Staging sink"]
StrapiAPI --> Postgres["PostgreSQL"]
StrapiAPI --> Private["Private files"]
Astro --> Private
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:51-159](file://docker-compose.staging.yml#L51-L159)

### Acoplamiento y cohesión

- Nginx acopla rutas específicas a Strapi Admin y al BFF. Cambios en el path de administración requieren actualizar `nginx.conf`.
- El BFF depende de Strapi, Redis y staging sink. Si Strapi falla, el health check devuelve `503`.
- Redis es un componente degradable: su fallo no invalida `ok` en `/api/health`.
- Staging sink es opcional para operaciones normales, pero necesario para pruebas de reservas y observabilidad de correo.

### Dependencias externas

- `QDRANT_URL` y `QDRANT_COLLECTION` apuntan a un servicio externo o compartido.
- `WOMPI_ENV=sandbox` indica integración de pago en modo sandbox.
- `SMTP_HOST=formacion_staging_sink` envía correos al servicio local de staging.

**Fuentes de sección**
- [docker-compose.staging.yml:62-144](file://docker-compose.staging.yml#L62-L144)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Consideraciones de rendimiento

- Nginx activa gzip con nivel `6` y longitud mínima `256`.
- El bloque `/uploads` establece caché público e inmutable por 30 días.
- El bloque `/admin` desactiva caché explícitamente.
- Strapi tiene límite de memoria `1536M`.
- El BFF tiene límite de memoria `512M`.
- El health check de Strapi tiene `start_period=60s`, útil tras reinicios largos.
- El rate limit general es moderado; aumentarlo solo después de medir picos reales.
- Redis usa reintentos limitados y degradación silenciosa para evitar bloqueos en cascada.

[Esta sección ofrece orientación general sin analizar líneas específicas de código.]

## Guía de resolución de problemas

### Levantar staging

```bash
docker compose -f docker-compose.staging.yml up -d
```

### Verificar salud

```bash
curl -s http://127.0.0.1:4338/api/health | jq
```

Si Strapi no responde, espera el `start_period` y revisa logs de Strapi. Si Redis no responde, el health check sigue devolviendo `200` siempre que Strapi esté bien.

### Reiniciar servicios individuales

```bash
docker compose -f docker-compose.staging.yml restart formacion_staging_app
docker compose -f docker-compose.staging.yml restart formacion_staging_strapi
docker compose -f docker-compose.staging.yml restart formacion_staging_db
docker compose -f docker-compose.staging.yml restart formacion_staging_redis
docker compose -f docker-compose.staging.yml restart formacion_staging_sink
```

### Inspeccionar logs

```bash
docker compose -f docker-compose.staging.yml logs -f formacion_staging_app
docker compose -f docker-compose.staging.yml logs -f formacion_staging_strapi
docker compose -f docker-compose.staging.yml logs -f formacion_staging_sink
```

### Verificar staging sink

```bash
curl -s http://127.0.0.1:8029/health
curl -s http://127.0.0.1:8029/smtp/messages
curl -s http://127.0.0.1:8029/n8n/events
```

### Validar bloqueo de rutas sensibles

```bash
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4338/admin
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4338/uploads/privado
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4338/private-files
```

Los tres deben devolver `403`.

### Matriz de puertos internos y externos

| Servicio | Puerto interno | Puerto expuesto al host | Dirección |
|---|---:|---:|---|
| Nginx | `80` | `80` | Entrante |
| BFF Astro | `4328` | `127.0.0.1:4338` | Local |
| Strapi | `1337` | `127.0.0.1:1351` | Local |
| PostgreSQL | `5432` | Ninguno | Red interna |
| Redis | `6379` | Ninguno | Red interna |
| Staging sink | `8025` | `127.0.0.1:8029` | Local |
| Staging sink SMTP | `1025` | Ninguno | Red interna |

### Reglas de firewall recomendadas

- Permitir solo `80` y, si se implementa HTTPS, `443` desde el balanceador o túnel.
- Restringir `127.0.0.1:4338`, `127.0.0.1:1351` y `127.0.0.1:8029` al bucle local.
- No exponer `5432` ni `6379` directamente.
- Si se usa Cloudflare Tunnel u otro proxy, mantener `set_real_ip_from` y `real_ip_header CF-Connecting-IP`.
- Limitar acceso SSH y herramientas de diagnóstico a direcciones IP autorizadas.

### Checklist de validación post-despliegue

- [ ] `docker compose -f docker-compose.staging.yml ps` muestra todos los servicios como `healthy`.
- [ ] `GET /api/health` devuelve `200` con `ok=true` y `strapi=true`.
- [ ] `GET /admin` devuelve `403` o redirige según política.
- [ ] `/uploads/privado`, `/private-files` y `/app/private-files` devuelven `403`.
- [ ] `/uploads` sirve activos públicos con caché.
- [ ] `/api/auth/magic-request` respeta límite de 20 solicitudes por minuto.
- [ ] `/api/health` devuelve `503` cuando Strapi está caído.
- [ ] `/api/health` devuelve `200` aunque Redis esté caído.
- [ ] `formacion_staging_sink` responde `/health`.
- [ ] Correos enviados llegan a `/smtp/messages`.
- [ ] Webhooks n8n llegan a `/n8n/events`.
- [ ] No hay fugas de puertos internos al host.
- [ ] Las variables `STAGING_*` no están comprometidas ni en logs.
- [ ] El prefijo `frm_stg:` aparece en claves de Redis.
- [ ] Las cookies `formacion_staging_session` y `formacion_staging_op_session` no comparten estado con otros entornos.

**Fuentes de sección**
- [docker-compose.staging.yml:14-151](file://docker-compose.staging.yml#L14-L151)
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [staging-sink.mjs:158-310](file://scripts/staging-sink.mjs#L158-L310)

## Conclusión

El entorno `staging` está diseñado como un perímetro cerrado donde Nginx decide qué tráfico llega al BFF, a Strapi Admin o queda bloqueado. El health check centraliza la visibilidad del estado: Strapi es obligatorio para datos, mientras que Redis es un componente degradable. El aislamiento se asegura con base de datos, prefijo de Redis y cookies únicas. El servicio `staging-sink` permite pruebas dirigidas sin afectar sistemas externos. Antes de promover o restaurar, el operador debe validar claves, tokens, prefijos y volúmenes para evitar contaminación entre entornos.

## Apéndices

### Procedimientos operativos resumidos

| Acción | Comando o ruta | Resultado esperado |
|---|---|---|
| Levantar | `docker compose -f docker-compose.staging.yml up -d` | Servicios iniciados. |
| Verificar salud | `curl http://127.0.0.1:4338/api/health` | `200` con `ok=true`. |
| Probar caída de Strapi | Detener `formacion_staging_strapi` | `/api/health` devuelve `503`. |
| Probar caída de Redis | Detener `formacion_staging_redis` | `/api/health` sigue devolviendo `200`. |
| Drenar tráfico | Usar `staging-sink.mjs` | Respuestas sandbox deterministas. |
| Inspeccionar correo | `GET /smtp/messages` | Mensajes capturados. |
| Inspeccionar webhook | `GET /n8n/events` | Eventos capturados. |
| Limpiar estado sink | `DELETE /smtp/messages` o `/n8n/events` | Listas vacías. |

[Esta sección resume procedimientos sin reproducir contenido de código fuente.]