'use strict';
// Solo para red sin interfaces externas y base sintética kh11_formacion_test.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const ifaces = Object.values(os.networkInterfaces()).flat().filter(Boolean);
assert.ok(ifaces.length && ifaces.every((i) => i.internal), 'El laboratorio debe tener solo loopback');
assert.equal(process.env.KH11_LAB_DATABASE, 'kh11_formacion_test');
assert.equal(process.cwd(), '/workspace');
const key = () => crypto.randomBytes(24).toString('base64');
const realReservas = process.env.KH11_LAB_REAL_RESERVAS === 'si';
const hmacSecret = process.env.KH11_LAB_HMAC || key();
const ssoSecret = process.env.KH11_LAB_SSO || key();
const syncSecret = process.env.KH11_LAB_SYNC || key();
const reservasUrl = realReservas ? 'http://127.0.0.1:15626' : 'http://127.0.0.1:18025/reservas';
Object.assign(process.env, {
  NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true',
  DATABASE_CLIENT: 'postgres', DATABASE_HOST: '127.0.0.1', DATABASE_PORT: '15432',
  DATABASE_NAME: 'kh11_formacion_test', DATABASE_USERNAME: 'kh11_test', DATABASE_PASSWORD: '',
  DATABASE_SSL: 'false', DATABASE_POOL_MIN: '0', DATABASE_POOL_MAX: '10',
  HOST: '127.0.0.1', PORT: '15552', APP_URL: 'http://127.0.0.1:15552',
  APP_KEYS: `${key()},${key()}`, ADMIN_JWT_SECRET: key(), JWT_SECRET: key(),
  API_TOKEN_SALT: key(), TRANSFER_TOKEN_SALT: key(), ENCRYPTION_KEY: key(),
  FORMACION_CACHE_SECRET: key(), FORMACION_RESERVAS_HMAC_SECRET: hmacSecret,
  FORMACION_RESERVAS_SSO_SECRET: ssoSecret,
  RESERVAS_API_URL: reservasUrl, RESERVAS_SYNC_TOKEN: syncSecret,
});

async function waitHttp(url) {
  for (let i = 0; i < 80; i++) {
    try { const res = await fetch(url); if (res.ok) return res; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw Error(`El servicio sintético no respondió: ${new URL(url).pathname}`);
}
function childNode(file, env, logPath) {
  const fd = fs.openSync(logPath, 'w', 0o600);
  const child = spawn(process.execPath, [file], { cwd: '/workspace', env, stdio: ['ignore', fd, fd] });
  fs.closeSync(fd);
  return child;
}
function closeChild(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('exit', resolve); child.kill('SIGTERM');
    setTimeout(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); resolve(); }, 3000).unref();
  });
}

async function main() {
  const appDir = '/app';
  const { createStrapi } = createRequire(path.join(appDir, 'package.json'))('@strapi/strapi');
  let app, sink, front;
  try {
    app = await createStrapi({ appDir, distDir: '/app/dist' }).load();
    const db = await app.db.connection.raw('SELECT current_database() AS name');
    assert.equal(db.rows[0].name, 'kh11_formacion_test');
    const token = await app.service('admin::api-token').create({
      name: 'kh11-formacion-efimero', description: 'Fixture aislado', kind: 'content-api',
      type: 'full-access', lifespan: 604800000,
    });
    assert.ok(token.accessKey);
    await app.listen();

    const brand = await app.documents('api::marca-origen.marca-origen').create({
      data: { nombre: 'Marca sintética', slug: 'iwage_granja', activa: true, tipo_marca: 'hub' }, status: 'published',
    });
    const resource = await app.documents('api::recurso-conocimiento.recurso-conocimiento').create({
      data: { titulo: 'Guía sintética', slug: 'kh11-guia-sintetica', tipo_recurso: 'guia',
        modalidad_entrega: 'descargable', licencia_tipo: 'abierta_cc_by', estado_editorial: 'publicado',
        estado_produccion: 'publicado', marca: brand.documentId }, status: 'published',
    });
    const version = await app.documents('api::version-recurso.version-recurso').create({
      data: { recurso: resource.documentId, semver: '1.0.0', estado: 'publicada', es_vigente: true },
    });
    const file = Buffer.from('%PDF-1.4\nKH11-SINTETICO\n%%EOF\n');
    fs.mkdirSync('/tmp/kh11-private/recursos', { recursive: true });
    fs.writeFileSync('/tmp/kh11-private/recursos/guia.pdf', file);
    await app.documents('api::activo-conocimiento.activo-conocimiento').create({
      data: { asset_key: 'kh11-asset-sintetico', version: version.documentId, titulo: 'Archivo sintético',
        formato: 'pdf', rol_entregable: 'obligatorio', visibilidad: 'solo_grant', storage_driver: 'private_fs',
        ruta_privada: 'recursos/guia.pdf', nombre_archivo: 'guia.pdf', mime_type: 'application/pdf',
        tamano_bytes: file.length, sha256: crypto.createHash('sha256').update(file).digest('hex'), activo: true },
    });
    await app.documents('api::oferta-comercial.oferta-comercial').create({
      data: { codigo: 'KH11-OF-SINTETICA', titulo: 'Oferta sintética', recurso: resource.documentId,
        es_gratuita: true, precio_cop: 0, moneda: 'COP', disponibilidad_comercial: 'disponible', version_scope: 'fixed_version' },
    });

    sink = childNode('/workspace/scripts/staging-sink.mjs', { ...process.env,
      SINK_HTTP_PORT: '18025', SINK_SMTP_PORT: '11025', SINK_STATE_FILE: '/tmp/kh11-sink-state.json',
    }, '/tmp/kh11-sink.log');
    await waitHttp('http://127.0.0.1:18025/health');
    front = childNode('/workspace/dist/server/entry.mjs', { ...process.env,
      NODE_ENV: 'production', APP_ENV: 'staging', HOST: '127.0.0.1', PORT: '15600',
      APP_URL: 'http://127.0.0.1:15600', STRAPI_URL: 'http://127.0.0.1:15552', STRAPI_TOKEN: token.accessKey,
      REDIS_URL: 'redis://127.0.0.1:16379', PRIVATE_FILES_DIR: '/tmp/kh11-private',
      FORMACION_RESERVAS_HMAC_SECRET: hmacSecret, FORMACION_RESERVAS_SSO_SECRET: ssoSecret,
      RESERVAS_API_URL: reservasUrl, RESERVAS_PUBLIC_URL: realReservas ? reservasUrl : 'http://127.0.0.1:18025',
      RESERVAS_SYNC_TOKEN: syncSecret, ADMIN_USER: 'kh11-operador', ADMIN_PASS: 'clave-solo-fixture',
      PORTAL_COOKIE_NAME: 'formacion_staging_session', ADMIN_COOKIE_NAME: 'formacion_staging_op_session',
      SMTP_HOST: '127.0.0.1', SMTP_PORT: '11025', SMTP_USER: 'fixture', SMTP_PASS: 'fixture', SMTP_IGNORE_TLS: 'true',
      SMTP_FROM: 'fixture@kh11.invalid', N8N_FORMACION_WEBHOOK_URL: 'http://127.0.0.1:18025/n8n/webhook',
    }, '/tmp/kh11-front.log');
    const health = await (await waitHttp('http://127.0.0.1:15600/api/health')).json();
    assert.equal(health.strapi, true); assert.equal(health.redis, true);
    console.log('PASS: Formación Astro, Strapi y Redis sintéticos conectados');

    const anon = await fetch('http://127.0.0.1:15600/api/assets/kh11-asset-sintetico/download');
    assert.equal(anon.status, 401);
    const { signSsoPayload, signCanonicalRequest } = await import(pathToFileURL('/workspace/src/lib/hmac.mjs').href);
    const email = 'alumno-sintetico@kh11.invalid';
    let clienteId = 'cliente-sintetico';
    if (realReservas) {
      const ensured = await fetch(`${reservasUrl}/api/clientes/asegurar-formacion`, { method: 'POST',
        headers: { 'content-type': 'application/json', 'x-sync-token': syncSecret },
        body: JSON.stringify({ email, nombre: 'Alumno sintético', origen: 'iwage' }) });
      const data = await ensured.json();
      assert.equal(ensured.status, 200, `Identidad sintética HTTP ${ensured.status}: ${String(data.error || '').slice(0, 250)}`); assert.ok(data.clienteId); clienteId = data.clienteId;
      console.log('PASS: identidad sintética creada en Reservas real');
    }
    const signed = signSsoPayload({ secret: ssoSecret, payload: { email, nombre: 'Alumno sintético',
      nonce: crypto.randomUUID(), source: 'reservas', reservasClienteId: clienteId,
      exp: Math.floor(Date.now() / 1000) + 60 } });
    const sso = await fetch(`http://127.0.0.1:15600/auth/sso?source=reservas&payload=${signed.payload}&sig=${signed.sig}`, { redirect: 'manual' });
    assert.equal(sso.status, 302);
    const cookie = (sso.headers.get('set-cookie') || '').match(/formacion_staging_session=[^;]+/)?.[0];
    assert.ok(cookie);
    console.log('PASS: SSO sintético y descarga anónima denegada');

    const acquire = await fetch('http://127.0.0.1:15600/api/recursos/adquirir-gratis', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ recursoSlug: 'kh11-guia-sintetica', offerCode: 'KH11-OF-SINTETICA' }),
    });
    const acquired = await acquire.json();
    assert.equal(acquire.status, 200, `Adquisición sintética HTTP ${acquire.status} code=${acquired.code || ''}`);
    assert.ok(acquired.ok && acquired.grantCodigo);
    const download = await fetch('http://127.0.0.1:15600/api/assets/kh11-asset-sintetico/download', { headers: { cookie } });
    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), file);
    console.log('PASS: adquisición gratuita y descarga autorizada íntegra');

    const endpoint = '/api/integrations/reservas/access-grant';
    const payload = JSON.stringify({ eventId: 'kh11-revocar-sintetico', eventType: 'grant.revoked', origen: 'admin',
      origenActivacion: 'gratis', reference: 'FREE-kh11-guia-sintetica', offerCode: 'KH11-OF-SINTETICA',
      recursos: [{ recursoSlug: 'kh11-guia-sintetica', offerCode: 'KH11-OF-SINTETICA' }],
      cliente: { email, nombre: 'Alumno sintético', reservasClienteId: clienteId } });
    const signature = signCanonicalRequest({ secret: hmacSecret, method: 'POST', pathAndQuery: endpoint, rawBody: payload });
    const revoked = await fetch(`http://127.0.0.1:15600${endpoint}`, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-formacion-timestamp': signature.timestamp, 'x-formacion-signature': signature.signature }, body: payload });
    const revokedBody = await revoked.json();
    assert.equal(revoked.status, 200); assert.equal(revokedBody.enrollmentStatus, 'revoked');
    const denied = await fetch('http://127.0.0.1:15600/api/assets/kh11-asset-sintetico/download', { headers: { cookie } });
    assert.equal(denied.status, 403);
    console.log('PASS: revocación firmada y descarga posterior denegada');

    if (realReservas) {
      const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      const event = await app.documents('api::recurso-conocimiento.recurso-conocimiento').create({
        data: { titulo: 'Taller sintético', slug: 'kh11-taller-sintetico', tipo_recurso: 'taller',
          modalidad_entrega: 'presencial', licencia_tipo: 'abierta_cc_by', estado_editorial: 'publicado',
          estado_produccion: 'publicado', marca: brand.documentId }, status: 'published',
      });
      await app.documents('api::version-recurso.version-recurso').create({
        data: { recurso: event.documentId, semver: '1.0.0', estado: 'publicada', es_vigente: true },
      });
      const edition = await app.documents('api::edicion-cohorte.edicion-cohorte').create({
        data: { codigo: 'KH11-ED-SINTETICA', titulo: 'Edición sintética', recurso: event.documentId,
          fecha_inicio: `${day}T14:00:00.000Z`, fecha_fin: `${day}T15:00:00.000Z`, cupo_maximo: 2,
          reservas_recurso_slug: 'kh11-taller-operativo', estado: 'abierta', tipo_evento: 'taller', modalidad: 'presencial' },
        status: 'published',
      });
      await app.documents('api::oferta-comercial.oferta-comercial').create({
        data: { codigo: 'KH11-OF-TALLER', titulo: 'Oferta taller sintético', recurso: event.documentId, edicion: edition.documentId,
          es_gratuita: true, precio_cop: 0, moneda: 'COP', disponibilidad_comercial: 'disponible', version_scope: 'fixed_version',
          reservas_recurso_slug: 'kh11-taller-operativo' },
      });
      const synced = await fetch(`${reservasUrl}/api/admin/recursos/sync`, { method: 'POST',
        headers: { 'content-type': 'application/json', 'x-sync-token': syncSecret },
        body: JSON.stringify({ nombre: 'Taller sintético', slug: 'kh11-taller-operativo', tipo: 'taller', origen: 'iwage_granja',
          origen_slug: 'kh11-taller-operativo', requiere_pago: false, moneda: 'COP', capacidad_maxima: 2,
          duracion_minutos: 60, tipo_disponibilidad: 'slot_horario', activo: true, estado_publicacion: 'publicado',
          config_disponibilidad: { dias_semana: [1,2,3,4,5,6,7], hora_apertura: '09:00', hora_cierre: '10:00',
            duracion_slot_minutos: 60, intervalo_entre_slots_minutos: 0, capacidad_por_slot: 2,
            anticipacion_minima_horas: 0, max_reservas_por_cliente: 1, fecha_desde: day, fecha_hasta: day, bloqueos: [] },
          metadata: { formacion_recurso_id: event.documentId, formacion_recurso_slug: 'kh11-taller-sintetico',
            formacion_offer_code: 'KH11-OF-TALLER', formacion_edicion_id: edition.documentId,
            formacion_edicion_codigo: 'KH11-ED-SINTETICA', formacion_release_ready: true,
            formacion_disponibilidad_comercial: 'disponible' } }) });
      const syncBody = await synced.json();
      assert.ok(synced.ok, `Sync real HTTP ${synced.status}`);
      assert.ok(Number(syncBody.slots_generados) > 0, 'La sincronización no generó franja sintética');
      const availability = await fetch(`http://127.0.0.1:15600/api/checkout/disponibilidad?recurso=kh11-taller-operativo&edicion=KH11-ED-SINTETICA`);
      const availabilityBody = await availability.json(); assert.equal(availability.status, 200);
      const slot = availabilityBody.slots?.[0]; assert.ok(slot?.documentId, 'No se encontró franja sintética');
      const booking = await fetch('http://127.0.0.1:15600/api/recursos/adquirir-gratis', { method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ recursoSlug: 'kh11-taller-sintetico', offerCode: 'KH11-OF-TALLER',
          edicionCodigo: 'KH11-ED-SINTETICA', disponibilidadId: slot.documentId }) });
      const booked = await booking.json();
      assert.equal(booking.status, 200, `Reserva sintética HTTP ${booking.status} code=${booked.code || ''}`);
      assert.ok(booked.grantCodigo && booked.reservaCodigo, 'No se confirmó reserva real y concesión');
      console.log('PASS: disponibilidad y reserva presencial entre ambas aplicaciones reales');

      const login = await fetch('http://127.0.0.1:15600/api/operacion/login', { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'kh11-operador', pass: 'clave-solo-fixture' }) });
      assert.equal(login.status, 200);
      const opCookie = (login.headers.get('set-cookie') || '').match(/formacion_staging_op_session=[^;]+/)?.[0]; assert.ok(opCookie);
      const checkin = () => fetch('http://127.0.0.1:15600/api/operacion/asistencia/checkin', { method: 'POST',
        headers: { 'content-type': 'application/json', cookie: opCookie }, body: JSON.stringify({ codigo: booked.grantCodigo }) });
      const firstCheck = await checkin(); const firstBody = await firstCheck.json();
      assert.equal(firstCheck.status, 200); assert.equal(firstBody.alreadyChecked, false);
      const nextCheck = await checkin(); const nextBody = await nextCheck.json();
      assert.equal(nextCheck.status, 200); assert.equal(nextBody.alreadyChecked, true);
      console.log('PASS: check-in presencial sintético e idempotente');
    }
  } finally {
    await closeChild(front); await closeChild(sink); if (app) await app.destroy();
  }
}
main().catch((error) => { console.error('ERROR de laboratorio:', error.message); process.exitCode = 1; });
