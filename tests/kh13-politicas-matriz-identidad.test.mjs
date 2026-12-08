import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { POLITICAS, findPoliticaBySlug, SLUGS_JUBILADOS } from '../src/lib/kh13-politicas-framework.ts';
import { canonicalUrl, validarSlugEditorial } from '../src/lib/kh13-editorial-taxonomia.mjs';

// KH-13.4 (defecto 9): el catálogo estático es el respaldo del Centro de Confianza, no una segunda
// autoridad. La identidad de cada política (id, título, slug, cobertura POL y trazabilidad MCN) se
// lee de los tres documentos autorativos del repo, así que una divergencia entre el catálogo y la
// matriz deja de ser una opinión y falla la suite.
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOC_MATRIZ = join(RAIZ, 'docs/kh-13/03-matriz-maestra-contenidos.md');
const DOC_NORMATIVA = join(RAIZ, 'docs/kh-13/04-matriz-cumplimiento-normativo.md');
const DIR_CORPUS = join(RAIZ, 'docs/kh-13/contenidos/confianza');

const matriz = readFileSync(DOC_MATRIZ, 'utf8');
const normativa = readFileSync(DOC_NORMATIVA, 'utf8');

// §4 — | CF-01 | Términos generales y condiciones de uso | POL-01, 25 | …
const TITULO_POR_CF = new Map();
for (const m of matriz.matchAll(/^\|\s*(CF-\d{2})\s*\|\s*([^|]+?)\s*\|/gm)) {
  if (!TITULO_POR_CF.has(m[1])) TITULO_POR_CF.set(m[1], m[2]);
}

// §4.1 — | POL-16 — Accesibilidad/inclusión | CF-12 | …
const POL_POR_CF = new Map();
for (const m of matriz.matchAll(/^\|\s*(POL-\d{2})\s*—[^|]*\|\s*(CF-\d{2})\s*\|/gm)) {
  const cf = m[2];
  if (!POL_POR_CF.has(cf)) POL_POR_CF.set(cf, []);
  POL_POR_CF.get(cf).push(m[1]);
}
for (const lista of POL_POR_CF.values()) lista.sort();

// 04 §5 — | CF-01 | MCN-COM-01, MCN-COM-05, … | JUR/DIR | …
const MCN_POR_CF = new Map();
const REVISOR_POR_CF = new Map();
for (const m of normativa.matchAll(/^\|\s*(CF-\d{2})\s*\|\s*((?:MCN-[A-Z]+-\d{2}(?:\s*,\s*)?)+)\s*\|\s*([^|]+?)\s*\|/gm)) {
  if (MCN_POR_CF.has(m[1])) continue;
  MCN_POR_CF.set(m[1], m[2].split(/\s*,\s*/).filter(Boolean).sort());
  REVISOR_POR_CF.set(m[1], m[3]);
}

// Corpus — docs/kh-13/contenidos/confianza/CF-01-*.md con `id:`, `titulo:` y `slug:` en frontmatter.
const CORPUS = new Map();
for (const archivo of readdirSync(DIR_CORPUS).sort()) {
  if (!/^CF-\d{2}-.+\.md$/.test(archivo)) continue;
  const texto = readFileSync(join(DIR_CORPUS, archivo), 'utf8');
  const front = texto.split('\n---\n')[0];
  const id = /^id:\s*(CF-\d{2})\s*$/m.exec(front)?.[1];
  const titulo = /^titulo:\s*(.+?)\s*$/m.exec(front)?.[1];
  const slug = /^slug:\s*([a-z0-9-]+)\s*$/m.exec(front)?.[1];
  if (id) CORPUS.set(id, { titulo, slug, archivo });
}

describe('KH-13.4 defecto 9 — identidad del catálogo contra la matriz y el corpus', () => {
  it('las fuentes autorativas declaran las doce políticas', () => {
    assert.equal(TITULO_POR_CF.size, 12, 'matriz §4 debe enumerar CF-01 a CF-12');
    assert.equal(POL_POR_CF.size, 12, 'matriz §4.1 debe asignar cada POL a un CF');
    assert.equal(MCN_POR_CF.size, 12, 'matriz normativa §5 debe listar MCN por CF');
    assert.equal(CORPUS.size, 12, 'el corpus confianza debe tener un archivo por CF');
  });

  it('cada entrada tiene el título y el slug del documento de la matriz', () => {
    for (const pol of POLITICAS) {
      const esperado = TITULO_POR_CF.get(pol.id);
      assert.ok(esperado, `${pol.id} no existe en la matriz maestra`);
      assert.equal(pol.titulo, esperado, `${pol.id} anuncia un asunto distinto al de la matriz`);
      assert.equal(pol.slugPropuesto, CORPUS.get(pol.id)?.slug, `${pol.id} usa un slug ajeno al corpus`);
    }
  });

  it('cada entrada cubre exactamente los POL que la matriz le asigna', () => {
    for (const pol of POLITICAS) {
      assert.deepEqual(
        [...pol.conceptosPol].sort(),
        POL_POR_CF.get(pol.id) || [],
        `${pol.id} declara una cobertura POL distinta a la matriz §4.1`,
      );
    }
  });

  it('cada entrada traza los controles MCN de la matriz normativa', () => {
    for (const pol of POLITICAS) {
      assert.deepEqual(
        [...pol.trazabilidadMCN].sort(),
        MCN_POR_CF.get(pol.id) || [],
        `${pol.id} declara una trazabilidad MCN distinta a la matriz normativa §5`,
      );
    }
  });

  it('cada entrada declara el revisor de la matriz normativa', () => {
    for (const pol of POLITICAS) {
      assert.equal(
        pol.responsablePropuesto,
        REVISOR_POR_CF.get(pol.id),
        `${pol.id} anuncia un responsable distinto al de la matriz normativa §5`,
      );
    }
  });

  it('los doce identificadores son únicos y sus URLs canónicas no colisionan', () => {
    const ids = POLITICAS.map((p) => p.id);
    const slugs = POLITICAS.map((p) => p.slugPropuesto);
    assert.equal(new Set(ids).size, 12, 'dos entradas comparten identificador');
    assert.equal(new Set(slugs).size, 12, 'dos entradas comparten slug');
    for (const pol of POLITICAS) {
      assert.ok(validarSlugEditorial(pol.slugPropuesto).ok, `${pol.id} tiene slug inválido`);
      assert.equal(canonicalUrl({ familia: 'politica', slug: pol.slugPropuesto }), `/confianza/${pol.slugPropuesto}`);
    }
  });

  it('el slug publicado en el núcleo resuelve la misma entrada del catálogo', () => {
    for (const [id, doc] of CORPUS) {
      const pol = findPoliticaBySlug(doc.slug);
      assert.equal(pol?.id, id, `/${doc.slug} debe resolver ${id}, no ${pol?.id ?? 'nada'}`);
      assert.equal(pol.titulo, doc.titulo, `${id} y su documento divergen de título`);
    }
  });

  it('ninguna entrada conserva los asuntos jubilados del mapa anterior', () => {
    const textos = POLITICAS.map((p) => `${p.titulo} ${p.slugPropuesto}`).join(' | ').toLowerCase();
    assert.ok(!textos.includes('transparencia-y-cambios'), 'CF-01 ya no es un documento aparte');
    assert.ok(!textos.includes('consentimientos-y-autorizaciones'), 'los consentimientos viven en CF-02/CF-03');
    assert.ok(!textos.includes('aliados-y-terceros'), 'los aliados viven en CF-12 (POL-24)');
    assert.ok(!textos.includes('certificaciones-y-constancias'), 'los reconocimientos viven en CF-07');
  });

  it('los slugs jubilados apuntan a una entrada viva y no chocan con los actuales', () => {
    const vivos = new Set(POLITICAS.map((p) => p.slugPropuesto));
    const jubilados = Object.keys(SLUGS_JUBILADOS);
    assert.equal(jubilados.length, 12, 'el mapa original tenía doce URLs que clausurar');
    for (const [slug, id] of Object.entries(SLUGS_JUBILADOS)) {
      assert.ok(!vivos.has(slug), `${slug} está a la vez jubilado y vigente`);
      assert.ok(POLITICAS.some((p) => p.id === id), `${slug} apunta a ${id}, que no existe`);
      assert.equal(validarSlugEditorial(slug).ok, true, `${slug} no es un slug válido`);
    }
  });

  it('la ruta de detalle clausura los slugs jubilados con 301 en vez de dejarlos en 404', () => {
    const pagina = readFileSync(join(RAIZ, 'src/pages/confianza/[slug].astro'), 'utf8');
    assert.match(pagina, /politicaPorSlugJubilado/);
    assert.match(pagina, /Astro\.redirect\([^)]*301\)/);
  });
});
