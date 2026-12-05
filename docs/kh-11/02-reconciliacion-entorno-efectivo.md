# 02 — Reconciliación del entorno efectivo

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Corte:** 2026-12-05, aproximadamente 13:45–13:52 en Bogotá. **Método:** Git local; inspección de Docker y Compose; catálogos PostgreSQL en transacciones de solo lectura; búsqueda de código y respuestas públicas GET; pruebas aisladas. Sin valores de credenciales ni registros personales. Las imágenes sin revisión no se identifican por su nombre o etiqueta. El detalle reproducible y los límites están en [evidencias](GATE-KH-11-EVIDENCIAS.md).

## 1. Fuentes y repositorios

| Sistema | Árbol y rama | Comparación con línea base auditada | Estado observado al inicio |
|---|---|---|---|
| Formación | `/home/ubuntu/negocio/data/app_formacion`, `main`, `4339c5cc294634fbfbd919c6afb366d87c07b448` | La base `176b7f327b0906fd0a9d72d39b9876f53d987b95` es ancestro; 3 commits posteriores. `origin/main` local apunta a la base y `main` está 3 adelante. | Tres rectores sin seguimiento: ADR-009 y los dos archivos v0.2.0 de KH-11. No había archivos versionados modificados. Se preservaron. |
| Reservas | `/home/ubuntu/negocio/data/app_reservas`, `main`, `663a82d453acd92f88fde7f4ae9ace4a480b5ad7` | Idéntico al commit auditado y al `origin/main` local. | Limpio, sin archivos modificados ni no versionados observados. |

Los remotos configurados son `https://github.com/Camilosal/app_formacion.git` y `https://github.com/Camilosal/Portal-Reservas.git`. No se hizo `fetch`: la comparación con `origin/main` es contra referencias remotas almacenadas localmente, no una verificación en vivo de GitHub. Las etiquetas locales de Formación son `v3.0.0-audit-baseline`, `v3.1.0-piloto-ready` y `v3.2.0-ui-refresh`; no se observaron etiquetas en Reservas.

En Formación, `cf5641c`, `98b1774` y `4339c5c` refactorizan la ficha, eliminan un componente y agregan pruebas. [`ficha-derivaciones.mjs`](../../src/lib/ficha-derivaciones.mjs) centraliza selección de oferta principal, acceso, modalidades y precio; el [panel](../../src/components/recurso/ResourceAccessPanel.astro) y el [diálogo](../../src/components/recurso/ResourceEnrollmentDialog.astro) la usan. La brecha H-05 sigue siendo relevante aunque el lugar de la lógica cambió. Los commits no demuestran que la imagen sirva este árbol.

## 2. Infraestructura observada

| Servicio/contenedor | Imagen efectiva y estado | Dependencias y persistencia |
|---|---|---|
| `formacion_web` | `negocio-formacion_app`, ID `sha256:0fc2c5250b4c…`, healthy, Node 26.14.0 | Red `negocio_negocio_default`; montaje RW de `strapi/private-files`; depende de Strapi y Redis. `APP_GIT_SHA=unknown`. |
| `formacion_strapi` | `sha256:aec3ce622a0d…`, healthy, Node 26.14.0 | DB `formacion`; montajes RW de `private-files` y `public/uploads`. La etiqueta local `negocio-formacion_strapi:latest` apunta a `sha256:888f20cd9206…`, distinto al ID que está ejecutándose. |
| `reservas_web` | `negocio-reservas_app`, `sha256:61afa66cb521…`, en ejecución, sin healthcheck Docker declarado, Node 22.23.5 | Depende de `reservas_strapi` y Redis; sin montaje de código en el contenedor web. |
| `reservas_strapi` | `node:20-alpine`, `sha256:fb4cd12c85ee…`, en ejecución, sin healthcheck Docker declarado | DB `reservas`; bind RW de `/home/ubuntu/negocio/data/app_reservas/strapi` en `/opt/app`. Esto permite que archivos del checkout estén visibles, pero no prueba qué código compilado sirve el proceso. |
| `reservas_payment_retry_worker` | `sha256:4727dddd70bf…`, en ejecución; distinto del ID de `reservas_web`; sin healthcheck Docker | Ejecuta `scripts/payment-result-retry-worker.mjs`; el endpoint del código local reclama eventos de IwaGranja y Formación. No se verificó que esta imagen distinta corresponda a ese código ni el éxito de sus ciclos. |
| `reservas_sync_cron` | `node:22-alpine`, `sha256:4e5e4d771c83…`, en ejecución | Monta en solo lectura el script de sincronización de `app_iwage` y lo ejecuta cada hora; no se debe confundir con toda sincronización de Formación. |
| `sostenibilidad_db` | `pgvector/pgvector:pg16`, PostgreSQL 16.16 | Contiene las bases `formacion` y `reservas`; bind persistente `data/sostenibilidad/db_v16`. |
| `redis_app` | `redis:7-alpine`, en ejecución | Persistencia bind `data/redis`. Los locks no sustituyen constraints transaccionales. |

Los servicios enumerados comparten `negocio_negocio_default` salvo los laboratorios de pruebas aislados. No hay contenedores de staging de Formación o Reservas en `docker ps -a` durante el corte; existen sus archivos `docker-compose.staging.yml`, lo que no demuestra aislamiento ni operatividad actuales. Ninguna etiqueta de revisión OCI fue encontrada en los servicios inspeccionados. La igualdad de SHA-256 del archivo de esquema de concesiones dentro de `formacion_strapi` y su checkout, y del esquema de recurso de Reservas en su bind, prueba solo esos archivos, no la imagen completa.

El servidor tenía 4 CPU, 23 GiB de memoria, 9,1 GiB disponibles, 6,3/8 GiB de swap en uso y 15 GiB libres en la raíz de 194 GiB (93 %). Es una medición puntual, no una prueba de capacidad ni justificación para borrar datos. Operaciones debe acordar margen suficiente para copias, pruebas y recuperación antes de levantar staging o construir imágenes.

Las variables se registran **por nombre**: Formación usa, entre otras, `APP_GIT_SHA`, `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_CLIENT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `PRIVATE_FILES_DIR`, `RESERVAS_API_URL`, `RESERVAS_SYNC_TOKEN`, `FORMACION_RESERVAS_HMAC_SECRET` y `FORMACION_RESERVAS_SSO_SECRET`. Reservas usa `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_CLIENT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `FORMACION_API_URL`, `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`, `WOMPI_ONLINE_ENABLED`, `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_EVENTS_SECRET`, `WOMPI_INTEGRITY_SECRET`, `IWAGRANJA_PAYMENT_OUTBOX_SECRET` y `RESERVAS_PAYMENT_RETRY_URL`. Se omiten sus valores y el inventario no implica que una opción esté habilitada.

## 3. PostgreSQL efectivo

La captura usa `default_transaction_read_only=on`, `statement_timeout=5000` y catálogos de sistema; los únicos registros consultados son nombres/fechas de migraciones de Strapi. No contiene filas de usuarios, pagos ni reservas. [Consulta reproducible](evidencias/consulta-metadatos.sql), [catálogo Formación](evidencias/metadatos-postgresql-formacion.json), [catálogo Reservas](evidencias/metadatos-postgresql-reservas.json).

| Base | Tablas | Columnas | Constraints | Índices | Migraciones de usuario registradas |
|---|---:|---:|---:|---:|---|
| `formacion` | 127 | 1.154 | 419 | 540 | 0 |
| `reservas` | 65 | 665 | 212 | 276 | 3 |

Las tres migraciones de `reservas/strapi/database/migrations` figuran registradas: preflight de unicidad de pagos, preflight Wompi e índice único Wompi. Formación no tiene archivos de migración de usuario localizados en esa ruta ni registros de usuario; ambas bases tienen migraciones internas de Strapi. No se ejecutó migración ni se garantiza que otros mecanismos de migración o cambios manuales no estén pendientes. La comparación automatizada de colecciones y atributos escalares de `strapi/src/api` encontró todas las colecciones presentes; dos aparentes diferencias `sha256` corresponden a la convención física `sha_256`. No se auditó la equivalencia semántica completa de todas las relaciones, defaults, tipos, datos o configuraciones de plugins.

- Formación tiene índice único parcial `uq_concesiones_acceso_dedup` sobre `origin_dedup_key`. En cambio, `eventos_inbox.event_id` se declara `unique: true` en código, pero el catálogo físico solo muestra como único la clave primaria de la tabla; no hay índice único ni constraint que incluya `event_id` en la evidencia capturada. El controlador consulta existencia y después crea dentro de una transacción: eso no demuestra serialización entre transacciones concurrentes. Tampoco demuestra que ya existan duplicados.
- Reservas tiene índices únicos físicos para `pagos.reference_id`, `pagos.idempotency_key`, `pagos.wompi_transaction_id` y `pago_eventos.event_id`. No se encontró índice único físico compuesto para `recursos_reservables(origen, origen_slug)` ni exclusión de intervalos en ninguna de las dos bases. Los índices de documentos de Strapi no se deben asumir equivalentes a las restricciones de negocio propuestas.
- En los nombres de tablas inspeccionados no aparece ledger de derechos ni entidad de prestador; esto es evidencia acotada, no prueba exhaustiva sobre implementaciones ajenas o tablas con otro nombre. Solo se observó `plpgsql` como extensión en cada base; no está instalada `btree_gist`.

PostgreSQL puede soportar, **en diseño futuro**, saldos y movimientos en una transacción local con claves únicas, validación de saldo y bloqueo de fila u operación atómica; y exclusión de solapamientos de rangos por prestador mediante `EXCLUDE` y soporte de igualdad apropiado, por ejemplo `btree_gist` si se aprueba instalarlo. Deben validarse nulabilidad, zonas horarias, rangos, estados, bloqueos, permisos y carreras reales en DB aislada. Ninguna transacción local cubre atómicamente ambas bases: se requiere contrato bilateral, outbox confiable, Saga, compensaciones y reconciliación. No existe todavía esa garantía KH-11.

## 4. H-01–H-15 frente al checkout efectivo y la DB

Las categorías «confirmado» y «parcialmente» indican la parte expresamente descrita; salvo el inventario físico señalado y la prueba sintética, son observaciones del código local, no prueba del comportamiento de cada imagen en ejecución.

| ID | Clasificación | Evidencia y alcance |
|---|---|---|
| H-01 | Confirmado parcialmente | [`resolveReservasRecursoSlug`](../../src/lib/reservas-sync.ts#L93) prioriza edición sobre oferta y recurso. La colisión es posible; no se comprobaron colisiones en datos reales. |
| H-02 | Confirmado | El [controlador de concesión](../../strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L453) condiciona la comparación de monto/moneda a `rawItems.length === 1`; no acredita validación completa de orden compuesta. |
| H-03 | Confirmado | [`classifyEventBookingMode`](../../src/lib/kh-events-core.mjs#L107) excluye edición virtual de `requiresReservasSlot`; modalidad virtual y reserva no son ejes independientes. |
| H-04 | Confirmado parcialmente | Concesión y sus tablas existen; no se localizó ledger consumible en el esquema ni en la revisión referida. La búsqueda por nombre no demuestra ausencia universal. |
| H-05 | Confirmado | El [core de ficha](../../src/lib/ficha-derivaciones.mjs#L10) escoge una oferta principal; el [diálogo](../../src/components/recurso/ResourceEnrollmentDialog.astro#L21) se condiciona a `!hasAccess`. Los commits posteriores movieron esta lógica. |
| H-06 | Confirmado | [Readiness](../../src/lib/kh-domain-core.mjs#L228) verifica publicación, oferta, versión, activos y edición, sin verificación específica de prestador. |
| H-07 | Confirmado | El [schema de recurso reservable](../../../app_reservas/strapi/src/api/recurso-reservable/content-types/recurso-reservable/schema.json) incluye `servicio`; no se propone otro tipo comercial sin justificación. |
| H-08 | Confirmado parcialmente | [Sync](../../../app_reservas/src/pages/api/admin/recursos/sync.ts#L8) busca por origen y slug; no hay único compuesto físico en el catálogo. No se auditó si hay colisiones reales. |
| H-09 | Confirmado | [Órdenes](../../../app_reservas/src/pages/api/ordenes/index.ts#L328) admiten líneas y reutilizan `cantidad_personas` en el cálculo/operación; esto no define unidades de servicio KH-11. |
| H-10 | Confirmado | [Checkout](../../src/pages/api/checkout/iniciar.ts#L242) envía `formacion_snapshot`; no se encontró manejo del campo en los endpoints de [órdenes](../../../app_reservas/src/pages/api/ordenes/index.ts) y [reservas](../../../app_reservas/src/pages/api/reservas/index.ts) inspeccionados. Que exista `metadata` no demuestra persistencia íntegra y autenticada del snapshot. |
| H-11 | Confirmado parcialmente | [`eventId`](../../../app_reservas/src/lib/formacion-outbox-core.mjs#L91) usa referencia, transacción, tipo y target. La [prueba sintética](evidencias/prueba-colision-eventos.mjs) confirmó igualdad ante dos identidades de línea/componente distintas para el mismo target. No se afirma que existan órdenes afectadas en producción. |
| H-12 | Confirmado parcialmente | Hay disponibilidad por recurso y slot; no se encontró constraint de exclusión por prestador en DB ni modelo transversal. Falta prueba concurrente de extremo a extremo. |
| H-13 | Confirmado parcialmente | El [schema de reserva](../../../app_reservas/strapi/src/api/reserva/content-types/reserva/schema.json#L46) enumera pagada, gratuita y bajo_consulta; no se localizó cobertura por derecho prepagado sin segundo cobro. No se descartan otras extensiones no inspeccionadas. |
| H-14 | Confirmado parcialmente | La [cancelación de cliente](../../../app_reservas/src/pages/api/reservas/%5Bcodigo%5D/cancelar.ts) libera slot y la vía administrativa despacha revocaciones. No se localizó devolución parcial por unidad; faltan pruebas de todos los caminos y políticas. |
| H-15 | Confirmado | [Cálculo de liquidación](../../../app_reservas/src/lib/liquidaciones-core.mjs#L31) usa recurso, comisión vigente y fecha base; no prueba prestación efectiva por componente. No se evaluaron liquidaciones reales. |

## 5. Hallazgos nuevos

| ID | Hallazgo y disposición |
|---|---|
| N-01 | **Integridad inbox:** la declaración `unique` de `eventos_inbox.event_id` y [ADR-002](../kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L44) no coinciden con el catálogo físico. Bloquea afirmar idempotencia concurrente del inbox; inventariar duplicados mediante agregados sin PII, definir remediación y probar carreras antes de ampliar los flujos afectados. No crear índice durante esta orden. |
| N-02 | **Trazabilidad:** `APP_GIT_SHA=unknown`, sin etiquetas de revisión de imagen; `formacion_strapi` no ejecuta la imagen que actualmente tiene el tag local, y worker de Reservas difiere del web. Identificar procedencia y compatibilidad antes de un cambio o rollback. Diferencia de imagen no prueba por sí sola incompatibilidad. |
| N-03 | **Lanzador E2E inseguro para aislamiento:** `.tmp-ux/run-preview.sh` extrae variables del contenedor productivo y apunta a servicios y archivos locales activos. No se ejecutó. Debe sustituirse por un harness aislado, no reutilizar credenciales productivas. |
| N-04 | **Outbox no siempre durable:** [dispatch](../../../app_reservas/src/lib/formacion-enrollment-outbox.ts#L75) intenta envío HTTP directo si falla el enqueue; el [webhook](../../../app_reservas/src/pages/api/pagos/webhook.ts#L305) captura la excepción. Si fallan ambas vías puede faltar registro para reintento automático. Es un riesgo del código inspeccionado; no se investigaron eventos de clientes. |
| N-05 | **Catálogo piloto:** GET público actual devolvió `total=34`, `totalCatalogo=34` y cinco ofertas piloto adquiribles, frente a 42 fichas históricas. Verificar filtros, publicación y origen de la diferencia antes de inferir pérdida o retirar contenido. |
| N-06 | **Capacidad:** disco al 93 % y swap en uso en el corte; no se ha ensayado restauración reciente ni establecido margen operativo suficiente. |

## 6. Rollback y estrategia

La estrategia detallada y las condiciones de bloqueo se encuentran en el [gate](GATE-ENTRADA-KH11.md). Existen archivos de respaldo `formacion.dump` y `reservas.dump` en `backups/pre-v3.2-202612051620/`; su presencia no valida integridad, consistencia entre bases/archivos ni restauración. No se accedió a su contenido. Los servicios y derechos existentes deben continuar durante una reversión; una restauración destructiva de producción no es el rollback ordinario tras adquisiciones reales.

## 7. Matriz explícita ADR-009 v0.2.0 frente al entorno

Las decisiones del ADR siguen **propuestas**. La columna de cierre enumera el trabajo o decisión posterior; no autoriza ejecutarlo ahora.

| Decisión propuesta | Diferencia con el entorno observado | Cierre requerido |
|---|---|---|
| D-KH11-01: recurso, SKU y servicio separados | H-01/H-08: la selección y sync aún confluyen por slug; sin único físico compuesto. | Modelo de identidad, mapeo legacy y prueba de colisión, sin reasignar compras. |
| D-KH11-02: snapshot y total de adquisición | H-02/H-10: el snapshot se envía pero no se localizó persistencia receptora; validación de monto acotada. | Snapshot de servidor autenticado, suma, moneda y prueba frente a cambios de precio. |
| D-KH11-03: formato, modalidad y agenda desacoplados | H-03: edición virtual excluida de slot. | Contrato de ejes independientes y compatibilidad con ediciones previas. |
| D-KH11-04: derecho consumible independiente | H-04: no se encontró ledger correspondiente. | Esquema y saldo transaccional, claves, estados y prueba de carreras. |
| D-KH11-05: acceso separado de compra de servicio | H-05: ficha se basa en oferta principal y acceso previo. | Acciones independientes con pruebas de compra adicional. |
| D-KH11-06: readiness de prestador | H-06: no incluye capacidad ni habilitación específica. | Criterios aprobados y verificación antes de publicar. |
| D-KH11-07: reutilizar tipo comercial `servicio` | H-07: el tipo ya existe en Reservas. | Contrato de mapeo y subtipos pedagógicos; no duplicar enum sin revisión. |
| D-KH11-08: cantidades comerciales, personas y unidades | H-09: `cantidad_personas` cumple más de una función. | Semánticas, precio por componente y compatibilidad legacy. |
| D-KH11-09: snapshot bilateral durable | H-10: endpoints receptores inspeccionados no gestionan `formacion_snapshot`. | Persistir y versionar antes del pago; autenticar origen y rechazar manipulación. |
| D-KH11-10: idempotencia por línea y componente | H-11/N-01: generador colisiona con identidades sintéticas distintas y falta `UNIQUE` físico del inbox. | Identidad versionada y restricciones durables probadas con replay y concurrencia. |
| D-KH11-11: prestador y agenda transversal | H-12: exclusión física por prestador no observada; `btree_gist` no instalado. | Elegir modelo, zona horaria, índices y transacciones; ensayar solapamientos. |
| D-KH11-12: cobertura de reserva prepagada | H-13: no se localizó modalidad por derecho. | Autorización de cobertura, no segundo cobro y compensación de reserva/saldo. |
| D-KH11-13: separar adquisición, agenda y devolución | H-14: vías de cancelación y revocación distintas, devolución parcial por unidad no localizada. | Estados y políticas aprobadas; pruebas de cancelación, reprogramación y reembolsos selectivos. |
| D-KH11-14: atribución por prestación elegible | H-15: liquidación agrupa por recurso/comisión/fecha y no acredita prestación. | Descuentos, reparto, ajustes y criterio contable aprobados, con trazabilidad. |

Adicionalmente N-02–N-06 exigen aclarar procedencia de imágenes, aislamiento, durabilidad, piloto y capacidad operativa. La [adenda](04-propuesta-adenda-adr-009.md) propone incorporarlos al ADR sin sustituirlo.

## 8. Comprobación acotada de relaciones e índices de arranque

En la captura física, las tablas de enlace de concesión con estudiante, recurso y oferta; versión con recurso; oferta con recurso; reserva con recurso, disponibilidad y orden; pago con orden y reserva; y recurso reservable con aliado contienen cada una dos claves foráneas hacia sus respectivas tablas. Esto verifica la presencia de esas relaciones físicas, no su cardinalidad funcional, su contenido ni todas las relaciones del sistema.

Los 18 nombres de índice extraídos de las sentencias literales `CREATE INDEX IF NOT EXISTS` de `formacion/strapi/src/index.ts` aparecen en el catálogo físico capturado. Esta comparación por nombre no acredita equivalencia completa del predicado o definición ni elimina la diferencia de `eventos_inbox.event_id`, que no figura entre esos 18. Los detalles físicos están en los JSON de evidencia.

## 9. Recursos de staging retenidos, nulabilidad y gobierno

Aunque no se encontraron contenedores ni redes de staging de estos dos proyectos, Docker conserva los volúmenes `formacion_staging_formacion_staging_pgdata`, `formacion_staging_formacion_staging_private_files`, `formacion_staging_formacion_staging_uploads`, `reservas_staging_reservas_staging_pgdata` y `reservas_staging_reservas_staging_uploads`. No se montaron, inspeccionaron sus datos ni eliminaron. Su existencia no prueba aislamiento, vigencia o recuperabilidad; preservarlos hasta que Operaciones decida su tratamiento.

El catálogo indica `nullable=YES` para `formacion.eventos_inbox.event_id`, `formacion.concesiones_acceso.origin_dedup_key` y `reservas.pago_eventos.event_id`. El `UNIQUE` de `pago_eventos.event_id` y el índice parcial de concesiones no prohíben por sí solos múltiples nulos; deben considerarse junto con los validadores de aplicación. No se consultó si existen registros nulos. La remediación debe contemplar nulabilidad y validación de carrera sin deducir que haya duplicados reales.

**N-07 — Gobierno operativo:** el `AGENTS.md` global remite a `Centro_Mando_IA.md` para operaciones multiagente o de misión crítica, pero no se encontró en la ruta indicada ni en una búsqueda hasta tres niveles bajo `/home/ubuntu/negocio`. Antes de una operación sujeta a ese protocolo, localizarlo o acordar con el responsable un procedimiento aplicable; esta auditoría se limitó a lecturas y archivos documentales.

## 10. Actualización: volúmenes de staging no localizados

En una comprobación posterior a las 15:04 de Colombia, los cinco volúmenes que el inventario anterior había registrado dejaron de aparecer en Docker; tampoco se localizaron sus directorios bajo `/var/lib/docker/volumes`. Los eventos disponibles no cubren el intervalo y no permiten atribuir una causa; no se ha descartado una relación con alguna acción del entorno. Los scripts persistidos del laboratorio usan el proyecto `kh11_gate_lab`, no nombran esos volúmenes y sus servicios usan `tmpfs`, pero esta observación no sustituye un registro completo de operaciones. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

Esto **supera** la afirmación histórica de la sección 9 de que dichos volúmenes estaban retenidos. Infraestructura debe identificar origen, importancia y copias de su contenido antes de reconstruir staging; no recrearlos vacíos como si fueran los originales. El respaldo nuevo de producción no demuestra recuperar el staging anterior.

## 11. Actualización: preflight e infraestructura

El [preflight de integridad](evidencias/preflight-integridad-agregados.txt) posterior consultó solamente conteos: cero `eventos_inbox.event_id` nulos o duplicados, cero claves dedup nulas en concesiones y cero IDs nulos en pagos-eventos al corte. Esto actualiza la observación histórica de la sección 9 de que no se habían consultado nulos; no demuestra concurrencia segura. También encontró 15 grupos repetidos de `espacios_plus`, 14 con dos o más recursos activos publicados y ninguno con el marcador de Formación examinado. No demuestra afectación de operaciones de Formación.

El [conteo editorial](evidencias/preflight-catalogo.txt) de las 20:08 UTC muestra 34 documentos con `estado_editorial=publicado`, ocho `retirado`, uno `archivado` y cero con estados editoriales distintos entre filas del mismo `document_id`. Es un conteo por estado editorial, no una comparación histórica por identidad; no prueba que los ocho retirados sean las ocho fichas ausentes ni que los 34 documentos coincidan uno a uno con las 34 fichas del GET. [SQL](evidencias/preflight-catalogo.sql).

En otra medición puntual a las 20:05 UTC, el servidor mostró 31 GiB libres de 194 GiB en raíz (85 % usada), 11 GiB de memoria disponible y 6,7 GiB de swap usada. Son valores distintos del corte inicial, sin explicación causal atribuida; no equivalen a aprobación de capacidad. La [recuperación](08-recuperacion-y-rollback.md) y el [candidato de worker](evidencias/worker-candidato-sintetico.txt) documentan pruebas posteriores, con sus límites.
