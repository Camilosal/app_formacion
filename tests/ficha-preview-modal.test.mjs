import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const readSiExiste = (path) => (existsSync(new URL(`../${path}`, import.meta.url)) ? read(path) : '');

const preview = await import('../src/lib/ui-preview.mjs').catch(() => ({}));
const urlEmbebida = preview.urlEmbebida ?? (() => undefined);
const urlPreviaActivo = preview.urlPreviaActivo ?? (() => undefined);

test('las direcciones de vista previa agregan sus parámetros sin duplicar ni inventar destinos', () => {
  assert.equal(urlEmbebida('/aula/programa/leccion'), '/aula/programa/leccion?embed=1');
  assert.equal(
    urlEmbebida('/aula/programa/leccion?acceso=requerido'),
    '/aula/programa/leccion?acceso=requerido&embed=1',
  );
  assert.equal(urlEmbebida('/aula/programa/leccion?embed=1'), '/aula/programa/leccion?embed=1', 'no se duplica el modo embebido');
  assert.equal(urlEmbebida(''), '', 'sin destino no se inventa una url');

  assert.equal(urlPreviaActivo('/api/assets/abc/download'), '/api/assets/abc/download?disposicion=inline');
  assert.equal(urlPreviaActivo('/api/assets/abc/download?v=2'), '/api/assets/abc/download?v=2&disposicion=inline');
  assert.equal(urlPreviaActivo(''), '');
});

test('las lecciones de vista previa se abren sobre la ficha y las ya desbloqueadas siguen navegando al aula', () => {
  const contenidos = read('src/components/recurso/ResourceContents.astro');
  assert.match(contenidos, /data-preview-src=\{/, 'la lección de preview es un botón que abre el modal');
  assert.match(contenidos, /urlEmbebida\(/, 'el destino embebido se construye en el core compartido');
  assert.match(contenidos, /data-preview-kind="leccion"/, 'el modal sabe qué pie de página mostrar');
  assert.match(contenidos, /leccion\.es_preview_gratis && aulaUrl/, 'la marca de vista previa es lo que activa el gatillo');
  assert.match(contenidos, /abrenModal \? <button[\s\S]{0,300}data-preview-src=\{urlEmbebida\(aulaUrl\)\}/, 'el gatillo construye su destino con el helper compartido');
  assert.match(contenidos, /<a href=\{aulaUrl\}/, 'las lecciones con derecho siguen navegando al aula completa');
});

test('los entregables previsualizables ofrecen vista previa y conservan la descarga', () => {
  const contenidos = read('src/components/recurso/ResourceContents.astro');
  assert.match(contenidos, /esPrevisualizable\(/, 'solo los formatos que el navegador renderiza se previsualizan');
  assert.match(contenidos, /urlPreviaActivo\(/, 'la vista previa pide la respuesta inline');
  assert.match(contenidos, /data-preview-kind="archivo"/, 'el pie del modal ofrece descargar, no inscribirse');
  assert.match(contenidos, /data-preview-open=\{activo\.downloadUrl\}/, 'la descarga directa sigue disponible desde el modal');
});

test('el modal de vista previa existe y se comporta como diálogo accesible', () => {
  const modal = readSiExiste('src/components/recurso/ResourcePreviewDialog.astro');
  assert.match(modal, /<dialog id="preview-modal"/, 'usa el mismo mecanismo nativo que el diálogo de inscripción');
  assert.match(modal, /aria-labelledby="preview-modal-title"/);
  assert.match(modal, /id="close-preview-modal"[^>]*aria-label="Cerrar vista previa"/, 'el cierre se nombra solo');
  assert.match(modal, /typeof dialog\.showModal === 'function'/, 'degrada si el navegador no trae showModal');
  assert.match(modal, /document\.querySelectorAll\('\[data-preview-src\]'\)/, 'los gatillos viven en el contenido, no en el modal');
  assert.match(modal, /about:blank/, 'al cerrar se suelta el marco para detener video y telemetría');
  assert.match(modal, /previousFocus\?\.focus\(\)/, 'el foco vuelve al botón que abrió la vista previa');
  assert.match(modal, /data-open-enroll-modal/, 'el pie encadena el diálogo de inscripción existente');
  assert.match(modal, /<iframe/, 'el contenido real se muestra dentro del modal');
});

test('la ficha compone el modal una sola vez', () => {
  const page = read('src/pages/p/[slug].astro');
  assert.match(page, /<ResourcePreviewDialog/, 'la ruta monta el modal de vista previa');
  assert.equal((page.match(/<ResourcePreviewDialog/g) || []).length, 1);
});

test('el modo embebido oculta el andamiaje del portal y los banners del aula', () => {
  const layout = read('src/components/PortalLayout.astro');
  assert.match(layout, /searchParams\.get\('embed'\)/, 'el layout reconoce el modo embebido');
  assert.match(layout, /data-embed=/, 'lo marca en el documento para poder ocultar el andamiaje');

  const frame = read('src/components/shells/ShellFrame.astro');
  assert.equal((frame.match(/ui-shell-chrome/g) || []).length >= 2, true, 'header y footer se marcan como andamiaje');

  const css = read('src/styles/components.css');
  assert.match(css, /body\[data-embed="1"\][^{]*\{[^}]*display:\s*none/, 'en modo embebido el andamiaje no se pinta');

  const aula = read('src/pages/aula/[programa]/[leccion].astro');
  assert.match(aula, /searchParams\.get\('embed'\)/, 'el aula también reconoce el modo embebido');
  assert.match(aula, /!isEmbed && !matricula && !isOperator && leccionActual\.es_preview_gratis/, 'el banner de preview no se repite dentro del modal');
});
