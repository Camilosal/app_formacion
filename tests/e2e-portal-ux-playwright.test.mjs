import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { chromium } from 'playwright';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

function resolveChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

describe(
  'E2E navegador (Playwright): PDF muestras existentes, barra lateral, tabs, lightbox y portafolio',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    let baseUrl;
    let store;
    let adminUser;
    let adminPass;
    let stopServer;
    let browser;
    let context;

    before(async () => {
      const started = await startIsolatedFormacionServer();
      baseUrl = started.baseUrl;
      store = started.store;
      adminUser = started.adminUser;
      adminPass = started.adminPass;
      stopServer = started.stop;

      const executablePath = resolveChromiumPath();
      browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
      context = await browser.newContext({
        viewport: { width: 1366, height: 900 },
        permissions: ['clipboard-read', 'clipboard-write'],
      });
    });

    after(async () => {
      if (context) await context.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
      if (stopServer) await stopServer();
    });

    test('Playwright UX: Studio PDF muestras existentes + ficha /p/[slug] (Favoritos > Compartir, tabs, modal, lightbox) + /portafolio', async () => {
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      for (const n of [1, 2]) {
        const p = pdfDoc.addPage([400, 300]);
        p.drawText(`Muestra guia pagina ${n}`, { x: 40, y: 200, size: 18, font });
      }
      const pdfBuffer = Buffer.from(await pdfDoc.save());

      const page = await context.newPage();
      const pageErrors = [];
      const serverErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      try {
        // 1. Login operador y creación rápida de guía descargable
        await page.goto(`${baseUrl}/operacion/login`, { waitUntil: 'networkidle' });
        await page.fill('#user', adminUser);
        await page.fill('#pass', adminPass);
        await Promise.all([
          page.waitForURL(/\/operacion\/?$/),
          page.click('#op-login-form button[type="submit"]'),
        ]);

        const title = 'Guía UX Completa';
        const slug = 'guia-ux-completa';
        // Studio único: la plantilla se elige por URL; ya no hay tarjetas de plantilla.
        await page.goto(`${baseUrl}/operacion/nuevo?tipo=descargable`, { waitUntil: 'networkidle' });
        assert.equal(
          await page.locator('#inp-template-id').inputValue(),
          'descargable',
          'el asistente debe iniciar con la plantilla descargable',
        );
        await page.fill('#inp-titulo', title);
        await page.fill('#inp-resumen', 'Guía práctica con vistas previas PDF, casos reales y dudas resueltas.');

        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${slug}`)),
          page.click('#wizard-submit'),
        ]);

        // Pestaña "contenido" (antes Paso 2): subir PDF sin generar vistas previas y luego
        // usar "Generar muestras desde PDF existente".
        await page.click('[data-tab-target="contenido"]');
        await page.waitForSelector('#form-asset-upload', { state: 'visible' });

        await page.fill('#form-asset-upload input[name="titulo"]', 'Manual de Acabados PDF');
        await page.uncheck('#form-asset-upload input[name="generar_vistas_previas"]');
        await page.setInputFiles('#form-asset-upload input[type="file"][name="archivo"]', {
          name: 'manual-acabados.pdf',
          mimeType: 'application/pdf',
          buffer: pdfBuffer,
        });

        await Promise.all([
          page.waitForResponse((r) => r.url().includes('/api/operacion/recursos/activos/upload') && r.status() === 200),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('#form-asset-upload button[type="submit"]'),
        ]);
        await page.waitForSelector('[data-generate-pdf-preview]', { timeout: 10000 });

        const [genJson] = await Promise.all([
          page
            .waitForResponse((r) => r.url().includes('/api/operacion/recursos/galeria') && r.status() === 200)
            .then((r) => r.json()),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('[data-generate-pdf-preview]'),
        ]);
        assert.equal(genJson.ok, true);
        assert.equal(genJson.generatedCount, 2);

        // Sembrar caso real público + hilo de Clínica en Strapi mock para probar pestañas en /p/[slug] y /portafolio
        const recStored = store['recursos-conocimiento'].find((r) => r.slug === slug);
        assert.ok(recStored);
        recStored.estado_editorial = 'publicado';
        recStored.publishedAt = new Date().toISOString();
        const ofertaStored = store['ofertas-comerciales'].find((o) => o._recursoDocId === recStored.documentId);
        if (ofertaStored) {
          ofertaStored.disponibilidad_comercial = 'disponible';
          ofertaStored.publishedAt = new Date().toISOString();
        }

        store['entregas-practicas'].push({
          id: 901,
          documentId: 'ent-ux-dest',
          estado_revision: 'aprobada',
          privacidad: 'publicable_autorizada',
          autor_alias_publico: 'Camila S.',
          evidencia_texto: 'Aplicación exitosa de sellador en taller familiar de Ibagué.',
          reflexion_metacognitiva: 'Medir humedad previa evitó burbujas en el acabado.',
          error_observado_emt: 'Primera mano sin lijado fino.',
          consentimiento_publicacion_at: '2026-12-05T10:00:00.000Z',
          revisado_at: '2026-12-05T10:00:00.000Z',
          rubrica_evaluacion_json: {
            promedio: 3.8,
            casoDestacado: true,
            scores: { A_diagnostico: 4, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
          },
          leccion: { titulo: 'Preparación de superficie' },
          proyecto: { recurso: { slug }, recurso_slug: slug, titulo: 'Acabados Taller' },
          matricula: {
            recurso: { slug },
            estudiante: { nombre: 'Camila S.' },
            programa: {
              documentId: 'prog-aux',
              slug,
              titulo: 'Guía UX Completa',
              marca: { nombre: 'Iwagé Granja', slug: 'iwage_granja' },
            },
          },
        });

        store['contribuciones-comunidad'].push(
          {
            id: 902,
            documentId: 'com-q-1',
            codigo: 'COM-UX-1',
            tipo: 'pregunta',
            rol_participante: 'aprendiz',
            autor_alias_publico: 'Jorge P.',
            contenido_md: '¿Cuántas horas esperar entre primera y segunda capa?',
            estado_moderacion: 'resuelta',
            consentimiento_publicacion_at: '2026-12-04T10:00:00.000Z',
            recurso: { documentId: recStored.documentId, slug, titulo: recStored.titulo },
            createdAt: '2026-12-04T10:00:00.000Z',
          },
          {
            id: 903,
            documentId: 'com-r-1',
            codigo: 'COM-UX-2',
            tipo: 'aporte',
            rol_participante: 'mediador',
            autor_alias_publico: 'Mentor Iwagé',
            contenido_md: 'Espera entre 4 y 6 horas a temperatura ambiente seca.',
            estado_moderacion: 'publicada',
            consentimiento_publicacion_at: '2026-12-04T12:00:00.000Z',
            parent_contribucion: { codigo: 'COM-UX-1' },
            recurso: { documentId: recStored.documentId, slug, titulo: recStored.titulo },
            createdAt: '2026-12-04T12:00:00.000Z',
          },
        );

        // 3. Visitar /p/[slug] y validar UX completa
        await page.goto(`${baseUrl}/p/${slug}`, { waitUntil: 'networkidle' });

        // Orden en barra lateral: Favoritos arriba de Compartir recurso
        const favBox = await page.locator('article[aria-label="Favoritos"]').boundingBox();
        const shareBox = await page.locator('article[aria-label="Compartir recurso"]').boundingBox();
        assert.ok(favBox && shareBox, 'Ambas tarjetas deben tener layout visible');
        assert.ok(favBox.y < shareBox.y, `Favoritos (${favBox.y}) debe estar arriba de Compartir (${shareBox.y})`);

        // Modal único de Compartir
        await page.click('#open-share-modal');
        await page.waitForSelector('#share-modal[open]', { state: 'visible' });
        await page.click('#share-modal [data-share-copy]');
        // D-08 (R-I05-04): el handler del gatillo es async y escribe el aviso despues de aguardar al
        // portapapeles, asi que leer `textContent` justo despues de `click` competia con la escritura y
        // fallaba bajo la carga de la suite completa. Se espera la condicion real, no un tiempo fijo.
        await page.waitForFunction(
          () => (/Enlace copiado|Copia manual:/).test((document.getElementById('share-copy-estado')?.textContent || '').trim()),
          null,
          { timeout: 5000 },
        );
        const copyMsg = await page.locator('#share-copy-estado').textContent();
        assert.match(copyMsg || '', /Enlace copiado/, 'el portapapeles concedido debe reportar copia exitosa');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#share-modal', { state: 'hidden' });
        const focusedId = await page.evaluate(() => document.activeElement?.id || '');
        assert.equal(focusedId, 'open-share-modal', 'El foco vuelve a #open-share-modal al cerrar con Escape');

        // Galería visual y lightbox (las 2 páginas generadas desde PDF)
        await page.click('[data-showcase-open-lightbox]');
        await page.waitForSelector('#showcase-lightbox[open]', { state: 'visible' });
        assert.equal(await page.locator('#showcase-lightbox-counter').textContent(), '1 / 2');
        await page.click('#showcase-lightbox-next');
        assert.equal(await page.locator('#showcase-lightbox-counter').textContent(), '2 / 2');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#showcase-lightbox', { state: 'hidden' });

        // Tabs en columna principal (Proyectos y casos + Clínica y dudas)
        const casosTab = page.locator('[data-ficha-tab="casos"]');
        const clinicaTab = page.locator('[data-ficha-tab="clinica"]');
        assert.match((await casosTab.textContent()) || '', /1/);
        assert.match((await clinicaTab.textContent()) || '', /2/);

        await casosTab.click();
        assert.equal(await casosTab.getAttribute('aria-selected'), 'true');
        await page.locator('[data-ficha-panel="casos"]').waitFor({ state: 'visible' });
        assert.match(page.url(), /\?vista=casos/);
        assert.match((await page.locator('[data-ficha-panel="casos"]').textContent()) || '', /Camila S\./);

        await clinicaTab.click();
        assert.equal(await clinicaTab.getAttribute('aria-selected'), 'true');
        await page.locator('[data-ficha-panel="clinica"]').waitFor({ state: 'visible' });
        assert.match(page.url(), /\?vista=clinica/);
        const clinicaText = (await page.locator('[data-ficha-panel="clinica"]').textContent()) || '';
        assert.match(clinicaText, /4 y 6 horas/);
        assert.match(clinicaText, /Equipo \/ Mentor/);

        // 4. Redirección /comunidad?tab=vitrina -> /portafolio y filtros + detalle
        await page.goto(`${baseUrl}/comunidad?tab=vitrina`, { waitUntil: 'networkidle' });
        assert.match(page.url(), /\/portafolio/);

        await page.fill('#portafolio-q', 'sellador');
        await Promise.all([
          page.waitForURL(/q=sellador/),
          page.click('#portfolio-filter-form button[type="submit"]'),
        ]);
        await page.locator('a[href="/portafolio/ent-ux-dest"]').first().click();
        await page.waitForURL(/\/portafolio\/ent-ux-dest/);
        const detailText = await page.textContent('main');
        assert.match(detailText || '', /Aprendizaje desde el error/);
        assert.match(detailText || '', /Reflexión de transferencia/);

        assert.deepEqual(pageErrors, [], `Errores JS en página: ${pageErrors.join(' | ')}`);
        assert.deepEqual(serverErrors, [], `Errores HTTP >= 500: ${serverErrors.join(' | ')}`);
      } finally {
        await page.close().catch(() => {});
      }
    });
  },
);
