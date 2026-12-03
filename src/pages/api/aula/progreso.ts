import type { APIRoute } from 'astro';
import { resolveSubjectKey } from '../../../lib/evidencias-acl.mjs';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { notificarEventoFormacion } from '../../../lib/notificar';
import { strapiCreate, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'No autorizado' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const matriculaDocumentId = typeof body?.matriculaDocumentId === 'string' ? body.matriculaDocumentId.trim() : '';
  const leccionDocumentId = typeof body?.leccionDocumentId === 'string' ? body.leccionDocumentId.trim() : '';
  const estado = body?.estado === 'en_progreso' ? 'en_progreso' : 'completada';
  const checklistMarcado = Array.isArray(body?.checklistMarcado) ? body.checklistMarcado : undefined;
  const puntajeQuiz = Number.isFinite(Number(body?.puntajeQuiz)) ? Math.max(0, Math.min(100, Math.round(Number(body.puntajeQuiz)))) : undefined;

  if (!matriculaDocumentId || !leccionDocumentId) {
    return json({ ok: false, error: 'matriculaDocumentId y leccionDocumentId son requeridos' }, 400);
  }

  try {
    const matRes = await strapiFetchOne<Record<string, any>>('matriculas', matriculaDocumentId, {
      populate: ['estudiante', 'programa.modulos.lecciones'],
    });
    const matricula = matRes.data;
    if (!matricula || matricula.estudiante?.documentId !== session.estudianteDocumentId) {
      return json({ ok: false, error: 'Matrícula no pertenece al estudiante' }, 403);
    }
    if (matricula.estado !== 'activa' && matricula.estado !== 'completada') {
      return json({ ok: false, error: 'La matrícula no está activa' }, 403);
    }

    const existingProg = await strapiFetch<Record<string, any>>('progresos-lecciones', {
      filters: {
        matricula: { documentId: { $eq: matriculaDocumentId } },
        leccion: { documentId: { $eq: leccionDocumentId } },
      },
      pagination: { pageSize: 1 },
    });

    const nowIso = new Date().toISOString();
    const progPayload: Record<string, unknown> = {
      estado,
      ...(checklistMarcado !== undefined ? { checklist_marcado_json: checklistMarcado } : {}),
      ...(puntajeQuiz !== undefined ? { puntaje_quiz: puntajeQuiz } : {}),
      ...(estado === 'completada' ? { completada_at: nowIso } : {}),
    };

    if (existingProg.data[0]?.documentId) {
      await strapiUpdate('progresos-lecciones', existingProg.data[0].documentId, progPayload);
    } else {
      await strapiCreate('progresos-lecciones', {
        ...progPayload,
        matricula: matriculaDocumentId,
        leccion: leccionDocumentId,
      });
    }

    // Recalcular porcentaje de avance del programa
    const allLessonIds = new Set<string>();
    for (const mod of matricula.programa?.modulos || []) {
      for (const lec of mod.lecciones || []) {
        if (lec?.documentId) allLessonIds.add(lec.documentId);
      }
    }

    const allProgRes = await strapiFetch<Record<string, any>>('progresos-lecciones', {
      filters: {
        matricula: { documentId: { $eq: matriculaDocumentId } },
        estado: { $eq: 'completada' },
      },
      populate: ['leccion'],
      pagination: { pageSize: 200 },
    });

    const completedIds = new Set(
      (allProgRes.data || []).map((p: any) => p.leccion?.documentId).filter(Boolean),
    );
    const totalLessons = Math.max(allLessonIds.size, 1);
    const progresoPct = Math.min(100, Math.round((completedIds.size / totalLessons) * 100));

    const matPatch: Record<string, unknown> = { progreso_pct: progresoPct };
    if (progresoPct >= 100 && matricula.estado !== 'completada') {
      matPatch.estado = 'completada';
      matPatch.completada_at = nowIso;
    }
    await strapiUpdate('matriculas', matriculaDocumentId, matPatch);

    if (progresoPct >= 100 && matricula.estado !== 'completada') {
      notificarEventoFormacion({
        eventType: 'programa.completado',
        eventId: `frm_completed_${matricula.codigo || matriculaDocumentId}`,
        data: {
          matriculaCodigo: matricula.codigo || matriculaDocumentId,
          programaSlug: matricula.programa?.slug || null,
          programaTitulo: matricula.programa?.titulo || null,
          email: session.email,
          nombre: session.nombre,
          completadaAt: nowIso,
        },
      }).catch(() => {});
    }

    const subjectKey = resolveSubjectKey(matricula.estudiante) || session.subjectKey;
    emitLearningEvent({
      actorSubjectKey: subjectKey,
      verb: puntajeQuiz !== undefined ? 'diagnosed' : estado === 'completada' ? 'completed' : 'attempted',
      objectType: 'leccion',
      objectId: leccionDocumentId,
      objectSlug: matricula.programa?.slug || null,
      channel: 'aula_web',
      result: {
        progresoPct,
        estado,
        ...(puntajeQuiz !== undefined ? { quizScore: puntajeQuiz } : {}),
      },
      estudianteDocumentId: matricula.estudiante?.documentId || session.estudianteDocumentId,
    }).catch(() => {});

    return json({ ok: true, progresoPct, completadas: completedIds.size, totalLecciones: totalLessons });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error guardando progreso' }, 500);
  }
};
