import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import * as commerceCore11 from '../src/lib/kh11-commerce-core.mjs';
import * as commerceCore12 from '../src/lib/kh12-commerce-core.mjs';
import * as domainCore from '../src/lib/kh-domain-core.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

async function loadTsWithDeps(relPath, deps) {
  const source = await readFile(new URL(relPath, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  runInNewContext(js, {
    module: mod,
    exports: mod.exports,
    require: (id) => {
      if (!(id in deps)) throw new Error(`Unstubbed dependency in ${relPath}: ${id}`);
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

function makeBundle({
  slug,
  docId,
  titulo,
  tipoRecurso = 'curso',
  precioCop = 100000,
  esGratuita = false,
  offerCode = `OF-${slug}`,
  reservasSlug = `frm-${slug}`,
}) {
  return {
    recurso: {
      documentId: docId,
      slug,
      titulo,
      tipo_recurso: tipoRecurso,
      estado_editorial: 'publicado',
      licencia_tipo: 'lifetime',
      reservas_recurso_slug: reservasSlug,
    },
    versionVigente: { documentId: `ver-${slug}`, semver: '1.0.0', es_vigente: true, estado: 'publicada' },
    activos: [
      {
        documentId: `act-${slug}`,
        titulo: `Asset ${slug}`,
        activo: true,
        rol_entregable: 'obligatorio',
        storage_driver: 'private_fs',
        ruta_privada: `recursos/${slug}/guia.pdf`,
      },
    ],
    ofertas: [
      {
        codigo: offerCode,
        es_gratuita: esGratuita,
        precio_cop: esGratuita ? 0 : precioCop,
        moneda: 'COP',
        disponibilidad_comercial: 'disponible',
        version_scope: 'todas',
        reservas_recurso_slug: reservasSlug,
        condiciones_comerciales_json: {
          sku_revision: 1,
          ...(tipoRecurso === 'acompanamiento' ? { sesiones_incluidas: 2 } : {}),
        },
      },
    ],
    ediciones: [],
  };
}

const SAMPLE_ROUTE = {
  documentId: 'ruta-meli-1',
  slug: 'implementar-mi-meliponario',
  titulo: 'Implementar mi meliponario',
  objetivo_central: 'Instalar colmena manejada',
  marca: { slug: 'iwage_meliponas' },
  oferta_paquete_json: {
    habilitado: true,
    codigo: 'pkg-meli-20',
    titulo: 'Paquete Meliponario -20%',
    descuento_pct: 20,
    incluir_opcionales: false,
  },
};

const SAMPLE_ETAPAS = [
  {
    codigo: 'et-1',
    titulo: 'Etapa 1',
    orden: 1,
    nodos: [
      {
        codigo: 'n-guia',
        orden: 1,
        tipo_nodo: 'recurso_interno',
        criticidad: 'obligatorio',
        rol_en_ruta: 'Guía base',
        recurso: { documentId: 'rec-guia', slug: 'guia-base', titulo: 'Guía Base', tipo_recurso: 'guia' },
      },
      {
        codigo: 'n-mentoria',
        orden: 2,
        tipo_nodo: 'acompanamiento',
        criticidad: 'obligatorio',
        rol_en_ruta: 'Revisión inicial',
        recurso: { documentId: 'rec-ment', slug: 'mentoria-arranque', titulo: 'Mentoría Arranque', tipo_recurso: 'acompanamiento' },
        config_json: { unidades_sugeridas: 2 },
      },
      {
        codigo: 'n-cosecha',
        orden: 3,
        tipo_nodo: 'recurso_interno',
        criticidad: 'obligatorio',
        rol_en_ruta: 'Curso de cosecha',
        recurso: { documentId: 'rec-cos', slug: 'curso-cosecha', titulo: 'Curso Cosecha', tipo_recurso: 'curso' },
      },
      {
        codigo: 'n-free',
        orden: 4,
        tipo_nodo: 'recurso_interno',
        criticidad: 'recomendado',
        rol_en_ruta: 'Checklist rápido',
        recurso: { documentId: 'rec-free', slug: 'checklist-gratis', titulo: 'Checklist Gratis', tipo_recurso: 'guia' },
      },
      {
        codigo: 'n-caja',
        orden: 5,
        tipo_nodo: 'bien_fisico_tienda',
        criticidad: 'obligatorio',
        rol_en_ruta: 'Caja racional',
        reserva_recurso_slug: 'meliponas-caja-af-estandar',
        reserva_subgrupo: 'bien_fisico_2a',
      },
      {
        codigo: 'n-serv',
        orden: 6,
        tipo_nodo: 'servicio_fisico_tienda',
        criticidad: 'recomendado',
        rol_en_ruta: 'Visita técnica física',
        reserva_recurso_slug: 'visita-tecnica-meliponario',
        reserva_subgrupo: 'servicio_fisico_2b',
      },
      {
        codigo: 'n-opt',
        orden: 7,
        tipo_nodo: 'recurso_interno',
        criticidad: 'opcional',
        rol_en_ruta: 'Electiva avanzada',
        recurso: { documentId: 'rec-opt', slug: 'curso-opt', titulo: 'Electiva Opcional', tipo_recurso: 'curso' },
      },
    ],
  },
];

const SAMPLE_BUNDLES = {
  'guia-base': makeBundle({ slug: 'guia-base', docId: 'rec-guia', titulo: 'Guía Base', tipoRecurso: 'guia', precioCop: 50000 }),
  'mentoria-arranque': makeBundle({
    slug: 'mentoria-arranque',
    docId: 'rec-ment',
    titulo: 'Mentoría Arranque',
    tipoRecurso: 'acompanamiento',
    precioCop: 200000,
  }),
  'curso-cosecha': makeBundle({ slug: 'curso-cosecha', docId: 'rec-cos', titulo: 'Curso Cosecha', precioCop: 150000 }),
  'checklist-gratis': makeBundle({ slug: 'checklist-gratis', docId: 'rec-free', titulo: 'Checklist Gratis', esGratuita: true }),
  'curso-opt': makeBundle({ slug: 'curso-opt', docId: 'rec-opt', titulo: 'Electiva Opcional', precioCop: 80000 }),
};

test('KH-12.6 quoteRouteAcquisition excluye derechos previos (cero doble cobro), tienda 2a/2b y firma snapshot con descuento', () => {
  const secret = 'secreto-kh12-phase2b';
  const quote = commerceCore12.quoteRouteAcquisition({
    ruta: SAMPLE_ROUTE,
    etapas: SAMPLE_ETAPAS,
    bundlesBySlug: SAMPLE_BUNDLES,
    concesionesPrevias: [
      {
        documentId: 'conc-guia-1',
        estado: 'activo',
        recurso: { documentId: 'rec-guia', slug: 'guia-base' },
      },
    ],
    derechosPrevios: [
      {
        documentId: 'der-ment-1',
        estado: 'activo',
        recurso: { documentId: 'rec-ment', slug: 'mentoria-arranque' },
        unidades_disponibles: 2,
      },
    ],
    beneficiarioSubjectKey: 'est:ana_1',
    hmacSecret: secret,
    snapshotId: 'snp_test_phase2b',
    now: new Date('2026-12-06T12:00:00Z'),
  });

  assert.equal(quote.ok, true);
  assert.equal(quote.includedAlreadyOwned.length, 2);
  assert.deepEqual(
    quote.includedAlreadyOwned.map((i) => i.slug),
    ['guia-base', 'mentoria-arranque'],
  );
  assert.equal(quote.missingFreeItems.length, 1);
  assert.equal(quote.missingFreeItems[0].slug, 'checklist-gratis');
  assert.equal(quote.missingPaidItems.length, 1);
  assert.equal(quote.missingPaidItems[0].slug, 'curso-cosecha');
  assert.equal(quote.missingPaidItems[0].precioCatalogoCop, 150000);
  assert.equal(quote.missingPaidItems[0].descuentoCop, 30000);
  assert.equal(quote.missingPaidItems[0].precioFinalCop, 120000);

  assert.equal(quote.excludedExternalItems.length, 2);
  assert.ok(quote.excludedExternalItems.every((e) => e.reason === 'excluded_physical_store_item'));
  assert.equal(quote.skippedOptionalItems.length, 1);
  assert.equal(quote.resumen.ahorroPreviosCop, 250000);
  assert.equal(quote.resumen.descuentoPaqueteCop, 30000);
  assert.equal(quote.resumen.totalPagarCop, 120000);
  assert.deepEqual(quote.reservasItems, [{ recurso_slug: 'frm-curso-cosecha', cantidad_personas: 1 }]);

  const verified = commerceCore11.verifyAcquisitionSnapshot(quote.snapshot, {
    secret,
    now: new Date('2026-12-06T12:05:00Z'),
  });
  assert.equal(verified.ok, true);
  assert.equal(verified.snapshot.total_minor, 12_000_000);
  assert.equal(verified.snapshot.descuento_minor, 3_000_000);
  assert.equal(verified.snapshot.politicas_ref.es_paquete_ruta, true);
});

test('KH-12.6 /api/checkout/ruta GET, activación gratuita y POST pago multicomponente', async () => {
  const prevCheckoutFlag = process.env.KH11_CHECKOUT_ENABLED;
  const prevSecret = process.env.FORMACION_RESERVAS_HMAC_SECRET;
  const prevResUrl = process.env.RESERVAS_API_URL;
  process.env.KH11_CHECKOUT_ENABLED = 'true';
  process.env.FORMACION_RESERVAS_HMAC_SECRET = 'secreto-endpoint-kh12';
  process.env.RESERVAS_API_URL = 'http://reservas-mock.invalid';

  let currentSession = {
    subjectKey: 'est:ana_1',
    estudianteDocumentId: 'est-ana-1',
    email: 'ana@example.invalid',
    nombre: 'Ana Meliponas',
  };
  let currentRuta = structuredClone(SAMPLE_ROUTE);
  let currentEtapas = SAMPLE_ETAPAS;
  let currentConcesiones = [
    { documentId: 'conc-guia-1', estado: 'activo', recurso: { documentId: 'rec-guia', slug: 'guia-base' } },
  ];
  let currentDerechos = [
    { documentId: 'der-ment-1', estado: 'activo', recurso: { documentId: 'rec-ment', slug: 'mentoria-arranque' }, unidades_disponibles: 2 },
  ];
  const strapiActions = [];
  const ordenPayloads = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u === 'http://reservas-mock.invalid/api/ordenes') {
      const payload = JSON.parse(String(init.body || '{}'));
      ordenPayloads.push(payload);
      return new Response(
        JSON.stringify({
          data: {
            codigo: 'ORD-RUTA-77',
            estado: 'pendiente_pago',
            precio_total: payload.kh11_snapshot.total_minor / 100,
            checkout_url: 'https://checkout.wompi.co/p/test-ruta-77',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected fetch URL: ${u}`);
  };

  const deps = {
    '../../../lib/kh-domain-core.mjs': domainCore,
    '../../../lib/kh-resource-loader': {
      loadKnowledgeResourceBundle: async ({ recursoSlug }) => SAMPLE_BUNDLES[recursoSlug] || null,
    },
    '../../../lib/kh12-commerce-core.mjs': commerceCore12,
    '../../../lib/kh12-personal-routes': {
      loadUserRouteHydrationSources: async () => ({
        concesiones: currentConcesiones,
        derechos: currentDerechos,
      }),
    },
    '../../../lib/kh12-routes-loader': {
      loadRouteDetailBySlug: async (slug) =>
        slug === currentRuta.slug ? { ruta: currentRuta, etapas: currentEtapas } : { ruta: null, etapas: [] },
    },
    '../../../lib/portal-auth': {
      IdentityConflictError: class IdentityConflictError extends Error {},
      getPortalSession: async () => currentSession,
      getPortalSessionToken: () => (currentSession ? 'tok-1' : null),
      upsertEstudiante: async () => ({ documentId: 'est-ana-1', subject_key: 'est:ana_1' }),
    },
    '../../../lib/reservas-sync': {
      buildReservasPortalUrls: () => ({ aprendizajeUrl: '/mi-aprendizaje' }),
      ensureClienteEnReservas: async () => ({ ok: true, clienteId: 'cli-1', createdCliente: false, hasPortalAccount: true }),
      mapMarcaToClienteOrigen: () => 'iwage',
    },
    '../../../lib/strapi': {
      strapiAction: async (path, payload) => {
        strapiActions.push({ path, payload });
        return { ok: true };
      },
    },
  };

  try {
    const endpoint = await loadTsWithDeps('../src/pages/api/checkout/ruta.ts', deps);

    // 1. GET quote
    const getRes = await endpoint.GET({
      request: new Request('http://127.0.0.1/api/checkout/ruta?slug=implementar-mi-meliponario'),
    });
    const getJson = await getRes.json();
    assert.equal(getRes.status, 200);
    assert.equal(getJson.quote.resumen.totalPagarCop, 120000, JSON.stringify(getJson));
    assert.equal(getJson.quote.includedAlreadyOwned.length, 2);

    // 2. POST paid incremental checkout -> calls Reservas /api/ordenes with signed 120.000 COP snapshot & grants free item
    const postRes = await endpoint.POST({
      request: new Request('http://127.0.0.1/api/checkout/ruta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rutaSlug: 'implementar-mi-meliponario',
          nombre: 'Ana Meliponas',
          email: 'ana@example.invalid',
          telefono: '3000000000',
        }),
      }),
    });
    const postJson = await postRes.json();
    assert.equal(postRes.status, 200, JSON.stringify(postJson));
    assert.equal(postJson.ok, true);
    assert.equal(postJson.checkoutUrl, 'https://checkout.wompi.co/p/test-ruta-77');
    assert.equal(postJson.precioTotal, 120000);
    assert.equal(postJson.freeActivatedCount, 1);
    assert.equal(ordenPayloads.length, 1);
    assert.deepEqual(ordenPayloads[0].items, [{ recurso_slug: 'frm-curso-cosecha', cantidad_personas: 1 }]);
    assert.equal(ordenPayloads[0].kh11_snapshot.total_minor, 12_000_000);
    assert.equal(strapiActions[0].path, 'concesiones-acceso/procesar-evento');
    assert.equal(strapiActions[0].payload.origenActivacion, 'gratis');

    // 3. Si el usuario ya adquirió todo -> nadaPorPagar
    currentConcesiones = [
      ...currentConcesiones,
      { documentId: 'conc-cos-1', estado: 'activo', recurso: { documentId: 'rec-cos', slug: 'curso-cosecha' } },
      { documentId: 'conc-free-1', estado: 'activo', recurso: { documentId: 'rec-free', slug: 'checklist-gratis' } },
    ];
    const doneRes = await endpoint.POST({
      request: new Request('http://127.0.0.1/api/checkout/ruta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rutaSlug: 'implementar-mi-meliponario' }),
      }),
    });
    const doneJson = await doneRes.json();
    assert.equal(doneRes.status, 200);
    assert.equal(doneJson.nadaPorPagar, true);
    assert.equal(ordenPayloads.length, 1);

    // 4. Paquete con solo ítems gratuitos faltantes -> 401 sin sesión, 200 con sesión
    currentEtapas = [
      {
        codigo: 'et-free',
        titulo: 'Etapa Gratis',
        orden: 1,
        nodos: [SAMPLE_ETAPAS[0].nodos.find((n) => n.codigo === 'n-free')],
      },
    ];
    const savedSession = currentSession;
    currentSession = null;
    const freeAnonRes = await endpoint.POST({
      request: new Request('http://127.0.0.1/api/checkout/ruta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rutaSlug: 'implementar-mi-meliponario' }),
      }),
    });
    assert.equal(freeAnonRes.status, 401);

    currentSession = savedSession;
    currentConcesiones = currentConcesiones.filter((c) => c.recurso?.slug !== 'checklist-gratis');
    const freeOkRes = await endpoint.POST({
      request: new Request('http://127.0.0.1/api/checkout/ruta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rutaSlug: 'implementar-mi-meliponario' }),
      }),
    });
    const freeOkJson = await freeOkRes.json();
    assert.equal(freeOkRes.status, 200);
    assert.equal(freeOkJson.freeActivated, true);
    assert.equal(freeOkJson.activatedCount, 1);
    currentEtapas = SAMPLE_ETAPAS;

    // 5. Paquete deshabilitado -> 409
    currentRuta = { ...SAMPLE_ROUTE, oferta_paquete_json: { habilitado: false } };
    const offRes = await endpoint.POST({
      request: new Request('http://127.0.0.1/api/checkout/ruta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rutaSlug: 'implementar-mi-meliponario' }),
      }),
    });
    assert.equal(offRes.status, 409);
    assert.equal((await offRes.json()).code, 'package_not_enabled');
  } finally {
    globalThis.fetch = originalFetch;
    if (prevCheckoutFlag === undefined) delete process.env.KH11_CHECKOUT_ENABLED;
    else process.env.KH11_CHECKOUT_ENABLED = prevCheckoutFlag;
    if (prevSecret === undefined) delete process.env.FORMACION_RESERVAS_HMAC_SECRET;
    else process.env.FORMACION_RESERVAS_HMAC_SECRET = prevSecret;
    if (prevResUrl === undefined) delete process.env.RESERVAS_API_URL;
    else process.env.RESERVAS_API_URL = prevResUrl;
  }
});

test('KH-12.6 Strapi concesion-acceso acepta monto descontado con snapshotId + origenActivacion paquete y rechaza fraude', async () => {
  const source = await readFile(
    new URL('../strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts', import.meta.url),
    'utf8',
  );
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const eventsCreated = [];
  const grantsCreated = [];
  const recurso = { documentId: 'rec-cos', slug: 'curso-cosecha', tipo_recurso: 'curso', licencia_tipo: 'lifetime' };
  const oferta = { documentId: 'of-cos', codigo: 'OF-COS', precio_cop: 150000, moneda: 'COP', disponibilidad_comercial: 'disponible', version_scope: 'todas', recurso };
  const estudiante = { documentId: 'est-1', email: 'ana@example.invalid', nombre: 'Ana', subject_key: 'est:ana_1' };

  const docs = (uid) => ({
    findMany: async ({ filters } = {}) => {
      if (uid === 'api::evento-inbox.evento-inbox') return [];
      if (uid === 'api::estudiante.estudiante') return [estudiante];
      if (uid === 'api::recurso-conocimiento.recurso-conocimiento') return [recurso];
      if (uid === 'api::oferta-comercial.oferta-comercial') return [oferta];
      if (uid === 'api::version-recurso.version-recurso') return [{ documentId: 'ver-1', semver: '1.0.0', es_vigente: true, estado: 'publicada' }];
      if (uid === 'api::concesion-acceso.concesion-acceso') return grantsCreated.filter((g) => !filters?.recurso || true);
      return [];
    },
    findOne: async () => null,
    create: async ({ data }) => {
      if (uid === 'api::evento-inbox.evento-inbox') {
        const rec = { documentId: `evt-${eventsCreated.length + 1}`, ...data };
        eventsCreated.push(rec);
        return rec;
      }
      if (uid === 'api::concesion-acceso.concesion-acceso') {
        const rec = { documentId: `conc-${grantsCreated.length + 1}`, ...data };
        grantsCreated.push(rec);
        return rec;
      }
      return { documentId: 'doc-1', ...data };
    },
    update: async ({ documentId, data }) => ({ documentId, ...data }),
  });

  const mod = { exports: {} };
  runInNewContext(js, {
    module: mod,
    exports: mod.exports,
    require: (id) => {
      if (id === '@strapi/strapi') {
        return {
          factories: {
            createCoreController: (_uid, factory) =>
            factory({
              strapi: {
                documents: docs,
                db: { transaction: (fn) => fn() },
                log: { warn: () => {}, error: () => {} },
              },
            }),
          },
        };
      }
      if (id === 'node:crypto') return require('node:crypto');
      throw new Error(`Unstubbed import in concesion-acceso.ts: ${id}`);
    },
    process,
    console,
  });

  const ctrl = mod.exports.default;

  // Caso 1: paquete válido multicomponente v2 con snapshotTotalMinor (19.5M) > componente individual (12M) + descuentoMinor=3M
  const okCtx = {
    request: {
      body: {
        schemaVersion: 'kh11.event.v2',
        identityVersion: 'v2',
        eventId: 'evt-pkg-ok-1',
        eventType: 'enrollment.paid',
        reference: 'ORD-RUTA-77',
        origenActivacion: 'paquete',
        isRoutePackage: true,
        snapshotId: 'snp_test_1',
        snapshotTotalMinor: 19_500_000,
        amountInCents: 12_000_000,
        descuentoMinor: 3_000_000,
        currency: 'COP',
        subjectKey: 'est:ana_1',
        cliente: { email: 'ana@example.invalid', nombre: 'Ana', subjectKey: 'est:ana_1' },
        recursos: [{ recursoSlug: 'curso-cosecha', offerCode: 'OF-COS', amountInCents: 12_000_000, descuentoMinor: 3_000_000 }],
      },
    },
    body: null,
    status: 200,
    badRequest: (m) => ({ error: m }),
  };
  await ctrl.procesarEvento(okCtx);
  assert.equal(okCtx.body?.ok, true, JSON.stringify(okCtx.body));
  assert.equal(okCtx.body?.reviewRequired, false, JSON.stringify(okCtx.body));
  assert.equal(okCtx.body?.enrollmentStatus, 'active', JSON.stringify(okCtx.body));
  assert.equal(grantsCreated.length, 1);

  // Caso 2: intento sin snapshotId (o pago individual estándar) enviando monto descontado -> review payment_amount_or_currency_mismatch
  const badCtx = {
    request: {
      body: {
        eventId: 'evt-pkg-bad-1',
        eventType: 'enrollment.paid',
        reference: 'ORD-FRAUDE-1',
        origenActivacion: 'pago_reservas',
        amountInCents: 12_000_000,
        descuentoMinor: 3_000_000,
        currency: 'COP',
        subjectKey: 'est:ana_1',
        cliente: { email: 'ana@example.invalid', nombre: 'Ana', subjectKey: 'est:ana_1' },
        recursos: [{ recursoSlug: 'curso-cosecha', offerCode: 'OF-COS', amountInCents: 12_000_000, descuentoMinor: 3_000_000 }],
      },
    },
    body: null,
    status: 200,
    badRequest: (m) => ({ error: m }),
  };
  await ctrl.procesarEvento(badCtx);
  assert.equal(badCtx.body?.reviewRequired, true, JSON.stringify(badCtx.body));
  assert.equal(badCtx.body?.enrollmentStatus, 'review', JSON.stringify(badCtx.body));
});
