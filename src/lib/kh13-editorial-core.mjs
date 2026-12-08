import { createHash, randomUUID } from 'node:crypto';
import { canonizarClaveEditorial } from './kh13-editorial-taxonomia.mjs';

export const ARTICLE_CAPABILITIES = {
  CREATE_DRAFT: 'create_draft',
  EDIT_DRAFT: 'edit_draft',
  SUBMIT_REVISION: 'submit_revision',
  APPROVE: 'approve',
  RETURN: 'return',
  PUBLISH: 'publish',
  ARCHIVE: 'archive',
  VIEW_PRIVATE: 'view_private',
};

const C = ARTICLE_CAPABILITIES;

export const ARTICLE_ROLE_CAPABILITIES = {
  autor_productor: [C.CREATE_DRAFT, C.EDIT_DRAFT, C.SUBMIT_REVISION, C.VIEW_PRIVATE],
  revisor: [C.APPROVE, C.RETURN, C.PUBLISH, C.ARCHIVE, C.VIEW_PRIVATE],
  superadmin: Object.values(C),
};

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) return [];
  return roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean);
}

export function hasArticleCapability(roles, capability) {
  if (!capability) return false;
  const list = normalizeRoles(roles);
  if (list.length === 0) return false;
  // Denegación por defecto: solo si algún rol tiene la capability explícita.
  return list.some((r) => (ARTICLE_ROLE_CAPABILITIES[r] || []).includes(capability));
}

// T06 (KH-13.1-R1): saneador parser+allowlist. Reemplaza la sanitización por regex (lista negra)
// con un allowlist explícito de etiquetas y atributos seguros. Todo lo que no está en el allowlist
// se elimina. Esto previene XSS de forma más robusta que intentar bloquear patrones peligrosos.
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre',
  'span', 'div', 'hr', 'sub', 'sup', 'img',
]);
const ALLOWED_ATTRS = {
  a: new Set(['href', 'title', 'target']),
  img: new Set(['src', 'alt', 'title']),
  '*': new Set(['class']),
};
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function sanitizeAttributes(tag, attrs) {
  const allowed = new Set([...(ALLOWED_ATTRS[tag] || []), ...(ALLOWED_ATTRS['*'] || [])]);
  return attrs.filter((attr) => {
    const name = attr.name.toLowerCase();
    if (!allowed.has(name)) return false;
    if (name === 'href' || name === 'src') {
      const value = attr.value.trim().toLowerCase();
      if (value.startsWith('javascript:') || value.startsWith('data:')) return false;
      if (value.startsWith('/') || value.startsWith('#')) return true;
      // Solo validar protocolo si hay uno (hay colon en el valor)
      if (value.includes(':')) {
        const protocol = value.split(':')[0];
        if (protocol && !ALLOWED_PROTOCOLS.has(protocol + ':')) return false;
      }
    }
    if (name.startsWith('on')) return false;
    return true;
  });
}

export function sanitizeCuerpo(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  // Parser simple basado en regex que identifica etiquetas y atributos.
  // No es un parser HTML completo, pero es suficiente para contenido editorial Markdown→HTML.
  let result = '';
  let lastIndex = 0;
  const tagRegex = /<\/?([a-z0-9]+)([^>]*)>/gi;
  let match;
  while ((match = tagRegex.exec(raw)) !== null) {
    const [fullMatch, tagName, attrString] = match;
    const tag = tagName.toLowerCase();
    const isClosing = fullMatch.startsWith('</');
    const isSelfClosing = fullMatch.endsWith('/>');
    // Agregar texto antes de la etiqueta
    result += raw.slice(lastIndex, match.index);
    lastIndex = match.index + fullMatch.length;
    // Validar etiqueta
    if (!ALLOWED_TAGS.has(tag)) continue;
    // Parsear atributos
    const attrRegex = /([a-z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gi;
    const attrs = [];
    let attrMatch;
    while ((attrMatch = attrRegex.exec(attrString)) !== null) {
      attrs.push({
        name: attrMatch[1],
        value: attrMatch[2] || attrMatch[3] || attrMatch[4] || '',
      });
    }
    const safeAttrs = sanitizeAttributes(tag, attrs);
    const attrStr = safeAttrs.map((a) => ` ${a.name}="${a.value.replace(/"/g, '&quot;')}"`).join('');
    if (isClosing) {
      result += `</${tag}>`;
    } else if (isSelfClosing) {
      result += `<${tag}${attrStr}/>`;
    } else {
      result += `<${tag}${attrStr}>`;
    }
  }
  result += raw.slice(lastIndex);
  return result.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
// VE-03 (KH-13.1-R1) · SELLO ÍNTEGRO DE LA REVISIÓN — contrato `kh13.digest.v1`
// ─────────────────────────────────────────────────────────────────────────────
//
// El contrato anterior hasheaba UN solo campo (`cuerpo`) y no llevaba etiqueta de
// esquema; dos revisiones de artículos distintos con el mismo cuerpo firmaban igual y
// cambiar la canonicalización habría invalidado en silencio todo hash almacenado.
//
// QUÉ SE SELLA (objeto canónico; `version_canonicalizacion` declara la regla):
//   version_canonicalizacion: 1
//   clave   — IDENTIDAD canónica del artículo (`PREFIJO-NNN`, Task 1 / VE-01), no la
//             forma escrita: `AY-01` y `AY-001` sellan IDÉNTICO porque son el mismo
//             documento. Si la clave no valida, el sello NO se calcula (falla cerrado);
//             hashear una identidad ambigua es el defecto que se está cerrando.
//   numero  — entero de la serie del artículo (unique (articulo, numero)).
//   titulo, resumen, cuerpo — lo que el lector muestra.
//   fuentes — valor de `fuentes_json`. El ORDEN de un arreglo es significado de autoría
//             y se conserva; las claves de objeto se ordenan recursivamente.
//
// QUÉ NO SE SELLA: estado, es_vigente, aprobador, publicada_at, motivo, lock_version y
// autor. Son datos de workflow: cambian en transiciones legítimas y no alteran el
// contenido. Sellarlos habría roto el sello en cada PUBLISH.
//
// REGLA DE WHITESPACE v2 (KH-13.1-R1 Task 3: la v1 borraba significado — espacios duros,
// indentación de código, líneas en blanco dentro de <pre>/fences, NBSP/BOM/tabs en los bordes).
// Solo se eliminan diferencias sin significado:
//   1. Proteger como VERBATIM las regiones de código: fenced (``` ~~~) y `<pre>…</pre>`.
//   2. Fuera de esas regiones: `\r\n`/`\r` → `\n`, colapsar >2 líneas en blanco a 2.
//   3. No recortar espacios al final de línea, ni indentación, ni NBSP/BOM/tabs/U+2028.
//   4. Solo se recortan saltos de línea al final del documento (`\n+$`).
// Todo lo demás queda VERBATIM dentro de `<pre>`, de una cerca de código (```), de una
// tabla y del flujo en línea: `a   b` y `a b` ahora sellan DISTINTO, a propósito.
// Unicode: verbatim, sin NFC ni NFD — el sello protege los bytes autorados.
// v1 fue una regla que borraba significado (trim, espacios duros, indentación, líneas
// en blanco dentro de <pre>); documentado para trazabilidad, cero filas en producción.
//
// REGLA `null` vs AUSENTE (una sola regla, explícita): en los seis campos sellados,
// `undefined` (columna ausente del payload) y `null` son el MISMO valor y serializan
// `null`. La cadena vacía `""` sí es un valor escrito y serializa `""`; nunca se
// equipara a `null`. Dentro de `fuentes`, una clave ausente sigue siendo ausencia y una
// clave `null` es un valor: se distinguen. Un `undefined` hundido en `fuentes` es
// ambiguo y el sello se rechaza (JSON no puede producirlo).
//
// FORMATO ALMACENADO: `kh13.digest.v1:<64 hex>`. La etiqueta va dentro del material
// hasheado (`kh13.digest.v1:` + JSON canónico) y en el valor, así un futuro v2 es
// distinguible de un v1 guardado. Un hex de 64 SIN etiqueta es `kh13.digest.v0`
// (regla antigua, cuerpo-only): se reconoce como legado, se reporta como tal y NUNCA
// se equipara a un v1. Trazabilidad: `v1` no es derivable de `v0` ni al revés; la
// reparación de una fila v0 es volver a aprobar (APPROVE re-sella), o una migración
// explícita en el ciclo que corresponda. En producción estas tablas tienen cero filas,
// por lo que no se ejecutó backfill alguno.
//
// El dueño de la canonicalización es el servidor (`strapi/src/lib/kh13-digest.ts`,
// regla D); esta copia BFF se usa para sellar en la transición y para verificar en
// lectura. La prueba de paridad `tests/kh13-digest.test.mjs` alimenta las dos copias
// con el mismo corpus y exige digests idénticos byte a byte: la deriva es un defecto.
export const DIGEST_SCHEME = 'kh13.digest.v1';
export const DIGEST_SCHEME_LEGACY = 'kh13.digest.v0';
export const VERSION_CANONICALIZACION = 2;

const RE_DIGEST_V1 = /^kh13\.digest\.v1:[0-9a-f]{64}$/;
const RE_HEX64 = /^[0-9a-f]{64}$/;

/** Error del sello: siempre falla cerrado, nunca hashea un valor ambiguo. */
export class SelloRevisionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SelloRevisionError';
    this.code = code;
  }
}

/**
 * Esquema de un valor de digest almacenado:
 * `ausente` (vacío/nulo) | `v1` | `v0` (heredado) | `invalido` (ningún formato conocido).
 */
export function esquemaDigest(valor) {
  const v = typeof valor === 'string' ? valor.trim() : '';
  if (!v) return 'ausente';
  if (RE_DIGEST_V1.test(v)) return 'v1';
  if (RE_HEX64.test(v)) return 'v0';
  return 'invalido';
}

/** Predicado de legado (decisión 6): un v0 jamás se equipara a un v1. */
export function esDigestLegacyV0(valor) {
  return esquemaDigest(valor) === 'v0';
}

/**
 * Sello en forma legible para el lector: conserva el esquema y recorta solo el hash.
 * Un `slice(0, 12)` sobre `kh13.digest.v1:<sha256>` se quedaba en «kh13.digest.» y borraba
 * el `v1`, que es justo lo que distingue un sello verificable del legado v0 (VE-03).
 */
export function etiquetaSello(digest) {
  const v = String(digest || '').trim();
  if (!v) return '';
  const sep = v.indexOf(':');
  const hash = sep >= 0 ? v.slice(sep + 1) : v;
  const cuerpo = `${hash.slice(0, 8)}${hash.length > 8 ? '…' : ''}`;
  return `${sep >= 0 ? v.slice(0, sep) : esquemaDigest(v)}:${cuerpo}`;
}

/**
 * Normalización de texto del sello (regla de whitespace documentada arriba, v2).
 * `null`/`undefined` devuelven cadena vacía; cualquier otro valor se pasa por String().
 *
 * v2 (KH-13.1-R1 Task 3): la regla v1 borraba significado al aplicar `trim()`, recortar
 * espacios al final de línea (dos duros = `<br>` en CommonMark) y colapsar líneas en
 * blanco dentro de `<pre>`/fences. La nueva regla:
 *   1. Proteger como VERBATIM las regiones de código: fenced (``` ~~~) y `<pre>…</pre>`.
 *   2. Fuera de esas regiones: `\r\n`/`\r` → `\n`, colapsar >2 líneas en blanco a 2.
 *   3. No recortar espacios al final de línea, ni indentación, ni NBSP/BOM/tabs/U+2028.
 *   4. Solo se recortan saltos de línea al final del documento (`\n+$`).
 */
export function normalizarTextoEditorial(valor) {
  const s = valor === undefined || valor === null
    ? ''
    : (typeof valor === 'string' ? valor : String(valor));
  if (!s) return '';
  // Paso 1: identificar regiones verbatim y dividir en segmentos.
  const segmentos = dividirVerbatim(s);
  // Paso 2: procesar solo los segmentos no-verbatim.
  const procesados = segmentos.map((seg) => {
    if (seg.verbatim) return seg.text;
    let t = seg.text.replace(/\r\n?/g, '\n');
    t = t.replace(/\n{4,}/g, '\n\n\n');
    return t;
  });
  // Paso 3: reensamblar.
  let resultado = procesados.join('');
  // Paso 4: recortar solo saltos de línea al final del documento.
  resultado = resultado.replace(/\n+$/, '');
  return resultado;
}

/**
 * Divide un texto en segmentos verbatim ( `<pre>…</pre>` y cercas de código ``` ~~~ )
 * y no-verbatim. Los segmentos verbatim se devuelven tal cual; el llamador decide qué
 * normalización aplicar fuera de ellos.
 */
function dividirVerbatim(s) {
  // Regiones <pre>...</pre> (HTML no permite <pre> anidados; el primer </pre> cierra).
  const regionesPre = [];
  const preRe = /<pre[^>]*>[\s\S]*?<\/pre>/gi;
  let m;
  while ((m = preRe.exec(s)) !== null) {
    regionesPre.push([m.index, m.index + m[0].length]);
  }
  // Regiones de cercas de código (``` o ~~~).
  const regionesCerca = [];
  const lineRe = /[^\r\n]*(?:\r\n|\r|\n)?/g;
  const lineas = [];
  let lm;
  while ((lm = lineRe.exec(s)) !== null) {
    if (lm[0] === '' && lm.index >= s.length) break;
    lineas.push({ text: lm[0], start: lm.index, end: lm.index + lm[0].length });
  }
  let enCerca = false;
  let marcadorCerca = '';
  let inicioCerca = -1;
  for (const linea of lineas) {
    const sinSalto = linea.text.replace(/(?:\r\n|\r|\n)$/, '');
    if (enCerca) {
      const cierre = sinSalto.match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
      if (cierre && cierre[1][0] === marcadorCerca) {
        regionesCerca.push([inicioCerca, linea.end]);
        enCerca = false;
        marcadorCerca = '';
      }
    } else {
      const apertura = sinSalto.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (apertura) {
        enCerca = true;
        marcadorCerca = apertura[1][0];
        inicioCerca = linea.start;
      }
    }
  }
  if (enCerca) {
    regionesCerca.push([inicioCerca, s.length]);
  }
  // Fusionar y ordenar todas las regiones verbatim.
  const todas = [...regionesPre, ...regionesCerca].sort((a, b) => a[0] - b[0]);
  const fusionadas = [];
  for (const region of todas) {
    if (fusionadas.length > 0 && region[0] < fusionadas[fusionadas.length - 1][1]) {
      fusionadas[fusionadas.length - 1][1] = Math.max(fusionadas[fusionadas.length - 1][1], region[1]);
    } else {
      fusionadas.push([region[0], region[1]]);
    }
  }
  // Construir segmentos.
  const segmentos = [];
  let pos = 0;
  for (const [inicio, fin] of fusionadas) {
    if (inicio > pos) {
      segmentos.push({ text: s.slice(pos, inicio), verbatim: false });
    }
    segmentos.push({ text: s.slice(inicio, fin), verbatim: true });
    pos = fin;
  }
  if (pos < s.length) {
    segmentos.push({ text: s.slice(pos), verbatim: false });
  }
  return segmentos;
}

/** Forma canónica del texto de `cuerpo` usada por el sello v1. */
export function canonicalBody(cuerpo) {
  return normalizarTextoEditorial(cuerpo);
}

/** Regla antigua (v0): colapso total de whitespace. Solo para reconocer/auditar legado. */
export function canonicalBodyV0(cuerpo) {
  const s = typeof cuerpo === 'string' ? cuerpo : '';
  return s.replace(/\s+/g, ' ').trim();
}

/** Digest v0 (hex puro, cuerpo-only). Expuesto para trazabilidad; nunca para verificar v1. */
export function computeDigestV0(cuerpo) {
  return createHash('sha256').update(canonicalBodyV0(cuerpo), 'utf8').digest('hex');
}

/**
 * Serialización JSON canónica y ESTRICTA: claves ordenadas recursivamente, arreglos en
 * su orden (es significado), UTF-8. A diferencia del canonicador de KH-11, aquí un valor
 * inestable NO se convierte en `null` por descuido: se rechaza (falla cerrado).
 */
export function canonizarJsonSeguro(valor, camino = 'sello', vistos = new Set()) {
  if (valor === null) return 'null';
  if (typeof valor === 'string') return JSON.stringify(valor);
  if (typeof valor === 'boolean') return valor ? 'true' : 'false';
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) {
      throw new SelloRevisionError('fuentes_inestables', `${camino}: numero no finito (NaN/Infinity) no es sellable`);
    }
    return JSON.stringify(valor);
  }
  if (typeof valor === 'undefined') {
    throw new SelloRevisionError('fuentes_inestables', `${camino}: valor ausente (undefined) dentro del sello; no se hashea algo ambiguo`);
  }
  if (typeof valor !== 'object') {
    throw new SelloRevisionError('fuentes_inestables', `${camino}: tipo ${typeof valor} no es sellable`);
  }
  if (vistos.has(valor)) {
    throw new SelloRevisionError('fuentes_inestables', `${camino}: estructura cíclica no serializable`);
  }
  vistos.add(valor);
  try {
    if (Array.isArray(valor)) {
      const partes = [];
      for (let i = 0; i < valor.length; i += 1) {
        partes.push(canonizarJsonSeguro(valor[i], `${camino}[${i}]`, vistos));
      }
      return `[${partes.join(',')}]`;
    }
    if (Object.getPrototypeOf(valor) !== Object.prototype && Object.getPrototypeOf(valor) !== null) {
      throw new SelloRevisionError('fuentes_inestables', `${camino}: objeto no llano (Date, clase o instancia) no tiene forma canónica inestable-safe`);
    }
    const claves = Object.keys(valor).sort();
    const partes = claves.map((k) => `${JSON.stringify(k)}:${canonizarJsonSeguro(valor[k], `${camino}.${k}`, vistos)}`);
    return `{${partes.join(',')}}`;
  } finally {
    vistos.delete(valor);
  }
}

/** Numero del sello: entero seguro explícito o nada (falla cerrado). */
function canonizarNumeroSello(numero) {
  if (typeof numero === 'number') {
    if (!Number.isSafeInteger(numero)) {
      throw new SelloRevisionError('numero_invalido', `numero debe ser entero seguro para sellar (llegó ${numero === undefined ? 'ausente' : String(numero)})`);
    }
    return numero;
  }
  if (typeof numero === 'string' && /^-?\d+$/.test(numero.trim())) {
    const n = Number(numero.trim());
    if (!Number.isSafeInteger(n)) {
      throw new SelloRevisionError('numero_invalido', `numero debe ser entero seguro para sellar (llegó ${numero === undefined ? 'ausente' : String(numero)})`);
    }
    return n;
  }
  throw new SelloRevisionError('numero_invalido', `numero debe ser entero seguro para sellar (llegó ${numero === undefined ? 'ausente' : String(numero)})`);
}

/** Texto del sello: `null`/ausente son el mismo valor; `""` es un valor escrito. */
function canonizarTextoSello(valor) {
  if (valor === undefined || valor === null) return null;
  return normalizarTextoEditorial(String(valor));
}

/** Identidad canónica del artículo (VE-01): `AY-01` y `AY-001` son la misma fila. */
function canonizarClaveSello(clave) {
  const limpia = typeof clave === 'string' ? clave.trim() : '';
  const canon = canonizarClaveEditorial(limpia);
  if (!canon) {
    throw new SelloRevisionError('identidad_no_canonica', `la clave del artículo no es un identificador editorial válido (${limpia || 'ausente'}); no se sella una identidad ambigua`);
  }
  return canon;
}

/**
 * Campos que sellamos desde una fila de `revisiones_articulo` (o desde un objeto con los
 * mismos nombres). `clave` puede venir del argumento, de `fila.clave` o de la relación
 * `fila.articulo.clave` (populate de Strapi, también en forma `{ attributes }`).
 */
function resolverCamposSello(fila, claveArticulo) {
  const art = fila?.articulo?.attributes ? fila.articulo.attributes : fila?.articulo;
  const candidate = typeof claveArticulo === 'string' && claveArticulo.trim()
    ? claveArticulo
    : (typeof fila?.clave === 'string' && fila.clave.trim()
      ? fila.clave
      : (typeof art?.clave === 'string' ? art.clave : ''));
  return {
    clave: candidate,
    numero: fila?.numero,
    titulo: fila?.titulo,
    resumen: fila?.resumen,
    cuerpo: fila?.cuerpo,
    fuentes: fila?.fuentes_json !== undefined ? fila.fuentes_json : fila?.fuentes,
  };
}

/** Objeto canónico del sello (sin serializar). Lanza SelloRevisionError si algo es ambiguo. */
export function construirObjetoCanonicoSello(fila, claveArticulo = null) {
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

/**
 * Sella la revisión ENTERA. Devuelve `kh13.digest.v1:<hex>`.
 * Lanza `SelloRevisionError` si algún campo impide una firma íntegra: quien llama debe
 * fallar cerrado (no escribir un sello parcial), nunca hashear un valor ambiguo.
 */
export function sellarRevision(fila, claveArticulo = null) {
  const objeto = construirObjetoCanonicoSello(fila, claveArticulo);
  const material = `${DIGEST_SCHEME}:${canonizarJsonSeguro(objeto)}`;
  return `${DIGEST_SCHEME}:${createHash('sha256').update(material, 'utf8').digest('hex')}`;
}

/** Una fila «afirma estar sellada» si trae digest (de cualquier esquema) o está publicada. */
export function revisionAfirmaSellada(fila) {
  if (!fila) return false;
  if (esquemaDigest(fila.digest) !== 'ausente') return true;
  return String(fila.estado || '').trim().toLowerCase() === 'publicada';
}

/**
 * Verificación en lectura: recalcula el sello v1 y lo compara con el almacenado.
 * `ok:false` es un fallo DURO — quien llama no sirve la fila ni re-sella en silencio.
 */
export function verificarSelloRevision(fila, claveArticulo = null) {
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
  let esperado;
  try {
    esperado = sellarRevision(fila, claveArticulo);
  } catch (err) {
    const code = err instanceof SelloRevisionError ? err.code : 'sello_no_calculable';
    return { ok: false, esquema, code, error: `No se pudo recalcular el sello: ${err?.message || 'error'}` };
  }
  if (esperado === almacenado) return { ok: true, esquema, code: 'v1_verificado', error: null };
  return { ok: false, esquema, code: 'digest_inconsistente', error: 'El digest almacenado no corresponde al contenido actual de la revisión: posible edición fuera del flujo o sello de otra revisión.' };
}

/**
 * Estado del sello para informar (Studio): nunca muta ni re-sella.
 * `verificado:null` = la fila no afirma estar sellada (borrador/en_revision sin digest).
 */
export function auditarSelloRevision(fila, claveArticulo = null) {
  if (!revisionAfirmaSellada(fila)) {
    return { esquema: esquemaDigest(fila?.digest), verificado: null, code: 'sin_sello' };
  }
  const r = verificarSelloRevision(fila, claveArticulo);
  return { esquema: r.esquema, verificado: r.ok === true, code: r.code };
}

export const ARTICLE_TRANSITIONS = [
  { from: 'borrador', to: 'en_revision', accion: 'SUBMIT_REVISION', capability: C.SUBMIT_REVISION, requiresMotivo: false },
  { from: 'en_revision', to: 'aprobada', accion: 'APPROVE', capability: C.APPROVE, requiresMotivo: true },
  { from: 'en_revision', to: 'borrador', accion: 'RETURN', capability: C.RETURN, requiresMotivo: true },
  { from: 'aprobada', to: 'publicada', accion: 'PUBLISH', capability: C.PUBLISH, requiresMotivo: true, requiresPublicFlag: true },
  { from: 'publicada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
  { from: 'aprobada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
];

export function findTransition(estado, accion) {
  const e = String(estado || '').trim().toLowerCase();
  const a = String(accion || '').trim().toUpperCase();
  return ARTICLE_TRANSITIONS.find((t) => t.from === e && t.accion === a) || null;
}

export function checkConcurrency(lockVersion, persistedLockVersion) {
  const lv = Number(lockVersion);
  const pv = Number(persistedLockVersion);
  if (!Number.isFinite(lv) || lv !== pv) {
    return { ok: false, status: 409, code: 'conflicto_concurrencia', error: 'El documento cambió desde tu última lectura. Recarga y reintenta.' };
  }
  return { ok: true };
}

export function assertNotSelfApproval(actorUsername, autorUsername) {
  const actor = String(actorUsername || '').trim().toLowerCase();
  const autor = String(autorUsername || '').trim().toLowerCase();
  if (actor && actor === autor) {
    return { ok: false, status: 403, code: 'autoaprobacion_prohibida', error: 'Un actor no puede aprobar una revisión que él mismo autoró (sin excepción).' };
  }
  return { ok: true };
}

const ACCIONES_DE_APROBACION = new Set([
  'APPROVE', 'PUBLISH',
]);

export function validateTransition({
  estado, accion, actorRoles, actorUsername, autorUsername,
  motivo, lockVersion, persistedLockVersion, publicEnabled = false,
}) {
  const transition = findTransition(estado, accion);
  if (!transition) {
    return { ok: false, status: 409, code: 'transicion_invalida', error: `Transición inválida: ${accion} desde ${estado}.` };
  }
  if (!hasArticleCapability(actorRoles, transition.capability)) {
    return { ok: false, status: 403, code: 'capability_denegada', error: `Tu rol no tiene permiso (${transition.capability}).` };
  }
  if (transition.requiresMotivo && !String(motivo || '').trim()) {
    return { ok: false, status: 422, code: 'motivo_requerido', error: 'Esta transición exige un motivo.' };
  }
  if (ACCIONES_DE_APROBACION.has(transition.accion)) {
    const self = assertNotSelfApproval(actorUsername, autorUsername);
    if (!self.ok) return self;
  }
  if (transition.requiresPublicFlag && publicEnabled !== true) {
    return { ok: false, status: 403, code: 'publicacion_deshabilitada', error: 'La publicación está deshabilitada (KH13_EDITORIAL_PUBLIC_ENABLED=false).' };
  }
  const conc = checkConcurrency(lockVersion, persistedLockVersion);
  if (!conc.ok) return conc;
  return { ok: true, transition, nextEstado: transition.to };
}

export const ESTADOS_REVISION = [
  'borrador', 'en_revision', 'aprobada', 'publicada', 'archivada',
];

export const ACCIONES_AUDIT_ARTICULO = [
  'transicion_articulo', 'creacion_articulo', 'creacion_revision',
  'aprobacion_articulo', 'publicacion_articulo',
  'retiro_articulo', 'archivo_articulo',
];

export function esRevisionInmutable(revision) {
  if (!revision) return false;
  const estado = String(revision.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(revision.digest || '').trim()) return true;
  return false;
}

export function buildNuevaRevision({ articuloClave, numero, titulo, resumen, cuerpo, autorUsername }) {
  if (!String(articuloClave || '').trim()) return { ok: false, status: 400, error: 'articuloClave requerido' };
  if (!String(autorUsername || '').trim()) return { ok: false, status: 400, error: 'autorUsername requerido' };
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1) return { ok: false, status: 400, error: 'numero debe ser entero >= 1' };
  return {
    ok: true,
    data: {
      numero: n,
      titulo: String(titulo || '').trim(),
      resumen: (resumen === undefined || resumen === null) ? null : String(resumen),
      cuerpo: sanitizeCuerpo(cuerpo),
      estado: 'borrador',
      es_vigente: false,
      autor: String(autorUsername).trim().toLowerCase(),
      lock_version: 0,
    },
  };
}

export function buildEdicionBorrador({ actual, campos, lockVersion }) {
  if (!actual) return { ok: false, status: 404, error: 'Revisión no encontrada' };
  if (esRevisionInmutable(actual)) {
    return { ok: false, status: 409, code: 'revision_inmutable', error: 'Las revisiones publicadas/aprobadas con digest son inmutables. Crea una revisión nueva.' };
  }
  if (String(actual.estado || '').toLowerCase() !== 'borrador') {
    return { ok: false, status: 409, code: 'solo_borrador_editable', error: 'Solo se editan revisiones en estado borrador.' };
  }
  const conc = checkConcurrency(lockVersion, actual.lock_version);
  if (!conc.ok) return conc;
  const data = {};
  if (campos.titulo !== undefined) data.titulo = String(campos.titulo || '').trim();
  if (campos.resumen !== undefined) data.resumen = campos.resumen === null ? null : String(campos.resumen);
  if (campos.cuerpo !== undefined) data.cuerpo = sanitizeCuerpo(campos.cuerpo);
  if (campos.motivo !== undefined) data.motivo = String(campos.motivo || '');
  data.lock_version = Number(actual.lock_version) + 1;
  return { ok: true, data, nextLockVersion: data.lock_version };
}

export function buildAuditEntry({ accion, actorUsername, actorRole, clave, estadoAnterior, estadoNuevo, motivo, metadata }) {
  const ocurrido = new Date().toISOString();
  return {
    event_key: `kh13:${clave}:${accion}:${ocurrido}:${randomUUID()}`,
    recurso_slug: String(clave || ''),
    accion: String(accion || ''),
    actor_username: String(actorUsername || ''),
    actor_role: String(actorRole || actorUsername || ''),
    editorial_role: String(actorRole || ''),
    estado_editorial_anterior: estadoAnterior === undefined ? null : estadoAnterior,
    estado_editorial_nuevo: estadoNuevo === undefined ? null : estadoNuevo,
    observaciones: motivo ? String(motivo) : null,
    metadata_json: metadata && typeof metadata === 'object' ? metadata : {},
    ocurrido_at: ocurrido,
  };
}

// Gate de la proyección pública (spec §5.4): con el flag apagado o sin revisión
// publicada+vigente se responde 404 sin revelar que el artículo existe.
export function proyeccionPermitida({ publicEnabled, revision }) {
  if (publicEnabled !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  if (!revision) return { ok: false, status: 404, code: 'no_encontrado' };
  if (String(revision.estado || '').toLowerCase() !== 'publicada') return { ok: false, status: 404, code: 'no_encontrado' };
  if (revision.es_vigente !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  return { ok: true, revision };
}

/**
 * Traducción de un error de PostgreSQL a «chocó contra UNO de estos índices UNIQUE»
 * (KH-13.1-R1 · R1/Minor-6 + R1/Important-5).
 *
 * Antes estaba copiado literalmente en dos rutas (`articulos.ts` y `[clave]/revisiones.ts`) con un
 * patrón que casaba con la firma GENÉRICA `duplicate key value violates unique constraint`. Eso es
 * falso por construcción: cualquier otro UNIQUE del mismo INSERT —el `uid` de `slug`
 * (strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:19) o una
 * restricción de relación— produce ese mismo texto, y la ruta respondía 409 culpando a la identidad
 * canónica cuando el culpable era otro índice. El patrón va por tanto ANCLADO al nombre del índice,
 * que se recibe como argumento: un 23505 de otro índice ya no entra por esta puerta (sigue siendo
 * 500, que es lo honesto).
 *
 * Nombres reales, no inventados: `ux_articulos_editoriales_clave`,
 * `ux_articulos_editoriales_clave_canonica`, `uq_revisiones_articulo_numero` y
 * `uq_revisiones_articulo_unica_vigente` los crea el DDL crudo del bootstrap
 * (strapi/src/index.ts:69-84) con esos literales; `db.schema.sync()` no añade restricción por el
 * `"unique": true` del esquema (docs/kh-13/GATE-KH-13-EVIDENCIAS.md, errátum de E-13E-18), así que
 * el índice que parta en un INSERT KH-13 lleva uno de estos nombres. Contra PostgreSQL 16 y el
 * esquema sincronizado del propio repositorio lo confirma scripts/kh13r1-lab-pg.mjs (D7/D8): el
 * error de duplicado cita el literal del bootstrap, con las comillas escapadas dentro del JSON.
 *
 * El `\b` tras el nombre importa: `ux_articulos_editoriales_clave` no debe casar con
 * `…_clave_canonica` por prefijo (sería un falso positivo de nombre, no de índice).
 *
 * Entre la firma y el nombre puede haber comillas y barras (`constraint \"uq_…\"`): el cuerpo que
 * `strapiCreate` mete dentro del Error es JSON serializado dentro de un campo `message` que a su vez
 * viene en JSON, así que las comillas llegan escapadas (medido en tests/kh13-endpoints-http.test.mjs
 * · E-16b). El separador es `\W+` por eso; un literal `"?` en ese punto daría 500 donde toca 409.
 */
export function esViolacionDeIndiceUnico(err, indices) {
  const nombres = Array.isArray(indices) ? indices : [indices];
  const mensaje = String(err?.message || err || '');
  return nombres.some((nombre) =>
    new RegExp(`duplicate key value violates unique constraint\\W+${nombre}\\b`, 'i').test(mensaje),
  );
}

