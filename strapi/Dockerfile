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
# siguiente elimina las tablas components_leccion_*. El build falla si los conteos difieren.
RUN src_count=$(find src/components -type f -name "*.json" | wc -l) && \
    dist_count=$(find dist/src/components -type f -name "*.json" 2>/dev/null | wc -l) && \
    echo "componentes .json: src=$src_count dist=$dist_count" && \
    [ "$src_count" -gt 0 ] && [ "$src_count" -eq "$dist_count" ]

EXPOSE 1337
CMD ["npm", "run", "start"]
