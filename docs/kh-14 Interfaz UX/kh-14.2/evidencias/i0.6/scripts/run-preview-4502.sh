#!/bin/bash
# Preview KH-14.2 I0.6 (P7): dist del worktree .kh1406-wt, puerto 4502, solo lectura.
# Mismo cableado que .tmp-kh14-2/run-preview-4501.sh (baseline aceptado de I0.5) para que la
# regresión de navegador sea comparable: STRAPI_URL apunta al Strapi de producción y la app solo
# recibe consultas GET durante la suite.
cd /home/ubuntu/negocio/data/app_formacion/.kh1406-wt
ENVS=$(docker exec formacion_web env | grep -E '^(STRAPI_TOKEN|FORMACION_RESERVAS_HMAC_SECRET|FORMACION_RESERVAS_SSO_SECRET|RESERVAS_SYNC_TOKEN|OPERATOR_USERS)=')
set -a; eval "$(printf '%s\n' "$ENVS" | sed 's/^/export /')"; set +a
export STRAPI_URL=http://127.0.0.1:1341
export RESERVAS_API_URL=http://127.0.0.1:4326
export ADMIN_USER=admin ADMIN_PASS=admin
export REDIS_URL=redis://127.0.0.1:6379
export PRIVATE_FILES_DIR=/home/ubuntu/negocio/data/app_formacion/strapi/private-files
export HOST=127.0.0.1 PORT=4502
exec node ./dist/server/entry.mjs
