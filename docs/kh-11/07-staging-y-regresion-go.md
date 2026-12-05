# 07 — Staging y regresión para solicitar el GO

> **Actualización vigente:** se preparó un único [staging local de KH-11](../../scripts/kh11-staging/README.md), con siete contenedores agrupados, red sin salida y datos sintéticos temporales. La ausencia de los contenedores históricos no es por sí sola un motivo de NO-GO. Wompi Sandbox y la aceptación integral no se han demostrado en este entorno.

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Estado:** infraestructura aislada ensayada; staging bilateral y regresión integral pendientes. Fecha: 2026-12-05, Colombia.

## Riesgo en la configuración preexistente

El `docker-compose.staging.yml` de Formación conecta `formacion_staging_app` tanto a `formacion_staging_net` como a la red externa `negocio_negocio_default`, compartida con producción. El Compose de Reservas conecta su app a redes de ambos staging. La mera etiqueta `staging` y los puertos publicados en localhost no demuestran que no pueda acceder a producción. No se levantaron esos archivos ni se cambiaron sus redes. Los cinco volúmenes retenidos se mantienen intactos. El script `app_reservas/strapi/scripts/provision-staging-token.js` revoca tokens `full-access` y muestra el nuevo token; no debe usarse contra servicios o bases existentes.

## Laboratorio comprobado

El [Compose de aislamiento](laboratorio/docker-compose.aislamiento.yml) usa un contenedor ancla con `network_mode: none`; dos PostgreSQL y dos Redis comparten exclusivamente ese namespace. No hay puertos publicados ni montajes de host. Las bases y `/data` de Redis son `tmpfs` temporales, con datos de prueba, límites de recursos y sin persistencia. El [script](laboratorio/verificar-aislamiento.sh) se niega a usar un proyecto Docker ya existente, valida el aislamiento y elimina únicamente su proyecto efímero.

El resultado [registrado](evidencias/aislamiento-infra-kh11.txt) verificó que ambos PostgreSQL y Redis respondían y que `sostenibilidad_db`, `redis_app`, `formacion_web` y `reservas_web` no eran enrutables desde el laboratorio. La ejecución terminó y sus contenedores fueron destruidos. Esta prueba no acredita aplicaciones, autenticación, archivos, correo, pasarela, Wompi Sandbox ni aislamiento de un staging futuro con salida a red.

## Regresión existente

La [línea base](03-linea-base-regresion.md) registra 211 pruebas aprobadas de Formación, 150 aprobadas y tres omitidas en la suite de Reservas; una omitida pasó después contra PostgreSQL temporal. Persisten dos escenarios con Strapi real y la aceptación bilateral del piloto. La nueva compilación del Strapi de Reservas salió con código 0 en Node 22 sin red; no se alteró código ni se ejecutó `strapi.load`.

El [plan de ejecución de Strapi](laboratorio/PLAN-STRAPI-Y-REGRESION.md) identifica los tests pendientes y las migraciones de usuario implicadas. El arranque normal llama `db.schema.sync()` y el paquete tiene `runMigrations` y `forceMigration` activados por defecto; por ello no se ejecutó bajo la restricción de la orden anterior. La configuración de salida a Wompi Sandbox real aún no está diseñada ni probada.

## Criterio pendiente para cerrar este frente

Se requiere autorización específica para inicializar y migrar solo bases sintéticas efímeras, levantar ambas aplicaciones sin rutas productivas, probar aislamiento de todos los componentes y completar los dos tests y recorridos de piloto con evidencia. Los tests, mocks, builds y snapshots deben asociarse a sus SHAs; las dependencias deben verificarse contra sus lockfiles. La aceptación de discrepancias de catálogo, horarios y capacidad requiere decisión de producto/operaciones. Mientras no se cumpla, este frente permanece **pendiente**, no GO.

## Actualización posterior: autorización y casos ya ejecutados

El usuario autorizó las migraciones existentes **solo** en bases sintéticas efímeras, sin conectividad hacia producción. Por tanto, el requerimiento de autorización señalado en las secciones anteriores ya está cumplido para ese laboratorio, y la afirmación histórica de que los dos casos Strapi siguen pendientes ha quedado superada.

Ambos casos [pasaron con Strapi y PostgreSQL reales](evidencias/tests-reservas-strapi-postgresql.tap.txt), cada uno sin fallos ni omisiones. En [Formación con Reservas simulado](evidencias/tests-formacion-staging-sintetico.txt) pasaron SSO, adquisición gratuita, descarga autorizada y revocación con denegación posterior. No se hicieron pagos ni pruebas contra Wompi Sandbox. Sigue pendiente la aceptación integral bilateral del piloto, un entorno seguro con salida controlada al sandbox y la verificación de dependencias contra lockfiles. El [acta de solicitud](09-acta-solicitud-go.md) recoge el estado vigente; la autorización del laboratorio no es GO de implementación.

## Actualización posterior: bilateral sintética aprobada con límites

La [regresión bilateral sintética](evidencias/tests-bilateral-sintetico.txt) pasó con Formación y Reservas reales sobre dos DB y dos Redis efímeros aislados. Incluyó disponibilidad, reserva presencial y check-in idempotente, además del acceso gratuito y descarga. El conductor invocó la API real de sincronización y fabricó las solicitudes SSO y revocación firmadas; no es una prueba de todos los emisores/outboxes. Este resultado supera la afirmación anterior de que no se había realizado una regresión bilateral, pero no completa aceptación del piloto real ni de pagos, y no prueba Wompi Sandbox, entrega de correo ni integridad de dependencias. El script, el primer intento de fixture inválido y sus límites están registrados en la evidencia.

## Actualización posterior: metadatos de dependencias

Los lockfiles y metadatos/manifiestos instalados de las dos aplicaciones Astro y Strapi de Reservas se compararon sin diferencias en versiones, integridad declarada ni faltantes obligatorios: [resultado](evidencias/dependencias-metadatos.txt). Es una comprobación parcial; faltan hashes reales del contenido o instalación limpia y las dependencias de Strapi de Formación.

## Actualización posterior: volúmenes previos no localizados

En la comprobación final, los cinco volúmenes anteriores ya no aparecen en Docker ni en sus directorios de datos; la causa y su contenido no pudieron determinarse. [Evidencia](evidencias/volumenes-staging-ausentes.txt). Esta observación **sustituye** la afirmación previa de que permanecían intactos. Los scripts del laboratorio no nombran esos volúmenes, pero no hay registros suficientes para atribuir o descartar una causa. No se recrearon ni restauraron; se requiere investigación por Infraestructura antes de reconstruir staging.
