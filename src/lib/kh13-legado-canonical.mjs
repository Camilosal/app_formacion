import { canonicalUrl } from './kh13-editorial-taxonomia.mjs';

// El catálogo estático (KH-13.2/13.3/13.4) y el núcleo editorial publican la misma pieza y comparten
// clave, pero no siempre slug. La autoridad es la clave: si el núcleo ya publicó esa pieza, su
// canónica es la única, y la ruta legada debe moverse en vez de servir un duplicado que se
// auto-declara canónico. Es la misma regla que el sitemap aplica con `clavesPublicadas`.
const sinBarraFinal = (p) => String(p || '').replace(/\/+$/, '') || '/';

export function decidirRedireccionLegado({ pathActual, revision } = {}) {
  const familia = String(revision?.familia || '').trim();
  const slug = String(revision?.slug || '').trim();
  if (!familia || !slug) return null;
  const destino = canonicalUrl({ familia, slug });
  if (!destino) return null;
  // Coincidir consigo mismo devolvería un 301 en bucle: el catálogo y el núcleo ya usan el mismo slug.
  return sinBarraFinal(destino) === sinBarraFinal(pathActual) ? null : destino;
}
