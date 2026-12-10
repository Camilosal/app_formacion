import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { chromium } from 'playwright';
import { entryPath } from './helpers/e2e-isolated-harness.mjs';

function resolveChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

function createMemoryRedis() {
  const kv = new Map();
  const tcp = net.createServer((socket) => {
    let buf = Buffer.alloc(0);
    const send = (str) => socket.write(str);
    const sendBulk = (val) => {
      if (val === null || val === undefined) return send('$-1\r\n');
      const b = Buffer.from(String(val), 'utf8');
      send(`$${b.length}\r\n`);
      socket.write(b);
      send('\r\n');
    };
    const handleCmd = (args) => {
      const cmd = String(args[0] || '').toUpperCase();
      if (cmd === 'PING') return send('+PONG\r\n');
      if (cmd === 'QUIT' || cmd === 'CLIENT' || cmd === 'SELECT' || cmd === 'HELLO') return send('+OK\r\n');
      if (cmd === 'INFO') return sendBulk('# Server\r\nredis_version:7.0.0\r\n');
      if (cmd === 'GET') return sendBulk(kv.has(args[1]) ? kv.get(args[1]) : null);
      if (cmd === 'SET') {
        kv.set(args[1], args[2]);
        return send('+OK\r\n');
      }
      if (cmd === 'DEL') {
        let deleted = 0;
        for (const k of args.slice(1)) if (kv.delete(k)) deleted += 1;
        return send(`:${deleted}\r\n`);
      }
      return send('+OK\r\n');
    };
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length > 0) {
        const text = buf.toString('utf8');
        if (!text.startsWith('*')) {
          const idx = text.indexOf('\r\n');
          if (idx === -1) return;
          const line = text.slice(0, idx).trim();
          buf = buf.subarray(Buffer.byteLength(text.slice(0, idx + 2), 'utf8'));
          handleCmd(line.split(/\s+/).filter(Boolean));
          continue;
        }
        const firstCr = buf.indexOf('\r\n');
        if (firstCr === -1) return;
        const count = Number(buf.slice(1, firstCr).toString('utf8'));
        let pos = firstCr + 2;
        const args = [];
        let incomplete = false;
        for (let i = 0; i < count; i += 1) {
          if (pos >= buf.length || buf[pos] !== 36) {
            incomplete = true;
            break;
          }
          const lenCr = buf.indexOf('\r\n', pos);
          if (lenCr === -1) {
            incomplete = true;
            break;
          }
          const len = Number(buf.slice(pos + 1, lenCr).toString('utf8'));
          const start = lenCr + 2;
          if (start + len + 2 > buf.length) {
            incomplete = true;
            break;
          }
          args.push(buf.slice(start, start + len).toString('utf8'));
          pos = start + len + 2;
        }
        if (incomplete) return;
        buf = buf.subarray(pos);
        handleCmd(args);
      }
    });
  });
  return { kv, tcp };
}

const CHROMIUM_OK = Boolean(resolveChromiumPath());

describe(
  'KH-12A Playwright — Piloto Meliponario en navegador real',
  { skip: !CHROMIUM_OK || !fs.existsSync(entryPath) },
  () => {
    let redis;
    let strapiServer;
    let reservasServer;
    let astroProc;
    let baseUrl;
    let browser;
    let tmpPrivDir;
    let capturedOrderPayload = null;

    before(async () => {
      redis = createMemoryRedis();
      await new Promise((r) => redis.tcp.listen(0, '127.0.0.1', r));
      const redisPort = redis.tcp.address().port;

      redis.kv.set(
        'frm:session:tok-pw-meli',
        JSON.stringify({
          estudianteDocumentId: 'est-meli-1',
          subjectKey: 'sub-meli-1',
          email: 'meliponicultor@example.com',
          nombre: 'Sofía Melipona',
          entitlements: ['iwagranja:paid'],
        }),
      );
      redis.kv.set(
        'frm:admin_session:tok-pw-op-meli',
        JSON.stringify({
          username: 'curador_meli',
          role: 'superadmin',
          editorialRoles: ['superadmin'],
          marcas: ['*'],
          programas: ['*'],
          canReviewEvidencias: true,
        }),
      );

      const reservasItems = [
        {
          id: 48,
          documentId: 'res-caja-af',
          slug: 'meliponas-caja-af-estandar',
          nombre: 'Caja AF Mediana',
          origen: 'iwage_meliponas',
          tipo: 'producto',
          clasificacion_ecosistema: 'bien_fisico_tienda',
          precio_base: 145000,
          url_publica: 'https://meliponas.iwage.co/meliponas/tienda',
          activo: true,
          estado_publicacion: 'publicado',
        },
      ];

      capturedOrderPayload = null;
      reservasServer = http.createServer(async (req, res) => {
        const u = new URL(req.url, 'http://127.0.0.1');
        res.setHeader('Content-Type', 'application/json');
        if (u.pathname === '/api/recursos') {
          return res.end(JSON.stringify({ data: reservasItems }));
        }
        if (u.pathname === '/api/clientes/asegurar-formacion' && req.method === 'POST') {
          return res.end(JSON.stringify({ ok: true, clienteId: 'cli-pw-1', createdCliente: false, hasPortalAccount: true }));
        }
        if (u.pathname === '/api/ordenes' && req.method === 'POST') {
          const chunks = [];
          for await (const c of req) chunks.push(c);
          capturedOrderPayload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          res.statusCode = 201;
          return res.end(JSON.stringify({
            data: {
              codigo: 'ORD-PW-RUTA-1',
              estado: 'pendiente_pago',
              precio_total: (capturedOrderPayload?.kh11_snapshot?.total_minor || 0) / 100,
              checkout_url: `http://127.0.0.1:${reservasPort}/checkout-ok`,
            },
          }));
        }
        if (u.pathname === '/checkout-ok') {
          res.setHeader('Content-Type', 'text/html');
          return res.end('<html><body><h1>Pago sandbox listo</h1></body></html>');
        }
        res.statusCode = 404;
        return res.end(JSON.stringify({ error: 'not_found' }));
      });
      await new Promise((r) => reservasServer.listen(0, '127.0.0.1', r));
      const reservasPort = reservasServer.address().port;

      const recursoGuia = {
        documentId: 'rec-meli-guia',
        slug: 'meli-prae-educativo-escolar',
        titulo: 'Guía PRAE: Diseño de Meliponarios Escolares',
        tipo_recurso: 'guia',
        modalidad_entrega: 'descargable',
        estado_editorial: 'publicado',
        licencia_tipo: 'lifetime',
      };

      const recursoCursoFaltante = {
        documentId: 'rec-meli-curso',
        slug: 'curso-manejo-meliponario',
        titulo: 'Curso Manejo Técnico del Meliponario',
        tipo_recurso: 'curso',
        modalidad_entrega: 'autoformativo',
        estado_editorial: 'publicado',
        licencia_tipo: 'lifetime',
        reservas_recurso_slug: 'frm-curso-manejo-meliponario',
      };

      const rutaPiloto = {
        documentId: 'ruta-meli-1',
        slug: 'implementar-mi-meliponario',
        titulo: 'Implementar mi meliponario',
        subtitulo: 'De la evaluación del sitio a tu primera colmena manejada',
        objetivo_central: 'Establecer un meliponario seguro y productivo.',
        resultado_esperado: 'Meliponario instalado con bitácora verificada.',
        categoria_slug: 'agroecologia-meliponicultura',
        duracion_estimada_texto: '6 semanas',
        estado_editorial: 'publicado',
        oferta_paquete_json: {
          habilitado: true,
          codigo: 'pkg-meli-20',
          titulo: 'Paquete Meliponario -20%',
          descuento_pct: 20,
          incluir_opcionales: false,
        },
      };

      const etapasList = [
        {
          documentId: 'et-meli-1',
          codigo: 'et-meli-1',
          titulo: '1. Diagnóstico e insumos',
          orden: 1,
          objetivo_etapa: 'Evaluar floración y adquirir caja racional.',
          duracion_estimada_texto: '2 semanas',
          ruta: 'ruta-meli-1',
        },
      ];

      const nodosList = [
        {
          documentId: 'n-meli-1',
          codigo: 'n-meli-guia',
          orden: 1,
          tipo_nodo: 'recurso_interno',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Evaluar sombra, flora y sitio seguro.',
          etapa: 'et-meli-1',
          recurso: recursoGuia,
        },
        {
          documentId: 'n-meli-2',
          codigo: 'n-meli-caja',
          orden: 2,
          tipo_nodo: 'bien_fisico_tienda',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Caja racional adecuada para Angelita.',
          etapa: 'et-meli-1',
          reserva_recurso_slug: 'meliponas-caja-af-estandar',
          reserva_origen: 'iwage_meliponas',
          reserva_subgrupo: 'bien_fisico_2a',
        },
        {
          documentId: 'n-meli-curso',
          codigo: 'n-meli-curso',
          orden: 3,
          tipo_nodo: 'recurso_interno',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Dominar manejo productivo de colmenas.',
          etapa: 'et-meli-1',
          recurso: recursoCursoFaltante,
        },
        {
          documentId: 'n-meli-3',
          codigo: 'n-meli-hito',
          orden: 4,
          tipo_nodo: 'hito_aplicacion',
          criticidad: 'obligatorio',
          titulo_override: 'Instalar primera caja en campo',
          rol_en_ruta: 'Documentar ubicación protegida y bitácora.',
          etapa: 'et-meli-1',
          config_json: { hito_template: { titulo: 'Instalar primera caja en campo', dia_objetivo: 15 } },
        },
      ];

      const store = {
        estudiantes: [{ documentId: 'est-meli-1', subject_key: 'sub-meli-1', nombre: 'Sofía Melipona', email: 'meliponicultor@example.com' }],
        'recursos-conocimiento': [recursoGuia, recursoCursoFaltante],
        'versiones-recurso': [
          {
            documentId: 'ver-meli-guia',
            semver: '1.0.0',
            es_vigente: true,
            estado: 'publicada',
            recurso: recursoGuia,
            activos: [{ documentId: 'act-guia', activo: true, rol_entregable: 'obligatorio', storage_driver: 'private_fs', ruta_privada: 'recursos/guia/guia.pdf' }],
          },
          {
            documentId: 'ver-meli-curso',
            semver: '1.0.0',
            es_vigente: true,
            estado: 'publicada',
            recurso: recursoCursoFaltante,
            activos: [],
          },
        ],
        'ofertas-comerciales': [
          {
            documentId: 'of-guia',
            codigo: 'OF-GUIA-1',
            es_gratuita: false,
            precio_cop: 50000,
            moneda: 'COP',
            disponibilidad_comercial: 'disponible',
            version_scope: 'todas',
            reservas_recurso_slug: 'frm-meli-prae-educativo-escolar',
            recurso: recursoGuia,
          },
          {
            documentId: 'of-curso',
            codigo: 'OF-CURSO-MELI',
            es_gratuita: false,
            precio_cop: 150000,
            moneda: 'COP',
            disponibilidad_comercial: 'disponible',
            version_scope: 'todas',
            reservas_recurso_slug: 'frm-curso-manejo-meliponario',
            recurso: recursoCursoFaltante,
          },
        ],
        'ediciones-cohortes': [],
        'rutas-conocimiento': [rutaPiloto],
        'etapas-ruta': etapasList,
        'nodos-ruta': nodosList,
        'proyectos-usuario': [],
        'hitos-proyecto': [],
        'concesiones-acceso': [
          { documentId: 'con-1', estado: 'activo', expira_at: '2099-01-01T00:00:00Z', subject_key: 'sub-meli-1', recurso: recursoGuia },
        ],
        'derechos-acompanamiento': [],
        matriculas: [],
        'entregas-practica': [],
        'contribuciones-comunidad': [
          {
            documentId: 'duda-1',
            codigo: 'DUD-1',
            tipo: 'pregunta',
            contenido_md: '¿A qué altura mínima conviene ubicar la caja AF?',
            autor_alias_publico: 'Carlos M.',
            estado_moderacion: 'resuelta',
            recurso: recursoGuia,
          },
        ],
        'marcas-origen': [],
        'colecciones-usuario': [],
      };
      let seq = 10;

      strapiServer = http.createServer(async (req, res) => {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        if (urlObj.pathname === '/_health') {
          res.statusCode = 204;
          return res.end();
        }
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
        res.setHeader('Content-Type', 'application/json');

        const m = urlObj.pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/]+))?$/);
        if (!m) {
          res.statusCode = 404;
          return res.end(JSON.stringify({ data: null }));
        }
        const [, col, id] = m;
        const list = store[col] || [];
        const hyd = (r) => {
          if (col === 'rutas-conocimiento') {
            const ets = store['etapas-ruta']
              .filter((e) => e.ruta === r.documentId)
              .map((e) => ({
                ...e,
                nodos: store['nodos-ruta'].filter((n) => n.etapa === e.documentId),
              }));
            return { ...r, etapas: ets };
          }
          if (col === 'proyectos-usuario') {
            return {
              ...r,
              ruta_conocimiento: store['rutas-conocimiento'].find((rt) => rt.documentId === r.ruta_conocimiento) || null,
              hitos: store['hitos-proyecto'].filter((h) => h.proyecto === r.documentId),
            };
          }
          return { ...r };
        };

        if (req.method === 'GET' && !id) {
          let out = list.map(hyd);
          const recDocEq = urlObj.searchParams.get('filters[recurso][documentId][$eq]');
          if (recDocEq) out = out.filter((x) => x.recurso?.documentId === recDocEq);
          const slugEq = urlObj.searchParams.get('filters[slug][$eq]');
          if (slugEq) out = out.filter((x) => x.slug === slugEq);
          const subEq = urlObj.searchParams.get('filters[subject_key][$eq]');
          if (subEq) out = out.filter((x) => x.subject_key === subEq);
          const portEq = urlObj.searchParams.get('filters[consentimiento_portafolio][$eq]');
          if (portEq === 'true') out = out.filter((x) => x.consentimiento_portafolio === true);
          return res.end(JSON.stringify({ data: out, meta: { pagination: { total: out.length } } }));
        }
        if (req.method === 'GET' && id) {
          const found = list.find((x) => x.documentId === id);
          if (!found) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ data: null }));
          }
          return res.end(JSON.stringify({ data: hyd(found) }));
        }
        if (req.method === 'POST' && !id) {
          const rec = { documentId: `${col.slice(0, 3)}-${++seq}`, ...(body.data || {}) };
          if (!store[col]) store[col] = [];
          store[col].push(rec);
          return res.end(JSON.stringify({ data: hyd(rec) }));
        }
        if (req.method === 'PUT' && id) {
          const found = list.find((x) => x.documentId === id);
          if (!found) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ data: null }));
          }
          Object.assign(found, body.data || {});
          return res.end(JSON.stringify({ data: hyd(found) }));
        }
        res.statusCode = 405;
        return res.end(JSON.stringify({ error: 'method_not_allowed' }));
      });
      await new Promise((r) => strapiServer.listen(0, '127.0.0.1', r));
      const strapiPort = strapiServer.address().port;
      const astroPort = await getFreePort();
      tmpPrivDir = fs.mkdtempSync(join(os.tmpdir(), 'kh12-pw-priv-'));

      astroProc = spawn(process.execPath, [entryPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          HOST: '127.0.0.1',
          PORT: String(astroPort),
          NODE_ENV: 'production',
          APP_URL: `http://127.0.0.1:${astroPort}`,
          STRAPI_URL: `http://127.0.0.1:${strapiPort}`,
          STRAPI_TOKEN: 'pw-token',
          RESERVAS_API_URL: `http://127.0.0.1:${reservasPort}`,
          REDIS_URL: `redis://127.0.0.1:${redisPort}`,
          PRIVATE_FILES_DIR: tmpPrivDir,
          ADMIN_USER: 'pw_admin',
          ADMIN_PASS_HASH: bcrypt.hashSync('PwPass!', 6),
          KH11_CHECKOUT_ENABLED: 'true',
          FORMACION_RESERVAS_HMAC_SECRET: 'pw-kh12-secret',
          RESERVAS_SYNC_TOKEN: 'pw-sync-tok',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      baseUrl = `http://127.0.0.1:${astroPort}`;
      for (let i = 0; i < 60; i += 1) {
        try {
          const r = await fetch(`${baseUrl}/api/health`);
          if (r.status > 0) break;
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 150));
      }

      const executablePath = resolveChromiumPath();
      browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
    });

    after(async () => {
      if (browser) await browser.close().catch(() => {});
      if (astroProc) astroProc.kill('SIGTERM');
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (reservasServer) await new Promise((r) => reservasServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
      if (tmpPrivDir) fs.rmSync(tmpPrivDir, { recursive: true, force: true });
    });

    test('ficha de ruta reconoce recursos previos, cambia tabs, inicia proyecto, persiste estado tienda 2a y aparece en /mi-aprendizaje', async () => {
      const origin = new URL(baseUrl);
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addCookies([
        { name: 'formacion_session', value: 'tok-pw-meli', domain: origin.hostname, path: '/' },
        { name: 'formacion_op_session', value: 'tok-pw-op-meli', domain: origin.hostname, path: '/' },
      ]);
      const page = await ctx.newPage();

      // 1. Verificar Studio Constructor y controles Fase 2B de paquete
      await page.goto(`${baseUrl}/operacion/rutas/implementar-mi-meliponario`, { waitUntil: 'networkidle' });
      const studioHtml = await page.content();
      assert.match(studioHtml, /Implementar mi meliponario/);
      assert.match(studioHtml, /Caja AF Mediana/);
      assert.equal(await page.locator('#pkg-habilitado').isChecked(), true);
      assert.equal(await page.locator('#pkg-descuento').inputValue(), '20');

      // 2. Verificar ficha pública de ruta con usuario autenticado y desglose incremental sin doble cobro
      await page.goto(`${baseUrl}/rutas/implementar-mi-meliponario`, { waitUntil: 'networkidle' });
      const initialHtml = await page.content();
      assert.match(initialHtml, /Ya disponible en tu cuenta/);
      assert.match(initialHtml, /Caja AF Mediana/);
      const pkgText = await page.locator('#route-package-box').innerText();
      assert.match(pkgText, /Ya tienes 1 · Excluido de cobro \(\$0\)/);
      assert.match(pkgText, /120\.000/);

      // 3. Verificar pestaña Clínica y dudas agregada
      await page.click('#tab-clinica');
      assert.equal(await page.locator('#panel-clinica').isVisible(), true);
      assert.match(await page.locator('#panel-clinica').innerText(), /altura mínima/);

      // Volver a Mapa e iniciar la ruta
      await page.click('#tab-mapa');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        page.click('#btn-iniciar-ruta'),
      ]);

      // 4. Actualizar estado autodeclarado del bien físico de tienda (2a) y validar persistencia tras recarga.
      // El estado vive dentro de la ficha modal del nodo (mismo modelo de tarjeta que /explorar).
      await page.click('[data-recurso="n-meli-caja"]');
      const selectLoc = page.locator('#modal-recurso-n-meli-caja select[data-ext-node-select="n-meli-caja"]');
      assert.equal(await selectLoc.count(), 1);
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        selectLoc.selectOption('adquirido'),
      ]);
      await page.click('[data-recurso="n-meli-caja"]');
      assert.equal(
        await page.locator('#modal-recurso-n-meli-caja select[data-ext-node-select="n-meli-caja"]').inputValue(),
        'adquirido',
      );
      // Un <dialog> abierto deja el resto de la página inerte: hay que cerrarlo antes de seguir.
      await page.click('#modal-recurso-n-meli-caja .modal-close');

      // 5. Ejecutar checkout incremental del paquete desde #form-checkout-ruta y verificar snapshot descontado hacia Reservas
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        page.click('#btn-checkout-ruta'),
      ]);
      assert.ok(page.url().includes('/checkout-ok'));
      assert.ok(capturedOrderPayload);
      assert.equal(capturedOrderPayload.kh11_snapshot.total_minor, 12_000_000);
      assert.deepEqual(capturedOrderPayload.items, [{ recurso_slug: 'frm-curso-manejo-meliponario', cantidad_personas: 1 }]);

      // 6. Verificar reflejo persistente en /mi-aprendizaje ("Mis rutas de implementación")
      await page.goto(`${baseUrl}/mi-aprendizaje`, { waitUntil: 'networkidle' });
      const myLearnHtml = await page.content();
      assert.match(myLearnHtml, /Mis rutas de implementación/);
      assert.match(myLearnHtml, /Implementar mi meliponario/);

      await ctx.close();
    });
  },
);
