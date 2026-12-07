import { expect, test } from '@playwright/test';

// Verificación de cierre de la ficha: lo que el lector ve, una sola vez y legible.
// El precio vive solo en la tarjeta de acceso, los encabezados se escanean gracias a su icono
// y ningún texto crítico baja de 4.5:1 sobre su propia tarjeta.
const SLUG = 'cafe-cata-calibracion-taza';

type Medida = { texto: string; ratio: number; px: number; peso: string };

// Contraste medido con los tokens ya resueltos por el navegador, sobre el fondo opaco más cercano.
async function medirContraste(page: import('@playwright/test').Page, selector: string): Promise<Medida[]> {
  return page.evaluate((sel) => {
    const canal = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const lumen = (r: number, g: number, b: number) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
    const color = (valor: string) => {
      const n = valor.match(/[\d.]+/g);
      if (!n) return null;
      return { r: Number(n[0]), g: Number(n[1]), b: Number(n[2]), a: n.length > 3 ? Number(n[3]) : 1 };
    };
    const fondoDe = (el: Element) => {
      let nodo: Element | null = el;
      while (nodo) {
        const c = color(getComputedStyle(nodo).backgroundColor);
        if (c && c.a >= 0.99) return c;
        nodo = nodo.parentElement;
      }
      const base = color(getComputedStyle(document.body).backgroundColor);
      return base ?? { r: 255, g: 255, b: 255, a: 1 };
    };
    return Array.from(document.querySelectorAll(sel))
      // Un diálogo abierto sí se mide (el modal de compartir muestra el enlace); cerrado, no.
      .filter((el) => el.getClientRects().length > 0 && !(el as HTMLElement).closest('dialog:not([open])'))
      .map((el) => {
        const cs = getComputedStyle(el);
        const fg = color(cs.color);
        const bg = fondoDe(el);
        const ratio = fg ? (Math.max(lumen(fg.r, fg.g, fg.b), lumen(bg.r, bg.g, bg.b)) + 0.05) / (Math.min(lumen(fg.r, fg.g, fg.b), lumen(bg.r, bg.g, bg.b)) + 0.05) : 0;
        return {
          texto: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 42),
          ratio: Math.round(ratio * 100) / 100,
          px: Number.parseFloat(cs.fontSize),
          peso: cs.fontWeight,
        };
      });
  }, selector);
}

test.describe('ficha · verificación de cierre', () => {
  test('el precio se publica una sola vez y ningún encabezado lleva chip de versión', async ({ page }) => {
    await page.goto(`/p/${SLUG}`);

    const importes = await page.evaluate(() => {
      const visible = (el: Element) => el.getClientRects().length > 0 && !(el as HTMLElement).closest('dialog');
      return Array.from(document.querySelectorAll('main p'))
        .filter((el) => el.children.length === 0 && /\$\s?[\d.]{3,}\s*(COP|cop)/.test(el.textContent || '') && visible(el))
        .map((el) => ({ texto: (el.textContent || '').trim(), enTarjetaAcceso: Boolean(el.closest('article[aria-labelledby="access-title"]')) }));
    });
    expect(importes, 'el importe solo aparece en la tarjeta de acceso y oferta').toEqual([
      { texto: expect.stringMatching(/COP/), enTarjetaAcceso: true },
    ]);

    const chipsVersion = await page.evaluate(() => {
      const visible = (el: Element) => el.getClientRects().length > 0 && !(el as HTMLElement).closest('dialog');
      return Array.from(document.querySelectorAll('main *'))
        .filter((el) => el.children.length === 0 && /^v\d+\.\d+/.test((el.textContent || '').trim()) && visible(el))
        .map((el) => ({
          texto: (el.textContent || '').trim(),
          enTarjetaVersiones: Boolean(
            el.closest('article[aria-labelledby="versions-title"], article[aria-labelledby="provenance-title"], article[aria-label="Versión del recurso"]'),
          ),
        }));
    });
    for (const chip of chipsVersion) {
      expect(chip.enTarjetaVersiones, `"${chip.texto}" no debe titular ninguna otra tarjeta`).toBe(true);
    }
  });

  test('cada tarjeta abre con su icono de línea y ningún encabezado usa emojis', async ({ page }) => {
    await page.goto(`/p/${SLUG}`);

    const tarjetas = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main article.ui-card'))
        .filter((el) => el.getClientRects().length > 0 && !(el as HTMLElement).closest('dialog'))
        .map((el) => {
          const encabezado = el.querySelector('h2, p.ui-eyebrow');
          const svg = encabezado?.querySelector('svg');
          return {
            titulo: (encabezado?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
            conEncabezado: Boolean(encabezado),
            ariaLabel: el.getAttribute('aria-label') || '',
            conIcono: Boolean(svg),
            decorativo: svg?.getAttribute('aria-hidden') === 'true',
          };
        }),
    );
    expect(tarjetas.length, 'la ficha renderiza sus tarjetas').toBeGreaterThanOrEqual(4);
    for (const tarjeta of tarjetas) {
      // Las tarjetas laterales compactas no llevan encabezado visible: se nombran con aria-label.
      if (!tarjeta.conEncabezado) {
        expect(tarjeta.ariaLabel, 'una tarjeta sin encabezado visible se identifica con aria-label').not.toBe('');
        continue;
      }
      expect(tarjeta.conIcono, `"${tarjeta.titulo}" debe abrir con icono`).toBe(true);
      expect(tarjeta.decorativo, 'el icono nunca informa por sí solo').toBe(true);
    }

    const conEmoji = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main h1, main h2, main h3, main .ui-eyebrow'))
        .filter((el) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(el.textContent || ''))
        .map((el) => (el.textContent || '').trim()),
    );
    expect(conEmoji, 'ningún encabezado conserva un emoji haciendo de icono').toEqual([]);

    // El icono no contamina el nombre accesible del encabezado.
    await expect(page.getByRole('heading', { level: 2, name: 'Acceso y oferta' })).toBeVisible();
    // En el rediseño, compartir es una tarjeta lateral nombrada por aria-label; su encabezado vive en el modal.
    await expect(page.getByRole('button', { name: 'Compartir recurso' })).toBeVisible();
    await page.locator('#open-share-modal').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Compartir este recurso' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('los diálogos de la ficha caben en una pantalla de campo y devuelven la página', async ({ page }) => {
    await page.goto(`/p/${SLUG}`);
    const bordeDerecho = await page.evaluate(() => window.innerWidth);

    await page.locator('[data-preview-kind="leccion"]').first().click();
    const previa = page.locator('#preview-modal');
    await expect(previa).toBeVisible();
    expect((await previa.boundingBox())!.width, 'el modal de vista previa no se sale de la pantalla').toBeLessThanOrEqual(bordeDerecho);
    await page.keyboard.press('Escape');
    await expect(previa).toBeHidden();
    expect(new URL(page.url()).pathname, 'la vista previa no sacó al lector de la ficha').toBe(`/p/${SLUG}`);

    await page.locator('#open-share-modal').click();
    const shareModal = page.locator('#share-modal');
    await expect(shareModal).toBeVisible();
    expect((await shareModal.boundingBox())!.width, 'el modal de compartir no se sale de la pantalla').toBeLessThanOrEqual(bordeDerecho);
    await page.keyboard.press('Escape');
    await expect(shareModal).toBeHidden();
  });

  test('el texto de la ficha se lee sobre su propia tarjeta', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'contraste medido a 1440px sobre la tarjeta completa');
    await page.goto(`/p/${SLUG}`);
    // El enlace de la ficha solo se muestra dentro del modal de compartir: se abre antes de medir.
    await page.locator('#open-share-modal').click();
    await expect(page.locator('#share-modal')).toBeVisible();

    const casos: Array<[string, string]> = [
      ['#access-title', 'encabezado de acceso'],
      ['article[aria-labelledby="access-title"] p.text-2xl', 'importe'],
      ['main .ui-eyebrow', 'eyebrows de sección'],
      ['article[aria-label="Compartir recurso"] .ui-button-secondary', 'acción de compartir'],
      ['main .ui-badge', 'etiquetas de estado'],
      ['main .ui-badge[data-tone="warning"]', 'objetivos de aplicación'],
      ['main .ui-badge[data-tone="success"]', 'insignia de vista previa'],
      ['#share-modal code', 'enlace de la ficha'],
    ];
    for (const [selector, etiqueta] of casos) {
      const medidas = await medirContraste(page, selector);
      expect(medidas.length, `${etiqueta} debe estar visible para medirlo`).toBeGreaterThan(0);
      for (const medida of medidas) {
        // Texto grande y en negrita (≥24px o ≥18.66px bold) admite 3:1; el resto, 4.5:1.
        const umbral = medida.px >= 24 || (medida.px >= 18.66 && Number(medida.peso) >= 700) ? 3 : 4.5;
        expect(medida.ratio, `${etiqueta}: "${medida.texto}" solo alcanza ${medida.ratio}:1`).toBeGreaterThanOrEqual(umbral);
      }
    }
  });

  test('el catálogo agrupa por temática con icono legible', async ({ page }) => {
    await page.goto('/explorar');

    const grupos = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main h2[id^="grupo-"]')).map((h) => ({
        titulo: (h.textContent || '').replace(/\s+/g, ' ').trim(),
        conIcono: Boolean(h.querySelector('svg[aria-hidden="true"]')),
        emoji: /[\u{1F300}-\u{1FAFF}]/u.test(h.textContent || ''),
      })),
    );
    expect(grupos.length, 'el catálogo agrupa los recursos por temática').toBeGreaterThan(0);
    for (const grupo of grupos) {
      expect(grupo.conIcono, `"${grupo.titulo}" abre con su icono`).toBe(true);
      expect(grupo.emoji, `"${grupo.titulo}" conserva un emoji`).toBe(false);
    }

    const conteos = await medirContraste(page, 'main h2[id^="grupo-"] + p');
    expect(conteos.length).toBeGreaterThan(0);
    for (const medida of conteos) {
      expect(medida.ratio, `el conteo "${medida.texto}" queda muy lavada`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
