import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import * as hmacMod from '../src/lib/hmac.mjs';
import * as routesCore from '../src/lib/kh12-routes-core.mjs';
import * as storeSyncCore from '../src/lib/kh12-store-sync-core.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

async function loadTs(relPath, deps) {
  const source = await readFile(new URL(relPath, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  runInNewContext(js, {
    module: mod,
    exports: mod.exports,
    require: (id) => {
      if (!(id in deps)) throw new Error(`Unstubbed dep in ${relPath}: ${id}`);
      return deps[id];
    },
    Response,
    Request,
    URL,
    AbortSignal,
    fetch: (...args) => globalThis.fetch(...args),
    process,
    console,
  });
  return mod.exports;
}

function signReq(secret, method, pathAndQuery, rawBody) {
  const tsVal = String(Math.floor(Date.now() / 1000));
  const bodyHash = createHash('sha256').update(rawBody, 'utf8').digest('hex');
  const sig = createHmac('sha256', secret)
    .update(`${tsVal}.${method.toUpperCase()}.${pathAndQuery}.${bodyHash}`)
    .digest('hex');
  return { tsVal, sig };
}

test('KH-12.7 hydrateRoutePersonalStatus hidrata precioReferenciaCop, disponibilidad y URL trazable UTM 2a/2b', () => {
  const hydrated = routesCore.hydrateRoutePersonalStatus({
    ruta: { slug: 'implementar-mi-meliponario', titulo: 'Implementar mi meliponario' },
    etapas: [
      {
        codigo: 'e1',
        titulo: 'Etapa 1',
        orden: 1,
        nodos: [
          {
            codigo: 'meli-n-caja',
            orden: 1,
            tipo_nodo: 'bien_fisico_tienda',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Caja',
            reserva_recurso_slug: 'meliponas-caja-af-estandar',
          },
        ],
      },
    ],
    reservasCatalogBySlug: new Map([
      [
        'meliponas-caja-af-estandar',
        {
          slug: 'meliponas-caja-af-estandar',
          nombre: 'Caja AF Estándar',
          precio_base: 165000,
          moneda: 'COP',
          activo: true,
          estado_publicacion: 'publicado',
          url_publica: 'https://meliponas.iwage.co/tienda/caja-af',
        },
      ],
    ]),
  });

  const nodo = hydrated.etapas[0].nodos[0];
  assert.equal(nodo.precioReferenciaCop, 165000);
  assert.equal(nodo.disponibleTienda, true);
  assert.ok(nodo.href.includes('utm_source=formacion'));
  assert.ok(nodo.href.includes('ruta_slug=implementar-mi-meliponario'));
  assert.ok(nodo.href.includes('nodo_codigo=meli-n-caja'));
});

test('KH-12.7 route-node-sync valida HMAC, deduplica por eventId, actualiza 2a/2b y preserva PED-01', async () => {
  const prevSecret = process.env.FORMACION_RESERVAS_HMAC_SECRET;
  process.env.FORMACION_RESERVAS_HMAC_SECRET = 'kh12-phase2c-hmac-secret';

  const redisKeys = new Set();
  const fakeRedis = {
    set: async (k, _v, _ex, _ttl, nx) => {
      if (nx === 'NX' && redisKeys.has(k)) return null;
      redisKeys.add(k);
      return 'OK';
    },
    del: async (k) => {
      redisKeys.delete(k);
      return 1;
    },
  };

  const projects = [
    {
      documentId: 'pry-meli-1',
      subject_key: 'sub-ana-1',
      metadata_json: {
        nodos_externos: {},
      },
      hitos: [
        { documentId: 'hito-1', estado: 'pendiente', obligatorio: true },
      ],
      ruta_conocimiento: {
        slug: 'implementar-mi-meliponario',
        etapas: [
          {
            codigo: 'e1',
            titulo: 'Etapa 1',
            orden: 1,
            nodos: [
              {
                codigo: 'meli-n-caja',
                orden: 1,
                tipo_nodo: 'bien_fisico_tienda',
                criticidad: 'obligatorio',
                rol_en_ruta: 'Caja',
                reserva_recurso_slug: 'meliponas-caja-af-estandar',
              },
              {
                codigo: 'meli-n-hito',
                orden: 2,
                tipo_nodo: 'hito_aplicacion',
                criticidad: 'obligatorio',
                rol_en_ruta: 'Instalar',
              },
            ],
          },
        ],
      },
    },
  ];

  const handler = await loadTs('../src/pages/api/integrations/reservas/route-node-sync.ts', {
    '../../../../lib/hmac.mjs': hmacMod,
    '../../../../lib/kh12-store-sync-core.mjs': storeSyncCore,
    '../../../../lib/redis': { getRedis: () => fakeRedis, REDIS_KEY_PREFIX: 'frm:' },
    '../../../../lib/strapi': {
      strapiFetch: async (col) => {
        if (col === 'estudiantes') return { data: [{ documentId: 'est-1', subject_key: 'sub-ana-1', email: 'ana@example.invalid' }] };
        if (col === 'proyectos-usuario') return { data: projects };
        return { data: [] };
      },
      strapiUpdate: async (_col, docId, patch) => {
        const p = projects.find((x) => x.documentId === docId);
        Object.assign(p, patch);
        return { data: p };
      },
    },
  });

  try {
    const payloadObj = {
      schemaVersion: 'kh12.store-sync.v1',
      eventId: 'rsv_store_evt_001',
      eventType: 'payment.approved',
      ordenCodigo: 'ORD-TIENDA-99',
      recursoSlug: 'meliponas-caja-af-estandar',
      clasificacionEcosistema: 'bien_fisico_tienda',
      estadoDestino: 'adquirido',
      rutaSlug: 'implementar-mi-meliponario',
      cliente: { email: 'ana@example.invalid', nombre: 'Ana' },
    };
    const rawBody = JSON.stringify(payloadObj);

    // 1. Firma inválida -> 401
    const badRes = await handler.POST({
      request: new Request('http://127.0.0.1/api/integrations/reservas/route-node-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Formacion-Timestamp': String(Math.floor(Date.now() / 1000)),
          'X-Formacion-Signature': '0'.repeat(64),
        },
        body: rawBody,
      }),
    });
    assert.equal(badRes.status, 401);

    // 2. Firma válida -> actualiza nodo 2a sin tocar hitos (PED-01)
    const { tsVal, sig } = signReq(
      process.env.FORMACION_RESERVAS_HMAC_SECRET,
      'POST',
      '/api/integrations/reservas/route-node-sync',
      rawBody,
    );
    const okRes = await handler.POST({
      request: new Request('http://127.0.0.1/api/integrations/reservas/route-node-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Formacion-Timestamp': tsVal,
          'X-Formacion-Signature': sig,
        },
        body: rawBody,
      }),
    });
    const okJson = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okJson.updatedProjects, 1);
    assert.equal(projects[0].metadata_json.nodos_externos['meli-n-caja'].estado, 'adquirido');
    assert.equal(projects[0].metadata_json.nodos_externos['meli-n-caja'].origen, 'webhook_reservas');
    assert.equal(projects[0].hitos[0].estado, 'pendiente');

    // 3. Reenvío idempotente -> duplicate: true
    const dupRes = await handler.POST({
      request: new Request('http://127.0.0.1/api/integrations/reservas/route-node-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Formacion-Timestamp': tsVal,
          'X-Formacion-Signature': sig,
        },
        body: rawBody,
      }),
    });
    const dupJson = await dupRes.json();
    assert.equal(dupRes.status, 200);
    assert.equal(dupJson.duplicate, true);
  } finally {
    if (prevSecret === undefined) delete process.env.FORMACION_RESERVAS_HMAC_SECRET;
    else process.env.FORMACION_RESERVAS_HMAC_SECRET = prevSecret;
  }
});

test('KH-12.7 fetchReservasEcosystemCatalog degrada con staleFallback ante timeout o caída de app_reservas', async () => {
  const origFetch = globalThis.fetch;
  const staleStore = new Map();
  let callNum = 0;

  globalThis.fetch = async () => {
    callNum += 1;
    if (callNum === 1) {
      return new Response(
        JSON.stringify({
          data: [
            {
              slug: 'meliponas-caja-af-estandar',
              nombre: 'Caja AF Estándar',
              clasificacion_ecosistema: 'bien_fisico_tienda',
              precio_base: 165000,
              activo: true,
              estado_publicacion: 'publicado',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error('connect ETIMEDOUT reservas');
  };

  try {
    const loaderMod = await loadTs('../src/lib/kh12-routes-loader.ts', {
      './kh12-routes-core.mjs': routesCore,
      './redis': {
        cacheGet: async (k) => (staleStore.has(k) ? staleStore.get(k) : null),
        cacheSet: async (k, v) => {
          staleStore.set(k, v);
        },
      },
      './strapi': { strapiFetch: async () => ({ data: [] }) },
    });

    const first = await loaderMod.fetchReservasEcosystemCatalog({ bypassCache: true });
    assert.equal(first.ok, true);
    assert.equal(first.degraded, false);
    assert.equal(first.items.length, 1);

    const fallback = await loaderMod.fetchReservasEcosystemCatalog({ bypassCache: true });
    assert.equal(fallback.ok, false);
    assert.equal(fallback.degraded, true);
    assert.equal(fallback.staleFallback, true);
    assert.equal(fallback.items.length, 1);
    assert.equal(fallback.items[0].slug, 'meliponas-caja-af-estandar');
  } finally {
    globalThis.fetch = origFetch;
  }
});
