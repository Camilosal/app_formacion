// Diagnóstico HU-01-03: ¿qué pasa realmente en el navegador cuando el API responde 409
// después de que la ficha se renderizó como "iniciable"?
import { startIsolatedFormacionServer } from '../.kh1405-wt/tests/helpers/e2e-isolated-harness.mjs';
import { chromium } from '@playwright/test';

const EXEC = process.env.PLAYWRIGHT_CHROMIUM_PATH || '/usr/bin/google-chrome';
const EST_EMAIL = 'estudiante.diag@prueba.iwage.co';
const decodeQP = (raw) => raw.replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

function ruta(slug, estadoHijo) {
  return {
    id: 700 + slug.length, documentId: `ruta-${slug}`, slug, titulo: `Diag ${slug}`,
    subtitulo: 'diag', objetivo_central: 'diag', resultado_esperado: 'diag',
    categoria_slug: 'agroecologia-meliponicultura', estado_editorial: 'publicado',
    madurez_tecnica: 'revisado', duracion_estimada_texto: '2 semanas', publishedAt: new Date().toISOString(),
    etapas: [{ codigo: 'et-1', titulo: 'Etapa', orden: 1, nodos: [
      { codigo: 'n-g1', orden: 1, tipo_nodo: 'recurso_interno', criticidad: 'obligatorio', rol_en_ruta: 'Guía',
        recurso: { documentId: 'rec-g1', slug: 'recurso-g1', titulo: 'Guía base', tipo_recurso: 'guia', estado_editorial: estadoHijo } },
      { codigo: 'n-hito', orden: 2, tipo_nodo: 'hito_aplicacion', criticidad: 'obligatorio', titulo_override: 'Hito', rol_en_ruta: 'Evidencia', config_json: { hito_template: { titulo: 'Hito', dia_objetivo: 10 } } },
      { codigo: 'n-cierre', orden: 3, tipo_nodo: 'cierre_logro', criticidad: 'obligatorio', titulo_override: 'Cierre', rol_en_ruta: 'Cierre' },
    ] }],
  };
}

const srv = await startIsolatedFormacionServer({ enableSmtp: true });
srv.store['rutas-conocimiento'] ??= [];
srv.store['hitos-proyecto'] ??= [];
srv.store.estudiantes.push({ id: 1, documentId: 'est-diag', email: EST_EMAIL, nombre: 'Diag', subject_key: 'sub-diag', estado_cuenta: 'activa', publishedAt: new Date().toISOString() });
srv.store['rutas-conocimiento'].push(ruta('ruta-diag', 'publicado'));

await fetch(`${srv.baseUrl}/api/auth/magic-request`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EST_EMAIL }),
});
let token = null;
for (let i = 0; i < 100 && !token; i += 1) {
  await new Promise((r) => setTimeout(r, 50));
  for (const m of srv.smtpMessages) {
    const match = decodeQP(m.raw).match(/\/auth\/magic\?token=([A-Za-z0-9_-]{24,})/);
    if (match) token = match[1];
  }
}
const magicRes = await fetch(`${srv.baseUrl}/auth/magic?token=${token}`, { redirect: 'manual' });
const rawCookie = (magicRes.headers.get('set-cookie') || '').split(';')[0];
console.log('cookie:', rawCookie.slice(0, 40), '… status', magicRes.status);

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
await ctx.addCookies([{ name: 'formacion_session', value: rawCookie.split('=').slice(1).join('='), url: srv.baseUrl, httpOnly: true, sameSite: 'Lax' }]);
const page = await ctx.newPage();
page.on('console', (m) => console.log('CONSOLE:', m.type(), m.text().slice(0, 200)));
page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 200)));
page.on('response', async (r) => {
  if (r.url().includes('/api/mi-aprendizaje/rutas')) {
    console.log('RESPONSE:', r.status(), (await r.text().catch(() => '')).slice(0, 300));
  }
});
page.on('framenavigated', (f) => console.log('NAV:', f.url().slice(-60)));

await page.goto(`${srv.baseUrl}/rutas/ruta-diag`, { waitUntil: 'load' });
await page.waitForSelector('#btn-iniciar-ruta');
console.log('¿hidratado?', await page.evaluate(() => typeof document.getElementById('btn-iniciar-ruta').onclick));

// Se retira el recurso requerido DESPUÉS del render: la ficha decía "iniciable".
srv.store['rutas-conocimiento'].find((r) => r.slug === 'ruta-diag').etapas[0].nodos[0].recurso.estado_editorial = 'retirado';

await page.click('#btn-iniciar-ruta');
await page.waitForTimeout(2500);
console.log('ESTADO FINAL:', await page.evaluate(() => ({
  url: location.pathname,
  btnExiste: Boolean(document.getElementById('btn-iniciar-ruta')),
  btnDisabled: document.getElementById('btn-iniciar-ruta')?.hasAttribute('disabled') ?? null,
  msgExiste: Boolean(document.getElementById('msg-iniciar-ruta')),
  msgClase: document.getElementById('msg-iniciar-ruta')?.className ?? null,
  msgTexto: document.getElementById('msg-iniciar-ruta')?.textContent?.slice(0, 160) ?? null,
  activo: document.activeElement?.id || document.activeElement?.tagName,
})));
console.log('proyectos en mock:', JSON.stringify(srv.store['proyectos-usuario'] || []));

await browser.close();
await srv.stop();
process.exit(0);
