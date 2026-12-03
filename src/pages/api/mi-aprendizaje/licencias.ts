import type { APIRoute } from 'astro';
import {
  evaluateInstitutionalSeatAvailability,
  hashRedemptionCode,
  isInstitutionalCoordinator,
  normalizeInstitutionalSeats,
  normalizeRedemptionCode,
  summarizeInstitutionalProgress,
} from '../../../lib/kh-licencias-core.mjs';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiAction, strapiFetch, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  if (!session) return json({ ok: false, error: 'No autorizado' }, 401);

  try {
    const [licRes, matRes, certRes] = await Promise.all([
      strapiFetch<Record<string, any>>('licencias-institucionales', {
        populate: ['recursos', 'ediciones'],
        sort: ['createdAt:desc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('matriculas', {
        populate: ['estudiante'],
        pagination: { pageSize: 250 },
      }),
      strapiFetch<Record<string, any>>('certificados', {
        populate: ['matricula'],
        pagination: { pageSize: 250 },
      }),
    ]);

    const cleanEmail = session.email.trim().toLowerCase();
    const cleanSubj = (session.subjectKey || '').trim();

    const asignadas: Array<Record<string, any>> = [];
    const coordinadas: Array<Record<string, any>> = [];

    for (const lic of licRes.data || []) {
      const seats = normalizeInstitutionalSeats(lic.asientos_json);
      const mySeat = seats.find(
        (s) => s.estado === 'activo' && ((cleanSubj && s.subjectKey === cleanSubj) || (cleanEmail && s.email === cleanEmail)),
      );
      if (mySeat) {
        asignadas.push({
          codigo: lic.codigo,
          organizacion_nombre: lic.organizacion_nombre,
          estado: lic.estado,
          vigencia_hasta: lic.vigencia_hasta || null,
          recursos: (lic.recursos || []).map((r: any) => ({ slug: r.slug, titulo: r.titulo })),
          via: mySeat.via,
          assignedAt: mySeat.assignedAt,
        });
      }

      if (isInstitutionalCoordinator({ licencia: lic, subjectKey: cleanSubj, email: cleanEmail })) {
        coordinadas.push({
          ...summarizeInstitutionalProgress({
            licencia: lic,
            matriculas: matRes.data || [],
            certificados: certRes.data || [],
          }),
          codigoCola: lic.codigo_cola || null,
          recursos: (lic.recursos || []).map((r: any) => ({ slug: r.slug, titulo: r.titulo })),
          asientosActivos: seats
            .filter((s) => s.estado === 'activo')
            .map((s) => ({
              email: s.email,
              nombre: s.nombre,
              via: s.via,
              assignedAt: s.assignedAt,
            })),
        });
      }
    }

    return json({ ok: true, asignadas, coordinadas });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando licencias institucionales.' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  if (!session) return json({ ok: false, error: 'No autorizado' }, 401);

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || 'redeem').trim();

  try {
    if (action === 'redeem') {
      const code = normalizeRedemptionCode(body.codigo);
      if (!code || code.length < 6) {
        return json({ ok: false, error: 'Ingresa un código institucional válido.' }, 400);
      }

      const codeHash = hashRedemptionCode(code);
      const licRes = await strapiFetch<Record<string, any>>('licencias-institucionales', {
        filters: { codigo_redencion_hash: { $eq: codeHash } },
        populate: ['recursos', 'ediciones'],
        pagination: { pageSize: 1 },
      });
      const lic = licRes.data?.[0];
      if (!lic?.documentId) {
        return json({ ok: false, code: 'invalid_institutional_code', error: 'Código institucional no encontrado.' }, 404);
      }

      const check = evaluateInstitutionalSeatAvailability({
        licencia: lic,
        targetEmail: session.email,
        targetSubjectKey: session.subjectKey || '',
      });
      if (!check.ok) {
        return json({ ok: false, code: check.code, error: check.error }, check.status);
      }
      if (check.idempotent) {
        return json({ ok: true, idempotent: true, organizacion: lic.organizacion_nombre, cuposUsados: check.activeCount });
      }

      const recursosPayload = (lic.recursos || [])
        .filter((r: any) => r?.slug)
        .map((r: any) => ({ recursoSlug: r.slug, versionScope: 'all_versions', licencia: 'institucional' }));
      if (recursosPayload.length === 0) {
        return json({ ok: false, error: 'Este convenio no tiene recursos vinculados.' }, 409);
      }

      const grantRes = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
        eventId: `inst_cod_${lic.codigo}_${(session.subjectKey || session.email).replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}`,
        eventType: 'grant.activated',
        origen: 'admin',
        origenActivacion: 'paquete',
        reference: `INST-${lic.codigo}`,
        licencia: 'institucional',
        expiraAt: lic.vigencia_hasta || null,
        recursos: recursosPayload,
        cliente: { email: session.email, nombre: session.nombre },
      });

      const seats = [...check.seats];
      seats.push({
        email: session.email.toLowerCase(),
        subjectKey: grantRes?.subjectKey || session.subjectKey || null,
        nombre: session.nombre,
        estado: 'activo',
        grantCodigo: grantRes?.grantCodigo || null,
        via: 'codigo',
        assignedAt: new Date().toISOString(),
        revokedAt: null,
      });

      const activeCount = seats.filter((s) => s.estado === 'activo').length;
      await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, {
        asientos_json: seats,
        cupos_usados: activeCount,
      });

      if (grantRes?.subjectKey || session.subjectKey) {
        await emitLearningEvent({
          actorSubjectKey: String(grantRes?.subjectKey || session.subjectKey),
          verb: 'accessed',
          objectType: 'recurso-conocimiento',
          objectId: lic.codigo,
          objectSlug: recursosPayload[0]?.recursoSlug || lic.codigo,
          channel: 'portal_web',
          result: { completed: true, licenciaTipo: 'institucional' },
          context: { channel: 'licencia_institucional', organizacion: lic.organizacion_nombre, codigoConvenio: lic.codigo },
        }).catch(() => {});
      }

      return json({
        ok: true,
        idempotent: false,
        organizacion: lic.organizacion_nombre,
        recursos: (lic.recursos || []).map((r: any) => ({ slug: r.slug, titulo: r.titulo })),
        cuposUsados: activeCount,
        cupoMaximo: check.cupoMaximo,
      });
    }

    if (action === 'cohort_evidence') {
      const codigo = String(body.licenciaCodigo || '').trim().toUpperCase();
      const licRes = await strapiFetch('licencias-institucionales', {
        filters: { codigo: { $eq: codigo } }, populate: ['ediciones'], pagination: { pageSize: 1 },
      });
      const licence = licRes.data?.[0];
      if (!licence || !isInstitutionalCoordinator({ licencia: licence, subjectKey: session.subjectKey || '', email: session.email })) {
        return json({ ok: false, error: 'El convenio requiere coordinación autorizada.' }, 403);
      }
      const cohorts = Array.isArray(licence.ediciones) ? licence.ediciones : [];
      const ids = cohorts.map((cohort: { documentId: string }) => cohort.documentId).filter(Boolean);
      if (!ids.length) return json({ ok: true, cohorts: [] });
      const aggregates = new Map<string, { evidence: number; participants: Set<string> }>();
      for (let page = 1; ; page++) {
        const batch = await strapiFetch('eventos-inbox', {
          filters: { referencia: { $in: ids }, tipo_evento: { $eq: 'iwagranja.commitment.evidence' }, estado: { $eq: 'procesado' } },
          fields: ['referencia', 'payload_resumen_json'],
          pagination: { page, pageSize: 100 },
          sort: ['id:asc'],
        });
        for (const row of batch.data ?? []) {
          if (!ids.includes(row.referencia) || typeof row.payload_resumen_json?.userId !== 'string') continue;
          const summary = aggregates.get(row.referencia) ?? { evidence: 0, participants: new Set<string>() };
          summary.evidence++;
          summary.participants.add(row.payload_resumen_json.userId);
          aggregates.set(row.referencia, summary);
        }
        if (page >= (batch.meta?.pagination?.pageCount ?? 1)) break;
      }
      return json({ ok: true, cohorts: cohorts.map((cohort: { documentId: string; titulo: string }) => ({
        title: cohort.titulo, evidence: aggregates.get(cohort.documentId)?.evidence ?? 0,
        participants: aggregates.get(cohort.documentId)?.participants.size ?? 0,
      })) });
    }

    if (action === 'assign_seat' || action === 'revoke_seat') {
      const codigo = String(body.licenciaCodigo || body.codigo || '').trim().toUpperCase();
      const targetEmail = String(body.email || '').trim().toLowerCase();
      const targetNombre = String(body.nombre || '').trim();
      if (!codigo || !targetEmail || !targetEmail.includes('@')) {
        return json({ ok: false, error: 'licenciaCodigo y correo válido son requeridos.' }, 400);
      }

      const licRes = await strapiFetch<Record<string, any>>('licencias-institucionales', {
        filters: { codigo: { $eq: codigo } },
        populate: ['recursos'],
        pagination: { pageSize: 1 },
      });
      const lic = licRes.data?.[0];
      if (!lic?.documentId) return json({ ok: false, error: 'Convenio no encontrado.' }, 404);

      if (!isInstitutionalCoordinator({ licencia: lic, subjectKey: session.subjectKey || '', email: session.email })) {
        return json({ ok: false, code: 'coordinator_forbidden', error: 'No eres coordinador autorizado de este convenio.' }, 403);
      }

      const seats = normalizeInstitutionalSeats(lic.asientos_json);
      if (action === 'revoke_seat') {
        const seat = seats.find((s) => s.email === targetEmail && s.estado === 'activo');
        if (!seat) return json({ ok: false, error: 'Asiento activo no encontrado para ese correo.' }, 404);
        seat.estado = 'revocado';
        seat.revokedAt = new Date().toISOString();

        for (const rec of lic.recursos || []) {
          if (!rec?.slug) continue;
          await strapiAction('concesiones-acceso/procesar-evento', 'POST', {
            eventId: `inst_coord_rev_${lic.codigo}_${rec.slug}_${targetEmail}_${Date.now()}`,
            eventType: 'grant.revoked',
            origen: 'admin',
            origenActivacion: 'paquete',
            reference: `INST-${lic.codigo}`,
            recursos: [{ recursoSlug: rec.slug }],
            cliente: { email: targetEmail },
          }).catch(() => {});
        }

        const activeCount = seats.filter((s) => s.estado === 'activo').length;
        await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, {
          asientos_json: seats,
          cupos_usados: activeCount,
        });
        return json({ ok: true, cuposUsados: activeCount });
      }

      const check = evaluateInstitutionalSeatAvailability({ licencia: lic, targetEmail });
      if (!check.ok) {
        return json({ ok: false, code: check.code, error: check.error }, check.status);
      }
      if (check.idempotent) {
        return json({ ok: true, idempotent: true, cuposUsados: check.activeCount });
      }

      const recursosPayload = (lic.recursos || [])
        .filter((r: any) => r?.slug)
        .map((r: any) => ({ recursoSlug: r.slug, versionScope: 'all_versions', licencia: 'institucional' }));

      const grantRes = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
        eventId: `inst_coord_${lic.codigo}_${targetEmail.replace(/[^a-z0-9]/g, '_')}_${Date.now()}`,
        eventType: 'grant.activated',
        origen: 'admin',
        origenActivacion: 'paquete',
        reference: `INST-${lic.codigo}`,
        licencia: 'institucional',
        expiraAt: lic.vigencia_hasta || null,
        recursos: recursosPayload,
        cliente: { email: targetEmail, nombre: targetNombre || targetEmail.split('@')[0] },
      });

      seats.push({
        email: targetEmail,
        subjectKey: grantRes?.subjectKey || null,
        nombre: targetNombre || targetEmail.split('@')[0],
        estado: 'activo',
        grantCodigo: grantRes?.grantCodigo || null,
        via: 'directo',
        assignedAt: new Date().toISOString(),
        revokedAt: null,
      });

      const activeCount = seats.filter((s) => s.estado === 'activo').length;
      await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, {
        asientos_json: seats,
        cupos_usados: activeCount,
      });
      return json({ ok: true, idempotent: false, cuposUsados: activeCount, cupoMaximo: check.cupoMaximo });
    }

    return json({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error procesando licencia institucional.' }, 500);
  }
};
