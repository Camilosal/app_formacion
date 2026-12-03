import { createHash, randomBytes } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Normaliza texto para que sea seguro con fuentes WinAnsi estándar de pdf-lib. */
export function toWinAnsiSafe(value) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/[—–]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateCertificateCode() {
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HUB-CERT-${suffix}`;
}

export function computeIntegrityHash({ codigo, email, programaTitulo, emitidoAt, secret }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const payload = [codigo, normalizedEmail, programaTitulo, emitidoAt].join('|');
  return createHash('sha256').update(`${secret || 'hub-cert'}:${payload}`, 'utf8').digest('hex');
}

export function computeConciliatedProgramHours({
  modulos = [],
  minutosPracticaCampo = 0,
  horasCertificadasDeclaradas = null,
  modalidad = '',
  certificable = false,
} = {}) {
  const digitalMinutes = (Array.isArray(modulos) ? modulos : []).reduce((acc, mod) => {
    const lessons = Array.isArray(mod?.lecciones) ? mod.lecciones : [];
    return (
      acc +
      lessons.reduce((lAcc, lec) => {
        const mins = Number(lec?.duracion_minutos ?? lec?.duracionMinutos ?? 0);
        return lAcc + (Number.isFinite(mins) && mins > 0 ? Math.round(mins) : 0);
      }, 0)
    );
  }, 0);

  const practiceRaw = Number(minutosPracticaCampo ?? 0);
  const practiceMinutes = Number.isFinite(practiceRaw) && practiceRaw > 0 ? Math.round(practiceRaw) : 0;
  const totalMinutes = digitalMinutes + practiceMinutes;
  const horasExactas = Number((totalMinutes / 60).toFixed(2));
  const horasRecomendadas = totalMinutes >= 30 ? Math.max(1, Math.round(totalMinutes / 60)) : 0;

  const isDownloadable = String(modalidad || '').trim() === 'guia_kit';
  const declaredNum =
    horasCertificadasDeclaradas !== null && horasCertificadasDeclaradas !== undefined && String(horasCertificadasDeclaradas).trim() !== ''
      ? Math.max(0, Math.round(Number(horasCertificadasDeclaradas)))
      : 0;
  const gapMinutes = declaredNum * 60 - totalMinutes;

  let conciliadoD06 = true;
  let reason = 'ok';
  if (isDownloadable && certificable) {
    conciliadoD06 = false;
    reason = 'descargable_no_certificable';
  } else if (certificable) {
    if (totalMinutes <= 0) {
      conciliadoD06 = false;
      reason = 'sin_duracion_verificable';
    } else if (declaredNum <= 0) {
      conciliadoD06 = false;
      reason = 'horas_certificadas_no_declaradas';
    } else if (Math.abs(gapMinutes) > 30) {
      conciliadoD06 = false;
      reason = 'desfase_horario_mayor_30min';
    }
  }

  return {
    digitalMinutes,
    practiceMinutes,
    totalMinutes,
    horasExactas,
    horasRecomendadas,
    horasDeclaradas: declaredNum,
    gapMinutes,
    conciliadoD06,
    reason,
  };
}

export function evaluateCertificateEligibility({
  reglas,
  progresoPct = 0,
  asistenciaConfirmada = false,
  practicaAprobada = false,
  entregas = null,
  horasConciliacion = null,
  enforceD06 = false,
}) {
  const rules = reglas && typeof reglas === 'object' ? reglas : {};
  const minProgresoPct = Number.isFinite(Number(rules.minProgresoPct)) ? Number(rules.minProgresoPct) : 100;
  const requiereAsistencia = Boolean(rules.requiereAsistencia);
  const requierePracticaAprobada = Boolean(rules.requierePracticaAprobada);
  const requiereRubrica4N = Boolean(rules.requiereRubrica4N);
  const requiereReflexion = Boolean(rules.requiereReflexionMetacognitiva);
  const minRubricaEjecucion = Number.isInteger(Number(rules.minRubricaEjecucion))
    ? Number(rules.minRubricaEjecucion)
    : 3;
  const minRubricaDimensiones = Number.isInteger(Number(rules.minRubricaDimensiones))
    ? Number(rules.minRubricaDimensiones)
    : 2;

  const missingReasons = [];
  if (Number(progresoPct || 0) < minProgresoPct) {
    missingReasons.push(`Progreso actual ${progresoPct}% inferior al mínimo requerido (${minProgresoPct}%).`);
  }
  if (requiereAsistencia && !asistenciaConfirmada) {
    missingReasons.push('Falta confirmar asistencia presencial (check-in QR).');
  }

  const listEntregas = Array.isArray(entregas) ? entregas : null;
  let bestRubricEntrega = null;
  let hasApprovedEntrega = Boolean(practicaAprobada);

  if (listEntregas) {
    const approvedList = listEntregas.filter((e) => e && e.estado_revision === 'aprobada');
    hasApprovedEntrega = approvedList.length > 0;
    bestRubricEntrega =
      approvedList.find((e) => {
        const r = e.rubrica_evaluacion_json;
        if (!r || !r.scores) return false;
        const bOk = Number(r.scores.B_ejecucion || 0) >= minRubricaEjecucion;
        const aOk = Number(r.scores.A_diagnostico || 0) >= minRubricaDimensiones;
        const cOk = Number(r.scores.C_gestion_errores || 0) >= minRubricaDimensiones;
        const dOk = Number(r.scores.D_documentacion || 0) >= minRubricaDimensiones;
        return bOk && aOk && cOk && dOk && !r.faltaSeguridadCritica;
      }) ||
      approvedList[0] ||
      null;
  }

  if (requierePracticaAprobada || requiereRubrica4N) {
    if (!hasApprovedEntrega) {
      missingReasons.push('Falta aprobación de la entrega práctica.');
    } else if (requiereRubrica4N && listEntregas) {
      const r = bestRubricEntrega?.rubrica_evaluacion_json;
      if (!r || !r.scores) {
        missingReasons.push(
          `Falta evaluación con rúbrica de 4 niveles (mínimo Nivel ${minRubricaEjecucion} en Ejecución).`,
        );
      } else {
        const bOk = Number(r.scores.B_ejecucion || 0) >= minRubricaEjecucion;
        const aOk = Number(r.scores.A_diagnostico || 0) >= minRubricaDimensiones;
        const cOk = Number(r.scores.C_gestion_errores || 0) >= minRubricaDimensiones;
        const dOk = Number(r.scores.D_documentacion || 0) >= minRubricaDimensiones;
        if (!bOk || !aOk || !cOk || !dOk || r.faltaSeguridadCritica) {
          missingReasons.push(
            `La rúbrica LTEM Tier 6 no alcanza el umbral aprobatorio (Ejecución >= ${minRubricaEjecucion}, resto >= ${minRubricaDimensiones}).`,
          );
        }
      }
    }
    if (requiereReflexion && listEntregas) {
      const hasReflection = listEntregas.some(
        (e) =>
          e &&
          e.estado_revision === 'aprobada' &&
          typeof e.reflexion_metacognitiva === 'string' &&
          e.reflexion_metacognitiva.trim().length >= 15,
      );
      if (!hasReflection) {
        missingReasons.push('Falta reflexión metacognitiva individual en la entrega práctica.');
      }
    }
  }

  if (enforceD06 && horasConciliacion && horasConciliacion.conciliadoD06 === false) {
    missingReasons.push(
      `Desfase horario D-06 (${horasConciliacion.reason}): ${horasConciliacion.horasDeclaradas}h declaradas vs ${horasConciliacion.totalMinutes} min reales verificables.`,
    );
  }

  return {
    eligible: missingReasons.length === 0,
    missingReasons,
    bestRubric: bestRubricEntrega?.rubrica_evaluacion_json || null,
  };
}

export async function buildCertificatePdfBytes({
  codigo,
  nombreTitular,
  tituloPrograma,
  marcaNombre,
  horasCertificadas,
  horasDigitalesMinutos = null,
  horasPracticaMinutos = null,
  competenciasValidadas = null,
  nivelRubrica = null,
  emitidoAt,
  verifyUrl,
}) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([842, 595]); // A4 Landscape
  const { width, height } = page.getSize();

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Fondo y marco
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.98, 0.99, 0.98) });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: rgb(0.08, 0.33, 0.18),
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: rgb(0.85, 0.47, 0.02),
    borderWidth: 1,
  });

  // Encabezado
  page.drawText(toWinAnsiSafe('PORTAL CENTRALIZADOR DE FORMACION · HUB IWAGE'), {
    x: 64,
    y: height - 86,
    size: 11,
    font: fontBold,
    color: rgb(0.08, 0.33, 0.18),
  });

  page.drawText(toWinAnsiSafe('CERTIFICADO DE PARTICIPACION Y APROBACION'), {
    x: 64,
    y: height - 135,
    size: 24,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });

  page.drawText(toWinAnsiSafe('Se otorga el presente certificado a:'), {
    x: 64,
    y: height - 185,
    size: 13,
    font: fontRegular,
    color: rgb(0.28, 0.33, 0.41),
  });

  const safeTitular = toWinAnsiSafe(nombreTitular) || 'Estudiante';
  page.drawText(safeTitular.slice(0, 64), {
    x: 64,
    y: height - 230,
    size: 30,
    font: fontBold,
    color: rgb(0.08, 0.33, 0.18),
  });

  page.drawText(toWinAnsiSafe('Por haber completado satisfactoriamente el programa:'), {
    x: 64,
    y: height - 280,
    size: 13,
    font: fontRegular,
    color: rgb(0.28, 0.33, 0.41),
  });

  const safePrograma = toWinAnsiSafe(tituloPrograma) || 'Programa Formativo';
  page.drawText(safePrograma.slice(0, 78), {
    x: 64,
    y: height - 315,
    size: 19,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });

  const safeMarca = toWinAnsiSafe(marcaNombre) || 'Hub Iwage';
  const metaLine = toWinAnsiSafe(
    [
      `Proyecto: ${safeMarca}`,
      horasCertificadas ? `Intensidad: ${horasCertificadas} horas` : null,
      `Fecha de emision: ${String(emitidoAt || '').slice(0, 10)}`,
    ]
      .filter(Boolean)
      .join('   |   '),
  );

  page.drawText(metaLine, {
    x: 64,
    y: height - 355,
    size: 11,
    font: fontRegular,
    color: rgb(0.28, 0.33, 0.41),
  });

  const extraLines = [];
  if (Number(horasDigitalesMinutos || 0) > 0 || Number(horasPracticaMinutos || 0) > 0) {
    const dig = Number(horasDigitalesMinutos || 0);
    const pra = Number(horasPracticaMinutos || 0);
    extraLines.push(`Desglose horario verificado (D-06): ${dig} min digitales + ${pra} min practica verificada`);
  }
  if (nivelRubrica && typeof nivelRubrica === 'object' && nivelRubrica.scores?.B_ejecucion) {
    extraLines.push(
      `Desempeno LTEM Tier 6: Nivel ${nivelRubrica.scores.B_ejecucion}/4 en Ejecucion (promedio ${nivelRubrica.promedio ?? '-'}/4)`,
    );
  }
  if (Array.isArray(competenciasValidadas) && competenciasValidadas.length > 0) {
    const names = competenciasValidadas
      .map((c) => (typeof c === 'string' ? c : c?.nombre || c?.codigo))
      .filter(Boolean)
      .slice(0, 3);
    if (names.length > 0) {
      extraLines.push(`Competencias validadas: ${names.join('; ')}`);
    }
  }

  extraLines.forEach((lineText, idx) => {
    page.drawText(toWinAnsiSafe(lineText).slice(0, 108), {
      x: 64,
      y: height - 384 - idx * 18,
      size: 10,
      font: fontRegular,
      color: rgb(0.18, 0.24, 0.32),
    });
  });

  // Pie + QR verificable
  page.drawText(toWinAnsiSafe(`Codigo de verificacion: ${codigo}`), {
    x: 64,
    y: 92,
    size: 11,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText(toWinAnsiSafe(`Verifica autenticidad en: ${verifyUrl}`), {
    x: 64,
    y: 72,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.28, 0.33, 0.41),
  });

  const qrPng = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 180,
    margin: 1,
    color: { dark: '#14532d', light: '#ffffff' },
  });
  const qrImage = await pdfDoc.embedPng(qrPng);
  page.drawImage(qrImage, {
    x: width - 175,
    y: 56,
    width: 110,
    height: 110,
  });

  return pdfDoc.save();
}
