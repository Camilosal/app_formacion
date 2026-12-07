# Índice de evidencias archivadas (KH-14.2 I0-00 · I0-R · I0.5)

Generado el 2026-12-07. Cada archivo .txt lleva su propio encabezado de procedencia (origen crudo,
comando, commit de referencia y SHA-256 del origen). Los logs crudos completos quedan en
`/tmp` y son reproducibles con los comandos de `BASELINE.md` §9, de este índice y de los scripts
versionados en `i0.5/scripts/` (ver su README).

| Archivo | Capa | Comando de origen | SHA-256 |
|---|---|---|---|
| `i0-00/build-2026-12-07.txt` | i0-00 | `npm run build` | `7dd29726d4b5e9d4474a7f494b59f54952db14ee5b867c7cc064e4dcffe4941b` |
| `i0-00/contratos-2026-12-07.txt` | i0-00 | `npm test (node --test tests/*.test.mjs)` | `c2b7047d96e2788b340c347b3f5843062800bf6241060916a401ba5982f97d62` |
| `i0-00/playwright-2026-12-07.txt` | i0-00 | `npx playwright test (E2E_BASE_URL=:4499)` | `8a0d4375ba3e539a7c3a60bb19e7cc2c17439c4add18651e2d3922942647051b` |
| `i0-00/skips-cuenta-estudiante-2026-12-07.txt` | i0-00 | `npx playwright test (listado de 22 SKIP = prerequisito AJ-09a)` | `8776cb221808dff4704126ecb8228eedade9a807767755dc6b18cee955e6d954` |
| `i0-r/contratos-422-2026-12-07.txt` | i0-r | `npm test` | `1eed963ce952b0d7e079c161bcb3690e3b97e27aac520794c30dba5b074bb530` |
| `i0-r/d07-corridas-aisladas-2026-12-07.txt` | i0-r | `node --test tests/e2e-integrations.test.mjs (x3)` | `2607683659f58ce7c5364d5f852682429a1e1e5b8051751f2c9f4f4ab1a9ef4e` |
| `i0-r/d07-redis-muerto-2026-12-07.txt` | i0-r | `REDIS_URL=redis://127.0.0.1:1 node --test tests/e2e-integrations.test.mjs` | `e0796deb258dbe819bdfbbfb506655bfd9370013c7de97be953691b2823527f7` |
| `i0-r/playwright-2026-12-07.txt` | i0-r | `npx playwright test (tras D-01…D-06)` | `2436cfbd9f05ee47cfb0dea6611e2768099e7290c169ed67ce723a0d0ba44ece` |
| `i0.5/contratos-adr010-kh12-2026-12-07.txt` | i0.5 | `node --test tests/kh12-routes-core.test.mjs tests/kh12-routes-endpoints.test.mjs tests/kh12-phase2b-commerce.test.mjs tests/kh12-phase2c-store-integration.test.mjs tests/portal-auth.test.mjs` | `0ebaa86eb962b818cd977aa97b2a63daa01777d792fc26a6d94bc418b83efc11` |
| `i0.5/diff-atribuible-2026-12-07.txt` | i0.5 | — | `58f47ea008d9ede7093ac74b6a659b29dc3a374d8c009be61e9b642b4dcff579` |
| `i0.5/entorno-node-2026-12-07.txt` | i0.5 | — | `3add0811637b841da8fafe4d257443066890c00d1d5107e82c60441229182708` |
| `i0.5/guarda-antirollback-2026-12-07.txt` | i0.5 | `revertir src a ff20fec → node --test (unidades) y → npm run build + node --test (runtime)` | `4173fe941805bb248d264bb18d062ebae5df6650160a26c5f05a90f5bf4159d1` |
| `i0.5/hu01-hu02-unidades-2026-12-07.txt` | i0.5 | `node --test tests/kh14-i05-route-readiness.test.mjs` | `33f00a5f0071f1f838e8d2433f39ea0c318bf755355f724ffe277918eee46ce1` |
| `i0.5/hu03-navegador-axe-2026-12-07.txt` | i0.5 | `node .tmp-kh14-2/a11y-i05.mjs (chromium + axe-core 4.14.1 sobre el SSR aislado)` | `303705382f2007bd94a585126e44df688d9778b30eb3fe86d9f67968cc46dbe5` |
| `i0.5/playwright-preview-2026-12-07.txt` | i0.5 | `E2E_BASE_URL=http://127.0.0.1:4501 npx playwright test` | `c8bdc50d78d04fe8861a84c27e562044395d3651601c9db46682ab44293ae2d9` |
| `i0.5/regresion-npmtest-2026-12-07.txt` | i0.5 | `npm test` | `3e4d466338ccb002ab8cf20ea09e9a201a347471c1143e2633a74c84cd0a91dc` |
| `i0.5/scripts/a11y-i05.mjs` | i0.5/scripts | `node a11y-i05.mjs` desde el worktree (depende del harness aislado) | `7ea40bfff4d1ecc53bd95983223410721f48bac505cac1fb3040480d34e4325b` |
| `i0.5/scripts/diag-race-i05.mjs` | i0.5/scripts | `node diag-race-i05.mjs` desde el worktree (depende del harness aislado) | `092665c904dfe4d724d1030c56bbf99744f60deacb63a73e0d99e83d968d0c5d` |
| `i0.5/scripts/gen-evidencias-i05.sh` | i0.5/scripts | `bash gen-evidencias-i05.sh` (redacta los .txt a partir de los logs de /tmp) | `e7d6fccf397fba9f5635fa604ced7221e96d5085298a9deef38f9988d7ef7b3f` |
| `i0.5/v06-runtime-2026-12-07.txt` | i0.5 | `node --test tests/kh14-i05-v06-runtime.test.mjs` | `cec532d86991c38839b571f9e16b41ddfbb3d9baf67b57024df525da8b904019` |
