# Rutas internas y invalidación de caché

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/internal/cache-invalidate.ts](file://src/pages/api/internal/cache-invalidate.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [strapi/src/utils/cache-invalidate.ts](file://strapi/src/utils/cache-invalidate.ts)
- [nginx.conf](file://nginx.conf)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
- [docs/kh-00/01-inventario-tecnico-as-is.md](file://docs/kh-00/01-inventario-tecnico-as-is.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para esta ruta](#estructura-del-proyecto-relevante-para-esta-ruta)
3. [Propósito operativo de la ruta interna de invalidación](#propósito-operativo-de-la-ruta-interna-de-invalidación)
4. [Contrato técnico de `POST /api/internal/cache-invalidate`](#contrato-técnico-de-post-apinternalcache-invalidate)
5. [Flujo completo desde Strapi hasta Redis](#flujo-completo-desde-strapi-hasta-redis)
6. [Interacción con Strapi y con la capa de caché o CDN asociada al gateway Nginx](#interacción-con-strapi-y-con-la-capa-de-caché-o-cdn-asociada-al-gateway-nginx)
7. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
8. [Diagrama de dependencias entre servicios](#diagrama-de-dependencias-entre-servicios)
9. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
10. [Guía de solución de problemas](#guía-de-solución-de-problemas)
11. [Recomendaciones de seguridad](#recomendaciones-de-seguridad)
12. [Conclusión](#conclusión)

## Introducción

La ruta `/api/internal/cache-invalidate` es un punto de control interno del BFF Astro que permite a otros procesos, principalmente Strapi, solicitar la eliminación de claves de caché compartidas antes de volver a servir contenido editorial. No es una página pública ni un endpoint de usuario final: su nombre, ubicación bajo `internal`, autenticación por token y comportamiento lo definen como una operación administrativa de infraestructura.

El objetivo de esta documentación es describir cómo funciona internamente, qué HTTP espera, qué parámetros acepta, qué responde, qué errores devuelve, cómo se conecta con Strapi y con Redis, y cómo debe protegerse para que no quede expuesta al público general.

## Estructura del proyecto relevante para esta ruta

Esta funcionalidad cruza tres capas distintas del repositorio:

| Capa | Archivo o configuración | Responsabilidad |
|---|---|---|
| BFF Astro | `src/pages/api/internal/cache-invalidate.ts` | Recibe la solicitud, valida el secreto y elimina claves Redis. |
| Utilidad de caché | `src/lib/redis.ts` | Abre el cliente Redis y ejecuta la eliminación por patrón. |
| Origen de la solicitud | `strapi/src/utils/cache-invalidate.ts` | Llama al BFF después de cambios editoriales. |
| Gateway | `nginx.conf` | Proxy inverso hacia Astro; no define protección específica para esta ruta. |
| Despliegue | `docker-compose.staging.yml` | Define `FORMACION_CACHE_URL` y `FORMACION_CACHE_SECRET`. |
| Inventario normativo | `docs/kh-00/01-inventario-tecnico-as-is.md` | Documenta el contrato HTTP y los lifecycles de Strapi. |

```mermaid
graph TB
Strapi["Strapi v5<br/>formacion_strapi"] --> UtilCache["Utilidad de invalidación<br/>strapi/src/utils/cache-invalidate.ts"]
UtilCache --> Nginx["Gateway Nginx<br/>nginx.conf"]
Nginx --> Astro["BFF Astro SSR<br/>127.0.0.1:4328"]
Astro --> Endpoint["Ruta interna<br/>src/pages/api/internal/cache-invalidate.ts"]
Endpoint --> Redis["Redis<br/>src/lib/redis.ts"]
```

**Fuentes del diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [docker-compose.staging.yml:74-78](file://docker-compose.staging.yml#L74-L78)
- [docker-compose.staging.yml:118-127](file://docker-compose.staging.yml#L118-L127)
- [docs/kh-00/01-inventario-tecnico-as-is.md:107-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L107-L111)

## Propósito operativo de la ruta interna de invalidación

La ruta existe para cerrar un ciclo editorial:

1. Un operador modifica un recurso editorial en Strapi.
2. El lifecycle correspondiente ejecuta `notificarInvalidacionCache()`.
3. Strapi envía un `POST` silencioso a `FORMACION_CACHE_URL`.
4. El BFF Astro valida el secreto `FORMACION_CACHE_SECRET`.
5. Se eliminan las claves Redis cuyo nombre coincide con el prefijo `frm:` más el patrón `public:*`.
6. La próxima lectura pública vuelve a consultar Strapi y vuelve a llenar la caché con datos frescos.

Este mecanismo protege la experiencia del usuario frente a inconsistencias temporales entre Strapi y la caché de Redis usada por el BFF. También aísla el riesgo: aunque la llamada viene de Strapi, la validación real ocurre dentro del proceso Astro.

**Fuentes de sección**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [src/pages/api/internal/cache-invalidate.ts:10-27](file://src/pages/api/internal/cache-invalidate.ts#L10-L27)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)
- [docs/kh-00/01-inventario-tecnico-as-is.md:174-177](file://docs/kh-00/01-inventario-tecnico-as-is.md#L174-L177)

## Contrato técnico de `POST /api/internal/cache-invalidate`

### Método esperado

El archivo exporta únicamente `POST`. Cualquier otro método no está implementado como manejador específico y será resuelto por el enrutamiento de Astro según el entorno; no debe considerarse un contrato soportado.

### Ubicación y proxy

Nginx enruta todas las rutas no explícitas hacia `astro_backend`, definido como `127.0.0.1:4328`. Esto incluye `/api/*`, por lo que la ruta llega al adaptador Node de Astro sin una regla especial.

### Autenticación esperada

La ruta no usa cookie, JWT ni sesión de operador. Usa un secreto compartido:

| Cabecera | Valor esperado | Observación |
|---|---|---|
| `Authorization` | `Bearer <valor de FORMACION_CACHE_SECRET>` | El prefijo `Bearer` es opcional y se quita antes de comparar. |
| `Content-Type` | No obligatorio | El cuerpo no se parsea. |

La comparación del token usa `timingSafeEqual`, lo que reduce el riesgo de ataque por tiempo contra cadenas secretas. Si falta el encabezado, si falta el valor, si la longitud difiere o si el valor no coincide, la respuesta es `401 Unauthorized`.

### Cuerpo de la solicitud

Aunque `strapi/src/utils/cache-invalidate.ts` envía `{ origen, timestamp }`, el endpoint de Astro **no lee ni valida el cuerpo**. Por tanto:

- El cuerpo no afecta el resultado.
- El campo `origen` puede ayudar a auditoría externa, pero no cambia el patrón borrado.
- El campo `timestamp` es informativo y no se procesa.

### Respuesta exitosa

Código `200` con JSON:

| Campo | Tipo | Significado |
|---|---|---|
| `ok` | boolean | Indica que la solicitud fue aceptada tras validar el secreto. |
| `cleared` | number | Cantidad aproximada de claves Redis eliminadas. |

Además, la respuesta incluye:

| Cabecera | Valor | Motivo |
|---|---|---|
| `Content-Type` | `application/json` | Formato de respuesta. |
| `Cache-Control` | `no-store` | Evita que proxies intermedios cacheen la propia respuesta de invalidación. |

### Códigos de error habituales

| Código | Condición | Significado |
|---|---|---|
| `401` | Falta `Authorization`, valor vacío, longitud distinta o token incorrecto | Permiso insuficiente o secreto inválido. |
| `200` con `cleared: 0` | Token válido, pero no hay claves coincidentes o Redis devolvió cero | Operación válida sin efecto observable. |
| `200` con `cleared` parcial | Redis respondió parcialmente o hubo errores internos ignorados | La operación no falló visiblemente, pero puede no haber borrado todo. |

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:5-27](file://src/pages/api/internal/cache-invalidate.ts#L5-L27)
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [docs/kh-00/01-inventario-tecnico-as-is.md:107-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L107-L111)

## Flujo completo desde Strapi hasta Redis

```mermaid
sequenceDiagram
participant Operador as "Operador editorial"
participant Strapi as "Strapi v5"
participant Util as "notificarInvalidacionCache()"
participant Nginx as "Gateway Nginx"
participant Astro as "BFF Astro"
participant Redis as "Redis"
Operador->>Strapi : Guardar programa, módulo, lección, edición o marca
Strapi->>Util : Lifecycle afterCreate / afterUpdate / afterDelete
Util->>Util : Leer FORMACION_CACHE_URL y FORMACION_CACHE_SECRET
Util->>Nginx : POST /api/internal/cache-invalidate con Authorization Bearer
Nginx->>Astro : Proxy a 127.0.0.1 : 4328
Astro->>Astro : Validar token con timingSafeEqual
Astro->>Redis : Eliminar claves frm : public : *
Redis-->>Astro : Número de claves eliminadas
Astro-->>Nginx : 200 { ok, cleared }
Nginx-->>Util : Respuesta JSON
Util-->>Strapi : Best-effort sin bloquear operación editorial
```

**Fuentes del diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [src/pages/api/internal/cache-invalidate.ts:10-27](file://src/pages/api/internal/cache-invalidate.ts#L10-L27)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)
- [docs/kh-00/01-inventario-tecnico-as-is.md:174-177](file://docs/kh-00/01-inventario-tecnico-as-is.md#L174-L177)

## Interacción con Strapi y con la capa de caché o CDN asociada al gateway Nginx

### Relación con Strapi

Strapi no llama directamente a Redis. Actúa como origen de confianza:

- Los lifecycles de `marca-origen`, `programa`, `modulo`, `leccion` y `edicion-cohorte` invocan `notificarInvalidacionCache()`.
- La utilidad construye un `POST` a `FORMACION_CACHE_URL`.
- Si `FORMACION_CACHE_URL` está vacía, no hace nada.
- Si la llamada falla, ignora el error para no bloquear operaciones editoriales.
- El secreto se añade como cabecera `Authorization: Bearer <FORMACION_CACHE_SECRET>`.

Esto significa que la seguridad final depende del BFF Astro, no solo de que la llamada provenga de Strapi.

### Relación con Redis

La eliminación se realiza mediante `cacheInvalidatePattern('public:*')`:

- El patrón se combina con el prefijo `REDIS_KEY_PREFIX`, que por defecto es `frm:`.
- En staging, `REDIS_KEY_PREFIX` es `frm_stg:`.
- Se usa `scanStream` con `count: 100` para evitar bloqueos prolongados.
- Las claves coinciden con `frm:public:*` o `frm_stg:public:*`.
- Si Redis no está disponible, la función retorna `0` sin propagar el error.

### Relación con Nginx y posibles capas externas

Nginx no filtra esta ruta por IP, red interna, certificado TLS, rate limit o secreto. Todo `/api/*` cae en la regla genérica que hace `proxy_pass http://astro_backend`.

Por tanto:

- Nginx actúa como puerta única, pero no como controlador de acceso para esta ruta.
- Si el servicio queda expuesto fuera del contenedor o detrás de un balanceador público, cualquier cliente con el secreto puede borrar la caché.
- Si Cloudflare u otro CDN externo intercepta respuestas con TTL, la invalidación podría no ser efectiva inmediatamente; la cabecera `no-store` protege la respuesta de la API, pero no necesariamente el contenido servido por un CDN externo.
- Las reglas específicas de Nginx protegen `/admin`, `/uploads`, `/private-files` y `/app/private-files`, pero no `/api/internal/cache-invalidate`.

**Fuentes de sección**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [nginx.conf:42-109](file://nginx.conf#L42-L109)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [docker-compose.staging.yml:74-78](file://docker-compose.staging.yml#L74-L78)
- [docker-compose.staging.yml:118-127](file://docker-compose.staging.yml#L118-L127)
- [docs/kh-00/01-inventario-tecnico-as-is.md:174-177](file://docs/kh-00/01-inventario-tecnico-as-is.md#L174-L177)

## Análisis detallado de componentes

### Ruta interna `POST /api/internal/cache-invalidate`

El archivo define una función `tokenMatches()` que:

- Rechaza valores vacíos.
- Rechaza diferencias de longitud.
- Compara bytes usando `timingSafeEqual`.

El manejador `POST`:

1. Lee `FORMACION_CACHE_SECRET`.
2. Extrae el token de `Authorization`, quitando opcionalmente `Bearer `.
3. Responde `401 Unauthorized` si la validación falla.
4. Llama `cacheInvalidatePattern('public:*')`.
5. Devuelve `200` con `ok` y `cleared`.

No valida métodos distintos de `POST`, no valida cuerpo, no registra auditoría y no limita frecuencia.

```mermaid
flowchart TD
Inicio["Entrada POST /api/internal/cache-invalidate"] --> LeerSecret["Leer FORMACION_CACHE_SECRET"]
LeerSecret --> LeerAuth["Leer Authorization"]
LeerAuth --> Comparar{"Token válido?"}
Comparar --> |No| Error401["401 Unauthorized"]
Comparar --> |Sí| Invalidar["Eliminar claves frm:public:*"]
Invalidar --> Resultado["200 { ok: true, cleared: número }"]
Error401 --> Fin(["Fin"])
Resultado --> Fin
```

**Fuentes del diagrama**
- [src/pages/api/internal/cache-invalidate.ts:5-27](file://src/pages/api/internal/cache-invalidate.ts#L5-L27)

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)

### Utilidad de Redis

`cacheInvalidatePattern(pattern)` sigue este flujo:

1. Intenta obtener el cliente Redis.
2. Si no hay cliente, retorna `0`.
3. Abre un stream de escaneo con el patrón preprendido por `REDIS_KEY_PREFIX`.
4. Itera sobre lotes de claves.
5. Elimina cada lote con `del(...keys)`.
6. Suma las claves eliminadas.
7. Ignora errores de escaneo.

```mermaid
flowchart TD
Entrada["cacheInvalidatePattern(pattern)"] --> Cliente{"¿Cliente Redis disponible?"}
Cliente --> |No| Retorno0["Retornar 0"]
Cliente --> |Sí| Escanear["scanStream match PREFIX + pattern"]
Escanear --> Iterar{"¿Hay claves en el lote?"}
Iterar --> |Sí| Borrar["del(...keys)"]
Borrar --> Sumar["Sumar claves eliminadas"]
Sumar --> Iterar
Iterar --> |No| Final["Retornar total eliminado"]
Retorno0 --> Final
```

**Fuentes del diagrama**
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)

**Fuentes de sección**
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Utilidad de Strapi

`notificarInvalidacionCache(origen)` es un intento sin bloqueo:

1. Lee `FORMACION_CACHE_URL` y `FORMACION_CACHE_SECRET`.
2. Si la URL está vacía, sale inmediatamente.
3. Construye cabeceras con `Content-Type` y `Authorization`.
4. Envía `POST` con `{ origen, timestamp }`.
5. Usa un timeout de 3 segundos.
6. Captura cualquier error y no propaga fallo al lifecycle editorial.

```mermaid
flowchart TD
Inicio["notificarInvalidacionCache(origen)"] --> URL{"¿FORMACION_CACHE_URL presente?"}
URL --> |No| Salir["Salir sin llamar"]
URL --> |Sí| Llamar["POST a FORMACION_CACHE_URL"]
Llamar --> Exito{"¿Respuesta OK?"}
Exito --> |Sí| Fin(["Fin"])
Exito --> |No| Ignorar["Ignorar error y continuar"]
Ignorar --> Fin
```

**Fuentes del diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

**Fuentes de sección**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

### Configuración de despliegue

En staging:

- Strapi recibe `FORMACION_CACHE_URL=http://formacion_staging_app:80/api/internal/cache-invalidate`.
- Strapi recibe `FORMACION_CACHE_SECRET=${STAGING_CACHE_SECRET}`.
- El BFF Astro recibe `FORMACION_CACHE_SECRET="${STAGING_CACHE_SECRET}"`.
- Redis usa `REDIS_URL=redis://formacion_staging_redis:6379/1` y `REDIS_KEY_PREFIX=frm_stg:`.

Esto confirma que ambos lados deben compartir el mismo secreto y que el patrón de clave cambia por entorno.

**Fuentes de sección**
- [docker-compose.staging.yml:74-78](file://docker-compose.staging.yml#L74-L78)
- [docker-compose.staging.yml:118-127](file://docker-compose.staging.yml#L118-L127)

## Diagrama de dependencias entre servicios

```mermaid
graph LR
Strapi["Strapi v5<br/>formacion_strapi"] --> |POST con Bearer| Astro["BFF Astro<br/>127.0.0.1:4328"]
Astro --> |Patrón public:*| Redis["Redis<br/>frm: o frm_stg:"]
Nginx["Nginx<br/>proxy_pass astro_backend"] --> Astro
Docs["Inventario técnico<br/>docs/kh-00/01-inventario-tecnico-as-is.md"] --> Contrato["Contrato documented<br/>POST /api/internal/cache-invalidate"]
Contrato --> Astro
```

**Fuentes del diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)
- [docs/kh-00/01-inventario-tecnico-as-is.md:107-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L107-L111)

## Consideraciones de rendimiento

| Aspecto | Comportamiento actual | Impacto |
|---|---|---|
| Patrón de borrado | `public:*` | Puede eliminar muchas claves si el sistema escribe demasiadas claves públicas. |
| Estrategia de escaneo | `scanStream` con `count: 100` | Reduce riesgo de bloqueo, pero no garantiza atomicidad global. |
| Redis caído | Retorna `0` sin error | La operación parece exitosa aunque no haya borrado nada. |
| Timeout de Strapi | 3 segundos | Una caída rápida del BFF no bloquea la edición. |
| Rate limit | Ninguno en Nginx ni en Astro | Un atacante con el secreto puede saturar Redis. |
| Auditoría | No registrada | No queda rastro de quién, cuándo ni desde dónde se llamó. |

Las claves afectadas dependen del prefijo:

- Producción: `frm:public:*`.
- Staging: `frm_stg:public:*`.

Si algún componente escribe claves públicas con otro prefijo, esa invalidación no las tocará.

**Fuentes de sección**
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [docker-compose.staging.yml:118-127](file://docker-compose.staging.yml#L118-L127)

## Guía de solución de problemas

### Error `401 Unauthorized`

**Causas probables:**

- Falta la cabecera `Authorization`.
- El valor no comienza con `Bearer `, pero aún así se compara el resto.
- El valor tiene longitud diferente al secreto.
- El secreto de Strapi y el de Astro no coinciden.
- El secreto cambió en un entorno y no en el otro.

**Verificación recomendada:**

1. Confirmar que `FORMACION_CACHE_SECRET` está definida en Strapi y en Astro.
2. Confirmar que `FORMACION_CACHE_URL` apunta al BFF correcto.
3. Confirmar que el entorno de Strapi y el de Astro comparten el mismo secreto.
4. Verificar que la llamada proviene de un contenedor o red donde Nginx pueda llegar a `127.0.0.1:4328`.

### Respuesta `200` con `cleared: 0`

Esto no indica necesariamente un error. Puede significar:

- No existen claves Redis que coincidan con el patrón.
- El patrón de claves escritas no usa `public:*`.
- El prefijo de Redis es distinto al esperado.
- Redis no está disponible y la función retornó `0`.

### Caché no se refresca tras edición

Posibles causas:

- El lifecycle no se ejecutó.
- `FORMACION_CACHE_URL` está vacía.
- La llamada a Astro falló y fue ignorada.
- El token no coincidió y la respuesta fue `401`.
- Las claves públicas usan un patrón distinto a `public:*`.
- Hay un CDN externo que mantiene versiones anteriores.
- Redis está caído y la operación silenciosa no reportó fallo.

### Redis no disponible

El código de Redis:

- Intenta reconectar con reintentos limitados.
- Marca conexión fallida tras varios intentos.
- Devuelve `null` desde `getRedis()`.
- Hace que `cacheInvalidatePattern` retorne `0`.
- No propaga el error al endpoint.

Esto protege la aplicación de fallos en cascada, pero oculta el problema de infraestructura.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:5-27](file://src/pages/api/internal/cache-invalidate.ts#L5-L27)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)

## Recomendaciones de seguridad

La ruta actual es funcionalmente correcta desde el punto de vista de comparación de tokens, pero presenta riesgos operativos importantes porque no está protegida perimetralmente.

### Riesgos actuales

| Riesgo | Detalle |
|---|---|
| Sin restricción de IP o red | Cualquier cliente con el secreto puede borrar la caché. |
| Sin rate limit | Un atacante puede saturar Redis con llamadas repetidas. |
| Sin registro de auditoría | No queda rastro de origen, IP, hora ni resultado detallado. |
| Sin validación de método estricta | Solo `POST` está exportado, pero no se valida explícitamente el método rechazado. |
| Sin validación de cuerpo | El cuerpo enviado por Strapi no se consume ni registra. |
| Sin aislamiento por entorno | El mismo patrón `public:*` aplica independientemente del entorno. |
| Dependencia de variable de entorno | Si `FORMACION_CACHE_SECRET` está vacía, la comparación falla rápidamente, pero el comportamiento exacto depende de la implementación local. |

### Medidas recomendadas

1. **Restringir por dirección IP o red interna** en Nginx o en el balanceador anterior.
2. **Añadir rate limit** específico para esta ruta.
3. **Registrar auditoría** con IP, hora, origen y resultado.
4. **Validar explícitamente el método** y devolver `405 Method Not Allowed` para otros métodos.
5. **Separar secretos por entorno**, evitando copiar el secreto de producción a staging.
6. **Documentar la ruta como interna** en el inventario técnico y en los contratos vigentes.
7. **Monitorear `cleared`** para detectar patrones anormales.
8. **Probar la ruta con pruebas automatizadas** que cubran permiso denegado, token válido y Redis caído.
9. **Evitar exponer el puerto `4328` directamente** fuera de la red segura.
10. **Mantener `FORMACION_CACHE_URL` apuntando al BFF interno**, nunca a una URL pública.

### Ejemplo conceptual de uso seguro

Un cliente autorizado debería enviar:

- Método: `POST`.
- Ruta: `/api/internal/cache-invalidate`.
- Cabecera: `Authorization: Bearer <FORMACION_CACHE_SECRET>`.
- Cuerpo: opcional; no afecta el resultado.
- Origen esperado: Strapi o un script interno autorizado.

Una respuesta exitosa debe contener `ok: true` y un número razonable de claves borradas. Una respuesta `401` debe tratarse como fallo de autorización y no como fallo de caché.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:5-27](file://src/pages/api/internal/cache-invalidate.ts#L5-L27)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)
- [docker-compose.staging.yml:74-78](file://docker-compose.staging.yml#L74-L78)
- [docker-compose.staging.yml:118-127](file://docker-compose.staging.yml#L118-L127)
- [docs/kh-00/01-inventario-tecnico-as-is.md:107-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L107-L111)

## Conclusión

La ruta `/api/internal/cache-invalidate` cumple un rol claro: cerrar la brecha temporal entre escritura editorial en Strapi y lectura pública en el BFF Astro. Su implementación actual es sencilla, silenciosa y orientada a no bloquear la operación editorial cuando el BFF o Redis están indisponibles.

Sin embargo, su diseño actual confía demasiado en la buena voluntad del consumidor. No restringe IP, no limita tasa, no registra auditoría y no valida cuerpo. Eso la convierte en un vector de riesgo si queda expuesta fuera de la red segura.

La protección mínima indispensable es tratarla como un canal administrativo firmado: secreto compartido, restricción de red, límite de tasa, registro de auditoría y pruebas que cubran tanto el éxito como el permiso denegado. Mientras tanto, debe documentarse como interna y no debe exponerse al público general.