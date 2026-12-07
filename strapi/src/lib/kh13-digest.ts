/**
 * VE-03 (KH-13.1-R1) · Sello íntegro de la revisión — contrato `kh13.digest.v1`.
 *
 * DUEÑO DEL SELLO (regla D del ciclo): este módulo. El BFF conserva una copia en
 * `src/lib/kh13-editorial-core.mjs` porque la imagen de Strapi no publica `src/lib` y
 * viceversa; la paridad entre las dos copias la vigila `tests/kh13-digest.test.mjs`
 * (mismo corpus → mismos bytes) y las guardas estáticas del mismo fichero (mismos
 * literales). La deriva entre copias es un defecto, no una diferencia aceptable.
 *
 * El contrato, escrito aquí porque es la autoridad:
 *
 * Objeto canónico sellado (serializado con claves ordenadas recursivamente):
 *   version_canonicalizacion: 1
 *   clave    identidad canónica del artículo (`PREFIJO-NNN`): `AY-01` y `AY-001` son el
 *            MISMO documento y sellan igual. Si la clave no valida, NO se sella: se falla
 *            cerrado antes que hashear una identidad ambigua.
 *   numero   entero de la serie del artículo.
 *   titulo   texto normalizado (regla de whitespace abajo) o null.
 *   resumen  idem.
 *   cuerpo   idem.
 *   fuentes  valor de `fuentes_json`: el ORDEN del arreglo se conserva (es significado de
 *            autoría), las claves de objeto se ordenan. Un contenido no serializable de
 *            forma inestable (undefined hundido, NaN, Date, instancia de clase, ciclos)
 *            se RECHAZA; nunca se normaliza en silencio.
 *
 * No se sella: estado, es_vigente, aprobador, publicada_at, motivo, lock_version, autor.
 * Son workflow; cambiarían el sello en transiciones legítimas.
 *
 * Regla de whitespace (solo diferencias sin significado):
 *   1. `\r\n` y `\r` -> `\n`
 *   2. espacios/tabuladores al final de cada línea (`[ \t]+$` con `m`)
 *   3. 3+ líneas en blanco consecutivas -> como máximo 2 (`\n{4,}` -> `\n\n\n`)
 *   4. `trim()` del documento
 * El resto queda VERBATIM: dentro de `<pre>`, de una cerca de código, de una tabla y del
 * flujo en línea. Unicode sin NFC/NFD.
 *
 * Regla `null` vs ausente (una sola regla): en los seis campos sellados `undefined` y
 * `null` son el mismo valor y serializan `null`; la cadena vacía `""` es un valor escrito
 * y serializa `""`. Dentro de `fuentes`, clave ausente y clave `null` sí se distinguen.
 *
 * Formato: `kh13.digest.v1:<64 hex>`. La etiqueta va dentro del material hasheado y en
 * el valor, así un v2 no se confunde con un v1 almacenado. Un hex de 64 sin etiqueta es
 * `kh13.digest.v0` (regla antigua, cuerpo-only): se reconoce como legado, se reporta, y
 * NUNCA se equipara a un v1. Producción tiene cero filas en estas tablas, así que no se
 * ejecutó backfill; la reparación de una fila v0 es re-aprobar (APPROVE re-sella).
 */

import { createHash } from 'node:crypto';

export const DIGEST_SCHEME: 'kh13.digest.v1' = 'kh13.digest.v1';
export const DIGEST_SCHEME_LEGACY: 'kh13.digest.v0' = 'kh13.digest.v0';
export const VERSION_CANONICALIZACION: 1 = 1;

// Misma regla de identidad que el validador de la app (src/lib/kh13-editorial-taxonomia.mjs:24)
// y que el lifecycle de `articulo-editorial`: la copia literal la vigila una guarda estática.
const CLAVE_RE = /^([A-Z]{2,3})-(\d{2,3})$/;
const FAMILIA_POR_PREFIJO: Record<string, string> = {
  AY: 'ayuda',
  INS: 'institucional',
  GLO: 'glosario',
  CF: 'politica',
  NV: 'novedad',
};

const RE_DIGEST_V1 = /^kh13\.digest\.v1:[0-9a-f]{64}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;

export type EsquemaDigest = 'ausente' | 'v1' | 'v0' | 'invalido';

export type SelloErrorCode =
  | 'identidad_no_canonica'
  | 'numero_invalido'
  | 'fuentes_inestables'
  | 'digest_ausente'
  | 'digest_legacy_v0'
  | 'digest_invalido'
  | 'digest_inconsistente'
  | 'sello_no_calculable'
  | 'sin_sello'
  | 'v1_verificado';

export interface SelloVeredicto {
  ok: boolean;
  esquema: EsquemaDigest;
  code: SelloErrorCode;
  error: string | null;
}

export interface CamposRevision {
  clave?: string | null;
  articulo?: { clave?: string | null; attributes?: { clave?: string | null } } | string | null;
  numero?: number | string | null;
  titulo?: string | null;
  resumen?: string | null;
  cuerpo?: string | null;
  fuentes?: unknown;
  fuentes_json?: unknown;
  digest?: string | null;
  estado?: string | null;
}

type ErrorConCodigo = Error & { code: SelloErrorCode };

/** Error del sello: siempre falla cerrado, nunca hashea un valor ambiguo. */
function errorSello(code: SelloErrorCode, message: string): ErrorConCodigo {
  const err = new Error(message) as ErrorConCodigo;
  err.name = 'SelloRevisionError';
  err.code = code;
  return err;
}

function esErrorSello(err: unknown): err is ErrorConCodigo {
  return !!err && typeof err === 'object' && (err as { name?: string }).name === 'SelloRevisionError';
}

/** `ausente` | `v1` | `v0` (heredado) | `invalido`. */
export function esquemaDigest(valor: unknown): EsquemaDigest {
  const v = typeof valor === 'string' ? valor.trim() : '';
  if (!v) return 'ausente';
  if (RE_DIGEST_V1.test(v)) return 'v1';
  if (RE_HEX64.test(v)) return 'v0';
  return 'invalido';
}

/** Predicado de legado: un v0 jamás se equipara a un v1. */
export function esDigestLegacyV0(valor: unknown): boolean {
  return esquemaDigest(valor) === 'v0';
}

/** Normalización de texto del sello (regla de whitespace del encabezado). */
export function normalizarTextoEditorial(valor: unknown): string {
  const s = valor === undefined || valor === null ? '' : (typeof valor === 'string' ? valor : String(valor));
  if (!s) return '';
  const saltos = s.replace(/\r\n?/g, '\n');
  const sinCola = saltos.replace(/[ \t]+$/gm, '');
  return sinCola.replace(/\n{4,}/g, '\n\n\n').trim();
}

/** JSON canónico estricto: claves ordenadas, arreglos en su orden, nada ambiguo. */
export function canonizarJsonSeguro(valor: unknown, camino = 'sello', vistos = new Set<object>()): string {
  if (valor === null) return 'null';
  if (typeof valor === 'string') return JSON.stringify(valor);
  if (typeof valor === 'boolean') return valor ? 'true' : 'false';
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) {
      throw errorSello('fuentes_inestables', `${camino}: numero no finito (NaN/Infinity) no es sellable`);
    }
    return JSON.stringify(valor);
  }
  if (typeof valor === 'undefined') {
    throw errorSello('fuentes_inestables', `${camino}: valor ausente (undefined) dentro del sello; no se hashea algo ambiguo`);
  }
  if (typeof valor !== 'object') {
    throw errorSello('fuentes_inestables', `${camino}: tipo ${typeof valor} no es sellable`);
  }
  const obj = valor as Record<string, unknown>;
  if (vistos.has(obj)) {
    throw errorSello('fuentes_inestables', `${camino}: estructura cíclica no serializable`);
  }
  vistos.add(obj);
  try {
    if (Array.isArray(obj)) {
      const partes: string[] = [];
      for (let i = 0; i < obj.length; i += 1) {
        partes.push(canonizarJsonSeguro(obj[i], `${camino}[${i}]`, vistos));
      }
      return `[${partes.join(',')}]`;
    }
    const proto = Object.getPrototypeOf(obj);
    if (proto !== Object.prototype && proto !== null) {
      throw errorSello('fuentes_inestables', `${camino}: objeto no llano (Date, clase o instancia) no tiene forma canónica inestable-safe`);
    }
    const claves = Object.keys(obj).sort();
    return `{${claves.map((k) => `${JSON.stringify(k)}:${canonizarJsonSeguro(obj[k], `${camino}.${k}`, vistos)}`).join(',')}}`;
  } finally {
    vistos.delete(obj);
  }
}

function canonizarNumeroSello(numero: unknown): number {
  if (typeof numero === 'number' && Number.isInteger(numero)) return numero;
  if (typeof numero === 'string' && /^-?\d+$/.test(numero.trim())) return Number(numero.trim());
  throw errorSello('numero_invalido', `numero debe ser entero para sellar (llegó ${numero === undefined ? 'ausente' : String(numero)})`);
}

function canonizarTextoSello(valor: unknown): string | null {
  if (valor === undefined || valor === null) return null;
  return normalizarTextoEditorial(String(valor));
}

/** Identidad canónica (`PREFIJO-NNN`) o fallo cerrado. */
export function canonizarClaveSello(clave: unknown): string {
  const limpia = typeof clave === 'string' ? clave.trim() : '';
  const m = CLAVE_RE.exec(limpia.toUpperCase());
  if (!m || !FAMILIA_POR_PREFIJO[m[1]]) {
    throw errorSello('identidad_no_canonica', `la clave del artículo no es un identificador editorial válido (${limpia || 'ausente'}); no se sella una identidad ambigua`);
  }
  return `${m[1]}-${m[2].padStart(3, '0')}`;
}

function resolverCamposSello(fila: CamposRevision | null | undefined, claveArticulo?: string | null) {
  const articulo = (fila?.articulo && typeof fila.articulo === 'object' && fila.articulo.attributes)
    ? fila.articulo.attributes
    : fila?.articulo;
  const candidate = typeof claveArticulo === 'string' && claveArticulo.trim()
    ? claveArticulo
    : (typeof fila?.clave === 'string' && fila.clave.trim()
      ? fila.clave
      : (typeof (articulo as any)?.clave === 'string' ? (articulo as any).clave : ''));
  return {
    clave: candidate,
    numero: fila?.numero,
    titulo: fila?.titulo,
    resumen: fila?.resumen,
    cuerpo: fila?.cuerpo,
    fuentes: fila?.fuentes_json !== undefined ? fila.fuentes_json : fila?.fuentes,
  };
}

/** Objeto canónico del sello (sin serializar). Lanza si algo impide una firma íntegra. */
export function construirObjetoCanonicoSello(fila: CamposRevision | null | undefined, claveArticulo: string | null = null) {
  const c = resolverCamposSello(fila, claveArticulo);
  return {
    version_canonicalizacion: VERSION_CANONICALIZACION,
    clave: canonizarClaveSello(c.clave),
    numero: canonizarNumeroSello(c.numero),
    titulo: canonizarTextoSello(c.titulo),
    resumen: canonizarTextoSello(c.resumen),
    cuerpo: canonizarTextoSello(c.cuerpo),
    fuentes: c.fuentes === undefined ? null : c.fuentes,
  };
}

/** Sella la revisión entera como `kh13.digest.v1:<hex>`; lanza si el sello no es íntegro. */
export function sellarRevision(fila: CamposRevision | null | undefined, claveArticulo: string | null = null): string {
  const objeto = construirObjetoCanonicoSello(fila, claveArticulo);
  const material = `${DIGEST_SCHEME}:${canonizarJsonSeguro(objeto)}`;
  return `${DIGEST_SCHEME}:${createHash('sha256').update(material, 'utf8').digest('hex')}`;
}

/** Una fila afirma estar sellada si trae digest (de cualquier esquema) o está publicada. */
export function revisionAfirmaSellada(fila: CamposRevision | null | undefined): boolean {
  if (!fila) return false;
  if (esquemaDigest(fila.digest) !== 'ausente') return true;
  return String(fila.estado || '').trim().toLowerCase() === 'publicada';
}

/** Verificación en lectura: recalcula y compara. `ok:false` es un fallo duro. */
export function verificarSelloRevision(
  fila: CamposRevision | null | undefined,
  claveArticulo: string | null = null,
): SelloVeredicto {
  const almacenado = typeof fila?.digest === 'string' ? fila.digest.trim() : '';
  const esquema = esquemaDigest(almacenado);
  if (esquema === 'ausente') {
    return { ok: false, esquema, code: 'digest_ausente', error: 'La revisión está publicada o trae digest pero el digest almacenado está vacío: no hay nada que verificar.' };
  }
  if (esquema === 'v0') {
    return { ok: false, esquema, code: 'digest_legacy_v0', error: 'El digest almacenado sigue la regla antigua kh13.digest.v0 (solo el cuerpo): no verifica el contenido íntegro y no se equipara a v1. Rearrobar la revisión (APPROVE) para sellarla en v1.' };
  }
  if (esquema !== 'v1') {
    return { ok: false, esquema, code: 'digest_invalido', error: 'El digest almacenado no corresponde a ningún formato de sello conocido.' };
  }
  let esperado: string;
  try {
    esperado = sellarRevision(fila, claveArticulo);
  } catch (err) {
    const code: SelloErrorCode = esErrorSello(err) ? err.code : 'sello_no_calculable';
    return { ok: false, esquema, code, error: `No se pudo recalcular el sello: ${(err as Error)?.message || 'error'}` };
  }
  if (esperado === almacenado) return { ok: true, esquema, code: 'v1_verificado', error: null };
  return { ok: false, esquema, code: 'digest_inconsistente', error: 'El digest almacenado no corresponde al contenido actual de la revisión: posible edición fuera del flujo o sello de otra revisión.' };
}

/** Estado del sello para informar (nunca muta ni re-sella). */
export function auditarSelloRevision(
  fila: CamposRevision | null | undefined,
  claveArticulo: string | null = null,
): { esquema: EsquemaDigest; verificado: boolean | null; code: SelloErrorCode } {
  if (!revisionAfirmaSellada(fila)) {
    return { esquema: esquemaDigest(fila?.digest), verificado: null, code: 'sin_sello' };
  }
  const r = verificarSelloRevision(fila, claveArticulo);
  return { esquema: r.esquema, verificado: r.ok === true, code: r.code };
}
