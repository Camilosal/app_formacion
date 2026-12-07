import assert from 'node:assert/strict';

/**
 * Núcleo de análisis del verificador de despliegue KH-13.1 (`scripts/verify-kh13-staging.mjs`).
 *
 * Aquí vive SOLO la lógica de decisión de la puerta, sin E/S, para que se pueda poner roja con
 * fixtures sintéticas en `tests/kh13-verify-gate.test.mjs`. Un verificador que nadie puede ejecutar
 * contra un árbol roto no es una puerta: cada función de este fichero tiene al menos un estado que
 * la hace fallar, y ese estado es el que la re-revisión de `17c3f8f` dejaba pasar en verde
 * (hallazgos N1, N2, N3 y N8 de `rereview-17c3f8f.md`).
 *
 * Vive en `scripts/` y no en `src/lib/` porque lo que verifica es el DESPLIEGUE, no el producto: no
 * debe entrar en el bundle de Astro ni formar parte de la superficie que corre en producción.
 */

// --- N1: las sondas de operación afirman STATUS, no solo cabeceras ------------------------------
//
// Antes el bucle solo miraba `cache-control` y, condicionalmente, que un `ok:false` trajera string.
// Un BFF con `STRAPI_URL`/`STRAPI_TOKEN` rotos responde 500 con `no-store` y `error` string: las dos
// comprobaciones viejas pasaban y `KH13-NO-STORE` salía en verde sin que funcionara ninguna ruta.
// Los status esperados son los que la propia suite HTTP ya demuestra (`tests/kh13-endpoints-http.test.mjs`):
// el listado sirve 200 con sesión y el detalle de una clave inexistente sirve 404.
export const SONDAS_OPERACION = [
  {
    path: '/api/operacion/editorial/articulos',
    espera: [200],
    envoltura: 'exito',
    nota: 'el listado de operación debe responder 200 con sesión de operador; un 500 aquí es el BFF sin acceso a Strapi',
  },
  {
    path: '/api/operacion/editorial/articulos/AY-NO-EXISTE',
    espera: [404],
    envoltura: 'error',
    nota: 'una clave inexistente debe responder 404; un 500 aquí es un fallo de consulta, no un "no existe"',
  },
];

const cabeceraNoStore = (obs) => String(obs.cacheControl || '').toLowerCase().includes('no-store');

/**
 * Afirma una sonda autenticada de operación: status esperado + `Cache-Control: no-store` + sobre
 * coherente con el status (un 200 no puede venir `ok:false`, un 404 no puede venir `ok:true`).
 */
export function afirmarSondaOperacion(sonda, obs) {
  assert.ok(
    sonda.espera.includes(obs.status),
    `${sonda.path} respondió ${obs.status}; la puerta exigía ${sonda.espera.join('/')}. ${sonda.nota}. `
      + `Cuerpo: ${String(obs.texto || '').slice(0, 160)}`,
  );
  assert.ok(
    cabeceraNoStore(obs),
    `${sonda.path} sin Cache-Control: no-store (llegó ${JSON.stringify(obs.cacheControl)} en ${obs.status})`,
  );
  if (sonda.envoltura === 'exito') {
    assert.equal(obs.json?.ok, true, `${sonda.path} respondió ${obs.status} con un sobre que no es ok:true`);
    assert.notEqual(obs.json?.data, undefined, `${sonda.path} respondió 200 sin campo data`);
  } else {
    assert.equal(obs.json?.ok, false, `${sonda.path} respondió ${obs.status} con un sobre que no es ok:false`);
    assert.equal(typeof obs.json?.error, 'string', `${sonda.path} con envelope ok:false sin error string`);
  }
}

// --- N2: los duplicados del subconjunto SIN artículo también se afirman --------------------------
//
// `uq_revisiones_articulo_unica_vigente` es parcial (`WHERE es_vigente = true AND articulo_document_id
// IS NOT NULL`, strapi/src/index.ts:75-77), así que las filas con `articulo_document_id IS NULL`
// están correctamente FUERA del índice: PostgreSQL admite allí dos (o n) vigentes a la vez, como
// mostró el laboratorio (§3). Lo que hay que afirmar, entonces, NO es que no existan NULLs —eso es
// un estado legal del esquema— sino que no haya DOS vigentes dentro de ese subconjunto, que es justo
// el hueco que el verificador medía (`huerfas`) y nunca convertía en aserción.
export function afirmarDuplicados(c) {
  assert.equal(
    Number(c.duplicadosNumero), 0,
    'hay (articulo, numero) duplicados con valores no nulos: uq_revisiones_articulo_numero no está penando',
  );
  assert.equal(
    Number(c.vigentesDobles), 0,
    'hay artículos con dos vigentes: uq_revisiones_articulo_unica_vigente no está penando',
  );
  assert.ok(
    Number(c.vigentesHuerfanas) <= 1,
    `${c.vigentesHuerfanas} revisiones es_vigente=true sin articulo_document_id: quedan FUERA del índice `
      + 'parcial (WHERE articulo_document_id IS NOT NULL), así que su unicidad la sostiene solo el lifecycle y `assertUnicaVigente`, '
      + 'no PostgreSQL. Runbook §3.1 "Limitación real del índice de vigencia": resuelve esas filas '
      + '(rellena articulo_document_id o archiva la duplicidad) antes de fiarte de la guarda.',
  );
  // Auditoría del runbook (§3.1 cuarta consulta): filas fuera del índice. No es un estado de error
  // —el esquema lo permite—, así que se reporta como aviso explícito y NO verde.
  const avisos = [];
  if (Number(c.huerfas) > 0) {
    avisos.push({
      id: 'KH13-HUERFANAS',
      detalle: `${c.huerfas} revision(es) con articulo_document_id IS NULL: subconjunto sin protección de PG `
        + `(vigentes en ese subconjunto: ${c.vigentesHuerfanas}). Auditar según runbook §3.1.`,
    });
  }
  return avisos;
}

// --- N3: la compuerta del flag se ata al valor EFECTIVO del flag ---------------------------------
//
// Con el flag encendido, el "caso débil" (no hay publicada+vigente en la base) también devuelve 404,
// y ese 404 es idéntico al del flag apagado (`src/pages/api/public/articulos/[familia]/[slug].ts:19-20`
// vs `:27-29`). El verificador lo aceptaba como `KH13-FLAG-APAGADO`: verde que afirma algo del flag sin
// haber leído el flag. La regla del código es comparación estricta `=== 'true'`, de modo que ausente o
// cualquier otro valor = APAGADO (fail-closed); aquí se aplica la misma regla, no otra.
export const FLAG_PUBLICACION = 'KH13_EDITORIAL_PUBLIC_ENABLED';

export function estadoDelFlag({ valor, fuente, leido = true }) {
  return {
    // fail-closed, idéntico criterio que el BFF: SOLO la cadena 'true' enciende la compuerta.
    activo: String(valor) === 'true',
    valor: valor === undefined || valor === null ? null : String(valor),
    fuente: String(fuente || ''),
    leido: Boolean(leido),
  };
}

/**
 * @param flag     estadoDelFlag() del valor efectivo leído en el contenedor que sirve la app.
 * @param obs      { status, cacheControl, texto } de GET /api/public/articulos/<familia>/<slug>.
 * @param hayDatoPublicadoVigente  true si PG tiene al menos una fila publicada+vigente sondeable.
 */
export function afirmarCompuertaDeFlag({ flag, obs, hayDatoPublicadoVigente }) {
  assert.equal(
    flag.activo, false,
    `${FLAG_PUBLICACION} está ACTIVO (valor efectivo ${JSON.stringify(flag.valor)} leído en ${flag.fuente}). `
      + 'Esta puerta afirma el estado "flag apagado" del runbook §3.3: con el flag encendido el 404 observado '
      + 'no prueba nada y el lector público está expuesto, que es exactamente lo que este gate prohíbe.',
  );
  assert.equal(
    obs.status, 404,
    `el lector público respondió ${obs.status} con el flag apagado: ${String(obs.texto || '').slice(0, 200)}`,
  );
  assert.ok(
    cabeceraNoStore(obs),
    `la respuesta pública carece de Cache-Control: no-store (llegó ${JSON.stringify(obs.cacheControl)})`,
  );
  if (!hayDatoPublicadoVigente && !flag.leido) {
    assert.fail(
      'caso débil sin lectura del valor efectivo: no hay publicada+vigente en PG y tampoco se pudo leer '
      + `${FLAG_PUBLICACION} en el contenedor de la app (origen: ${flag.fuente}). El 404 no distingue `
      + 'flag apagado de un árbol mal configurado, así que no se puede afirmar KH13-FLAG-APAGADO. '
      + 'Ajusta STAGING_APP_CONTAINER o importa contenido para tener el caso fuerte.',
    );
  }
  if (hayDatoPublicadoVigente) return 'fuerte: el dato publicado+vigente existe en PG y aun así el lector 404';
  return `débil: sin publicada+vigente en PG, lo sostiene el valor efectivo del flag (${flag.valor === null ? 'ausente' : `"${flag.valor}"`} en ${flag.fuente})`;
}

// --- N8: los nombres de índice se comparan como IDENTIFICADORES, no por substring ----------------

function escapaRx(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * true si `texto` menciona `nombre` como identificador completo. Con substring, renombrar el DDL a
 * `uq_revisiones_articulo_numero_v2` dejaba la guarda verde (mutación M3 de la re-revisión): el viejo
 * nombre seguía dentro del nuevo. El anclaje `(?!\w)` lo corta.
 */
export function declaraIndice(texto, nombre) {
  return new RegExp(`(?:^|[^\\w])${escapaRx(nombre)}(?![\\w])`).test(String(texto || ''));
}
