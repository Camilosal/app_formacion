import {
  computeConciliatedProgramHours,
  computeIntegrityHash,
  evaluateCertificateEligibility,
  generateCertificateCode,
} from './certificados-core.mjs';
import { buildValidatedCompetenciesSummary } from './kh-competencias-rubrica.mjs';
import { buildOpenBadge3Assertion, OPEN_BADGE_VERSION } from './kh-openbadges-core.mjs';
import { resolveSubjectKey } from './evidencias-acl.mjs';
import { emitLearningEvent } from './kh-xapi';
import { notificarEventoFormacion } from './notificar';
import { strapiCreate, strapiUpdate } from './strapi';

export const CERTIFICATE_POPULATE_GRAPH = {
  estudiante: true,
  programa: {
    populate: {
      marca: true,
      recurso_conocimiento: true,
      modulos: {
        populate: ['lecciones'],
      },
    },
  },
  edicion: true,
  entregas: true,
  certificado: true,
};

export async function issueCertificateForMatricula(
  mat: Record<string, any>,
  options: { forzar?: boolean } = {},
): Promise<
  | {
      ok: true;
      existing: boolean;
      codigo_verificacion: string;
      verifyUrl: string;
      pdfUrl: string;
      horasConciliacion?: Record<string, any>;
      competenciasValidadas?: unknown[];
    }
  | { ok: false; status: number; error: string; missingReasons?: string[] }
> {
  const appUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
  if (mat.certificado?.codigo_verificacion) {
    const code = String(mat.certificado.codigo_verificacion);
    return {
      ok: true,
      existing: true,
      codigo_verificacion: code,
      verifyUrl: `${appUrl}/verificar/${code}`,
      pdfUrl: `${appUrl}/api/certificados/${code}/pdf`,
    };
  }

  if (mat.estado === 'revocada' || mat.estado === 'expirada' || mat.estado === 'pendiente_pago') {
    return { ok: false, status: 409, error: `Matrícula en estado ${mat.estado}` };
  }

  const programa = mat.programa || {};
  const entregas = Array.isArray(mat.entregas) ? mat.entregas : [];
  const practicaAprobada = entregas.some((e: any) => e.estado_revision === 'aprobada');

  const horasConciliacion = computeConciliatedProgramHours({
    modulos: programa.modulos || [],
    minutosPracticaCampo: programa.minutos_practica_campo ?? 0,
    horasCertificadasDeclaradas: programa.horas_certificadas,
    modalidad: programa.modalidad,
    certificable: Boolean(programa.certificable),
  });

  if (programa.modalidad === 'guia_kit' || programa.certificable === false) {
    return {
      ok: false,
      status: 422,
      error: 'Este recurso o modalidad no emite certificado verificable (D-06).',
      missingReasons: ['Modalidad o programa no certificable según D-06.'],
    };
  }

  const eligibility = evaluateCertificateEligibility({
    reglas: programa.reglas_certificado_json || null,
    progresoPct: mat.progreso_pct ?? 0,
    asistenciaConfirmada: Boolean(mat.asistencia_confirmada_at),
    practicaAprobada,
    entregas,
    horasConciliacion,
    enforceD06: true,
  });

  if (!eligibility.eligible && !options.forzar) {
    return {
      ok: false,
      status: 422,
      error: eligibility.missingReasons.join(' '),
      missingReasons: eligibility.missingReasons,
    };
  }

  const codigo = generateCertificateCode();
  const emitidoAt = new Date().toISOString();
  const tituloPrograma = programa.titulo || 'Programa Hub';
  const marcaNombre = programa.marca?.nombre || 'Hub Iwagé';
  const secret = (process.env.FORMACION_CACHE_SECRET || process.env.FORMACION_RESERVAS_HMAC_SECRET || 'hub-cert').trim();

  const hashIntegridad = computeIntegrityHash({
    codigo,
    email: mat.estudiante?.email || '',
    programaTitulo: tituloPrograma,
    emitidoAt,
    secret,
  });

  const competenciasRaw = Array.isArray(programa.reglas_certificado_json?.competenciasObjetivo)
    ? programa.reglas_certificado_json.competenciasObjetivo
    : Array.isArray(programa.recurso_conocimiento?.competencias_tags_json)
      ? programa.recurso_conocimiento.competencias_tags_json
      : [];
  const competenciasValidadas = buildValidatedCompetenciesSummary(competenciasRaw, eligibility.bestRubric);

  const certDraft = {
    codigo_verificacion: codigo,
    matricula: mat.documentId,
    nombre_titular_snapshot: mat.estudiante?.nombre || mat.estudiante?.email || 'Estudiante',
    titulo_programa_snapshot: tituloPrograma,
    marca_snapshot: marcaNombre,
    horas_certificadas: programa.horas_certificadas ?? horasConciliacion.horasRecomendadas ?? null,
    horas_digitales_minutos: horasConciliacion.digitalMinutes,
    horas_practica_minutos: horasConciliacion.practiceMinutes,
    desglose_horas_json: horasConciliacion,
    competencias_validadas_json: competenciasValidadas.length > 0 ? competenciasValidadas : null,
    nivel_rubrica_alcanzado: eligibility.bestRubric || null,
    emitido_at: emitidoAt,
    hash_integridad: hashIntegridad,
  };

  const ob3 = buildOpenBadge3Assertion({
    certificado: certDraft,
    matricula: mat,
    recurso: programa.recurso_conocimiento || null,
    entregas,
    appUrl,
  });

  await strapiCreate('certificados', {
    ...certDraft,
    open_badge_json: ob3.ok ? ob3.badge : null,
    open_badge_emitido_at: ob3.ok ? emitidoAt : null,
    open_badge_version: ob3.ok ? OPEN_BADGE_VERSION : null,
  });

  if (mat.estado !== 'completada') {
    await strapiUpdate('matriculas', mat.documentId, {
      estado: 'completada',
      completada_at: emitidoAt,
    });
  }

  notificarEventoFormacion({
    eventType: 'certificado.emitido',
    eventId: `frm_cert_${codigo}`,
    data: {
      codigoVerificacion: codigo,
      matriculaCodigo: mat.codigo,
      programaSlug: programa.slug || null,
      programaTitulo: tituloPrograma,
      marcaNombre,
      horasCertificadas: programa.horas_certificadas ?? null,
      desgloseHoras: horasConciliacion,
      competenciasValidadas,
      email: mat.estudiante?.email || null,
      nombre: mat.estudiante?.nombre || null,
      verifyUrl: `${appUrl}/verificar/${codigo}`,
      pdfUrl: `${appUrl}/api/certificados/${codigo}/pdf`,
    },
  }).catch(() => {});

  const subjectKey = mat.estudiante ? resolveSubjectKey(mat.estudiante) : '';
  if (subjectKey) {
    emitLearningEvent({
      actorSubjectKey: subjectKey,
      verb: 'awarded_credential',
      objectType: 'certificado',
      objectId: codigo,
      objectSlug: programa.slug || codigo,
      marcaSlug: programa.marca?.slug || null,
      channel: 'operacion_studio',
      result: {
        nivelRubrica: eligibility.bestRubric || null,
        horasConciliadas: horasConciliacion.horasRecomendadas ?? null,
      },
      estudianteDocumentId: mat.estudiante?.documentId || null,
      recursoDocumentId: programa.recurso_conocimiento?.documentId || null,
    }).catch(() => {});
  }

  return {
    ok: true,
    existing: false,
    codigo_verificacion: codigo,
    verifyUrl: `${appUrl}/verificar/${codigo}`,
    pdfUrl: `${appUrl}/api/certificados/${codigo}/pdf`,
    openBadgeUrl: ob3.ok ? `${appUrl}/api/public/certificados/${codigo}/badge.json` : null,
    horasConciliacion,
    competenciasValidadas,
  };
}
