// Direcciones para ver contenido dentro de la propia ficha. El aula y los archivos se siguen sirviendo
// por sus rutas de siempre; estos parámetros solo le dicen al destino que se muestre sin andamiaje.

function agregarParametro(url, nombre, valor) {
  const destino = String(url || '').trim();
  if (!destino) return '';
  const [sinHash, hash] = destino.split('#');
  if (new RegExp(`[?&]${nombre}(=|$)`).test(sinHash || '')) return destino;
  const unido = (sinHash || '').includes('?') ? '&' : '?';
  return `${sinHash}${unido}${nombre}=${valor}${hash ? `#${hash}` : ''}`;
}

/** Página interna lista para verse dentro del modal de la ficha, sin el menú del portal. */
export function urlEmbebida(url) {
  return agregarParametro(url, 'embed', '1');
}

/** Descarga de un activo pedida como previsualización; el servidor solo cambia Content-Disposition. */
export function urlPreviaActivo(downloadUrl) {
  return agregarParametro(downloadUrl, 'disposicion', 'inline');
}
