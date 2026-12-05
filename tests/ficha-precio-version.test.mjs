import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const core = await import('../src/lib/kh-catalog-core.mjs');
const etiquetaDisponibilidad = core.etiquetaDisponibilidad;

test('la etiqueta de disponibilidad describe el estado y solo pinta la cifra cuando se le pide', () => {
  assert.equal(
    etiquetaDisponibilidad({ adquirible: true, condicionAcceso: 'pago', precioCop: 70000, moneda: 'COP' }).texto,
    '$70.000 COP',
  );
  assert.equal(
    etiquetaDisponibilidad({ adquirible: true, condicionAcceso: 'pago', precioCop: 70000, moneda: 'COP', soloEstado: true }).texto,
    'Disponible',
    'el hero y el encabezado de la tarjeta no pueden repetir la cifra del precio',
  );
  assert.equal(
    etiquetaDisponibilidad({ adquirible: true, condicionAcceso: 'suscripcion', precioCop: 39000, soloEstado: true }).texto,
    'Incluido en suscripción',
  );
  assert.equal(
    etiquetaDisponibilidad({ adquirible: true, condicionAcceso: 'gratuito' }).texto,
    'Acceso gratuito',
    'gratuito nunca depende de la cifra',
  );
});

test('la etiqueta conserva los avisos de disponibilidad y su tono', () => {
  assert.deepEqual(
    etiquetaDisponibilidad({ adquirible: false, disponibilidad: 'proximamente', disponibilidadLabel: 'Próximamente' }),
    { texto: 'Próximamente', tono: 'neutral' },
  );
  assert.deepEqual(
    etiquetaDisponibilidad({ adquirible: false, disponibilidad: 'temporalmente_no_disponible', disponibilidadLabel: 'Temporalmente no disponible' }),
    { texto: 'No disponible', tono: 'danger' },
  );
  assert.deepEqual(
    etiquetaDisponibilidad({ adquirible: false, disponibilidad: 'en_preparacion', disponibilidadLabel: '' }),
    { texto: 'En preparación', tono: 'warning' },
  );
  assert.equal(etiquetaDisponibilidad({ adquirible: true, condicionAcceso: 'pago', precioCop: 70000 }).tono, 'success');
});

test('el hero de la ficha muestra estado sin cifra y deja de pintar la versión', () => {
  const hero = read('src/components/recurso/ResourceHero.astro');
  assert.match(hero, /<AvailabilityBadge[^>]*soloEstado/, 'el badge del hero se construye con soloEstado');
  assert.doesNotMatch(hero, /versionVigente\?*\.semver/, 'la versión no va en la cabecera del recurso');
});

test('la tarjeta de acceso pinta la cifra una sola vez y el badge solo avisa cuando no se puede adquirir', () => {
  const panel = read('src/components/recurso/ResourceAccessPanel.astro');
  // El importe se formatea en el core de la ficha; lo que tiene que seguir siendo único es que el
  // panel lo pinte una sola vez y con ese único formateador.
  assert.equal((panel.match(/precioFicha\(/g) || []).length, 1, 'la tarjeta usa el único formateador de importe');
  assert.equal((panel.match(/\{price\}/g) || []).length, 1, 'la cifra aparece solo en la línea grande de la tarjeta');
  assert.doesNotMatch(panel, /Number\(recurso\.precioCop\)\.toLocaleString/, 'el panel no vuelve a formatear el precio por su cuenta');
  assert.doesNotMatch(panel, /<AvailabilityBadge[^>]*precioCop=/, 'el badge de la tarjeta no lleva precio que repetir');
  assert.match(panel, /!recurso\.adquirible[\s\S]{0,260}<AvailabilityBadge/, 'el badge del encabezado aparece únicamente como aviso');
  assert.match(panel, /<AvailabilityBadge[^>]*soloEstado/, 'el aviso tampoco repite la cifra');
});

test('la galería y el bloque de entregables no muestran la versión', () => {
  const tarjeta = read('src/components/recurso/ResourceCard.astro');
  assert.doesNotMatch(tarjeta, /versionVigente\?*\.semver/, 'la tarjeta de la galería no pinta v1.0.0');
  assert.match(tarjeta, /<AvailabilityBadge/, 'la tarjeta de galería sí conserva su etiqueta de precio para comparar');

  const contenidos = read('src/components/recurso/ResourceContents.astro');
  assert.doesNotMatch(contenidos, /versionVigente\?*\.semver/, 'Contenido y entregables no usa la versión como adorno del título');
});

test('la versión sigue viviendo donde aporta información', () => {
  const versiones = read('src/components/recurso/ResourceVersions.astro');
  assert.match(versiones, /versionVigente\?*\.notasCambio|version\.semver/, 'la tarjeta de versiones conserva la información de versión');
});
