export const SHOWCASE_MEDIA_TYPES: Array<
  'imagen' | 'captura_herramienta' | 'muestra_documento' | 'video'
>;

export const SHOWCASE_MEDIA_TYPE_LABELS: Record<string, string>;

export const MAX_SHOWCASE_ITEMS: number;

export interface ShowcaseMediaItem {
  id: string;
  tipo: 'imagen' | 'captura_herramienta' | 'muestra_documento' | 'video';
  tipoLabel: string;
  titulo: string;
  pie: string | null;
  alt: string;
  url: string | null;
  proveedor: string | null;
  videoId: string | null;
  embedUrl: string | null;
  posterUrl: string | null;
  origenAssetKey: string | null;
  orden: number;
}

export function buildShowcaseVideoEmbedUrl(proveedor: string, videoId: string): string | null;

export function validateAndNormalizeShowcaseMedia(
  rawList: unknown,
): { ok: true; items: ShowcaseMediaItem[] } | { ok: false; error: string };

export function resolveResourceShowcaseMedia(recurso: Record<string, any> | null | undefined): ShowcaseMediaItem[];
