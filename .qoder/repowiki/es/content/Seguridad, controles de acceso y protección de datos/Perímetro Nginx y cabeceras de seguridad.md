# Perímetro Nginx y cabeceras de seguridad

<cite>
**Archivos referenciados en este documento**
- [nginx.conf](file://nginx.conf)
- [security-headers.conf](file://nginx/security-headers.conf)
- [Dockerfile](file://Dockerfile)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [nginx-config.test.mjs](file://tests/nginx-config.test.mjs)
</cite>

## Índice
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el perímetro](#estructura-del-proyecto-relacionada-con-el-perímetro)
3. [Componentes principales del perímetro](#componentes-principales-del-perímetro)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de las directivas de nginx.conf](#análisis-detallado-de-las-directivas-de-nginxconf)
6. [Cabeceras de seguridad definidas por security-headers.conf](#cabeceras-de-seguridad-definidas-por-security-headersconf)
7. [Análisis de dependencias y flujo de solicitudes](#análisis-de-dependencias-y-flujo-de-solicitudes)
8. [Consideraciones de rendimiento, logging y diagnóstico](#consideraciones-de-rendimiento-logging-y-diagnóstico)
9. [Guía de verificación local y remota](#guía-de-verificación-local-y-remota)
10. [Vulnerabilidades comunes y procedimientos de mitigación](#vulnerabilidades-comunes-y-procedimientos-de-mitigación)
11. [Conclusión](#conclusión)

## Introducción

Este documento describe cómo el archivo `nginx.conf` actúa como perímetro de entrada para dos servicios independientes: un BFF Astro 7 en servidor de estado (SSR) que sirve el portal de formación y un Strapi 5 que expone el panel administrativo y los activos públicos. El objetivo es explicar qué rutas se bloquean antes de llegar al BFF o al CMS, cómo se aplica el límite de velocidad por zona, cómo se define el proxy inverso a Strapi Admin y cómo `nginx/security-headers.conf` refuerza la superficie expuesta mediante cabeceras de seguridad.

El sistema no debe entenderse como una única aplicación. El BFF Astro escucha internamente en `127.0.0.1:4328`, mientras que Strapi se resuelve desde el contenedor `formacion_strapi:1337`. Nginx es el único punto visible hacia el exterior en este contexto y debe aplicar políticas más estrictas que las propias aplicaciones.

## Estructura del proyecto relacionada con el perímetro

La configuración perimetral reside fuera del código de Node y del paquete de Strapi:

- `nginx.conf` contiene el `upstream` del BFF, las zonas de rate limiting, los bloques de bloqueo de rutas sensibles, el proxy a Strapi Admin y el proxy general al BFF Astro.
- `nginx/security-headers.conf` define las cabeceras de seguridad que se aplican al gateway.
- `Dockerfile` copia ambos archivos dentro del contenedor, crea el directorio `private-files`, genera un snippet opcional para entornos staging y arranca primero el proceso Astro y luego nginx.
- `docker-compose.staging.yml` orquesta PostgreSQL, Redis, Strapi, el BFF y un servicio sink de staging; expone el contenedor del BFF en `127.0.0.1:4338` y Strapi en `127.0.0.1:1351`.
- `tests/nginx-config.test.mjs` valida que las rutas privadas devuelvan `403`, que no exista un `upstream` estático llamado Strapi y que `/admin` no duplique las cabeceras de seguridad.

```mermaid
graph TB
Cliente["Cliente externo"] --> Nginx["Nginx<br/>puerto 80 del contenedor"]
Nginx --> BloqueoAdmin["Bloqueo de rutas administrativas sensibles"]
Nginx --> ProxyStrapi["Proxy a Strapi Admin<br/>formacion_strapi:1337"]
Nginx --> ProxyBff["Proxy al BFF Astro<br/>127.0.0.1:4328"]
Nginx --> CachePublicos["Activos públicos /uploads"]
Nginx --> PrivateFiles["/uploads/privado<br/>/private-files<br/>/app/private-files"]
PrivateFiles --> Rechazo["403 sin tocar BFF ni Strapi"]
ProxyStrapi --> Strapi["Strapi 5<br/>panel y API interna"]
ProxyBff --> Astro["BFF Astro SSR<br/>Node >= 26"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:16-56](file://Dockerfile#L16-L56)
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)

**Fuentes de la sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [docker-compose.staging.yml:1-170](file://docker-compose.staging.yml#L1-L170)
- [nginx-config.test.mjs:1-28](file://tests/nginx-config.test.mjs#L1-L28)

## Componentes principales del perímetro

| Componente | Responsabilidad principal | Ubicación en la configuración |
|---|---|---|
| Upstream del BFF Astro | Define el destino interno `127.0.0.1:4328` para el portal y las rutas internas del BFF. | `nginx.conf` |
| Zonas de limitación de velocidad | Aplica límites por dirección IP real para tráfico general y autenticación mágica. | `nginx.conf` |
| Bloqueo de rutas sensibles | Devuelve `403` antes de exponer rutas administrativas de Strapi y archivos privados. | `nginx.conf` |
| Proxy a Strapi Admin | Reenvía `/admin` y rutas internas requeridas por Strapi v5 al contenedor `formacion_strapi:1337`. | `nginx.conf` |
| Proxy público a `/uploads` | Reenvía activos públicos a Strapi con caché a largo plazo. | `nginx.conf` |
| Proxy general al BFF | Envía el resto del tráfico al BFF Astro con cabeceras de seguridad y rate limiting general. | `nginx.conf` |
| Cabeceras de seguridad | Añade protección contra clickjacking, sniffing, XSS, política de referencia, permisos de navegador, HSTS y CSP. | `nginx/security-headers.conf` |
| Pruebas de configuración | Verifica que las reglas críticas estén presentes y que `/admin` no duplique `Content-Security-Policy`. | `tests/nginx-config.test.mjs` |

**Fuentes de la sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx-config.test.mjs:9-27](file://tests/nginx-config.test.mjs#L9-L27)

## Vista general de la arquitectura

El flujo comienza en nginx y termina en uno de tres destinos posibles:

1. **Rechazo inmediato**: rutas administrativas sensibles y archivos privados devuelven `403` sin contactar el BFF ni Strapi.
2. **Strapi Admin**: `/admin` y ciertas rutas internas se reenvían directamente a Strapi.
3. **BFF Astro**: el resto del tráfico, incluidas las rutas operativas y las APIs internas del BFF, llega al adaptador Node en `127.0.0.1:4328`.

```mermaid
flowchart TD
Entrada["Solicitud HTTP entrante"] --> ZonaRate["Aplicar zona de rate limiting"]
ZonaRate --> RutaAdmin{"¿Es ruta administrativa sensible?"}
RutaAdmin --> |Sí| Rechazo["Devolver 403"]
RutaAdmin --> |No| Privado{"¿Es /uploads/privado,<br/>/private-files o /app/private-files?"}
Privado --> |Sí| Rechazo
Privado --> |No| Admin{"¿Es /admin o ruta interna de Strapi?"}
Admin --> |Sí| Strapi["Proxy a formacion_strapi:1337"]
Admin --> |No| Publicos{"¿Es /uploads público?"}
Publicos --> |Sí| StrapiPublico["Proxy público a Strapi con caché larga"]
Publicos --> |No| Astro["Proxy al BFF Astro en 127.0.0.1:4328"]
```

**Fuentes del diagrama**
- [nginx.conf:42-136](file://nginx.conf#L42-L136)

## Análisis detallado de las directivas de nginx.conf

### Upstream del BFF Astro

El bloque `upstream astro_backend` apunta a `127.0.0.1:4328`. Esta dirección coincide con el puerto interno del proceso Astro iniciado por `Dockerfile`, donde el script de inicio ejecuta el adaptador SSR antes de lanzar nginx.

Esta definición no debe confundirse con un `upstream strapi`. Las pruebas explícitamente rechazan la existencia de un `upstream` cuyo nombre coincida con Strapi, porque el proxy a Strapi se construye dinámicamente con la variable `$strapi_upstream` apuntando a `http://formacion_strapi:1337`.

**Fuentes de la sección**
- [nginx.conf:1-3](file://nginx.conf#L1-L3)
- [nginx-config.test.mjs:18-19](file://tests/nginx-config.test.mjs#L18-L19)
- [Dockerfile:41-54](file://Dockerfile#L41-L54)

### Zonas de rate limiting

Se definen dos zonas basadas en `$binary_remote_addr`:

| Zona | Límite | Propósito |
|---|---|---|
| `general` | 300 solicitudes por minuto | Protección base para todo el tráfico que llega al BFF. |
| `auth_magic` | 20 solicitudes por minuto | Protección específica para `/api/auth/magic-request`. |

Ambas usan un tamaño de memoria de `10m` por dirección IP. La zona `auth_magic` se aplica con `burst=10 nodelay`, lo que permite picos cortos sin retrasar inmediatamente las solicitudes adicionales. La ubicación raíz aplica `limit_req zone=general burst=60 nodelay`.

**Fuentes de la sección**
- [nginx.conf:5-8](file://nginx.conf#L5-L8)
- [nginx.conf:111-122](file://nginx.conf#L111-L122)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)

### Exclusión de rutas privadas

Las siguientes rutas devuelven `403` antes de cualquier proxy:

- `/uploads/privado`
- `/private-files`
- `/app/private-files`

Estas rutas corresponden al almacenamiento privado de evidencias y recursos, que no deben tener URLs públicas directas. El bloqueo perimetral evita que un atacante intente acceder a esos directorios incluso si Strapi o el sistema de archivos están mal configurados.

**Fuentes de la sección**
- [nginx.conf:50-70](file://nginx.conf#L50-L70)
- [nginx-config.test.mjs:13-15](file://tests/nginx-config.test.mjs#L13-L15)

### Bloqueo de rutas administrativas sensibles

El patrón regular bloquea:

- `/users-permissions`
- `/content-type-builder`

Esto impide que estas rutas administrativas de Strapi lleguen al BFF o al CMS. Además, existe un bloque separado para otras rutas internas requeridas por Strapi v5:

- `/content-manager`
- `/upload`
- `/i18n`
- `/email`

Estas rutas sí se reenvían a Strapi, pero solo después de haber rechazado las rutas más sensibles.

**Fuentes de la sección**
- [nginx.conf:42-48](file://nginx.conf#L42-L48)
- [nginx.conf:88-100](file://nginx.conf#L88-L100)
- [nginx-config.test.mjs:16-17](file://tests/nginx-config.test.mjs#L16-L17)

### Proxy inverso a Strapi Admin

El bloque `location ^~ /admin` establece:

- `client_max_body_size 100m`
- `$strapi_upstream = http://formacion_strapi:1337`
- `proxy_pass $strapi_upstream`
- Versión HTTP `1.1`
- Soporte para `Upgrade` y `Connection upgrade`
- Cabeceras `Host`, `X-Real-IP`, `X-Forwarded-For` y `X-Forwarded-Proto`
- `proxy_read_timeout 300s`
- `Cache-Control "no-store, no-cache, must-revalidate"`

Un comentario interno indica que no se incluye `security-headers.conf` en este bloque para evitar duplicar `Content-Security-Policy`. Esto es importante porque Strapi ya envía su propia política de seguridad para el panel administrativo.

Las rutas internas de Strapi comparten comportamiento similar, aunque usan un bloque diferente y no incluyen explícitamente `security-headers.conf`.

**Fuentes de la sección**
- [nginx.conf:72-86](file://nginx.conf#L72-L86)
- [nginx.conf:88-100](file://nginx.conf#L88-L100)
- [nginx-config.test.mjs:21-23](file://tests/nginx-config.test.mjs#L21-L23)

### Activos públicos de Strapi

El bloque `location ^~ /uploads` reenvía a Strapi y aplica:

- `expires 30d`
- `Cache-Control "public, immutable"`

Esto optimiza el rendimiento de imágenes y recursos públicos, pero no debe confundirse con `/uploads/privado`, que está bloqueado explícitamente.

**Fuentes de la sección**
- [nginx.conf:102-109](file://nginx.conf#L102-L109)

### Rutas generales al BFF Astro

La ubicación raíz aplica:

- `client_max_body_size 15m`
- `limit_req zone=general burst=60 nodelay`
- `proxy_pass http://astro_backend`
- Cabeceras `Host`, `X-Real-IP`, `X-Forwarded-For` y `X-Forwarded-Proto`
- Inclusión de `security-headers.conf` y del snippet de robots para staging

Esto cubre el portal, las rutas operativas, `/mi-aprendizaje`, `/aula` y las APIs internas del BFF.

**Fuentes de la sección**
- [nginx.conf:124-136](file://nginx.conf#L124-L136)

### Health check sin cache ni rate limit

La ruta `/api/health` se pasa directamente al BFF sin incluir el bloque general de rate limiting. Esto permite que herramientas de monitorización y health checks internos evalúen el servicio sin ser penalizados por el límite general.

**Fuentes de la sección**
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [Dockerfile:38-39](file://Dockerfile#L38-L39)

## Cabeceras de seguridad definidas por security-headers.conf

El archivo `nginx/security-headers.conf` añade las siguientes cabeceras a todas las ubicaciones que lo incluyen:

| Cabecera | Valor aplicado | Propósito de seguridad |
|---|---|---|
| `X-Frame-Options` | `SAMEORIGIN` | Evita que el sitio se incruste en frames de otros orígenes. |
| `X-Content-Type-Options` | `nosniff` | Impide que el navegador interprete tipos MIME incorrectos. |
| `X-XSS-Protection` | `1; mode=block` | Activa el filtro XSS del navegador. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Controla cuánto origen se comparte al hacer referencia a otros sitios. |
| `Permissions-Policy` | Restringe cámara, micrófono y geolocalización | Limita el acceso a capacidades del navegador. |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Fuerza HTTPS durante un periodo prolongado. |
| `Content-Security-Policy` | Política estricta con orígenes permitidos | Controla scripts, estilos, fuentes, imágenes, conexiones, frames y formularios. |

La política de seguridad incluye orígenes propios, Google Fonts, reservas, dominio principal, aplicación, YouTube y Vimeo. También fija `frame-ancestors 'self'`, `form-action 'self'` y `base-uri 'self'`.

Esta configuración debe revisarse cuando se añadan nuevos dominios, iframes externos o scripts en línea, porque `Content-Security-Policy` puede romper funcionalidades si se actualiza de forma incorrecta.

**Fuentes de la sección**
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx.conf:23-24](file://nginx.conf#L23-L24)
- [nginx.conf:119-120](file://nginx.conf#L119-L120)
- [nginx.conf:134-135](file://nginx.conf#L134-L135)

## Análisis de dependencias y flujo de solicitudes

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant Rate as "Zona de rate limiting"
participant Bloqueo as "Bloqueo de rutas sensibles"
participant Strapi as "Strapi Admin"
participant Astro as "BFF Astro"
Cliente->>Nginx : Solicitud HTTP
Nginx->>Rate : Evaluar zona general o auth_magic
Rate-->>Nginx : Permitir o denegar
Nginx->>Bloqueo : Comprobar rutas protegidas
Bloqueo-->>Nginx : 403 si es ruta privada o administrativa
alt Ruta de Strapi Admin
Nginx->>Strapi : Proxy a formacion_strapi : 1337
Strapi-->>Nginx : Respuesta del panel
else Ruta pública o BFF
Nginx->>Astro : Proxy a 127.0.0.1 : 4328
Astro-->>Nginx : Respuesta SSR o API
end
Nginx-->>Cliente : Respuesta con cabeceras de seguridad
```

**Fuentes del diagrama**
- [nginx.conf:5-8](file://nginx.conf#L5-L8)
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [nginx.conf:72-109](file://nginx.conf#L72-L109)
- [nginx.conf:111-136](file://nginx.conf#L111-L136)

## Consideraciones de rendimiento, logging y diagnóstico

### Rendimiento

- `gzip on` está activado con nivel `6` y longitud mínima `256`.
- Los tipos comprimidos incluyen texto, CSS, XML, JavaScript, JSON, SVG y fuentes WOFF2.
- `gzip_vary on` y `gzip_proxied any` permiten compresión correcta tras proxies.
- `/uploads` usa `expires 30d` y `Cache-Control "public, immutable"` para reducir carga en Strapi.
- `proxy_read_timeout 300s` protege operaciones largas del panel administrativo.
- `client_max_body_size` es `100m` para Strapi y `15m` para el BFF.

### Logging perimetral

El archivo de configuración no define un bloque `log_format` personalizado ni un `access_log` específico. Por tanto, el registro depende de la instalación global de nginx y del contenedor Docker. Para diagnóstico, es recomendable revisar los logs estándar de nginx y verificar que las direcciones IP reales provengan de `CF-Connecting-IP` cuando hay Cloudflare Tunnel o un balanceador delante.

### Diagnóstico de errores HTTP

| Código | Significado habitual en este perímetro | Acción recomendada |
|---|---|---|
| `403` | Ruta administrativa sensible o archivo privado bloqueado por nginx. | Verificar que la solicitud no intente acceder a `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files` o `/app/private-files`. |
| `429` | Exceso de solicitudes según la zona `general` o `auth_magic`. | Reducir frecuencia, revisar `burst` y `rate`, o ampliar la zona si el caso justifica un límite distinto. |
| `502` | Backend no disponible o timeout. | Comprobar que Astro escucha en `127.0.0.1:4328` y que Strapi responde en `formacion_strapi:1337`. |
| `504` | Tiempo de espera excedido. | Revisar `proxy_read_timeout` y la latencia del backend. |
| `401` o `403` desde el BFF | Autenticación o autorización fallida en el BFF o Strapi. | No asumir que es fallo de nginx; revisar cookies, tokens HMAC y roles del operador. |

**Fuentes de la sección**
- [nginx.conf:26-31](file://nginx.conf#L26-L31)
- [nginx.conf:72-86](file://nginx.conf#L72-L86)
- [nginx.conf:102-109](file://nginx.conf#L102-L109)
- [nginx.conf:111-136](file://nginx.conf#L111-L136)

## Guía de verificación local y remota

### Verificación local en staging

1. Iniciar el entorno con `docker-compose.staging.yml`.
2. Comprobar que el contenedor del BFF expone `127.0.0.1:4338`.
3. Comprobar que Strapi expone `127.0.0.1:1351`.
4. Solicitar `/api/health` para validar el health check interno.
5. Solicitar rutas protegidas y confirmar `403`.
6. Solicitar `/admin` y confirmar que se reenvía a Strapi.
7. Ejecutar las pruebas de configuración con el runner nativo de Node.

### Verificación remota

1. Consultar las cabeceras devueltas por la URL pública.
2. Confirmar `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` y `Content-Security-Policy`.
3. Probar `/uploads/privado`, `/private-files` y `/app/private-files` para confirmar `403`.
4. Medir la respuesta bajo carga moderada para verificar que la zona `general` y `auth_magic` funcionan.
5. Validar que `/admin` no duplica `Content-Security-Policy` desde nginx.

### Pruebas automatizadas incluidas

La prueba `nginx-config.test.mjs` verifica:

- Presencia del resolver DNS interno.
- Bloqueo de `/uploads/privado`, `/private-files` y `/app/private-files`.
- Bloqueo de `/users-permissions` y `/content-type-builder`.
- Ausencia de un `upstream` estático llamado Strapi.
- Uso de `$strapi_upstream` apuntando a `formacion_strapi:1337`.
- Existencia del bloque `/admin`.
- Ausencia de `security-headers.conf` dentro de `/admin`.
- Presencia de `security-headers.conf` en la ubicación raíz.

**Fuentes de la sección**
- [docker-compose.staging.yml:51-157](file://docker-compose.staging.yml#L51-L157)
- [nginx-config.test.mjs:9-27](file://tests/nginx-config.test.mjs#L9-L27)

## Vulnerabilidades comunes y procedimientos de mitigación

| Vulnerabilidad | Riesgo | Mitigación aplicada o recomendada |
|---|---|---|
| Exposición de rutas internas de Strapi | Acceso directo a constructores de contenido, usuarios o traducciones. | Bloqueo explícito de `/users-permissions` y `/content-type-builder`; reenvío controlado de `/content-manager`, `/upload`, `/i18n` y `/email`. |
| Acceso directo a archivos privados | Fuga de evidencias o recursos confidenciales. | `return 403` para `/uploads/privado`, `/private-files` y `/app/private-files`. |
| Falta de rate limiting | Abuso de endpoints de autenticación o APIs internas. | Zonas `general` y `auth_magic` con límites diferenciados. |
| Cabeceras insuficientes | Clickjacking, sniffing, XSS, exposición de origen o uso indebido de permisos del navegador. | `security-headers.conf` aplica múltiples cabeceras protectoras. |
| Duplicación de CSP | Conflictos entre nginx y Strapi en `/admin`. | El bloque `/admin` no incluye `security-headers.conf`. |
| Reenvío incorrecto a Strapi | Exposición accidental de administración o subida de archivos. | Variable `$strapi_upstream` definida por bloque; no existe `upstream strapi`. |
| Dirección IP falsa detrás de proxy | Logs y rate limiting basados en IPs internas. | `set_real_ip_from` y `real_ip_header CF-Connecting-IP`. |

**Fuentes de la sección**
- [nginx.conf:16-23](file://nginx.conf#L16-L23)
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [nginx.conf:72-109](file://nginx.conf#L72-L109)
- [nginx/security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)
- [nginx-config.test.mjs:18-23](file://tests/nginx-config.test.mjs#L18-L23)

## Conclusión

`nginx.conf` y `nginx/security-headers.conf` forman el perímetro crítico de esta implementación. El archivo de configuración separa claramente tres planos:

1. **Protección activa**: bloqueo inmediato de rutas administrativas sensibles y archivos privados.
2. **Reenviso controlado**: proxy a Strapi Admin y activos públicos con cabeceras específicas.
3. **Entrada al BFF**: proxy general con rate limiting, cabeceras de seguridad y soporte para cabeceras de proxy inverso.

Las cabeceras de seguridad refuerzan la superficie expuesta, pero deben mantenerse alineadas con los orígenes reales de scripts, fuentes, iframes y APIs externas. Las pruebas incluidas validan las reglas más sensibles y evitan regresiones comunes, especialmente la duplicación de `Content-Security-Policy` en `/admin` y la exposición accidental de rutas privadas.

Antes de cambiar cualquier regla de nginx, conviene verificar localmente con el entorno de staging, ejecutar las pruebas de configuración y comprobar las respuestas HTTP y las cabeceras en un entorno aislado.