import { extractVideoId } from './bloques-builder-core.mjs';
import { isSafeHttpOrRelativeUrl } from './lesson-structure-core.mjs';

export const SHOWCASE_MEDIA_TYPES = [
  'imagen',
  'captura_herramienta',
  'muestra_documento',
  'video',
];

export const SHOWCASE_MEDIA_TYPE_LABELS = {
  imagen: 'Foto en contexto',
  captura_herramienta: 'Captura de herramienta',
  muestra_documento: 'Página de muestra',
  video: 'Video de presentación',
};

export const MAX_SHOWCASE_ITEMS = 12;

export function buildShowcaseVideoEmbedUrl(proveedor, videoId) {
  const prov = String(proveedor || '').trim().toLowerCase();
  const id = String(videoId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{3,80}(?:\/[a-zA-Z0-9_-]{3,80})?$/.test(id)) return null;
  if (prov === 'youtube') {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
  }
  if (prov === 'vimeo') {
    return `https://player.vimeo.com/video/${encodeURIComponent(id)}`;
  }
  if (prov === 'bunny') {
    const clean = id.replace(/^\/+|\/+$/g, '');
    if (!clean.includes('/')) return null;
    return `https://iframe.mediadelivery.net/embed/${clean}`;
  }
  if (prov === 'cloudflare_stream') {
    return `https://iframe.videodelivery.net/${encodeURIComponent(id)}`;
  }
  return null;
}

function cleanStr(val, maxLen) {
  const s = typeof val === 'string' ? val.trim() : '';
  return s ? s.slice(0, maxLen) : '';
}

function isSafeVisualUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return false;
  return isSafeHttpOrRelativeUrl(s, { allowHttp: true });
}

export function validateAndNormalizeShowcaseMedia(rawList) {
  if (rawList == null) return { ok: true, items: [] };
  if (!Array.isArray(rawList)) {
    return { ok: false, error: 'La galería visual debe ser una lista válida.' };
  }
  if (rawList.length > MAX_SHOWCASE_ITEMS) {
    return {
      ok: false,
      error: `La galería visual admite hasta ${MAX_SHOWCASE_ITEMS} elementos.`,
    };
  }

  const items = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const raw = rawList[i];
    const num = i + 1;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: `Elemento visual #${num}: formato inválido.` };
    }

    const tipo = String(raw.tipo || 'imagen').trim();
    if (!SHOWCASE_MEDIA_TYPES.includes(tipo)) {
      return { ok: false, error: `Elemento visual #${num}: tipo no soportado (${tipo}).` };
    }

    const titulo = cleanStr(raw.titulo, 140) || `${SHOWCASE_MEDIA_TYPE_LABELS[tipo]} ${num}`;
    const pie = cleanStr(raw.pie, 320) || null;
    const alt = cleanStr(raw.alt, 180) || titulo;
    const id = cleanStr(raw.id, 64) || `media-${num}`;
    const origenAssetKey = cleanStr(raw.origenAssetKey || raw.origen_asset_key, 120) || null;

    if (tipo === 'video') {
      const rawUrl = cleanStr(raw.url || raw.videoUrl, 400);
      if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
        return {
          ok: false,
          error: `Elemento visual #${num}: la URL de video debe iniciar por https:// o http://.`,
        };
      }
      const rawInput = rawUrl || cleanStr(raw.videoId || raw.video_id, 120);
      if (!rawInput) {
        return {
          ok: false,
          error: `Elemento visual #${num}: indica la URL o ID del video.`,
        };
      }
      const extracted = extractVideoId(rawInput, raw.proveedor || 'youtube');
      const embedUrl = buildShowcaseVideoEmbedUrl(extracted.proveedor, extracted.video_id);
      if (!embedUrl) {
        return {
          ok: false,
          error: `Elemento visual #${num}: URL o identificador de video no reconocido (usa YouTube, Vimeo, Bunny o Cloudflare Stream).`,
        };
      }

      const rawPoster = cleanStr(raw.posterUrl || raw.poster_url, 400);
      if (rawPoster && !isSafeVisualUrl(rawPoster)) {
        return { ok: false, error: `Elemento visual #${num}: posterUrl insegura.` };
      }
      const posterUrl =
        rawPoster ||
        (extracted.proveedor === 'youtube'
          ? `https://i.ytimg.com/vi/${encodeURIComponent(extracted.video_id)}/hqdefault.jpg`
          : null);

      items.push({
        id,
        tipo,
        tipoLabel: SHOWCASE_MEDIA_TYPE_LABELS[tipo],
        titulo,
        pie,
        alt,
        url: rawUrl || null,
        proveedor: extracted.proveedor,
        videoId: extracted.video_id,
        embedUrl,
        posterUrl,
        origenAssetKey,
        orden: num,
      });
      continue;
    }

    const url = cleanStr(raw.url, 500);
    if (!url || !isSafeVisualUrl(url)) {
      return {
        ok: false,
        error: `Elemento visual #${num}: imagen o captura con URL inválida o insegura.`,
      };
    }

    items.push({
      id,
      tipo,
      tipoLabel: SHOWCASE_MEDIA_TYPE_LABELS[tipo],
      titulo,
      pie,
      alt,
      url,
      proveedor: null,
      videoId: null,
      embedUrl: null,
      posterUrl: url,
      origenAssetKey,
      orden: num,
    });
  }

  return { ok: true, items };
}

export function resolveResourceShowcaseMedia(recurso) {
  const candidates =
    recurso?.showcaseMedia ??
    recurso?.procedencia?.showcaseMedia ??
    recurso?.procedencia_json?.showcase_media ??
    recurso?.procedencia_json?.showcaseMedia ??
    [];

  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  const valid = [];
  for (let i = 0; i < candidates.length && valid.length < MAX_SHOWCASE_ITEMS; i += 1) {
    const res = validateAndNormalizeShowcaseMedia([candidates[i]]);
    if (res.ok && res.items[0]) {
      valid.push({ ...res.items[0], orden: valid.length + 1 });
    }
  }
  return valid;
}
