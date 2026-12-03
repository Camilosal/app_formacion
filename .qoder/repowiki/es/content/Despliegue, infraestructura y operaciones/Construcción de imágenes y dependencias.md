# Construcción de imágenes y dependencias

<cite>
**Archivos referenciados en este documento**
- [Dockerfile](file://Dockerfile)
- [strapi/Dockerfile](file://strapi/Dockerfile)
- [package.json](file://package.json)
- [strapi/package.json](file://strapi/package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [tsconfig.json](file://tsconfig.json)
- [nginx.conf](file://nginx.conf)
- [.dockerignore](file://.dockerignore)
- [strapi/.dockerignore](file://strapi/.dockerignore)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [strapi/config/database.ts](file://strapi/config/database.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusiones](#conclusiones)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica cómo se construyen las imágenes Docker del BFF Astro y del CMS Strapi, por qué cada etapa del `Dockerfile` raíz produce el servidor SSR de Astro, cómo Nginx expone el puerto interno `4328`, cómo se respetan los módulos ESM `.mjs` de `src/lib` junto con sus declaraciones `.d.mts`, y cómo se separa la construcción de Strapi del tiempo de ejecución. También documenta `package.json` como fuente normativa de `engines.node >= 26`, los scripts npm, las dependencias críticas y las diferencias entre `package.json` raíz y `strapi/package.json`. Finalmente, incluye ejemplos de construcción, optimización de capas, resolución de dependencias locales y una tabla de variables de entorno agrupadas por servicio sin exponer secretos.

El sistema tiene dos entornos de ejecución separados: un BFF Astro 7 en modo servidor detrás de Nginx, y un Strapi 5 sobre PostgreSQL. No deben describirse como una única aplicación.

## Estructura del proyecto

La construcción involucra dos contextos Docker independientes:

| Contexto | Origen | Imagen resultante | Proceso principal | Puerto expuesto |
|---|---|---|---|---|
| BFF Astro | Raíz del repositorio | Imagen con Node, Nginx y servidor Astro SSR | `node ./dist/server/entry.mjs` | Interno `4328`; Nginx escucha `80` |
| CMS Strapi | Carpeta `strapi` | Imagen con Strapi v5 compilado | `npm run start` | `1337` |

```mermaid
graph TB
Raiz["Repositorio raíz"] --> BffDocker["Dockerfile raíz"]
Raiz --> BffPackage["package.json raíz"]
Raiz --> AstroConfig["astro.config.mjs"]
Raiz --> TsConfig["tsconfig.json"]
Raiz --> NginxConf["nginx.conf"]
Raiz --> RootIgnore[".dockerignore"]
StrapiDir["Carpeta strapi"] --> StrapiDocker["strapi/Dockerfile"]
StrapiDir --> StrapiPackage["strapi/package.json"]
StrapiDir --> ServerConfig["strapi/config/server.ts"]
StrapiDir --> DatabaseConfig["strapi/config/database.ts"]
StrapiDir --> StrapiIgnore["strapi/.dockerignore"]
BffDocker --> BffImage["Imagen BFF Astro + Nginx"]
StrapiDocker --> StrapiImage["Imagen Strapi v5"]
```

**Fuentes del diagrama**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [.dockerignore:1-7](file://.dockerignore#L1-L7)
- [strapi/.dockerignore:1-10](file://strapi/.dockerignore#L1-L10)

**Fuentes de la sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [.dockerignore:1-7](file://.dockerignore#L1-L7)
- [strapi/.dockerignore:1-10](file://strapi/.dockerignore#L1-L10)

## Componentes principales

### Imagen del BFF Astro

El `Dockerfile` raíz define dos etapas:

1. **Etapa de construcción** basada en `node:26-alpine`. Copia `package.json` y `package-lock.json*`, ejecuta `npm install --legacy-peer-deps`, copia el resto del código, ejecuta `npm run build` y elimina dependencias de desarrollo con `npm prune --omit=dev`.
2. **Etapa de producción** basada también en `node:26-alpine`. Instala Nginx, crea directorios privados, copia `dist`, `node_modules`, `package.json` y `public`, configura permisos para el usuario `astro`, expone `80`, registra un `HEALTHCHECK` sobre `/api/health`, genera un script de inicio que lanza el servidor Astro en `HOST=127.0.0.1 PORT=4328` y luego ejecuta Nginx en primer plano.

El archivo `astro.config.mjs` declara `output: 'server'` y el adaptador `@astrojs/node` en modo `standalone`, lo que produce `dist/server/entry.mjs`.

**Fuentes de la sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:6-13](file://package.json#L6-L13)

### Imagen de Strapi

El `strapi/Dockerfile` usa `node:26-alpine`, instala dependencias con `npm ci`, copia el código, crea directorios de subida y archivos privados, compila el panel de administración con `NODE_OPTIONS=--max-old-space-size=4096`, y copia manualmente los esquemas JSON y componentes JSON a `dist/src/` porque `tsc` no los incluye por defecto. El comando final es `npm run start`, que arranca Strapi en el puerto `1337`.

**Fuentes de la sección**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/package.json:6-12](file://strapi/package.json#L6-L12)

### Nginx como proxy perimetral

`nginx.conf` define un `upstream astro_backend` apuntando a `127.0.0.1:4328`, aplica cabeceras de seguridad, límites de tasa, bloquea rutas sensibles de Strapi, protege `/uploads/privado` y `/private-files`, enruta `/admin` y rutas internas de Strapi al contenedor `formacion_strapi:1337`, y envía el resto al BFF Astro.

**Fuentes de la sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

### Variables de entorno de configuración

Strapi lee su host, puerto, claves de aplicación y URL desde `strapi/config/server.ts`, y su conexión PostgreSQL desde `strapi/config/database.ts`. El archivo `docker-compose.staging.yml` muestra cómo estas variables se resuelven en el entorno de staging.

**Fuentes de la sección**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)

## Vista general de la arquitectura

```mermaid
graph TB
Cliente["Cliente web"] --> Nginx["Nginx :80"]
Nginx --> AstroBff["BFF Astro SSR<br/>127.0.0.1:4328"]
Nginx --> StrapiAdmin["Strapi Admin<br/>formacion_strapi:1337"]
Nginx --> StrapiUploads["Strapi uploads públicos"]
AstroBff --> StrapiApi["API Strapi"]
AstroBff --> Redis["Redis"]
StrapiApi --> Postgres["PostgreSQL"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:41-56](file://Dockerfile#L41-L56)
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)

## Análisis detallado de componentes

### Etapas del Dockerfile raíz

```mermaid
flowchart TD
Inicio["Inicio de construcción"] --> NodoBuild["Base node:26-alpine AS build"]
NodoBuild --> InstalarDep["Copiar package.json y package-lock.json*<br/>npm install --legacy-peer-deps"]
InstalarDep --> CopiarCodigo["Copiar . ."]
CopiarCodigo --> CompilarAstro["npm run build<br/>astro build con output server"]
CompilarAstro --> PodarDev["npm prune --omit=dev"]
PodarDev --> Produccion["Base node:26-alpine AS production"]
Produccion --> InstalarNginx["Instalar nginx, libcap y curl"]
InstalarNginx --> CopiarDist["Copiar dist, node_modules, package.json y public"]
CopiarDist --> ConfigurarPermisos["Crear usuario astro y directorios privados"]
ConfigurarPermisos --> ExponerPuerto["EXPOSE 80"]
ExponerPuerto --> Healthcheck["HEALTHCHECK /api/health"]
Healthcheck --> GenerarScript["Generar /start.sh"]
GenerarScript --> LanzarBff["Lanzar HOST=127.0.0.1 PORT=4328 node ./dist/server/entry.mjs"]
LanzarBff --> LanzarNginx["exec nginx -g daemon off;"]
LanzarNginx --> Fin["Proceso terminado"]
```

**Fuentes del diagrama**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

**Fuentes de la sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

### Módulo ESM `.mjs` y pares `.mjs` + `.d.mts`

Los archivos bajo `src/lib` siguen una convención canónica: los núcleos de dominio son módulos ESM `.mjs` acompañados de declaraciones manuales `.d.mts`. El `tsconfig.json` incluye `src/**/*`, pero no existe un paso de compilación TypeScript sobre los archivos `.mjs`. Esto significa que:

- Los archivos `.mjs` se distribuyen tal cual.
- Las declaraciones `.d.mts` proporcionan tipos estáticos durante el desarrollo y la verificación de tipos.
- El build de Astro compila páginas, componentes y archivos `.ts` según la configuración de Astro y Vite, pero no reescribe los `.mjs`.
- La salida final contiene tanto el código JavaScript ESM como las declaraciones de tipo asociadas.

Esta separación evita duplicar lógica y mantiene los contratos de módulo estables entre el BFF y otros consumidores.

```mermaid
flowchart LR
SrcLib["src/lib/*.mjs"] --> SinCompilar["Sin compilación TypeScript adicional"]
SrcLib --> Declaraciones["src/lib/*.d.mts"]
Declaraciones --> TiposEstáticos["Tipos estáticos para desarrolladores"]
SrcLib --> SalidaDist["Salida dist como ESM ejecutable"]
```

**Fuentes del diagrama**
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)
- [Dockerfile:8-10](file://Dockerfile#L8-L10)

**Fuentes de la sección**
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)
- [Dockerfile:8-10](file://Dockerfile#L8-L10)

### Construcción de Strapi: build-time versus runtime

```mermaid
sequenceDiagram
participant Build as "Etapa de construcción"
participant Npm as "npm ci"
participant Strapi as "Strapi build"
participant Dist as "dist/src"
participant Runtime as "Tiempo de ejecución"
Build->>Npm : Instalar dependencias con package.json
Npm-->>Build : node_modules listo
Build->>Strapi : npm run build
Strapi->>Dist : Generar panel admin
Build->>Dist : Copiar schema.json y componentes JSON
Dist-->>Runtime : Código compilado disponible
Runtime->>Runtime : npm run start
Runtime->>Runtime : Leer STRAPI_URL, STRAPI_TOKEN y conexiones
```

**Fuentes del diagrama**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/package.json:6-12](file://strapi/package.json#L6-L12)

**Fuentes de la sección**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/package.json:6-12](file://strapi/package.json#L6-L12)

### Conexión a PostgreSQL

`strapi/config/database.ts` declara `client: 'postgres'` y lee host, puerto, base de datos, usuario, contraseña, SSL y tamaños de pool desde variables de entorno. En `docker-compose.staging.yml`, esas variables se asignan al servicio `formacion_staging_strapi`, que depende del servicio `formacion_staging_db`.

**Fuentes de la sección**
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [docker-compose.staging.yml:4-20](file://docker-compose.staging.yml#L4-L20)
- [docker-compose.staging.yml:51-100](file://docker-compose.staging.yml#L51-L100)

### Integración con Redis

El BFF utiliza Redis para sesiones y caché. En `docker-compose.staging.yml`, el servicio `formacion_staging_app` recibe `REDIS_URL` y `REDIS_KEY_PREFIX`, mientras que Strapi puede usar `FORMACION_CACHE_URL` y `FORMACION_CACHE_SECRET` para invalidar caché interna.

**Fuentes de la sección**
- [docker-compose.staging.yml:22-32](file://docker-compose.staging.yml#L22-L32)
- [docker-compose.staging.yml:101-157](file://docker-compose.staging.yml#L101-L157)

### Servidor BFF en puerto interno 4328

El script de inicio generado por el `Dockerfile` raíz ejecuta el servidor Astro con `HOST=127.0.0.1 PORT=4328`. Nginx apunta al `upstream astro_backend` definido en `nginx.conf`, por lo que el tráfico externo llega por `80` y se reenvía internamente a `4328`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx : 80"
participant Bff as "BFF Astro : 4328"
participant Health as "/api/health"
Cliente->>Nginx : Solicitud HTTP
Nginx->>Bff : Proxy a 127.0.0.1 : 4328
Bff-->>Nginx : Respuesta SSR
Nginx-->>Cliente : Respuesta con cabeceras de seguridad
Note over Nginx,Health : HEALTHCHECK verifica /api/health
```

**Fuentes del diagrama**
- [Dockerfile:41-56](file://Dockerfile#L41-L56)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

**Fuentes de la sección**
- [Dockerfile:41-56](file://Dockerfile#L41-L56)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Análisis de dependencias

### package.json raíz

`package.json` raíz declara `"type": "module"`, scripts de desarrollo, construcción, preview, inicio y pruebas, dependencias de producción como Astro, adaptador `@astrojs/node`, React, Tailwind, bcryptjs, ioredis, nodemailer y pdf-lib, dependencias de desarrollo como `@types/node`, `typescript` y tipos específicos, y `engines.node >= 26.0.0`.

### strapi/package.json

`strapi/package.json` declara scripts propios de Strapi, dependencias de producción centradas en `@strapi/strapi`, plugins de usuarios y permisos, `pg`, React, React Router y styled-components, dependencias de desarrollo con `@types/node` y `typescript`, y `engines.node >= 22.0.0 <=26.x.x` con `npm >= 10.0.0`.

### Diferencias clave

| Aspecto | package.json raíz | strapi/package.json |
|---|---|---|
| Propósito | BFF Astro SSR | CMS Strapi v5 |
| Motor Node normativo | `>=26.0.0` | `>=22.0.0 <=26.x.x` |
| Base de construcción | `node:26-alpine` | `node:26-alpine` |
| Dependencia crítica de base de datos | Redis para sesiones y caché | PostgreSQL mediante `pg` |
| Script de inicio | `node ./dist/server/entry.mjs` | `strapi start` |
| Pruebas | `node --test tests/*.test.mjs` | Scripts de seed y `strapi` |

```mermaid
graph LR
RootPkg["package.json raíz"] --> EnginesRoot["engines.node >= 26.0.0"]
RootPkg --> AstroDeps["@astrojs/node, react, tailwindcss"]
RootPkg --> InfraDeps["bcryptjs, ioredis, nodemailer, pdf-lib"]
StrapiPkg["strapi/package.json"] --> EnginesStrapi["engines.node >= 22.0.0 <=26.x.x"]
StrapiPkg --> StrapiCore["@strapi/strapi, plugin-users-permissions"]
StrapiPkg --> DatabaseDep["pg"]
```

**Fuentes del diagrama**
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

**Fuentes de la sección**
- [package.json:1-40](file://package.json#L1-L40)
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

## Consideraciones de rendimiento

- Usa `package-lock.json` para reproducibilidad y aprovecha la capa de `npm install` antes de copiar el código fuente.
- Ejecuta `npm prune --omit=dev` en la imagen del BFF para eliminar dependencias de desarrollo.
- En Strapi, aumenta el heap de construcción con `NODE_OPTIONS=--max-old-space-size=4096` solo durante `npm run build`.
- Separa `dist`, `node_modules`, `public` y configuración en capas estables para maximizar la caché de Docker.
- Limita el tamaño de carga útil en Nginx según la ruta y aplica límites de tasa diferenciados.
- Usa healthchecks para detectar fallos antes de propagar tráfico.
- Mantén `strapi/public/uploads` y `strapi/private-files` fuera de la imagen cuando sea posible y monta volúmenes persistentes.

[No se requieren fuentes porque esta sección ofrece orientación general]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| Error de versión de Node | `engines.node` no coincide | Asegurar `node:26-alpine` y cumplir `engines.node >= 26.0.0` en el BFF |
| Fallo de peer dependencies | Dependencias conflictivas | Usar `npm install --legacy-peer-deps` en la etapa de construcción del BFF |
| Panel de Strapi no encuentra esquemas | `tsc` no copia JSON | Ejecutar los comandos de copia de `schema.json` y componentes JSON tras `npm run build` |
| Strapi no conecta a PostgreSQL | Variables `DATABASE_*` incorrectas | Verificar `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME` y `DATABASE_PASSWORD` |
| Caché o sesiones rotas | `REDIS_URL` o `REDIS_KEY_PREFIX` incorrectos | Revisar `docker-compose.staging.yml` y la red compartida |
| Nginx no alcanza el BFF | `PORT=4328` o `upstream astro_backend` mal configurado | Confirmar que `start.sh` lanza Astro en `127.0.0.1:4328` y que `nginx.conf` apunta al mismo upstream |
| Descargas privadas accesibles públicamente | Reglas de Nginx omitidas | Mantener bloqueos sobre `/uploads/privado`, `/private-files` y `/app/private-files` |
| Build lento por dependencias cambiantes | Copiar todo antes de instalar dependencias | Copiar primero `package*.json`, instalar, luego copiar el resto del código |
| Imagen demasiado grande | Incluir `node_modules` de desarrollo o archivos innecesarios | Aplicar `.dockerignore`, `npm prune --omit=dev` y excluir `strapi` del contexto raíz |

**Fuentes de la sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)

## Conclusiones

La construcción de imágenes debe respetar tres reglas claras: usar `node:26-alpine` y `engines.node >= 26.0.0` para el BFF, mantener los módulos `.mjs` de `src/lib` sin compilación TypeScript adicional y conservar sus pares `.d.mts`, y separar claramente la construcción de Strapi del tiempo de ejecución con PostgreSQL, Redis y variables de entorno específicas. Nginx actúa como puerta única hacia el BFF en `4328` y hacia Strapi en `1337`, aplicando seguridad, límites de tasa y protección explícita de contenido privado.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]

## Apéndices

### Ejemplos de construcción

```bash
docker build -t formacion-bff-staging .
docker build -t formacion-strapi-staging ./strapi
docker compose -f docker-compose.staging.yml up --build
```

### Optimización de caché de capas

1. Copiar `package*.json` antes del código fuente.
2. Instalar dependencias en una capa separada.
3. Copiar el código fuente después de instalar dependencias.
4. Ejecutar `npm run build` en una capa posterior.
5. Eliminar dependencias de desarrollo con `npm prune --omit=dev`.
6. Excluir `node_modules`, `dist`, `.git`, `strapi` y `.env` con `.dockerignore`.

### Resolución de dependencias locales

Las dependencias locales se resuelven desde `package.json` y `package-lock.json`. Si un paquete local no está publicado, asegúrate de que esté referenciado correctamente en `package.json` y presente en el contexto de construcción. Para Strapi, confirma que `strapi/package.json` y `strapi/Dockerfile` comparten el mismo contexto.

### Errores comunes durante el build

- Versión de Node incompatible con `engines.node`.
- Fallo de `peerDependencies` sin `--legacy-peer-deps`.
- Esquemas JSON faltantes en `dist/src` de Strapi.
- Variables de base de datos no definidas.
- Redis inaccesible por nombre de host o puerto incorrecto.
- Nginx bloqueando rutas privadas por regla estricta.
- Imagen grande por incluir `node_modules` de desarrollo.

### Tabla de variables de entorno agrupadas por servicio

| Servicio | Variable | Propósito | Categoría |
|---|---|---|---|
| BFF Astro | `APP_ENV` | Entorno de aplicación | Configuración |
| BFF Astro | `STAGING_NOINDEX` | Control de indexación en staging | Configuración |
| BFF Astro | `WOMPI_ENV` | Entorno de pagos | Configuración |
| BFF Astro | `APP_URL` | URL pública del portal | Configuración |
| BFF Astro | `STRAPI_URL` | Endpoint del CMS Strapi | Integración |
| BFF Astro | `STRAPI_TOKEN` | Token de acceso a Strapi | Credencial |
| BFF Astro | `REDIS_URL` | Conexión a Redis | Conexión |
| BFF Astro | `REDIS_KEY_PREFIX` | Prefijo de claves en Redis | Configuración |
| BFF Astro | `PORTAL_COOKIE_NAME` | Nombre de cookie de sesión de estudiante | Seguridad |
| BFF Astro | `ADMIN_COOKIE_NAME` | Nombre de cookie de sesión de operador | Seguridad |
| BFF Astro | `PRIVATE_FILES_DIR` | Directorio de archivos privados | Configuración |
| BFF Astro | `RESERVAS_API_URL` | Endpoint de reservas | Integración |
| BFF Astro | `RESERVAS_PUBLIC_URL` | URL pública de reservas | Configuración |
| BFF Astro | `RESERVAS_SYNC_TOKEN` | Token de sincronización de reservas | Credencial |
| BFF Astro | `FORMACION_CACHE_SECRET` | Firma de invalidación de caché | Credencial |
| BFF Astro | `FORMACION_RESERVAS_HMAC_SECRET` | Firma HMAC de reservas | Credencial |
| BFF Astro | `FORMACION_IWAGRANJA_SSO_SECRET` | Clave SSO iwagranja | Credencial |
| BFF Astro | `FORMACION_RESERVAS_SSO_SECRET` | Clave SSO reservas | Credencial |
| BFF Astro | `ADMIN_USER` | Usuario administrador inicial | Credencial |
| BFF Astro | `ADMIN_PASS_HASH` | Hash de contraseña administrador | Credencial |
| BFF Astro | `OPERADORES_JSON_B64` | Operadores codificados | Credencial |
| BFF Astro | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_IGNORE_TLS` | Envío de correos | Conexión |
| BFF Astro | `N8N_FORMACION_WEBHOOK_URL` | Webhook n8n | Integración |
| BFF Astro | `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY` | Vector store Qdrant | Conexión |
| BFF Astro | `NODE_ENV` | Modo de ejecución | Configuración |
| BFF Astro | `HOST`, `PORT` | Bind interno del servidor Astro | Conexión |
| Strapi | `DATABASE_CLIENT`, `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_SSL` | Conexión PostgreSQL | Conexión |
| Strapi | `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY` | Firmas y cifrado de Strapi | Credencial |
| Strapi | `APP_URL` | URL pública de Strapi | Configuración |
| Strapi | `FORMACION_CACHE_URL`, `FORMACION_CACHE_SECRET` | Invalidación de caché | Integración |
| Strapi | `RESERVAS_API_URL`, `RESERVAS_SYNC_TOKEN` | Integración con reservas | Integración |
| Strapi | `NODE_ENV`, `HOST`, `PORT` | Bind y modo de ejecución | Conexión |

Nunca incluyas valores reales de credenciales en imágenes ni en logs. Usa variables de entorno inyectadas por el orquestador o gestor de secretos.

**Fuentes de la sección**
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)