# Verificadores de gate KH-01 a KH-09 contra staging

<cite>
**Archivos referenciados en este documento**
- [scripts/verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs)
- [scripts/verify-kh02-staging.mjs](file://scripts/verify-kh02-staging.mjs)
- [scripts/verify-kh03-staging.mjs](file://scripts/verify-kh03-staging.mjs)
- [scripts/verify-kh04-staging.mjs](file://scripts/verify-kh04-staging.mjs)
- [scripts/verify-kh05-staging.mjs](file://scripts/verify-kh05-staging.mjs)
- [scripts/verify-kh06-staging.mjs](file://scripts/verify-kh06-staging.mjs)
- [scripts/verify-kh07-staging.mjs](file://scripts/verify-kh07-staging.mjs)
- [scripts/verify-kh08-staging.mjs](file://scripts/verify-kh08-staging.mjs)
- [scripts/verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [docs/kh-00/GATE-ENTRADA-KH01.md](file://docs/kh-00/GATE-ENTRADA-KH01.md)
- [docs/kh-00/GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-02-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-03-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-04-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-05-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-06-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-07-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-08-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
- [docs/kh-00/ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [docs/kh-00/PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Propósito y alcance de los verificadores KH-01 a KH-09](#proposito-y-alcance-de-los-verificadores-kh-01-a-kh-09)
3. [Estructura del proyecto y ubicación de los scripts](#estructura-del-proyecto-y-ubicacion-de-los-scripts)
4. [Arquitectura general del gate contra staging](#arquitectura-general-del-gate-contra-staging)
5. [Verificador KH-01: almacenamiento privado, evidencias y perímetro Nginx](#verificador-kh-01-almacenamiento-privado-evidencias-y-perimetro-nginx)
6. [Verificador KH-02: catálogos, concesiones, recursos y retrocompatibilidad](#verificador-kh-02-catalogos-concesiones-recursos-y-retrocompatibilidad)
7. [Verificador KH-03: ediciones, versionado, checkout y outbox](#verificador-kh-03-ediciones-versionado-checkout-y-outbox)
8. [Verificador KH-04: catálogo público, biblioteca, compras Wompi y capturas UI](#verificador-kh-04-catalogo-publico-biblioteca-compras-wompi-y-capturas-ui)
9. [Verificador KH-05: studio modular, rúbrica 4N y certificado D-06](#verificador-kh-05-studio-modular-rubrica-4n-y-certificado-d-06)
10. [Verificador KH-06: eventos sin curso, edición independiente, cupo y QR](#verificador-kh-06-eventos-sin-curso-edicion-independiente-cupo-y-qr)
11. [Verificador KH-07: gobernanza, compuerta pedagógica y bitácora](#verificador-kh-07-gobernanza-compuerta-pedagogica-y-bitacora)
12. [Verificador KH-08: proyectos, portafolio, peer review y webhooks HMAC](#verificador-kh-08-proyectos-portafolio-peer-review-y-webhooks-hmac)
13. [Verificador KH-09: aliados, licencias institucionales, comunidad curada y Open Badges 3.0](#verificador-kh-09-aliados-licencias-institucionales-comunidad-curada-y-open-badges-30)
14. [Relación con la documentación de gobierno](#relacion-con-la-documentacion-de-gobierno)
15. [Instrucciones para ejecutar un verificador contra staging](#instrucciones-para-ejecutar-un-verificador-contra-staging)
16. [Interpretación de éxito, fallo y captura de logs](#interpretacion-de-exito-fallo-y-captura-de-logs)
17. [Diferencias frente a npm test](#diferencias-frente-a-npm-test)
18. [Errores típicos y resolución](#errores-tipicos-y-resolucion)
19. [Responsabilidad sobre la promoción a producción](#responsabilidad-sobre-la-promocion-a-produccion)
20. [Conclusión](#conclusion)

## Introducción

Los archivos `scripts/verify-khNN-staging.mjs` son herramientas de evidencia de salida por incremento KH-01 a KH-09. Cada script ejecuta una prueba end-to-end contra el entorno aislado de staging, no es un test unitario local ni un reemplazo de `npm test`. Su objetivo es demostrar que el despliegue de staging cumple los requisitos contractuales descritos en `docs/kh-00`, incluyendo catálogos, concesiones, recursos, ediciones, auditoría, proyectos, aliados y Open Badges.

El sistema tiene dos entornos separados: un BFF Astro 7 en servidor con adaptador `@astrojs/node` y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Los verificadores interactúan con ambos servicios mediante HTTP, con credenciales de staging, y en varios casos invocan Docker para inspeccionar contenedores o bases de datos.

## Propósito y alcance de los verificadores KH-01 a KH-09

Cada verificador cubre un conjunto específico de requisitos del incremento correspondiente:

| Incremento | Enfoque principal | Entornos y dependencias externas |
|---|---|---|
| KH-01 | Almacenamiento privado, ACL de descarga, evidencias estudiantiles, perímetro Nginx y meta `noindex` | BFF, Strapi, SMTP sink, Docker |
| KH-02 | Catálogo aditivo, versiones, activos privados, ofertas, relaciones DAG, concesiones y rutas públicas legacy | Strapi, PostgreSQL vía `psql` |
| KH-03 | Ediciones reales CAFE/NAT/MELI, release readiness, adquisición gratuita, checkout sandbox, outbox y downgrade mayor | BFF, Strapi, sink n8n, HMAC |
| KH-04 | Catálogo público, favoritos, colecciones, compra Wompi Sandbox, `/mis-cursos`, `/go/<slug>` y capturas Playwright | BFF, Reservas staging, Wompi Sandbox, Chromium |
| KH-05 | Studio modular, compositor DAG, conciliación D-06, entrega EMT, rúbrica 4N, certificado y PDF | BFF, Strapi, Chromium |
| KH-06 | Evento sin LearningProgram, EventEdition, sincronización con Reservas, cupo compartido, QR y `.ics` | BFF, Strapi, sink reservas, Chromium |
| KH-07 | RBAC por marca, flujo editorial, compuerta pedagógica 8 criterios, madurez independiente y archivo | BFF, Strapi, Chromium |
| KH-08 | Proyectos personales, hitos, LTEM, portafolio abierto con consentimiento, peer review y webhooks HMAC | BFF, Strapi, Chromium |
| KH-09 | Aliados, productor, confianza progresiva, licencias institucionales, comunidad curada, RAG pre-filtrado y OB3 | BFF, Strapi, Qdrant, Chromium |

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Estructura del proyecto y ubicación de los scripts

Los verificadores viven en `scripts/` y dependen de módulos de dominio dentro de `src/lib/`:

```mermaid
graph TB
subgraph "Scripts de gate"
V01["verify-kh01-staging.mjs"]
V02["verify-kh02-staging.mjs"]
V03["verify-kh03-staging.mjs"]
V04["verify-kh04-staging.mjs"]
V05["verify-kh05-staging.mjs"]
V06["verify-kh06-staging.mjs"]
V07["verify-kh07-staging.mjs"]
V08["verify-kh08-staging.mjs"]
V09["verify-kh09-staging.mjs"]
end
subgraph "Módulos de dominio"
HMAC["src/lib/hmac.mjs"]
DOMAIN["src/lib/kh-domain-core.mjs"]
GOV["src/lib/kh-governance-core.mjs"]
end
subgraph "Entorno remoto"
APP["BFF Astro staging"]
STRAPI["Strapi staging"]
DB["PostgreSQL staging"]
SINK["Sink n8n / reservas"]
WOMPI["Wompi Sandbox"]
QDRANT["Qdrant live"]
end
V01 --> HMAC
V03 --> HMAC
V04 --> HMAC
V05 --> HMAC
V06 --> HMAC
V07 --> HMAC
V08 --> HMAC
V09 --> HMAC
V02 --> DOMAIN
V09 --> GOV
V01 --> APP
V01 --> STRAPI
V01 --> SINK
V02 --> STRAPI
V02 --> DB
V03 --> APP
V03 --> STRAPI
V03 --> SINK
V04 --> APP
V04 --> WOMPI
V05 --> APP
V05 --> STRAPI
V06 --> APP
V06 --> STRAPI
V06 --> SINK
V07 --> APP
V07 --> STRAPI
V08 --> APP
V08 --> STRAPI
V09 --> APP
V09 --> STRAPI
V09 --> QDRANT
```

**Fuentes de diagrama**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Arquitectura general del gate contra staging

Todos los verificadores siguen un patrón común:

1. Leer variables desde `STAGING_ENV_FILE`, con valor predeterminado `/tmp/formacion-staging.env`.
2. Construir URLs base desde `STAGING_APP_URL`, `STAGING_STRAPI_URL`, `STAGING_SINK_URL` u otras variables específicas.
3. Validar credenciales obligatorias como `STAGING_STRAPI_TOKEN` y secretos HMAC o SSO.
4. Autenticar operadores mediante `/api/operacion/login`.
5. Autenticar estudiantes mediante `/auth/sso` usando `signSsoPayload` de `src/lib/hmac.mjs`.
6. Ejecutar aserciones con `node:assert/strict`.
7. Registrar resultados con mensajes `PASS`.
8. Imprimir resumen al final y salir con código `1` si falla.

```mermaid
flowchart TD
Inicio["Inicio del verificador"] --> CargarEnv["Cargar STAGING_ENV_FILE"]
CargarEnv --> ValidarCredenciales["Validar STAGING_STRAPI_TOKEN y secretos"]
ValidarCredenciales --> LoginOperador["Login operador /api/operacion/login"]
LoginOperador --> CrearFixture["Crear entidades sintéticas en Strapi o BFF"]
CrearFixture --> EjecutarPruebas["Ejecutar aserciones HTTP, SQL o Docker"]
EjecutarPruebas --> CapturarEvidencia["Capturar logs, cookies, SHA-256, JSON y capturas"]
CapturarEvidencia --> Resultado{"Todas las aserciones pasan?"}
Resultado --> |Sí| Exito["Imprimir resumen PASS y exit(0)"]
Resultado --> |No| Fallo["Imprimir error y exit(1)"]
```

**Fuentes de diagrama**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Verificador KH-01: almacenamiento privado, evidencias y perímetro Nginx

KH-01 valida que los recursos y evidencias privadas no se exponen públicamente, que la descarga requiere matrícula o acceso explícito, y que el perímetro Nginx oculta `/admin` y `/operacion` fuera de sesión.

El script:

- Verifica `/api/health` con `strapi=true`, `redis=true` y encabezado `x-robots-tag` con `noindex`.
- Limpia el sink SMTP y envía un `magic-request` para confirmar que el correo queda capturado localmente.
- Crea marcas, programa, módulo, lección y matrículas sintéticas vía Strapi.
- Sube un recurso privado y verifica que `/public/uploads` no recibe archivos.
- Prueba ACL anónimo `401`, estudiante sin matrícula `403`, titular `200` y traversal `403`.
- Valida que rutas directas devuelven `403` o `404`.
- Verifica revisión cruzada por marca: revisor de otra marca recibe `403`.
- Confirma que `/users-permissions/roles` y `/content-type-builder/content-types` devuelven `403`, mientras `/admin` sigue operativo.

```mermaid
sequenceDiagram
participant Script as "verify-kh01-staging.mjs"
participant App as "BFF staging"
participant Strapi as "Strapi staging"
participant Sink as "SMTP sink"
participant Docker as "Contenedor Strapi"
Script->>App : GET /api/health
App-->>Script : 200 OK con strapi y redis
Script->>Sink : DELETE /smtp/messages
Script->>App : POST /api/auth/magic-request
App-->>Script : 200
Script->>Sink : GET /smtp/messages
Sink-->>Script : count >= 1
Script->>Strapi : POST programas, modulos, lecciones, matriculas
Strapi-->>Script : documentId
Script->>App : POST subir-recurso con cookie operador
App-->>Script : ruta_privada y sha256
Script->>Docker : ls public/uploads
Docker-->>Script : conteo igual antes y después
Script->>App : GET /api/descargas/[leccion]/0
App-->>Script : 401 anonimo, 403 otro, 200 titular
Script->>App : POST /api/operacion/entregas
App-->>Script : privacidad privada_titular
Script->>App : POST /api/operacion/entregas/revisar
App-->>Script : 403 marca incorrecta, 200 marca correcta
```

**Fuentes de diagrama**
- [scripts/verify-kh01-staging.mjs:91-484](file://scripts/verify-kh01-staging.mjs#L91-L484)

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)

## Verificador KH-02: catálogos, concesiones, recursos y retrocompatibilidad

KH-02 verifica el modelo aditivo de catálogos, versiones vigentes, activos privados, ofertas comerciales, relaciones DAG y deduplicación de concesiones.

El script:

- Ejecuta consultas SQL contra PostgreSQL para contar tablas, índices únicos parciales y constraint `chk_relaciones_recurso_no_self`.
- Verifica que existen exactamente seis tablas aditivas y cinco índices estratégicos.
- Confirma que el backfill conserva 43 programas publicados, 43 recursos y 43 ofertas, ninguna activa ni preventa automáticamente.
- Rechaza atributos VAK inválidos.
- Crea dos recursos, versiones 1.0.0 vigente y 1.1.0 borrador, activo privado válido y rechazo de traversal.
- Bloquea oferta preventa en versión inicial y crea oferta válida asociada a edición.
- Valida autorreferencia, relación A→B, duplicada y ciclo DAG.
- Crea estudiante, matrícula y tres concesiones: con matrícula, sin matrícula y deduplicada por `origin_dedup_key`.
- Limpia entidades sintéticas.
- Verifica rutas públicas legacy como `/explorar`, `/p/[slug]`, `/mi-aprendizaje`, `/verificar/CODIGO-INEXISTENTE` y `/api/public/programas`.

```mermaid
flowchart TD
Inicio["verify-kh02-staging.mjs"] --> SQL["Consultar information_schema y pg_indexes"]
SQL --> Backfill["Verificar 43 programas, 43 recursos y 43 ofertas pausadas"]
Backfill --> Modelo["Crear recursos, versiones y activos privados"]
Modelo --> Oferta["Rechazar preventa y crear oferta válida"]
Oferta --> Relaciones["Validar relaciones DAG y rechazar ciclos"]
Relaciones --> Concesiones["Crear concesiones con y sin matrícula"]
Concesiones --> Dedup["Verificar origin_dedup_key único"]
Dedup --> Limpieza["Eliminar entidades sintéticas"]
Limpieza --> Legacy["Verificar rutas públicas legacy"]
Legacy --> Fin["Resumen PASS"]
```

**Fuentes de diagrama**
- [scripts/verify-kh02-staging.mjs:64-467](file://scripts/verify-kh02-staging.mjs#L64-L467)

**Fuentes de sección**
- [scripts/verify-kh02-staging.mjs:1-474](file://scripts/verify-kh02-staging.mjs#L1-L474)

## Verificador KH-03: ediciones, versionado, checkout y outbox

KH-03 valida ediciones reales CAFE-2026-12 y NAT-2026-12, migración de 43 ofertas pausadas, release readiness, adquisición gratuita, checkout sandbox, versionado minor/major, reembolso D-04 y out-of-order AJ-13.

El script:

- Verifica códigos de edición y slugs reales de Reservas.
- Confirma 43 ofertas migradas con `condiciones_comerciales_json.batch_id` y disponibilidad `pausada`.
- Intenta checkout sobre oferta pausada y espera `409 resource_not_ready`.
- Autentica operadores y bloquea creación cruzada por marca.
- Crea Recurso A gratuito con programa, versión y activo privado.
- Bloquea oferta sin activos privados y preventa en versión inicial.
- Sube PDF, valida SHA-256 y limpia bloqueador `sin_activos_privados_reales`.
- Adquisición anónima sin emitir cookie de sesión; Magic Link capturado en SMTP sink.
- Descarga segura por `assetKey` con `cache-control private` y `nosniff`.
- Crea Recurso B pago sandbox, checkout servidor ignora precio cliente.
- Pago divergente genera `reviewRequired payment_amount_or_currency_mismatch`.
- Pago válido activa AccessGrant sin matrícula.
- Versionado 1.0.0 → 1.1.0 → 2.0.0 publicado y 2.1.0 borrador.
- Reembolso D-04 revoca acceso; evento tardío se ignora por AJ-13; nueva compra reactiva.
- Conflicto de identidad sin fusión silenciosa.
- Suscripción IwaGranja restringida a recurso incluido; expiración no revoca compra independiente.
- Matrícula legacy nunca elude AccessGrant revocado.
- Biblioteca consolida múltiples concesiones por recurso.

**Fuentes de sección**
- [scripts/verify-kh03-staging.mjs:1-676](file://scripts/verify-kh03-staging.mjs#L1-L676)

## Verificador KH-04: catálogo público, biblioteca, compras Wompi y capturas UI

KH-04 cubre catálogo público, guardrails, favoritos, colecciones privadas, compra real con Wompi Sandbox, `/mis-cursos`, `/go/<slug>`, accesibilidad móvil y reembolso D-04 preservando derechos independientes.

El script:

- Crea guía paga, protocolo gratuito y recurso en preparación.
- Publica versiones 1.0.0 y 1.1.0 para la guía paga.
- Verifica `/api/public/recursos`, filtros por momento/contexto/disponibilidad y detalle de recurso no elegible.
- Bloquea checkout y adquisición gratuita con `409` para piloto protegido y recurso en preparación.
- Verifica redirección `/mis-cursos` a `/mi-aprendizaje` y `/go/<slug>` a `/p/[slug]?origen=qr`.
- Anónimo recibe `401` en `/api/mi-biblioteca/colecciones` y descarga.
- Favoritos y colecciones no conceden descarga: `403`.
- Aislamiento entre usuarios: modificación cruzada devuelve `403`.
- Compra Wompi Sandbox con tokenización, firma de integridad y polling hasta estado final.
- Webhook de Reservas procesa actualización de transacción.
- Registro portal en Reservas staging.
- Descarga v1.0.0 y v1.1.0 con verificación SHA-256 exacta.
- Biblioteca muestra `accesoVigente` y versiones accesibles.
- Playwright Chromium captura home, explorar, ficha descargable, ficha en preparación, móvil 390x844, `/mi-aprendizaje` y `/mi-cuenta/aprendizaje`.
- Reembolso D-04 revoca guía paga (`403`) pero preserva protocolo gratuito (`200`).

```mermaid
sequenceDiagram
participant Script as "verify-kh04-staging.mjs"
participant App as "BFF staging"
participant Reservas as "Reservas staging"
participant Wompi as "Wompi Sandbox"
participant Browser as "Chromium Playwright"
Script->>App : POST /api/operacion/recursos
App-->>Script : recurso creado
Script->>App : POST /api/operacion/recursos/ofertas
App-->>Script : oferta disponible
Script->>App : POST /api/checkout/iniciar
App-->>Script : codigo orden
Script->>Wompi : POST /transactions
Wompi-->>Script : transaction.id APPROVED
Script->>Reservas : POST /api/pagos/webhook
Reservas-->>Script : 200
Script->>App : GET /api/assets/[key]/download
App-->>Script : 200 con SHA-256
Script->>Browser : navegar vistas desktop y mobile
Browser-->>Script : capturas y sin errores JS/HTTP>=500
Script->>Reservas : POST /api/admin/pagos/[id]/reembolsar
Reservas-->>Script : 200
Script->>App : verificar 403 guia reembolsada y 200 protocolo gratuito
```

**Fuentes de diagrama**
- [scripts/verify-kh04-staging.mjs:215-710](file://scripts/verify-kh04-staging.mjs#L215-L710)

**Fuentes de sección**
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)

## Verificador KH-05: studio modular, rúbrica 4N y certificado D-06

KH-05 valida Studio modular, gestor de recursos con grafo DAG, conciliación horaria D-06, entrega con reflexión y EMT, rúbrica 4N, emisión de certificado y verificador público.

El script:

- Abre Studio de Escuela Operación IwaGranja y verifica indicador D-06 Conciliado y 240 min.
- Lista cápsulas `part_of` de IwaGranja.
- Rechaza autorreferencia y ciclo inverso `part_of` con `409 cycle_detected`.
- Crea y elimina relación temporal `complements`.
- Preserva ruta pública `/p/iwg-ruta-manejo-bienestar`.
- Verifica programas certificables con `horas_certificadas` igual a suma de lecciones más práctica.
- Matricula estudiante, autentica sesión y navega aula.
- Entrega sin reflexión individual falla con `400`.
- Entrega completa con EMT, reflexión y archivo pasa `200`.
- Archivo privado protegido: anónimo `401`, titular `200`.
- Revisión sin rúbrica devuelve `422 rubric_required`.
- Revisión con ejecución baja devuelve `422 rubric_threshold_not_met`.
- Revisión aprobada con `B_ejecucion = 4` pasa.
- Completa progreso de 8 lecciones.
- Emite certificado con código `HUB-CERT-*`.
- Verificador público muestra minutos digitales, práctica verificada, nivel LTEM Tier 6 y competencias.
- PDF certificado devuelve `application/pdf` con cabecera `%PDF-`.
- Playwright captura Studio, estudiantes, recursos DAG, entregas, verificador y móvil sin overflow.

**Fuentes de sección**
- [scripts/verify-kh05-staging.mjs:1-438](file://scripts/verify-kh05-staging.mjs#L1-L438)

## Verificador KH-06: eventos sin curso, edición independiente, cupo y QR

KH-06 valida un recurso tipo evento sin LearningProgram, creación directa de EventEdition, sincronización con Reservas, cupo compartido, QR, `.ics` protegido y check-in idempotente.

El script:

- Crea recurso `evento` sin módulo ni curso.
- Crea versión 1.0.0.
- Intenta oferta disponible antes de edición y espera `409 sin_ediciones_abiertas`.
- Crea EventEdition con cupo máximo 2, franjas horarias y agenda sesiones.
- Crea oferta disponible tras edición.
- Sincroniza edición hacia Reservas y verifica `syncResult.ok`.
- Consulta sink reservas y confirma `slot_horario` y metadata con código de edición.
- Consulta disponibilidad y extrae slot.
- Registra primer asistente: obtiene `grantCodigo CON-*` y `qrToken QR-*`, sin matrícula.
- `.ics` anónimo `401`, otro usuario `403`, titular `200` con `text/calendar`.
- Segundo registro `200`; tercero bloqueado `409`.
- Roster operativo muestra inscritos y asistidos.
- Check-in QR directo sobre concesión-acceso con `alreadyChecked = false`.
- Reintentar mismo QR devuelve `alreadyChecked = true`.
- Playwright captura ficha evento, studio edición, agenda personal con QR, roster asistencia y móvil sin overflow.

**Fuentes de sección**
- [scripts/verify-kh06-staging.mjs:1-394](file://scripts/verify-kh06-staging.mjs#L1-L394)

## Verificador KH-07: gobernanza, compuerta pedagógica y bitácora

KH-07 valida RBAC por marca y rol editorial, flujo editorial completo, compuerta pedagógica de ocho criterios, madurez técnica independiente, archivo editorial y bitácora persistente.

El script:

- Crea borrador con `autor_granja` y bloquea publicación directa con `409`.
- Marca cruzada `rev_espacios` recibe `403`.
- Auditor lee gobernanza `200` pero escritura `403`.
- Borrador oculto en catálogo público y `/p/[slug]` redirige `302`.
- Autor sube versión y PDF obligatorio.
- Oferta inicial creada como `pausada`.
- Atajo ilegal borrador → publicado devuelve `409`.
- Autor envía a `revision_tecnica`.
- Revisor técnico devuelve con observaciones vacías `400`; con observaciones `200`.
- Autor completa ficha 22 campos y reenvía.
- Revisor técnico aprueba → `revision_editorial`.
- Revisor técnico no puede publicar: `403`.
- Compuerta pedagógica incompleta: `409 pedagogical_gate_failed`.
- Compuerta con texto VAK prohibido: `409`.
- Publicación legítima con 8/8 criterios limpios: `200`.
- Oferta habilitada tras publicación.
- Recurso visible en catálogo público.
- Autor no cambia madurez: `403`.
- Badge Experimental visible pese a publicado.
- Revisor técnico certifica `validado` sin cambiar estado editorial.
- Estudiante adquiere recurso gratis.
- Archivo editorial oculta recurso del descubrimiento público pero descarga permanece `200`.
- Bitácora incluye acciones: creación, transición, devolución, aprobación técnica, publicación, cambio de madurez y archivo.
- Playwright captura tablero gobernanza, compuerta pedagógica, ficha pública experimental y auditor solo lectura.

**Fuentes de sección**
- [scripts/verify-kh07-staging.mjs:1-588](file://scripts/verify-kh07-staging.mjs#L1-L588)

## Verificador KH-08: proyectos, portafolio, peer review y webhooks HMAC

KH-08 valida proyectos personales, hitos, seguimiento configurable, aislamiento, portafolio con consentimiento explícito, peer review, guías contextuales, estación QR y webhooks HMAC idempotentes.

El script:

- Anónimo bloqueado en `/api/mi-aprendizaje/proyectos` y `/api/mi-aprendizaje/eventos` con `401`.
- Crea proyecto con `seguimientoPreset ciclo_biologico_15_45_90`.
- Agrega hito y lo completa.
- Registra chequeo día 15 autónomo.
- Usuario B no muta proyecto de A: `403`.
- Dashboard LTEM muestra participación y transferencia.
- Recomendaciones limitadas a máximo 3.
- Entrega privada con EMT y reflexión.
- Rúbrica 4N aprobada por operador.
- Archivo público bloqueado `403` y ausente de `/portafolio`.
- Autoevaluación `403 self_review_forbidden`.
- Externo evalúa `403 peer_not_enrolled`.
- Compañero cohorte evalúa `200`.
- Consentimiento `publicable_autorizada` hace visible archivo y portafolio.
- Correo no expuesto en portafolio.
- Revocación inmediata oculta archivo y entrada de portafolio.
- Modo `compartible_anonimizada` muestra Aprendiz del Hub anónimo.
- Eventos xAPI sin PII.
- Guías contextuales públicas.
- Estación QR `/r/[slug]` con contexto y estación física.
- Redirección `/go/<slug>` a `/r/[slug]`.
- Webhook HMAC IwaGranja firmado correctamente y reintento marca `duplicate: true`.
- Webhook HMAC Espacios Plus vincula hito de proyecto.
- Playwright captura laboratorio proyectos, portafolio abierto y estación QR móvil.

**Fuentes de sección**
- [scripts/verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)

## Verificador KH-09: aliados, licencias institucionales, comunidad curada y Open Badges 3.0

KH-09 valida marca aliada, productor, confianza progresiva, oferta con override, licencias institucionales híbridas, comunidad curada, RAG pre-filtrado y Open Badges 3.0.

El script:

- Guardrails anónimos `401` en aliados, licencias, Qdrant, asistente cohorte, telemetría y asistente aula.
- Crea marca aliada `curado` y productor.
- Crea recurso de conocimiento en borrador.
- Vincula productor público al recurso.
- SSO aliado en nivel curado recibe cookie operativa y redirige a `/operacion/recursos`.
- Versión 1.0.0 + PDF SHA-256 con sesión aliada.
- Nivel curado no publica directo: `403` o `409`.
- Superadmin promueve a `verificado_autonomo`.
- Aliado vuelve a entrar y recibe `director_marca`.
- Oferta comercial con `reservas_aliado_id` y `comision_override_pct = 12`.
- Ficha 22 campos y criterio técnico guardados.
- Publicación directa borrador → publicado en modo autónomo.
- Páginas públicas de marca y recurso operativas.
- Licencia institucional con cupo 2: redención código, asignación email, bloqueo `409 institutional_quota_exceeded` y resumen coordinador.
- Comunidad sin consentimiento `400 consent_required`.
- Aporte moderado a `peer_mentor` y visible públicamente.
- Auto-voto bloqueado `409`; voto par válido con `white_hat`.
- Revocar consentimiento desaparece de público.
- Indexación Qdrant aliado bloquea recurso ajeno `403`.
- Aprendiz sin grant intenta asistente sobre recurso autorizado: `403`.
- Aprendiz con grant solo sobre recurso autorizado consulta en modo resistencia calibrada: `200`.
- Asistente no resolutivo, autoGrading disabled y citas filtradas por recurso.
- Copiloto aumentación bloqueado para aprendiz; permitido para operador aliado.
- Telemetría HA degradación silenciosa read-only.
- Open Badges 3.0 endpoint devuelve `application/ld+json` con tipos `VerifiableCredential` y `OpenBadgeCredential`.
- Verificador público muestra Open Badges 3.0.
- Playwright captura aliados, licencias, marca aliada, comunidad curada, copiloto Qdrant y licencias.

**Fuentes de sección**
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Relación con la documentación de gobierno

Los verificadores son evidencia de salida para los gates definidos en `docs/kh-00`. La relación clave es:

- `GATE-ENTRADA-KH01.md` define condiciones mínimas de entrada para KH-01.
- `GATE-KH-NN-EVIDENCIAS.md` describe qué evidencia debe adjuntarse por incremento.
- `ROADMAP.md` establece el orden y evolución de incrementos.
- `PLAN-MAESTRO.md` define la estrategia de promoción y calidad.

Los scripts no sustituyen la decisión humana. Un resultado `PASS` demuestra cumplimiento observable contra staging; no garantiza que el paquete esté listo para producción sin revisión contractual, riesgos residuales y autorización formal.

**Fuentes de sección**
- [docs/kh-00/GATE-ENTRADA-KH01.md](file://docs/kh-00/GATE-ENTRADA-KH01.md)
- [docs/kh-00/GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-02-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-03-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-04-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-05-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-06-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-07-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-08-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
- [docs/kh-00/ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [docs/kh-00/PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)

## Instrucciones para ejecutar un verificador contra staging

Antes de ejecutar cualquier verificador:

1. Asegúrate de tener Node ≥ 26 según `engines` en `package.json`.
2. Inicia el entorno de staging con Docker Compose correspondiente.
3. Prepara `/tmp/formacion-staging.env` con las variables requeridas por el verificador.
4. Si el verificador depende de Reservas staging, prepara también `/tmp/reservas-staging.env`.
5. Ejecuta el script con `node scripts/verify-khNN-staging.mjs`.
6. Captura la salida completa, incluyendo `PASS [...]` y el resumen final.
7. Adjunta las capturas Playwright cuando el verificador las genere.
8. Guarda el log en un artefacto vinculable al gate correspondiente.

Variables comunes:

| Variable | Uso |
|---|---|
| `STAGING_ENV_FILE` | Ruta al archivo de entorno de staging |
| `STAGING_APP_URL` | URL base del BFF Astro staging |
| `STAGING_STRAPI_URL` | URL base de Strapi staging |
| `STAGING_SINK_URL` | URL del sink n8n o reservas |
| `STAGING_STRAPI_TOKEN` | Token de servicio para llamadas a Strapi |
| `STAGING_RESERVAS_SSO_SECRET` | Secreto para firmar payload SSO |
| `STAGING_RESERVAS_HMAC_SECRET` | Secreto HMAC para integraciones de reservas |
| `STAGING_IWAGRANJA_SSO_SECRET` | Secreto HMAC para integración IwaGranja |
| `RESERVAS_STAGING_ENV_FILE` | Archivo de entorno de Reservas staging |
| `KHNN_SCREENSHOT_DIR` | Directorio de capturas Playwright |

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:11-38](file://scripts/verify-kh01-staging.mjs#L11-L38)
- [scripts/verify-kh02-staging.mjs:6-29](file://scripts/verify-kh02-staging.mjs#L6-L29)
- [scripts/verify-kh03-staging.mjs:15-39](file://scripts/verify-kh03-staging.mjs#L15-L39)
- [scripts/verify-kh04-staging.mjs:14-43](file://scripts/verify-kh04-staging.mjs#L14-L43)
- [scripts/verify-kh05-staging.mjs:10-33](file://scripts/verify-kh05-staging.mjs#L10-L33)
- [scripts/verify-kh06-staging.mjs:10-33](file://scripts/verify-kh06-staging.mjs#L10-L33)
- [scripts/verify-kh07-staging.mjs:10-32](file://scripts/verify-kh07-staging.mjs#L10-L32)
- [scripts/verify-kh08-staging.mjs:10-34](file://scripts/verify-kh08-staging.mjs#L10-L34)
- [scripts/verify-kh09-staging.mjs:11-35](file://scripts/verify-kh09-staging.mjs#L11-L35)

## Interpretación de éxito, fallo y captura de logs

Un verificador considera éxito cuando todas sus aserciones internas pasan y el proceso termina sin imprimir un mensaje de fallo global. El formato típico es:

- Líneas `PASS [identificador] descripción`.
- Resumen final con conteo de checks.
- Salida de error `E2E_FAILED`, `KH0X_E2E_FAILED` o `VERIFY_KHXX_FAILED`.
- Código de salida `1` en caso de fallo.

Para capturar evidencia:

- Redirige la salida estándar a un archivo de log.
- Incluye la variable de entorno usada.
- Incluye el directorio de capturas Playwright cuando exista.
- Incluye el estado de servicios remotos: BFF, Strapi, PostgreSQL, sink, Wompi Sandbox y Qdrant.
- No incluyas valores secretos en el log; omite tokens, claves y firmas completas.

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:484-490](file://scripts/verify-kh01-staging.mjs#L484-L490)
- [scripts/verify-kh02-staging.mjs:467-473](file://scripts/verify-kh02-staging.mjs#L467-L473)
- [scripts/verify-kh03-staging.mjs:668-675](file://scripts/verify-kh03-staging.mjs#L668-L675)
- [scripts/verify-kh04-staging.mjs:709-716](file://scripts/verify-kh04-staging.mjs#L709-L716)
- [scripts/verify-kh05-staging.mjs:430-437](file://scripts/verify-kh05-staging.mjs#L430-L437)
- [scripts/verify-kh06-staging.mjs:386-393](file://scripts/verify-kh06-staging.mjs#L386-L393)
- [scripts/verify-kh07-staging.mjs:580-587](file://scripts/verify-kh07-staging.mjs#L580-L587)
- [scripts/verify-kh08-staging.mjs:543-550](file://scripts/verify-kh08-staging.mjs#L543-L550)
- [scripts/verify-kh09-staging.mjs:706-713](file://scripts/verify-kh09-staging.mjs#L706-L713)

## Diferencias frente a npm test

| Aspecto | `npm test` | `scripts/verify-khNN-staging.mjs` |
|---|---|---|
| Tipo | Tests unitarios locales | Verificadores de evidencia contra staging |
| Runner | `node --test tests/*.test.mjs` | Ejecución directa del script MJS |
| Dependencia externa | Ninguna o mocks locales | BFF, Strapi, PostgreSQL, Docker, sinks, Wompi, Qdrant |
| Credenciales | No aplica | `STAGING_STRAPI_TOKEN`, secretos HMAC/SSO |
| Alcance | Lógica interna de módulos | Flujo end-to-end y contrato observable |
| Tiempo | Corto | Puede incluir polling, pagos sandbox y navegación UI |
| Promoción | Calidad interna | Evidencia de gate de salida |
| Responsabilidad | Desarrollador | Equipo de gate y promotor |

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [scripts/verify-kh04-staging.mjs:1-717](file://scripts/verify-kh04-staging.mjs#L1-L717)
- [scripts/verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Errores típicos y resolución

| Error | Causa probable | Resolución |
|---|---|---|
| `STAGING_STRAPI_TOKEN requerido` | Archivo de entorno faltante o vacío | Verifica `/tmp/formacion-staging.env` y permisos de lectura |
| `STAGING_RESERVAS_SSO_SECRET requerido` | Faltó secreto SSO | Añade la variable y reinicia el script |
| Conexión rechazada a `STAGING_APP_URL` | BFF no desplegado o puerto incorrecto | Verifica `docker-compose.staging.yml` y `STAGING_APP_URL` |
| Conexión rechazada a `STAGING_STRAPI_URL` | Strapi no disponible | Verifica contenedor Strapi y `STAGING_STRAPI_URL` |
| `Timeout esperando estado final Wompi Sandbox` | Transacción lenta o webhook retrasado | Espera reintentos internos y verifica webhook de Reservas |
| `401` inesperado en login operador | Credenciales de staging cambiadas | Restaura `stg_admin` y `StgAdmin#2026!` |
| `403` cruzado por marca | Rol o marca incorrecta | Usa `rev_granja` para iwage_granja y `rev_espacios` para espacios_plus |
| `409 resource_not_ready` | Oferta pausada o sin activos | Sube activo privado y habilita oferta tras release readiness |
| `409 pedagogical_gate_failed` | Criterio pedagógico incompleto | Completa los 8 criterios y evita texto VARK prohibido |
| `409 quota exceeded` | Cupo de licencia agotado | Libera cupo o aumenta `cupo_maximo` |
| `403` en indexación Qdrant | Aliado indexa recurso ajeno | Indexa solo recursos bajo su marca |
| `401` en webhook HMAC | Firma o timestamp inválido | Usa `signCanonicalRequest` y mantiene skew temporal |
| Overflow horizontal en móvil | CSS o contenido ancho | Revisa viewport 390x844 y ajuste de layout |
| `pageerror` o `console.error` en Playwright | Error JS en página | Corrige frontend antes de volver a capturar |

**Fuentes de sección**
- [scripts/verify-kh01-staging.mjs:37-38](file://scripts/verify-kh01-staging.mjs#L37-L38)
- [scripts/verify-kh03-staging.mjs:38-39](file://scripts/verify-kh03-staging.mjs#L38-L39)
- [scripts/verify-kh04-staging.mjs:182-193](file://scripts/verify-kh04-staging.mjs#L182-L193)
- [scripts/verify-kh07-staging.mjs:347-373](file://scripts/verify-kh07-staging.mjs#L347-L373)
- [scripts/verify-kh09-staging.mjs:527-589](file://scripts/verify-kh09-staging.mjs#L527-L589)

## Responsabilidad sobre la promoción a producción

Un verificador `PASS` no es autorización automática de producción. La responsabilidad incluye:

- Confirmar que el entorno de staging refleja el paquete a promover.
- Validar que los cambios contractuales están reflejados en `CONTRATOS-API-VIGENTES` y `docs/kh-00`.
- Revisar riesgos residuales, regresiones y dependencia de servicios externos.
- Adjuntar logs, capturas y evidencia conforme a `GATE-KH-NN-EVIDENCIAS.md`.
- Obtener aprobación formal según `PLAN-MAESTRO.md` y `ROADMAP.md`.
- Documentar desviaciones y compensaciones.
- Repetir el verificador contra la versión exacta que será promovida.

**Fuentes de sección**
- [docs/kh-00/PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [docs/kh-00/ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [docs/kh-00/GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [docs/kh-00/GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)

## Conclusión

Los verificadores `scripts/verify-khNN-staging.mjs` son pruebas de salida por incremento contra staging. Cada uno valida requisitos específicos del gate correspondiente, desde almacenamiento privado y ACL hasta concesiones, ediciones, auditoría, proyectos, aliados y Open Badges 3.0. Deben ejecutarse con credenciales de staging, capturarse logs y adjuntarse evidencia al gate. Son complementarios a `npm test`, no equivalentes. El resultado `PASS` fortalece la evidencia de calidad, pero la promoción a producción requiere revisión contractual, aprobación formal y trazabilidad completa según `docs/kh-00`.