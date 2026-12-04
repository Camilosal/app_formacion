// tests/kh10-roles-reflejo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const marcaSchema = JSON.parse(readFileSync(fileURLToPath(new URL('../strapi/src/api/marca-origen/content-types/marca-origen/schema.json', import.meta.url)), 'utf8'));

test('marca-origen declara el reflejo y su sello de sincronizacion', () => {
  assert.equal(marcaSchema.attributes.aliado_roles.type, 'json');
  assert.deepEqual(marcaSchema.attributes.aliado_roles.default, []);
  assert.equal(marcaSchema.attributes.sincronizado_reservas_roles_at.type, 'datetime');
});

test('sin configuracion de Reservas no hay escritura', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = { ...process.env };
  const redOriginal = globalThis.fetch;
  process.env.RESERVAS_API_URL = '';
  process.env.RESERVAS_SYNC_TOKEN = '';
  globalThis.fetch = async () => { throw new Error('Este test no puede tocar la red'); };
  try {
    assert.deepEqual(await sincronizarRolesAliado(), { actualizados: 0, omitidos: 0, sinConfig: true, error: null });
  } finally {
    globalThis.fetch = redOriginal;
    for (const k of ['RESERVAS_API_URL', 'RESERVAS_SYNC_TOKEN']) {
      if (original[k] === undefined) delete process.env[k]; else process.env[k] = original[k];
    }
  }
});

test('un fallo de red degrada a omitidos y no aborta el lote', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = globalThis.fetch;
  const llamadas = [];
  process.env.RESERVAS_API_URL = 'http://reservas.local';
  process.env.RESERVAS_SYNC_TOKEN = 't';
  globalThis.fetch = async (u, o) => {
    llamadas.push({ u: String(u), token: o?.headers?.['X-Sync-Token'] });
    if (String(u).includes('marcas-origen')) return Response.json({ data: [{ documentId: 'm1', reservas_aliado_id: 'a1' }] });
    throw new Error('caido');
  };
  try {
    const res = await sincronizarRolesAliado();
    assert.equal(res.sinConfig, false);
    assert.equal(res.omitidos, 1);
    assert.equal(res.actualizados, 0);
    assert.equal(res.error, 'caido', 'el motivo del omitido tiene que verse: sin esto un puente sin desplegar se lee como "no habia nada que reflejar"');
  } finally {
    globalThis.fetch = original;
    delete process.env.RESERVAS_API_URL;
    delete process.env.RESERVAS_SYNC_TOKEN;
  }
  assert.ok(llamadas.some((l) => l.u.includes('/api/admin/aliados/roles') && l.token === 't'));
});

test('si la lectura de marcas falla, el reconciliador no lanza y lo dice', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = globalThis.fetch;
  const otrasLlamadas = [];
  process.env.RESERVAS_API_URL = 'http://reservas.local';
  process.env.RESERVAS_SYNC_TOKEN = 't';
  globalThis.fetch = async (u) => {
    if (String(u).includes('marcas-origen')) return new Response('servicio no disponible', { status: 503 });
    otrasLlamadas.push(String(u));
    throw new Error('con las marcas caidas no debe llamarse a nadie');
  };
  try {
    const res = await sincronizarRolesAliado();
    assert.equal(res.sinConfig, false);
    assert.equal(res.actualizados, 0);
    assert.equal(res.omitidos, 0);
    assert.match(String(res.error), /503/, 'el fallo tiene que ser visible: sin error no se distingue "nada que reflejar" de "no pude mirar"');
    assert.deepEqual(otrasLlamadas, [], 'una lectura de marcas caida no escribe ni consulta aliados');
  } finally {
    globalThis.fetch = original;
    delete process.env.RESERVAS_API_URL;
    delete process.env.RESERVAS_SYNC_TOKEN;
  }
});

test('el lote feliz filtra con $notNull, escribe una vez y solo guarda claves del catalogo', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = globalThis.fetch;
  const llamadas = [];
  process.env.RESERVAS_API_URL = 'http://reservas.local';
  process.env.RESERVAS_SYNC_TOKEN = 't';
  globalThis.fetch = async (u, o) => {
    const url = decodeURIComponent(String(u));
    llamadas.push({ url, metodo: o?.method, cuerpo: o?.body });
    if (o?.method === 'PUT') return Response.json({ data: {} });
    if (url.includes('marcas-origen')) return Response.json({ data: [{ documentId: 'm1', reservas_aliado_id: 'a1', aliado_roles: [] }] });
    if (url.includes('/api/admin/aliados/roles')) return Response.json({ ok: true, aliado: 'a1', roles: ['titular', 'inexistente'] });
    throw new Error('llamada inesperada');
  };
  try {
    const res = await sincronizarRolesAliado();
    assert.match(llamadas[0].url, /filters\[reservas_aliado_id\]\[\$notNull\]=true/, 'con $ne:null appendQueryParams (:33) descarta el filtro y vienen TODAS las marcas: las desvinculadas quedarian con aliado_roles []');
    const escritura = llamadas.find((l) => l.metodo === 'PUT');
    assert.ok(escritura, 'un rol nuevo tiene que escribirse');
    assert.match(escritura.url, /\/api\/marcas-origen\/m1$/, 'la escritura va al documentId de la marca');
    const data = JSON.parse(escritura.cuerpo).data;
    assert.deepEqual(data.aliado_roles, ['titular'], 'normalizarRoles filtra: inexistente no entra al reflejo');
    assert.match(data.sincronizado_reservas_roles_at, /^\d{4}-\d{2}-\d{2}T\d{2}:/, 'el sello es fecha-hora ISO');
    assert.equal(res.actualizados, 1);
    assert.equal(res.omitidos, 0);
    assert.equal(res.error, null);
  } finally {
    globalThis.fetch = original;
    delete process.env.RESERVAS_API_URL;
    delete process.env.RESERVAS_SYNC_TOKEN;
  }
});

test('un 500 del endpoint de roles se cuenta como omitido y se ve en error', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = globalThis.fetch;
  const llamadas = [];
  process.env.RESERVAS_API_URL = 'http://reservas.local';
  process.env.RESERVAS_SYNC_TOKEN = 't';
  globalThis.fetch = async (u, o) => {
    llamadas.push({ url: String(u), metodo: o?.method });
    if (o?.method !== 'PUT' && String(u).includes('marcas-origen')) return Response.json({ data: [{ documentId: 'm2', reservas_aliado_id: 'a2', aliado_roles: [] }] });
    return new Response('no', { status: 500 });
  };
  try {
    const res = await sincronizarRolesAliado();
    assert.equal(res.actualizados, 0);
    assert.equal(res.omitidos, 1);
    assert.equal(res.error, 'HTTP 500', 'sin la rama !res.ok el cuerpo no-JSON daria un mensaje de parseo, no el estado real');
    assert.ok(!llamadas.some((l) => l.metodo === 'PUT'), 'un 500 nunca escribe');
  } finally {
    globalThis.fetch = original;
    delete process.env.RESERVAS_API_URL;
    delete process.env.RESERVAS_SYNC_TOKEN;
  }
});
