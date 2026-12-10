# Design — Joplin Server self-hosted (notas)

**Fecha:** 2026-12-10
**Estado:** aprobado en conversación, pendiente de revisión escrita
**Alcance:** montaje de un servicio nuevo fuera de este repo (`/home/ubuntu/negocio`). Este documento vive en `app_formacion` porque es el workspace de trabajo; no hay código de la app tocado.

## Objetivo

Tener un servidor Joplin propio para sincronizar notas entre escritorio y móvil, con el Web Clipper del navegador, sin depender de Joplin Cloud y sin abrir puertos nuevos en el host.

Decisiones ya tomadas con el usuario:

| Decisión | elección |
|---|---|
| Rol del servidor | self-host puro (sync + Web Clipper), sin Joplin Cloud |
| Dónde | contenedor aislado, compose propio, volumen/DB separados de la app |
| Exposición | HTTPS vía el túnel Cloudflare ya existente en el host |
| Dominio | `notas.camilosaldarriaga.com` (cambio posterior al diseño inicial, que decía `notas.iwage.co`) |
| Base de datos | PostgreSQL en `sostenibilidad_db`, rol y base propios |

## Contexto verificado del host

- Host `aarch64` (Ubuntu 22.04), Docker Compose v5.6.1.
- Stack productivo en `/home/ubuntu/negocio/docker-compose.yml` (~40 servicios, red `negocio_negocio_default`).
- `sostenibilidad_db`: PostgreSQL 16.16, usuario `admin`, 20 bases. Patrón por-app: `nextcloud`, `formacion`, `documenso`, `listmonk`.
- Extensiones disponibles: `uuid-ossp 1.1`, `pgcrypto 1.3`, `citext 1.6`.
- **Collation mismatch preexistente**: la base `postgres` y `template1` fueron creadas con glibc 2.36 y el SO provee 2.41. No afecta a `nextcloud`/`formacion`. Se evita crear la BD de Joplin desde `template1`.
- **Edge**: `cloudflared.service` de systemd, tunnel remotely-managed por token. El host **no** escucha 80/443. Las rutas hostname→servicio se configuran en el dashboard de Cloudflare, no en este servidor.
- Disco al ~88% de 194 GB.
- Sin joplin presente: ni contenedor, ni imagen, ni puertos 22300/8091 ocupados.

## Variables de configuración (verificadas en la fuente)

Fuente: `packages/server/src/env.ts` y `.env-sample` del repo `laurent22/joplin` (branch `dev`), y README de `joplin/server` en Docker Hub.

| Variable | Default | Valor aquí | Por qué |
|---|---|---|---|
| `APP_PORT` | 22300 | 22300 | puerto del servidor |
| `APP_BASE_URL` | `''` | `https://<domain>` | URL base pública; **no** se llama `APP_URL` |
| `COOKIES_SECURE` | false | **false** | Joplin 3.7.6 no confia en X-Forwarded-Proto (sin `app.proxy=true` en Koa); una cookie Secure revienta sobre el HTTP plano del tunnel. Ver correccion 7 del plan. |
| `SIGNUP_ENABLED` | **false** | false | ya es el default; se declara explícito, no es un "cierre" activo |
| `DEFAULT_ADMIN_PASSWORD` | `admin` | desde env, obligatoria | el servicio va expuesto; no se deja `admin` |
| `DB_CLIENT` | `sqlite3` | `pg` | producción |
| `POSTGRES_CONNECTION_STRING` | `''` | construida en compose | connection string única; Joplin **no** crea rol ni base |
| `STORAGE_DRIVER` | `Type=Database` | `Type=Database` | todo el estado en una sola base → backup = un `pg_dump` |
| `MAILER_ENABLED` | false | false | sin correo; se activa después si hace falta verificación de email |
| `SUPPORT_EMAIL` | `'SUPPORT_EMAIL'` | desde env | el default es un placeholder que el admin debe reemplazar |
| `CORS_ALLOWED_DOMAINS` | incluye `https://joplinapp.org` | default | requerido para que el Web Clipper funcione |
| `LOG_LEVEL` | info | info | — |

**Correcciones sobre el diseño inicial** (la fuente oficial desmintió tres suposiciones):

- `ENABLE_REGISTRATION` no existe; la variable es `SIGNUP_ENABLED` y ya viene en `false`.
- `ENCRYPT_OUTPUT` no existe en el servidor (es opción del cliente). Se eliminó.
- No existe puerto 28683 para el Web Clipper; el Clipper habla con el propio servidor en 22300. Se publica **un solo puerto**.

## Arquitectura

```
Joplin desktop / movil / Web Clipper
        |  HTTPS
        v
Cloudflare edge  (certificado gestionado por Cloudflare)
        |  tunnel de token  (cloudflared.service, ya existe)
        |  Public Hostname: <JOPLIN_DOMAIN> -> http://joplin_server:22300
        v
negocio_negocio_default  (red bridge existente)
        |
        v
joplin_server:22300   [compose project: joplin, aislado]
        |
        v
sostenibilidad_db:5432  ->  database `joplin`, role `joplin`
```

Un solo contenedor, un solo puerto publicado en `127.0.0.1`. Sin proxy propio, sin volumes de datos (todo vive en Postgres), sin servicios nuevos en el compose grande.

## Archivos

### 1. `/home/ubuntu/negocio/docker-compose.joplin.yml` (nuevo)

Compose project `joplin` (implícito por el nombre del archivo). Un solo servicio:

- `image: joplin/server:arm64-3.7.6` — pinned a versión y arquitectura. **No** `latest`: en este host buildkit descarta la imagen previa al reasignar tag, así que `latest` dejaría sin rollback reproducible.
- `container_name: joplin_server`, `restart: always`, `TZ: America/Bogota`.
- `ports: ["127.0.0.1:22300:22300"]` — solo loopback; el acceso público entra por el túnel.
- `depends_on`: **retirado en ejecución**. Dos razones verificadas: (a) compose no valida `depends_on` hacia servicios de otro archivo compose (`invalid compose project`); (b) `sostenibilidad_db` no tiene healthcheck definido (`Healthcheck: null`), así que `service_healthy` nunca habría pasado. La protección contra arrancar a medias recae en `restart: always` + el healthcheck propio.
- **Healthcheck**: `node -e "require('http').get(...headers:{Host:'${JOPLIN_DOMAIN}'}...)"` contra `/api/ping`. Tres hallazgos lo obligaron: (1) Joplin 3.7.6 valida el origin de cada request contra el host de `APP_BASE_URL` (`isValidOrigin` en `routeUtils.js`), así que cualquier request con host distinto da `404 Invalid origin`; (2) la imagen node-slim no trae ni `wget` ni `curl`; (3) `fetch` de undici ignora el override de Host, pero `http.get` con header explícito sí lo honra (Koa deriva el origin del Host header).
- **Contraseña de admin ausente**: compose NO falla con variables sin definir (solo avisa y usa string vacío, verificado). El guard real es el script de generación de `.env.joplin`, que aborta si alguna de las 5 claves queda vacía.
- `networks: negocio_default` mapeada a `name: negocio_negocio_default`, `external: true` — el túnel resuelve `joplin_server` por DNS de compose sin tocar el compose grande.
- `deploy.resources.limits`: `cpus: '0.5'`, `memory: 512M`.
- `logging`: `json-file`, `max-size: 10m`, `max-file: '3'` (igual que los vecinos del stack).
- `environment` según la tabla de arriba; `POSTGRES_CONNECTION_STRING` armada como `postgresql://joplin:${JOPLIN_DB_PASSWORD}@sostenibilidad_db:5432/joplin`.
- `healthcheck`: ver arriba. Endpoint verificado en la fuente: `packages/server/src/routes/api/ping.ts` define `router.public = true` y responde `{ status: 'ok' }`; el propio `app.ts` lo sugiere como prueba (`curl ${apiBaseUrl}/api/ping`). No requiere autenticación ni header de versión (`apiVersionHandler` solo actúa si el cliente manda `x-api-min-version`).

### 2. `/home/ubuntu/negocio/.env.joplin` (nuevo, gitignored) + `.env.joplin.example` (nuevo, versionado)

Claves: `JOPLIN_IMAGE_TAG`, `JOPLIN_DOMAIN`, `JOPLIN_DB_PASSWORD`, `JOPLIN_ADMIN_PASSWORD`, `JOPLIN_SUPPORT_EMAIL`.

- `.env` ya está en `.gitignore` del repo de negocio; `.env.joplin` se añade con la misma regla.
- `.env.joplin.example` lleva las claves con valores vacíos, como `env.example` en app_formacion.
- `JOPLIN_ADMIN_PASSWORD` y `JOPLIN_DB_PASSWORD` se generan con `openssl rand -base64 24`.

### 3. `/home/ubuntu/negocio/.gitignore` (1 línea)

Añadir `data/joplin/` junto a la lista de directorios de datos ya excluidos. Con Postgres no se crea ese directorio, pero la regla queda por si más adelante se activa `STORAGE_DRIVER=Type=Filesystem`.

**No se muta** `docker-compose.yml` ni `.env` del stack. Ningún deploy del sitio puede recrear o romper el contenedor de notas.

## Setup de base de datos

Ejecutado una sola vez con `admin` (el usuario superusuario de la instancia):

```sql
CREATE ROLE joplin LOGIN PASSWORD '<JOPLIN_DB_PASSWORD>';
CREATE DATABASE joplin OWNER joplin
  ENCODING 'UTF8' LC_COLLATE 'en_US.utf8' LC_CTYPE 'en_US.utf8' TEMPLATE template0;
```

Luego, conectado a `joplin`:

```sql
CREATE EXTENSION "uuid-ossp";
```

`TEMPLATE template0` (no `template1`) para no heredar el collation mismatch de la instancia. Joplin corre sus migraciones solo (`DB_AUTO_MIGRATION` default `true`); no se crean tablas a mano.

Aislamiento: el rol `joplin` es dueño solo de su base. No se le concede acceso a las otras 19.

## Pasos manuales del usuario (fuera del alcance automatizable)

1. Dashboard de Cloudflare → Tunnel → **Public Hostname**: `notas.camilosaldarriaga.com` → HTTP → `joplin_server:22300`.
2. Verificar que Cloudflare reenvía **`X-Real-IP`**. El README de Joplin Server lo exige: sin ese header, los rate limits se pueden saltar enviando el header uno mismo.
3. Abrir `https://notas.camilosaldarriaga.com`, entrar como `admin@localhost` con `JOPLIN_ADMIN_PASSWORD` y **cambiar la contraseña** (Profile).
4. Crear un usuario **no-admin** en Users para sincronizar los clientes (el admin no debería sincronizar).

## Manejo de errores

- **DB caída al arrancar**: sin `depends_on` (inviable, ver arriba), Joplin intenta conectar, falla y `restart: always` reintenta hasta que la DB vuelva. El healthcheck lo marca unhealthy mientras tanto, pero un contenedor unhealthy no se reinicia solo (solo si termina).
- **Migraciones**: `DB_AUTO_MIGRATION=true` y `DB_ALLOW_INCOMPLETE_MIGRATIONS=false` (defaults). Si una migración falla, el contenedor no queda "medio migrado" en silencio: hay que verlo en los logs.
- **Variables de entorno sin definir**: compose solo avisa (usa string vacío). El guard vive en el script que genera `.env.joplin`: aborta si alguna clave queda vacía.
- **Origin validation**: todo request cuyo host no coincida con `APP_BASE_URL` se rechaza con 404. Consecuencia operativa: el diagnóstico local solo funciona forzando el Host header (`curl -H "Host: notas.camilosaldarriaga.com" http://127.0.0.1:22300/...`).

## Verificación

Evidencia que se entrega al cerrar:

1. `docker compose -f docker-compose.joplin.yml config` válido y `docker compose ... up -d` → contenedor `healthy`.
2. `curl -s http://127.0.0.1:22300/api/ping` → `{"status":"ok",...}` y el healthcheck del contenedor en `healthy`.
3. `GET https://notas.camilosaldarriaga.com` desde el host → 200/redirect al login por el túnel, con certificado válido.
4. Login admin exitoso y creación del usuario de sync.
5. Sync real: cliente de escritorio apuntando al servidor, crear nota y verla sincronizar.
6. Backup y restauración de prueba: `pg_dump -Fc joplin` (convención `backups/*.dump`) + restore en una base temporal y conteo de filas.

## Fuera de alcance (diferido, declarado)

- **Réplica de backup fuera del host.** El estado vive en la misma instancia Postgres y el mismo disco al 88%. Un `pg_dump` nocturno copiado fuera de la máquina es lo que cierra ese riesgo; no se incluye en este alcance.
- **Correo / verificación de email** (`MAILER_ENABLED`). Sin él, los usuarios se crean desde el admin sin verificar email. Suficiente para un usuario propio.
- **MFA, LDAP, SAML, Stripe, Transcribe**: no aplican.
- **Cambio de `STORAGE_DRIVER` a filesystem/S3**: la migración está soportada (`STORAGE_DRIVER_FALLBACK`) pero no se activa.

## Riesgos residuales

- **Instancia Postgres compartida** por 20 apps: un `docker restart sostenibilidad_db` tumba Joplin junto con todo lo demás. Aislado por rol y base, no por proceso.
- **Un solo disco, sin réplica**: ver "fuera de alcance".
- **Collation mismatch de la instancia**: se evita en la BD de Joplin con `template0`, pero el aviso seguirá apareciendo en otros logs de la instancia. Es preexistente y no se corrige aquí.
- **Dependencia del túnel de Cloudflare**: si el tunnel se cae o la cuenta Cloudflare tiene un problema, las notas dejan de ser accesibles remotamente (siguen accesibles en los clientes con datos locales).
- **El token del túnel está en `/etc/systemd/system/cloudflared.service` en claro**: preexistente, fuera de alcance, pero conviene saberlo.