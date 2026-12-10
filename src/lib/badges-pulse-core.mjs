import crypto from 'node:crypto';
import { NOMBRE_PRODUCTO } from './marca-producto.mjs';

export const BADGE_CODE_PREFIX = 'IWAGE-VER-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const BADGES_CATALOG = [
  {
    codigo: 'formulador_biocorral',
    nombre: 'Formulador BioCorral',
    criterio: 'Ejecutar al menos un escenario en la calculadora de ración y conversión.',
    requisitoTexto: 'Usa la calculadora de ración BioCorral dentro de una lección.',
    beneficioTexto: 'Registra tu criterio técnico de formulación en tu portafolio.',
  },
  {
    codigo: 'evaluador_vap',
    nombre: 'Evaluador de Predio VAP',
    criterio: 'Completar un diagnóstico de viabilidad física, jurídica, normativa y ambiental.',
    requisitoTexto: 'Guarda un diagnóstico en la Matriz de Viabilidad de Predio.',
    beneficioTexto: 'Acredita evaluación integral antes de invertir o intervenir un predio.',
  },
  {
    codigo: 'practica_validada',
    nombre: 'Práctica Validada en Campo',
    criterio: 'Aprobar al menos una entrega práctica bajo revisión con rúbrica de 4 niveles.',
    requisitoTexto: 'Obtén aprobación en una entrega práctica aplicada.',
    beneficioTexto: 'Desbloquea material técnico avanzado y cupo prioritario en encuentros.',
  },
  {
    codigo: 'implementacion_30d',
    nombre: 'Implementación Sostenida 30d',
    criterio: 'Registrar evidencia de seguimiento a 30+ días o completar un hito de proyecto real.',
    requisitoTexto: 'Registra un seguimiento a 30, 60 o 90 días en Mis Proyectos.',
    beneficioTexto: 'Habilita visibilidad de continuidad sostenida en campo o taller.',
  },
];

export function generateBadgeVerificationCode() {
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${BADGE_CODE_PREFIX}${suffix}`;
}

export function isBadgeVerificationCode(rawCode) {
  return /^IWAGE-VER-[A-Z0-9]{4,12}$/i.test(String(rawCode || '').trim());
}

export function toIsoWeekKey(dateInput) {
  if (!dateInput) return null;
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeSustainableWeeklyPulse({
  progresos = [],
  entregas = [],
  proyectos = [],
  now = new Date(),
} = {}) {
  const weeksMap = new Map();

  function addAction(dateVal, actionType) {
    const weekIso = toIsoWeekKey(dateVal);
    if (!weekIso) return;
    if (!weeksMap.has(weekIso)) {
      weeksMap.set(weekIso, { weekIso, actionsCount: 0, types: new Set() });
    }
    const bucket = weeksMap.get(weekIso);
    bucket.actionsCount += 1;
    bucket.types.add(actionType);
  }

  for (const prog of Array.isArray(progresos) ? progresos : []) {
    const when = prog?.completada_at || prog?.updatedAt || prog?.createdAt;
    const checks = Array.isArray(prog?.checklist_marcado_json) ? prog.checklist_marcado_json : [];
    const hasTool = checks.some((c) => String(c || '').startsWith('herramienta:'));
    const hasChecks = checks.some((c) => !String(c || '').startsWith('herramienta:'));
    if (hasTool) addAction(when, 'herramienta');
    if (prog?.puntaje_quiz !== null && prog?.puntaje_quiz !== undefined) addAction(when, 'evaluacion');
    if (prog?.estado === 'completada') addAction(when, 'leccion');
    else if (hasChecks || prog?.estado === 'en_progreso') addAction(when, 'practica');
  }

  for (const ent of Array.isArray(entregas) ? entregas : []) {
    const when = ent?.revisado_at || ent?.createdAt || ent?.updatedAt;
    addAction(when, ent?.estado_revision === 'aprobada' ? 'entrega_aprobada' : 'entrega');
  }

  for (const pry of Array.isArray(proyectos) ? proyectos : []) {
    const checks = Array.isArray(pry?.seguimiento_checks_json) ? pry.seguimiento_checks_json : [];
    for (const chk of checks) {
      addAction(chk?.fechaRegistro || pry?.updatedAt || pry?.createdAt, 'seguimiento');
    }
    const hitos = Array.isArray(pry?.hitos) ? pry.hitos : [];
    for (const hito of hitos) {
      if (hito?.estado === 'completado') {
        addAction(hito?.completado_at || hito?.updatedAt || pry?.updatedAt, 'hito');
      }
    }
  }

  const sortedWeeks = Array.from(weeksMap.values())
    .sort((a, b) => a.weekIso.localeCompare(b.weekIso))
    .map((w) => ({
      weekIso: w.weekIso,
      actionsCount: w.actionsCount,
      types: Array.from(w.types),
    }));

  const currentWeekIso = toIsoWeekKey(now) || '';
  const currentBucket = weeksMap.get(currentWeekIso);
  const activeWeeksCount = sortedWeeks.length;
  const totalActions = sortedWeeks.reduce((acc, w) => acc + w.actionsCount, 0);
  const recentWeeks = sortedWeeks.slice(-4);
  const actionsLast4Weeks = recentWeeks.reduce((acc, w) => acc + w.actionsCount, 0);
  const hasApprovedPractice = (Array.isArray(entregas) ? entregas : []).some(
    (e) => e?.estado_revision === 'aprobada',
  );
  const prioritySeatEligible = activeWeeksCount >= 3 || hasApprovedPractice;

  let pulseLevel = 'sin_actividad';
  let pulseLabel = 'Listo para comenzar';
  let message =
    'Cada práctica, simulación o seguimiento semanal suma a tu recorrido sin penalizar pausas.';

  if (activeWeeksCount >= 3) {
    pulseLevel = 'constancia_activa';
    pulseLabel = 'Constancia activa';
    message = `Llevas ${activeWeeksCount} semanas con práctica acumulada. Tu historial nunca vuelve a cero si haces una pausa.`;
  } else if (activeWeeksCount > 0) {
    pulseLevel = 'construyendo_ritmo';
    pulseLabel = 'Ritmo en construcción';
    message = `Has sumado práctica en ${activeWeeksCount} semana(s). Al llegar a 3 semanas activas obtienes cupo prioritario en encuentros.`;
  }

  return {
    activeWeeksCount,
    totalActions,
    actionsLast4Weeks,
    currentWeekIso,
    currentWeekActions: currentBucket ? currentBucket.actionsCount : 0,
    weeklyHistory: sortedWeeks.slice(-8),
    prioritySeatEligible,
    pulseLevel,
    pulseLabel,
    message,
  };
}

export function evaluateBadgeEligibilities({ progresos = [], entregas = [], proyectos = [] } = {}) {
  const allChecks = new Set();
  for (const p of Array.isArray(progresos) ? progresos : []) {
    for (const k of Array.isArray(p?.checklist_marcado_json) ? p.checklist_marcado_json : []) {
      const clean = String(k || '').trim();
      if (clean) allChecks.add(clean);
    }
  }

  const approvedEntrega = (Array.isArray(entregas) ? entregas : []).find(
    (e) => e?.estado_revision === 'aprobada',
  );

  let followup30Proyecto = null;
  for (const pry of Array.isArray(proyectos) ? proyectos : []) {
    const checks = Array.isArray(pry?.seguimiento_checks_json) ? pry.seguimiento_checks_json : [];
    const hasCheck30 = checks.some((c) => Number(c?.dia) >= 30);
    const hasCompleted30Milestone = (Array.isArray(pry?.hitos) ? pry.hitos : []).some(
      (h) => h?.estado === 'completado' && Number(h?.dia_objetivo ?? 0) >= 30,
    );
    if (hasCheck30 || hasCompleted30Milestone) {
      followup30Proyecto = pry;
      break;
    }
  }

  const eligible = [];
  const byCode = Object.fromEntries(BADGES_CATALOG.map((b) => [b.codigo, b]));

  if (allChecks.has('herramienta:biocorral_racion')) {
    const def = byCode.formulador_biocorral;
    eligible.push({
      insignia_codigo: def.codigo,
      nombre_insignia: def.nombre,
      criterio_cumplido: def.criterio,
      evidencia_ref: 'simulador:biocorral_racion',
      entregaDocumentId: null,
      proyectoDocumentId: null,
    });
  }

  if (allChecks.has('herramienta:vap_matrix')) {
    const def = byCode.evaluador_vap;
    eligible.push({
      insignia_codigo: def.codigo,
      nombre_insignia: def.nombre,
      criterio_cumplido: def.criterio,
      evidencia_ref: 'simulador:vap_matrix',
      entregaDocumentId: null,
      proyectoDocumentId: null,
    });
  }

  if (approvedEntrega) {
    const def = byCode.practica_validada;
    eligible.push({
      insignia_codigo: def.codigo,
      nombre_insignia: def.nombre,
      criterio_cumplido: def.criterio,
      evidencia_ref: approvedEntrega.documentId ? `entrega:${approvedEntrega.documentId}` : 'entrega:aprobada',
      entregaDocumentId: approvedEntrega.documentId || null,
      proyectoDocumentId: null,
    });
  }

  if (followup30Proyecto) {
    const def = byCode.implementacion_30d;
    eligible.push({
      insignia_codigo: def.codigo,
      nombre_insignia: def.nombre,
      criterio_cumplido: def.criterio,
      evidencia_ref: followup30Proyecto.codigo
        ? `proyecto:${followup30Proyecto.codigo}`
        : 'proyecto:seguimiento_30d',
      entregaDocumentId: null,
      proyectoDocumentId: followup30Proyecto.documentId || null,
    });
  }

  return eligible;
}

export function evaluateLearningUnlocks({
  pulse = null,
  insignias = [],
  entregas = [],
  catalogResources = [],
  relations = [],
  ownedResourceSlugs = [],
} = {}) {
  const hasApprovedPractice = (Array.isArray(entregas) ? entregas : []).some(
    (e) => e?.estado_revision === 'aprobada',
  );
  const badgeCodes = new Set(
    (Array.isArray(insignias) ? insignias : []).map((b) => String(b?.insignia_codigo || '')),
  );
  const advancedMaterialUnlocked = hasApprovedPractice || badgeCodes.has('practica_validada');
  const prioritySeatUnlocked = Boolean(pulse?.prioritySeatEligible || advancedMaterialUnlocked);

  const ownedSet = new Set((Array.isArray(ownedResourceSlugs) ? ownedResourceSlugs : []).filter(Boolean));
  const resourceBySlug = new Map(
    (Array.isArray(catalogResources) ? catalogResources : [])
      .filter((r) => r?.slug)
      .map((r) => [r.slug, r]),
  );

  const candidateSlugs = new Set();
  for (const rel of Array.isArray(relations) ? relations : []) {
    const origSlug = rel?.origen?.slug;
    const destSlug = rel?.destino?.slug;
    if (origSlug && destSlug && ownedSet.has(origSlug) && !ownedSet.has(destSlug)) {
      candidateSlugs.add(destSlug);
    }
  }

  const relatedAdvanced = [];
  for (const slug of candidateSlugs) {
    const rec = resourceBySlug.get(slug);
    if (!rec) continue;
    relatedAdvanced.push({
      slug: rec.slug,
      titulo: rec.titulo || rec.slug,
      tipo: rec.tipo_recurso || 'recurso',
      marcaNombre: rec.marca?.nombre || 'Hub',
      href: `/p/${rec.slug}`,
      unlocked: advancedMaterialUnlocked,
    });
    if (relatedAdvanced.length >= 4) break;
  }

  if (relatedAdvanced.length === 0) {
    for (const rec of Array.isArray(catalogResources) ? catalogResources : []) {
      if (!rec?.slug || ownedSet.has(rec.slug)) continue;
      if (rec.tipo_recurso === 'descargable' || rec.nivel === 'avanzado' || rec.nivel === 'intermedio') {
        relatedAdvanced.push({
          slug: rec.slug,
          titulo: rec.titulo || rec.slug,
          tipo: rec.tipo_recurso || 'recurso',
          marcaNombre: rec.marca?.nombre || 'Hub',
          href: `/p/${rec.slug}`,
          unlocked: advancedMaterialUnlocked,
        });
      }
      if (relatedAdvanced.length >= 3) break;
    }
  }

  return {
    prioritySeatUnlocked,
    advancedMaterialUnlocked,
    unlockedResources: relatedAdvanced,
  };
}

export function projectBadgeVerificationView(insignia, appUrl = 'https://formacion.iwage.co') {
  if (!insignia || typeof insignia !== 'object') {
    return { found: false };
  }
  const baseUrl = String(appUrl || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const codigo = String(insignia.codigo_verificacion || '').trim().toUpperCase();
  const isPublic = insignia.es_publica === true;
  const verifyUrl = `${baseUrl}/verificar/${encodeURIComponent(codigo)}`;

  if (!isPublic) {
    return {
      found: true,
      public: false,
      codigoVerificacion: codigo,
      verifyUrl,
      statusTitle: 'Credencial válida en modo privado por decisión del titular',
      statusDescription:
        'Esta insignia fue emitida y verificada por el Hub, pero su titular eligió mantener sus datos e historial en modo privado.',
      nombreInsignia: null,
      titularNombre: null,
      criterioCumplido: null,
      emitidaAt: null,
      evidenciaRef: null,
    };
  }

  return {
    found: true,
    public: true,
    codigoVerificacion: codigo,
    verifyUrl,
    statusTitle: 'Insignia verificada y vigente ✓',
    statusDescription: `Credencial respaldada por práctica verificada en ${NOMBRE_PRODUCTO}.`,
    nombreInsignia: String(insignia.nombre_insignia || 'Insignia Hub'),
    titularNombre: String(insignia.titular_nombre_snapshot || 'Participante verificado'),
    criterioCumplido: String(insignia.criterio_cumplido || ''),
    emitidaAt: insignia.emitida_at ? String(insignia.emitida_at).slice(0, 10) : '',
    evidenciaRef: insignia.evidencia_ref ? String(insignia.evidencia_ref) : null,
  };
}
