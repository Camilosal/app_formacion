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

// --- M-R1: el resto de las aserciones de operación también vive aquí --------------------------------
//
// Hasta `840e2e7` estas tres comprobaciones estaban escritas a mano dentro del verificador, así que
// borrarlas no ponía roja ninguna prueba (hallazgo M-R1 de la re-revisión). Aquí cada una tiene su
// estado rojo pineado en `tests/kh13-verify-gate.test.mjs`, y usan LA MISMA regla de `no-store` que
// las sondas autenticadas: antes convivían dos reglas (`=== 'no-store'` en línea vs `includes` en el
// núcleo), que es la clase de doble criterio que hace que un verde signifique cosas distintas.

export const CODIGOS_HUMO_PROMOCION = [404, 409];
export const COOKIE_OPERACION_POR_DEFECTO = 'formacion_staging_op_session';

/** 4b, mitad anónima: sin sesión la puerta de operación EXIGE sesión (un 200 o un 500 son rojo). */
export function afirmarPuertaAnonima(obs) {
  assert.equal(
    obs.status, 401,
    `la puerta de operación debe exigir sesión (llegó ${obs.status}); `
      + `cuerpo: ${String(obs.texto || '').slice(0, 160)}`,
  );
  assert.ok(
    cabeceraNoStore(obs),
    `el 401 de operación carece de Cache-Control: no-store (llegó ${JSON.stringify(obs.cacheControl)})`,
  );
}

/**
 * 4b, mitad con sesión: el login tiene que responder 200 y emitir LA COOKIE de operación; devuelve la
 * cabecera para las sondas. `nombreCookie` sale de `ADMIN_COOKIE_NAME` del despliegue
 * (`docker-compose.staging.yml:121`), con el nombre de staging como default explícito.
 */
export function afirmarLoginDeOperador({ status, setCookie, nombreCookie = COOKIE_OPERACION_POR_DEFECTO }) {
  assert.equal(status, 200, `login de operador falló (${status})`);
  const patron = new RegExp(`${escapaRx(nombreCookie)}=[^;,]+`);
  const cookie = patron.exec(String(setCookie || ''))?.[0];
  assert.ok(
    cookie,
    `el login no emitió la cookie de operación ${nombreCookie} en Set-Cookie: `
      + `${JSON.stringify(String(setCookie || '').slice(0, 200))}`,
  );
  return cookie;
}

/**
 * 4c: humo no destructivo de la acción propia. Sin token tiene que ser 403 (la concesión existe y se
 * exige); con el token del BFF, sobre ids falsos, 404/409 — un 200 aquí significaría que la acción
 * promueve sin validar, y un 4xx de autenticación que la concesión no está aplicada.
 */
export function afirmarHumoDeRutaPropia({ sinToken, conToken }) {
  assert.equal(
    sinToken.status, 403,
    `la ruta propia sin token debe responder 403 (llegó ${sinToken.status}): o no hay control de acceso `
      + 'en la acción, o el endpoint cambió de ruta',
  );
  assert.ok(
    CODIGOS_HUMO_PROMOCION.includes(conToken.status),
    `smoke de promoción sobre ids falsos: se esperaban ${CODIGOS_HUMO_PROMOCION.join('/')} y llegó `
      + `${conToken.status}; un 500 sería un fallo del endpoint, un 200 una promoción sin validar`,
  );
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

// --- I1: ningún estado se lee de un contenedor que no se haya establecido como el del destino ------
//
// Hasta `840e2e7` la puerta ejecutaba `docker exec formacion_web printenv` con un default heredado de
// producción (`verify-kh13-staging.mjs:84`) y llamaba `leido:true` a "el comando funcionó" (`:156`).
// Las dos cosas son el mismo defecto: la comprobación del flag podía leer un despliegue distinto del
// sondeado (y tocar producción de paso). El reviewer reprodujo el verde: flag ON en el contenedor que
// sirve `:4338`, lectura hecha en otro, caso débil → `EXIT=0` (`rereview-840e2e7.md` §4, I1).
//
// Regla nueva, en este orden y sin adivinar:
//   1. el nombre del contenedor es CONFIGURACIÓN, nunca un default: vacío ⇒ rojo antes de ejecutar
//      cualquier `docker exec`;
//   2. el volcado de env del contenedor tiene que DECLARAR el destino (`APP_URL`) y ese destino tiene
//      que ser el mismo origin que la puerta está sondando ⇒ si no, rojo explícito;
//   3. `leido:true` significa ahora "el volcado del contenedor atado declaró la clave", no "el comando
//      salió bien": una clave ausente es `leido:false` (falla cerrado en el caso débil).
export const CLAVE_NOMBRE_CONTENEDOR = 'STAGING_APP_CONTAINER';
export const VARIABLES_DE_DESTINO = { url: 'APP_URL', host: 'HOST', puerto: 'PORT' };

/** Origin comparable de una URL: protocolo + host en minúsculas + puerto resuelto (http 80/https 443). */
export function origenDe(valor) {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  const conScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(texto);
  // Sin scheme solo se acepta la forma `host:puerto` (algunos compose declaran APP_URL=127.0.0.1:4328).
  // Una cadena suelta —`no-es-una-url`, un nombre de servicio sin puerto— NO es un destino: devolver
  // null es lo que hace que la atadura salga en rojo en vez de adivinar un origin.
  if (!conScheme && !/^[^:/\s]+:\d{1,5}(\/\S*)?$/.test(texto)) return null;
  try {
    const u = new URL(conScheme ? texto : `http://${texto}`);
    const puerto = u.port || (u.protocol === 'https:' ? '443' : '80');
    return `${u.protocol}//${u.hostname.toLowerCase()}:${puerto}`;
  } catch {
    return null;
  }
}

/**
 * El nombre del contenedor de la app, validado como configuración. Devuelve también el origin que la
 * puerta va a sondear, para que la atadura posterior compare contra el mismo valor que se usa en las
 * sondas HTTP (si se calcularan aparte, la atadura podría afirmar un destino distinto del sondeado).
 */
export function contenedorDeDestino({ nombre, baseURL }) {
  const limpio = String(nombre ?? '').trim();
  assert.ok(
    limpio,
    `${CLAVE_NOMBRE_CONTENEDOR} no está configurado (ni en el entorno ni en el env file). `
      + 'Esta puerta no lleva un nombre de contenedor por defecto: cualquier default es una conjetura '
      + 'sobre qué proceso sirve la URL, y el default histórico (`formacion_web`) era un contenedor de '
      + 'producción. Declara el contenedor de staging que publica el puerto de STAGING_APP_URL '
      + '(en docker-compose.staging.yml es `formacion_staging_app`).',
  );
  assert.doesNotMatch(
    limpio, /[^\w.\-]/,
    `${CLAVE_NOMBRE_CONTENEDOR}="${limpio}" no parece un nombre de contenedor: se rechaza antes de `
      + 'pasárselo a `docker exec`, para que esta variable no pueda convertirse en una línea de shell.',
  );
  const origen = origenDe(baseURL);
  assert.ok(origen, `STAGING_APP_URL no es una URL sondable: ${JSON.stringify(baseURL)}`);
  return { nombre: limpio, origenSondeado: origen };
}

/** `printenv` → objeto. Se parte por el PRIMER `=`, porque el valor puede llevar `=`. */
export function parsearVolcadoEnv(texto) {
  const out = {};
  for (const linea of String(texto ?? '').split('\n')) {
    const eq = linea.indexOf('=');
    if (eq <= 0) continue;
    out[linea.slice(0, eq)] = linea.slice(eq + 1).replace(/\r$/, '');
  }
  return out;
}

/**
 * Prueba de que el contenedor del que se lee el flag es el que sirve la URL sondada. Es roja en los
 * tres estados que antes pasaban: nombre sin configurar, contenedor ilegible y contenedor que declara
 * un destino distinto. `volcado` es el objeto salido de `parsearVolcadoEnv` (null si no se pudo leer).
 */
export function afirmarCoherenciaDestino({ nombre, origenSondeado, volcado, motivoLectura = '' }) {
  if (!volcado) {
    assert.fail(
      `no se pudo leer el entorno del contenedor ${nombre} (${motivoLectura || 'sin motivo'}): la puerta `
        + 'no puede afirmar nada del despliegue que sirve la URL sondeada leyendo otro sitio. '
        + `Comprueba que \`docker exec ${nombre} printenv\` funcione y que ${CLAVE_NOMBRE_CONTENEDOR} `
        + 'apunte al contenedor de staging de esta corrida.',
    );
  }
  const declarado = volcado[VARIABLES_DE_DESTINO.url];
  assert.ok(
    String(declarado ?? '').trim(),
    `el contenedor ${nombre} no declara ${VARIABLES_DE_DESTINO.url}, así que no hay forma de saber si es `
      + 'el que sirve la URL sondeada: leerle el flag sería una afirmación de herramienta, no de despliegue. '
      + `Declare APP_URL en el contenedor (en docker-compose.staging.yml:115 vale "http://127.0.0.1:4338") `
      + 'o señale con ' + CLAVE_NOMBRE_CONTENEDOR + ' el contenedor que sí lo declare.',
  );
  const origenContenedor = origenDe(declarado);
  assert.ok(
    origenContenedor,
    `${VARIABLES_DE_DESTINO.url} declarado por ${nombre} no es una URL: ${JSON.stringify(declarado)}`,
  );
  assert.equal(
    origenContenedor, origenSondeado,
    `el contenedor sondeado no es el que sirve esta URL: ${nombre} declara `
      + `${VARIABLES_DE_DESTINO.url}=${String(declarado).trim()} (origen ${origenContenedor}) y la puerta `
      + `está sondando ${origenSondeado}. El valor de ${FLAG_PUBLICACION} leído ahí pertenece a otro `
      + 'despliegue; KH13-FLAG-APAGADO no puede afirmarse con él (ni ejecutando comandos en ese contenedor).',
  );
  return {
    nombre,
    appUrl: String(declarado).trim(),
    origen: origenContenedor,
    host: volcado[VARIABLES_DE_DESTINO.host] ?? null,
    puerto: volcado[VARIABLES_DE_DESTINO.puerto] ?? null,
  };
}

/**
 * Estado del flag a partir del VOLCADO del contenedor atado. Clave ausente ⇒ `leido:false`: un
 * `printenv` que no menciona la clave no prueba que el proceso no la tenga (pudo ponerla un mecanismo
 * que el volcado no refleja), y eso es justo lo que el caso débil no puede permitirse.
 */
export function estadoDelFlagDesdeVolcado({ volcado, fuente, clave = FLAG_PUBLICACION }) {
  if (!volcado || !(clave in volcado)) {
    return estadoDelFlag({ valor: '', fuente: `${fuente}; ${clave} no aparece en el volcado`, leido: false });
  }
  return estadoDelFlag({ valor: volcado[clave], fuente, leido: true });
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
      + `Declare ${FLAG_PUBLICACION}=false en el contenedor o ajuste ${CLAVE_NOMBRE_CONTENEDOR}, `
      + 'o importe contenido para tener el caso fuerte.',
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
