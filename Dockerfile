# ── Build Stage ────────────────────────────────────────────
FROM node:26-alpine AS build
WORKDIR /app
# Astro no necesita navegadores para compilar: evita que @playwright/test los baje en npm ci
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Dependencias de build para módulos nativos (sharp, onnxruntime-node)
RUN apk add --no-cache python3 make g++ cmake vips-dev

COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps

COPY . .
RUN npm run build
RUN npm prune --omit=dev

# Crear stub de onnxruntime-node para Alpine/musl
# Los binaries nativos de onnxruntime-node requieren glibc (incompatible con musl)
# Este stub NO falla en el import, sino al usar, para que Transformers.js haga fallback a WASM
RUN mkdir -p node_modules/onnxruntime-node && \
    echo '{"name":"onnxruntime-node","version":"0.0.0","main":"index.js"}' > node_modules/onnxruntime-node/package.json && \
    printf 'class InferenceSession {\n  static create() {\n    const err = new Error("onnxruntime-node native bindings not available on Alpine/musl");\n    err.code = "MODULE_NOT_FOUND";\n    return Promise.reject(err);\n  }\n}\nclass OrtError extends Error {}\nmodule.exports = { InferenceSession, OrtError };' > node_modules/onnxruntime-node/index.js

# Crear directorio de cache para Transformers.js con permisos correctos
RUN mkdir -p /app/node_modules/@xenova/transformers/.cache && \
    chown -R astro:astro /app/node_modules/@xenova/transformers/.cache 2>/dev/null || true

# ── Production Stage ───────────────────────────────────────
FROM node:26-alpine AS production
ARG GIT_SHA=unknown
ENV APP_GIT_SHA=${GIT_SHA}
WORKDIR /app

# Forzar backend WASM para Transformers.js (evita onnxruntime-node que requiere glibc)
ENV TRANSFORMERS_BACKEND=wasm

# Runtime dependencies: nginx, vips (para sharp), y utilidades
# vips-dev proporciona libvips-cpp.so necesaria para sharp
RUN apk add --no-cache nginx libcap curl su-exec poppler-utils vips vips-dev

# Crear directorio de cache para Transformers.js con permisos correctos
# Usamos /tmp/transformers-cache porque es writable por cualquier usuario
RUN mkdir -p /tmp/transformers-cache && chmod 777 /tmp/transformers-cache
RUN mkdir -p /var/cache/nginx && chown -R nginx:nginx /var/cache/nginx

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json

# public/ NO se copia a runtime. Con `output: 'server'` el build ya vuelca cada archivo de public/
# dentro de dist/client/, y @astrojs/node los sirve desde ahí: la copia aparte eran 9.7 MB muertos
# y una segunda fuente de verdad para el mismo activo. Comprobado borrando /app/public de la imagen
# desplegada (negocio-formacion_app) y sirviendo con nginx + SSR en 4328: favicon, logos, fuentes
# Inter/Source Serif, KaTeX, ciclo/, mundos/ y robots.txt siguen respondiendo 200 con los mismos
# bytes, y una ruta inexistente devuelve 404. Si algún día el runtime escribiera dentro de public/
# (generación de imágenes OG, por ejemplo), esto hay que reabrirlo.

COPY --chown=root:nginx nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --chown=root:nginx nginx.conf /etc/nginx/http.d/default.conf

RUN addgroup -g 1001 -S astro && adduser -u 1001 -S astro -G astro && \
    mkdir -p /app/private-files/recursos /app/private-files/evidencias && \
    chown -R astro:astro /app/private-files && \
    chmod 750 /app/private-files && \
    touch /etc/nginx/snippets/staging-robots.conf && \
    chown root:nginx /etc/nginx/snippets/staging-robots.conf && \
    chown -R nginx:nginx /var/lib/nginx /var/log/nginx /run /etc/nginx && \
    setcap 'cap_net_bind_service=+ep' /usr/sbin/nginx

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget -q --spider http://127.0.0.1/api/health || exit 1

RUN printf '%s\n' \
    '#!/bin/sh' \
    'mkdir -p /app/private-files/recursos /app/private-files/evidencias' \
    'chown -R astro:astro /app/private-files' \
    'chmod 750 /app/private-files' \
    'if [ "${STAGING_NOINDEX:-0}" = "1" ]; then' \
    '  printf "add_header X-Robots-Tag \"noindex, nofollow, noarchive\" always;\n" > /etc/nginx/snippets/staging-robots.conf' \
    'else' \
    '  : > /etc/nginx/snippets/staging-robots.conf' \
    'fi' \
    'nginx -g "daemon off;" &' \
    'sleep 2' \
    'exec su-exec astro node ./dist/server/entry.mjs' \
    > /start.sh && chmod +x /start.sh

CMD ["/start.sh"]
