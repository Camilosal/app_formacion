import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Ficha de un nodo de ruta en el modelo de "ficha de producto" que pinta /explorar: la ficha base es la
// del recurso de origen (sin decorarla) y la ruta solo aporta su contexto (paso, etapa, objeto). Los
// nodos que no remiten a un recurso publicado salen de lo que el nodo realmente trae.
const { derivarFichaNodoRuta } = await import('../src/lib/ruta-nodo-ficha.mjs');
const { derivarFichaRecurso } = await import('../src/lib/recurso-ficha.mjs');

const leer = (rel) => readFile(new URL(rel, import.meta.url), 'utf8');

const item = {
  slug: 'frm-curso-manejo-meliponario',
  titulo: 'Manejo del meliponario',
  resumen: 'Curso base de manejo.',
  portadaUrl: '/images/cursos/hero-meliponas.webp',
  tipoRecurso: 'curso',
  tipoRecursoLabel: 'Curso',
  categoria: { nombreCorto: 'Agroecología y Granja' },
  modalidadEntregaLabel: 'Autoguiado',
  marca: { nombre: 'Iwagé Meliponas' },
  certificable: true,
  horasCertificadas: 8,
  adquirible: true,
  estadoDisponibilidadVisible: 'disponible',
  disponibilidadLabel: '',
  condicionAcceso: 'pago',
  precioCop: 180000,
  moneda: 'COP',
};

const etapa = { codigo: 'et-1', titulo: 'Fundamentos e insumos', orden: 1 };

function nodoRecurso(extra = {}) {
  return {
    codigo: 'n-curso',
    tipo_nodo: 'recurso_interno',
    criticidad: 'obligatorio',
    rol_en_ruta: 'Base teórica antes de manipular la colmena.',
    tituloVisible: 'Curso base del meliponario',
    pasoNumero: 2,
    href: '/p/frm-curso-manejo-meliponario',
    ...extra,
  };
}

// ---------------------------------------------------------------------------
// Nodos con recurso de origen
// ---------------------------------------------------------------------------

test('el nodo con recurso reutiliza intacta la ficha del catálogo y solo agrega contexto de ruta', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: nodoRecurso(),
    etapa,
    totalNodos: 6,
    item,
    categoriaLabel: 'Agroecología y Granja',
  });
  const base = derivarFichaRecurso(item);
  for (const campo of ['slug', 'url', 'imagen', 'descripcion', 'tipoLabel', 'categoriaLabel', 'modalidad', 'marca', 'precioCop', 'disponibilidad', 'condicionAcceso']) {
    assert.equal(ficha[campo], base[campo], `${campo} debe ser exactamente la ficha del catálogo`);
  }
  assert.equal(ficha.clave, 'n-curso');
  assert.equal(ficha.paso, 'Paso 2 de 6');
  assert.equal(ficha.etapa, 'Fundamentos e insumos');
  assert.equal(ficha.objeto, 'Base teórica antes de manipular la colmena.');
  assert.equal(ficha.badge, null, 'sin estado propio de ruta manda la disponibilidad del catálogo');
  assert.equal(ficha.ctaLabel, 'Ver recurso');
  assert.equal(ficha.externo, false);
});

test('la criticidad del nodo entra a la ficha como campo de la ruta, no del recurso', () => {
  const ficha = derivarFichaNodoRuta({ nodo: nodoRecurso({ criticidad: 'opcional' }), etapa, totalNodos: 6, item });
  assert.deepEqual(ficha.campos[0], ['En esta ruta', 'Opcional']);
  assert.deepEqual(ficha.campos.map(([etiqueta]) => etiqueta), ['En esta ruta', 'Tipo', 'Modalidad', 'Certificación', 'Marca']);
  // Sin criticidad reconocida no se inventa el campo
  const sinCriticidad = derivarFichaNodoRuta({ nodo: nodoRecurso({ criticidad: null }), etapa, item });
  assert.ok(!sinCriticidad.campos.some(([etiqueta]) => etiqueta === 'En esta ruta'));
  assert.equal(sinCriticidad.criticidadLabel, '');
});

test('el nodo puede renombrar su recurso y, si ya está en la cuenta, el destino y el badge cambian', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: nodoRecurso({ disponibleEnCuenta: true, href: '/aula/frm-curso-manejo-meliponario/modulo-1' }),
    etapa,
    item,
  });
  assert.equal(ficha.titulo, 'Curso base del meliponario', 'titulo_override gana sobre el título del recurso');
  assert.equal(ficha.url, '/aula/frm-curso-manejo-meliponario/modulo-1');
  assert.equal(ficha.ctaLabel, 'Abrir en tu cuenta');
  assert.deepEqual(ficha.badge, { texto: 'En tu cuenta', tono: 'success' });
  // Sin titulo_override sobrevive el del recurso; sin href útil no se inventa un destino
  const crudo = derivarFichaNodoRuta({ nodo: nodoRecurso({ tituloVisible: '', disponibleEnCuenta: true, href: '' }), etapa, item });
  assert.equal(crudo.titulo, 'Manejo del meliponario');
  assert.equal(crudo.url, '/p/frm-curso-manejo-meliponario');
  assert.equal(crudo.ctaLabel, 'Ver recurso');
});

test('un recurso cuyo haz no cargó no se disfraza de cierre ni hereda el badge de tienda', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: nodoRecurso({ tituloVisible: '', recurso: { slug: 'frm-curso-manejo-meliponario', titulo: 'Manejo del meliponario', marca: { nombre: 'Iwagé Meliponas' } } }),
    etapa,
    totalNodos: 6,
    item: null,
  });
  assert.equal(ficha.tipoLabel, 'Recurso');
  assert.equal(ficha.titulo, 'Manejo del meliponario');
  assert.equal(ficha.imagen, '', 'sin portada leída no se inventa fotografía');
  assert.equal(ficha.icono, 'documento');
  assert.equal(ficha.url, '/p/frm-curso-manejo-meliponario');
  assert.notEqual(ficha.badge.texto, 'Requiere hitos verificados');
  assert.equal(ficha.badge.texto, 'Aún no lo has empezado');
});

// ---------------------------------------------------------------------------
// Nodos de tienda (insumo y servicio físico)
// ---------------------------------------------------------------------------

test('el insumo de tienda pinta glifo en vez de foto y conserva referencia, estado y destino externo', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: {
      codigo: 'n-meli-caja',
      tipo_nodo: 'bien_fisico_tienda',
      criticidad: 'obligatorio',
      rol_en_ruta: 'Alojar la primera colonia.',
      tituloVisible: 'Caja AF Mediana',
      pasoNumero: 3,
      href: 'https://meliponas.iwage.co/productos/caja-af?utm_source=formacion',
      precioReferenciaCop: 240000,
      monedaReferencia: 'COP',
      disponibleTienda: true,
      estadoSincronizacionOrigen: 'webhook_reservas',
      estadoPersonal: 'adquirido',
      externo: { nombre: 'Caja AF', descripcion: 'Caja tecnificada.', origen: 'Iwagé Meliponas' },
    },
    etapa,
    totalNodos: 6,
    categoriaLabel: 'Agroecología y Granja',
    fmtPrecio: (v) => `$${v.toLocaleString('es-CO')}`,
  });
  assert.equal(ficha.imagen, '');
  assert.equal(ficha.icono, 'entregables');
  assert.equal(ficha.tipoLabel, 'Tienda');
  assert.equal(ficha.externo, true);
  assert.match(ficha.url, /^https:\/\/meliponas\.iwage\.co/);
  assert.equal(ficha.ctaLabel, 'Abrir en tienda');
  assert.deepEqual(ficha.badge, { texto: 'Disponible en tienda', tono: 'success' });
  assert.deepEqual(Object.fromEntries(ficha.campos), {
    Tipo: 'Tienda · Bien físico',
    Criticidad: 'Requerido',
    Etapa: 'Fundamentos e insumos',
    Referencia: '$240.000 COP',
    Origen: 'Sincronizado desde Reservas',
    'Tu estado': 'adquirido',
  });
});

test('el servicio físico sin confirmación de disponibilidad no inventa estado ni ancla muerta', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: {
      codigo: 'n-poli',
      tipo_nodo: 'servicio_fisico_tienda',
      criticidad: 'recomendado',
      tituloVisible: 'Polinización asistida',
      href: '#nodos-externos',
      disponibleTienda: false,
      externo: { nombre: 'Polinización' },
    },
    etapa,
  });
  assert.equal(ficha.icono, 'personas');
  assert.equal(ficha.tipoLabel, 'Ecosistema');
  assert.equal(ficha.ctaLabel, 'Abrir en reservas');
  assert.equal(ficha.url, '', '#nodos-externos no existe en la página: mejor no ofrecer CTA');
  assert.deepEqual(ficha.badge, { texto: 'Disponibilidad por confirmar', tono: 'neutral' });
  assert.equal(ficha.titulo, 'Polinización asistida');
});

// ---------------------------------------------------------------------------
// Hitos y cierre
// ---------------------------------------------------------------------------

test('el hito expone la plantilla editorial y lleva a registrar evidencia en el proyecto', () => {
  const ficha = derivarFichaNodoRuta({
    nodo: {
      codigo: 'n-hito-1',
      tipo_nodo: 'hito_aplicacion',
      criticidad: 'obligatorio',
      rol_en_ruta: 'Verificar el sitio antes de instalar.',
      tituloVisible: 'Evaluar el sitio',
      pasoNumero: 5,
      href: '/mi-aprendizaje/proyectos',
      config_json: {
        hito_template: {
          titulo: 'Evaluar el sitio',
          descripcion: 'Registro de sombra, agua y predadores.',
          dia_objetivo: 15,
          evidencia_esperada: 'Foto con escala y coordenadas',
        },
      },
    },
    etapa,
    totalNodos: 6,
  });
  assert.equal(ficha.icono, 'resultados');
  assert.equal(ficha.tipoLabel, 'Hito');
  assert.equal(ficha.descripcion, 'Registro de sombra, agua y predadores.');
  assert.equal(ficha.url, '/mi-aprendizaje/proyectos');
  assert.equal(ficha.ctaLabel, 'Registrar evidencia');
  assert.equal(ficha.externo, false);
  assert.deepEqual(ficha.campos.slice(3), [
    ['Evidencia esperada', 'Foto con escala y coordenadas'],
    ['Día objetivo', 'Día 15'],
  ]);
  assert.deepEqual(ficha.badge, { texto: 'Pendiente de evidencia', tono: 'neutral' });
});

test('el cierre solo ofrece publicar cuando hay proyecto y hitos verificados', () => {
  const base = {
    codigo: 'n-cierre',
    tipo_nodo: 'cierre_logro',
    criticidad: 'obligatorio',
    tituloVisible: 'Publicar mi logro',
    pasoNumero: 6,
    href: '#cierre-logro',
    config_json: { cierre: { titulo: 'Meliponario en producción', descripcion: 'Resumen consolidado.' } },
  };
  const invitado = derivarFichaNodoRuta({ nodo: { ...base, canCloseLogro: false }, etapa, totalNodos: 6 });
  assert.equal(invitado.url, '', 'sin ancla #cierre-logro en la página no se publica un CTA inerte');
  assert.deepEqual(invitado.badge, { texto: 'Requiere hitos verificados', tono: 'neutral' });

  const listo = derivarFichaNodoRuta({ nodo: { ...base, canCloseLogro: true }, etapa, totalNodos: 6 });
  assert.equal(listo.url, '#cierre-logro');
  assert.equal(listo.ctaLabel, 'Publicar logro');
  assert.deepEqual(listo.badge, { texto: 'Listo para cerrar', tono: 'info' });

  const publicado = derivarFichaNodoRuta({ nodo: { ...base, completado: true, estadoPersonal: 'publicado' }, etapa, totalNodos: 6 });
  assert.deepEqual(publicado.badge, { texto: 'Logro publicado', tono: 'success' });
});

test('el objeto vacío no deja un bloque huérfano en el modal', () => {
  const ficha = derivarFichaNodoRuta({ nodo: { codigo: 'n-x', tipo_nodo: 'cierre_logro', rol_en_ruta: '   ' }, etapa });
  assert.equal(ficha.objeto, '');
  assert.equal(ficha.paso, '');
});

// ---------------------------------------------------------------------------
// Contrato de la superficie /rutas/[slug]
// ---------------------------------------------------------------------------

test('la ficha de ruta pinta los nodos con el modelo de /explorar: rejilla de 6 y modal por nodo', async () => {
  const src = await leer('../src/pages/rutas/[slug].astro');
  assert.match(src, /import ResourceTileCard from '\.\.\/\.\.\/components\/recurso\/ResourceTileCard\.astro'/);
  assert.match(src, /import ResourceProductDialog from '\.\.\/\.\.\/components\/recurso\/ResourceProductDialog\.astro'/);
  assert.match(src, /import { derivarFichaNodoRuta } from '\.\.\/\.\.\/lib\/ruta-nodo-ficha\.mjs'/);
  assert.match(src, /class="ui-journey-grid">/, 'los azulejos van en la rejilla de hasta 6 por fila');
  assert.match(src, /<ResourceTileCard ficha=\{ficha\} index=\{clave\}/, 'el azulejo consume la ficha derivada de la ruta');
  assert.match(src, /<ResourceProductDialog ficha=\{ficha\} index=\{clave\}>/, 'el modal se abre con la misma ficha');
  assert.match(src, /projectPublicResource\(\{ \.\.\.bundle/, 'la ficha base sale del único normalizador del catálogo público');

  // La rejilla de 3 columnas y la nube hover desaparecen: su contenido vive ahora en el modal.
  assert.doesNotMatch(src, /grid gap-4 sm:grid-cols-2 lg:grid-cols-3/, 'adiós a la rejilla de 3 por fila');
  assert.doesNotMatch(src, /role="tooltip"/, 'la nube de hover se retira en favor del modal');
  assert.doesNotMatch(src, /ROUTE_NODE_TYPE_LABELS/, 'las etiquetas de nodo las decide el helper, no la plantilla');
});

test('las acciones del nodo viven dentro de su modal y no se duplican en la rejilla', async () => {
  const src = await leer('../src/pages/rutas/[slug].astro');
  assert.equal((src.match(/data-ext-node-select=/g) || []).length, 1, 'el selector de estado existe una sola vez, dentro del modal');
  const acciones = src.indexOf('<div slot="acciones"');
  const cierre = src.indexOf('</ResourceProductDialog>');
  assert.ok(acciones > -1 && cierre > acciones, 'el slot de acciones cuelga de ResourceProductDialog');
  assert.equal((src.match(/slot="acciones"/g) || []).length, 1, 'una sola ranura de acciones por plantilla');
  assert.match(src.slice(acciones, cierre), /data-ext-node-select=/, 'el selector de estado vive dentro del modal');
});

test('la ficha de ruta abre con hero de imagen, título, subtítulo y tags', async () => {
  const src = await leer('../src/pages/rutas/[slug].astro');
  assert.match(src, /<Hero\b/, 'la ficha usa la primitiva Hero, como las otras páginas de detalle');
  assert.match(src, /image=\{heroImagen\}/);
  assert.match(src, /const heroImagen = ruta \? resolveProgramaCover\(ruta\)/, 'la portada sigue la regla única del catálogo');
  assert.match(src, /title=\{ruta\.titulo\}/);
  assert.match(src, /description=\{ruta\.subtitulo \|\| ruta\.objetivo_central\}/);
  assert.match(src, /\{tagsRuta\.map\(\(tag\) => <span class="ui-badge">\{tag\}<\/span>\)\}/, 'las etiquetas editoriales se pintan como tags');
  assert.match(src, /Nivel \{nivelLabel\}/);
  assert.match(src, /\{categoria && <span class="ui-badge">\{categoria\.nombreCorto\}<\/span>\}/);
  // El único h1 de la página lo aporta el hero: la tarjeta de estado ya no duplica el título.
  assert.equal((src.match(/<h1\b/g) || []).length, 0, 'el título vive solo en el hero');
});

test('la vinculación tarjeta→modal vive en el componente y no se replica en cada plantilla', async () => {
  const tile = await leer('../src/components/recurso/ResourceTileCard.astro');
  assert.match(tile, /<script>[\s\S]*querySelectorAll\('\.recurso-trigger'\)[\s\S]*showModal\(\)/);
  for (const rel of ['../src/pages/explorar.astro', '../src/pages/index.astro', '../src/pages/rutas/[slug].astro']) {
    const src = await leer(rel);
    assert.doesNotMatch(src, /querySelectorAll\('\.recurso-trigger'\)/, `${rel} no debe volver a vincular la ficha`);
  }
});

test('el modal pinta el contexto de la ruta y omite el bloque cuando viene vacío', async () => {
  const dialog = await leer('../src/components/recurso/ResourceProductDialog.astro');
  assert.match(dialog, /\{ficha\.objeto && \(/, 'el objeto del nodo solo aparece si la ruta lo definió');
  assert.match(dialog, /Por qué está aquí/);
  assert.match(dialog, /await Astro\.slots\.render\('acciones'\)/, 'un slot vacío no debe heredar separación en el modal');
  // set:html es una directiva de Astro: escrita como etiqueta (<set:html={…} />) renderiza un elemento
  // <set :html="…"> y el selector de estado del nodo nunca llega al DOM.
  assert.match(dialog, /<div class="mt-4" set:html=\{accionesHtml\} \/>/, 'las acciones del slot se inyectan como marcado real');
  assert.doesNotMatch(dialog, /<set:html=/, 'no existe la etiqueta <set:html>; solo la directiva sobre un elemento');
  assert.match(dialog, /\{ficha\.paso && <span>\{ficha\.paso\}<\/span>\}/);
  assert.match(dialog, /target=\{ficha\.externo \? '_blank' : undefined\}/, 'el destino externo abre en otra pestaña con rel de seguridad');
});
