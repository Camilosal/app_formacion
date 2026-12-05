import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

const ficha = await import('../src/lib/ficha-derivaciones.mjs').catch(() => ({}));
const derivarFicha = ficha.derivarFicha ?? (() => ({}));
const precioFicha = ficha.precioFicha ?? (() => '');
const tieneAcceso = ficha.tieneAcceso ?? (() => false);
const activoDescargable = ficha.activoDescargable ?? (() => 'INEXISTENTE');
const primeraLeccion = ficha.primeraLeccion ?? (() => 'INEXISTENTE');

// Un nombre llamado sin import se resuelve en runtime y derriba la página: se comprueba aquí, que es
// donde falla antes de llegar al navegador.
const NOMBRES_CORE = ['derivarFicha', 'precioFicha', 'tieneAcceso', 'versionesAccesibles', 'activoDescargable', 'primeraLeccion'];
function nombresSinImportar(fuente) {
  return NOMBRES_CORE.filter(
    (nombre) =>
      new RegExp(`\\b${nombre}\\s*\\(`).test(fuente) &&
      !new RegExp(`import[^;]*\\b${nombre}\\b[^;]*from[^;]*ficha-derivaciones`, 's').test(fuente),
  );
}

// La ficha se compone de varios paneles que leen el mismo recurso. Si cada panel vuelve a derivar,
// basta una reglilla cambiada en uno para que el precio o el CTA se contradigan en pantalla.
test('las banderas de la ficha se derivan de la presentación y la modalidad', () => {
  const descargable = derivarFicha({ presentacion: 'descargable' });
  assert.equal(descargable.isDownloadable, true);
  assert.equal(descargable.isEvent, false);
  assert.equal(descargable.isAcademic, false);

  const evento = derivarFicha({ presentacion: 'evento', modalidadEntrega: 'online' });
  assert.equal(evento.isEvent, true);
  assert.equal(evento.isPresencial, true, 'un evento siempre se presencia');

  assert.equal(derivarFicha({ presentacion: 'academico', modalidadEntrega: 'hibrido' }).isPresencial, true);
  assert.equal(derivarFicha({ presentacion: 'academico', modalidadEntrega: 'online' }).isPresencial, false);
  assert.equal(derivarFicha({ presentacion: 'academico' }).isAcademic, true);
});

test('la oferta principal y su carácter gratuito se deciden una sola vez', () => {
  const conOfertas = derivarFicha({
    ofertas: [{ codigo: 'A' }, { codigo: 'B', esGratuita: true }],
    ofertaPrincipalCodigo: 'B',
  });
  assert.equal(conOfertas.primaryOffer.codigo, 'B');
  assert.equal(conOfertas.isFreeOffer, true);

  // Sin código principal gana la primera, como siempre hizo el panel.
  assert.equal(derivarFicha({ ofertas: [{ codigo: 'A' }, { codigo: 'B' }] }).primaryOffer.codigo, 'A');
  assert.equal(derivarFicha({}).primaryOffer, null, 'sin ofertas no hay oferta fantasma');
  assert.deepEqual(derivarFicha({ ofertas: null }).offers, [], 'unas ofertas nulas no rompen la ficha');

  assert.equal(derivarFicha({ condicionAcceso: 'gratuito' }).isFreeOffer, true);
  assert.equal(derivarFicha({ ofertas: [{ codigo: 'A' }], condicionAcceso: 'pagado' }).isFreeOffer, false);
});

test('el importe se formatea en un único punto y con la moneda del recurso', () => {
  assert.equal(precioFicha({ precioCop: 70000 }), '$70.000 COP');
  assert.equal(precioFicha({ precioCop: 70000, moneda: 'USD' }), '$70.000 USD');
  assert.equal(precioFicha({ precioCop: 0 }), '$0 COP', 'precio cero no se anuncia como gratuito');
  assert.equal(precioFicha({ condicionAcceso: 'gratuito' }), 'Acceso gratuito');
  assert.equal(precioFicha({ ofertas: [{ esGratuita: true }] }), 'Acceso gratuito');
  assert.equal(precioFicha({ disponibilidadLabel: 'Cupos agotados' }), 'Cupos agotados');
});

test('el acceso vigente se decide igual en el panel y en el diálogo de inscripción', () => {
  assert.equal(tieneAcceso({ accesoVigente: true }, null), true);
  assert.equal(tieneAcceso(null, { documentId: '1' }), true);
  assert.equal(tieneAcceso({}, null), false);
  assert.equal(tieneAcceso(null, null), false);
});

test('el asset descargable y la primera lección salen de una sola lectura de la biblioteca', () => {
  const versiones = [{ activos: [{ nombre: 'sin enlace' }] }, { activos: [{ downloadUrl: '/f', nombre: 'gua' }] }];
  assert.equal(activoDescargable(versiones).downloadUrl, '/f');
  assert.equal(activoDescargable(null), null, 'sin versiones no hay descarga fantasma');
  assert.equal(activoDescargable([]), null);

  assert.equal(primeraLeccion([{ lecciones: [{ slug: 'l1' }] }, { lecciones: [{ slug: 'l2' }] }]).slug, 'l1');
  assert.equal(primeraLeccion([{ nombre: 'sin lecciones' }]), null);
  assert.equal(primeraLeccion(null), null);
});

test('ningún sitio de la ficha vuelve a derivar el recurso por su cuenta', () => {
  // Cinco archivos leían el mismo recurso y sacaban la misma conclusión por separado. La regla no es
  // estética: si una reglilla cambia en uno, el precio y el CTA se contradicen en la misma pantalla.
  const sitios = [
    'src/components/recurso/ResourceAccessPanel.astro',
    'src/components/recurso/ResourceEnrollmentDialog.astro',
    'src/components/recurso/ResourceContents.astro',
    'src/components/recurso/ResourceHero.astro',
    'src/components/recurso/ResourceVersions.astro',
    'src/pages/p/[slug].astro',
  ];
  const firmas = [
    [/recurso\.presentacion ===/, 'decide la presentación en local'],
    [/recurso\.modalidadEntrega ===/, 'decide la modalidad en local'],
    [/toLocaleString\('es-CO'\)/, 'formatea el importe en local'],
    [/activeGrantEntry\??\.accesoVigente\s*(\|\||&&)\s*!?\s*matricula/, 'deduce el acceso en local'],
    [/Array\.isArray\(activeGrantEntry/, 'recorre las versiones accesibles en local'],
    [/\.flatMap\(\(version: any\) => version\.activos/, 'busca la descarga en local'],
    [/\.flatMap\(\(module: any\) => module\.lecciones/, 'toma la primera lección en local'],
  ];
  for (const rel of sitios) {
    const fuente = read(rel);
    assert.match(fuente, /lib\/ficha-derivaciones\.mjs/, `${rel} debe apoyarse en el core de la ficha`);
    for (const [firma, motivo] of firmas) {
      assert.doesNotMatch(fuente, firma, `${rel} vuelve a ${motivo}`);
    }
    assert.deepEqual(nombresSinImportar(fuente), [], `${rel} usa una derivación que no importa`);
  }
});

test('el guard de importaciones detecta un uso sin traer del core', () => {
  // Costó un 500 en la ficha: un panel usaba derivarFicha sin importarlo, y ningún test de fuente
  // lo veía. La muestra prueba que la comprobación tiene dientes antes de confiar en ella.
  assert.deepEqual(
    nombresSinImportar("import { tieneAcceso } from '../../lib/ficha-derivaciones.mjs';\nconst a = derivarFicha(r); tieneAcceso(g, m);"),
    ['derivarFicha'],
    'usar sin importar se reporta',
  );
  assert.deepEqual(nombresSinImportar('const a = 1;'), [], 'un archivo que no llama al core no se marca');
});
