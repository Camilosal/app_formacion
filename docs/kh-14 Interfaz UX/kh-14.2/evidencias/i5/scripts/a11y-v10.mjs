// KH-14.2 · HU-15-01 · V10 — barrido axe automatizado sobre las superficies del portal.
// Evidencia DURA de la parte NO humana de V10. axe no basta para declarar AA (PM-06): la
// comprobación con lector de pantalla / teclado / zoom por una persona sigue siendo un paso
// manual puntual. Esto solo cuantifica violaciones WCAG2 A/AA (incl. color-contrast) por superficie.
//
// Determinista: arranca el SSR compilado del worktree contra el harness aislado (Strapi/Redis/SMTP
// simulados en memoria), como los tests de navegador de HU-14-02. No depende de un backend externo
// vivo ni escribe datos. Usa la librería `playwright` + google-chrome (validado bajo sandbox; el
// runner @playwright/test tropieza con snap-confine en este entorno, no es un problema de la app).
import { existsSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { entryPath, startIsolatedFormacionServer } from '../../../../../../tests/helpers/e2e-isolated-harness.mjs';

const OUT = process.env.OUT || '.';
const ANCHOS = (process.env.ANCHOS || '320,390,768,1280').split(',').map(Number);
const ANCHOS_OP = [1280, 390];
const EST = 'estudiante.v10@prueba.iwage.co';
const safe = (fn) => { try { return fn(); } catch { return '?'; } };

if (!existsSync(entryPath)) {
  console.log('# V10 axe — OMITIDO: falta dist/server/entry.mjs (ejecuta `npm run build` antes).');
  process.exit(2);
}

const srv = await startIsolatedFormacionServer({ enableSmtp: true });

// --- Semilla mínima de estudiante + una ruta viable (para el detalle de ruta y mi-aprendizaje). ---
srv.store['rutas-conocimiento'] ??= [];
srv.store.estudiantes.push({
  id: 901, documentId: 'est-v10', email: EST, nombre: 'Estudiante V10',
  subject_key: 'sub-v10-estudiante', estado_cuenta: 'activa', publishedAt: new Date().toISOString(),
});
const nodo = (codigo) => ({
  codigo, orden: 1, tipo_nodo: 'recurso_interno', criticidad: 'obligatorio', rol_en_ruta: 'Guía base',
  recurso: { documentId: `rec-${codigo}`, slug: `recurso-${codigo}`, titulo: `Recurso ${codigo}`, tipo_recurso: 'guia', estado_editorial: 'publicado' },
});
srv.store['rutas-conocimiento'].push({
  id: 902, documentId: 'ruta-v10-viable', slug: 'ruta-v10-viable', titulo: 'Ruta viable V10',
  subtitulo: 'Barrido accesibilidad', objetivo_central: 'Objetivo', resultado_esperado: 'Resultado',
  categoria_slug: 'agroecologia-meliponicultura', estado_editorial: 'publicado', madurez_tecnica: 'revisado',
  duracion_estimada_texto: '4 semanas', publishedAt: new Date().toISOString(),
  etapas: [{ codigo: 'et-1', titulo: 'Etapa única', orden: 1, nodos: [nodo('n-v1')] }],
});

// --- Login estudiante por magic link (misma ruta que producción). ---
async function magicCookie() {
  const r = await fetch(`${srv.baseUrl}/api/auth/magic-request`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EST }),
  });
  if (r.status !== 200) return null;
  const decode = (raw) => raw.replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  let destino = null;
  for (let i = 0; i < 40 && !destino; i += 1) {
    for (const m of srv.smtpMessages) {
      if (!m.to.some((a) => a.includes(EST))) continue;
      const mt = decode(m.raw).match(/\/auth\/magic\?token=([A-Za-z0-9_-]{24,})/);
      if (mt) { destino = `/auth/magic?token=${mt[1]}`; break; }
    }
    if (!destino) await new Promise((res) => setTimeout(res, 50));
  }
  if (!destino) return null;
  const res = await fetch(`${srv.baseUrl}${destino}`, { redirect: 'manual' });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  return cookie.startsWith('formacion_session=') ? cookie : null;
}

// --- Login operador con las credenciales que genera el propio harness. ---
async function operatorCookie() {
  const res = await fetch(`${srv.baseUrl}/api/operacion/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: srv.adminUser, pass: srv.adminPass }),
  });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  return res.ok && cookie.includes('=') ? cookie : null;
}

const estCookie = await magicCookie();
const opCookie = await operatorCookie();

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fila = [];

async function nuevaCtx(cookie) {
  const ctx = await browser.newContext();
  if (cookie) {
    const [n, ...rest] = cookie.split('=');
    await ctx.addCookies([{ name: n, value: rest.join('='), url: srv.baseUrl, httpOnly: true, sameSite: 'Lax' }]);
  }
  return ctx;
}

async function axeEn(ctx, ruta, width) {
  const page = await ctx.newPage();
  try {
    await page.setViewportSize({ width, height: 900 });
    const resp = await page.goto(srv.baseUrl + ruta, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(250);
    const status = resp ? resp.status() : 0;
    if (status >= 400) { fila.push({ ruta, width, status, violaciones: null, nota: `no_render (${status})` }); return; }
    // Las rutas con sesión requerida, barridas sin sesión, rebotan al login externo de reservas
    // (dominio propio pero no del portal KH-14). No es una superficie nuestra: se registra tal cual.
    if (!page.url().startsWith(srv.baseUrl)) { fila.push({ ruta, width, status, violaciones: null, nota: 'redirect_externo (login SSO, no superficie del portal)' }); return; }
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const vs = r.violations.map((v) => ({
      id: v.id,
      impacto: v.impact,
      nodos: v.nodes.length,
      targets: v.nodes.slice(0, 3).map((n) => (Array.isArray(n.target) ? n.target.join(', ') : String(n.target))),
      mensaje: String((v.nodes[0] && (v.nodes[0].failureSummary || v.nodes[0].message)) || '').replace(/\s+/g, ' ').slice(0, 240),
    }));
    fila.push({ ruta, width, status, violaciones: vs.length, ids: vs.map((v) => v.id), detalle: vs });
  } catch (e) {
    fila.push({ ruta, width, status: null, violaciones: null, nota: 'error: ' + String(e.message).split('\n')[0].slice(0, 100) });
  } finally { try { await page.close(); } catch { /* noop */ } }
}

const PUBLICAS = ['/', '/explorar', '/rutas', '/ayuda', '/comunidad', '/portafolio', '/auth/login', '/verificar/PRUEBA'];
const ESTUDIANTE = ['/mi-aprendizaje', '/rutas/ruta-v10-viable'];
const OPERACION = ['/operacion', '/operacion/cursos', '/operacion/recursos', '/operacion/gobernanza'];

{ const ctx = await nuevaCtx(null); for (const w of ANCHOS) for (const r of PUBLICAS) await axeEn(ctx, r, w); await ctx.close(); }
{ const ctx = await nuevaCtx(estCookie); for (const w of ANCHOS) for (const r of ESTUDIANTE) await axeEn(ctx, r, w); await ctx.close(); }
{ const ctx = await nuevaCtx(opCookie); for (const w of ANCHOS_OP) for (const r of OPERACION) await axeEn(ctx, r, w); await ctx.close(); }

await browser.close();
await srv.stop();

const conViol = fila.filter((f) => f.violaciones && f.violaciones > 0);
const analizadas = fila.filter((f) => f.violaciones !== null);
const noRender = fila.filter((f) => f.nota);
const graves = fila.flatMap((f) =>
  (f.detalle || []).filter((v) => v.impacto === 'critical' || v.impacto === 'serious')
    .map((v) => `${f.ruta}@${f.width}px ${v.id}(${v.impacto})`));

const txt = [
  '# V10 — barrido axe automatizado (HU-15-01)',
  `sha=${safe(() => execSync('git rev-parse HEAD').toString().trim())}  node=${process.version}  chrome=${safe(() => execSync('/usr/bin/google-chrome --version').toString().trim())}`,
  `comando=node scripts/a11y-v10.mjs  fixture=harness aislado (estudiante magic-link + operador admin)`,
  `harness aislado · chrome=/usr/bin/google-chrome · anchos_publico=${ANCHOS.join(',')} anchos_operacion=${ANCHOS_OP.join(',')}`,
  `estudiante=${estCookie ? 'sí' : 'no'} operador=${opCookie ? 'sí' : 'no'}`,
  `cargas=${fila.length} · analizadas_con_axe=${analizadas.length} · con_violaciones=${conViol.length} · no_render/no_autenticado=${noRender.length}`,
  `violaciones_criticas_o_graves=${graves.length}`,
  '',
  '## superficies analizadas con 0 violaciones',
  ...(analizadas.filter((f) => f.violaciones === 0).length
    ? [...new Set(analizadas.filter((f) => f.violaciones === 0).map((f) => f.ruta))].map((r) => `- ${r}`)
    : ['(ninguna)']),
  '',
  '## superficies con violaciones',
  ...(conViol.length ? conViol.map((f) => `- ${f.ruta} @${f.width}px (${f.violaciones}): ${f.ids.join(', ')}`) : ['(ninguna)']),
  '',
  '## no renderizadas / sin sesión (registradas tal cual; NO cuentan como PASS)',
  ...(noRender.length ? noRender.map((f) => `- ${f.ruta} @${f.width ?? '-'}: ${f.nota}`) : ['(ninguna)']),
].join('\n');

writeFileSync(join(OUT, 'v10-axe-detalle.json'), JSON.stringify(fila, null, 2));
writeFileSync(join(OUT, 'v10-axe-resumen.txt'), txt + '\n');
console.log(txt);
process.exit(0);
