#!/usr/bin/env node
// KH-13.10.01 / KH-13.10.04 — attest estructurado por pieza.
//
// Reconstruye, para cada una de las 169 piezas del corpus, las condiciones que se exigen como evidencia
// de cierre (identidad, ruta canónica, contenido, sello, vigencia, fuentes, lote, responsable) y deja el
// resultado en un artefacto legible por máquina. No consulta bases de datos ni servicios: las piezas se
// derivan de entradas rastreadas en git, de modo que `tests/kh13-attest-piezas.test.mjs` puede regenerar
// el artefacto y exigir que coincida byte a byte. Ese es el objetivo: que el attest no sea una afirmación
// del acta sino una propiedad verificable del repositorio.
//
// El estado del núcleo (estado, vigencia, sello almacenado, autor/aprobador) entra como DATO, no como
// inferencia, desde `docs/kh-13/attest/nucleo.json`. Se refresca en solo-lectura con
// `scripts/kh13-attest-fotografia-nucleo.mjs`, que corre esta consulta y escribe el archivo:
//
//   docker exec sostenibilidad_db psql -U admin -d formacion -At -F'\t' -c \
//     "select a.clave, a.familia, a.slug, a.idioma, a.estado_documento, r.numero, r.estado,
//             r.es_vigente::int, coalesce(r.digest,'~vacio'), coalesce(r.autor,'~null'),
//             coalesce(r.aprobador,'~null')
//      from revisiones_articulo r join articulos_editoriales a on a.document_id = r.articulo_document_id
//      where r.es_vigente = true
//      order by a.clave"
//
// El filtro de vigencia no es opcional: desde el defecto 12 el núcleo conserva revisiones archivadas, y una
// fotografía sin él devuelve dos filas por pieza. `LEER_NUCLEO` lo prohíbe y falla del lado correcto.
//
// y sus columnas se mapean abajo en `LEER_NUCLEO`. La regla `sello_reproducible` recalcula el digest con
// `sellarRevision` sobre el fixture y lo compara con el almacenado: si el contenido publicado divergiera
// del contenido del repositorio, la regla FALLA en la pieza afectada.
//
// Uso:
//   node scripts/kh13-attest-piezas.mjs                 // escribe docs/kh-13/attest/attest-piezas.json
//   node scripts/kh13-attest-piezas.mjs --check         // compara con el artefacto vigente, no escribe
//   node scripts/kh13-attest-piezas.mjs --stdout        // imprime el JSON (paraEvidence transitoria)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { sellarRevision, esquemaDigest, sanitizeCuerpo } from '../src/lib/kh13-editorial-core.mjs';
import {
  FAMILIAS_EDITORIALES,
  validarClaveEditorial,
  validarSlugEditorial,
  canonicalUrl,
} from '../src/lib/kh13-editorial-taxonomia.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_CORPUS = path.join(RAIZ, 'docs/kh-13/contenidos');
const ARCHIVO_MATRIZ = path.join(RAIZ, 'docs/kh-13/03-matriz-maestra-contenidos.md');
const DIR_ATTEST = path.join(RAIZ, 'docs/kh-13/attest');
const ARCHIVO_NUCLEO = path.join(DIR_ATTEST, 'nucleo.json');
const ARCHIVO_ATTEST = path.join(DIR_ATTEST, 'attest-piezas.json');

export const ESQUEMA_ATTEST = 'kh13.attest.v1';
export const ESTADOS_ATT = ['PASS', 'PARCIAL', 'FALLA', 'NA'];
const PEOR = { PASS: 0, NA: 0, PARCIAL: 1, FALLA: 2 };

const LOTES = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
const PRIORIDADES = new Set(['P0', 'P1', 'P2']);

function sha256(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

function leerArchivo(absoluto, etiqueta) {
  if (!fs.existsSync(absoluto)) {
    throw new Error(`entrada ausente para el attest: ${etiqueta} (${absoluto})`);
  }
  return fs.readFileSync(absoluto, 'utf8');
}

// El frontmatter del corpus es plano y uniforme (id, familia, titulo, slug, audiencias, tipo_documental,
// lote, prioridad, estado, version_contenido). Sin dependencias de parsing: una lista `[a, b]` en una
// línea y nada de anidamiento, verificado sobre las 169 piezas.
function parsearFrontmatter(texto, archivo) {
  const cierre = texto.indexOf('\n---\n', 4);
  if (!texto.startsWith('---\n') || cierre < 0) {
    throw new Error(`${archivo}: sin frontmatter delimitado por ---`);
  }
  const campos = {};
  for (const linea of texto.slice(4, cierre).split('\n')) {
    if (!linea.trim() || linea.trimStart().startsWith('#')) continue;
    const m = /^([a-z_]+):\s*(.*)$/.exec(linea);
    if (!m) throw new Error(`${archivo}: línea de frontmatter no reconocida: ${linea}`);
    let valor = m[2].trim();
    if (valor.startsWith('[') && valor.endsWith(']')) {
      campos[m[1]] = valor.slice(1, -1).split(',').map((x) => x.trim()).filter(Boolean);
    } else {
      campos[m[1]] = valor.replace(/^["']|["']$/g, '');
    }
  }
  return { campos, cuerpo: texto.slice(cierre + 5) };
}

function listarCorpus() {
  const piezas = [];
  const pila = [DIR_CORPUS];
  while (pila.length) {
    const dir = pila.pop();
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
      const absoluto = path.join(dir, entrada.name);
      if (entrada.isDirectory()) pila.push(absoluto);
      else if (entrada.name.endsWith('.md')) piezas.push(absoluto);
    }
  }
  return piezas.sort();
}

function leerCorpus() {
  const porClave = new Map();
  for (const absoluto of listarCorpus()) {
    const texto = leerArchivo(absoluto, 'corpus');
    const { campos, cuerpo } = parsearFrontmatter(texto, path.relative(RAIZ, absoluto));
    const clave = campos.id;
    if (!clave) throw new Error(`${path.relative(RAIZ, absoluto)}: frontmatter sin id`);
    if (porClave.has(clave)) {
      throw new Error(`clave duplicada en el corpus: ${clave}`);
    }
    porClave.set(clave, {
      archivo: path.relative(RAIZ, absoluto).split(path.sep).join('/'),
      archivo_sha256: sha256(texto),
      campos,
      cuerpo,
    });
  }
  return porClave;
}

function leerFixtures() {
  const articulos = JSON.parse(leerArchivo(path.join(RAIZ, 'docs/kh-13/importacion/articulos.json'), 'articulos.json'));
  const revisiones = JSON.parse(leerArchivo(path.join(RAIZ, 'docs/kh-13/importacion/revisiones.json'), 'revisiones.json'));
  const art = new Map();
  for (const a of articulos) {
    if (art.has(a.clave)) throw new Error(`articulos.json con clave duplicada: ${a.clave}`);
    art.set(a.clave, a);
  }
  const rev = new Map();
  for (const r of revisiones) {
    if (rev.has(r.clave)) throw new Error(`revisiones.json con más de una revisión por clave: ${r.clave}`);
    rev.set(r.clave, r);
  }
  return { art, rev };
}

function leerNucleo() {
  const dato = JSON.parse(leerArchivo(ARCHIVO_NUCLEO, 'nucleo.json'));
  if (!Array.isArray(dato.filas)) throw new Error('nucleo.json sin arreglo `filas`');
  const porClave = new Map();
  for (const f of dato.filas) {
    if (porClave.has(f.clave)) throw new Error(`nucleo.json con clave duplicada: ${f.clave}`);
    porClave.set(f.clave, f);
  }
  return { meta: dato, porClave };
}

function normalizarTitulo(valor) {
  return String(valor ?? '').replace(/\s+/g, ' ').trim();
}

// La matriz maestra es el inventario rector: cada ID declara fuente, responsable y criterio de aceptación
// en su tabla (§4, §5, §6 y la tabla de glosario). Las columnas difieren por familia, así que se leen por
// posición de cabecera y no por adivinanza: 8 columnas = identidad/propósito/fuente/responsable/criterio;
// la tabla de glosario tiene 6 y no declara responsable. La tabla de duplicidades (4 columnas) se omite
// porque no inventaría piezas, sino equivalencias.
function leerInventario() {
  const texto = leerArchivo(ARCHIVO_MATRIZ, '03-matriz-maestra-contenidos.md');
  const porClave = new Map();
  for (const m of texto.matchAll(/^\|\s*((?:AY|CF|INS|GLO)-\d{2,3})\s*\|(.*)\|\s*$/gm)) {
    const clave = m[1];
    const celdas = m[2].split('|').map((x) => x.trim());
    if (celdas.length + 1 === 4 && clave.startsWith('INS')) continue;
    let fila;
    if (celdas.length + 1 === 8) {
      fila = {
        fuente: celdas[3] || null,
        responsable: celdas[4] || null,
        criterio: celdas[5] || null,
        ruta: clave.startsWith('INS') ? celdas[1] || null : null,
      };
    } else if (celdas.length + 1 === 6 && clave.startsWith('GLO')) {
      fila = { fuente: celdas[2] || null, responsable: null, criterio: null, ruta: null };
    } else {
      throw new Error(`matriz: fila ${clave} con ${celdas.length + 1} columnas no reconocidas`);
    }
    if (porClave.has(clave)) {
      throw new Error(`matriz: el ID ${clave} aparece en más de una fila de inventario`);
    }
    porClave.set(clave, fila);
  }
  return porClave;
}

// El corpus usa GL-NN y la matriz GLO-NN; `validarClaveEditorial` ya conoce el prefijo por familia, así
// que la equivalencia se resuelve por número y se registra en la pieza para que el lector la vea.
function claveDeMatriz(clave) {
  return clave.startsWith('GL-') ? `GLO-${clave.slice(3)}` : clave;
}

function normalizarRuta(valor) {
  const v = String(valor ?? '').replace(/`/g, '').trim();
  if (!v) return null;
  const sinBarra = v.replace(/\/+$/, '');
  return sinBarra.startsWith('/') ? sinBarra : `/${sinBarra}`;
}

function fuentesDeRevision(rev) {
  if (!rev) return [];
  const v = rev.fuentes_json;
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v.trim()) {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

// `reglas` devuelve el resultado por condición y `motivos` la explicación legible de todo lo que no es
// PASS. Ambas son la unidad mínima de auditoría: una fila del artefacto se refuta mirando sus reglas.
function evaluarPieza(clave, corpus, art, rev, nucleo, inventario) {
  const reglas = {};
  const motivos = [];
  const marcar = (regla, resultado, detalle) => {
    reglas[regla] = resultado;
    if (resultado !== 'PASS') motivos.push(`${regla}: ${detalle}`);
  };

  const campos = corpus?.campos || {};
  const familia = campos.familia;
  const slug = campos.slug;

  marcar(
    'identidad_registrada',
    corpus && art && rev && nucleo ? 'PASS' : 'FALLA',
    !corpus
      ? 'sin archivo en el corpus'
      : !art
        ? 'sin identidad en articulos.json'
        : !rev
          ? 'sin revisión en revisiones.json'
          : 'sin fila en el núcleo',
  );

  const claveValida = validarClaveEditorial(clave, familia);
  const familiaCoincide = Boolean(familia)
    && familia === art?.familia
    && familia === nucleo?.familia
    && FAMILIAS_EDITORIALES.includes(familia);
  marcar(
    'clave_y_familia',
    claveValida.ok && familiaCoincide ? 'PASS' : 'FALLA',
    !claveValida.ok ? claveValida.error : 'la familia declarada no coincide con la identidad registrada',
  );

  const slugValido = validarSlugEditorial(slug);
  marcar(
    'slug_conforme',
    slugValido.ok && slug === nucleo?.slug ? 'PASS' : 'FALLA',
    !slugValido.ok ? slugValido.error : 'el slug del corpus no es el del núcleo',
  );

  const ruta = canonicalUrl({ familia, slug });
  marcar(
    'ruta_canonica',
    typeof ruta === 'string' && ruta.startsWith('/') && !ruta.includes('//') ? 'PASS' : 'FALLA',
    `canonicalUrl devolvió ${JSON.stringify(ruta)}`,
  );

  const titulos = [campos.titulo, art?.titulo, rev?.titulo, nucleo?.titulo].filter((x) => x != null);
  const tituloCoherente = titulos.length >= 3
    && new Set(titulos.map(normalizarTitulo)).size === 1;
  marcar(
    'titulo_coherente',
    tituloCoherente ? 'PASS' : 'PARCIAL',
    `títulos divergentes entre corpus, fixtures y núcleo: ${[...new Set(titulos.map(normalizarTitulo))].join(' | ')}`,
  );

  const cuerpoRevision = String(rev?.cuerpo || '');
  const cuerpoCorpus = String(corpus?.cuerpo || '');
  const utilRevision = sanitizeCuerpo(cuerpoRevision).trim().length;
  const utilCorpus = sanitizeCuerpo(cuerpoCorpus).trim().length;
  marcar(
    'contenido_no_vacio',
    utilRevision > 0 && utilCorpus > 0 ? 'PASS' : 'FALLA',
    `texto útil tras sanitizar: revisión ${utilRevision} caracteres, corpus ${utilCorpus} caracteres`,
  );

  let sello = null;
  let selloError = null;
  try {
    sello = sellarRevision(
      {
        clave,
        numero: Number(nucleo?.numero ?? rev?.numero ?? 1),
        titulo: rev?.titulo,
        resumen: rev?.resumen,
        cuerpo: rev?.cuerpo,
        fuentes_json: rev?.fuentes_json ?? null,
      },
      clave,
    );
  } catch (e) {
    selloError = e?.message || String(e);
  }
  const almacenado = String(nucleo?.digest || '');
  const esquema = esquemaDigest(almacenado);
  marcar(
    'sello_reproducible',
    !selloError && sello && almacenado && sello === almacenado && esquema === 'v1' ? 'PASS' : 'FALLA',
    selloError
      ? `sellarRevision lanzó: ${selloError}`
      : !almacenado
        ? 'el núcleo no registra digest para esta pieza'
        : `digest recalculado ${sello ? sello.slice(0, 28) : '(nulo)'} ≠ almacenado ${esquema} ${almacenado.slice(0, 28)}`,
  );

  const vigente = nucleo?.es_vigente === true || nucleo?.es_vigente === 1 || nucleo?.es_vigente === 1n;
  const publicada = String(nucleo?.estado || '') === 'publicada';
  marcar(
    'vigencia_única',
    vigente && publicada ? 'PASS' : 'FALLA',
    `núcleo: estado=${JSON.stringify(nucleo?.estado)} es_vigente=${JSON.stringify(nucleo?.es_vigente)}`,
  );

  const fuentes = fuentesDeRevision(rev);
  const inv = inventario.get(claveDeMatriz(clave)) || null;
  marcar(
    'inventario_declarado',
    inv && inv.fuente ? 'PASS' : 'FALLA',
    inv
      ? 'la fila de la matriz no declara fuente'
      : `la pieza no tiene fila de inventario en ${path.relative(RAIZ, ARCHIVO_MATRIZ)}`,
  );
  marcar(
    'fuentes_declara',
    fuentes.length > 0 && inv?.fuente ? 'PASS' : fuentes.length > 0 || inv?.fuente ? 'PARCIAL' : 'FALLA',
    `fuentes en la revisión sellada: ${fuentes.length}; fuente en la matriz: ${inv?.fuente ? 'sí' : 'no'}`,
  );
  marcar(
    'responsable_declarado',
    inv?.responsable && nucleo?.autor && nucleo?.aprobador ? 'PASS' : 'PARCIAL',
    !inv?.responsable
      ? 'la tabla de la matriz no declara responsable para este ID'
      : `faltan firmas de ejecución en el núcleo: autor=${JSON.stringify(nucleo?.autor ?? null)} aprobador=${JSON.stringify(nucleo?.aprobador ?? null)}`,
  );
  marcar(
    'criterio_aceptacion_declarado',
    inv?.criterio ? 'PASS' : inv ? 'PARCIAL' : 'NA',
    inv ? 'la fila de la matriz no enuncia criterio de aceptación' : 'sin fila de inventario',
  );

  const rutaDeclarada = normalizarRuta(inv?.ruta);
  marcar(
    'ruta_declarada_coherente',
    !rutaDeclarada ? 'NA' : rutaDeclarada === ruta ? 'PASS' : 'FALLA',
    `la matriz declara ${JSON.stringify(rutaDeclarada)} y el núcleo sirve ${JSON.stringify(ruta)}`,
  );

  marcar(
    'lote_trazado',
    LOTES.has(String(campos.lote)) && PRIORIDADES.has(String(campos.prioridad)) ? 'PASS' : 'PARCIAL',
    `lote=${JSON.stringify(campos.lote)} prioridad=${JSON.stringify(campos.prioridad)}`,
  );

  const estadoCorpus = String(campos.estado || '');
  const estadoNucleo = String(nucleo?.estado || '');
  marcar(
    'estado_coherente',
    estadoCorpus && estadoCorpus === estadoNucleo ? 'PASS' : 'PARCIAL',
    `el corpus declara estado=${JSON.stringify(estadoCorpus)} y el núcleo tiene estado=${JSON.stringify(estadoNucleo)}: el inventario no registró la transición`,
  );

  const responsable = [nucleo?.autor, nucleo?.aprobador].filter(Boolean);
  marcar(
    'trazabilidad_de_ejecucion',
    responsable.length >= 2 ? 'PASS' : responsable.length === 1 ? 'PARCIAL' : 'FALLA',
    `el núcleo registra ${responsable.length ? responsable.join(' + ') : 'ninguna firma de ejecución'}`,
  );

  const estado = Object.values(reglas).reduce(
    (peor, r) => (PEOR[r] > PEOR[peor] ? r : peor),
    'PASS',
  );

  return {
    clave,
    familia: familia ?? nucleo?.familia ?? null,
    slug: slug ?? nucleo?.slug ?? null,
    titulo: campos.titulo ?? rev?.titulo ?? null,
    tipo_documental: campos.tipo_documental ?? null,
    audiencias: campos.audiencias ?? [],
    lote: campos.lote ?? null,
    prioridad: campos.prioridad ?? null,
    version_contenido: campos.version_contenido ?? null,
    archivo: corpus?.archivo ?? null,
    archivo_sha256: corpus?.archivo_sha256 ?? null,
    bytes_cuerpo: Buffer.byteLength(cuerpoCorpus, 'utf8'),
    estado_corpus: estadoCorpus || null,
    nucleo: nucleo
      ? {
          estado: nucleo.estado ?? null,
          estado_documento: nucleo.estado_documento ?? null,
          es_vigente: vigente,
          numero: nucleo.numero ?? null,
          digest: almacenado || null,
          esquema_digest: esquema,
          autor: nucleo.autor ?? null,
          aprobador: nucleo.aprobador ?? null,
        }
      : null,
    sello_recalculado: sello,
    fuentes_conteo: fuentes.length,
    fuentes_etiquetas: fuentes.map((f) => (typeof f === 'string' ? f : f?.etiqueta || f?.slug || null)),
    origen_fuentes: fuentes.length > 0 && inv?.fuente
      ? 'revision_y_matriz'
      : fuentes.length > 0 ? 'revision' : inv?.fuente ? 'matriz' : 'ninguna',
    inventario: inv
      ? {
          clave_matriz: claveDeMatriz(clave),
          fuente: inv.fuente,
          responsable_rol: inv.responsable,
          criterio_aceptacion: inv.criterio,
          ruta_declarada: inv.ruta,
        }
      : null,
    reglas,
    estado_attest: estado,
    motivos,
  };
}

function resumir(piezas, inventario) {
  const cuenta = (selector) => piezas.reduce((acc, p) => {
    const k = selector(p);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const porRegla = {};
  for (const p of piezas) {
    for (const [regla, resultado] of Object.entries(p.reglas)) {
      porRegla[regla] ||= {};
      porRegla[regla][resultado] = (porRegla[regla][resultado] || 0) + 1;
    }
  }
  return {
    piezas: piezas.length,
    por_estado_attest: cuenta((p) => p.estado_attest),
    por_familia: cuenta((p) => p.familia),
    por_lote: cuenta((p) => p.lote),
    por_prioridad: cuenta((p) => p.prioridad),
    por_estado_corpus: cuenta((p) => p.estado_corpus),
    por_estado_nucleo: cuenta((p) => p.nucleo?.estado ?? 'sin_fila'),
    por_regla: porRegla,
    totales: {
      selladas_v1: piezas.filter((p) => p.nucleo?.esquema_digest === 'v1').length,
      sellos_reproducibles: piezas.filter((p) => p.reglas.sello_reproducible === 'PASS').length,
      vigentes_publicadas: piezas.filter((p) => p.reglas['vigencia_única'] === 'PASS').length,
      con_fuentes: piezas.filter((p) => p.fuentes_conteo > 0).length,
      sin_fuentes: piezas.filter((p) => p.fuentes_conteo === 0).length,
      inventario_declarado: piezas.filter((p) => p.reglas.inventario_declarado === 'PASS').length,
      no_pass: piezas.filter((p) => p.estado_attest !== 'PASS').map((p) => p.clave),
    },
    reconciliacion_inventario: {
      piezas_sin_fila_en_matriz: piezas.filter((p) => !p.inventario).map((p) => p.clave),
      solo_en_matriz: [...inventario.keys()].filter((k) => !piezas.some((p) => p.clave === k || p.clave === `GL-${k.slice(4)}`)).sort(),
    },
  };
}

export function construirAttest() {
  const corpus = leerCorpus();
  const { art, rev } = leerFixtures();
  const nucleo = leerNucleo();
  const inventario = leerInventario();
  const claves = [...new Set([
    ...corpus.keys(),
    ...art.keys(),
    ...rev.keys(),
    ...nucleo.porClave.keys(),
  ])].sort();
  const piezas = claves.map((clave) => evaluarPieza(
    clave,
    corpus.get(clave) || null,
    art.get(clave) || null,
    rev.get(clave) || null,
    nucleo.porClave.get(clave) || null,
    inventario,
  ));
  return {
    esquema: ESQUEMA_ATTEST,
    version: 1,
    descripcion: 'Attest estructurado por pieza del corpus editorial KH-13. Los estados del núcleo provienen del volcado de solo-lectura `docs/kh-13/attest/nucleo.json`; el sello se recalcula desde los fixtures rastreados en git.',
    entradas: {
      corpus: 'docs/kh-13/contenidos/**/*.md',
      identidad: 'docs/kh-13/importacion/articulos.json',
      revisiones: 'docs/kh-13/importacion/revisiones.json',
      inventario: 'docs/kh-13/03-matriz-maestra-contenidos.md',
      nucleo: 'docs/kh-13/attest/nucleo.json',
      nucleo_fuente: nucleo.meta.fuente ?? null,
    },
    vocabulario_reglas: ESTADOS_ATT,
    reglas: [
      'identidad_registrada',
      'clave_y_familia',
      'slug_conforme',
      'ruta_canonica',
      'titulo_coherente',
      'contenido_no_vacio',
      'sello_reproducible',
      'vigencia_única',
      'inventario_declarado',
      'fuentes_declara',
      'responsable_declarado',
      'criterio_aceptacion_declarado',
      'ruta_declarada_coherente',
      'lote_trazado',
      'estado_coherente',
      'trazabilidad_de_ejecucion',
    ],
    resumen: resumir(piezas, inventario),
    piezas,
  };
}

function serializar(attest) {
  return `${JSON.stringify(attest, null, 2)}\n`;
}

// KH-13.10.01 «congelar inventario»: alinea la línea `estado:` del frontmatter con el estado que el núcleo
// reporta para esa pieza. Solo toca esa línea, solo cuando el núcleo afirma un estado, y falla si el
// frontmatter no lo declara: un freeze no es una reescritura del corpus.
function congelarInventario(piezas) {
  const tocados = [];
  for (const p of piezas) {
    if (!p.archivo) continue;
    const estadoNucleo = p.nucleo?.estado;
    if (!estadoNucleo) throw new Error(`${p.clave}: el núcleo no reporta estado, no se puede congelar`);
    const absoluto = path.join(RAIZ, p.archivo);
    const texto = fs.readFileSync(absoluto, 'utf8');
    const cierre = texto.indexOf('\n---\n', 4);
    if (!texto.startsWith('---\n') || cierre < 0) throw new Error(`${p.archivo}: frontmatter sin delimitador`);
    const frente = texto.slice(0, cierre);
    if (!/^estado:/m.test(frente)) throw new Error(`${p.archivo}: el frontmatter no declara estado`);
    const nuevoFrente = frente.replace(/^estado:.*$/m, `estado: ${estadoNucleo}`);
    if (nuevoFrente === frente) continue;
    fs.writeFileSync(absoluto, nuevoFrente + texto.slice(cierre));
    tocados.push(p.clave);
  }
  return tocados;
}

const esMain = process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]);
if (esMain) {
  if (process.argv.includes('--congelar')) {
    const tocadas = congelarInventario(construirAttest().piezas);
    console.log(`[kh13-attest] inventario congelado: ${tocadas.length} archivos de corpus alineados al estado del núcleo`);
  }
  const attest = construirAttest();
  const texto = serializar(attest);
  if (process.argv.includes('--informe')) {
    // Cuerpo del log de evidencias: se imprime aquí para que el registro sea regenerable y no armado a mano.
    const { piezas, resumen } = attest;
    const reglas = Object.keys(piezas[0].reglas).sort();
    const nombre = (r) => r.padEnd(Math.max(...reglas.map((x) => x.length)) + 1);
    const n = (v) => String(v || 0).padStart(7);
    console.log(`\n== Reglas ==\n${nombre('regla')}${n('PASS')}${n('PARCIAL')}${n('FALLA')}${n('NA')}`);
    for (const r of reglas) {
      const c = resumen.por_regla[r] || {};
      console.log(nombre(r) + n(c.PASS) + n(c.PARCIAL) + n(c.FALLA) + n(c.NA));
    }
    const cuentaPor = (campo) => JSON.stringify(piezas.reduce((m, p) => {
      const k = String(p[campo] ?? 'sin_dato');
      m[k] = (m[k] || 0) + 1;
      return m;
    }, {}));
    console.log('\n== Estado agregado ==');
    console.log(cuentaPor('estado_attest'));
    console.log('familias', cuentaPor('familia'));
    console.log('lotes', cuentaPor('lote'));
    console.log(`estado corpus ${cuentaPor('estado_corpus')} | estado núcleo ${JSON.stringify(resumen.por_estado_nucleo)}`);
    console.log('revisiones vigentes', JSON.stringify(piezas.reduce((m, p) => {
      const k = `rev ${p.nucleo?.numero ?? 'sin fila'}`;
      m[k] = (m[k] || 0) + 1;
      return m;
    }, {})));
    console.log('origen de fuentes', cuentaPor('origen_fuentes'));
    console.log('\n== Reconciliación con la matriz ==');
    console.log('piezas sin fila en matriz:', JSON.stringify(resumen.reconciliacion_inventario.piezas_sin_fila_en_matriz));
    console.log('declaradas en matriz sin pieza:', JSON.stringify(resumen.reconciliacion_inventario.solo_en_matriz));
    const fallan = piezas.filter((p) => p.estado_attest === 'FALLA').map((p) => p.clave);
    console.log('\n== Piezas FALLA ==');
    console.log(fallan.length ? fallan.join(', ') : '(ninguna): las 169 piezas pasan las reglas duras');
    const soloMatriz = piezas.filter((p) => p.origen_fuentes === 'matriz').map((p) => p.clave);
    console.log(`\n== Piezas con fuentes solo en la matriz (${soloMatriz.length}) ==`);
    console.log(soloMatriz.join(', '));
  } else if (process.argv.includes('--stdout')) {
    process.stdout.write(texto);
  } else if (process.argv.includes('--check')) {
    const actual = fs.existsSync(ARCHIVO_ATTEST) ? fs.readFileSync(ARCHIVO_ATTEST, 'utf8') : '';
    if (actual !== texto) {
      console.error('[kh13-attest] El artefacto está derivado: vuelva a ejecutar el generador.');
      process.exit(1);
    }
    console.log(`[kh13-attest] vigente — ${attest.resumen.piezas} piezas, ${attest.resumen.totales.sellos_reproducibles} sellos reproducibles`);
  } else {
    fs.mkdirSync(DIR_ATTEST, { recursive: true });
    fs.writeFileSync(ARCHIVO_ATTEST, texto);
    console.log(`[kh13-attest] ${path.relative(RAIZ, ARCHIVO_ATTEST)} — ${attest.resumen.piezas} piezas`);
    console.log(JSON.stringify(attest.resumen.por_estado_attest));
  }
}
