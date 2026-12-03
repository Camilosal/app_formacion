# Introducción y vista general del sistema

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [astro.config.mjs](file://astro.config.mjs)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)
- [README.md (kh-00)](file://docs/kh-00/README.md)
- [PLAN-MAESTRO.md (kh-00)](file://docs/kh-00/PLAN-MAESTRO.md)
- [ROADMAP.md (kh-00)](file://docs/kh-00/ROADMAP.md)
- [CONTRATOS-API-VIGENTES.md (kh-00)](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
- [README.md (kh-ped-01)](file://docs/kh-ped-01/README.md)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [index.ts (api/public/recursos)](file://src/pages/api/public/recursos/index.ts)
- [iniciar.ts (api/checkout/iniciar)](file://src/pages/api/checkout/iniciar.ts)
- [access-grant.ts (api/integrations/reservas/access-grant)](file://src/pages/api/integrations/reservas/access-grant.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Propósito, audiencia y alcance V1](#proposito-audiencia-y-alcance-v1)
3. [Dos servicios desplegados por separado](#dos-servicios-desplegados-por-separado)
4. [Vista general del flujo entre cliente, Nginx, Astro, Strapi y sistemas externos](#vista-general-del-flujo-entre-cliente-nginx-astro-strapi-y-sistemas-externos)
5. [Puntos de entrada prácticos de V1](#puntos-de-entrada-practicos-de-v1)
6. [Límites explícitos y reglas de seguridad](#limites-explicitos-y-reglas-de-seguridad)
7. [Organización según los gates KH-01 a KH-09](#organizacion-segun-los-gates-kh-01-a-kh-09)
8. [Glosario operativo consistente](#glosario-operativo-consistente)
9. [Conclusión](#conclusion)

## Introducción

El portal `formacion.iwage.co` es el punto público de Iwagé Conocimiento para descubrir, adquirir, aprender, evidenciar, certificar, portafoliar, compartir y operar recursos de conocimiento sobre un modelo pedagógico phygital. No es una sola aplicación: es la intersección de dos servicios independientes que comparten contrato, identidad y gobernanza, pero se despliegan, escalan y evolucionan por separado.

El primer servicio es el **BFF Astro 7 en servidor renderizado**. Su código fuente vive en `src/`, su configuración de adaptador está en `astro.config.mjs` y su contenedor raíz está definido en el `Dockerfile` del repositorio. El segundo servicio es el **CMS Strapi v5**, cuyo contenido, content-types y operaciones editoriales residen en `strapi/`. Ambos quedan detrás de `nginx.conf`, que decide qué tráfico va al BFF Astro y qué tráfico va al panel o las rutas públicas de Strapi.

La documentación técnica canónica de gobierno está en `docs/kh-00/`. Ahí se define el Plan Maestro v0.2.1, el roadmap reconciliado, los contratos API vigentes, los ADRs propuestos y los gates de entrada y salida. La documentación pedagógica complementaria está en `docs/kh-ped-01/`, que describe misiones vivas, aprendizaje activo, evaluación LTEM y diseño phygital sin sustituir la arquitectura técnica aprobada ni interrumpir `KH-01`.

Este documento presenta la introducción y la vista general del sistema. Las secciones posteriores profundizan en componentes, flujos, dependencias, rendimiento, resolución de problemas y cierre técnico.

**Fuentes de sección**
- [README.md (kh-00):1-50](file://docs/kh-00/README.md#L1-L50)
- [PLAN-MAESTRO.md (kh-00):1-30](file://docs/kh-00/PLAN-MAESTRO.md#L1-L30)
- [README.md (kh-ped-01):1-20](file://docs/kh-ped-01/README.md#L1-L20)

## Propósito, audiencia y alcance V1

### Propósito

El propósito inmediato de V1 es publicar, descubrir, adquirir y consultar o descargar recursos con seguridad, usando `AccessGrant`, `release_readiness` y outbox durable. El propósito estratégico más amplio es transformar Formación Hub en infraestructura transversal de gestión, transferencia, aplicación y apropiación del conocimiento de Iwagé, sin reconstruir el portal ni duplicar identidad, pagos o reservas.

### Audiencia

Esta documentación está dirigida a:

- Productores y editores que necesitan entender dónde vive el recurso-conocimiento, la version-recurso, el activo-conocimiento y la oferta-comercial.
- Desarrolladores que implementan o mantienen puntos de entrada bajo `/api/*`.
- Operadores editoriales que usan `/operacion` y el panel Strapi.
- Integradores de `app_reservas`, ecosistema, n8n y Qdrant.
- Revisores y auditores que validan gates KH-01 a KH-09.
- Lectores no técnicos que necesitan comprender la diferencia entre catálogo público, biblioteca personal, aula, evidencias, certificados y portafolio.

### Alcance V1

V1 cubre:

- Descubrimiento mediante catálogo público y fichas adaptativas.
- Adquisición gratuita y comercial con `release_readiness` evaluado en backend.
- Gestión de edicion-cohorte, matricula, entrega-practica, certificado, programa, modulo y leccion.
- Portafolio y evidencias estudiantiles protegidas por ACL.
- Biblioteca personal consolidada por `subject_key`.
- Comunidad curada y aliados como evolución hacia V3.
- Operación editorial sobre Strapi y panel `/operacion`.

Lo que queda fuera del alcance inicial incluye crear proveedor de identidad propio, pasarela de pago, motor de reservas o microservicios paralelos, además de habilitar preventa en V1.

**Fuentes de sección**
- [PLAN-MAESTRO.md (kh-00):28-30](file://docs/kh-00/PLAN-MAESTRO.md#L28-L30)
- [PLAN-MAESTRO.md (kh-00):64-71](file://docs/kh-00/PLAN-MAESTRO.md#L64-L71)
- [PLAN-MAESTRO.md (kh-00):94](file://docs/kh-00/PLAN-MAESTRO.md#L94)
- [ROADMAP.md (kh-00):40-54](file://docs/kh-00/ROADMAP.md#L40-L54)

## Dos servicios desplegados por separado

Es fundamental no describir `app_formacion` como un monolito. El repositorio contiene dos entornos de ejecución separados:

| Aspecto | BFF Astro 7 | CMS Strapi v5 |
|---|---|---|
| Código fuente principal | `src/` | `strapi/src/` |
| Configuración de runtime | `astro.config.mjs` | `strapi/config/` |
| Contenedor raíz | `Dockerfile` | `strapi/Dockerfile` |
| Renderizado | Servidor SSR con adaptador `@astrojs/node` | Panel administrativo y APIs de contenido |
| Base de datos | Sesiones y caché en Redis; metadatos en PostgreSQL vía Strapi | PostgreSQL (`sostenibilidad_db`) |
| Contenido editorial | Orquestado desde el BFF y el panel | Fuente de verdad de content-types y registros |
| Rutas expuestas por defecto | `/api/*`, `/mi-aprendizaje`, `/aula`, `/operacion`, `/explorar`, `/p/*`, `/r/*` | `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email`, `/uploads` |
| Seguridad perimetral | Bloqueo de `/private-files`, `/app/private-files`, `/uploads/privado` y rutas sensibles de Strapi | Acceso protegido por token granular y proxy de Nginx |

El `Dockerfile` raíz construye el proyecto Astro, instala dependencias, ejecuta `npm run build`, elimina dependencias de desarrollo, copia `dist`, `node_modules`, `package.json` y `public`, configura nginx interno, crea el usuario `astro`, prepara `/app/private-files/recursos` y `/app/private-files/evidencias`, expone el puerto 80 y arranca primero el proceso Astro en `127.0.0.1:4328` antes de ejecutar nginx.

`astro.config.mjs` declara sitio, salida `server`, adaptador `@astrojs/node` en modo standalone, integración React, Tailwind CSS y desactivación de `checkOrigin` para permitir el patrón de proxy inverso.

`package.json` declara `type: module`, scripts `dev`, `build`, `preview`, `start` y `test`, dependencias incluyendo Astro 7, `@astrojs/node`, React, ioredis, bcryptjs, nodemailer, pdf-lib y qrcode, y el requisito normativo `engines.node >= 26.0.0`.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)
- [package.json:1-40](file://package.json#L1-L40)

## Vista general del flujo entre cliente, Nginx, Astro, Strapi y sistemas externos

El flujo comienza en el navegador o en otra aplicación del ecosistema y termina en el servicio correspondiente según la ruta. Nginx actúa como perímetro endurecido, no como orquestador de negocio.

```mermaid
flowchart TD
Cliente["Cliente o app del ecosistema"] --> Cloudflare["Cloudflare Tunnel"]
Cloudflare --> Nginx["Nginx :80"]
Nginx --> Astro["Astro SSR :4328"]
Nginx --> StrapiAdmin["Strapi Admin :1337"]
Nginx --> StrapiPublic["Strapi uploads públicos"]
Astro --> StrapiAPI["Strapi API con token granular"]
Astro --> PrivateStorage["/app/private-files"]
StrapiAPI --> Postgres["PostgreSQL sostenibilidad_db"]
Astro --> Redis["Redis sesiones y caché"]
Astro --> Reservas["app_reservas"]
Astro --> N8N["n8n_app"]
Astro --> Qdrant["Qdrant RAG"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [Dockerfile:38-56](file://Dockerfile#L38-L56)
- [PLAN-MAESTRO.md (kh-00):132-147](file://docs/kh-00/PLAN-MAESTRO.md#L132-L147)

Nginx enruta `/api/health` directamente al backend Astro sin caché ni límite compartido, bloquea rutas administrativas sensibles de Strapi, bloquea `/uploads/privado`, `/private-files` y `/app/private-files`, expone `/admin` y rutas internas requeridas por Strapi v5, sirve `/uploads` como contenido público con caché largo y envía el resto al adaptador Astro.

El BFF Astro resuelve sesión, valida identidad, consulta Strapi, aplica políticas de acceso, firma solicitudes HMAC cuando corresponde, descarga activos privados con ACL y delega comercio a `app_reservas`.

Strapi gestiona content-types como `recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`, `relacion-recurso`, `programa`, `modulo`, `leccion`, `edicion-cohorte`, `matricula`, `entrega-practica`, `certificado` y otros. Los archivos privados viven en `strapi/private-files/` y solo se exponen mediante endpoints del BFF con autorización explícita.

**Fuentes de sección**
- [nginx.conf:33-136](file://nginx.conf#L33-L136)
- [PLAN-MAESTRO.md (kh-00):132-147](file://docs/kh-00/PLAN-MAESTRO.md#L132-L147)

## Puntos de entrada prácticos de V1

Los siguientes puntos de entrada son representativos de V1. Cada uno cumple un rol distinto dentro del mismo portal.

| Punto de entrada | Rol | Comportamiento clave |
|---|---|---|
| `GET /api/public/recursos` | Catálogo público | Proyecta las seis colecciones aditivas más las existentes, filtra por facetas y calcula disponibilidad visible mediante `release_readiness`. |
| `POST /api/checkout/iniciar` | Inicio de compra | Valida nombre, correo, teléfono, recurso o programa, oferta, edición, disponibilidad presencial, `release_readiness` y reserva/pago en `app_reservas`. |
| `POST /api/integrations/reservas/access-grant` | Sincronización de concesiones | Recibe eventos firmados por HMAC, resuelve identidad, aplica idempotencia dual, cardinalidad `N:1` opcional y snapshot inmutable. |
| `GET /api/assets/[assetKey]/download` | Descarga segura | Verifica visibilidad, sesión y `AccessGrant`; responde stream desde almacenamiento privado con cabeceras restrictivas. |
| `GET /api/evidencias/[entregaId]/archivo` | Entrega estudiantil | Autoriza al titular por `documentId` o `subject_key`, o a operador con rol, marca, programa y responsabilidad de revisión. |
| `/operacion` | Panel operativo | Permite operación editorial, gestión de recursos, entregas, licencias, comunidad, asistencia y herramientas internas. |

El endpoint `/api/public/recursos` aplica filtros por búsqueda, marca, categoría, tipo, modalidad, acceso, disponibilidad, momento, contexto, objetivo y ayuda, y devuelve estructura con `ok`, `total`, `totalCatalogo`, `items` y `facets`.

El endpoint `/api/checkout/iniciar` resuelve bundle, oferta, versión inicial, scope de versión, licencia, precio y moneda exclusivamente en backend. Rechaza preventa en V1, rechaza recursos no elegibles con `resource_not_ready`, redirige gratuitos a `/api/recursos/adquirir-gratis`, valida mapeo comercial con `app_reservas` y envía `formacion_snapshot` con datos inmutables de la adquisición.

El webhook `/api/integrations/reservas/access-grant` delega toda la lógica transaccional a `handleReservasGrantWebhook`, donde se aplican identidad estable, deduplicación, `AccessGrant` y revocación parcial sin afectar matrícula ni progreso ya registrado.

Las descargas y evidencias no exponen rutas físicas directas. La autorización ocurre en el BFF antes de leer `/app/private-files`.

**Fuentes de sección**
- [index.ts (api/public/recursos):1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [iniciar.ts (api/checkout/iniciar):19-253](file://src/pages/api/checkout/iniciar#L19-L253)
- [access-grant.ts (api/integrations/reservas/access-grant):1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [CONTRATOS-API-VIGENTES.md (kh-00):19-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L19-L98)

## Límites explícitos y reglas de seguridad

### Identidad y autenticación

Existen dos planos de autenticación que no deben mezclarse:

1. **Sesión de operador:** basada en `bcrypt` y Redis, con cookie `formacion_op_session`, roles `superadmin`, `revisor` y `operador`, y roles editoriales derivados de `kh-governance-core`.
2. **Acceso de estudiante:** gestionado desde `src/pages/auth`, con login, magic link y SSO.

La identidad estable usa `subject_key`, vinculado a `reservas_user_id`, `reservas_cliente_id` e `iwagranja_user_id`. El correo no es la única llave de identidad. Ante conflicto entre IDs externos y correo, no se fusiona automáticamente; el evento queda en `eventos_inbox` con estado `revision`.

### Firma de integraciones

La integración entre servicios se firma con HMAC sobre un mensaje canónico construido con timestamp, método, pathAndQuery y hash SHA-256 del cuerpo. La verificación incluye control de skew temporal de hasta 300 segundos por defecto y comparación segura mediante `timingSafeEqual`.

Las variables de entorno implicadas incluyen `FORMACION_RESERVAS_HMAC_SECRET`, `RESERVAS_API_URL` y `APP_URL`. Nunca se deben reproducir valores secretos en esta documentación.

### Almacenamiento privado

Los archivos privados de evidencias y recursos viven en `strapi/private-files/` y en `/app/private-files/` del contenedor Astro. No existen URLs públicas directas a ese contenido. Solo los endpoints del BFF con ACL autorizada pueden servirlos.

### Políticas de acceso

`downloads-acl.mjs` expresa la regla mínima de acceso a recursos según matrícula activa o completada. `evidencias-acl.mjs` resuelve `subject_key`, compara `documentId` y `subject_key`, y aplica políticas estrictas para estudiantes y operadores.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L7)
- [CONTRATOS-API-VIGENTES.md (kh-00):7-14](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L7-L14)

## Organización según los gates KH-01 a KH-09

El roadmap reconciliado organiza el avance en épocas y puertas formales. Esta documentación sigue esa jerarquía.

| Gate | Objetivo principal | Estado conceptual |
|---|---|---|
| Entrada KH-01 | Staging integral, Node 26 Active LTS, mount de `/app/private-files`, protección de activos y evidencias, perímetro Nginx y token granular | Condición previa obligatoria |
| Salida KH-01 | Mínimo de regresión verde, pruebas nuevas verdes y rollback validado en staging | Requisito de salida |
| Entrada KH-02 | Seis colecciones aditivas, invariantes, saneamiento y backfill auditado | Depende de KH-01 |
| Entrada KH-03 | Outbox durable `pago_eventos`, AccessGrant `N:1`, idempotencia dual, `release_readiness` y publicación mínima | Depende de KH-02 |
| Entrada KH-04 | Catálogo público, ficha adaptativa, biblioteca unificada y piloto vertical ampliado | Depende de KH-03 |
| Gate V1 | Liberación de infraestructura y gestión | Converge KH-01 a KH-04 |
| Gate V2 | Requiere KH-05, KH-06 y KH-07 | Evolución editorial y operativa |
| Gate V3 | Laboratorio, proyectos, evidencias privadas, comunidad curada e IA segura | Evolución de apropiación |

Los verificadores `scripts/verify-khNN-staging.mjs` son herramientas de gate de salida contra staging, no tests unitarios. Las pruebas unitarias reales se ejecutan con `npm test`, que equivale a `node --test tests/*.test.mjs`.

**Fuentes de sección**
- [ROADMAP.md (kh-00):9-34](file://docs/kh-00/ROADMAP.md#L9-L34)
- [ROADMAP.md (kh-00):40-69](file://docs/kh-00/ROADMAP.md#L40-L69)
- [PLAN-MAESTRO.md (kh-00):222-238](file://docs/kh-00/PLAN-MAESTRO.md#L222-L238)

## Glosario operativo consistente

Para mantener claridad técnica y editorial, este documento usa terminología alineada con el códigobase y los contratos vigentes.

| Término | Significado operativo |
|---|---|
| `recurso-conocimiento` | Entidad central que publica un recurso descargable o educativo. |
| `version-recurso` | Versión semántica vinculada a un recurso-conocimiento. |
| `activo-conocimiento` | Archivo binario asociado a una versión, con integridad y visibilidad. |
| `oferta-comercial` | Oferta vinculada a un recurso, con precio, moneda, licencia y vigencia. |
| `edicion-cohorte` | Cohorte o edición de un programa con estado y ventana temporal. |
| `concesion-acceso` | Derecho individual `N:1` opcional que autoriza acceso a un recurso. |
| `matricula` | Inscripción contextual por `(subject_key, programa)` o `(subject_key, programa, edicion)`. |
| `entrega-practica` | Trabajo estudiantil protegido por ACL y consentimiento. |
| `certificado` | Evidencia de cumplimiento vinculada a matrícula y rúbrica. |
| `programa` | Agrupación pedagógica de módulos y lecciones. |
| `modulo` | Unidad estructural dentro de un programa. |
| `leccion` | Unidad ejecutable con bloques, recursos y actividades. |
| `mi-biblioteca` | Vista consolidada de concesiones, versiones accesibles, progreso y certificados. |
| `operacion` | Panel y endpoints internos para gestión editorial y operativa. |
| `integrations` | Endpoints de integración firmada con otros servicios. |
| `outbox durable` | Patrón de persistencia de eventos de pago y concesión con reintento observable. |

**Fuentes de sección**
- [PLAN-MAESTRO.md (kh-00):157-191](file://docs/kh-00/PLAN-MAESTRO.md#L157-L191)
- [CONTRATOS-API-VIGENTES.md (kh-00):19-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L19-L98)

## Conclusión

`formacion.iwage.co` es un portal de formación basado en dos servicios claramente separados: el BFF Astro 7 en SSR y el CMS Strapi v5 sobre PostgreSQL. Nginx protege el perímetro, Astro orquesta descubrimiento, adquisición, aprendizaje, evidencias, certificados, portafolio, comunidad y operación editorial, y Strapi mantiene la fuente de verdad editorial.

V1 cierra bloqueadores críticos de seguridad, aislamiento de staging, almacenamiento privado, outbox durable, concesiones y publicación mínima. V2 añade studio modular, agenda y gobernanza editorial. V3 avanza hacia proyectos personales, evidencias privadas, comunidad curada e inteligencia contextual autorizada.

Esta introducción establece el mapa. Las siguientes secciones analizan componentes concretos, flujos de llamada, dependencias, rendimiento, errores y procedimientos operativos, siempre citando archivos reales y evitando inventar comportamientos no presentes en el repositorio.

[No se añaden fuentes aquí porque esta sección resume sin analizar nuevos archivos específicos]