import { strapiFetch } from './strapi';
import { decidirRedireccionLegado } from './kh13-legado-canonical.mjs';

// Devuelve la ruta canónica del núcleo cuando `clave` ya tiene revisión publicada y vigente bajo otro
// slug, o null cuando no hay nada que mover (pieza aún no publicada, mismo slug, o Strapi indisponible).
// La consulta vive aquí, y no en cada página, porque el invariante publicada+vigente es uno solo.
export async function resolverLegadoEditorial(
  clave?: string | null,
  pathActual?: string,
): Promise<string | null> {
  const id = String(clave || '').trim();
  if (!id || !pathActual) return null;
  try {
    const res = await strapiFetch<Record<string, any>>('revisiones-articulo', {
      filters: { estado: 'publicada', es_vigente: true, articulo: { clave: id } },
      populate: ['articulo'],
      pagination: { pageSize: 1 },
    });
    return decidirRedireccionLegado({ pathActual, revision: res.data?.[0]?.articulo });
  } catch {
    // Una caída de Strapi no puede convertir el legado en 5xx: la página sigue sirviendo su respaldo.
    return null;
  }
}
