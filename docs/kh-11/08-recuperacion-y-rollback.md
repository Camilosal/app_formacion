# 08 — Recuperación y rollback: evidencia y límites

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Corte:** 2026-12-05, Colombia. Se hicieron ensayos reversibles y aislados, sin cambios a datos productivos. La recuperación completa y el GO siguen pendientes de las condiciones del final.

## 1. Copias y restauración ensayadas

Los dumps previos de `backups/pre-v3.2-202612051620/` se restauraron con `pg_restore --exit-on-error --no-owner --no-privileges` en PostgreSQL 16 temporal, sin red y con datos en `tmpfs`: Formación presentó 127 tablas y Reservas 65; las tablas clave de concesiones/inbox y pagos/outbox/reservas estuvieron presentes. El ensayo tardó aproximadamente 14 s en ese laboratorio; no es una medición de RTO productivo ni demuestra consistencia entre sistemas.

Se detectaron 16 archivos en el almacenamiento privado actual de Formación y cero archivos regulares en el índice de la copia histórica privada examinada (`pre-kh-v3-202612020456/formacion_private_uploads.tar.gz`). La carpeta de uploads públicos tenía cero archivos regulares en el corte. Se trata de conteos, no de inspección ni publicación de contenidos.

Se creó la nueva copia local protegida [MANIFIESTO](/home/ubuntu/negocio/backups/kh11-go-20261205-HZGAHU/MANIFIESTO.json) en `/home/ubuntu/negocio/backups/kh11-go-20261205-HZGAHU/` (directorio `0700`, archivos `0600`):

| Archivo | SHA-256 |
|---|---|
| `formacion.dump` | `f48e17b2e07add9edef3ed9fb1b872947778964c82723d8b59693f8494543056` |
| `reservas.dump` | `f05c2e2f47f88c5d520cf6d2b370e90b554d682b61fee3adf23e5b99b2260815` |
| `formacion-archivos.tar.gz` | `db8ff3ca7ba96978c91e2df9731671a43ca0696cd252565a33da08f411015a43` |

Los dumps de ambas bases y el tar de `private-files`/`public/uploads` se tomaron secuencialmente entre 19:28:47 y 19:28:52 UTC, **sin suspender escrituras**. `tar --compare` coincidió con los archivos vivos en el momento de la copia. El manifiesto no demuestra un punto transaccional común entre sistemas ni garantiza que no haya habido nuevas operaciones durante ese intervalo.

La copia nueva pasó las sumas SHA-256 y se restauró en otro contenedor temporal con red `none`, raíz de solo lectura y datos en `tmpfs`: 127 tablas de Formación, 65 de Reservas, 16 archivos privados y cero públicos. La comparación de una huella agregada por ruta y contenido entre el tar y los archivos extraídos coincidió para los 16 archivos, sin imprimir nombres ni contenidos. `pg_restore` omitió propietarios y privilegios a propósito y la extracción no reprodujo propietarios; estos elementos aún deben verificarse en una recuperación controlada. El contenedor fue destruido. Los datos fueron necesarios para ensayar los respaldos y no se añadieron al repositorio; `tmpfs` puede usar swap y no se acreditó borrado forense de swap.

Un primer intento de restaurar la nueva copia por montaje como usuario PostgreSQL falló por los permisos `0600`; el segundo transmitió los archivos desde el host autorizado por stdin y pasó sin relajar permisos. La comparación genérica de tar tras extracción no pasó como verificación de metadatos; la comparación independiente por ruta y contenido sí pasó. Los respaldos locales son comprimidos, no se ha demostrado cifrado, copia fuera del servidor, política de retención ni gestión de llaves.

## 2. Identidad de imágenes y límite de rollback

| Contenedor en ejecución | Imagen efectiva | Resultado de inspección del almacén local |
|---|---|---|
| `formacion_web` | `sha256:0fc2c5250b4c…` | Disponible; `APP_GIT_SHA=unknown`. |
| `formacion_strapi` | `sha256:aec3ce622a0d…` | `docker image inspect` no la encuentra; el tag local actual apunta a `sha256:888f20cd9206…`. |
| `reservas_web` | `sha256:61afa66cb521…` | Disponible. |
| `reservas_payment_retry_worker` | `sha256:4727dddd70bf…` | `docker image inspect` no la encuentra. |

El script del worker tiene el mismo SHA-256 en el worker, en el web y en el checkout: `5a4dbd2d5bf75c5fdbb83d49580e9923596eed7d68acb54ea35d0018f4002937`. Esto solo identifica ese archivo, no la imagen ni la compatibilidad integral. No se encontró un archivo de imagen correspondiente en la búsqueda acotada de `releases/` y `backups/`. Que un contenedor siga ejecutándose no demuestra que pueda recrearse su imagen; no se reinició ni exportó el contenedor, lo que podría incorporar secretos.

## 3. Procedimiento propuesto

1. Inventariar artefactos inmutables y su procedencia para web, Strapi y worker; reconstruir y validar un candidato compatible en staging si no existe el artefacto anterior. No atribuir un SHA Git sin pruebas.
2. Antes de cambiar nada, respaldar bases, archivos, configuración y referencias de eventos, verificar integridad y acordar una ventana de consistencia con responsables de pagos/reservas. No se presume que dos `pg_dump` secuenciales sean una transacción global.
3. Ensayar en entorno aislado: roles/permisos, propiedad y lectura de archivos, acceso autorizado, colas, reconciliación de órdenes/pagos/derechos/reservas y restauración de funciones. Registrar resultados, duración real, herramientas y puntos de recuperación.
4. En una reversión de código, impedir nuevas adquisiciones con flags, mantener lectura y cumplimiento de obligaciones anteriores, conservar eventos/snapshots y ejecutar conciliación idempotente. Si una versión anterior no entiende datos o eventos ya generados, preferir reparación hacia adelante.
5. Restaurar destructivamente una base productiva anterior no es rollback ordinario tras compras reales; requeriría decisión y procedimiento específicos para preservar o reconciliar obligaciones posteriores al backup.

## 4. Aún pendiente para el GO

- Definir y aprobar RPO, RTO, frecuencia y retención, responsables y ubicación segura/cifrada de copias; validar restauración fuera del mismo servidor.
- Demostrar consistencia o conciliación de DB–DB–archivos durante actividad y que permisos/propietarios pueden recuperarse sin revelar credenciales.
- Obtener o reconstruir y probar artefactos equivalentes para las dos imágenes no inspeccionables; verificar procedencia y compatibilidad del resto.
- Completar staging bilateral, regresión de compra/reserva y simulacro de rollback preservando obligaciones. La restauración técnica de dumps y archivos **no** autoriza implementación ni publicación por sí sola.

## 5. Candidato de worker ensayado de forma limitada

La imagen web disponible de Reservas `sha256:61afa66cb521c0de8283b2e720071faf6d32fd995d47bc0d1bfa885c03f4431e` contiene el mismo archivo de worker cuyo hash coincide con el proceso activo. En un contenedor con red `none`, sin montajes ni secretos productivos, [un ciclo del worker llamó correctamente un endpoint sintético local](evidencias/worker-candidato-sintetico.txt); el secreto ausente y uno incorrecto fueron rechazados. El [ejecutor](laboratorio/probar-worker-candidato.mjs) comprueba que solo existe loopback.

Esto identifica un **candidato para seguir ensayando**, no demuestra que la imagen web sea la misma imagen del worker activo ni que pueda sustituirlo en producción. Quedan pendientes comparación completa de dependencias y configuración, integración con la API y outbox reales en staging, reprocesamiento y conciliación con fallos, procedimiento y aprobación de despliegue/rollback. No se reinició ningún proceso productivo.

## 6. Guion de simulacro pendiente para recuperación completa

1. **Responsables y objetivos:** nombrar quien coordina y acepta recuperación; fijar RPO y RTO por servicio, plazo de soporte, método de cifrado, llaves separadas, retención y destino fuera del servidor. Definir desde qué momento se mide el incidente y qué pruebas habilitan reapertura.
2. **Punto de partida y corte:** identificar versión y digest de cada artefacto, esquema, configuración sin publicar secretos, posición de colas y comprobantes de ambas bases/archivos. Si no hay punto común, documentar diferencias de tiempo y preparar conciliación; no declarar que dos dumps secuenciales son coherentes por compartir carpeta.
3. **Restauración aislada:** en recursos nuevos y segregados, restaurar backups seleccionados, propietarios/roles/permisos mediante mecanismo seguro, archivos con sus metadatos y aplicaciones compatibles. Los endpoints de pago/correo deben ser sandbox/sink y el aislamiento a producción debe probarse antes de arrancar. Registrar cada error y tiempo.
4. **Cumplimiento de obligaciones:** comparar órdenes y pagos confirmados contra fuente autorizada de pasarela, eventos pendientes, concesiones/derechos, archivos, reservas, check-in y ajustes. Reprocesar solo eventos idempotentes y rastreables; los ambiguos van a revisión. Cotejar diferencias ocurridas después del backup; nunca descartarlas por restaurar un estado anterior.
5. **Aceptación y reversión:** probar lectura autorizada y denegada, integridad de archivos, disponibilidad, operación de colas y reconciliación; registrar el punto recuperable real y el tiempo hasta aceptación. En caso de incompatibilidad o resultado incierto, mantener bloqueadas nuevas compras y escalar reparación hacia adelante. Cualquier restauración o despliegue sobre producción requiere autorización específica y procedimiento adaptado al incidente.

El tiempo de 12 segundos medido en laboratorio solo cubre restauración de dumps y archivos; no incluye las verificaciones funcionales, reconciliación, aprobación ni puesta en servicio que forman parte del RTO que se acuerde.

## 7. Actualización: staging histórico no localizado

Los cinco volúmenes de staging que se habían inventariado no aparecen en Docker en la revisión final; se desconoce causa y contenido. [Comprobación](evidencias/volumenes-staging-ausentes.txt). Los respaldos de este informe corresponden a producción y no demuestran recuperar esos volúmenes anteriores. Infraestructura debe investigar y localizar copias pertinentes antes de proponer una restauración de staging.
