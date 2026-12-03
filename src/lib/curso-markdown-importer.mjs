import { extractVideoId, validateAndNormalizeBloques } from './bloques-builder-core.mjs';
import { evaluateCertificateEligibility } from './certificados-core.mjs';
import { slugifyCurso } from './cursos-studio-core.mjs';
import { classifyLtemLayerProgress } from './kh-competencias-rubrica.mjs';

function parseLessonHeader(rawHeading) {
  let clean = rawHeading.replace(/^lecci[oó]n\s*(?:\d+\s*[:.-]?\s*|:\s*)/i, '').trim();
  let es_preview_gratis = false;
  let duracion_minutos = null;

  if (/\[(preview|gratis)\]/i.test(clean)) {
    es_preview_gratis = true;
    clean = clean.replace(/\[(preview|gratis)\]/gi, '').trim();
  }

  const minMatch = clean.match(/\((\d+)\s*(?:min|minutos|m)\)/i);
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (Number.isFinite(mins) && mins >= 1) {
      duracion_minutos = Math.round(mins);
    }
    clean = clean.replace(minMatch[0], '').trim();
  }

  return {
    titulo: clean,
    duracion_minutos,
    es_preview_gratis,
  };
}

function flushTextBuffer(textLines, outBloques) {
  const joined = textLines.join('\n').trim();
  textLines.length = 0;
  if (!joined) return;
  outBloques.push({
    __component: 'leccion.texto-enriquecido',
    titulo: null,
    contenido: joined,
  });
}

function flushChecklistBuffer(items, outBloques) {
  if (items.length === 0) return;
  outBloques.push({
    __component: 'leccion.checklist',
    titulo: 'Comprobaciones clave',
    items_json: [...items],
  });
  items.length = 0;
}

function buildQuizBlock(quizTitle, quizLines) {
  let puntaje_minimo = 70;
  const preguntas_json = [];
  let currentQ = null;

  for (const rawLine of quizLines) {
    const line = rawLine.trim();
    if (!line) continue;

    const minMatch = line.match(/^(?:minimo|mínimo|puntaje[_\s]?minimo|puntaje[_\s]?mínimo)\s*:\s*(\d+)/i);
    if (minMatch) {
      puntaje_minimo = Math.max(0, Math.min(100, Number(minMatch[1])));
      continue;
    }

    const qMatch = line.match(/^(?:p|pregunta)\s*:\s*(.+)$/i);
    if (qMatch) {
      if (currentQ) preguntas_json.push(currentQ);
      currentQ = {
        pregunta: qMatch[1].trim(),
        opciones: [],
        correcta: 0,
        explicacion: null,
      };
      continue;
    }

    const optMatch = line.match(/^[-*]\s*(\(\*\)|\(\s*\)|\[x\]|\[\s*\])\s+(.+)$/i);
    if (optMatch && currentQ) {
      const marker = optMatch[1].toLowerCase();
      const isCorrect = marker.includes('*') || marker.includes('x');
      if (isCorrect) {
        currentQ.correcta = currentQ.opciones.length;
      }
      currentQ.opciones.push(optMatch[2].trim());
      continue;
    }

    const expMatch = line.match(/^explicaci[oó]n\s*:\s*(.+)$/i);
    if (expMatch && currentQ) {
      currentQ.explicacion = expMatch[1].trim();
    }
  }

  if (currentQ) preguntas_json.push(currentQ);

  return {
    __component: 'leccion.quiz',
    titulo: quizTitle || 'Evaluación rápida',
    puntaje_minimo,
    preguntas_json,
  };
}

export function parseCourseMarkdown(markdown, programaSlug = '') {
  const raw = String(markdown || '').replace(/\r\n/g, '\n').trim();
  if (!raw) {
    return { ok: false, error: 'El contenido Markdown está vacío.' };
  }

  const lines = raw.split('\n');
  const modulos = [];
  let currentMod = null;
  let currentLec = null;
  let textBuf = [];
  let checkBuf = [];
  let inQuiz = false;
  let quizTitle = '';
  let quizLines = [];

  const finalizeLesson = () => {
    if (!currentLec) return;
    if (inQuiz) {
      currentLec.rawBloques.push(buildQuizBlock(quizTitle, quizLines));
      inQuiz = false;
      quizTitle = '';
      quizLines = [];
    }
    flushChecklistBuffer(checkBuf, currentLec.rawBloques);
    flushTextBuffer(textBuf, currentLec.rawBloques);
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^##\s+/.test(trimmed) && !/^###/.test(trimmed)) {
      finalizeLesson();
      currentLec = null;
      const modTitle = trimmed.replace(/^##\s+/, '').replace(/^m[oó]dulo\s*(?:\d+\s*[:.-]?\s*|:\s*)/i, '').trim();
      if (!modTitle) {
        return { ok: false, error: `Línea ${i + 1}: el título del módulo no puede estar vacío.` };
      }
      currentMod = {
        titulo: modTitle,
        descripcion: null,
        lecciones: [],
      };
      modulos.push(currentMod);
      continue;
    }

    if (/^###\s+/.test(trimmed)) {
      finalizeLesson();
      if (!currentMod) {
        currentMod = { titulo: 'Módulo 1', descripcion: null, lecciones: [] };
        modulos.push(currentMod);
      }
      const parsedHeader = parseLessonHeader(trimmed.replace(/^###\s+/, ''));
      if (!parsedHeader.titulo) {
        return { ok: false, error: `Línea ${i + 1}: el título de la lección no puede estar vacío.` };
      }
      const lecSlug = slugifyCurso(
        programaSlug ? `${programaSlug}-${parsedHeader.titulo}` : parsedHeader.titulo,
      );
      currentLec = {
        titulo: parsedHeader.titulo,
        slug: lecSlug || `leccion-${currentMod.lecciones.length + 1}`,
        duracion_minutos: parsedHeader.duracion_minutos,
        es_preview_gratis: parsedHeader.es_preview_gratis,
        rawBloques: [],
      };
      currentMod.lecciones.push(currentLec);
      continue;
    }

    // Descripción corta de módulo antes de su primera lección
    if (currentMod && !currentLec) {
      if (trimmed && !/^#\s+/.test(trimmed)) {
        currentMod.descripcion = currentMod.descripcion ? `${currentMod.descripcion} ${trimmed}` : trimmed;
      }
      continue;
    }

    if (!currentLec) {
      continue;
    }

    if (inQuiz) {
      if (trimmed === ':::') {
        currentLec.rawBloques.push(buildQuizBlock(quizTitle, quizLines));
        inQuiz = false;
        quizTitle = '';
        quizLines = [];
      } else {
        quizLines.push(line);
      }
      continue;
    }

    const quizStart = trimmed.match(/^:::quiz(?:\s+(.*))?$/i);
    if (quizStart) {
      flushChecklistBuffer(checkBuf, currentLec.rawBloques);
      flushTextBuffer(textBuf, currentLec.rawBloques);
      inQuiz = true;
      quizTitle = (quizStart[1] || '').trim();
      quizLines = [];
      continue;
    }

    const videoMatch = trimmed.match(/^video(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/i);
    if (videoMatch) {
      flushChecklistBuffer(checkBuf, currentLec.rawBloques);
      flushTextBuffer(textBuf, currentLec.rawBloques);
      const vidTitle = (videoMatch[1] || '').trim() || null;
      const vidTarget = videoMatch[2].trim();
      const extracted = extractVideoId(vidTarget, 'youtube');
      currentLec.rawBloques.push({
        __component: 'leccion.video-externo',
        titulo: vidTitle,
        proveedor: extracted.proveedor,
        video_id: extracted.video_id,
      });
      continue;
    }

    const refMatch = trimmed.match(/^referencia\s*:\s*(.+)$/i);
    if (refMatch) {
      flushChecklistBuffer(checkBuf, currentLec.rawBloques);
      flushTextBuffer(textBuf, currentLec.rawBloques);
      const parts = refMatch[1].split('|').map((s) => s.trim());
      currentLec.rawBloques.push({
        __component: 'leccion.referencia-externa',
        titulo: parts[0] || '',
        url: parts[1] || '',
        fuente: parts[2] || 'otro',
        resumen: parts[3] || null,
      });
      continue;
    }

    const chkMatch = trimmed.match(/^[-*]\s+\[[ xX]\]\s+(.+)$/);
    if (chkMatch) {
      flushTextBuffer(textBuf, currentLec.rawBloques);
      checkBuf.push(chkMatch[1].trim());
      continue;
    }

    if (checkBuf.length > 0 && trimmed === '') {
      flushChecklistBuffer(checkBuf, currentLec.rawBloques);
      continue;
    }

    if (checkBuf.length > 0) {
      flushChecklistBuffer(checkBuf, currentLec.rawBloques);
    }

    textBuf.push(line);
  }

  finalizeLesson();

  if (modulos.length === 0) {
    return {
      ok: false,
      error: 'No se encontró ningún módulo (usa encabezados "## Título del Módulo") ni lecciones ("### Título de Lección").',
    };
  }

  let leccionesCount = 0;
  let bloquesCount = 0;
  const normalizedModulos = [];

  for (let mIdx = 0; mIdx < modulos.length; mIdx += 1) {
    const mod = modulos[mIdx];
    const normalizedLessons = [];
    for (let lIdx = 0; lIdx < mod.lecciones.length; lIdx += 1) {
      const lec = mod.lecciones[lIdx];
      const validated = validateAndNormalizeBloques(lec.rawBloques);
      if (!validated.ok) {
        return {
          ok: false,
          error: `Módulo "${mod.titulo}" · Lección "${lec.titulo}": ${validated.error}`,
        };
      }
      leccionesCount += 1;
      bloquesCount += validated.bloques.length;
      normalizedLessons.push({
        titulo: lec.titulo,
        slug: lec.slug,
        duracion_minutos: lec.duracion_minutos,
        es_preview_gratis: lec.es_preview_gratis,
        bloques: validated.bloques,
      });
    }
    normalizedModulos.push({
      titulo: mod.titulo,
      descripcion: mod.descripcion,
      lecciones: normalizedLessons,
    });
  }

  if (leccionesCount === 0) {
    return {
      ok: false,
      error: 'Agrega al menos una lección ("### Título de Lección") dentro de tus módulos.',
    };
  }

  return {
    ok: true,
    modulos: normalizedModulos,
    stats: {
      modulosCount: normalizedModulos.length,
      leccionesCount,
      bloquesCount,
    },
  };
}

export function buildGradebookRows({
  matriculas = [],
  progresos = [],
  totalLecciones = 0,
  reglasCertificado = null,
  horasConciliacion = null,
  enforceD06 = false,
} = {}) {
  const progByMatricula = new Map();
  for (const p of progresos || []) {
    const matDoc = p?.matricula?.documentId || (typeof p?.matricula === 'string' ? p.matricula : null);
    if (!matDoc) continue;
    const entry = progByMatricula.get(matDoc) || { completadas: new Set(), bestQuiz: null, quizScores: [] };
    if (p.estado === 'completada' && p.leccion?.documentId) {
      entry.completadas.add(p.leccion.documentId);
    }
    if (typeof p.puntaje_quiz === 'number' && Number.isFinite(p.puntaje_quiz)) {
      entry.quizScores.push(p.puntaje_quiz);
      entry.bestQuiz = entry.bestQuiz === null ? p.puntaje_quiz : Math.max(entry.bestQuiz, p.puntaje_quiz);
    }
    progByMatricula.set(matDoc, entry);
  }

  const rows = [];
  let sumProgreso = 0;
  let entregasPendientesCount = 0;
  let elegiblesSinCertificado = 0;
  let certificadosEmitidos = 0;
  let evaluadasRubrica4N = 0;
  let aprobadasTier6 = 0;

  for (const m of matriculas || []) {
    const pStats = progByMatricula.get(m.documentId) || { completadas: new Set(), bestQuiz: null, quizScores: [] };
    const completadasCount = pStats.completadas.size;
    const progresoPct = Number(m.progreso_pct ?? 0);
    sumProgreso += progresoPct;

    const entregas = Array.isArray(m.entregas) ? m.entregas : [];
    const entregasPendientes = entregas.filter((e) => e.estado_revision === 'pendiente');
    const entregasAprobadas = entregas.filter((e) => e.estado_revision === 'aprobada');
    const entregasAjustes = entregas.filter((e) => e.estado_revision === 'ajustes_solicitados');
    entregasPendientesCount += entregasPendientes.length;

    const ltemLayers = classifyLtemLayerProgress({
      progresoPct,
      asistenciaConfirmada: Boolean(m.asistencia_confirmada_at),
      quizScores: pStats.quizScores,
      entregas,
    });
    evaluadasRubrica4N += ltemLayers.capa4DesempenoObservable.entregasEvaluadasConRubrica;
    if (ltemLayers.capa4DesempenoObservable.entregasAprobadas > 0) aprobadasTier6 += 1;

    const asistenciaConfirmada = Boolean(m.asistencia_confirmada_at);
    const practicaAprobada = entregasAprobadas.length > 0;
    const hasCert = Boolean(m.certificado?.codigo_verificacion);
    if (hasCert) certificadosEmitidos += 1;

    const isRevokedOrUnpaid = m.estado === 'revocada' || m.estado === 'expirada' || m.estado === 'pendiente_pago';
    const eligibility = evaluateCertificateEligibility({
      reglas: reglasCertificado,
      progresoPct,
      asistenciaConfirmada,
      practicaAprobada,
      entregas,
      horasConciliacion,
      enforceD06,
    });

    const eligible = !isRevokedOrUnpaid && eligibility.eligible;
    if (eligible && !hasCert) {
      elegiblesSinCertificado += 1;
    }

    rows.push({
      matriculaDocumentId: m.documentId,
      codigo: m.codigo || '',
      qrToken: m.qr_token || '',
      estado: m.estado || 'activa',
      origenActivacion: m.origen_activacion || '',
      estudianteNombre: m.estudiante?.nombre || 'Estudiante',
      estudianteEmail: m.estudiante?.email || '',
      edicionDocumentId: m.edicion?.documentId || '',
      edicionCodigo: m.edicion?.codigo || '',
      progresoPct,
      completadasCount,
      totalLecciones,
      mejorQuizScore: pStats.bestQuiz,
      asistenciaConfirmada,
      asistenciaAt: m.asistencia_confirmada_at || null,
      entregas,
      entregasPendientesCount: entregasPendientes.length,
      entregasAprobadasCount: entregasAprobadas.length,
      entregasAjustesCount: entregasAjustes.length,
      ltemLayers,
      certificadoCodigo: m.certificado?.codigo_verificacion || null,
      eligible,
      missingReasons: isRevokedOrUnpaid ? [`Matrícula en estado ${m.estado}.`] : eligibility.missingReasons,
    });
  }

  return {
    rows,
    stats: {
      totalMatriculas: rows.length,
      progresoPromedio: rows.length > 0 ? Math.round(sumProgreso / rows.length) : 0,
      entregasPendientesCount,
      elegiblesSinCertificado,
      certificadosEmitidos,
      evaluadasRubrica4N,
      aprobadasTier6,
    },
  };
}
