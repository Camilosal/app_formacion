import crypto from 'node:crypto';
import { isEntregaPublicPortfolioEligible } from './kh-portfolio-core.mjs';

export const OPEN_BADGE_VERSION = '3.0';
export const OPEN_BADGE_CONTEXTS = [
  'https://www.w3.org/ns/credentials/v2',
  'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json',
];

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function isOpenBadge3Eligible(certificado) {
  if (!certificado || typeof certificado !== 'object') {
    return { eligible: false, reason: 'missing_certificate' };
  }
  if (certificado.revocado_at) {
    return { eligible: false, reason: 'certificate_revoked' };
  }
  const rubrica = certificado.nivel_rubrica_alcanzado;
  if (!rubrica || typeof rubrica !== 'object') {
    return { eligible: false, reason: 'rubric_tier6_missing' };
  }
  const execScore = Number(rubrica?.scores?.B_ejecucion ?? rubrica?.nivelMinimo ?? 0);
  const promedio = Number(rubrica?.promedio ?? 0);
  if (!Number.isFinite(execScore) || execScore < 3) {
    return {
      eligible: false,
      reason: 'rubric_below_level_3',
      execScore,
      promedio,
    };
  }
  return { eligible: true, reason: 'ok', execScore, promedio };
}

export function buildOpenBadge3Assertion({
  certificado,
  matricula = null,
  recurso = null,
  entregas = [],
  appUrl = 'https://formacion.iwage.co',
} = {}) {
  const elig = isOpenBadge3Eligible(certificado);
  if (!elig.eligible) {
    return { ok: false, reason: elig.reason };
  }

  const baseUrl = cleanStr(appUrl || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const codigo = cleanStr(certificado.codigo_verificacion);
  const marcaObj = matricula?.programa?.marca || recurso?.marca || null;
  const marcaSlug = cleanStr(marcaObj?.slug || 'iwage_hub') || 'iwage_hub';
  const marcaNombre = cleanStr(certificado.marca_snapshot || marcaObj?.nombre || 'Hub Iwagé Conocimiento');
  const tituloPrograma = cleanStr(certificado.titulo_programa_snapshot || matricula?.programa?.titulo || 'Misión Hub Iwagé');
  const recursoSlug = cleanStr(recurso?.slug || matricula?.programa?.slug || codigo);
  const subjectKey = cleanStr(matricula?.estudiante?.subject_key || '');
  const subjectPseudonym = subjectKey
    ? `urn:iwage:subject:${crypto.createHash('sha256').update(subjectKey).digest('hex').slice(0, 24)}`
    : `urn:iwage:certificate-holder:${codigo}`;

  const competencias = Array.isArray(certificado.competencias_validadas_json)
    ? certificado.competencias_validadas_json.map((c) => ({
        type: ['Alignment'],
        targetName: cleanStr(c?.nombre || c),
        targetCode: cleanStr(c?.codigo) || undefined,
        targetDescription: c?.nivelAlcanzadoLabel ? `Nivel rubricado: ${c.nivelAlcanzadoLabel}` : undefined,
        targetUrl: `${baseUrl}/p/${encodeURIComponent(recursoSlug)}`,
      }))
    : [];

  // Evidencia pública incluida SOLO si la entrega está autorizada con consentimiento vigente y no anonimizada ni revocada
  const publicEvidences = (Array.isArray(entregas) ? entregas : [])
    .filter((e) => e && e.privacidad === 'publicable_autorizada' && isEntregaPublicPortfolioEligible(e))
    .map((e) => ({
      id: `${baseUrl}/portafolio#evidencia-${encodeURIComponent(String(e.documentId || ''))}`,
      type: ['Evidence'],
      name: cleanStr(e.leccion?.titulo) || 'Evidencia práctica verificada LTEM Tier 6',
      narrative: cleanStr(e.evidencia_texto).slice(0, 240) || 'Artefacto aprobado con consentimiento explícito del titular.',
    }));

  const credential = {
    '@context': OPEN_BADGE_CONTEXTS,
    id: `${baseUrl}/api/public/certificados/${encodeURIComponent(codigo)}/badge.json`,
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    issuer: {
      id: `${baseUrl}/marca/${encodeURIComponent(marcaSlug)}`,
      type: ['Profile'],
      name: marcaNombre,
      url: baseUrl,
    },
    validFrom: certificado.emitido_at || new Date().toISOString(),
    name: tituloPrograma,
    description: `Credencial complementaria Open Badges 3.0 respaldada por desempeño observable LTEM Tier 6 (Ejecución ${elig.execScore}/4).`,
    credentialSubject: {
      id: subjectPseudonym,
      type: ['AchievementSubject'],
      name: cleanStr(certificado.nombre_titular_snapshot),
      achievement: {
        id: `${baseUrl}/p/${encodeURIComponent(recursoSlug)}#achievement`,
        type: ['Achievement'],
        name: tituloPrograma,
        description: `Desempeño verificado con rúbrica de 4 niveles (${certificado.horas_certificadas || 0}h conciliadas D-06).`,
        criteria: {
          id: `${baseUrl}/verificar/${encodeURIComponent(codigo)}`,
          narrative: `Evaluación Tier 6 superada con nivel >= 3 en ejecución práctica (${elig.execScore}/4, promedio ${elig.promedio}/4).`,
        },
        ...(competencias.length > 0 ? { alignment: competencias } : {}),
      },
    },
    ...(publicEvidences.length > 0 ? { evidence: publicEvidences } : {}),
    verification: {
      type: 'HostedVerification',
      verificationUrl: `${baseUrl}/verificar/${encodeURIComponent(codigo)}`,
      integrityHashPrefix: cleanStr(certificado.hash_integridad).slice(0, 24),
    },
  };

  return { ok: true, badge: credential, evidenceCount: publicEvidences.length };
}
