# Configuración runtime de Strapi: servidor, base de datos, Admin, plugins y middlewares

<cite>
**Archivos referenciados en este documento**
- [strapi/package.json](file://strapi/package.json)
- [strapi/tsconfig.json](file://strapi/tsconfig.json)
- [strapi/Dockerfile](file://strapi/Dockerfile)
- [strapi/config/server.ts](file://strapi/config/server.ts)
- [strapi/config/database.ts](file://strapi/config/database.ts)
- [strapi/config/admin.ts](file://strapi/config/admin.ts)
- [strapi/config/plugins.ts](file://strapi/config/plugins.ts)
- [strapi/config/middlewares.ts](file://strapi/config/middlewares.ts)
- [strapi/config/api.ts](file://strapi/config/api.ts)
- [strapi/src/index.ts](file://strapi/src/index.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto Strapi](#estructura-del-proyecto-strapi)
3. [Componentes clave de la configuración runtime](#componentes-clave-de-la-configuración-runtime)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe la configuración runtime del servicio CMS Strapi v5 alojado bajo `strapi/`. El objetivo es explicar cómo se arranca el servidor, cómo se conecta a PostgreSQL, cómo se configura el panel administrativo, los plugins, los middlewares globales y las rutas API, y cómo todo esto interactúa con el contenedor Docker.

El servicio Strapi es independiente del BFF Astro. Tiene su propio `package.json`, `tsconfig.json`, `Dockerfile`, variables de entorno y conexión a PostgreSQL. No debe describirse como parte única del portal; forma un plano de ejecución separado detrás de nginx.conf junto al adaptador Node de Astro.

La documentación está orientada tanto a personas con conocimientos técnicos limitados como a desarrolladores que necesitan entender el flujo desde el contenedor hasta PostgreSQL.

## Estructura del proyecto Strapi

El directorio `strapi/` contiene una aplicación Strapi v5 completa y autocontenida:

| Elemento | Propósito |
|---|---|
| `package.json` | Define el nombre `formacion-strapi`, scripts `develop`, `start`, `build`, `strapi` y `seed:marcas`, dependencias de Strapi v5, plugin `users-permissions`, driver `pg` y requisitos de versión de Node. |
| `tsconfig.json` | Configura TypeScript para CommonJS, incluye `src` y `config`, excluye `node_modules` y `dist`, y apunta `outDir` a `dist`. |
| `Dockerfile` | Construye una imagen basada en `node:26-alpine`, instala dependencias, compila el admin de Strapi, copia esquemas JSON y expone el puerto `1337`. |
| `config/server.ts` | Define host, puerto, claves de aplicación, URL base y comportamiento proxy. |
| `config/database.ts` | Define la conexión PostgreSQL mediante el cliente `postgres` y el pool de conexiones. |
| `config/admin.ts` | Define secretos del panel administrativo, tokens de API y transferencias. |
| `config/plugins.ts` | Registra o configura plugins, actualmente `users-permissions`. |
| `config/middlewares.ts` | Aplica middlewares globales como logger, errores, seguridad, CORS, cuerpo de petición, sesión y archivos públicos. |
| `config/api.ts` | Configura límites REST, conteo y opciones de respuesta. |
| `src/index.ts` | Bootstrap de la aplicación que aplica índices y restricciones DDL sobre PostgreSQL. |
| `scripts/` | Scripts de siembra y provisionamiento específicos de Strapi. |
| `private-files/` | Almacenamiento privado de evidencias y recursos protegidos. |
| `public/uploads/` | Directorio público de cargas gestionadas por Strapi. |

```mermaid
graph TB
A["Contenedor Strapi<br/>node:26-alpine"] --> B["Servidor Strapi<br/>server.ts"]
B --> C["Base de datos PostgreSQL<br/>database.ts"]
B --> D["Panel administrativo<br/>admin.ts"]
B --> E["Plugins<br/>plugins.ts"]
B --> F["Middlewares globales<br/>middlewares.ts"]
B --> G["Rutas API REST<br/>api.ts"]
B --> H["Bootstrap DDL<br/>src/index.ts"]
A --> I["Cargas públicas<br/>public/uploads"]
A --> J["Archivos privados<br/>private-files"]
```

**Fuentes del diagrama**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [strapi/config/api.ts:1-8](file://strapi/config/api.ts#L1-L8)
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)

**Fuentes de sección**
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [strapi/tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

## Componentes clave de la configuración runtime

La configuración runtime de Strapi se divide en capas claras:

1. **Entorno y construcción**: `package.json`, `tsconfig.json` y `Dockerfile`.
2. **Servidor**: `config/server.ts` define dónde escucha la aplicación.
3. **Base de datos**: `config/database.ts` define la conexión PostgreSQL.
4. **Administración**: `config/admin.ts` protege el panel y los tokens.
5. **Plugins**: `config/plugins.ts` activa o configura módulos adicionales.
6. **Middlewares**: `config/middlewares.ts` aplica transformación, seguridad y sesiones.
7. **API pública**: `config/api.ts` limita y controla respuestas REST.
8. **Arranque**: `src/index.ts` aplica cambios estructurales en PostgreSQL durante el arranque.

Esta separación permite cambiar entornos sin modificar lógica de negocio, mantener secretos fuera del código y aislar Strapi del BFF Astro.

**Fuentes de sección**
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)
- [strapi/tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [strapi/config/api.ts:1-8](file://strapi/config/api.ts#L1-L8)
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)

## Vista general de la arquitectura

El flujo runtime comienza en el contenedor Strapi y termina en PostgreSQL. El orden de procesamiento de una petición sigue esta secuencia:

```mermaid
sequenceDiagram
participant Cliente as "Cliente o BFF"
participant Nginx as "nginx.conf"
participant Strapi as "Strapi server.ts"
participant Middleware as "middlewares.ts"
participant Plugin as "plugins.ts"
participant API as "api.ts"
participant DB as "PostgreSQL"
participant Bootstrap as "src/index.ts"
Cliente->>Nginx : "Petición HTTP"
Nginx->>Strapi : "Reenvío al puerto 1337"
Strapi->>Bootstrap : "Bootstrap DDL"
Bootstrap->>DB : "Crear índices y restricciones"
Strapi->>Middleware : "Procesar petición"
Middleware->>Plugin : "Aplicar reglas de usuarios-permissions"
Plugin->>API : "Enrutamiento y validación"
API->>DB : "Consulta o escritura"
DB-->>API : "Resultado"
API-->>Cliente : "Respuesta REST"
```

**Fuentes del diagrama**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)
- [strapi/config/api.ts:1-8](file://strapi/config/api.ts#L1-L8)
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)

## Análisis detallado por componente

### Servidor: host, puerto, claves y proxy

El archivo `config/server.ts` define el comportamiento del servidor Strapi. Expone host, puerto, claves de aplicación, URL base y activación del proxy.

| Variable de entorno | Valor predeterminado | Uso |
|---|---:|---|
| `HOST` | `0.0.0.0` | Dirección de escucha del servidor. |
| `PORT` | `1337` | Puerto interno de Strapi. |
| `APP_KEYS` | Array vacío | Claves de firma de cookies y sesiones. |
| `APP_URL` | `https://formacion.iwage.co` | URL base usada por Strapi. |
| `proxy` | `true` | Indica que Strapi opera detrás de un proxy inverso como nginx. |

El valor predeterminado de `HOST` permite escuchar en todas las interfaces dentro del contenedor, lo cual es necesario cuando nginx u orquestadores reenvían tráfico. El puerto `1337` coincide con `EXPOSE 1337` en el `Dockerfile`.

```mermaid
flowchart TD
Inicio["Inicio de Strapi"] --> LeerHost["Leer HOST"]
LeerHost --> LeerPuerto["Leer PORT"]
LeerPuerto --> LeerClaves["Leer APP_KEYS"]
LeerClaves --> LeerUrl["Leer APP_URL"]
LeerUrl --> Proxy{"¿Proxy activado?"}
Proxy --> |Sí| Escuchar["Escuchar en HOST:PORT"]
Proxy --> |No| Escuchar
Escuchar --> Listo["Servidor listo"]
```

**Fuentes del diagrama**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)

**Fuentes de sección**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)

### Base de datos: conexión PostgreSQL mediante pg

El archivo `config/database.ts` configura la conexión a PostgreSQL usando el cliente `postgres`. Las credenciales provienen de variables de entorno, lo cual mantiene secretos fuera del código fuente.

| Variable de entorno | Valor predeterminado | Uso |
|---|---:|---|
| `DATABASE_HOST` | `sostenibilidad_db` | Host del servidor PostgreSQL. |
| `DATABASE_PORT` | `5432` | Puerto PostgreSQL. |
| `DATABASE_NAME` | `formacion` | Nombre de la base de datos. |
| `DATABASE_USERNAME` | `admin` | Usuario de conexión. |
| `DATABASE_PASSWORD` | cadena vacía | Contraseña de conexión. |
| `DATABASE_SSL` | `false` | Activación opcional de SSL. |
| `DATABASE_POOL_MIN` | `2` | Conexiones mínimas del pool. |
| `DATABASE_POOL_MAX` | `10` | Conexiones máximas del pool. |

El pool de conexiones permite manejar múltiples peticiones concurrentes sin abrir una conexión nueva por cada operación. En producción, `DATABASE_SSL` puede activarse según la infraestructura de bases de datos.

```mermaid
flowchart TD
Arranque["Arranque de Strapi"] --> Configurar["Cargar database.ts"]
Configurar --> LeerVariables["Leer DATABASE_*"]
LeerVariables --> Conectar["Conectar con pg"]
Conectar --> Pool{"Pool disponible"}
Pool --> |Sí| Operaciones["Consultas y escrituras"]
Pool --> |No| Esperar["Esperar conexión"]
Operaciones --> Resultado["Resultado SQL"]
```

**Fuentes del diagrama**
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)

**Fuentes de sección**
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)

### Panel administrativo: autenticación y tokens

El archivo `config/admin.ts` configura la seguridad del panel administrativo. Usa variables de entorno para secretos JWT, salt de token de API y salt de transferencia.

| Variable de entorno | Uso |
|---|---|
| `ADMIN_JWT_SECRET` | Firma de sesiones del administrador. |
| `API_TOKEN_SALT` | Salt para tokens de acceso a la API. |
| `TRANSFER_TOKEN_SALT` | Salt para operaciones de importación/exportación. |
| `ENCRYPTION_KEY` | Clave de cifrado de secretos internos. |

Estos valores deben generarse por entorno y nunca compartirse entre local, staging y producción.

**Fuentes de sección**
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)

### Plugins: registro y configuración

El archivo `config/plugins.ts` registra el plugin `users-permissions` y expone su configuración. Actualmente define el `jwtSecret` del plugin, con un valor predeterminado explícito.

| Variable de entorno | Valor predeterminado | Uso |
|---|---|---|
| `JWT_SECRET` | `formacion-jwt-secret-change-me` | Firma JWT del plugin de usuarios y permisos. |

Este plugin gestiona roles y permisos básicos. Su secreto debe sobrescribirse en entornos reales para evitar uso del valor predeterminado.

**Fuentes de sección**
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)

### Middlewares: transformación, seguridad y sesiones

El archivo `config/middlewares.ts` aplica middlewares globales en orden. El orden importa porque transforma el cuerpo antes de validar, aplica seguridad antes de exponer recursos y habilita sesiones después del cuerpo.

| Middleware | Responsabilidad |
|---|---|
| `strapi::logger` | Registro de peticiones. |
| `strapi::errors` | Manejo centralizado de errores. |
| `strapi::security` | Cabeceras y protección básica. |
| `strapi::cors` | Control de origen cruzado. |
| `strapi::poweredBy` | Identificación del servidor. |
| `strapi::query` | Parseo de consultas. |
| `strapi::body` | Límites de formulario, JSON y texto. |
| `strapi::session` | Gestión de sesiones. |
| `strapi::favicon` | Servicio de favicon. |
| `strapi::public` | Archivos estáticos públicos. |

Los límites del cuerpo están configurados para aceptar formularios grandes, lo cual es relevante para cargas de recursos y evidencias.

```mermaid
flowchart TD
Entrada["Petición entrante"] --> Logger["Logger"]
Logger --> Errores["Errores"]
Errores --> Seguridad["Seguridad"]
Seguridad --> CORS["CORS"]
CORS --> PoweredBy["PoweredBy"]
PoweredBy --> Query["Query"]
Query --> Cuerpo["Body parser"]
Cuerpo --> Sesión["Sesión"]
Sesión --> Favicon["Favicon"]
Favicon --> Público["Público"]
Público --> Salida["Controlador o recurso"]
```

**Fuentes del diagrama**
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

**Fuentes de sección**
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

### API REST: límites y conteo

El archivo `config/api.ts` configura el comportamiento REST de Strapi. Define límite por defecto, límite máximo y activación de conteo.

| Opción | Valor | Significado |
|---|---:|---|
| `defaultLimit` | `50` | Número de registros devueltos por defecto. |
| `maxLimit` | `200` | Límite máximo permitido por consulta. |
| `withCount` | `true` | Permite incluir conteos en respuestas. |

Estos límites protegen contra consultas excesivas y ayudan a controlar el tamaño de respuesta.

**Fuentes de sección**
- [strapi/config/api.ts:1-8](file://strapi/config/api.ts#L1-L8)

### Arranque de la aplicación: bootstrap DDL

El archivo `src/index.ts` exporta un módulo bootstrap que se ejecuta durante el arranque de Strapi. Su propósito principal es aplicar índices únicos condicionales e índices secundarios sobre PostgreSQL mediante Knex.

Las operaciones incluyen:

- Índices únicos parciales sobre `versiones_recurso`.
- Índice único triple sobre `relaciones_recurso`.
- Deduplicación sobre `concesiones_acceso`.
- Restricciones únicas sobre `estudiantes`, `colecciones_usuario`, `proyectos_usuario`, `hitos_proyecto`, `eventos_aprendizaje`, `perfiles_productores`, `licencias_institucionales` y `contribuciones_comunidad`.
- Índices de rendimiento sobre eventos y marcas de origen.
- Restricción CHECK que impide relaciones auto-referenciales inválidas.

El bootstrap intenta ejecutar cada sentencia DDL y registra advertencias si alguna falla o ya existe. Esto hace que el arranque sea tolerante a despliegues repetidos.

```mermaid
flowchart TD
Inicio["Bootstrap src/index.ts"] --> ObtenerKnex["Obtener conexión Knex"]
ObtenerKnex --> Validar{"¿Knex disponible?"}
Validar --> |No| Salir["Salir sin cambios"]
Validar --> |Sí| Iterar["Iterar sentencias DDL"]
Iterar --> Ejecutar["Ejecutar CREATE INDEX o ALTER TABLE"]
Ejecutar --> Éxito{"¿Éxito?"}
Éxito --> |Sí| Siguiente["Siguiente sentencia"]
Éxito --> |No| Advertir["Registrar advertencia"]
Advertir --> Siguiente
Siguiente --> Fin["Bootstrap completado"]
```

**Fuentes del diagrama**
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)

**Fuentes de sección**
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)

### Relación con el Dockerfile de Strapi

El `Dockerfile` de Strapi define el ciclo de vida del contenedor:

1. Usa `node:26-alpine` como imagen base.
2. Copia `package*.json` e instala dependencias con `npm ci`.
3. Copia el código fuente.
4. Crea directorios `public/uploads`, `public/uploads/privado` y `private-files`.
5. Establece `NODE_OPTIONS=--max-old-space-size=4096` para construir el panel administrativo de Strapi v5.
6. Ejecuta `npm run build`.
7. Copia archivos `schema.json` y componentes JSON a `dist/src/`.
8. Expone el puerto `1337`.
9. Inicia con `npm run start`.

Esto significa que la configuración runtime se carga desde `dist/` en producción, no directamente desde `src/`. Por eso `tsconfig.json` incluye `src` y `config`, y el `Dockerfile` realiza copias adicionales de JSON.

```mermaid
flowchart TD
Imagen["node:26-alpine"] --> Instalar["npm ci"]
Instalar --> Copiar["Copiar código"]
Copiar --> CrearDirs["Crear public/uploads y private-files"]
CrearDirs --> BuildAdmin["Build del admin con heap ampliado"]
BuildAdmin --> BuildFinal["npm run build"]
BuildFinal --> CopiarJSON["Copiar schema.json y componentes JSON"]
CopiarJSON --> Exponer["EXPOSE 1337"]
Exponer --> CMD["npm run start"]
```

**Fuentes del diagrama**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

**Fuentes de sección**
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [strapi/tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)

## Análisis de dependencias

Las dependencias principales de Strapi son:

| Dependencia | Tipo | Propósito |
|---|---|---|
| `@strapi/strapi` | Producción | Motor CMS Strapi v5. |
| `@strapi/plugin-users-permissions` | Producción | Gestión de usuarios y permisos. |
| `pg` | Producción | Driver PostgreSQL. |
| `react` | Producción | Interfaz administrativa. |
| `react-dom` | Producción | Renderizado de React. |
| `react-router-dom` | Producción | Enrutamiento del panel. |
| `styled-components` | Producción | Estilos del panel. |
| `@types/node` | Desarrollo | Tipos de Node. |
| `typescript` | Desarrollo | Verificación de tipos. |

El motor requerido es `node >= 22.0.0 <=26.x.x`, según `engines` en `package.json`.

```mermaid
graph LR
Strapi["@strapi/strapi"] --> Admin["Panel administrativo"]
Strapi --> API["API REST"]
Strapi --> DB["Driver PostgreSQL"]
UsersPermissions["@strapi/plugin-users-permissions"] --> Roles["Roles y permisos"]
PG["pg"] --> Postgres["PostgreSQL"]
React["React"] --> Admin
ReactDom["react-dom"] --> Admin
Router["react-router-dom"] --> Admin
Styled["styled-components"] --> Admin
```

**Fuentes del diagrama**
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

**Fuentes de sección**
- [strapi/package.json:1-31](file://strapi/package.json#L1-L31)

## Consideraciones de rendimiento

Las decisiones de rendimiento más relevantes son:

- **Pool de conexiones**: `DATABASE_POOL_MIN` y `DATABASE_POOL_MAX` controlan cuántas conexiones PostgreSQL se mantienen abiertas.
- **Límites de cuerpo**: Los middlewares permiten formularios de hasta 100 MB y JSON/texto de 10 MB.
- **Límites REST**: `defaultLimit` es 50 y `maxLimit` es 200.
- **Heap de construcción**: `NODE_OPTIONS=--max-old-space-size=4096` evita fallos durante la construcción del panel administrativo.
- **Índices parciales**: Los índices condicionales reducen el costo de búsqueda en tablas grandes.
- **Proxy**: `proxy: true` indica que nginx maneja cabeceras TLS y redirecciones.

Para optimizar, ajusta el pool según la memoria disponible, revisa los límites de cuerpo según el tipo de carga y valida que los índices creados por `src/index.ts` estén presentes en producción.

[No se requieren fuentes porque esta sección ofrece orientación general]

## Guía de resolución de problemas

Problemas comunes y acciones recomendadas:

| Síntoma | Causa probable | Acción |
|---|---|---|
| Strapi no escucha en el contenedor | `HOST` o `PORT` incorrectos | Verificar `HOST` y `PORT` en `config/server.ts`. |
| Error de conexión a PostgreSQL | Credenciales faltantes o host incorrecto | Revisar `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_USERNAME` y `DATABASE_PASSWORD`. |
| Panel administrativo no inicia | Falta `ADMIN_JWT_SECRET` o `ENCRYPTION_KEY` | Definir las variables en `config/admin.ts`. |
| Plugin de usuarios no funciona | `JWT_SECRET` con valor predeterminado | Sobrescribir `JWT_SECRET` en `config/plugins.ts`. |
| Peticiones muy grandes fallan | Límite de cuerpo insuficiente | Ajustar `strapi::body` en `config/middlewares.ts`. |
| Índices duplicados | Despliegue repetido sin limpieza | El bootstrap registra advertencias; verificar logs. |
| Falla de construcción del admin | Heap insuficiente | Mantener `NODE_OPTIONS=--max-old-space-size=4096`. |

**Fuentes de sección**
- [strapi/config/server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [strapi/config/database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [strapi/config/admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [strapi/config/plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)
- [strapi/config/middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [strapi/src/index.ts:1-77](file://strapi/src/index.ts#L1-L77)
- [strapi/Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

## Conclusión

Strapi v5 bajo `strapi/` es un servicio CMS independiente del BFF Astro. Su configuración runtime está claramente separada en servidor, base de datos, administración, plugins, middlewares y API. El arranque aplica índices y restricciones sobre PostgreSQL, y el `Dockerfile` construye una imagen reproducible con el panel administrativo compilado.

Las buenas prácticas esenciales son:

- Usar variables de entorno para todos los secretos.
- No exponer `private-files/` directamente.
- Mantener límites REST y de cuerpo ajustados al caso de uso.
- Generar claves distintas por entorno.
- Separar claramente Strapi del BFF Astro.
- Validar índices y conexiones antes de promover a producción.

## Apéndices

### Diferencias entre entornos local, staging y producción

| Aspecto | Local | Staging | Producción |
|---|---|---|---|
| `DATABASE_HOST` | Máquina local o contenedor de desarrollo | Contenedor o servicio de staging | Base de datos aislada y segura |
| `DATABASE_SSL` | Generalmente falso | Puede activarse | Recomendado activar |
| `ADMIN_JWT_SECRET` | Valor temporal | Valor generado por entorno | Valor único y seguro |
| `API_TOKEN_SALT` | Valor temporal | Valor generado por entorno | Valor único y seguro |
| `TRANSFER_TOKEN_SALT` | Valor temporal | Valor generado por entorno | Valor único y seguro |
| `ENCRYPTION_KEY` | Valor temporal | Valor generado por entorno | Valor único y seguro |
| `JWT_SECRET` | Valor predeterminado aceptable | Debe sobrescribirse | Obligatorio sobrescribir |
| `APP_URL` | URL local | URL de staging | `https://formacion.iwage.co` |
| `proxy` | Puede desactivarse | Generalmente activo | Activo detrás de nginx |
| `DATABASE_POOL_MIN` | Bajo | Medio | Alto según carga |
| `DATABASE_POOL_MAX` | Bajo | Medio | Alto según carga |

### Buenas prácticas para nuevas variables de entorno

1. Añadir la variable en `config/server.ts`, `config/database.ts`, `config/admin.ts` o `config/plugins.ts` según su propósito.
2. Proporcionar un valor predeterminado seguro.
3. Documentar la variable en esta tabla.
4. No hardcodear secretos en código ni en imágenes.
5. Generar valores distintos por entorno.
6. Validar la presencia de variables críticas antes de iniciar.
7. Revisar `config/middlewares.ts` si la variable afecta límites o seguridad.
8. Mantener la separación clara entre Strapi y el BFF Astro.

### Separación clara entre Strapi y el BFF Astro

- Strapi tiene su propio `package.json`, `tsconfig.json` y `Dockerfile`.
- Strapi expone el puerto `1337`.
- El BFF Astro usa su propio adaptador Node y despliegue.
- nginx.conf enruta tráfico a ambos servicios.
- Los archivos privados viven en `strapi/private-files/` y solo se exponen mediante endpoints del BFF con ACL.
- No existen URLs públicas directas a contenido privado.

[No se requieren fuentes porque esta sección resume principios generales]