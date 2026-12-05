# 03 — Línea base de regresión y piloto

**Corte:** 2026-12-05, hora de Bogotá. Los resultados siguientes corresponden al código local identificado, no a una demostración de equivalencia con las imágenes productivas. Evidencia: [Formación](evidencias/tests-formacion.tap.txt), [Reservas](evidencias/tests-reservas.tap.txt), [PostgreSQL temporal](evidencias/tests-reservas-postgresql-temporal.tap.txt). Son extractos de nombres y resultados TAP, no logs íntegros de aplicación.

## 1. Ejecuciones nuevas

| Prueba | Revisión / aislamiento | Resultado |
|---|---|---|
| Formación `node --test tests/*.test.mjs` | `4339c5cc294634fbfbd919c6afb366d87c07b448`; Node 26.14.0 de la imagen local `negocio-formacion_app`; copia creada con `git archive`, red Docker `none`, código y dependencias solo lectura, caché Vite y `/tmp` temporales | **211 aprobadas; 0 fallos; 0 omitidas.** Tiempo Node: 43,996 s. Inicio 18:48:34 UTC; fin 18:49:20 UTC; salida 0. |
| Reservas misma suite | `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`; `node:22-alpine` Node 22.23.5; mismo aislamiento, con `node_modules` de Strapi montado en solo lectura | **150 aprobadas; 0 fallos; 3 omitidas de 153.** Tiempo Node: 111,304 s. Inicio 18:50:57 UTC; fin 18:52:50 UTC; salida 0. |
| Carrera de intentos con PostgreSQL | Mismo commit de Reservas; PostgreSQL 16 Alpine nuevo, base `kh11e_test` vacía en `tmpfs`, sin red exterior ni volúmenes productivos; cliente comparte solo su espacio de red aislado | **1 aprobada, 1 omitida**; 11,196 s; inicio 18:51:45 UTC, fin 18:51:59 UTC; salida 0. El test aprobado crea y elimina su propio esquema sintético; no ejecuta migraciones de aplicación. El contenedor temporal se detuvo al terminar. |
| Colisión de identificador de evento | Función pura de Reservas, dos líneas/componentes sintéticos con igual referencia, transacción y target | Ambos `eventId` son iguales. [Prueba reproducible](evidencias/prueba-colision-eventos.mjs). No se afirma que una orden real esté afectada. |

La suite normal de Reservas omite: integración de outbox con Strapi/PostgreSQL, carrera con PostgreSQL y carrera con Strapi real. La segunda se ejecutó después con PostgreSQL temporal; siguen pendientes **dos escenarios distintos**, ambos con Strapi real aislado. No se inició Strapi de integración porque su arranque podría ejecutar migraciones estructurales, prohibidas en esta orden. No se probaron garantías de ledger ni agenda KH-11, que aún no existen.

Las ejecuciones fijaron `--test-concurrency=2 --test-timeout=60000`, código de `git archive` montado `:ro`, dependencias existentes del servidor `:ro`, procesos como usuario sin privilegios, sin capacidades adicionales, límite de CPU/memoria y sin red externa. La caché temporal de Vite y `/tmp` eran escribibles. Las dependencias preinstaladas se usaron como están; **no** se verificó su integridad frente al lockfile ni se hizo instalación limpia, por lo que la reproducibilidad con dependencias exactas sigue pendiente. Los contenedores de prueba se eliminaron.

Hubo dos intentos preparatorios no válidos: primero Docker no pudo crear el punto de montaje anidado de `node_modules` en una raíz de solo lectura; después una caché Vite de solo lectura provocó `EROFS`, y el cliente de pruebas sin el `node_modules` de Strapi no pudo cargar `pg`. Se corrigieron únicamente los montajes del laboratorio, no el código ni los servicios. No se clasifican esos fallos de preparación como defectos productivos; sus suites repetidas son las de la tabla.

## 2. Estado del piloto anterior

| Recorrido | Evidencia actual o histórica | Estado |
|---|---|---|
| Descubrimiento / ficha | GET público actual sin filtros: `total=34`, `totalCatalogo=34`; las cinco ofertas piloto siguen marcadas adquiribles. Informe del 4 de diciembre: 42 fichas, 5 adquiribles. | Observado en lectura; investigar la diferencia de 8 sin asumir borrado. |
| Adquisición / pago | El acta del 3 de diciembre y los gates KH-03 describen pruebas de staging anteriores y Wompi Sandbox. La suite actual incluye pruebas unitarias y mocks. | No se realizó compra real ni aceptación bilateral nueva del recorrido. |
| Activación / SSO | Existen pruebas de código aprobadas y antecedente de adquisición gratuita en staging. | No se verificó una activación de extremo a extremo con la imagen actual ni se invocaron webhooks reales. |
| Descarga | GET anónimo de los dos activos piloto devolvió **401** en el servicio activo. El acta histórica reporta descarga autenticada y conservación de versión anterior en staging. | Negativa anónima verificada; descarga autorizada y hash del archivo actual no repetidos. |
| Reserva presencial / capacidad | GET público de disponibilidad: Café 17-ene-2027 09:00–12:00, 10 plazas disponibles; ficha Formación 09:00–13:00, cupo 10. Naturaleza 16-ene-2027 08:00–11:00 y 12:00–15:00, 12 disponibles en cada una; ficha 08:00–15:00, cupo 12. Horas de Colombia. | Discrepancia de Café confirmada; capacidad compartida de Naturaleza no demostrada. No se reservó cupo. |
| Check-in | Hay tests y evidencia histórica KH-06, no un check-in de la versión desplegada actual. | Pendiente en staging con identidad y datos sintéticos. |
| Revocación / devolución | Hay pruebas unitarias y antecedentes de staging; el código tiene varias rutas. | Pendiente matriz bilateral de revocación, cancelación y devolución. No se modificó ningún derecho. |
| Escuela BioCorral | El seguimiento histórico señala que falta la navegación autenticada y descarga con permisos. | No revalidado en esta orden. |

Los GET de agenda muestran valores disponibles y condiciones del instante, no una prueba de serialización ni promesa de capacidad futura. La prueba Playwright completa se omitió: el helper por defecto `.tmp-ux/run-preview.sh` usa variables del contenedor productivo y endpoints/archivos activos. Debe prepararse un staging bilateral aislado con correo sink, pago sandbox, datos sintéticos y pruebas negativas de aislamiento. Los valores reportados en actas históricas no son una prueba nueva.

## 3. Actualización de regresión sintética

Después del corte anterior el usuario autorizó únicamente las inicializaciones y migraciones existentes en bases sintéticas efímeras y aisladas. Se completaron por separado los dos escenarios que estaban pendientes: [outbox en Strapi/PostgreSQL y carrera HTTP contra Strapi/PostgreSQL](evidencias/tests-reservas-strapi-postgresql.tap.txt), cada uno con **1 aprobado, 0 fallos y 0 omitidos**. Junto con la carrera PostgreSQL ya probada, los tres casos omitidos en la suite original tienen ahora una ejecución separada aprobada; no debe sumarse ese resultado a la suite como si se hubiera repetido completa sin omisiones.

En [Formación sintética](evidencias/tests-formacion-staging-sintetico.txt) pasaron SSO, adquisición gratuita, denegación anónima, descarga íntegra autorizada, revocación firmada y denegación posterior. Reservas fue simulado en esa ejecución; no prueba pago ni todo el piloto bilateral. Se compiló Astro de Formación sin red y los 135 archivos versionados `strapi/src` y `strapi/config` coincidieron con la imagen disponible usada en la prueba; esto no establece equivalencia con la imagen de Strapi que está ejecutándose en producción. Las dependencias locales montadas en lectura no se verificaron contra lockfiles.

## 4. Regresión bilateral sintética posterior

Con las dos aplicaciones Astro y ambos Strapi, PostgreSQL y Redis ejecutándose en el laboratorio efímero sin red externa, se aprobaron creación sintética de identidad en Reservas, SSO firmado de prueba, adquisición gratuita y descarga autorizada, denegación anónima y posterior a revocación, consulta de disponibilidad, reserva presencial entre Formación y Reservas y check-in repetido idempotente. [Evidencia y límites](evidencias/tests-bilateral-sintetico.txt); [script reproducible](laboratorio/ejecutar-regresion-bilateral.sh), que exige `KH11_AUTORIZACION_LAB=si`.

El conductor ejecutó directamente la sincronización de un recurso sintético hacia la API real de Reservas y generó solicitudes firmadas SSO y de revocación; no acredita que Reservas emita automáticamente esas solicitudes ni el funcionamiento completo de su outbox. El primer fixture de identidad usó un valor de `origen` fuera del enum y recibió 500; se corrigió solo el dato de prueba y la ejecución posterior pasó. No se hicieron pagos, no se usó Wompi Sandbox y no se verificaron las dependencias frente a los lockfiles; los recursos y fechas no son el piloto real.

## 5. Comparación parcial de dependencias

Se compararon los metadatos de los lockfiles con los metadatos instalados y los manifiestos físicos de Formación Astro, Reservas Astro y Reservas Strapi: [agregados](evidencias/dependencias-metadatos.txt), [verificador](laboratorio/comprobar-dependencias.py). No hay paquetes instalados adicionales al lock, faltantes obligatorios ni diferencias de versión/integridad declarada o de versión de manifiesto. Los faltantes son paquetes marcados opcionales. Esta comparación **no recalcula la integridad de cada archivo**, no acredita una instalación limpia y no cubre las dependencias de la imagen Strapi de Formación; por tanto reduce incertidumbre, pero no completa la verificación de dependencias requerida por el gate.

## 6. Conteo editorial de contraste

Una consulta agregada y de solo lectura [registrada](evidencias/preflight-catalogo.txt) encontró 34 documentos con estado editorial `publicado`, ocho `retirado` y uno `archivado`, sin documentos con estados editoriales diferentes entre filas. No demuestra correspondencia individual con las 34 fichas actuales o las 42 históricas; producto debe investigar el historial y motivo del retiro.
