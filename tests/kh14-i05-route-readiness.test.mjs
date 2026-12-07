import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import * as routesCore from '../src/lib/kh12-routes-core.mjs';
import * as projectsCore from '../src/lib/kh-projects-core.mjs';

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

function baseRuta(extra = {}) {
  return {
    documentId: 'ruta-meli-1',
    slug: 'implementar-mi-meliponario',
    titulo: 'Implementar mi meliponario',
    objetivo_central: 'Establecer un meliponario seguro',
    resultado_esperado: 'Meliponario operativo',
    categoria_slug: 'agroecologia-meliponicultura',
    estado_editorial: 'publicado',
    ...extra,
  };
}

function baseEtapas(extraNodoRecursoEstado = null) {
  return [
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
          recurso: {
            documentId: 'rec-guia',
            slug: 'meli-prae-educativo-escolar',
            titulo: 'Guía Meliponario',
            tipo_recurso: 'guia',
            estado_editorial: extraNodoRecursoEstado || 'publicado',
          },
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
}

function cajaCatalog(extra = {}) {
  return new Map([
    ['meliponas-caja-af-estandar', { slug: 'meliponas-caja-af-estandar', nombre: 'Caja AF', clasificacion_ecosistema: 'bien_fisico_tienda', activo: true, estado_publicacion: 'publicado', ...extra }],
  ]);
}

// ---------------------------------------------------------------------------
// HU-01-01 — regla única de viabilidad de inicio (unidades)
// ---------------------------------------------------------------------------

test('HU-01-01: ruta meliponario completa y disponible es iniciable', () => {
  const r = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta(),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog(),
    reservasDegraded: false,
  });
  assert.equal(r.iniciable, true);
  assert.deepEqual(r.blockers, []);
});

test('HU-01-01: hijo obligatorio retirado/en revisión bloquea por estado_editorial; recomendado solo avisa', () => {
  for (const estado of ['retirado', 'revision_tecnica', 'borrador']) {
    const r = routesCore.evaluateRouteLaunchReadiness({
      ruta: baseRuta(),
      etapas: baseEtapas(estado),
      reservasCatalogBySlug: cajaCatalog(),
    });
    assert.equal(r.iniciable, false, `estado hijo ${estado} debe bloquear`);
    assert.ok(r.blockers.some((b) => b.code === 'hijo_no_publicado' && b.dimension === 'estado_editorial'));
  }
  // nodo opcional con hijo no publicado => aviso, no bloqueo
  const etapas = baseEtapas();
  etapas[0].nodos[0].criticidad = 'opcional';
  etapas[0].nodos[0].recurso.estado_editorial = 'retirado';
  const r = routesCore.evaluateRouteLaunchReadiness({ ruta: baseRuta(), etapas, reservasCatalogBySlug: cajaCatalog() });
  assert.equal(r.iniciable, true);
  assert.ok(r.warnings.some((w) => w.code === 'hijo_no_publicado'));
});

test('HU-01-01: ruta sin etapas o sin nodos bloquea por estructura', () => {
  const v = routesCore.evaluateRouteLaunchReadiness({ ruta: baseRuta(), etapas: [], reservasCatalogBySlug: new Map() });
  assert.equal(v.iniciable, false);
  assert.ok(v.blockers.some((b) => b.code === 'ruta_sin_nodos'));
  const v2 = routesCore.evaluateRouteLaunchReadiness({ ruta: baseRuta(), etapas: [{ titulo: 'E', orden: 1, nodos: [] }], reservasCatalogBySlug: new Map() });
  assert.ok(v2.blockers.some((b) => b.code === 'ruta_sin_nodos'));
});

test('HU-01-01: madurez experimental bloquea; preliminar y superiores no', () => {
  const exp = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta({ madurez_tecnica: 'experimental' }),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog(),
  });
  assert.ok(exp.blockers.some((b) => b.code === 'madurez_experimental' && b.dimension === 'madurez'));
  for (const madurez of ['preliminar', 'revisado', 'validado', 'consolidado']) {
    const ok = routesCore.evaluateRouteLaunchReadiness({
      ruta: baseRuta({ madurez_tecnica: madurez }),
      etapas: baseEtapas(),
      reservasCatalogBySlug: cajaCatalog(),
    });
    assert.equal(ok.iniciable, true, `madurez ${madurez} no debe bloquear inicio`);
  }
});

test('HU-01-01: disponibilidad desconocida fail-closed (catálogo degradado o ítem ausente); opcional no bloquea', () => {
  const degraded = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta(),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog(),
    reservasDegraded: true,
  });
  assert.equal(degraded.iniciable, false);
  assert.equal(degraded.unknownState, true);
  assert.ok(degraded.blockers.some((b) => b.code === 'disponibilidad_desconocida' && b.dimension === 'desconocido'));

  const ausente = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta(),
    etapas: baseEtapas(),
    reservasCatalogBySlug: new Map(),
    reservasDegraded: false,
  });
  assert.ok(ausente.blockers.some((b) => b.code === 'externo_fuente_ausente'));

  // ítem externo opcional degradado: aviso, no bloqueo
  const etapas = baseEtapas();
  etapas[0].nodos[1].criticidad = 'opcional';
  const opt = routesCore.evaluateRouteLaunchReadiness({ ruta: baseRuta(), etapas, reservasCatalogBySlug: cajaCatalog(), reservasDegraded: true });
  assert.equal(opt.iniciable, true);
  assert.ok(opt.warnings.some((w) => w.code === 'disponibilidad_desconocida'));
});

test('HU-01-01: Grupo 2c y ítem inactivo bloquean por disponibilidad; estado de ruta no reconocido bloquea por desconocido', () => {
  const g2c = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta(),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog({ clasificacion_ecosistema: 'servicio_tecnico_pendiente_formacion' }),
  });
  assert.ok(g2c.blockers.some((b) => b.code === 'externo_grupo_2c' && b.dimension === 'disponibilidad'));

  const inactiva = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta(),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog({ activo: false }),
  });
  assert.ok(inactiva.blockers.some((b) => b.code === 'externo_no_disponible'));

  const raro = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta({ estado_editorial: 'sospechoso' }),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog(),
  });
  assert.equal(raro.iniciable, false);
  assert.equal(raro.unknownState, true);

  const retirado = routesCore.evaluateRouteLaunchReadiness({
    ruta: baseRuta({ estado_editorial: 'retirado' }),
    etapas: baseEtapas(),
    reservasCatalogBySlug: cajaCatalog(),
  });
  assert.ok(retirado.blockers.some((b) => b.code === 'ruta_estado_retirado'));
});

test('HU-01-01: derechos de acceso se diferencian y NO bloquean el inicio (D-KH12-04 modular)', () => {
  const etapas = baseEtapas();
  etapas[0].nodos.push({
    codigo: 'n-acomp',
    orden: 5,
    tipo_nodo: 'acompanamiento',
    criticidad: 'obligatorio',
    rol_en_ruta: 'Revisión de predio',
    recurso: { documentId: 'rec-acomp', slug: 'acomp-revision-predio', titulo: 'Revisión de predio', tipo_recurso: 'acompanamiento', estado_editorial: 'publicado' },
  });
  const r = routesCore.evaluateRouteLaunchReadiness({ ruta: baseRuta(), etapas, reservasCatalogBySlug: cajaCatalog() });
  assert.equal(r.iniciable, true, 'carecer de derecho no impide iniciar el recorrido modular');
  assert.ok(r.derechosRequeridos.some((d) => d.recursoSlug === 'acomp-revision-predio'));
});

// ---------------------------------------------------------------------------
// HU-01-02 — gate server-side en iniciar_ruta (endpoint con stubs)
// ---------------------------------------------------------------------------

function makeStateDb() {
  return {
    proyectos: [],
    hitos: [],
    routeDetail: {
      ruta: baseRuta(),
      etapas: baseEtapas(),
      reservasMap: cajaCatalog(),
      reservasDegraded: false,
    },
  };
}

async function makeHandler(state, opts = {}) {
  const ctx = { currentSession: null };
  const handler = await loadTsEndpoint('../src/pages/api/mi-aprendizaje/rutas.ts', {
    '../../../lib/kh12-routes-core.mjs': routesCore,
    '../../../lib/kh-projects-core.mjs': projectsCore,
    '../../../lib/strapi': {
      strapiFetch: async (endpoint, query = {}) => {
        if (endpoint === 'hitos-proyecto') {
          const pid = query?.filters?.proyecto?.documentId?.$eq;
          return { data: state.hitos.filter((h) => h.proyecto === pid) };
        }
        if (endpoint === 'proyectos-usuario' && opts.raceExisting) {
          return { data: opts.raceExisting };
        }
        return { data: [] };
      },
      strapiFetchOne: async () => ({ data: null }),
      strapiCreate: async (endpoint, data) => {
        if (endpoint === 'proyectos-usuario') {
          const row = {
            ...data,
            documentId: `proj-${state.proyectos.length + 1}`,
            ruta_conocimiento: { documentId: data.ruta_conocimiento, slug: state.routeDetail.ruta.slug },
            estudiante: { subject_key: data.subject_key },
          };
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
      strapiUpdate: async () => ({ data: {} }),
    },
    '../../../lib/portal-auth': {
      getPortalSessionToken: () => 'tok',
      getPortalSession: async () => ctx.currentSession,
    },
    '../../../lib/kh12-routes-loader': {
      loadPublishedRoutesCatalog: async () => [],
      loadRouteDetailBySlug: async () => state.routeDetail,
    },
    '../../../lib/kh12-personal-routes': {
      loadUserRouteHydrationSources: async () =>
        ctx.currentSession
          ? {
              subjectKey: ctx.currentSession.subjectKey,
              estudianteDocumentId: ctx.currentSession.estudianteDocumentId,
              concesiones: [],
              derechos: [],
              matriculas: [],
              progresosLeccion: [],
              entregas: [],
              proyectos: state.proyectos.filter((p) => p.subject_key === ctx.currentSession.subjectKey),
            }
          : null,
      hydrateActiveRoutesForUser: async () => ({ reservasDegraded: false, rutasActivas: [] }),
    },
  });
  return { handler, ctx };
}

function postIniciar(handler, rutaSlug = 'implementar-mi-meliponario') {
  return handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({ action: 'iniciar_ruta', rutaSlug }),
    }),
  });
}

test('HU-01-02: sesión ausente sigue siendo 401 antes que cualquier gate (sesión expirada)', async () => {
  const state = makeStateDb();
  const { handler } = await makeHandler(state);
  const res = await postIniciar(handler);
  assert.equal(res.status, 401);
  assert.equal(state.proyectos.length, 0);
});

test('HU-01-02: petición directa API sobre ruta inviable devuelve 409 ped01_readiness_required sin escrituras', async () => {
  const state = makeStateDb();
  state.routeDetail = {
    ...state.routeDetail,
    etapas: baseEtapas('retirado'),
  };
  const { handler, ctx } = await makeHandler(state);
  ctx.currentSession = { subjectKey: 'sub-est-1', estudianteDocumentId: 'est-1', email: 'e@x.co' };

  const res = await postIniciar(handler);
  assert.equal(res.status, 409);
  const j = await res.json();
  assert.equal(j.ok, false);
  assert.equal(j.code, 'ped01_readiness_required');
  assert.ok(Array.isArray(j.blockers) && j.blockers.length > 0);
  assert.ok(j.blockers.every((b) => typeof b.message === 'string' && b.code));
  // ausencia total de escrituras parciales
  assert.equal(state.proyectos.length, 0);
  assert.equal(state.hitos.length, 0);
});

test('HU-01-02: ruta viable inicia 201 y reintento es idempotente 200 sin duplicados', async () => {
  const state = makeStateDb();
  const { handler, ctx } = await makeHandler(state);
  ctx.currentSession = { subjectKey: 'sub-est-1', estudianteDocumentId: 'est-1', email: 'e@x.co' };

  const first = await postIniciar(handler);
  assert.equal(first.status, 201);
  const nProyectos = state.proyectos.length;
  assert.equal(nProyectos, 1);

  const second = await postIniciar(handler);
  assert.equal(second.status, 200);
  const j2 = await second.json();
  assert.equal(j2.hitosCreados, 0);
  assert.equal(state.proyectos.length, 1, 'el reintento no debe duplicar el proyecto');
});

test('HU-01-02: carrera — si otro request creó el proyecto en la ventana, no se duplica (re-chequeo server-side)', async () => {
  const state = makeStateDb();
  const racedProject = {
    documentId: 'proj-race-1',
    subject_key: 'sub-est-1',
    codigo: 'P-RACE',
    titulo: 'Mi proyecto (creado en paralelo)',
    ruta_conocimiento: { documentId: 'ruta-meli-1' },
    metadata_json: { ruta_slug: 'implementar-mi-meliponario', ruta_nodos_externos: {} },
  };
  // hydration sources llega vacía (carga previa a la carrera) pero el re-chequeo sí ve el existente
  const { handler, ctx } = await makeHandler(state, { raceExisting: [racedProject] });
  ctx.currentSession = { subjectKey: 'sub-est-1', estudianteDocumentId: 'est-1', email: 'e@x.co' };

  const res = await postIniciar(handler);
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.proyecto.documentId, 'proj-race-1');
  assert.equal(state.proyectos.length, 0, 'no debe crearse un segundo proyecto');
});

test('HU-01-02: proyecto ya iniciado sobre ruta que luego quedó inviable NO se re-gatea (recorrido histórico intacto)', async () => {
  const state = makeStateDb();
  const { handler, ctx } = await makeHandler(state);
  ctx.currentSession = { subjectKey: 'sub-est-1', estudianteDocumentId: 'est-1', email: 'e@x.co' };

  const first = await postIniciar(handler);
  assert.equal(first.status, 201);

  // el hijo obligatorio es retirado después de iniciar
  state.routeDetail = { ...state.routeDetail, etapas: baseEtapas('retirado') };
  const again = await postIniciar(handler);
  assert.equal(again.status, 200, 'ruta ya iniciada conserva acceso idempotente aunque luego se degrade');
  const j = await again.json();
  assert.equal(j.created, false);
});

// ---------------------------------------------------------------------------
//Guarda anti-rollback (PM-07): iniciar_ruta jamás puede quedar sin validación
// ---------------------------------------------------------------------------

test('guarda: el gate de viabilidad precede textualmente a la creación de proyectos-usuario', async () => {
  const src = await readFile(new URL('../src/pages/api/mi-aprendizaje/rutas.ts', import.meta.url), 'utf8');
  const gateIdx = src.indexOf('evaluateRouteLaunchReadiness({');
  const createIdx = src.indexOf("strapiCreate<Record<string, any>>('proyectos-usuario'");
  assert.ok(gateIdx > -1, 'iniciar_ruta debe evaluar la regla única de viabilidad (no es opcional)');
  assert.ok(createIdx > -1);
  assert.ok(gateIdx < createIdx, 'la evaluación debe ocurrir antes de cualquier creación de proyecto');
  assert.ok(src.includes("'ped01_readiness_required'"), 'el contrato 409 ped01_readiness_required debe permanecer');
});

// La ficha no puede inventarse su propio permiso: consume la misma regla única del servidor.
test('guarda: la ficha consume evaluateRouteLaunchReadiness y no calcula viabilidad propia', async () => {
  const src = await readFile(new URL('../src/pages/rutas/[slug].astro', import.meta.url), 'utf8');
  assert.ok(src.includes('evaluateRouteLaunchReadiness('), 'la ficha debe usar la regla única');
  assert.ok(!/estado_editorial\s*[=!]==?\s*['"]retirado['"]/.test(src), 'la UI no decide estados editoriales por su cuenta');
});

// HU-01-03 anti-rollback: tras un 409 por viabilidad la acción no puede volver a habilitarse.
test('guarda: un bloqueo del API deja la acción de inicio inhabilitada y comunicada', async () => {
  const src = await readFile(new URL('../src/pages/rutas/[slug].astro', import.meta.url), 'utf8');
  const inicio = src.indexOf("err?.code === 'ped01_readiness_required'");
  assert.ok(inicio > -1, 'el cliente debe distinguir el bloqueo de viabilidad de un error transitorio');
  const rama = src.slice(inicio, src.indexOf('return;', inicio));
  assert.ok(rama.length > 0 && rama.includes("setAttribute('disabled'"), 'la acción permanece deshabilitada');
  assert.ok(rama.includes("classList.remove('hidden')"), 'el bloqueo se muestra en pantalla');
  assert.ok(rama.includes('ruta-bloqueo-api'), 'el bloqueo se comunica con foco en el aviso');
  assert.ok(!rama.includes("removeAttribute('disabled')"), 'ningún rollback puede re-habilitar la acción tras un bloqueo de viabilidad');
  assert.ok(src.includes('id="ruta-bloqueo-api"'), 'existe contenedor de bloqueo para el caso cambio-de-estado-post-render');
});

