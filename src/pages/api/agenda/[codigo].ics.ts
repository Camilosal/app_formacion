import type { APIRoute } from 'astro';
import { buildIcsCalendarEvent } from '../../../lib/kh-events-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiFetch } from '../../../lib/strapi';

const PUBLIC_URL = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');

export const GET: APIRoute = async ({ params, request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const codigo = String(params.codigo || '').trim().toUpperCase();
  if (!codigo) {
    return new Response(JSON.stringify({ ok: false, error: 'Código requerido' }), { status: 400 });
  }

  try {
    let record: Record<string, any> | null = null;
    let source: 'concesion' | 'matricula' = 'concesion';

    const grantRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
      filters: { codigo: { $eq: codigo } },
      populate: ['recurso', 'edicion', 'estudiante'],
      pagination: { pageSize: 1 },
    });
    if (grantRes.data?.[0]) {
      record = grantRes.data[0];
      source = 'concesion';
    } else {
      const matRes = await strapiFetch<Record<string, any>>('matriculas', {
        filters: { codigo: { $eq: codigo } },
        populate: ['programa', 'edicion', 'estudiante'],
        pagination: { pageSize: 1 },
      });
      if (matRes.data?.[0]) {
        record = matRes.data[0];
        source = 'matricula';
      }
    }

    if (!record) {
      return new Response(JSON.stringify({ ok: false, error: 'Registro no encontrado' }), { status: 404 });
    }

    const ownerSubject = record.subject_key || record.estudiante?.subject_key || null;
    const ownerEstId = record.estudiante?.documentId || null;
    const isOwner =
      (session.subjectKey && ownerSubject && session.subjectKey === ownerSubject) ||
      (session.estudianteDocumentId && ownerEstId && session.estudianteDocumentId === ownerEstId);

    if (!isOwner) {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403 });
    }

    const ed = record.edicion || {};
    const targetSlug = source === 'concesion' ? record.recurso?.slug : record.programa?.slug;
    const baseTitle =
      (source === 'concesion' ? record.recurso?.titulo : record.programa?.titulo) ||
      ed.titulo ||
      'Actividad Iwagé Conocimiento';
    const title = ed.titulo && !baseTitle.includes(ed.titulo) ? `${baseTitle} — ${ed.titulo}` : baseTitle;

    const slotMeta = record.condiciones_comerciales_json?.slot || null;
    const startIso =
      ed.fecha_inicio ||
      (slotMeta?.fecha ? `${slotMeta.fecha}T${String(slotMeta.hora_inicio || '08:00').slice(0, 5)}:00` : null) ||
      new Date().toISOString();
    const endIso =
      ed.fecha_fin ||
      (slotMeta?.fecha && slotMeta?.hora_fin ? `${slotMeta.fecha}T${String(slotMeta.hora_fin).slice(0, 5)}:00` : null);

    const qrLine = record.qr_token ? `Código check-in QR: ${record.qr_token}` : '';
    const refLine = record.referencia_externa ? `Referencia: ${record.referencia_externa}` : '';
    const desc = [
      `Código de acceso: ${record.codigo}`,
      ed.horario_texto ? `Horario: ${ed.horario_texto}` : '',
      ed.instructor_nombre ? `Facilitador: ${ed.instructor_nombre}` : '',
      qrLine,
      refLine,
    ]
      .filter(Boolean)
      .join('\n');

    const ics = buildIcsCalendarEvent({
      uid: `${record.codigo}@formacion.iwage.co`,
      title,
      description: desc,
      location: ed.ubicacion_o_url || '',
      url: targetSlug ? `${PUBLIC_URL}/p/${encodeURIComponent(targetSlug)}` : `${PUBLIC_URL}/mi-aprendizaje/agenda`,
      startIso,
      endIso,
    });

    const safeFilename = codigo.replace(/[^A-Z0-9_-]/g, '');
    return new Response(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="agenda-${safeFilename}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error generando archivo .ics' }), {
      status: 500,
    });
  }
};
