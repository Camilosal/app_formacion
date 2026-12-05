# Plan revisable: Strapi y regresión en laboratorio efímero

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](../evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida; no se recrearán automáticamente los entornos parciales.

> **Actualización:** el usuario autorizó las migraciones existentes solo en bases sintéticas efímeras. Los cinco volúmenes de staging inventariados anteriormente no se encontraron en el control final; la causa es desconocida. [Evidencia](../evidencias/volumenes-staging-ausentes.txt).

**Estado:** preparado conceptualmente; no autorizado ni ejecutado. La orden previa prohíbe migraciones estructurales. Este plan requiere que el responsable autorice explícitamente una excepción **solo para bases sintéticas nuevas y aisladas**, antes de arrancar Strapi o ejecutar migraciones. No equivale al GO de KH-11.1.

## 1. Base comprobada

[`docker-compose.aislamiento.yml`](docker-compose.aislamiento.yml) y [`verificar-aislamiento.sh`](verificar-aislamiento.sh) levantan y destruyen dos PostgreSQL y dos Redis vacíos en una misma red de laboratorio `none`: no se publican puertos ni se montan volúmenes de producción. La [prueba negativa](../evidencias/aislamiento-infra-kh11.txt) comprobó que los cuatro servicios productivos inspeccionados no eran enrutables. Este laboratorio no incluye aplicaciones ni es un staging bilateral funcional.

Reservas se prepara desde `git archive 663a82d453acd92f88fde7f4ae9ace4a480b5ad7`, sin archivos no versionados y con dependencias locales montadas en solo lectura. Se compiló su Strapi con `tsc -p strapi/tsconfig.json` en un contenedor Node 22 sin red y con salida en un directorio temporal, código de salida 0. Formación se fija en `4339c5cc294634fbfbd919c6afb366d87c07b448` y Node 26. La compilación no prueba integridad de dependencias ni equivalencia con imágenes productivas.

## 2. Trabajo que solicita autorización

1. Levantar un nuevo laboratorio con la configuración anterior, bases cuyo nombre contiene `test`, `tmpfs` vacío y sin conectividad ni rutas de producción. Verificar la red y mounts nuevamente antes de iniciar los procesos de aplicación.
2. Arrancar Strapi de Reservas desde la compilación de su commit congelado y su DB de prueba; el arranque ejecuta sincronización de esquema/migraciones automáticamente. Las migraciones de usuario presentes en `strapi/database/migrations` son `20261120000100-preflight-payment-uniqueness.js`, `20261124000100-preflight-wompi-transaction-uniqueness.js` y `20261125000100-ensure-wompi-transaction-unique-index.js`, además de inicialización/migraciones internas de Strapi. Revisar sus efectos y registrar resultados antes de ejecutarlas. Nunca apuntar a los volúmenes de staging retenidos o a `sostenibilidad_db`.
3. Ejecutar `tests/pago-evento-postgres.test.mjs` con `RESERVAS_TEST_DATABASE_URL` apuntando únicamente a `127.0.0.1:15433/kh11_reservas_test` desde el namespace del laboratorio. El test crea y elimina fixtures y triggers de prueba. Registrar salida sin valores sensibles.
4. Preparar Strapi HTTP de prueba y un token efímero exclusivamente sintético para la segunda prueba `tests/payment-intents-api-postgres.test.mjs`; `RESERVAS_TEST_STRAPI_URL` debe resolver a `127.0.0.1` en el mismo namespace y el token nunca se imprime ni se guarda en el repositorio. **No ejecutar** `strapi/scripts/provision-staging-token.js` contra un servicio existente: revoca tokens `full-access` y emite el token generado por consola. Preparar un mecanismo de token específico para la base efímera y destruirlo junto con el laboratorio.
5. Para el staging bilateral completo, inicializar Formación solo en una segunda base sintética y arrancar aplicaciones/servicios de prueba en el mismo ámbito aislado con credenciales y datos sintéticos. Mientras la red siga en `none`, utilizar una pasarela simulada; una prueba contra Wompi Sandbox real exige una configuración de salida independiente, restringida y verificada, aún no diseñada ni autorizada.
6. Ejecutar regresión bilateral y recorridos descritos en [03](../03-linea-base-regresion.md); si la configuración de una prueba busca un host no local o requiere un volumen externo, se detiene. No interpretar una prueba mock como verificación de pasarela real.
7. Capturar únicamente totales, casos y errores sanitizados, luego eliminar solo contenedores, `tmpfs` y credenciales generados para este laboratorio. No eliminar ni inspeccionar datos de los cinco volúmenes de staging anteriores.

## 3. Límites previos al GO

La autorización de esta prueba no aprueba el ADR, no autoriza implementación KH-11.1, no autoriza migraciones o despliegue en producción, ni autoriza pagos reales. El laboratorio debe poder reproducirse y auditarse con sus propios scripts y fallar de forma cerrada si no puede demostrar aislamiento. El alcance integral exige también sesiones sintéticas, archivos de prueba, correo sink y el tratamiento de discrepancias del piloto y del inbox.

## 4. Actualización posterior: autorización y ejecución sintética

El usuario autorizó expresamente **solo** inicializar y ejecutar las migraciones existentes de Strapi en bases nuevas, sintéticas, efímeras y sin red hacia producción. Esta actualización prevalece sobre el estado previo «no autorizado» de la cabecera; no cambia sus demás límites.

Con el aislamiento comprobado antes de arrancar Strapi, los dos casos pendientes de Reservas pasaron por separado: [outbox con Strapi/PostgreSQL y carrera del endpoint con Strapi HTTP/PostgreSQL](../evidencias/tests-reservas-strapi-postgresql.tap.txt), cada uno con 1 aprobado, 0 fallos y 0 omitidos. La inicialización de Formación en su segunda DB sintética permitió pasar [SSO, adquisición gratuita, archivo autorizado y revocación](../evidencias/tests-formacion-staging-sintetico.txt), con Reservas simulado. Los scripts del laboratorio fijan los commits y comprueban el nombre de las DB, red y montajes; la autorización no alcanza a las DB o volúmenes preexistentes, ni a producción, ventas, despliegue o aprobación del ADR.

## 5. Actualización: estado de los volúmenes preexistentes

Una comprobación posterior no encontró en Docker los cinco volúmenes de staging que se habían inventariado antes. [Registro](../evidencias/volumenes-staging-ausentes.txt). La causa no se pudo determinar; las menciones anteriores a volúmenes retenidos son históricas y no deben interpretarse como evidencia de que siguen presentes. La autorización del laboratorio nunca incluyó su borrado o restauración.
