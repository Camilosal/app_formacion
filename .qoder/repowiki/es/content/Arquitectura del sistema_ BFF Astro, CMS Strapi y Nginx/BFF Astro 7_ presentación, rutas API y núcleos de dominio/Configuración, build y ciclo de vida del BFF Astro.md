# Configuración, build y ciclo de vida del BFF Astro

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)
- [tsconfig.json](file://tsconfig.json)
- [src/env.d.ts](file://src/env.d.ts)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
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

Este documento describe el Backend-for-Frontend construido con Astro 7 como proceso Node.js independiente, no como parte del servidor Strapi. El BFF sirve las páginas `.astro`, compila rutas API TypeScript dentro de `src/pages/api` y expone un endpoint de salud para orquestadores y gateways. La versión mínima declarada de Node es `>=26.0.0` mediante el campo `engines` de `package.json`.

El despliegue usa dos imágenes: una etapa de construcción sobre `node:26-alpine` que ejecuta `npm run build` y genera `dist`, y una imagen de producción que copia `dist`, `node_modules`, `public` y la configuración de Nginx. El proceso de Astro escucha internamente en `127.0.0.1:4328`, mientras Nginx expone el puerto `80` al exterior.

## Estructura del proyecto

La raíz contiene los artefactos de construcción y ejecución del BFF:

| Archivo | Responsabilidad |
|---|---|
| `package.json` | Declaración de dependencias, scripts, tipo `module` y requisito normativo `engines.node >= 26.0.0`. |
| `astro.config.mjs` | Salida `server`, adaptador `@astrojs/node` en modo `standalone`, React, Tailwind CSS vía Vite y desactivación de `checkOrigin`. |
| `Dockerfile` | Etapa `build` sobre `node:26-alpine`, compilación de Astro, eliminación de dependencias de desarrollo y arranque del BFF junto a Nginx. |
| `nginx.conf` | Proxy inverso hacia `127.0.0.1:4328`, cabeceras de seguridad, límites de tasa, bloqueo de rutas sensibles y reenvío a Strapi. |
| `tsconfig.json` | Extiende la configuración estricta de Astro, activa JSX React y mapea `@/*` a `src/*`. |
| `src/env.d.ts` | Referencia global a `astro/client` para tipos de entorno y cliente de Astro. |
| `src/pages/api/health.ts` | Endpoint GET `/api/health` usado por `HEALTHCHECK` de Docker y por gateways. |
| `src/lib/redis.ts` | Cliente ioredis con degradación silenciosa y funciones de caché. |
| `src/lib/strapi.ts` | Cliente HTTP a Strapi con token, timeouts y función `strapiHealth`. |

```mermaid
graph TB
Cliente["Cliente web"] --> Nginx["Nginx en puerto 80"]
Nginx --> AstroBFF["Proceso Astro SSR en 127.0.0.1:4328"]
AstroBFF --> Strapi["Strapi v5"]
AstroBFF --> Redis["Redis"]
Nginx --> Strapi
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:41-56](file://Dockerfile#L41-L56)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)
- [src/env.d.ts:1-2](file://src/env.d.ts#L1-L2)

## Componentes principales

### package.json

`package.json` define el paquete como `"type": "module"` y declara las dependencias runtime del BFF:

| Dependencia | Rol en el BFF |
|---|---|
| `astro` | Motor de compilación y servidor SSR. |
| `@astrojs/node` | Adaptador que empaqueta la salida de Astro para ejecutarla directamente con Node. |
| `@astrojs/react` | Integración de React para componentes renderizados desde Astro. |
| `tailwindcss` y `@tailwindcss/vite` | Sistema de estilos aplicado por Vite durante el build. |
| `react` y `react-dom` | Runtime de React requerido por la integración `@astrojs/react`. |
| `bcryptjs` | Hashing de contraseñas para sesiones de operador. |
| `ioredis` | Cliente de Redis para caché y estado temporal. |
| `katex` | Renderizado matemático; copiado antes del build por `scripts/copy-katex.mjs`. |
| `nanoid` | Generación de identificadores seguros. |
| `nodemailer` | Envío de correos desde endpoints del BFF. |
| `pdf-lib` | Generación o manipulación de PDFs, por ejemplo certificados. |
| `qrcode` | Generación de códigos QR. |

Los scripts más relevantes son:

| Script | Comando real | Uso |
|---|---|---|
| `dev` | `astro dev` | Servidor de desarrollo local. |
| `prebuild` | `node scripts/copy-katex.mjs` | Preparación previa a la compilación. |
| `build` | `astro build` | Compilación de Astro hacia `dist/server`. |
| `preview` | `astro preview` | Vista previa de la salida de build. |
| `start` | `node ./dist/server/entry.mjs` | Arranque del BFF compilado. |
| `test` | `node --test tests/*.test.mjs` | Ejecución de pruebas nativas de Node. |

El requisito normativo es explícito:

```json
"engines": {
  "node": ">=26.0.0"
}
```

Esto debe interpretarse como un contrato de plataforma: el BFF está diseñado para ejecutarse sobre Node 26 o superior, tanto en desarrollo como en contenedor.

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)

### astro.config.mjs

La configuración establece el comportamiento de compilación y adaptación:

| Opción | Valor | Implicación |
|---|---|---|
| `site` | `process.env.APP_URL || 'https://formacion.iwage.co'` | Origen base de URLs canónicas. |
| `output` | `'server'` | Produce un servidor Node, no archivos estáticos. |
| `adapter` | `node({ mode: 'standalone' })` | Genera `dist/server/entry.mjs` con dependencias listas para `node`. |
| `integrations` | `[react()]` | Habilita soporte de React. |
| `vite.plugins` | `[tailwindcss()]` | Aplica Tailwind CSS durante el build. |
| `security.checkOrigin` | `false` | Desactiva la validación estricta de origen. |

Astro compila las páginas `.astro` y las rutas API TypeScript de `src/pages/api`. Los módulos ESM de dominio bajo `src/lib` con extensión `.mjs` no pasan por un paso de compilación de TypeScript; su tipado proviene de los archivos `.d.mts` escritos manualmente. Por tanto, el build de Astro transforma `.astro` y `.ts`, pero no vuelve a compilar los núcleos `.mjs`.

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [tsconfig.json:1-14](file://tsconfig.json#L1-L14)

### Dockerfile

El archivo raíz define dos etapas:

1. **Etapa `build`** basada en `node:26-alpine`:
   - Instala dependencias con `npm install --legacy-peer-deps`.
   - Copia el código fuente.
   - Ejecuta `npm run build`.
   - Elimina dependencias de desarrollo con `npm prune --omit=dev`.

2. **Etapa `production`** también basada en `node:26-alpine`:
   - Instala `nginx`, `libcap` y `curl`.
   - Crea directorios de caché y permisos para Nginx.
   - Copia `dist`, `node_modules`, `package.json` y `public`.
   - Copia `nginx/security-headers.conf` y `nginx.conf`.
   - Crea el usuario `astro` con UID/GID `1001`.
   - Prepara `/app/private-files/recursos` y `/app/private-files/evidencias`.
   - Asigna capacidades a Nginx para escuchar puertos bajos.
   - Expone el puerto `80`.
   - Define `HEALTHCHECK` sobre `http://127.0.0.1/api/health`.
   - Genera `/start.sh`, que inicia el BFF en `HOST=127.0.0.1 PORT=4328` y luego ejecuta Nginx en primer plano.

El comando final es `CMD ["/start.sh"]`.

```mermaid
flowchart TD
Inicio["node:26-alpine"] --> Instalar["npm install --legacy-peer-deps"]
Instalar --> Copiar["Copiar package.json y código"]
Copiar --> Build["npm run build"]
Build --> Prune["npm prune --omit=dev"]
Prune --> ImagenProduccion["Imagen de producción node:26-alpine"]
ImagenProduccion --> CopiarDist["Copiar dist, node_modules, public"]
CopiarDist --> ConfigurarNginx["Configurar nginx y permisos"]
ConfigurarNginx --> Exponer["EXPOSE 80"]
Exponer --> Healthcheck["HEALTHCHECK /api/health"]
Healthcheck --> StartScript["/start.sh"]
StartScript --> BFF["node ./dist/server/entry.mjs en 127.0.0.1:4328"]
BFF --> Nginx["nginx -g daemon off"]
```

**Fuentes del diagrama**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

### src/env.d.ts

El archivo solo referencia `astro/client`:

```typescript
/// <reference types="astro/client" />
```

Su propósito es habilitar los tipos globales de Astro para el cliente y para el entorno de build. Las variables de entorno reales consumidas por el BFF se leen directamente desde `process.env` en tiempo de ejecución, por ejemplo `APP_URL`, `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL` y `REDIS_KEY_PREFIX`. No hay un archivo `.env` ni un esquema de validación incluido en este repositorio.

**Fuentes de sección**
- [src/env.d.ts:1-2](file://src/env.d.ts#L1-L2)
- [astro.config.mjs:7](file://astro.config.mjs#L7)
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/redis.ts:3-4](file://src/lib/redis.ts#L3-L4)

### src/pages/api/health.ts

El endpoint expone un método `GET` que realiza dos comprobaciones en paralelo:

- `strapiHealth()` desde `src/lib/strapi.ts`.
- `pingRedis()` desde `src/lib/redis.ts`.

El resultado `ok` depende exclusivamente de Strapi. Si Redis no está disponible, la conexión falla silenciosamente y `redisOk` es `false`, pero la respuesta puede seguir siendo `200` si Strapi responde correctamente. La respuesta incluye:

| Campo | Significado |
|---|---|
| `ok` | Indica si Strapi respondió correctamente. |
| `service` | Identificador `app_formacion`. |
| `strapi` | Estado de la comprobación de Strapi. |
| `redis` | Estado de la comprobación de Redis. |
| `timestamp` | Hora ISO de la respuesta. |

El estado HTTP es `200` cuando `ok` es verdadero y `503` cuando es falso. La cabecera `Cache-Control` es `no-store`.

```mermaid
sequenceDiagram
participant Docker as "Orquestador"
participant Nginx as "Nginx"
participant Health as "GET /api/health"
participant Strapi as "Strapi"
participant Redis as "Redis"
Docker->>Nginx : HEALTHCHECK http : //127.0.0.1/api/health
Nginx->>Health : GET /api/health
Health->>Strapi : strapiHealth()
Health->>Redis : pingRedis()
Strapi-->>Health : ok o error
Redis-->>Health : pong o error
Health-->>Nginx : JSON con ok, service, strapi, redis, timestamp
Nginx-->>Docker : 200 o 503
```

**Fuentes del diagrama**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)
- [Dockerfile:38-39](file://Dockerfile#L38-L39)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [Dockerfile:38-39](file://Dockerfile#L38-L39)

## Vista general de la arquitectura

El BFF no es Strapi. Es un proceso Node.js generado por Astro que sirve contenido dinámico y enruta solicitudes a través de Nginx.

```mermaid
graph TB
subgraph "Contenedor de producción"
Nginx["Nginx<br/>puerto 80"]
BFF["Astro BFF<br/>127.0.0.1:4328"]
PrivateFiles["/app/private-files"]
end
subgraph "Servicios externos"
Strapi["Strapi v5<br/>formacion_strapi:1337"]
Redis["Redis"]
end
Cliente["Cliente"] --> Nginx
Nginx --> BFF
Nginx --> Strapi
BFF --> Strapi
BFF --> Redis
BFF --> PrivateFiles
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:13-56](file://Dockerfile#L13-L56)
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/redis.ts:3-4](file://src/lib/redis.ts#L3-L4)

## Análisis detallado por componente

### Proceso de build

El flujo de construcción es:

1. `npm install --legacy-peer-deps` resuelve dependencias sin exigir coincidencia estricta de versiones peer.
2. `npm run prebuild` ejecuta `scripts/copy-katex.mjs`.
3. `npm run build` ejecuta `astro build`.
4. `npm prune --omit=dev` elimina dependencias de desarrollo.
5. La imagen de producción copia `dist`, `node_modules`, `package.json` y `public`.

Las rutas API TypeScript de `src/pages/api` se exponen como rutas del servidor Astro. Las páginas `.astro` se compilan según `astro.config.mjs`. Los archivos `.mjs` de `src/lib` permanecen como módulos ESM originales; su tipado proviene de los archivos `.d.mts` asociados.

```mermaid
flowchart LR
Source["Código fuente"] --> Prebuild["npm run prebuild"]
Prebuild --> AstroBuild["astro build"]
AstroBuild --> Dist["dist/server/entry.mjs"]
Dist --> Start["npm start"]
Start --> BFF["Proceso Astro en 127.0.0.1:4328"]
```

**Fuentes del diagrama**
- [package.json:6-12](file://package.json#L6-L12)
- [Dockerfile:5-10](file://Dockerfile#L5-L10)
- [Dockerfile:19-22](file://Dockerfile#L19-L22)
- [Dockerfile:41-56](file://Dockerfile#L41-L56)

**Fuentes de sección**
- [package.json:6-12](file://package.json#L6-L12)
- [Dockerfile:5-10](file://Dockerfile#L5-L10)
- [Dockerfile:19-22](file://Dockerfile#L19-L22)
- [Dockerfile:41-56](file://Dockerfile#L41-L56)

### Ciclo de vida de una solicitud

Una solicitud típica sigue este orden:

1. El cliente llega a Nginx en el puerto `80`.
2. Nginx aplica cabeceras de seguridad, límites de tasa y reglas de bloqueo.
3. Las rutas `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` se reenvían a Strapi.
4. Las rutas `/uploads` públicas se reenvían a Strapi con caché público.
5. El resto se reenvía al BFF Astro en `127.0.0.1:4328`.
6. Astro procesa la página `.astro` o ejecuta la ruta API de `src/pages/api`.
7. El BFF llama a Strapi o Redis según la lógica del endpoint.
8. Nginx devuelve la respuesta al cliente.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant Astro as "Astro BFF"
participant Strapi as "Strapi"
participant Redis as "Redis"
Cliente->>Nginx : Solicitud HTTP
Nginx->>Nginx : Validar rutas y cabeceras
alt Ruta administrativa o pública de Strapi
Nginx->>Strapi : Reenvío directo
Strapi-->>Nginx : Respuesta
else Ruta del BFF
Nginx->>Astro : Proxy a 127.0.0.1 : 4328
Astro->>Strapi : Consulta datos
Astro->>Redis : Lectura o escritura opcional
Strapi-->>Astro : Datos
Redis-->>Astro : Estado de caché
Astro-->>Nginx : Página o JSON
Nginx-->>Cliente : Respuesta final
end
```

**Fuentes del diagrama**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)
- [src/lib/redis.ts:47-66](file://src/lib/redis.ts#L47-L66)

**Fuentes de sección**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)
- [src/lib/redis.ts:47-66](file://src/lib/redis.ts#L47-L66)

### Seguridad perimetral de Nginx

Nginx protege el BFF y Strapi mediante reglas específicas:

| Regla | Comportamiento |
|---|---|
| `/api/health` | Proxy sin caché ni límite de tasa. |
| `/users-permissions` y `/content-type-builder` | Devuelve `403`. |
| `/uploads/privado` | Devuelve `403`. |
| `/private-files` y `/app/private-files` | Devuelve `403`. |
| `/admin` y rutas internas de Strapi | Reenvía a `formacion_strapi:1337`. |
| `/uploads` | Reenvía a Strapi con caché público. |
| `/api/auth/magic-request` | Aplica zona `auth_magic` con límite de tasa. |
| `/` | Proxy general con límite `general`. |

Los archivos privados de evidencias y recursos no tienen URL pública directa. Solo los endpoints del BFF pueden acceder a ellos tras aplicar ACL.

**Fuentes de sección**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)

### Variables de entorno críticas

| Variable | Fuente | Uso |
|---|---|---|
| `APP_URL` | `astro.config.mjs` | Origen base del sitio. |
| `STRAPI_URL` | `src/lib/strapi.ts` | Dirección base de Strapi. |
| `STRAPI_TOKEN` | `src/lib/strapi.ts` | Token `Authorization Bearer`. |
| `REDIS_URL` | `src/lib/redis.ts` | Conexión a Redis. |
| `REDIS_KEY_PREFIX` | `src/lib/redis.ts` | Prefijo de claves de caché. |

Ninguna de estas variables se valida en el código mostrado. Deben suministrarse por el orquestador, el entorno de contenedor o el sistema de variables correspondiente.

**Fuentes de sección**
- [astro.config.mjs:7](file://astro.config.mjs#L7)
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/redis.ts:3-4](file://src/lib/redis.ts#L3-L4)

## Análisis de dependencias

Las dependencias runtime forman tres grupos funcionales:

1. **Motor de presentación**: `astro`, `@astrojs/node`, `@astrojs/react`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`.
2. **Comunicación externa**: `ioredis` y `nodemailer`.
3. **Utilidades de negocio**: `bcryptjs`, `katex`, `nanoid`, `pdf-lib`, `qrcode`.

```mermaid
graph TB
Astro["astro"] --> NodeAdapter["@astrojs/node"]
Astro --> ReactIntegration["@astrojs/react"]
ReactIntegration --> React["react"]
ReactIntegration --> ReactDOM["react-dom"]
Astro --> Tailwind["@tailwindcss/vite"]
Tailwind --> TailwindCSS["tailwindcss"]
Health["health.ts"] --> StrapiClient["strapi.ts"]
Health --> RedisClient["redis.ts"]
StrapiClient --> Fetch["fetch"]
RedisClient --> IORedis["ioredis"]
```

**Fuentes del diagrama**
- [package.json:14-29](file://package.json#L14-L29)
- [astro.config.mjs:1-13](file://astro.config.mjs#L1-L13)
- [src/pages/api/health.ts:1-4](file://src/pages/api/health.ts#L1-L4)
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/redis.ts:1](file://src/lib/redis.ts#L1)

**Fuentes de sección**
- [package.json:14-29](file://package.json#L14-L29)
- [astro.config.mjs:1-13](file://astro.config.mjs#L1-L13)
- [src/pages/api/health.ts:1-4](file://src/pages/api/health.ts#L1-L4)
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/redis.ts:1](file://src/lib/redis.ts#L1)

## Consideraciones de rendimiento

Para SSR bajo `@astrojs/node`, las optimizaciones más relevantes derivadas del código actual son:

- Mantener `output: 'server'` y `adapter: node({ mode: 'standalone' })` para evitar empaquetar todo como un único bundle innecesario.
- Usar `npm prune --omit=dev` en producción para reducir tamaño y superficie de ejecución.
- Aprovechar la comprobación paralela de salud en `Promise.all([strapiHealth(), pingRedis()])` para minimizar latencia del health check.
- Permitir degradación silenciosa de Redis sin bloquear la respuesta principal.
- Aplicar límites de tasa en Nginx para proteger el BFF contra picos.
- Evitar cachear `/api/health` y otras respuestas sensibles.
- Limitar tiempos de espera en llamadas a Strapi mediante `AbortSignal.timeout`.
- Separar claramente el proceso Astro del proxy Nginx para permitir escalado independiente.
- No exponer `private-files` ni `/uploads/privado` directamente.
- Verificar `engines.node >= 26.0.0` antes de instalar dependencias en entornos nuevos.

[Esta sección ofrece orientación general basada en el código analizado y no requiere fuentes adicionales.]

## Guía de resolución de problemas

### Errores comunes al construir o ejecutar bajo Node 26 Alpine

| Síntoma | Causa probable | Acción |
|---|---|---|
| `npm ERR! engines.node` | Se ejecuta con Node inferior a `26.0.0`. | Actualizar Node a `>=26.0.0`. |
| Error de dependencias peer | Resolución estricta de versiones peer. | Usar `npm install --legacy-peer-deps`. |
| Fallo de build por `copy-katex.mjs` | Script previo no encontrado o fallido. | Verificar `scripts/copy-katex.mjs` antes de `npm run build`. |
| `Cannot find module './dist/server/entry.mjs'` | `npm run build` no se ejecutó o falló. | Ejecutar `npm run build` y revisar `dist/server`. |
| Puerto `4328` ocupado | Otro proceso escucha en `127.0.0.1:4328`. | Detener el proceso existente o cambiar `PORT`. |
| `HEALTHCHECK` siempre falla | Strapi no responde o `STRAPI_URL` es incorrecto. | Verificar `STRAPI_URL` y `STRAPI_TOKEN`. |
| `/api/health` devuelve `503` | Strapi no respondió correctamente. | Inspeccionar logs de Strapi y red. |
| Redis no aparece disponible | `REDIS_URL` inválido o Redis no accesible. | Verificar `REDIS_URL` y conectividad. |
| Permiso denegado en `private-files` | Usuario `astro` sin acceso. | Ejecutar `/start.sh` y verificar `chown` y `chmod`. |
| Nginx no escucha puerto `80` | Falta `libcap` o capacidad `cap_net_bind_service`. | Verificar instalación y `setcap` en `Dockerfile`. |

### Diagnóstico recomendado

1. Ejecutar `node --version` y confirmar `>=26.0.0`.
2. Ejecutar `npm run build` y revisar errores de `astro build`.
3. Ejecutar `npm start` localmente y probar `http://127.0.0.1:4328/api/health`.
4. Verificar que Nginx proxyee `/` a `127.0.0.1:4328`.
5. Confirmar que `STRAPI_URL` apunta al servicio Strapi correcto.
6. Confirmar que `REDIS_URL` sea alcanzable desde el contenedor.
7. Revisar permisos de `/app/private-files`.
8. Consultar logs de Nginx y del proceso Astro.

**Fuentes de sección**
- [package.json:36-38](file://package.json#L36-L38)
- [Dockerfile:5-10](file://Dockerfile#L5-L10)
- [Dockerfile:38-56](file://Dockerfile#L38-L56)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Conclusión

El BFF Astro se define por tres contratos claros:

- **Plataforma**: Node `>=26.0.0` declarado en `engines`.
- **Build**: `astro.config.mjs` produce un servidor `server` con adaptador `@astrojs/node standalone`, React y Tailwind CSS.
- **Ciclo de vida**: `Dockerfile` compila en `node:26-alpine`, copia `dist`, `node_modules` y `public`, arranca el BFF en `127.0.0.1:4328` y expone Nginx en `80`.

El endpoint `/api/health` es el punto de verificación principal para orquestadores y gateways. Su estado depende de Strapi, mientras Redis degrada silenciosamente. Nginx protege rutas sensibles, limita tasas y separa tráfico entre Strapi y el BFF. Para mantener estabilidad en producción, es esencial respetar la versión de Node, validar `STRAPI_URL` y `REDIS_URL`, y no exponer directamente los archivos privados.

[Esta sección resume hallazgos sin analizar archivos específicos.]