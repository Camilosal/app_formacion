import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import {
  applyWhiteHatAppreciation,
  isContributionPublic,
  projectPublicContribution,
  summarizeParticipationLadder,
  validateContributionInput,
} from '../../../lib/kh-comunidad-core.mjs';
import { resolveSubjectKey } from '../../../lib/evidencias-acl.mjs';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();
  const tipo = (url.searchParams.get('tipo') || '').trim();

  try {
    const filters: Record<string, any> = {
      estado_moderacion: { $in: ['publicada', 'resuelta'] },
    };
    if (recursoSlug) {
      filters.recurso = { slug: { $eq: recursoSlug } };
    }
    if (tipo) {
      filters.tipo = { $eq: tipo };
    }

    const res = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
      filters,
      populate: {
        recurso: { populate: ['marca'] },
        parent_contribucion: true,
      },
      sort: ['createdAt:desc'],
      pagination: { pageSize: 100 },
    });

    const rawPublic = (res.data || []).filter(isContributionPublic);
    const items = rawPublic.map(projectPublicContribution).filter(Boolean);
    const resumenCoP = summarizeParticipationLadder(rawPublic);

    return json({ ok: true, items, resumenCoP });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando comunidad.' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  if (!session) return json({ ok: false, error: 'Inicia sesión para participar en la comunidad.' }, 401);

  const subjectKey = resolveSubjectKey({
    subject_key: session.subjectKey || null,
    documentId: session.estudianteDocumentId || null,
  });
  if (!subjectKey || subjectKey === 'est_anon') {
    return json({ ok: false, error: 'No se pudo verificar tu identidad de estudiante.' }, 403);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || 'create').trim();

  try {
    if (action === 'create') {
      const validated = validateContributionInput({
        ...body,
        autor_alias_publico: body.autor_alias_publico || session.nombre,
      });
      if (!validated.ok) {
        return json({ ok: false, code: validated.code, error: validated.error }, 400);
      }

      const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        filters: { slug: { $eq: validated.data.recursoSlug } },
        populate: ['marca'],
        pagination: { pageSize: 1 },
      });
      const recurso = recRes.data?.[0];
      if (!recurso?.documentId) {
        return json({ ok: false, error: 'Recurso no encontrado o no publicado.' }, 404);
      }

      let parentDocId: string | null = null;
      if (validated.data.parentCodigo) {
        const pRes = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
          filters: { codigo: { $eq: validated.data.parentCodigo } },
          pagination: { pageSize: 1 },
        });
        parentDocId = pRes.data?.[0]?.documentId || null;
      }

      let proyectoDocId: string | null = null;
      if (validated.data.proyectoCodigo) {
        const prRes = await strapiFetch<Record<string, any>>('proyectos-usuario', {
          filters: { codigo: { $eq: validated.data.proyectoCodigo }, subject_key: { $eq: subjectKey } },
          pagination: { pageSize: 1 },
        });
        proyectoDocId = prRes.data?.[0]?.documentId || null;
      }

      const nowIso = new Date().toISOString();
      const codigo = `COM-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const created = await strapiCreate<Record<string, any>>('contribuciones-comunidad', {
        codigo,
        recurso: recurso.documentId,
        ...(parentDocId ? { parent_contribucion: parentDocId } : {}),
        ...(proyectoDocId ? { proyecto: proyectoDocId } : {}),
        actor_subject_key: subjectKey,
        autor_alias_publico: validated.data.autor_alias_publico,
        rol_participante: 'aprendiz',
        tipo: validated.data.tipo,
        contenido_md: validated.data.contenido_md,
        estado_moderacion: 'pendiente',
        consentimiento_publicacion_at: nowIso,
        consentimiento_revocado_at: null,
        reconocimientos_white_hat: 0,
        reconocedores_subject_keys_json: [],
        metadata_json: {
          convocatoriaColaboradores: validated.data.convocatoriaColaboradores,
        },
      });

      await emitLearningEvent({
        actorSubjectKey: subjectKey,
        verb: validated.data.tipo === 'reporte_campo' ? 'logged_error' : 'submitted_artifact',
        objectType: 'recurso-conocimiento',
        objectId: codigo,
        objectSlug: recurso.slug,
        marcaSlug: recurso.marca?.slug || null,
        channel: 'portal_web',
        result: { completed: true, tipoContribucion: validated.data.tipo },
        context: { codigoContribucion: codigo, channel: 'comunidad_curada' },
        recursoDocumentId: recurso.documentId,
        ...(proyectoDocId ? { proyectoDocumentId: proyectoDocId } : {}),
      }).catch(() => {});

      return json(
        {
          ok: true,
          contribucion: projectPublicContribution({ ...created.data, recurso }),
          mensaje: 'Contribución enviada a moderación curada. No será pública hasta revisión del facilitador/mediador.',
        },
        201,
      );
    }

    if (action === 'revoke_consent') {
      const codigo = String(body.codigo || '').trim();
      if (!codigo) return json({ ok: false, error: 'codigo requerido.' }, 400);

      const res = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
        filters: { codigo: { $eq: codigo } },
        pagination: { pageSize: 1 },
      });
      const existing = res.data?.[0];
      if (!existing?.documentId) return json({ ok: false, error: 'Contribución no encontrada.' }, 404);
      if (existing.actor_subject_key !== subjectKey) {
        return json({ ok: false, error: 'Solo el autor titular puede revocar el consentimiento.' }, 403);
      }

      const updated = await strapiUpdate<Record<string, any>>('contribuciones-comunidad', existing.documentId, {
        consentimiento_revocado_at: new Date().toISOString(),
        estado_moderacion: 'oculta',
      });

      return json({ ok: true, revocada: true, estado_moderacion: updated.data?.estado_moderacion });
    }

    if (action === 'recognize') {
      const codigo = String(body.codigo || '').trim();
      if (!codigo) return json({ ok: false, error: 'codigo requerido.' }, 400);

      const res = await strapiFetch<Record<string, any>>('contribuciones-comunidad', {
        filters: { codigo: { $eq: codigo } },
        populate: ['recurso'],
        pagination: { pageSize: 1 },
      });
      const existing = res.data?.[0];
      if (!existing?.documentId) return json({ ok: false, error: 'Contribución no encontrada.' }, 404);

      const outcome = applyWhiteHatAppreciation({ contribucion: existing, actorSubjectKey: subjectKey });
      if (!outcome.ok) {
        return json({ ok: false, code: outcome.code, error: outcome.error }, outcome.status);
      }
      if (!outcome.idempotent) {
        await strapiUpdate<Record<string, any>>('contribuciones-comunidad', existing.documentId, {
          reconocimientos_white_hat: outcome.reconocimientos_white_hat,
          reconocedores_subject_keys_json: outcome.reconocedores_subject_keys_json,
        });
      }

      return json({
        ok: true,
        idempotent: outcome.idempotent,
        reconocimientos_white_hat: outcome.reconocimientos_white_hat,
      });
    }

    return json({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error procesando contribución comunitaria.' }, 500);
  }
};
