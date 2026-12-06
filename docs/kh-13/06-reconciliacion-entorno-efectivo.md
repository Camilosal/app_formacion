# KH-13.0-E — Reconciliación del entorno efectivo

**Corte:** 2026-12-06, inspección aproximadamente 18:00–18:15, hora de Bogotá. **Alcance:** inventario y validación no destructiva. Este documento complementa, sin modificar, [KH-13.0 histórico](05-informe-reconciliacion-kh-13-0.md). La existencia de código, una imagen en ejecución o un acta no demuestra por sí sola que un servicio esté habilitado, disponible para todos los usuarios o cumpla una obligación legal.

## 1. Dictamen ejecutivo

**GO condicionado para completar diseño, decisiones y borradores; NO-GO para comenzar KH-13.1 y para los lanzamientos GN-3/GN-4.** Faltan aprobación expresa y condiciones de entrada, una línea base bilateral de integración íntegra en infraestructura aislada, atribución verificable de imágenes a commits, responsables y decisiones por alcance. El lanzamiento informativo GN-3 y el comercial GN-4 tienen condiciones distintas; GN-4 añade las obligaciones de contratación, pago, entrega, facturación, restitución y conciliación.

Hay fundamentos reutilizables en ambos portales: Strapi/Astro, Studio, ayuda contextual, identidad, controles de acceso, snapshots firmados y mecanismos especializados de agenda y pagos. Faltan una fuente editorial pública aprobada, versiones inmutables de políticas, evidencia diferenciada de aceptaciones y autorizaciones y radicación general verificable. No se ha autorizado implementación, publicación ni despliegue.

**Riesgos inmediatos:** (1) Reservas presenta clave pública de Wompi de tipo **test** y `WOMPI_ONLINE_ENABLED=true`; la inspección de configuración no demuestra si un checkout es accesible públicamente: el responsable debe comprobarlo de forma segura, sin compras. (2) El Compose de staging conecta la aplicación a `negocio_negocio_default` y a `qdrant:6333`; no se acredita aislamiento de dependencias y no se utilizó ese staging. (3) `programa_ruta` y `kit_tecnico` siguen en el enum y en la lógica de creación/backfill; el informe de cero filas históricas no prueba su retirada del código ni evita su recreación. (4) El n8n sandbox API se observó reiniciándose; su relación con KH-13 no está demostrada.

## 2. Método y límites

- **C**: código/configuración local inspeccionada; **O**: observación del estado de contenedores o metadatos filtrados; **A**: acta histórica; **P**: propuesta; **NV**: no verificado. Se inspeccionaron versiones e indicadores seleccionados sin imprimir credenciales, tokens, entornos completos ni datos personales.
- No se usaron bases, colas, archivos ni servicios activos como fixtures. No se ejecutaron gates o pruebas sintéticas contra servicios activos, compras, envíos, migraciones, seeds, reconstrucciones ni despliegues. Los conteos de datos y la integridad actual de BD quedan NV; los conteos de actas son históricos.
- La regresión nueva usa copias de Git, dependencias copiadas/montadas y contenedores desechables con `--network none`; ver [línea base](10-linea-base-regresion.md). Lo que se probó allí no acredita las imágenes productivas.
- Como mapa semántico se consultó el índice existente `.qoder/repowiki/knowledge/en/_index.yaml` y las tarjetas de arquitectura, rutas, Studio y operación; se contrastaron sus referencias contra código. No se reindexó Qdrant ni se alteraron sus datos.

## 3. Repositorios e imágenes

| Repositorio | Rama y commit inspeccionado | Comparación con 05 y remoto | Árbol local |
|---|---|---|---|
| Formación | `main` `39ff2032198f1b223e1f5224f5eaa29ece592386` | 05 usó `ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1`. La diferencia es el commit `39ff203`, limitado a `.qoder/repowiki`. `git ls-remote` confirmó `origin/main` en `39ff203` al corte. | Existían modificaciones y eliminaciones documentales y `docs/ADR/` y `docs/kh-13/` sin seguimiento antes de esta orden. Se conservaron; el código evaluado procede de `git archive HEAD`. |
| Reservas | `main` `10b181579f579980d75f821c4cc15683b5dd364d` | Coincide con 05 y con `git ls-remote origin refs/heads/main`. | Sin cambios locales al inicio. |

Los tres artefactos propios carecen de etiqueta `org.opencontainers.image.revision`. El último commit de código de Formación, `ce0d287` (22:02:21 UTC), es posterior a la creación de `formacion_web` (22:01:46 UTC); código pudo existir antes del commit, por lo que el orden **no demuestra** ni descarta equivalencia. Además, el SHA-256 del `dist/server/entry.mjs` de la imagen (`0419ea50f90924f7dec258f94ee664782d7863ac273a0b96dbd086decbe3c021`) difiere del `dist` local ignorado por Git (`3435d0f85d1683abb7ed499051b897ef871faca85abb0a2fc0fac3f9453ff60b`); ninguno prueba el SHA fuente. Se requiere procedencia de build y comparación reproducible antes de atribuir un despliegue a un commit.

| Servicio/imagen observada | ID SHA-256 de imagen | Estado y versión observada |
|---|---|---|
| `formacion_web` / `negocio-formacion_app` | `24123d2c93f3a42514f38024dae7b30fad077f9651bd1084e8ee2706e276f50e` | running, **healthy**; Node 26.14.0, Astro 7.4.13. |
| `formacion_strapi` / `negocio-formacion_strapi` | `f21149276c3be681d971414b2e06da5c7a64f8259424629c0d7f8a77c272154c` | running, **healthy**; Node 26.14.0, Strapi 5.63.0. |
| `reservas_web` y worker de reintentos / `negocio-reservas_app` | `ea86ef3e93ddd651ce8a0ed751ee4cf95f988a1f371a80ec7d09ddf655773b7d` | running; sin healthcheck declarado; Node 22.23.5, Astro 7.4.12. |
| `reservas_strapi` / `node:20-alpine` | `fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293` | running; sin healthcheck; Node 20.20.2, Strapi 5.51.0, código montado en `/opt/app`. |
| `reservas_sync_cron` / `node:22-alpine` | `4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694` | running; sin healthcheck. |
| `sostenibilidad_db` / `pgvector/pgvector:pg16` | `484e838076e04939d27d3e176e91c86eea96236126023be8d3059761122e579f` | running; PostgreSQL 16.16, sin healthcheck. Ambos Strapi declaran este host y bases separadas `formacion` y `reservas`. No se consultaron filas ni permisos efectivos. |
| `redis_app` / `redis:7-alpine` | `7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe` | running; Redis 7.4.12, sin healthcheck. Sesiones/colas reales no probadas. |
| `qdrant` / `qdrant/qdrant:latest` | `688a2aad51c5d5321b475f797ba54d706c712988b80a20d4a56bc70b321f3649` | running, versión 1.20.3, sin healthcheck; índices y contenido NV. |
| `chatwoot_app` / `chatwoot_sidekiq` | `add3f6f48e8150dd3abdf3c50ad51f63c394937086e88c88f10b964ee415d1e8` | running, Chatwoot v4.17.0, sin healthcheck; integración, propiedad de casos, SLA y retención NV. |

Estos servicios están en la red bridge compartida `negocio_negocio_default`, que no es interna. PostgreSQL, Redis y Qdrant tienen montajes persistentes; Formación además monta archivos privados y cargas. Se registraron **destinos**, no rutas de datos ni su contenido. La ausencia de healthcheck no significa que el servicio esté caído. Las imágenes `latest` no sustituyen digests inmutables; los hashes anteriores son IDs locales, no necesariamente digests de registro.

Los dos BFF contienen código de correo y se observaron presentes sus campos mínimos de configuración SMTP; entrega, proveedor, direcciones, notificaciones y colas no fueron probados. Hay SSO/HMAC, sesiones y nonce Redis en [portal-auth](../../src/lib/portal-auth.ts); titulares y permisos reales se verifican por flujo, no por compartir sesión. Wompi tiene checkout, validación de webhook, consulta y `void` en Reservas; la devolución parcial, reversión legal y factura requieren procedimientos y pruebas independientes.

No se observaron contenedores `formacion_staging*` activos al corte. [docker-compose.staging.yml](../../docker-compose.staging.yml) define DB, Redis y sink propios, pero también conecta el BFF a la red compartida y configura Qdrant compartido y variables de integración susceptibles de override. Antes de usarlo se necesita demostrar red y destinos efectivos, credenciales sintéticas, ausencia de servicios activos, y sustitutos de correo, Wompi y Qdrant. La disponibilidad de Chatwoot o n8n no demuestra que estén conectados a Formación.

## 4. KH-11: correcciones y estado de evidencia

La [matriz V-01–V-13](../kh-11/18-auditoria-independiente-kh11.md) y el [acta bilateral §5](../kh-11/20-acta-revalidacion-bilateral.md) declaran 13/13 hallazgos cerrados en fuente, condicionados en su corte al despliegue; las actas posteriores de KH-12 registran reconstrucciones. No se establece correspondencia inequívoca entre imágenes y SHA ni se revalidó producción. La regresión aislada nueva cubrió endpoints HTTP de autorización de expedientes, agenda, reloj de cancelación, saga y correlación de ledger, además de pruebas unitarias; no sustituye PostgreSQL bilateral, navegador ni conciliación con pasarela. Véase [10](10-linea-base-regresion.md).

| Hallazgo | Capacidad y reconciliación |
|---|---|
| V-01 | Autoridad del expediente y pertenencia: código y prueba HTTP aislada; permisos efectivos de producción NV. |
| V-02 | Titularidad, vigencia, modalidad y asignación de agenda: código y prueba HTTP aislada; disponibilidad real NV. |
| V-03 | Cancelación por hora persistida y reloj del servidor: código y prueba HTTP aislada; política contractual aplicable pendiente. |
| V-04 | Correlación unitaria de retención y movimiento de ledger: prueba HTTP aislada; integridad de datos productivos NV. |
| V-05 | Errores de commit/release y `pending_reconciliation`: prueba HTTP aislada; recuperación con DB bilateral y reinicio vigente pendiente. |
| V-06 | Evidencias privadas y grabación desactivada por defecto en código. La variable no está declarada en `formacion_web`; para el código inspeccionado solo `true` habilita grabación. Imagen–fuente y controles de despliegue NV. |
| V-07 | Campos reales de concesión y reconocimiento de derechos: prueba HTTP aislada; derechos reales y carreras de BD NV. |
| V-08 | Pruebas HTTP/navegador: existen evidencias históricas; HTTP sintético nuevo aprobado; navegador nuevo pendiente. |
| V-09 | Ambas ramas remotas coinciden con sus HEAD locales; imagen–commit continúa sin probar. |
| V-10 | Paginación y restricciones de disponibilidad: código y pruebas locales; capacidad real y bloqueos en operación NV. |
| V-11 | Outbox durable y recepción de eventos de prestación: código y acta; reinicio con DB bilateral vigente pendiente. |
| V-12 | Proyección de sesiones y vista del especialista: código y acta; navegador/reinicio vigentes pendientes. |
| V-13 | Error financiero explícito y reconciliación: código y pruebas unitarias; liquidación real y devolución efectiva NV. |

## 5. KH-12: rutas, derechos y comercio

El [gate KH-12](../kh-12/GATE-KH-12-EVIDENCIAS.md) registra despliegue de 2A/2B/2C, reclasificación de 12 filas de seis IDs, piloto de ruta y compra **Sandbox** histórica; esas son afirmaciones de acta, no observaciones reproducidas aquí. El [README KH-12](../kh-12/README.md) todavía dice que no existe implementación y su gate inicial aparece sin firma; el plan posterior dice que las fases fueron desplegadas. La cronología y la aprobación por alcance deben aclararse sin borrar la historia.

En el código hay colecciones de ruta/etapa/nodo, vinculación con proyecto, cotización incremental y reconocimiento de derechos, y webhook HMAC para nodos externos. Son **implementadas en fuente** y cubiertas parcialmente en el laboratorio, no certificadas para todas las ofertas reales. La clasificación histórica de 223 reservables, el piloto, los 24 servicios `2c` pendientes y cualquier dato comercial deben revalidarse con inventario autorizado y fecha; no se inspeccionaron registros reales aquí.

La afirmación E-12A-04 de «retiro de enums» solo presenta un conteo histórico de filas; [el esquema](../../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json), [el dominio](../../src/lib/kh-domain-core.mjs), Studio y [el backfill](../../src/lib/kh-backfill-core.mjs) todavía contienen ambos literales. No modificar ni retirar enums en KH-13.0-E; llevar esta discrepancia al dueño de ADR-010, preservar compatibilidad y verificar que no se creen nuevos registros legacy antes de comunicar la taxonomía como cerrada. `formato` existe; una plantilla no implica nuevo enum.

## 6. Integridad de la constitución y discrepancias

Los ocho archivos esperados estaban ya presentes y sin seguimiento al iniciar esta orden. Los siete SHA de copia del CHANGELOG coincidían antes de actualizar el README; el SHA del informe histórico permanece `81b3fb57248d6457ceb97d2411ef9aaf0763dce680334e83f6b10009abbd336c`. Los siete originales externos mencionados en el CHANGELOG no venían adjuntos: su procedencia no pudo ser verificada independientemente. Se verificaron referencias Markdown relativas del paquete de entrada sin destinos ausentes detectados; esto no comprueba URLs externas ni anclas.

Se localizaron íntegramente D-ADR011-01–18, REQ-01–16, HE-01–16, 64 controles MCN, 13 épicas KH-13.0–13.12 y 64 tareas, y 54 pruebas propuestas: 12 T + 3 T-F2 + 1 T-TAX + 24 NC + 14 TEC13. No son pruebas ejecutadas. DN-01–14 y DA-01–08 continúan pendientes salvo la adopción de nomenclatura y ubicación de DA-01; esto no aprueba el ADR. Las condiciones GN-0–GN-5 se conservan en el [plan maestro §10](README.md#103-gates) y se operacionalizan en los gates nuevos.

Inventario editorial: L0 tiene 72 piezas (35 AY, 12 CF, 10 INS y 15 GLO); el objetivo ampliado tiene 158 (95 AY, 12 CF, 16 INS, 35 GLO), con 12 AY-96–107 opcionales y 25 conceptos POL cubiertos por los 12 CF. INS-16 es P0 operativo aunque no cuente en L0. Mantener `AY`, `CF`, `POL`, `INS`, `GLO` y los demás IDs sin sustitución. Explicaciones conceptuales de rutas pueden prepararse; procedimientos, compras y afirmaciones de operación requieren evidencia por alcance.

La lista de «documentos futuros» del CHANGELOG y de la estructura histórica del plan usa nombres distintos de los siete solicitados ahora; se conserva como registro de aquel corte y se añade la equivalencia de esta orden. La numeración editorial anterior KH-12 no modifica ADR-010/KH-12 ni ADR-009/KH-11. Cualquier diferencia de taxonomía, cierre de V-09, publicidad de capacidad o vigencia de política debe revisarse por su dueño, no resolverse mediante reemplazo global.

## 7. Decisiones pendientes y siguiente acción

DIR designa titulares de DIR, TEC, ED, PED, JUR, DAT, SOP, FIN y COM. Resolver DN-01/02/03/06/12/13 por alcance de información; DN-04/05 y restantes aplicables para comercio; DN-14 y DA-02–08 por sus fronteras. Validar responsabilidades, contratos de datos, canales, facturación, custodia, vigencia normativa y disponibilidad real. El detalle de requisitos por control figura en [08](08-reconciliacion-controles-normativos.md); el diseño en [09](09-diseno-tecnico-minimo.md) y el plan secuenciado en [GATE-ENTRADA](GATE-ENTRADA-KH13.md). No iniciar KH-13.1 sin aprobación expresa y sin resolver las condiciones de entrada pertinentes.
