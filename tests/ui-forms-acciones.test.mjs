// KH-14.2 HU-03-01 · Acciones y formularios normalizados.
//
// La historia pide variantes, estados, error asociado, foco y envío único. Nada de eso se prueba
// mirando el CSS: se prueba (a) sobre el fuente de los primitivos, con auditores que también
// corren sobre copias mutadas para demostrar que saben fallar, y (b) sobre el servidor construido
// y un navegador real, donde ocurre el doble clic que genera el aporte duplicado.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';
import { medirContrastes } from '../scripts/ids-tokens.mjs';
import { startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const botón = read(join('src', 'components', 'ui', 'Button.astro'));
const enlace = read(join('src', 'components', 'ui', 'ActionLink.astro'));
const campo = read(join('src', 'components', 'ui', 'Field.astro'));
const formulario = read(join('src', 'components', 'ui', 'Form.astro'));
const cssComponentes = read(join('src', 'styles', 'components.css'));
const cssBase = read(join('src', 'styles', 'base.css'));
const comunidad = read(join('src', 'pages', 'comunidad', 'index.astro'));

// --------------------------------------------------------------------------------- auditores
// Se quitan los comentarios antes de auditar la lógica: sin esto, una frase en el encabezado del
// archivo ("si el navegador no valida, checkValidity()...") satisface la guarda y el contrato se
// cumple en el acta pero no en el código.
function sinComentarios(src) {
  return src
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

// Funciones puras sobre texto: se usan con el fuente real (deben devolver []) y con copias
// mutadas (deben devolver el problema que la mutación introduce).
function auditaBoton(src) {
  src = sinComentarios(src);
  const problemas = [];
  for (const v of ['primary', 'secondary', 'ghost', 'danger']) {
    if (!new RegExp(`\\b${v}\\b`).test(src)) problemas.push(`falta la variante ${v}`);
  }
  if (!/danger: 'ui-button-danger'/.test(src)) problemas.push('la variante error no tiene clase propia');
  if (!/type = 'button'/.test(src)) problemas.push('un botón sin type por defecto envía formularios por accidente');
  if (!/disabled \|\| busy/.test(src)) problemas.push('busy no deshabilita el botón: admite segundos envíos');
  if (!/aria-busy=\{busy/.test(src)) problemas.push('el estado ocupado no se anuncia');
  if (!/class="ui-button__spinner"/.test(src)) problemas.push('no hay indicador visual de progreso');
  if (!/<slot \/>/.test(src)) problemas.push('la etiqueta desaparece durante el envío');
  if (!/sr-only">\{busyLabel\}/.test(src)) problemas.push('el estado ocupado no tiene texto legible');
  return problemas;
}

function auditaEnlace(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/href=\{disabled \? undefined : href\}/.test(src)) problemas.push('un enlace deshabilitado sigue navegando');
  if (!/aria-disabled/.test(src)) problemas.push('el estado deshabilitado no se anuncia');
  if (!/tabindex=\{disabled \? -1/.test(src)) problemas.push('el enlace deshabilitado sigue en el orden de tabulación');
  if (!/<a\b/.test(src)) problemas.push('debe seguir siendo un enlace nativo, no un div');
  return problemas;
}

function auditaCampo(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/for=\{fieldId\}/.test(src)) problemas.push('la etiqueta no apunta al control');
  if (!/'aria-describedby': describedBy/.test(src)) problemas.push('ayuda y error no quedan asociados al control');
  if (!/'aria-invalid': error \? 'true'/.test(src)) problemas.push('el control no anuncia que está inválido');
  if (!/role="alert"/.test(src)) problemas.push('el mensaje de error no se anuncia al aparecer');
  if (!/aria-hidden="true">▲</.test(src)) problemas.push('el error se comunica solo con color (WCAG 1.4.1)');
  if (!/\(obligatorio\)/.test(src)) problemas.push('el requerimiento no es legible para lector de pantalla');
  for (const nativo of ['<input type={type}', '<textarea', '<select', 'type="checkbox"']) {
    if (!src.includes(nativo)) problemas.push(`falta el control nativo ${nativo}`);
  }
  if (/<div[^>]*role="button"/.test(src)) problemas.push('un div con role=button no sustituye un control nativo');
  return problemas;
}

function auditaFormulario(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/data-envio-unico/.test(src)) problemas.push('el formulario no declara envío único');
  if (!/\[type="submit"\]/.test(src)) problemas.push('no localiza el botón de envío');
  if (!/if \(!form\.checkValidity\(\)\) return;/.test(src)) problemas.push('bloquea aunque la validación nativa haya fallado');
  if (!/setTimeout\(/.test(src)) problemas.push('sin presupuesto de espera el botón puede quedar muerto para siempre');
  if (!/addEventListener\('form-envio-fin'[\s\S]{0,220}?,\s*true\)/.test(src)) {
    problemas.push('la liberación no se escucha en fase de captura: olvidar { bubbles: true } dejaría el botón muerto');
  }
  if (!/evento\.persisted/.test(src)) problemas.push('bfcache devuelve el botón bloqueado al volver por historial');
  if (/preventDefault\(\)/.test(src)) problemas.push('el primitivo no debe decidir si la página se envía');
  return problemas;
}

function auditaCss(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/\.ui-button-danger \{ background: var\(--color-danger\)/.test(src)) problemas.push('la variante error no usa el token de peligro');
  for (const clase of ['ui-button', 'ui-button-secondary', 'ui-button-ghost', 'ui-button-danger']) {
    if (!new RegExp(`\\.${clase}:disabled`).test(src)) problemas.push(`${clase} no tiene estilo deshabilitado`);
  }
  if (!/@media \(prefers-reduced-motion: reduce\) \{ \.ui-button__spinner/.test(src)) {
    problemas.push('el spinner no se atenúa con prefers-reduced-motion');
  }
  if (!/\.ui-control\[aria-invalid="true"\]/.test(src)) problemas.push('el control inválido no cambia de aspecto');
  if (!/\.ui-field__error \{/.test(src)) problemas.push('no hay estilo de mensaje de error de campo');
  if (!/\.ui-control:focus-visible/.test(src)) problemas.push('el control no tiene foco visible propio');
  return problemas;
}

function auditaPaginaComunidad(src) {
  src = sinComentarios(src);
  const problemas = [];
  for (const primitivo of ['Button', 'Field', 'Form']) {
    if (!new RegExp(`import ${primitivo} from .*ui/${primitivo}\\.astro`).test(src)) {
      problemas.push(`la página no usa el primitivo ${primitivo}`);
    }
  }
  if (!/<Form id="form-com-aporte"/.test(src)) problemas.push('el formulario de aporte no usa Form (envío único)');
  const bloque = src.slice(src.indexOf('<Form id="form-com-aporte"'), src.indexOf('</Form>'));
  for (const etiqueta of ['<input', '<select', '<textarea', 'class="ui-control"']) {
    if (bloque.includes(etiqueta)) problemas.push(`el bloque del aporte sigue escribiendo ${etiqueta} a mano`);
  }
  if (!/finally \{[\s\S]{0,140}form-envio-fin/.test(src)) {
    problemas.push('el envío no libera el botón en un finally (una excepción de red lo deja muerto)');
  }
  if (!/bubbles: true/.test(src)) problemas.push('el evento de liberación no burbujea: document nunca lo recibe');
  if (!/try \{/.test(src.slice(src.indexOf("addEventListener('submit'"), src.indexOf("addEventListener('submit'") + 400))) {
    problemas.push('el fetch del aporte no está protegido por try');
  }
  if (!/id="com-feedback"[^>]*role="status"/.test(src)) problemas.push('el aviso del envío no se anuncia a un lector de pantalla');
  return problemas;
}

// ------------------------------------------------------------------------------ parte estática
test('los cuatro primitivos de acción y formulario cumplen su contrato', () => {
  assert.deepEqual(auditaBoton(botón), [], 'Button.astro incumple el contrato de variantes y estados');
  assert.deepEqual(auditaEnlace(enlace), [], 'ActionLink.astro permite navegar un enlace deshabilitado');
  assert.deepEqual(auditaCampo(campo), [], 'Field.astro no asocia etiqueta, ayuda y error');
  assert.deepEqual(auditaFormulario(formulario), [], 'Form.astro no garantiza envío único');
});

test('los estados deshabilitado, ocupado y error existen en la hoja de componentes', () => {
  assert.deepEqual(auditaCss(cssComponentes), [], 'faltan estilos de estado para las acciones');
});

test('el foco visible no se borra en ninguna hoja del portal', () => {
  assert.match(cssBase, /:focus-visible \{ outline: 3px solid var\(--color-focus\)/, 'base.css debe dar anillo de foco global');
  const hojas = ['base.css', 'components.css', 'global.css', 'operacion.css', 'rich-content.css'];
  const prohibido = /outline:\s*(none|0)\b/;
  const culpables = [];
  for (const h of hojas) {
    const p = join(ROOT, 'src', 'styles', h);
    if (!existsSync(p)) continue;
    const texto = readFileSync(p, 'utf8');
    // 337 y 343 de rich-content son marcas de anclaje, no controles: solo se vigila outline:none.
    for (const [i, linea] of texto.split('\n').entries()) {
      if (prohibido.test(linea) && !/border-radius/.test(linea)) culpables.push(`${h}:${i + 1} ${linea.trim()}`);
    }
  }
  assert.deepEqual(culpables, [], 'un outline:none elimina el foco de teclado (WCAG 2.4.7)');
});

test('la página de comunidad consume los primitivos en lugar de reimplementarlos', () => {
  assert.deepEqual(auditaPaginaComunidad(comunidad), [], 'el formulario de aporte no quedó normalizado');
});

test('el color del botón de error y del mensaje de campo está medido, no declarado', () => {
  const filas = medirContrastes();
  assert.equal(filas.filter((f) => !f.ok).length, 0, 'hay pares de contraste por debajo del mínimo');
  const par = (fg, bg) => filas.find((f) => f.fg === fg && f.bg === bg);
  const etiqueta = par('--white', '--color-danger');
  assert.ok(etiqueta, '--white sobre --color-danger debe medirse (etiqueta del botón de error)');
  assert.ok(etiqueta.valor >= 4.5, `la etiqueta del botón de error marca ${etiqueta.valor}:1`);
  const mensaje = par('--color-danger', '--color-surface-raised');
  assert.ok(mensaje, '--color-danger sobre --color-surface-raised debe medirse (mensaje de error)');
  assert.ok(mensaje.valor >= 4.5, `el mensaje de error marca ${mensaje.valor}:1`);
});

// PMR-02: una guarda que no puede fallar no vale. Cada auditor se corre sobre una copia mutada.
test('los auditores detectan las regresiones que dicen detectar', () => {
  const casos = [
    [auditaBoton, botón.replace('aria-busy={busy', 'data-busy={busy'), 'el estado ocupado no se anuncia'],
    [auditaBoton, botón.replace('<slot />', '{busy ? busyLabel : null}'), 'la etiqueta desaparece durante el envío'],
    [auditaBoton, botón.replace('disabled || busy', 'disabled'), 'busy no deshabilita el botón: admite segundos envíos'],
    [auditaEnlace, enlace.replace('tabindex={disabled ? -1 : undefined}', ''), 'el enlace deshabilitado sigue en el orden de tabulación'],
    [auditaCampo, campo.replace("'aria-describedby': describedBy,", ''), 'ayuda y error no quedan asociados al control'],
    [auditaCampo, campo.replace('role="alert"', 'class="x"'), 'el mensaje de error no se anuncia al aparecer'],
    [auditaFormulario, formulario.replace('if (!form.checkValidity()) return;', ''), 'bloquea aunque la validación nativa haya fallado'],
    [auditaFormulario, formulario.replace(/setTimeout\(/, 'sinTimeout('), 'sin presupuesto de espera el botón puede quedar muerto para siempre'],
    [auditaFormulario, formulario.replace('}, true);', '});'), 'la liberación no se escucha en fase de captura: olvidar { bubbles: true } dejaría el botón muerto'],
    [auditaFormulario, formulario.replace('preventDefault', 'x'), ''], // no introduce problemas: control de ruido
    [auditaCss, cssComponentes.replace('.ui-field__error {', '.ui-field__errorX {'), 'no hay estilo de mensaje de error de campo'],
    [auditaCss, cssComponentes.replace(/\.ui-button:disabled/, '.ui-buttonX:disabled'), 'ui-button no tiene estilo deshabilitado'],
    [auditaPaginaComunidad, comunidad.replace(/finally \{[\s\S]*?form-envio-fin[\s\S]*?\n      \}/, 'finally { }'), 'el envío no libera el botón en un finally (una excepción de red lo deja muerto)'],
    [auditaPaginaComunidad, comunidad.replace('import Form from', 'import FormX from'), 'la página no usa el primitivo Form'],
  ];
  for (const [auditor, mutado, esperado] of casos) {
    if (!esperado) {
      assert.ok(!mutado.includes('preventDefault'), 'la mutación de ruido debe seguir siendo inofensiva');
      continue;
    }
    assert.ok(esperado.length, 'cada caso negativo debe nombrar su problema');
    const hallados = auditor(mutado);
    assert.ok(
      hallados.some((p) => p === esperado),
      `el auditor no detectó "${esperado}"; devolvió ${JSON.stringify(hallados)}`,
    );
  }
});

// ----------------------------------------------------------------------------- parte de runtime
describe('HU-03-01 en el servidor construido y un navegador', () => {
  /** @type {any} */ let srv = null;
  /** @type {any} */ let browser = null;
  const TOKEN = 'tok-hu0301';

  function resolveChromium() {
    const candidatos = [
      process.env.PLAYWRIGHT_CHROMIUM_PATH,
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium',
    ].filter(Boolean);
    return candidatos.find((p) => existsSync(p));
  }

  before(async () => {
    srv = await startIsolatedFormacionServer();
    srv.redisKv.set(
      `frm:session:${TOKEN}`,
      JSON.stringify({
        estudianteDocumentId: 'est-hu0301',
        email: 'ana@iwage.co',
        nombre: 'Ana Prueba',
        entitlements: [],
        source: 'e2e',
      }),
    );
    srv.store['recursos-conocimiento'].push({
      id: 901,
      documentId: 'rec-hu0301',
      slug: 'guia-compostaje',
      titulo: 'Guía de compostaje',
      estado_editorial: 'publicado',
      publishedAt: new Date().toISOString(),
    });
    browser = await chromium.launch({ executablePath: resolveChromium(), args: ['--no-sandbox'] });
  });

  after(async () => {
    if (browser) await browser.close().catch(() => {});
    if (srv) await srv.stop().catch(() => {});
  });

  /** Abre /comunidad con sesión y controla el POST a /api/comunidad. */
  async function abrir(modo = 'ok') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const origen = new URL(srv.baseUrl);
    await ctx.addCookies([{ name: 'formacion_session', value: TOKEN, domain: origen.hostname, path: '/' }]);
    const envios = [];
    await ctx.route('**/api/comunidad', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      envios.push(route.request().postData() || '');
      if (modo === 'lento') await new Promise((r) => setTimeout(r, 2500));
      else if (modo !== 'abortar') await new Promise((r) => setTimeout(r, 300));
      if (modo === 'error') {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Moderación no disponible"}' });
      }
      if (modo === 'abortar') return route.abort();
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"mensaje":"Enviado a moderación."}' });
    });
    const page = await ctx.newPage();
    // El formulario de aporte vive en la pestaña clínica: /comunidad a secas renderiza encuentros.
    await page.goto(`${srv.baseUrl}/comunidad?tab=clinica`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#form-com-aporte [type="submit"]');
    return { ctx, page, envios };
  }

  /** @param {any} b */
  const estadoBoton = (b) => ({
    disabled: b.disabled,
    busy: b.getAttribute('aria-busy'),
    spinner: Boolean(b.querySelector('.ui-button__spinner')),
    etiquetaVisible: b.textContent.includes('Enviar a moderación'),
  });

  async function rellenar(page) {
    await page.fill('#com-texto', 'Hallazgo en campo: el compost acelera con capas de hoja seca.');
    await page.check('input[name="consentimiento_publico"]');
  }

  test('el HTML servido lleva el formulario normalizado y su runtime', async () => {
    const { ctx, page } = await abrir('ok');
    const html = await page.content();
    const etiquetaForm = (html.match(/<form\b[^>]*>/g) || []).find((f) => f.includes('form-com-aporte'));
    assert.ok(etiquetaForm, 'no se sirve el formulario de aporte');
    assert.match(etiquetaForm, /data-envio-unico/, 'el formulario servido no declara envío único');
    assert.match(etiquetaForm, /method="post"/, 'se perdió el método del formulario');
    assert.match(html, /data-busy-label="Enviando aporte"/, 'se perdió la etiqueta de envío');
    assert.match(html, /id="com-texto"[^>]*aria-describedby="com-texto-hint"/, 'la ayuda no está asociada al control');
    assert.match(html, /aria-hidden="true"> \*<[^]*?<span class="sr-only"> \(obligatorio\)/, 'el marcador de obligatorio debe ser decorativo y anunciar en texto');
    // El runtime del primitivo viaja inline en el HTML: si no está, el envío único no existe.
    assert.match(html, /form\[data-envio-unico\]/, 'no se sirve el selector de envío único');
    // El bundler minifica con backticks: la aserción debe aceptar las tres formas de cita.
    assert.match(html, /addEventListener\(\s*["'`]submit["'`]\s*,/, 'no se sirve el bloqueo de doble envío');
    assert.match(html, /addEventListener\(\s*["'`]form-envio-fin["'`]\s*,[\s\S]{0,220}?,\s*(true|!0)\)/, 'no se sirve la liberación en fase de captura');
    const etiquetas = await page.$$eval('#form-com-aporte label', (ls) => ls.map((l) => l.textContent.trim().slice(0, 18)));
    assert.ok(etiquetas.length >= 4, 'los campos perdieron su etiqueta persistente');
    assert.ok(etiquetas.some((t) => t.startsWith('Contenido')), 'falta la etiqueta de Contenido');
    await ctx.close();
  });

  test('triple clic produce un solo aporte y el botón anuncia el estado', async () => {
    const { ctx, page, envios } = await abrir('ok');
    await rellenar(page);
    await page.evaluate(() => {
      const b = /** @type {HTMLButtonElement} */ (document.querySelector('#form-com-aporte [type="submit"]'));
      b.click();
      b.click();
      b.click();
    });
    const durante = await page.$eval('#form-com-aporte [type="submit"]', estadoBoton);
    assert.deepEqual(durante, { disabled: true, busy: 'true', spinner: true, etiquetaVisible: true });
    await page.waitForFunction(() => !document.querySelector('#form-com-aporte [type="submit"]').disabled, null, { timeout: 6000 });
    const despues = await page.$eval('#form-com-aporte [type="submit"]', estadoBoton);
    assert.deepEqual(despues, { disabled: false, busy: null, spinner: false, etiquetaVisible: true });
    assert.equal(envios.length, 1, `se enviaron ${envios.length} aportes por un clic`);
    assert.match(envios[0] || '', /guia-compostaje/, 'el payload perdió el recurso vinculado');
    const aviso = await page.$eval('#com-feedback', (e) => ({ texto: e.textContent, oculto: e.classList.contains('hidden'), rol: e.getAttribute('role') }));
    assert.equal(aviso.oculto, false, 'el resultado no se muestra');
    assert.match(aviso.texto, /Enviado a moderación/);
    assert.equal(aviso.rol, 'status', 'el resultado no se anuncia a un lector de pantalla');
    await ctx.close();
  });

  test('la liberación es por formulario y no depende de que la página recuerde burbujear', async () => {
    const { ctx, page, envios } = await abrir('lento');
    await rellenar(page);
    await page.click('#form-com-aporte [type="submit"]');
    const bloqueado = () => page.$eval('#form-com-aporte [type="submit"]', (b) => b.disabled);
    assert.equal(await bloqueado(), true);
    const form = await page.$('#form-com-aporte');
    // Un aviso nacido fuera del formulario no debe reactivarlo: el bloqueo es por formulario.
    await page.evaluate(() => {
      document.getElementById('com-feedback').dispatchEvent(new Event('form-envio-fin', { bubbles: true }));
    });
    assert.equal(await bloqueado(), true, 'un aviso ajeno al formulario reactivó el botón');
    // Sin { bubbles: true } también libera: la fase de captura cubre el olvido de la página.
    await page.evaluate((f) => {
      f.dispatchEvent(new Event('form-envio-fin'));
    }, form);
    assert.equal(await bloqueado(), false, 'el evento sin burbujas dejó el botón doce segundos muerto');
    await page.waitForFunction(() => !document.querySelector('#form-com-aporte [type="submit"]').disabled, null, { timeout: 6000 });
    assert.equal(envios.length, 1);
    await ctx.close();
  });

  test('un error 500 y una red caída devuelven el control al usuario', async () => {
    for (const modo of ['error', 'abortar']) {
      const { ctx, page, envios } = await abrir(/** @type {any} */ (modo));
      await rellenar(page);
      await page.click('#form-com-aporte [type="submit"]');
      await page.waitForFunction(() => !document.querySelector('#form-com-aporte [type="submit"]').disabled, null, { timeout: 6000 });
      const aviso = await page.$eval('#com-feedback', (e) => e.textContent || '');
      if (modo === 'error') assert.match(aviso, /Moderación no disponible/);
      else assert.match(aviso, /No se pudo contactar con el servidor/);
      assert.equal(envios.length, 1, `${modo}: el reintento no debe estar bloqueado pero el envío no debe duplicarse`);
      assert.equal(await page.$eval('#form-com-aporte [type="submit"]', (b) => b.disabled), false, `${modo}: el botón quedó muerto`);
      await ctx.close();
    }
  });

  // Sin esto el verde de la prueba anterior podría deberse a la ruta interceptada y no al primitivo:
  // se quita el atributo en vivo y el mismo triple clic vuelve a triplicar el aporte, que es el
  // defecto que la historia vino a cerrar.
  test('control negativo: quitado data-envio-unico, el mismo clic crea tres aportes', async () => {
    const { ctx, page, envios } = await abrir('ok');
    await rellenar(page);
    await page.evaluate(() => {
      document.getElementById('form-com-aporte').removeAttribute('data-envio-unico');
      const b = /** @type {HTMLButtonElement} */ (document.querySelector('#form-com-aporte [type="submit"]'));
      b.click();
      b.click();
      b.click();
    });
    await page.waitForFunction(() => document.querySelectorAll('#com-feedback:not(.hidden)').length === 1, null, { timeout: 6000 });
    assert.equal(envios.length, 3, 'la guarda no estaba en el runtime: el test verde sería mentira');
    assert.equal(await page.$eval('#form-com-aporte [type="submit"]', (b) => b.disabled), false);
    await ctx.close();
  });

  test('un formulario inválido no se bloquea: el mensaje nativo sigue usable', async () => {
    const { ctx, page, envios } = await abrir('ok');
    await page.click('#form-com-aporte [type="submit"]');
    await page.waitForTimeout(250);
    assert.equal(envios.length, 0, 'se envió un formulario inválido');
    assert.equal(await page.$eval('#form-com-aporte [type="submit"]', (b) => b.disabled), false, 'el botón se bloqueó sin enviar');
    assert.equal(await page.$eval('#form-com-aporte', (f) => f.checkValidity()), false);
    await ctx.close();
  });

  test('teclado, foco visible y tamaño del blanco de toque', async () => {
    const { ctx, page, envios } = await abrir('lento');
    await page.focus('#com-alias');
    let alcanzado = false;
    let medida = null;
    for (let i = 0; i < 12 && !alcanzado; i += 1) {
      await page.keyboard.press('Tab');
      medida = await page.evaluate(() => {
        const a = /** @type {HTMLElement} */ (document.activeElement);
        if (!a || a.getAttribute('type') !== 'submit') return null;
        const caja = a.getBoundingClientRect();
        const cs = getComputedStyle(a);
        return { alto: caja.height, ancho: caja.width, trazo: cs.outlineStyle, grueso: cs.outlineWidth };
      });
      alcanzado = Boolean(medida);
    }
    assert.ok(alcanzado, 'el botón de envío no es alcanzable con Tab desde el alias');
    assert.equal(medida.trazo, 'solid', 'el foco de teclado no dibuja anillo (WCAG 2.4.7)');
    assert.ok(medida.alto >= 44, `el blanco de toque mide ${medida.alto}px`);
    await rellenar(page);
    // Rellenar con page.fill mueve el foco al textarea: se vuelve al botón con teclado.
    await page.focus('#form-com-aporte [type="submit"]');
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#form-com-aporte [type="submit"]', (b) => b.disabled), true, 'Enter no activó el envío');
    await page.waitForFunction(() => !document.querySelector('#form-com-aporte [type="submit"]').disabled, null, { timeout: 6000 });
    assert.equal(envios.length, 1, 'Enter duplicó el aporte');
    await ctx.close();
  });

  test('cada control es nativo y su etiqueta lo envuelve o lo referencia', async () => {
    const { ctx, page } = await abrir('ok');
    const select = await page.$eval('#com-recurso', (el) => ({ es: el.tagName.toLowerCase(), etiquetas: el.labels?.length ?? 0 }));
    assert.deepEqual(select, { es: 'select', etiquetas: 1 });
    const caja = await page.$eval('input[name="convocatoriaColaboradores"]', (el) => ({
      es: el.tagName.toLowerCase(),
      tipo: el.getAttribute('type'),
      etiquetas: el.labels?.length ?? 0,
    }));
    assert.deepEqual(caja, { es: 'input', tipo: 'checkbox', etiquetas: 1 }, 'la casilla quedó sin etiqueta asociada');
    const alias = await page.$eval('#com-alias', (el) => ({ etiquetas: el.labels?.length ?? 0, desc: el.getAttribute('aria-describedby') }));
    assert.equal(alias.etiquetas, 1);
    assert.equal(alias.desc, 'com-alias-hint');
    await ctx.close();
  });

  test('un control inválido se ve y se anuncia inválido', async () => {
    const { ctx, page } = await abrir('ok');
    await page.evaluate(() => {
      const t = /** @type {HTMLTextAreaElement} */ (document.getElementById('com-texto'));
      t.setAttribute('aria-invalid', 'true');
    });
    const borde = await page.$eval('#com-texto', (el) => getComputedStyle(el).borderTopColor);
    // El valor del token cambia con la paleta vigente; lo que se fija es que el borde inválido se
    // pinta con --color-danger resuelto, no con un literal que pueda desincronizarse de la hoja.
    const peligro = await page.evaluate(() => {
      const muestra = document.createElement('span');
      muestra.style.color = getComputedStyle(document.documentElement).getPropertyValue('--color-danger');
      document.body.appendChild(muestra);
      const rgb = getComputedStyle(muestra).color;
      muestra.remove();
      return rgb;
    });
    assert.equal(borde, peligro, `--color-danger esperado en el borde inválido, se obtuvo ${borde}`);
    await ctx.close();
  });
});
