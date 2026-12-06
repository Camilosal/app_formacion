import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const readSiExiste = (path) => (existsSync(new URL(`../${path}`, import.meta.url)) ? read(path) : '');

const share = await import('../src/lib/ui-share.mjs').catch(() => ({}));
const urlCanonica = share.urlCanonica ?? (() => undefined);
const urlEstacion = share.urlEstacion ?? (() => undefined);
const enlacesCompartir = share.enlacesCompartir ?? (() => undefined);

test('las direcciones de compartir salen de la base sin duplicar barras ni rutas', () => {
  assert.equal(urlCanonica({ appPublicUrl: 'https://formacion.iwage.co/', slug: 'cafe-cata' }), 'https://formacion.iwage.co/p/cafe-cata');
  assert.equal(urlEstacion({ appPublicUrl: 'https://formacion.iwage.co', slug: 'cafe-cata' }), 'https://formacion.iwage.co/go/cafe-cata');
  assert.equal(urlCanonica({ appPublicUrl: 'https://formacion.iwage.co', slug: 'café cata' }), 'https://formacion.iwage.co/p/caf%C3%A9%20cata', 'el slug viaja codificado');
  assert.equal(urlCanonica({ appPublicUrl: '', slug: 'x' }), '', 'sin base pública no se inventa un destino');
  assert.equal(urlEstacion({ appPublicUrl: 'https://formacion.iwage.co', slug: '' }), '');
});

test('los enlaces de compartir apuntan a la ficha canónica y no al QR de la misma página', () => {
  const enlaces = enlacesCompartir({ appPublicUrl: 'https://formacion.iwage.co', slug: 'meli-curso', titulo: 'Curso de Meliponas' });
  assert.equal(enlaces.destino, 'https://formacion.iwage.co/p/meli-curso');
  assert.match(enlaces.whatsapp, /^https:\/\/wa\.me\/\?text=/);
  assert.ok(decodeURIComponent(enlaces.whatsapp).includes('https://formacion.iwage.co/p/meli-curso'), 'whatsapp lleva el enlace a la ficha');
  assert.ok(decodeURIComponent(enlaces.whatsapp).startsWith('https://wa.me/?text=Curso de Meliponas'), 'whatsapp lleva el título');
  assert.match(enlaces.correo, /^mailto:\?subject=Curso%20de%20Meliponas&body=/, 'el asunto va codificado antes del cuerpo');
  assert.match(enlaces.x, /^https:\/\/x\.com\/intent\/tweet\?text=/);
  assert.ok(decodeURIComponent(enlaces.x).includes('url=https://formacion.iwage.co/p/meli-curso'), 'X recibe la ficha como url');

  const sinTitulo = enlacesCompartir({ appPublicUrl: 'https://formacion.iwage.co', slug: 'meli-curso' });
  assert.equal(decodeURIComponent(sinTitulo.whatsapp), 'https://wa.me/?text=https://formacion.iwage.co/p/meli-curso', 'sin título no se manda un texto vacío');
  assert.equal(enlacesCompartir({ appPublicUrl: '', slug: 'meli-curso' }), null, 'sin destino no hay tarjeta de compartir');
});

test('la tarjeta de compartir ofrece un botón simple que abre un único modal con enlace, canales y QR', () => {
  const panel = readSiExiste('src/components/recurso/ResourceSharePanel.astro');
  assert.match(panel, /enlacesCompartir\(/, 'los destinos salen del core compartido');
  assert.match(panel, /urlEstacion\(/, 'el QR sigue codificando el enlace corto de estación');
  assert.match(panel, /id="open-share-modal"/, 'la barra lateral solo expone un botón compacto para abrir el modal');
  assert.match(panel, /<dialog[\s\S]*id="share-modal"/, 'todas las opciones de compartir y el QR viven en un único modal');
  assert.match(panel, /data-share-copy/, 'copiar el enlace vive dentro del modal');
  assert.match(panel, /aria-live=/, 'el resultado de copiar se anuncia');
  assert.match(panel, /href=\{enlaces\.whatsapp\}/);
  assert.match(panel, /href=\{enlaces\.correo\}/);
  assert.match(panel, /href=\{enlaces\.x\}/);
  assert.match(panel, /rel="noopener noreferrer"/, 'los destinos externos abren sin acceso a la ventana del portal');
  assert.match(panel, /typeof dialog\.showModal === 'function'/, 'degrada si el navegador no trae showModal');
  assert.match(panel, /download=/, 'el QR se puede llevar impreso a la estación');
});

test('el QR suelto de la barra lateral desaparece y Favoritos queda arriba de Compartir', () => {
  const panel = read('src/components/recurso/ResourceAccessPanel.astro');
  assert.doesNotMatch(panel, /Acceso directo QR/, 'la tarjeta de acceso ya no publica un QR que lleva a la misma página');

  const ficha = read('src/pages/p/[slug].astro');
  assert.match(ficha, /<ResourceSharePanel/, 'la ficha compone la tarjeta de compartir');
  assert.equal((ficha.match(/<ResourceSharePanel/g) || []).length, 1);

  const favPos = ficha.indexOf('<ResourceCollectionsPanel');
  const sharePos = ficha.indexOf('<ResourceSharePanel');
  assert.ok(favPos > 0 && sharePos > 0 && favPos < sharePos, 'Favoritos aparece encima de Compartir recurso');
});

test('el enlace corto de estación sigue existiendo para el QR', () => {
  const go = read('src/pages/go/[slug].astro');
  assert.match(go, /origen=qr/, '/go/ conserva su destino telemetry para lecturas de campo');
});
