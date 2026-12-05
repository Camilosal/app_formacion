import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_PRIVATE_DIR = path.resolve(process.env.PRIVATE_FILES_DIR || '/app/private-files');

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.zip': 'application/zip',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.dxf': 'application/dxf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
};

export function detectMimeType(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

// Tipos que un navegador muestra dentro de la página sin ejecutar nada. Un SVG o un HTML servidos
// inline desde nuestro propio origen correrían script con las cookies del portal, así que quedan fuera.
const PREVIEW_INLINE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
  'text/plain',
  'text/csv',
]);

/**
 * Cabecera Content-Disposition para un activo del storage privado.
 *
 * La previsualización de la ficha pide `disposicion=inline`; si el tipo no es de los que el navegador
 * renderiza de forma segura, la respuesta vuelve a ser descarga sin importar lo que pidió el cliente.
 */
export function contentDispositionHeader({ filename, mimeType, disposicion = '' } = {}) {
  const baseMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const pideInline = String(disposicion || '').trim().toLowerCase() === 'inline';
  const tipo = pideInline && PREVIEW_INLINE_MIMES.has(baseMime) ? 'inline' : 'attachment';
  return `${tipo}; filename="${sanitizeFilename(filename)}"`;
}

/** Si el formato declarado de un activo admite vista previa dentro del portal. */
export function esPrevisualizable(formato) {
  const ext = String(formato || '').trim().toLowerCase().replace(/^\./, '');
  if (!ext) return false;
  return PREVIEW_INLINE_MIMES.has(detectMimeType(`a.${ext}`).split(';')[0].trim().toLowerCase());
}

export function sanitizeSegment(value, fallback = 'item') {
  const cleaned = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned.slice(0, 80);
}

export function sanitizeFilename(filename, fallback = 'archivo.bin') {
  const rawBase = path.basename(String(filename || '').trim());
  const cleaned = rawBase.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+/, '');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned.slice(0, 120);
}

export function resolvePrivateFilePath(baseDir, relativePath) {
  const normalizedBase = path.resolve(baseDir || DEFAULT_PRIVATE_DIR);
  const raw = String(relativePath ?? '').trim();
  if (!raw || raw.includes('\0') || raw.includes('\\')) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }
  if (raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }
  const parts = raw.split('/').filter((p) => p.length > 0);
  if (parts.length === 0 || parts.some((p) => p === '.' || p === '..')) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }

  const target = path.resolve(normalizedBase, parts.join('/'));
  if (!target.startsWith(normalizedBase + path.sep)) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }

  return {
    ok: true,
    baseDir: normalizedBase,
    relativePath: parts.join('/'),
    targetPath: target,
  };
}

export async function readPrivateFileSafe(baseDir, relativePath) {
  const resolved = resolvePrivateFilePath(baseDir, relativePath);
  if (!resolved.ok) {
    return { ok: false, status: resolved.status, error: resolved.error };
  }

  const baseReal = await fs.realpath(resolved.baseDir).catch(() => resolved.baseDir);
  const stat = await fs.lstat(resolved.targetPath).catch(() => null);
  if (!stat) {
    return { ok: false, status: 404, error: 'Archivo privado no encontrado' };
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }

  const targetReal = await fs.realpath(resolved.targetPath).catch(() => null);
  if (!targetReal || !targetReal.startsWith(baseReal + path.sep)) {
    return { ok: false, status: 403, error: 'Ruta inválida' };
  }

  const buffer = await fs.readFile(targetReal).catch(() => null);
  if (!buffer) {
    return { ok: false, status: 404, error: 'Archivo privado no encontrado' };
  }

  const filename = sanitizeFilename(path.basename(targetReal));
  return {
    ok: true,
    status: 200,
    buffer,
    filename,
    mimeType: detectMimeType(filename),
    sizeBytes: buffer.length,
  };
}

async function writePrivateBinary({ baseDir, dirSegments, originalName, buffer }) {
  const rootDir = path.resolve(baseDir || DEFAULT_PRIVATE_DIR);
  const safeName = sanitizeFilename(originalName);
  const uniqueName = `${crypto.randomUUID()}-${safeName}`;
  const relativePath = [...dirSegments, uniqueName].join('/');
  const resolved = resolvePrivateFilePath(rootDir, relativePath);
  if (!resolved.ok) {
    throw new Error(resolved.error || 'Ruta privada inválida');
  }

  const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const sha256 = crypto.createHash('sha256').update(data).digest('hex');
  await fs.mkdir(path.dirname(resolved.targetPath), { recursive: true, mode: 0o750 });
  await fs.writeFile(resolved.targetPath, data, { mode: 0o640 });

  return {
    rutaPrivada: resolved.relativePath,
    targetPath: resolved.targetPath,
    filename: safeName,
    sizeBytes: data.length,
    sha256,
    mimeType: detectMimeType(safeName),
  };
}

export async function writePrivateResourceFile({
  baseDir = DEFAULT_PRIVATE_DIR,
  recursoSlug = 'general',
  semver = '1.0.0',
  originalName = 'recurso.pdf',
  buffer,
}) {
  const safeSlug = sanitizeSegment(recursoSlug, 'general');
  const safeSemver = sanitizeSegment(semver, '1.0.0');
  return writePrivateBinary({
    baseDir,
    dirSegments: ['recursos', safeSlug, safeSemver],
    originalName,
    buffer,
  });
}

export async function writePrivateEvidenciaFile({
  baseDir = DEFAULT_PRIVATE_DIR,
  subjectKey,
  entregaId,
  originalName = 'evidencia.bin',
  buffer,
}) {
  const safeSubject = sanitizeSegment(subjectKey, 'estudiante');
  const safeEntrega = sanitizeSegment(entregaId, 'entrega');
  return writePrivateBinary({
    baseDir,
    dirSegments: ['evidencias', safeSubject, safeEntrega],
    originalName,
    buffer,
  });
}
