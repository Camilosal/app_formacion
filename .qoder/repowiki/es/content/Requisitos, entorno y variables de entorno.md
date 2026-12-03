# Requisitos, entorno y variables de entorno

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [nginx.conf](file://nginx.conf)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [strapi/config/database.ts](file://strapi/config/database.ts)
- [strapi/package.json](file://strapi/package.json)
- [strapi/Dockerfile](file://strapi/Dockerfile)
- [scripts/staging-sink.mjs](file://scripts/staging-sink.mjs)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Requisitos normativos](#requisitos-normativos)
3. [Estructura del proyecto desde el punto de vista del entorno](#estructura-del-proyecto-desde-el-punto-de-vista-del-entorno)
4. [Variables de entorno agrupadas por servicio](#variables-de-entorno-agrupadas-por-servicio)
5. [Desarrollo local frente a staging y producción](#desarrollo-local-frente-a-staging-y-produccion)
6. [Guía paso a paso para levantar el entorno local](#guía-paso-a-paso-para-levantar-el-entorno-local)
7. [Verificación con health.ts](#verificación-con-healthts)
8. [Análisis de dependencias entre servicios](#análisis-de-dependencias-entre-servicios)
9. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
10. [Guía de solución de problemas](#guía-de-solución-de-problemas)
11. [Conclusión](#conclusión)

## Introducción

`app_formacion` no es un único proceso: es un sistema compuesto por dos planos de ejecución separados que comparten datos y configuración pero tienen responsabilidades distintas.

El primer plano es el BFF Astro 7 con servidor SSR. Construye una salida `server` mediante `@astrojs/node` y se ejecuta como `node ./dist/server/entry.mjs`. Sirve las páginas del portal, las rutas de operación, las APIs internas y la ruta `/api/health`.

El segundo plano es Strapi 5. Es el CMS y base de datos de contenido. Se construye dentro de `strapi/`, usa PostgreSQL y expone su panel y sus APIs por el puerto `1337`. No debe confundirse con el proceso de Astro.

Ambos planos quedan detrás de `nginx.conf`, que actúa como gateway perimetral. Nginx enruta al BFF de Astro por defecto, envía `/admin` y algunas rutas internas a Strapi y bloquea el acceso directo a archivos privados.

Este documento describe los requisitos declarados, cómo instalar dependencias, qué variables necesita cada servicio, cómo diferenciar desarrollo local, staging y producción, y cómo resolver errores comunes sin exponer secretos.

## Requisitos normativos

### Node.js

El requisito normativo está declarado explícitamente en `engines`:

| Requisito | Valor declarado | Propósito |
|---|---|---|
| Node.js | `>=26.0.0` | Motor mínimo para el BFF Astro y los scripts ESM del proyecto raíz. |
| npm | No fijado en el paquete raíz | Las pruebas usan el runner nativo `node --test`. |
| Docker | Implícito por `Dockerfile` y `docker-compose.staging.yml` | Aislamiento de staging y construcción reproducible. |

La imagen base del `Dockerfile` raíz también usa `node:26-alpine`, lo que refuerza que el entorno objetivo es Node 26 o superior.

Strapi tiene su propio `strapi/package.json`, cuyo `engines` acepta `node >=22.0.0 <=26.x.x`. Esto significa que el contenedor de Strapi puede construirse con Node 26, pero no debes asumir que cualquier versión mayor de Node 26 será soportada por Strapi. El límite superior `<=26.x.x` es importante cuando actualizas tu máquina local.

### Pruebas

Las pruebas no dependen de Jest ni de otra herramienta externa. El script raíz define:

```text
npm test
```

que equivale a:

```text
node --test tests/*.test.mjs
```

Hay 28 archivos bajo `tests/`. No hay configuración de cobertura declarada en `package.json`; no inventes un comando de coverage si no existe.

Los verificadores bajo `scripts/verify-khNN-staging.mjs` son herramientas de gate de salida contra staging. No son tests unitarios locales; validan evidencia por incremento KH-01 a KH-09.

### Base de datos y caché

| Servicio | Rol | Configuración principal |
|---|---|---|
| PostgreSQL | Almacén de Strapi | `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_SSL`. |
| Redis | Sesiones de operador, caché ACL y patrones de invalidación | `REDIS_URL`, `REDIS_KEY_PREFIX`. |
| SMTP | Envío de correos en staging | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_IGNORE_TLS`. |
| Qdrant | RAG de conocimiento en staging | `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY`. |
| Reservassandbox | Simulador de reservas en staging | `RESERVAS_API_URL`, `RESERVAS_PUBLIC_URL`, `RESERVAS_SYNC_TOKEN`. |

PostgreSQL y Redis son obligatorios para un entorno funcional completo. Si Redis falla, el BFF degrada silenciosamente sesiones y caché, pero Strapi sigue siendo requerido para datos reales.

**Sección sources**
- [package.json:36-38](file://package.json#L36-L38)
- [strapi/package.json:26-29](file://strapi/package.json#L26-L29)
- [strapi/config/database.ts:3-16](file://strapi/config/database.ts#L3-L16)
- [src/lib/redis.ts:3-4](file://src/lib/redis.ts#L3-L4)

## Estructura del proyecto desde el punto de vista del entorno

Desde el punto de vista del despliegue, el árbol relevante es:

```mermaid
graph TB
Cliente["Cliente web"] --> Nginx["nginx.conf<br/>puerto 80"]
Nginx --> Astro["BFF Astro SSR<br/>node ./dist/server/entry.mjs"]
Nginx --> Strapi["Strapi v5<br/>puerto 1337"]
Astro --> Redis["Redis<br/>sesiones y caché ACL"]
Astro --> StrapiAPI["API pública de Strapi"]
Strapi --> Postgres["PostgreSQL"]
Nginx --> Privado["Bloqueo de /private-files<br/>y /uploads/privado"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:38-56](file://Dockerfile#L38-L56)
- [strapi/config/server.ts:3-9](file://strapi/config/server.ts#L3-L9)
- [strapi/config/database.ts:3-16](file://strapi/config/database.ts#L3-L16)

### Componentes clave del entorno

| Archivo | Responsabilidad |
|---|---|
| `package.json` | Scripts `dev`, `build`, `start`, `test` y requisito `engines.node >=26.0.0`. |
| `astro.config.mjs` | Salida `server`, adaptador `@astrojs/node` en modo `standalone`, sitio por `APP_URL`. |
| `Dockerfile` | Construcción de Astro, creación de directorios privados, arranque del proceso de Astro antes de nginx. |
| `docker-compose.staging.yml` | Orquestación completa de staging: PostgreSQL, Redis, sink, Strapi y app. |
| `nginx.conf` | Gateway perimetral, rate limiting, bloqueo de rutas sensibles y proxy a Astro y Strapi. |
| `strapi/Dockerfile` | Construcción de Strapi con heap ampliado y copia de esquemas JSON. |
| `strapi/config/server.ts` | Host, puerto, `APP_KEYS`, `APP_URL` y proxy. |
| `strapi/config/database.ts` | Cliente `postgres`, pool y credenciales por variable de entorno. |
| `scripts/staging-sink.mjs` | Servidor SMTP e HTTP sandbox para correo, eventos n8n y simulación de reservas. |

**Sección sources**
- [package.json:6-13](file://package.json#L6-L13)
- [astro.config.mjs:6-17](file://astro.config.mjs#L6-L17)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

## Variables de entorno agrupadas por servicio

A continuación se agrupan las variables según el servicio que las consume. **No se incluyen valores secretos**; solo nombres, propósito y ubicación de consumo.

### Variables globales del BFF Astro

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `APP_ENV` | Identifica el entorno; en staging toma `"staging"`. | `docker-compose.staging.yml`. |
| `NODE_ENV` | Indica `production` en contenedores. | `docker-compose.staging.yml`. |
| `APP_URL` | Sitio base y origen de cookies seguras. | `astro.config.mjs`, `src/lib/auth.ts`. |
| `HOST` | Dirección de escucha del proceso de Astro. | `docker-compose.staging.yml`. |
| `PORT` | Puerto interno del proceso de Astro. | `docker-compose.staging.yml`. |
| `WOMPI_ENV` | Entorno de pago sandbox en staging. | `docker-compose.staging.yml`. |
| `STAGING_NOINDEX` | Activa encabezado `noindex` en staging. | `Dockerfile`, `nginx.conf`. |

### Variables de conexión a Strapi

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `STRAPI_URL` | URL base de la API pública de Strapi. | `docker-compose.staging.yml`. |
| `STRAPI_TOKEN` | Token usado por el BFF para llamadas administrativas a Strapi. | `docker-compose.staging.yml`. |

Estas variables son consumidas por el BFF cuando interactúa con Strapi. Nunca copies el valor real en un archivo compartido; inyéctalo desde el orquestador o desde un gestor de secretos.

### Variables de sesión y autenticación de operador

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `ADMIN_COOKIE_NAME` | Nombre de la cookie de sesión de operador. | `src/lib/auth.ts`. |
| `ADMIN_USER` | Usuario administrador por defecto. | `src/lib/auth.ts`. |
| `ADMIN_PASS_HASH` | Hash bcrypt del usuario administrador. | `src/lib/auth.ts`. |
| `ADMIN_PASS` | Contraseña en texto plano como respaldo si no hay hash. | `src/lib/auth.ts`. |
| `ADMIN_ROLE` | Rol base por defecto. | `src/lib/auth.ts`. |
| `ADMIN_EDITORIAL_ROLE` | Rol editorial derivado por defecto. | `src/lib/auth.ts`. |
| `ADMIN_CAN_REVIEW_EVIDENCIAS` | Permite revisión de evidencias. | `src/lib/auth.ts`. |
| `ADMIN_MARCAS` | Marcas asociadas al administrador por defecto. | `src/lib/auth.ts`. |
| `ADMIN_PROGRAMAS` | Programas asociados al administrador por defecto. | `src/lib/auth.ts`. |
| `OPERADORES_JSON_B64` | Lista codificada en base64 o JSON directo de operadores. | `src/lib/auth.ts`. |

La lógica de `src/lib/auth.ts` permite dos formas de contraseña: un hash bcrypt preferente y un texto plano como respaldo. Cuando `ADMIN_PASS_HASH` está presente, el campo plano se ignora. Los roles editoriales se normalizan y derivan mediante `kh-governance-core.mjs`.

### Variables de Redis

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `REDIS_URL` | Conexión a Redis para sesiones y caché. | `src/lib/redis.ts`. |
| `REDIS_KEY_PREFIX` | Prefijo de claves para aislar entornos. | `src/lib/redis.ts`. |

En staging, `REDIS_KEY_PREFIX` toma `frm_stg:` y `REDIS_URL` apunta al contenedor `formacion_staging_redis`. Si Redis no responde, `getRedis()` marca `connectionFailed` y devuelve `null`, degradando sesiones y caché sin fallar todo el proceso.

### Variables de correo

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `SMTP_HOST` | Servidor SMTP. En staging es el sink. | `src/lib/correo.ts`. |
| `SMTP_PORT` | Puerto SMTP. En staging es `1025`. | `src/lib/correo.ts`. |
| `SMTP_USER` | Usuario SMTP. | `src/lib/correo.ts`. |
| `SMTP_PASS` | Contraseña SMTP. | `src/lib/correo.ts`. |
| `SMTP_FROM` | Remitente por defecto. | `src/lib/correo.ts`. |
| `SMTP_IGNORE_TLS` | Desactiva verificación TLS en staging. | `src/lib/correo.ts`. |

### Variables HMAC y SSO

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `FORMACION_CACHE_SECRET` | Secreto compartido para invalidación de caché y firmas. | `src/lib/certificado-emision.ts`, `src/lib/notificar.ts`. |
| `FORMACION_RESERVAS_HMAC_SECRET` | Firma HMAC sobre solicitudes reservadas. | `src/lib/notificar.ts`. |
| `FORMACION_IWAGRANJA_SSO_SECRET` | SSO con Iwagé Granja. | `src/lib/portal-auth.ts`. |
| `FORMACION_RESERVAS_SSO_SECRET` | SSO con reservas. | `src/lib/portal-auth.ts`. |

Las firmas HMAC se aplican sobre un canonical request con control de skew temporal. Solo menciona estas variables; no incluyas valores.

### Variables de reservas y sincronización

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `RESERVAS_API_URL` | Endpoint del servicio de reservas o del sandbox. | `src/lib/free-acquisition-handler.ts`, `docker-compose.staging.yml`. |
| `RESERVAS_PUBLIC_URL` | URL pública usada en enlaces de reservas. | `docker-compose.staging.yml`. |
| `RESERVAS_SYNC_TOKEN` | Token de sincronización con reservas. | `docker-compose.staging.yml`. |

### Variables de almacenamiento privado

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `PRIVATE_FILES_DIR` | Raíz de archivos privados fuera de `public/uploads`. | `docker-compose.staging.yml`. |

Los archivos privados viven en `strapi/private-files/` y solo se exponen mediante endpoints del BFF con ACL. No existen URLs públicas directas a ese contenido. Nginx bloquea `/private-files`, `/app/private-files` y `/uploads/privado`.

### Variables de Qdrant

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `QDRANT_URL` | Endpoint de Qdrant. | `src/lib/kh-rag-qdrant.ts`. |
| `QDRANT_COLLECTION` | Colección de conocimiento. | `src/lib/kh-rag-qdrant.ts`. |
| `QDRANT_API_KEY` | Clave API opcional. | `src/lib/kh-rag-qdrant.ts`. |

### Variables de Strapi

| Variable | Propósito | Dónde se consume |
|---|---|---|
| `DATABASE_CLIENT` | Cliente `postgres`. | `docker-compose.staging.yml`. |
| `DATABASE_HOST` | Host de PostgreSQL. | `strapi/config/database.ts`. |
| `DATABASE_PORT` | Puerto PostgreSQL. | `strapi/config/database.ts`. |
| `DATABASE_NAME` | Base de datos de Strapi. | `strapi/config/database.ts`. |
| `DATABASE_USERNAME` | Usuario de PostgreSQL. | `strapi/config/database.ts`. |
| `DATABASE_PASSWORD` | Contraseña de PostgreSQL. | `strapi/config/database.ts`. |
| `DATABASE_SSL` | Habilitar SSL. | `strapi/config/database.ts`. |
| `DATABASE_POOL_MIN` | Tamaño mínimo del pool. | `strapi/config/database.ts`. |
| `DATABASE_POOL_MAX` | Tamaño máximo del pool. | `strapi/config/database.ts`. |
| `APP_KEYS` | Claves de aplicación Strapi. | `strapi/config/server.ts`. |
| `APP_URL` | URL base de Strapi. | `strapi/config/server.ts`. |
| `HOST` | Dirección de escucha de Strapi. | `strapi/config/server.ts`. |
| `PORT` | Puerto de Strapi. | `strapi/config/server.ts`. |
| `API_TOKEN_SALT` | Sal de tokens de API. | `docker-compose.staging.yml`. |
| `ADMIN_JWT_SECRET` | JWT del panel admin. | `docker-compose.staging.yml`. |
| `TRANSFER_TOKEN_SALT` | Sal de transfer tokens. | `docker-compose.staging.yml`. |
| `JWT_SECRET` | JWT interno. | `docker-compose.staging.yml`. |
| `ENCRYPTION_KEY` | Clave de cifrado. | `docker-compose.staging.yml`. |
| `FORMACION_CACHE_URL` | Endpoint interno de invalidación de caché. | `docker-compose.staging.yml`. |
| `FORMACION_CACHE_SECRET` | Secreto compartido con el BFF. | `docker-compose.staging.yml`. |

**Sección sources**
- [src/lib/auth.ts:7-10](file://src/lib/auth.ts#L7-L10)
- [src/lib/auth.ts:45-101](file://src/lib/auth.ts#L45-L101)
- [src/lib/auth.ts:130-208](file://src/lib/auth.ts#L130-L208)
- [src/lib/redis.ts:3-4](file://src/lib/redis.ts#L3-L4)
- [src/lib/correo.ts:3-11](file://src/lib/correo.ts#L3-L11)
- [src/lib/kh-rag-qdrant.ts:10-12](file://src/lib/kh-rag-qdrant.ts#L10-L12)
- [strapi/config/server.ts:3-9](file://strapi/config/server.ts#L3-L9)
- [strapi/config/database.ts:3-16](file://strapi/config/database.ts#L3-L16)
- [docker-compose.staging.yml:62-144](file://docker-compose.staging.yml#L62-L144)

## Desarrollo local frente a staging y producción

### Desarrollo local

El desarrollo local usa directamente Node 26 o superior y Astro en modo desarrollo:

```text
npm run dev
```

Esto ejecuta `astro dev`. No requiere Docker ni Strapi corriendo en contenedores, aunque muchas rutas dependen de Strapi, Redis y SMTP. Para desarrollo rápido puedes usar el runner de pruebas:

```text
npm test
```

El build local produce la misma salida `server` que producción:

```text
npm run build
```

Y el proceso de producción local es:

```text
npm start
```

que ejecuta `node ./dist/server/entry.mjs`.

### Staging

Staging se aísla completamente con `docker-compose.staging.yml`. Levanta:

1. `formacion_staging_db` con PostgreSQL 16.
2. `formacion_staging_redis` con Redis 7.
3. `formacion_staging_sink` con `scripts/staging-sink.mjs`.
4. `formacion_staging_strapi` con Strapi 5.
5. `formacion_staging_app` con el BFF Astro.

Cada servicio tiene healthcheck, red aislada y límites de memoria. La aplicación expone `127.0.0.1:4338:80` y Strapi expone `127.0.0.1:1351:1337`.

El `Dockerfile` raíz crea los directorios privados, inicia el proceso de Astro en segundo plano y luego arranca nginx. El healthcheck de Docker verifica `/api/health`.

### Producción

Producción comparte el mismo `Dockerfile` raíz, pero cambia el contexto de despliegue:

- `APP_ENV` ya no es `staging`.
- `STRAPI_URL` apunta al Strapi de producción.
- `REDIS_URL` apunta al Redis de producción.
- `SMTP_*` apunta al servidor SMTP real.
- `QDRANT_*` apunta al índice de producción.
- `WOMPI_ENV` cambia a producción.
- `STAGING_NOINDEX` no debe estar activo.
- `nginx.conf` sigue siendo el gateway perimetral.

La diferencia fundamental es que en producción no hay sandbox SMTP, no hay sink determinista y los secretos provienen del orquestador, no de valores por defecto.

```mermaid
flowchart TD
Inicio["Clonar repositorio"] --> Version["Verificar Node >= 26"]
Version --> Dependencias["Instalar dependencias"]
Dependencias --> Estrategia{"Entorno objetivo"}
Estrategia --> |Local| Dev["npm run dev"]
Estrategia --> |Pruebas| Test["npm test"]
Estrategia --> |Staging| Compose["docker compose -f docker-compose.staging.yml up"]
Estrategia --> |Build| Build["npm run build"]
Build --> Arranque["node ./dist/server/entry.mjs"]
Arranque --> Health["Verificar /api/health"]
Compose --> Health
Dev --> Health
Test --> Health
```

[Este diagrama muestra un flujo conceptual y no mapea líneas específicas de código fuente.]

**Sección sources**
- [package.json:6-13](file://package.json#L6-L13)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

## Guía paso a paso para levantar el entorno local

### Paso 1: Verificar Node.js

Ejecuta:

```text
node --version
```

Debe ser `26.0.0` o superior. Si usas `nvm`, activa la versión correcta antes de continuar.

### Paso 2: Clonar el repositorio

```text
git clone <url-del-repositorio>
cd app_formacion
```

### Paso 3: Instalar dependencias del BFF

```text
npm install
```

### Paso 4: Instalar dependencias de Strapi

```text
cd strapi
npm install
cd ..
```

### Paso 5: Preparar PostgreSQL y Redis

Para desarrollo local, levanta PostgreSQL y Redis con Docker o con tu gestor local. Luego configura:

- `DATABASE_HOST`
- `DATABASE_PORT`
- `DATABASE_NAME`
- `DATABASE_USERNAME`
- `DATABASE_PASSWORD`
- `REDIS_URL`
- `REDIS_KEY_PREFIX`

### Paso 6: Configurar STRAPI_URL y STRAPI_TOKEN

Define `STRAPI_URL` apuntando a tu instancia de Strapi y `STRAPI_TOKEN` con un token válido. Sin estos valores, las llamadas administrativas del BFF a Strapi pueden fallar.

### Paso 7: Configurar correo para staging

Si trabajas con staging, deja que `docker-compose.staging.yml` configure `SMTP_HOST=formacion_staging_sink`, `SMTP_PORT=1025`, `SMTP_USER=staging`, `SMTP_PASS=staging` y `SMTP_IGNORE_TLS=true`.

### Paso 8: Levantar staging

```text
docker compose -f docker-compose.staging.yml up
```

Espera a que los healthchecks de PostgreSQL, Redis, sink y Strapi estén sanos antes de acceder a la aplicación.

### Paso 9: Ejecutar pruebas

```text
npm test
```

Esto ejecuta `node --test tests/*.test.mjs`. Revisa la salida del runner nativo; no esperes un reporte de cobertura si no está configurado.

### Paso 10: Verificar health.ts

```text
curl http://127.0.0.1:4338/api/health
```

En staging, espera un estado `200` con `ok: true`, `service: "app_formacion"`, `strapi: true` y `redis: true`. Si Redis falla, `redis` será `false`, pero `ok` depende de Strapi.

### Paso 11: Verificar Strapi

```text
curl http://127.0.0.1:1351/_health
```

Debería responder con un estado saludable. El panel administrativo queda disponible por la ruta `/admin` reenviada por nginx.

**Sección sources**
- [package.json:6-13](file://package.json#L6-L13)
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)

## Verificación con health.ts

La ruta `/api/health` es el punto de entrada recomendado para verificar el estado del BFF. Su comportamiento es claro:

1. Llama en paralelo a `strapiHealth()` y `pingRedis()`.
2. Usa `strapiOk` como indicador principal de salud.
3. Devuelve `200` cuando Strapi responde bien.
4. Devuelve `503` cuando Strapi no responde.
5. Incluye `redis` como información adicional, incluso si Redis está caído.

Esto refleja un diseño intencional: Redis puede degradarse sin inutilizar el portal, pero Strapi es necesario para datos reales.

```mermaid
sequenceDiagram
participant Cliente as "Cliente o healthcheck"
participant Health as "GET /api/health"
participant Strapi as "strapiHealth()"
participant Redis as "pingRedis()"
participant Respuesta as "JSON de estado"
Cliente->>Health : "Solicitud GET"
Health->>Strapi : "Verificar Strapi"
Health->>Redis : "Verificar Redis"
Strapi-->>Health : "Resultado booleano"
Redis-->>Health : "Resultado booleano"
Health->>Respuesta : "ok basado en Strapi"
Respuesta-->>Cliente : "200 o 503 con metadatos"
```

**Fuentes del diagrama**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

**Sección sources**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)

## Análisis de dependencias entre servicios

```mermaid
graph LR
Nginx["nginx.conf"] --> Astro["BFF Astro"]
Nginx --> Strapi["Strapi"]
Astro --> Redis["Redis"]
Astro --> StrapiAPI["API Strapi"]
Strapi --> Postgres["PostgreSQL"]
Astro --> Correo["SMTP"]
Astro --> Reservass["Reservas o sandbox"]
Astro --> Qdrant["Qdrant"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [strapi/config/database.ts:3-16](file://strapi/config/database.ts#L3-L16)
- [scripts/staging-sink.mjs:1-318](file://scripts/staging-sink.mjs#L1-L318)

### Acoplamiento crítico

| Dependencia | Nivel de acoplamiento | Riesgo si falla |
|---|---|---|
| Strapi | Alto | `/api/health` devuelve `503`. |
| Redis | Medio | Sesiones y caché degradan silenciosamente. |
| SMTP | Bajo | Correos no llegan; no bloquea el flujo principal. |
| Reservas | Medio | Sandbox devuelve respuestas deterministas en staging. |
| Qdrant | Bajo | RAG de conocimiento no indexa si no está disponible. |

### Bloqueo perimetral

`nginx.conf` protege tres áreas críticas:

1. Rutas administrativas sensibles de Strapi.
2. `/uploads/privado`.
3. `/private-files` y `/app/private-files`.

Esto garantiza que los archivos privados nunca sean accesibles por URL directa, incluso si alguien encuentra una ruta interna.

**Sección sources**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)

## Consideraciones de rendimiento

### Node.js y memoria

El `Dockerfile` de Strapi establece `NODE_OPTIONS=--max-old-space-size=4096` porque la construcción del panel de administración de Strapi v5 consume mucha memoria. No reduzcas este valor sin medir el impacto.

El `Dockerfile` de Astro no fija heap, pero usa `node:26-alpine` tanto en build como en producción.

### Redis y sesiones

Las sesiones de operador tienen un TTL de 86.400 segundos, equivalente a 24 horas. Si Redis se reinicia, las sesiones existentes desaparecen y los operadores deben volver a iniciar sesión.

### Pool de PostgreSQL

`strapi/config/database.ts` expone `DATABASE_POOL_MIN` y `DATABASE_POOL_MAX`. En staging, los valores por defecto son `2` y `10`. Ajusta estos valores según la carga real; no los dejes arbitrariamente altos.

### Rate limiting de nginx

`nginx.conf` aplica:

- Zona general: `300r/m`.
- Zona `auth_magic`: `20r/m` con burst de `10`.

Esto protege las rutas de magic link y limita ataques de fuerza bruta perimetrales.

### Caché ACL

`src/lib/redis.ts` implementa `cacheGet`, `cacheSet` y `cacheInvalidatePattern`. Las escrituras fallidas se ignoran deliberadamente para no afectar el flujo principal. Esto hace que la caché sea conveniente, no crítica.

**Sección sources**
- [strapi/Dockerfile:10-12](file://strapi/Dockerfile#L10-L12)
- [strapi/config/database.ts:14-15](file://strapi/config/database.ts#L14-L15)
- [src/lib/auth.ts:6](file://src/lib/auth.ts#L6)
- [src/lib/redis.ts:58-83](file://src/lib/redis.ts#L58-L83)
- [nginx.conf:5-8](file://nginx.conf#L5-L8)

## Guía de solución de problemas

### Node.js incompatible

**Síntoma:** `npm install` o `astro build` fallan por versión de Node.

**Acción:** Instala Node `26.0.0` o superior. Si usas `nvm`, ejecuta `nvm use` con la versión correcta. Recuerda que `strapi/package.json` acepta hasta `26.x.x`; versiones superiores pueden romper Strapi.

### Conexión fallida a PostgreSQL

**Síntoma:** Strapi no inicia o falla al migrar esquemas.

**Acciones:**

1. Verifica `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME` y `DATABASE_PASSWORD`.
2. Confirma que PostgreSQL esté sano antes de Strapi.
3. En staging, comprueba que `formacion_staging_db` tenga healthcheck verde.
4. Si usas SSL, activa `DATABASE_SSL`.

### Conexión fallida a Redis

**Síntoma:** Las sesiones no persisten o la caché no funciona.

**Acciones:**

1. Verifica `REDIS_URL`.
2. Verifica `REDIS_KEY_PREFIX`.
3. Comprueba que Redis esté accesible desde el contenedor de la app.
4. Observa que `getRedis()` marca `connectionFailed` tras múltiples intentos y devuelve `null`.
5. No esperes que `/api/health` falle solo por Redis; Strapi es el criterio principal.

### Token de Strapi incorrecto

**Síntoma:** Las llamadas administrativas del BFF a Strapi devuelven error de autorización.

**Acciones:**

1. Regenera un token válido en Strapi.
2. Actualiza `STRAPI_TOKEN`.
3. Verifica que `STRAPI_URL` apunte exactamente a la instancia correcta.
4. Confirma que el token tenga permisos suficientes para los recursos que el BFF necesita.

### Permisos de strapi/private-files

**Síntoma:** Errores al escribir o servir archivos privados.

**Acciones:**

1. El `Dockerfile` raíz crea `/app/private-files/recursos` y `/app/private-files/evidencias`.
2. Asigna propietario `astro:astro` y permiso `750`.
3. El `Dockerfile` de Strapi crea `private-files` y `public/uploads`.
4. Nginx bloquea `/private-files`, `/app/private-files` y `/uploads/privado`.
5. Solo los endpoints del BFF con ACL deben exponer esos archivos.

### Cookies de sesión inseguras

**Síntoma:** Problemas con `formacion_op_session` en desarrollo HTTP.

**Acciones:**

1. `src/lib/auth.ts` añade `Secure` solo cuando `APP_URL` comienza con `https://`.
2. En desarrollo local, usa `http` y acepta que la cookie no tendrá `Secure`.
3. En staging y producción, configura `APP_URL` con `https://`.

### Correos no llegan en staging

**Síntoma:** `nodemailer` conecta, pero no llega a un servidor externo.

**Acciones:**

1. En staging, `SMTP_HOST` apunta a `formacion_staging_sink`.
2. Usa `http://127.0.0.1:8029/smtp/messages` para inspeccionar mensajes capturados.
3. Borra mensajes con `DELETE /smtp/messages`.
4. Confirma `SMTP_IGNORE_TLS=true` en staging.

### Verificadores de staging fallan

**Síntoma:** `scripts/verify-khNN-staging.mjs` reporta inconsistencias.

**Acciones:**

1. Estos scripts son gates de salida, no tests unitarios.
2. Verifica que Strapi, Redis, sink y la app estén sanos.
3. Revisa `STRAPI_URL`, `STRAPI_TOKEN`, `RESERVAS_API_URL` y `FORMACION_CACHE_SECRET`.
4. Ejecuta primero los healthchecks antes de correr los verificadores.

**Sección sources**
- [package.json:36-38](file://package.json#L36-L38)
- [strapi/package.json:26-29](file://strapi/package.json#L26-L29)
- [strapi/config/database.ts:3-16](file://strapi/config/database.ts#L3-L16)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [src/lib/auth.ts:7-10](file://src/lib/auth.ts#L7-L10)
- [src/lib/auth.ts:201-208](file://src/lib/auth.ts#L201-L208)
- [Dockerfile:27-34](file://Dockerfile#L27-L34)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)
- [scripts/staging-sink.mjs:165-174](file://scripts/staging-sink.mjs#L165-L174)

## Conclusión

`app_formacion` requiere disciplina clara entre tres capas:

1. **Requisitos normativos:** Node `>=26.0.0` para el BFF y `>=22.0.0 <=26.x.x` para Strapi.
2. **Servicios independientes:** Astro SSR, Strapi, PostgreSQL, Redis, SMTP y Qdrant tienen responsabilidades separadas y variables de entorno específicas.
3. **Seguridad por diseño:** Los archivos privados no tienen URL pública, las sesiones viven en Redis, las firmas HMAC protegen integraciones y nginx bloquea rutas sensibles.

La mejor práctica es mantener `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `ADMIN_PASS_HASH`, `OPERADORES_JSON_B64`, `SMTP_*` y las claves HMAC fuera del código. Usa `docker-compose.staging.yml` para aislamiento, `npm test` para validación local y `/api/health` como verificador de estado del BFF.

Cuando algo falle, identifica primero si el problema pertenece a Node, a la conexión de base de datos, a Redis, a Strapi o a nginx. Cada capa tiene su propia señal de fallo y su propia estrategia de recuperación.