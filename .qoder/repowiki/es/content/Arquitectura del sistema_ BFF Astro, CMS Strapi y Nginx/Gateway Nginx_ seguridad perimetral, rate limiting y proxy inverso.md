# Gateway Nginx: seguridad perimetral, rate limiting y proxy inverso

<cite>
**Archivos referenciados en este documento**
- [nginx.conf](file://nginx.conf)
- [security-headers.conf](file://nginx/security-headers.conf)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el gateway](#estructura-del-proyecto-relacionada-con-el-gateway)
3. [Componentes principales del gateway](#componentes-principales-del-gateway)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe cómo el gateway Nginx protege el BFF Astro y el CMS Strapi en el entorno de staging. El gateway no ejecuta lógica de negocio; su responsabilidad es enrutar tráfico público, aplicar límites de velocidad, bloquear rutas sensibles, añadir cabeceras de seguridad y hacer proxy inverso hacia los servicios internos. Toda autorización crítica debe volver a validarse en el BFF Astro, que gestiona sesiones de operador, acceso de estudiante, firmas HMAC y control de acceso a archivos privados.

El sistema se compone de dos entornos separados: un BFF Astro 7 en modo SSR y un Strapi 5 sobre PostgreSQL. Ambos están detrás de `nginx.conf`, pero no deben tratarse como una única aplicación.

## Estructura del proyecto relacionada con el gateway

El gateway está definido principalmente en `nginx.conf`. Las cabeceras de seguridad compartidas viven en `nginx/security-headers.conf`. La topología de despliegue de staging se define en `docker-compose.staging.yml`, donde se exponen puertos locales, se aíslan las redes y se conectan el BFF Astro, Strapi, PostgreSQL y Redis.

```mermaid
graph TB
navegador["Navegador"] --> nginx["Gateway Nginx<br/>puerto 80"]
nginx --> astro["BFF Astro SSR<br/>127.0.0.1:4328"]
nginx --> strapi_admin["Strapi Admin<br/>formacion_strapi:1337"]
nginx --> strapi_uploads["Strapi uploads públicos<br/>formacion_strapi:1337"]
strapi_admin --> base_datos["PostgreSQL<br/>formacion_staging_db"]
strapi_admin --> redis["Redis<br/>formacion_staging_redis"]
astro --> base_datos
astro --> redis
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:4-170](file://docker-compose.staging.yml#L4-L170)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

## Componentes principales del gateway

El gateway tiene cuatro responsabilidades claras:

| Responsabilidad | Ubicación principal | Comportamiento clave |
|---|---:|---|
| Enrutamiento público a Astro | `location /` | Proxy al backend Astro con límite general y cabeceras de seguridad. |
| Rate limiting | `limit_req_zone` y `location` específicos | Zona general para todo el sitio y zona estricta para `/api/auth/magic-request`. |
| Bloqueo perimetral | Rutas administrativas y almacenamiento privado | Devuelve `403` sin tocar Strapi ni Astro. |
| Proxy inverso a Strapi | `/admin`, rutas internas de Strapi y `/uploads` | Envía tráfico a `http://formacion_strapi:1337` con cabeceras de proxy explícitas. |

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Vista general de la arquitectura

La arquitectura sigue un patrón de perímetro único. Nginx es el primer punto de contacto visible desde el navegador. Decide si la solicitud queda bloqueada, si va directamente a Astro o si debe reenviarse a Strapi.

```mermaid
flowchart TD
inicio["Solicitud entrante por puerto 80"] --> salud["¿Es /api/health?"]
salud --> |Sí| astro_salud["Proxy a Astro sin limitación fuerte"]
salud --> |No| admin_strapi["¿Coincide con ruta administrativa sensible de Strapi?"]
admin_strapi --> |Sí| bloqueo["Devolver 403 inmediatamente"]
admin_strapi --> |No| privado["¿Coincide con /uploads/privado, /private-files o /app/private-files?"]
privado --> |Sí| bloqueo
privado --> |No| uploads_publicos["¿Coincide con /uploads?"]
uploads_publicos --> |Sí| strapi_uploads["Proxy a Strapi como archivo público"]
uploads_publicos --> |No| admin_directo["¿Coincide con /admin o rutas internas de Strapi?"]
admin_directo --> |Sí| strapi_admin["Proxy a Strapi Admin"]
admin_directo --> |No| magic_link["¿Es /api/auth/magic-request?"]
magic_link --> |Sí| astro_magic["Aplicar límite estricto y enviar a Astro"]
magic_link --> |No| astro_default["Aplicar límite general y enviar a Astro"]
```

**Fuentes del diagrama**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)

## Análisis detallado por componente

### Upstreams y resolución interna

El archivo declara un upstream local para Astro y usa un nombre DNS interno para Strapi.

- `upstream astro_backend` apunta a `127.0.0.1:4328`.
- Las rutas de Strapi usan `http://formacion_strapi:1337`.
- El contenedor Strapi registra el alias `formacion_strapi` dentro de la red `formacion_staging_net`.
- El contenedor Astro escucha internamente en `PORT=4328`.

Esto significa que Nginx resuelve Strapi mediante Docker DNS y envía Astro al puerto local expuesto por el contenedor del BFF.

**Fuentes de sección**
- [nginx.conf:1-3](file://nginx.conf#L1-L3)
- [nginx.conf:72-109](file://nginx.conf#L72-L109)
- [docker-compose.staging.yml:51-100](file://docker-compose.staging.yml#L51-L100)
- [docker-compose.staging.yml:101-158](file://docker-compose.staging.yml#L101-L158)

### Rate limiting

Hay dos zonas definidas por dirección IP binaria:

| Zona | Límite | Uso |
|---:|---|---|
| `general` | 300 solicitudes por minuto | Aplicada a la ubicación raíz `/`. |
| `auth_magic` | 20 solicitudes por minuto | Aplicada exclusivamente a `/api/auth/magic-request`. |

Ambas usan `burst` y `nodelay`, lo que permite picos cortos sin rechazar inmediatamente, pero mantiene un límite sostenido por dirección IP.

```mermaid
flowchart TD
entrada["Solicitud recibida"] --> tipo["¿Ruta específica?"]
tipo --> |magic-request| limite_magico["Zona auth_magic: 20r/m + burst 10"]
tipo --> |raíz /| limite_general["Zona general: 300r/m + burst 60"]
tipo --> |otro| destino["Decidir destino según ubicación"]
limite_magico --> astro["Enviar a Astro"]
limite_general --> astro
destino --> astro
```

**Fuentes del diagrama**
- [nginx.conf:5-7](file://nginx.conf#L5-L7)
- [nginx.conf:111-136](file://nginx.conf#L111-L136)

**Fuentes de sección**
- [nginx.conf:5-7](file://nginx.conf#L5-L7)
- [nginx.conf:111-136](file://nginx.conf#L111-L136)

### Bloqueo perimetral de rutas sensibles

Las siguientes rutas devuelven `403` antes de contactar con ningún servicio interno:

| Ruta | Motivo de bloqueo |
|---|---|
| `/users-permissions/*` | Ruta administrativa sensible de Strapi. |
| `/content-type-builder/*` | Constructor de tipos de contenido expuesto. |
| `/uploads/privado` | Almacenamiento privado protegido por ACL del BFF. |
| `/private-files` | Directorio privado fuera de `public/uploads`. |
| `/app/private-files` | Variante adicional del almacenamiento privado. |

Estas reglas son importantes porque evitan que atacantes descubran o intenten acceder directamente a tokens, sesiones, rutas de operación o archivos confidenciales.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

### Proxy inverso a Strapi Admin y rutas internas

Las rutas administrativas de Strapi se reenvían a `http://formacion_strapi:1337`. Se configuran encabezados de proxy, tiempo de lectura largo y tamaño máximo de cuerpo grande para operaciones de administración.

Se incluyen explícitamente:

- `/admin`
- `/content-manager`
- `/upload`
- `/i18n`
- `/email`

El comentario del archivo indica que no se incluye `security-headers.conf` en `/admin` para evitar una política CSP duplicada.

**Fuentes de sección**
- [nginx.conf:72-100](file://nginx.conf#L72-L100)

### Proxy inverso a Astro

La ubicación raíz `/` actúa como puerta de entrada para el portal público y las rutas operativas gestionadas por el BFF. Incluye:

- `/operacion`
- `/mi-aprendizaje`
- `/aula`
- `/api/*`
- Páginas públicas generadas por Astro

La configuración aplica el límite general, establece cabeceras de proxy y añade las cabeceras de seguridad compartidas.

**Fuentes de sección**
- [nginx.conf:124-136](file://nginx.conf#L124-L136)

### Cabeceras de seguridad perimetral

El archivo `nginx/security-headers.conf` añade protecciones a nivel de respuesta:

| Cabecera | Propósito |
|---|---|
| `X-Frame-Options` | Evita clicjacking. |
| `X-Content-Type-Options` | Impide detección de MIME insegura. |
| `X-XSS-Protection` | Activa protección XSS del navegador. |
| `Referrer-Policy` | Controla información de referencia entre orígenes. |
| `Permissions-Policy` | Restringe cámara, micrófono y geolocalización. |
| `Strict-Transport-Security` | Fuerza HTTPS con preload. |
| `Content-Security-Policy` | Define orígenes permitidos para scripts, estilos, imágenes, conexiones y marcos. |

La CSP incluye orígenes propios, fuentes externas permitidas, reservas, dominio corporativo, aplicación, YouTube y Vimeo. Esto limita qué recursos puede cargar el navegador y reduce superficie de ataque.

**Fuentes de sección**
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx.conf:23-24](file://nginx.conf#L23-L24)
- [nginx.conf:134-135](file://nginx.conf#L134-L135)

### Topología de despliegue en staging

El archivo `docker-compose.staging.yml` define un entorno aislado con nombre `formacion_staging`.

| Servicio | Puerto expuesto | Red interna | Dependencia |
|---|---|---|---|
| `formacion_staging_db` | No expuesto directamente | `formacion_staging_net` | Ninguna |
| `formacion_staging_redis` | No expuesto directamente | `formacion_staging_net` | Ninguna |
| `formacion_staging_sink` | `127.0.0.1:8029:8025` | `formacion_staging_net` | Ninguna |
| `formacion_staging_strapi` | `127.0.0.1:1351:1337` | `formacion_staging_net` | Base de datos |
| `formacion_staging_app` | `127.0.0.1:4338:80` | `formacion_staging_net` y `negocio_negocio_default` | Strapi, Redis, sink |

El aislamiento de staging se logra mediante:

- Un nombre de composición específico.
- Una red bridge exclusiva.
- Puertos locales vinculados a `127.0.0.1`.
- Volumes separados para PostgreSQL, uploads y archivos privados.
- Variables de entorno específicas para claves, tokens y secretos.

```mermaid
graph TB
subgraph "Entorno formacion_staging"
db["PostgreSQL<br/>formacion_staging_db"]
redis["Redis<br/>formacion_staging_redis"]
sink["Sink local<br/>127.0.0.1:8029"]
strapi["Strapi<br/>127.0.0.1:1351"]
app["BFF Astro<br/>127.0.0.1:4338"]
nginx_local["Nginx local<br/>puerto 80"]
end
nginx_local --> app
nginx_local --> strapi
strapi --> db
strapi --> redis
app --> redis
app --> db
```

**Fuentes del diagrama**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

**Fuentes de sección**
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

### Flujo de solicitud desde el navegador hasta Astro

```mermaid
sequenceDiagram
participant navegador as "Navegador"
participant nginx as "Gateway Nginx"
participant astro as "BFF Astro"
participant strapi as "Strapi"
navegador->>nginx : GET /api/health
nginx->>astro : Proxy sin límite fuerte
astro-->>nginx : Respuesta de salud
nginx-->>navegador : Respuesta con cabeceras de seguridad
navegador->>nginx : GET /api/auth/magic-request
nginx->>nginx : Aplicar zona auth_magic
nginx->>astro : Proxy con límite estricto
astro-->>nginx : Respuesta de autenticación
nginx-->>navegador : Respuesta con cabeceras de seguridad
navegador->>nginx : GET /admin
nginx->>strapi : Proxy a formacion_strapi : 1337
strapi-->>nginx : Panel administrativo
nginx-->>navegador : Interfaz de administración
navegador->>nginx : GET /uploads/archivo.png
nginx->>strapi : Proxy a Strapi como recurso público
strapi-->>nginx : Archivo público
nginx-->>navegador : Archivo con caché pública
```

**Fuentes del diagrama**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [docker-compose.staging.yml:51-158](file://docker-compose.staging.yml#L51-L158)

### Flujo de solicitud bloqueada por regla perimetral

```mermaid
sequenceDiagram
participant atacante as "Cliente externo"
participant nginx as "Gateway Nginx"
atacante->>nginx : GET /users-permissions/users
nginx->>nginx : Coincide con ruta administrativa sensible
nginx-->>atacante : 403 sin contactar Strapi
atacante->>nginx : GET /private-files/evidencia.pdf
nginx->>nginx : Coincide con almacenamiento privado
nginx-->>atacante : 403 sin contactar Strapi ni Astro
```

**Fuentes del diagrama**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

### Por qué el bloqueo perimetral es importante

El bloqueo perimetral protege activos críticos antes de que consuman recursos internos:

1. **Sesiones de operador**: Las rutas administrativas de Strapi pueden exponer JWT, cookies y flujos de sesión si quedan accesibles.
2. **Tokens de Strapi**: Los tokens de API y transfer pueden usarse para manipular contenido si se filtran.
3. **Rutas de operación**: Endpoints como `/users-permissions` o `/content-type-builder` permiten cambios estructurales o de credenciales.
4. **Almacenamiento privado**: `/private-files` y `/uploads/privado` contienen evidencias y recursos protegidos por ACL del BFF, no por URL pública.

Nginx actúa como primera barrera. Si falla, el BFF y Strapi deben seguir siendo seguros, pero el perímetro reduce exposición, ruido y carga innecesaria.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)

### Autorización crítica vuelve a validarse en el BFF

Nginx decide dónde va la solicitud y qué límites aplicar. No valida roles, sesiones, permisos editoriales, concesiones ni firmas HMAC. Esa decisión pertenece al BFF Astro.

El BFF gestiona:

- Sesión de operador con bcrypt y Redis.
- Acceso de estudiante mediante login, magic link y SSO.
- Roles editoriales derivados del núcleo de gobernanza.
- Firmas HMAC sobre solicitudes canónicas con tolerancia temporal.
- Control de acceso a descargas privadas.

Por tanto, nunca se debe confiar únicamente en que Nginx haya permitido una ruta. El BFF debe volver a verificar identidad, rol, token y permiso antes de ejecutar operaciones críticas.

**Fuentes de sección**
- [nginx.conf:124-136](file://nginx.conf#L124-L136)

## Análisis de dependencias

El gateway depende de tres elementos externos:

1. **Astro**: Escucha en `127.0.0.1:4328`.
2. **Strapi**: Resuelve `formacion_strapi:1337` por Docker DNS.
3. **Cabeceras compartidas**: Incluye `security-headers.conf` desde `/etc/nginx/snippets/`.

```mermaid
graph LR
nginx_conf["nginx.conf"] --> astro_upstream["Upstream astro_backend<br/>127.0.0.1:4328"]
nginx_conf --> strapi_dns["DNS Docker<br/>formacion_strapi:1337"]
nginx_conf --> security_headers["security-headers.conf"]
docker_compose["docker-compose.staging.yml"] --> astro_container["Contenedor Astro<br/>puerto 4328"]
docker_compose --> strapi_container["Contenedor Strapi<br/>alias formacion_strapi"]
```

**Fuentes del diagrama**
- [nginx.conf:1-3](file://nginx.conf#L1-L3)
- [nginx.conf:72-109](file://nginx.conf#L72-L109)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [docker-compose.staging.yml:51-158](file://docker-compose.staging.yml#L51-L158)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)

## Consideraciones de rendimiento

El gateway aplica varias optimizaciones:

- Compresión gzip activada con niveles y tipos configurados.
- Tiempo de lectura extendido para Strapi Admin.
- Tamaño máximo de cuerpo ampliado para administración y subida.
- Caché pública para `/uploads`.
- Límites por IP para proteger contra abuso.
- Health check rápido sin limitación fuerte.

Los límites actuales son razonables para staging, pero deben revisarse si aumenta el tráfico real. La zona `auth_magic` es más restrictiva que la zona general, lo cual es coherente con un endpoint de envío de correo o enlace mágico.

[Esta sección ofrece orientación general y no analiza líneas específicas de código]

## Guía de resolución de problemas

Si un endpoint queda inaccesible por regla de Nginx, sigue este orden:

1. **Verifica la ruta exacta**. Nginx hace coincidencia por ubicación antes de decidir el destino.
2. **Comprueba si coincide con una regla de bloqueo**. `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files` y `/app/private-files` devuelven `403`.
3. **Revisa si la ruta pertenece a Strapi Admin**. `/admin`, `/content-manager`, `/upload`, `/i18n` y `/email` van a Strapi.
4. **Comprueba si es un archivo público**. `/uploads` se reenvía a Strapi con caché pública.
5. **Verifica el límite aplicado**. `/api/auth/magic-request` usa la zona estricta; otras rutas usan la zona general.
6. **Confirma que el servicio interno responde**. Astro escucha `127.0.0.1:4328`; Strapi responde en `formacion_strapi:1337`.
7. **Revisa las cabeceras de seguridad**. Una CSP demasiado estricta puede romper scripts o marcos, aunque eso afecta al navegador, no al enrutamiento.
8. **No asumas que el bloqueo de Nginx equivale a autorización**. Si el endpoint funciona tras saltar Nginx, aún debe validarse en el BFF.

Ejemplo práctico: si `/private-files/documento.pdf` devuelve `403`, no es un fallo de Strapi. Es una regla perimetral intencional. El acceso debe hacerse mediante el endpoint del BFF que aplica ACL.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [nginx.conf:72-136](file://nginx.conf#L72-L136)

## Conclusión

Nginx cumple su rol como perímetro: enruta, limita, protege y reenvía. No toma decisiones de negocio. El BFF Astro debe seguir siendo la autoridad final en autenticación, autorización, firmas y control de acceso a archivos privados. Strapi queda protegido por bloques explícitos y solo expone lo necesario a través de rutas conscientes. En staging, el aislamiento de red, los puertos locales y los volumes separados reducen el riesgo de contaminación entre entornos.

La combinación de bloqueo perimetral, cabeceras de seguridad, rate limiting y proxy inverso bien segmentado forma una capa defensiva clara. Cuando algo deja de funcionar, la causa suele estar en una coincidencia de ruta, un límite excesivo, un servicio interno caído o una expectativa incorrecta sobre qué nivel debe autorizar la solicitud.

[Esta sección resume hallazgos sin analizar archivos específicos]