import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

// KH-14.2 · HU-14-02 — Medición de laboratorio de Core Web Vitals (LCP/INP/CLS) y comportamiento
// bajo red lenta. Se mide con PerformanceObserver NATIVOS inyectados en el test: no se añade
// ninguna librería ni runtime de analítica a la app (mandato: sin subsistema nuevo, sin PWA, sin
// framework de cliente). La medición en campo (RUM real) queda explazada a otra iniciativa por
// el ADR; aquí se fija el presupuesto verificable y se protege la regresión.
//
// Requiere el SSR compilado (dist/server/entry.mjs); sin él, se omite igual que el resto de la
// batería de navegador.

function resolveChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

// Presupuestos de laboratorio (umbrales "Bueno" de Core Web Vitals, con margen para localhost):
// LCP y CLS se capturan al cargar, ANTES de cualquier interacción o estrangulamiento, para que
// midan el render real y no artefactos de la propia prueba.
const LCP_BUDGET_MS = 3000;
const CLS_BUDGET = 0.1;
// INP medido sobre interacciones reales sin estrangulación artificial (inestable entre ejecuciones).
// El techo es la frontera "Poor" de Core Web Vitals (500 ms): un handler bloqueante que empuje la
// latencia de entrada por encima de ese umbral es una regresión real, no ruido del laboratorio.
// Observado en esta máquina: 128–312 ms (holgura ≥1.6x).
const INP_BUDGET_MS = 500;

// Observadores nativos. window.__lab acumula: lcp (ms), cls (score), inp (ms, max entre entradas
// 'event' con fallback a first-input) y qué métricas soporta el navegador.
const LAB_INIT = `(() => {
  const L = { lcp: null, cls: 0, inp: null, shifts: 0, supported: { lcp: false, cls: false, inp: false } };
  window.__lab = L;
  try {
    new PerformanceObserver((list) => {
      const es = list.getEntries();
      const last = es[es.length - 1];
      if (last) L.lcp = Math.round(last.startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    L.supported.lcp = true;
  } catch (e) {}
  try {
    let session = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        session += e.value;
        if (session > L.cls) L.cls = session;
        L.shifts += 1;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    // Soporte instalado ≠ entradas producidas: una página sin desplazamiento (CLS 0) no dispara el
    // callback, pero SÍ soporta la métrica. Se marca al instalar, no al recibir entradas.
    L.supported.cls = true;
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const d = Number.isFinite(e.duration) ? e.duration : (e.processingEnd - e.processingStart);
        if (Number.isFinite(d) && (L.inp === null || d > L.inp)) L.inp = Math.round(d);
      }
    }).observe({ type: 'event', durationThreshold: 16 });
    L.supported.inp = true;
  } catch (e) {}
  // Respaldo: si Event Timing no emite, first-input da un retardo de entrada comparable.
  try {
    new PerformanceObserver((list) => {
      const e = list.getEntries()[0];
      if (e && L.inp === null) L.inp = Math.round(e.processingStart - e.startTime);
    }).observe({ type: 'first-input', buffered: true });
  } catch (e) {}
})();`;

describe(
  'HU-14-02 (navegador): CWV de laboratorio y red lenta sobre el SSR aislado',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    let baseUrl;
    let stopServer;
    let browser;
    let context;

    before(async () => {
      const started = await startIsolatedFormacionServer();
      baseUrl = started.baseUrl;
      stopServer = started.stop;

      const executablePath = resolveChromiumPath();
      browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
      context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    });

    after(async () => {
      if (context) await context.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
      if (stopServer) await stopServer();
    });

    test('medición LCP/CLS/INP del Home con JS activo dentro del presupuesto de laboratorio', async () => {
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      await page.addInitScript(LAB_INIT);

      // Calentamiento: el primer render en frío del SSR puede incluir warm-up de caché del catálogo,
      // que no es rendimiento frontend. Se descarta; los observadores se reinstalan en la siguiente
      // navegación y miden un render en estado estable (condición justa para CWV de laboratorio).
      await page.goto(`${baseUrl}/`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForSelector('#main-content', { state: 'visible', timeout: 15000 });
      // Deja estabilizar paint diferido (imágenes/fuentes) antes de leer LCP y CLS del render.
      await page.waitForTimeout(250);

      const trasCarga = await page.evaluate(() => ({
        lcp: window.__lab.lcp,
        cls: window.__lab.cls,
        supported: window.__lab.supported,
      }));

      // INP: latencia real de respuesta a la entrada, medida SIN estrangulación artificial para que
      // el presupuesto sea estable entre ejecuciones. Se hacen varias interacciones reales (abrir/
      // cerrar el menú móvil): el observador 'event' las registra cuando superan el umbral de 16 ms;
      // si el handler es rápido, el respaldo 'first-input' captura el retardo de entrada. Se mide
      // DESPUÉS de leer LCP/CLS, así la interacción no contamina esas dos métricas.
      await page.setViewportSize({ width: 360, height: 800 });
      const burger = page.locator('#shell-menu-open');
      await burger.waitFor({ state: 'visible', timeout: 5000 });
      for (let ciclo = 0; ciclo < 2; ciclo += 1) {
        await burger.click();
        // El menú móvil es el <dialog> nativo de la primitiva Dialog (showModal): el estado
        // abierto/cerrado se lee en la propiedad `open`, no en clases. waitForSelector sobre un
        // diálogo cerrado nunca lo ve, y la clase `hidden` ya no forma parte del contrato.
        await page.waitForFunction(
          () => document.getElementById('shell-mobile-menu')?.open === true,
          null,
          { timeout: 5000 },
        );
        await page.keyboard.press('Escape');
        await page.waitForFunction(
          () => document.getElementById('shell-mobile-menu')?.open === false,
          null,
          { timeout: 5000 },
        );
      }
      await page.waitForTimeout(150);
      const lab = await page.evaluate(() => ({ inp: window.__lab.inp, supported: window.__lab.supported }));
      // Evidencia de la medición (valores observados), útil en el informe del incremento.
      console.log(
        `[HU-14-02 lab] LCP=${trasCarga.lcp}ms · CLS=${Number(trasCarga.cls).toFixed(4)} · INP=${lab.inp}ms · soportes=${JSON.stringify(trasCarga.supported)}`,
      );

      assert.deepEqual(pageErrors, [], `Errores JS en Home: ${pageErrors.join(' | ')}`);

      // LCP capturado y dentro del presupuesto.
      assert.ok(
        typeof trasCarga.lcp === 'number' && trasCarga.lcp > 0,
        `LCP no capturado (supported=${JSON.stringify(trasCarga.supported)}): no hay medición`,
      );
      assert.ok(
        trasCarga.lcp <= LCP_BUDGET_MS,
        `LCP ${trasCarga.lcp}ms fuera del presupuesto de laboratorio (≤ ${LCP_BUDGET_MS}ms)`,
      );

      // CLS capturado y dentro del presupuesto (fuentes locales + SSR sin intercambio → cercano a 0).
      assert.equal(trasCarga.supported.cls, true, 'el navegador no reporta layout-shift (CLS no medible)');
      assert.ok(
        typeof trasCarga.cls === 'number' && trasCarga.cls <= CLS_BUDGET,
        `CLS ${trasCarga.cls} fuera del presupuesto (≤ ${CLS_BUDGET})`,
      );

      // INP: debe haberse capturado tras una interacción medible.
      assert.ok(
        typeof lab.inp === 'number' && lab.inp >= 0,
        'INP no capturado tras forzar una interacción con trabajo de JS',
      );
      assert.ok(lab.inp <= INP_BUDGET_MS, `INP ${lab.inp}ms fuera del presupuesto (≤ ${INP_BUDGET_MS}ms)`);

      await page.close().catch(() => {});
    });

    test('red lenta (Slow 3G, JS activo): /ayuda conserva contenido y su estado honesto, sin fallos', async () => {
      const page = await context.newPage();
      const pageErrors = [];
      const serverErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      // Emulación de red lenta (Slow 3G): latencia + ancho de banda aplicados a todo el stack de red
      // del navegador, incluidos los assets del SSR.
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 400,
        downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8),
        uploadThroughput: Math.round((750 * 1024) / 8),
      });

      await page.goto(`${baseUrl}/ayuda`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForSelector('#main-content', { state: 'visible', timeout: 25000 });

      // Contenido y estado honesto presentes incluso bajo red lenta: ni pantalla en blanco ni
      // promesa de contenido inexistente. Con KH13_EDITORIAL_PUBLIC_ENABLED apagado (harness),
      // la página debe mostrar el fallback real, no artículos inventados.
      //
      // El ancla del encabezado estaba desincronizada de la copia publicada: /ayuda tituló
      // "Ayuda canónica y orientación" en d1f0751 y 95dbdd8 la cambió a "Centro de Ayuda", el mismo patrón
      // de nombre de superficie que llevan las otras ocho mini-heroes del portal. Lo que este caso
      // garantiza es que el encabezado se pinta con red lenta, no esa frase, así que se ancla al título
      // real y se le suma la primitiva tipográfica -- una comprobación más, no una relajación.
      const encabezado = page.locator('h1').first();
      assert.match((await encabezado.textContent()) || '', /Centro de Ayuda/, 'el encabezado debe pintarse aún con red lenta');
      assert.match((await encabezado.getAttribute('class')) || '', /\bui-title\b/, 'y llegar tipografiado con la primitiva del sitio');
      const cuerpo = (await page.textContent('body')) || '';
      assert.match(cuerpo, /Orientación, no sustitución del criterio experto/, 'debe conservarse la nota de confianza');
      assert.match(
        cuerpo,
        /no está disponible en este entorno/,
        'con el flag editorial apagado debe verse el fallback honesto, no una carga infinita ni contenido falso',
      );

      // El enlace estable «Ayuda» del pie sigue presente (navegación no se rompe con red lenta).
      assert.ok(
        await page.locator('footer a[href="/ayuda"]').first().isVisible().catch(() => false),
        'el enlace de Ayuda en el pie debe seguir accesible',
      );

      assert.deepEqual(pageErrors, [], `Errores JS bajo red lenta: ${pageErrors.join(' | ')}`);
      assert.deepEqual(serverErrors, [], `Respuestas >=500 bajo red lenta: ${serverErrors.join(' | ')}`);

      await page.close().catch(() => {});
    });
  },
);
