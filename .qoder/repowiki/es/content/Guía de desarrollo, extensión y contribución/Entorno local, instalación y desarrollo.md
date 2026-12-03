# Entorno local, instalación y desarrollo

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [src/env.d.ts](file://src/env.d.ts)
- [Dockerfile](file://Dockerfile)
- [strapi/Dockerfile](file://strapi/Dockerfile)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [nginx.conf](file://nginx.conf)
- [nginx/security-headers.conf](file://nginx/security-headers.conf)
- [strapi/package.json](file://strapi/package.json)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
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

## Introducción
Este documento es una guía práctica para instalar, compilar y desarrollar el repositorio `app_formacion` en un entorno local. El sistema está compuesto por dos entornos independientes:

- Un BFF Astro 7 con renderizado del lado del servidor mediante el adaptador `@astrojs/node` en modo standalone.
- Un CMS Strapi 5 sobre PostgreSQL.

Ambos servicios se exponen a través de un proxy nginx configurado en `nginx.conf`. La configuración raíz declara Node.js como requisito normativo, mientras que Strapi mantiene su propio `package.json` con sus propias dependencias y scripts.

El objetivo es que cualquier persona pueda levantar el portal, conectar con Strapi, usar Redis para sesiones y caché, y navegar entre el panel de administración y las rutas del BFF sin confundir los dos planos de ejecución.

## Estructura del proyecto
La organización relevante para el desarrollo local incluye:

- Configuración raíz del BFF Astro: `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/env.d.ts`.
- Servidor de producción del BFF: `Dockerfile`, `nginx.conf`, `nginx/security-headers.conf`.
- Subproyecto Strapi: `strapi/package.json`, `strapi/Dockerfile`, `strapi/config/server.ts`.
- Orquestación de staging: `docker-compose.staging.yml`.
- Integraciones internas: `src/lib/strapi.ts`, `src/lib/redis.ts`, `src/lib/auth.ts`, `src/lib/hmac.mjs`, `src/lib/downloads-acl.mjs`, `src/lib/evidencias-acl.mjs`.

```mermaid
graph TB
Nginx["nginx.conf<br/>puerto 80"] --> Astro["BFF Astro 7<br/>node ./dist/server/entry.mjs"]
Nginx --> StrapiAdmin["Strapi Admin<br/>/admin y rutas internas"]
Astro --> StrapiApi["Strapi API REST<br/>/api/*"]
Astro --> Redis["Redis<br/>sesiones y caché"]
StrapiApi --> Postgres["PostgreSQL"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Componentes principales

### BFF Astro 7
El BFF es el punto de entrada público del portal. Su configuración principal está en `astro.config.mjs`, donde se define:

- Sitio base desde `APP_URL`.
- Salida `server`.
- Adaptador `@astrojs/node` en modo `standalone`.
- Integración React.
- Plugin Tailwind CSS.
- Desactivación temporal de `checkOrigin` para facilitar el desarrollo local detrás de proxies.

Los scripts raíz permiten ejecutar `npm run dev`, `npm run build`, `npm run preview` y `npm start`. La salida de producción se ejecuta mediante `node ./dist/server/entry.mjs`.

**Fuentes de sección**
- [package.json:6-12](file://package.json#L6-L12)
- [package.json:36-38](file://package.json#L36-L38)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Strapi 5
Strapi vive bajo `strapi/`. Sus scripts son `develop`, `start`, `build` y `strapi`. Las dependencias incluyen `@strapi/strapi`, `pg` y plugins administrativos. La configuración de servidor expone host, puerto, claves de aplicación, URL base y activación de proxy.

**Fuentes de sección**
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)

### Redis
Redis se usa para:

- Sesiones de operador.
- Caché de datos.
- Invalidación por patrón de clave.

La conexión se construye desde `REDIS_URL` y `REDIS_KEY_PREFIX`. Si Redis no está disponible, el código degrada silenciosamente y devuelve valores nulos o vacíos según el caso.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Autenticación de operador
La autenticación de operador se basa en:

- Usuario y hash de contraseña definidos por variables de entorno.
- Roles `superadmin`, `revisor` y `operador`.
- Roles editoriales derivados de la gobernanza.
- Token de sesión almacenado en Redis.
- Cookie `formacion_op_session` o el nombre definido por `ADMIN_COOKIE_NAME`.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Firmas HMAC
Las integraciones externas se firman mediante HMAC sobre un mensaje canónico. El módulo valida credenciales, marca de tiempo, skew temporal, firma y carga útil SSO. Las variables implicadas son nombres de secretos; no deben reproducirse en esta documentación.

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Acceso a archivos privados
Los archivos privados no tienen URLs públicas directas. El acceso se controla mediante ACLs:

- Descargas de recursos: `src/lib/downloads-acl.mjs`.
- Evidencias: `src/lib/evidencias-acl.mjs`.
- Bloqueo perimetral en nginx para `/uploads/privado`, `/private-files` y `/app/private-files`.

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Browser as "Navegador"
participant Nginx as "nginx.conf"
participant Astro as "BFF Astro SSR"
participant Strapi as "Strapi API"
participant Redis as "Redis"
participant Postgres as "PostgreSQL"
Browser->>Nginx : "Solicitud HTTP"
Nginx->>Astro : "Rutas /api/* y páginas"
Nginx->>Strapi : "/admin y rutas internas"
Astro->>Strapi : "GET /api/* con STRAPI_TOKEN"
Strapi->>Postgres : "Consulta de contenido"
Astro->>Redis : "Sesiones y caché"
Strapi-->>Astro : "Respuesta JSON"
Astro-->>Browser : "HTML SSR"
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)

## Análisis detallado por componente

### Instalación y requisitos normativos
Requisitos declarados:

- Node.js >= 26 para el BFF, según `engines` en `package.json`.
- Node.js compatible con Strapi v5, según `strapi/package.json`.
- PostgreSQL para Strapi.
- Redis para sesiones y caché.
- Docker y docker-compose para staging.

Pasos recomendados:

1. Instalar dependencias raíz con npm.
2. Compilar la salida server de Astro.
3. Iniciar el servidor de desarrollo.
4. Ejecutar la vista previa contra la salida de build.
5. Arrancar Strapi por separado.

```mermaid
flowchart TD
Inicio["Inicio local"] --> Dependencias["Instalar dependencias raíz"]
Dependencias --> Build["Compilar salida server de Astro"]
Build --> Dev["Iniciar astro dev"]
Build --> Preview["Ejecutar astro preview"]
Dev --> Strapi["Arrancar Strapi por separado"]
Preview --> Strapi
Strapi --> Navegacion["Navegar entre BFF y Strapi"]
```

**Fuentes del diagrama**
- [package.json:6-12](file://package.json#L6-L12)
- [package.json:36-38](file://package.json#L36-L38)
- [strapi/package.json:6-12](file://strapi/package.json#L6-L12)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

### Variables de entorno esenciales
Agrupa las variables por servicio. No incluyas valores secretos.

Variables del BFF:

- `APP_URL`: sitio base del portal.
- `STRAPI_URL`: dirección de la API de Strapi.
- `STRAPI_TOKEN`: token de lectura o escritura según el caso.
- `REDIS_URL`: conexión a Redis.
- `REDIS_KEY_PREFIX`: prefijo de claves de caché.
- `ADMIN_USER`: usuario administrador por defecto.
- `ADMIN_PASS_HASH`: hash bcrypt del administrador.
- `ADMIN_COOKIE_NAME`: nombre de la cookie de sesión de operador.
- Claves HMAC: `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_IWAGRANJA_SSO_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`.

Variables de Strapi:

- `DATABASE_CLIENT`, `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`.
- `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`.
- `APP_URL`, `HOST`, `PORT`.
- `NODE_ENV`.

Variables compartidas en staging:

- `STAGING_DB_PASSWORD`.
- `STAGING_STRAPI_TOKEN`.
- `STAGING_CACHE_SECRET`.
- `STAGING_RESERVAS_SYNC_TOKEN`.
- `STAGING_ADMIN_USER`.
- `STAGING_ADMIN_PASS_HASH`.

**Fuentes de sección**
- [docker-compose.staging.yml:62-144](file://docker-compose.staging.yml#L62-L144)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Rol de Dockerfile raíz
El `Dockerfile` raíz realiza:

- Etapa de construcción con Node 26.
- Copia de dependencias y build de Astro.
- Eliminación de dependencias de desarrollo.
- Etapa de producción con nginx.
- Exposición del puerto 80.
- Healthcheck contra `/api/health`.
- Creación de directorios privados.
- Generación dinámica del archivo `staging-robots.conf`.
- Inicio del proceso Astro en segundo plano y ejecución de nginx.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

### Rol de strapi/Dockerfile
El `strapi/Dockerfile` realiza:

- Construcción desde Node 26.
- Instalación de dependencias.
- Preparación de directorios públicos y privados.
- Aumento del heap para construir el panel administrativo de Strapi v5.
- Construcción del proyecto.
- Copia de esquemas JSON necesarios para producción.
- Exposición del puerto 1337.
- Comando de inicio con `npm run start`.

**Fuentes de sección**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

### docker-compose.staging.yml
El archivo orquesta:

- Base de datos PostgreSQL.
- Redis.
- Sink de reservas.
- Strapi.
- Aplicación Astro.
- Volumes para uploads y archivos privados.
- Red compartida.
- Healthchecks.
- Límites de memoria.
- Alias de red para Strapi.

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

### Navegación entre servicios locales
En producción y staging, nginx enruta:

- Rutas generales al BFF Astro.
- `/admin` y rutas internas a Strapi.
- `/uploads` a Strapi.
- Rutas sensibles bloqueadas.

En desarrollo local, puedes:

- Usar `astro dev` para editar rápidamente.
- Usar `astro preview` contra la salida compilada.
- Acceder a Strapi por su puerto local o por la ruta `/admin` cuando nginx lo enrute.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Análisis de dependencias

```mermaid
graph LR
PackageRoot["package.json<br/>BFF"] --> AstroConfig["astro.config.mjs"]
PackageRoot --> EnvTypes["src/env.d.ts"]
PackageRoot --> Dockerfile["Dockerfile"]
PackageRoot --> NginxConf["nginx.conf"]
StrapiPackage["strapi/package.json"] --> StrapiServer["strapi/config/server.ts"]
StrapiPackage --> StrapiDocker["strapi/Dockerfile"]
DockerCompose["docker-compose.staging.yml"] --> StrapiDocker
DockerCompose --> Dockerfile
DockerCompose --> NginxConf
LibStrapi["src/lib/strapi.ts"] --> StrapiPackage
LibRedis["src/lib/redis.ts"] --> DockerCompose
LibAuth["src/lib/auth.ts"] --> LibRedis
LibHmac["src/lib/hmac.mjs"] --> DockerCompose
```

**Fuentes del diagrama**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [src/env.d.ts:1-2](file://src/env.d.ts#L1-L2)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

## Consideraciones de rendimiento
- Usa `astro build` antes de desplegar o probar el comportamiento de producción.
- El healthcheck de nginx apunta a `/api/health`; úsalo para validar disponibilidad.
- Redis puede fallar sin romper el flujo principal; revisa logs si la sesión o la caché no persisten.
- Strapi requiere suficiente memoria para construir el panel administrativo.
- Los archivos privados no deben servir directamente por nginx; siempre pasan por el BFF con ACL.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

### Puertos ocupados
- Verifica qué proceso escucha en el puerto 80, 4328, 1337 o 4338.
- Cambia `PORT` en las variables de entorno o detén el servicio conflictivo.
- En staging, los puertos están mapeados a `127.0.0.1`; comprueba que no haya otro contenedor usando el mismo puerto.

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:57-144](file://docker-compose.staging.yml#L57-L144)

### Conexión a PostgreSQL
- Confirma que `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME` y `DATABASE_PASSWORD` coincidan con el contenedor PostgreSQL.
- Revisa el healthcheck de la base de datos.
- Verifica que Strapi pueda escribir en la base de datos antes de crear contenido.

**Fuentes de sección**
- [docker-compose.staging.yml:4-21](file://docker-compose.staging.yml#L4-L21)
- [docker-compose.staging.yml:51-100](file://docker-compose.staging.yml#L51-L100)

### Conexión a Redis
- Confirma `REDIS_URL` y `REDIS_KEY_PREFIX`.
- Usa `pingRedis()` como verificación conceptual; si falla, las sesiones y la caché pueden degradarse.
- Reinicia el contenedor Redis y verifica que el BFF y Strapi apunten a la misma instancia.

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [docker-compose.staging.yml:22-33](file://docker-compose.staging.yml#L22-L33)

### Token inválido de Strapi
- Verifica `STRAPI_URL` y `STRAPI_TOKEN`.
- Comprueba que el token tenga permisos sobre los endpoints consultados.
- Revisa los errores lanzados por `strapiFetch`, `strapiFetchOne`, `strapiCreate`, `strapiUpdate` y `strapiDelete`.

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Cookie formacion_op_session no establecida
- Confirma `ADMIN_COOKIE_NAME`.
- Verifica `ADMIN_USER` y `ADMIN_PASS_HASH`.
- Asegúrate de que Redis esté disponible para almacenar la sesión.
- Revisa las funciones `createAdminSession`, `getAdminSession`, `adminSessionCookie` y `clearAdminCookie`.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Diferencias entre build de producción y desarrollo
- `astro dev` recompila en memoria y es más rápido.
- `astro build` genera `dist/server/entry.mjs`.
- `npm start` ejecuta la salida de producción.
- `astro preview` sirve la salida compilada.
- El `Dockerfile` raíz elimina dependencias de desarrollo y copia solo lo necesario.

**Fuentes de sección**
- [package.json:6-12](file://package.json#L6-L12)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

### Archivos privados accesibles por error
- Verifica que nginx bloquee `/uploads/privado`, `/private-files` y `/app/private-files`.
- Revisa las reglas ACL en `downloads-acl.mjs` y `evidencias-acl.mjs`.
- Confirma que las descargas pasen por el BFF y no por rutas directas.

**Fuentes de sección**
- [nginx.conf:50-70](file://nginx.conf#L50-L70)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Conclusión
El proyecto separa claramente el BFF Astro y el CMS Strapi. Para trabajar localmente, instala las dependencias raíz, compila la salida de Astro, inicia el servidor de desarrollo y arranca Strapi por separado. Configura correctamente `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `ADMIN_USER`, `ADMIN_PASS_HASH` y las claves HMAC. Usa nginx como punto único de entrada en producción y staging, y resuelve los problemas comunes verificando puertos, bases de datos, Redis, tokens y cookies. Esta estructura permite desarrollar el portal sin mezclar los dos planos de ejecución ni exponer archivos privados.

[Esta sección resume hallazgos sin analizar archivos específicos.]