# Scripts que produjeron las evidencias de I0.6

Versionados por la misma razón que los de I0.5: los `.txt` de este incremento los citan como origen.
Sin ellos, quien clone `kh14.2-i06` puede correr las pruebas pero no reproducir el archivado ni los
controles que se hicieron fuera de `npm test`.

| Script | Evidencia que genera | Cómo re-ejecutarlo |
|---|---|---|
| `test-node26.sh` (versionado en `scripts/`, no aquí) | `node26-regresion-2026-12-07.txt` | `bash scripts/test-node26.sh` · `NODE26_IMAGE=negocio-formacion_app:latest bash scripts/test-node26.sh` |
| `gen-sonda-d08.py` | `d08-sonda-2026-12-07.txt` (la sonda determinista de 600 ms) | `python3 gen-sonda-d08.py` desde la raíz del worktree: escribe `tests/kh1406-d08-{pre,post}.mjs` a partir del `git show 4b84d63^` y del árbol actual |
| `kh1406-analisis-skips.cjs` | la tabla de `skips-y-verificadores-2026-12-07.txt` (19 por diseño / 3 reales) | `node kh1406-analisis-skips.cjs` — empareja `spec:línea › título` entre el log de I0-00 y el de I0.6 |
| `kh1406-unicidad-lab.sh` | §5 de `unicidad-proyecto-ruta-2026-12-07.txt` | `bash kh1406-unicidad-lab.sh` requiere el laboratorio kh11-staging arriba; corre `scripts/kh1406-unicidad-proyecto-ruta.sql` contra `kh11_staging-formacion_db-1` |
| `run-preview-4502.sh` | el servidor que sirvió la corrida de navegador de `regresion-final-2026-12-07.txt` | `bash run-preview-4502.sh > /tmp/kh1406-preview-4502.log 2>&1 &` |

## Condiciones de ejecución y advertencias

- **`gen-sonda-d08.py` escribe dos archivos de prueba y no los borra.** Están hechos para fallar o pasar
  según su nombre; dejarlos en `tests/` contaminaría `npm test` (`kh1406-d08-pre.mjs` está diseñado para
  poner la suite en rojo). En I0.6 se ejecutaron y se eliminaron: por eso no aparecen en el árbol
  versionado ni en los 452 del anfitrión.
- **`kh1406-unicidad-lab.sh` escribe en la base del laboratorio**, nunca en `sostenibilidad_db`. Inserta
  y retira filas en transacción y termina dejando el índice aplicado. Requirimiento: `docker` y que
  `scripts/kh11-staging/staging.sh status` reporte la pila sana.
- **`run-preview-4502.sh` se conecta al Strapi de producción en modo lectura** (`STRAPI_URL=…:1341`) y
  toma los secretos del contenedor `formacion_web` en tiempo de ejecución: no lleva credenciales
  escritas. Es idéntico al `run-preview-4501.sh` aceptado en I0.5 a propósito, para que la regresión de
  navegador sea comparable entre incrementos. Durante la suite solo se emiten `GET`.
  Puerto 4502 elegido para no pisar el preview de I0.5 (4501).
- Las rutas internas apuntan a este host (`/home/ubuntu/negocio/data/app_formacion/...`): son
  procedencia, no configuración portable.
- Los logs crudos completos siguen en `/tmp` y son efímeros; los `.txt` de este directorio llevan el
  extracto con el que se trabajó y el comando que lo produjo.
