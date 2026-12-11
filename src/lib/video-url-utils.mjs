/**
 * Client-side video URL parsing and embed URL generation.
 * Extracted from the lesson editor inline script for reuse.
 */

/**
 * Parses a raw video URL or ID into a provider + video_id pair.
 * Client-side counterpart to bloques-builder-core's extractVideoId.
 * @param {string} rawInput - URL or video ID
 * @param {string} [hint='youtube'] - Default provider hint
 * @returns {{ proveedor: string, video_id: string }}
 */
export function extractVideoLocal(rawInput, hint) {
  const raw = String(rawInput || '').trim();
  let proveedor = hint || 'youtube';
  let video_id = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      const h = u.hostname.toLowerCase().replace(/^www\./, '');
      if (h === 'youtu.be') {
        proveedor = 'youtube';
        video_id = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
      } else if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'youtube-nocookie.com') {
        proveedor = 'youtube';
        const v = u.searchParams.get('v');
        if (v) video_id = v.trim();
        else {
          const p = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
          if (['embed', 'shorts', 'live'].includes(p[0])) video_id = p[1] || '';
        }
      } else if (h === 'vimeo.com' || h === 'player.vimeo.com') {
        proveedor = 'vimeo';
        const p = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
        video_id = [...p].reverse().find((x) => /^\d+$/.test(x)) || p[p.length - 1] || '';
      } else if (h.includes('mediadelivery.net')) {
        proveedor = 'bunny';
        const p = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
        video_id = (p[0] === 'embed' || p[0] === 'play') && p.length >= 3 ? `${p[1]}/${p[2]}` : p.slice(-2).join('/');
      } else if (h.includes('videodelivery.net') || h.includes('cloudflarestream.com')) {
        proveedor = 'cloudflare_stream';
        const p = u.pathname.replace(/^\/+|\/+$/g, '').split('/');
        video_id = p.find((x) => /^[a-f0-9]{16,}$/i.test(x)) || p[0] || '';
      }
    } catch {}
  }
  return { proveedor, video_id };
}

/**
 * Returns an embeddable URL for the given provider + video ID, or null.
 * @param {string} prov - Provider key (youtube, vimeo, bunny, cloudflare_stream)
 * @param {string} vid - Video ID
 * @returns {string|null}
 */
export function previewEmbedUrl(prov, vid) {
  if (!vid) return null;
  if (prov === 'youtube') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}`;
  if (prov === 'vimeo') return `https://player.vimeo.com/video/${encodeURIComponent(vid)}`;
  if (prov === 'bunny') return `https://iframe.mediadelivery.net/embed/${vid}`;
  if (prov === 'cloudflare_stream') return `https://iframe.videodelivery.net/${encodeURIComponent(vid)}`;
  return null;
}
