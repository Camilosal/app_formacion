#!/bin/bash
# KH-13.10 / KH-13.11 — comprobación de enlaces internos de la superficie publicada.
#   bash scripts/kh13-barrido-enlaces.sh [base]      base por defecto http://127.0.0.1:4328
#   bash scripts/kh13-barrido-enlaces.sh [base] [origen]   origen para los destinos absolutos
# Recorre las URL del sitemap, extrae los href internos de lo que realmente se sirve y pide cada destino
# una sola vez. En serie por el limit_req de nginx (nginx.conf, 300 r/m por IP).
# Un destino 404 es un enlace muerto; un 301 es una ruta jubilada que aún resuelve.
set -u
B=${1:-http://127.0.0.1:4328}
ABS=${2:-https://formacion.iwage.co}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

curl -s "$B/sitemap.xml" | grep -oE '<loc>[^<]+' | sed 's|<loc>https://formacion.iwage.co||' | sort -u > "$T/locs"
echo "# base: $B | páginas leídas: $(wc -l < "$T/locs")"

while read -r u; do
  curl -s -m 30 "$B$u" | grep -oE 'href="[^"]*"' | sed 's/href="//; s/"$//' \
    | sed "s|^$ABS||" \
    | grep -E '^/' | grep -vE '^/(_astro|images|vendor|favicon|api|operacion)' \
    | sed 's/\?.*$//' >> "$T/crudos"
  sleep 0.22
done < "$T/locs"

awk 'NF' "$T/crudos" | sed 's|/$||' | sort -u > "$T/destinos"
[ -s "$T/destinos" ] || { echo "# sin destinos internos"; exit 1; }
echo "# destinos internos únicos: $(wc -l < "$T/destinos")"

while read -r d; do
  loc=$(curl -s -o /dev/null -m 30 -w '%{http_code}\t%{redirect_url}' "$B$d")
  printf '%s\t%s\n' "$loc" "$d"
  sleep 0.22
done < "$T/destinos" > "$T/res.tsv"

echo "# estados: $(cut -f1 "$T/res.tsv" | sort | uniq -c | tr '\n' ' ')"
echo "# 301 rutas jubiladas: $(awk -F'\t' '$1==301' "$T/res.tsv" | wc -l) | 302 salidas declaradas: $(awk -F'\t' '$1==302' "$T/res.tsv" | wc -l)"
awk -F'\t' '$1==302 {print "#   302 " $3 " -> " $2}' "$T/res.tsv" | head -10
# Muerto es el destino que no resuelve: 4xx o 5xx. Un redirect apunta a otra parte, no a la nada.
muertos=$(awk -F'\t' '$1>=400' "$T/res.tsv" | wc -l)
echo "# muertos (4xx o 5xx): $muertos"
awk -F'\t' '$1>=400 {print "#   " $1 " " $3}' "$T/res.tsv" | head -20
echo "# detalle por destino (estado, destino adonde va, ruta pedida):"
cat "$T/res.tsv"
[ "$muertos" -eq 0 ]
