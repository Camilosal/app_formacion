'use strict';

// Este proceso solo puede iniciarse dentro del namespace sin red del staging.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');

const interfaces = Object.values(os.networkInterfaces()).flat().filter(Boolean);
assert.ok(interfaces.length && interfaces.every((item) => item.internal), 'Se requiere una red solo de loopback');
assert.equal(process.env.KH11_LAB_DATABASE, 'kh11_formacion_test');
assert.ok(process.env.KH11_LAB_HMAC && process.env.KH11_LAB_SSO && process.env.KH11_LAB_SYNC && process.env.KH11_LAB_ADMIN_PASS);
const key = () => crypto.randomBytes(24).toString('base64');
Object.assign(process.env, {
  NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true',
  DATABASE_CLIENT: 'postgres', DATABASE_HOST: '127.0.0.1', DATABASE_PORT: '15432',
  DATABASE_NAME: 'kh11_formacion_test', DATABASE_USERNAME: 'kh11_test', DATABASE_PASSWORD: '',
  DATABASE_SSL: 'false', DATABASE_POOL_MIN: '0', DATABASE_POOL_MAX: '10',
  HOST: '127.0.0.1', PORT: '15552', APP_URL: 'http://127.0.0.1:4338',
  APP_KEYS: `${key()},${key()}`, ADMIN_JWT_SECRET: key(), JWT_SECRET: key(), API_TOKEN_SALT: key(),
  TRANSFER_TOKEN_SALT: key(), ENCRYPTION_KEY: key(), FORMACION_CACHE_SECRET: key(),
  FORMACION_RESERVAS_HMAC_SECRET: process.env.KH11_LAB_HMAC,
  FORMACION_RESERVAS_SSO_SECRET: process.env.KH11_LAB_SSO,
  RESERVAS_API_URL: 'http://127.0.0.1:15626', RESERVAS_SYNC_TOKEN: process.env.KH11_LAB_SYNC,
});

function childNode(file, env, logPath) {
  const fd = fs.openSync(logPath, 'w', 0o600);
  const child = spawn(process.execPath, [file], { cwd: '/workspace', env, stdio: ['ignore', fd, fd] });
  fs.closeSync(fd);
  return child;
}
async function closeChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolve) => { child.once('exit', resolve); setTimeout(resolve, 3000).unref(); });
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}
async function waitHttp(url) {
  for (let i = 0; i < 100; i++) {
    try { const response = await fetch(url); if (response.ok) return response; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw Error('Formación no respondió en el staging');
}

async function seedSyntheticExample(app) {
  const brand = await app.documents('api::marca-origen.marca-origen').create({
    data: { nombre: 'Marca de prueba', slug: 'iwage_granja', activa: true, tipo_marca: 'hub' }, status: 'published',
  });
  const resource = await app.documents('api::recurso-conocimiento.recurso-conocimiento').create({
    data: { titulo: 'Guía de prueba KH-11', slug: 'kh11-guia-sintetica', tipo_recurso: 'guia',
      modalidad_entrega: 'descargable', licencia_tipo: 'abierta_cc_by', estado_editorial: 'publicado',
      estado_produccion: 'publicado', marca: brand.documentId }, status: 'published',
  });
  const version = await app.documents('api::version-recurso.version-recurso').create({
    data: { recurso: resource.documentId, semver: '1.0.0', estado: 'publicada', es_vigente: true },
  });
  const { PDFDocument, StandardFonts } = createRequire('/workspace/package.json')('pdf-lib');
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([300, 200]);
  page.drawText('Documento de prueba KH-11', { x: 30, y: 120, size: 14, font: await pdf.embedFont(StandardFonts.Helvetica) });
  const file = Buffer.from(await pdf.save());
  fs.mkdirSync('/tmp/kh11-private/recursos', { recursive: true });
  fs.writeFileSync('/tmp/kh11-private/recursos/guia.pdf', file, { mode: 0o600 });
  await app.documents('api::activo-conocimiento.activo-conocimiento').create({
    data: { asset_key: 'kh11-asset-sintetico', version: version.documentId, titulo: 'Archivo de prueba',
      formato: 'pdf', rol_entregable: 'obligatorio', visibilidad: 'solo_grant', storage_driver: 'private_fs',
      ruta_privada: 'recursos/guia.pdf', nombre_archivo: 'guia.pdf', mime_type: 'application/pdf',
      tamano_bytes: file.length, sha256: crypto.createHash('sha256').update(file).digest('hex'), activo: true },
  });
  await app.documents('api::oferta-comercial.oferta-comercial').create({
    data: { codigo: 'KH11-OF-SINTETICA', titulo: 'Oferta de prueba', recurso: resource.documentId,
      es_gratuita: true, precio_cop: 0, moneda: 'COP', disponibilidad_comercial: 'disponible', version_scope: 'fixed_version' },
  });
}

async function main() {
  const appDir = '/workspace/strapi';
  const { createStrapi } = createRequire(path.join(appDir, 'package.json'))('@strapi/strapi');
  let app;
  let sink;
  let front;
  try {
    app = await createStrapi({ appDir, distDir: path.join(appDir, 'dist') }).load();
    const db = await app.db.connection.raw('SELECT current_database() AS name');
    assert.equal(db.rows[0].name, 'kh11_formacion_test');
    const token = await app.service('admin::api-token').create({
      name: 'kh11-staging-formacion', description: 'Solo datos sintéticos', kind: 'content-api',
      type: 'full-access', lifespan: 604800000,
    });
    assert.ok(token.accessKey);
    await app.listen();
    await seedSyntheticExample(app);
    sink = childNode('/workspace/scripts/staging-sink.mjs', {
      ...process.env, SINK_HTTP_PORT: '18025', SINK_SMTP_PORT: '11025', SINK_STATE_FILE: '/tmp/kh11-sink-state.json',
    }, '/tmp/kh11-sink.log');
    await waitHttp('http://127.0.0.1:18025/health');
    front = childNode('/workspace/dist/server/entry.mjs', {
      ...process.env, NODE_ENV: 'production', APP_ENV: 'staging', HOST: '127.0.0.1', PORT: '15600',
      APP_URL: 'http://127.0.0.1:4338', STRAPI_URL: 'http://127.0.0.1:15552', STRAPI_TOKEN: token.accessKey,
      // Estado EXPLÍCITO del flag de publicación del lector (runbook KH-13 §3.3: apagado por defecto,
      // y el BFF solo lo considera activo si vale exactamente 'true'). Se hereda del entorno del
      // contenedor si está declarado —así el `printenv` que lee la puerta y el valor con el que corre
      // el proceso no pueden discrepar— y si falta se fija 'false', que es el default de `.env.example`.
      KH13_EDITORIAL_PUBLIC_ENABLED: process.env.KH13_EDITORIAL_PUBLIC_ENABLED ?? 'false',
      REDIS_URL: 'redis://127.0.0.1:16379', REDIS_KEY_PREFIX: 'kh11_staging:', PRIVATE_FILES_DIR: '/tmp/kh11-private',
      RESERVAS_API_URL: 'http://127.0.0.1:15626', RESERVAS_PUBLIC_URL: 'http://127.0.0.1:4339',
      RESERVAS_SYNC_TOKEN: process.env.KH11_LAB_SYNC, ADMIN_USER: 'kh11-operador', ADMIN_PASS: process.env.KH11_LAB_ADMIN_PASS,
      ADMIN_PASS_HASH: '', PORTAL_COOKIE_NAME: 'kh11_staging_session', ADMIN_COOKIE_NAME: 'kh11_staging_op_session',
      SMTP_HOST: '127.0.0.1', SMTP_PORT: '11025', SMTP_USER: 'staging', SMTP_PASS: 'staging', SMTP_IGNORE_TLS: 'true',
      SMTP_FROM: 'staging@kh11.invalid', N8N_FORMACION_WEBHOOK_URL: 'http://127.0.0.1:18025/n8n/webhook',
    }, '/tmp/kh11-front.log');
    const health = await (await waitHttp('http://127.0.0.1:15600/api/health')).json();
    assert.equal(health.strapi, true);
    assert.equal(health.redis, true);
    console.log('READY-KH11-FORMACION');
    await new Promise((resolve, reject) => {
      process.once('SIGTERM', resolve);
      process.once('SIGINT', resolve);
      front.once('exit', (code) => reject(Error(`Formación terminó (${code})`)));
      sink.once('exit', (code) => reject(Error(`El receptor de pruebas terminó (${code})`)));
    });
  } finally {
    await closeChild(front);
    await closeChild(sink);
    if (app) await app.destroy();
  }
}

main().catch((error) => { console.error('ERROR de staging:', error.message); process.exitCode = 1; });
