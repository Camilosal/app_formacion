# CMS Strapi v5: content-types, MVC interno y scripts de provisionamiento

<cite>
**Archivos referenciados en este documento**
- [package.json](file://strapi/package.json)
- [Dockerfile](file://strapi/Dockerfile)
- [tsconfig.json](file://strapi/tsconfig.json)
- [server.ts](file://strapi/config/server.ts)
- [database.ts](file://strapi/config/database.ts)
- [admin.ts](file://strapi/config/admin.ts)
- [plugins.ts](file://strapi/config/plugins.ts)
- [middlewares.ts](file://strapi/config/middlewares.ts)
- [api.ts](file://strapi/config/api.ts)
- [index.ts](file://strapi/src/index.ts)
- [seed-pilotos-fase1.mjs](file://strapi/scripts/seed-pilotos-fase1.mjs)
- [seed-marcas.mjs](file://strapi/scripts/seed-marcas.mjs)
- [seed-iwage-marcas-fase3.mjs](file://strapi/scripts/seed-iwage-marcas-fase3.mjs)
- [seed-escuela-iwagranja-fase2.mjs](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs)
- [provision-staging-token.js](file://strapi/scripts/provision-staging-token.js)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto Strapi](#estructura-del-proyecto-strapi)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#analisis-detallado-de-componentes)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Strapi v5 es el servicio de gestión de contenido del sistema de formación. No forma parte del BFF Astro: tiene su propio `package.json`, `tsconfig.json`, `Dockerfile`, configuración runtime y base de datos PostgreSQL independiente. El BFF Astro sirve el portal y expone los endpoints con control de acceso; Strapi almacena las colecciones aditivas y el panel de administración.

El objetivo de este documento es explicar la estructura interna MVC de Strapi, cómo se configuran servidor, base de datos, panel Admin, plugins y middlewares, qué colecciones están implementadas, cómo funcionan los scripts de siembra y provisionamiento, y cómo debe integrarse un nuevo content-type sin romper la capa de dominio compartida en `src/lib` del BFF.

## Estructura del proyecto Strapi

Strapi vive bajo `strapi/`. La raíz contiene el paquete Node, el contenedor Docker y la configuración TypeScript. La lógica de dominio está organizada por feature dentro de `strapi/src/api/<feature>/`, con subcarpetas `content-types`, `controllers`, `routes` y `services`. Los archivos de configuración runtime están en `strapi/config/`. Los scripts de siembra están en `strapi/scripts/`.

```mermaid
graph TB
Raiz["strapi/"]
Paquete["package.json"]
Contenedor["Dockerfile"]
Tipos["tsconfig.json"]
Config["config/"]
SrcApi["src/api/"]
Scripts["scripts/"]
ArchPriv["private-files/"]
ArchPub["public/uploads/"]
Raiz --> Paquete
Raiz --> Contenedor
Raiz --> Tipos
Raiz --> Config
Raiz --> SrcApi
Raiz --> Scripts
Raiz --> ArchPriv
Raiz --> ArchPub
Config --> Servidor["server.ts"]
Config --> BaseDatos["database.ts"]
Config --> Admin["admin.ts"]
Config --> Plugins["plugins.ts"]
Config --> Middlewares["middlewares.ts"]
Config --> ApiRest["api.ts"]
SrcApi --> FeatureA["recurso-conocimiento/"]
SrcApi --> FeatureB["programa/"]
SrcApi --> FeatureC["leccion/"]
SrcApi --> FeatureN["... otras 20 colecciones"]
```

**Fuentes del diagrama**
- [package.json:1-31](file://strapi/package.json#L1-L31)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)
- [server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)
- [middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)
- [api.ts:1-8](file://strapi/config/api.ts#L1-L8)

**Fuentes de sección**
- [package.json:1-31](file://strapi/package.json#L1-L31)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)

## Componentes principales

### Configuración del servidor

`server.ts` define host, puerto, claves de aplicación, URL pública y proxy. Por defecto escucha en `0.0.0.0:1337` y usa `APP_URL` como dirección pública.

**Fuentes de sección**
- [server.ts:1-10](file://strapi/config/server.ts#L1-L10)

### Conexión a PostgreSQL

`database.ts` configura el cliente `postgres`, host, puerto, nombre de base de datos, usuario, contraseña, SSL y pool mínimo/máximo. Las variables de entorno son `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` y `DATABASE_SSL`.

**Fuentes de sección**
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)

### Panel Admin

`admin.ts` configura secretos JWT del panel, salt de tokens API y token de transferencia. Usa `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT` y `ENCRYPTION_KEY`.

**Fuentes de sección**
- [admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)

### Plugins

`plugins.ts` activa `users-permissions` y expone `JWT_SECRET`. Este plugin gestiona usuarios y sesiones internas del panel o flujos internos, pero no es la única fuente de autenticación del sistema completo.

**Fuentes de sección**
- [plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)

### Middlewares

`middlewares.ts` registra logger, errores, seguridad, CORS, `poweredBy`, query, body con límites amplios para formularios y JSON, sesión, favicon y recursos públicos. El límite de formulario es `100mb` y el de JSON es `10mb`.

**Fuentes de sección**
- [middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

### API REST

`api.ts` fija `defaultLimit` en 50, `maxLimit` en 200 y habilita `withCount`. Esto afecta a las consultas REST expuestas por Strapi.

**Fuentes de sección**
- [api.ts:1-8](file://strapi/config/api.ts#L1-L8)

### Bootstrap de índices únicos

`strapi/src/index.ts` ejecuta DDL durante el arranque para crear índices únicos parciales e índices de consulta sobre tablas aditivas. También añade una restricción que impide relaciones auto-referenciales directas cuando ambos extremos están presentes.

**Fuentes de sección**
- [index.ts:1-77](file://strapi/src/index.ts#L1-L77)

## Vista general de la arquitectura

El sistema tiene dos entornos de ejecución separados:

- BFF Astro 7 en SSR con adaptador `@astrojs/node`.
- Strapi v5 sobre PostgreSQL.

Ambos quedan detrás de nginx. El almacenamiento privado vive en `strapi/private-files/`, fuera de `strapi/public/uploads/`. Solo el BFF expone ese contenido mediante endpoints con ACL.

```mermaid
graph TB
Nginx["nginx.conf"]
Bff["BFF Astro 7<br/>SSR + rutas API"]
Strapi["Strapi v5<br/>CMS"]
Postgres["PostgreSQL<br/>formacion"]
Privado["strapi/private-files/"]
Publico["strapi/public/uploads/"]
Nginx --> Bff
Nginx --> Strapi
Bff --> Strapi
Strapi --> Postgres
Strapi --> Privado
Strapi --> Publico
```

**Fuentes del diagrama**
- [server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)

## Análisis detallado de componentes

### Modelo MVC interno de Strapi

Cada colección sigue el patrón:

- `strapi/src/api/<feature>/content-types/<feature>/schema.json`: definición del content-type.
- `strapi/src/api/<feature>/controllers/<feature>.ts`: lógica HTTP del recurso.
- `strapi/src/api/<feature>/routes/<feature>.ts`: rutas personalizadas.
- `strapi/src/api/<feature>/services/<feature>.ts`: lógica reutilizable.
- `strapi/src/api/<feature>/content-types/<feature>/lifecycles.ts`: hooks antes/después de cambios.

Algunas colecciones también tienen rutas adicionales, como `custom-concesion-acceso.ts` y `custom-matricula.ts`.

```mermaid
flowchart TD
Entrada["Petición HTTP"] --> Ruta["Ruta personalizada o estándar"]
Ruta --> Controlador["Controller"]
Controlador --> Servicio["Service"]
Servicio --> ContentApi["Content API de Strapi"]
ContentApi --> BaseDatos["PostgreSQL"]
Servicio --> CicloVida["Lifecycle hook"]
CicloVida --> ContentApi
```

**Fuentes del diagrama**
- [index.ts:1-77](file://strapi/src/index.ts#L1-L77)

### Colecciones aditivas implementadas

Las colecciones aditivas incluyen:

- `recurso-conocimiento`
- `version-recurso`
- `activo-conocimiento`
- `oferta-comercial`
- `concesion-acceso`
- `relacion-recurso`
- `programa`
- `modulo`
- `leccion`
- `edicion-cohorte`
- `estudiante`
- `matricula`
- `progreso-leccion`
- `entrega-practica`
- `certificado`
- `marca-origen`
- `evento-inbox`
- `evento-aprendizaje`
- `coleccion-usuario`
- `contribucion-comunidad`
- `perfil-productor`
- `registro-editorial`
- `licencia-institucional`
- `proyecto-usuario`
- `hito-proyecto`

Estas colecciones representan el modelo de conocimiento, oferta, matrícula, progreso, certificación, gobernanza editorial, proyectos personales y trazabilidad xAPI-ready.

**Fuentes de sección**
- [index.ts:1-77](file://strapi/src/index.ts#L1-L77)
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)

### Scripts de siembra

Los scripts de siembra son idempotentes y usan el token granular o el token de administrador según corresponda. Trabajan contra `/api` y actualizan documentos existentes o crean nuevos.

| Script | Propósito principal | Dependencia inicial |
|---|---|---|
| `seed-marcas.mjs` | Crea o actualiza las marcas del Hub | Ninguna |
| `seed-pilotos-fase1.mjs` | Siembra tres pilotos de Fase 1 | Marcas ya creadas |
| `seed-escuela-iwagranja-fase2.mjs` | Programa integral más rutas individuales de Escuela IwaGranja | Marca `app_iwagranja` |
| `seed-iwage-marcas-fase3.mjs` | Programas reales por marca de Iwagé | Marcas ya creadas |
| `provision-staging-token.js` | Crea o rota un token granular con permisos mínimos | Servicio `admin::api-token` |

```mermaid
sequenceDiagram
Operador as "Operador"
Script as "Script de siembra"
Strapi as "Strapi REST /api"
DB as "PostgreSQL"
Operador->>Script : Ejecutar script
Script->>Strapi : Buscar documento existente
Strapi->>DB : Consulta draft/published
DB-->>Strapi : Documento o vacío
alt Documento encontrado
Strapi-->>Script : documentId
Script->>Strapi : PUT actualizar y publicar
else Documento no encontrado
Script->>Strapi : POST crear y publicar
end
Strapi->>DB : Persistir cambio
Script-->>Operador : Resumen de creación/actualización
```

**Fuentes del diagrama**
- [seed-marcas.mjs:1-138](file://strapi/scripts/seed-marcas.mjs#L1-L138)
- [seed-pilotos-fase1.mjs:1-393](file://strapi/scripts/seed-pilotos-fase1.mjs#L1-L393)
- [seed-escuela-iwagranja-fase2.mjs:1-548](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L1-L548)
- [seed-iwage-marcas-fase3.mjs:1-800](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L1-L800)

**Fuentes de sección**
- [seed-marcas.mjs:1-138](file://strapi/scripts/seed-marcas.mjs#L1-L138)
- [seed-pilotos-fase1.mjs:1-393](file://strapi/scripts/seed-pilotos-fase1.mjs#L1-L393)
- [seed-escuela-iwagranja-fase2.mjs:1-548](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L1-L548)
- [seed-iwage-marcas-fase3.mjs:1-800](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L1-L800)

### Provisionamiento del token de staging

`provision-staging-token.js` crea un token granular de tipo `custom` con expiración explícita y revoca tokens anteriores, incluyendo heredados de tipo `full-access`. Valida que cada acción requerida exista en `contentAPI.permissions.providers.action.keys()` antes de crear el token.

```mermaid
flowchart TD
Inicio["Inicio del script"] --> CargarStrapi["Cargar instancia Strapi"]
CargarStrapi --> ValidarServicio{"¿admin::api-token disponible?"}
ValidarServicio --> |No| ErrorServicio["Error: servicio no disponible"]
ValidarServicio --> |Si| ListarAcciones["Listar acciones disponibles"]
ListarAcciones --> FiltrarPermisos["Filtrar permisos válidos"]
FiltrarPermisos --> VerificarFaltantes{"¿Hay permisos faltantes?"}
VerificarFaltantes --> |Sí| ErrorPermisos["Error: permisos no registrados"]
VerificarFaltantes --> |No| RevocarAnteriores["Revocar tokens antiguos y full-access"]
RevocarAnteriores --> CrearToken["Crear token granular con expiración"]
CrearToken --> ImprimirResultado["Imprimir JSON y accessKey"]
ImprimirResultado --> Fin["Finalizar proceso"]
```

**Fuentes del diagrama**
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)

**Fuentes de sección**
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)

### Flujo desde el BFF hasta Strapi y PostgreSQL

```mermaid
sequenceDiagram
Cliente as "Cliente web"
Nginx as "nginx"
Bff as "BFF Astro"
Endpoint as "Endpoint con ACL"
Strapi as "Strapi REST"
Postgres as "PostgreSQL"
Cliente->>Nginx : Petición al portal
Nginx->>Bff : Enrutamiento SSR o API
Bff->>Endpoint : Llamada interna con identidad
Endpoint->>Strapi : Petición con token o sesión
Strapi->>Postgres : Lectura o escritura
Postgres-->>Strapi : Datos
Strapi-->>Endpoint : Respuesta
Endpoint-->>Bff : Resultado validado
Bff-->>Cliente : Página o respuesta segura
```

**Fuentes del diagrama**
- [server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

### Buenas prácticas para crear un nuevo content-type

Para añadir un content-type sin romper la capa de dominio compartida en `src/lib`:

1. Crear la carpeta `strapi/src/api/<feature>/content-types/<feature>/schema.json`.
2. Añadir `controllers`, `routes` y `services` solo si la lógica requiere extensión beyond el CRUD básico.
3. Usar `lifecycles.ts` para efectos secundarios deterministas, no para lógica de negocio crítica del BFF.
4. Registrar permisos en `provision-staging-token.js` solo si el BFF necesita acceder vía token granular.
5. Evitar duplicar contratos definidos en `src/lib`; usar Strapi como almacenamiento y contrato de persistencia, no como capa de dominio compartida.
6. Mantener nombres canónicos coherentes con las colecciones existentes.
7. Documentar el campo crítico en el schema y evitar campos sensibles en respuestas públicas.
8. Revisar índices y restricciones en `strapi/src/index.ts` solo cuando sea necesario para integridad de datos.

**Fuentes de sección**
- [index.ts:1-77](file://strapi/src/index.ts#L1-L77)
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)

## Análisis de dependencias

Strapi depende de `@strapi/strapi`, `@strapi/plugin-users-permissions`, `pg`, React y utilidades de desarrollo. El contenedor usa `node:26-alpine`, construye el panel Admin con heap ampliado y copia schemas y componentes JSON a `dist/src/`.

```mermaid
graph TB
Strapi["@strapi/strapi"]
UsersPermissions["@strapi/plugin-users-permissions"]
Pg["pg"]
React["react"]
ReactDom["react-dom"]
Router["react-router-dom"]
Styled["styled-components"]
Types["@types/node"]
TS["typescript"]
Strapi --> UsersPermissions
Strapi --> Pg
Strapi --> React
Strapi --> ReactDom
Strapi --> Router
Strapi --> Styled
Dev["@strapi build"] --> TS
Dev --> Types
```

**Fuentes del diagrama**
- [package.json:1-31](file://strapi/package.json#L1-L31)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)

**Fuentes de sección**
- [package.json:1-31](file://strapi/package.json#L1-L31)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [tsconfig.json:1-20](file://strapi/tsconfig.json#L1-L20)

## Consideraciones de rendimiento

- El pool de PostgreSQL tiene valores mínimos y máximos configurables mediante `DATABASE_POOL_MIN` y `DATABASE_POOL_MAX`.
- El límite de cuerpo JSON es `10mb` y el de formulario es `100mb`.
- El build del panel Admin requiere un heap grande; el Dockerfile establece `NODE_OPTIONS=--max-old-space-size=4096`.
- Los índices únicos parciales y los índices de consulta en `strapi/src/index.ts` mejoran la integridad y el rendimiento de lecturas frecuentes.
- Limitar el número de registros devueltos mediante `defaultLimit` y `maxLimit` evita cargas excesivas.

[Esta sección ofrece orientación general sin analizar archivos específicos.]

## Guía de solución de problemas

Problemas comunes y dónde revisar:

- **Token de staging inválido**: verificar que `provision-staging-token.js` haya revocado tokens anteriores y creado uno con permisos explícitos.
- **Errores de conexión a PostgreSQL**: revisar `database.ts` y las variables `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_SSL`.
- **Errores de construcción del panel Admin**: verificar `NODE_OPTIONS`, `npm run build` y la copia de `schema.json` y componentes JSON a `dist/src/`.
- **Scripts de siembra fallidos**: confirmar que STRAPI_URL y STRAPI_TOKEN estén disponibles y que las marcas existan antes de ejecutar scripts dependientes.
- **Middlewares bloqueando uploads**: revisar `middlewares.ts` y los límites de tamaño de formulario y JSON.

**Fuentes de sección**
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [Dockerfile:1-20](file://strapi/Dockerfile#L1-L20)
- [middlewares.ts:1-23](file://strapi/config/middlewares.ts#L1-L23)

## Conclusión

Strapi v5 es un CMS independiente del BFF Astro, con su propia configuración, contenedor, base de datos y modelo de contenido. Su estructura MVC interna permite extender cada colección con controllers, routes, services y lifecycles. Los scripts de siembra son idempotentes y dependen de marcas previamente creadas. El token de staging debe ser granular, con expiración explícita y permisos mínimos. El almacenamiento privado nunca debe exponerse directamente; solo el BFF debe servirlo tras validar ACL. Al crear nuevos content-types, mantener la separación entre almacenamiento en Strapi y lógica de dominio en `src/lib` preserva la integridad del sistema.

[Esta sección resume hallazgos sin analizar archivos específicos.]

## Apéndices

### Variables de entorno relevantes

| Variable | Archivo | Uso |
|---|---|---|
| `HOST` | `server.ts` | Dirección de escucha |
| `PORT` | `server.ts` | Puerto del servidor |
| `APP_KEYS` | `server.ts` | Claves de aplicación |
| `APP_URL` | `server.ts` | URL pública |
| `DATABASE_HOST` | `database.ts` | Host de PostgreSQL |
| `DATABASE_PORT` | `database.ts` | Puerto de PostgreSQL |
| `DATABASE_NAME` | `database.ts` | Nombre de base de datos |
| `DATABASE_USERNAME` | `database.ts` | Usuario de PostgreSQL |
| `DATABASE_PASSWORD` | `database.ts` | Contraseña de PostgreSQL |
| `DATABASE_SSL` | `database.ts` | Activar SSL |
| `DATABASE_POOL_MIN` | `database.ts` | Pool mínimo |
| `DATABASE_POOL_MAX` | `database.ts` | Pool máximo |
| `ADMIN_JWT_SECRET` | `admin.ts` | Secret del panel Admin |
| `API_TOKEN_SALT` | `admin.ts` | Salt de tokens API |
| `TRANSFER_TOKEN_SALT` | `admin.ts` | Salt de transferencia |
| `ENCRYPTION_KEY` | `admin.ts` | Clave de cifrado |
| `JWT_SECRET` | `plugins.ts` | Secret JWT de users-permissions |

**Fuentes de sección**
- [server.ts:1-10](file://strapi/config/server.ts#L1-L10)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)
- [admin.ts:1-7](file://strapi/config/admin.ts#L1-L7)
- [plugins.ts:1-10](file://strapi/config/plugins.ts#L1-L10)