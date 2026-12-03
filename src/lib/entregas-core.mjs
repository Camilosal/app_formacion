export const MAX_ENTREGA_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ENTREGA_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.docx',
  '.xlsx',
  '.txt',
  '.csv',
  '.zip',
]);

function getExtension(filename) {
  const clean = String(filename || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

function isValidExternalRef(ref) {
  if (!ref) return true;
  return ref.startsWith('https://') || ref.startsWith('http://') || ref.startsWith('/');
}

export function validateEntregaPayload({ evidenciaTexto = '', externalPracticeRef = '', file = null }) {
  const texto = String(evidenciaTexto || '').trim();
  const ref = String(externalPracticeRef || '').trim();

  if (ref && !isValidExternalRef(ref)) {
    return { ok: false, error: 'La referencia externa debe ser una URL válida o ruta interna (/...).' };
  }

  const hasFile = Boolean(file && Number(file.size || 0) > 0);
  if (hasFile) {
    if (Number(file.size) > MAX_ENTREGA_BYTES) {
      return { ok: false, error: 'El archivo adjunto supera el límite de 10 MB.' };
    }
    const mime = String(file.type || '').trim().toLowerCase();
    const ext = getExtension(file.name);
    const mimeAllowed = ALLOWED_ENTREGA_MIMES.has(mime);
    const extFallbackAllowed = (!mime || mime === 'application/octet-stream') && ALLOWED_EXTENSIONS.has(ext);
    if (!mimeAllowed && !extFallbackAllowed) {
      return {
        ok: false,
        error: 'Formato de archivo no permitido. Usa PDF, imagen (JPG/PNG/WEBP), Word, Excel, CSV, TXT o ZIP.',
      };
    }
  }

  if (texto.length < 10 && !ref && !hasFile) {
    return {
      ok: false,
      error: 'Describe tu evidencia (mínimo 10 caracteres), adjunta un archivo o indica un enlace de referencia.',
    };
  }

  return { ok: true };
}
