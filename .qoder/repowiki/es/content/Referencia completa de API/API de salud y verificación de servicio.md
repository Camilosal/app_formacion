# API de salud y verificación de servicio

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [nginx.conf](file://nginx.conf)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para el health check](#estructura-del-proyecto-relevante-para-el-health-check)
3. [Referencia rápida del endpoint](#referencia-rapida-del-endpoint)
4. [Arquitectura del health check](#arquitectura-del-health-check)
5. [Análisis detallado del componente](#analisis-detallado-del-componente)
6. [Comportamiento ante indisponibilidad de Strapi o Redis](#comportamiento-ante-indisponibilidad-de-strapi-o-redis)
7. [Ejemplo de respuesta JSON](#ejemplo-de-respuesta-json)
8. [Uso en scripts de despliegue y orquestación](#uso-en-scripts-de-despliegue-y-orquestacion)
9. [Recomendaciones para dashboards de disponibilidad](#recomendaciones-para-dashboards-de-disponibilidad)
10. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
11. [Conclusión](#conclusion)

## Introducción

El endpoint `GET /api/health` es la superficie pública de verificación de estado del gateway Nginx y del proceso Astro que sirve el portal de formación. Su propósito principal no es devolver datos operativos, sino informar a los sistemas externos si el servicio puede recibir tráfico con un nivel aceptable de funcionalidad.

Este documento describe:

- El método HTTP, la ruta y el cuerpo esperado.
- La respuesta esperada y los códigos de estado HTTP.
- Cómo Nginx expone la ruta sin aplicar límites de velocidad ni caché.
- Cómo el endpoint evalúa Strapi y Redis.
- Qué significa cada campo de la respuesta.
- Cómo usarlo en scripts de despliegue, Docker Compose, Kubernetes y herramientas de monitoreo.
- Cómo evitar exponer información sensible del sistema.

El endpoint forma parte del plano de control operativo del BFF Astro 7 y debe tratarse como una señal de salud compuesta, no como un simple ping al servidor web.

## Estructura del proyecto relevante para el health check

La implementación se distribuye en tres archivos clave:

| Archivo | Responsabilidad |
|---|---|
| `src/pages/api/health.ts` | Define el handler `GET` de Astro que responde con el estado compuesto. |
| `nginx.conf` | Expone `/api/health`, aplica encabezados de seguridad y desactiva caché y rate limiting. |
| `src/lib/strapi.ts` | Implementa `strapiHealth()`, que verifica `_health` en Strapi con un límite temporal corto. |
| `src/lib/redis.ts` | Implementa `pingRedis()`, que intenta conectar y ejecutar `PING` en Redis. |

```mermaid
graph TB
Cliente["Cliente externo<br/>Nginx, orquestador o script"] --> Nginx["Nginx<br/>location = /api/health"]
Nginx --> Astro["Astro SSR<br/>GET /api/health"]
Astro --> StrapiLib["lib/strapi.ts<br/>strapiHealth()"]
Astro --> RedisLib["lib/redis.ts<br/>pingRedis()"]
StrapiLib --> Strapi["Strapi<br/>/_health"]
RedisLib --> Redis["Redis<br/>PING"]
```

**Fuentes del diagrama**
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Referencia rápida del endpoint

| Elemento | Valor |
|---|---|
| Método | `GET` |
| Ruta | `/api/health` |
| Autenticación | No requiere |
| Cuerpo de solicitud | Vacío |
| Tipo de contenido de respuesta | `application/json` |
| Estado cuando el servicio está saludable | `200 OK` |
| Estado cuando Strapi no está disponible | `503 Service Unavailable` |
| Encabezado explícito | `Cache-Control: no-store` |
| Propósito | Health check para Nginx, Docker, orquestadores y dashboards |

### Reglas importantes

- El endpoint no acepta cuerpo.
- No devuelve autenticación, tokens, rutas internas, versiones detalladas ni trazas.
- El campo `ok` refleja el estado requerido por el flujo de datos: Strapi es obligatorio para servir contenido.
- Redis es informativo: su indisponibilidad degrada la respuesta pero no necesariamente invalida el servicio completo.

**Fuentes de sección**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [nginx.conf:33-40](file://nginx.conf#L33-L40)

## Arquitectura del health check

El flujo sigue esta secuencia:

1. Nginx recibe `GET /api/health`.
2. La ubicación exacta `location = /api/health` evita reglas generales de limitación de tasa.
3. Nginx reenvía la petición al backend Astro.
4. Astro ejecuta el handler `GET` definido en `src/pages/api/health.ts`.
5. El handler invoca `strapiHealth()` y `pingRedis()` en paralelo.
6. El resultado determina el código `200` o `503`.
7. La respuesta incluye campos mínimos y un encabezado `Cache-Control: no-store`.

```mermaid
sequenceDiagram
participant Orquestador as "Orquestador o script"
participant Nginx as "Nginx"
participant Astro as "Astro /api/health"
participant Strapi as "Strapi /_health"
participant Redis as "Redis PING"
Orquestador->>Nginx : "GET /api/health"
Nginx->>Astro : "proxy_pass http : //astro_backend"
Astro->>Strapi : "GET /_health (timeout corto)"
Astro->>Redis : "PING"
Strapi-->>Astro : "Respuesta ok o error"
Redis-->>Astro : "PONG o error"
Astro->>Astro : "Evaluar ok basado en Strapi"
Astro-->>Nginx : "JSON + 200 o 503"
Nginx-->>Orquestador : "Respuesta final"
```

**Fuentes del diagrama**
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Análisis detallado del componente

### Handler `GET /api/health`

El handler es una función exportada como `GET` dentro de `src/pages/api/health.ts`. Realiza las siguientes acciones:

- Importa `APIRoute` de Astro.
- Importa `pingRedis` desde `src/lib/redis.ts`.
- Importa `strapiHealth` desde `src/lib/strapi.ts`.
- Ejecuta ambas comprobaciones con `Promise.all`.
- Asigna `ok` según el resultado de Strapi.
- Devuelve un objeto JSON con `ok`, `service`, `strapi`, `redis` y `timestamp`.
- Usa estado `200` cuando `ok` es verdadero y `503` cuando es falso.
- Establece `Content-Type: application/json` y `Cache-Control: no-store`.

Esta lógica hace que el endpoint sea adecuado para decisiones automáticas: un orquestador puede confiar en `ok` para decidir si enrutar tráfico hacia el contenedor.

#### Diagrama de flujo del handler

```mermaid
flowchart TD
Inicio["Entrada GET /api/health"] --> Paralelo["Ejecutar strapiHealth()<br/>y pingRedis() en paralelo"]
Paralelo --> EvaluarOk{"¿Strapi responde correctamente?"}
EvaluarOk --> |Sí| RespuestaOk["ok = true<br/>estado 200"]
EvaluarOk --> |No| RespuestaNoOk["ok = false<br/>estado 503"]
RespuestaOk --> ConstruirJson["Construir JSON con service, strapi, redis, timestamp"]
RespuestaNoOk --> ConstruirJson
ConstruirJson --> Finalizar["Devolver respuesta con Cache-Control: no-store"]
```

**Fuentes del diagrama**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

### Integración con Nginx

En `nginx.conf`, la ruta `/api/health` tiene una ubicación exacta. Esto garantiza:

- Que no se aplique `limit_req zone=general`.
- Que no se herede comportamiento de otras ubicaciones genéricas.
- Que se incluyan los encabezados de seguridad.
- Que se fuerce `Cache-Control: no-store`.
- Que se mantenga el encabezado `Host`.

Esto es importante porque los health checks suelen ejecutarse con alta frecuencia. Si se aplicaran límites de tasa o caché, el orquestador podría interpretar erróneamente el estado del servicio.

**Fuentes de sección**
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [nginx.conf:124-136](file://nginx.conf#L124-L136)

### Verificación de Strapi

La función `strapiHealth()` en `src/lib/strapi.ts`:

- Lee `STRAPI_URL` desde variables de entorno.
- Apunta a `/_health` en Strapi.
- Usa un timeout de aproximadamente tres segundos.
- Devuelve `true` si la respuesta es exitosa.
- Devuelve `false` si ocurre cualquier excepción.

El timeout es intencionalmente corto para que el health check no bloquee la decisión de orquestación durante mucho tiempo.

**Fuentes de sección**
- [src/lib/strapi.ts:1-2](file://src/lib/strapi.ts#L1-L2)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)

### Verificación de Redis

La función `pingRedis()` en `src/lib/redis.ts`:

- Intenta obtener un cliente Redis.
- Si ya falló antes, retorna `false` rápidamente.
- Llama a `redis.ping()`.
- Devuelve `true` solo si la respuesta es `"PONG"`.
- Devuelve `false` en caso de error.

El módulo también implementa degradación silenciosa: los errores de Redis no propagan excepciones a las capas superiores. Esto permite que el servicio siga respondiendo aunque la capa de caché esté caída.

**Fuentes de sección**
- [src/lib/redis.ts:1-8](file://src/lib/redis.ts#L1-L8)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Comportamiento ante indisponibilidad de Strapi o Redis

| Escenario | `strapi` | `redis` | `ok` | Estado HTTP | Interpretación recomendada |
|---|---|---|---|---|---|
| Strapi y Redis disponibles | `true` | `true` | `true` | `200` | Servicio apto para tráfico. |
| Strapi caído, Redis disponible | `false` | `true` | `false` | `503` | El servicio no puede entregar datos dependientes de Strapi. |
| Strapi disponible, Redis caído | `true` | `false` | `true` | `200` | El servicio puede responder, pero la caché o funciones basadas en Redis pueden degradarse. |
| Strapi y Redis caídos | `false` | `false` | `false` | `503` | Servicio no apto para tráfico. |

La regla crítica es que `ok` depende exclusivamente de Strapi. Esta decisión refleja que el portal de formación necesita Strapi para mostrar contenido, mientras que Redis actúa como capa opcional de rendimiento o estado temporal.

```mermaid
flowchart TD
Inicio["Health check iniciado"] --> StrapiCheck["Verificar Strapi /_health"]
StrapiCheck --> RedisCheck["Verificar Redis PING"]
RedisCheck --> Decision{"¿Strapi respondió ok?"}
Decision --> |Sí| OkTrue["ok = true<br/>estado 200"]
Decision --> |No| OkFalse["ok = false<br/>estado 503"]
OkTrue --> InformarRedis["Incluir campo redis en respuesta"]
OkFalse --> InformarRedis
InformarRedis --> Fin["Respuesta mínima sin secretos"]
```

**Fuentes del diagrama**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Ejemplo de respuesta JSON

Un ejemplo conceptual de respuesta exitosa es:

```json
{
  "ok": true,
  "service": "app_formacion",
  "strapi": true,
  "redis": true,
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Un ejemplo conceptual de respuesta degradada por Strapi es:

```json
{
  "ok": false,
  "service": "app_formacion",
  "strapi": false,
  "redis": true,
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Los consumidores deben tratar `ok` como la señal primaria. Los campos `strapi` y `redis` son diagnósticos útiles para dashboards y alertas, pero no deberían usarse como única base para bloquear tráfico sin contexto adicional.

**Fuentes de sección**
- [src/pages/api/health.ts:8-23](file://src/pages/api/health.ts#L8-L23)

## Uso en scripts de despliegue y orquestación

### Docker Compose

Docker Compose puede usar el endpoint como prueba de salud. Un ejemplo conceptual de configuración sería:

```yaml
services:
  formacion_bff:
    image: formacion-bff
    ports:
      - "4328:4328"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4328/api/health"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 15s
```

Las recomendaciones son:

- Usar `-f` para que `curl` falle ante códigos mayores a `299`.
- Mantener el intervalo entre `5s` y `15s`.
- Limitar el tiempo de espera a menos de cinco segundos.
- Permitir un periodo inicial mayor para el arranque del proceso Astro.
- No depender únicamente de `start_period`; combinar con `retries`.

### Kubernetes

Kubernetes puede usar un `livenessProbe` y un `readinessProbe` distintos:

| Sonda | Recomendación | Justificación |
|---|---|---|
| `livenessProbe` | `GET /api/health` | Detecta procesos atrapados o incapaces de recuperarse. |
| `readinessProbe` | `GET /api/health` | Indica cuándo el pod puede recibir tráfico. |
| Frecuencia | Cada `5s` a `10s` | Equilibra detección temprana y carga. |
| Tiempo de espera | `3s` a `5s` | Evita bloqueos largos por dependencias externas. |
| Retries | `3` a `5` | Reduce falsos positivos por picos transitorios. |

### Scripts de despliegue

Los scripts de despliegue pueden esperar hasta que el endpoint responda con `200` antes de activar tráfico. Un patrón recomendado es:

1. Esperar conexión TCP al puerto del BFF.
2. Solicitar `GET /api/health`.
3. Validar que el estado es `200`.
4. Validar que `ok` es `true`.
5. Continuar con la promoción del nuevo contenedor.
6. Revertir si la verificación falla después de un número máximo de intentos.

**Fuentes de sección**
- [nginx.conf:33-40](file://nginx.conf#L33-L40)
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)

## Recomendaciones para dashboards de disponibilidad

### Señales recomendadas

| Campo | Uso |
|---|---|
| `ok` | Disponibilidad general para tráfico. |
| `strapi` | Alerta de dependencia crítica. |
| `redis` | Alerta de degradación de rendimiento o estado temporal. |
| `timestamp` | Ordenar eventos y calcular latencia. |
| Código HTTP | Diferenciar `200` de `503` en métricas. |

### Buenas prácticas

- Graficar `ok` como indicador binario de disponibilidad.
- Graficar `strapi` y `redis` como indicadores secundarios.
- Registrar la latencia del health check sin almacenar respuestas completas.
- Evitar registrar valores sensibles, tokens, direcciones internas o trazas.
- Agrupar alertas por entorno para no saturar canales de notificación.
- Tratar `503` sostenido como incidente, no como fallo aislado.
- Separar alertas de liveness de alertas de readiness cuando sea posible.

### Seguridad

El endpoint actual no expone secretos. Las buenas prácticas adicionales son:

- No añadir credenciales a la URL.
- No incluir nombres de hosts internos en la respuesta.
- No incluir trazas de pila.
- No registrar el cuerpo completo en logs públicos.
- Restringir acceso interno si el dashboard no necesita exposición externa.
- Considerar autenticación interna solo si el dashboard es público.

**Fuentes de sección**
- [src/pages/api/health.ts:8-23](file://src/pages/api/health.ts#L8-L23)
- [nginx.conf:33-40](file://nginx.conf#L33-L40)

## Guía de resolución de problemas

### El endpoint siempre devuelve `503`

Causas probables:

- `STRAPI_URL` apunta a un host inaccesible.
- Strapi no responde a `/_health`.
- El timeout de tres segundos es insuficiente en entornos muy lentos.
- Nginx no puede resolver el upstream Astro.
- El proceso Astro no está escuchando en el puerto esperado.

Acciones:

1. Verificar `STRAPI_URL`.
2. Consultar directamente `/_health` en Strapi.
3. Revisar logs de Nginx y del contenedor Astro.
4. Confirmar que `server_name` y `upstream astro_backend` están configurados.
5. Ajustar timeouts solo si hay evidencia de latencia real.

### El endpoint devuelve `200` con `redis: false`

Esto es esperado cuando Redis no está disponible. El servicio puede seguir sirviendo contenido si Strapi responde. Las acciones recomendadas son:

- Investigar la conectividad a Redis.
- Revisar `REDIS_URL`.
- Verificar permisos y red Docker.
- Monitorear degradación de operaciones que dependen de caché.
- No asumir que todo el servicio está caído.

### El endpoint devuelve `200` con `strapi: false`

Esto indica que Strapi no respondió correctamente. Aunque el estado HTTP es `200` en ese caso específico, la lógica asigna `ok = false` y devuelve `503`. Por tanto, un consumidor estricto verá `503`. Si se observa `200` con `strapi: false`, verificar:

- La implementación local del handler.
- Cambios recientes en `src/pages/api/health.ts`.
- Versiones desplegadas del BFF.

### Latencia alta del health check

Si el health check tarda más de cinco segundos:

- Revisar tiempos de resolución DNS.
- Verificar congestión de red entre Nginx, Astro y Strapi.
- Confirmar que no hay otros health checks paralelos saturando Strapi.
- Considerar reducir la frecuencia de las sondas.

**Fuentes de sección**
- [src/pages/api/health.ts:5-24](file://src/pages/api/health.ts#L5-L24)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)
- [nginx.conf:33-40](file://nginx.conf#L33-L40)

## Conclusión

El endpoint `GET /api/health` es una señal operativa diseñada para ser consumida por Nginx, Docker, orquestadores y dashboards. Su diseño prioriza simplicidad, rapidez y seguridad:

- Responde rápido gracias a timeouts cortos.
- Evalúa Strapi como dependencia crítica.
- Trata Redis como dependencia informativa.
- Devuelve `200` o `503` según `ok`.
- Incluye metadatos mínimos sin exponer secretos.
- Está protegido contra caché y límites de tasa en Nginx.

Para integrarlo correctamente, los equipos deben tratar `ok` como la señal principal, usar `strapi` y `redis` para diagnóstico, mantener intervalos razonables y evitar registrar información sensible. Con estas prácticas, el health check cumple su rol como puerta de entrada segura y confiable para la orquestación del servicio de formación.