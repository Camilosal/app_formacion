import { strapiAction, strapiFetch, strapiUpdate } from './strapi';

/**
 * Ficha única del Studio.
 *
 * El recurso-conocimiento es la fuente de verdad. Cuando el recurso tiene un
 * programa de aprendizaje vinculado, los 7 campos que existen duplicados en
 * ambos documentos se replican en el mismo guardado para que el aula
 * (`/aula/<programaSlug>/...`) y los certificados no diverjan de la vitrina.
 */
export const CAMPOS_FICHA_DUPLICADOS = [
  'titulo',
  'slug',
  'subtitulo',
  'descripcion',
  'nivel',
  'portada',
  'marca',
] as const;

export type CampoFichaDuplicado = (typeof CAMPOS_FICHA_DUPLICADOS)[number];

export interface FichaFuente {
  titulo?: string | null;
  slug?: string | null;
  subtitulo?: string | null;
  descripcion?: string | null;
  nivel?: string | null;
  portada?: { id?: number | null } | null;
  marca?: { documentId?: string | null } | null;
}

/**
 * Compara la ficha del recurso contra el programa y devuelve solo los campos
 * duplicados que realmente divergen. `null` cuando no hay nada que replicar.
 */
export function buildFichaSyncPayload(
  fuente: FichaFuente,
  destino: FichaFuente | null | undefined,
): Record<string, unknown> | null {
  const payload: Record<string, unknown> = {};

  const titulo = String(fuente.titulo || '').trim();
  if (titulo && titulo !== String(destino?.titulo || '').trim()) payload.titulo = titulo;

  const slug = String(fuente.slug || '').trim().toLowerCase();
  if (slug && slug !== String(destino?.slug || '').trim().toLowerCase()) payload.slug = slug;

  const subtitulo = String(fuente.subtitulo || '').trim();
  if (subtitulo !== String(destino?.subtitulo || '').trim()) payload.subtitulo = subtitulo || null;

  const descripcion = String(fuente.descripcion || '').trim();
  if (descripcion !== String(destino?.descripcion || '').trim()) payload.descripcion = descripcion || null;

  const nivel = String(fuente.nivel || '').trim();
  if (nivel && nivel !== String(destino?.nivel || '').trim()) payload.nivel = nivel;

  const portadaId = Number(fuente.portada?.id || 0);
  if (portadaId && portadaId !== Number(destino?.portada?.id || 0)) payload.portada = portadaId;

  const marcaDocId = String(fuente.marca?.documentId || '').trim();
  if (marcaDocId && marcaDocId !== String(destino?.marca?.documentId || '').trim()) {
    payload.marca = marcaDocId;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

export interface FichaSyncResult {
  ok: boolean;
  skipped: boolean;
  synced: string[];
  error?: string;
}

/**
 * Bajo `status=draft` Strapi siempre devuelve `publishedAt=null`, así que el estado
 * de publicación solo se puede leer preguntando por la versión publicada.
 */
async function isProgramaPublicado(documentId: string): Promise<boolean> {
  try {
    const pub = await strapiFetch<Record<string, any>>('programas', {
      status: 'published',
      filters: { documentId: { $eq: documentId } },
      fields: ['documentId'],
      pagination: { pageSize: 1 },
    });
    return (pub.data || []).length > 0;
  } catch {
    return false;
  }
}

/**
 * Replica los campos duplicados de la ficha del recurso sobre su programa.
 * Nunca lanza: devuelve el resultado para que el endpoint lo reporte al operador.
 */
export async function syncProgramaFichaDesdeRecurso(
  programaDocumentId: string,
  fuente: FichaFuente,
): Promise<FichaSyncResult> {
  const docId = String(programaDocumentId || '').trim();
  if (!docId) return { ok: true, skipped: true, synced: [] };

  try {
    const draft = await strapiFetch<Record<string, any>>('programas', {
      status: 'draft',
      filters: { documentId: { $eq: docId } },
      populate: { marca: true, portada: true },
      pagination: { pageSize: 1 },
    });
    const programa = draft.data?.[0] || null;
    if (!programa) return { ok: true, skipped: true, synced: [] };

    const payload = buildFichaSyncPayload(fuente, programa);
    if (!payload) return { ok: true, skipped: true, synced: [] };

    const estabaPublicado = await isProgramaPublicado(docId);
    await strapiUpdate('programas', docId, payload, { status: 'draft' });
    if (estabaPublicado) {
      await strapiAction(`programas/${encodeURIComponent(docId)}/publish`, 'POST', {
        information: { updatedBy: 'studio-ficha-unica' },
      }).catch(() => null);
    }

    return { ok: true, skipped: false, synced: Object.keys(payload) };
  } catch (err: any) {
    return {
      ok: false,
      skipped: false,
      synced: [],
      error: err?.message || 'No se pudo replicar la ficha en el programa vinculado.',
    };
  }
}
