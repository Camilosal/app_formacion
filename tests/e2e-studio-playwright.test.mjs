import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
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
  'E2E navegador (Playwright): asistente /operacion/nuevo, Studio y ficha pública',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    let baseUrl;
    let store;
    let tmpPrivateDir;
    let adminUser;
    let adminPass;
    let stopServer;
    let browser;
    let context;

    before(async () => {
      const started = await startIsolatedFormacionServer();
      baseUrl = started.baseUrl;
      store = started.store;
      tmpPrivateDir = started.tmpPrivateDir;
      adminUser = started.adminUser;
      adminPass = started.adminPass;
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

    test('Playwright: login y creación de Curso desde el asistente /operacion/nuevo', async () => {
      const page = await context.newPage();
      const pageErrors = [];
      const serverErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      try {
        await page.goto(`${baseUrl}/operacion/login`, { waitUntil: 'networkidle' });
        await page.fill('#user', adminUser);
        await page.fill('#pass', adminPass);
        await Promise.all([
          page.waitForURL(/\/operacion\/?$/),
          page.click('#op-login-form button[type="submit"]'),
        ]);

        await page.goto(`${baseUrl}/operacion/nuevo`, { waitUntil: 'networkidle' });
        const cursoCardPressed = await page
          .locator('.tpl-card[data-template-id="curso"]')
          .getAttribute('aria-pressed');
        assert.equal(cursoCardPressed, 'true', 'la plantilla curso debe iniciar seleccionada');

        const title = 'Curso interactivo de bioseguridad en granja';
        const expectedSlug = 'curso-interactivo-de-bioseguridad-en-granja';
        await page.fill('#inp-titulo', title);
        await page.fill(
          '#inp-resumen',
          'Aprende protocolos diarios de desinfección y control de ingresos.',
        );

        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/cursos/${expectedSlug}\\?tab=curriculo`), {
            timeout: 15000,
          }),
          page.click('#wizard-submit'),
        ]);

        await page.waitForLoadState('networkidle');
        const bodyText = await page.locator('body').innerText();
        assert.ok(bodyText.includes(title), 'el editor de curso debe mostrar el título creado');

        const createdProg = store.programas.find((p) => p.slug === expectedSlug);
        assert.ok(createdProg, 'el programa debe quedar creado en Strapi mock');
        assert.equal(createdProg.modalidad, 'curso_asincrono');
        assert.equal(createdProg._draftOnly, true, 'el programa nuevo debe iniciar en borrador');

        assert.deepEqual(pageErrors, [], `no debe haber errores JS: ${pageErrors.join('; ')}`);
        assert.deepEqual(serverErrors, [], `no debe haber respuestas >=500: ${serverErrors.join('; ')}`);
      } finally {
        await page.close();
      }
    });

    test('Playwright: flujo completo de Descargable vía /operacion/nuevo + Studio pasos 2, 3 y 4 + ficha pública /p/[slug]', async () => {
      const page = await context.newPage();
      const pageErrors = [];
      const serverErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      try {
        await page.goto(`${baseUrl}/operacion/nuevo`, { waitUntil: 'networkidle' });

        // Paso 1 del asistente: seleccionar plantilla "descargable"
        await page.click('.tpl-card[data-template-id="descargable"]');
        const descPressed = await page
          .locator('.tpl-card[data-template-id="descargable"]')
          .getAttribute('aria-pressed');
        assert.equal(descPressed, 'true', 'debe activarse la plantilla descargable al hacer clic');

        const title = 'Protocolo visual de desinfección con Playwright';
        const slug = 'protocolo-visual-de-desinfeccion-con-playwright';
        await page.fill('#inp-titulo', title);
        await page.fill(
          '#inp-resumen',
          'Checklist descargable y guía paso a paso para operarios de campo.',
        );

        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${slug}\\?paso=2`), { timeout: 15000 }),
          page.click('#wizard-submit'),
        ]);
        await page.waitForLoadState('networkidle');

        // Studio Paso 2: completar secciones guiadas (introduccion + guia_uso) con clics reales
        await page.waitForSelector('#sec-intro-cont', { state: 'visible' });
        await page.fill(
          '#sec-intro-cont',
          'Este protocolo protege cada ingreso de vehículos y visitantes a la unidad productiva.',
        );
        await page.click('#res-sec-next');
        await page.waitForSelector('#sec-guia-cont', { state: 'visible' });
        await page.fill(
          '#sec-guia-cont',
          'Imprime el listado, ubica el pediluvio en la entrada y verifica concentración antes del turno.',
        );

        await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/api/operacion/recursos/estructura') && r.status() === 200,
          ),
          page.click('#res-sec-save-btn'),
        ]);
        await page.waitForSelector('#res-sec-feedback:not(.hidden)', { state: 'visible' });

        // Studio Paso 2: subir archivo PDF real desde el formulario UI
        await page.fill('#form-asset-upload input[name="titulo"]', 'Cartilla PDF de desinfección');
        await page.setInputFiles('#form-asset-upload input[name="archivo"]', {
          name: 'cartilla-desinfeccion.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from(
            '%PDF-1.4\n% Playwright Studio Upload\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
            'utf8',
          ),
        });

        await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/api/operacion/recursos/activos/upload') && r.status() === 200,
          ),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('#form-asset-upload button[type="submit"]'),
        ]);

        const recRecord = store['recursos-conocimiento'].find((r) => r.slug === slug);
        assert.ok(recRecord, 'debe existir el recurso descargable en Strapi mock');
        const uploadedAsset = store['activos-conocimiento'].find(
          (a) => a.titulo === 'Cartilla PDF de desinfección',
        );
        assert.ok(uploadedAsset?.ruta_privada, 'el activo subido desde UI debe registrar ruta_privada');
        assert.ok(
          fs.existsSync(join(tmpPrivateDir, uploadedAsset.ruta_privada)),
          'el archivo subido desde navegador debe existir físicamente en PRIVATE_FILES_DIR',
        );

        // Studio Paso 3: verificar bloqueo visual de "disponible", marcar gratuito y guardar oferta pausada
        await page.click('[data-step-btn="3"]');
        await page.waitForSelector('#form-oferta-recurso', { state: 'visible' });

        const disponibleDisabled = await page
          .locator('select[name="disponibilidad_comercial"] option[value="disponible"]')
          .isDisabled();
        assert.equal(
          disponibleDisabled,
          true,
          'la opción "disponible" debe estar deshabilitada mientras no esté publicado',
        );
        const selectedDisp = await page.locator('select[name="disponibilidad_comercial"]').inputValue();
        assert.equal(selectedDisp, 'pausada', 'la oferta debe preseleccionar pausada en borrador');

        await page.check('#chk-oferta-gratis');
        const priceDisabled = await page.locator('#inp-oferta-precio').isDisabled();
        assert.equal(priceDisabled, true, 'marcar gratuito debe deshabilitar el campo precio COP');

        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${slug}\\?paso=4`), { timeout: 15000 }),
          page.click('#form-oferta-recurso button[type="submit"]'),
        ]);
        await page.waitForLoadState('networkidle');

        // Studio Paso 4: llenar checklist 8/8, verificar checkbox automático y aprobar transiciones hasta publicar
        await page.waitForSelector('#form-gobernanza-compuerta', { state: 'visible' });
        const gateCheckboxes = page.locator('#form-gobernanza-compuerta input[type="checkbox"][name^="gate_"]');
        const gateCount = await gateCheckboxes.count();
        assert.equal(gateCount, 8, 'deben existir los 8 criterios de calidad educativa');
        for (let i = 0; i < gateCount; i += 1) {
          await gateCheckboxes.nth(i).check();
        }
        await page.fill(
          '#form-gobernanza-compuerta textarea[name="criteriosTecnicos"]',
          'Validado en granja piloto con inspección de pediluvio.',
        );

        await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/api/operacion/recursos/gobernanza') && r.status() === 200,
          ),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('#form-gobernanza-compuerta button[type="submit"]'),
        ]);

        const autoActivateVisible = await page.locator('#gov-activate-offer-on-publish').isVisible();
        const autoActivateChecked = await page.locator('#gov-activate-offer-on-publish').isChecked();
        assert.equal(autoActivateVisible, true, 'debe mostrarse el checkbox de activación automática de oferta');
        assert.equal(autoActivateChecked, true, 'el checkbox debe venir premarcado');

        // Borrador -> Revisión técnica
        await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/api/operacion/recursos/gobernanza') && r.status() === 200,
          ),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('.gov-slug-tr-btn[data-tr-to="revision_tecnica"]'),
        ]);

        // Revisión técnica -> Revisión editorial
        await page.fill(
          '#form-gobernanza-compuerta textarea[name="criteriosTecnicos"]',
          'Validado en granja piloto con inspección de pediluvio.',
        );
        await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/api/operacion/recursos/gobernanza') && r.status() === 200,
          ),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('.gov-slug-tr-btn[data-tr-to="revision_editorial"]'),
        ]);

        // Confirmar checkbox aún marcado y publicar en un solo clic
        assert.equal(await page.locator('#gov-activate-offer-on-publish').isChecked(), true);
        const [pubPayload] = await Promise.all([
          page
            .waitForResponse(
              (r) => r.url().includes('/api/operacion/recursos/gobernanza') && r.status() === 200,
            )
            .then((r) => r.json()),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('.gov-slug-tr-btn[data-tr-to="publicado"]'),
        ]);
        assert.equal(pubPayload.ofertaActivada, true, 'al publicar desde Studio la oferta debe activarse');
        assert.equal(pubPayload.readiness?.eligible, true, 'readiness debe quedar eligible');

        const offerInStore = store['ofertas-comerciales'].find((o) => o._recursoDocId === recRecord.documentId);
        assert.equal(
          offerInStore?.disponibilidad_comercial,
          'disponible',
          'la oferta en Strapi debe pasar automáticamente a disponible',
        );

        // Navegación interactiva en la ficha pública /p/[slug]
        await page.goto(`${baseUrl}/p/${slug}`, { waitUntil: 'networkidle' });
        const publicText = await page.locator('body').innerText();
        assert.ok(publicText.includes(title), 'la ficha pública debe mostrar el título publicado');
        assert.doesNotMatch(
          publicText,
          /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant|White Hat|90-9-1)\b/,
          'la ficha pública no debe mostrar jerga técnica',
        );

        const tabs = page.locator('[data-resource-section-tab]');
        assert.ok((await tabs.count()) >= 2, 'la ficha pública debe mostrar pestañas de secciones');
        await tabs.nth(1).click();
        const afterTabClickText = await page.locator('body').innerText();
        assert.ok(
          afterTabClickText.includes('pediluvio en la entrada'),
          'al hacer clic en la pestaña Guía de uso debe mostrarse su contenido',
        );

        assert.deepEqual(pageErrors, [], `no debe haber errores JS: ${pageErrors.join('; ')}`);
        assert.deepEqual(serverErrors, [], `no debe haber respuestas >=500: ${serverErrors.join('; ')}`);
      } finally {
        await page.close();
      }
    });
  },
);
