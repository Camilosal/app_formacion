# Scripts que produjeron las evidencias de I0.5

Versionados porque los archivos `.txt` de este incremento los citan como origen. Sin ellos, quien clone la
rama `kh14.2-i05` no puede reproducir la capa de navegador ni el archivado.

| Script | Evidencia que genera | Cómo re-ejecutarlo |
|---|---|---|
| `a11y-i05.mjs` | `hu03-navegador-axe-2026-12-07.txt` (interfaz de bloqueo en chromium + axe en 320/390/768/1280) | `node scripts/a11y-i05.mjs` |
| `diag-race-i05.mjs` | diagnóstico citado en las notas finales de `hu03-navegador-axe-2026-12-07.txt` (el 409 post-render y el foco en `BODY`) | `node scripts/diag-race-i05.mjs` |
| `gen-evidencias-i05.sh` | los 9 archivos `.txt` de `evidencias/i0.5/` y el índice `evidencias/README.md` | `bash scripts/gen-evidencias-i05.sh` |

## Condiciones de ejecución

- Los dos `.mjs` levantan su propio servidor con `startIsolatedFormacionServer` (`tests/helpers/e2e-isolated-harness.mjs`):
  SSR real del `dist/` del worktree contra Strapi, Redis, SMTP y Qdrant simulados, con datos de prueba sembrados.
  No tocan la instancia viva `formacion_strapi` ni escriben en producción.
- Requieren un navegador de Chromium: `PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/google-chrome` (el harness lo toma de esa
  variable; si no está definida, cae en el binario empaquetado por Playwright).
- `gen-evidencias-i05.sh` **no** vuelve a correr las pruebas: lee los logs crudos de `/tmp` (`kh1405-units.log`,
  `kh1405-v06-runtime.log`, `kh1405-npmtest-{1..4}.log`, `kh1405-playwright.log`, `kh1405-a11y.log`,
  `kh1405-guarda-rollback.log`, `kh1405-rollback-experiment.log`) y redacta el índice. Para reproducir los números
  hay que rehacer primero los comandos de la columna «Comando» de `evidencias/README.md`.
- Las rutas internas de los scripts apuntan al host donde se ejecutó I0.5 (`/home/ubuntu/negocio/data/app_formacion/...`).
  Son proveniencia: ajustarlas es necesario en otra máquina.
- Los logs crudos completos no están versionados (peso y ruido); los que quedan en `/tmp` son efímeros. El SHA-256
  impreso en cada `.txt` corresponde al origen crudo del momento de la captura.

## Diferencia conocida entre el script archivado y el índice actual

`gen-evidencias-i05.sh` se archiva **tal como corrió** (cambiarlo rompería la trazabilidad de su SHA-256). Su bucle
final indexa solo `*.txt`, así que re-ejecutarlo regeneraría `evidencias/README.md` sin las tres filas de esta
carpeta. El índice versionado hoy incluye además `*.mjs` y `*.sh` con el mismo comando adaptado; si se prefiere
el comportamiento del script, el resultado difiere solo en esas tres filas.

## Qué se excluyó a propósito

`run-preview-4501.sh` (el lanzador del preview usado por la suite Playwright) **no** se versiona: extrae con
`docker exec formacion_web env` variables vivas de producción (`STRAPI_TOKEN`, `FORMACION_RESERVAS_HMAC_SECRET`,
`FORMACION_RESERVAS_SSO_SECRET`, `RESERVAS_SYNC_TOKEN`, `OPERATOR_USERS`) y las inyecta por `eval` en el proceso.
Documentar el comando basta para la trazabilidad de esa corrida:

```
E2E_BASE_URL=http://127.0.0.1:4501 npx playwright test
```

El resultado esperado está en `playwright-preview-2026-12-07.txt` (98 PASS / 0 FAIL / 22 SKIP).
