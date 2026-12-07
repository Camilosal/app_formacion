// KH-14.2 I0.5 — Verificación runtime aislada (escenario V06 de PM-06 y precondición P3).
// Ejecuta el servidor SSR real (dist/server/entry.mjs) contra el mock Strapi/Redis/SMTP del
// harness: cuenta de estudiante real vía magic link, rutas viables e inviables sembradas,
// gate server-side 409 sin escrituras parciales, idempotencia, cambio de disponibilidad y
// comunicación mínima del bloqueo en la ficha (HU-01-03).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

let srv = null;
let studentCookie = '';

const EST_EMAIL = 'estudiante.i05@prueba.iwage.co';
const EST_SUBJECT = 'sub-i05-estudiante';

function rutaFixture({ slug, titulo, nodos, estado = 'publicado' }) {
  return {
    id: 900 + slug.length,
    documentId: `ruta-${slug}`,
    slug,
    titulo,
    subtitulo: 'Prueba de viabilidad I0.5',
    objetivo_central: 'Objetivo de prueba',
    resultado_esperado: 'Resultado de prueba',
    categoria_slug: 'agroecologia-meliponicultura',
    estado_editorial: estado,
    madurez_tecnica: 'revisado',
    duracion_estimada_texto: '4 semanas',
    publishedAt: new Date().toISOString(),
    etapas: [{ codigo: 'et-1', titulo: 'Etapa única', orden: 1, nodos }],
  };
}

function nodoRecursoInterno(codigo, estadoHijo, criticidad = 'obligatorio') {
  return {
    codigo,
    orden: 1,
    tipo_nodo: 'recurso_interno',
    criticidad,
    rol_en_ruta: 'Guía base',
    recurso: {
      documentId: `rec-${codigo}`,
      slug: `recurso-${codigo}`,
      titulo: `Recurso ${codigo}`,
      tipo_recurso: 'guia',
      estado_editorial: estadoHijo,
    },
  };
}

const NODO_HITO = {
  codigo: 'n-hito',
  orden: 2,
  tipo_nodo: 'hito_aplicacion',
  criticidad: 'obligatorio',
  titulo_override: 'Instalar colmena',
  rol_en_ruta: 'Evidencia inicial',
  config_json: { hito_template: { titulo: 'Instalar colmena', dia_objetivo: 15 } },
};

const NODO_CIERRE = {
  codigo: 'n-cierre',
  orden: 3,
  tipo_nodo: 'cierre_logro',
  criticidad: 'obligatorio',
  titulo_override: 'Publicar logro',
  rol_en_ruta: 'Cierre comunitario',
};

// Catálogo Reservas del mock siempre devuelve items = [] (POST /mock-reservas no lista recursos):
// un nodo externo obligatorio debe producir siempre bloqueo por disponibilidad fail-closed.
const NODO_EXTERNO_OBLIGATORIO = {
  codigo: 'n-caja',
  orden: 2,
  tipo_nodo: 'bien_fisico_tienda',
  criticidad: 'obligatorio',
  rol_en_ruta: 'Caja tecnificada',
  reserva_recurso_slug: 'meliponas-caja-af-estandar',
};

async function postIniciar(rutaSlug, { cookie = studentCookie } = {}) {
  const res = await fetch(`${srv.baseUrl}/api/mi-aprendizaje/rutas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify({ action: 'iniciar_ruta', rutaSlug }),
  });
  return { status: res.status, json: await res.json() };
}

async function ssrFicha(slug, cookie = studentCookie) {
  const res = await fetch(`${srv.baseUrl}/rutas/${slug}`, {
    headers: cookie ? { Cookie: cookie } : {},
    redirect: 'manual',
  });
  return { status: res.status, html: await res.text() };
}

// El SMTP simulado captura el cuerpo en quoted-printable: el `=` del query string llega como
// `=3D` y las líneas largas traen saltos blandos `=\r\n`. Se normaliza antes de casar el token.
function decodeQuotedPrintable(raw) {
  return raw
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

async function waitFor(cond, ms, step = 50) {
  const deadline = Date.now() + ms;
  while (Date.now() + step <= deadline) {
    const val = cond();
    if (val) return val;
    await new Promise((r) => setTimeout(r, step));
  }
  return cond();
}

before(async () => {
  srv = await startIsolatedFormacionServer({ enableSmtp: true });

  // P3: datos de prueba + cuenta de estudiante sembrada con identidad estable.
  srv.store.estudiantes.push({
    id: 501,
    documentId: 'est-i05-1',
    subject_key: EST_SUBJECT,
    email: EST_EMAIL,
    nombre: 'Estudiante I05',
    reservas_user_id: null,
    reservas_cliente_id: null,
    iwagranja_user_id: null,
    entitlements_json: [],
    publishedAt: new Date().toISOString(),
  });

  // El mock solo pre-crea colecciones conocidas; las demás se inicializan aquí (el servidor
  // las crearía perezosamente al primer request, pero el seed necesita el arreglo).
  srv.store['rutas-conocimiento'] ??= [];
  srv.store['hitos-proyecto'] ??= [];
  srv.store['rutas-conocimiento'].push(
    rutaFixture({
      slug: 'ruta-viable-i05',
      titulo: 'Ruta viable (prueba I0.5)',
      nodos: [nodoRecursoInterno('n-guia', 'publicado'), NODO_HITO, NODO_CIERRE],
    }),
    rutaFixture({
      slug: 'ruta-bloqueada-estado-i05',
      titulo: 'Ruta bloqueada por estado editorial (prueba I0.5)',
      // hijo obligatorio retirado => blocker estado_editorial
      nodos: [nodoRecursoInterno('n-guia-ret', 'retirado'), NODO_HITO, NODO_CIERRE],
    }),
    rutaFixture({
      slug: 'ruta-bloqueada-dispo-i05',
      titulo: 'Ruta bloqueada por disponibilidad (prueba I0.5)',
      // externo obligatorio ausente del catálogo => blocker disponibilidad fail-closed
      nodos: [nodoRecursoInterno('n-guia-ext', 'publicado'), NODO_EXTERNO_OBLIGATORIO, NODO_CIERRE],
    }),
  );

  // Inicio de sesión real del estudiante: magic link solicitado -> correo capturado ->
  // consumir token -> cookie de sesión del portal.
  const reqRes = await fetch(`${srv.baseUrl}/api/auth/magic-request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EST_EMAIL, redirectTo: '/mi-aprendizaje' }),
  });
  assert.equal(reqRes.status, 200, 'magic-request debe aceptar el correo sembrado');
  await reqRes.json();

  const found = await waitFor(() => {
    for (const m of srv.smtpMessages) {
      if (!m.to.some((a) => a.includes(EST_EMAIL))) continue;
      const cuerpo = decodeQuotedPrintable(m.raw);
      const match = cuerpo.match(/\/auth\/magic\?token=([A-Za-z0-9_-]{24,})/);
      if (match) return `/auth/magic?token=${match[1]}`;
    }
    return null;
  }, 5000);
  assert.ok(
    found,
    `el correo de magic link debe llegar al SMTP simulado (mensajes=${srv.smtpMessages.length}; logs=${srv.serverLogs.join('').slice(-300)})`,
  );

  const magicRes = await fetch(`${srv.baseUrl}${found}`, { redirect: 'manual' });
  assert.equal(magicRes.status, 302, 'consumir el magic link debe redirigir a Mi aprendizaje');
  const setCookie = magicRes.headers.get('set-cookie') || '';
  assert.match(setCookie, /formacion_session=/, 'la respuesta debe emitir la cookie de sesión');
  studentCookie = setCookie.split(';')[0];
  assert.ok(studentCookie.startsWith('formacion_session='));
});

after(async () => {
  if (srv) await srv.stop();
});

test('P3/V06: la sesión de estudiante quedó activa (GET rutas activa retorna 200)', async () => {
  const res = await fetch(`${srv.baseUrl}/api/mi-aprendizaje/rutas`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.ok, true);
});

test('HU-01-03 runtime: ficha SSR de ruta viable ofrece el botón de inicio sin panel de bloqueo', async () => {
  const { status, html } = await ssrFicha('ruta-viable-i05');
  assert.equal(status, 200);
  assert.ok(html.includes('id="btn-iniciar-ruta"'), 'la ruta viable debe conservar el botón de inicio');
  assert.ok(!html.includes('id="ruta-bloqueo"'), 'no debe mostrarse el panel de bloqueo');
});

test('HU-01-02 runtime: petición directa API a ruta inviable devuelve 409 ped01_readiness_required sin escrituras', async () => {
  const proyectosAntes = srv.store['proyectos-usuario'].length;
  const hitosAntes = srv.store['hitos-proyecto'].length;

  const { status, json } = await postIniciar('ruta-bloqueada-estado-i05');
  assert.equal(status, 409);
  assert.equal(json.ok, false);
  assert.equal(json.code, 'ped01_readiness_required');
  assert.ok(Array.isArray(json.blockers) && json.blockers.length > 0);
  assert.ok(json.blockers.some((b) => b.code === 'hijo_no_publicado' && b.dimension === 'estado_editorial'));
  assert.equal(json.unknownState, false);

  assert.equal(srv.store['proyectos-usuario'].length, proyectosAntes, 'cero proyectos escritos');
  assert.equal(srv.store['hitos-proyecto'].length, hitosAntes, 'cero hitos escritos');
});

test('HU-01-02 runtime: externo obligatorio no confirmable bloquea fail-closed con dimension desconocido', async () => {
  const { status, json } = await postIniciar('ruta-bloqueada-dispo-i05');
  assert.equal(status, 409);
  assert.equal(json.code, 'ped01_readiness_required');
  // "no confirmado" (desconocido) se distingue de "confirmado no disponible" (disponibilidad):
  // el primero admite reintento, el segundo exige cambiar la dependencia.
  const blocker = json.blockers.find((b) => b.code === 'externo_fuente_ausente');
  assert.ok(blocker, `se esperaba externo_fuente_ausente, got: ${JSON.stringify(json.blockers)}`);
  assert.equal(blocker.dimension, 'desconocido');
  assert.equal(blocker.nodoCodigo, 'n-caja');
  assert.equal(json.unknownState, true, 'el estado no confirmable debe exponerse como unknownState');
  assert.equal(srv.store['proyectos-usuario'].filter((p) => p.subject_key === EST_SUBJECT).length, 0);

  const { html } = await ssrFicha('ruta-bloqueada-dispo-i05');
  assert.ok(html.includes('id="ruta-bloqueo"'), 'la ficha también debe comunicar el bloqueo por disponibilidad');
  assert.ok(html.includes('catálogo del ecosistema'), 'el mensaje debe explicar la causa real');
});

test('HU-01-02 runtime: sin sesión el API sigue respondiendo 401 antes del gate', async () => {
  const { status, json } = await postIniciar('ruta-bloqueada-estado-i05', { cookie: '' });
  assert.equal(status, 401);
  assert.equal(json.code, 'auth_required');
});

test('HU-01-03 runtime: ficha SSR de ruta bloqueada comunica el bloqueo con foco y alternativas', async () => {
  const { status, html } = await ssrFicha('ruta-bloqueada-estado-i05');
  assert.equal(status, 200);
  assert.ok(html.includes('id="ruta-bloqueo"'), 'debe renderizar el panel de bloqueo');
  assert.ok(html.includes('role="alert"'), 'el panel debe ser anunciante para lectores de pantalla');
  assert.ok(html.includes('Esta ruta no puede iniciarse por ahora'));
  assert.ok(html.includes('Ruta no iniciable ahora'), 'el botón debe quedar deshabilitado con texto claro');
  assert.match(html, /<button type="button" class="ui-button" disabled aria-disabled="true"/);
  assert.ok(html.includes('Mientras tanto puedes'), 'debe ofrecer alternativas reales');
  assert.ok(!html.includes('id="btn-iniciar-ruta"'), 'no debe quedar un botón de inicio activo');
});

test('HU-01-02 runtime: ruta viable inicia 201 y reintento es idempotente 200 sin duplicados', async () => {
  const first = await postIniciar('ruta-viable-i05');
  assert.equal(first.status, 201);
  assert.equal(first.json.created, true);
  assert.equal(first.json.hitosCreados >= 1, true, 'el inicio legítimo conserva la creación de hitos');
  const mios = srv.store['proyectos-usuario'].filter((p) => p.subject_key === EST_SUBJECT);
  assert.equal(mios.length, 1);

  const second = await postIniciar('ruta-viable-i05');
  assert.equal(second.status, 200);
  assert.equal(second.json.created, false);
  assert.equal(second.json.proyecto.documentId, first.json.proyecto.documentId);
  const mios2 = srv.store['proyectos-usuario'].filter((p) => p.subject_key === EST_SUBJECT);
  assert.equal(mios2.length, 1, 'el reintento no duplica el proyecto');
  assert.equal(srv.store['hitos-proyecto'].filter((h) => h.proyecto === mios2[0].documentId).length >= 1, true);
});

test('HU-01-02/03 runtime: cambio de disponibilidad — al reparar el hijo retirado la ruta vuelve a ser iniciable', async () => {
  const etapa = srv.store['rutas-conocimiento'].find((r) => r.slug === 'ruta-bloqueada-estado-i05');
  etapa.etapas[0].nodos[0].recurso.estado_editorial = 'publicado';

  const { status, json } = await postIniciar('ruta-bloqueada-estado-i05');
  assert.equal(status, 201, 'reparada la dependencia obligatoria, el gate debe dejar pasar');
  assert.equal(json.created, true);

  const { html } = await ssrFicha('ruta-bloqueada-estado-i05');
  assert.ok(!html.includes('id="ruta-bloqueo"'), 'tras iniciar, la ficha muestra el proyecto activo, no el bloqueo');
});

test('HU-01-02 runtime: proyecto ya iniciado no se re-gatea si la ruta se degrada después', async () => {
  const ruta = srv.store['rutas-conocimiento'].find((r) => r.slug === 'ruta-viable-i05');
  ruta.etapas[0].nodos[0].recurso.estado_editorial = 'retirado';

  const again = await postIniciar('ruta-viable-i05');
  assert.equal(again.status, 200, 'el recorrido histórico conserva acceso idempotente');
  assert.equal(again.json.created, false);

  const { html } = await ssrFicha('ruta-viable-i05');
  assert.ok(html.includes('Proyecto activo'), 'la ficha sigue mostrando el proyecto en curso');
});
