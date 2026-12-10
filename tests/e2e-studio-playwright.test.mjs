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

    test('Playwright: login, creación de Curso, currículum, editor de lección 7 estaciones y Aula con calculadora', async () => {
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

        // Studio único: la plantilla se elige por URL (`/operacion/nuevo?tipo=...`); ya no
        // existen tarjetas de plantilla ni un segundo paso de asistente.
        await page.goto(`${baseUrl}/operacion/nuevo?tipo=curso`, { waitUntil: 'networkidle' });
        assert.equal(
          await page.locator('#inp-template-id').inputValue(),
          'curso',
          'la plantilla curso debe iniciar seleccionada',
        );
        assert.equal(
          await page.locator('#licencia-wrap').isVisible(),
          true,
          'el selector de licencia debe ser visible también al crear curso',
        );

        const title = 'Curso interactivo de bioseguridad en granja';
        const expectedSlug = 'curso-interactivo-de-bioseguridad-en-granja';
        await page.fill('#inp-titulo', title);
        await page.selectOption('#inp-licencia', 'abierta_cc_by');
        await page.fill(
          '#inp-resumen',
          'Aprende protocolos diarios de desinfección y control de ingresos.',
        );

        // El recurso se crea primero y el programa después: el asistente aterriza en la
        // ruta canónica del recurso, con la pestaña de currículo abierta.
        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${expectedSlug}\\?tab=curriculo`), {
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

        const linkedRec = store['recursos-conocimiento'].find((r) => r.slug === expectedSlug);
        assert.equal(linkedRec?.licencia_tipo, 'abierta_cc_by', 'debe heredar licencia desde /operacion/nuevo');
        const linkedVer = store['versiones-recurso'].find((v) => v._recursoDocId === linkedRec?.documentId);
        assert.equal(linkedVer?.estado, 'publicada', 'la versión 1.0.0 vinculada debe nacer publicada');

        // Crear módulo desde UI de StudioCurriculoTab
        await page.click('#toggle-add-modulo-btn');
        await page.waitForSelector('#add-modulo-form:not(.hidden)', { state: 'visible' });
        await page.fill('#new-mod-titulo', 'Módulo 1 · Ración y bioseguridad');
        await page.fill('#new-mod-desc', 'Cálculo práctico y control en campo');
        await Promise.all([
          page.waitForResponse((r) => r.url().includes('/api/operacion/cursos/modulos') && r.status() === 200),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          page.click('#add-modulo-form button[type="submit"]'),
        ]);

        // Crear lección dentro del módulo
        // Asegurar que el módulo esté expandido (layout con colapso/expansión)
        const expandBtn = page.locator('#studio-expand-all-btn');
        if (await expandBtn.isVisible().catch(() => false)) {
          await expandBtn.click();
        }
        // Debug: diagnosticar visibilidad del formulario
        const formDiag = await page.evaluate(() => {
          const form = document.querySelector('.add-leccion-form');
          if (!form) return { found: false };
          const content = form.closest('.studio-module-content');
          const mod = form.closest('.studio-module');
          return {
            found: true,
            formVisible: form.offsetParent !== null,
            contentDisplay: content ? getComputedStyle(content).display : 'NO_CONTENT_PARENT',
            contentClasses: content ? content.className : '',
            moduleClasses: mod ? mod.className : 'NO_MODULE',
            moduleCount: document.querySelectorAll('.studio-module').length,
            collapsedCount: document.querySelectorAll('.studio-module.is-collapsed').length,
          };
        });
        if (!formDiag.found || !formDiag.formVisible) {
          await page.screenshot({ path: '/tmp/e2e-studio-debug.png', fullPage: true });
        }
        assert.ok(formDiag.found, 'debe existir el formulario .add-leccion-form en el DOM');
        assert.equal(formDiag.collapsedCount, 0, `ningún módulo colapsado (hay ${formDiag.collapsedCount}), classes: ${formDiag.moduleClasses}`);
        await page.waitForSelector('.add-leccion-form input[name="titulo"]', { state: 'visible' });
        const lecTitle = 'Cálculo de ración con calculadora';
        const lecSlug = 'calculo-de-racion-con-calculadora';
        const lecForm = page.locator('.add-leccion-form').first();
        await lecForm.locator('input[name="titulo"]').fill(lecTitle);
        await lecForm.locator('input[name="es_preview_gratis"]').check();
        await Promise.all([
          page.waitForResponse((r) => r.url().includes('/api/operacion/cursos/lecciones') && r.status() === 200),
          page.waitForNavigation({ waitUntil: 'networkidle' }),
          lecForm.locator('button[type="submit"]').click(),
        ]);

        const createdLec = store.lecciones.find((l) => l.slug === lecSlug);
        assert.ok(createdLec?.documentId, 'la lección debe crearse desde el formulario inline');

        // Abrir editor de 7 estaciones de la lección haciendo clic en su enlace
        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/cursos/${expectedSlug}/lecciones/${createdLec.documentId}`), {
            timeout: 15000,
          }),
          page.click(`a[href="/operacion/cursos/${expectedSlug}/lecciones/${createdLec.documentId}"]`),
        ]);
        await page.waitForLoadState('networkidle');

        // Estación 1: Introducción
        await page.waitForSelector('#intro-rich-wrap .rich-editor-surface', { state: 'visible' });
        await page
          .locator('#intro-rich-wrap .rich-editor-surface')
          .fill('Aprende a calcular la ración diaria del lote según edad y consumo.');

        // Estación 2: Cápsula de lectura
        await page.click('[data-station-select="capsula"]');
        await page.click('[data-add-cap="texto"]');
        await page.waitForSelector('[data-cap-rich="0"] .rich-editor-surface', { state: 'visible' });
        await page
          .locator('[data-cap-rich="0"] .rich-editor-surface')
          .fill('Multiplica las aves activas por los gramos diarios y divide entre mil.');

        // Estación 4: Herramienta nativa BioCorral
        await page.click('[data-station-select="herramienta"]');
        await page.check('#her-activo');
        await page.selectOption('#her-modo', 'nativa');
        await page.selectOption('#her-nativa', 'biocorral_racion');

        // Estación 5: Evaluación mínima
        await page.click('[data-station-select="evaluacion"]');
        await page.check('#ev-activo');
        await page.fill('[data-q-text="0"]', 'Si tienes 200 aves a 110 g/día, ¿cuántos kg diarios necesitas?');
        await page.fill('[data-q-opt="0:0"]', '22 kg/día');
        await page.fill('[data-q-opt="0:1"]', '220 kg/día');

        // Estación 7: Reto de aplicación
        await page.click('[data-station-select="reto"]');
        await page.fill('#reto-desafio', 'Calcula hoy la ración de tu lote y registra el sobrante.');

        // Guardar estructura de la lección
        const [saveRes] = await Promise.all([
          page
            .waitForResponse(
              (r) => r.url().includes('/api/operacion/cursos/lecciones/bloques') && r.status() === 200,
            )
            .then((r) => r.json()),
          page.click('#save-bloques-btn'),
        ]);
        assert.equal(saveRes.ok, true);
        assert.equal(saveRes.minimums?.ok, true, 'la lección editada en navegador debe cumplir 4/4 mínimos');

        // Abrir el Aula y validar interactividad real (cajón Temario, Modo Enfoque, React 19 + localStorage)
        await page.goto(`${baseUrl}/aula/${expectedSlug}/${lecSlug}`, { waitUntil: 'networkidle' });
        const aulaText = await page.locator('body').innerText();
        assert.ok(aulaText.includes(lecTitle), 'el Aula debe mostrar el título de la lección');
        assert.doesNotMatch(aulaText, /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant)\b/);

        // Cajón Temario
        await page.click('#aula-toggle-syllabus');
        const drawerHiddenAfterOpen = await page
          .locator('#aula-syllabus-drawer')
          .evaluate((el) => el.classList.contains('translate-x-full') || el.classList.contains('-translate-x-full'));
        assert.equal(drawerHiddenAfterOpen, false, 'el cajón de temario debe abrirse al hacer clic');
        await page.locator('#aula-syllabus-drawer [data-aula-drawer-close]').click();

        // Modo Enfoque
        await page.click('#aula-focus-mode-btn');
        assert.equal(
          await page.locator('body').getAttribute('data-focus-mode'),
          '1',
          'Modo Enfoque debe activar data-focus-mode="1" en body',
        );
        await page.click('#aula-focus-mode-btn');
        assert.equal(await page.locator('body').getAttribute('data-focus-mode'), null);

        // Estación Herramienta: Calculadora React 19 BioCorralRacionCalculator
        await page.click('[data-aula-station-tab="herramienta"]');
        await page.waitForSelector('#bc-birds', { state: 'visible' });
        await page.fill('#bc-birds', '200');
        await page.fill('#bc-grams', '110');

        const calcPanelText = await page.locator('[data-aula-station="herramienta"]').innerText();
        assert.ok(calcPanelText.includes('22.0 kg'), 'debe recalcular 22.0 kg diarios en vivo');
        assert.ok(calcPanelText.includes('154.0 kg'), 'debe recalcular 154.0 kg semanales en vivo');

        await page.getByRole('button', { name: /Calcular y guardar escenario/i }).click();
        await page.waitForSelector('text=Simulación calculada localmente', { state: 'visible' });

        // Recargar y comprobar persistencia en localStorage
        await page.reload({ waitUntil: 'networkidle' });
        await page.click('[data-aula-station-tab="herramienta"]');
        await page.waitForSelector('#bc-birds', { state: 'visible' });
        assert.equal(await page.locator('#bc-birds').inputValue(), '200', 'debe restaurar el valor desde localStorage');
        assert.ok(
          (await page.locator('[data-aula-station="herramienta"]').innerText()).includes('Último escenario guardado'),
          'debe restaurar la etiqueta del escenario guardado tras recargar',
        );

        assert.deepEqual(pageErrors, [], `no debe haber errores JS: ${pageErrors.join('; ')}`);
        assert.deepEqual(serverErrors, [], `no debe haber respuestas >=500: ${serverErrors.join('; ')}`);
      } finally {
        await page.close();
      }
    });

    test('Playwright: flujo completo de Descargable vía /operacion/nuevo + Studio de pestañas (contenido, archivos, precio, publicar) + ficha pública /p/[slug]', async () => {
      const page = await context.newPage();
      const pageErrors = [];
      const serverErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      try {
        // Paso 1 del asistente: plantilla descargable seleccionada por URL.
        await page.goto(`${baseUrl}/operacion/nuevo?tipo=descargable`, { waitUntil: 'networkidle' });
        assert.equal(
          await page.locator('#inp-template-id').inputValue(),
          'descargable',
          'la plantilla descargable debe iniciar seleccionada',
        );
        // `waitForSelector` en vez de un `isVisible()` instantáneo: sin espera acotada, esta
        // comprobación era una carrera y solo reventaba bajo la corrida completa.
        try {
          await page.waitForSelector('#archivo-fields:not(.hidden)', { state: 'visible', timeout: 10000 });
        } catch (err) {
          assert.fail(
            `un descargable debe ofrecer los campos de archivo en el asistente (clases=${await page
              .locator('#archivo-fields')
              .getAttribute('class')
              .catch(() => '~')}, erroresJS=${pageErrors.join(' | ') || 'ninguno'}): ${err.message}`,
          );
        }

        const title = 'Protocolo visual de desinfección con Playwright';
        const slug = 'protocolo-visual-de-desinfeccion-con-playwright';
        await page.fill('#inp-titulo', title);
        await page.fill(
          '#inp-resumen',
          'Checklist descargable y guía paso a paso para operarios de campo.',
        );

        // Studio único: aterriza en la ruta canónica del recurso, sin `?paso=`.
        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${slug}(\\?|$)`), { timeout: 15000 }),
          page.click('#wizard-submit'),
        ]);
        await page.waitForLoadState('networkidle');
        assert.doesNotMatch(page.url(), /paso=/, 'el Studio ya no usa pasos, usa pestañas');

        // Pestaña "contenido": secciones guiadas (introduccion + guia_uso) con clics reales
        await page.click('[data-tab-target="contenido"]');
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
        // Fase 4: el asistente crea primero el recurso y solo fabrica programa si la plantilla lo exige.
        // Un descargable con programa puente volvería a abrir el editor equivocado desde el catálogo.
        assert.ok(!recRecord._programaAprendizajeDocId, 'un descargable creado en el asistente no puede nacer con programa');
        assert.equal(
          store.programas.filter((p) => p.slug === slug).length,
          0,
          'la plantilla descargable no debe escribir ningún programa',
        );
        const uploadedAsset = store['activos-conocimiento'].find(
          (a) => a.titulo === 'Cartilla PDF de desinfección',
        );
        assert.ok(uploadedAsset?.ruta_privada, 'el activo subido desde UI debe registrar ruta_privada');
        assert.ok(
          fs.existsSync(join(tmpPrivateDir, uploadedAsset.ruta_privada)),
          'el archivo subido desde navegador debe existir físicamente en PRIVATE_FILES_DIR',
        );

        // Pestaña "precio": bloqueo visual de "disponible", gratuito y oferta pausada
        await page.click('[data-tab-target="precio"]');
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

        // Guardar la oferta lleva a la pestaña "publicar"
        await Promise.all([
          page.waitForURL(new RegExp(`/operacion/recursos/${slug}\\?tab=publicar`), { timeout: 15000 }),
          page.click('#form-oferta-recurso button[type="submit"]'),
        ]);
        await page.waitForLoadState('networkidle');

        // Pestaña "publicar": checklist 8/8, checkbox automático y transiciones hasta publicar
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
