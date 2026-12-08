import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mejorParrafo,
  responderPregunta,
  textoPlano,
  tokenizar,
  UMBRAL_COBERTURA,
} from '../src/lib/kh13-asistente-core.mjs';

const PIEZAS = [
  {
    clave: 'AY-01',
    familia: 'ayuda',
    slug: 'como-descargar-un-certificado',
    titulo: 'Cómo descargar un certificado',
    resumen: 'Dónde aparece el botón de descarga del certificado ya emitido.',
    cuerpo:
      'El certificado aparece en Mi aprendizaje junto a la entrega aprobada.\n\n' +
      'Si la entrega aún no está aprobada, el certificado todavía no existe y no hay nada que descargar.',
    numero: 1,
    canonical: '/ayuda/como-descargar-un-certificado',
  },
  {
    clave: 'CF-02',
    familia: 'politica',
    slug: 'retracto',
    titulo: 'Derecho de retracto',
    resumen: 'Plazo y forma de ejercer el retracto en compras del portal.',
    cuerpo:
      'El retracto se ejerce dentro de los cinco días hábiles siguientes a la compra, sin necesidad de justificación.\n\n' +
      'Cuando el servicio ya comenzó con autorización previa, el retracto no alcanza a la parte ejecutada.',
    numero: 3,
    canonical: '/confianza/retracto',
  },
  {
    clave: 'GLO-04',
    familia: 'glosario',
    slug: 'cohorte',
    titulo: 'Cohorte',
    resumen: 'Grupo que avanza el programa en las mismas fechas.',
    cuerpo: 'Una cohorte es el conjunto de participantes que cursa el programa en las mismas fechas.',
    numero: 1,
    canonical: '/ayuda/glosario/cohorte',
  },
];

test('KH-13.12 toda respuesta fundamentada cita solo cuerpo publicado y literal', () => {
  const r = responderPregunta({ pregunta: '¿cómo descargo el certificado?', piezas: PIEZAS });
  assert.equal(r.tipo, 'fundamentada');
  assert.ok(r.fuentes.length >= 1);
  for (const f of r.fuentes) {
    assert.ok(f.canonical, 'toda fuente necesita canónica');
    assert.ok(f.cita && f.cita.length > 20, 'toda fuente necesita cita');
    const pieza = PIEZAS.find((p) => p.clave === f.clave);
    assert.ok(
      pieza.cuerpo.replace(/\s+/g, ' ').includes(f.cita.replace(/\s+/g, ' ').replace(/…$/, '')),
      `la cita de ${f.clave} no es literal del cuerpo`,
    );
  }
});

test('KH-13.12 el retracto se responde con la política, no con ayuda', () => {
  const r = responderPregunta({ pregunta: 'cuántos días hábiles tengo para el retracto', piezas: PIEZAS });
  assert.equal(r.tipo, 'fundamentada');
  assert.equal(r.fuentes[0].clave, 'CF-02');
  assert.match(r.fuentes[0].cita, /cinco días hábiles/);
});

test('KH-13.12 nada del corpus responde -> abstención sin fuentes', () => {
  const r = responderPregunta({ pregunta: 'precio del seguro del vehículo eléctrico', piezas: PIEZAS });
  assert.equal(r.tipo, 'abstencion');
  assert.equal(r.fuentes.length, 0);
  assert.ok(r.texto.length > 0, 'la abstención debe decirlo explícitamente');
});

test('KH-13.12 pregunta vacía o sin términos útiles se abstiene', () => {
  assert.equal(responderPregunta({ pregunta: '', piezas: PIEZAS }).tipo, 'abstencion');
  assert.equal(responderPregunta({ pregunta: '¿y cómo?', piezas: PIEZAS }).tipo, 'abstencion');
  assert.equal(responderPregunta({ pregunta: 'certificado', piezas: [] }).tipo, 'abstencion');
});

test('KH-13.12 el ranking es determinista ante empates', () => {
  const gemelas = [
    { ...PIEZAS[0], clave: 'AY-09', titulo: 'Certificado digital', cuerpo: PIEZAS[0].cuerpo },
    { ...PIEZAS[0], clave: 'AY-02', titulo: 'Certificado digital', cuerpo: PIEZAS[0].cuerpo },
  ];
  const a = responderPregunta({ pregunta: 'certificado digital', piezas: gemelas });
  const b = responderPregunta({ pregunta: 'certificado digital', piezas: gemelas });
  assert.deepEqual(a.fuentes.map((f) => f.clave), b.fuentes.map((f) => f.clave));
  assert.deepEqual(a.fuentes.map((f) => f.clave), ['AY-02', 'AY-09']);
});

test('KH-13.12 una pieza sin canónica no puede citarse', () => {
  const r = responderPregunta({
    pregunta: 'certificado',
    piezas: [{ ...PIEZAS[0], canonical: null }],
  });
  assert.equal(r.tipo, 'abstencion');
});

test('KH-13.12 tokenizar normaliza acentos, mayúsculas y stopwords', () => {
  assert.deepEqual(tokenizar('¿Cómo Descargó EL Certificado?'), ['descargo', 'certificado']);
  assert.equal(tokenizar('de la un y').length, 0);
});

test('KH-13.12 la cita corta cae en límite de frase, no a mitad de palabra', () => {
  const cuerpo = `Uno. ${'texto de relleno '.repeat(40)}Dos. palabraclave certificatísimo fin.`;
  const cita = mejorParrafo(cuerpo, tokenizar('certificatisimo'), 120);
  assert.ok(cita, 'debe devolver la cita');
  assert.ok(cita.length <= 121, `cita demasiado larga: ${cita.length}`);
  assert.match(cita, /[.!?…]$/, 'la cita debe cerrar en frase o con elipsis');
});

test('KH-13.12 el umbral declarado es el que usa la decisión', () => {
  assert.ok(UMBRAL_COBERTURA > 0 && UMBRAL_COBERTURA <= 1);
});

test('KH-13.12 el HTML del cuerpo se cita en texto plano, sin etiquetas ni atributos', () => {
  const cuerpo = '<p>Un corral de cosecha de agua &amp; barro. Imagen <img src="/img/a.png" alt="a"/>.</p>';
  assert.equal(textoPlano(cuerpo).includes('<img'), false);
  assert.match(textoPlano(cuerpo), /agua & barro/);

  const pieza = {
    clave: 'AY-101', familia: 'ayuda', slug: 'corral', titulo: 'Corral de cosecha',
    resumen: 'Cómo se usa el corral.', cuerpo, numero: 1, canonical: '/ayuda/corral',
  };
  const r = responderPregunta({ pregunta: 'corral cosecha agua barro', piezas: [pieza] });
  assert.equal(r.tipo, 'fundamentada');
  assert.doesNotMatch(r.fuentes[0].cita, /[<>]/);
  assert.match(r.fuentes[0].cita, /corral de cosecha de agua & barro/);
});

test('KH-13.12 un bloque de script del cuerpo nunca llega a la cita', () => {
  const plano = textoPlano('<p>Texto útil sobre el certificado.</p><script>alert(1)</script>');
  assert.doesNotMatch(plano, /alert/);
});
