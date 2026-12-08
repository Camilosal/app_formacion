import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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

// R1/Important-3 (KH-13.1-R1): el único patrón que vale para «beforeUpdate recalcula la columna».
// Anclado EN EL HOOK: exige que dentro de `beforeUpdate` aparezca la asignación. El alternador que
// había antes casaba con el código con el bug (ver el test que lo demuestra).
const RUTA_LIFECYCLES_ARTICULO
  = 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts';
const PATRON_RECALCULO_EN_UPDATE = /beforeUpdate[\s\S]{0,1500}?data\.clave_canonica\s*=\s*canon/;

// El patrón del brief tiene un defecto de mantenimiento MEDIDO: en el archivo actual hay 1484
// caracteres entre el literal `beforeUpdate` y la asignación, 16 menos que el tope de 1500. Para
// que ese margen no se convierta en un falso rojo silencioso, la guarda exige ADEMÁS una
// comprobación sin ventana de caracteres (el cuerpo del hook, recortado entre `async beforeUpdate`
// y el siguiente hook o el cierre del objeto) y, si la ventana se quedó corta, lo dice con el
// número medido en vez de acusar al invariante. Ninguna de las dos puede casar con la asignación
// de `beforeCreate`, que queda ANTES del literal `beforeUpdate` en el archivo.
function cuerpoBeforeUpdate(fuente) {
  const inicio = fuente.indexOf('async beforeUpdate');
  if (inicio < 0) return null;
  const resto = fuente.slice(inicio);
  const cortes = [resto.indexOf('\n  async ', 1), resto.indexOf('\n};')].filter((n) => n > 0);
  return cortes.length ? resto.slice(0, Math.min(...cortes)) : resto;
}
function recalculaIdentidadEnUpdate(fuente) {
  const cuerpo = cuerpoBeforeUpdate(fuente);
  assert.ok(cuerpo !== null, 'el lifecycle debe declarar el hook async beforeUpdate');
  const anclado = PATRON_RECALCULO_EN_UPDATE.test(fuente);
  const enElCuerpo = /data\.clave_canonica\s*=\s*canon/.test(cuerpo);
  assert.ok(
    enElCuerpo || !anclado,
    'invariante interno de la guarda: el anclaje con ventana no puede ser verdadero con el cuerpo sin asignación',
  );
  if (!anclado && enElCuerpo) {
    const inicio = fuente.indexOf('beforeUpdate');
    const hasta = fuente.indexOf('data.clave_canonica = canon', inicio);
    assert.fail(`la asignación está dentro de beforeUpdate pero a ${hasta - inicio} caracteres del literal: `
      + 'el tope del patrón se quedó corto (mantenimiento del patrón, no del invariante)');
  }
  return anclado && enElCuerpo;
}

// Texto del blob en un commit inmutable, cuando el checkout tiene historia de git. Devuelve null
// si git no está o el objeto no está presente (clon superficial): la prueba usa entonces el texto
// fijado en LIFECYCLE_ECCFDC3 y lo contrasta contra el blob solo cuando existe.
function blobDeCommit(commit, ruta) {
  try {
    return execFileSync('git', ['-C', appRoot, 'show', `${commit}:${ruta}`], { encoding: 'utf8' });
  } catch {
    return null;
  }
}

// FIXTURE: contenido exacto de eccfdc3:strapi/.../lifecycles.ts, donde `beforeUpdate` hacía
// `delete data.clave_canonica` en vez de recalcular. Es el texto que demuestra que la guarda
// anterior era vacua y que la nueva no.
const LIFECYCLE_ECCFDC3 = [
  "import { throwValidation } from '../../../../utils/kh-lifecycles';",
  "",
  "const UID = 'api::articulo-editorial.articulo-editorial';",
  "// VE-01 (KH-13.1-R1): misma regla que `src/lib/kh13-editorial-taxonomia.mjs` (CLAVE_RE).",
  "// Strapi no puede importar el módulo de la app (son dos árboles compilados por separado),",
  "// así que esta copia se mantiene a la fuerza: tests/kh13-build-guards.test.mjs compara",
  "// ambos literales y se rompe si divergen. Identificador válido = PREFIJO de 2 o 3",
  "// dígitos; la identidad canónica rellena el número a 3 dígitos (AY-01 == AY-001).",
  "const CLAVE_RE = /^([A-Z]{2,3})-(\\d{2,3})$/;",
  "const PREFIJO_POR_FAMILIA: Record<string, string> = {",
  "  ayuda: 'AY',",
  "  institucional: 'INS',",
  "  glosario: 'GLO',",
  "  politica: 'CF',",
  "  novedad: 'NV',",
  "};",
  "const PREFIJOS_CONOCIDOS = new Set<string>(Object.values(PREFIJO_POR_FAMILIA));",
  "",
  "function canonizarClave(clave: string): string | null {",
  "  const m = CLAVE_RE.exec(String(clave || '').trim().toUpperCase());",
  "  if (!m) return null;",
  "  if (!PREFIJOS_CONOCIDOS.has(m[1])) return null;",
  "  return `${m[1]}-${m[2].padStart(3, '0')}`;",
  "}",
  "",
  "export default {",
  "  async beforeCreate(event: any) {",
  "    const data = event.params?.data || {};",
  "    const clave = String(data.clave || '').trim().toUpperCase();",
  "    const familia = String(data.familia || '').trim().toLowerCase();",
  "    const canon = canonizarClave(clave);",
  "    if (!canon) throwValidation(`clave inválida (\"${clave}\"). Usa PREFIJO-NN o PREFIJO-NNN.`);",
  "    if (PREFIJO_POR_FAMILIA[familia] && !clave.startsWith(`${PREFIJO_POR_FAMILIA[familia]}-`)) {",
  "      throwValidation(`La clave \"${clave}\" no corresponde a la familia \"${familia}\".`);",
  "    }",
  "    data.clave = clave;",
  "    // Columna mantenida: la unicidad canónica la sostiene el índice UNIQUE",
  "    // ux_articulos_editoriales_clave_canonica (strapi/src/index.ts), no el payload.",
  "    data.clave_canonica = canon;",
  "  },",
  "  async beforeUpdate(event: any) {",
  "    const data = event.params?.data || {};",
  "    delete data.clave_canonica; // la mantiene este lifecycle; ningún payload la fija",
  "    // clave es inmutable tras la creación. VE-01: la inmutabilidad se compara en",
  "    // forma canónica — `AY-001` sobre una fila `AY-01` es la MISMA identidad y se",
  "    // acepta como no-op, conservando la forma externa almacenada (nunca renumerar).",
  "    if ('clave' in data) {",
  "      const current = await strapi.db.query(UID).findOne({ where: event.params.where, select: ['clave'] });",
  "      if (current && canonizarClave(String(data.clave)) !== canonizarClave(String(current.clave))) {",
  "        throwValidation('La clave editorial es inmutable.');",
  "      }",
  "      if (current) data.clave = String(current.clave).trim().toUpperCase();",
  "    }",
  "  },",
  "};",
  "",
].join('\n');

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
    // VE-02 (KH-13.1-R1): el slug es único por FAMILIA, no global. INS-07 y GLO-26 son
    // «Laboratorio vivo» en familias distintas y se sirven en rutas distintas. El `uid` de
    // Strapi impone unicidad GLOBAL (entity-validator: `attr.type !== 'uid' && !attr.unique`),
    // por eso el atributo es `string` y la unicidad compuesta vive en este índice.
    nombre: 'ux_articulos_editoriales_familia_slug',
    coleccion: 'articulos_editoriales',
    atributos: ['familia', 'slug'],
    predicado: ['familia', 'slug'],
    fuente: 'scripts/kh13-editorial-md-a-fixtures.mjs: «unicidad de clave y de slug por familia»',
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

test('T04: el conteo de filas de knex/PG se lee escalar, nunca destructurado como arreglo', () => {
  // MEDIDO sobre PostgreSQL: knex resuelve `update()` a NÚMERO (0 | 1), no a arreglo. Destructurarlo
  // lanzaba «(intermediate value) is not iterable» y la transición moría en 500 ANTES de evaluar el
  // WHERE de lock_version, así que el bloqueo optimista de T04 nunca se ejercía. Solo aparece
  // corriendo contra PG real — ninguna prueba anterior llamaba este camino.
  const controller = read('strapi/src/api/revision-articulo/controllers/revision-articulo.ts');
  // Se examina solo el código ejecutable: este archivo documenta el defecto citando su propia
  // forma, y un guard que lea los comentarios daría falso positivo contra la explicación.
  const codigo = controller.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.equal(
    /const\s*\[[^\]]*\]\s*=\s*await\s+trx\(/.test(codigo),
    false,
    'destructurar un write de knex como arreglo revienta en PostgreSQL',
  );
  assert.match(codigo, /const affected = await trx\('revisiones_articulo'\)/,
    'affected debe recibir el escalar que devuelve el driver');
  assert.match(codigo, /if \(!affected\)/, 'y el 409 de concurrencia depende de ese escalar');
});

test('RH-13-10: el bootstrap concede promoverVigenteArticulo a los tokens custom con la acción base', () => {
  assert.match(bootstrap, /baseAction:\s*'api::revision-articulo\.revision-articulo\.update'/);
  assert.match(bootstrap, /customAction:\s*'api::revision-articulo\.revision-articulo\.promoverVigenteArticulo'/);

  // El UID concedido debe ser el que Strapi deriva de la ruta propia; si se renombra, esta prueba avisa.
  const ruta = read('strapi/src/api/revision-articulo/routes/custom-revision-articulo.ts');
  assert.match(ruta, /path:\s*'\/revisiones-articulo\/promover-vigente'/);
  assert.match(ruta, /handler:\s*'api::revision-articulo\.revision-articulo\.promoverVigenteArticulo'/);
});

test('el bootstrap concede aplicarTransicion: sin ella la ruta existe y responde 403', () => {
  // `aplicarTransicion` es la única vía de transición del Studio y del publicador. La ruta se
  // registra por separado del permiso: sin la concesión del bootstrap el endpoint está pero
  // deniega, que es exactamente el fallo que no debe volver.
  assert.match(bootstrap, /customAction:\s*'api::revision-articulo\.revision-articulo\.aplicarTransicion'/);
  const ruta = read('strapi/src/api/revision-articulo/routes/custom-revision-articulo.ts');
  assert.match(ruta, /path:\s*'\/revisiones-articulo\/aplicar-transicion'/);
  assert.match(ruta, /handler:\s*'api::revision-articulo\.revision-articulo\.aplicarTransicion'/);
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
  const lifecycles = read(RUTA_LIFECYCLES_ARTICULO);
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
  // R1/Important-3 (KH-13.1-R1): la aserción que había aquí era VACUA — se la vendía como
  // cobertura del recálculo y casaba también con el código CON el bug, porque la primera rama
  // del alternador encontraba `data.clave_canonica = canon` en `beforeCreate`
  // (lifecycles.ts:39) seguido del literal `beforeUpdate` a menos de 400 caracteres. Se exige
  // ahora la asignación DENTRO del hook `beforeUpdate`. Que discrimina se demuestra en el test
  // siguiente (falso sobre el texto de `eccfdc3`, verdadero sobre el actual).
  assert.ok(
    recalculaIdentidadEnUpdate(lifecycles),
    'beforeUpdate debe recalcular clave_canonica (no solo beforeCreate)',
  );
});

// R1/Important-3: una guarda estática que casa con el bug no es cobertura, es decoración. Este
// test mide el patrón sobre los dos textos en juego: el del commit anterior (donde el bug estaba)
// y el del árbol actual. Si alguien vuelve a aflojarlo hasta que case con el texto roto, se rompe.
test('VE-01/Important-3: el patrón beforeUpdate→recálculo discrimina (falso en el texto con el bug, verdadero en el actual)', () => {
  const actual = read(RUTA_LIFECYCLES_ARTICULO);
  assert.ok(recalculaIdentidadEnUpdate(actual), 'sobre el lifecycle actual debe dar VERDADERO');

  // El blob real de `eccfdc3` (inmutable) cuando el checkout trae historia de git. El texto
  // fijado en la prueba se contrasta contra él, así que no puede afinarse a conveniencia.
  const deGit = blobDeCommit('eccfdc3', RUTA_LIFECYCLES_ARTICULO);
  if (deGit !== null) {
    assert.equal(deGit, LIFECYCLE_ECCFDC3,
      'el texto fijado en esta prueba ya no es idéntico al blob eccfdc3: refléjalo desde git, no a mano');
  }
  // Las dos mitades de la guarda, por separado, sobre el texto que TENÍA el bug: `beforeUpdate`
  // terminaba el archivo y su único contacto con la columna era `delete data.clave_canonica`.
  assert.equal(PATRON_RECALCULO_EN_UPDATE.test(LIFECYCLE_ECCFDC3), false,
    'el patrón del hook casa con el lifecycle de eccfdc3: seguiría siendo vacuo');
  assert.equal(recalculaIdentidadEnUpdate(LIFECYCLE_ECCFDC3), false,
    'la comprobación estructural del cuerpo de beforeUpdate casa con el lifecycle de eccfdc3: vacua');

  // Y el negativo estructural, sin depender de ningún commit: el texto actual con el
  // comportamiento viejo (borrar la columna del payload en vez de recalcularla).
  const conElBug = actual.replace(
    '      data.clave_canonica = canon;\n    } else {',
    '      // sin recálculo: comportamiento anterior a R1/Important-2\n    } else {',
  );
  assert.notEqual(conElBug, actual, 'la mutación de control debe encontrar la asignación del hook');
  assert.equal(PATRON_RECALCULO_EN_UPDATE.test(conElBug), false,
    'con la mutación el patrón del hook debe dar FALSO');
  assert.equal(recalculaIdentidadEnUpdate(conElBug), false,
    'con la mutación la guarda completa debe dar FALSO (es la prueba de que puede fallar)');
});

test('VE-02: el slug NO puede volver a ser uid — Strapi lo valida como único global', () => {
  const esquema = esquemaDe('articulos_editoriales');
  // entity-validator/validators.js: `if (attr.type !== 'uid' && !attr.unique)` — un uid se valida
  // como único GLOBAL aunque el atributo declare `unique: false`. Volver a `uid` reintroduce el
  // rechazo de GLO-26 («Laboratorio vivo» ya ocupada por INS-07 en otra familia).
  assert.equal(esquema.attributes.slug.type, 'string',
    'slug debe ser `string`: `uid` impone unicidad global y rompe la unicidad por familia');

  // Sin `required`, porque la validación corre ANTES del hook que rellena el slug (document-service
  // entries.js: validateEntityCreation → db.query.create). Si se vuelve a poner `required`, el
  // Studio (`slug: body.slug || undefined`) deja de poder crear artículos sin slug explícito.
  const lifecycles = read('strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts');
  assert.match(lifecycles, /if \(!String\(data\.slug \|\| ''\)\.trim\(\)\)/,
    'beforeCreate debe rellenar el slug cuando el payload no lo trae');
  assert.match(lifecycles, /const generado = slugificar\(data\.titulo\)/,
    'beforeCreate debe derivar el slug de titulo: es la autogeneración que perdía al dejar de ser uid');
  assert.match(lifecycles, /if \(!generado\) throwValidation/,
    'un titulo sin slug derivable debe fallar la creación, no dejar la fila sin URL');

  // La unicidad por familia la sostiene el índice compuesto; su forma y sus columnas las fija la
  // guarda genérica de INDICES_KH13 («RH-13-08: los índices UNIQUE de KH-13 están en ddlStatements»).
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

// R1/Important-2 (KH-13.1-R1 · VE-01): el contrato de tipos de `planImport` no puede prometer menos
// de lo que la implementación devuelve. `variantes` se construye en kh13-importar-core.mjs y lo lee
// scripts/kh13-importar-editorial.mjs; si el `.d.mts` lo deja fuera, cualquier consumidor `.ts`
// (Task 8 lo pide) peta al tocar `.variantes`, y el árbol queda verde porque nada compila los `.mjs`
// con strict. Se comparan los CAMPOS DERIVADOS del `push`, no un literal de la prueba.
test('KH-13.1: kh13-importar-core.d.mts declara el cubo variantes con los campos reales', async () => {
  const impl = read('src/lib/kh13-importar-core.mjs');
  const tipos = read('src/lib/kh13-importar-core.d.mts');

  const cubo = impl.match(/variantes\.push\(\{([\s\S]*?)\}\);/);
  assert.ok(cubo, 'la implementación debe seguir construyendo el cubo `variantes` con variantes.push({…})');
  const campos = [...cubo[1].matchAll(/^\s*([a-z_]+)\s*:/gm)].map(([, nombre]) => nombre);
  assert.deepEqual(campos, ['clave', 'almacenada', 'clave_canonica', 'motivo'],
    `los campos del cubo variantes cambiaron (${campos.join(',')}): actualiza el .d.mts en el mismo commit`);

  const declaracion = tipos.match(/variantes:\s*Array<\{([^}]*)\}>\s*;?/);
  assert.ok(declaracion, 'el .d.mts debe declarar `variantes: Array<{…}>` en el retorno de planImport');
  const declarados = [...declaracion[1].matchAll(/([a-z_]+)\s*:/g)].map(([, nombre]) => nombre);
  for (const campo of campos) {
    assert.ok(declarados.includes(campo), `el .d.mts omite el campo «${campo}» que la implementación sí devuelve`);
  }

  // Contraprueba de que el tipo describe el valor y no un deseo: las claves que `planImport`
  // devuelve de verdad incluyen `variantes`, y el caso de una variante sobre una fila almacenada
  // produce exactamente un elemento.
  const { planImport } = await import('../src/lib/kh13-importar-core.mjs');
  const plan = planImport({
    items: [{ clave: 'AY-001', familia: 'ayuda', titulo: 'variante' }],
    existentes: [{ clave: 'AY-01' }],
  });
  assert.ok('variantes' in plan, 'planImport debe devolver la propiedad variantes');
  assert.equal(plan.variantes.length, 1, 'una variante sobre una fila almacenada se reporta, no se crea');
});

// R1/Important-5 (KH-13.1-R1): el 409 no puede acusar a la identidad canónica por cualquier 23505.
// La firma GENÉRICA `duplicate key value violates unique constraint` es textualmente igual para el
// `uid` de `slug` (strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:19)
// o para cualquier otra restricción del INSERT, así que el patrón tiene que ir anclado al NOMBRE
// del índice y ese nombre tiene que ser el que el bootstrap crea en PostgreSQL
// (strapi/src/index.ts:69-84), no uno inventado. Guarda estática: la discriminación de verdad
// —409 con el índice correcto, 500 con un duplicado de otro índice— se ejecuta en
// tests/kh13-endpoints-http.test.mjs sobre dist/server.
test('KH-13.1: las rutas traducen el duplicado por NOMBRE de índice, no por la firma genérica', () => {
  const bootstrap = read('strapi/src/index.ts');
  const rutas = {
    'src/pages/api/operacion/editorial/articulos.ts': 'ux_articulos_editoriales_clave',
    'src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts': 'uq_revisiones_articulo_numero',
  };
  for (const [ruta, indice] of Object.entries(rutas)) {
    const fuente = read(ruta);
    assert.ok(
      fuente.includes(indice),
      `${ruta} debe nombrar el índice ${indice}: el anclaje no puede depender del orden de un alternador`,
    );
    // Prohibido volver a un literal de regex con la firma suelta dentro de una ruta (los comentarios
    // que la citan entre backticks no cuentan: el patrón exige que sea un literal /…/).
    assert.doesNotMatch(
      fuente,
      /\/[^/\n]*duplicate key value violates unique constraint[^/\n]*\//,
      `${ruta} volvió a comparar contra la firma genérica: un 23505 de CUALQUIER índice del INSERT daría 409`,
    );
    // Y el helper compartido es el único sitio donde vive el patrón (R1/Minor-6).
    assert.match(fuente, /esViolacionDeIndiceUnico\(/, `${ruta} debe usar el helper compartido`);
  }
  const helper = read('src/lib/kh13-editorial-core.mjs');
  assert.match(helper, /export function esViolacionDeIndiceUnico/, 'el helper debe estar exportado desde el núcleo');
  // Anclaje real del patrón: la firma va SEGUIDA del nombre interpolado, con un separador `\W+`
  // (las comillas llegan escapadas dentro del JSON) y `\b` para que un nombre no case por prefijo.
  assert.match(helper, /duplicate key value violates unique constraint\\\\W\+\$\{nombre\}\\\\b/,
    'el patrón del helper debe ir anclado al nombre del índice');
  // El nombre usado debe existir EN EL DDL del bootstrap: sin índice con ese nombre el 409 jamás dispara.
  for (const indice of Object.values(rutas)) {
    assert.ok(
      new RegExp(`CREATE UNIQUE INDEX IF NOT EXISTS ${indice}\\b`).test(bootstrap),
      `el patrón nombra ${indice}, que no aparece como índice UNIQUE del bootstrap`,
    );
  }
});

test('KH-13.1 publicar: la retomada busca la revisión por la relación, no por la columna de id', () => {
  // MEDIDO: `filters[articulo_document_id][$eq]` responde `data: []` sobre una fila que SÍ existe. Una
  // corrida interrumpida no ve su propia revisión, reintenta el INSERT y lo detiene
  // uq_revisiones_articulo_numero, que es un fallo falso. La forma abreviada sin operador sí filtra
  // (verificada también en laboratorio), así que los endpoints Studio siguen igual: el guard cierra
  // solo la forma con operador, que es la que engaña.
  const pub = read('scripts/kh13-publicar-editorial.mjs');
  const codigo = pub.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.equal(
    /_document_id\s*:\s*\{\s*\$eq/.test(codigo),
    false,
    'filtrar una columna *_document_id con $eq devuelve vacío en silencio',
  );
  assert.match(codigo, /async function revisionExistente\(clave\)/, 'la búsqueda va por la clave editorial');
  assert.match(codigo, /articulo: \{ clave: \{ \$eq: clave \} \}/, 'y por la relación `articulo`, que sí es filtrable');
});

test('T02: la guarda de inmutabilidad congela el contenido, no el avance del flujo', () => {
  // La primera versión trataba el cambio de `estado` como mutación de contenido, así que PUBLISH
  // (aprobada → publicada) moría en 500 a nivel de BD: MEDIDO con la fila del canario en `aprobada`
  // y su digest, y `publicada → archivada` era igual de imposible. Sin este guard la versión que
  // bloquea vuelve a colar, porque ninguna prueba anterior leía el cuerpo del trigger.
  const inicio = bootstrap.indexOf('CREATE OR REPLACE FUNCTION fn_revision_inmutable_guard');
  assert.ok(inicio >= 0, 'el bootstrap debe crear fn_revision_inmutable_guard');
  const fin = bootstrap.indexOf('$$ LANGUAGE plpgsql', inicio);
  assert.ok(fin > inicio, 'el cuerpo del trigger debe cerrar con $$ LANGUAGE plpgsql');
  const cuerpo = bootstrap.slice(inicio, fin);

  assert.equal(
    /NEW\.estado IS DISTINCT FROM OLD\.estado OR NEW\.cuerpo/.test(cuerpo),
    false,
    'el avance de estado no puede estar en la condición de contenido inmutable: bloquea PUBLISH',
  );
  for (const col of ['cuerpo', 'titulo', 'resumen', 'fuentes_json', 'digest', 'numero', 'articulo_document_id']) {
    assert.ok(cuerpo.includes(`NEW.${col} IS DISTINCT FROM OLD.${col}`), `${col} debe quedar inmutable`);
  }
  assert.match(cuerpo, /NOT IN \('publicada', 'archivada'\)/,
    'el avance legal debe ser exactamente el que declara ARTICLE_TRANSITIONS');
  assert.match(cuerpo, /ELSIF TG_OP = 'DELETE'[\s\S]*?estado = 'publicada'[\s\S]*?RAISE EXCEPTION/,
    'borrar una fila sellada sigue bloqueado a nivel de BD');
});

// KH-13 (merge a main): el flag público se lee en el servidor, no en el bundler.
// MEDIDO: con `import.meta.env.KH13_EDITORIAL_PUBLIC_ENABLED` el valor es undefined en SSR
// (no hay schema declarado en astro.config) y las páginas de detalle respondían el panel
// «Contenido en preparación» aunque el corpus estaba publicado. La guarda evita que la forma
// rota vuelva a una superficie pública.
const SUPERFICIES_PUBLICAS = ['src/pages/ayuda', 'src/pages/confianza', 'src/pages/nosotros', 'src/pages/articulos'];
const hojasPublicas = (() => {
  const salida = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(join(appRoot, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel);
      else if (/\.(astro|ts)$/.test(entry.name)) salida.push(rel);
    }
  };
  for (const dir of SUPERFICIES_PUBLICAS) {
    if (fs.existsSync(join(appRoot, dir))) walk(dir);
  }
  return salida;
})();

test('KH-13: ninguna superficie pública lee el flag editorial con import.meta.env', () => {
  assert.ok(hojasPublicas.length >= 6, `se esperaban al menos 6 hojas públicas, hay ${hojasPublicas.length}`);
  for (const rel of hojasPublicas) {
    const codigo = read(rel);
    assert.equal(
      /import\.meta\.env\.KH13_EDITORIAL_PUBLIC_ENABLED/.test(codigo),
      false,
      `${rel} debe leer el flag con process.env: en SSR import.meta.env lo deja undefined`,
    );
  }
});

// VE-05 (KH-13.1-R1) no se cierra con el saneador en `kh13-editorial-core` si la página lo salta:
// `cuerpo` no se sanea al escribir (el lifecycle de revision-articulo no lo toca), así que el
// único cierre real está en el render.
test('KH-13: todo set:html de una hoja pública pasa por un saneador', () => {
  const SANEADORES = /renderRichHtmlForAula|sanitizeCuerpo|sanearPermitido/;
  const hits = [];
  for (const rel of hojasPublicas) {
    for (const linea of read(rel).split('\n')) {
      if (linea.includes('set:html=') && !SANEADORES.test(linea)) hits.push(`${rel}: ${linea.trim()}`);
    }
  }
  assert.deepEqual(hits, [], `contenido editorial inyectado sin saneador:\n${hits.join('\n')}`);
});

// T02-R: el hueco residual medido en 24-estado. La guarda sellaba {publicada, aprobada+digest} y
// dejaba {archivada} fuera, así que una fila archivada admitía `SET cuerpo=..., digest=NULL` por SQL
// crudo (MEDIDO: dos UPDATE 1 y el sello borrado, en transacción con ROLLBACK). Archivada es estado
// terminal en ARTICLE_TRANSITIONS: no declara arista saliente, hence contenido y estado congelados.
test('T02-R: una revisión archivada conserva contenido congelado y estado terminal', () => {
  const inicio = bootstrap.indexOf('CREATE OR REPLACE FUNCTION fn_revision_inmutable_guard');
  const fin = bootstrap.indexOf('$$ LANGUAGE plpgsql', inicio);
  assert.ok(inicio >= 0 && fin > inicio, 'el cuerpo del trigger debe ser cosechable');
  const cuerpo = bootstrap.slice(inicio, fin);
  const update = cuerpo.slice(0, cuerpo.indexOf("ELSIF TG_OP = 'DELETE'"));

  for (const estado of ['publicada', 'archivada']) {
    assert.ok(
      update.includes(`OLD.estado = '${estado}'`),
      `${estado} debe estar en el predicado de contenido congelado`,
    );
    assert.match(
      cuerpo.slice(cuerpo.indexOf("ELSIF TG_OP = 'DELETE'")),
      new RegExp(`OLD\\.estado = '${estado}'`),
      `borrar una fila en ${estado} debe seguir bloqueado`,
    );
  }

  assert.match(
    update,
    /OLD\.estado = 'archivada'[\s\S]{0,220}RAISE EXCEPTION/,
    'desde archivada no hay avance de estado permitido: el flujo la declara terminal',
  );
});

// Cuatro familias, una sola respuesta ante lo que no existe. Con `output: 'server'` un
// Astro.redirect en el camino de no-encontrado produce un soft 404: el rastreador registra la URL
// como viva y la página contradice a /api/public/articulos/<familia>/<slug>, que ya responde 404.
// MEDIDO antes de esta guarda: /nosotros/no-existe, /ayuda/glosario/no-existe y
// /confianza/no-existe respondían 302; /ayuda/no-existe ya daba 404 (d2bf36a).
test('las cuatro páginas de detalle editorial fijan 404 en vez de redirigir al índice', () => {
  const detalle = [
    'src/pages/ayuda/[slug].astro',
    'src/pages/nosotros/[slug].astro',
    'src/pages/ayuda/glosario/[slug].astro',
    'src/pages/confianza/[slug].astro',
  ];
  for (const rel of detalle) {
    const src = read(rel);
    assert.doesNotMatch(
      src,
      /return Astro\.redirect\(['"]\/(ayuda\/glosario|ayuda|nosotros|confianza)['"]\)/,
      `${rel} sigue redirigiendo al índice cuando no hay nada que servir`,
    );
    assert.match(src, /Astro\.response\.status = 404/, `${rel} debe responder 404 explícito`);
  }
});
