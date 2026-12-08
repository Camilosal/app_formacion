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
  '--forest-950': '#10281c',
  '--forest-900': '#14532d',
  '--forest-700': '#166534',
  '--forest-100': '#dcfce7',
  '--clay-600': '#b45309',
  '--ink-900': '#17211b',
  '--ink-700': '#3f4b43',
  '--ink-500': '#5f6b63',
  '--paper': '#f7f8f4',
  '--white': '#ffffff',

  '--color-surface': 'var(--paper)',
  '--color-surface-raised': 'var(--white)',
  '--color-surface-muted': '#eef1eb',
  '--color-text': 'var(--ink-900)',
  '--color-text-muted': 'var(--ink-500)',
  '--color-border': '#dce2da',
  // WCAG 1.4.11 pide 3:1 en el límite que identifica un control. --color-border (#dce2da) da 1.24:1
  // sobre la hoja: sirve para separar tarjetas, no para delinear un campo. Este valor lo tomamos
  // del candidato IDS (primitive.color.border), que sí supera el umbral.
  '--color-border-control': '#758371',

  '--color-brand': 'var(--brand-primary, var(--forest-900))',
  '--color-brand-hover': 'color-mix(in srgb, var(--color-brand) 86%, black)',
  '--color-on-brand': 'var(--brand-on-primary, #ffffff)',
  '--color-brand-soft': 'var(--brand-soft, #eaf3ec)',
  '--color-brand-border': 'var(--brand-border, #c8ddcd)',
  '--color-accent': 'var(--brand-accent, var(--clay-600))',
  '--color-focus': 'var(--focus-ring, #0b6bcb)',

  '--color-success': '#166534',
  '--color-success-soft': '#ecfdf3',
  '--color-warning': '#92400e',
  '--color-warning-soft': '#fffbeb',
  '--color-danger': '#b42318',
  '--color-danger-soft': '#fff1f0',
  '--color-info': '#075985',
  '--color-info-soft': '#f0f9ff',

  '--color-image-backdrop': '#0c1f16',
  '--color-on-image': '#ffffff',
  '--color-overlay': 'var(--forest-950)',
  '--hero-scrim-strong': '0.86',
  '--hero-scrim-soft': '0.34',

  '--font-sans': '"Manrope", "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif',
  '--font-display': '"Fraunces", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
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
  '--container-page': '76rem',

  '--radius-sm': '0.5rem',
  '--radius-md': '0.85rem',
  '--radius-lg': '1.25rem',
  '--radius-xl': '1.75rem',
  '--shadow-sm': '0 1px 2px rgb(16 40 28 / 0.06)',
  '--shadow-md': '0 12px 32px -18px rgb(16 40 28 / 0.28)',
  '--shadow-lg': '0 24px 60px -28px rgb(16 40 28 / 0.38)',
  '--control-height': '2.75rem',
  '--motion-fast': '140ms',
  '--motion-normal': '220ms',
};

// Tokens que inyecta otra capa del sistema en tiempo de solicitud (tema por marca:
// src/lib/tema-marca.ts y src/lib/tema-contraste.mjs). Declararlos aquí congelaría la identidad
// de un tenant en la hoja compartida, así que se dejan como externos deliberadamente.
export const EXTERNOS = new Set([
  '--brand-primary', '--brand-accent', '--brand-surface', '--brand-badge-text',
  '--brand-on-primary', '--brand-soft', '--brand-border', '--focus-ring',
]);

// Aliases nuevos que el IDS define con otro nombre y que runtime ya resuelve mejor.
// [variable, valor, referencia del JSON que motiva el alias]
export const ALIAS = [
  ['--color-text-link', 'var(--color-brand)', 'semantic.text.link'],
  ['--color-text-accent', 'var(--clay-600)', 'semantic.text.accent'],
  ['--surface-selected', 'var(--color-surface-muted)', 'semantic.surface.selected'],
  ['--surface-annotation', '#fdf6e7', 'semantic.surface.annotation'],
  ['--surface-error', 'var(--color-danger-soft)', 'semantic.surface.error'],
  ['--surface-info', 'var(--color-info-soft)', 'semantic.surface.info'],
  ['--control-min-height', 'var(--control-height)', 'component.button.min-height'],
  ['--gutter-mobile', 'var(--space-4)', 'layout.container.gutter-mobile'],
  ['--gutter-desktop', 'var(--space-6)', 'layout.container.gutter-desktop'],
];

// Disposición de cada familia de tokens candidatos. 'diferido' obliga a causa: así el acta no
// puede decir "IDS adoptado" cuando hay grupos que no se activaron.
export const RECONCILIO = {
  'primitive.color': ['runtime', 'la paleta runtime tiene el contraste AA probado; la candidata mueve 6 tokens por debajo de umbral'],
  'primitive.color.sage': ['diferido', 'sin consumidor en el portal; se adopta con EP-04 si la portada lo pide'],
  'primitive.color.sand': ['diferido', 'sin consumidor declarado'],
  'primitive.color.forest-pressed': ['diferido', 'runtime no distingue pulsado; se decide con HU-03-01'],
  'primitive.space': ['runtime', 'runtime expone 8 pasos en rem que Tailwind ya consume; los 10 en px duplicarían la escala'],
  'primitive.radius': ['runtime', 'la escala 0.5→1.75rem la consumen .ui-card, .ui-button y los campos'],
  'primitive.duration': ['runtime', '--motion-fast/--motion-normal con prefers-reduced-motion probado en base.css'],
  'primitive.font': ['runtime', 'las familias del IDS se activan como primera opción con reserva serif/sans del sistema; el webfont se provee con licencia OFL y presupuesto LCP (pendiente de lanzamiento)'],
  'primitive.weight': ['diferido', 'los pesos los fija la tipografía actual en components.css'],
  'primitive.size': ['runtime', 'la escala runtime es fluida (clamp) y está probada en ui-typography-scale; una fija en px la reemplazaría por otra más estrecha'],
  'semantic.surface': ['runtime', 'cada superficie IDS apunta a la superficie runtime equivalente'],
  'semantic.text': ['runtime', 'ídem; on-action lo decide el cálculo de contraste por marca'],
  'semantic.action': ['runtime', 'hover derivado con color-mix sobre la marca del tenant para no romper el tema por marca'],
  'semantic.border': ['runtime', 'se divide en dos: --color-border queda decorativo (1.24:1) y el límite de control pasa a --color-border-control con el valor candidato, que sí cumple WCAG 1.4.11'],
  'semantic.focus': ['diferido', 'el anillo runtime es azul (#0b6bcb): el verde forest de la candidata desaparece sobre la propia marca'],
  'semantic.status': ['runtime', 'los cuatro estados runtime superan AA sobre sus softs'],
  'semantic.accent': ['diferido', 'sage sin consumidor; clay ya vive en --color-accent'],
  'component.button': ['runtime', 'radio, fondo, foreground y 44px de altura mínima coinciden con el patrón .ui-button actual'],
  'component.card': ['runtime', 'radio y padding ya los porta .ui-card'],
  'component.focus': ['runtime', 'runtime dibuja 3px con offset 3px, por encima de los 2px candidatos'],
  'layout.breakpoint': ['diferido', 'los breakpoints los fija Tailwind v4; duplicarlos crea dos fuentes de verdad'],
  'layout.container': ['runtime', '--container-page 76rem: pasar a 1360px movería las 17 superficies de una vez; se propone con EP-04'],
};

// ------------------------------------------------------------------------------------------------ generación
export const BLOQUES = [
  ['Primitivas de color', ['--forest-950', '--forest-900', '--forest-700', '--forest-100', '--clay-600', '--ink-900', '--ink-700', '--ink-500', '--paper', '--white']],
  ['Semántica de superficie, texto y borde', ['--color-surface', '--color-surface-raised', '--color-surface-muted', '--color-text', '--color-text-muted', '--color-border', '--color-border-control']],
  ['Semántica de marca: indirectores que el tema por marca resuelve en la solicitud', ['--color-brand', '--color-brand-hover', '--color-on-brand', '--color-brand-soft', '--color-brand-border', '--color-accent', '--color-focus']],
  ['Semántica de estado', ['--color-success', '--color-success-soft', '--color-warning', '--color-warning-soft', '--color-danger', '--color-danger-soft', '--color-info', '--color-info-soft']],
  ['Capa de imagen: el tinte sólido garantiza texto legible aunque la foto no cargue', ['--color-image-backdrop', '--color-on-image', '--color-overlay', '--hero-scrim-strong', '--hero-scrim-soft']],
  ['Tipografía: Fraunces/Manrope primero, reserva del sistema mientras no se provean los webfonts', ['--font-sans', '--font-display', '--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl']],
  ['Escala de espacio', ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6', '--space-7', '--space-8']],
  ['Ancho de hoja: --container-page es el de la página de inicio y las fichas lo heredan', ['--container-sm', '--container-md', '--container-lg', '--container-xl', '--container-page']],
  ['Forma y elevación', ['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--shadow-sm', '--shadow-md', '--shadow-lg']],
  ['Controles y movimiento', ['--control-height', '--motion-fast', '--motion-normal']],
  ['Vocabulario IDS: alias para los componentes nuevos de I2–I4, resueltos en la capa runtime', ALIAS.map(([nombre]) => nombre)],
];

// Explicaciones que viajan al CSS generado: quien edite la hoja sin leer el script ve el porqué.
export const NOTAS = {
  '--color-border-control': 'límite de control: 3:1 exigido por WCAG 1.4.11; --color-border (1.24:1) solo separa superficies decorativas',
  '--ink-500': '≥4.5:1 sobre --color-surface-muted (AA texto)',
  '--container-page': 'ancho de hoja uniforme: todas las páginas usan el de la página de inicio',
};

export function generar() {
  const diferidos = Object.values(RECONCILIO).filter((d) => d[0] === 'diferido').length;
  const lineas = [
    '/* Primitives and semantic tokens. Components must consume the semantic layer. */',
    '/* GENERADO por scripts/ids-tokens.mjs — no editar a mano.',
    `   Fuente: ${IDS_JSON} (sha256 ${SHA_JSON}).`,
    `   Reconciliación: ${Object.keys(RUNTIME).length} tokens de runtime activos · ${ALIAS.length} alias IDS · ${diferidos} grupos diferidos con causa.`,
    '   Regla: el JSON candidato manda la estructura; runtime manda el valor cuando está probado. */',
    ':root {',
  ];
  const vistos = new Set();
  for (const [titulo, nombres] of BLOQUES) {
    const pendientes = nombres.filter((n) => !(n in RUNTIME) && !ALIAS.some((a) => a[0] === n));
    if (pendientes.length) throw new Error(`bloque "${titulo}" nombra tokens sin valor: ${pendientes.join(', ')}`);
    const repetidos = nombres.filter((n) => vistos.has(n));
    if (repetidos.length) throw new Error(`tokens emitidos dos veces: ${repetidos.join(', ')}`);
    nombres.forEach((n) => vistos.add(n));
    lineas.push(`  /* ${titulo} */`);
    for (const n of nombres) {
      const valor = RUNTIME[n] ?? ALIAS.find((a) => a[0] === n)[1];
      lineas.push(`  ${n}: ${valor};${NOTAS[n] ? ` /* ${NOTAS[n]} */` : ''}`);
    }
  }
  // Los alias entran en el orden declarado (determinista), no en el orden de Object.keys del JSON.
  for (const [nombre, valor] of ALIAS.filter((a) => !vistos.has(a[0]))) {
    lineas.push(`  ${nombre}: ${valor};`);
  }
  lineas.push('}', '');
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
  ['--color-text', '--color-surface', 4.5, 'cuerpo sobre hoja'],
  ['--color-text', '--color-surface-raised', 4.5, 'cuerpo sobre tarjeta'],
  ['--color-text-muted', '--color-surface', 4.5, 'texto secundario sobre hoja'],
  ['--color-text-muted', '--color-surface-muted', 4.5, 'texto secundario sobre superficie tenue'],
  ['--color-on-brand', '--color-brand', 4.5, 'etiqueta del botón de marca'],
  ['--color-on-brand', '--color-brand-hover', 4.5, 'etiqueta del botón en hover'],
  ['--color-brand', '--color-surface', 4.5, 'enlace y texto de marca sobre hoja'],
  ['--color-accent', '--color-surface', 4.5, 'acento sobre hoja'],
  ['--color-success', '--color-success-soft', 4.5, 'estado correcto'],
  ['--color-warning', '--color-warning-soft', 4.5, 'estado advertencia'],
  ['--color-danger', '--color-danger-soft', 4.5, 'estado error'],
  ['--color-danger', '--color-surface-raised', 4.5, 'mensaje de error de campo sobre tarjeta (6.57:1)'],
  ['--white', '--color-danger', 4.5, 'etiqueta del botón de acción destructiva (6.57:1)'],
  ['--color-text-muted', '--color-surface-raised', 4.5, 'descripción del diálogo y pestaña inactiva sobre la tarjeta (5.57:1)'],
  ['--color-info', '--color-info-soft', 4.5, 'estado información'],
  ['--color-on-image', '--color-image-backdrop', 4.5, 'texto sobre la capa de imagen'],
  // Dos bordes distintos, dos deberes distintos: --color-border-control delimita un control (1.4.11
  // exige 3:1 contra lo que lo rodea, dentro y fuera); --color-border solo separa superficies.
  ['--color-border-control', '--color-surface', 3, 'límite exterior del campo sobre la hoja'],
  ['--color-border-control', '--color-surface-raised', 3, 'límite interior del campo sobre su propio fondo'],
  ['--color-focus', '--color-surface', 3, 'anillo de foco (no textual)'],
  ['--color-border', '--color-surface', 1, 'separador decorativo entre tarjetas: se mide, no bloquea (1.24:1)'],
  ['--color-brand-border', '--color-surface', 1, 'borde suave de marca: decorativo, se mide pero no bloquea'],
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
