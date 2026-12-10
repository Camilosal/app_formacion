# Evidencias — Joplin Server self-hosted (2026-12-10)

Plan: `2026-12-10-joplin-server-selfhost.md` · Spec: `2026-12-10-joplin-server-selfhost-design.md`
Este documento solo registra la evidencia de la verificación independiente; el diseño y las
correcciones metodológicas viven en spec/plan (no se reproducen aquí).

## Estado final del servicio (verificado 2026-12-10 ~21:20 UTC-5)

| Aspecto | Evidencia |
|---|---|
| Contenedor | `joplin_server` — `running`, `healthy`, reinicios=0, `restart=always` |
| Imagen | `joplin/server:arm64-3.7.6` (pinned vía `JOPLIN_IMAGE_TAG`) |
| Consumo | 245.4 MiB / 512 MiB límite; CPU 0.74 %; límites aplicados: 536870912 B, 500000000 nanoCpus |
| Puerto | publicado solo en `127.0.0.1:22300` (sin exposición externa) |
| Red | `negocio_negocio_default` (alias `joplin_server`, `joplin`), proyecto compose aislado `joplin` |
| Ping local | `{"status":"ok"}` forrando Host `notas.camilosaldarriaga.com` |
| Ping público | `https://notas.camilosaldarriaga.com/api/ping` → HTTP 200 |
| Base de datos | rol/base propios `joplin/joplin` en `sostenibilidad_db` (PG 16.16, `TEMPLATE template0`); 27 tablas; extensión `uuid-ossp` |
| Usuarios | 1 usuario: `camilosal@me.com` (admin). Sin usuarios extra; registro público desactivado (`SIGNUP_ENABLED=false`) |
| Mailer | SES del host (`email-smtp.us-east-2.amazonaws.com:587`, STARTTLS, from `info@espaciosplus.com`); `nodemailer.verify()` → "SMTP OK"; flujo real de confirmación de email verificado end-to-end (el usuario confirmó el cambio de correo) |
| Sincronización | verificada por el usuario desde la app de Joplin (destino "Joplin Server", opción normal, no SAML) |

## Secretos e ignorancia en git

- `/home/ubuntu/negocio/.env.joplin` → modo `600`; contraseñas generadas con `openssl rand -base64 24`; nunca se imprimieron en chat ni logs.
- `git check-ignore` confirma: `.env.joplin` (regla `.gitignore:44`) y `data/joplin/` (regla `.gitignore:24`) excluidos del repo del stack.
- El compose referencia el `.env` principal solo para el mailer (`--env-file .env --env-file .env.joplin`); no se duplicaron secretos en `.env.joplin`.

## Respaldo y restauración

- Dump inicial (pre-uso): `backups/joplin-init-20261210T193405Z.dump` (76 408 B).
- Dump de estado real (post-sincronización): `backups/joplin-20261210T211931Z.dump` (669 989 B).
- Prueba de restauración: `pg_restore` a la base `joplin_restore_test` — 27 tablas restauradas = 27 originales; base de prueba eliminada después.
- Comando de respaldo: `docker exec sostenibilidad_db pg_dump -U admin -Fc joplin > backups/joplin-<ts>.dump`
- Comando de restauración: `docker exec -i sostenibilidad_db pg_restore -U admin -d joplin --clean --if-exists < backups/<archivo>.dump`

## Integridad del stack preexistente

- `formacion.iwage.co/api/health` → HTTP 200 (inalterado).
- `nextcloud_app`: `Up 10 days`, `127.0.0.1:8090/status.php` → HTTP 200. (El nombre `cloud.iwage.co` no resuelve en DNS público — condición preexistente, ajena a este trabajo.)
- Anomalías preexistentes detectadas durante el Task 6, NO causadas por este despliegue (registradas en el plan):
  1. `docker-compose.yml` del stack con cambios sin commitear (+457/−16, config n8n instancia-AI).
  2. `n8n_sandbox_api` en crash-loop (RestartCount 8667, `permission denied` sobre `/tls/api/control-grpc-api-client.key`).

## Riesgos residuales aceptados (con justificación en spec/plan)

- **Cookies sin flag `Secure`** (`COOKIES_SECURE=false`): Joplin 3.7.6 no confía en `X-Forwarded-Proto`. Único tramo en claro = loopback del host. Mitigación **activa y verificada**: "Always Use HTTPS" en la zona Cloudflare — `http://notas.camilosaldarriaga.com/login` responde `301 → https://` desde el borde (comprobado 2026-12-10).
- **Rate-limiting por IP degenerado**: `cloudflared` no reenvía `X-Real-IP`; el servidor ve siempre `172.18.0.1`. Aceptable para un usuario; reabrir si hay varios.
- **Sincronización con la cuenta admin** (`camilosal@me.com`): funciona, pero rota/revocar implica tocar la cuenta de gestión. Opcional: crear usuario de sync dedicado desde Admin.

## Operaciones habituales

```bash
cd /home/ubuntu/negocio
# estado / logs
docker ps --filter name=joplin_server && docker logs --tail 50 joplin_server
# recrear tras editar compose o .env.joplin (los dos env-files son obligatorios)
docker compose --env-file .env --env-file .env.joplin -f docker-compose.joplin.yml up -d
# actualizar versión: cambiar JOPLIN_IMAGE_TAG en .env.joplin + up -d (dump previo)
```
