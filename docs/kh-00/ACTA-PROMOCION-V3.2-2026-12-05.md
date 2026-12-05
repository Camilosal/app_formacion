# Acta de Promoción a Producción — v3.2.0-ui-refresh (`2026-12-05`)

**Disparador:** `formacion_web` respondiendo **502** (nginx como PID 1 sin proceso node detrás). Comprobado `http://127.0.0.1:4328/api/health` → `502`, `docker top formacion_web` solo con nginx, consumo 11 MiB de 512 MiB.

**Alcance desplegado:** `origin/main` en `3c2601c` (tag **`v3.2.0-ui-refresh`**): refactor UI/UX (Tailwind v4 + componentes nativos Astro), suite E2E Playwright y reestructuración RepoWiki. **No** hubo delta de esquema Strapi respecto a producción (ver abajo).

## Diagnóstico de la caída
- `Dockerfile` `/start.sh` lanza `node ./dist/server/entry.mjs &` (background) y luego `exec nginx` como PID 1 → si el proceso node muere (p. ej. cgroup-OOM bajo `memory: 512M`, con host a swap 6.1/8G), **Docker no lo detecta ni reinicia** (`restart: always` no aplica: el contenedor no termina).
- `OOMKilled=false`, `RestartCount=0`: coherente con muerte del hijo node, no del contenedor.

## Migraciones: NO se aplicó ninguna (ya vigentes)
Verificación solo lectura sobre `sostenibilidad_db` / `formacion`:
- `microleccion_tablas=3`, `licencia_tabla=3` → content-types de V3 ya creados en prod.
- Biocorral: `marcas_iwagranja=[Escuela BioCorral]`, `recs_nombre_viejo=0`, `legacy_rutas_publicadas=0` → **`renombrar-marca-biocorral.sql` y `consolidar-rutas-biocorral.sql` ya estaban aplicadas**. No se reintentan (renombrar no tiene nombres viejos; consolidar abortaría por su guarda de "8 publicadas").
- Dato: `matriculas=2` (antes 0) → producción con datos reales; backups obligatorios.

## Ejecución (autorización explícita en chat)
1. **Backups RPO=0** → `/home/ubuntu/negocio/backups/pre-v3.2-202612051620/`: `formacion.dump` (846K), `reservas.dump` (907K), `docker-compose.yml.bak`, `.env.bak` (0600).
2. **Fix memoria** → compose prod `formacion_app` `deploy.resources.limits.memory: 512M → 1G` (solo la línea de `formacion_app`).
3. **Salvaguarda de build** → `Dockerfile` etapa build: `ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` (Astro no necesita navegadores; evita bajar Chromium en disco justo).
4. **Rebuild + up** → `docker compose up -d --build formacion_app` (recompuso también la dependencia `formacion_strapi`, mismo código). `EXIT=0`.

## Verificación post-pase — Verde
- `GET :4328/api/health` → `200 {"ok":true,"strapi":true,"redis":true}`.
- `docker top formacion_web` muestra `node ./dist/server/entry.mjs`.
- Rutas: `/` `200`, `/explorar` `200`, `/auth/login` `200`, `/marca/biocorral` `302` (normal).
- `formacion_web` y `formacion_strapi`: `running / healthy`, `restarts=0`. Strapi `/admin/init` → `hasAdmin:true`.
- Nota: los *"Found 2 error(s)"* del build TS de Strapi fueron no bloqueantes (arranca y responde).

## Rollback disponible
Restaurar compose/.env desde `$BK` y `docker compose up -d formacion_app` (imagen anterior) ; `pg_restore` de `$BK/formacion.dump` si hiciera falta (no se tocaron datos).

## Corrección de supervisión (follow-up, mismo día)
- `Dockerfile`: se añade `su-exec` al `apk add` y `/start.sh` cambia de patrón: nginx arranca en background (`nginx -g "daemon off;" &`) y node pasa a ser **PID 1** vía `exec su-exec astro node ./dist/server/entry.mjs`. Así la muerte de node termina el contenedor y `restart: always` lo relanza; ya no queda "Up" con la app muerta dando 502.
- Prueba de resiliencia (kill del PID 1 de node desde el host, simulando OOM/crash): `RestartCount` pasó **0→1**, contenedor recreado y **`healthy` en ~8 s**, `/api/health` → `200`.

## Riesgos residuales
- **Disco**: `/dev/sda1` en **94% (13G libres)**; vigilar antes del próximo build.
- `APP_GIT_SHA=unknown` (build sin `--build-arg GIT_SHA`), cosmético.
