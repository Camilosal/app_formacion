import type { APIRoute } from 'astro';
import {
  ENTITY_TYPE_LABELS,
  INSTITUTIONAL_ENTITY_TYPES,
  INSTITUTIONAL_STATES,
  buildCodeTail,
  evaluateInstitutionalSeatAvailability,
  generateInstitutionalRedemptionCode,
  hashRedemptionCode,
  normalizeInstitutionalSeats,
  summarizeInstitutionalProgress,
} from '../../../lib/kh-licencias-core.mjs';
import { slugifySafe } from '../../../lib/kh-aliados-core.mjs';
import { opJson, requireOperator } from '../../../lib/operacion-recursos-auth';
import { strapiAction, strapiCreate, strapiFetch, strapiUpdate } from '../../../lib/strapi';

function isAdminOperator(session: Record<string, any>) {
  return ['superadmin', 'revisor'].includes(String(session?.role || '').toLowerCase());
}

export const GET: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  if (!isAdminOperator(auth.session)) {
    return opJson({ ok: false, error: 'Solo coordinadores/superadmin del Hub consultan licencias institucionales.' }, 403);
  }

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

    const items = (licRes.data || []).map((lic: any) => ({
      ...lic,
      entityTypeLabel: ENTITY_TYPE_LABELS[lic.tipo_entidad] || lic.tipo_entidad,
      asientos: normalizeInstitutionalSeats(lic.asientos_json),
      summary: summarizeInstitutionalProgress({
        licencia: lic,
        matriculas: matRes.data || [],
        certificados: certRes.data || [],
      }),
    }));

    return opJson({ ok: true, licencias: items });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando licencias institucionales.' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  if (String(auth.session.role || '').toLowerCase() !== 'superadmin') {
    return opJson({ ok: false, error: 'Solo superadmin puede crear o modificar convenios institucionales.' }, 403);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || 'create_licencia').trim();

  try {
    if (action === 'create_licencia') {
      const orgName = String(body.organizacion_nombre || '').trim();
      if (orgName.length < 2) {
        return opJson({ ok: false, error: 'organizacion_nombre es requerido.' }, 400);
      }
      const tipoEntidad = String(body.tipo_entidad || 'educativa').trim();
      if (!INSTITUTIONAL_ENTITY_TYPES.includes(tipoEntidad)) {
        return opJson({ ok: false, error: `tipo_entidad inválido: ${tipoEntidad}` }, 400);
      }
      const cupoMaximo = Math.max(1, Math.min(10000, Math.round(Number(body.cupo_maximo || 10))));
      const recursoSlugs: string[] = Array.isArray(body.recursoSlugs)
        ? body.recursoSlugs.map((s: any) => String(s || '').trim()).filter(Boolean)
        : [];
      if (recursoSlugs.length === 0) {
        return opJson({ ok: false, error: 'Debes asociar al menos un recursoSlug al convenio.' }, 400);
      }

      const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        filters: { slug: { $in: recursoSlugs } },
        pagination: { pageSize: 50 },
      });
      const recursos = recRes.data || [];
      if (recursos.length === 0) {
        return opJson({ ok: false, error: 'Ninguno de los recursos especificados está publicado.' }, 404);
      }

      const plainCode = String(body.codigo_redencion || '').trim().toUpperCase() || generateInstitutionalRedemptionCode();
      const codigoConvenio =
        String(body.codigo || '').trim().toUpperCase() ||
        `CONV-${slugifySafe(orgName).toUpperCase().slice(0, 12)}-${buildCodeTail(plainCode)}`;

      const coordinadores = Array.isArray(body.coordinadores)
        ? body.coordinadores.map((c: any) => String(c || '').trim().toLowerCase()).filter(Boolean)
        : [];

      const created = await strapiCreate<Record<string, any>>('licencias-institucionales', {
        codigo: codigoConvenio,
        organizacion_nombre: orgName,
        organizacion_nit_o_ref: body.organizacion_nit_o_ref ? String(body.organizacion_nit_o_ref).trim() : null,
        tipo_entidad: tipoEntidad,
        codigo_redencion_hash: hashRedemptionCode(plainCode),
        codigo_cola: buildCodeTail(plainCode),
        cupo_maximo: cupoMaximo,
        cupos_usados: 0,
        recursos: { connect: recursos.map((r: any) => r.documentId) },
        vigencia_desde: body.vigencia_desde || new Date().toISOString(),
        vigencia_hasta: body.vigencia_hasta || null,
        coordinadores_subject_keys_json: coordinadores,
        asientos_json: [],
        estado: 'activa',
      });

      return opJson(
        {
          ok: true,
          licencia: created.data,
          codigo_redencion_unico: plainCode,
          aviso: 'Guarda el código de redención ahora: solo se almacena su hash.',
        },
        201,
      );
    }

    if (action === 'set_estado') {
      const codigo = String(body.codigo || '').trim().toUpperCase();
      const estado = String(body.estado || '').trim();
      if (!codigo || !INSTITUTIONAL_STATES.includes(estado)) {
        return opJson({ ok: false, error: 'codigo y estado válidos requeridos.' }, 400);
      }
      const res = await strapiFetch<Record<string, any>>('licencias-institucionales', {
        filters: { codigo: { $eq: codigo } },
        pagination: { pageSize: 1 },
      });
      const lic = res.data?.[0];
      if (!lic?.documentId) return opJson({ ok: false, error: 'Licencia no encontrada.' }, 404);
      const updated = await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, { estado });
      return opJson({ ok: true, licencia: updated.data });
    }

    if (action === 'assign_seat' || action === 'revoke_seat') {
      const codigo = String(body.codigo || '').trim().toUpperCase();
      const email = String(body.email || '').trim().toLowerCase();
      const nombre = String(body.nombre || '').trim();
      if (!codigo || !email || !email.includes('@')) {
        return opJson({ ok: false, error: 'codigo de convenio y correo válido son requeridos.' }, 400);
      }

      const res = await strapiFetch<Record<string, any>>('licencias-institucionales', {
        filters: { codigo: { $eq: codigo } },
        populate: ['recursos', 'ediciones'],
        pagination: { pageSize: 1 },
      });
      const lic = res.data?.[0];
      if (!lic?.documentId) return opJson({ ok: false, error: 'Licencia no encontrada.' }, 404);

      const seats = normalizeInstitutionalSeats(lic.asientos_json);

      if (action === 'revoke_seat') {
        const target = seats.find((s) => s.email === email && s.estado === 'activo');
        if (!target) return opJson({ ok: false, error: 'Asiento activo no encontrado para ese correo.' }, 404);
        target.estado = 'revocado';
        target.revokedAt = new Date().toISOString();

        for (const rec of lic.recursos || []) {
          if (!rec?.slug) continue;
          await strapiAction('concesiones-acceso/procesar-evento', 'POST', {
            eventId: `inst_rev_${lic.codigo}_${rec.slug}_${email}_${Date.now()}`,
            eventType: 'grant.revoked',
            origen: 'admin',
            origenActivacion: 'paquete',
            reference: `INST-${lic.codigo}`,
            recursos: [{ recursoSlug: rec.slug }],
            cliente: { email },
          }).catch(() => {});
        }

        const activeCount = seats.filter((s) => s.estado === 'activo').length;
        const updated = await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, {
          asientos_json: seats,
          cupos_usados: activeCount,
        });
        return opJson({ ok: true, licencia: updated.data, cuposUsados: activeCount });
      }

      const check = evaluateInstitutionalSeatAvailability({ licencia: lic, targetEmail: email });
      if (!check.ok) {
        return opJson({ ok: false, code: check.code, error: check.error }, check.status);
      }
      if (check.idempotent) {
        return opJson({ ok: true, idempotent: true, cuposUsados: check.activeCount });
      }

      const recursosPayload = (lic.recursos || [])
        .filter((r: any) => r?.slug)
        .map((r: any) => ({ recursoSlug: r.slug, versionScope: 'all_versions', licencia: 'institucional' }));

      let subjectKey: string | null = null;
      let grantCodigo: string | null = null;
      const grantRes = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
        eventId: `inst_dir_${lic.codigo}_${email.replace(/[^a-z0-9]/g, '_')}_${Date.now()}`,
        eventType: 'grant.activated',
        origen: 'admin',
        origenActivacion: 'paquete',
        reference: `INST-${lic.codigo}`,
        licencia: 'institucional',
        expiraAt: lic.vigencia_hasta || null,
        recursos: recursosPayload,
        cliente: { email, nombre: nombre || email.split('@')[0] },
      });
      subjectKey = grantRes?.subjectKey || null;
      grantCodigo = grantRes?.grantCodigo || null;

      seats.push({
        email,
        subjectKey,
        nombre: nombre || email.split('@')[0],
        estado: 'activo',
        grantCodigo,
        via: 'directo',
        assignedAt: new Date().toISOString(),
        revokedAt: null,
      });

      const activeCount = seats.filter((s) => s.estado === 'activo').length;
      const updated = await strapiUpdate<Record<string, any>>('licencias-institucionales', lic.documentId, {
        asientos_json: seats,
        cupos_usados: activeCount,
      });

      return opJson({ ok: true, idempotent: false, cuposUsados: activeCount, licencia: updated.data });
    }

    return opJson({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error gestionando licencias institucionales.' }, 500);
  }
};
