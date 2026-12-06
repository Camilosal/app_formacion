import type { APIRoute } from 'astro';
import { syncStudentBadges } from '../../../lib/badges-sync';
import {
  FOLLOWUP_PRESETS,
  generateMilestoneCode,
  generateProjectCode,
  normalizeFollowupSchedule,
  serializeUserProject,
  validateFollowupCheckInput,
  validateMilestoneInput,
  validateProjectInput,
  validateProjectOwnership,
} from '../../../lib/kh-projects-core.mjs';
import { loadUserProjectsWorkspace, resolveStudentIdentity } from '../../../lib/kh-projects-loader';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiCreate, strapiDelete, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

async function fetchOwnedProject(documentId: string, subjectKey: string) {
  const res = await strapiFetchOne<Record<string, any>>('proyectos-usuario', documentId, {
    populate: ['estudiante', 'recurso', 'matricula', 'hitos', 'entregas'],
  }).catch(() => null);
  const proyecto = res?.data || null;
  if (!proyecto) {
    return { ok: false as const, status: 404, error: 'Proyecto no encontrado.' };
  }
  if (!validateProjectOwnership(proyecto, subjectKey)) {
    return {
      ok: false as const,
      status: 403,
      error: 'No tienes permiso para consultar o modificar este proyecto.',
    };
  }
  return { ok: true as const, proyecto };
}

export const GET: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  try {
    const workspace = await loadUserProjectsWorkspace({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });

    return json({
      ok: true,
      subjectKey: workspace.subjectKey,
      proyectos: workspace.proyectos,
      ltemDashboard: workspace.ltemDashboard,
      recomendaciones: workspace.recomendaciones,
      seguimientoPresets: FOLLOWUP_PRESETS,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando proyectos personales' }, 500);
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

  const action = String(body.action || 'create_project').trim();

  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.subjectKey || !identity.estudianteDocumentId) {
      return json({ ok: false, error: 'No se encontró identidad verificada del estudiante.' }, 404);
    }

    if (action === 'create_project') {
      const validated = validateProjectInput(body);
      if (!validated.ok) return json({ ok: false, error: validated.error }, 400);

      let recursoDocId: string | null = null;
      let recursoSlug: string | null = null;
      let marcaSlug: string | null = null;
      const requestedRecursoSlug = String(body.recursoSlug || '').trim();
      const requestedRecursoDocId = String(body.recursoDocumentId || '').trim();

      if (requestedRecursoSlug || requestedRecursoDocId) {
        const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
          status: 'published',
          filters: requestedRecursoDocId
            ? { documentId: { $eq: requestedRecursoDocId } }
            : { slug: { $eq: requestedRecursoSlug } },
          populate: ['marca'],
          pagination: { pageSize: 1 },
        });
        const rec = recRes.data?.[0];
        if (!rec?.documentId) {
          return json({ ok: false, error: 'El recurso vinculado no existe o no está publicado.' }, 404);
        }
        recursoDocId = rec.documentId;
        recursoSlug = rec.slug;
        marcaSlug = rec.marca?.slug || null;
      }

      let matriculaDocId: string | null = null;
      const requestedMatriculaDocId = String(body.matriculaDocumentId || '').trim();
      if (requestedMatriculaDocId) {
        const matRes = await strapiFetchOne<Record<string, any>>('matriculas', requestedMatriculaDocId, {
          populate: ['estudiante'],
        }).catch(() => null);
        if (!matRes?.data || matRes.data.estudiante?.documentId !== identity.estudianteDocumentId) {
          return json({ ok: false, error: 'La matrícula indicada no pertenece al usuario autenticado.' }, 403);
        }
        matriculaDocId = matRes.data.documentId;
      }

      const codigo = generateProjectCode();
      const created = await strapiCreate<Record<string, any>>('proyectos-usuario', {
        codigo,
        subject_key: identity.subjectKey,
        ...validated.value,
        estudiante: identity.estudianteDocumentId,
        ...(recursoDocId ? { recurso: recursoDocId } : {}),
        ...(matriculaDocId ? { matricula: matriculaDocId } : {}),
      });

      const initialHitos = Array.isArray(body.hitos) ? body.hitos : [];
      for (let idx = 0; idx < initialHitos.length; idx++) {
        const hVal = validateMilestoneInput({
          ...(typeof initialHitos[idx] === 'string' ? { titulo: initialHitos[idx] } : initialHitos[idx]),
          orden: idx + 1,
        });
        if (!hVal.ok) continue;
        await strapiCreate('hitos-proyecto', {
          codigo: generateMilestoneCode(),
          subject_key: identity.subjectKey,
          proyecto: created.data.documentId,
          ...hVal.value,
        });
      }

      await emitLearningEvent({
        actorSubjectKey: identity.subjectKey,
        verb: 'attempted',
        objectType: 'proyecto-usuario',
        objectId: created.data.documentId,
        objectSlug: codigo,
        marcaSlug,
        channel: 'portal_web',
        result: {
          dominio: validated.value.dominio,
          seguimientoDias: validated.value.seguimiento_dias_json,
          hitosIniciales: initialHitos.length,
        },
        context: {
          recursoSlug,
        },
        estudianteDocumentId: identity.estudianteDocumentId,
        recursoDocumentId: recursoDocId,
        proyectoDocumentId: created.data.documentId,
      });

      const loaded = await fetchOwnedProject(created.data.documentId, identity.subjectKey);
      return json({
        ok: true,
        proyecto: loaded.ok ? serializeUserProject(loaded.proyecto) : created.data,
      });
    }

    const proyectoDocumentId = String(body.proyectoDocumentId || '').trim();
    if (!proyectoDocumentId) {
      return json({ ok: false, error: 'proyectoDocumentId es requerido.' }, 400);
    }

    const owned = await fetchOwnedProject(proyectoDocumentId, identity.subjectKey);
    if (!owned.ok) {
      return json({ ok: false, error: owned.error }, owned.status);
    }
    const proyecto = owned.proyecto;

    if (action === 'update_project') {
      const mergedInput = {
        titulo: body.titulo ?? proyecto.titulo,
        descripcion: body.descripcion !== undefined ? body.descripcion : proyecto.descripcion,
        dominio: body.dominio ?? proyecto.dominio,
        estado: body.estado ?? proyecto.estado,
        fechaInicio: body.fechaInicio ?? proyecto.fecha_inicio,
        seguimientoPreset: body.seguimientoPreset,
        seguimientoDias: body.seguimientoDias ?? proyecto.seguimiento_dias_json,
        impacto: body.impacto !== undefined ? body.impacto : proyecto.impacto_json,
        consentimientoPortafolio:
          body.consentimientoPortafolio !== undefined
            ? body.consentimientoPortafolio
            : proyecto.consentimiento_portafolio,
      };
      const validated = validateProjectInput(mergedInput);
      if (!validated.ok) return json({ ok: false, error: validated.error }, 400);

      await strapiUpdate('proyectos-usuario', proyecto.documentId, validated.value);

      if (validated.value.estado === 'completado' && proyecto.estado !== 'completado') {
        await emitLearningEvent({
          actorSubjectKey: identity.subjectKey,
          verb: 'completed',
          objectType: 'proyecto-usuario',
          objectId: proyecto.documentId,
          objectSlug: proyecto.codigo,
          channel: 'portal_web',
          result: { completed: true, impacto: validated.value.impacto_json },
          estudianteDocumentId: identity.estudianteDocumentId,
          recursoDocumentId: proyecto.recurso?.documentId || null,
          proyectoDocumentId: proyecto.documentId,
        });
      }

      const reloaded = await fetchOwnedProject(proyecto.documentId, identity.subjectKey);
      return json({
        ok: true,
        proyecto: reloaded.ok ? serializeUserProject(reloaded.proyecto) : null,
      });
    }

    if (action === 'add_milestone') {
      const hVal = validateMilestoneInput({
        ...body,
        orden: body.orden ?? (Array.isArray(proyecto.hitos) ? proyecto.hitos.length + 1 : 1),
      });
      if (!hVal.ok) return json({ ok: false, error: hVal.error }, 400);

      const hitCode = generateMilestoneCode();
      await strapiCreate('hitos-proyecto', {
        codigo: hitCode,
        subject_key: identity.subjectKey,
        proyecto: proyecto.documentId,
        ...hVal.value,
      });

      const reloaded = await fetchOwnedProject(proyecto.documentId, identity.subjectKey);
      return json({
        ok: true,
        milestoneCode: hitCode,
        proyecto: reloaded.ok ? serializeUserProject(reloaded.proyecto) : null,
      });
    }

    if (action === 'update_milestone') {
      const hitoDocumentId = String(body.hitoDocumentId || '').trim();
      if (!hitoDocumentId) {
        return json({ ok: false, error: 'hitoDocumentId es requerido.' }, 400);
      }
      const targetHito = (proyecto.hitos || []).find((h: any) => h.documentId === hitoDocumentId);
      if (!targetHito) {
        return json({ ok: false, error: 'El hito no pertenece a este proyecto.' }, 404);
      }

      const hVal = validateMilestoneInput({
        titulo: body.titulo ?? targetHito.titulo,
        descripcion: body.descripcion !== undefined ? body.descripcion : targetHito.descripcion,
        orden: body.orden ?? targetHito.orden,
        estado: body.estado ?? targetHito.estado,
        diaObjetivo: body.diaObjetivo !== undefined ? body.diaObjetivo : targetHito.dia_objetivo,
        appOrigen: body.appOrigen ?? targetHito.app_origen,
        externalRef: body.externalRef !== undefined ? body.externalRef : targetHito.external_ref,
        notasAvance: body.notasAvance !== undefined ? body.notasAvance : targetHito.notas_avance,
      });
      if (!hVal.ok) return json({ ok: false, error: hVal.error }, 400);

      await strapiUpdate('hitos-proyecto', hitoDocumentId, hVal.value);

      if (hVal.value.estado === 'completado' && targetHito.estado !== 'completado') {
        await emitLearningEvent({
          actorSubjectKey: identity.subjectKey,
          verb: 'completed',
          objectType: 'hito-proyecto',
          objectId: hitoDocumentId,
          objectSlug: targetHito.codigo,
          channel: 'portal_web',
          result: { completed: true, proyectoCodigo: proyecto.codigo },
          estudianteDocumentId: identity.estudianteDocumentId,
          proyectoDocumentId: proyecto.documentId,
        });
        syncStudentBadges({
          subjectKey: identity.subjectKey,
          estudianteDocumentId: identity.estudianteDocumentId,
          titularNombre: identity.estudiante?.nombre || session.nombre,
          email: identity.estudiante?.email || session.email,
        }).catch(() => {});
      }

      const reloaded = await fetchOwnedProject(proyecto.documentId, identity.subjectKey);
      return json({
        ok: true,
        proyecto: reloaded.ok ? serializeUserProject(reloaded.proyecto) : null,
      });
    }

    if (action === 'record_followup') {
      const schedule = normalizeFollowupSchedule(proyecto.seguimiento_dias_json);
      const checkVal = validateFollowupCheckInput(body, schedule);
      if (!checkVal.ok) return json({ ok: false, error: checkVal.error }, 400);

      const prevChecks = Array.isArray(proyecto.seguimiento_checks_json)
        ? [...proyecto.seguimiento_checks_json]
        : [];
      const idx = prevChecks.findIndex((c: any) => Number(c?.dia) === checkVal.value.dia);
      if (idx >= 0) {
        prevChecks[idx] = checkVal.value;
      } else {
        prevChecks.push(checkVal.value);
      }

      await strapiUpdate('proyectos-usuario', proyecto.documentId, {
        seguimiento_checks_json: prevChecks.sort((a: any, b: any) => Number(a.dia) - Number(b.dia)),
      });

      await emitLearningEvent({
        actorSubjectKey: identity.subjectKey,
        verb: 'transferred_followup',
        objectType: 'proyecto-usuario',
        objectId: proyecto.documentId,
        objectSlug: proyecto.codigo,
        channel: 'portal_web',
        result: {
          dia: checkVal.value.dia,
          clasificacionTransferencia: checkVal.value.clasificacionTransferencia,
          usoAyudasQr: checkVal.value.usoAyudasQr,
          soportePares: checkVal.value.soportePares,
        },
        estudianteDocumentId: identity.estudianteDocumentId,
        recursoDocumentId: proyecto.recurso?.documentId || null,
        proyectoDocumentId: proyecto.documentId,
      });

      syncStudentBadges({
        subjectKey: identity.subjectKey,
        estudianteDocumentId: identity.estudianteDocumentId,
        titularNombre: identity.estudiante?.nombre || session.nombre,
        email: identity.estudiante?.email || session.email,
      }).catch(() => {});

      const reloaded = await fetchOwnedProject(proyecto.documentId, identity.subjectKey);
      return json({
        ok: true,
        check: checkVal.value,
        proyecto: reloaded.ok ? serializeUserProject(reloaded.proyecto) : null,
      });
    }

    if (action === 'delete_project') {
      const hasApprovedEntregas = Array.isArray(proyecto.entregas)
        ? proyecto.entregas.some((e: any) => e?.estado_revision === 'aprobada')
        : false;
      if (hasApprovedEntregas) {
        return json(
          {
            ok: false,
            error: 'No se puede eliminar un proyecto con evidencias ya aprobadas; puedes archivarlo en su lugar.',
          },
          409,
        );
      }
      for (const h of proyecto.hitos || []) {
        if (h?.documentId) {
          await strapiDelete('hitos-proyecto', h.documentId).catch(() => {});
        }
      }
      await strapiDelete('proyectos-usuario', proyecto.documentId);
      return json({ ok: true, deletedDocumentId: proyecto.documentId });
    }

    return json({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error operando proyectos personales' }, 500);
  }
};
