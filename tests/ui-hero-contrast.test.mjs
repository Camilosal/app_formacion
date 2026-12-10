import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const tokens = read(join('src', 'styles', 'tokens.css'));
const components = read(join('src', 'styles', 'components.css'));
const heroPath = join('src', 'components', 'ui', 'Hero.astro');

// Superficies que deben presentar un hero con imagen de fondo.
const HERO_SURFACES = [
  join('src', 'pages', 'index.astro'),
  join('src', 'pages', 'explorar.astro'),
  join('src', 'pages', 'portafolio', 'index.astro'),
  join('src', 'pages', 'comunidad', 'index.astro'),
  join('src', 'pages', 'mi-aprendizaje', 'index.astro'),
  join('src', 'pages', 'marca', '[marca].astro'),
  join('src', 'pages', 'aula', '[programa]', '[leccion].astro'),
  join('src', 'pages', 'r', '[slug].astro'),
  join('src', 'pages', 'p', '[slug].astro'),
];

// Cada superficie de aterrizaje abre con UN encabezado de marca diseñado: la primitiva Hero,
// el hero a sangre del home, el patrón .ui-mini-hero o un h1 editorial vía primitiva/token.
// (El rediseño sustituyó el hero de imagen a sangre de las subpáginas por mini-heroes con
//  imagen lateral; lo que se conserva es que cada superficie expose un encabezado de marca coherente.)
function presentaEncabezadoDeMarca(rel) {
  const src = read(rel);
  if (/<Hero\b/.test(src) || /<ResourceHero\b/.test(src)) return true;
  if (/ui-mini-hero/.test(src)) return true;
  if (/<section[^>]*relative overflow-hidden/.test(src) && /<img[^>]*object-cover/.test(src)) return true;
  return [...src.matchAll(/<h1\b[^>]*>/g)].some((m) => /font-\[var\(--font-display\)\]|ui-editorial|ui-title|ui-section-title/.test(m[0]));
}

test('la primitiva de hero existe y capa imagen + scrim + contenido', () => {
  assert.ok(existsSync(join(ROOT, heroPath)), 'debe existir src/components/ui/Hero.astro');
  const hero = read(heroPath);
  for (const layer of ['ui-hero', 'ui-hero__media', 'ui-hero__scrim', 'ui-hero__content']) {
    assert.match(hero, new RegExp(layer), `el hero necesita la capa .${layer}`);
  }
  assert.match(hero, /\bimage\b/, 'el hero recibe su imagen por prop');
  assert.match(hero, /videoSrc/, 'el hero soporta fondo audiovisual por prop, sin obligarlo');
  assert.match(hero, /poster/, 'el video necesita póster para reduced-motion y carga lenta');
  assert.match(hero, /size/, 'el hero distingue banda, hero completo y editorial');
  assert.match(hero, /name="eyebrow"/, 'el hero permite una línea de contexto (migaja de pan) sobre el título');
});

test('la imagen decorativa del hero no ensucia la accesibilidad', () => {
  const hero = read(heroPath);
  assert.match(hero, /alt=""[\s\S]{0,120}?aria-hidden="true"|aria-hidden="true"[\s\S]{0,120}?alt=""/, 'la imagen de fondo debe declararse decorativa');
  assert.doesNotMatch(hero, /class="[^"]*\btext-(?:sm|base|lg|xl|[2-6]xl)\b[^"]*"[^>]*>\{title\}/, 'el título del hero usa una primitiva tipográfica');
  const image = read(join('src', 'components', 'media', 'ResourceImage.astro'));
  assert.match(image, /\{\.\.\.rest\}/, 'ResourceImage debe permitir pasar aria-hidden a la imagen decorativa');
});

test('los tokens de imagen y scrim existen en la capa semántica', () => {
  for (const name of ['--color-image-backdrop', '--color-on-image', '--hero-scrim-strong', '--hero-scrim-soft']) {
    assert.match(tokens, new RegExp(`${name}:`), `${name} debe definirse en tokens.css`);
  }
  assert.ok(parseFloat(tokens.match(/--hero-scrim-strong:\s*([\d.]+)/)[1]) >= 0.8, '--hero-scrim-strong debe ser ≥ 0.8 para garantizar 4.5:1');
});

test('el CSS del hero asegura fondo sólido, gradiente direccional y respeto de reduced-motion', () => {
  const heroRule = components.match(/\.ui-hero\s*\{([^}]*)\}/);
  assert.ok(heroRule, '.ui-hero debe definirse en components.css');
  assert.match(heroRule[1], /background:\s*var\(--color-image-backdrop\)/, 'debe haber tinte sólido por si la imagen falla o tarda');
  assert.match(heroRule[1], /isolation:\s*isolate/, 'el hero aísla su contexto de apilamiento para que el scrim no se mezcle con la página');

  const media = components.match(/\.ui-hero__media\s*\{([^}]*)\}/);
  assert.ok(media, '.ui-hero__media debe definirse en components.css');
  assert.match(media[1], /object-fit:\s*cover/, 'la imagen debe cubrir el hero sin deformarse');
  assert.match(media[1], /position:\s*absolute/, 'la imagen vive detrás del contenido');

  const scrim = components.match(/\.ui-hero__scrim\s*\{([^}]*)\}/);
  assert.ok(scrim, '.ui-hero__scrim debe definirse en components.css');
  assert.match(scrim[1], /linear-gradient/, 'el scrim es un gradiente direccional');
  assert.match(scrim[1], /var\(--hero-scrim-strong\)/, 'el gradiente usa el token fuerte');
  assert.match(scrim[1], /var\(--hero-scrim-soft\)/, 'el gradiente usa el token suave');

  const content = components.match(/\.ui-hero__content\s*\{([^}]*)\}/);
  assert.ok(content, '.ui-hero__content debe definirse en components.css');
  assert.match(content[1], /color:\s*var\(--color-on-image\)/, 'el texto del hero usa el color sobre imagen');

  // Las primitivas de título fijan su propio color: si el hero no las re-escribe, el título sale oscuro sobre la foto.
  const overImage = components.match(/\.ui-hero__content[^{]*\.ui-title[^{]*\{([^}]*)\}/);
  assert.ok(overImage, 'el hero debe re-escribir el color de las primitivas de título');
  assert.match(overImage[1], /var\(--color-on-image\)/, 'el título del hero usa el color sobre imagen, no el de la página');
  assert.match(components, /\.ui-hero__content[^{]*\.ui-display[^{]*\{[^}]*var\(--color-on-image\)/, 'lo mismo aplica para el título editorial');

  assert.match(
    components,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]{0,200}\.ui-hero__video\s*\{\s*display:\s*none/,
    'con movimiento reducido debe quedar el póster estático, no el video',
  );
});

// La aserción de arriba comprobaba media parte del contrato: que el video se va. Nunca comprobó que
// algo se quede en su lugar, y por eso el hueco sobrevivió: ocultar el único elemento de medio deja
// el hero pintando solo --color-image-backdrop con el título flotando sobre negro. El FAB de Gina se
// resolvió con un <img> hermano (medido en Chrome), así que el hero usa el mismo mecanismo.
test('el hero con video conserva medio visual bajo movimiento reducido', () => {
  const hero = read(heroPath);
  assert.match(
    hero,
    /<img class="ui-hero__media ui-hero__poster" src=\{poster\}/,
    'el respaldo es una imagen real en el DOM, no el atributo poster del <video>',
  );
  // Mismo archivo y misma URL literal que ya pide el atributo poster: el respaldo no introduce un recurso
  // nuevo en la página, que es la razón de ser un <img src={poster}> y no una imagen aparte.
  assert.match(hero, /<video[^>]*\bposter=\{poster\}/, 'el video declara su póster en la misma prop');
  assert.match(hero, /<img class="ui-hero__media ui-hero__poster"[^>]*alt=""[^>]*aria-hidden="true"/, 'y sigue siendo decorativo: el nombre lo da el título');

  // Las dos capas se intercambian: sin el reposo oculto, el img asomaría detrás del video.
  assert.match(components, /\.ui-hero__poster \{[^}]*display: none/, 'en motion normal el respaldo está guardado');
  assert.match(
    components,
    /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.ui-hero__video \{ display: none; \}[^}]*\.ui-hero__poster \{ display: block; \}/,
    'con movimiento reducido entra el respaldo en el lugar del video',
  );
});

// El mini-hero estiliza su título por selector de elemento (`.ui-mini-hero h1`), mientras que
// `.ui-lead` y `.ui-eyebrow` en la misma superficie ya se enganchan por clase. El acoplamiento a la
// etiqueta es lo que deja el contrato indecidible: una página que titule sin primitiva (como quedó
// /nosotros tras 95dbdd8) no puede demostrarse tipografiada, y un <h2> en el mismo header no recibe el
// tratamiento. Se pasa la superficie a la primitiva de título: la especificidad sube de (0,1,0) a
// (0,2,0) y gana sobre los valores de .ui-title, así que el render no cambia un píxel.
const MINI_HERO = [
  join('src', 'pages', 'explorar.astro'),
  join('src', 'pages', 'portafolio', 'index.astro'),
  join('src', 'pages', 'comunidad', 'index.astro'),
  join('src', 'pages', 'mi-aprendizaje', 'index.astro'),
  join('src', 'pages', 'rutas', 'index.astro'),
  join('src', 'pages', 'confianza', 'index.astro'),
  join('src', 'pages', 'ayuda', 'index.astro'),
  join('src', 'pages', 'ayuda', 'glosario', 'index.astro'),
  join('src', 'pages', 'nosotros', 'index.astro'),
];

test('el título del mini-hero es la primitiva ui-title, no un selector de elemento', () => {
  assert.doesNotMatch(components, /\.ui-mini-hero h1/, 'sale el acoplamiento por nombre de etiqueta');
  const regla = components.match(/\.ui-mini-hero \.ui-title \{([^}]*)\}/);
  assert.ok(regla, 'la superficie debe seguir mandando sobre la primitiva');
  for (const [propiedad, valor] of [
    ['font-family', 'var\\(--font-display\\)'],
    ['font-size', 'clamp\\(1\\.875rem, 3vw, 2\\.75rem\\)'],
    ['font-weight', '400'],
    ['line-height', '1\\.06'],
    ['color', 'var\\(--ids-color-forest\\)'],
  ]) {
    assert.match(regla[1], new RegExp(`${propiedad}: ${valor}`), `el título del mini-hero conserva ${propiedad}`);
  }
  assert.match(
    components,
    /@media \(max-width: 639px\) \{[\s\S]{0,220}\.ui-mini-hero \.ui-title \{ font-size: 1\.625rem; \}/,
    'y el ajuste móvil sigue enganchado a la misma primitiva',
  );
  for (const rel of MINI_HERO) {
    assert.match(read(rel), /<h1 class="ui-title">/, `${rel}: el título del mini-hero tiene que nombrar la primitiva`);
  }
});

test('todas las superficies clave abren con un encabezado de marca coherente', () => {
  const missing = HERO_SURFACES.filter((rel) => !presentaEncabezadoDeMarca(rel));
  assert.deepEqual(missing, [], `superficies sin encabezado de marca: ${missing.join(', ')}`);

  const resourceHero = read(join('src', 'components', 'recurso', 'ResourceHero.astro'));
  assert.match(resourceHero, /<Hero\b/, 'la ficha de recurso/programa debe componerse sobre la primitiva Hero, no duplicar el mecanismo');
});

test('el hero del home es a sangre completa y sin columna de imagen lateral', () => {
  const home = read(join('src', 'pages', 'index.astro'));
  assert.match(home, /<section[^>]*relative overflow-hidden/, 'el home abre con un hero a sangre completa');
  assert.match(home, /<img[^>]*object-cover/, 'el hero del home usa una imagen de fondo que cubre');
  assert.doesNotMatch(home, /rounded-\[2rem\][\s\S]{0,200}hero-granja/, 'la foto del home ya no va en una tarjeta redondeada aparte');
  assert.doesNotMatch(home, /Aprender haciendo<\/p>[\s\S]{0,200}Contenido claro/, 'se retira la tarjeta flotante que peleaba con la foto');
});

test('los controles dentro del hero conservan contraste sobre el scrim', () => {
  for (const control of ['ui-button-secondary', 'ui-button-ghost', 'ui-badge']) {
    const rule = components.match(new RegExp(`\\.ui-hero__content \\.${control}\\s*\\{([^}]*)\\}`));
    assert.ok(rule, `.ui-hero__content .${control} debe redefinirse: sobre imagen oscura su estilo claro desaparece`);
    assert.match(rule[1], /var\(--color-on-image\)/, `el texto de .${control} dentro del hero usa el color sobre imagen`);
  }
});

test('cada superficie abre con un único encabezado de marca y no duplica el mecanismo', () => {
  for (const rel of HERO_SURFACES) {
    const src = read(rel);
    assert.ok(presentaEncabezadoDeMarca(rel), `${rel} debe abrir con un encabezado de marca diseñado`);
    assert.doesNotMatch(src, /<PageHeader\b/, `${rel} no puede mezclar hero con encabezado de solo texto: daría dos h1`);
  }
  assert.equal((read(heroPath).match(/<h1\b/g) || []).length, 1, 'el hero aporta exactamente un h1');
});
