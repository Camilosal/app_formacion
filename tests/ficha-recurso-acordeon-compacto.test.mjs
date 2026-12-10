// KH-14 / ficha de recurso (/p/[slug]): la columna principal deja de exigir scroll para leer lo
// secundario y la barra lateral deja de ser cuatro tarjetas apiladas.
//
// Estos contratos fijan cinco comportamientos:
//   1. "Uso aplicado en contexto" y "Confianza y procedencia" son acordeones que nacen cerrados.
//   2. El temario muestra los cuatro primeros módulos y pliega el resto con un solo bucle.
//   3. Los carriles de recomendación usan el modelo azulejo + ficha modal (cuatro por fila).
//   4. Favoritos, Compartir y Versión caben en una sola tarjeta compacta de la barra lateral.
//   5. Las tres pestañas de la ficha adoptan el formato píldora de las secciones del temario.
//
// Se comprueban sobre la fuente y la hoja de componentes porque son decisiones de estructura: el
// render real (acordeón cerrado en el HTML, dos tarjetas en el aside) se verifica contra el SSR
// construido en tests/ficha-recurso-superficies-runtime.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { derivarFichaRecomendacion } from '../src/lib/resource-recommendations-core.mjs';

const leer = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const css = leer('../src/styles/components.css');
const ficha = leer('../src/pages/p/[slug].astro');
const contents = leer('../src/components/recurso/ResourceContents.astro');
const procedencia = leer('../src/components/recurso/ResourceProvenance.astro');
const recomendaciones = leer('../src/components/recurso/ResourceRecommendations.astro');
const favoritos = leer('../src/components/recurso/ResourceCollectionsPanel.astro');
const compartir = leer('../src/components/recurso/ResourceSharePanel.astro');
const versiones = leer('../src/components/recurso/ResourceVersions.astro');
const acceso = leer('../src/components/recurso/ResourceAccessPanel.astro');
const inscripcion = leer('../src/components/recurso/ResourceEnrollmentDialog.astro');
const comunidad = leer('../src/components/recurso/ResourceCommunityTabs.astro');

// Etiqueta `<details ...>` que abre la tarjeta donde aparece `marcador`: así se comprueba que nace
// cerrado sin necesidad de abrir un navegador. Se ancla en el <article> porque la ficha ya tiene
// otros <details> más arriba (los módulos del temario) y buscar hacia atrás los alcanzaría.
function detailsDe(fuente, marcador) {
  const posición = fuente.indexOf(marcador);
  assert.ok(posición > 0, `no se encontró «${marcador}»`);
  const tarjeta = fuente.lastIndexOf('<article', posición);
  const inicio = fuente.indexOf('<details', tarjeta);
  assert.ok(inicio >= 0 && inicio < posición, `«${marcador}» debe vivir dentro de un <details>`);
  return fuente.slice(inicio, fuente.indexOf('>', inicio) + 1);
}

test('los dos bloques secundarios de la ficha son acordeones que nacen cerrados', () => {
  const uso = detailsDe(contents, 'Uso aplicado en contexto');
  assert.match(uso, /ui-accordion/, 'el bloque usa el primitivo de acordeón de la hoja de componentes');
  assert.doesNotMatch(uso, /\bopen\b/, 'el uso aplicado no puede abrirse solo: es lo primero que se ocultó');

  const confianza = detailsDe(procedencia, 'Confianza y procedencia');
  assert.match(confianza, /ui-accordion/);
  assert.doesNotMatch(confianza, /\bopen\b/);

  // El rótulo tiene que ser el summary: si queda en el cuerpo, al plegar la tarjeta pierde su nombre.
  // Y sigue siendo un encabezado con su icono, como el resto de tarjetas de la ficha (contrato de
  // tests/e2e/ficha-verificacion.spec.ts), no un texto suelto que nadie puede titular.
  assert.match(
    contents,
    /aria-labelledby="uso-aplicado-title"[\s\S]{0,120}?<details class="ui-accordion"[\s\S]{0,120}?<summary[\s\S]{0,300}?<h2 id="uso-aplicado-title"[^>]*><Icon name="contexto"/,
    'el encabezado de uso aplicado vive dentro de su summary',
  );
  assert.match(
    procedencia,
    /aria-labelledby="provenance-title"[\s\S]{0,120}?<details class="ui-accordion"[\s\S]{0,120}?<summary[\s\S]{0,300}?<h2 id="provenance-title"[^>]*><Icon name="confianza"/,
    'el encabezado de procedencia vive dentro de su summary',
  );
  assert.match(
    acceso,
    /<details class="ui-accordion[^"]*"[\s\S]{0,200}?<h3[^>]*><Icon name="agenda"/,
    'las ediciones abiertas se integran a la tarjeta de acceso con el mismo acordeón',
  );
  for (const fuente of [contents, procedencia]) {
    assert.match(fuente, /ui-accordion-mark/, 'cada acordeón indica su estado con el marcador compartido');
  }
});

test('plegar no recorta información: los datos y los enlaces siguen en el bloque', () => {
  for (const rótulo of [
    'Momentos de necesidad',
    'Contextos de utilización',
    'Objetivos de aplicación',
    'Ayuda inmediata recomendada',
  ]) {
    assert.ok(contents.includes(rótulo), `el cuerpo plegado conserva «${rótulo}»`);
  }
  assert.match(contents, /href=\{`\/explorar\?momento=/, 'los momentos siguen enlazando al filtro del catálogo');
  assert.match(contents, /href=\{`\/explorar\?contexto=/, 'los contextos siguen enlazando al filtro del catálogo');

  assert.match(procedencia, /<dl/, 'la procedencia sigue siendo una lista de definición (término/valor)');
  assert.match(procedencia, /aria-labelledby="provenance-title"/, 'la tarjeta se nombra por su propio encabezado');
  assert.match(procedencia, /href=\{`\/marca\//, 'el sello editorial sigue llevando a su página');
  assert.equal((procedencia.match(/data-testid="productores-atribucion"/g) || []).length, 1, 'la autoría no se duplica');
  assert.equal((procedencia.match(/data-testid="madurez-badge"/g) || []).length, 1, 'la madurez no se duplica');
});

test('el acordeón es un primitivo compartido y no tres implementaciones', () => {
  assert.match(css, /\.ui-accordion\s*>\s*summary/, 'el encabezado se resuelve en la hoja de componentes');
  assert.match(css, /::-webkit-details-marker/, 'sin el marcador del navegador no hay doble indicador');
  assert.match(css, /\[open\][\s\S]{0,120}?\.ui-accordion-mark[\s\S]{0,40}?rotate/, 'el marcador gira al abrir');
  // Uso aplicado (contents), procedencia y ediciones (acceso) usan el mismo primitivo.
  for (const fuente of [contents, procedencia, acceso]) {
    assert.match(fuente, /class=\{?["']?[^"']*ui-accordion/, 'ninguna tarjeta reimplementa el acordeón');
  }
});

test('el temario muestra cuatro módulos y pliega el resto con un solo bucle', () => {
  assert.match(contents, /const MODULOS_VISIBLES = 4;/, 'el tope es un dato declarado, no un mágico perdido');
  assert.equal((contents.match(/modulos\.map\(/g) || []).length, 1, 'un solo bucle: la fila del módulo no se duplica');
  assert.match(contents, /index === MODULOS_VISIBLES &&/, 'el control de más se inserta en el corte cuatro');
  assert.match(contents, /index >= MODULOS_VISIBLES/, 'los posteriores nacen marcados como plegables');
  assert.match(contents, /data-temario-restantes/, 'el bloque de más tiene gancho verificable');
  assert.match(contents, /Ver los \{modulos\.length - MODULOS_VISIBLES\} módulos restantes/, 'la etiqueta dice cuántos faltan');
  assert.equal((contents.match(/\sopen=\{index === 0\}/g) || []).length, 1, 'solo el primer módulo arranca abierto');
  assert.doesNotMatch(contents, /\sopen(?![={])/, 'ningún detalle de la ficha se abre de fábrica sin condición');

  assert.match(
    css,
    /\.res-temario-mas:not\(\[open\]\) ~ \.res-temario-extra\s*\{[^}]*display:\s*none/,
    'el plegado se hace con selectores de hermanos, sin JavaScript nuevo',
  );
});

test('los carriles de recomendación usan azulejo + ficha modal con enlace al elemento', () => {
  assert.match(recomendaciones, /import ResourceTileCard from '\.\/ResourceTileCard\.astro'/);
  assert.match(recomendaciones, /import ResourceProductDialog from '\.\/ResourceProductDialog\.astro'/);
  assert.match(recomendaciones, /import \{ derivarFichaRecomendacion \} from '\.\.\/\.\.\/lib\/resource-recommendations-core\.mjs'/);
  assert.match(recomendaciones, /class="ui-journey-grid ui-journey-grid--cuatro"/, 'cuatro azulejos por fila dentro de la columna de la ficha');
  assert.match(recomendaciones, /<ResourceTileCard ficha=\{ficha\} index=\{clave\}/);
  assert.match(recomendaciones, /<ResourceProductDialog ficha=\{ficha\} index=\{clave\}/);
  assert.match(recomendaciones, /`rec-\$\{carril\.clave\}-\$\{item\.slug\}`/, 'los ids de modal no chocan con otros de la página');
  assert.doesNotMatch(recomendaciones, /querySelectorAll\('\.recurso-trigger'\)/, 'la vinculación tarjeta→ficha no se replica acá');
  assert.doesNotMatch(recomendaciones, /href=\{`\/p\/\$\{encodeURIComponent\(item\.slug\)\}`\}/, 'la tarjeta ya no es un enlace directo: abre la ficha modal');

  // El texto editorial de los tres carriles sigue siendo el mismo.
  for (const rótulo of ['Entrada de baja barrera', 'Complementa tu aprendizaje y aplicación', 'Otras alternativas que podrían servirte']) {
    assert.ok(recomendaciones.includes(rótulo), `se conserva «${rótulo}»`);
  }
  assert.doesNotMatch(recomendaciones, /\b(KH-08|EMT|LTEM)\b/);
});

test('la rejilla de cuatro es una variante documentada de la rejilla compartida', () => {
  assert.match(css, /\.ui-journey-grid--cuatro\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.ok(
    css.indexOf('.ui-journey-grid--cuatro') > css.lastIndexOf('.ui-journey-grid { grid-template-columns: repeat(3'),
    'la variante se declara después de los cortes de la rejilla base, si no, no gana la cascada',
  );
});

test('derivarFichaRecomendacion arma la ficha del azulejo sin inventar datos', () => {
  const conPortada = {
    slug: 'guia-de-campo',
    titulo: 'Guía de campo',
    resumen: 'Cómo revisar colmenas.',
    portadaUrl: '/uploads/guia.webp',
    tipoRecurso: 'guia',
    tipoRecursoLabel: 'Guía',
    marcaNombre: 'Iwagé Conocimiento',
    categoriaNombre: 'Agroecología',
    condicionAcceso: 'pago_unico',
    precioCop: 45000,
    precioTexto: '$45.000 COP',
    moneda: 'COP',
    adquirible: true,
    disponibilidadLabel: 'Disponible ahora',
    estadoDisponibilidadVisible: 'disponible_inmediato',
    etiquetaRelacion: 'Siguiente paso',
    esGratis: false,
    esMasEconomico: false,
  };

  const fichaGuia = derivarFichaRecomendacion(conPortada, { lane: 'complementarios', laneTitle: 'Ampliación y acompañamiento' });
  assert.equal(fichaGuia.url, '/p/guia-de-campo', 'el enlace de la ficha modal apunta a la ficha del recurso');
  assert.equal(fichaGuia.imagen, '/uploads/guia.webp');
  assert.equal(fichaGuia.icono, '', 'con portada no se pinta glifo');
  assert.equal(fichaGuia.paso, 'Siguiente paso', 'la relación con el recurso actual es el contexto del azulejo');
  assert.equal(fichaGuia.etapa, 'Ampliación y acompañamiento');
  assert.equal(fichaGuia.badge, null, 'la disponibilidad del catálogo sigue mandando en el badge');
  assert.equal(fichaGuia.ctaLabel, 'Ver complemento');
  assert.equal(fichaGuia.externo, false);
  assert.deepEqual(
    fichaGuia.campos,
    [['Tipo', 'Guía'], ['Acceso', '$45.000 COP'], ['Marca', 'Iwagé Conocimiento']],
    'la ficha del modal muestra lo que la proyección realmente trae',
  );

  // Relación manual sin expediente cargado: sin portada se pinta el glifo del tipo, nunca una foto prestada.
  const sinDatos = derivarFichaRecomendacion(
    { slug: 'curso-pago', titulo: 'Curso paso 2', tipoRecurso: 'curso', tipoRecursoLabel: 'Curso', etiquetaRelacion: 'Base recomendada', precioTexto: 'En preparación' },
    { lane: 'bajaBarrera', laneTitle: 'Entrada de baja barrera' },
  );
  assert.equal(sinDatos.imagen, '');
  assert.equal(sinDatos.icono, 'temario', 'el curso sin portada se reconoce por su glifo');
  assert.equal(sinDatos.ctaLabel, 'Ver alternativa');
  assert.ok(!sinDatos.campos.some(([, valor]) => !valor), 'ningún campo vacío llega a la ficha del modal');

  const gratis = derivarFichaRecomendacion(
    { ...conPortada, slug: 'jornada', titulo: 'Jornada abierta', portadaUrl: null, tipoRecurso: 'taller', condicionAcceso: 'gratuito', esGratis: true },
    { lane: 'alternativas', laneTitle: 'Opciones relacionadas' },
  );
  assert.equal(gratis.icono, 'agenda', 'un encuentro sin portada se anuncia como encuentro');
  assert.equal(gratis.ctaLabel, 'Explorar opción');
  assert.equal(gratis.descripcion, 'Cómo revisar colmenas.', 'el resumen del catálogo es la descripción de la ficha');
});

test('la barra lateral queda en dos bloques: acceso y acciones', () => {
  assert.equal((ficha.match(/<aside/g) || []).length, 1, 'la ficha sigue teniendo una sola barra lateral');
  const aside = ficha.slice(ficha.indexOf('<aside'), ficha.indexOf('</aside>') + 8);
  assert.ok(aside.length > 200, 'el aside existe y tiene contenido');
  assert.match(aside, /<ResourceAccessPanel/);
  assert.match(aside, /class="ui-card ui-card--resource"[\s\S]{0,140}?aria-label="Acciones sobre el recurso"/, 'las acciones comparten una sola tarjeta');
  for (const panel of ['ResourceCollectionsPanel', 'ResourceSharePanel', 'ResourceVersions']) {
    assert.equal((aside.match(new RegExp(`<${panel}`, 'g')) || []).length, 1, `${panel} aparece una sola vez`);
    assert.match(aside, new RegExp(`<${panel}[\\s\\S]{0,420}?\\bcompact\\b`), `${panel} llega en su versión compacta`);
  }
  assert.ok(
    aside.indexOf('<ResourceCollectionsPanel') < aside.indexOf('<ResourceSharePanel')
      && aside.indexOf('<ResourceSharePanel') < aside.indexOf('<ResourceVersions'),
    'el orden favoritos → compartir → versión se conserva',
  );
});

test('el bloque del precio queda fijo y la tarjeta de acciones sigue fluyendo', () => {
  const aside = ficha.slice(ficha.indexOf('<aside'), ficha.indexOf('</aside>') + 8);
  assert.match(
    ficha,
    /<aside class="[^"]*lg:self-stretch/,
    'la columna debe estirarse a lo alto de la fila; sin eso lo fijo se despega al terminar la columna',
  );
  assert.match(aside, /class="ui-ficha-access-sticky">\s*<ResourceAccessPanel/, 'el panel de acceso es el bloque fijo');
  assert.ok(
    aside.indexOf('ui-ficha-access-sticky') < aside.indexOf('aria-label="Acciones sobre el recurso"'),
    'las acciones quedan fuera del bloque fijo',
  );
  assert.match(
    css,
    /@media \(min-width: 64rem\) \{\s*\.ui-ficha-access-sticky \{ position: sticky; top: var\(--shell-sticky-offset\); z-index: 10; \}/,
    'solo se fija a partir de las dos columnas, y por encima de lo que pasa detras',
  );
  assert.match(
    css,
    /body\[data-embed="1"\] \{ --shell-sticky-offset: 1rem; \}/,
    'en modo embebido no hay header que esquivar',
  );
  assert.match(
    leer('../src/styles/tokens.css'),
    /--shell-sticky-offset: 5\.25rem/,
    'el desplazamiento es un token del chrome, no un literal suelto en la pagina',
  );
});

test('cada panel compacto cambia de envoltura sin duplicar su contenido', () => {
  for (const [nombre, fuente] of [['favoritos', favoritos], ['compartir', compartir], ['versión', versiones]]) {
    assert.match(fuente, /compact\?: boolean/, `${nombre} declara la variante compacta`);
    assert.match(fuente, /class=\{compact \?/, `${nombre} elige envoltura en un solo punto`);
    assert.equal((fuente.match(/ui-card/g) || []).length, 1, `${nombre} no conserva dos tarjetas anidadas`);
    assert.match(fuente, /<Icon name="/, `${nombre} sigue acompañando su rótulo con un icono del registro`);
  }
  assert.match(favoritos, /id="toggle-favorite-btn"/, 'el marcado del toggle de favoritos sigue intacto');
  assert.match(favoritos, /<span data-favorite-label>/, 'la etiqueta que reescribe el script sigue existiendo');
  assert.match(
    inscripcion,
    /favorite\.classList\.toggle\(/,
    'el toggle alterna sus clases de estado sin reasignar className, que borraba la variante compacta',
  );
  assert.match(favoritos, /\/mi-aprendizaje\?vista=colecciones/);
  assert.match(compartir, /id="open-share-modal"/, 'el gatillo del modal de compartir sigue intacto');
  assert.match(compartir, /id="share-modal"/, 'el modal de compartir se monta igual que antes');
  assert.match(versiones, /versionVigente\?*\.notasCambio|version\.semver/, 'la tarjeta conserva la información de versión');
  assert.match(acceso, /<details class="ui-accordion[\s\S]{0,400}?Ediciones y fechas abiertas/, 'las ediciones se integran en la tarjeta de acceso');
});

test('las pestañas de la ficha usan píldoras y su estado vive en aria-selected', () => {
  // La píldora la genera <Tabs variante="pildora">, ya no se escribe a mano en la página. Se fijan las
  // dos mitades del cableado: que la página pida la piel y que la primitiva la traduzca a las clases de
  // la hoja de componentes. Ninguna de las dos sobra: si solo se pincha la primitiva, la ficha puede
  // pedir `solapa` y salir subrayada; si solo se pincha la página, alguien puede renombrar la clase.
  const tabs = leer('../src/components/ui/Tabs.astro');
  assert.match(ficha, /<Tabs\b[\s\S]*?variante="pildora"/, 'la ficha no pide la piel de píldora a la primitiva');
  assert.match(tabs, /pildora: \{[^}]*tab: 'ui-ficha-tab'/, 'la variante pildora no traduce a la clase de la hoja de componentes');
  assert.match(tabs, /pildora: \{[^}]*contador: 'ui-ficha-tab-count'/, 'los contadores de casos y dudas siguen visibles');
  assert.doesNotMatch(ficha, /rounded-t-\[var\(--radius-md\)\]|border-b-2/, 'se retira el formato de solapa con subrayado');
  assert.doesNotMatch(ficha, /activeClasses|inactiveClasses/, 'el script ya no mantiene dos listas de clases que puedan desincronizarse');
  assert.doesNotMatch(tabs, /activeClasses|inactiveClasses/, 'la primitiva tampoco pinta el estado moviendo clases');
  for (const vista of ['resumen', 'casos', 'clinica']) {
    // `atributo="ficha"` fabrica data-ficha-tab desde el id: sin ese id el gancho que leen las
    // pruebas E2E (e2e-portal-ux) y los enlaces ?vista= desaparece del HTML servido.
    assert.match(ficha, new RegExp(`id: '${vista}'`), `el gancho ${vista} que usan las pruebas E2E permanece`);
    assert.match(ficha, new RegExp(`panel: 'ficha-panel-${vista}'`), `la pestaña ${vista} apunta a su panel`);
  }
  assert.match(ficha, /atributo="ficha"/, 'sin `atributo` la primitiva no emite data-ficha-tab');
  assert.match(ficha, /sincroniza="vista"/, 'la ficha perdió el enlace profundo al delegar en la primitiva');
  assert.match(ficha, /data-ficha-panel="resumen"/, 'el panel de resumen se monta en la página');
  for (const vista of ['casos', 'clinica']) {
    assert.match(comunidad, new RegExp(`data-ficha-panel="${vista}"`), `el panel ${vista} permanece donde se pinta`);
  }
  assert.match(tabs, /role="tab"/);
  assert.match(tabs, /setAttribute\('aria-selected'/, 'el estado activo se anuncia a lectores de pantalla');
  assert.match(ficha, /<ResourceCommunityTabs/);

  assert.match(css, /\.ui-ficha-tab\s*\{/, 'la píldora vive en la hoja de componentes');
  assert.match(css, /\.ui-ficha-tab\[aria-selected="true"\]/, 'el estado activo se resuelve por atributo, no por clases acumuladas');
});

test('la densidad nueva no rompe el azulejo ni esconde las acciones compactas', () => {
  // Cuatro tarjetas por fila estrechan la portada: los dos chips eran dos absolute independientes y
  // se pisaban. Viven en un solo contenedor que cambia de línea, así que nunca se superponen.
  const azulejo = leer('../src/components/recurso/ResourceTileCard.astro');
  assert.match(
    azulejo,
    /class="absolute inset-x-2 top-2 flex flex-wrap items-start justify-between gap-1"/,
    'tipo y relación comparten un contenedor con salto de línea',
  );
  assert.doesNotMatch(azulejo, /absolute (?:left|right)-2 top-2/, 'ningún chip vuelve a ir suelto sobre la portada');

  // `.ui-button-secondary` solo aporta color de borde: dentro de la tarjeta blanca de acciones el botón
  // se leía como texto suelto, así que la variante compacta pide explícitamente el trazo de 1px.
  for (const [nombre, fuente] of [['favoritos', favoritos], ['compartir', compartir]]) {
    assert.match(fuente, /compact \? 'border text-xs'/, `${nombre} refuerza su borde en la fila compacta`);
  }
});
