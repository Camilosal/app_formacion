import type { APIRoute } from 'astro';
import { getAdminSession, getAdminSessionToken } from '../../../../lib/auth';
import { syncStudentBadges } from '../../../../lib/badges-sync';
import { canAccessEvidencia, resolveSubjectKey } from '../../../../lib/evidencias-acl.mjs';
import { applyFeaturedToRubricPayload } from '../../../../lib/facilitator-analytics-core.mjs';
import { evaluateFourLevelRubric } from '../../../../lib/kh-competencias-rubrica.mjs';
import { emitLearningEvent } from '../../../../lib/kh-xapi';
import { notificarEventoFormacion } from '../../../../lib/notificar';
import { strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  const operatorSession = await getAdminSession(adminToken);
  if (!operatorSession) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const entregaDocumentId = typeof body?.entregaDocumentId === 'string' ? body.entregaDocumentId.trim() : '';
  const action = typeof body?.action === 'string' ? body.action.trim() : 'review';
  const requestedEstado =
    body?.estadoRevision === 'aprobada' || body?.estadoRevision === 'ajustes_solicitados'
      ? body.estadoRevision
      : '';
  const feedbackInstructor = typeof body?.feedbackInstructor === 'string' ? body.feedbackInstructor.trim() : '';
  const rawRubrica = body?.rubricaScores && typeof body.rubricaScores === 'object' ? body.rubricaScores : null;
  const hasFeaturedFlag = typeof body?.casoDestacado === 'boolean';
  const requestedFeatured = Boolean(body?.casoDestacado);

  if (!entregaDocumentId || (action !== 'toggle_featured' && !requestedEstado)) {
    return json({ ok: false, error: 'entregaDocumentId y estadoRevision válidos son requeridos.' }, 400);
  }
  if (action === 'toggle_featured' && !hasFeaturedFlag) {
    return json({ ok: false, error: 'casoDestacado booleano es requerido para destacar entrega.' }, 400);
  }

  try {
    const existingRes = await strapiFetchOne<Record<string, any>>('entregas-practicas', entregaDocumentId, {
      populate: {
        matricula: { populate: { estudiante: true, programa: { populate: ['marca'] } } },
        leccion: true,
      },
    });
    const entrega = existingRes.data;
    if (!entrega) {
      return json({ ok: false, error: 'Entrega práctica no encontrada.' }, 404);
    }
    const acl = canAccessEvidencia({ entrega, operatorSession });
    if (!acl.allowed) {
      return json({ ok: false, error: 'No tienes permisos para revisar entregas fuera de tu alcance.' }, 403);
    }

    if (action === 'toggle_featured') {
      const updatedRubric = applyFeaturedToRubricPayload(entrega.rubrica_evaluacion_json, requestedFeatured);
      await strapiUpdate('entregas-practicas', entregaDocumentId, {
        rubrica_evaluacion_json: updatedRubric,
      });
      return json({
        ok: true,
        entregaDocumentId,
        casoDestacado: Boolean(updatedRubric.casoDestacado),
        rubrica: updatedRubric,
      });
    }

    const reglas = entrega.matricula?.programa?.reglas_certificado_json || {};
    const requiresRubric = Boolean(reglas.requiereRubrica4N);

    let rubricResult: Record<string, any> | null = null;
    if (rawRubrica) {
      const evaluated = evaluateFourLevelRubric(rawRubrica, {
        minEjecucion: reglas.minRubricaEjecucion ?? 3,
        minOtras: reglas.minRubricaDimensiones ?? 2,
        evaluador: operatorSession.username,
      });
      if (!evaluated.ok) {
        return json({ ok: false, error: evaluated.error }, 400);
      }
      rubricResult = evaluated;

      if (requestedEstado === 'aprobada' && !evaluated.aprobada) {
        return json(
          {
            ok: false,
            code: 'rubric_threshold_not_met',
            error: `La rúbrica no cumple el umbral aprobatorio: ${evaluated.razonesNoAprobacion.join(' ')}`,
            razonesNoAprobacion: evaluated.razonesNoAprobacion,
          },
          422,
        );
      }
    } else if (requiresRubric && requestedEstado === 'aprobada') {
      return json(
        {
          ok: false,
          code: 'rubric_required',
          error: 'Este programa exige evaluación por rúbrica práctica de 4 niveles antes de aprobar la entrega.',
        },
        422,
      );
    }

    const finalEstado = rubricResult && !rubricResult.aprobada ? 'ajustes_solicitados' : requestedEstado;
    const revisadoAt = new Date().toISOString();
    const resolvedFeatured = hasFeaturedFlag
      ? requestedFeatured
      : Boolean(entrega.rubrica_evaluacion_json?.casoDestacado);
    const rubricToSave = rubricResult
      ? applyFeaturedToRubricPayload(rubricResult, resolvedFeatured)
      : hasFeaturedFlag
        ? applyFeaturedToRubricPayload(entrega.rubrica_evaluacion_json, resolvedFeatured)
        : null;

    await strapiUpdate('entregas-practicas', entregaDocumentId, {
      estado_revision: finalEstado,
      feedback_instructor: feedbackInstructor || null,
      revisado_at: revisadoAt,
      ...(rubricToSave ? { rubrica_evaluacion_json: rubricToSave } : {}),
    });

    notificarEventoFormacion({
      eventType: 'entrega.revisada',
      eventId: `frm_entrev_${entregaDocumentId}_${finalEstado}`,
      data: {
        entregaDocumentId,
        estadoRevision: finalEstado,
        feedbackInstructor: feedbackInstructor || null,
        rubricaResumen: rubricResult ? rubricResult.scores : null,
        matriculaCodigo: entrega.matricula?.codigo || null,
        programaSlug: entrega.matricula?.programa?.slug || null,
        leccionTitulo: entrega.leccion?.titulo || null,
        email: entrega.matricula?.estudiante?.email || null,
        nombre: entrega.matricula?.estudiante?.nombre || null,
        revisadoAt,
      },
    }).catch(() => {});

    const learnerSubjectKey = entrega.matricula?.estudiante ? resolveSubjectKey(entrega.matricula.estudiante) : '';
    if (learnerSubjectKey) {
      emitLearningEvent({
        actorSubjectKey: learnerSubjectKey,
        verb: finalEstado === 'aprobada' ? 'completed' : 'diagnosed',
        objectType: 'entrega-practica',
        objectId: entregaDocumentId,
        objectSlug: entrega.matricula?.programa?.slug || null,
        marcaSlug: entrega.matricula?.programa?.marca?.slug || null,
        channel: 'operacion_studio',
        result: {
          estadoRevision: finalEstado,
          rubricPromedio: rubricResult?.promedio ?? null,
          aprobada: finalEstado === 'aprobada',
        },
        estudianteDocumentId: entrega.matricula?.estudiante?.documentId || null,
      }).catch(() => {});

      if (finalEstado === 'aprobada') {
        syncStudentBadges({
          subjectKey: learnerSubjectKey,
          estudianteDocumentId: entrega.matricula?.estudiante?.documentId || null,
          titularNombre: entrega.matricula?.estudiante?.nombre || null,
          email: entrega.matricula?.estudiante?.email || null,
        }).catch(() => {});
      }
    }

    return json({
      ok: true,
      entregaDocumentId,
      estadoRevision: finalEstado,
      rubrica: rubricResult,
      revisadoAt,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error revisando entrega práctica.' }, 500);
  }
};
