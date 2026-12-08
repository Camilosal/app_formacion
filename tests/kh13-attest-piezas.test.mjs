import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { construirAttest, ESQUEMA_ATTEST } from '../scripts/kh13-attest-piezas.mjs';

// KH-13.10 — el attest por pieza es evidencia de cierre, así que se verifica como propiedad del
// repositorio: el artefacto commitado tiene que ser exactamente lo que producen las entradas
// rastreadas. Si alguien edita el corpus, los fixtures o el volcado del núcleo sin regenerarlo,
// falla aquí y no en la lectura del acta.
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVO_ARTEFACTO = join(RAIZ, 'docs/kh-13/attest/attest-piezas.json');

const commitado = readFileSync(ARCHIVO_ARTEFACTO, 'utf8');
const attest = construirAttest();

const CLAVES_CORPUS = (() => {
  const fixtures = JSON.parse(readFileSync(join(RAIZ, 'docs/kh-13/importacion/articulos.json'), 'utf8'));
  return fixtures.map((a) => a.clave).sort();
})();

describe('KH-13.10 — attest estructurado por pieza', () => {
  it('el artefacto commitado coincide con lo que producen las entradas rastreadas', () => {
    assert.equal(
      commitado,
      `${JSON.stringify(attest, null, 2)}\n`,
      'docs/kh-13/attest/attest-piezas.json está derivado: ejecute `node scripts/kh13-attest-piezas.mjs`',
    );
    assert.equal(attest.esquema, ESQUEMA_ATTEST);
  });

  it('cubre una pieza por clave del corpus, sin duplicados ni huecos', () => {
    const claves = attest.piezas.map((p) => p.clave);
    assert.deepEqual(claves, CLAVES_CORPUS, 'las piezas no coinciden con el inventario de artículos');
    assert.equal(new Set(claves).size, 169, 'el attest debe tener 169 piezas únicas');
    const porFamilia = attest.piezas.reduce((acc, p) => ({ ...acc, [p.familia]: (acc[p.familia] || 0) + 1 }), {});
    assert.deepEqual(porFamilia, { ayuda: 107, glosario: 35, institucional: 15, politica: 12 });
    for (const p of attest.piezas) {
      assert.match(p.archivo, /^docs\/kh-13\/contenidos\/[a-z]+\/[A-Z]{2,3}-\d{2,3}-.+\.md$/, `${p.clave}: archivo de corpus inexistente`);
      assert.equal(p.archivo_sha256?.length, 64, `${p.clave}: sin hash del archivo de origen`);
    }
  });

  it('cada pieza declara las dieciséis reglas con el vocabulario cerrado y sus motivos', () => {
    for (const p of attest.piezas) {
      assert.deepEqual(Object.keys(p.reglas).sort(), [...attest.reglas].sort(), `${p.clave}: conjunto de reglas incompleto`);
      for (const [regla, resultado] of Object.entries(p.reglas)) {
        assert.ok(
          ['PASS', 'PARCIAL', 'FALLA', 'NA'].includes(resultado),
          `${p.clave}.${regla}: resultado fuera de vocabulario (${resultado})`,
        );
        if (resultado !== 'PASS' && resultado !== 'NA') {
          assert.ok(
            p.motivos.some((m) => m.startsWith(`${regla}:`)),
            `${p.clave}.${regla} no es PASS y no tiene motivo`,
          );
        }
      }
      assert.ok(['PASS', 'PARCIAL', 'FALLA', 'NA'].includes(p.estado_attest), `${p.clave}: estado_attest inválido`);
    }
  });

  it('la integridad del contenido y la vigencia son duras: 169 sellos reproducibles', () => {
    const resumen = attest.resumen;
    assert.equal(resumen.totales.sellos_reproducibles, 169, 'hay piezas cuyo sello no se recalcula desde el repositorio');
    assert.equal(resumen.totales.vigentes_publicadas, 169, 'hay piezas sin revisión publicada y vigente en el núcleo');
    assert.equal(resumen.totales.selladas_v1, 169, 'hay piezas con digest que no es kh13.digest.v1');
    for (const regla of ['identidad_registrada', 'clave_y_familia', 'slug_conforme', 'ruta_canonica', 'titulo_coherente', 'contenido_no_vacio', 'sello_reproducible', 'vigencia_única', 'trazabilidad_de_ejecucion']) {
      assert.deepEqual(resumen.por_regla[regla], { PASS: 169 }, `${regla} no está limpia`);
    }
    for (const p of attest.piezas) {
      assert.equal(p.nucleo.esquema_digest, 'v1', `${p.clave}: digest fuera de v1`);
      assert.equal(p.sello_recalculado, p.nucleo.digest, `${p.clave}: el sello del repositorio no es el del núcleo`);
    }
  });

  it('reconcilia el inventario de la matriz contra el corpus y reporta lo que falta', () => {
    const r = attest.resumen.reconciliacion_inventario;
    assert.deepEqual(r.piezas_sin_fila_en_matriz, [], 'toda pieza producida debe tener fila en la matriz');
    assert.deepEqual(r.solo_en_matriz, ['INS-13'], 'INS-13 está declarada en la matriz y no se produjo');
    assert.equal(attest.resumen.totales.inventario_declarado, 169);
    const huerfanas = attest.piezas.filter((p) => !p.inventario);
    assert.equal(huerfanas.length, 0);
    for (const p of huerfanas) assert.equal(p.reglas.inventario_declarado, 'FALLA', `${p.clave}: sin fila en la matriz y sin FALLA`);
  });

  it('no deja pasar una regla dura disfrazada de NA y mantiene cero rutas duplicadas', () => {
    const na = [];
    for (const p of attest.piezas) {
      for (const [regla, resultado] of Object.entries(p.reglas)) if (resultado === 'NA') na.push(`${p.clave}.${regla}`);
    }
    assert.ok(na.every((k) => k.endsWith('.ruta_declarada_coherente') || k.endsWith('.criterio_aceptacion_declarado')), `NA usado fuera de las columnas que la matriz no declara: ${na.filter((k) => !k.endsWith('.ruta_declarada_coherente') && !k.endsWith('.criterio_aceptacion_declarado')).join(', ')}`);
    // Defecto 10 cerrado: la matriz declara la canónica del núcleo y las rutas legadas responden 301.
    // Si vuelve una divergencia, esta guarda la nombra en vez de registrarse como estado esperado.
    const choques = attest.piezas.filter((p) => p.reglas.ruta_declarada_coherente === 'FALLA').map((p) => p.clave);
    assert.deepEqual(choques, [], 'piezas cuya ruta declarada en la matriz no coincide con la que sirve el núcleo');
  });

  it('el artefacto no publica rutas locales, credenciales ni valores de entorno', () => {
    for (const patron of [/\/home\//, /\/tmp\//, /STRAPI_API_TOKEN/i, /DATABASE_URL\s*=/i, /Bearer [A-Za-z0-9._-]+/, /postgres(ql)?:\/\//]) {
      assert.ok(!patron.test(commitado), `el artefacto contiene un valor que no debe publicarse (${patron})`);
    }
  });

  it('el resumen cuadra con las piezas que describe', () => {
    const { resumen } = attest;
    assert.equal(resumen.piezas, 169);
    const sumados = Object.values(resumen.por_estado_attest).reduce((a, b) => a + b, 0);
    assert.equal(sumados, 169, 'por_estado_attest no suma el total de piezas');
    assert.equal(resumen.totales.no_pass.length + (resumen.por_estado_attest.PASS || 0), 169);
    assert.equal(
      resumen.piezas,
      Object.values(resumen.por_familia).reduce((a, b) => a + b, 0),
      'por_familia no cubre todas las piezas',
    );
    for (const p of attest.piezas) {
      if (p.estado_attest === 'PASS') continue;
      assert.ok(resumen.totales.no_pass.includes(p.clave), `${p.clave} no es PASS y falta en totales.no_pass`);
    }
  });
});
