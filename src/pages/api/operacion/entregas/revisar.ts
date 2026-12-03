import type { APIRoute } from 'astro';
import { getAdminSession, getAdminSessionToken } from '../../../../lib/auth';
import { canAccessEvidencia, resolveSubjectKey } from '../../../../lib/evidencias-acl.mjs';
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
  const requestedEstado =
    body?.estadoRevision === 'aprobada' || body?.estadoRevision === 'ajustes_solicitados'
      ? body.estadoRevision
      : '';
  const feedbackInstructor = typeof body?.feedbackInstructor === 'string' ? body.feedbackInstructor.trim() : '';
  const rawRubrica = body?.rubricaScores && typeof body.rubricaScores === 'object' ? body.rubricaScores : null;

  if (!entregaDocumentId || !requestedEstado) {
    return json({ ok: false, error: 'entregaDocumentId y estadoRevision válidos son requeridos.' }, 400);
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
          error: 'Este programa exige evaluación por Rúbrica de 4 Niveles (D-PED-04) antes de aprobar la entrega.',
        },
        422,
      );
    }

    const finalEstado = rubricResult && !rubricResult.aprobada ? 'ajustes_solicitados' : requestedEstado;
    const revisadoAt = new Date().toISOString();

    await strapiUpdate('entregas-practicas', entregaDocumentId, {
      estado_revision: finalEstado,
      feedback_instructor: feedbackInstructor || null,
      revisado_at: revisadoAt,
      ...(rubricResult ? { rubrica_evaluacion_json: rubricResult } : {}),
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
