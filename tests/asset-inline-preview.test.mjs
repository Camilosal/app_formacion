import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// Importe tolerante: si el core aún no exporta el helper, cada contrato falla como aserción legible
// en lugar de romper el archivo con un SyntaxError de import.
const storage = await import('../src/lib/private-storage.mjs');
const contentDispositionHeader = storage.contentDispositionHeader ?? (() => '');
const esPrevisualizable = storage.esPrevisualizable ?? (() => undefined);

test('un activo previsualizable se sirve inline solo cuando el cliente lo pide', () => {
  assert.match(contentDispositionHeader({ filename: 'guia.pdf', mimeType: 'application/pdf' }), /^attachment;/);
  assert.match(
    contentDispositionHeader({ filename: 'guia.pdf', mimeType: 'application/pdf', disposicion: 'inline' }),
    /^inline;/,
  );
  assert.equal(
    contentDispositionHeader({ filename: 'g.pdf', mimeType: 'application/pdf; charset=x', disposicion: 'inline' }).startsWith('inline;'),
    true,
    'los parámetros del mime no rompen la previsualización',
  );
});

test('la previsualización queda cerrada para lo que el navegador ejecutaría o no sabe renderizar', () => {
  for (const mimeType of ['image/svg+xml', 'text/html', 'application/zip', 'application/octet-stream', '']) {
    assert.match(
      contentDispositionHeader({ filename: 'a.bin', mimeType, disposicion: 'inline' }),
      /^attachment;/,
      `${mimeType} no puede servirse inline desde nuestro origen`,
    );
  }
});

test('el nombre viaja entre comillas y conserva el respaldo del sanitizer', () => {
  assert.equal(
    contentDispositionHeader({ filename: 'guia 1.pdf', mimeType: 'application/pdf' }),
    'attachment; filename="guia_1.pdf"',
  );
  assert.equal(contentDispositionHeader({ mimeType: 'application/pdf' }), 'attachment; filename="archivo.bin"');
});

test('la ficha decide si ofrece vista previa según el formato del activo', () => {
  assert.equal(esPrevisualizable('pdf'), true);
  assert.equal(esPrevisualizable('PNG'), true, 'el formato llega tal como lo editó el operador, con mayúsculas');
  assert.equal(esPrevisualizable('webp'), true);
  assert.equal(esPrevisualizable('xlsx'), false);
  assert.equal(esPrevisualizable('zip'), false);
  assert.equal(esPrevisualizable('svg'), false);
  assert.equal(esPrevisualizable(undefined), false);
  assert.equal(esPrevisualizable(''), false);
});

test('la ruta de descarga usa el helper y lee el parámetro en lugar de fijar attachment a mano', () => {
  const route = read('src/pages/api/assets/[assetKey]/download.ts');
  assert.match(route, /contentDispositionHeader/, 'la cabecera se decide en el core compartido');
  assert.match(route, /searchParams\.get\('disposicion'\)/, 'la ruta lee el parámetro de disposición');
  assert.doesNotMatch(route, /'Content-Disposition': `attachment/, 'no queda una cabecera escrita a mano');
});
