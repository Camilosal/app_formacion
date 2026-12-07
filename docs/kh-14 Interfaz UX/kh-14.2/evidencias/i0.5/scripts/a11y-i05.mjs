// KH-14.2 I0.5 — HU-01-03: evidencia de navegador + axe de la interfaz mínima de bloqueo.
// Corre el SSR real del worktree contra el harness aislado (Strapi/Redis/SMTP/Qdrant simulados),
// con sesión de estudiante sembrada, en 4 anchos (320/390/768/1280).
// Solo lectura: no escribe en la instancia viva de Strapi ni toca producción.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startIsolatedFormacionServer } from '../.kh1405-wt/tests/helpers/e2e-isolated-harness.mjs';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const OUT = '/home/ubuntu/negocio/data/app_formacion/.tmp-kh14-2/evidencia/i05';
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_PATH || '/usr/bin/google-chrome';
const VIEWPORTS = (process.env.ANCHOS || '320,390,768,1280').split(',').map(Number);
const EST_EMAIL = 'estudiante.a11y@prueba.iwage.co';

mkdirSync(OUT, { recursive: true });
const line = (...a) => console.log(...a);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 64);

function rutaFixture({ slug, titulo, nodos, estado = 'publicado' }) {
  return {
    id: 800 + slug.length,
    documentId: `ruta-${slug}`,
    slug,
    titulo,
    subtitulo: 'Prueba de accesibilidad I0.5',
    objetivo_central: 'Objetivo de prueba',
    resultado_esperado: 'Resultado de prueba',
    categoria_slug: 'agroecologia-meliponicultura',
    estado_editorial: estado,
    madurez_tecnica: 'revisado',
    duracion_estimada_texto: '4 semanas',
    publishedAt: new Date().toISOString(),
    etapas: [{ codigo: 'et-1', titulo: 'Etapa única', orden: 1, nodos }],
  };
}
const nodo = (codigo, estadoHijo, criticidad = 'obligatorio') => ({
  codigo,
  orden: 1,
  tipo_nodo: 'recurso_interno',
  criticidad,
  rol_en_ruta: 'Guía base',
  recurso: {
    documentId: `rec-${codigo}`,
    slug: `recurso-${codigo}`,
    titulo: `Recurso ${codigo}`,
    tipo_recurso: 'guia',
    estado_editorial: estadoHijo,
  },
});
const NODO_HITO = {
  codigo: 'n-hito',
  orden: 2,
  tipo_nodo: 'hito_aplicacion',
  criticidad: 'obligatorio',
  titulo_override: 'Instalar colmena',
  rol_en_ruta: 'Evidencia inicial',
  config_json: { hito_template: { titulo: 'Instalar colmena', dia_objetivo: 15 } },
};
const NODO_CIERRE = {
  codigo: 'n-cierre',
  orden: 3,
  tipo_nodo: 'cierre_logro',
  criticidad: 'obligatorio',
  titulo_override: 'Publicar logro',
  rol_en_ruta: 'Cierre comunitario',
};
const NODO_EXTERNO = {
  codigo: 'n-caja',
  orden: 2,
  tipo_nodo: 'bien_fisico_tienda',
  criticidad: 'obligatorio',
  rol_en_ruta: 'Caja tecnificada',
  reserva_recurso_slug: 'meliponas-caja-af-estandar',
};

const decodeQP = (raw) =>
  raw.replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const waitFor = async (fn, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  return await fn();
};

const srv = await startIsolatedFormacionServer({ enableSmtp: true });
srv.store['rutas-conocimiento'] ??= [];
srv.store['hitos-proyecto'] ??= [];
srv.store.estudiantes.push({
  id: 1,
  documentId: 'est-a11y',
  email: EST_EMAIL,
  nombre: 'Estudiante A11y',
  subject_key: 'sub-a11y-estudiante',
  estado_cuenta: 'activa',
  publishedAt: new Date().toISOString(),
});
srv.store['rutas-conocimiento'].push(
  rutaFixture({ slug: 'ruta-a11y-viable', titulo: 'Ruta viable A11y', nodos: [nodo('n-g1', 'publicado'), NODO_HITO, NODO_CIERRE] }),
  rutaFixture({
    slug: 'ruta-a11y-bloqueada',
    titulo: 'Ruta bloqueada A11y',
    nodos: [nodo('n-g2', 'retirado'), NODO_HITO, NODO_CIERRE],
  }),
  rutaFixture({
    slug: 'ruta-a11y-desconocida',
    titulo: 'Ruta con estado desconocido A11y',
    nodos: [nodo('n-g3', 'publicado'), NODO_EXTERNO, NODO_CIERRE],
  }),
);

// Login real por magic link (misma ruta que usa el estudiante en producción).
const magicReq = await fetch(`${srv.baseUrl}/api/auth/magic-request`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EST_EMAIL }),
});
if (magicReq.status !== 200) throw new Error(`magic-request ${magicReq.status}: ${await magicReq.text()}`);
const found = await waitFor(() => {
  for (const m of srv.smtpMessages) {
    if (!m.to.some((a) => a.includes(EST_EMAIL))) continue;
    const match = decodeQP(m.raw).match(/\/auth\/magic\?token=([A-Za-z0-9_-]{24,})/);
    if (match) return `/auth/magic?token=${match[1]}`;
  }
  return null;
});
if (!found) throw new Error('no se obtuvo el magic link del estudiante');
const magicRes = await fetch(`${srv.baseUrl}${found}`, { redirect: 'manual' });
const rawCookie = (magicRes.headers.get('set-cookie') || '').split(';')[0];
if (!rawCookie.startsWith('formacion_session=')) throw new Error(`sin cookie de sesión (${magicRes.status})`);

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
let failCount = 0;
const check = (label, ok, extra = '') => {
  if (!ok) failCount += 1;
  line(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` — ${extra}` : ''}`);
};

for (const width of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.addCookies([
    {
      name: 'formacion_session',
      value: rawCookie.split('=').slice(1).join('='),
      url: srv.baseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  // --- Ficha BLOQUEADA por estado editorial (comunicación del bloqueo) ---
  const page = await ctx.newPage();
  await page.goto(`${srv.baseUrl}/rutas/ruta-a11y-bloqueada`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ruta-bloqueo');
  const viol = await new AxeBuilder({ page, disableOwnTags: true }).include('main').analyze().then((r) => r.violations);
  line(`\n## ancho ${width} · /rutas/ruta-a11y-bloqueada`);
  line(`axe(main): ${viol.length} violaciones ${viol.map((v) => `${v.id}:${v.impact}`).join(', ') || '(ninguna)'}`);
  check(`a11y bloqueada ${width}px`, viol.length === 0, JSON.stringify(viol.map((v) => v.id)));
  const panel = page.locator('#ruta-bloqueo');
  check('panel role=alert visible', (await panel.getAttribute('role')) === 'alert', await panel.getAttribute('role'));
  check(
    'mensaje de bloqueo legible',
    (await panel.innerText()).includes('Esta ruta no puede iniciarse por ahora'),
  );
  check(
    'motivos concretos listados',
    (await panel.innerText()).includes('retirado') || (await panel.locator('li').count()) > 0,
  );
  check('alternativas ofrecidas', (await panel.locator('a[href^="/"]').count()) >= 2);
  const btn = page.locator('button[disabled][aria-describedby="ruta-bloqueo"]');
  check('acción principal deshabilitada y descrita por el panel', (await btn.count()) === 1);
  check('no queda botón iniciable', (await page.locator('#btn-iniciar-ruta').count()) === 0);
  const shot = join(OUT, `bloqueada-${width}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  line(`captura: ${shot} sha256=${sha(shot)}`);

  // Recorrido por teclado: el foco nunca debe quedar en el botón deshabilitado.
  await page.evaluate(() => document.body.focus());
  let focoEnDeshabilitado = false;
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        id: el?.id || '',
        tag: el?.tagName || '',
        disabled: el?.hasAttribute?.('disabled') || false,
      };
    });
    if (info.disabled) focoEnDeshabilitado = true;
    if (info.tag === 'BODY') break;
  }
  check('Tab nunca enfoca el botón deshabilitado', !focoEnDeshabilitado);
  check('el panel de bloqueo admite foco programático (tabindex="-1")', (await panel.getAttribute('tabindex')) === '-1');

  // --- Ficha VIABLE (el gate no interfiere cuando la ruta es iniciable) ---
  const pageOk = await ctx.newPage();
  await pageOk.goto(`${srv.baseUrl}/rutas/ruta-a11y-viable`, { waitUntil: 'domcontentloaded' });
  await pageOk.waitForSelector('#btn-iniciar-ruta');
  const violOk = await new AxeBuilder({ page: pageOk, disableOwnTags: true }).include('main').analyze().then((r) => r.violations);
  line(`\n## ancho ${width} · /rutas/ruta-a11y-viable`);
  line(`axe(main): ${violOk.length} violaciones ${violOk.map((v) => `${v.id}:${v.impact}`).join(', ') || '(ninguna)'}`);
  check(`a11y viable ${width}px`, violOk.length === 0, JSON.stringify(violOk.map((v) => v.id)));
  check('sin panel de bloqueo', (await pageOk.locator('#ruta-bloqueo').count()) === 0);
  check('botón de inicio disponible', !(await pageOk.locator('#btn-iniciar-ruta').isDisabled()));
  const shotOk = join(OUT, `viable-${width}.png`);
  await pageOk.screenshot({ path: shotOk, fullPage: true });
  line(`captura: ${shotOk} sha256=${sha(shotOk)}`);

  // --- Ficha con estado DESCONOCIDO (avail. no confirmable) ---
  const pageUnk = await ctx.newPage();
  await pageUnk.goto(`${srv.baseUrl}/rutas/ruta-a11y-desconocida`, { waitUntil: 'domcontentloaded' });
  await pageUnk.waitForSelector('#ruta-bloqueo');
  const violUnk = await new AxeBuilder({ page: pageUnk, disableOwnTags: true }).include('main').analyze().then((r) => r.violations);
  line(`\n## ancho ${width} · /rutas/ruta-a11y-desconocida`);
  line(`axe(main): ${violUnk.length} violaciones ${violUnk.map((v) => `${v.id}:${v.impact}`).join(', ') || '(ninguna)'}`);
  check(`a11y desconocida ${width}px`, violUnk.length === 0, JSON.stringify(violUnk.map((v) => v.id)));
  const txtUnk = await pageUnk.locator('#ruta-bloqueo').innerText();
  check(
    'expresa que la disponibilidad no se pudo confirmar (no afirma que no existe)',
    /catálogo del ecosistema no lista|no se pudo confirmar/i.test(txtUnk),
    txtUnk.replace(/\n/g, ' | ').slice(0, 220),
  );
  const shotUnk = join(OUT, `desconocida-${width}.png`);
  await pageUnk.screenshot({ path: shotUnk, fullPage: true });
  line(`captura: ${shotUnk} sha256=${sha(shotUnk)}`);

  // --- Cambio de disponibilidad entre render y clic: el 409 del API debe prevalecer en la UI ---
  const pageRace = await ctx.newPage();
  await pageRace.goto(`${srv.baseUrl}/rutas/ruta-a11y-viable`, { waitUntil: 'domcontentloaded' });
  await pageRace.waitForSelector('#btn-iniciar-ruta');
  // El catálogo editorial cambia después del render: la ficha mostraba "iniciable", el API no.
  const rutaViable = srv.store['rutas-conocimiento'].find((r) => r.slug === 'ruta-a11y-viable');
  rutaViable.etapas[0].nodos[0].recurso.estado_editorial = 'retirado';
  const proyectosAntes = (srv.store['proyectos-usuario'] || []).length;
  await pageRace.click('#btn-iniciar-ruta');
  // Espera a condición (no sleep): el handler terminó cuando el aviso está visible y la acción
  // quedó en su estado final (deshabilitada con panel, o re-habilitada sin panel).
  const termino = await waitFor(() =>
    pageRace
      .evaluate(() => {
        const msg = document.getElementById('msg-iniciar-ruta');
        const btn = document.getElementById('btn-iniciar-ruta');
        if (!msg || !btn) return null;
        const panel = document.getElementById('ruta-bloqueo-api');
        if (panel && !panel.classList.contains('hidden')) return { texto: panel.textContent || '', panel: true };
        if (!msg.classList.contains('hidden') && !btn.hasAttribute('disabled')) return { texto: msg.textContent || '', panel: false };
        return null;
      })
      .then((v) => v || null),
  6000);
  const violRace = await new AxeBuilder({ page: pageRace, disableOwnTags: true }).include('main').analyze().then((r) => r.violations);
  line(`axe(main) con bloqueo revelado: ${violRace.length} violaciones ${violRace.map((v) => `${v.id}:${v.impact}`).join(', ') || '(ninguna)'}`);
  check(`a11y bloqueo post-clic ${width}px`, violRace.length === 0, JSON.stringify(violRace.map((v) => v.id)));
  line(`\n## ancho ${width} · bloqueo del API tras cambio de disponibilidad`);
  check('el bloqueo se comunica en pantalla', Boolean(termino), `texto=${String(termino?.texto || '').slice(0, 90)}`);
  check('la acción queda deshabilitada cuando el API denegó por viabilidad', await pageRace.locator('#btn-iniciar-ruta[disabled]').count() === 1);
  check('la UI muestra el bloqueo con alternativas tras el 409', (await pageRace.locator('#ruta-bloqueo-api a[href^="/"]').count()) >= 2);
  check('el bloqueo lista el motivo devuelto por el API', (await pageRace.locator('#ruta-bloqueo-api-motivos li').count()) >= 1);
  check(
    'el foco se mueve al aviso del bloqueo',
    await pageRace.evaluate(() => document.activeElement?.id === 'ruta-bloqueo-api'),
  );
  check(
    'no se creó proyecto pese al clic (sin escrituras parciales)',
    (srv.store['proyectos-usuario'] || []).length === proyectosAntes,
    `proyectos ${proyectosAntes} → ${(srv.store['proyectos-usuario'] || []).length}`,
  );
  await pageRace.screenshot({ path: join(OUT, `race-${width}.png`), fullPage: true });
  // Se devuelve el catálogo a su estado inicial: los anchos siguientes deben ver la ruta viable.
  rutaViable.etapas[0].nodos[0].recurso.estado_editorial = 'publicado';

  await ctx.close();
}

await browser.close();
await srv.stop();
line(`\nRESULTADO NAVEGADOR/A11Y: ${failCount === 0 ? 'PASS' : 'FAIL'} (${failCount} aserciones fallidas)`);
process.exit(failCount === 0 ? 0 : 1);
