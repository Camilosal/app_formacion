import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import {
  GOVERNANCE_CAPABILITIES,
  operatorMatchesResourceBrand,
  scanForbiddenVakContent,
} from '../../../../lib/kh-governance-core.mjs';
import {
  applyHabilitacionSuspension,
  validateHabilitacionPayload,
} from '../../../../lib/kh11-specialists-core.mjs';
import {
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function buildHabilitacionCode() {
  return `HAB-${new Date().getUTCFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function buildScopeTarget(record: Record<string, any>) {
  return {
    slug: record?.recurso?.slug || undefined,
    marca: record?.marca || record?.recurso?.marca || (record?.marcaSlug ? { slug: record.marcaSlug } : null),
  };
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();
  const prestadorOperativoId = (url.searchParams.get('prestadorOperativoId') || '').trim();
  const codigo = (url.searchParams.get('codigo') || '').trim();

  try {
    const filters: Record<string, any> = {};
    if (recursoSlug) filters.recurso = { slug: { $eq: recursoSlug } };
    if (prestadorOperativoId) filters.prestador_operativo_id = { $eq: prestadorOperativoId };
    if (codigo) filters.codigo = { $eq: codigo };

    const res = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
      filters,
      populate: ['recurso', 'recurso.marca', 'marca', 'perfil_productor'],
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 100 },
    });

    const items = (res.data || []).filter((item) => {
      const target = buildScopeTarget(item);
      if (!target.marca && !target.slug) {
        return auth.session.role === 'superadmin';
      }
      return operatorMatchesResourceBrand(auth.session, target);
    });

    return opJson({ ok: true, habilitaciones: items });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando habilitaciones' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || 'upsert').trim().toLowerCase();

  try {
    if (action === 'suspend') {
      const documentId = String(body.documentId || '').trim();
      const codigo = String(body.codigo || '').trim();
      const motivo = String(body.motivo || body.observaciones || '').trim();

      if (!documentId && !codigo) {
        return opJson({ ok: false, error: 'documentId o codigo requerido para suspender.' }, 400);
      }

      const existingRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
        filters: documentId ? { documentId: { $eq: documentId } } : { codigo: { $eq: codigo } },
        populate: ['recurso', 'recurso.marca', 'marca'],
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0] || null;
      if (!existing) {
        return opJson({ ok: false, error: 'Habilitación no encontrada.' }, 404);
      }

      const capErr = assertOperatorCapability(
        auth.session,
        buildScopeTarget(existing),
        GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
      );
      if (capErr) return capErr;

      const susp = applyHabilitacionSuspension(existing, {
        motivo,
        actor: auth.session.username,
      });
      if (!susp.ok || !susp.data) {
        return opJson({ ok: false, error: susp.error || 'No se pudo suspender la habilitación.' }, 400);
      }

      const updated = await strapiUpdate<Record<string, any>>(
        'habilitaciones-especialistas',
        existing.documentId,
        susp.data,
      );
      return opJson({ ok: true, habilitacion: updated.data });
    }

    const vakHits = scanForbiddenVakContent(body);
    if (vakHits.length > 0) {
      return opJson(
        { ok: false, code: 'vak_forbidden', error: `Contenido VAK prohibido: ${vakHits[0].reason}` },
        400,
      );
    }

    let recursoRecord: Record<string, any> | null = null;
    const recursoSlug = String(body.recursoSlug || '').trim();
    const recursoDocId = String(body.recursoDocumentId || '').trim();
    if (recursoDocId || recursoSlug) {
      const rRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'draft',
        filters: recursoDocId ? { documentId: { $eq: recursoDocId } } : { slug: { $eq: recursoSlug } },
        populate: ['marca'],
        pagination: { pageSize: 1 },
      });
      recursoRecord = rRes.data?.[0] || null;
      if (!recursoRecord) {
        const rPub = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
          status: 'published',
          filters: recursoDocId ? { documentId: { $eq: recursoDocId } } : { slug: { $eq: recursoSlug } },
          populate: ['marca'],
          pagination: { pageSize: 1 },
        });
        recursoRecord = rPub.data?.[0] || null;
      }
    }

    let marcaRecord: Record<string, any> | null = recursoRecord?.marca || null;
    if (!marcaRecord && (body.marcaDocumentId || body.marcaSlug)) {
      const mRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: body.marcaDocumentId
          ? { documentId: { $eq: String(body.marcaDocumentId).trim() } }
          : { slug: { $eq: String(body.marcaSlug).trim() } },
        pagination: { pageSize: 1 },
      });
      marcaRecord = mRes.data?.[0] || null;
    }

    const scopeTarget = {
      slug: recursoRecord?.slug || recursoSlug || undefined,
      marca: marcaRecord || (body.marcaSlug ? { slug: String(body.marcaSlug).trim() } : null),
    };
    const capErr = assertOperatorCapability(
      auth.session,
      scopeTarget,
      GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
    );
    if (capErr) return capErr;

    const validated = validateHabilitacionPayload(body);
    if (!validated.ok || !validated.data) {
      return opJson({ ok: false, error: validated.errors.join('; ') }, 400);
    }

    const codigo = validated.data.codigo || buildHabilitacionCode();
    const payload: Record<string, any> = {
      ...validated.data,
      codigo,
      ...(recursoRecord?.documentId ? { recurso: recursoRecord.documentId } : {}),
      ...(marcaRecord?.documentId ? { marca: marcaRecord.documentId } : {}),
      ...(body.perfilProductorDocumentId ? { perfil_productor: String(body.perfilProductorDocumentId).trim() } : {}),
    };

    const documentId = String(body.documentId || '').trim();
    let existingId = documentId;
    if (!existingId && body.codigo) {
      const exRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
        filters: { codigo: { $eq: codigo } },
        pagination: { pageSize: 1 },
      });
      existingId = exRes.data?.[0]?.documentId || '';
    }

    const saved = existingId
      ? await strapiUpdate<Record<string, any>>('habilitaciones-especialistas', existingId, payload)
      : await strapiCreate<Record<string, any>>('habilitaciones-especialistas', payload);

    return opJson({ ok: true, habilitacion: saved.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error guardando habilitación' }, 500);
  }
};
