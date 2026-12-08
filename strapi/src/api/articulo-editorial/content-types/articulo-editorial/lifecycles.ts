import { throwValidation } from '../../../../utils/kh-lifecycles';

const UID = 'api::articulo-editorial.articulo-editorial';
// VE-01 (KH-13.1-R1): misma regla que `src/lib/kh13-editorial-taxonomia.mjs` (CLAVE_RE).
// Strapi no puede importar el módulo de la app (son dos árboles compilados por separado),
// así que esta copia se mantiene a la fuerza: tests/kh13-build-guards.test.mjs compara
// ambos literales y se rompe si divergen. Identificador válido = PREFIJO de 2 o 3
// dígitos; la identidad canónica rellena el número a 3 dígitos (AY-01 == AY-001).
const CLAVE_RE = /^([A-Z]{2,3})-(\d{2,3})$/;
const PREFIJO_POR_FAMILIA: Record<string, string> = {
  ayuda: 'AY',
  institucional: 'INS',
  glosario: 'GLO',
  politica: 'CF',
  novedad: 'NV',
};
const PREFIJOS_CONOCIDOS = new Set<string>(Object.values(PREFIJO_POR_FAMILIA));

function canonizarClave(clave: string): string | null {
  const m = CLAVE_RE.exec(String(clave || '').trim().toUpperCase());
  if (!m) return null;
  if (!PREFIJOS_CONOCIDOS.has(m[1])) return null;
  return `${m[1]}-${m[2].padStart(3, '0')}`;
}

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    const clave = String(data.clave || '').trim().toUpperCase();
    const familia = String(data.familia || '').trim().toLowerCase();
    const canon = canonizarClave(clave);
    if (!canon) throwValidation(`clave inválida ("${clave}"). Usa PREFIJO-NN o PREFIJO-NNN.`);
    if (PREFIJO_POR_FAMILIA[familia] && !clave.startsWith(`${PREFIJO_POR_FAMILIA[familia]}-`)) {
      throwValidation(`La clave "${clave}" no corresponde a la familia "${familia}".`);
    }
    data.clave = clave;
    // Columna mantenida: la unicidad canónica la sostiene el índice UNIQUE
    // ux_articulos_editoriales_clave_canonica (strapi/src/index.ts), no el payload.
    data.clave_canonica = canon;
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    const where = event.params?.where;
    // R1/Important-2: la fila actual se lee SIEMPRE (no solo cuando el payload trae `clave`),
    // porque la columna canónica se recalcula en toda actualización.
    const current = where
      ? await strapi.db.query(UID).findOne({ where, select: ['clave'] })
      : null;
    // clave es inmutable tras la creación. VE-01: la inmutabilidad se compara en
    // forma canónica — `AY-001` sobre una fila `AY-01` es la MISMA identidad y se
    // acepta como no-op, conservando la forma externa almacenada (nunca renumerar).
    if ('clave' in data) {
      if (current && canonizarClave(String(data.clave)) !== canonizarClave(String(current.clave))) {
        throwValidation('La clave editorial es inmutable.');
      }
      if (current) data.clave = String(current.clave).trim().toUpperCase();
    }
    // R1/Important-2: se RECALCULA en vez de borrar. Un `delete data.clave_canonica` dejaba
    // la fila con la columna en NULL invisible para el índice único parcial para siempre
    // (filas anteriores a VE-01, o escritas con knex/SQL crudo): el invariante dependería de
    // cuántas filas haya hoy, no del código. Si no hay clave legible de ningún lado, el
    // payload nunca fija la columna (se descarta) y la fila conserva lo que ya tuviera.
    const canon = canonizarClave(String((current && current.clave) || data.clave || ''));
    if (canon) {
      data.clave_canonica = canon;
    } else {
      delete data.clave_canonica;
    }
  },
};
