import { extractVideoId, VALID_RECURSO_TIPOS, VALID_REFERENCIA_FUENTES } from './bloques-builder-core.mjs';
import { getNativeToolDefinition, NATIVE_TOOLS_CATALOG, VALID_NATIVE_TOOL_IDS } from './native-calculators-core.mjs';
import { resolvePrivateFilePath } from './private-storage.mjs';
import { hasRichContent, looksLikeHtml, sanitizeRichHtml } from './rich-text-core.mjs';

export const LESSON_STATIONS = [
  {
    key: 'introduccion',
    title: 'Introducción y propósito',
    shortLabel: 'Introducción',
    description: 'Presenta de qué trata la lección, qué logrará el participante y cómo se conecta con la práctica.',
    required: true,
    requiredGroup: null,
  },
  {
    key: 'capsula',
    title: 'Cápsula de conocimiento',
    shortLabel: 'Cápsula',
    description: 'Contenido conceptual en uno o más formatos: lectura, video, audio o animación interactiva.',
    required: true,
    requiredGroup: null,
  },
  {
    key: 'descargables',
    title: 'Documentación descargable',
    shortLabel: 'Descargables',
    description: 'Guías PDF, plantillas, planos o lecturas de apoyo para consultar sin conexión.',
    required: false,
    requiredGroup: null,
  },
  {
    key: 'herramienta',
    title: 'Herramienta o simulador',
    shortLabel: 'Herramienta',
    description: 'Calculadora, simulador interactivo o módulo práctico conectado al ecosistema.',
    required: false,
    requiredGroup: null,
  },
  {
    key: 'evaluacion',
    title: 'Evaluación (conceptos o casos)',
    shortLabel: 'Evaluación',
    description: 'Preguntas de comprensión causal o análisis de casos situados con retroalimentación.',
    required: false,
    requiredGroup: 'verificacion',
  },
  {
    key: 'entregable',
    title: 'Tarea o entregable',
    shortLabel: 'Entregable',
    description: 'Evidencia de acción o asimilación que el participante sube en texto, archivo o enlace.',
    required: false,
    requiredGroup: 'verificacion',
  },
  {
    key: 'reto',
    title: 'Reto de aplicación',
    shortLabel: 'Reto',
    description: 'Desafío práctico concreto y pasos verificables para llevar lo aprendido a la realidad.',
    required: true,
    requiredGroup: null,
  },
];

export const VALID_CAPSULA_ITEM_TYPES = ['texto', 'video', 'audio', 'animacion'];
export const VALID_EVALUACION_MODALIDADES = ['conceptos', 'casos', 'mixta'];
export const VALID_ENTREGABLE_FORMATOS = ['texto', 'archivo', 'enlace'];
export const VALID_HERRAMIENTA_MODOS = ['nativa', 'iframe', 'enlace_app'];
export { NATIVE_TOOLS_CATALOG, VALID_NATIVE_TOOL_IDS };

/**
 * Iconos emoji por estación de la lección.
 * Proporcionan identificación visual inmediata del tipo de contenido en cada estación.
 */
export const STATION_ICONS = {
  introduccion: '🎯',
  capsula: '💊',
  descargables: '📥',
  herramienta: '🔧',
  evaluacion: '📝',
  entregable: '📤',
  reto: '🏆',
};

/**
 * Iconos emoji por tipo de bloque Strapi (Dynamic Zone component).
 */
export const BLOCK_TYPE_ICONS = {
  'leccion.texto-enriquecido': '📄',
  'leccion.video-externo': '🎬',
  'leccion.recurso-descargable': '📎',
  'leccion.checklist': '✅',
  'leccion.quiz': '❓',
  'leccion.campo-10-pasos': '🌱',
  'leccion.referencia-externa': '🔗',
};

/**
 * Iconos emoji por tipo de pieza dentro de la cápsula.
 */
export const CAPSULA_ITEM_ICONS = {
  texto: '📄',
  video: '🎬',
  audio: '🎧',
  animacion: '🎞️',
};

/**
 * Resuelve el icono y tipo de contenido predominante de una lección.
 * Útil para mostrar un icono representativo en vistas de lista (currículo, sidebar).
 * @param {object} leccionOrStructure - Lección con estructura o bloques, o estructura directa.
 * @returns {{ icon: string, type: string, label: string }}
 */
export function resolveLessonIcon(leccionOrStructure) {
  const est =
    leccionOrStructure?.estaciones
      ? leccionOrStructure.estaciones
      : resolveLessonStructure(leccionOrStructure)?.estaciones || {};

  // Cápsula: video o lectura
  const capItems = Array.isArray(est.capsula?.items) ? est.capsula.items : [];
  if (capItems.length > 0) {
    const firstVideo = capItems.find((it) => it?.tipo === 'video');
    if (firstVideo) return { icon: '🎬', type: 'video', label: 'Video' };
    const firstText = capItems.find((it) => it?.tipo === 'texto');
    if (firstText) return { icon: '📖', type: 'lecture', label: 'Lectura' };
    const firstAudio = capItems.find((it) => it?.tipo === 'audio');
    if (firstAudio) return { icon: '🎧', type: 'audio', label: 'Audio' };
    const firstAnim = capItems.find((it) => it?.tipo === 'animacion');
    if (firstAnim) return { icon: '🎞️', type: 'animation', label: 'Animación' };
  }

  // Descargables
  const descItems = Array.isArray(est.descargables?.items) ? est.descargables.items : [];
  const descEnlaces = Array.isArray(est.descargables?.enlaces) ? est.descargables.enlaces : [];
  if (descItems.length > 0) return { icon: '📥', type: 'download', label: 'Descargables' };
  if (descEnlaces.length > 0) return { icon: '🔗', type: 'link', label: 'Enlaces' };

  // Herramienta
  if (est.herramienta?.activo) return { icon: '🔧', type: 'tool', label: 'Herramienta' };

  // Evaluación
  if (est.evaluacion?.activo && Array.isArray(est.evaluacion.preguntas) && est.evaluacion.preguntas.length > 0) {
    return { icon: '📝', type: 'quiz', label: 'Evaluación' };
  }

  // Entregable
  if (est.entregable?.activo) return { icon: '📤', type: 'deliverable', label: 'Entregable' };

  // Reto
  const retoOk =
    (est.reto?.desafio && est.reto.desafio.trim()) ||
    (Array.isArray(est.reto?.pasos) && est.reto.pasos.length > 0);
  if (retoOk) return { icon: '🏆', type: 'challenge', label: 'Reto' };

  // Introducción (si tiene contenido)
  const introOk =
    (est.introduccion?.contenido && est.introduccion.contenido.trim()) ||
    (Array.isArray(est.introduccion?.objetivos) && est.introduccion.objetivos.length > 0) ||
    est.introduccion?.video?.video_id;
  if (introOk) return { icon: '🎯', type: 'intro', label: 'Introducción' };

  return { icon: '📄', type: 'lesson', label: 'Lección' };
}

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

export function isSafeHttpOrRelativeUrl(rawUrl, options = {}) {
  const s = String(rawUrl || '').trim();
  if (!s) return false;
  if (/^\/(?!\/)/.test(s)) return true;
  if (/^https:\/\//i.test(s)) return true;
  if (options.allowHttp && /^http:\/\//i.test(s)) return true;
  return false;
}

function normalizeVideoRef(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawInput = optStr(raw.video_id ?? raw.url ?? raw.url_original);
  if (!rawInput) return null;
  const extracted = extractVideoId(rawInput, raw.proveedor || 'youtube');
  if (!extracted.video_id) return null;
  const durRaw = raw.duracion_seg;
  let duracion_seg = null;
  if (durRaw !== undefined && durRaw !== null && String(durRaw).trim() !== '') {
    const parsed = Number(durRaw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      duracion_seg = Math.round(parsed);
    }
  }
  return {
    titulo: optStr(raw.titulo) || '',
    proveedor: extracted.proveedor,
    video_id: extracted.video_id,
    duracion_seg,
    transcripcion: optStr(raw.transcripcion) || '',
  };
}

function clampPx(val, fallback = 480) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(280, Math.min(900, Math.round(n)));
}

export function createEmptyLessonStructure() {
  return {
    version: 1,
    estaciones: {
      introduccion: {
        titulo: 'Introducción y propósito',
        contenido: '',
        objetivos: [],
        video: null,
      },
      capsula: {
        items: [],
      },
      descargables: {
        items: [],
        enlaces: [],
      },
      herramienta: {
        activo: false,
        titulo: '',
        descripcion: '',
        modo: 'enlace_app',
        herramienta_nativa: '',
        url: '',
        alto_px: 520,
        instrucciones: '',
      },
      evaluacion: {
        activo: false,
        titulo: 'Evaluación de comprensión',
        modalidad: 'conceptos',
        caso_contexto: '',
        puntaje_minimo: 70,
        preguntas: [],
      },
      entregable: {
        activo: false,
        titulo: 'Entrega práctica de la lección',
        consigna: '',
        formatos_esperados: ['texto', 'archivo'],
        criterios: '',
        requiere_revision_docente: true,
      },
      reto: {
        titulo: 'Reto de aplicación',
        desafio: '',
        pasos: [],
        enlace_practica: '',
        advertencia_seguridad: '',
      },
    },
  };
}

function isIntroTitle(title) {
  const t = String(title || '').toLowerCase();
  return /intro|presenta|bienven|prop[oó]sit|objetiv|inicio/.test(t);
}

/**
 * Convierte bloques legacy en una estructura por estaciones sin alterar los datos existentes.
 */
export function deriveLessonStructureFromBlocks(rawBloques) {
  const base = createEmptyLessonStructure();
  const bloques = Array.isArray(rawBloques) ? rawBloques : [];

  const textBlocks = [];
  const videoBlocks = [];
  let hasCampo10 = false;

  for (let idx = 0; idx < bloques.length; idx += 1) {
    const b = bloques[idx];
    if (!b || typeof b !== 'object') continue;
    const comp = String(b.__component || '').trim();

    if (comp === 'leccion.campo-10-pasos') {
      hasCampo10 = true;
      const introParts = [optStr(b.block1_field_question), optStr(b.block2_learning_benefit)].filter(Boolean);
      if (introParts.length > 0 && !base.estaciones.introduccion.contenido) {
        base.estaciones.introduccion.contenido = introParts.join('\n\n');
      }
      if (optStr(b.block2_learning_benefit) && base.estaciones.introduccion.objetivos.length === 0) {
        base.estaciones.introduccion.objetivos = [String(b.block2_learning_benefit).trim()];
      }
      if (optStr(b.block3_plain_explanation)) {
        base.estaciones.capsula.items.push({
          tipo: 'texto',
          titulo: 'Explicación práctica',
          contenido: String(b.block3_plain_explanation).trim(),
        });
      }
      if (optStr(b.block4_species_stage_example)) {
        base.estaciones.capsula.items.push({
          tipo: 'texto',
          titulo: 'Ejemplo aplicado',
          contenido: String(b.block4_species_stage_example).trim(),
        });
      }
      if (optStr(b.block6_practice_task) && !base.estaciones.reto.desafio) {
        base.estaciones.reto.desafio = String(b.block6_practice_task).trim();
      }
      if (Array.isArray(b.block5_checklist_json) && b.block5_checklist_json.length > 0) {
        const items = b.block5_checklist_json
          .map((x) => (typeof x === 'string' ? x.trim() : String(x?.label || '').trim()))
          .filter(Boolean);
        base.estaciones.reto.pasos.push(...items);
      }
      if (optStr(b.block7_practice_module_href) && !base.estaciones.reto.enlace_practica) {
        const href = String(b.block7_practice_module_href).trim();
        if (isSafeHttpOrRelativeUrl(href)) {
          base.estaciones.reto.enlace_practica = href;
        }
      }
      if (optStr(b.advertencia_seguridad) && !base.estaciones.reto.advertencia_seguridad) {
        base.estaciones.reto.advertencia_seguridad = String(b.advertencia_seguridad).trim();
      }
      continue;
    }

    if (comp === 'leccion.texto-enriquecido') {
      textBlocks.push(b);
      continue;
    }

    if (comp === 'leccion.video-externo') {
      videoBlocks.push(b);
      continue;
    }

    if (comp === 'leccion.recurso-descargable') {
      const archivoId =
        typeof b.archivo === 'number'
          ? b.archivo
          : b.archivo && typeof b.archivo === 'object' && b.archivo.id
            ? Number(b.archivo.id)
            : null;
      base.estaciones.descargables.items.push({
        titulo: optStr(b.titulo) || 'Recurso descargable',
        descripcion: optStr(b.descripcion) || '',
        tipo_archivo: VALID_RECURSO_TIPOS.includes(b.tipo_archivo) ? b.tipo_archivo : 'pdf',
        ruta_privada: optStr(b.ruta_privada) || '',
        nombre_archivo: optStr(b.archivo?.name) || '',
        archivo_id: archivoId && Number.isFinite(archivoId) ? archivoId : null,
        activo_key: optStr(b.activo_key) || '',
        requiere_matricula: b.requiere_matricula !== false,
        bloqueIndex: idx,
      });
      continue;
    }

    if (comp === 'leccion.referencia-externa') {
      const url = optStr(b.url) || '';
      if (url && isSafeHttpOrRelativeUrl(url, { allowHttp: true })) {
        base.estaciones.descargables.enlaces.push({
          titulo: optStr(b.titulo) || 'Lectura complementaria',
          fuente: VALID_REFERENCIA_FUENTES.includes(b.fuente) ? b.fuente : 'otro',
          url,
          resumen: optStr(b.resumen) || '',
        });
      }
      continue;
    }

    if (comp === 'leccion.checklist') {
      if (!base.estaciones.reto.titulo || base.estaciones.reto.titulo === 'Reto de aplicación') {
        base.estaciones.reto.titulo = optStr(b.titulo) || 'Reto de aplicación';
      }
      const items = (Array.isArray(b.items_json) ? b.items_json : [])
        .map((x) => (typeof x === 'string' ? x.trim() : String(x?.label || '').trim()))
        .filter(Boolean);
      base.estaciones.reto.pasos.push(...items);
      continue;
    }

    if (comp === 'leccion.quiz') {
      const preguntas = (Array.isArray(b.preguntas_json) ? b.preguntas_json : [])
        .map((q) => {
          const pregunta = optStr(q?.pregunta || q?.enunciado || q?.question);
          const opciones = (Array.isArray(q?.opciones) ? q.opciones : Array.isArray(q?.options) ? q.options : [])
            .map((op) => (typeof op === 'string' ? op.trim() : String(op?.label || '').trim()))
            .filter(Boolean);
          if (!pregunta || opciones.length < 2) return null;
          const rawCorrecta = Number(q?.correcta ?? q?.respuesta_correcta ?? q?.answerIndex ?? 0);
          const correcta =
            Number.isInteger(rawCorrecta) && rawCorrecta >= 0 && rawCorrecta < opciones.length ? rawCorrecta : 0;
          return {
            pregunta,
            opciones,
            correcta,
            explicacion: optStr(q?.explicacion) || '',
          };
        })
        .filter(Boolean);

      if (preguntas.length > 0) {
        base.estaciones.evaluacion = {
          activo: true,
          titulo: optStr(b.titulo) || 'Evaluación de comprensión',
          modalidad: 'conceptos',
          caso_contexto: '',
          puntaje_minimo: Number.isFinite(Number(b.puntaje_minimo))
            ? Math.max(0, Math.min(100, Math.round(Number(b.puntaje_minimo))))
            : 70,
          preguntas,
        };
      }
    }
  }

  // Distribuir textos y videos legacy entre introducción y cápsula sin perder contenido
  const remainingTexts = [...textBlocks];
  if (!hasCampo10 && remainingTexts.length > 0) {
    const explicitIntroIdx = remainingTexts.findIndex((tb) => isIntroTitle(tb.titulo));
    if (explicitIntroIdx >= 0) {
      const introBlock = remainingTexts.splice(explicitIntroIdx, 1)[0];
      base.estaciones.introduccion.titulo = optStr(introBlock.titulo) || 'Introducción y propósito';
      base.estaciones.introduccion.contenido = normalizeRichText(introBlock.contenido);
    } else if (remainingTexts.length >= 2 || videoBlocks.length > 0) {
      const firstBlock = remainingTexts.shift();
      base.estaciones.introduccion.titulo = optStr(firstBlock.titulo) || 'Introducción y propósito';
      base.estaciones.introduccion.contenido = normalizeRichText(firstBlock.contenido);
    }
  }

  for (const vb of videoBlocks) {
    const normalizedVideo = normalizeVideoRef(vb);
    if (normalizedVideo) {
      base.estaciones.capsula.items.push({
        tipo: 'video',
        titulo: normalizedVideo.titulo || 'Video de la cápsula',
        proveedor: normalizedVideo.proveedor,
        video_id: normalizedVideo.video_id,
        duracion_seg: normalizedVideo.duracion_seg,
        transcripcion: normalizedVideo.transcripcion,
      });
    }
  }

  for (const tb of remainingTexts) {
    const contenido = normalizeRichText(tb.contenido);
    if (hasRichContent(contenido)) {
      base.estaciones.capsula.items.push({
        tipo: 'texto',
        titulo: optStr(tb.titulo) || 'Lectura principal',
        contenido,
      });
    }
  }

  return base;
}

/**
 * Normaliza y valida una estructura completa (permite borradores incompletos, pero rechaza URLs inseguras o datos corruptos).
 */
export function validateAndNormalizeLessonStructure(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'La estructura de la lección debe ser un objeto válido.' };
  }

  const estRaw = raw.estaciones && typeof raw.estaciones === 'object' ? raw.estaciones : raw;
  const out = createEmptyLessonStructure();

  // 1. Introducción
  const introRaw = estRaw.introduccion && typeof estRaw.introduccion === 'object' ? estRaw.introduccion : {};
  out.estaciones.introduccion = {
    titulo: optStr(introRaw.titulo) || 'Introducción y propósito',
    contenido: normalizeRichText(introRaw.contenido),
    objetivos: (Array.isArray(introRaw.objetivos) ? introRaw.objetivos : [])
      .map((x) => String(x || '').trim())
      .filter(Boolean)
      .slice(0, 12),
    video: normalizeVideoRef(introRaw.video),
  };

  // 2. Cápsula
  const capRaw = estRaw.capsula && typeof estRaw.capsula === 'object' ? estRaw.capsula : {};
  const rawCapItems = Array.isArray(capRaw.items) ? capRaw.items : [];
  const capItems = [];
  for (let i = 0; i < rawCapItems.length; i += 1) {
    const it = rawCapItems[i];
    if (!it || typeof it !== 'object') continue;
    const tipo = String(it.tipo || '').trim();
    if (!VALID_CAPSULA_ITEM_TYPES.includes(tipo)) {
      return { ok: false, error: `Cápsula pieza #${i + 1}: tipo "${tipo}" no soportado.` };
    }

    if (tipo === 'texto') {
      const contenido = normalizeRichText(it.contenido);
      if (!hasRichContent(contenido)) {
        return { ok: false, error: `Cápsula pieza #${i + 1} (Lectura): el contenido no puede quedar vacío.` };
      }
      capItems.push({
        tipo: 'texto',
        titulo: optStr(it.titulo) || 'Lectura conceptual',
        contenido,
      });
    } else if (tipo === 'video') {
      const v = normalizeVideoRef(it);
      if (!v) {
        return { ok: false, error: `Cápsula pieza #${i + 1} (Video): indica un ID o URL válida.` };
      }
      capItems.push({
        tipo: 'video',
        titulo: optStr(it.titulo) || 'Video explicativo',
        proveedor: v.proveedor,
        video_id: v.video_id,
        duracion_seg: v.duracion_seg,
        transcripcion: v.transcripcion,
      });
    } else if (tipo === 'audio') {
      const origen = it.origen === 'url' ? 'url' : 'privado';
      const ruta_privada = optStr(it.ruta_privada) || '';
      const url = optStr(it.url) || '';
      if (origen === 'privado') {
        if (!ruta_privada) {
          return { ok: false, error: `Cápsula pieza #${i + 1} (Audio): sube un archivo de audio o cambia a URL externa.` };
        }
        const checkPath = resolvePrivateFilePath('/app/private-files', ruta_privada);
        if (!checkPath.ok) {
          return { ok: false, error: `Cápsula pieza #${i + 1} (Audio): ruta de archivo inválida.` };
        }
      } else if (!isSafeHttpOrRelativeUrl(url)) {
        return { ok: false, error: `Cápsula pieza #${i + 1} (Audio): la URL debe iniciar con https:// o /.` };
      }
      const durNum = Number(it.duracion_seg);
      capItems.push({
        tipo: 'audio',
        titulo: optStr(it.titulo) || 'Audio / Podcast',
        origen,
        ruta_privada: origen === 'privado' ? ruta_privada : '',
        nombre_archivo: optStr(it.nombre_archivo) || '',
        url: origen === 'url' ? url : '',
        duracion_seg: Number.isFinite(durNum) && durNum > 0 ? Math.round(durNum) : null,
        transcripcion: optStr(it.transcripcion) || '',
      });
    } else if (tipo === 'animacion') {
      const url = optStr(it.url) || '';
      if (!isSafeHttpOrRelativeUrl(url)) {
        return {
          ok: false,
          error: `Cápsula pieza #${i + 1} (Animación): ingresa una URL segura (https:// o ruta interna /).`,
        };
      }
      capItems.push({
        tipo: 'animacion',
        titulo: optStr(it.titulo) || 'Animación / Presentación interactiva',
        url,
        descripcion: optStr(it.descripcion) || '',
        alto_px: clampPx(it.alto_px, 460),
      });
    }
  }
  out.estaciones.capsula = { items: capItems };

  // 3. Descargables
  const descRaw = estRaw.descargables && typeof estRaw.descargables === 'object' ? estRaw.descargables : {};
  const descItems = [];
  for (let i = 0; i < (Array.isArray(descRaw.items) ? descRaw.items.length : 0); i += 1) {
    const d = descRaw.items[i];
    if (!d || typeof d !== 'object') continue;
    const titulo = optStr(d.titulo);
    if (!titulo) {
      return { ok: false, error: `Descargable #${i + 1}: el título es obligatorio.` };
    }
    const ruta_privada = optStr(d.ruta_privada) || '';
    if (ruta_privada) {
      const checkPath = resolvePrivateFilePath('/app/private-files', ruta_privada);
      if (!checkPath.ok) {
        return { ok: false, error: `Descargable #${i + 1}: ruta privada inválida.` };
      }
    }
    const rawArchId = Number(d.archivo_id ?? d.archivo?.id ?? 0);
    descItems.push({
      titulo,
      descripcion: optStr(d.descripcion) || '',
      tipo_archivo: VALID_RECURSO_TIPOS.includes(d.tipo_archivo) ? d.tipo_archivo : 'pdf',
      ruta_privada,
      nombre_archivo: optStr(d.nombre_archivo) || '',
      archivo_id: Number.isFinite(rawArchId) && rawArchId > 0 ? Math.round(rawArchId) : null,
      activo_key: optStr(d.activo_key) || '',
      requiere_matricula: d.requiere_matricula !== false,
      bloqueIndex: Number.isInteger(d.bloqueIndex) && d.bloqueIndex >= 0 ? d.bloqueIndex : null,
    });
  }

  const descEnlaces = [];
  for (let i = 0; i < (Array.isArray(descRaw.enlaces) ? descRaw.enlaces.length : 0); i += 1) {
    const e = descRaw.enlaces[i];
    if (!e || typeof e !== 'object') continue;
    const titulo = optStr(e.titulo);
    const url = optStr(e.url) || '';
    if (!titulo || !isSafeHttpOrRelativeUrl(url, { allowHttp: true })) {
      return { ok: false, error: `Enlace de apoyo #${i + 1}: título y URL válidos son obligatorios.` };
    }
    descEnlaces.push({
      titulo,
      fuente: VALID_REFERENCIA_FUENTES.includes(e.fuente) ? e.fuente : 'otro',
      url,
      resumen: optStr(e.resumen) || '',
    });
  }
  out.estaciones.descargables = { items: descItems, enlaces: descEnlaces };

  // 4. Herramienta / Simulador
  const herRaw = estRaw.herramienta && typeof estRaw.herramienta === 'object' ? estRaw.herramienta : {};
  const herActivo = Boolean(herRaw.activo);
  const herModo = VALID_HERRAMIENTA_MODOS.includes(herRaw.modo) ? herRaw.modo : 'enlace_app';
  const herNativa = optStr(herRaw.herramienta_nativa || herRaw.tipo_herramienta) || '';
  const herUrl = optStr(herRaw.url) || '';
  if (herActivo && herModo === 'nativa') {
    if (!VALID_NATIVE_TOOL_IDS.includes(herNativa)) {
      return { ok: false, error: 'Herramienta / Simulador: selecciona una calculadora nativa válida.' };
    }
  } else if (herActivo && !isSafeHttpOrRelativeUrl(herUrl)) {
    return { ok: false, error: 'Herramienta / Simulador: cuando está activa debes indicar una URL válida (https:// o /).' };
  }
  const nativeToolDef = herModo === 'nativa' ? getNativeToolDefinition(herNativa) : null;
  out.estaciones.herramienta = {
    activo: herActivo,
    titulo: optStr(herRaw.titulo) || (nativeToolDef ? nativeToolDef.label : herActivo ? 'Herramienta interactiva' : ''),
    descripcion: optStr(herRaw.descripcion) || '',
    modo: herModo,
    herramienta_nativa: VALID_NATIVE_TOOL_IDS.includes(herNativa) ? herNativa : '',
    url: herModo !== 'nativa' && herUrl && isSafeHttpOrRelativeUrl(herUrl) ? herUrl : '',
    alto_px: clampPx(herRaw.alto_px, 520),
    instrucciones: optStr(herRaw.instrucciones) || '',
  };

  // 5. Evaluación
  const evalRaw = estRaw.evaluacion && typeof estRaw.evaluacion === 'object' ? estRaw.evaluacion : {};
  const evalActivo = Boolean(evalRaw.activo);
  const modalidad = VALID_EVALUACION_MODALIDADES.includes(evalRaw.modalidad) ? evalRaw.modalidad : 'conceptos';
  const rawPreguntas = Array.isArray(evalRaw.preguntas) ? evalRaw.preguntas : [];
  const preguntas = [];
  for (let i = 0; i < rawPreguntas.length; i += 1) {
    const q = rawPreguntas[i];
    if (!q || typeof q !== 'object') continue;
    const pregunta = optStr(q.pregunta || q.enunciado);
    const opciones = (Array.isArray(q.opciones) ? q.opciones : [])
      .map((op) => (typeof op === 'string' ? op.trim() : String(op?.label || '').trim()))
      .filter(Boolean);
    if (!pregunta) {
      return { ok: false, error: `Evaluación pregunta #${i + 1}: escribe el enunciado.` };
    }
    if (opciones.length < 2) {
      return { ok: false, error: `Evaluación pregunta #${i + 1}: incluye al menos 2 opciones.` };
    }
    const correcta = Number(q.correcta ?? 0);
    if (!Number.isInteger(correcta) || correcta < 0 || correcta >= opciones.length) {
      return { ok: false, error: `Evaluación pregunta #${i + 1}: selecciona una respuesta correcta válida.` };
    }
    preguntas.push({
      pregunta,
      opciones,
      correcta,
      explicacion: optStr(q.explicacion) || '',
    });
  }
  const minScore = Number(evalRaw.puntaje_minimo ?? 70);
  out.estaciones.evaluacion = {
    activo: evalActivo,
    titulo: optStr(evalRaw.titulo) || 'Evaluación de comprensión',
    modalidad,
    caso_contexto: normalizeRichText(evalRaw.caso_contexto),
    puntaje_minimo: Number.isFinite(minScore) ? Math.max(0, Math.min(100, Math.round(minScore))) : 70,
    preguntas,
  };

  // 6. Entregable / Tarea
  const entRaw = estRaw.entregable && typeof estRaw.entregable === 'object' ? estRaw.entregable : {};
  const formatosRaw = Array.isArray(entRaw.formatos_esperados) ? entRaw.formatos_esperados : [];
  const formatos_esperados = formatosRaw
    .map((f) => String(f || '').trim())
    .filter((f) => VALID_ENTREGABLE_FORMATOS.includes(f));
  out.estaciones.entregable = {
    activo: Boolean(entRaw.activo),
    titulo: optStr(entRaw.titulo) || 'Entrega práctica de la lección',
    consigna: normalizeRichText(entRaw.consigna),
    formatos_esperados: formatos_esperados.length > 0 ? Array.from(new Set(formatos_esperados)) : ['texto', 'archivo'],
    criterios: optStr(entRaw.criterios) || '',
    requiere_revision_docente: entRaw.requiere_revision_docente !== false,
  };

  // 7. Reto de aplicación
  const retoRaw = estRaw.reto && typeof estRaw.reto === 'object' ? estRaw.reto : {};
  const enlacePractica = optStr(retoRaw.enlace_practica) || '';
  if (enlacePractica && !isSafeHttpOrRelativeUrl(enlacePractica)) {
    return { ok: false, error: 'Reto de aplicación: el enlace a práctica debe iniciar con https:// o /.' };
  }
  out.estaciones.reto = {
    titulo: optStr(retoRaw.titulo) || 'Reto de aplicación',
    desafio: normalizeRichText(retoRaw.desafio),
    pasos: (Array.isArray(retoRaw.pasos) ? retoRaw.pasos : [])
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 20),
    enlace_practica: enlacePractica,
    advertencia_seguridad: optStr(retoRaw.advertencia_seguridad) || '',
  };

  return { ok: true, estructura: out };
}

/**
 * Resuelve la estructura canónica de una lección (explicit `estructura_json` o inferida de `bloques`).
 */
export function resolveLessonStructure(leccion) {
  const rawEst = leccion?.estructura_json;
  if (rawEst && typeof rawEst === 'object' && rawEst.estaciones && typeof rawEst.estaciones === 'object') {
    const validated = validateAndNormalizeLessonStructure(rawEst);
    if (validated.ok) {
      return { ...validated.estructura, isExplicit: true };
    }
  }
  const derived = deriveLessonStructureFromBlocks(leccion?.bloques || []);
  return { ...derived, isExplicit: false };
}

/**
 * Proyecta `estructura_json` a `bloques` compatibles con Dynamic Zone de Strapi,
 * preservando `campo-10-pasos` existente y sincronizando `bloqueIndex` de los descargables.
 */
export function projectStructureToBloques(estructura, existingBloques = []) {
  const normalized = validateAndNormalizeLessonStructure(estructura);
  const est = normalized.ok ? normalized.estructura.estaciones : createEmptyLessonStructure().estaciones;
  const bloques = [];

  const legacyCampo10 = (Array.isArray(existingBloques) ? existingBloques : []).filter(
    (b) => b && typeof b === 'object' && b.__component === 'leccion.campo-10-pasos',
  );
  for (const c10 of legacyCampo10) {
    bloques.push({ ...c10 });
  }

  // Solo proyectamos texto/video cuando NO es copia pura de campo-10-pasos, para no duplicar en búsquedas
  if (legacyCampo10.length === 0) {
    if (hasRichContent(est.introduccion.contenido)) {
      bloques.push({
        __component: 'leccion.texto-enriquecido',
        titulo: est.introduccion.titulo || 'Introducción y propósito',
        contenido: est.introduccion.contenido,
      });
    }
    if (est.introduccion.video?.video_id) {
      bloques.push({
        __component: 'leccion.video-externo',
        titulo: est.introduccion.video.titulo || 'Video de bienvenida',
        proveedor: est.introduccion.video.proveedor,
        video_id: est.introduccion.video.video_id,
        duracion_seg: est.introduccion.video.duracion_seg,
        transcripcion: optStr(est.introduccion.video.transcripcion),
      });
    }
  }

  for (const item of est.capsula.items || []) {
    if (legacyCampo10.length > 0 && item.tipo === 'texto' && (item.titulo === 'Explicación práctica' || item.titulo === 'Ejemplo aplicado')) {
      continue;
    }
    if (item.tipo === 'texto' && hasRichContent(item.contenido)) {
      bloques.push({
        __component: 'leccion.texto-enriquecido',
        titulo: item.titulo || 'Lectura conceptual',
        contenido: item.contenido,
      });
    } else if (item.tipo === 'video' && item.video_id) {
      bloques.push({
        __component: 'leccion.video-externo',
        titulo: item.titulo || 'Video explicativo',
        proveedor: item.proveedor,
        video_id: item.video_id,
        duracion_seg: item.duracion_seg,
        transcripcion: optStr(item.transcripcion),
      });
    }
  }

  const descItems = est.descargables.items || [];
  for (let dIdx = 0; dIdx < descItems.length; dIdx += 1) {
    const d = descItems[dIdx];
    const idx = bloques.length;
    d.bloqueIndex = idx;
    if (estructura?.estaciones?.descargables?.items?.[dIdx]) {
      estructura.estaciones.descargables.items[dIdx].bloqueIndex = idx;
    }
    bloques.push({
      __component: 'leccion.recurso-descargable',
      titulo: d.titulo,
      descripcion: optStr(d.descripcion),
      tipo_archivo: d.tipo_archivo || 'pdf',
      requiere_matricula: d.requiere_matricula !== false,
      ruta_privada: optStr(d.ruta_privada),
      ...(d.archivo_id ? { archivo: d.archivo_id } : {}),
      ...(d.activo_key ? { activo_key: d.activo_key } : {}),
    });
  }

  for (const ref of est.descargables.enlaces || []) {
    bloques.push({
      __component: 'leccion.referencia-externa',
      titulo: ref.titulo,
      fuente: ref.fuente || 'otro',
      url: ref.url,
      resumen: optStr(ref.resumen),
    });
  }

  if (est.evaluacion.activo && Array.isArray(est.evaluacion.preguntas) && est.evaluacion.preguntas.length > 0) {
    bloques.push({
      __component: 'leccion.quiz',
      titulo: est.evaluacion.titulo || 'Evaluación de comprensión',
      puntaje_minimo: est.evaluacion.puntaje_minimo ?? 70,
      preguntas_json: est.evaluacion.preguntas,
    });
  }

  if (legacyCampo10.length === 0 && Array.isArray(est.reto.pasos) && est.reto.pasos.length > 0) {
    bloques.push({
      __component: 'leccion.checklist',
      titulo: est.reto.titulo || 'Reto de aplicación',
      items_json: est.reto.pasos,
    });
  }

  return bloques;
}

/**
 * Evalúa los 4 mínimos obligatorios de una lección de curso:
 * 1) Introducción  2) Cápsula  3) Evaluación O Entregable  4) Reto de aplicación.
 */
export function evaluateLessonMinimums(leccionOrStructure, options = {}) {
  const resolved =
    leccionOrStructure && leccionOrStructure.estaciones
      ? { ...leccionOrStructure, isExplicit: Boolean(leccionOrStructure.isExplicit) }
      : resolveLessonStructure(leccionOrStructure);

  const est = resolved.estaciones;

  const introOk =
    hasRichContent(est.introduccion.contenido) ||
    (Array.isArray(est.introduccion.objetivos) && est.introduccion.objetivos.length > 0) ||
    Boolean(est.introduccion.video?.video_id);

  const capsulaOk =
    Array.isArray(est.capsula.items) &&
    est.capsula.items.some((item) => {
      if (!item) return false;
      if (item.tipo === 'texto') return hasRichContent(item.contenido);
      if (item.tipo === 'video') return Boolean(item.video_id);
      if (item.tipo === 'audio') return Boolean(item.ruta_privada || item.url);
      if (item.tipo === 'animacion') return isSafeHttpOrRelativeUrl(item.url);
      return false;
    });

  const descargablesOk =
    (Array.isArray(est.descargables.items) && est.descargables.items.length > 0) ||
    (Array.isArray(est.descargables.enlaces) && est.descargables.enlaces.length > 0);

  const herramientaOk = Boolean(
    est.herramienta.activo &&
      (est.herramienta.modo === 'nativa'
        ? VALID_NATIVE_TOOL_IDS.includes(est.herramienta.herramienta_nativa)
        : isSafeHttpOrRelativeUrl(est.herramienta.url)),
  );
  const evaluacionOk = Boolean(
    est.evaluacion.activo && Array.isArray(est.evaluacion.preguntas) && est.evaluacion.preguntas.length > 0,
  );
  const entregableOk = Boolean(est.entregable.activo && hasRichContent(est.entregable.consigna));
  const verificacionOk = evaluacionOk || entregableOk;

  const retoOk =
    hasRichContent(est.reto.desafio) ||
    (Array.isArray(est.reto.pasos) && est.reto.pasos.length > 0);

  const missing = [];
  if (!introOk) {
    missing.push({
      key: 'introduccion',
      label: 'Introducción y propósito',
      detail: 'Agrega una presentación, objetivos o video de bienvenida.',
    });
  }
  if (!capsulaOk) {
    missing.push({
      key: 'capsula',
      label: 'Cápsula de conocimiento',
      detail: 'Incluye al menos un contenido (lectura, video, audio o animación).',
    });
  }
  if (!verificacionOk) {
    missing.push({
      key: 'verificacion',
      label: 'Evaluación o Tarea entregable',
      detail: 'Activa al menos una evaluación con preguntas o una tarea entregable con consigna.',
    });
  }
  if (!retoOk) {
    missing.push({
      key: 'reto',
      label: 'Reto de aplicación',
      detail: 'Define el desafío práctico o al menos un paso accionable para el estudiante.',
    });
  }

  const completedRequired = 4 - missing.length;
  const ok = missing.length === 0;

  // Estaciones visibles para el estudiante en el Aula (solo las que tienen contenido activo)
  const activeStations = [];
  if (introOk) activeStations.push('introduccion');
  if (capsulaOk) activeStations.push('capsula');
  if (descargablesOk) activeStations.push('descargables');
  if (herramientaOk) activeStations.push('herramienta');
  if (evaluacionOk) activeStations.push('evaluacion');
  if (entregableOk || options.forceShowEntregable) activeStations.push('entregable');
  if (retoOk || options.hasLegacyCampo10) activeStations.push('reto');

  return {
    ok,
    completedRequired,
    totalRequired: 4,
    missing,
    activeStations,
    stationsStatus: {
      introduccion: { complete: introOk, required: true, count: introOk ? 1 : 0 },
      capsula: { complete: capsulaOk, required: true, count: (est.capsula.items || []).length },
      descargables: {
        complete: descargablesOk,
        required: false,
        count: (est.descargables.items || []).length + (est.descargables.enlaces || []).length,
      },
      herramienta: { complete: herramientaOk, required: false, count: herramientaOk ? 1 : 0 },
      evaluacion: {
        complete: evaluacionOk,
        required: false,
        requiredGroup: 'verificacion',
        count: evaluacionOk ? est.evaluacion.preguntas.length : 0,
      },
      entregable: {
        complete: entregableOk,
        required: false,
        requiredGroup: 'verificacion',
        count: entregableOk ? 1 : 0,
      },
      reto: { complete: retoOk, required: true, count: (est.reto.pasos || []).length || (retoOk ? 1 : 0) },
    },
  };
}

/**
 * Evalúa todas las lecciones de un curso antes de permitir su publicación.
 */
export function evaluateCourseLessonsMinimums(modulos) {
  const mods = Array.isArray(modulos) ? modulos : [];
  let totalLecciones = 0;
  let completeCount = 0;
  const incompleteLessons = [];

  for (const mod of mods) {
    const lecciones = Array.isArray(mod?.lecciones) ? mod.lecciones : [];
    for (const lec of lecciones) {
      totalLecciones += 1;
      const check = evaluateLessonMinimums(lec);
      if (check.ok) {
        completeCount += 1;
      } else {
        incompleteLessons.push({
          documentId: lec.documentId || null,
          slug: lec.slug || '',
          titulo: lec.titulo || `Lección ${totalLecciones}`,
          moduloTitulo: mod.titulo || 'Módulo',
          completedRequired: check.completedRequired,
          totalRequired: check.totalRequired,
          missingLabels: check.missing.map((m) => m.label),
        });
      }
    }
  }

  if (totalLecciones === 0) {
    return {
      ok: false,
      totalLecciones: 0,
      completeCount: 0,
      incompleteLessons: [],
      summary: 'El curso debe tener al menos una lección estructurada con sus 4 mínimos antes de publicarse.',
    };
  }

  if (incompleteLessons.length > 0) {
    const sample = incompleteLessons
      .slice(0, 3)
      .map((l) => `"${l.titulo}" (falta: ${l.missingLabels.join(', ')})`)
      .join('; ');
    const extra = incompleteLessons.length > 3 ? ` y ${incompleteLessons.length - 3} lección(es) más` : '';
    return {
      ok: false,
      totalLecciones,
      completeCount,
      incompleteLessons,
      summary: `Hay ${incompleteLessons.length} lección(es) sin componentes mínimos obligatorios: ${sample}${extra}.`,
    };
  }

  return {
    ok: true,
    totalLecciones,
    completeCount,
    incompleteLessons: [],
    summary: `Todas las ${totalLecciones} lecciones cumplen los 4 componentes mínimos obligatorios.`,
  };
}
