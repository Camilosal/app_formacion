import { resolvePrivateFilePath } from './private-storage.mjs';
import { hasRichContent, looksLikeHtml, sanitizeRichHtml } from './rich-text-core.mjs';

export const VALID_BLOCK_COMPONENTS = [
  'leccion.texto-enriquecido',
  'leccion.video-externo',
  'leccion.recurso-descargable',
  'leccion.checklist',
  'leccion.quiz',
  'leccion.campo-10-pasos',
  'leccion.referencia-externa',
];

export const BLOCK_COMPONENT_LABELS = {
  'leccion.texto-enriquecido': 'Texto enriquecido',
  'leccion.video-externo': 'Video externo',
  'leccion.recurso-descargable': 'Recurso descargable',
  'leccion.checklist': 'Checklist interactivo',
  'leccion.quiz': 'Quiz evaluable',
  'leccion.campo-10-pasos': 'Ficha 10 bloques de campo',
  'leccion.referencia-externa': 'Referencia externa',
};

export const VALID_VIDEO_PROVIDERS = ['youtube', 'vimeo', 'bunny', 'cloudflare_stream'];

export const VALID_RECURSO_TIPOS = ['pdf', 'dxf', 'plantilla', 'guia', 'zip', 'otro'];

export const VALID_REFERENCIA_FUENTES = [
  'jardin_digital',
  'bitacora_iwage',
  'bitacora_espacios',
  'guia_iwagranja',
  'otro',
];

export const VALID_INSIGHT_FAMILIES = [
  'huevos',
  'alimentacion',
  'mortalidad',
  'venta',
  'gasto',
  'sanidad',
  'reproduccion',
  'incubacion',
  'taller_obra',
  'acabados',
  'mantenimiento',
  'bioseguridad',
  'campo_general',
  'trazabilidad',
  'energia_agua',
  'cosecha',
];

export const VALID_NETWORK_CATEGORIES = [
  'proveedores',
  'compradores',
  'tecnicos',
  'financiacion',
  'formacion',
  'programas',
  'talleres_oficios',
  'comunidad_aprendices',
  'normativa_seguridad',
];

function optStr(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function parseBool(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    if (clean === 'true' || clean === '1' || clean === 'on' || clean === 'si') return true;
    if (clean === 'false' || clean === '0' || clean === 'off' || clean === 'no') return false;
  }
  return fallback;
}

export function extractVideoId(input, proveedorHint = 'youtube') {
  const raw = String(input || '').trim();
  const hint = VALID_VIDEO_PROVIDERS.includes(String(proveedorHint)) ? String(proveedorHint) : 'youtube';
  if (!raw) {
    return { proveedor: hint, video_id: '' };
  }

  // Try parsing as URL
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      const pathname = u.pathname;

      if (host === 'youtu.be') {
        const id = pathname.replace(/^\/+/, '').split('/')[0] || '';
        return { proveedor: 'youtube', video_id: id };
      }

      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
        const vParam = u.searchParams.get('v');
        if (vParam) return { proveedor: 'youtube', video_id: vParam.trim() };
        const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
        if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
          return { proveedor: 'youtube', video_id: parts[1] || '' };
        }
      }

      if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
        const numeric = [...parts].reverse().find((p) => /^\d+$/.test(p));
        return { proveedor: 'vimeo', video_id: numeric || parts[parts.length - 1] || '' };
      }

      if (host.includes('mediadelivery.net')) {
        const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
        if ((parts[0] === 'embed' || parts[0] === 'play') && parts.length >= 3) {
          return { proveedor: 'bunny', video_id: `${parts[1]}/${parts[2]}` };
        }
        return { proveedor: 'bunny', video_id: parts.slice(-2).join('/') };
      }

      if (host.includes('videodelivery.net') || host.includes('cloudflarestream.com')) {
        const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
        const uid = parts.find((p) => /^[a-f0-9]{16,}$/i.test(p)) || parts[0] || '';
        return { proveedor: 'cloudflare_stream', video_id: uid };
      }
    } catch {
      // fallback to raw handling
    }
  }

  return { proveedor: hint, video_id: raw };
}

function isValidUrlOrPath(url) {
  const s = String(url || '').trim();
  return s.startsWith('https://') || s.startsWith('http://') || s.startsWith('/');
}

export function validateAndNormalizeBloques(rawBloques) {
  if (!Array.isArray(rawBloques)) {
    return { ok: false, error: 'El arreglo de bloques debe ser una lista válida.' };
  }

  const normalized = [];

  for (let i = 0; i < rawBloques.length; i += 1) {
    const raw = rawBloques[i];
    const num = i + 1;
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: `Bloque #${num}: formato inválido.` };
    }

    const component = String(raw.__component || '').trim();
    if (!VALID_BLOCK_COMPONENTS.includes(component)) {
      return { ok: false, error: `Bloque #${num}: tipo de componente no soportado (${component || 'vacío'}).` };
    }

    if (component === 'leccion.texto-enriquecido') {
      const rawContenido = String(raw.contenido || '').trim();
      const contenido = looksLikeHtml(rawContenido) ? sanitizeRichHtml(rawContenido) : rawContenido;
      if (!hasRichContent(contenido)) {
        return { ok: false, error: `Bloque #${num} (Texto enriquecido): el contenido no puede estar vacío.` };
      }
      normalized.push({
        __component: component,
        titulo: optStr(raw.titulo),
        contenido,
      });
      continue;
    }

    if (component === 'leccion.video-externo') {
      const extracted = extractVideoId(raw.video_id ?? raw.url_original ?? '', raw.proveedor);
      if (!VALID_VIDEO_PROVIDERS.includes(extracted.proveedor)) {
        return { ok: false, error: `Bloque #${num} (Video externo): proveedor inválido.` };
      }
      if (!extracted.video_id) {
        return { ok: false, error: `Bloque #${num} (Video externo): indica el ID o URL del video.` };
      }
      let duracion_seg = null;
      if (raw.duracion_seg !== undefined && raw.duracion_seg !== null && String(raw.duracion_seg).trim() !== '') {
        const d = Number(raw.duracion_seg);
        if (!Number.isFinite(d) || d < 0) {
          return { ok: false, error: `Bloque #${num} (Video externo): duración en segundos debe ser >= 0.` };
        }
        duracion_seg = Math.round(d);
      }
      normalized.push({
        __component: component,
        titulo: optStr(raw.titulo),
        proveedor: extracted.proveedor,
        video_id: extracted.video_id,
        duracion_seg,
        transcripcion: optStr(raw.transcripcion),
      });
      continue;
    }

    if (component === 'leccion.recurso-descargable') {
      const titulo = String(raw.titulo || '').trim();
      if (!titulo) {
        return { ok: false, error: `Bloque #${num} (Recurso descargable): el título es obligatorio.` };
      }
      const tipoRaw = String(raw.tipo_archivo || 'pdf').trim();
      const tipo_archivo = VALID_RECURSO_TIPOS.includes(tipoRaw) ? tipoRaw : 'pdf';
      const rawArchivoId =
        raw.archivoId !== undefined && raw.archivoId !== null
          ? Number(raw.archivoId)
          : typeof raw.archivo === 'number'
            ? raw.archivo
            : raw.archivo && typeof raw.archivo === 'object' && raw.archivo.id
              ? Number(raw.archivo.id)
              : null;

      const rutaPrivada = optStr(raw.ruta_privada);
      if (rutaPrivada) {
        const checked = resolvePrivateFilePath('/app/private-files', rutaPrivada);
        if (!checked.ok) {
          return { ok: false, error: `Bloque #${num} (Recurso descargable): ruta_privada inválida.` };
        }
      }

      const out = {
        __component: component,
        titulo,
        descripcion: optStr(raw.descripcion),
        tipo_archivo,
        requiere_matricula: parseBool(raw.requiere_matricula, true),
        ruta_privada: rutaPrivada,
        ...(optStr(raw.activo_key) ? { activo_key: optStr(raw.activo_key) } : {}),
      };
      if (rawArchivoId && Number.isFinite(rawArchivoId) && rawArchivoId > 0) {
        out.archivo = Math.round(rawArchivoId);
      } else {
        out.archivo = null;
      }
      normalized.push(out);
      continue;
    }

    if (component === 'leccion.checklist') {
      const titulo = String(raw.titulo || '').trim();
      if (!titulo) {
        return { ok: false, error: `Bloque #${num} (Checklist): el título es obligatorio.` };
      }
      const rawItems = Array.isArray(raw.items_json) ? raw.items_json : [];
      const items_json = rawItems
        .map((it) => (typeof it === 'string' ? it.trim() : String(it?.label || '').trim()))
        .filter(Boolean);
      if (items_json.length === 0) {
        return { ok: false, error: `Bloque #${num} (Checklist): agrega al menos un ítem verificable.` };
      }
      normalized.push({
        __component: component,
        titulo,
        items_json,
      });
      continue;
    }

    if (component === 'leccion.quiz') {
      const titulo = String(raw.titulo || '').trim();
      if (!titulo) {
        return { ok: false, error: `Bloque #${num} (Quiz): el título es obligatorio.` };
      }
      const rawScore = Number(raw.puntaje_minimo ?? 70);
      const puntaje_minimo = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 70;
      const rawPreguntas = Array.isArray(raw.preguntas_json) ? raw.preguntas_json : [];
      if (rawPreguntas.length === 0) {
        return { ok: false, error: `Bloque #${num} (Quiz): agrega al menos una pregunta.` };
      }

      const preguntas_json = [];
      for (let qIdx = 0; qIdx < rawPreguntas.length; qIdx += 1) {
        const q = rawPreguntas[qIdx] || {};
        const pregunta = String(q.pregunta || q.enunciado || '').trim();
        if (!pregunta) {
          return { ok: false, error: `Bloque #${num} (Quiz), pregunta #${qIdx + 1}: escribe el enunciado.` };
        }
        const opciones = (Array.isArray(q.opciones) ? q.opciones : [])
          .map((op) => (typeof op === 'string' ? op.trim() : String(op?.label || '').trim()))
          .filter(Boolean);
        if (opciones.length < 2) {
          return {
            ok: false,
            error: `Bloque #${num} (Quiz), pregunta #${qIdx + 1}: debe tener al menos 2 opciones.`,
          };
        }
        const correcta = Number(q.correcta ?? 0);
        if (!Number.isInteger(correcta) || correcta < 0 || correcta >= opciones.length) {
          return {
            ok: false,
            error: `Bloque #${num} (Quiz), pregunta #${qIdx + 1}: el índice de respuesta correcta es inválido.`,
          };
        }
        const explicacion = optStr(q.explicacion);
        preguntas_json.push({
          pregunta,
          opciones,
          correcta,
          ...(explicacion ? { explicacion } : {}),
        });
      }

      normalized.push({
        __component: component,
        titulo,
        puntaje_minimo,
        preguntas_json,
      });
      continue;
    }

    if (component === 'leccion.campo-10-pasos') {
      const lesson_key = String(raw.lesson_key || '').trim();
      const b1 = String(raw.block1_field_question || '').trim();
      const b2 = String(raw.block2_learning_benefit || '').trim();
      const b3 = String(raw.block3_plain_explanation || '').trim();
      const b4 = String(raw.block4_species_stage_example || '').trim();
      const b6 = String(raw.block6_practice_task || '').trim();
      const b7 = String(raw.block7_practice_module_href || '').trim();
      const b8 = String(raw.block8_follow_up_insight_family || '').trim();
      const b9 = String(raw.block9_network_category || '').trim();

      if (!lesson_key || !b1 || !b2 || !b3 || !b4 || !b6 || !b7) {
        return {
          ok: false,
          error: `Bloque #${num} (Ficha 10 bloques): completa lesson_key y los campos pedagógicos 1 al 7.`,
        };
      }
      if (!VALID_INSIGHT_FAMILIES.includes(b8)) {
        return { ok: false, error: `Bloque #${num} (Ficha 10 bloques): familia de pulso (bloque 8) inválida.` };
      }
      if (!VALID_NETWORK_CATEGORIES.includes(b9)) {
        return { ok: false, error: `Bloque #${num} (Ficha 10 bloques): categoría de red (bloque 9) inválida.` };
      }

      const b5 = (Array.isArray(raw.block5_checklist_json) ? raw.block5_checklist_json : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);
      if (b5.length === 0) {
        return {
          ok: false,
          error: `Bloque #${num} (Ficha 10 bloques): agrega al menos 1 ítem en el bloque 5 (checklist).`,
        };
      }

      const purposes_json = (Array.isArray(raw.purposes_json) ? raw.purposes_json : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);
      const species_json = (Array.isArray(raw.species_json) ? raw.species_json : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);

      const metaRaw = raw.block10_editorial_meta_json && typeof raw.block10_editorial_meta_json === 'object'
        ? raw.block10_editorial_meta_json
        : {};
      const sources = (Array.isArray(metaRaw.sources) ? metaRaw.sources : [])
        .map((x) => String(x || '').trim())
        .filter(Boolean);

      normalized.push({
        __component: component,
        lesson_key,
        purposes_json,
        species_json,
        marca_contexto: optStr(raw.marca_contexto),
        error_frecuente_emt: optStr(raw.error_frecuente_emt),
        advertencia_seguridad: optStr(raw.advertencia_seguridad),
        block1_field_question: b1,
        block2_learning_benefit: b2,
        block3_plain_explanation: b3,
        block4_species_stage_example: b4,
        block5_checklist_json: b5,
        block6_practice_task: b6,
        block7_practice_module_href: b7,
        block8_follow_up_insight_family: b8,
        block9_network_category: b9,
        block10_editorial_meta_json: {
          version: String(metaRaw.version || '1.0.0').trim() || '1.0.0',
          ...(optStr(metaRaw.normCode) ? { normCode: optStr(metaRaw.normCode) } : {}),
          ...(optStr(metaRaw.appGuideSlug) ? { appGuideSlug: optStr(metaRaw.appGuideSlug) } : {}),
          ...(sources.length > 0 ? { sources } : {}),
        },
      });
      continue;
    }

    if (component === 'leccion.referencia-externa') {
      const titulo = String(raw.titulo || '').trim();
      const fuente = String(raw.fuente || 'otro').trim();
      const url = String(raw.url || '').trim();
      if (!titulo) {
        return { ok: false, error: `Bloque #${num} (Referencia externa): el título es obligatorio.` };
      }
      if (!VALID_REFERENCIA_FUENTES.includes(fuente)) {
        return { ok: false, error: `Bloque #${num} (Referencia externa): fuente inválida.` };
      }
      if (!isValidUrlOrPath(url)) {
        return { ok: false, error: `Bloque #${num} (Referencia externa): la URL debe iniciar con https://, http:// o /.` };
      }
      normalized.push({
        __component: component,
        titulo,
        fuente,
        url,
        resumen: optStr(raw.resumen),
      });
    }
  }

  return { ok: true, bloques: normalized };
}
