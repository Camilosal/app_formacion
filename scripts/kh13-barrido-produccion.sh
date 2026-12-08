#!/bin/bash
# KH-13.10 — barrido de la superficie publicada contra un entorno en marcha.
#   bash scripts/kh13-barrido-produccion.sh [base]        base por defecto http://127.0.0.1:4328
# Una petición por URL y en serie: el limit_req general de nginx (nginx.conf, 300 r/m por IP)
# responde 503 a los sondeos paralelos, y ese 503 no es un defecto de producto.
set -u
B=${1:-http://127.0.0.1:4328}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

curl -s "$B/sitemap.xml" | grep -oE '<loc>[^<]+' | sed 's|<loc>https://formacion.iwage.co||' | sort -u > "$T/locs"
echo "# base: $B | urls del sitemap: $(wc -l < "$T/locs")"

while read -r u; do
  f=$(mktemp)
  code=$(curl -s -m 30 -o "$f" -w '%{http_code}' "$B$u")
  can=$(grep -oE '<link rel="canonical" href="[^"]+"' "$f" | sed 's/.*href="//; s/"//; s|https://formacion.iwage.co||' | head -1)
  seal=$(grep -c 'kh13.digest.v1' "$f")
  printf '%s\t%s\t%s\t%s\n' "$code" "$u" "$can" "$seal"
  sleep 0.22
done < "$T/locs" > "$T/res.tsv"

echo "# estados: $(cut -f1 "$T/res.tsv" | sort | uniq -c | tr '\n' ' ')"
echo "# canonical discordante de la propia URL: $(awk -F'\t' '$1==200 && $3!=$2' "$T/res.tsv" | wc -l)"
awk -F'\t' '$1==200 && $3!=$2 {print "#   " $2 " -> " $3}' "$T/res.tsv" | head -10
echo "# 200 sin canonical: $(awk -F'\t' '$1==200 && $3==""' "$T/res.tsv" | wc -l)"
echo "# 200 con sello kh13.digest.v1 visible: $(awk -F'\t' '$1==200 && $4>0' "$T/res.tsv" | wc -l)"

echo "# rutas legadas del defecto 10:"
for u in /nosotros /contacto; do
  printf "#   %-11s %s -> %s\n" "$u" "$(curl -s -o /dev/null -w '%{http_code}' "$B$u")" \
    "$(curl -s -o /dev/null -D - "$B$u" | grep -i '^location' | tr -d '\r' | cut -d' ' -f2)"
  sleep 0.22
done

echo "# slugs jubilados de /confianza:"
for p in transparencia-y-cambios terminos-y-condiciones privacidad-y-datos-personales \
  consentimientos-y-autorizaciones derechos-consumidor-y-retracto acompanamiento-especializado \
  certificaciones-y-constancias portafolio-y-evidencias propiedad-intelectual-y-licencias \
  conducta-comunitaria ia-responsable-e-interoperabilidad aliados-y-terceros; do
  printf "#   %-46s %s -> %s\n" "/confianza/$p" "$(curl -s -o /dev/null -w '%{http_code}' "$B/confianza/$p")" \
    "$(curl -s -o /dev/null -D - "$B/confianza/$p" | grep -i '^location' | tr -d '\r' | cut -d' ' -f2-)"
  sleep 0.22
done

echo "# detalle por url (estado, ruta, canonical, sellos visibles):"
cat "$T/res.tsv"
