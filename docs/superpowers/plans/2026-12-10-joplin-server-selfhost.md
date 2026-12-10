# Joplin Server self-hosted — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levantar un servidor Joplin propio (sync + Web Clipper) en un contenedor aislado, con PostgreSQL en `sostenibilidad_db` y acceso HTTPS a través del túnel Cloudflare ya existente en el host.

**Architecture:** Un solo contenedor `joplin_server` declarado en su propio archivo compose (`docker-compose.joplin.yml`, project `joplin`), unido a la red bridge existente `negocio_negocio_default` como red externa. Todo el estado vive en una base `joplin` dentro de la instancia PostgreSQL compartida. El tráfico público entra por el tunnel de token de Cloudflare mediante un Public Hostname; el host no abre puertos.

**Tech Stack:** Docker Compose v5.6.1, imagen `joplin/server:arm64-3.7.6`, PostgreSQL 16.16 (`sostenibilidad_db`), Cloudflare Tunnel (remotely-managed, `cloudflared.service`).

**Spec:** `docs/superpowers/specs/2026-12-10-joplin-server-selfhost-design.md`

## Correcciones de ejecución (Tasks 1-6 ejecutados 2026-12-10)

Desviaciones verificadas contra el runtime; la spec ya las incorpora:

1. **Dominio**: `notas.camilosaldarriaga.com` (decisión del usuario, reemplaza `notas.iwage.co`).
2. **`depends_on` retirado**: compose no valida `depends_on` cross-file (`invalid compose project`) y `sostenibilidad_db` no tiene healthcheck (`Healthcheck: null`), así que `service_healthy` era doblemente inviable.
3. **Healthcheck rehecho**: la imagen node-slim no trae `wget` ni `curl`, y Joplin 3.7.6 rechaza cualquier request cuyo host no coincida con el de `APP_BASE_URL` (`isValidOrigin`). El check final usa `node -e` con `http.get` y el Host header forzado; verificado en `healthy`.
4. **Guard de contraseñas**: compose NO falla con variables sin definir (usa string vacío). El guard real está en el script que genera `.env.joplin`.
5. **Diagnóstico local**: solo funciona forzando el Host header (`curl -H "Host: notas.camilosaldarriaga.com" http://127.0.0.1:22300/...`).
6. **Anomalías preexistentes detectadas en Task 6, no causadas por este trabajo**: `docker-compose.yml` del repo de negocio tiene cambios sin commitear (+457/-16, config n8n instance-AI sandbox) y `n8n_sandbox_api` está en crash-loop (`permission denied` sobre `/tls/api/control-grpc-api-client.key`, RestartCount 8667).

## Global Constraints

- **Rutas absolutas:** todo este plan opera sobre `/home/ubuntu/negocio` (repo git separado del workspace `app_formacion`). El plan se guarda en `app_formacion`, pero los archivos se crean en `/home/ubuntu/negocio`.
- **No mutar el stack existente:** está prohibido editar `/home/ubuntu/negocio/docker-compose.yml` ni `/home/ubuntu/negocio/.env`. Ningún paso de este plan los toca.
- **No commitear en `/home/ubuntu/negocio`** sin aprobación explícita del usuario. Los pasos de commit de este plan son opcionales y se ofrecen, no se ejecutan por defecto.
- **Imagen pinned:** `joplin/server:arm64-3.7.6`. Nunca `latest` (en este host buildkit descarta la imagen previa al reasignar tag y no queda rollback reproducible).
- **Host `aarch64`:** el tag debe incluir la arquitectura; `joplin/server:latest` es multi-arq pero el pin va explícito.
- **Puerto único:** `127.0.0.1:22300`. No publicar ningún otro puerto ni la base de datos.
- **Variables de Joplin Server verificadas contra la fuente** (`packages/server/src/env.ts`, branch `dev`): `APP_BASE_URL` (no `APP_URL`), `SIGNUP_ENABLED` (no `ENABLE_REGISTRATION`, y su default ya es `false`), `DEFAULT_ADMIN_PASSWORD`, `COOKIES_SECURE`, `DB_CLIENT`, `POSTGRES_CONNECTION_STRING`, `STORAGE_DRIVER`, `SUPPORT_EMAIL`. No usar `ENCRYPT_OUTPUT` ni puerto 28683: no existen.
- **Contraseñas generadas, no elegidas:** `openssl rand -base64 24`. Nunca se escriben en la spec ni en este plan.
- **Convención de backup de la casa:** `pg_dump -Fc` a `backups/*.dump`.

## Estructura de archivos

| Archivo | Repo | Responsabilidad |
|---|---|---|
| `/home/ubuntu/negocio/.env.joplin.example` | negocio | Inventario versionado de las 5 claves, valores vacíos |
| `/home/ubuntu/negocio/.env.joplin` | negocio (gitignored) | Valores reales: tag, dominio, 2 passwords, email de soporte |
| `/home/ubuntu/negocio/docker-compose.joplin.yml` | negocio | Definición del único servicio + red externa |
| `/home/ubuntu/negocio/.gitignore` | negocio (modificado) | +1 línea `data/joplin/` |
| base `joplin` en `sostenibilidad_db` | runtime | Rol y base propios, extensión `uuid-ossp` |
| Public Hostname en Cloudflare | panel externo | Ruta `dominio` → `http://joplin_server:22300` |

---

### Task 1: Archivo compose de Joplin

**Files:**
- Create: `/home/ubuntu/negocio/docker-compose.joplin.yml`

**Interfaces:**
- Consumes: variables `JOPLIN_IMAGE_TAG`, `JOPLIN_DOMAIN`, `JOPLIN_DB_PASSWORD`, `JOPLIN_ADMIN_PASSWORD`, `JOPLIN_SUPPORT_EMAIL` del archivo `.env.joplin` (creado en Task 2).
- Produces: contenedor `joplin_server` escuchando en `127.0.0.1:22300`, alcanzable por DNS de compose como `joplin_server` dentro de `negocio_negocio_default`.

- [ ] **Step 1: Crear el archivo compose**

Crear `/home/ubuntu/negocio/docker-compose.joplin.yml` con exactamente este contenido:

```yaml
name: joplin

services:
  joplin:
    image: joplin/server:${JOPLIN_IMAGE_TAG}
    container_name: joplin_server
    restart: always
    ports:
      - "127.0.0.1:22300:22300"
    environment:
      TZ: America/Bogota
      APP_BASE_URL: https://${JOPLIN_DOMAIN}
      APP_PORT: 22300
      COOKIES_SECURE: "true"
      SIGNUP_ENABLED: "false"
      DEFAULT_ADMIN_PASSWORD: ${JOPLIN_ADMIN_PASSWORD}
      SUPPORT_EMAIL: ${JOPLIN_SUPPORT_EMAIL}
      LOG_LEVEL: info
      DB_CLIENT: pg
      POSTGRES_CONNECTION_STRING: postgresql://joplin:${JOPLIN_DB_PASSWORD}@sostenibilidad_db:5432/joplin
      STORAGE_DRIVER: Type=Database
    depends_on:
      sostenibilidad_db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:22300/api/ping"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
    logging:
      driver: json-file
      options:
        max-size: 10m
        max-file: '3'
    networks:
      - negocio_default

networks:
  negocio_default:
    name: negocio_negocio_default
    external: true
```

Notas de por qué cada pieza está así (no las cambies sin relener la spec):
- `depends_on.sostenibilidad_db` referencia un servicio que **no** está en este archivo. Compose lo resuelve porque la red es externa y el contenedor `sostenibilidad_db` ya existe; si `config` se queja, el fallback de Task 2 Step 4 es quitar el bloque `depends_on` (el healthcheck del contenedor sigue protegiendo).
- `STORAGE_DRIVER: Type=Database` es el default; se declara explícito para que nadie lo cambie a filesystem sin migrar.
- El healthcheck usa `wget` porque la imagen es node-slim y no trae `curl`. `/api/ping` es público (`router.public = true` en `routes/api/ping.ts`).

- [ ] **Step 2: Validar sintaxis sin `.env.joplin` todavía**

Run: `cd /home/ubuntu/negocio && docker compose -f docker-compose.joplin.yml config 2>&1 | head -30`
Expected: error de variables sin definir (`JOPLIN_IMAGE_TAG` etc. required). **Esto es lo esperado** — confirma que las variables son obligatorias y que no hay default silencioso que dejaría correr con `admin` como contraseña.

- [ ] **Step 3: Commit (opcional, requiere ok del usuario)**

Run:
```bash
cd /home/ubuntu/negocio
git add docker-compose.joplin.yml
git commit -m "feat(joplin): compose aislado del servidor de notas"
```

---

### Task 2: Archivo de entorno y su inventario versionado

**Files:**
- Create: `/home/ubuntu/negocio/.env.joplin.example`
- Create: `/home/ubuntu/negocio/.env.joplin`
- Modify: `/home/ubuntu/negocio/.gitignore` (añadir 1 línea)

**Interfaces:**
- Consumes: nada de tareas previas.
- Produces: las 5 variables que `docker-compose.joplin.yml` interpola. `JOPLIN_DOMAIN` es el valor que el usuario registrará en el dashboard de Cloudflare en Task 7.

- [ ] **Step 1: Crear el example versionado**

Crear `/home/ubuntu/negocio/.env.joplin.example`:

```
# Joplin Server — inventario de variables (copiar a .env.joplin y rellenar)
# Las contraseñas se generan con: openssl rand -base64 24
# Ver docs/superpowers/specs/2026-12-10-joplin-server-selfhost-design.md (repo app_formacion)

# Tag de la imagen, con arquitectura (host aarch64). Nunca "latest".
JOPLIN_IMAGE_TAG=arm64-3.7.6

# Dominio público que se registra como Public Hostname en el tunnel de Cloudflare.
JOPLIN_DOMAIN=notas.camilosaldarriaga.com

# Password del rol de postgres "joplin" (solo esta base).
JOPLIN_DB_PASSWORD=

# Password del usuario admin inicial de Joplin Server (admin@localhost).
# Se cambia dentro de la UI de admin despues del primer login.
JOPLIN_ADMIN_PASSWORD=

# Email de contacto que ve el usuario en la UI. El default del servidor es
# el placeholder "SUPPORT_EMAIL", que el admin debe reemplazar.
JOPLIN_SUPPORT_EMAIL=
```

- [ ] **Step 2: Generar las contraseñas y crear `.env.joplin`**

Run:
```bash
cd /home/ubuntu/negocio
DB_PW=$(openssl rand -base64 24)
ADMIN_PW=$(openssl rand -base64 24)
cat > .env.joplin <<EOF
JOPLIN_IMAGE_TAG=arm64-3.7.6
JOPLIN_DOMAIN=notas.camilosaldarriaga.com
JOPLIN_DB_PASSWORD=${DB_PW}
JOPLIN_ADMIN_PASSWORD=${ADMIN_PW}
JOPLIN_SUPPORT_EMAIL=camilosal@gmail.com
EOF
chmod 600 .env.joplin
```

Expected: archivo creado con mode `600`. **No imprimir el contenido**: las contraseñas quedan solo en el archivo.

- [ ] **Step 3: Añadir la regla de gitignore**

Editar `/home/ubuntu/negocio/.gitignore`. Localizar la línea `data/vaultwarden/` (última de la lista de directorios de datos) y añadir debajo:

```
data/joplin/
```

Luego añadir la regla del archivo de entorno, junto a la línea `.env` que ya está al final:

```
.env.joplin
```

- [ ] **Step 4: Verificar que compose valida y que git ignora**

Run:
```bash
cd /home/ubuntu/negocio
docker compose -f docker-compose.joplin.yml config --quiet && echo "COMPOSE OK"
git check-ignore -v .env.joplin
git check-ignore -v data/joplin
```

Expected:
- `COMPOSE OK` impreso.
- `.env.joplin` matcheado por la regla `.env.joplin` añadida.
- `data/joplin` matcheado por la regla añadida.

Si `config` falla por el bloque `depends_on` referencing `sostenibilidad_db` (servicio ausente en este archivo), quitar el bloque `depends_on:` completo del YAML y volver a correr el comando. Anotar en el reporte que se hizo; el healthcheck de Task 3 sigue protegiendo el arranque.

Run adicional para confirmar que el contenedor destino existe y está healthy:
```bash
docker inspect sostenibilidad_db --format '{{.State.Health.Status}}'
```
Expected: `healthy`. Si devuelve vacío o `starting`, el `depends_on` no funcionará y el fallback del paso anterior es obligatorio.

- [ ] **Step 5: Commit (opcional, requiere ok del usuario)**

Run:
```bash
cd /home/ubuntu/negocio
git add .env.joplin.example .gitignore
git commit -m "feat(joplin): inventario de variables y regla de gitignore para data/joplin"
```

---

### Task 3: Base de datos y arranque del contenedor

**Files:**
- No se crean archivos. Se muta el runtime de `sostenibilidad_db` y se arranca el contenedor.

**Interfaces:**
- Consumes: `JOPLIN_DB_PASSWORD` de `.env.joplin` (Task 2), red `negocio_negocio_default`, compose de Task 1.
- Produces: base `joplin` con extensión `uuid-ossp`, contenedor `joplin_server` en estado `healthy`, servidor respondiendo en `http://127.0.0.1:22300/api/ping`.

- [ ] **Step 1: Verificar que el rol y la base no existen todavía**

Run:
```bash
docker exec sostenibilidad_db psql -U admin -d postgres -tAc "select rolname from pg_roles where rolname='joplin'"
docker exec sostenibilidad_db psql -U admin -d postgres -tAc "select datname from pg_database where datname='joplin'"
```

Expected: ambas salidas vacías. Si alguna devuelve `joplin`, **parar** y reportar: hay estado previo que hay que revisar antes de continuar (no sobrescribir).

- [ ] **Step 2: Crear rol y base**

Run (la contraseña se lee del archivo de entorno, no se escribe en el comando):
```bash
cd /home/ubuntu/negocio
set -a; . ./.env.joplin; set +a
docker exec -e PGPASSWORD="$JOPLIN_DB_PASSWORD" sostenibilidad_db \
  psql -U admin -d postgres -v ON_ERROR_STOP=1 -c \
  "CREATE ROLE joplin LOGIN PASSWORD '${JOPLIN_DB_PASSWORD}';"
docker exec sostenibilidad_db \
  psql -U admin -d postgres -v ON_ERROR_STOP=1 -c \
  "CREATE DATABASE joplin OWNER joplin ENCODING 'UTF8' LC_COLLATE 'en_US.utf8' LC_CTYPE 'en_US.utf8' TEMPLATE template0;"
```

Expected: `CREATE ROLE` y `CREATE DATABASE`. `TEMPLATE template0` es deliberado: `template1` arrastra el collation mismatch de la instancia (glibc 2.36 vs 2.41).

- [ ] **Step 3: Instalar la extensión uuid-ossp**

Run:
```bash
docker exec sostenibilidad_db psql -U admin -d joplin -v ON_ERROR_STOP=1 -c 'CREATE EXTENSION "uuid-ossp";'
docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select extname, extversion from pg_extension"
```

Expected: `CREATE EXTENSION` y en la consulta `plpgsql` + `uuid-ossp`.

- [ ] **Step 4: Arrancar el contenedor**

Run:
```bash
cd /home/ubuntu/negocio
docker compose -f docker-compose.joplin.yml up -d
docker compose -f docker-compose.joplin.yml ps
```

Expected: `joplin_server` en `Up` y, tras ~20-30 s, `healthy`.

- [ ] **Step 5: Verificar el ping y las migraciones**

Run:
```bash
curl -s http://127.0.0.1:22300/api/ping
docker logs joplin_server 2>&1 | tail -30
docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select count(*) from information_schema.tables where table_schema='public'"
```

Expected:
- `{"status":"ok","message":"Joplin Server is running"}` (o similar).
- En los logs, migraciones aplicadas sin error y la línea `Call this for testing: curl .../api/ping`.
- Conteo de tablas > 0 (Joplin corre `DB_AUTO_MIGRATION` solo).

Si el contenedor está `unhealthy` o los logs muestran error de conexión a postgres, revisar: (a) que `JOPLIN_DB_PASSWORD` en `.env.joplin` coincide con el rol creado en Step 2, (b) que el contenedor está en la red correcta con `docker inspect joplin_server --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}'` → debe incluir `negocio_negocio_default`.

- [ ] **Step 6: Verificar aislamiento del rol**

Run:
```bash
docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select has_database_privilege('joplin','formacion','CONNECT'), has_database_privilege('joplin','reservas','CONNECT')"
```

Expected: `f|f` (o `false|false`). Confirma que el rol `joplin` no alcanza las otras bases del host.

---

### Task 4: Comprobación local del servidor antes de exponerlo

**Files:**
- No se crean archivos.

**Interfaces:**
- Consumes: contenedor `healthy` de Task 3.
- Produces: evidencia de que el servidor sirve la UI de admin y el login, sin depender del túnel.

- [ ] **Step 1: Comprobar la raíz y el login por loopback**

Run:
```bash
curl -s -o /dev/null -w "root=%{http_code}\n" http://127.0.0.1:22300/
curl -s -o /dev/null -w "login=%{http_code}\n" http://127.0.0.1:22300/login
curl -s http://127.0.0.1:22300/ | grep -oiE '<title>[^<]*</title>'
```

Expected: códigos 200 (o 302 hacia `/login`, que también es aceptable) y un `<title>` de Joplin Server. Si devuelve 404 en todo, el contenedor no está sirviendo y hay que releer los logs de Task 3 Step 5.

- [ ] **Step 2: Comprobar que el usuario admin existe con la contraseña del env**

Run:
```bash
docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select email, is_admin from users order by email"
```

Expected: una fila `admin@localhost|t`. No se verifica la contraseña por SQL (está hasheada); la prueba real es el login de Task 7.

- [ ] **Step 3: Comprobar límites de recursos aplicados**

Run:
```bash
docker inspect joplin_server --format 'memory={{.HostConfig.Memory}} cpus={{.HostConfig.NanoCpus}}'
docker stats joplin_server --no-stream --format '{{.MemUsage}} {{.CPUPerc}}'
```

Expected: `memory=536870912` (512M) y `cpus=50000000` (0.5). El consumo real debe quedar muy por debajo del límite.

---

### Task 5: Respaldo y prueba de restauración

**Files:**
- Create: `/home/ubuntu/negocio/backups/joplin-init-<UTC>.dump` (artifact, no código)

**Interfaces:**
- Consumes: base `joplin` poblada por las migraciones (Task 3).
- Produces: un dump verificable y la demostración de que se restaura. Es la única defensa contra pérdida de datos en este alcance.

- [ ] **Step 1: Generar el dump**

Run:
```bash
cd /home/ubuntu/negocio
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
docker exec sostenibilidad_db pg_dump -U admin -Fc joplin > "backups/joplin-init-${STAMP}.dump"
ls -la "backups/joplin-init-${STAMP}.dump"
```

Expected: archivo con tamaño > 0. Guardar el nombre exacto del archivo para los pasos siguientes.

- [ ] **Step 2: Restaurar en una base temporal y comparar**

Run:
```bash
cd /home/ubuntu/negocio
DUMP=$(ls -t backups/joplin-init-*.dump | head -1)
docker exec sostenibilidad_db psql -U admin -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE joplin_restore_test OWNER joplin TEMPLATE template0;"
docker exec -i sostenibilidad_db pg_restore -U admin -d joplin_restore_test --no-owner --no-privileges < "$DUMP" 2>&1 | tail -5
docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select count(*) from information_schema.tables where table_schema='public'"
docker exec sostenibilidad_db psql -U admin -d joplin_restore_test -tAc "select count(*) from information_schema.tables where table_schema='public'"
```

Expected: los dos conteos de tables **iguales**. `pg_restore` puede imprimir avisos sobre `uuid-ossp` ya presente; no son error si el conteo coincide.

- [ ] **Step 3: Borrar la base de prueba**

Run:
```bash
docker exec sostenibilidad_db psql -U admin -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE joplin_restore_test;"
docker exec sostenibilidad_db psql -U admin -d postgres -tAc "select datname from pg_database where datname='joplin_restore_test'"
```

Expected: `DROP DATABASE` y salida vacía de la verificación.

---

### Task 6: Comprobación de que el stack existente no se vio afectado

**Files:**
- No se crean archivos.

**Interfaces:**
- Consumes: nada.
- Produces: la evidencia de que añadir Joplin no degradó nada de lo que ya corría. Este task existe porque el host comparte instancia de base de datos y red.

- [ ] **Step 1: Comparar el estado de los contenedores contra la línea base**

Run:
```bash
docker ps --format '{{.Names}}\t{{.Status}}' | sort > /tmp/joplin-despues.txt
cat /tmp/joplin-despues.txt
```

Expected: todos los contenedores que estaban `Up` antes siguen `Up`, más `joplin_server`. Ninguno en `Restarting` o `Exited`. La línea base de referencia está en la memoria del operador: `formacion_web`, `formacion_strapi`, `nextcloud_app`, `sostenibilidad_db`, `n8n_app`, `vaultwarden`, `searxng_app`, `biocorral-*`, `twenty_crm`, `reservas_*`, `swetrix_*`.

- [ ] **Step 2: Comprobar que el compose grande sigue válido y sin cambios**

Run:
```bash
cd /home/ubuntu/negocio
git status --porcelain docker-compose.yml .env
docker compose config --quiet && echo "COMPOSE GRANDE OK"
```

Expected: `git status` vacío para ambos archivos (no se mutaron) y `COMPOSE GRANDE OK`.

- [ ] **Step 3: Comprobar las superficies públicas afectadas**

Run:
```bash
curl -s -o /dev/null -w "formacion=%{http_code}\n" http://127.0.0.1:4328/api/health
curl -s -o /dev/null -w "nextcloud=%{http_code}\n" http://127.0.0.1:8090/status.php
```

Expected: `formacion=200` y `nextcloud=200`. Si alguno falla, parar y reportar antes de continuar con la exposición.

---

### Task 7: Exposición pública (acción manual del usuario)

**Files:**
- Ninguno. Se hace en el panel de Cloudflare y en la UI de Joplin.

**Interfaces:**
- Consumes: contenedor `healthy` (Task 3), `JOPLIN_DOMAIN` (Task 2), `JOPLIN_ADMIN_PASSWORD` (Task 2).
- Produces: `https://<JOPLIN_DOMAIN>` operativo y un usuario no-admin listo para sincronizar clientes.

**Este task lo ejecuta el usuario, no el agente.** No hay acceso al dashboard de Cloudflare ni a la UI de Joplin desde aquí.

- [ ] **Step 1: Registrar el Public Hostname en el tunnel**

En el dashboard de Cloudflare → **Networks → Tunnel →** el tunnel del host → **Public Hostname → Add a public hostname**:
- Subdomain: `notas`
- Domain: `camilosaldarriaga.com`
- Path: vacío
- Type: `HTTP`
- URL: `joplin_server:22300`

Guardar. El certificado lo emite Cloudflare automáticamente; no hay que hacer nada de TLS.

- [ ] **Step 2: Verificar `X-Real-IP`**

Joplin Server usa `X-Real-IP` para rate limiting y logs. El README exige que el proxy lo fije y reemplace cualquier valor que mande el cliente.

Run (desde el host):
```bash
curl -s -o /dev/null -w "%{http_code}\n" https://notas.camilosaldarriaga.com/api/ping
curl -s https://notas.camilosaldarriaga.com/api/ping
```

Expected: `200` y el JSON `{"status":"ok",...}`. Si devuelve 5xx o timeout, el Public Hostname no está bien apuntado o el tunnel no resuelve `joplin_server`.

Luego comprobar en los logs que el IP del cliente llega real, no inventado:
```bash
docker logs joplin_server 2>&1 | tail -20
```
Expected: las peticiones registran la IP real del cliente (la del túnel/edge), no `127.0.0.1`. Si sale `127.0.0.1` en todas, los rate limits se pueden saltar y hay que fijar el header en la configuración del tunnel.

- [ ] **Step 3: Login admin y cambio de contraseña**

Abrir `https://notas.camilosaldarriaga.com`:
- Email: `admin@localhost`
- Password: el valor de `JOPLIN_ADMIN_PASSWORD` en `.env.joplin`

Inmediatamente: **Profile** (arriba a la derecha) → cambiar la contraseña. La del `.env.joplin` deja de servir para el login una vez cambiada; se conserva solo como registro de qué se creó.

Expected: login exitoso y contraseña cambiada.

- [ ] **Step 4: Crear el usuario de sync (no admin)**

En **Users → Add user**: crear un usuario con un email real y una contraseña propia. **No** marcarlo como admin.

Expected: usuario creado. Con `SIGNUP_ENABLED=false` no hay auto-registro público; este es el único usuario que puede sincronizar.

- [ ] **Step 5: Configurar los clientes Joplin**

En Joplin de escritorio: **Tools → Options → Synchronisation** → tipo **Joplin Server** → URL `https://notas.camilosaldarriaga.com`, con el email y contraseña del usuario del Step 4. Sincronizar.

En el móvil: misma URL y credenciales al crear la cuenta de sincronización.

En el navegador: instalar la extensión **Joplin Web Clipper** y apuntarla a `https://notas.camilosaldarriaga.com`. La configuración CORS del servidor ya incluye `https://joplinapp.org`, que es desde donde carga la extensión.

Expected: una nota creada en escritorio aparece en el servidor y en el móvil tras sincronizar.

---

### Task 8: Cierre y evidencia

**Files:**
- Create: `docs/superpowers/plans/evidencias-joplin.md` (en este repo `app_formacion`)

**Interfaces:**
- Consumes: resultados de Tasks 3-7.
- Produces: el documento de evidencia para revisión independiente.

- [ ] **Step 1: Recolectar la evidencia en un solo comando**

Este bloque se ejecuta en `/home/ubuntu/negocio` (donde está el runtime). La salida se guarda en `/tmp/evidencia-joplin.txt` y se pega verbatim en el documento del Step 2.

Run:
```bash
cd /home/ubuntu/negocio
{
  echo "=== contenedor ==="
  docker compose -f docker-compose.joplin.yml ps
  echo "=== imagen ==="
  docker inspect joplin_server --format '{{.Config.Image}} {{.Image}}'
  echo "=== ping local ==="
  curl -s http://127.0.0.1:22300/api/ping
  echo
  echo "=== ping publico ==="
  curl -s -o /dev/null -w '%{http_code}\n' https://notas.camilosaldarriaga.com/api/ping
  echo "=== red ==="
  docker inspect joplin_server --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{$v.IPAddress}}{{end}}'
  echo "=== limites ==="
  docker inspect joplin_server --format 'memory={{.HostConfig.Memory}} cpus={{.HostConfig.NanoCpus}}'
  echo "=== base y extension ==="
  docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select extname from pg_extension order by 1"
  docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select count(*) from information_schema.tables where table_schema='public'"
  echo "=== usuarios ==="
  docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select email, is_admin from users order by email"
  echo "=== aislamiento ==="
  docker exec sostenibilidad_db psql -U admin -d joplin -tAc "select has_database_privilege('joplin','formacion','CONNECT')"
  echo "=== dump ==="
  ls -la backups/joplin-init-*.dump
  echo "=== stack intacto ==="
  git status --porcelain docker-compose.yml .env
  docker ps --format '{{.Names}}\t{{.Status}}' | sort
} 2>&1 | tee /tmp/evidencia-joplin.txt
```

- [ ] **Step 2: Escribir el documento de evidencia**

Crear `/home/ubuntu/negocio/data/app_formacion/docs/superpowers/plans/evidencias-joplin.md` con: la salida de Step 1 pegada verbatim, la lista de lo que quedó implementado, lo que quedó pendiente (el respaldo fuera del host, si no se hizo), y los riesgos residuales de la spec.

- [ ] **Step 3: Commit en este repo (app_formacion)**

Run:
```bash
cd /home/ubuntu/negocio/data/app_formacion
git add docs/superpowers/plans/evidencias-joplin.md
git commit -m "docs(joplin): evidencias del montaje del servidor de notas"
```

Este commit sí es automático: es en el repo de trabajo, no en el de negocio.

---

## Pendientes declarados (fuera de este plan)

- **Réplica de backup fuera del host.** El dump de Task 5 queda en el mismo disco al 88%. Un `pg_dump` periódico copiado a otro destino es lo que cierra el riesgo real de pérdida.
- **`MAILER_ENABLED`** para verificación de email por registro. No aplicable con un solo usuario creado desde admin.
- **MFA / LDAP / SAML**: no aplican.
- **Collation mismatch de la instancia `sostenibilidad_db`**: preexistente, afecta a `postgres` y `template1`, no se corrige aquí.7. **`COOKIES_SECURE=false`** (2026-12-10, post-despliegue): al loguearse tras registrar el Public Hostname, Joplin lanzaba "Cannot send secure cookie over unencrypted connection". Causa: `dist/utils/cookies.js` fija `secure: cookieSecure` y Koa solo respeta `X-Forwarded-Proto` con `app.proxy=true`, que Joplin 3.7.6 no activa (verificado en `dist/app.js`). Fix: `COOKIES_SECURE=false` en compose; riesgo residual acotado al loopback del host; se recomienda "Always Use HTTPS" en la zona de Cloudflare. Login verificado: credenciales invalidas -> 400 sin excepcion de cookie.
8. **Mailer SES** (2026-12-10, post-despliegue): el flujo de cambio de email de Joplin envia un correo de confirmacion; sin SMTP configurado no salia. Joplin 3.7.6 usa `MAILER_ENABLED/HOST/PORT/SECURITY/AUTH_USER/AUTH_PASSWORD/NOREPLY_EMAIL/NOREPLY_NAME` (verificado en `dist/env.js` y `dist/services/EmailService.js`). Se mapean desde el `.env` principal del host (SES `email-smtp.us-east-2.amazonaws.com:587`, STARTTLS, from `AWS_SES_FROM`), sin duplicar secretos: el arranque pasa dos `--env-file` (`.env` y `.env.joplin`). Verificado con `nodemailer.verify()` dentro del contenedor: "SMTP OK - SES autentica".
