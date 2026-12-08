import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DIGEST_SCHEME,
  DIGEST_SCHEME_LEGACY,
  VERSION_CANONICALIZACION,
  canonicalBody,
  canonicalBodyV0,
  canonizarJsonSeguro,
  computeDigestV0,
  construirObjetoCanonicoSello,
  esDigestLegacyV0,
  esquemaDigest,
  normalizarTextoEditorial,
  revisionAfirmaSellada,
  sellarRevision,
  verificarSelloRevision,
  auditarSelloRevision,
} from '../src/lib/kh13-editorial-core.mjs';

/**
 * KH-13.1-R1 · Task 3 — VE-03 el digest protege la REVISIÓN ENTERA (`kh13.digest.v1`).
 *
 * Dos cosas se prueban aquí y ninguna es decorativa:
 *  1. El CONTRATO del sello: qué campos entran, qué whitespace se ignora, qué pasa con
 *     el orden de `fuentes`, cómo se ve el valor almacenado y cómo se comporta frente a
 *     la regla antigua (v0).
 *  2. La PARIDAD app ⇄ Strapi. El dueño del sello es el servidor
 *     (`strapi/src/lib/kh13-digest.ts`, regla D) y el BFF conserva una copia
 *     (`src/lib/kh13-editorial-core.mjs`) porque las dos imágenes no comparten `src/lib`.
 *     Dos sellos que difieren en un byte son dos verdades sobre la misma fila: la deriva
 *     es un defecto P0 y solo esta prueba lo impide.
 */

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');

const REV = {
  clave: 'AY-042',
  numero: 3,
  titulo: 'Sembrar café con sombra',
  resumen: 'Guía de establecimiento',
  cuerpo: '<p>Sombra al 40 %.</p>\n<table><tr><td>a</td><td>b</td></tr></table>',
  fuentes: [{ url: 'https://example.org/a', titulo: 'A' }, { url: 'https://example.org/b', titulo: 'B' }],
};

const rev = (cambios) => sellarRevision({ ...REV, ...cambios });

// ── 1. Qué entra en el sello ─────────────────────────────────────────────────

test('VE-03: mismo cuerpo con distinto TITULO sella distinto', () => {
  assert.notEqual(rev({ titulo: 'Sembrar café a pleno sol' }), rev({}));
});

test('VE-03: mismo cuerpo con distinto NUMERO sella distinto', () => {
  assert.notEqual(rev({ numero: 4 }), rev({ numero: 3 }));
});

test('VE-03: mismo cuerpo en otro ARTÍCULO (clave) sella distinto', () => {
  assert.notEqual(rev({ clave: 'AY-043' }), rev({ clave: 'AY-042' }));
  // El defecto original: dos artículos distintos con el mismo cuerpo firmaban IDÉNTICO.
  // Vector conocido del esquema antiguo (v0, cuerpo-only): no es una tautología.
  assert.equal(computeDigestV0(REV.cuerpo), '9c288fe085f4585c001cf1725ba56e0705e95f7b2772a5534110fe91c55494cc');
  assert.notEqual(rev({ clave: 'GLO-042' }), rev({ clave: 'AY-042' }));
});

test('VE-03: mismo cuerpo con distintas FUENTES sella distinto', () => {
  assert.notEqual(rev({ fuentes: [] }), rev({ fuentes: [{ url: 'https://example.org/a' }] }));
  assert.notEqual(
    rev({ fuentes: [{ url: 'https://a', titulo: 'A' }] }),
    rev({ fuentes: [{ url: 'https://a', titulo: 'B' }] }),
  );
  // `fuentes_json` se persistía crudo y quedaba fuera del hash: una fuente añadida o
  // sustituida ahora movió el sello.
  assert.notEqual(
    rev({ fuentes: { lista: ['https://a'] } }),
    rev({ fuentes: { lista: ['https://a', 'https://b'] } }),
  );
});

test('VE-03: el resumen entra en el sello y null no es cadena vacía', () => {
  assert.notEqual(rev({ resumen: '' }), rev({ resumen: null }));
  assert.notEqual(rev({ resumen: 'Otro resumen' }), rev({}));
  // Regla única documentada: `undefined` (columna ausente) equivale a `null`, no a `""`.
  assert.equal(rev({ resumen: undefined }), rev({ resumen: null }));
});

test('VE-03: el orden de un arreglo de fuentes es significado y se conserva', () => {
  assert.notEqual(
    rev({ fuentes: [{ url: 'https://a' }, { url: 'https://b' }] }),
    rev({ fuentes: [{ url: 'https://b' }, { url: 'https://a' }] }),
  );
  // …pero el orden de las CLAVES de un objeto no lo es: se ordenan recursivamente.
  assert.equal(
    rev({ fuentes: { b: 2, a: 1, anid: { z: 1, a: [{ k: 1, j: 2 }] } } }),
    rev({ fuentes: { a: 1, anid: { a: [{ j: 2, k: 1 }], z: 1 }, b: 2 } }),
  );
});

test('VE-03: el workflow NO entra en el sello (una transición legítima no lo rompe)', () => {
  const sellado = sellarRevision(REV);
  for (const cambio of [
    { estado: 'publicada' }, { es_vigente: true }, { aprobador: 'revisor' },
    { publicada_at: '2026-12-07T00:00:00.000Z' }, { motivo: 'publicar' },
    { lock_version: 9 }, { autor: 'otro' },
  ]) {
    assert.equal(sellarRevision({ ...REV, ...cambio }), sellado, `${Object.keys(cambio)[0]} no puede mover el sello`);
  }
});

// ── 2. Identidad canónica (traza con VE-01) ──────────────────────────────────

test('VE-03: AY-01 y AY-001 del mismo artículo sellan IGUAL (la grafía no bifurca el sello)', () => {
  assert.equal(
    sellarRevision({ ...REV, clave: 'AY-01' }),
    sellarRevision({ ...REV, clave: 'AY-001' }),
  );
  assert.equal(sellarRevision({ ...REV, clave: '  ay-01 ' }), sellarRevision({ ...REV, clave: 'AY-001' }));
  // Y no es que la clave se ignore: otra identidad sí mueve el sello.
  assert.notEqual(sellarRevision({ ...REV, clave: 'AY-002' }), sellarRevision({ ...REV, clave: 'AY-001' }));
});

test('VE-03: la clave puede venir de la relación populada (fila de Strapi)', () => {
  const conRelacion = { ...REV, articulo: { clave: 'AY-001' } };
  delete conRelacion.clave;
  assert.equal(sellarRevision(conRelacion), sellarRevision({ ...REV, clave: 'AY-001' }));
  const conAttributes = { ...conRelacion, articulo: { attributes: { clave: 'AY-01' } } };
  assert.equal(sellarRevision(conAttributes), sellarRevision({ ...REV, clave: 'AY-001' }));
});

test('VE-03: una clave que no es identificador editorial NO se sella (falla cerrado)', () => {
  for (const basura of ['AY-1', 'AY-0001', 'ZZ-001', 'sin-guion', '', null, undefined]) {
    assert.throws(
      () => sellarRevision({ ...REV, clave: basura }),
      (err) => err.code === 'identidad_no_canonica',
      `la clave ${JSON.stringify(basura)} no puede producir un sello`,
    );
  }
});

// ── 3. Whitespace que no destruye significado ────────────────────────────────

test('VE-03: CRLF fuera de verbatim NO cambia el sello; los espacios duros SÍ lo cambian (v2)', () => {
  const base = sellarRevision(REV);
  // CRLF → \n fuera de verbatim: sigue siendo igual.
  assert.equal(sellarRevision({ ...REV, cuerpo: REV.cuerpo.replace(/\n/g, '\r\n') }), base);
  // Las líneas en blanco extra fuera de verbatim se colapsan: igual.
  assert.equal(sellarRevision({ ...REV, cuerpo: `\n\n${REV.cuerpo}\n\n\n\n` }), sellarRevision({ ...REV, cuerpo: `\n\n${REV.cuerpo}\n\n` }));
});

test('VE-03 (v2): cuatro casos que la regla v1 confundía ahora sellan DISTINTO', () => {
  // (1) Dos espacios al final de línea = salto duro (<br> en CommonMark).
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: 'line1  \nline2' }),
    sellarRevision({ ...REV, cuerpo: 'line1\nline2' }),
    'dos espacios al final de línea son <br> y no deben colapsar',
  );
  // (2) Cuatro espacios al inicio = bloque de código en Markdown.
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: '    foo' }),
    sellarRevision({ ...REV, cuerpo: 'foo' }),
    'cuatro espacios al inicio son bloque de código',
  );
  // (3) Líneas en blanco dentro de <pre> son contenido.
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: '<pre>a\n\n\n\nb</pre>' }),
    sellarRevision({ ...REV, cuerpo: '<pre>a\n\n\nb</pre>' }),
    'las líneas en blanco dentro de <pre> son contenido verbatim',
  );
  // (4) NBSP, BOM, tabulador, U+2028 NO se recortan en los bordes.
  for (const [desc, texto] of [
    ['NBSP', '\u00a0text'],
    ['BOM', '\ufefftext'],
    ['tab', '\tfoo'],
    ['U+2028', '\u2028text'],
  ]) {
    assert.notEqual(
      sellarRevision({ ...REV, cuerpo: texto }),
      sellarRevision({ ...REV, cuerpo: 'text' }),
      `${desc} al inicio no debe recortarse`,
    );
  }
});

test('VE-03: lo que cambia dentro de <pre> o de una cerca de código SÍ cambia el sello', () => {
  const pre = '<pre>if (a  ===  b) {\n\treturn;  \n}</pre>';
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: pre }),
    sellarRevision({ ...REV, cuerpo: pre.replace('a  ===  b', 'a === b') }),
    'colapsar espacios altera el código mostrado',
  );
  const cerca = '```js\nconst  x = 1;\n```';
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: cerca }),
    sellarRevision({ ...REV, cuerpo: cerca.replace('const  x', 'const x') }),
  );
  // Tabla alineada: la regla antigua convertía las celdas en un churro de espacios sueltos.
  assert.notEqual(
    sellarRevision({ ...REV, cuerpo: '| a   | b   |' }),
    sellarRevision({ ...REV, cuerpo: '| a | b |' }),
  );
});

test('VE-03: la normalización v2 es idempotente y preserva espacios significativos', () => {
  const una = normalizarTextoEditorial('a\r\nb   \n\n\n\n\n\nc  ');
  const dos = normalizarTextoEditorial(una);
  assert.equal(una, dos, 'normalizar dos veces no mueve nada');
  // v2: espacios al final de línea se conservan, líneas en blanco colapsan a 2, \r\n→\n.
  assert.equal(una, 'a\nb   \n\n\nc  ', 'v2 conserva espacios duros y colapsa líneas en blanco');
  // v2: la indentación inicial se conserva (cuatro espacios = código).
  assert.equal(canonicalBody('  x \t\n y  '), '  x \t\n y  ');
  // El recorte final es solo de saltos de línea.
  assert.equal(normalizarTextoEditorial('foo\n\n\n'), 'foo');
  assert.equal(normalizarTextoEditorial('\n\nfoo'), '\n\nfoo');
});

test('VE-03: la regla antigua (v0) sigue disponible solo para trazabilidad', () => {
  assert.equal(canonicalBodyV0('a   b\n\nc'), 'a b c');
  assert.equal(computeDigestV0('a   b\n\nc'), computeDigestV0('a b c'));
  assert.equal(esquemaDigest(computeDigestV0('a b c')), 'v0');
  assert.equal(esDigestLegacyV0(computeDigestV0('a b c')), true);
});

// ── 4. Esquema auto-descriptivo y legado ─────────────────────────────────────

test('VE-03: el valor del sello lleva la etiqueta del esquema', () => {
  const v = sellarRevision(REV);
  assert.match(v, /^kh13\.digest\.v1:[0-9a-f]{64}$/);
  assert.equal(DIGEST_SCHEME, 'kh13.digest.v1');
  assert.equal(DIGEST_SCHEME_LEGACY, 'kh13.digest.v0');
  assert.equal(VERSION_CANONICALIZACION, 2);
  assert.equal(construirObjetoCanonicoSello(REV).version_canonicalizacion, 2);
});

test('VE-03: un sello v1 NUNCA se acepta como coincidencia v0 ni viceversa', () => {
  const cuerpo = REV.cuerpo;
  const v0 = computeDigestV0(cuerpo);
  const v1 = sellarRevision(REV);
  assert.notEqual(v0, v1);
  // Fila con digest v0 almacenado: se reconoce como legado y se rechaza, no se re-firma.
  const veredicto = verificarSelloRevision({ ...REV, digest: v0 });
  assert.equal(veredicto.ok, false);
  assert.equal(veredicto.esquema, 'v0');
  assert.equal(veredicto.code, 'digest_legacy_v0');
  // Digest de un formato inexistente (p. ej. basura o un futuro v2 sin registrar).
  assert.equal(verificarSelloRevision({ ...REV, digest: 'd-v1' }).code, 'digest_invalido');
  assert.equal(verificarSelloRevision({ ...REV, digest: 'kh13.digest.v2:' + '0'.repeat(64) }).code, 'digest_invalido');
  // Sin digest pero publicada: afirma estar sellada y no hay nada que verificar.
  assert.equal(verificarSelloRevision({ ...REV, estado: 'publicada', digest: null }).code, 'digest_ausente');
  assert.equal(revisionAfirmaSellada({ ...REV, estado: 'publicada', digest: null }), true);
  assert.equal(revisionAfirmaSellada({ ...REV, estado: 'borrador', digest: null }), false);
  assert.equal(revisionAfirmaSellada({ ...REV, estado: 'borrador', digest: v1 }), true);
});

test('VE-03: verificar recalcula y distingue consistente de inconsistente', () => {
  const sellado = sellarRevision(REV);
  assert.equal(verificarSelloRevision({ ...REV, digest: sellado }).ok, true);
  assert.equal(verificarSelloRevision({ ...REV, digest: sellado }).code, 'v1_verificado');
  for (const campo of ['titulo', 'resumen', 'cuerpo']) {
    assert.equal(
      verificarSelloRevision({ ...REV, [campo]: REV[campo] + ' X', digest: sellado }).code,
      'digest_inconsistente',
      `una edición de ${campo} sobre fila sellada debe detectarse`,
    );
  }
  assert.equal(verificarSelloRevision({ ...REV, fuentes: [], digest: sellado }).code, 'digest_inconsistente');
  assert.equal(verificarSelloRevision({ ...REV, numero: 99, digest: sellado }).code, 'digest_inconsistente');
  assert.equal(verificarSelloRevision({ ...REV, clave: 'AY-099', digest: sellado }).code, 'digest_inconsistente');
});

test('VE-03: reportar el sello no lo muta (predicado de Studio, informativo)', () => {
  const sellado = sellarRevision(REV);
  assert.deepEqual(auditarSelloRevision({ ...REV, digest: sellado }), {
    esquema: 'v1', verificado: true, code: 'v1_verificado',
  });
  assert.equal(auditarSelloRevision({ ...REV, estado: 'borrador', digest: null }).verificado, null);
  assert.equal(auditarSelloRevision({ ...REV, estado: 'publicada', digest: computeDigestV0('otro') }).verificado, false);
});

// ── 5. Fuentes inestables: fallar cerrado ────────────────────────────────────

test('VE-03: fuentes no serializables de forma estable NO se sellan', () => {
  const casos = [
    [[undefined], 'agujero undefined dentro de un arreglo'],
    [Number.NaN, 'NaN'],
    [Infinity, 'Infinity'],
    [new Date('2026-01-01'), 'Date'],
    [() => 1, 'función'],
    [Symbol('s'), 'symbol'],
    [10n, 'bigint'],
  ];
  for (const [fuentes, porQué] of casos) {
    assert.throws(
      () => sellarRevision({ ...REV, fuentes }),
      (err) => typeof err.code === 'string' && /fuentes_inestables|numero_invalido/.test(err.code),
      `${porQué} debe rechazarse, no hashearse en silencio`,
    );
  }
  const ciclico = { a: 1 };
  ciclico.self = ciclico;
  assert.throws(() => sellarRevision({ ...REV, fuentes: ciclico }), /cíclica/);
  // Un numero no entero tampoco: el sello no puede adividar la serie de la revisión.
  assert.throws(() => sellarRevision({ ...REV, numero: 1.5 }), (err) => err.code === 'numero_invalido');
  assert.throws(() => sellarRevision({ ...REV, numero: null }), (err) => err.code === 'numero_invalido');
  // v2: un número más allá de Number.MAX_SAFE_INTEGER se rechaza (colisión de sellos).
  assert.throws(() => sellarRevision({ ...REV, numero: 100000000000000000001 }), (err) => err.code === 'numero_invalido');
  assert.throws(() => sellarRevision({ ...REV, numero: '100000000000000000001' }), (err) => err.code === 'numero_invalido');
  // …pero '7' y 7 son el mismo entero (no es un valor ambiguo).
  assert.equal(sellarRevision({ ...REV, numero: '7' }), sellarRevision({ ...REV, numero: 7 }));
  // Escalares JSON válidos en la raíz sí son sellables (el campo es `json` en el esquema).
  assert.equal(esquemaDigest(sellarRevision({ ...REV, fuentes: 'una fuente suelta' })), 'v1');
  assert.equal(canonizarJsonSeguro(null), 'null');
});

// ── 6. Paridad app ⇄ Strapi ──────────────────────────────────────────────────

let strapiMod = null;
let strapiError = null;
try {
  // El árbol de Strapi compila aparte; Node 22.18+ hace type-stripping de .ts erasable.
  strapiMod = await import('../strapi/src/lib/kh13-digest.ts');
} catch (err) {
  strapiError = err;
}

test('paridad: la copia de Strapi carga para poder compararla', () => {
  assert.equal(
    strapiError,
    null,
    `no se pudo importar strapi/src/lib/kh13-digest.ts (${strapiError?.message}); `
      + 'la paridad app/Strapi deja de estar vigilada y eso es un defecto, no un skip',
  );
  assert.equal(typeof strapiMod.sellarRevision, 'function');
});

/** Corpus difícil: unicode (NFC y NFD), vacíos, <pre>, fuentes anidadas, cuerpos largos. */
function corpusSello() {
  const largo = '<p>ñáü </p>'.repeat(20000);
  const nfc = 'café ñ';
  const nfd = 'café ñ';
  const fuentesAnidadas = {
    zeta: [3, { b: 2, a: [null, true, 1.5, 'x\u0000y'] }, 'fin'],
    alpha: { unico: { deep: { mas: [{ k: 'v' }] } } },
  };
  return [
    { nombre: 'base', fila: { ...REV } },
    { nombre: 'todo vacío', fila: { clave: 'AY-001', numero: 1, titulo: '', resumen: '', cuerpo: '', fuentes: [] } },
    { nombre: 'todo null', fila: { clave: 'AY-001', numero: 1, titulo: null, resumen: null, cuerpo: null, fuentes: null } },
    { nombre: 'unicode NFC', fila: { ...REV, titulo: nfc, cuerpo: `<p>${nfc}</p>` } },
    { nombre: 'unicode NFD', fila: { ...REV, titulo: nfd, cuerpo: `<p>${nfd}</p>` } },
    { nombre: 'emoji y combinadores', fila: { ...REV, cuerpo: '🌱 café\u0301 ‍ fin' } },
    { nombre: 'bloque pre', fila: { ...REV, cuerpo: '<pre>  fila 1\t\n    fila 2   \n</pre>' } },
    { nombre: 'cerca de código', fila: { ...REV, cuerpo: '```c\nif (a  <  b) { return; }\n```' } },
    { nombre: 'tabla', fila: { ...REV, cuerpo: '| a   | b   |\n|-----|-----|\n| 1   | 2   |' } },
    { nombre: 'fuentes anidadas', fila: { ...REV, fuentes: fuentesAnidadas } },
    { nombre: 'fuentes escalares', fila: { ...REV, fuentes: ['a', 1, true, null, { z: 1, a: 2 }] } },
    { nombre: 'cuerpo muy largo', fila: { ...REV, cuerpo: largo } },
    { nombre: 'crlf y colas', fila: { ...REV, cuerpo: 'a  \r\nb\r\n\r\n\r\n\r\nc\t\r\n' } },
    { nombre: 'clave de dos dígitos', fila: { ...REV, clave: 'GLO-07' } },
    { nombre: 'clave con espacios', fila: { ...REV, clave: '  glo-07  ' } },
    { nombre: 'numero como cadena', fila: { ...REV, numero: '12' } },
    { nombre: 'clave en relación', fila: { clave: undefined, articulo: { clave: 'CF-01' }, numero: 2, titulo: 'T', resumen: 'R', cuerpo: 'C', fuentes: { a: 1 } } },
  ];
}

test('paridad: app y Strapi producen el MISMO digest byte a byte en todo el corpus', (t) => {
  assert.equal(strapiError, null, `copia de Strapi no cargable: ${strapiError?.message}`);
  let comparadas = 0;
  for (const { nombre, fila } of corpusSello()) {
    const app = sellarRevision(fila);
    const serv = strapiMod.sellarRevision(fila);
    assert.equal(app, serv, `divergencia app/Strapi en el caso "${nombre}"`);
    assert.match(app, /^kh13\.digest\.v1:[0-9a-f]{64}$/, `el caso "${nombre}" no produjo un v1`);
    comparadas += 1;
  }
  assert.ok(comparadas >= 16, `corpus de paridad demasiado pequeño: ${comparadas}`);
  t.diagnostic(`filas comparadas app⇄Strapi: ${comparadas}`);
});

test('paridad: app y Strapi canonizan el JSON y el whitespace igual', () => {
  assert.equal(strapiError, null, `copia de Strapi no cargable: ${strapiError?.message}`);
  const valores = [
    null, '', 'a\r\nb', [], [1, [2, { b: 1, a: 2 }]], { z: { y: [1, 'ñ'] }, a: null },
    { 'ß': 1, 'ss': 2, '\u0001': 3, 'é': 4 }, [true, false, 0, -0, 1e21],
  ];
  for (const v of valores) {
    assert.equal(canonizarJsonSeguro(v), strapiMod.canonizarJsonSeguro(v), JSON.stringify(v)?.slice(0, 40));
  }
  const textos = ['  a   b \n\n c ', 'a\r\nb  \n\n\n\n\nc', '<pre> x\t\n y </pre>', '', null, undefined, 42];
  for (const s of textos) {
    assert.equal(normalizarTextoEditorial(s), strapiMod.normalizarTextoEditorial(s), String(s));
  }
});

test('paridad: app y Strapi fallan cerrado con los MISMOS códigos', () => {
  assert.equal(strapiError, null, `copia de Strapi no cargable: ${strapiError?.message}`);
  const casos = [
    ['identidad_no_canonica', { ...REV, clave: 'AY-1' }],
    ['numero_invalido', { ...REV, numero: 1.5 }],
    ['fuentes_inestables', { ...REV, fuentes: [undefined] }],
    ['fuentes_inestables', { ...REV, fuentes: new Date('2026-01-01') }],
  ];
  for (const [code, fila] of casos) {
    assert.throws(() => sellarRevision(fila), (err) => err.code === code, `app: ${code}`);
    assert.throws(() => strapiMod.sellarRevision(fila), (err) => err.code === code, `strapi: ${code}`);
  }
  // Y los veredictos de verificación coinciden en lo estructural (ok, esquema, code);
  // la cadena de error puede diferir en redacción sin que sea un defecto de paridad.
  for (const digest of [sellarRevision(REV), computeDigestV0(REV.cuerpo), 'basura', null]) {
    const a = verificarSelloRevision({ ...REV, digest });
    const s = strapiMod.verificarSelloRevision({ ...REV, digest });
    assert.equal(a.ok, s.ok, `ok divergente para ${String(digest).slice(0, 24)}`);
    assert.equal(a.esquema, s.esquema, `esquema divergente para ${String(digest).slice(0, 24)}`);
    assert.equal(a.code, s.code, `code divergente para ${String(digest).slice(0, 24)}`);
  }
  // Cuando el sello no es RECALCULABLE (fila con identidad o serie ilegibles pero digest con
  // forma de v1), las dos copias deben dar el mismo veredicto de rechazo: la app distingue el
  // error por `instanceof` y Strapi por `name`; esta prueba congela que eso no cambie el código.
  const conFormaV1 = `kh13.digest.v1:${'0'.repeat(64)}`;
  for (const fila of [
    { ...REV, clave: 'AY-1', digest: conFormaV1 },
    { ...REV, numero: null, digest: conFormaV1 },
    { ...REV, fuentes: [undefined], digest: conFormaV1 },
  ]) {
    const a = verificarSelloRevision(fila);
    const s = strapiMod.verificarSelloRevision(fila);
    assert.equal(a.ok, s.ok, `ok divergente al recalcular ${JSON.stringify(fila).slice(0, 60)}`);
    assert.equal(a.code, s.code, `code divergente al recalcular ${JSON.stringify(fila).slice(0, 60)}`);
  }
});

test('paridad: los literales de las dos copias son idénticos (guarda estática)', () => {
  const appSrc = leer('src/lib/kh13-editorial-core.mjs');
  const strapiSrc = leer('strapi/src/lib/kh13-digest.ts');
  const literal = (src, nombre) => (src.match(new RegExp(`const ${nombre} = (\\/[^\\n]*?\\/);`)) || [])[1];
  assert.equal(literal(strapiSrc, 'RE_DIGEST_V1'), literal(appSrc, 'RE_DIGEST_V1'), 'la regex del esquema v1 divergió entre copias');
  assert.equal(literal(strapiSrc, 'RE_HEX64'), literal(appSrc, 'RE_HEX64'), 'la regex del esquema v0 divergió entre copias');
  assert.equal(literal(strapiSrc, 'CLAVE_RE'), literal(leer('src/lib/kh13-editorial-taxonomia.mjs'), 'CLAVE_RE'),
    'la regla de identidad canónica del sello divergió del validador (VE-01)');
  assert.match(strapiSrc, /const FAMILIA_POR_PREFIJO[\s\S]*AY: 'ayuda'[\s\S]*GLO: 'glosario'[\s\S]*CF: 'politica'/);
  assert.ok(strapiSrc.includes("'kh13.digest.v1'") && appSrc.includes("'kh13.digest.v1'"), 'la etiqueta del esquema debe ser el mismo literal');
  assert.ok(!/computeDigest\b/.test(leer('src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts')),
    'la ruta de transición no puede volver a sellar con la función de un solo campo');
});
