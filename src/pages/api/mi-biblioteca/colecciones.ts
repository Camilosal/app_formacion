import type { APIRoute } from 'astro';
import {
  FAVORITES_COLLECTION_NAME,
  FAVORITES_COLLECTION_SLUG,
  serializeUserCollection,
  slugifyCollectionName,
  validateCollectionName,
  validateCollectionOwnership,
} from '../../../lib/kh-collections-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiCreate, strapiDelete, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}

async function resolveSessionIdentity(session: NonNullable<Awaited<ReturnType<typeof getPortalSession>>>) {
  let subjectKey = session.subjectKey || null;
  let estudianteDocId = session.estudianteDocumentId || null;

  if (!subjectKey || !estudianteDocId) {
    const estRes = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: estudianteDocId
        ? { documentId: { $eq: estudianteDocId } }
        : { email: { $eqi: session.email } },
      pagination: { pageSize: 1 },
    });
    const est = estRes.data?.[0];
    if (est?.documentId) {
      estudianteDocId = est.documentId;
      subjectKey = est.subject_key || subjectKey;
    }
  }

  return { subjectKey, estudianteDocId };
}

async function fetchUserCollections(subjectKey: string) {
  const res = await strapiFetch<Record<string, any>>('colecciones-usuario', {
    filters: { subject_key: { $eq: subjectKey } },
    populate: ['recursos'],
    sort: ['es_favoritos:desc', 'orden:asc', 'createdAt:asc'],
    pagination: { pageSize: 50 },
  });
  return (res.data || []).map(serializeUserCollection);
}

async function findOrCreateFavoritesCollection(subjectKey: string, estudianteDocId: string | null) {
  const existing = await strapiFetch<Record<string, any>>('colecciones-usuario', {
    filters: {
      subject_key: { $eq: subjectKey },
      slug: { $eq: FAVORITES_COLLECTION_SLUG },
    },
    populate: ['recursos'],
    pagination: { pageSize: 1 },
  });
  if (existing.data?.[0]) return existing.data[0];

  const created = await strapiCreate<Record<string, any>>('colecciones-usuario', {
    nombre: FAVORITES_COLLECTION_NAME,
    slug: FAVORITES_COLLECTION_SLUG,
    descripcion: 'Recursos guardados como favoritos para consultar luego (no concede acceso protegido).',
    es_favoritos: true,
    subject_key: subjectKey,
    orden: 0,
    ...(estudianteDocId ? { estudiante: estudianteDocId } : {}),
  });
  const loaded = await strapiFetchOne<Record<string, any>>('colecciones-usuario', created.data.documentId, {
    populate: ['recursos'],
  });
  return loaded.data;
}

async function findPublishedResourceBySlug(slug: string) {
  const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
    status: 'published',
    filters: { slug: { $eq: slug } },
    pagination: { pageSize: 1 },
  });
  return res.data?.[0] || null;
}

export const GET: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  try {
    const { subjectKey } = await resolveSessionIdentity(session);
    if (!subjectKey) {
      return json({
        ok: true,
        subjectKey: null,
        favoritesSlug: FAVORITES_COLLECTION_SLUG,
        colecciones: [],
        savedResourceSlugs: [],
      });
    }

    const colecciones = await fetchUserCollections(subjectKey);
    const savedSlugs = Array.from(
      new Set(colecciones.flatMap((c: any) => (c.recursos || []).map((r: any) => r.slug).filter(Boolean))),
    );
    const fav = colecciones.find((c: any) => c.esFavoritos || c.slug === FAVORITES_COLLECTION_SLUG);

    return json({
      ok: true,
      subjectKey,
      favoritesSlug: FAVORITES_COLLECTION_SLUG,
      colecciones,
      favoriteSlugs: (fav?.recursos || []).map((r: any) => r.slug),
      savedResourceSlugs: savedSlugs,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando colecciones' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || '').trim();
  if (!action) {
    return json({ ok: false, error: 'action requerida' }, 400);
  }

  try {
    const { subjectKey, estudianteDocId } = await resolveSessionIdentity(session);
    if (!subjectKey) {
      return json({ ok: false, error: 'Identidad sin subject_key resoluble', code: 'identity_unavailable' }, 400);
    }

    if (action === 'toggle_favorite') {
      const recursoSlug = String(body.recursoSlug || '').trim();
      const recurso = await findPublishedResourceBySlug(recursoSlug);
      if (!recurso?.documentId) {
        return json({ ok: false, error: 'Recurso no encontrado', code: 'not_found' }, 404);
      }
      const fav = await findOrCreateFavoritesCollection(subjectKey, estudianteDocId);
      const currentIds: string[] = Array.isArray(fav.recursos)
        ? fav.recursos.map((r: any) => r.documentId).filter(Boolean)
        : [];
      const exists = currentIds.includes(recurso.documentId);
      const nextIds = exists
        ? currentIds.filter((id) => id !== recurso.documentId)
        : [...currentIds, recurso.documentId];

      await strapiUpdate('colecciones-usuario', fav.documentId, { recursos: nextIds });
      const colecciones = await fetchUserCollections(subjectKey);
      return json({
        ok: true,
        action,
        favorited: !exists,
        recursoSlug,
        colecciones,
      });
    }

    if (action === 'create_collection') {
      const check = validateCollectionName(body.nombre);
      if (!check.ok) {
        return json({ ok: false, error: check.error, code: 'invalid_collection_name' }, 400);
      }

      const existing = await strapiFetch<Record<string, any>>('colecciones-usuario', {
        filters: {
          subject_key: { $eq: subjectKey },
          slug: { $eq: check.slug },
        },
        pagination: { pageSize: 1 },
      });
      if (existing.data?.[0]) {
        return json({ ok: false, error: 'Ya tienes una colección con un nombre equivalente.', code: 'duplicate_collection' }, 409);
      }

      const created = await strapiCreate<Record<string, any>>('colecciones-usuario', {
        nombre: check.nombre,
        slug: slugifyCollectionName(check.nombre),
        descripcion: typeof body.descripcion === 'string' ? body.descripcion.trim().slice(0, 300) || null : null,
        es_favoritos: false,
        subject_key: subjectKey,
        orden: 10,
        ...(estudianteDocId ? { estudiante: estudianteDocId } : {}),
      });

      const colecciones = await fetchUserCollections(subjectKey);
      return json({ ok: true, action, createdDocumentId: created.data.documentId, colecciones });
    }

    if (action === 'add_resource' || action === 'remove_resource') {
      const collectionDocumentId = String(body.collectionDocumentId || '').trim();
      const recursoSlug = String(body.recursoSlug || '').trim();
      if (!collectionDocumentId || !recursoSlug) {
        return json({ ok: false, error: 'collectionDocumentId y recursoSlug son requeridos' }, 400);
      }

      const colRes = await strapiFetchOne<Record<string, any>>('colecciones-usuario', collectionDocumentId, {
        populate: ['recursos'],
      }).catch(() => null);
      const col = colRes?.data;
      if (!col?.documentId) {
        return json({ ok: false, error: 'Colección no encontrada', code: 'not_found' }, 404);
      }
      if (!validateCollectionOwnership(col, subjectKey)) {
        return json({ ok: false, error: 'No autorizado sobre esta colección', code: 'forbidden' }, 403);
      }

      const recurso = await findPublishedResourceBySlug(recursoSlug);
      if (!recurso?.documentId) {
        return json({ ok: false, error: 'Recurso no encontrado', code: 'not_found' }, 404);
      }

      const currentIds: string[] = Array.isArray(col.recursos)
        ? col.recursos.map((r: any) => r.documentId).filter(Boolean)
        : [];
      const nextIds =
        action === 'add_resource'
          ? Array.from(new Set([...currentIds, recurso.documentId]))
          : currentIds.filter((id) => id !== recurso.documentId);

      await strapiUpdate('colecciones-usuario', col.documentId, { recursos: nextIds });
      const colecciones = await fetchUserCollections(subjectKey);
      return json({ ok: true, action, colecciones });
    }

    if (action === 'delete_collection') {
      const collectionDocumentId = String(body.collectionDocumentId || '').trim();
      if (!collectionDocumentId) {
        return json({ ok: false, error: 'collectionDocumentId requerido' }, 400);
      }

      const colRes = await strapiFetchOne<Record<string, any>>('colecciones-usuario', collectionDocumentId).catch(() => null);
      const col = colRes?.data;
      if (!col?.documentId) {
        return json({ ok: false, error: 'Colección no encontrada', code: 'not_found' }, 404);
      }
      if (!validateCollectionOwnership(col, subjectKey)) {
        return json({ ok: false, error: 'No autorizado sobre esta colección', code: 'forbidden' }, 403);
      }
      if (col.es_favoritos || col.slug === FAVORITES_COLLECTION_SLUG) {
        return json({ ok: false, error: 'La colección Favoritos no puede eliminarse', code: 'cannot_delete_favorites' }, 400);
      }

      await strapiDelete('colecciones-usuario', col.documentId);
      const colecciones = await fetchUserCollections(subjectKey);
      return json({ ok: true, action, colecciones });
    }

    return json({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error gestionando colección' }, 500);
  }
};
