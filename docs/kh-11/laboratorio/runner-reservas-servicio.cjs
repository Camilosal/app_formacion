'use strict';
// Servicio exclusivamente sintético: solo loopback y PostgreSQL kh11_reservas_test.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const ifaces = Object.values(os.networkInterfaces()).flat().filter(Boolean);
assert.ok(ifaces.length && ifaces.every((i) => i.internal));
assert.equal(process.env.KH11_LAB_DATABASE, 'kh11_reservas_test');
assert.ok(process.env.KH11_LAB_HMAC && process.env.KH11_LAB_SSO && process.env.KH11_LAB_SYNC);
const key = () => crypto.randomBytes(24).toString('base64');
Object.assign(process.env, { NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true',
  DATABASE_CLIENT: 'postgres', DATABASE_HOST: '127.0.0.1', DATABASE_PORT: '15433',
  DATABASE_NAME: 'kh11_reservas_test', DATABASE_USERNAME: 'kh11_test', DATABASE_PASSWORD: '',
  DATABASE_SSL: 'false', DATABASE_POOL_MIN: '0', DATABASE_POOL_MAX: '10',
  HOST: '127.0.0.1', PORT: '15551', STRAPI_URL: 'http://127.0.0.1:15551',
  APP_KEYS: `${key()},${key()}`, ADMIN_JWT_SECRET: key(), JWT_SECRET: key(), API_TOKEN_SALT: key(),
  TRANSFER_TOKEN_SALT: key(), ENCRYPTION_KEY: key(),
});
async function waitHttp(url) {
  for (let i=0;i<80;i++) { try { const r=await fetch(url); if (r.status<500) return; } catch {} await new Promise(r=>setTimeout(r,500)); }
  throw Error('Reservas Astro sintético no respondió');
}
async function main() {
  const appDir='/workspace/strapi'; const {createStrapi}=createRequire(path.join(appDir,'package.json'))('@strapi/strapi');
  let app,web;
  async function cleanup() {
    if (web && web.exitCode===null && web.signalCode===null) { web.kill('SIGTERM'); await new Promise(r=>{web.once('exit',r);setTimeout(r,2000).unref();}); }
    if(app) await app.destroy();
  }
  try {
    app=createStrapi({appDir,distDir:path.join(appDir,'dist')}); app.config.set('admin.secrets.encryptionKey',key()); await app.load();
    const db=await app.db.connection.raw('SELECT current_database() AS name'); assert.equal(db.rows[0].name,'kh11_reservas_test');
    const token=await app.service('admin::api-token').create({name:'kh11-reservas-efimero',description:'Prueba aislada',kind:'content-api',type:'full-access',lifespan:604800000});
    assert.ok(token.accessKey); await app.listen();
    const fd=fs.openSync('/tmp/kh11-reservas-web.log','w',0o600);
    web=spawn(process.execPath,['/workspace/dist/server/entry.mjs'],{cwd:'/workspace',stdio:['ignore',fd,fd],env:{...process.env,
      NODE_ENV:'production', HOST:'127.0.0.1', PORT:'15626', APP_URL:'http://127.0.0.1:15626',
      STRAPI_URL:'http://127.0.0.1:15551', STRAPI_TOKEN:token.accessKey, REDIS_URL:'redis://127.0.0.1:16380',
      SYNC_TOKEN:process.env.KH11_LAB_SYNC, RESERVAS_SYNC_TOKEN:process.env.KH11_LAB_SYNC,
      FORMACION_API_URL:'http://127.0.0.1:15600', FORMACION_PUBLIC_URL:'http://127.0.0.1:15600',
      FORMACION_RESERVAS_HMAC_SECRET:process.env.KH11_LAB_HMAC, FORMACION_RESERVAS_SSO_SECRET:process.env.KH11_LAB_SSO,
      WOMPI_ONLINE_ENABLED:'false', N8N_RESERVA_WEBHOOK_URL:'http://127.0.0.1:18025/n8n/webhook',
    }}); fs.closeSync(fd);
    await waitHttp('http://127.0.0.1:15626/');
    console.log('READY-KH11-RESERVAS');
    await new Promise((resolve,reject)=>{ process.once('SIGTERM',resolve); process.once('SIGINT',resolve); web.once('exit',(code)=>reject(Error(`Reservas Astro terminó (${code})`))); });
  } finally { await cleanup(); }
}
main().catch(e=>{console.error('ERROR de laboratorio:',e.message);process.exitCode=1;});
