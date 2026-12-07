// KH-14.2 I0.6 (P6) — Unicidad de proyectos de ruta entre instancias del BFF (riesgo R-I05-02).
//
// Dos réplicas de `formacion_app` comparten la misma base Strapi. Antes de este incremento, dos
// requests concurrentes que pasaban ambos el re-chequeo previo (lectura → escritura sin restricción
// única que los serializea) creaban DOS proyectos `activo` para el mismo (estudiante, ruta), y el
// estudiante perdía el recorrido de uno de ellos. Aquí se fija el contrato corregido:
//   1. `codigo` del proyecto de ruta es derivado de (subject_key, ruta documentId): la base, que ya
//      impone UNIQUE sobre codigo, decide el ganador.
//   2. La pérdida de la carrera NO es un 500: se relee y se responde idempotente (created:false).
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

const RUTA = {
  documentId: 'ruta-meli-1',
  slug: 'implementar-mi-meliponario',
  titulo: 'Implementar mi meliponario',
  objetivo_central: 'Establecer un meliponario seguro',
  resultado_esperado: 'Meliponario operativo',
  categoria_slug: 'agroecologia-meliponicultura',
  estado_editorial: 'publicado',
};

const ETAPAS = [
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
          modalidad_entrega: 'descargable',
          estado_editorial: 'publicado',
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
    ],
  },
];

const RESERVAS_MAP = new Map([
  ['meliponas-caja-af-estandar', { slug: 'meliponas-caja-af-estandar', nombre: 'Caja AF', activo: true, estado_publicacion: 'publicado' }],
]);

/** @param {{proyectos: any[], hitos: any[]}} db */
function makeHandler(db, opts = {}) {
  const session = { subjectKey: 'sub-user-a', estudianteDocumentId: 'est-a', email: 'a@example.com' };
  let seq = 0;

  const strapiStub = {
    strapiFetch: async (endpoint, query = {}) => {
      if (endpoint === 'proyectos-usuario') {
        const f = query?.filters || {};
        const subject = f?.subject_key?.$eq;
        const rutaDoc = f?.ruta_conocimiento?.documentId?.$eq;
        const codigo = f?.codigo?.$eq;
        return {
          data: db.proyectos.filter(
            (p) =>
              (!subject || p.subject_key === subject) &&
              (!rutaDoc || p.ruta_conocimiento?.documentId === rutaDoc) &&
              (!codigo || p.codigo === codigo),
          ),
        };
      }
      if (endpoint === 'hitos-proyecto') {
        const pid = query?.filters?.proyecto?.documentId?.$eq;
        return { data: db.hitos.filter((h) => h.proyecto === pid) };
      }
      return { data: [] };
    },
    strapiFetchOne: async (endpoint, docId) => {
      if (endpoint === 'proyectos-usuario') {
        const found = db.proyectos.find((p) => p.documentId === docId);
        return found ? { data: found } : { data: null };
      }
      return { data: null };
    },
    strapiCreate: async (endpoint, data) => {
      if (endpoint === 'proyectos-usuario') {
        // Inyección de carrera: la otra instancia confirma su fila en la ventana que existe entre
        // el re-chequeo de esta petición y su INSERT.
        if (opts.raceInject) opts.raceInject(data);
        if (db.proyectos.some((p) => p.codigo === data.codigo)) {
          throw new Error(
            'Strapi POST /proyectos-usuario HTTP 409: {"error":{"name":"ApplicationError","message":"duplicate key value violates unique constraint \\"ux_proyectos_usuario_codigo\\""}}',
          );
        }
        seq += 1;
        const row = {
          ...data,
          documentId: `proj-${seq}`,
          ruta_conocimiento: { documentId: data.ruta_conocimiento, slug: RUTA.slug },
          estudiante: { subject_key: data.subject_key },
        };
        db.proyectos.push(row);
        return { data: row };
      }
      if (endpoint === 'hitos-proyecto') {
        const row = { ...data, documentId: `hito-${db.hitos.length + 1}` };
        db.hitos.push(row);
        return { data: row };
      }
      return { data };
    },
    strapiUpdate: async (endpoint, docId, data) => {
      const target = db.proyectos.find((p) => p.documentId === docId);
      if (target) Object.assign(target, data);
      return { data: target || data };
    },
  };

  return loadTsEndpoint('../src/pages/api/mi-aprendizaje/rutas.ts', {
    '../../../lib/kh12-routes-core.mjs': routesCore,
    '../../../lib/kh-projects-core.mjs': projectsCore,
    '../../../lib/strapi': strapiStub,
    '../../../lib/portal-auth': {
      getPortalSessionToken: () => 'tok',
      getPortalSession: async () => session,
    },
    '../../../lib/kh12-routes-loader': {
      loadPublishedRoutesCatalog: async () => [{ ...RUTA, etapas: ETAPAS }],
      loadRouteDetailBySlug: async () => ({
        ruta: RUTA,
        etapas: ETAPAS,
        reservasDegraded: false,
        reservasMap: RESERVAS_MAP,
        proyectosPublicos: [],
        clinicaDudas: [],
      }),
    },
    '../../../lib/kh12-personal-routes': {
      loadUserRouteHydrationSources: async () => ({
        subjectKey: session.subjectKey,
        estudianteDocumentId: session.estudianteDocumentId,
        concesiones: [],
        derechos: [],
        matriculas: [],
        progresosLeccion: [],
        proyectos: db.proyectos.map((p) => ({ ...p, hitos: db.hitos.filter((h) => h.proyecto === p.documentId) })),
        entregas: [],
      }),
      hydrateActiveRoutesForUser: async () => ({ reservasDegraded: false, rutasActivas: [] }),
    },
  });
}

function postIniciar(handler) {
  return handler.POST({
    request: new Request('http://localhost/api/mi-aprendizaje/rutas', {
      method: 'POST',
      body: JSON.stringify({ action: 'iniciar_ruta', rutaSlug: RUTA.slug }),
    }),
  });
}

test('deriveRouteProjectCode es una clave determinista, independiente del reloj y distinguible', () => {
  const code = projectsCore.deriveRouteProjectCode('sub-user-a', 'ruta-meli-1');
  assert.equal(code, projectsCore.deriveRouteProjectCode('sub-user-a', 'ruta-meli-1'), 'misma entrada, mismo codigo');
  assert.match(code, /^PRY-[0-9A-F]{16,}$/, 'conserva el prefijo PRY- y lleva el digest completo');
  assert.notEqual(code, projectsCore.deriveRouteProjectCode('sub-user-b', 'ruta-meli-1'));
  assert.notEqual(code, projectsCore.deriveRouteProjectCode('sub-user-a', 'ruta-cafe-1'));
  // La clave no puede depender del reloj: dos instancias que corren a un lado y otro de medianoche
  // UTC (o un retry al año siguiente) tienen que producir el MISMO codigo para que decida la base.
  assert.equal(projectsCore.deriveRouteProjectCode.length, 2, 'no acepta una fecha: la clave es estable en el tiempo');
});

test('iniciar_ruta escribe el codigo derivado y reutiliza el proyecto existente', async () => {
  const db = { proyectos: [], hitos: [] };
  const handler = await makeHandler(db);

  const first = await postIniciar(handler);
  assert.equal(first.status, 201);
  const firstJson = await first.json();
  assert.equal(firstJson.created, true);
  assert.equal(
    db.proyectos[0].codigo,
    projectsCore.deriveRouteProjectCode('sub-user-a', RUTA.documentId),
    'el proyecto de ruta nace con la clave derivada, no con un codigo aleatorio',
  );

  const second = await postIniciar(handler);
  assert.equal(second.status, 200);
  assert.equal((await second.json()).created, false);
  assert.equal(db.proyectos.length, 1, 'iniciar dos veces la misma ruta no duplica el proyecto');
});

test('R-I05-02: la instancia que pierde la carrera responde idempotente, no 500, y no duplica', async () => {
  const db = { proyectos: [], hitos: [] };
  let injected = false;
  const handler = await makeHandler(db, {
    raceInject: (intent) => {
      if (injected) return;
      injected = true;
      db.proyectos.push({
        ...intent,
        documentId: 'proj-otra-instancia',
        ruta_conocimiento: { documentId: intent.ruta_conocimiento, slug: RUTA.slug },
        estudiante: { subject_key: intent.subject_key },
      });
    },
  });

  const res = await postIniciar(handler);
  const body = await res.json();
  assert.notEqual(res.status, 500, 'la pérdida de carrera es un caso esperado, no un fallo del servidor');
  assert.equal(res.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.created, false);
  assert.equal(body.proyecto.documentId, 'proj-otra-instancia', 'se devuelve el proyecto que ganó la escritura');
  assert.equal(db.proyectos.length, 1, 'una sola fila por (estudiante, ruta) aunque dos instancias lo intenten');
});

test('guarda PM-07: iniciar_ruta no vuelve a un codigo aleatorio ni a un 500 en la carrera', async () => {
  const src = await readFile(new URL('../src/pages/api/mi-aprendizaje/rutas.ts', import.meta.url), 'utf8');
  assert.ok(
    src.includes('deriveRouteProjectCode(sources.subjectKey, detail.ruta.documentId)'),
    'el proyecto de ruta debe anclarse a la clave derivada de (subject_key, ruta)',
  );
  assert.ok(!src.includes('generateProjectCode()'), 'rutas.ts no puede volver a generar codigos aleatorios');
  assert.ok(
    src.includes('const recovery = await findRouteProjectBySubject('),
    'la escritura fallida debe reintentar la lectura por (subject_key, ruta) antes de devolver un error',
  );
});
