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

test('un fallo de red degrada a omitidos y deja la razon en error', async () => {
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
    assert.match(llamadas[0].url, /filters\[reservas_aliado_id\]\[\$notNull\]=true/, 'con $ne:null appendQueryParams (:33) descarta el filtro y vienen TODAS las marcas: la tabla entera se lee y omitidos deja de significar nada (las desvinculadas no se pisan gracias al guard de :38, no gracias al filtro)');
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

// Prueba 7 (review I2/I3): un solo lote con cinco marcas mata de golpe lo que seis pruebas de una sola
// marca no pueden ver: el guard de :38 (la linea que REALMENTE protege los datos), `primerFallo ||=`
// contra `=`, y `continue` contra `break`. El orden del arreglo es parte del diseno: el 404 va antes del
// 500 para que `=` se delate, y la escritura va DESPUES de los dos fallos para que `break` se delate.
test('un lote mixto omite la marca sin aliado sin tocarla, sigue tras los fallos y guarda el primer error', async () => {
  const { sincronizarRolesAliado } = await import('../src/lib/roles-reflejo.ts');
  const original = globalThis.fetch;
  const llamadas = [];
  process.env.RESERVAS_API_URL = 'http://reservas.local';
  process.env.RESERVAS_SYNC_TOKEN = 't';
  const marcas = [
    { documentId: 'm_null', reservas_aliado_id: null, aliado_roles: ['titular'] },
    { documentId: 'm_sync', reservas_aliado_id: 'a2', aliado_roles: ['titular'] },
    { documentId: 'm_404', reservas_aliado_id: 'a3', aliado_roles: ['titular'] },
    { documentId: 'm_500', reservas_aliado_id: 'a4', aliado_roles: [] },
    { documentId: 'm_write', reservas_aliado_id: 'a5', aliado_roles: [] },
  ];
  globalThis.fetch = async (u, o) => {
    const url = decodeURIComponent(String(u));
    llamadas.push({ url, metodo: o?.method, cuerpo: o?.body });
    if (o?.method === 'PUT') return Response.json({ data: {} });
    if (url.includes('marcas-origen')) return Response.json({ data: marcas });
    if (url.includes('aliado=null') || url.includes('aliado=undefined')) return Response.json({ ok: true, roles: [] });
    if (url.includes('aliado=a2')) return Response.json({ ok: true, roles: ['titular'] });
    if (url.includes('aliado=a3')) return new Response('no', { status: 404 });
    if (url.includes('aliado=a4')) return new Response('no', { status: 500 });
    if (url.includes('aliado=a5')) return Response.json({ ok: true, roles: ['operador'] });
    throw new Error('llamada inesperada: ' + url);
  };
  try {
    const res = await sincronizarRolesAliado();
    assert.deepEqual(res, { actualizados: 1, omitidos: 4, sinConfig: false, error: 'HTTP 404' },
      'los cuatro numeros a la vez: sin el guard de :38 m_null se escribe, con `=` en vez de `||=` error dice HTTP 500, y con `break` en vez de `continue` m_write nunca se escribe');
    const put = llamadas.filter((l) => l.metodo === 'PUT').map((l) => l.url);
    assert.deepEqual(put.length, 1, 'una sola escritura por lote');
    assert.match(put[0], /\/api\/marcas-origen\/m_write$/, 'la unica escritura es la marca que cambio');
    assert.ok(!put.some((p) => p.includes('m_null')), 'la marca desvinculada conserva sus roles: esa es la proteccion real, no el filtro');
    assert.ok(!llamadas.some((l) => /aliado=(null|undefined)/.test(l.url)), 'sin aliado no se consulta a Reservas');
    assert.deepEqual(JSON.parse(llamadas.find((l) => l.metodo === 'PUT').cuerpo).data.aliado_roles, ['operador']);
  } finally {
    globalThis.fetch = original;
    delete process.env.RESERVAS_API_URL;
    delete process.env.RESERVAS_SYNC_TOKEN;
  }
});
