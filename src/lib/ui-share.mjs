// Direcciones para difundir una ficha. Lo que se comparte es la ficha canónica; el enlace corto de
// estación sigue existiendo porque registra la lectura de campo, pero ya no es lo que se pega en un chat.

function basePublica(appPublicUrl) {
  return String(appPublicUrl || '').trim().replace(/\/+$/, '');
}

/** Ficha pública, sin parámetros de origen: es la dirección que queda bien en cualquier chat. */
export function urlCanonica({ appPublicUrl = '', slug = '' } = {}) {
  const base = basePublica(appPublicUrl);
  if (!base || !slug) return '';
  return `${base}/p/${encodeURIComponent(slug)}`;
}

/** Enlace corto que se lee con cámara en taller o estación. */
export function urlEstacion({ appPublicUrl = '', slug = '' } = {}) {
  const base = basePublica(appPublicUrl);
  if (!base || !slug) return '';
  return `${base}/go/${encodeURIComponent(slug)}`;
}

/** Destinos listos para abrir en WhatsApp, correo y X. Devuelve null si no hay dirección que compartir. */
export function enlacesCompartir({ appPublicUrl = '', slug = '', titulo = '' } = {}) {
  const destino = urlCanonica({ appPublicUrl, slug });
  if (!destino) return null;
  const nombre = String(titulo || '').trim();
  const texto = nombre || 'Recurso del Hub Iwagé';
  return {
    destino,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(nombre ? `${nombre}\n${destino}` : destino)}`,
    correo: `mailto:?subject=${encodeURIComponent(texto)}&body=${encodeURIComponent(destino)}`,
    x: `https://x.com/intent/tweet?text=${encodeURIComponent(texto)}&url=${encodeURIComponent(destino)}`,
  };
}
