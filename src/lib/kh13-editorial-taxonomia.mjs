export const FAMILIAS_EDITORIALES = ['ayuda', 'institucional', 'glosario', 'politica', 'novedad'];

export const PREFIJO_POR_FAMILIA = {
  ayuda: 'AY',
  institucional: 'INS',
  glosario: 'GLO',
  politica: 'CF',
  novedad: 'NV',
};

const FAMILIA_POR_PREFIJO = Object.fromEntries(
  Object.entries(PREFIJO_POR_FAMILIA).map(([fam, pref]) => [pref, fam]),
);

// VE-01 (KH-13.1-R1): identificador editorial = dos representaciones, UNA identidad.
//  - Forma externa: tal como la escribe la AMC (p. ej. `AY-01`); se conserva verbatim
//    en `clave`. Prohibido renumerar documentos originales.
//  - Identidad canónica: `PREFIJO-NNN` con el número relleno a tres dígitos
//    (`AY-01` -> `AY-001`). Toda comparación de unicidad usa esta forma.
// Acepta 2 o 3 dígitos y nada más: 1 dígito, 4 dígitos, sin guion o prefijo
// desconocido siguen siendo inválidos (después de la normalización recortar+mayúsculas).
// La AMC usa 2 dígitos en 162 de sus 170 identificadores; con la regla antigua
// (`\d{3}`) el importador no podía ingerir el inventario real.
const CLAVE_RE = /^([A-Z]{2,3})-(\d{2,3})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function clean(v) {
  return typeof v === 'string' ? v.trim() : '';
}

export function familiaDeClave(clave) {
  const m = CLAVE_RE.exec(clean(clave).toUpperCase());
  if (!m) return null;
  return FAMILIA_POR_PREFIJO[m[1]] || null;
}

/**
 * Forma canónica (`PREFIJO-NNN`) de un identificador válido, o null si no lo es.
 * `AY-01` y `AY-001` canonizan a `AY-001`: son el mismo documento, nunca dos.
 */
export function canonizarClaveEditorial(clave) {
  const m = CLAVE_RE.exec(clean(clave).toUpperCase());
  if (!m) return null;
  if (!FAMILIA_POR_PREFIJO[m[1]]) return null;
  return `${m[1]}-${m[2].padStart(3, '0')}`;
}

export function validarClaveEditorial(clave, familia) {
  const c = clean(clave).toUpperCase();
  const m = CLAVE_RE.exec(c);
  if (!m) return { ok: false, error: 'clave inválida; usa formato PREFIJO-NN o PREFIJO-NNN (ej. AY-042)' };
  const famDerivada = FAMILIA_POR_PREFIJO[m[1]];
  if (!famDerivada) return { ok: false, error: `prefijo desconocido en clave "${c}"` };
  if (familia && clean(familia).toLowerCase() !== famDerivada) {
    return { ok: false, error: `la clave "${c}" no corresponde a la familia "${familia}"` };
  }
  // R1/Minor-1: dentro de este módulo la derivación canónica existe en UN solo sitio
  // (canonizarClaveEditorial); repetirla aquí era un segundo `padStart` que podía divergir de
  // la función sin que nadie lo viera. R1/Minor-11 dice la verdad completa del repo: hay TRES
  // derivaciones literales porque son dos árboles compilados por separado que no pueden
  // importarse entre sí — esta, la del lifecycle de Strapi
  // (strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts) y la del
  // sello (strapi/src/lib/kh13-digest.ts). La paridad del literal la vigila
  // tests/kh13-build-guards.test.mjs y la paridad de SALIDA tests/kh13-lifecycles-articulo.test.mjs.
  // `canon` no puede ser null: la regex y el prefijo ya validaron arriba.
  const canon = canonizarClaveEditorial(c);
  if (!canon) return { ok: false, error: `clave inválida; no se pudo derivar la identidad canónica de "${c}"` };
  return { ok: true, clave: c, clave_canonica: canon, familia: famDerivada };
}

export function validarSlugEditorial(slug) {
  const s = clean(slug).toLowerCase();
  if (!SLUG_RE.test(s)) return { ok: false, error: 'slug inválido; usa minúsculas, dígitos y guiones simples' };
  return { ok: true, slug: s };
}

// T09 (KH-13.1-R1): URLs canónicas según ADR-011 §169-172.
// - ayuda → /ayuda/{slug}
// - politica → /confianza/{slug}
// - institucional → /nosotros/{slug}
// - glosario → /ayuda/glosario/{slug} (provisional, decisión para KH-13.2)
// - novedad → /nosotros/novedades/{slug} (provisional, decisión para KH-13.6)
const CANONICAL_PATHS = {
  ayuda: '/ayuda',
  politica: '/confianza',
  institucional: '/nosotros',
  glosario: '/ayuda/glosario',
  novedad: '/nosotros/novedades',
};

export function canonicalUrl({ familia, slug }) {
  const fam = clean(familia).toLowerCase();
  const s = clean(slug).toLowerCase();
  const basePath = CANONICAL_PATHS[fam];
  if (!basePath) {
    // Familia desconocida: cae en la ruta genérica, que sí existe (src/pages/articulos/[familia]/[slug])
    // y sirve cualquier familia con la puerta del núcleo. No es canónica de ninguna familia conocida.
    return `/articulos/${encodeURIComponent(fam)}/${encodeURIComponent(s)}`;
  }
  return `${basePath}/${encodeURIComponent(s)}`;
}

export function normalizarAudiencia(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((x) => clean(x).toLowerCase()).filter(Boolean))).sort();
  }
  const s = clean(raw).toLowerCase();
  if (!s) return [];
  return Array.from(new Set(s.split(',').map((x) => x.trim()).filter(Boolean))).sort();
}
