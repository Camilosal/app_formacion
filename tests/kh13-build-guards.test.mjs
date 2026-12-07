import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

// Lectura estática del bootstrap y del Dockerfile: no se exige strapi/dist (puede no existir en CI).
const bootstrap = read('strapi/src/index.ts');
const dockerfile = read('strapi/Dockerfile');

// Cada sentencia del array ddlStatements es una plantilla que termina en backtick.
const sentenciasDDL = (bootstrap.match(/CREATE (?:UNIQUE )?INDEX[\s\S]*?`/g) ?? []).map((s) => s.replace(/`$/, ''));
const sentenciaDe = (nombre) => sentenciasDDL.find((sql) => sql.includes(nombre));

// Índices que RH-13-08 añade para que PG sostenga lo que hoy solo garantizan los lifecycles.
const INDICES_KH13 = [
  {
    nombre: 'ux_articulos_editoriales_clave',
    coleccion: 'articulos_editoriales',
    columnas: ['clave'],
    fuente: 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:12',
  },
  {
    nombre: 'uq_revisiones_articulo_numero',
    coleccion: 'revisiones_articulo',
    columnas: ['articulo_document_id', 'numero'],
    fuente: 'assertNumeroUnico en strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts',
  },
  {
    nombre: 'uq_revisiones_articulo_unica_vigente',
    coleccion: 'revisiones_articulo',
    columnas: ['articulo_document_id'],
    fuente: 'assertUnicaVigente en strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts',
  },
];

// Colecciones de KH-13 vigiladas por la guarda de unique inerte. Los content-types antiguos también
// declaran unique sin DDL (p. ej. activo-conocimiento.asset_key); corregirlos es otro ciclo, así que
// el chequeo se limita deliberadamente a las dos colecciones de KH-13.
const COLECCIONES_KH13 = [
  ['articulos_editoriales', 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json'],
  ['revisiones_articulo', 'strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json'],
];

test('RH-13-07: el Dockerfile copia los JSON y después afirma que dist/src/components quedó completo', () => {
  assert.match(dockerfile, /find \. -name "schema\.json"/, 'falta el cp de schema.json (línea 15)');
  assert.match(dockerfile, /find components -type f -name "\*\.json"/, 'falta el cp de components (línea 16)');

  const ordenCpComponents = dockerfile.indexOf('find components -type f');
  const ordenGuarda = dockerfile.search(/^RUN src_count=/m);
  assert.ok(ordenGuarda > ordenCpComponents, 'la aserción de componentes debe ir después de los cp');
  assert.match(dockerfile, /find src\/components -type f -name "\*\.json"/);
  assert.match(dockerfile, /find dist\/src\/components -type f -name "\*\.json"/);
  assert.match(dockerfile, /\[ "\$src_count" -gt 0 \]/, 'la guarda debe rechazar un src/components vacío');
  assert.match(dockerfile, /\[ "\$src_count" -eq "\$dist_count" \]/, 'la guarda debe exigir conteos iguales');
});

test('RH-13-08: los tres índices UNIQUE de KH-13 están en el array ddlStatements del bootstrap', () => {
  for (const { nombre, coleccion, columnas } of INDICES_KH13) {
    const sql = sentenciaDe(nombre);
    assert.ok(sql, `${nombre} no aparece en ddlStatements (${coleccion})`);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS/, `${nombre} debe ser UNIQUE e idempotente`);
    assert.match(sql, new RegExp(`ON\\s+${coleccion}\\s*\\(`), `${nombre} no apunta a ${coleccion}`);

    const lista = sql.slice(sql.indexOf('(') + 1, sql.indexOf(')'));
    for (const columna of columnas) {
      assert.match(lista, new RegExp(`\\b${columna}\\b`), `${nombre} no indexa ${columna}`);
    }
    // Parcial sobre las columnas nullable: replica el WHERE ... IS NOT NULL de los vecinos KH-02.
    assert.match(sql, /WHERE[\s\S]*IS NOT NULL/, `${nombre} debe ser parcial (WHERE ... IS NOT NULL)`);
  }

  const vigente = sentenciaDe('uq_revisiones_articulo_unica_vigente') ?? '';
  assert.match(vigente, /es_vigente = true/, 'la vigente debe restringirse a es_vigente = true, como uq_versiones_recurso_unica_vigente');
});

test('RH-13-08: la columna indexada en revisiones_articulo es la que consultan lifecycles y controlador', () => {
  const schema = readJson('strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json');
  // articulo_document_id es un atributo string denormalizado; la relación `articulo` vive en su link
  // table, no en una columna _document_id de revisiones_articulo. El índice debe nombrar la columna real.
  assert.equal(schema.attributes.articulo_document_id.type, 'string');
  const lifecycles = read('strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts');
  assert.match(lifecycles, /where:\s*\{\s*articulo_document_id:/);
  const controller = read('strapi/src/api/revision-articulo/controllers/revision-articulo.ts');
  assert.match(controller, /trx\('revisiones_articulo'\)/);
  assert.match(controller, /articulo_document_id/);
});

test('RH-13-10: el bootstrap concede promoverVigenteArticulo a los tokens custom con la acción base', () => {
  assert.match(bootstrap, /baseAction:\s*'api::revision-articulo\.revision-articulo\.update'/);
  assert.match(bootstrap, /customAction:\s*'api::revision-articulo\.revision-articulo\.promoverVigenteArticulo'/);

  // El UID concedido debe ser el que Strapi deriva de la ruta propia; si se renombra, esta prueba avisa.
  const ruta = read('strapi/src/api/revision-articulo/routes/custom-revision-articulo.ts');
  assert.match(ruta, /path:\s*'\/revisiones-articulo\/promover-vigente'/);
  assert.match(ruta, /handler:\s*'api::revision-articulo\.revision-articulo\.promoverVigenteArticulo'/);
});

test('RH-13-07: ningún unique declarado en KH-13 queda inerte sin su índice crudo', () => {
  for (const [coleccion, rutaSchema] of COLECCIONES_KH13) {
    const schema = readJson(rutaSchema);
    assert.equal(schema.collectionName, coleccion, `${rutaSchema} cambió de collectionName`);

    for (const [atributo, definicion] of Object.entries(schema.attributes)) {
      if (definicion?.unique !== true) continue;
      // Regla de Strapi v5: columna = snake_case del nombre de atributo (attribute-naming.js).
      const columna = atributo.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
      const cubierto = sentenciasDDL.some(
        (sql) => new RegExp(`ON\\s+${coleccion}\\s*\\([^)]*\\b${columna}\\b`).test(sql),
      );
      assert.ok(cubierto, `${coleccion}.${atributo} declara unique:true sin índice UNIQUE en ddlStatements (unique inerte)`);
    }
  }
});
