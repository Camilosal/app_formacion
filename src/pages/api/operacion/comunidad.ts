import type { APIRoute } from 'astro';
import {
  MODERATION_STATES,
  PARTICIPANT_ROLES,
  projectPublicContribution,
} from '../../../lib/kh-comunidad-core.mjs';
import { operatorMatchesResourceBrand } from '../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../lib/kh-governance-audit';
import { assertOperatorBrandScope, opJson, requireOperator } from '../../../lib/operacion-recursos-auth';
import { strapiFetch, strapiUpdate } from '../../../lib/strapi';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const estado = (url.searchParams.get('estado') || '').trim();
  const filters: Record<string, any> = {};
  if (estado && MODERATION_STATES.includes(estado)) {
    filters.estado_moderacion = { $eq: estado };
  }

  try {
    const res = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
      ...(Object.keys(filters).length > 0 ? { filters } : {}),
      populate: {
        recurso: { populate: ['marca'] },
        parent_contribucion: true,
      },
      sort: ['createdAt:desc'],
      pagination: { pageSize: 150 },
    });

    const scoped = (res.data || [])
      .filter((item) => operatorMatchesResourceBrand(auth.session, item.recurso || {}))
      .map((item) => ({
        ...projectPublicContribution(item),
        consentimientoVigente: Boolean(item.consentimiento_publicacion_at && !item.consentimiento_revocado_at),
      }));

    return opJson({ ok: true, items: scoped });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando cola comunitaria.' }, 500);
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

  const codigo = String(body.codigo || '').trim();
  const nextEstado = body.estado_moderacion ? String(body.estado_moderacion).trim() : null;
  const nextRol = body.rol_participante ? String(body.rol_participante).trim() : null;

  if (!codigo) return opJson({ ok: false, error: 'codigo es requerido.' }, 400);
  if (nextEstado && !MODERATION_STATES.includes(nextEstado)) {
    return opJson({ ok: false, error: `estado_moderacion inválido: ${nextEstado}` }, 400);
  }
  if (nextRol && !PARTICIPANT_ROLES.includes(nextRol)) {
    return opJson({ ok: false, error: `rol_participante inválido: ${nextRol}` }, 400);
  }

  try {
    const res = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
      filters: { codigo: { $eq: codigo } },
      populate: { recurso: { populate: ['marca'] } },
      pagination: { pageSize: 1 },
    });
    const item = res.data?.[0];
    if (!item?.documentId) return opJson({ ok: false, error: 'Contribución no encontrada.' }, 404);

    const scopeErr = assertOperatorBrandScope(auth.session, item.recurso || {});
    if (scopeErr) return scopeErr;

    if ((nextEstado === 'publicada' || nextEstado === 'resuelta') && (!item.consentimiento_publicacion_at || item.consentimiento_revocado_at)) {
      return opJson(
        {
          ok: false,
          code: 'consent_revoked_or_missing',
          error: 'No se puede publicar una contribución sin consentimiento vigente del titular.',
        },
        409,
      );
    }

    const patch: Record<string, any> = {
      moderado_por: auth.session.username,
      moderado_at: new Date().toISOString(),
    };
    if (nextEstado) patch.estado_moderacion = nextEstado;
    if (nextRol) patch.rol_participante = nextRol;

    const updated = await strapiUpdate<Record<string, any>>('contribuciones-comunidad', item.documentId, patch);

    if (item.recurso) {
      await recordGovernanceAudit({
        recurso: item.recurso,
        operatorSession: auth.session,
        accion: 'moderacion_comunidad',
        observaciones: `Moderación contribución ${codigo}: estado=${nextEstado || item.estado_moderacion}, rol=${nextRol || item.rol_participante}`,
        metadata: { codigo, estadoAnterior: item.estado_moderacion, estadoNuevo: nextEstado, rolNuevo: nextRol },
      });
    }

    return opJson({
      ok: true,
      item: projectPublicContribution({ ...updated.data, recurso: item.recurso }),
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error moderando contribución.' }, 500);
  }
};
