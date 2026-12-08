import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const RUTA_LIFECYCLES = 'strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts';

/**
 * Carga el lifecycle REAL de `articulo-editorial` (strapi/src/api/articulo-editorial/
 * content-types/articulo-editorial/lifecycles.ts) dentro de Node para poder ejecutar
 * `beforeCreate`/`beforeUpdate` en una prueba.
 *
 * Por qué hace falta un montaje mínimo y por qué NO es una copia de la regla:
 *  - Node 22.18+ hace *type stripping* de los `.ts` (el mismo mecanismo que ya usa
 *    tests/kh13-digest.test.mjs:282 con `strapi/src/lib/kh13-digest.ts`).
 *  - El único obstáculo es la primera línea, `import { throwValidation } from
 *    '../../../../utils/kh-lifecycles'`, SIN extensión: Strapi la resuelve con su
 *    `moduleResolution` de bundler y Node (ESM estricto) no. Se sustituye solo esa
 *    línea por un stub con el mismo contrato (lanza un Error de nombre
 *    `ValidationError`); el resto del fichero — la regex, la derivación canónica y
 *    los dos hooks — se carga VERBATIM desde el árbol de producción.
 *  - `beforeUpdate` usa el global `strapi` (igual que en runtime); el llamador lo
 *    inyecta antes de invocar el hook.
 *
 * @returns {Promise<{ default: { beforeCreate: (e: any) => Promise<void>, beforeUpdate: (e: any) => Promise<void> }, fuente: string }>}
 */
let cache = null;
export async function cargarLifecyclesArticuloEditorial() {
  if (cache) return cache;
  const fuente = fs.readFileSync(join(appRoot, RUTA_LIFECYCLES), 'utf8');
  const sustituida = fuente.replace(
    /^import\s*\{\s*throwValidation\s*\}\s*from\s*['"][^'"]+['"];?\s*$/m,
    'function throwValidation(message: string): never { const e = new Error(message); e.name = \'ValidationError\'; throw e; }\n',
  );
  if (sustituida === fuente) {
    throw new Error(
      `${RUTA_LIFECYCLES} cambió: ya no se reconoce la línea import de throwValidation; `
      + 'el cable de este arnés hay que adaptarlo, no saltárselo.',
    );
  }
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'kh13-lifecycles-'));
  const destino = join(dir, 'lifecycles-bajo-prueba.ts');
  fs.writeFileSync(destino, sustituida, 'utf8');
  try {
    const mod = await import(pathToFileURL(destino).href);
    cache = { mod, fuente: sustituida };
    return cache;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** El archivo tal cual está en el árbol (para las guardas estáticas). */
export function leerLifecyclesArticuloEditorial() {
  return fs.readFileSync(join(appRoot, RUTA_LIFECYCLES), 'utf8');
}
