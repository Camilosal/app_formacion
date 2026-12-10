import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  MAX_SHOWCASE_ITEMS,
  SHOWCASE_MEDIA_TYPES,
  buildShowcaseVideoEmbedUrl,
  resolveResourceShowcaseMedia,
  validateAndNormalizeShowcaseMedia,
} from '../src/lib/resource-showcase-core.mjs';
import { projectPublicResource } from '../src/lib/kh-catalog-core.mjs';
import { renderPdfPreviewPages } from '../src/lib/pdf-preview-generator.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

// KH-14.2 I0.6 (P2): `renderPdfPreviewPages` delega en el binario del sistema `pdftoppm` (Poppler) y
// degrada a { ok:false } cuando no está, tal como documenta su cabecera. La imagen de producción lo
// instala (Dockerfile, etapa production: `apk add --no-cache nginx libcap curl su-exec poppler-utils`); una imagen
// Node base limpia no. El salto es SOLO por binario ausente: un fallo real de renderizado sigue fallando.
const POPPLER_OK = !spawnSync('pdftoppm', ['-v'], { encoding: 'utf8' }).error;

test('validateAndNormalizeShowcaseMedia normaliza fotos, capturas, muestras PDF y videos seguros', () => {
  const input = [
    {
      tipo: 'captura_herramienta',
      titulo: 'Calculadora de ración',
      pie: 'Muestra el cálculo diario por lote.',
      url: '/uploads/racion-screen.webp',
    },
    {
      tipo: 'video',
      titulo: 'Recorrido rápido',
      pie: 'Demostración de 45 segundos.',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
    {
      tipo: 'muestra_documento',
      titulo: 'Guía PDF · Página 1',
      url: 'https://cdn.iwage.co/muestra-p1.png',
      origenAssetKey: 'asset-guia-1',
    },
  ];

  const res = validateAndNormalizeShowcaseMedia(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.items.length, 3);
  assert.equal(res.items[0].tipoLabel, 'Captura de herramienta');
  assert.equal(res.items[0].orden, 1);

  assert.equal(res.items[1].proveedor, 'youtube');
  assert.equal(res.items[1].videoId, 'dQw4w9WgXcQ');
  assert.equal(res.items[1].embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  assert.equal(res.items[1].posterUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');

  assert.equal(res.items[2].origenAssetKey, 'asset-guia-1');
  assert.equal(res.items[2].orden, 3);
});

test('validateAndNormalizeShowcaseMedia rechaza URLs inseguras, videos inválidos y exceso de elementos', () => {
  const unsafeImg = validateAndNormalizeShowcaseMedia([
    { tipo: 'imagen', url: 'javascript:alert(1)', titulo: 'XSS' },
  ]);
  assert.equal(unsafeImg.ok, false);

  const unsafeVideo = validateAndNormalizeShowcaseMedia([
    { tipo: 'video', url: 'javascript:alert(1)', titulo: 'XSS Video' },
  ]);
  assert.equal(unsafeVideo.ok, false);

  const tooMany = validateAndNormalizeShowcaseMedia(
    Array.from({ length: MAX_SHOWCASE_ITEMS + 1 }, (_, idx) => ({
      tipo: 'imagen',
      url: `/uploads/img-${idx}.webp`,
    })),
  );
  assert.equal(tooMany.ok, false);

  assert.equal(
    buildShowcaseVideoEmbedUrl('vimeo', '987654321'),
    'https://player.vimeo.com/video/987654321',
  );
  assert.equal(
    buildShowcaseVideoEmbedUrl('bunny', '12345/abc-def-123'),
    'https://iframe.mediadelivery.net/embed/12345/abc-def-123',
  );
  assert.equal(SHOWCASE_MEDIA_TYPES.length, 4);
});

test('resolveResourceShowcaseMedia y projectPublicResource proyectan showcaseMedia limpio', () => {
  const recurso = {
    documentId: 'rec_1',
    slug: 'guia-acabados',
    titulo: 'Guía de acabados',
    tipo_recurso: 'guia',
    modalidad_entrega: 'descargable',
    estado_editorial: 'publicado',
    licencia_tipo: 'uso_personal_no_redistribuible',
    procedencia_json: {
      showcase_media: [
        { tipo: 'muestra_documento', url: '/uploads/p1.png', titulo: 'Página 1' },
        { tipo: 'imagen', url: 'javascript:bad()', titulo: 'Inválida descartada' },
      ],
    },
  };

  const resolved = resolveResourceShowcaseMedia(recurso);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].titulo, 'Página 1');

  const projected = projectPublicResource({ recurso });
  assert.equal(projected.showcaseMedia.length, 1);
  assert.equal(projected.showcaseMedia[0].url, '/uploads/p1.png');
});

test('Fase B: renderPdfPreviewPages genera imágenes PNG reales desde un PDF multipágina', {
  skip: POPPLER_OK ? false
    : 'Requiere el binario pdftoppm (Poppler): presente en la imagen de producción (etapa production del Dockerfile), ausente en node:26-alpine. Ejecutar con NODE26_IMAGE=negocio-formacion_app:latest para cubrirlo.',
}, async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (const num of [1, 2]) {
    const page = doc.addPage([400, 300]);
    page.drawText(`Iwage Guia Muestra Pagina ${num}`, { x: 40, y: 200, size: 18, font });
  }
  const pdfBytes = Buffer.from(await doc.save());

  const result = await renderPdfPreviewPages(pdfBytes, {
    maxPages: 3,
    dpi: 100,
    slug: 'guia-test',
  });

  assert.equal(result.ok, true, result.warning || 'renderPdfPreviewPages debe generar PNGs');
  assert.equal(result.pages.length, 2);
  assert.equal(result.pages[0].pageNumber, 1);
  assert.equal(result.pages[1].pageNumber, 2);
  assert.equal(result.pages[0].mimeType, 'image/png');
  // Firma binaria PNG (\x89PNG\r\n\x1a\n)
  assert.equal(result.pages[0].buffer.subarray(0, 4).toString('hex'), '89504e47');
  assert.equal(result.pages[1].buffer.subarray(0, 4).toString('hex'), '89504e47');
});

test('Contratos UI y Studio de galería visual + vistas previas PDF automáticas', () => {
  const showcaseAstro = read('src/components/recurso/ResourceMediaShowcase.astro');
  assert.match(showcaseAstro, /data-media-showcase/);
  assert.match(showcaseAstro, /data-showcase-play-video/);
  assert.match(showcaseAstro, /<dialog[\s\S]*id="showcase-lightbox"/);
  assert.match(showcaseAstro, /ArrowLeft/);
  assert.doesNotMatch(showcaseAstro, /\b(KH-08|EMT|LTEM)\b/);

  const detailPage = read('src/pages/p/[slug].astro');
  assert.match(detailPage, /<ResourceMediaShowcase\s+recurso=\{recurso\}\s*\/>/);

  const galeriaApi = read('src/pages/api/operacion/recursos/galeria.ts');
  assert.match(galeriaApi, /validateAndNormalizeShowcaseMedia/);
  assert.match(galeriaApi, /showcase_media/);

  const uploadApi = read('src/pages/api/operacion/recursos/activos/upload.ts');
  assert.match(uploadApi, /renderPdfPreviewPages/);
  assert.match(uploadApi, /generar_vistas_previas/);

  const studioShowcaseEditor = read('src/components/operacion/studio/StudioShowcaseEditor.astro');
  assert.match(studioShowcaseEditor, /id="form-showcase-upload-img"/);
  assert.match(studioShowcaseEditor, /id="form-showcase-add-video"/);

  const studioArchivosPanel = read('src/components/operacion/studio/StudioArchivosPanel.astro');
  assert.match(studioArchivosPanel, /name="generar_vistas_previas"/);

  const dockerfile = read('Dockerfile');
  assert.match(dockerfile, /poppler-utils/);
});
