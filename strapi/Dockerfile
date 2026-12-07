FROM node:26-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci && npm cache clean --force

COPY . .
RUN mkdir -p public/uploads public/uploads/privado private-files

# Heap de 4 GB para el build del admin panel de Strapi v5
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN npm run build

# tsc no copia archivos .json a dist/, pero Strapi en producción los carga desde dist/src/
RUN cd src && find . -name "schema.json" -exec sh -c 'mkdir -p "$(dirname "../dist/src/$1")" && cp "$1" "../dist/src/$1"' _ {} \;
RUN cd src && find components -type f -name "*.json" -exec sh -c 'mkdir -p "$(dirname "../dist/src/$1")" && cp "$1" "../dist/src/$1"' _ {} \;

# Si dist/src/components queda incompleto, el cargador de Strapi no avisa y el schema sync
# siguiente elimina las tablas components_leccion_*. El build falla si los dos árboles difieren.
# Se comparan las listas RELATIVAS ordenadas de rutas, no los conteos: con un fichero renombrado
# el conteo se conserva (7=7) pero el UID del componente cambia, que es el caso que la guarda de
# conteos dejaba pasar (validado en laboratorio: GUARD_EXIT=0 con video-externo.json renombrado).
RUN src_list=$(cd src/components && find . -name '*.json' | sort) ; \
    dist_list=$(cd dist/src/components 2>/dev/null && find . -name '*.json' | sort) ; \
    src_count=$(printf '%s\n' "$src_list" | sed '/^$/d' | wc -l) ; \
    dist_count=$(printf '%s\n' "$dist_list" | sed '/^$/d' | wc -l) ; \
    echo "componentes .json: src=$src_count dist=$dist_count" && \
    [ -n "$src_list" ] && [ "$src_list" = "$dist_list" ]

EXPOSE 1337
CMD ["npm", "run", "start"]
