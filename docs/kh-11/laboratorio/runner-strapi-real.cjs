'use strict';
// Ejecutar únicamente dentro del namespace sin red y DB kh11_reservas_test.
// El token es efímero, sintético y nunca se imprime ni se escribe a disco.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const os = require('node:os');
const { createRequire } = require('node:module');
const path = require('node:path');

const addresses = Object.values(os.networkInterfaces()).flat().filter(Boolean);
assert.ok(addresses.length > 0 && addresses.every((entry) => entry.internal), 'El laboratorio debe tener solo loopback');
assert.equal(process.env.RESERVAS_TEST_DATABASE_URL, 'postgresql://kh11_test@127.0.0.1:15433/kh11_reservas_test');
assert.equal(process.cwd(), '/workspace');
const key = () => randomBytes(24).toString('base64');
Object.assign(process.env, {
  NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true',
  DATABASE_CLIENT: 'postgres', DATABASE_HOST: '127.0.0.1', DATABASE_PORT: '15433',
  DATABASE_NAME: 'kh11_reservas_test', DATABASE_USERNAME: 'kh11_test', DATABASE_PASSWORD: '',
  DATABASE_SSL: 'false', DATABASE_POOL_MIN: '0', DATABASE_POOL_MAX: '10',
  HOST: '127.0.0.1', PORT: '15551', STRAPI_URL: 'http://127.0.0.1:15551',
  APP_KEYS: `${key()},${key()}`, ADMIN_JWT_SECRET: key(), JWT_SECRET: key(),
  API_TOKEN_SALT: key(), TRANSFER_TOKEN_SALT: key(), ENCRYPTION_KEY: key(),
});

async function main() {
  const appDir = '/workspace/strapi';
  const strapiRequire = createRequire(path.join(appDir, 'package.json'));
  const { createStrapi } = strapiRequire('@strapi/strapi');
  let app;
  try {
    app = createStrapi({ appDir, distDir: path.join(appDir, 'dist') });
    app.config.set('admin.secrets.encryptionKey', key());
    await app.load();
    const db = await app.db.connection.raw('SELECT current_database() AS name');
    assert.equal(db.rows[0].name, 'kh11_reservas_test');
    const tokenService = app.service('admin::api-token');
    assert.ok(tokenService);
    const token = await tokenService.create({
      name: 'kh11-regresion-efimero', description: 'Prueba aislada', kind: 'content-api',
      type: 'custom', lifespan: 604800000,
      permissions: ['api::pago.pago.find', 'api::pago.pago.findOne', 'api::pago.pago.create', 'api::pago.pago.update'],
    });
    assert.ok(token && typeof token.accessKey === 'string');
    await app.listen();
    const child = spawn(process.execPath, [
      '--test', '--test-reporter=tap', '--test-timeout=120000',
      '--test-name-pattern=endpoint Astro recupera carreras contra Strapi real',
      'tests/payment-intents-api-postgres.test.mjs',
    ], {
      cwd: '/workspace', stdio: 'inherit',
      env: { ...process.env, RESERVAS_TEST_STRAPI_URL: 'http://127.0.0.1:15551', RESERVAS_TEST_STRAPI_TOKEN: token.accessKey },
    });
    const result = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => resolve({ code, signal }));
    });
    if (result.code !== 0) throw Error(`La prueba de Strapi HTTP terminó con código ${result.code ?? result.signal}`);
    console.log('PASS: carrera contra Strapi HTTP real en laboratorio sintético');
  } finally {
    if (app) await app.destroy();
  }
}
main().catch((error) => { console.error('ERROR de laboratorio:', error.message); process.exitCode = 1; });
