# KH-13.0-E — Línea base de regresión

**Corte:** 2026-12-06, hora de Bogotá. **Resultado:** builds de ambas aplicaciones PASS; regresión unitaria y HTTP aislada mayoritariamente PASS; dos escenarios de Strapi/PostgreSQL y cuatro suites de navegador permanecen BLOCKED. Ninguno de los 54 casos futuros de KH-13 fue ejecutado. Los resultados son de laboratorio, no certifican imágenes, datos ni operación de producción.

## 1. Entorno y procedencia

- Formación: `39ff2032198f1b223e1f5224f5eaa29ece592386` (`git archive HEAD`; código rastreado sin cambios locales); lock SHA-256 `7855f86dbe1205058b442686be4de8d6fb3f6da7c7622f5ba266aa4fc04048bd`; Node 26.14.0 mediante imagen local `sha256:24123d2c93f3a42514f38024dae7b30fad077f9651bd1084e8ee2706e276f50e`.
- Reservas: `10b181579f579980d75f821c4cc15683b5dd364d` (`git archive HEAD`); lock SHA-256 `0950b63d9b66beb936da8a0d6f29e9a9924e7bcadf1966a3e1800bab2c3f9f5f`; Node 22.23.5 mediante imagen local `sha256:ea86ef3e93ddd651ce8a0ed751ee4cf95f988a1f371a80ec7d09ddf655773b7d`.
- Directorio temporal `/tmp/kh13-regresion-wUOdxQ`, copias de dependencias instaladas; `strapi/node_modules` de Reservas montado solo lectura. No se ejecutó `npm install` ni se verificó que el contenido instalado sea una reproducción limpia de los lockfiles: repetir con artefactos auditados para una línea base totalmente hermética.
- Contenedores efímeros sin red externa (`--network none`), raíz de solo lectura, capacidades eliminadas, `no-new-privileges`, usuario sin privilegios, `/tmp` y copias de código desechables. `env -i` con `PATH`, `HOME`, `TMPDIR`, `CI`, `TZ` y `FORCE_COLOR`; los builds recibieron únicamente `APP_URL` de loopback. No se heredaron credenciales ni se montaron datos persistentes. Los harness HTTP crearon mocks locales de Strapi, Reservas, Redis, SMTP y Qdrant; las menciones a «correo real» en un nombre de prueba se refieren al protocolo hacia el mock local, no a un envío externo.
- La prueba PostgreSQL adicional usó `postgres:16-alpine`, base `kh13_test` sintética en `tmpfs`, `--network none`, sin puertos ni volúmenes persistentes; el test runner compartió solo su namespace de red. Creó y eliminó tablas/índices sintéticos de prueba; no ejecutó migración ni cargó datos reales. El contenedor se detuvo al finalizar. Dos tests que arrancan o requieren Strapi real siguieron omitidos: no se inicializó el CMS con sincronización de esquemas/migraciones en esta orden.
- Evidencias en [evidencias/](evidencias/) son salidas sanitizadas (se eliminó color y se redactaron posibles valores sensibles); no son bytes idénticos al log temporal. Sus SHA se registran más abajo. Los logs temporales no deben tratarse como respaldo permanente.

## 2. Ejecuciones y resultados

| ID | Cwd en copia; comando dentro del contenedor | Resultado | Evidencia |
|---|---|---|---|
| R-01 | Formación; `node --test --test-concurrency=2 tests/*.test.mjs` antes de compilar | **PASS parcial:** 322 pruebas, 322 pass, 0 fail. Ocho suites no ejecutadas: siete requerían `dist/server/entry.mjs` y una Chromium. El resumen de Node indica `skipped 0` porque no contabiliza los tests anidados de suites omitidas; los nombres aparecen en el log. | [Formación unitarias](evidencias/formacion-tests-r2.log.txt) |
| R-02 | Formación; `npm run build` con `APP_URL=http://127.0.0.1:4321` | **PASS**, código 0. Advertencias previas de opciones Vite/esbuild deprecadas; no son errores de build. | [Build Formación](evidencias/formacion-build.log.txt) |
| R-03 | Formación compilada; `node --test --test-concurrency=2 tests/e2e-integrations.test.mjs tests/e2e-recurso-lifecycle.test.mjs tests/kh11-r1-hardening-endpoints.test.mjs` | **PASS**, 10 pruebas, 0 fail. HTTP/SMTP/Redis/Qdrant simulados localmente; incluye autorización, ledger, agenda y saga. | [HTTP Formación](evidencias/formacion-http.log.txt) |
| R-04 | Formación compilada; `node --test tests/kh11-r1-adenda-events-availability.test.mjs` | **PASS**, 2 pruebas, 0 fail: disponibilidad/bloqueos y evento/reinicio en harness sintético. | [Adenda HTTP](evidencias/formacion-adenda-http-real.log.txt) |
| R-05 | Reservas; `npm run build` con `APP_URL=http://127.0.0.1:4322` | **PASS**, código 0; mismas advertencias de Vite/esbuild. | [Build Reservas](evidencias/reservas-build.log.txt) |
| R-06 | Reservas; `node --test --test-concurrency=2 tests/*.test.mjs`, dependencias Strapi montadas de solo lectura | **PASS parcial:** 180 tests: 177 pass, 0 fail, 3 skipped por falta de DB/Strapi de prueba. Un omitido se ejecutó después en R-07; dos siguen sin ejecutar. | [Reservas unitarias](evidencias/reservas-tests-r3.log.txt) |
| R-07 | Reservas; `node --test --test-name-pattern="endpoint de intentos resiste carrera PostgreSQL" tests/payment-intents-api-postgres.test.mjs` con URL a PostgreSQL sintético local | **PASS**, 1 prueba, 0 fail: carrera y recuperación de intento sobre tabla sintética; no usa pasarela ni CMS real. Sustituye solo ese omitido de R-06. | [PostgreSQL sintético](evidencias/reservas-pg-sintetico.log.txt) |

Las cuatro suites de navegador restantes son `e2e-portal-ux-playwright`, `e2e-studio-playwright`, `kh11-r1-adenda-playwright` y `kh12-routes-playwright`. **BLOCKED:** la imagen aislada no contiene Chromium compatible y no se montó el navegador de la máquina ni se conectó a staging. El paquete `tests/e2e/*.spec.ts` tampoco se ejecutó: requiere navegador y un servidor de preview explícitamente aislado. Su falta no se cuenta como PASS ni como fallo de aplicación.

**BLOCKED en Reservas:** `Strapi y PostgreSQL conservan atomicidad, idempotencia y orden del outbox IWG` y `endpoint Astro recupera carreras contra Strapi real y normaliza colisiones a 409`. Requieren CMS y PostgreSQL sintéticos ya preparados y aislamiento verificado; el arranque del CMS puede sincronizar esquemas y ejecutar migraciones, por lo que no se ejecutó en esta orden. Siguen pendientes también una prueba bilateral integral, restauración y reconciliación financiera sin proveedores reales.

## 3. Incidencias y honestidad de la evidencia

1. El primer intento montó `node_modules` de solo lectura. Vite intentó eliminar su caché y una prueba de cada repositorio produjo `EROFS`; los procesos se detuvieron y no completaron la suite. [Formación](evidencias/formacion-tests.log.txt) · [Reservas](evidencias/reservas-tests.log.txt). Es una incidencia del montaje, no evidencia de defecto de producto. R-01/R-06 usaron copias escribibles desechables.
2. El primer intento completo de Reservas tuvo **177 pass, 1 fail, 1 skip** porque el test PostgreSQL importó `pg` desde el árbol Strapi no montado ([log](evidencias/reservas-tests-r2.log.txt)). Se añadió el montaje de dependencias de Strapi en solo lectura y se repitió la suite completa: R-06, 177 pass y 3 skip. No se ocultó ni atribuyó el fallo al producto.
3. Se probó por error un filtro de nombre contra el archivo Playwright equivocado; Node informó un archivo exitoso sin ejecutar las dos aserciones buscadas ([log](evidencias/formacion-adenda-http.log.txt)). **No se cuenta como prueba aprobada.** R-04 ejecutó después el archivo correcto y registra dos tests reales.
4. El orden de commits/imágenes y el `dist` local diferente impiden atribuir el resultado al artefacto desplegado. Las actas históricas tienen otros commits y pruebas; no se suman a esta corrida ni sustituyen los pendientes.

## 4. Reproducción mínima

En una máquina autorizada, crear un directorio temporal exclusivo `LAB`, extraer con `git archive <SHA> | tar -x -C "$LAB/app_formacion"` y el equivalente en Reservas; preparar copias verificadas de `node_modules` en cada copia y montar las dependencias Strapi de Reservas en lectura. Usar exclusivamente imágenes por **ID SHA-256** indicados arriba. Ejemplo de envoltorio para cada comando de la tabla (ajustar imagen, cwd y los dos `APP_URL` de loopback):

```sh
docker run --rm --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges --pids-limit 256 \
  --tmpfs /tmp:rw,nosuid,nodev,size=512m \
  --mount type=bind,source="$LAB",target=/lab \
  --workdir /lab/app_formacion --user "$(id -u):$(id -g)" \
  --entrypoint env sha256:24123d2c93f3a42514f38024dae7b30fad077f9651bd1084e8ee2706e276f50e \
  -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/tmp TMPDIR=/tmp CI=1 TZ=UTC FORCE_COLOR=0 \
  sh -c 'node --test --test-concurrency=2 tests/*.test.mjs'
```

Para el build añadir `APP_URL=http://127.0.0.1:4321` después de `env -i` y sustituir el comando por `npm run build`. Para Reservas, cambiar el cwd, imagen y URL y añadir un bind de las dependencias `strapi/node_modules` **solo lectura** en `/lab/app_reservas/strapi/node_modules`. No usar como fuente el Compose de staging sin aislarlo. La prueba R-07 necesita PostgreSQL vacío con `tmpfs`, red `none`, credenciales sintéticas y runner compartiendo ese namespace; verificar con `docker inspect` la red, ausencia de puertos y ausencia de montajes persistentes antes de pasar una URL local de prueba. No iniciar Strapi contra bases activas ni ejecutar migraciones para reproducir R-07.

## 5. Hashes de evidencias sanitizadas

| Archivo | SHA-256 |
|---|---|
| `formacion-tests-r2.log.txt` | `00adbf92d10101e1cc50be99001717bcb1ccb4eecf08b33b9a7cfdd82d937247` |
| `formacion-build.log.txt` | `a4a306e256db3a6c285d027eea7ecd3764e6ccdfbfe15915e59100525d6248e8` |
| `formacion-http.log.txt` | `a49f648d95a6e1f6044c93af5af3b6ea70104b06af9a6a8a7efaffb22db084fc` |
| `formacion-adenda-http-real.log.txt` | `4a0d9545b18f209f550cdd6ff5339bea614805f2c555aa99c3af6ed39e80795f` |
| `reservas-tests-r3.log.txt` | `2d27c797baeebb5860357c2ba2e9c28421782c378bea5522e52fcc5db596d85d` |
| `reservas-build.log.txt` | `8b456544d58118e669f1237b9ead21f862633a166be780dac7ff69264dc9abaa` |
| `reservas-pg-sintetico.log.txt` | `5cfd1c3f68e2db047e6b1112ab879d9830b4b075e2103774f672995d9aaed45b` |

Los intentos fallidos o sin selección se conservan igualmente en `evidencias/`. Ninguna prueba se dio por aprobada por el código de salida aislado sin revisar su selección y resumen.
