import { normalizeEtapas } from './kh12-routes-core.mjs';
import { cacheGet, cacheSet } from './redis';
import { strapiFetch } from './strapi';

function getReservasApiUrl(): string {
  return (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
}

const MEMORY_CACHE_TTL_MS = 60_000;
const REDIS_CACHE_KEY = 'kh12:reservas_catalog_v1';
const REDIS_STALE_KEY = 'kh12:reservas_catalog_stale_v1';

let cachedReservas: { expiresAt: number; items: Array<Record<string, any>> } | null = null;

export async function fetchReservasEcosystemCatalog(opts: {
  origen?: string;
  q?: string;
  bypassCache?: boolean;
} = {}): Promise<{ ok: boolean; degraded: boolean; staleFallback?: boolean; items: Array<Record<string, any>> }> {
  const now = Date.now();
  let items: Array<Record<string, any>> | null =
    !opts.bypassCache && cachedReservas && cachedReservas.expiresAt > now ? cachedReservas.items : null;

  if (!items && !opts.bypassCache) {
    const redisFresh = await cacheGet<Array<Record<string, any>>>(REDIS_CACHE_KEY);
    if (Array.isArray(redisFresh)) {
      items = redisFresh;
      cachedReservas = { expiresAt: now + MEMORY_CACHE_TTL_MS, items };
    }
  }

  let degraded = false;
  let staleFallback = false;
  if (!items) {
    try {
      const res = await fetch(`${getReservasApiUrl()}/api/recursos?solo_elegibles_rutas=true`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      items = Array.isArray(json?.data) ? json.data : [];
      cachedReservas = { expiresAt: now + MEMORY_CACHE_TTL_MS, items };
      await Promise.all([
        cacheSet(REDIS_CACHE_KEY, items, 90),
        cacheSet(REDIS_STALE_KEY, items, 1800),
      ]).catch(() => {});
    } catch {
      degraded = true;
      if (cachedReservas?.items?.length) {
        items = cachedReservas.items;
        staleFallback = true;
      } else {
        const redisStale = await cacheGet<Array<Record<string, any>>>(REDIS_STALE_KEY);
        if (Array.isArray(redisStale) && redisStale.length > 0) {
          items = redisStale;
          staleFallback = true;
        } else {
          items = [];
        }
      }
    }
  }

  let filtered = items;
  if (opts.origen) {
    const cleanOrig = opts.origen.trim();
    filtered = filtered.filter((it) => String(it.origen || '') === cleanOrig);
  }
  if (opts.q) {
    const qLower = opts.q.trim().toLowerCase();
    filtered = filtered.filter(
      (it) =>
        String(it.nombre || '').toLowerCase().includes(qLower) ||
        String(it.slug || '').toLowerCase().includes(qLower),
    );
  }

  return { ok: !degraded, degraded, staleFallback, items: filtered };
}

export function buildReservasSlugMap(items: Array<Record<string, any>>): Map<string, Record<string, any>> {
  const map = new Map<string, Record<string, any>>();
  for (const item of items || []) {
    const slug = String(item?.slug || '').trim();
    if (slug) map.set(slug, item);
  }
  return map;
}

export async function loadPublishedRoutesCatalog(): Promise<Array<Record<string, any>>> {
  try {
    const res = await strapiFetch<Record<string, any>>('rutas-conocimiento', {
      status: 'published',
      filters: {
        estado_editorial: { $in: ['publicado', 'en_actualizacion'] },
      },
      populate: {
        marca: true,
        portada: true,
        etapas: {
          populate: {
            nodos: {
              populate: ['recurso'],
            },
          },
        },
      },
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 50 },
    });
    return (res.data || []).map((ruta) => ({
      ...ruta,
      etapas: normalizeEtapas(ruta.etapas || []),
    }));
  } catch {
    return [];
  }
}

export async function loadRouteDetailBySlug(
  slug: string,
  opts: { includeDraft?: boolean } = {},
): Promise<{
  ruta: Record<string, any> | null;
  etapas: Array<Record<string, any>>;
  reservasDegraded: boolean;
  reservasMap: Map<string, Record<string, any>>;
  proyectosPublicos: Array<Record<string, any>>;
  clinicaDudas: Array<Record<string, any>>;
}> {
  const cleanSlug = String(slug || '').trim();
  const populate = {
    marca: true,
    portada: true,
    etapas: {
      populate: {
        nodos: {
          populate: {
            recurso: {
              populate: ['marca', 'portada', 'programa_aprendizaje'],
            },
          },
        },
      },
    },
  };

  let ruta: Record<string, any> | null = null;
  if (opts.includeDraft) {
    const [draftRes, pubRes] = await Promise.all([
      strapiFetch<Record<string, any>>('rutas-conocimiento', {
        status: 'draft',
        filters: { slug: { $eq: cleanSlug } },
        populate,
        pagination: { pageSize: 1 },
      }).catch(() => ({ data: [] })),
      strapiFetch<Record<string, any>>('rutas-conocimiento', {
        status: 'published',
        filters: { slug: { $eq: cleanSlug } },
        populate,
        pagination: { pageSize: 1 },
      }).catch(() => ({ data: [] })),
    ]);
    ruta = draftRes.data?.[0] || pubRes.data?.[0] || null;
  } else {
    const pubRes = await strapiFetch<Record<string, any>>('rutas-conocimiento', {
      status: 'published',
      filters: {
        slug: { $eq: cleanSlug },
        estado_editorial: { $in: ['publicado', 'en_actualizacion'] },
      },
      populate,
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    ruta = pubRes.data?.[0] || null;
  }

  if (!ruta) {
    return {
      ruta: null,
      etapas: [],
      reservasDegraded: false,
      reservasMap: new Map(),
      proyectosPublicos: [],
      clinicaDudas: [],
    };
  }

  const etapas = normalizeEtapas(ruta.etapas || []);
  const childResourceDocIds: string[] = [];
  const childResourceLabelByDocId = new Map<string, string>();
  for (const etapa of etapas) {
    for (const nodo of etapa.nodos || []) {
      const rec = nodo?.recurso;
      if (rec?.documentId) {
        childResourceDocIds.push(String(rec.documentId));
        childResourceLabelByDocId.set(String(rec.documentId), String(rec.titulo || rec.slug || ''));
      }
    }
  }
  const uniqueChildIds = [...new Set(childResourceDocIds)];

  const [reservasRes, proyectosRes, dudasRes] = await Promise.all([
    fetchReservasEcosystemCatalog(),
    strapiFetch<Record<string, any>>('proyectos-usuario', {
      filters: {
        consentimiento_portafolio: { $eq: true },
        ...(uniqueChildIds.length > 0
          ? {
              $or: [
                { ruta_conocimiento: { documentId: { $eq: ruta.documentId } } },
                { recurso: { documentId: { $in: uniqueChildIds } } },
              ],
            }
          : { ruta_conocimiento: { documentId: { $eq: ruta.documentId } } }),
      },
      populate: ['estudiante', 'recurso', 'ruta_conocimiento', 'hitos'],
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 30 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('contribuciones-comunidad', {
      filters: {
        estado_moderacion: { $in: ['publicada', 'resuelta'] },
        consentimiento_revocado_at: { $null: true },
        ...(uniqueChildIds.length > 0
          ? {
              $or: [
                { ruta_conocimiento: { documentId: { $eq: ruta.documentId } } },
                { recurso: { documentId: { $in: uniqueChildIds } } },
              ],
            }
          : { ruta_conocimiento: { documentId: { $eq: ruta.documentId } } }),
      },
      populate: ['recurso', 'ruta_conocimiento', 'parent_contribucion'],
      sort: ['reconocimientos_white_hat:desc', 'createdAt:desc'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] })),
  ]);

  const proyectosPublicos = (proyectosRes.data || []).map((p) => ({
    documentId: p.documentId,
    codigo: p.codigo,
    titulo: p.titulo,
    descripcion: p.descripcion,
    estado: p.estado,
    autorNombre: p.estudiante?.nombre || 'Miembro Iwagé',
    origenLabel: p.ruta_conocimiento?.documentId === ruta.documentId
      ? 'Proyecto completo de la ruta'
      : childResourceLabelByDocId.get(String(p.recurso?.documentId || '')) || 'Recurso de la ruta',
    recursoSlug: p.recurso?.slug || null,
    hitosCompletados: Array.isArray(p.hitos) ? p.hitos.filter((h: any) => h?.estado === 'completado').length : 0,
    hitosTotal: Array.isArray(p.hitos) ? p.hitos.length : 0,
  }));

  const clinicaDudas = (dudasRes.data || []).map((c) => ({
    documentId: c.documentId,
    codigo: c.codigo,
    tipo: c.tipo,
    contenido_md: c.contenido_md,
    autor_alias_publico: c.autor_alias_publico || 'Comunidad Iwagé',
    rol_participante: c.rol_participante,
    estado_moderacion: c.estado_moderacion,
    reconocimientos_white_hat: Number(c.reconocimientos_white_hat || 0),
    recursoSlug: c.recurso?.slug || null,
    recursoTitulo: c.recurso?.titulo || (c.ruta_conocimiento ? 'General de la ruta' : null),
    parentDocumentId: c.parent_contribucion?.documentId || null,
    createdAt: c.createdAt,
  }));

  return {
    ruta,
    etapas,
    reservasDegraded: reservasRes.degraded,
    reservasMap: buildReservasSlugMap(reservasRes.items),
    proyectosPublicos,
    clinicaDudas,
  };
}
