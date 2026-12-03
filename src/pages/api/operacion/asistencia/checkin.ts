import type { APIRoute } from 'astro';
import { getAdminSession, getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { resolveSubjectKey } from '../../../../lib/evidencias-acl.mjs';
import { emitLearningEvent } from '../../../../lib/kh-xapi';
import { notificarEventoFormacion } from '../../../../lib/notificar';
import { strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ request, url }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  const edicionCodigo = (url.searchParams.get('edicionCodigo') || '').trim().toUpperCase();

  try {
    const edRes = await strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      populate: ['recurso', 'programa'],
      sort: ['fecha_inicio:asc'],
      pagination: { pageSize: 100 },
    });

    const ediciones = (edRes.data || []).map((ed: any) => ({
      documentId: ed.documentId,
      codigo: ed.codigo,
      titulo: ed.titulo || ed.recurso?.titulo || ed.programa?.titulo || ed.codigo,
      tipoEvento: ed.tipo_evento || 'cohorte',
      modalidad: ed.modalidad || 'presencial',
      estado: ed.estado,
      fechaInicio: ed.fecha_inicio || null,
      fechaFin: ed.fecha_fin || null,
      horarioTexto: ed.horario_texto || null,
      ubicacion: ed.ubicacion_o_url || null,
      cupoMaximo: ed.cupo_maximo ?? null,
      recursoSlug: ed.recurso?.slug || null,
      recursoTitulo: ed.recurso?.titulo || ed.programa?.titulo || null,
    }));

    if (!edicionCodigo) {
      return json({ ok: true, ediciones, asistentes: [], summary: null });
    }

    const selected = (edRes.data || []).find(
      (ed: any) => String(ed.codigo || '').toUpperCase() === edicionCodigo,
    );
    if (!selected) {
      return json({ ok: false, error: 'Edición no encontrada' }, 404);
    }

    const [conRes, matRes] = await Promise.all([
      strapiFetch<Record<string, any>>('concesiones-acceso', {
        filters: { edicion: { documentId: { $eq: selected.documentId } } },
        populate: ['estudiante', 'recurso', 'matricula'],
        sort: ['otorgado_at:asc'],
        pagination: { pageSize: 250 },
      }),
      strapiFetch<Record<string, any>>('matriculas', {
        filters: { edicion: { documentId: { $eq: selected.documentId } } },
        populate: ['estudiante', 'programa'],
        sort: ['createdAt:asc'],
        pagination: { pageSize: 250 },
      }),
    ]);

    const byKey = new Map<string, Record<string, any>>();

    for (const c of conRes.data || []) {
      if (c.estado !== 'activo') continue;
      const key = c.subject_key || c.estudiante?.documentId || c.codigo;
      byKey.set(key, {
        source: 'concesion',
        codigo: c.codigo,
        qrToken: c.qr_token || c.matricula?.qr_token || null,
        estado: c.estado,
        estudiante: c.estudiante?.nombre || c.estudiante?.email || 'Participante',
        email: c.estudiante?.email || null,
        recursoTitulo: c.recurso?.titulo || selected.recurso?.titulo || selected.titulo,
        matriculaCodigo: c.matricula?.codigo || null,
        asistenciaConfirmadaAt: c.asistencia_confirmada_at || c.matricula?.asistencia_confirmada_at || null,
      });
    }

    for (const m of matRes.data || []) {
      if (!['activa', 'completada'].includes(String(m.estado || ''))) continue;
      const key = m.estudiante?.subject_key || m.estudiante?.documentId || m.codigo;
      if (byKey.has(key)) continue;
      byKey.set(key, {
        source: 'matricula',
        codigo: m.codigo,
        qrToken: m.qr_token || null,
        estado: m.estado,
        estudiante: m.estudiante?.nombre || m.estudiante?.email || 'Participante',
        email: m.estudiante?.email || null,
        recursoTitulo: m.programa?.titulo || selected.titulo,
        matriculaCodigo: m.codigo,
        asistenciaConfirmadaAt: m.asistencia_confirmada_at || null,
      });
    }

    const asistentes = Array.from(byKey.values());
    const asistidos = asistentes.filter((a) => Boolean(a.asistenciaConfirmadaAt)).length;
    const summary = {
      edicionCodigo: selected.codigo,
      edicionTitulo: selected.titulo || selected.codigo,
      cupoMaximo: selected.cupo_maximo ?? null,
      totalInscritos: asistentes.length,
      asistidos,
      pendientes: Math.max(0, asistentes.length - asistidos),
    };

    return json({ ok: true, ediciones, asistentes, summary });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando asistentes' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  const adminSession = await getAdminSession(adminToken);
  if (!adminSession || !(await validateAdminSession(adminToken))) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const qrToken = typeof body?.qrToken === 'string' ? body.qrToken.trim() : '';
  const codigo = typeof body?.codigo === 'string' ? body.codigo.trim().toUpperCase() : '';
  if (!qrToken && !codigo) {
    return json({ ok: false, error: 'Envía qrToken o código (MAT-... / CON-...)' }, 400);
  }

  try {
    const matFilters = qrToken
      ? { qr_token: { $eq: qrToken } }
      : { codigo: { $eq: codigo } };

    const matRes = await strapiFetch<Record<string, any>>('matriculas', {
      filters: matFilters,
      populate: ['estudiante', 'programa', 'edicion'],
      pagination: { pageSize: 1 },
    });
    const matricula = matRes.data?.[0] || null;

    if (matricula) {
      if (['revocada', 'expirada', 'pendiente_pago'].includes(matricula.estado)) {
        return json({ ok: false, error: `La matrícula está en estado ${matricula.estado}` }, 409);
      }

      const confirmedAt = matricula.asistencia_confirmada_at || new Date().toISOString();
      const alreadyChecked = Boolean(matricula.asistencia_confirmada_at);
      if (!alreadyChecked) {
        await strapiUpdate('matriculas', matricula.documentId, {
          asistencia_confirmada_at: confirmedAt,
        });
        notificarEventoFormacion({
          eventType: 'asistencia.confirmada',
          eventId: `frm_checkin_${matricula.codigo}`,
          data: {
            matriculaCodigo: matricula.codigo,
            programaSlug: matricula.programa?.slug || null,
            programaTitulo: matricula.programa?.titulo || null,
            edicionCodigo: matricula.edicion?.codigo || null,
            email: matricula.estudiante?.email || null,
            nombre: matricula.estudiante?.nombre || null,
            asistenciaConfirmadaAt: confirmedAt,
          },
        }).catch(() => {});

        const matSubjectKey = matricula.estudiante ? resolveSubjectKey(matricula.estudiante) : '';
        if (matSubjectKey) {
          emitLearningEvent({
            actorSubjectKey: matSubjectKey,
            verb: 'verified_field_check',
            objectType: 'edicion-cohorte',
            objectId: matricula.edicion?.codigo || matricula.codigo,
            objectSlug: matricula.programa?.slug || matricula.codigo,
            channel: 'operacion_studio',
            result: {
              source: 'matricula_checkin',
              edicionCodigo: matricula.edicion?.codigo || null,
            },
            estudianteDocumentId: matricula.estudiante?.documentId || null,
          }).catch(() => {});
        }
      }

      const registro = {
        source: 'matricula' as const,
        documentId: matricula.documentId,
        codigo: matricula.codigo,
        estado: matricula.estado,
        estudiante: matricula.estudiante?.nombre || matricula.estudiante?.email,
        email: matricula.estudiante?.email || null,
        programa: matricula.programa?.titulo || null,
        recurso: matricula.programa?.titulo || null,
        edicion: matricula.edicion?.codigo || null,
      };

      return json({
        ok: true,
        source: 'matricula',
        alreadyChecked,
        asistenciaConfirmadaAt: confirmedAt,
        matricula: registro,
        registro,
      });
    }

    // Buscar check-in directo sobre concesion-acceso (EventEdition sin LearningProgram)
    const grantFilters = qrToken
      ? { qr_token: { $eq: qrToken } }
      : { codigo: { $eq: codigo } };

    const grantRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
      filters: grantFilters,
      populate: ['estudiante', 'recurso', 'edicion', 'matricula'],
      pagination: { pageSize: 1 },
    });
    const concesion = grantRes.data?.[0] || null;

    if (!concesion) {
      return json({ ok: false, error: 'Inscripción o matrícula no encontrada para ese QR/código' }, 404);
    }
    if (concesion.estado !== 'activo') {
      return json({ ok: false, error: `La concesión de acceso está en estado ${concesion.estado}` }, 409);
    }

    const confirmedAt = concesion.asistencia_confirmada_at || new Date().toISOString();
    const alreadyChecked = Boolean(concesion.asistencia_confirmada_at);

    if (!alreadyChecked) {
      await strapiUpdate('concesiones-acceso', concesion.documentId, {
        asistencia_confirmada_at: confirmedAt,
        checkin_metadata_json: {
          confirmedAt,
          by: adminSession.user || 'operador',
          channel: qrToken ? 'qr_scan' : 'codigo_manual',
          edicionCodigo: concesion.edicion?.codigo || null,
        },
      });

      if (concesion.matricula?.documentId && !concesion.matricula?.asistencia_confirmada_at) {
        await strapiUpdate('matriculas', concesion.matricula.documentId, {
          asistencia_confirmada_at: confirmedAt,
        }).catch(() => {});
      }

      notificarEventoFormacion({
        eventType: 'asistencia.confirmada',
        eventId: `frm_checkin_${concesion.codigo}`,
        data: {
          grantCodigo: concesion.codigo,
          matriculaCodigo: concesion.matricula?.codigo || null,
          recursoSlug: concesion.recurso?.slug || null,
          programaTitulo: concesion.recurso?.titulo || null,
          edicionCodigo: concesion.edicion?.codigo || null,
          email: concesion.estudiante?.email || null,
          nombre: concesion.estudiante?.nombre || null,
          asistenciaConfirmadaAt: confirmedAt,
        },
      }).catch(() => {});

      const grantSubjectKey = concesion.subject_key || (concesion.estudiante ? resolveSubjectKey(concesion.estudiante) : '');
      if (grantSubjectKey) {
        emitLearningEvent({
          actorSubjectKey: grantSubjectKey,
          verb: 'verified_field_check',
          objectType: 'edicion-cohorte',
          objectId: concesion.edicion?.codigo || concesion.codigo,
          objectSlug: concesion.recurso?.slug || concesion.codigo,
          channel: 'operacion_studio',
          result: {
            source: 'concesion_checkin',
            edicionCodigo: concesion.edicion?.codigo || null,
          },
          estudianteDocumentId: concesion.estudiante?.documentId || null,
          recursoDocumentId: concesion.recurso?.documentId || null,
        }).catch(() => {});
      }
    }

    const registro = {
      source: 'concesion' as const,
      documentId: concesion.documentId,
      codigo: concesion.codigo,
      estado: concesion.estado,
      estudiante: concesion.estudiante?.nombre || concesion.estudiante?.email,
      email: concesion.estudiante?.email || null,
      programa: concesion.recurso?.titulo || null,
      recurso: concesion.recurso?.titulo || null,
      edicion: concesion.edicion?.codigo || null,
    };

    return json({
      ok: true,
      source: 'concesion',
      alreadyChecked,
      asistenciaConfirmadaAt: confirmedAt,
      matricula: registro,
      registro,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error registrando check-in' }, 500);
  }
};
