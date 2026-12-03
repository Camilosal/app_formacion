import crypto from 'node:crypto';
import { computeOriginDedupKey } from './kh-domain-core.mjs';

export const INSTITUTIONAL_ENTITY_TYPES = ['educativa', 'sena_gremio', 'empresa', 'colectivo_rural'];
export const INSTITUTIONAL_STATES = ['activa', 'pausada', 'expirada', 'revocada'];

export const ENTITY_TYPE_LABELS = {
  educativa: 'Institución educativa / Universidad',
  sena_gremio: 'SENA / Tecnoparque / Gremio',
  empresa: 'Empresa / Organización',
  colectivo_rural: 'Colectivo rural / Asociación',
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function normalizeRedemptionCode(raw) {
  return cleanStr(raw).toUpperCase().replace(/\s+/g, '');
}

export function generateInstitutionalRedemptionCode(prefix = 'INST') {
  const bytes = crypto.randomBytes(12);
  let body = '';
  for (let i = 0; i < 12; i += 1) {
    body += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${prefix}-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

export function hashRedemptionCode(code) {
  const normalized = normalizeRedemptionCode(code);
  if (!normalized) return '';
  return crypto.createHash('sha256').update(`inst-v1:${normalized}`, 'utf8').digest('hex');
}

export function buildCodeTail(code) {
  const normalized = normalizeRedemptionCode(code).replace(/-/g, '');
  return normalized.slice(-4);
}

export function normalizeInstitutionalSeats(rawSeats) {
  if (!Array.isArray(rawSeats)) return [];
  const list = [];
  for (const s of rawSeats) {
    if (!s || typeof s !== 'object') continue;
    const email = cleanStr(s.email).toLowerCase();
    const subjectKey = cleanStr(s.subjectKey || s.subject_key);
    if (!email && !subjectKey) continue;
    list.push({
      email: email || null,
      subjectKey: subjectKey || null,
      nombre: cleanStr(s.nombre) || null,
      estado: cleanStr(s.estado || 'activo') === 'revocado' ? 'revocado' : 'activo',
      grantCodigo: cleanStr(s.grantCodigo) || null,
      via: cleanStr(s.via) === 'codigo' ? 'codigo' : 'directo',
      assignedAt: s.assignedAt || null,
      revokedAt: s.revokedAt || null,
    });
  }
  return list;
}

export function evaluateInstitutionalSeatAvailability({
  licencia,
  targetEmail = '',
  targetSubjectKey = '',
  now = new Date(),
} = {}) {
  if (!licencia || typeof licencia !== 'object') {
    return { ok: false, status: 404, code: 'license_not_found', error: 'Convenio institucional no encontrado.' };
  }

  const estado = cleanStr(licencia.estado || 'activa');
  if (estado !== 'activa') {
    return {
      ok: false,
      status: 409,
      code: 'institutional_license_inactive',
      error: `El convenio institucional está en estado ${estado}.`,
    };
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (licencia.vigencia_desde && Date.parse(String(licencia.vigencia_desde)) > nowMs) {
    return {
      ok: false,
      status: 409,
      code: 'institutional_not_started',
      error: 'El convenio institucional aún no inicia su vigencia.',
    };
  }
  if (licencia.vigencia_hasta && Date.parse(String(licencia.vigencia_hasta)) < nowMs) {
    return {
      ok: false,
      status: 409,
      code: 'institutional_expired',
      error: 'El convenio institucional ya expiró.',
    };
  }

  const cleanEmail = cleanStr(targetEmail).toLowerCase();
  const cleanSubj = cleanStr(targetSubjectKey);
  const seats = normalizeInstitutionalSeats(licencia.asientos_json);
  const activeSeats = seats.filter((s) => s.estado === 'activo');
  const cupoMaximo = Math.max(1, Number(licencia.cupo_maximo || 1));

  const existing = activeSeats.find(
    (s) => (cleanSubj && s.subjectKey === cleanSubj) || (cleanEmail && s.email === cleanEmail),
  );
  if (existing) {
    return {
      ok: true,
      idempotent: true,
      seat: existing,
      activeCount: activeSeats.length,
      cupoMaximo,
      seats,
    };
  }

  if (activeSeats.length >= cupoMaximo) {
    return {
      ok: false,
      status: 409,
      code: 'institutional_quota_exceeded',
      error: `Se alcanzó el tope de ${cupoMaximo} cupos activos para ${licencia.organizacion_nombre || licencia.codigo}.`,
      activeCount: activeSeats.length,
      cupoMaximo,
    };
  }

  return {
    ok: true,
    idempotent: false,
    activeCount: activeSeats.length,
    cupoMaximo,
    seats,
  };
}

export function isInstitutionalCoordinator({ licencia, subjectKey = '', email = '', operatorSession = null } = {}) {
  if (operatorSession && ['superadmin', 'revisor'].includes(String(operatorSession.role || '').toLowerCase())) {
    return true;
  }
  if (!licencia) return false;
  const list = Array.isArray(licencia.coordinadores_subject_keys_json)
    ? licencia.coordinadores_subject_keys_json.map((item) => cleanStr(item).toLowerCase()).filter(Boolean)
    : [];
  const subj = cleanStr(subjectKey).toLowerCase();
  const mail = cleanStr(email).toLowerCase();
  return Boolean((subj && list.includes(subj)) || (mail && list.includes(mail)));
}

export function buildInstitutionalGrantPayload({
  licencia,
  recurso,
  edicion = null,
  beneficiary,
  via = 'directo',
}) {
  const reference = `INST-${licencia.codigo}`;
  const offerCode = `LIC-INST-${licencia.codigo}`;
  const subjectKey = cleanStr(beneficiary.subjectKey);
  const recursoId = cleanStr(recurso.documentId);
  const originDedupKey = computeOriginDedupKey({
    origenActivacion: 'paquete',
    referenciaExterna: reference,
    ofertaCodigo: offerCode,
    subjectKey,
    recursoId,
  });

  return {
    originDedupKey,
    eventId: `inst_${licencia.codigo}_${recurso.slug}_${subjectKey || beneficiary.email}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    eventType: 'grant.activated',
    origen: 'admin',
    origenActivacion: 'paquete',
    reference,
    recursoSlug: recurso.slug,
    edicionCodigo: edicion?.codigo || null,
    licenciaSnapshot: 'institucional',
    versionScope: 'all_versions',
    expiraAt: licencia.vigencia_hasta || null,
    cliente: {
      email: cleanStr(beneficiary.email).toLowerCase(),
      nombre: cleanStr(beneficiary.nombre) || cleanStr(beneficiary.email).split('@')[0],
      subjectKey: subjectKey || null,
    },
    metadata: {
      licencia_tipo: 'institucional',
      licencia_codigo: licencia.codigo,
      organizacion: licencia.organizacion_nombre,
      via_asignacion: via,
    },
  };
}

export function summarizeInstitutionalProgress({
  licencia,
  matriculas = [],
  certificados = [],
} = {}) {
  const seats = normalizeInstitutionalSeats(licencia?.asientos_json);
  const activeSeats = seats.filter((s) => s.estado === 'activo');
  const cupoMaximo = Math.max(1, Number(licencia?.cupo_maximo || 1));
  const activeCount = activeSeats.length;

  const activeSubjects = new Set(activeSeats.map((s) => s.subjectKey).filter(Boolean));
  const matchedMats = (Array.isArray(matriculas) ? matriculas : []).filter((m) => {
    const sk = cleanStr(m?.estudiante?.subject_key || m?.subject_key);
    return sk && activeSubjects.has(sk);
  });

  const progSum = matchedMats.reduce((acc, m) => acc + Math.max(0, Math.min(100, Number(m?.progreso_pct || 0))), 0);
  const progresoPromedioPct = matchedMats.length > 0 ? Math.round(progSum / matchedMats.length) : 0;

  const matIds = new Set(matchedMats.map((m) => m.documentId).filter(Boolean));
  const certificadosEmitidos = (Array.isArray(certificados) ? certificados : []).filter(
    (c) => c && !c.revocado_at && matIds.has(c?.matricula?.documentId),
  ).length;

  return {
    codigo: cleanStr(licencia?.codigo),
    organizacion_nombre: cleanStr(licencia?.organizacion_nombre),
    tipo_entidad: cleanStr(licencia?.tipo_entidad || 'educativa'),
    estado: cleanStr(licencia?.estado || 'activa'),
    cupoMaximo,
    cuposUsados: activeCount,
    cuposDisponibles: Math.max(0, cupoMaximo - activeCount),
    beneficiariosActivos: activeCount,
    matriculasActivas: matchedMats.length,
    progresoPromedioPct,
    certificadosEmitidos,
    vigencia_desde: licencia?.vigencia_desde || null,
    vigencia_hasta: licencia?.vigencia_hasta || null,
  };
}
