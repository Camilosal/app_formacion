import { buildGovernanceAuditPayload, operatorMatchesResourceBrand } from './kh-governance-core.mjs';
import { loadKnowledgeResourceBundle, type LoadedResourceBundle } from './kh-resource-loader';
import type { OperatorSession } from './auth';
import { strapiCreate, strapiFetch } from './strapi';

export async function loadEditableResourceBundle(input: {
  recursoSlug?: string | null;
  recursoDocumentId?: string | null;
}): Promise<{ bundle: LoadedResourceBundle; strapiStatus: 'draft' | 'published' } | null> {
  const published = await loadKnowledgeResourceBundle({
    recursoSlug: input.recursoSlug || undefined,
    recursoDocumentId: input.recursoDocumentId || undefined,
    status: 'published',
  });
  const draft = await loadKnowledgeResourceBundle({
    recursoSlug: input.recursoSlug || undefined,
    recursoDocumentId: input.recursoDocumentId || undefined,
    status: 'draft',
  });

  if (draft && published) {
    const draftUpdated = Date.parse(String(draft.recurso?.updatedAt || '')) || 0;
    const pubUpdated = Date.parse(String(published.recurso?.updatedAt || '')) || 0;
    return draftUpdated >= pubUpdated
      ? { bundle: draft, strapiStatus: 'published' }
      : { bundle: published, strapiStatus: 'published' };
  }
  if (published) return { bundle: published, strapiStatus: 'published' };
  if (draft) return { bundle: draft, strapiStatus: 'draft' };
  return null;
}

export async function recordGovernanceAudit(
  input: Record<string, any>,
  options: { strict?: boolean } = {},
): Promise<{ ok: boolean; record?: Record<string, any>; error?: string }> {
  const payload = buildGovernanceAuditPayload(input);
  try {
    const created = await strapiCreate<Record<string, any>>('registros-editoriales', payload);
    return { ok: true, record: created.data };
  } catch (err: any) {
    if (options.strict) {
      throw err;
    }
    return { ok: false, error: err?.message || 'Error registrando auditoría editorial' };
  }
}

export async function listGovernanceAudit(input: {
  operatorSession: OperatorSession;
  recursoSlug?: string;
  recursoDocumentId?: string;
  marcaSlug?: string;
  accion?: string;
  pageSize?: number;
}): Promise<Array<Record<string, any>>> {
  const filters: Record<string, any> = {};
  if (input.recursoSlug) {
    filters.recurso_slug = { $eq: input.recursoSlug.trim() };
  } else if (input.recursoDocumentId) {
    filters.recurso = { documentId: { $eq: input.recursoDocumentId.trim() } };
  }
  if (input.marcaSlug) {
    filters.marca_slug = { $eq: input.marcaSlug.trim().toLowerCase() };
  }
  if (input.accion) {
    filters.accion = { $eq: input.accion.trim() };
  }

  try {
    const res = await strapiFetch<Record<string, any>>('registros-editoriales', {
      ...(Object.keys(filters).length > 0 ? { filters } : {}),
      sort: ['ocurrido_at:desc', 'createdAt:desc'],
      pagination: { pageSize: Math.min(200, Math.max(1, Number(input.pageSize || 50))) },
    });

    return (res.data || []).filter((entry) =>
      operatorMatchesResourceBrand(input.operatorSession, {
        slug: entry.recurso_slug,
        marcaSlug: entry.marca_slug,
      }),
    );
  } catch {
    return [];
  }
}
