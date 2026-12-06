import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import * as routesCore from '../src/lib/kh12-routes-core.mjs';
import * as projectsCore from '../src/lib/kh-projects-core.mjs';
import * as commerceCore12 from '../src/lib/kh12-commerce-core.mjs';
import * as govCore from '../src/lib/kh-governance-core.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

async function loadTsEndpoint(relPath, deps) {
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
    URL,
    console,
  });
  return mod.exports;
}

function makeStateDb() {
  const proyectos = [];
  const hitos = [];
  const rutas = [
    {
      documentId: 'ruta-meli-1',
      slug: 'implementar-mi-meliponario',
      titulo: 'Implementar mi meliponario',
      objetivo_central: 'Establecer un meliponario seguro',
      resultado_esperado: 'Meliponario operativo',
      categoria_slug: 'agroecologia-meliponicultura',
      estado_editorial: 'publicado',
    },
  ];
  const etapas = [
    {
      codigo: 'et-1',
      titulo: 'Fundamentos e insumos',
      orden: 1,
      nodos: [
        {
          codigo: 'n-guia',
          orden: 1,
          tipo_nodo: 'recurso_interno',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Guía base',
          recurso: { documentId: 'rec-guia', slug: 'meli-prae-educativo-escolar', titulo: 'Guía Meliponario', tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado' },
        },
        {
          codigo: 'n-tienda',
          orden: 2,
          tipo_nodo: 'bien_fisico_tienda',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Caja tecnificada',
          reserva_recurso_slug: 'meliponas-caja-af-estandar',
        },
        {
          codigo: 'n-hito',
          orden: 3,
          tipo_nodo: 'hito_aplicacion',
          criticidad: 'obligatorio',
          titulo_override: 'Instalar colmena',
          rol_en_ruta: 'Evidencia inicial',
          config_json: { hito_template: { titulo: 'Instalar colmena', dia_objetivo: 15 } },
        },
        {
          codigo: 'n-cierre',
          orden: 4,
          tipo_nodo: 'cierre_logro',
          criticidad: 'obligatorio',
          titulo_override: 'Publicar logro',
          rol_en_ruta: 'Cierre comunitario',
        },
      ],
    },
  ];
  return { proyectos, hitos, rutas, etapas };
}

test('endpoints /api/mi-aprendizaje/rutas protegen sesión, inician idempotente, aíslan titularidad y aplican PED-01', async () => {
  const state = makeStateDb();
  let currentSession = null;

  const strapiStub = {
    strapiFetch: async (endpoint, query = {}) => {
      if (endpoint === 'hitos-proyecto') {
        const pid = query?.filters?.proyecto?.documentId?.$eq;
        return { data: state.hitos.filter((h) => h.proyecto === pid) };
      }
      return { data: [] };
    },
    strapiFetchOne: async (endpoint, docId) => {
      if (endpoint === 'proyectos-usuario') {
        const found = state.proyectos.find((p) => p.documentId === docId);
        return found
          ? { data: { ...found, hitos: state.hitos.filter((h) => h.proyecto === found.documentId) } }
          : { data: null };
      }
      return { data: null };
    },
    strapiCreate: async (endpoint, data) => {
      if (endpoint === 'proyectos-usuario') {
        const row = { ...data, documentId: `proj-${state.proyectos.length + 1}`, ruta_conocimiento: { documentId: data.ruta_conocimiento, slug: state.rutas[0].slug }, estudiante: { subject_key: data.subject_key } };
        state.proyectos.push(row);
        return { data: row };
      }
      if (endpoint === 'hitos-proyecto') {
        const row = { ...data, documentId: `hito-${state.hitos.length + 1}` };
        state.hitos.push(row);
        return { data: row };
      }
      return { data };
    },
    strapiUpdate: async (endpoint, docId, data) => {
      if (endpoint === 'proyectos-usuario') {
        const target = state.proyectos.find((p) => p.documentId === docId);
        Object.assign(target, data);
        return { data: target };
      }
      return { data };
    },
  };

  let entregasList = [];

  const handler = await loadTsEndpoint('../src/pages/api/mi-aprendizaje/rutas.ts', {
    '../../../lib/kh12-routes-core.mjs': routesCore,
    '../../../lib/kh-projects-core.mjs': projectsCore,
    '../../../lib/strapi': strapiStub,
    '../../../lib/portal-auth': {
      getPortalSessionToken: () => 'tok',
      getPortalSession: async () => currentSession,
    },
    '../../../lib/kh12-routes-loader': {
      loadPublishedRoutesCatalog: async () => [{ ...state.rutas[0], etapas: state.etapas }],
      loadRouteDetailBySlug: async () => ({
        ruta: state.rutas[0],
        etapas: state.etapas,
        reservasDegraded: false,
        reservasMap: new Map([['meliponas-caja-af-estandar', { slug: 'meliponas-caja-af-estandar', nombre: 'Caja AF', activo: true, estado_publicacion: 'publicado' }]]),
        proyectosPublicos: [],
        clinicaDudas: [],
      }),
    },
    '../../../lib/kh12-personal-routes': {
      loadUserRouteHydrationSources: async () =>
        currentSession
          ? {
              subjectKey: currentSession.subjectKey,
              estudianteDocumentId: currentSession.estudianteDocumentId,
              concesiones: [],
              derechos: [],
              matriculas: [],
              progresosLeccion: [],
              proyectos: state.proyectos
                .filter((p) => p.subject_key === currentSession.subjectKey)
                .map((p) => ({ ...p, hitos: state.hitos.filter((h) => h.proyecto === p.documentId) })),
              entregas: entregasList,
            }
          : null,
      hydrateActiveRoutesForUser: async (sources, routes) => {
        const res = routesCore.hydrateRoutePersonalStatus({
          ruta: routes[0],
          etapas: routes[0].etapas,
          proyectoUsuario: sources.proyectos[0],
          hitosProyecto: sources.proyectos[0]?.hitos || [],
          entregas: sources.entregas,
        });
        return { reservasDegraded: false, rutasActivas: sources.proyectos[0] ? [{ ruta: routes[0], proyecto: sources.proyectos[0], ...res }] : [] };
      },
    },
  });

  // 1. Sin sesión -> 401
  const unauthRes = await handler.GET({ request: new Request('http://localhost/api/mi-aprendizaje/rutas') });
  assert.equal(unauthRes.status, 401);

  // 2. Usuario A inicia ruta -> 201 + 1 hito creado; segundo llamado -> 200 y 0 hitos duplicados
  currentSession = { subjectKey: 'sub-user-a', estudianteDocumentId: 'est-a', email: 'a@example.com' };
  const start1 = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({ action: 'iniciar_ruta', rutaSlug: 'implementar-mi-meliponario' }),
    }),
  });
  assert.equal(start1.status, 201);
  const start1Json = await start1.json();
  assert.equal(start1Json.hitosCreados, 1);

  const start2 = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({ action: 'iniciar_ruta', rutaSlug: 'implementar-mi-meliponario' }),
    }),
  });
  assert.equal(start2.status, 200);
  const start2Json = await start2.json();
  assert.equal(start2Json.hitosCreados, 0);

  // 3. Usuario A actualiza su nodo externo 2a -> 200
  const extRes = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({
        action: 'actualizar_nodo_externo',
        proyectoDocumentId: start1Json.proyecto.documentId,
        nodoCodigo: 'n-tienda',
        estado: 'adquirido',
      }),
    }),
  });
  assert.equal(extRes.status, 200);

  // 4. Usuario B intenta modificar proyecto de Usuario A -> 403
  currentSession = { subjectKey: 'sub-user-b', estudianteDocumentId: 'est-b', email: 'b@example.com' };
  const crossRes = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({
        action: 'actualizar_nodo_externo',
        proyectoDocumentId: start1Json.proyecto.documentId,
        nodoCodigo: 'n-tienda',
        estado: 'pendiente',
      }),
    }),
  });
  assert.equal(crossRes.status, 403);

  // 5. Usuario A intenta cerrar logro sin evidencia verificada -> 422 PED-01
  currentSession = { subjectKey: 'sub-user-a', estudianteDocumentId: 'est-a', email: 'a@example.com' };
  const ped01Fail = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({
        action: 'publicar_logro_ruta',
        proyectoDocumentId: start1Json.proyecto.documentId,
        resumenLogro: 'Intentando cerrar sin evidencia',
        publicarEnComunidad: true,
      }),
    }),
  });
  assert.equal(ped01Fail.status, 422);

  // 6. Tras entregar evidencia aprobada, cierra y publica logro -> 200
  entregasList = [{ documentId: 'ent-1', estado_revision: 'aprobada', hito: { documentId: state.hitos[0].documentId, codigo: state.hitos[0].codigo } }];
  const okClose = await handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({
        action: 'publicar_logro_ruta',
        proyectoDocumentId: start1Json.proyecto.documentId,
        resumenLogro: 'Meliponario instalado y verificado',
        publicarEnComunidad: true,
      }),
    }),
  });
  assert.equal(okClose.status, 200);
  const okCloseJson = await okClose.json();
  assert.equal(okCloseJson.consentimiento_portafolio, true);
});

test('endpoint /api/operacion/rutas/[slug] exige auth, bloquea Grupo 2c y valida readiness al publicar', async () => {
  let opSession = null;
  let storedRuta = {
    documentId: 'ruta-1',
    slug: 'ruta-prueba',
    titulo: 'Ruta Prueba',
    objetivo_central: 'Objetivo',
    resultado_esperado: 'Resultado',
    estado_editorial: 'borrador',
  };
  let storedEtapas = [];

  const authStub = {
    opJson: (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
    requireOperator: async () => (opSession ? { ok: true, session: opSession } : { ok: false, response: new Response(JSON.stringify({ ok: false }), { status: 401 }) }),
    assertOperatorBrandScope: () => null,
    assertOperatorCapability: (session, _rec, cap) =>
      govCore.hasOperatorCapability(session, cap)
        ? null
        : new Response(JSON.stringify({ ok: false, code: 'forbidden' }), { status: 403 }),
  };

  const handler = await loadTsEndpoint('../src/pages/api/operacion/rutas/[slug].ts', {
    '../../../../lib/kh-governance-core.mjs': govCore,
    '../../../../lib/kh12-commerce-core.mjs': commerceCore12,
    '../../../../lib/kh12-routes-core.mjs': routesCore,
    '../../../../lib/operacion-recursos-auth': authStub,
    '../../../../lib/kh12-routes-loader': {
      fetchReservasEcosystemCatalog: async () => ({
        ok: true,
        degraded: false,
        items: [
          { documentId: 'r-2c', slug: 'item-2c', nombre: 'Servicio 2c', origen: 'marca_personal', clasificacion_ecosistema: 'servicio_tecnico_pendiente_formacion', activo: true, estado_publicacion: 'publicado' },
          { documentId: 'r-2a', slug: 'caja-af', nombre: 'Caja AF', origen: 'iwage_meliponas', clasificacion_ecosistema: 'bien_fisico_tienda', activo: true, estado_publicacion: 'publicado' },
        ],
      }),
      buildReservasSlugMap: (items) => new Map(items.map((x) => [x.slug, x])),
      loadRouteDetailBySlug: async () => ({
        ruta: storedRuta,
        etapas: storedEtapas,
        reservasDegraded: false,
        reservasMap: new Map([
          ['item-2c', { documentId: 'r-2c', slug: 'item-2c', clasificacion_ecosistema: 'servicio_tecnico_pendiente_formacion', activo: true, estado_publicacion: 'publicado' }],
          ['caja-af', { documentId: 'r-2a', slug: 'caja-af', clasificacion_ecosistema: 'bien_fisico_tienda', activo: true, estado_publicacion: 'publicado' }],
        ]),
      }),
    },
    '../../../../lib/strapi': {
      strapiFetch: async () => ({ data: [] }),
      strapiDelete: async () => {},
      strapiCreate: async (ep, data) => {
        if (ep === 'etapas-ruta') {
          const et = { ...data, documentId: `et-${storedEtapas.length + 1}`, nodos: [] };
          storedEtapas.push(et);
          return { data: et };
        }
        if (ep === 'nodos-ruta') {
          const et = storedEtapas.find((e) => e.documentId === data.etapa);
          et.nodos.push({ ...data, documentId: `n-${et.nodos.length + 1}` });
          return { data };
        }
        return { data };
      },
      strapiUpdate: async (_ep, _id, data) => {
        storedEtapas = storedEtapas;
        storedRuta = { ...storedRuta, ...data };
        return { data: storedRuta };
      },
    },
  });

  const res401 = await handler.GET({ params: { slug: 'ruta-prueba' }, request: new Request('http://localhost/api/operacion/rutas/ruta-prueba') });
  assert.equal(res401.status, 401);

  opSession = { username: 'admin', role: 'superadmin', editorialRoles: ['superadmin'], marcas: ['*'] };

  // Rechaza nodo 2c
  const res2c = await handler.PATCH({
    params: { slug: 'ruta-prueba' },
    request: new Request('http://localhost/api/operacion/rutas/ruta-prueba', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'save_structure',
        etapas: [
          {
            titulo: 'Etapa 1',
            orden: 1,
            nodos: [{ tipo_nodo: 'bien_fisico_tienda', reserva_recurso_slug: 'item-2c', rol_en_ruta: 'Intento 2c' }],
          },
        ],
      }),
    }),
  });
  assert.equal(res2c.status, 422);

  // Guarda y publica con nodo 2a válido
  storedEtapas = [];
  const resPublish = await handler.PATCH({
    params: { slug: 'ruta-prueba' },
    request: new Request('http://localhost/api/operacion/rutas/ruta-prueba', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'publish',
        etapas: [
          {
            titulo: 'Etapa 1',
            orden: 1,
            nodos: [{ tipo_nodo: 'bien_fisico_tienda', reserva_recurso_slug: 'caja-af', rol_en_ruta: 'Caja para colmena' }],
          },
        ],
      }),
    }),
  });
  assert.equal(resPublish.status, 200);
  const pubJson = await resPublish.json();
  assert.equal(pubJson.ruta.estado_editorial, 'publicado');
});
