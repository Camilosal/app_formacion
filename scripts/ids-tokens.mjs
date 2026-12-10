// HU-02-01 · Genera src/styles/tokens.css desde el JSON candidato del IDS (IC-UX-004) y lo
// reconcilia con los valores de runtime que ya tienen contraste AA probado.
//
// Regla de reconciliación: el JSON manda en la ESTRUCTURA (capas, nombres, alias) y runtime manda
// en el VALOR cuando ese valor está probado. Ningún token del JSON queda sin disposición explícita,
// así que la paleta no puede cambiarse en silencio — ese es el fallo que esta guarda cierra.
//
// Uso:  node scripts/ids-tokens.mjs            → escribe src/styles/tokens.css
//       node scripts/ids-tokens.mjs --check    → no escribe; sale 1 si el CSS versionado difiere
//       node scripts/ids-tokens.mjs --report   → disposición de cada token candidato del IDS
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
export const IDS_JSON = join('docs', 'kh-14 Interfaz UX', 'IC-UX-004-IDS-Tokens-v0.1.0.tokens.json');
export const OUT = join('src', 'styles', 'tokens.css');

// --------------------------------------------------------------------------- JSON del IDS
// Deja { 'primitive.color.forest': '#294C38', ... }. Un color llega como {hex}, una medida como
// {value,unit} y un alias del propio JSON como {primitive.color.paper}: los tres se aplanan.
function aplanar(nodo, prefijo, salida) {
  if (nodo && typeof nodo === 'object') {
    if ('$value' in nodo) return aplanar(nodo.$value, prefijo, salida);
    if ('hex' in nodo) { salida[prefijo] = String(nodo.hex).toUpperCase(); return salida; }
    if ('value' in nodo && 'unit' in nodo) { salida[prefijo] = `${nodo.value}${nodo.unit}`; return salida; }
    const claves = Object.keys(nodo).filter((k) => k !== '$type');
    if (claves.length === 1) return aplanar(nodo[claves[0]], prefijo, salida);
    for (const k of claves) aplanar(nodo[k], prefijo ? `${prefijo}.${k}` : k, salida);
    return salida;
  }
  salida[prefijo] = Array.isArray(nodo) ? nodo.join(', ') : String(nodo);
  return salida;
}

const idsTexto = readFileSync(join(ROOT, IDS_JSON), 'utf8');
export const IDS = aplanar(JSON.parse(idsTexto), '', {});
export const SHA_JSON = createHash('sha256').update(idsTexto).digest('hex').slice(0, 16);

// --------------------------------------------------------- valores de runtime ya probados
// Cada entrada es literal: es lo que hoy consume el portal y lo que verifican los contratos
// ui-typography-scale, ui-page-width y ui-hero-contrast. Mover uno es un cambio visual deliberado.
export const RUNTIME = {
  // Primitivas de paleta (IDS v0.1.0 — mismos hex que el JSON candidato)
  '--ids-color-paper': '#F5F3EB',
  '--ids-color-white': '#FFFFFF',
  '--ids-color-ink': '#262C29',
  '--ids-color-forest': '#294C38',
  '--ids-color-sage': '#829477',
  '--ids-color-clay': '#BA7858',
  '--ids-color-sand': '#D9C9A7',
  '--ids-color-muted': '#59665A',
  '--ids-color-clay-deep': '#8C4B32',
  '--ids-color-border': '#758371',
  '--ids-color-link': '#375E47',
  '--ids-color-success': '#356044',
  '--ids-color-warning': '#795210',
  '--ids-color-danger': '#9D3432',
  '--ids-color-info': '#315E78',
  '--ids-color-forest-hover': '#203C2C',
  '--ids-color-forest-pressed': '#183124',
  '--ids-color-soft-green': '#E3E9DE',
  '--ids-color-soft-warm': '#EDE4D4',
  '--ids-color-soft-red': '#F8E7E5',
  '--ids-color-soft-blue': '#E8EFF4',
  '--ids-color-soft-gray': '#E9EAEB',

  // Legacy tokens (kept for backward compat, mapped to IDS)
  '--forest-950': '#183124',
  '--forest-900': '#294C38',
  '--forest-700': '#375E47',
  '--forest-100': '#E3E9DE',
  '--clay-600': '#BA7858',
  '--ink-900': '#262C29',
  '--ink-700': '#59665A',
  '--ink-500': '#59665A',
  '--paper': '#F5F3EB',
  '--white': '#FFFFFF',

  '--color-surface': 'var(--ids-color-paper)',
  '--color-surface-raised': 'var(--ids-color-white)',
  '--color-surface-muted': 'var(--ids-color-soft-green)',
  '--color-surface-selected': 'var(--ids-color-soft-green)',
  '--color-surface-annotation': 'var(--ids-color-soft-warm)',
  '--color-overlay': 'var(--ids-color-forest-pressed)',

  '--color-text': 'var(--ids-color-ink)',
  '--color-text-muted': 'var(--ids-color-muted)',
  '--color-text-brand': 'var(--ids-color-forest)',
  '--color-text-link': 'var(--ids-color-link)',
  '--color-text-accent': 'var(--ids-color-clay-deep)',

  '--color-border': 'var(--ids-color-border)',
  '--color-border-control': 'var(--ids-color-border)',

  '--color-brand': 'var(--brand-primary, var(--ids-color-forest))',
  '--color-brand-hover': 'var(--ids-color-forest-hover)',
  '--color-brand-pressed': 'var(--ids-color-forest-pressed)',
  '--color-on-brand': 'var(--brand-on-primary, var(--ids-color-white))',
  '--color-brand-soft': 'var(--brand-soft, var(--ids-color-soft-green))',
  '--color-brand-border': 'var(--brand-border, #b9c5b4)',
  '--color-accent': 'var(--brand-accent, var(--ids-color-clay))',
  '--color-focus': 'var(--focus-ring, var(--ids-color-forest))',

  '--color-success': 'var(--ids-color-success)',
  '--color-success-soft': 'var(--ids-color-soft-green)',
  '--color-warning': 'var(--ids-color-warning)',
  '--color-warning-soft': 'var(--ids-color-soft-warm)',
  '--color-danger': 'var(--ids-color-danger)',
  '--color-danger-soft': 'var(--ids-color-soft-red)',
  '--color-info': 'var(--ids-color-info)',
  '--color-info-soft': 'var(--ids-color-soft-blue)',
  '--color-neutral-soft': 'var(--ids-color-soft-gray)',

  '--color-image-backdrop': '#0c1f16',
  '--color-on-image': '#ffffff',
  '--hero-scrim-strong': '0.86',
  '--hero-scrim-soft': '0.34',

  '--font-sans': '"Inter", "Manrope", "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif',
  '--font-display': '"Source Serif 4", "Fraunces", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
  '--font-editorial': 'var(--font-display)',
  '--font-ui': 'var(--font-sans)',

  '--text-xs': '0.75rem',
  '--text-sm': '0.875rem',
  '--text-base': '1rem',
  '--text-lg': 'clamp(1.05rem, 1rem + 0.35vw, 1.1875rem)',
  '--text-xl': 'clamp(1.15rem, 1.05rem + 0.45vw, 1.375rem)',
  '--text-2xl': 'clamp(1.4rem, 1.25rem + 0.6vw, 1.625rem)',
  '--text-3xl': 'clamp(1.6rem, 1.35rem + 1vw, 2rem)',
  '--text-4xl': 'clamp(1.8rem, 1.5rem + 1.4vw, 2.375rem)',
  '--text-5xl': 'clamp(2rem, 1.7rem + 1.8vw, 2.75rem)',
  '--text-6xl': 'clamp(2.25rem, 1.9rem + 2.2vw, 3rem)',
  '--text-editorial': 'clamp(2.25rem, 1.5rem + 3.5vw, 4.5rem)',
  '--text-card-title': 'clamp(0.9375rem, 0.875rem + 0.25vw, 1.0625rem)',

  '--space-1': '0.25rem',
  '--space-2': '0.5rem',
  '--space-3': '0.75rem',
  '--space-4': '1rem',
  '--space-5': '1.5rem',
  '--space-6': '2rem',
  '--space-7': '3rem',
  '--space-8': '4rem',

  '--container-sm': '40rem',
  '--container-md': '48rem',
  '--container-lg': '64rem',
  '--container-xl': '76rem',
  '--container-page': '85rem',
  '--shell-sticky-offset': '5.25rem',

  '--radius-sm': '0.5rem',
  '--radius-md': '0.5rem',
  '--radius-lg': '0.75rem',
  '--radius-xl': '1rem',

  '--shadow-sm': '0 1px 2px rgb(38 44 41 / 0.06)',
  '--shadow-md': '0 8px 24px rgb(41 76 56 / 0.08)',
  '--shadow-lg': '0 24px 60px -28px rgb(38 44 41 / 0.38)',

  '--control-height': '2.75rem',
  '--motion-fast': '120ms',
  '--motion-normal': '180ms',
};

// Tokens que inyecta otra capa del sistema en tiempo de solicitud (tema por marca:
// src/lib/tema-marca.ts y src/lib/tema-contraste.mjs). Declararlos aquí congelaría la identidad
// de un tenant en la hoja compartida, así que se dejan como externos deliberadamente.
export const EXTERNOS = new Set([
  '--brand-primary', '--brand-accent', '--brand-surface', '--brand-badge-text',
  '--brand-on-primary', '--brand-soft', '--brand-border', '--focus-ring',
]);

// Vocabulario IDS que no llegó a runtime como nombre propio. --color-text-link y --color-text-accent
// son hoy tokens reales de la hoja (Semantic text), y los alias de superficie/controles/gutters no
// tienen consumidor en el portal tras la fusión: se declaran vacíos en vez de emitir vocabulario muerto.
export const ALIAS = [];

// Disposición de cada familia de tokens candidatos. 'diferido' obliga a causa: así el acta no
// puede decir "IDS adoptado" cuando hay grupos que no se activaron.
export const RECONCILIO = {
  'primitive.color': ['runtime', 'la paleta runtime es la del IDS (IC-UX-005): los hex coinciden uno a uno y los pares AA activos se miden en PARES_CONTRASTE'],
  'primitive.color.sage': ['runtime', 'activada con el valor IDS y consumida en la portada (index.astro) sobre el bloque forest'],
  'primitive.color.sand': ['runtime', 'activada con el valor IDS; sin consumidor todavía, EP-04 decide su uso'],
  'primitive.color.forest-pressed': ['runtime', 'adoptada en --color-brand-pressed y como fondo del ::backdrop (--color-overlay)'],
  'primitive.space': ['runtime', 'runtime expone 8 pasos en rem que Tailwind ya consume; los 10 en px duplicarían la escala'],
  'primitive.radius': ['runtime', 'la escala runtime 0.5→1rem la consumen .ui-card, .ui-button y los campos; la candidata (0–12px) no llega al equivalente al xl'],
  'primitive.duration': ['runtime', '--motion-fast/--motion-normal con prefers-reduced-motion probado en base.css'],
  'primitive.font': ['runtime', 'Inter y Source Serif 4 se auto-alojan en /fonts (OFL, font-display: swap); las familias IDS (Manrope/Fraunces) quedan de reserva y el mono lo fija Tailwind'],
  'primitive.weight': ['runtime', 'los pesos 400–700 son exactamente las caras OFL auto-alojadas en @font-face; components.css fija dónde se usan'],
  'primitive.size': ['runtime', 'la escala runtime es fluida (clamp) y está probada en ui-typography-scale; una fija en px la reemplazaría por otra más estrecha'],
  'semantic.surface': ['runtime', 'cada superficie IDS apunta a la superficie runtime equivalente'],
  'semantic.text': ['runtime', 'ídem; on-action lo decide el cálculo de contraste por marca'],
  'semantic.action': ['runtime', 'adoptado tal cual: primary/hover/pressed son forest, forest-hover y forest-pressed; el tema por marca puede sobreescribir la base'],
  'semantic.border': ['runtime', 'adoptado: el separador toma primitive.color.border (#758371), 3.61:1 sobre la hoja, que con ello también delimita controles y cumple WCAG 1.4.11'],
  'semantic.focus': ['runtime', 'el anillo adopta forest como respaldo del anillo por marca (var(--focus-ring, …)); el azul #0b6bcb de la etapa anterior se retiró'],
  'semantic.status': ['runtime', 'los cuatro estados runtime superan AA sobre sus softs'],
  'semantic.accent': ['runtime', 'clay queda como acento decorativo (--color-accent, 3.2:1) y clay-deep como acento textual (--color-text-accent, 5.97:1); sage sin papel de acento'],
  'component.button': ['runtime', 'radio, fondo, foreground y 44px de altura mínima coinciden con el patrón .ui-button actual'],
  'component.card': ['runtime', 'radio y padding ya los porta .ui-card'],
  'component.focus': ['runtime', 'runtime dibuja 3px con offset 3px, por encima de los 2px candidatos'],
  'layout.breakpoint': ['diferido', 'los breakpoints los fija Tailwind v4; duplicarlos crea dos fuentes de verdad'],
  'layout.container': ['runtime', '--container-page 85rem son los 1360px de layout.container.max (IC-UX-005); los gutters 16/32px viven en --space-4/--space-6'],
};

// ------------------------------------------------------------------------------------------------ generación
export const BLOQUES = [
  ['Palette primitives', ['--ids-color-paper', '--ids-color-white', '--ids-color-ink', '--ids-color-forest', '--ids-color-sage', '--ids-color-clay', '--ids-color-sand', '--ids-color-muted', '--ids-color-clay-deep', '--ids-color-border', '--ids-color-link', '--ids-color-success', '--ids-color-warning', '--ids-color-danger', '--ids-color-info', '--ids-color-forest-hover', '--ids-color-forest-pressed', '--ids-color-soft-green', '--ids-color-soft-warm', '--ids-color-soft-red', '--ids-color-soft-blue', '--ids-color-soft-gray']],
  ['Legacy tokens (kept for backward compat, mapped to IDS)', ['--forest-950', '--forest-900', '--forest-700', '--forest-100', '--clay-600', '--ink-900', '--ink-700', '--ink-500', '--paper', '--white']],
  ['Semantic surface', ['--color-surface', '--color-surface-raised', '--color-surface-muted', '--color-surface-selected', '--color-surface-annotation', '--color-overlay']],
  ['Semantic text', ['--color-text', '--color-text-muted', '--color-text-brand', '--color-text-link', '--color-text-accent']],
  ['Semantic borders & focus', ['--color-border', '--color-border-control']],
  ['Brand system', ['--color-brand', '--color-brand-hover', '--color-brand-pressed', '--color-on-brand', '--color-brand-soft', '--color-brand-border', '--color-accent', '--color-focus']],
  ['Status', ['--color-success', '--color-success-soft', '--color-warning', '--color-warning-soft', '--color-danger', '--color-danger-soft', '--color-info', '--color-info-soft', '--color-neutral-soft']],
  ['Image hero', ['--color-image-backdrop', '--color-on-image', '--hero-scrim-strong', '--hero-scrim-soft']],
  ['Typography — editorial = Source Serif 4 (Fraunces fallback), UI = Inter (Manrope fallback)', ['--font-sans', '--font-display', '--font-editorial', '--font-ui']],
  ['Text scale', ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl', '--text-editorial', '--text-card-title']],
  ['Spacing', ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6', '--space-7', '--space-8']],
  ['Layout', ['--container-sm', '--container-md', '--container-lg', '--container-xl', '--container-page', '--shell-sticky-offset']],
  ['Radius', ['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl']],
  ['Shadows', ['--shadow-sm', '--shadow-md', '--shadow-lg']],
  ['Controls', ['--control-height']],
  ['Motion', ['--motion-fast', '--motion-normal']],
];

// Explicaciones que viajan al CSS generado: quien edite la hoja sin leer el script ve el porqué.
export const NOTAS = {
  '--container-page': '1360px — wider per prototype',
  '--color-overlay': 'fondo del ::backdrop de los diálogos (portado de kh14.2-i1)',
  '--shadow-lg': 'elevación de diálogos: geometría y opacidad de kh14.2-i1, tinte de la tinta de --shadow-sm; se referenciaba sin declararse',
};

// Comentarios completos que anteceden a un token cuando una línea no alcanza para explicar el porqué.
export const COMENTARIOS_PRE = {
  '--shell-sticky-offset': [
    '',
    '  /* Desplazamiento de lo que queda fijo justo debajo del chrome del portal. Vive en un token porque',
    '   sigue el alto del header (min-h-[68px] + borde + aire) y el modo embebido lo deja sin header. */',
  ],
};

// Caras OFL auto-alojadas (public/fonts): las dos familias editoriales del portal, con reserva del
// sistema detrás (ver RUNTIME). font-display: swap evita texto invisible en conexiones lentas.
export const FONT_FACES = [
  ['Inter', 'normal', '400', 'inter-latin-400-normal.woff2'],
  ['Inter', 'normal', '500', 'inter-latin-500-normal.woff2'],
  ['Inter', 'normal', '600', 'inter-latin-600-normal.woff2'],
  ['Inter', 'normal', '700', 'inter-latin-700-normal.woff2'],
  ['Source Serif 4', 'normal', '400', 'source-serif-4-latin-400-normal.woff2'],
  ['Source Serif 4', 'italic', '400', 'source-serif-4-latin-400-italic.woff2'],
  ['Source Serif 4', 'normal', '600', 'source-serif-4-latin-600-normal.woff2'],
  ['Source Serif 4', 'normal', '700', 'source-serif-4-latin-700-normal.woff2'],
];

export function generar() {
  const diferidos = Object.values(RECONCILIO).filter((d) => d[0] === 'diferido').length;
  const lineas = [
    '/* Primitives and semantic tokens. Components must consume the semantic layer. */',
    '/* GENERADO por scripts/ids-tokens.mjs — no editar a mano.',
    `   Fuente: ${IDS_JSON} (sha256 ${SHA_JSON}).`,
    `   Reconciliación: ${Object.keys(RUNTIME).length} tokens de runtime activos · ${ALIAS.length} alias IDS · grupos diferidos con causa: ${diferidos}.`,
    '   Regla: el JSON candidato manda la estructura; runtime manda el valor cuando está probado. */',
    '/* Brand webfonts (self-hosted, subset latin) so the redesign renders identically',
    '   on any OS. font-display: swap avoids invisible text on slow connections. */',
    ...FONT_FACES.map(([familia, estilo, peso, archivo]) =>
      `@font-face { font-family: "${familia}"; font-style: ${estilo}; font-weight: ${peso}; font-display: swap; src: url("/fonts/${archivo}") format("woff2"); }`),
    '',
    '/* ── IDS v0.1.0 — Primitive tokens (aligned with IC-UX-005 prototype) ── */',
    ':root {',
  ];
  const vistos = new Set();
  const secciones = [];
  for (const [titulo, nombres] of BLOQUES) {
    const pendientes = nombres.filter((n) => !(n in RUNTIME) && !ALIAS.some((a) => a[0] === n));
    if (pendientes.length) throw new Error(`bloque "${titulo}" nombra tokens sin valor: ${pendientes.join(', ')}`);
    const repetidos = nombres.filter((n) => vistos.has(n));
    if (repetidos.length) throw new Error(`tokens emitidos dos veces: ${repetidos.join(', ')}`);
    nombres.forEach((n) => vistos.add(n));
    const seccion = [`  /* ${titulo} */`];
    for (const n of nombres) {
      seccion.push(...(COMENTARIOS_PRE[n] ?? []));
      const valor = RUNTIME[n] ?? ALIAS.find((a) => a[0] === n)[1];
      seccion.push(`  ${n}: ${valor};${NOTAS[n] ? ` /* ${NOTAS[n]} */` : ''}`);
    }
    secciones.push(seccion.join('\n'));
  }
  // Los alias deben estar nombrados en un bloque: la hoja no puede emitir vocabulario en silencio.
  for (const [nombre] of ALIAS) {
    if (!vistos.has(nombre)) throw new Error(`alias declarado pero no emitido: ${nombre}`);
  }
  lineas.push(secciones.join('\n\n'), '}', '');
  return lineas.join('\n');
}

// --------------------------------------------------------------------------------------------- resolución
// Resuelve var() (con fallbacks) y color-mix(in srgb, C1 P%, C2) a un hex concreto, para poder
// medir contraste sin navegador. Devuelve null cuando el valor depende de un externo sin fallback.
export function resolver(token, mapa = MAPA, pila = [], cruda = false) {
  if (pila.includes(token)) throw new Error(`ciclo de alias: ${[...pila, token].join(' → ')}`);
  const valor = mapa[token];
  if (valor === undefined) return EXTERNOS.has(token) ? null : undefined;
  return evaluar(String(valor), mapa, [...pila, token], cruda);
}

function evaluar(expresion, mapa, pila, cruda) {
  const txt = String(expresion).trim().replace(/;$/, '');
  if (cruda) return txt;
  const mix = txt.match(/^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+(\d+(?:\.\d+)?)%\s*,\s*(.+?)\s*\)$/);
  if (mix) {
    const a = evaluar(mix[1], mapa, pila);
    const b = evaluar(mix[3], mapa, pila);
    if (!a || !b) return null;
    const p = Number(mix[2]) / 100;
    return hexMezcla(a, b, p);
  }
  const varRef = txt.match(/^var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([\s\S]+))?\)$/);
  if (varRef) {
    const [, nombre, respaldo] = varRef;
    const resuelto = resolver(nombre, mapa, pila);
    if (resuelto !== null && resuelto !== undefined) return resuelto;
    return respaldo ? evaluar(respaldo, mapa, pila) : null;
  }
  if (esColor(txt)) return aHex(txt);
  return txt;
}

function normalizaHex(hex) {
  const v = String(hex).replace('#', '');
  return ('#' + (v.length === 3 ? v.split('').map((c) => c + c).join('') : v)).toUpperCase();
}

function hexMezcla(a, b, pesoA) {
  const ca = normalizaHex(aHex(a)).slice(1).match(/../g).map((h) => parseInt(h, 16));
  const cb = normalizaHex(aHex(b)).slice(1).match(/../g).map((h) => parseInt(h, 16));
  return '#' + ca.map((c, i) => Math.round(c * pesoA + cb[i] * (1 - pesoA)).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// color-mix y los temas por marca llegan con nombres CSS: sin esto, `black` se leía como hex
// basura y el par de hover del botón quedaba en NaN, o sea verde falso (PMR-02).
const COLORES_CON_NOMBRE = {
  black: '#000000', white: '#FFFFFF', transparent: null,
  red: '#FF0000', green: '#008000', blue: '#0000FF', gray: '#808080', grey: '#808080',
};

function esColor(txt) {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(txt) || Object.prototype.hasOwnProperty.call(COLORES_CON_NOMBRE, txt.toLowerCase());
}

function aHex(txt) {
  const clave = String(txt).trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(COLORES_CON_NOMBRE, clave)) return COLORES_CON_NOMBRE[clave];
  return normalizaHex(txt);
}

// Mapa plano token → expresión, en el orden en que se emite.
export const MAPA = (() => {
  const m = {};
  for (const [, nombres] of BLOQUES) for (const n of nombres) m[n] = RUNTIME[n] ?? ALIAS.find((a) => a[0] === n)[1];
  return m;
})();

// ----------------------------------------------------------------------------------------- contraste
export function luminancia(hex) {
  const v = normalizaHex(hex).slice(1);
  const c = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}

export function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// Pares que deben sostener WCAG 2.2 AA. Si alguien cambia un valor en RUNTIME y baja un par por
// debajo del umbral, la guarda pone el incremento en rojo en vez de dejarlo pasar a producción.
export const PARES_CONTRASTE = [
  ['--color-text', '--color-surface', 4.5, 'cuerpo sobre hoja (12.82:1)'],
  ['--color-text', '--color-surface-raised', 4.5, 'cuerpo sobre tarjeta (14.24:1)'],
  ['--color-text-muted', '--color-surface', 4.5, 'texto secundario sobre hoja (5.44:1)'],
  ['--color-text-muted', '--color-surface-muted', 4.5, 'texto secundario sobre superficie tenue (4.89:1)'],
  ['--color-on-brand', '--color-brand', 4.5, 'etiqueta del botón de marca (9.61:1)'],
  ['--color-on-brand', '--color-brand-hover', 4.5, 'etiqueta del botón en hover (12.04:1)'],
  ['--color-brand', '--color-surface', 4.5, 'enlace y texto de marca sobre hoja (8.65:1)'],
  ['--color-text-accent', '--color-surface', 4.5, 'acento textual sobre hoja (5.97:1)'],
  ['--color-accent', '--color-surface', 3, 'acento decorativo sobre hoja (3.20:1): no usar para texto'],
  ['--color-success', '--color-success-soft', 4.5, 'estado correcto (5.84:1)'],
  ['--color-warning', '--color-warning-soft', 4.5, 'estado advertencia (5.50:1)'],
  ['--color-danger', '--color-danger-soft', 4.5, 'estado error (5.91:1)'],
  ['--color-danger', '--color-surface-raised', 4.5, 'mensaje de error de campo sobre tarjeta (7.07:1)'],
  ['--white', '--color-danger', 4.5, 'etiqueta del botón de acción destructiva (7.07:1)'],
  ['--color-text-muted', '--color-surface-raised', 4.5, 'descripción del diálogo y pestaña inactiva sobre la tarjeta (6.05:1)'],
  ['--color-info', '--color-info-soft', 4.5, 'estado información (6.02:1)'],
  ['--color-on-image', '--color-image-backdrop', 4.5, 'texto sobre la capa de imagen (17.17:1)'],
  // Dos bordes distintos, dos deberes distintos: --color-border-control delimita un control (1.4.11
  // exige 3:1 contra lo que lo rodea, dentro y fuera); --color-border solo separa superficies.
  ['--color-border-control', '--color-surface', 3, 'límite exterior del campo sobre la hoja (3.61:1)'],
  ['--color-border-control', '--color-surface-raised', 3, 'límite interior del campo sobre su propio fondo (4.01:1)'],
  ['--color-focus', '--color-surface', 3, 'anillo de foco (no textual) (8.65:1)'],
  ['--color-border', '--color-surface', 1, 'separador decorativo entre tarjetas: se mide, no bloquea (3.61:1 con el valor IDS actual)'],
  ['--color-brand-border', '--color-surface', 1, 'borde suave de marca: decorativo, se mide pero no bloquea (1.61:1)'],
];

export function medirContrastes(mapa = MAPA) {
  return PARES_CONTRASTE.map(([fg, bg, minimo, motivo]) => {
    const cf = resolver(fg, mapa);
    const cb = resolver(bg, mapa);
    if (!cf || !cb) return { fg, bg, minimo, motivo, valor: null, ok: true, nota: 'depende del tema por marca' };
    const valor = contraste(cf, cb);
    return { fg, bg, minimo, motivo, foreground: cf, background: cb, valor: Number(valor.toFixed(2)), ok: valor >= minimo };
  });
}

// ---------------------------------------------------------------------------- validación de grafo
export function validarGrafo(mapa = MAPA) {
  const errores = [];
  for (const token of Object.keys(mapa)) {
    try { resolver(token, mapa); } catch (e) { errores.push(e.message); }
  }
  for (const [, nombres] of BLOQUES) {
    for (const n of nombres) if (!(n in mapa)) errores.push(`${n} aparece en un bloque pero no en el mapa`);
  }
  return errores;
}

// Cada token candidato del IDS debe morir en un grupo con disposición, y 'diferido' no puede
// escribirse sin causa: es la forma que tiene esta guarda de impedir que el acta diga "IDS adoptado"
// cuando hay familias que simplemente no se activaron.
export function validarDisposicion(ids = IDS, reconcilio = RECONCILIO) {
  const errores = [];
  for (const grupo of Object.keys(reconcilio)) {
    const [decision, causa] = reconcilio[grupo];
    if (!['runtime', 'alias', 'diferido'].includes(decision)) errores.push(`${grupo}: disposición desconocida "${decision}"`);
    if (decision === 'diferido' && String(causa || '').trim().length < 12) errores.push(`${grupo}: diferido sin causa legible`);
  }
  for (const token of Object.keys(ids)) {
    const cubre = Object.keys(reconcilio).some((g) => token === g || token.startsWith(`${g}.`));
    if (!cubre) errores.push(`token del IDS sin disposición: ${token}`);
  }
  return errores;
}

// ------------------------------------------------------------------------ referencias del portal
// Devuelve los var(--x) usados en src/ que no define tokens.css, no define el propio archivo y no
// son externos inyectados por el tema por marca. Así cayó --shadow-lg: referenciado y nunca declarado.
export function referenciasHuérfanas(textosPorArchivo) {
  const definidas = new Set(Object.keys(MAPA));
  const huerfanas = new Map();
  for (const [archivo, texto] of textosPorArchivo) {
    const propias = [...String(texto).matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    const locales = new Set([...propias, ...definidas]);
    for (const m of String(texto).matchAll(/var\(\s*(--[a-z0-9-]+)\s*(?:,[^)]*)?\)/g)) {
      const nombre = m[1];
      if (locales.has(nombre) || EXTERNOS.has(nombre) || huerfanas.has(nombre)) continue;
      huerfanas.set(nombre, archivo);
    }
  }
  return huerfanas;
}

// ------------------------------------------------------------------------------------------- CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const errores = validarGrafo();
  if (errores.length) { console.error(errores.join('\n')); process.exit(1); }
  if (process.argv.includes('--report')) {
    console.log(`IDS ${IDS_JSON} · sha256 ${SHA_JSON} · ${Object.keys(IDS).length} tokens candidatos`);
    for (const [grupo, [decision, causa]] of Object.entries(RECONCILIO)) {
      console.log(`${decision.padEnd(8)} ${grupo.padEnd(24)} ${causa}`);
    }
  } else if (process.argv.includes('--check')) {
    const generado = generar();
    if (readFileSync(join(ROOT, OUT), 'utf8') !== generado) {
      console.error(`${OUT} está rancio respecto a ${IDS_JSON}: corre node scripts/ids-tokens.mjs`);
      process.exit(1);
    }
    console.log(`${OUT} coincide con la generación determinista.`);
  } else {
    writeFileSync(join(ROOT, OUT), generar());
    console.log(`${OUT} generado desde ${IDS_JSON} (sha256 ${SHA_JSON}).`);
  }
}
