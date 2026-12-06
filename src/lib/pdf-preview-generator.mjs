import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { sanitizeSegment } from './private-storage.mjs';

const execFileAsync = promisify(execFile);

/**
 * Renderiza las primeras páginas de un buffer PDF en PNGs usando `pdftoppm` (Poppler).
 * Nunca lanza excepciones para no bloquear la carga del entregable PDF si el binario no existe.
 */
export async function renderPdfPreviewPages(
  pdfBuffer,
  options = {},
) {
  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length === 0) {
    return { ok: false, pages: [], warning: 'El archivo PDF está vacío.' };
  }

  const maxPages = Math.max(1, Math.min(5, Number(options.maxPages || 3) || 3));
  const dpi = Math.max(72, Math.min(200, Number(options.dpi || 140) || 140));
  const slugSafe = sanitizeSegment(options.slug || 'guia', 'guia');

  let workDir = '';
  try {
    workDir = await mkdtemp(join(tmpdir(), 'pdf-prev-'));
    const inputPath = join(workDir, 'source.pdf');
    const outPrefix = join(workDir, 'page');
    await writeFile(inputPath, pdfBuffer);

    await execFileAsync(
      'pdftoppm',
      ['-png', '-r', String(dpi), '-f', '1', '-l', String(maxPages), inputPath, outPrefix],
      { timeout: 20_000 },
    );

    const files = (await readdir(workDir))
      .filter((name) => /^page-\d+\.png$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/\d+/)?.[0] || 0);
        const nb = Number(b.match(/\d+/)?.[0] || 0);
        return na - nb;
      })
      .slice(0, maxPages);

    if (files.length === 0) {
      return { ok: false, pages: [], warning: 'No se generaron imágenes desde el PDF.' };
    }

    const pages = [];
    for (let i = 0; i < files.length; i += 1) {
      const buf = await readFile(join(workDir, files[i]));
      const pageNum = Number(files[i].match(/\d+/)?.[0] || i + 1);
      pages.push({
        pageNumber: pageNum,
        filename: `${slugSafe}-muestra-p${pageNum}.png`,
        buffer: buf,
        mimeType: 'image/png',
      });
    }

    return { ok: true, pages };
  } catch (err) {
    return {
      ok: false,
      pages: [],
      warning: err?.message || 'No fue posible renderizar vistas previas del PDF.',
    };
  } finally {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
