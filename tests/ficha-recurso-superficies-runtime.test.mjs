// KH-14.3 — Las tres superficies que comparten la ficha de producto (home, /explorar y ficha de ruta)
// verificadas contra el SSR real construido. El modal se instancía en /explorar y en el home sin la
// ranura de acciones (solo la ruta la usa); si el componente vuelve a dar por hecho que el slot
// existe, esas páginas dejan de renderizar y este test lo detecta por HTTP y por el log del servidor.
//
// El home también trae aquí su agenda de encuentros: es la superficie más barata para comprobar que
// la sección se arma con el catálogo que la página ya carga y no con datos inventados.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

let srv = null;

const RECURSO = {
  id: 710,
  documentId: 'rec-smoke-ficha',
  slug: 'guia-smoke-ficha',
  titulo: 'Guía smoke de la ficha',
  resumen: 'Recurso sembrado para verificar el azulejo y su modal.',
  tipo_recurso: 'guia',
  categoria_slug: 'agroecologia-meliponicultura',
  estado_editorial: 'publicado',
  madurez_tecnica: 'revisado',
  // Uso aplicado en contexto solo se pinta si el recurso trae momentos y contextos: con ellos se puede
  // comprobar que el acordeón llega cerrado al HTML y que su contenido sigue publicado dentro.
  momentos_necesidad: ['resolver'],
  contextos_uso: ['campo'],
  _marcaDocId: 'marca-iwage-granja',
  publishedAt: new Date().toISOString(),
};

const RUTA = {
  id: 711,
  documentId: 'ruta-smoke-ficha',
  slug: 'ruta-smoke-ficha',
  titulo: 'Ruta smoke de la ficha',
  subtitulo: 'Una ruta con los cuatro tipos de nodo que pinta la ficha.',
  objetivo_central: 'Objetivo de prueba',
  resultado_esperado: 'Resultado de prueba',
  categoria_slug: 'agroecologia-meliponicultura',
  estado_editorial: 'publicado',
  madurez_tecnica: 'revisado',
  duracion_estimada_texto: '4 semanas',
  publishedAt: new Date().toISOString(),
  etapas: [
    {
      codigo: 'et-1',
      titulo: 'Etapa única',
      orden: 1,
      nodos: [
        {
          codigo: 'n-recurso',
          orden: 1,
          tipo_nodo: 'recurso_interno',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Base teórica del smoke.',
          recurso: {
            documentId: RECURSO.documentId,
            slug: RECURSO.slug,
            titulo: RECURSO.titulo,
            tipo_recurso: 'guia',
            estado_editorial: 'publicado',
          },
        },
        {
          codigo: 'n-caja',
          orden: 2,
          tipo_nodo: 'bien_fisico_tienda',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Alojar la colonia.',
          reserva_recurso_slug: 'meliponas-caja-af-estandar',
        },
        {
          codigo: 'n-hito',
          orden: 3,
          tipo_nodo: 'hito_aplicacion',
          criticidad: 'recomendado',
          titulo_override: 'Registrar la primera inspección',
          rol_en_ruta: 'Evidencia temprana.',
          config_json: { hito_template: { titulo: 'Registrar la primera inspección', dia_objetivo: 15 } },
        },
        {
          codigo: 'n-cierre',
          orden: 4,
          tipo_nodo: 'cierre_logro',
          criticidad: 'obligatorio',
          titulo_override: 'Publicar el logro',
        },
      ],
    },
  ],
};

// Edición abierta del recurso sembrado: alimenta la agenda del home vía item.edicionesAbiertas.
const EDICION = {
  id: 712,
  documentId: 'ed-smoke-agenda',
  codigo: 'ED-SMOKE-AGENDA',
  titulo: 'Jornada smoke de la agenda',
  estado: 'abierta',
  modalidad: 'presencial',
  tipo_evento: 'jornada',
  fecha_inicio: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
  horario_texto: '8:00 a. m. – 12:00 m.',
  ubicacion_o_url: 'Finca Escuela Iwagé',
  instructor_nombre: 'Ana Ruiz',
  cupo_maximo: 20,
  reservas_recurso_slug: '',
  recurso: { documentId: 'rec-smoke-ficha', slug: 'guia-smoke-ficha', titulo: 'Guía smoke de la ficha' },
  publishedAt: new Date().toISOString(),
};

async function getHtml(path) {
  const res = await fetch(`${srv.baseUrl}${path}`, { redirect: 'manual' });
  return { status: res.status, html: await res.text() };
}

before(async () => {
  srv = await startIsolatedFormacionServer();
  srv.store['recursos-conocimiento'].push(RECURSO);
  srv.store['rutas-conocimiento'] ??= [];
  srv.store['rutas-conocimiento'].push(RUTA);
  srv.store['ediciones-cohortes'].push(EDICION);
});

after(async () => {
  if (srv) await srv.stop();
});

test('/explorar pinta el azulejo con su modal aunque no le pase la ranura de acciones', async () => {
  const { status, html } = await getHtml('/explorar');
  assert.equal(status, 200, 'la página pública no puede caer por un slot ausente');
  assert.match(html, /recurso-trigger/, 'el azulejo de la ficha debe seguir en el HTML');
  assert.match(html, /<dialog id="modal-recurso-/, 'cada azulejo necesita su ficha modal');
  assert.ok(html.includes(RECURSO.titulo), 'el recurso sembrado debe aparecer en el listado');
});

test('el home sigue renderizando sus azulejos con la ficha centralizada en el componente', async () => {
  const { status, html } = await getHtml('/');
  assert.equal(status, 200);
  assert.doesNotMatch(html, /<set/, 'ninguna ranura debe llegar como elemento <set> al HTML');
});

test('el home monta la agenda con el encuentro sembrado y sin prometer cupos', async () => {
  const { status, html } = await getHtml('/');
  assert.equal(status, 200);
  assert.match(html, /<h2[^>]*>Agenda de encuentros<\/h2>/, 'la sección tiene su encabezado editorial');
  assert.ok(html.includes('Jornada smoke de la agenda'), 'el encuentro del catálogo aparece en la agenda');
  assert.ok(html.includes('Finca Escuela Iwagé'), 'el lugar se lee del dato de la edición');
  assert.match(html, /Aforo:<\/strong> 20 personas/, 'se publica el aforo, que sí es dato del catálogo');
  assert.doesNotMatch(html, /Cupos disponibles/, 'el home no afirma disponibilidad que no midió');
  assert.match(html, /href="\/comunidad"/, 'la sección deja la salida a la agenda completa');
});

test('la ficha de ruta usa el mismo modelo: hero, rejilla y una ficha modal por nodo', async () => {
  const { status, html } = await getHtml('/rutas/ruta-smoke-ficha');
  assert.equal(status, 200);
  assert.match(html, /<h1[^>]*>Ruta smoke de la ficha<\/h1>/, 'el título vive en el hero');
  assert.match(html, /class="ui-journey-grid"/, 'los nodos salen en la rejilla de hasta 6 por fila');
  const azulejos = html.match(/data-recurso="/g) || [];
  const fichas = html.match(/<dialog id="modal-recurso-/g) || [];
  assert.equal(azulejos.length, 4, 'un azulejo por nodo');
  assert.equal(fichas.length, azulejos.length, 'cada azulejo con su ficha modal');
  assert.equal(
    (html.match(/querySelectorAll\(`\.recurso-trigger`\)/g) || []).length,
    1,
    'el binding tarjeta→ficha viaja empaquetado una sola vez por página',
  );
  assert.equal((html.match(/Por qué está aquí/g) || []).length, 3, 'el objeto solo aparece si la ruta lo definió');
  // El invitado no tiene proyecto: el selector de estado autodeclarado no debe existir.
  assert.doesNotMatch(html, /data-ext-node-select="/, 'sin proyecto activo no se pinta el selector');
});

test('la ficha del recurso nace plegada y con la barra lateral en dos bloques', async () => {
  const { status, html } = await getHtml(`/p/${RECURSO.slug}`);
  assert.equal(status, 200);

  // Acordeones: el HTML publicado conserva el contenido, pero ningún acordeón llega abierto.
  assert.doesNotMatch(html, /<details class="ui-accordion[^"]*"[^>]*\sopen/, 'los acordeones nacen cerrados en el SSR');
  assert.match(html, /<details class="ui-accordion">[\s\S]{0,600}?Confianza y procedencia/, 'la procedencia es acordeón');
  assert.match(html, /aria-labelledby="uso-aplicado-title"/, 'el uso aplicado se nombra por su encabezado');
  assert.ok(html.includes('Resolver un problema urgente'), 'el cuerpo plegado sigue publicado en el HTML');
  assert.ok(html.includes('/explorar?momento=resolver'), 'la salida al filtro del catálogo se conserva dentro del acordeón');

  // Barra lateral: tarjeta de acceso + una sola tarjeta de acciones compactas.
  const aside = html.slice(html.indexOf('<aside'), html.indexOf('</aside>'));
  assert.ok(aside.length > 400, 'la barra lateral se renderizó');
  assert.equal((aside.match(/class="[^"]*\bui-card\b[^"]*"/g) || []).length, 2, 'dos bloques: acceso y acciones');
  assert.match(aside, /aria-label="Acciones sobre el recurso"/);
  assert.match(aside, /aria-label="Favoritos"/, 'la fila de favoritos sigue en la barra lateral');
  // Sin sesión el panel ofrece el acceso a iniciar sesión antes de guardar: el enlace no se pierde.
  assert.match(aside, /mi-cuenta\/login\?volver=%2Fp%2Fguia-smoke-ficha/, 'el favoritos de invitado conserva su retorno');
  assert.match(aside, /id="open-share-modal"/);
  // La fila compacta no puede conservar su propia tarjeta dentro del bloque de acciones.
  const inicioFavoritos = aside.lastIndexOf('<article', aside.indexOf('aria-label="Favoritos"'));
  assert.ok(inicioFavoritos >= 0, 'la fila de favoritos está en la barra lateral');
  assert.doesNotMatch(
    aside.slice(inicioFavoritos, aside.indexOf('>', inicioFavoritos) + 1),
    /ui-card/,
    'favoritos llega como fila, no como tarjeta anidada',
  );

  // Pestañas: tres píldoras gobernadas por aria-selected, sin las clases de solapa.
  assert.equal((html.match(/class="ui-ficha-tab"/g) || []).length, 3, 'las tres vistas de la ficha salen en píldora');
  assert.doesNotMatch(html, /rounded-t-\[var\(--radius-md\)\]/);
  // El contenedor se mira sobre el HTML servido, no sobre el fuente: `ui-tablist` añade borde inferior
  // de 2px y scroll horizontal, así que si la variante de píldora lo arrastrara la ficha saldría
  // subrayada sin que ningún pin de componente lo notara.
  const tablist = (html.match(/<[a-z]+[^>]*role="tablist"[^>]*>/i) || [''])[0];
  assert.ok(tablist, 'la ficha sirve su grupo de pestañas');
  assert.match(tablist, /aria-label="Secciones de la ficha"/, 'el grupo tiene nombre para lectores de pantalla');
  assert.match(tablist, /class="flex flex-wrap items-center gap-1\.5"/, 'el contenedor conserva la píldora de la hoja de componentes');
  assert.doesNotMatch(tablist, /ui-tablist/, 'la píldora no hereda el estilo de solapa (borde inferior y scroll)');
  for (const vista of ['resumen', 'casos', 'clinica']) {
    assert.match(html, new RegExp(`data-ficha-tab="${vista}"`), `el gancho ${vista} llega al DOM que leen las pruebas E2E`);
    assert.match(html, new RegExp(`id="ficha-tab-${vista}"`), `el id ${vista} es el que referencian los paneles con aria-labelledby`);
  }

  // Fichas modales de la página: si hay recomendaciones, cada azulejo tiene la suya y ningún id se repite.
  const ids = (html.match(/id="(modal-recurso-[^"]+)"/g) || []).map((s) => s.slice(4, -1));
  assert.equal(new Set(ids).size, ids.length, 'ningún id de ficha modal se repite en la ficha');
  if (html.includes('ui-journey-grid ui-journey-grid--cuatro')) {
    assert.match(html, /<dialog id="modal-recurso-rec-/, 'las recomendaciones usan la clave del carril y el slug');
  }
});

test('ninguna de las tres superficies lanzó un error de SSR al montar la ficha', () => {
  const logs = srv.serverLogs.join('');
  assert.doesNotMatch(logs, /TypeError: Cannot read properties of undefined/, `el SSR no puede fallar al leer el slot: ${logs.slice(-400)}`);
  assert.doesNotMatch(logs, /ResourceProductDialog/, 'el componente de la ficha no aparece en la traza de errores');
  assert.doesNotMatch(logs, /derivarAgendaHome|agenda-encuentros/, 'derivar la agenda no puede romper el SSR del home');
});
