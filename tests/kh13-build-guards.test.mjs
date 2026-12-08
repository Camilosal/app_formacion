import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { declaraIndice } from '../scripts/kh13-verify-gate-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

// Lectura estática del bootstrap y del Dockerfile: no se exige strapi/dist (puede no existir en CI).
const bootstrap = read('strapi/src/index.ts');
const dockerfile = read('strapi/Dockerfile');

// El array ddlStatements es la única fuente de DDL. Se recorta el fichero hasta él antes de
// cosechar, para que un `CREATE … INDEX` escrito fuera del array (en un comentario, en otro
// bucle, en código muerto) no pueda dejar la suite verde sin ejecutar nada.
const inicioDdl = bootstrap.indexOf('const ddlStatements');
const cierreDdl = inicioDdl < 0 ? -1 : bootstrap.indexOf('\n    ];', inicioDdl);
assert.ok(inicioDdl >= 0 && cierreDdl > inicioDdl, 'no se encontró el array ddlStatements en strapi/src/index.ts');
const zonaDdl = bootstrap.slice(inicioDdl, cierreDdl);

// Cada sentencia del array es una plantilla que termina en backtick. N8: el nombre se busca como
// IDENTIFICADOR completo (declaraIndice), no por substring — con substring, renombrar el DDL a
// `uq_revisiones_articulo_numero_v2` dejaba la guarda verde porque el nombre viejo sigue dentro
// del nuevo (mutación M3 de la re-revisión de 17c3f8f). La misma función usa el verificador de
// despliegue, para que las dos guardas no discrepen.
const sentenciasDDL = (zonaDdl.match(/CREATE (?:UNIQUE )?INDEX[\s\S]*?`/g) ?? []).map((s) => s.replace(/`$/, ''));
const sentenciaDe = (nombre) => sentenciasDDL.find((sql) => declaraIndice(sql, nombre));

// Regla de nombre físico de Strapi v5: columna = snake_case del nombre de atributo
// (@strapi/database/dist/metadata/attribute-naming.js:26-30, aplicado en schema/schema.js:91-93).
// Las columnas del DDL se DERIVAN del esquema, nunca se pinean: si alguien renombra `numero` o
// `es_vigente`, la columna física cambia, el `CREATE INDEX` queda apuntando a una columna
// inexistente y el try/catch del bootstrap lo traga en un warn (strapi/src/index.ts:88-94) —
// exactamente la clase de no-op silencioso que RH-13-07 abrió. Esta función vuelve ese caso rojo.
function columnaFisica(esquema, atributo) {
  assert.ok(
    esquema?.attributes?.[atributo],
    `el esquema de ${esquema?.collectionName || '?'} ya no declara el atributo "${atributo}": `
      + 'las columnas de los índices KH-13 se derivan de él, actualiza la deriva (no pinees la columna)',
  );
  return atributo.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

// Colecciones KH-13 y su esquema. Un solo sitio para las dos guardas que leen atributos.
const ESQUEMAS_KH13 = {
  articulos_editoriales: 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json',
  revisiones_articulo: 'strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json',
};
const esquemaDe = (coleccion) => {
  const ruta = ESQUEMAS_KH13[coleccion];
  assert.ok(ruta, `la colección ${coleccion} no está registrada en ESQUEMAS_KH13`);
  return readJson(ruta);
};

// Índices que RH-13-08 añade para que PG sostenga lo que hoy solo garantizan los lifecycles.
// `atributos` son NOMBRES DE ATRIBUTO del esquema (no columnas): la columna se deriva arriba.
// `predicado` son los atributos que el `WHERE … IS NOT NULL` debe nombrar (los mismos que
// consultan assertNumeroUnico/assertUnicaVigente: los nullable cuya ausencia el índice excluye).
const INDICES_KH13 = [
  {
    nombre: 'ux_articulos_editoriales_clave',
    coleccion: 'articulos_editoriales',
    atributos: ['clave'],
    predicado: ['clave'],
    fuente: 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:12',
  },
  {
    // VE-01 (KH-13.1-R1): identidad canónica (AY-01 == AY-001). La columna la mantiene
    // el lifecycle; el índice es su garantia en PG.
    nombre: 'ux_articulos_editoriales_clave_canonica',
    coleccion: 'articulos_editoriales',
    atributos: ['clave_canonica'],
    predicado: ['clave_canonica'],
    fuente: 'beforeCreate en strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts',
  },
  {
    nombre: 'uq_revisiones_articulo_numero',
    coleccion: 'revisiones_articulo',
    atributos: ['articulo_document_id', 'numero'],
    predicado: ['articulo_document_id'],
    fuente: 'assertNumeroUnico en strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts',
  },
  {
    nombre: 'uq_revisiones_articulo_unica_vigente',
    coleccion: 'revisiones_articulo',
    atributos: ['articulo_document_id'],
    predicado: ['articulo_document_id'],
    fuente: 'assertUnicaVigente en strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts',
    // El predicado de vigencia se deriva del atributo booleano, no de la literal
    // `es_vigente = true`: un rename dejaría el DDL en no-op y la guarda debe verlo.
    atributoVigente: 'es_vigente',
  },
];

// Colecciones de KH-13 vigiladas por la guarda de unique inerte. Los content-types antiguos también
// declaran unique sin DDL (p. ej. activo-conocimiento.asset_key); corregirlos es otro ciclo, así que
// el chequeo se limita deliberadamente a las dos colecciones de KH-13.
const COLECCIONES_KH13 = Object.entries(ESQUEMAS_KH13);

test('RH-13-07: el Dockerfile copia los JSON y después afirma que dist/src/components quedó completo', () => {
  assert.match(dockerfile, /find \. -name "schema\.json"/, 'falta el cp de schema.json (línea 15)');
  assert.match(dockerfile, /find components -type f -name "\*\.json"/, 'falta el cp de components (línea 16)');

  const ordenCpComponents = dockerfile.indexOf('find components -type f');
  const ordenGuarda = dockerfile.search(/^RUN src_list=/m);
  assert.ok(ordenGuarda > ordenCpComponents && ordenGuarda > 0, 'la aserción de componentes debe ir después de los cp');
  // Comparación por IDENTIFICADORES (listas relativas ordenadas), no por conteo: un fichero
  // renombrado conserva el conteo y cambia el UID del componente (@strapi/core/dist/loaders/
  // components.js:26), que es el caso que la guarda vieja dejaba pasar (laboratorio §6.2).
  assert.match(
    dockerfile,
    /src_list=\$\(cd src\/components && find \. -name '\*\.json' \| sort\)/,
    'la guarda debe derivar la lista ordenada de src/components',
  );
  assert.match(
    dockerfile,
    /dist_list=\$\(cd dist\/src\/components 2>\/dev\/null && find \. -name '\*\.json' \| sort\)/,
    'la guarda debe derivar la lista ordenada de dist/src/components sin abortar si falta',
  );
  assert.match(dockerfile, /\[ -n "\$src_list" \]/, 'la guarda debe rechazar un src/components vacío');
  assert.match(
    dockerfile,
    /\[ "\$src_list" = "\$dist_list" \]/,
    'la guarda debe exigir que las dos listas coincidan elemento a elemento',
  );
  assert.doesNotMatch(
    dockerfile,
    /\[ "\$src_count" -eq "\$dist_count" \]/,
    'la guarda no puede volver a ser una comparación de conteos',
  );
});

test('RH-13-08: los índices UNIQUE de KH-13 están en el array ddlStatements del bootstrap', () => {
  for (const { nombre, coleccion, atributos, predicado, atributoVigente } of INDICES_KH13) {
    const esquema = esquemaDe(coleccion);
    const sql = sentenciaDe(nombre);
    assert.ok(sql, `${nombre} no aparece en ddlStatements (${coleccion})`);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS/, `${nombre} debe ser UNIQUE e idempotente`);
    assert.match(sql, new RegExp(`ON\\s+${coleccion}\\s*\\(`), `${nombre} no apunta a ${coleccion}`);

    // Columnas derivadas del esquema (no pineadas): si el atributo cambió de nombre, la columna
    // física cambió con él y el DDL tiene que nombrarla o esto falla.
    const columnas = atributos.map((atributo) => columnaFisica(esquema, atributo));
    const lista = sql.slice(sql.indexOf('(') + 1, sql.indexOf(')'));
    for (const columna of columnas) {
      assert.match(lista, new RegExp(`\\b${columna}\\b`), `${nombre} no indexa ${columna} (atributo derivado de ${coleccion})`);
    }
    // Parcial sobre las columnas nullable: replica el WHERE ... IS NOT NULL de los vecinos KH-02,
    // con las columnas igualmente derivadas del esquema.
    assert.match(sql, /WHERE[\s\S]*IS NOT NULL/, `${nombre} debe ser parcial (WHERE ... IS NOT NULL)`);
    const zonaWhere = sql.slice(sql.indexOf('WHERE'));
    for (const atributo of predicado) {
      const columna = columnaFisica(esquema, atributo);
      assert.match(
        zonaWhere,
        new RegExp(`\\(?\\b${columna}\\b IS NOT NULL`),
        `${nombre} no hace el índice parcial sobre ${columna} (atributo ${atributo} de ${coleccion})`,
      );
    }
    if (atributoVigente) {
      assert.equal(esquema.attributes[atributoVigente].type, 'boolean', `${coleccion}.${atributoVigente} dejó de ser booleano`);
      const columnaVigente = columnaFisica(esquema, atributoVigente);
      assert.match(
        zonaWhere,
        new RegExp(`${columnaVigente}\\s*=\\s*true`),
        `la vigente debe restringirse a ${columnaVigente} = true, como uq_versiones_recurso_unica_vigente`,
      );
    }
  }
});

test('RH-13-08: la columna indexada en revisiones_articulo es la que consultan lifecycles y controlador', () => {
  const esquema = esquemaDe('revisiones_articulo');
  // articulo_document_id es un atributo string denormalizado; la relación `articulo` vive en su link
  // table, no en una columna _document_id de revisiones_articulo. El índice debe nombrar la columna real.
  assert.equal(columnaFisica(esquema, 'articulo_document_id'), 'articulo_document_id');
  assert.equal(esquema.attributes.articulo_document_id.type, 'string');
  const columnaArticulo = columnaFisica(esquema, 'articulo_document_id');
  const lifecycles = read('strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts');
  assert.match(lifecycles, new RegExp(`where:\\s*\\{\\s*${columnaArticulo}:`));
  const controller = read('strapi/src/api/revision-articulo/controllers/revision-articulo.ts');
  assert.match(controller, /trx\('revisiones_articulo'\)/);
  assert.match(controller, new RegExp(`\\b${columnaArticulo}\\b`));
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
      // Regla de Strapi v5: columna = snake_case del nombre de atributo (attribute-naming.js),
      // en el único helper de la suite para que las dos guardas no discrepen.
      const columna = columnaFisica(schema, atributo);
      const cubierto = sentenciasDDL.some(
        (sql) => new RegExp(`ON\\s+${coleccion}\\s*\\([^)]*\\b${columna}\\b`).test(sql),
      );
      assert.ok(cubierto, `${coleccion}.${atributo} declara unique:true sin índice UNIQUE en ddlStatements (unique inerte)`);
    }
  }
});

// VE-01 (KH-13.1-R1): validador, lifecycle de Strapi y bootstrap forman UNA sola regla.
// Strapi no puede importar el módulo de la app, así que la copia literal del lifecycle se
// vigila estáticamente: si alguien cambia el regex en un árbol y no en el otro, esto se rompe.
test('VE-01: la regla de clave del lifecycle de Strapi es idéntica a la del validador', () => {
  const taxonomia = read('src/lib/kh13-editorial-taxonomia.mjs');
  const lifecycles = read('strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts');
  const regexDe = (fuente) => (fuente.match(/const CLAVE_RE = (\/[^\n]*?\/);/) || [])[1];
  assert.ok(regexDe(taxonomia), 'el validador debe declarar CLAVE_RE como literal');
  assert.ok(regexDe(lifecycles), 'el lifecycle debe declarar CLAVE_RE como literal (misma forma)');
  assert.equal(regexDe(lifecycles), regexDe(taxonomia), 'la regex de clave del lifecycle divergió del validador');
  assert.match(taxonomia, /canonizarClaveEditorial/, 'el validador debe exponer la forma canónica');
  assert.match(lifecycles, /data\.clave_canonica\s*=\s*canon/, 'beforeCreate debe mantener la columna canónica');
  // R1/Minor-1: hasta aquí la guarda comparaba SOLO el regex, y la derivación canónica estaba
  // escrita dos veces dentro del validador. Las dos copias podían divergir en la anchura del
  // relleno sin que nada se enterara. Se compara también la derivación: un literal por árbol y
  // idéntico entre ambos. La paridad de SALIDA (muestra + inventario real de la AMC) se prueba
  // ejecutando los dos módulos en tests/kh13-lifecycles-articulo.test.mjs.
  const derivacion = /`\$\{m\[1\]\}-\$\{m\[2\]\.padStart\(3, '0'\)}`/g;
  const enTaxonomia = taxonomia.match(derivacion) || [];
  const enLifecycle = lifecycles.match(derivacion) || [];
  assert.equal(enTaxonomia.length, 1, `la derivación canónica debe aparecer UNA vez en el validador (hubo ${enTaxonomia.length})`);
  assert.equal(enLifecycle.length, 1, `la derivación canónica debe aparecer UNA vez en el lifecycle (hubo ${enLifecycle.length})`);
  assert.equal(enLifecycle[0], enTaxonomia[0], 'la derivación canónica del lifecycle divergió del validador');
  // R1/Important-2: en el UPDATE la columna se recalcula, no se borra del payload.
  assert.match(
    lifecycles,
    /data\.clave_canonica\s*=\s*canon[\s\S]{0,400}?beforeUpdate|beforeUpdate[\s\S]{0,1500}?data\.clave_canonica\s*=\s*canon/,
    'beforeUpdate debe recalcular clave_canonica (no solo beforeCreate)',
  );
});

test('VE-01: el índice canónico es crítico en el bootstrap (su fallo no se degrada a warn)', () => {
  assert.match(
    bootstrap,
    /ddlCriticas[\s\S]{0,200}ux_articulos_editoriales_clave_canonica/,
    'ux_articulos_editoriales_clave_canonica debe estar marcado como DDL crítica',
  );
  // R1/Important-3: el `throw` ya no se ejecuta EN MEDIO del bucle. La rama crítica registra
  // el error, ACUMULA el fallo y el arranque se aborta al terminar el recorrido, para que las
  // demás sentencias de KH-13 se intenten aunque la crítica falle (con el bucle anterior, un
  // entorno degradado tipo E-13E-19 dejaba sin aplicar los dos uq_revisiones_articulo_* y el
  // CHECK de relaciones_recurso). Que el aborto ocurre de verdad, que se intentan TODAS y que
  // la crítica va la última está probado EN EJECUCION en tests/kh13-bootstrap-ddl.test.mjs;
  // esta guarda fija la forma estática, que es lo que se rompe sin tocar la otra suite.
  assert.match(
    bootstrap,
    /strapi\.log\.error[\s\S]{0,600}?[cC]riticos[\s\S]{0,120}?\.push\(err\)[\s\S]{0,400}?\.length[\s\S]{0,200}?throw err;/,
    'la rama crítica debe registrar el error, acumularlo y abortar el bootstrap al terminar (nunca degradar a warn)',
  );
  // Y el camino no crítico sigue degradando a warn: el fix no puede convertirse en un aborto global.
  assert.match(
    bootstrap,
    /!\w*[cC]ritica\(s\)[\s\S]{0,500}?strapi\.log\.warn/,
    'las sentencias secundarias deben seguir omitiéndose con warn, sin abortar el arranque',
  );
});
