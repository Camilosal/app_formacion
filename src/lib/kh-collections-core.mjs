export const FAVORITES_COLLECTION_SLUG = 'favoritos';
export const FAVORITES_COLLECTION_NAME = 'Favoritos';

export function normalizeCollectionName(rawName) {
  return String(rawName || '').trim().replace(/\s+/g, ' ');
}

export function slugifyCollectionName(rawName) {
  const base = normalizeCollectionName(rawName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'coleccion';
}

export function validateCollectionName(rawName) {
  const nombre = normalizeCollectionName(rawName);
  if (nombre.length < 2 || nombre.length > 60) {
    return { ok: false, error: 'El nombre de la colección debe tener entre 2 y 60 caracteres.' };
  }
  const slug = slugifyCollectionName(nombre);
  if (slug === FAVORITES_COLLECTION_SLUG) {
    return { ok: false, error: 'El nombre "Favoritos" está reservado para tu colección principal.' };
  }
  return { ok: true, nombre, slug };
}

export function validateCollectionOwnership(collection, subjectKey) {
  if (!collection || !subjectKey) return false;
  return String(collection.subject_key || '').trim() === String(subjectKey || '').trim();
}

export function serializeUserCollection(collection) {
  const recursos = Array.isArray(collection?.recursos)
    ? collection.recursos.filter((r) => r && r.slug).map((r) => ({
        documentId: r.documentId,
        slug: r.slug,
        titulo: r.titulo,
        tipoRecurso: r.tipo_recurso,
        modalidadEntrega: r.modalidad_entrega,
      }))
    : [];
  return {
    documentId: collection.documentId,
    nombre: collection.nombre,
    slug: collection.slug,
    descripcion: collection.descripcion || null,
    esFavoritos: Boolean(collection.es_favoritos),
    orden: Number(collection.orden ?? 0),
    recursos,
  };
}
