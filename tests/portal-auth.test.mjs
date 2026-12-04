import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { signSsoPayload } from '../src/lib/hmac.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function createFakeRedis() {
  const store = new Map();
  return {
    async set(key, val, ...args) {
      if (args.includes('NX') && store.has(key)) return null;
      store.set(key, String(val));
      return 'OK';
    },
    async get(key) {
      return store.get(key) ?? null;
    },
    async getdel(key) {
      const val = store.get(key) ?? null;
      store.delete(key);
      return val;
    },
    async del(key) {
      return store.delete(key) ? 1 : 0;
    },
    async ping() {
      return 'PONG';
    },
  };
}

test('Magic Link es de un solo uso y SSO HMAC rechaza replay', async () => {
  const { createServer: createViteServer } = await import(pathToFileURL(join(appRoot, 'node_modules/vite/dist/node/index.js')));
  const fakeRedis = createFakeRedis();
  const estudiantes = [];
  const strapiServer = createHttpServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/api/estudiantes') {
      const email = (url.searchParams.get('filters[email][$eqi]') || '').toLowerCase();
      const match = estudiantes.filter((e) => e.email === email);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: match }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/estudiantes') {
      let raw = '';
      for await (const ch of req) raw += ch;
      const body = JSON.parse(raw).data;
      const doc = { documentId: `est_${estudiantes.length + 1}`, ...body };
      estudiantes.push(doc);
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: doc }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => strapiServer.listen(0, '127.0.0.1', resolve));
  const port = strapiServer.address().port;

  process.env.STRAPI_URL = `http://127.0.0.1:${port}`;
  process.env.STRAPI_TOKEN = 'test-token';
  process.env.APP_URL = 'https://formacion.iwage.co';
  process.env.FORMACION_RESERVAS_SSO_SECRET = 'sso-secret-test-reservas';

  const vite = await createViteServer({
    root: appRoot,
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const redisMod = await vite.ssrLoadModule('/src/lib/redis.ts');
    const authMod = await vite.ssrLoadModule('/src/lib/portal-auth.ts');

    // Inyectar fake redis en el singleton mediante monkeypatch de getRedis si es necesario,
    // o probando mediante proxy si redis no conecta; aquí usamos el módulo redis real si el test
    // reemplaza el cliente interno? Mejor verificar si getRedis devuelve objeto y reemplazar métodos en instancia.
    const redis = redisMod.getRedis();
    if (redis) {
      Object.assign(redis, fakeRedis);
    }

    const { token } = await authMod.createMagicLinkToken({
      email: 'alumno@iwage.co',
      nombre: 'Alumno Prueba',
      redirectTo: '/mi-aprendizaje',
    });

    const first = await authMod.consumeMagicLinkToken(token);
    assert.equal(first.ok, true);
    assert.ok(first.sessionToken);

    const second = await authMod.consumeMagicLinkToken(token);
    assert.equal(second.ok, false);
    assert.equal(second.reason, 'expired_or_used');

    const { payload, sig } = signSsoPayload({
      secret: 'sso-secret-test-reservas',
      payload: {
        email: 'cliente@reservas.co',
        nombre: 'Cliente Reservas',
        nonce: 'nonce-unico-9999',
        source: 'reservas',
        reservasClienteId: 'cli_123',
        exp: Math.floor(Date.now() / 1000) + 60,
      },
    });

    const sso1 = await authMod.consumeSsoLogin({ source: 'reservas', encodedPayload: payload, signature: sig });
    assert.equal(sso1.ok, true);
    assert.ok(sso1.sessionToken);

    const ssoReplay = await authMod.consumeSsoLogin({ source: 'reservas', encodedPayload: payload, signature: sig });
    assert.equal(ssoReplay.ok, false);
    assert.equal(ssoReplay.reason, 'sso_replay_detected');

    process.env.FORMACION_BIOCORRAL_SSO_SECRET = 'biocorral-test-secret';
    const fieldSso = signSsoPayload({
      secret: process.env.FORMACION_BIOCORRAL_SSO_SECRET,
      payload: {
        email: 'campo@ejemplo.com',
        nonce: 'nonce-biocorral-1',
        source: 'biocorral',
        biocorralUserId: 'field-user',
        exp: Math.floor(Date.now() / 1000) + 60,
      },
    });
    const signedLogin = { encodedPayload: fieldSso.payload, signature: fieldSso.sig };
    assert.equal((await authMod.consumeSsoLogin({ source: 'biocorral', ...signedLogin })).ok, true);
    assert.equal(estudiantes.find((row) => row.email === 'campo@ejemplo.com').iwagranja_user_id, 'field-user');
    const crossAliasReplay = await authMod.consumeSsoLogin({ source: 'iwagranja', ...signedLogin });
    assert.equal(crossAliasReplay.reason, 'sso_replay_detected');
  } finally {
    await vite.close();
    strapiServer.close();
  }
});
