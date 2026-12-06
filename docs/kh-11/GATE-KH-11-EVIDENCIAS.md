# Evidencias del gate KH-11

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Corte:** 2026-12-05, Colombia. Esta bitácora registra alcance y medios reproducibles, no una aprobación. [Gate de entrada](GATE-ENTRADA-KH11.md) · [Informe del entorno](02-reconciliacion-entorno-efectivo.md) · [Resultados de regresión](03-linea-base-regresion.md).

## E-01 — Procedencia documental

| Archivo rector preexistente | SHA-256 al inicio de KH-11.0-E |
|---|---|
| [ADR-009 v0.2.0](../kh-00/adr/ADR-009-ADR-009-acompanamiento-especializado-y-transferencia-conocimiento-aplicado.md) | `ee9919f4c2156fe2215ca962a3f7b46aadc60e942b722f66d2097efb5c036f58` |
| [Plan maestro y backlog v0.2.0](KH-11-Plan-maestro-y-backlog-v0.2.0.md) | `bc9e1bcd74c1f78dd938230a67031fa0180b45f6f64cc3be88b0a60e012d141b` |
| [Informe bilateral v0.2.0](KH-11.0-Informe-reconciliacion-v0.2.0.md) | `2732f38d68e539a36ff6d9c2f239433893352e78346ab0d980f875230a2d1700` |

Los tres estaban sin seguimiento; no se renombraron ni reescribieron. `01-informe-reconciliacion-arquitectonica.md` es índice a la versión original, no otra copia ni una revisión aprobada. Las referencias internas nuevas se comprobaron localmente; las referencias externas y contenido de URLs cambiantes no se consideran validadas por ello.

## E-02 — Git y alcance

- Formación: base auditada `176b7f327b0906fd0a9d72d39b9876f53d987b95`, `HEAD` observado `4339c5cc294634fbfbd919c6afb366d87c07b448`. La base es ancestro; tres commits de UI posteriores. Al inicio, únicamente los tres documentos rectores sin seguimiento. Referencia `origin/main` almacenada localmente: `176b7f3`.
- Reservas: base y `HEAD` `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`; limpio. Referencia `origin/main` almacenada localmente coincide. No se hizo `fetch`.
- Comandos de comprobación: `git status --short --branch --untracked-files=all`, `git log`, `git branch -avv --no-abbrev`, `git tag -l`, `git merge-base --is-ancestor BASE HEAD`, `git diff --stat BASE HEAD` y revisión de los archivos afectados. No se ejecutaron operaciones Git destructivas.

## E-03 — Infraestructura y configuración

`docker ps -a`, inspección Docker filtrada a imagen/ID, salud, redes, montajes, nombres de variables y etiquetas de revisión; lectura de claves relevantes del Compose central sin imprimir valores de ambiente; `nproc`, `free -h`, `df -h` y medición puntual `docker stats --no-stream`. Los resultados relevantes y las rutas de volúmenes figuran en [02](02-reconciliacion-entorno-efectivo.md#2-infraestructura-observada). Se distinguen el ID que realmente ejecuta cada contenedor y la etiqueta actual: especialmente Formación Strapi y el worker de Reservas. Ausencia de etiqueta de commit no demuestra que la aplicación sirva un commit específico.

El contenedor temporal PostgreSQL se ejecutó con red `none` y datos en `tmpfs`; no se utilizó montaje de producción y se detuvo. Ningún contenedor productivo fue reiniciado o modificado.

## E-04 — Metadatos PostgreSQL de solo lectura

- [SQL de catálogos](evidencias/consulta-metadatos.sql).
- [Formación: tablas, columnas, restricciones, índices, extensiones y migraciones](evidencias/metadatos-postgresql-formacion.json).
- [Reservas: los mismos metadatos](evidencias/metadatos-postgresql-reservas.json).

Reproducción en este servidor, mediante un rol con acceso a metadatos, sin imprimir ni copiar credenciales:

```bash
docker exec -i sostenibilidad_db sh -c \
  'PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=5000" exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" -A -t' \
  sh formacion < docs/kh-11/evidencias/consulta-metadatos.sql
# Sustituir solo el último argumento formacion por reservas para la segunda base.
```

El JSON consigna `transaction_read_only=on` y fecha de captura. Se consultaron catálogos y nombres/fechas de `strapi_migrations` y `strapi_migrations_internal`, no filas de negocio. Se verificaron los índices de `pagos`, `pago_eventos`, `concesiones_acceso` y `eventos_inbox`, y la ausencia de exclusiones físicas en el inventario. La existencia de tablas y columnas no equivale a demostrar contenido, corrección de todo el esquema o comportamiento bajo concurrencia.

## E-05 — Hallazgos y nueva evidencia

La matriz H-01–H-15 y N-01–N-06, con enlaces al código local y límites, figura en [02](02-reconciliacion-entorno-efectivo.md#4-h-01h-15-frente-al-checkout-efectivo-y-la-db). [Prueba sintética de colisión](evidencias/prueba-colision-eventos.mjs): `node docs/kh-11/evidencias/prueba-colision-eventos.mjs`; se ejecutó con Reservas en `663a82d` y el SHA-256 de `src/lib/formacion-outbox-core.mjs` fue `7d88801b428e5aeaf279f44d9f4feafa92c2ed1cf4e39009323b039c6da6c5f9`. Las identidades utilizadas son sintéticas. Un único `eventId` para dos líneas muestra una limitación de granularidad en la función; no muestra un incidente real.

## E-06 — Regresión y entorno de prueba

| Registro reducido de resultados | Resumen |
|---|---|
| [Formación TAP](evidencias/tests-formacion.tap.txt) | 211 aprobados, 0 fallos/omitidos; 43.996 ms. |
| [Reservas TAP](evidencias/tests-reservas.tap.txt) | 150 aprobados, 0 fallos, 3 omitidos; 111.304 ms. |
| [Carrera PostgreSQL temporal TAP](evidencias/tests-reservas-postgresql-temporal.tap.txt) | 1 aprobado, 1 omitido; 11.196 ms. |

Se usó `git archive` del SHA indicado, ejecución con `node --test --test-reporter=tap --test-concurrency=2 --test-timeout=60000 tests/*.test.mjs`, imagen local de Node 26 de Formación o `node:22-alpine` para Reservas, red `none`, raíz/código/dependencias de solo lectura, caché Vite y `/tmp` temporales, sin secretos del servicio. La prueba adicional se limitó al archivo `tests/payment-intents-api-postgres.test.mjs` y compartió exclusivamente el espacio de red del PostgreSQL temporal. Los archivos TAP conservan subpruebas y totales; se omitieron logs de aplicación para no publicar datos accesorios. Node modules provenían de los checkouts, montados en lectura; no se certificó su integridad ni instalación limpia.

E2E de navegador y los dos escenarios con Strapi real no se ejecutaron. La suite con Strapi puede ejecutar migraciones automáticas al iniciar y necesita autorización y laboratorio aislado antes de repetirse. Los fallos de montaje de los primeros intentos y su resolución están descritos en [03](03-linea-base-regresion.md#1-ejecuciones-nuevas).

## E-07 — Piloto, verificación en lectura

GET interno al endpoint público `/api/public/recursos?limit=100` del contenedor de Formación: 34 elementos totales y 5 ofertas piloto adquiribles, frente a las 42 fichas del corte histórico. Las consultas de ficha y `/api/checkout/disponibilidad` confirmaron los horarios/cupos de [03](03-linea-base-regresion.md#2-estado-del-piloto-anterior). Las descargas piloto rechazaron acceso anónimo con 401. Solo se extrajeron totales, estados y franjas públicas; no sesiones, clientes, pagos ni transacciones reales. Esto no sustituye pruebas autorizadas de compra sandbox, descarga autenticada, reserva, check-in ni revocación.

## E-08 — Respaldo y operación

Se observaron por nombre, tamaño y fecha los dumps `formacion.dump` y `reservas.dump` en `backups/pre-v3.2-202612051620/`. No se abrieron ni se restauraron; no hay evidencia nueva de integridad, consistencia conjunta o RPO/RTO. El [gate](GATE-ENTRADA-KH11.md#5-ramas-despliegue-y-rollback-propuestos) enumera las condiciones a demostrar antes de implementar y limita el rollback a preservar obligaciones existentes.

## E-09 — Comprobaciones finales de referencias y recursos retenidos

Se verificaron 69 destinos Markdown relativos entre el ADR, los rectores y los documentos de esta carpeta: ninguno faltante; cinco anclas Markdown locales comprobadas, sin diferencias. Las URL externas no se probaron. Al cerrar, los SHA-256 de E-01 seguían coincidiendo; Reservas permanecía limpio. Los archivos KH-11 y el ADR estaban sin seguimiento de Git, por lo que deben incorporarse al control de versiones mediante el proceso del proyecto.

`docker volume ls` identificó cinco volúmenes nombrados de staging, listados en [02](02-reconciliacion-entorno-efectivo.md#9-recursos-de-staging-retenidos-nulabilidad-y-gobierno); `docker network ls` y `docker ps -a` no mostraron redes ni contenedores de staging de Formación/Reservas en el corte. No se inspeccionó ni alteró el contenido de los volúmenes. Se verificó también que el protocolo `Centro_Mando_IA.md`, referido por la política global, no estaba en la ruta indicada ni apareció con `find` hasta profundidad tres bajo el directorio de negocio.

La revisión final, tras incorporar los enlaces de este complemento, cubrió **71 destinos relativos y siete anclas locales**, sin errores; los tres hashes rectores y la limpieza de Reservas se volvieron a comprobar.

## E-10 — Avance posterior: pruebas sintéticas, integridad y recuperación

- [Plan y autorización sintética](laboratorio/PLAN-STRAPI-Y-REGRESION.md#4-actualización-posterior-autorización-y-ejecución-sintética); [dos pruebas Reservas con Strapi/PostgreSQL](evidencias/tests-reservas-strapi-postgresql.tap.txt); [regresión Formación con Reservas simulado](evidencias/tests-formacion-staging-sintetico.txt). Las pruebas pendientes históricas de E-06 ya se ejecutaron en esos laboratorios; el resultado de E-06 se conserva como corte anterior.
- [Preflight agregado de integridad](evidencias/preflight-integridad-agregados.txt), con [SQL Formación](evidencias/preflight-inbox.sql) y [SQL Reservas](evidencias/preflight-reservas.sql). Las consultas solo muestran conteos y no prueban garantías futuras de concurrencia.
- [Respaldo y restauración](08-recuperacion-y-rollback.md) y [evidencia resumida](evidencias/recuperacion-kh11.txt): reemplazan la afirmación histórica de E-08 de que no se habían restaurado dumps. La restauración nueva no satisface, por sí sola, consistencia conjunta, permisos, RPO/RTO ni recuperación fuera del servidor.
- [Acta de solicitud](09-acta-solicitud-go.md): estado vigente, decisiones y bloqueos. Diseños y ADR siguen sin aprobación; el ensayo no autoriza producción ni venta.

## E-11 — Regresión bilateral sintética

[Resultado resumido](evidencias/tests-bilateral-sintetico.txt) y [ejecutor reproducible](laboratorio/ejecutar-regresion-bilateral.sh). Ambos CMS y ambas aplicaciones arrancaron con bases sintéticas aisladas; se probaron disponibilidad, reserva real entre ambas aplicaciones y check-in idempotente. Las solicitudes de sincronización, SSO y revocación fueron generadas por el conductor; no se probó Wompi Sandbox ni el outbox completo. La ejecución salió 0, destruyó únicamente sus contenedores y bases efímeras, y dejó íntegros los volúmenes anteriores.

## E-12 — Metadatos de dependencias

[Agregados](evidencias/dependencias-metadatos.txt) y [verificador](laboratorio/comprobar-dependencias.py). No se encontraron diferencias en las versiones/integridades declaradas de paquetes instalados frente al lock ni faltantes obligatorios en los tres árboles examinados; no se verificó la integridad real de sus archivos ni el árbol de la imagen Strapi de Formación.

## E-13 — Candidato de worker en aislamiento

[Resultado](evidencias/worker-candidato-sintetico.txt) y [controlador](laboratorio/probar-worker-candidato.mjs): la imagen web disponible ejecutó un ciclo del worker hacia un endpoint sintético y rechazó credenciales ausentes o inválidas, con red `none`. Es prueba acotada, no equivalencia con la imagen activa ni recuperación del outbox productivo.

## E-14 — Discrepancia posterior de volúmenes de staging

Los cinco nombres listados en E-09 y [02](02-reconciliacion-entorno-efectivo.md#9-recursos-de-staging-retenidos-nulabilidad-y-gobierno) no aparecen en Docker en el corte posterior ni existen sus directorios bajo el almacén del daemon. [Comprobación y límites](evidencias/volumenes-staging-ausentes.txt). El histórico E-09 refleja el inventario previo; la frase de E-11 sobre que quedaron íntegros no está demostrada y queda expresamente rectificada. Se desconoce causa y contenido; la revisión de scripts no basta para descartarla. No se recrearon ni se atribuyó una restauración de producción a ellos.

## E-15 — Conteo editorial de contraste

[Consulta de solo lectura](evidencias/preflight-catalogo.sql) y [agregados](evidencias/preflight-catalogo.txt): 34 documentos con estado editorial `publicado`, ocho `retirado`, uno `archivado` y cero con estados distintos entre filas del mismo documento. No se imprimieron identificadores y no se estableció correspondencia con los recuentos históricos de fichas.


## E-16 — Revalidación posterior al despliegue (`KH-11.10-R1`, `2026-12-06`)

- **Trazabilidad bilateral:** Formación evaluado sobre `4727fa0b5ba2079eeb8b804c27811285b433ee55` / `5a762f1b1876267c53a6ea9e7af8f968c760a57e` (`main...origin/main`); Reservas sincronizado desde `663a82d` hasta `e376a07d55853572879eca042421606b5a2d6d37` y endurecido en `e4164a4e44f09941de23d4823041fcd34a680ce1` (`main...origin/main`). Detalle completo en [18-auditoria-independiente-kh11.md](18-auditoria-independiente-kh11.md), [19-correcciones-kh11-10-r1.md](19-correcciones-kh11-10-r1.md) y [20-acta-revalidacion-bilateral.md](20-acta-revalidacion-bilateral.md).
- **Reservas (`e4164a4`):** `npm run build` exitoso (`14.20s`); suite KH-11 (`tests/kh11*.test.mjs`): `13/13` aprobadas (incluye [`kh11-r1-reservas-auth.test.mjs`](../../../app_reservas/tests/kh11-r1-reservas-auth.test.mjs) sobre HMAC y controlador real); suite completa `tests/*.test.mjs`: `166` aprobadas, `0` fallos, `3` omitidas (`payment-intents-api-postgres.test.mjs` sin PostgreSQL activo).
- **Formación:** `npm run build` exitoso (`9.13s`); pruebas HTTP reales [`tests/kh11-r1-hardening-endpoints.test.mjs`](../../tests/kh11-r1-hardening-endpoints.test.mjs) sobre `dist/server/entry.mjs`: `4/4` aprobadas; suite completa `--test-concurrency=2 tests/*.test.mjs`: `323/323` aprobadas, `0` fallos, `0` omitidas (incluye Playwright de Studio y Portal UX y regresión comercial/pedagógica).
- **Estado productivo:** sin cambios aplicados en contenedores en ejecución ni en `.env`/`docker-compose.yml`; recomendación **`GO CONDICIONADO`** sujeto a autorización separada para reconstrucción en producción.


## E-17 — Evidencias Gate G4 / Adenda KH-11.10-R1 (`2026-12-06`)

- **Cobertura de matriz V-01 a V-13:** todos los hallazgos P0 y P1 (`V-01` a `V-13`) cerrados en fuente y verificados mediante pruebas reales HTTP/Controlador/Chromium; matriz completa y hashes efectivos de contenedores documentados en [`18-auditoria-independiente-kh11.md`](18-auditoria-independiente-kh11.md#4-actualización-adenda-kh-1110-r1--correspondencia-de-imágenes-desplegadas-y-matriz-v-01-a-v-13).
- **Reservas (`3f3feda74bbf6719fc4281ea8a9397f0323f305e`):** `npm run build` (`6.94s`); `tests/kh11*.test.mjs`: `15/15` aprobadas (`kh11-r1-adenda-reservas.test.mjs` valida >500 conflictos temporales sin truncamiento, los 7 eventos durables con recuperación tras caída, `kh11-reconciliacion.ts` con liquidación idempotente, exclusión de pendientes, fases de devolución y fallo explícito `502`); suite completa `tests/*.test.mjs`: `168` aprobadas, `0` fallos, `3` omitidas de PostgreSQL (`47275ms`).
- **Formación:** `npm run build` (`7.51s`); `kh11-r1-adenda-events-availability.test.mjs` + `kh11-r1-adenda-playwright.test.mjs`: `3/3` aprobadas (`23786ms`, incluye reinicio del proceso `dist/server/entry.mjs` y flujo Chromium real con `usr:ana`, `esp:camila` y aislamiento de `usr:beto`); suite completa `--test-concurrency=2 tests/*.test.mjs`: `326/326` aprobadas (`7` suites), `0` fallos, `0` omitidas (`95967ms`).
- **Producción:** sin reconstrucción de contenedores, sin compras reales ni activación pública con Wompi Sandbox. Despliegue correctivo sujeto a autorización separada.
