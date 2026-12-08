// KH-13.12 — carga del corpus que alimenta al asistente.
//
// Solo revisiones publicada + vigente de las familias del Centro de Ayuda: es el mismo conjunto
// que ya se enlaza en /ayuda, así que el asistente no puede citar una pieza que la web no publique.

import { strapiFetch } from './strapi';
import { cacheGet, cacheSet } from './redis';
import { proyectarPiezaPublicada } from './kh13-asistente-core.mjs';
import { HELP_FAMILIAS } from './kh13-help-core.mjs';

const CLAVE_CACHE = 'kh13:asistente:corpus:v1';
const TTL_SEGUNDOS = 300;

export async function cargarCorpusAsistente({ forzar = false } = {}) {
  if (!forzar) {
    const cacheado = await cacheGet(CLAVE_CACHE);
    if (cacheado) return cacheado;
  }

  const piezas = [];
  const pageSize = 200;
  for (let pagina = 1; pagina <= 10; pagina += 1) {
    const res = await strapiFetch('revisiones-articulo', {
      filters: {
        estado: { $eq: 'publicada' },
        articulo: { familia: { $in: HELP_FAMILIAS } },
      },
      fields: ['titulo', 'resumen', 'cuerpo', 'numero', 'digest', 'estado', 'es_vigente', 'publicada_at'],
      populate: { articulo: { fields: ['clave', 'familia', 'slug'] } },
      sort: ['articulo.clave:asc'],
      pagination: { page: pagina, pageSize },
    });
    const filas = res.data || [];
    for (const rev of filas) {
      // Doble cierre, como en /ayuda: el filtro es el atajo y esta puerta es la regla. Una
      // revisión archivada o borrador que se cuele por un `filters` mal interpretado no puede
      // llegar a citarse.
      if (rev?.estado !== 'publicada' || rev?.es_vigente !== true) continue;
      const pieza = proyectarPiezaPublicada(rev);
      if (pieza.clave && pieza.canonical && pieza.cuerpo) piezas.push(pieza);
    }
    const total = res.meta?.pagination?.total ?? piezas.length;
    if (!filas.length || piezas.length >= total) break;
  }

  piezas.sort((a, b) => String(a.clave).localeCompare(String(b.clave), 'es'));
  await cacheSet(CLAVE_CACHE, piezas, TTL_SEGUNDOS);
  return piezas;
}
