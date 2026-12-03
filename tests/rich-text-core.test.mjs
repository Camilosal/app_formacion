import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateAndNormalizeBloques } from '../src/lib/bloques-builder-core.mjs';
import {
  hasRichContent,
  markdownOrPlainToSafeHtml,
  renderRichHtmlForAula,
  sanitizeRichHtml,
} from '../src/lib/rich-text-core.mjs';

test('sanitizeRichHtml conserva formato enriquecido avanzado, componentes, fórmulas e imágenes y bloquea XSS', () => {
  const dirty = `
    <h1>Capítulo 1</h1>
    <h2>Objetivo Técnico</h2>
    <h4>Subsección</h4>
    <p style="text-align: justify">Texto <span class="rt-size-lg rt-color-emerald">grande verde</span> con <span class="rt-bg-yellow">fondo</span>, H<sub>2</sub>O y m<sup>2</sup>.</p>
    <p class="rt-indent-1">Con sangría <span class="rt-math-inline" data-latex="a^2 + b^2 = c^2">a^2+b^2=c^2</span>.</p>
    <div class="rt-callout rt-callout-warning">Tip de campo</div>
    <details class="rt-accordion" open><summary>Nota ampliable</summary><p>Detalle técnico</p></details>
    <div class="rt-cols-2"><div class="rt-col"><p>Col A</p></div><div class="rt-col"><p>Col B</p></div></div>
    <div class="rt-math-block" data-latex="Q = A \\cdot v">Q = A \\cdot v</div>
    <figure><img src="/uploads/foto_123.png" alt="Melipona" onerror="alert(1)" /><figcaption>Colmena</figcaption></figure>
    <a class="rt-cta-link" href="https://iwage.co/guia" target="_blank" onclick="steal()">Abrir guía</a>
    <a href="javascript:alert(9)">Link malicioso</a>
    <table><thead><tr><th>Parámetro</th><th>Valor</th></tr></thead><tbody><tr><td>Humedad</td><td>14%</td></tr></tbody></table>
    <script>alert("xss")</script>
    <iframe src="https://evil.com"></iframe>
  `;

  const clean = sanitizeRichHtml(dirty);
  assert.ok(clean.includes('<h1>Capítulo 1</h1>'));
  assert.ok(clean.includes('<h2>Objetivo Técnico</h2>'));
  assert.ok(clean.includes('<h4>Subsección</h4>'));
  assert.ok(clean.includes('<p class="rt-align-justify">'));
  assert.ok(clean.includes('class="rt-size-lg rt-color-emerald"'));
  assert.ok(clean.includes('class="rt-bg-yellow"'));
  assert.ok(clean.includes('<sub>2</sub>'));
  assert.ok(clean.includes('<sup>2</sup>'));
  assert.ok(clean.includes('class="rt-indent-1"'));
  assert.ok(clean.includes('class="rt-callout rt-callout-warning"'));
  assert.ok(clean.includes('<details class="rt-accordion" open><summary>Nota ampliable</summary>'));
  assert.ok(clean.includes('<div class="rt-cols-2"><div class="rt-col">'));
  assert.ok(clean.includes('class="rt-math-block" data-latex="Q = A \\cdot v"'));
  assert.ok(clean.includes('class="rt-math-inline" data-latex="a^2 + b^2 = c^2"'));
  assert.ok(clean.includes('<img src="/uploads/foto_123.png" alt="Melipona" loading="lazy" />'));
  assert.ok(clean.includes('class="rt-cta-link" href="https://iwage.co/guia" target="_blank" rel="noopener noreferrer"'));
  assert.ok(clean.includes('<table><thead><tr><th>Parámetro</th>'));
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('<iframe'), false);
  assert.equal(clean.includes('onerror'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('javascript:'), false);
});

test('markdownOrPlainToSafeHtml mantiene compatibilidad con Markdown legado y soporta H1/H4 y fórmulas $$', () => {
  const md = '# Encabezado 1\n\n#### Subtítulo 4\n\nPárrafo con **negrita**, precio $50 vs $80, fórmula $E=mc^2$ y [enlace](https://iwage.co).\n\n$$Q = A \\cdot v$$\n\n- Primer punto\n- Segundo punto';
  const html = markdownOrPlainToSafeHtml(md);
  assert.ok(html.includes('<h1>Encabezado 1</h1>'));
  assert.ok(html.includes('<h4>Subtítulo 4</h4>'));
  assert.ok(html.includes('<strong>negrita</strong>'));
  assert.ok(html.includes('$50 vs $80'));
  assert.ok(html.includes('class="rt-math-inline" data-latex="E=mc^2"'));
  assert.ok(html.includes('class="rt-math-block" data-latex="Q = A \\cdot v"'));
  assert.ok(html.includes('href="https://iwage.co"'));
  assert.ok(html.replace(/\n+/g, '').includes('<ul><li>Primer punto</li><li>Segundo punto</li></ul>'));
});

test('renderRichHtmlForAula renderiza KaTeX inline y en bloque de forma segura y bloquea XSS en data-latex', () => {
  const html = renderRichHtmlForAula(
    '<p>Fórmula <span class="rt-math-inline" data-latex="\\frac{a}{b}">x</span></p><div class="rt-math-block" data-latex="Q = A \\cdot v"><span class="nested">preview</span></div><script>evil()</script>',
  );
  assert.ok(html.includes('class="katex"'));
  assert.ok(html.includes('katex-display'));
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('evil()'), false);
  assert.equal(html.includes('data-latex='), false);

  const xssMath = renderRichHtmlForAula(
    '<span class="rt-math-inline" data-latex="\\href{javascript:alert(1)}{click} + <script>alert(2)</script>">x</span>',
  );
  assert.equal(xssMath.includes('<script>alert(2)</script>'), false);
  assert.equal(xssMath.includes('href="javascript:'), false);
});

test('hasRichContent y validateAndNormalizeBloques aceptan imagen o fórmula sola y rechazan bloque vacío', () => {
  assert.equal(hasRichContent('<p><br></p>'), false);
  assert.equal(hasRichContent('<figure><img src="/uploads/demo.png" alt="x" /></figure>'), true);
  assert.equal(hasRichContent('<div class="rt-math-block" data-latex="E=mc^2"></div>'), true);

  const ok = validateAndNormalizeBloques([
    {
      __component: 'leccion.texto-enriquecido',
      titulo: 'Lectura visual',
      contenido: '<p>Hola <b>mundo</b></p><script>bad()</script>',
    },
  ]);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.bloques[0].contenido, '<p>Hola <b>mundo</b></p>');
  }

  const empty = validateAndNormalizeBloques([
    { __component: 'leccion.texto-enriquecido', contenido: '<p>   <br> </p>' },
  ]);
  assert.equal(empty.ok, false);
});
