import { extractVideoId, VALID_REFERENCIA_FUENTES } from './bloques-builder-core.mjs';
import { isSafeHttpOrRelativeUrl } from './lesson-structure-core.mjs';
import { hasRichContent, looksLikeHtml, sanitizeRichHtml } from './rich-text-core.mjs';

export const RESOURCE_SECTION_BLUEPRINTS = {
  descargable: [
    {
      key: 'introduccion',
      title: 'Introducción y contexto de uso',
      shortLabel: 'Introducción',
      description: 'Presenta para qué sirve este material, a quién ayuda y qué problema práctico resuelve.',
      required: true,
    },
    {
      key: 'guia_uso',
      title: 'Instrucciones y guía de uso',
      shortLabel: 'Guía de uso',
      description: 'Explica paso a paso cómo leer, llenar o implementar este recurso en terreno.',
      required: true,
    },
    {
      key: 'checklist',
      title: 'Checklist de aplicación',
      shortLabel: 'Checklist',
      description: 'Lista breve de comprobaciones para aplicar el documento sin olvidar pasos críticos.',
      required: false,
    },
    {
      key: 'multimedia',
      title: 'Video, audio o herramienta de apoyo',
      shortLabel: 'Multimedia',
      description: 'Complementa la guía con un video demostrativo, audio explicativo o enlace a calculadora.',
      required: false,
    },
    {
      key: 'reto_caso',
      title: 'Caso ejemplo o reto de aplicación',
      shortLabel: 'Caso / Reto',
      description: 'Muestra un ejemplo real o propón una práctica corta para aprovechar el material.',
      required: false,
    },
  ],
  evento: [
    {
      key: 'introduccion',
      title: 'Introducción y propósito del encuentro',
      shortLabel: 'Introducción',
      description: 'Explica qué trabajaremos en la jornada y qué se llevará cada participante.',
      required: true,
    },
    {
      key: 'agenda',
      title: 'Agenda y metodología de la sesión',
      shortLabel: 'Agenda',
      description: 'Detalla la dinámica de trabajo y los momentos clave de la sesión.',
      required: true,
    },
    {
      key: 'requisitos',
      title: 'Requisitos, materiales y preparación',
      shortLabel: 'Requisitos',
      description: 'Indica qué debe saber o llevar el participante antes de asistir.',
      required: true,
    },
    {
      key: 'apoyo',
      title: 'Materiales y lecturas de apoyo',
      shortLabel: 'Apoyo',
      description: 'Recursos previos o complementarios para enriquecer el taller.',
      required: false,
    },
    {
      key: 'reto_caso',
      title: 'Reto posterior al encuentro',
      shortLabel: 'Reto',
      description: 'Actividad sugerida para aplicar lo visto después de la sesión.',
      required: false,
    },
  ],
  microleccion: [
    {
      key: 'introduccion',
      title: 'Introducción y pregunta guía',
      shortLabel: 'Introducción',
      description: 'Enfoca la microlección en una pregunta práctica y un resultado concreto.',
      required: true,
    },
    {
      key: 'capsula',
      title: 'Cápsula breve de conocimiento',
      shortLabel: 'Cápsula',
      description: 'Lectura corta, video, audio o animación directa al punto.',
      required: true,
    },
    {
      key: 'verificacion',
      title: 'Comprobación rápida o reto corto',
      shortLabel: 'Verificación',
      description: 'Incluye una pregunta rápida con explicación o un reto corto para validar lo aprendido.',
      required: true,
    },
    {
      key: 'apoyo',
      title: 'Lecturas y enlaces complementarios',
      shortLabel: 'Apoyo',
      description: 'Enlaces adicionales para profundizar cuando haga falta.',
      required: false,
    },
  ],
  acompanamiento: [
    {
      key: 'introduccion',
      title: 'Introducción, alcance y objetivos',
      shortLabel: 'Introducción',
      description: 'Resume qué situación aborda este servicio y qué resultados busca lograr.',
      required: true,
    },
    {
      key: 'metodologia',
      title: 'Metodología y límites del servicio',
      shortLabel: 'Metodología',
      description: 'Explica cómo se desarrollan las sesiones y qué queda fuera del alcance.',
      required: true,
    },
    {
      key: 'preparacion',
      title: 'Preparación para la primera sesión',
      shortLabel: 'Preparación',
      description: 'Indica datos, mediciones, fotos o preguntas útiles que conviene tener listas.',
      required: false,
    },
    {
      key: 'apoyo',
      title: 'Guías y lecturas previas',
      shortLabel: 'Apoyo',
      description: 'Material de lectura recomendado antes de reunirse con el especialista.',
      required: false,
    },
    {
      key: 'reto_caso',
      title: 'Compromiso o reto entre sesiones',
      shortLabel: 'Compromiso',
      description: 'Acciones concretas que la persona ejecutará después de su sesión.',
      required: false,
    },
  ],
};

function optStr(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function normalizeRichText(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  return looksLikeHtml(s) ? sanitizeRichHtml(s) : s;
}

function cleanStringList(raw, limit = 20) {
  return (Array.isArray(raw) ? raw : [])
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, limit);
}

function normalizeVideoRef(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawInput = optStr(raw.video_id ?? raw.url ?? raw.url_original);
  if (!rawInput) return null;
  const extracted = extractVideoId(rawInput, raw.proveedor || 'youtube');
  if (!extracted.video_id) return null;
  return {
    titulo: optStr(raw.titulo) || '',
    proveedor: extracted.proveedor,
    video_id: extracted.video_id,
    transcripcion: optStr(raw.transcripcion) || '',
  };
}

function clampPx(val, fallback = 460) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(280, Math.min(900, Math.round(n)));
}

export function classifyResourceStructureFamily(tipoRecurso) {
  const clean = String(tipoRecurso || '').trim();
  if (clean === 'curso' || clean === 'programa_ruta') return 'curso';
  if (clean === 'taller' || clean === 'evento' || clean === 'actividad') return 'evento';
  if (clean === 'microleccion') return 'microleccion';
  if (clean === 'acompanamiento') return 'acompanamiento';
  return 'descargable';
}

export function createEmptyResourceStructure(tipoRecurso) {
  const familia = classifyResourceStructureFamily(tipoRecurso);
  return {
    version: 1,
    familia,
    secciones: {
      introduccion: {
        titulo: 'Introducción',
        contenido: '',
        publico_contexto: '',
        objetivos: [],
        video: null,
      },
      guia_uso: {
        titulo: 'Instrucciones y guía de uso',
        contenido: '',
        pasos: [],
      },
      checklist: {
        titulo: 'Checklist de aplicación',
        items: [],
      },
      agenda: {
        titulo: 'Agenda y metodología de la sesión',
        metodologia: '',
        bloques: [],
      },
      requisitos: {
        titulo: 'Requisitos y materiales previos',
        items: [],
        nota: '',
      },
      capsula: {
        items: [],
      },
      verificacion: {
        pregunta_activa: false,
        pregunta: '',
        opciones: ['Opción A', 'Opción B'],
        correcta: 0,
        explicacion: '',
        reto_titulo: 'Reto corto de aplicación',
        reto_descripcion: '',
        reto_pasos: [],
      },
      metodologia: {
        titulo: 'Metodología y límites del servicio',
        alcance: '',
        contenido: '',
        limites: [],
      },
      preparacion: {
        titulo: '¿Qué preparar antes de la sesión?',
        descripcion: '',
        items: [],
      },
      multimedia: {
        video: null,
        audio_titulo: '',
        audio_url: '',
        herramienta_titulo: '',
        herramienta_url: '',
      },
      apoyo: {
        enlaces: [],
        nota: '',
      },
      reto_caso: {
        titulo: 'Caso práctico / Reto de aplicación',
        descripcion: '',
        pasos: [],
        enlace: '',
      },
    },
  };
}

function normalizeEnlaces(rawLinks, prefix = 'Enlace de apoyo') {
  const links = [];
  for (let i = 0; i < (Array.isArray(rawLinks) ? rawLinks.length : 0); i += 1) {
    const l = rawLinks[i];
    if (!l || typeof l !== 'object') continue;
    const titulo = optStr(l.titulo);
    const url = optStr(l.url) || '';
    if (!titulo && !url) continue;
    if (!titulo || !isSafeHttpOrRelativeUrl(url, { allowHttp: true })) {
      return { ok: false, error: `${prefix} #${i + 1}: título y URL válidos son obligatorios.` };
    }
    links.push({
      titulo,
      fuente: VALID_REFERENCIA_FUENTES.includes(l.fuente) ? l.fuente : 'otro',
      url,
      resumen: optStr(l.resumen) || '',
    });
  }
  return { ok: true, links };
}

export function validateAndNormalizeResourceStructure(tipoRecurso, raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'La estructura de secciones del recurso debe ser un objeto válido.' };
  }

  const familia = classifyResourceStructureFamily(tipoRecurso);
  if (familia === 'curso') {
    return { ok: false, error: 'Los cursos se estructuran directamente por lecciones en su currículo.' };
  }

  const secRaw = raw.secciones && typeof raw.secciones === 'object' ? raw.secciones : raw;
  const out = createEmptyResourceStructure(tipoRecurso);

  // Introducción
  const introRaw = secRaw.introduccion && typeof secRaw.introduccion === 'object' ? secRaw.introduccion : {};
  out.secciones.introduccion = {
    titulo: optStr(introRaw.titulo) || 'Introducción',
    contenido: normalizeRichText(introRaw.contenido),
    publico_contexto: optStr(introRaw.publico_contexto) || '',
    objetivos: cleanStringList(introRaw.objetivos, 15),
    video: normalizeVideoRef(introRaw.video),
  };

  // Guía de uso
  const guiaRaw = secRaw.guia_uso && typeof secRaw.guia_uso === 'object' ? secRaw.guia_uso : {};
  out.secciones.guia_uso = {
    titulo: optStr(guiaRaw.titulo) || 'Instrucciones y guía de uso',
    contenido: normalizeRichText(guiaRaw.contenido),
    pasos: cleanStringList(guiaRaw.pasos, 20),
  };

  // Checklist
  const chkRaw = secRaw.checklist && typeof secRaw.checklist === 'object' ? secRaw.checklist : {};
  out.secciones.checklist = {
    titulo: optStr(chkRaw.titulo) || 'Checklist de aplicación',
    items: cleanStringList(chkRaw.items, 25),
  };

  // Agenda
  const agRaw = secRaw.agenda && typeof secRaw.agenda === 'object' ? secRaw.agenda : {};
  const bloques = [];
  for (let i = 0; i < (Array.isArray(agRaw.bloques) ? agRaw.bloques.length : 0); i += 1) {
    const b = agRaw.bloques[i];
    if (!b || typeof b !== 'object') continue;
    const titulo = optStr(b.titulo);
    if (!titulo) {
      return { ok: false, error: `Agenda bloque #${i + 1}: indica el título del momento o sesión.` };
    }
    bloques.push({
      titulo,
      duracion: optStr(b.duracion) || '',
      descripcion: optStr(b.descripcion) || '',
    });
  }
  out.secciones.agenda = {
    titulo: optStr(agRaw.titulo) || 'Agenda y metodología de la sesión',
    metodologia: normalizeRichText(agRaw.metodologia),
    bloques,
  };

  // Requisitos
  const reqRaw = secRaw.requisitos && typeof secRaw.requisitos === 'object' ? secRaw.requisitos : {};
  out.secciones.requisitos = {
    titulo: optStr(reqRaw.titulo) || 'Requisitos y materiales previos',
    items: cleanStringList(reqRaw.items, 25),
    nota: normalizeRichText(reqRaw.nota),
  };

  // Cápsula rápida (microlecciones)
  const capRaw = secRaw.capsula && typeof secRaw.capsula === 'object' ? secRaw.capsula : {};
  const capItems = [];
  for (let i = 0; i < (Array.isArray(capRaw.items) ? capRaw.items.length : 0); i += 1) {
    const it = capRaw.items[i];
    if (!it || typeof it !== 'object') continue;
    const tipo = String(it.tipo || '').trim();
    if (!['texto', 'video', 'audio', 'animacion'].includes(tipo)) {
      return { ok: false, error: `Cápsula pieza #${i + 1}: tipo "${tipo}" no soportado.` };
    }
    if (tipo === 'texto') {
      const contenido = normalizeRichText(it.contenido);
      if (!hasRichContent(contenido)) {
        return { ok: false, error: `Cápsula lectura #${i + 1}: el contenido no puede estar vacío.` };
      }
      capItems.push({ tipo: 'texto', titulo: optStr(it.titulo) || 'Lectura breve', contenido });
    } else if (tipo === 'video') {
      const v = normalizeVideoRef(it);
      if (!v) {
        return { ok: false, error: `Cápsula video #${i + 1}: indica URL o ID válido.` };
      }
      capItems.push({ tipo: 'video', titulo: optStr(it.titulo) || 'Video explicativo', ...v });
    } else if (tipo === 'audio') {
      const url = optStr(it.url) || '';
      if (!isSafeHttpOrRelativeUrl(url)) {
        return { ok: false, error: `Cápsula audio #${i + 1}: la URL debe iniciar con https:// o /.` };
      }
      capItems.push({
        tipo: 'audio',
        titulo: optStr(it.titulo) || 'Audio breve',
        url,
        transcripcion: optStr(it.transcripcion) || '',
      });
    } else if (tipo === 'animacion') {
      const url = optStr(it.url) || '';
      if (!isSafeHttpOrRelativeUrl(url)) {
        return { ok: false, error: `Cápsula animación #${i + 1}: la URL debe iniciar con https:// o /.` };
      }
      capItems.push({
        tipo: 'animacion',
        titulo: optStr(it.titulo) || 'Animación / Presentación',
        url,
        descripcion: optStr(it.descripcion) || '',
        alto_px: clampPx(it.alto_px, 440),
      });
    }
  }
  out.secciones.capsula = { items: capItems };

  // Verificación rápida (microlecciones)
  const verRaw = secRaw.verificacion && typeof secRaw.verificacion === 'object' ? secRaw.verificacion : {};
  const preguntaActiva = Boolean(verRaw.pregunta_activa);
  const pregunta = optStr(verRaw.pregunta) || '';
  const opciones = cleanStringList(verRaw.opciones, 6);
  let correcta = Number(verRaw.correcta ?? 0);
  if (preguntaActiva) {
    if (!pregunta) {
      return { ok: false, error: 'Verificación: escribe el enunciado de la pregunta rápida.' };
    }
    if (opciones.length < 2) {
      return { ok: false, error: 'Verificación: incluye al menos 2 opciones de respuesta.' };
    }
    if (!Number.isInteger(correcta) || correcta < 0 || correcta >= opciones.length) {
      return { ok: false, error: 'Verificación: selecciona cuál opción es la correcta.' };
    }
  } else {
    if (!Number.isInteger(correcta) || correcta < 0 || correcta >= Math.max(1, opciones.length)) {
      correcta = 0;
    }
  }
  out.secciones.verificacion = {
    pregunta_activa: preguntaActiva,
    pregunta,
    opciones: opciones.length >= 2 ? opciones : ['Opción A', 'Opción B'],
    correcta,
    explicacion: optStr(verRaw.explicacion) || '',
    reto_titulo: optStr(verRaw.reto_titulo) || 'Reto corto de aplicación',
    reto_descripcion: normalizeRichText(verRaw.reto_descripcion),
    reto_pasos: cleanStringList(verRaw.reto_pasos, 15),
  };

  // Metodología (acompañamiento)
  const metRaw = secRaw.metodologia && typeof secRaw.metodologia === 'object' ? secRaw.metodologia : {};
  out.secciones.metodologia = {
    titulo: optStr(metRaw.titulo) || 'Metodología y límites del servicio',
    alcance: optStr(metRaw.alcance) || '',
    contenido: normalizeRichText(metRaw.contenido),
    limites: cleanStringList(metRaw.limites, 20),
  };

  // Preparación (acompañamiento)
  const prepRaw = secRaw.preparacion && typeof secRaw.preparacion === 'object' ? secRaw.preparacion : {};
  out.secciones.preparacion = {
    titulo: optStr(prepRaw.titulo) || '¿Qué preparar antes de la sesión?',
    descripcion: normalizeRichText(prepRaw.descripcion),
    items: cleanStringList(prepRaw.items, 20),
  };

  // Multimedia (descargable)
  const mulRaw = secRaw.multimedia && typeof secRaw.multimedia === 'object' ? secRaw.multimedia : {};
  const audioUrl = optStr(mulRaw.audio_url) || '';
  if (audioUrl && !isSafeHttpOrRelativeUrl(audioUrl)) {
    return { ok: false, error: 'Multimedia: la URL del audio debe iniciar con https:// o /.' };
  }
  const herUrl = optStr(mulRaw.herramienta_url) || '';
  if (herUrl && !isSafeHttpOrRelativeUrl(herUrl)) {
    return { ok: false, error: 'Multimedia: la URL de la herramienta debe iniciar con https:// o /.' };
  }
  out.secciones.multimedia = {
    video: normalizeVideoRef(mulRaw.video),
    audio_titulo: optStr(mulRaw.audio_titulo) || '',
    audio_url: audioUrl,
    herramienta_titulo: optStr(mulRaw.herramienta_titulo) || '',
    herramienta_url: herUrl,
  };

  // Apoyo
  const apoRaw = secRaw.apoyo && typeof secRaw.apoyo === 'object' ? secRaw.apoyo : {};
  const linksRes = normalizeEnlaces(apoRaw.enlaces, 'Enlace de apoyo');
  if (!linksRes.ok) return linksRes;
  out.secciones.apoyo = {
    enlaces: linksRes.links,
    nota: normalizeRichText(apoRaw.nota),
  };

  // Reto / caso
  const rcRaw = secRaw.reto_caso && typeof secRaw.reto_caso === 'object' ? secRaw.reto_caso : {};
  const rcEnlace = optStr(rcRaw.enlace) || '';
  if (rcEnlace && !isSafeHttpOrRelativeUrl(rcEnlace)) {
    return { ok: false, error: 'Caso / Reto: el enlace debe iniciar con https:// o /.' };
  }
  out.secciones.reto_caso = {
    titulo: optStr(rcRaw.titulo) || 'Caso práctico / Reto de aplicación',
    descripcion: normalizeRichText(rcRaw.descripcion),
    pasos: cleanStringList(rcRaw.pasos, 20),
    enlace: rcEnlace,
  };

  return { ok: true, estructura: out };
}

/**
 * Resuelve la estructura de secciones del recurso: usa `estructura_contenido` guardada
 * o la deriva desde los campos existentes del recurso sin perder datos previos.
 */
export function resolveResourceStructure(recurso, extraContext = {}) {
  const tipoRecurso = recurso?.tipo_recurso || recurso?.tipoRecurso || 'guia';
  const familia = classifyResourceStructureFamily(tipoRecurso);
  if (familia === 'curso') {
    return { version: 1, familia: 'curso', isExplicit: false, secciones: {} };
  }

  const rawExplicit =
    recurso?.procedencia_json?.estructura_contenido ||
    recurso?.estructuraContenido ||
    null;

  if (rawExplicit && typeof rawExplicit === 'object' && rawExplicit.secciones && typeof rawExplicit.secciones === 'object') {
    const validated = validateAndNormalizeResourceStructure(tipoRecurso, rawExplicit);
    if (validated.ok) {
      return { ...validated.estructura, isExplicit: true };
    }
  }

  const derived = createEmptyResourceStructure(tipoRecurso);
  const procRaw = recurso?.procedencia_json && typeof recurso.procedencia_json === 'object'
    ? recurso.procedencia_json
    : {};
  const procPub = recurso?.procedencia && typeof recurso.procedencia === 'object'
    ? recurso.procedencia
    : {};
  const acomp = recurso?.acompanamiento_json && typeof recurso.acompanamiento_json === 'object'
    ? recurso.acompanamiento_json
    : recurso?.acompanamiento && typeof recurso.acompanamiento === 'object'
      ? recurso.acompanamiento
      : null;

  const descripcion = normalizeRichText(recurso?.descripcion || recurso?.resumen || '');
  const objetivosRaw = cleanStringList(procRaw.resultados_esperados || procPub.resultadosEsperados, 15);
  const reqsRaw = cleanStringList(procRaw.requisitos_limitaciones || procPub.requisitosLimitaciones, 20);
  const publico = optStr(procRaw.publico_objetivo || procPub.publicoObjetivo) || '';

  derived.secciones.introduccion.contenido = descripcion;
  derived.secciones.introduccion.publico_contexto = publico;
  derived.secciones.introduccion.objetivos =
    objetivosRaw.length > 0 ? objetivosRaw : cleanStringList(acomp?.objetivos, 15);

  if (familia === 'descargable') {
    if (hasRichContent(descripcion)) {
      derived.secciones.guia_uso.contenido = descripcion;
    }
    if (reqsRaw.length > 0) {
      derived.secciones.checklist.items = reqsRaw;
    }
  } else if (familia === 'evento') {
    const ediciones = Array.isArray(extraContext.ediciones)
      ? extraContext.ediciones
      : Array.isArray(recurso?.edicionesAbiertas)
        ? recurso.edicionesAbiertas
        : [];
    const bloques = [];
    for (const ed of ediciones) {
      const ses = Array.isArray(ed?.agenda_sesiones_json || ed?.agendaSesiones)
        ? (ed.agenda_sesiones_json || ed.agendaSesiones)
        : [];
      for (const s of ses) {
        if (!s?.titulo) continue;
        bloques.push({
          titulo: String(s.titulo),
          duracion: [s.hora_inicio, s.hora_fin].filter(Boolean).join('–'),
          descripcion: optStr(s.facilitador) || '',
        });
      }
    }
    derived.secciones.agenda.bloques = bloques;
    if (bloques.length === 0 && hasRichContent(descripcion)) {
      derived.secciones.agenda.metodologia = descripcion;
    }
    derived.secciones.requisitos.items = reqsRaw;
  } else if (familia === 'microleccion') {
    if (hasRichContent(descripcion)) {
      derived.secciones.capsula.items = [
        { tipo: 'texto', titulo: 'Desarrollo principal', contenido: descripcion },
      ];
    }
    if (reqsRaw.length > 0) {
      derived.secciones.verificacion.reto_pasos = reqsRaw;
    }
  } else if (familia === 'acompanamiento' && acomp) {
    derived.secciones.metodologia.alcance = optStr(acomp.alcance) || '';
    derived.secciones.metodologia.contenido = normalizeRichText(acomp.metodologia || '');
    derived.secciones.metodologia.limites = cleanStringList(acomp.limites, 20);
    if (reqsRaw.length > 0) {
      derived.secciones.preparacion.items = reqsRaw;
    }
  }

  return { ...derived, isExplicit: false };
}

function isSectionComplete(familia, key, sec) {
  if (!sec || typeof sec !== 'object') return { complete: false, count: 0 };

  if (key === 'introduccion') {
    const ok =
      hasRichContent(sec.contenido) ||
      Boolean(sec.publico_contexto) ||
      (sec.objetivos || []).length > 0 ||
      Boolean(sec.video?.video_id);
    return { complete: ok, count: ok ? 1 : 0 };
  }
  if (key === 'guia_uso') {
    const ok = hasRichContent(sec.contenido) || (sec.pasos || []).length > 0;
    return { complete: ok, count: (sec.pasos || []).length || (ok ? 1 : 0) };
  }
  if (key === 'checklist') {
    const count = (sec.items || []).length;
    return { complete: count > 0, count };
  }
  if (key === 'agenda') {
    const blocksCount = (sec.bloques || []).length;
    const ok = hasRichContent(sec.metodologia) || blocksCount > 0;
    return { complete: ok, count: blocksCount || (ok ? 1 : 0) };
  }
  if (key === 'requisitos') {
    const itemsCount = (sec.items || []).length;
    const ok = itemsCount > 0 || hasRichContent(sec.nota);
    return { complete: ok, count: itemsCount || (ok ? 1 : 0) };
  }
  if (key === 'capsula') {
    const items = Array.isArray(sec.items) ? sec.items : [];
    const valid = items.filter((it) => {
      if (!it) return false;
      if (it.tipo === 'texto') return hasRichContent(it.contenido);
      if (it.tipo === 'video') return Boolean(it.video_id);
      if (it.tipo === 'audio' || it.tipo === 'animacion') return isSafeHttpOrRelativeUrl(it.url);
      return false;
    });
    return { complete: valid.length > 0, count: valid.length };
  }
  if (key === 'verificacion') {
    const qOk = Boolean(sec.pregunta_activa && sec.pregunta && (sec.opciones || []).length >= 2);
    const rOk = hasRichContent(sec.reto_descripcion) || (sec.reto_pasos || []).length > 0;
    return { complete: qOk || rOk, count: (qOk ? 1 : 0) + (rOk ? 1 : 0) };
  }
  if (key === 'metodologia') {
    const ok = hasRichContent(sec.contenido) || Boolean(sec.alcance) || (sec.limites || []).length > 0;
    return { complete: ok, count: ok ? 1 : 0 };
  }
  if (key === 'preparacion') {
    const ok = hasRichContent(sec.descripcion) || (sec.items || []).length > 0;
    return { complete: ok, count: (sec.items || []).length || (ok ? 1 : 0) };
  }
  if (key === 'multimedia') {
    const count =
      (sec.video?.video_id ? 1 : 0) +
      (isSafeHttpOrRelativeUrl(sec.audio_url) ? 1 : 0) +
      (isSafeHttpOrRelativeUrl(sec.herramienta_url) ? 1 : 0);
    return { complete: count > 0, count };
  }
  if (key === 'apoyo') {
    const linksCount = (sec.enlaces || []).length;
    const ok = linksCount > 0 || hasRichContent(sec.nota);
    return { complete: ok, count: linksCount || (ok ? 1 : 0) };
  }
  if (key === 'reto_caso') {
    const ok = hasRichContent(sec.descripcion) || (sec.pasos || []).length > 0;
    return { complete: ok, count: (sec.pasos || []).length || (ok ? 1 : 0) };
  }
  return { complete: false, count: 0 };
}

/**
 * Evalúa las secciones mínimas obligatorias para recursos no-curso antes de publicar.
 */
export function evaluateResourceStructureMinimums(recurso, extraContext = {}) {
  const tipoRecurso = recurso?.tipo_recurso || recurso?.tipoRecurso || 'guia';
  const familia = classifyResourceStructureFamily(tipoRecurso);

  if (familia === 'curso') {
    return {
      applicable: false,
      familia: 'curso',
      ok: true,
      completedRequired: 0,
      totalRequired: 0,
      missing: [],
      activeSections: [],
      sectionsStatus: {},
      summary: '',
    };
  }

  const blueprint = RESOURCE_SECTION_BLUEPRINTS[familia] || RESOURCE_SECTION_BLUEPRINTS.descargable;
  const resolved = resolveResourceStructure(recurso, extraContext);
  const secciones = resolved.secciones || {};

  const sectionsStatus = {};
  const missing = [];
  const activeSections = [];
  let totalRequired = 0;

  for (const def of blueprint) {
    const res = isSectionComplete(familia, def.key, secciones[def.key]);
    sectionsStatus[def.key] = {
      complete: res.complete,
      required: def.required,
      count: res.count,
    };
    if (res.complete) {
      activeSections.push(def.key);
    }
    if (def.required) {
      totalRequired += 1;
      if (!res.complete) {
        missing.push({
          key: def.key,
          label: def.shortLabel,
          detail: def.description,
        });
      }
    }
  }

  const completedRequired = totalRequired - missing.length;
  const ok = missing.length === 0;
  const summary = ok
    ? `Todas las ${totalRequired} secciones mínimas están listas.`
    : `Falta completar: ${missing.map((m) => m.label).join(', ')}.`;

  return {
    applicable: true,
    familia,
    ok,
    completedRequired,
    totalRequired,
    missing,
    activeSections,
    sectionsStatus,
    summary,
  };
}
