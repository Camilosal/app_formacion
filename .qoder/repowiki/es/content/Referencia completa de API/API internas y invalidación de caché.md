# API internas y invalidación de caché

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/internal/cache-invalidate.ts](file://src/pages/api/internal/cache-invalidate.ts)
- [strapi/src/utils/cache-invalidate.ts](file://strapi/src/utils/cache-invalidate.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [strapi/src/api/programa/content-types/programa/lifecycles.ts](file://strapi/src/api/programa/content-types/programa/lifecycles.ts)
- [strapi/src/api/leccion/content-types/leccion/lifecycles.ts](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts)
- [docs/kh-00/01-inventario-tecnico-as-is.md](file://docs/kh-00/01-inventario-tecnico-as-is.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Propósito interno del endpoint](#proposito-interno-del-endpoint)
3. [Restricciones de acceso](#restricciones-de-acceso)
4. [Cuerpo de solicitud](#cuerpo-de-solicitud)
5. [Respuesta esperada](#respuesta-esperada)
6. [Impacto en la caché de catálogo y recursos](#impacto-en-la-caché-de-catalogo-y-recursos)
7. [Ejemplo de llamada interna](#ejemplo-de-llamada-interna)
8. [Errores de autorización](#errores-de-autorizacion)
9. [Recomendaciones de uso seguro desde procesos administrativos o scripts de publicación](#recomendaciones-de-uso-seguro-desde-procesos-administrativos-o-scripts-de-publicacion)
10. [Diagramas de flujo](#diagramas-de-flujo)
11. [Conclusión](#conclusión)

## Introducción

`POST /api/internal/cache-invalidate` es un punto de entrada interno del BFF Astro 7 que permite a otros componentes internos, principalmente Strapi v5, solicitar la eliminación de claves de caché Redis asociadas al catálogo público y a los recursos expuestos por el portal `formacion.iwage.co`. No está pensado para ser consumido directamente por usuarios finales ni por aplicaciones externas sin control.

El sistema se compone de dos entornos separados:

- El **BFF Astro 7**, que sirve el portal y expone los endpoints bajo `src/pages/api/**`.
- **Strapi v5** sobre PostgreSQL, que gestiona los content types editoriales y ejecuta lifecycles tras cambios en datos como programas, módulos, lecciones y ediciones.

Ambos servicios comparten la configuración de seguridad mediante variables de entorno, pero no deben confundirse con una única aplicación.

**Fuentes de sección**
- [docs/kh-00/01-inventario-tecnico-as-is.md:105-140](file://docs/kh-00/01-inventario-tecnico-as-is.md#L105-L140)

## Propósito interno del endpoint

El propósito principal es limpiar las entradas de caché Redis cuyo prefijo coincide con el patrón `public:*`, de modo que las siguientes lecturas públicas vuelvan a leer los datos actualizados desde Strapi.

Este mecanismo cumple tres objetivos operativos:

1. **Consistencia editorial:** cuando un programa, módulo, lección, edición o marca cambia en Strapi, el catálogo público puede mostrar información obsoleta si no se limpia la caché.
2. **Desacoplamiento entre servicios:** Strapi no necesita conocer la implementación de Redis; solo notifica que algo cambió.
3. **Seguridad explícita:** el endpoint requiere un token `Bearer` y no usa la sesión de operador ni la autenticación de estudiante.

La documentación técnica registra este endpoint como parte del grupo de salud y caché, protegido por `Bearer FORMACION_CACHE_SECRET`.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:10-27](file://src/pages/api/internal/cache-invalidate.ts#L10-L27)
- [docs/kh-00/01-inventario-tecnico-as-is.md:109-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L109-L111)

## Restricciones de acceso

El endpoint aplica las siguientes restricciones:

| Requisito | Detalle |
|---|---|
| Método HTTP | `POST` |
| Ruta | `/api/internal/cache-invalidate` |
| Autenticación | Cabecera `Authorization: Bearer <FORMACION_CACHE_SECRET>` |
| Origen esperado | Proceso interno, preferiblemente Strapi v5 |
| Entorno recomendado | Infraestructura interna o red de despliegue |
| Exposición pública | No recomendada |

La validación del token se realiza con comparación segura contra el valor de `process.env.FORMACION_CACHE_SECRET`. Si la variable está vacía o el token proporcionado no coincide, el endpoint responde con estado `401 Unauthorized`.

No se valida la dirección IP, el origen CORS ni la identidad del usuario. Por eso, esta ruta debe protegerse a nivel de infraestructura, por ejemplo con nginx, firewall, restricción de red interna o proxy autorizado.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:5-20](file://src/pages/api/internal/cache-invalidate.ts#L5-L20)
- [docs/kh-00/01-inventario-tecnico-as-is.md:109-111](file://docs/kh-00/01-inventario-tecnico-as-is.md#L109-L111)

## Cuerpo de solicitud

El endpoint **no consume un cuerpo JSON**. La lógica lee únicamente:

- La cabecera `Authorization`.
- La variable de entorno `FORMACION_CACHE_SECRET`.
- El patrón `public:*` definido internamente para la invalidación.

Por lo tanto, cualquier cuerpo enviado es ignorado. Lo relevante para el cliente es:

- Enviar `POST`.
- Incluir `Authorization: Bearer <valor_de_FORMACION_CACHE_SECRET>`.
- Usar `Content-Type: application/json` u otro tipo aceptable, ya que el servidor no valida el cuerpo.

Esto hace que el contrato sea simple, pero también frágil si algún cliente asume que el cuerpo tiene significado.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:10-27](file://src/pages/api/internal/cache-invalidate.ts#L10-L27)

## Respuesta esperada

### Éxito

Cuando el token coincide, el endpoint elimina las claves Redis que coinciden con el patrón y devuelve:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | `true` cuando la operación fue autorizada y se intentó la limpieza |
| `cleared` | number | Cantidad aproximada de claves eliminadas |
| Estado HTTP | `200` | Indica respuesta exitosa |
| Cabecera `Cache-Control` | `no-store` | Evita que el propio BFF cachee la respuesta administrativa |

### Fallo de autorización

Si falta `FORMACION_CACHE_SECRET` o el token no coincide, la respuesta es:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | `false` |
| `error` | string | `Unauthorized` |
| Estado HTTP | `401` | Indica credenciales inválidas o faltantes |

### Fallo silencioso de Redis

Si Redis no está disponible, la función de invalidación retorna `0` sin propagar un error HTTP. Esto significa que un `200` no garantiza que haya claves eliminadas, solo que la operación fue autorizada.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:15-27](file://src/pages/api/internal/cache-invalidate.ts#L15-L27)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)

## Impacto en la caché de catálogo y recursos

El endpoint elimina claves Redis cuyo prefijo coincide con `frm:` más el patrón `public:*`. En la práctica, esto afecta principalmente:

- Catálogo de programas públicos.
- Listados de recursos públicos.
- Cualquier dato servido por rutas públicas que usen el helper de caché Redis.

El helper de Redis aplica el prefijo `REDIS_KEY_PREFIX`, cuyo valor por defecto es `frm:`. Las funciones de lectura y escritura usan ese prefijo, mientras que la invalidación por patrón escanea claves con `scanStream` y elimina coincidencias.

Es importante entender que:

- La invalidación es **por patrón**, no por clave exacta.
- El patrón actual es `public:*`, por lo que solo se limpian claves que comienzan con `frm:public:`.
- Si algún código escribe claves Redis fuera de ese patrón, esas claves no se limpiarán con esta llamada.
- Si hay claves compartidas entre múltiples servicios bajo el mismo prefijo, la limpieza puede afectar más datos de los esperados.

```mermaid
flowchart TD
Inicio["Solicitud POST<br/>/api/internal/cache-invalidate"] --> Token{"Token Bearer<br/>coincide?"}
Token --> |No| Rechazo["401 Unauthorized"]
Token --> |Sí| Redis{"Redis disponible?"}
Redis --> |No| RespuestaVacia["200 ok:true<br/>cleared:0"]
Redis --> |Sí| Escaneo["Escaneo de claves<br/>frm:public:*"]
Escaneo --> Eliminacion["Eliminación de claves coincidentes"]
Eliminacion --> RespuestaExitosa["200 ok:true<br/>cleared:N"]
```

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:22-26](file://src/pages/api/internal/cache-invalidate.ts#L22-L26)
- [src/lib/redis.ts:3-5](file://src/lib/redis.ts#L3-L5)
- [src/lib/redis.ts:47-83](file://src/lib/redis.ts#L47-L83)

## Ejemplo de llamada interna

Un proceso interno, como Strapi, debe enviar una petición similar a la siguiente. Este ejemplo muestra la estructura; no reproduce secretos reales.

```text
POST /api/internal/cache-invalidate
Authorization: Bearer FORMACION_CACHE_SECRET
Content-Type: application/json
```

Strapi envía esta llamada desde `notificarInvalidacionCache()`, que construye la cabecera `Authorization` con `FORMACION_CACHE_SECRET` y añade un payload con `origen` y `timestamp`. La URL destino proviene de `FORMACION_CACHE_URL`.

La llamada es **best-effort**: si falla, no bloquea operaciones editoriales. Esto protege la experiencia editorial cuando el BFF está reiniciando o no disponible.

**Fuentes de sección**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [docs/kh-00/01-inventario-tecnico-as-is.md:174-177](file://docs/kh-00/01-inventario-tecnico-as-is.md#L174-L177)

## Errores de autorización

Los errores más comunes son:

| Causa | Comportamiento | Acción recomendada |
|---|---|---|
| Falta `FORMACION_CACHE_SECRET` | `401 Unauthorized` | Configurar la variable de entorno en el entorno de ejecución del BFF |
| Token incorrecto | `401 Unauthorized` | Verificar que Strapi y el BFF comparten el mismo secreto |
| Cabecera mal formada | `401 Unauthorized` | Asegurar `Authorization: Bearer <token>` sin espacios extra |
| Redis caído | `200 ok:true cleared:0` | Revisar `REDIS_URL`, disponibilidad de Redis y logs de conexión |
| Patrón demasiado amplio | Limpieza inesperada | Revisar claves Redis antes de exponer el endpoint públicamente |

El error de autorización no revela el valor del secreto. Solo indica que la credencial no es válida o está ausente.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:5-20](file://src/pages/api/internal/cache-invalidate.ts#L5-L20)
- [src/lib/redis.ts:10-34](file://src/lib/redis.ts#L10-L34)

## Recomendaciones de uso seguro desde procesos administrativos o scripts de publicación

Usa este endpoint exclusivamente desde procesos internos o scripts de publicación autorizados. No lo expongas directamente al público.

Recomendaciones prácticas:

1. **Protege la ruta a nivel de infraestructura.** Usa nginx, firewall, restricción de red interna o un gateway autorizado.
2. **Almacena el secreto en variables de entorno.** Nunca incluyas `FORMACION_CACHE_SECRET` en logs, mensajes de error, archivos fuente ni registros HTTP.
3. **Limita el alcance del secreto.** Si es posible, usa un secreto dedicado para invalidación de caché y no reutilices secretos críticos.
4. **Monitorea el endpoint.** Registra accesos fallidos, latencia y cantidad de claves eliminadas.
5. **Valida el entorno de ejecución.** Asegúrate de que solo procesos autorizados tengan acceso a la red donde vive el BFF.
6. **Prueba primero en staging.** Valida el impacto en claves Redis antes de aplicar cambios en producción.
7. **No confíes solo en el token.** Considera además restricción por IP, certificado mutuo o malla de servicios si el riesgo justifica el esfuerzo.
8. **Documenta el script de publicación.** Incluye nombre del proceso, responsable, entorno, frecuencia y procedimiento de reversión.
9. **Agrega observabilidad.** Registra `origen`, `timestamp`, resultado y número de claves limpiadas desde Strapi.
10. **Evita llamadas innecesarias.** Agrrega coalescing o debounce si un ciclo editorial dispara muchas invalidaciones simultáneas.

```mermaid
sequenceDiagram
participant Editor as "Editor editorial"
participant Strapi as "Strapi v5"
participant Notificador as "notificarInvalidacionCache"
participant BFF as "BFF Astro"
participant Redis as "Redis"
Editor->>Strapi : Guarda programa, lección o recurso
Strapi->>Notificador : afterCreate / afterUpdate / afterDelete
Notificador->>BFF : POST /api/internal/cache-invalidate
BFF->>BFF : Valida Authorization Bearer
BFF->>Redis : Elimina claves frm : public : *
Redis-->>BFF : Claves eliminadas
BFF-->>Notificador : 200 ok : true cleared : N
Notificador-->>Strapi : Operación completada o fallida sin bloquear
```

**Fuentes de sección**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [strapi/src/api/programa/content-types/programa/lifecycles.ts:1-8](file://strapi/src/api/programa/content-types/programa/lifecycles.ts#L1-L8)
- [strapi/src/api/leccion/content-types/leccion/lifecycles.ts:1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)

## Diagramas de flujo

### Flujo de invalidación desde Strapi hasta Redis

```mermaid
flowchart TD
Cambio["Cambio en content type<br/>programa, modulo, leccion, edicion-cohorte, marca-origen"] --> Lifecycle["Lifecycle afterCreate / afterUpdate / afterDelete"]
Lifecycle --> Notificacion["notificarInvalidacionCache(origen)"]
Notificacion --> Peticion["POST /api/internal/cache-invalidate"]
Peticion --> Validacion["Validar Bearer FORMACION_CACHE_SECRET"]
Validacion --> |Aceptado| Patron["cacheInvalidatePattern('public:*')"]
Validacion --> |Rechazado| Error["401 Unauthorized"]
Patron --> RedisOperacion["Scan y delete de claves frm:public:*"]
RedisOperacion --> Respuesta["200 ok:true cleared:N"]
```

**Fuentes de diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [src/pages/api/internal/cache-invalidate.ts:10-27](file://src/pages/api/internal/cache-invalidate.ts#L10-L27)
- [src/lib/redis.ts:68-83](file://src/lib/redis.ts#L68-L83)

### Relación entre componentes

```mermaid
graph TB
Strapi["Strapi v5"] --> Utilidad["strapi/src/utils/cache-invalidate.ts"]
Utilidad --> BFF["BFF Astro 7"]
BFF --> Endpoint["src/pages/api/internal/cache-invalidate.ts"]
Endpoint --> RedisLib["src/lib/redis.ts"]
RedisLib --> Redis["Redis"]
Catalogo["Catálogo público"] --> Redis
Recursos["Recursos públicos"] --> Redis
```

**Fuentes de diagrama**
- [strapi/src/utils/cache-invalidate.ts:1-22](file://strapi/src/utils/cache-invalidate.ts#L1-L22)
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Conclusión

`POST /api/internal/cache-invalidate` es un mecanismo interno esencial para mantener consistente el catálogo público después de cambios editoriales en Strapi. Su diseño es deliberadamente simple: valida un token `Bearer`, elimina claves Redis bajo `frm:public:*` y devuelve un resultado numérico de claves limpiadas.

Su mayor riesgo no está en la complejidad, sino en su exposición. Como no valida IP, origen ni identidad, debe protegerse a nivel de infraestructura y usarse únicamente desde procesos administrativos o scripts de publicación autorizados. Cuando se integra correctamente con Strapi, ofrece una invalidación desacoplada, tolerante a fallos y adecuada para entornos de publicación continua.