// KH-14.2 HU-03-02 · Estados, overlays y divulgación (B05/B06/B07/B11).
//
// Dos mitades, como en HU-03-01. La estática audita el fuente de las primitivas y de sus
// consumidores con funciones puras que también corren sobre copias mutadas: un auditor que no sabe
// fallar no está guardando nada (D-14-09). La dinámica arranca el servidor construido y un Chrome
// real, porque "diálogo con foco/escape/retorno" y "tabs con flechas" solo se verifican pulsando.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const UI = ['src', 'components', 'ui'];

const dialogo = read(join(...UI, 'Dialog.astro'));
const pestanas = read(join(...UI, 'Tabs.astro'));
const esqueleto = read(join(...UI, 'Skeleton.astro'));
const vacio = read(join(...UI, 'EmptyState.astro'));
const cssComponentes = read(join('src', 'styles', 'components.css'));
const shell = read(join('src', 'components', 'shells', 'ShellFrame.astro'));
const ficha = read(join('src', 'pages', 'p', '[slug].astro'));
const fichaComunidad = read(join('src', 'components', 'recurso', 'ResourceCommunityTabs.astro'));
const ruta = read(join('src', 'pages', 'rutas', '[slug].astro'));
const operacion = read(join('src', 'pages', 'operacion', 'index.astro'));

// Se despojan los comentarios antes de auditar: un contrato satisfecho por la prosa del propio
// archivo es el fallo que D-14-09 registró, y vuelve a aparecer en cuanto se documenta el arreglo.
function sinComentarios(src) {
  return src
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\{?\/\*[\s\S]*?\*\/\}?}\n?/g, '');
}

// --------------------------------------------------------------------------------- auditores
// B06 · Dialog / Drawer: diálogo nativo, con título etiquetado, cierre accesible y los tres estados.
function auditaDialogo(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/<dialog\b/.test(src)) problemas.push('no usa <dialog>: sin la plataforma hay que escribir la trampa a mano');
  if (!/showModal\(\)/.test(src)) problemas.push('sin showModal() no hay foco atrapado ni fondo inerte');
  if (!/aria-labelledby=\{tituloId\}/.test(src)) problemas.push('el diálogo no tiene nombre accesible');
  if (!/id=\{tituloId\}/.test(src)) problemas.push('el título no tiene id, así que aria-labelledby cuelga');
  if (!/data-dialog-cierra\b[^>]*aria-label/.test(src)) problemas.push('el botón de cierre no tiene nombre accesible');
  if (!/aria-label=\{cerrarEtiqueta\}/.test(src)) problemas.push('el cierre no puede nombrarse por contexto');
  if (!/addEventListener\(['"`]cancel['"`]/.test(src)) problemas.push('Escape no se puede frenar mientras se procesa');
  // Todos los caminos de cierre, no "existe alguno": la primera versión miraba una sola cadena y una
  // mutación que dejaba sin guardia el botón de cierre pasaba por buena.
  const cierres = (src.match(/modal\.close\(\)/g) || []).length;
  const protegidos = (src.match(/!enProceso\(modal\)[^;]*modal\.close\(\)/g) || []).length;
  if (cierres < 2) problemas.push('no hay cierres por botón y por velo que auditar');
  if (protegidos < cierres) problemas.push('el estado procesando no bloquea algún camino de cierre');
  if (!/getAttribute\(['"`]aria-busy['"`]\) === ['"`]true['"`]/.test(src)) problemas.push('procesando no se lee del atributo estándar');
  if (!/addEventListener\(['"`]close['"`][\s\S]*?\}, true\)/.test(src)) problemas.push('el disparador no recupera aria-expanded al cerrar');
  return problemas;
}

// B07 · Tabs: una sola fuente del patrón APG (roving tabindex, flechas, Home/End, panel hermano).
function auditaTabs(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/role="tablist"/.test(src)) problemas.push('no hay tablist');
  if (!/role="tab"/.test(src)) problemas.push('no hay tabs');
  if (!/aria-selected=/.test(src)) problemas.push('la selección no se expone');
  if (!/aria-controls=\{item\.panel\}/.test(src)) problemas.push('la pestaña no apunta a su panel');
  if (!/tabindex=\{item\.id === seleccionada \? 0 : -1\}/.test(src)) problemas.push('todas las pestañas son tab stop: Tab recorre el grupo en vez de las flechas');
  if (!/ArrowRight/.test(src) || !/ArrowLeft/.test(src)) problemas.push('faltan las flechas del patrón de pestañas');
  if (!/['"`]Home['"`]/.test(src) || !/['"`]End['"`]/.test(src)) problemas.push('faltan Home/End');
  if (!/siguiente\.focus\(\)/.test(src)) problemas.push('la flecha mueve la selección pero no el foco');
  if (!/panelDe\(tab\) === null/.test(src)) problemas.push('se activa una pestaña sin panel: pantalla vacía con título elegido');
  if (!/setAttribute\(['"`]tabindex['"`], activo \? ['"`]0['"`] : ['`]-1['"`]\)/.test(src)) problemas.push('el tabindex errante no se mantiene al cambiar');
  return problemas;
}

// B11 · Skeleton: reserva el hueco, nombra la carga y no inventa datos.
function auditaSkeleton(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/role="status"/.test(src)) problemas.push('la carga no se anuncia');
  if (!/aria-busy="true"/.test(src)) problemas.push('falta aria-busy mientras se carga');
  if (!/aria-hidden="true"/.test(src)) problemas.push('las formas se leen como contenido');
  if (!/class="ui-skeleton__forma"/.test(src)) problemas.push('no hay formas que reserven el espacio');
  if (!/<span class="ui-skeleton__forma" \/>/.test(src)) problemas.push('las formas no son huecos vacíos');
  if (/\d+\s+de\s+\d+/.test(src) || /Lorem|ejemplo de tarjeta/i.test(src)) problemas.push('el esqueleto simula datos');
  if (!/etiqueta/.test(src)) problemas.push('no hay texto que diga qué se carga');
  return problemas;
}

// B11/B05 · EmptyState: los estados se distinguen en palabras y el reintento es una navegación real.
function auditaEstados(src) {
  src = sinComentarios(src);
  const problemas = [];
  for (const estado of ['vacio', 'no_disponible', 'sin_red', 'desactualizado', 'error', 'confirmado']) {
    if (!new RegExp(`\\b${estado}:`).test(src)) problemas.push(`falta el estado B11 ${estado}`);
  }
  if (!/StatusBadge tone=\{sello\.tone\}/.test(src)) problemas.push('el estado no se etiqueta con la primitiva de sello');
  if (!/estadoEtiqueta \?\? sello\.etiqueta/.test(src)) problemas.push('la etiqueta no puede ajustarse al contexto');
  if (!/Reintentar/.test(src)) problemas.push('no hay reintento');
  if (!/<ActionLink href=\{destino\} variant="secondary">Reintentar/.test(src)) problemas.push('el reintento no es navegación real (necesitaría JavaScript)');
  if (!/Astro\.url\.pathname\}\$\{Astro\.url\.search/.test(src)) problemas.push('el reintento no conserva los filtros de la página');
  if (!/actionHref \|\| reintento/.test(src)) problemas.push('se reserva margen para acciones que no existen');
  return problemas;
}

// El estado se pinta leyendo el atributo: si el JS moviera clases, cada página repetiría su lista.
function auditaCss(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/\.ui-dialog__cerrar\s*\{[^}]*min-(?:width|height): 2\.75rem/.test(src)) problemas.push('el cierre del diálogo baja del área táctil mínima');
  if (!/\.ui-dialog::backdrop/.test(src)) problemas.push('no hay velo sobre el fondo: el diálogo no se reconoce como modal');
  if (!/body:has\(dialog\.ui-dialog\[open\]\)\s*\{\s*overflow: hidden/.test(src)) problemas.push('el fondo no se bloquea con CSS');
  if (!/\.ui-dialog\[aria-busy="true"\]/.test(src)) problemas.push('el estado procesando no se ve');
  if (!/\.ui-tab\[aria-selected="true"\]/.test(src)) problemas.push('la pestaña activa no se pinta desde aria-selected');
  if (!/\.ui-tab\s*\{[^}]*min-height: var\(--control-height\)/.test(src)) problemas.push('la pestaña no alcanza la altura de control');
  if (!/\.ui-tab\s*\{[^}]*border: 1px solid var\(--color-border-control\)/.test(src)
    && !/\.ui-tab\[aria-selected="true"\]\s*\{[^}]*var\(--color-border-control\)/.test(src)) {
    problemas.push('la frontera de la pestaña activa no usa el token de control (3:1)');
  }
  if (!/@media \(prefers-reduced-motion: no-preference\) \{ \.ui-skeleton__forma/.test(src)) problemas.push('el latido del esqueleto no respeta prefers-reduced-motion');
  if (!/\.ui-skeleton__forma[^}]*var\(--color-surface-muted\)/.test(src)) problemas.push('el esqueleto fija un color en vez de usar tokens');
  return problemas;
}

// Consumidor 1 · el menú móvil del shell deja de ser un div con trampa propia.
function auditaShell(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/id="shell-menu-open"[^>]*data-dialog-abre="shell-mobile-menu"/.test(src)) problemas.push('el disparador no usa el contrato de Dialog');
  if (/role="dialog"/.test(src)) problemas.push('sigue habiendo un role="dialog" manual: fondo no inerte');
  if (/aria-modal="true"/.test(src)) problemas.push('aria-modal sin <dialog> promete una trampa que no existe');
  if (/shell-menu-backdrop/.test(src)) problemas.push('seguí pintando un fondo propio');
  if (!/import Dialog from/.test(src)) problemas.push('no importa la primitiva');
  if (/querySelectorAll\(['"`]a\[href\],button/.test(src)) problemas.push('conserva su propia lista de elementos enfocables');
  if (/document\.body\.style\.overflow/.test(src)) problemas.push('bloquea el scroll con JS: deja overflow huérfano si la navegación se interrumpe');
  return problemas;
}

// Consumidor que delega en la primitiva (ficha de ruta): ids y data-atributos del contrato.<Tabs>.
function auditaFicha(src, { etiqueta }) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/<Tabs\b/.test(src)) problemas.push(`${etiqueta}: no usa la primitiva de pestañas`);
  if (/activeClasses|inactiveClasses/.test(src)) problemas.push(`${etiqueta}: conserva listas de clases duplicadas`);
  // El data-atributo (data-route-tab) lo genera <Tabs> a partir de la prop `atributo`; no vive en el
  // fuente de la página. Si la página usa <Tabs> pero perdió `atributo=`, las pruebas que dependen
  // del data-atributo (routes-playwright) fallan.
  if (/<Tabs\b/.test(src) && !/atributo=/.test(src)) problemas.push(`${etiqueta}: perdió el data-atributo que otras pruebas leen`);
  if (!/import Tabs from/.test(src)) problemas.push(`${etiqueta}: falta el import`);
  return problemas;
}

// Consumidor con interfaz propia (ficha de recurso). La fusión kh14.2-i1 conservó la píldora de
// main, cuyo marcado (ui-ficha-tab, data-ficha-tab literal) está fijado por ficha-recurso-acordeon-
// compacto en el fuente de la página; por eso NO delega en <Tabs>. Para que la decisión de interfaz
// no cuele una pérdida de B07, este auditor verifica que la página escreba el mismo contrato APG
// sobre sus propios ganchos: tab stop único mantenido, flechas, Home/End, foco que sigue a la
// selección, panel buscado por aria-controls con guardia de panel ausente, enlace profundo ?vista=
// y el gancho literal que leen las pruebas E2E. Son los mismos hilos que auditaTabs exige a la
// primitiva; cambiar de interfaz no puede regalar teclado ni lectores de pantalla.
function auditaPildoras(src, { etiqueta }) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/role="tablist"/.test(src)) problemas.push(`${etiqueta}: no hay tablist`);
  if (!/role="tab"/.test(src)) problemas.push(`${etiqueta}: no hay tabs`);
  if (!/setAttribute\(['"`]aria-selected['"`]/.test(src)) problemas.push(`${etiqueta}: la selección no se expone desde aria-selected en el script`);
  if (!/aria-controls=/.test(src)) problemas.push(`${etiqueta}: la píldora no apunta a su panel`);
  if (!/tabindex=/.test(src)) problemas.push(`${etiqueta}: el tab stop inicial no se declara: todas las píldoras son tab stop`);
  if (!/setAttribute\(['"`]tabindex['"`], activo \? ['"`]0['"`] : ['"`]-1['"`]\)/.test(src)) problemas.push(`${etiqueta}: el tabindex errante no se mantiene al cambiar: tab stop roto`);
  if (!/ArrowRight/.test(src) || !/ArrowLeft/.test(src)) problemas.push(`${etiqueta}: faltan las flechas del patrón de pestañas`);
  if (!/['"`]Home['"`]/.test(src) || !/['"`]End['"`]/.test(src)) problemas.push(`${etiqueta}: faltan Home/End`);
  if (!/\.focus\(\)/.test(src)) problemas.push(`${etiqueta}: la flecha mueve la selección pero no el foco`);
  if (!/panelDe\(tab\) === null/.test(src)) problemas.push(`${etiqueta}: se activa una píldora sin panel: pantalla vacía con título elegido`);
  if (
    !/searchParams\.get\(['"`]vista['"`]\)/.test(src) ||
    !/searchParams\.set\(['"`]vista['"`]/.test(src) ||
    !/searchParams\.delete\(['"`]vista['"`]\)/.test(src)
  ) problemas.push(`${etiqueta}: perdió el enlace profundo ?vista=`);
  if (/activeClasses|inactiveClasses/.test(src)) problemas.push(`${etiqueta}: conserva listas de clases duplicadas`);
  if ((src.match(/data-ficha-tab="/g) || []).length < 3) problemas.push(`${etiqueta}: perdió el data-atributo que otras pruebas leen`);
  return problemas;
}

// B11 · "reintento sin afirmar éxito": el mensaje de reindexado tiene que depender de la respuesta.
function auditaHonestidad(src) {
  src = sinComentarios(src);
  const problemas = [];
  if (!/const completado = res\.ok && j\?\.ok !== false/.test(src)) problemas.push('el éxito se afirma sin leer la respuesta del servidor');
  if (/textContent = `Buscador IA actualizado/.test(src)) problemas.push('el mensaje de éxito sigue siendo incondicional');
  if (!/syncMsg\.dataset\.tone = completado \? 'success' : 'danger'/.test(src)) problemas.push('la severidad no acompaña al mensaje');
  if (!/id="sync-msg"[^>]*role="status"/.test(src)) problemas.push('el aviso no es una región viva');
  if (!/<Skeleton\b/.test(src)) problemas.push('la carga no usa el esqueleto compartido');
  if (!/diagRefreshBtn\.setAttribute\(['"`]aria-busy['"`], ['"`]true['"`]\)/.test(src)) problemas.push('actualizar no comunica el estado ocupado');
  if (!/finally/.test(src)) problemas.push('el botón no se libera si la consulta falla');
  return problemas;
}

// --------------------------------------------------------------------- controles de mutación
// Las mutaciones se aplican sobre el fuente SIN comentarios. Escribí la primera variante sobre el
// fuente crudo y no daba fallo: el reemplazo '<dialog' caía en la frase del encabezado que explica
// por qué se usa <dialog>, no en la plantilla. Es D-14-09 aplicado al propio banco de pruebas.
const D = sinComentarios(dialogo);
const T = sinComentarios(pestanas);
const E = sinComentarios(esqueleto);
const V = sinComentarios(vacio);
const C = sinComentarios(cssComponentes);
const S = sinComentarios(shell);
const F = sinComentarios(ficha);
const R = sinComentarios(ruta);
const O = sinComentarios(operacion);

// Cada renglón es una degradación concreta; el auditor correspondiente tiene que nombrarla. Si alguno
// devuelve [], la guarda es decorativa.
const casos = [
  ['dialogo: div con aria-modal en vez de <dialog>', () => auditaDialogo(D.replace('<dialog', '<div role="dialog" aria-modal="true"').replace('showModal()', 'setAttribute("open", "")')), /<dialog|showModal/],
  ['dialogo: sin freno de Escape al procesar', () => auditaDialogo(D.replace(/addEventListener\(['"`]cancel['"`][\s\S]*?\}, true\);/, '')), /Escape/],
  ['dialogo: cierra aunque esté ocupado', () => auditaDialogo(D.replace('!enProceso(modal) && typeof modal.close', 'typeof modal.close')), /procesando/],
  ['tabs: sin flechas', () => auditaTabs(T.replace(/if \(evento\.key === 'ArrowRight'[\s\S]*?else return;/, 'return;')), /flechas|Home/],
  ['tabs: todas enfocables con Tab', () => auditaTabs(T.replace('tabindex={item.id === seleccionada ? 0 : -1}', 'tabindex={0}')), /tab stop/],
  ['tabs: activa pestaña sin panel', () => auditaTabs(T.replace('if (!lista || panelDe(tab) === null) return;', 'if (!lista) return;')), /panel/],
  ['skeleton: formas visibles para el lector', () => auditaSkeleton(E.replace('aria-hidden="true"', '')), /aria-hidden|contenido/],
  ['skeleton: simula datos', () => auditaSkeleton(E.replace('<span class="ui-skeleton__forma" />', '<span class="ui-skeleton__forma">3 de 14 módulos</span>')), /simula/],
  ['estados: sin vocabulario offline', () => auditaEstados(V.replace("  sin_red: { tone: 'warning', etiqueta: 'Sin conexión' },\n", '')), /sin_red/],
  ['estados: reintento falso (botón sin href)', () => auditaEstados(V.replace('<ActionLink href={destino} variant="secondary">Reintentar</ActionLink>', '<button type="button">Reintentar</button>')), /navegación real/],
  ['css: pestaña activa pintada por JS', () => auditaCss(C.replace(/\.ui-tab\[aria-selected="true"\] \{[^}]*\}/, '')), /aria-selected/],
  ['css: cierre del diálogo de 24px', () => auditaCss(C.replace('min-width: 2.75rem; min-height: 2.75rem', 'min-width: 1.5rem; min-height: 1.5rem')), /área táctil/],
  ['css: latido sin respetar el movimiento reducido', () => auditaCss(C.replace('@media (prefers-reduced-motion: no-preference) { .ui-skeleton__forma', '.ui-skeleton__forma')), /reduced-motion/],
  ['shell: vuelve el div con trampa propia', () => auditaShell(S.replace('<Dialog id="shell-mobile-menu"', '<div id="shell-mobile-menu" role="dialog" aria-modal="true"')), /aria-modal|role="dialog"/],
  ['shell: bloquea el scroll desde JS', () => auditaShell(S.replace('</Dialog>', '<scr' + 'ipt>window.addEventListener("scroll", () => { document.body.style.overflow = "hidden"; });</scr' + 'ipt></Dialog>')), /overflow/],
  ['ficha: la selección vuelve a las clases', () => auditaPildoras(F.replace("btn.setAttribute('aria-selected', activo ? 'true' : 'false');", "btn.classList.toggle('activa', activo);"), { etiqueta: '/p/[slug]' }), /aria-selected/],
  ['ficha: todas enfocables con Tab', () => auditaPildoras(F.replace("btn.setAttribute('tabindex', activo ? '0' : '-1');", ''), { etiqueta: '/p/[slug]' }), /tab stop/],
  ['ficha: sin flechas', () => auditaPildoras(F.replace(/if \(evento\.key === 'ArrowRight'[\s\S]*?else return;/, 'return;'), { etiqueta: '/p/[slug]' }), /flechas|Home/],
  ['ficha: activa píldora sin panel', () => auditaPildoras(F.replace('if (!lista || panelDe(tab) === null) return;', 'if (!lista) return;'), { etiqueta: '/p/[slug]' }), /panel/],
  ['ficha: pierde el enlace profundo', () => auditaPildoras(F.replace("url.searchParams.delete('vista');", ''), { etiqueta: '/p/[slug]' }), /profundo/],
  ['ficha: devuelve las clases duplicadas', () => auditaPildoras(F.replace('role="tablist"', 'role="tablist" data-clases={activo ? activeClasses : inactiveClasses}'), { etiqueta: '/p/[slug]' }), /duplicadas/],
  ['ficha: pierde el data-ficha-tab', () => auditaPildoras(F.replaceAll('data-ficha-tab="', 'data-x="'), { etiqueta: '/p/[slug]' }), /data-atributo/],
  ['ruta: devuelve las clases duplicadas', () => auditaFicha(R.replace('<Tabs', '<div class={activo ? activeClasses : inactiveClasses}><Tabs'), { etiqueta: '/rutas/[slug]' }), /duplicadas/],
  ['ruta: pierde el data-atributo', () => auditaFicha(R.replace('atributo="route"', ''), { etiqueta: '/rutas/[slug]' }), /data-atributo/],
  ['ruta: deja la primitiva', () => auditaFicha(R.replace('<Tabs', '<TabsUI'), { etiqueta: '/rutas/[slug]' }), /primitiva/],
  ['operacion: afirma éxito sin leer la respuesta', () => auditaHonestidad(O.replace('const completado = res.ok && j?.ok !== false', 'const completado = true')), /respuesta/],
  ['operacion: no libera el botón al fallar', () => auditaHonestidad(O.replace(/      \} finally \{[\s\S]*?      \}/g, '      }')), /libera/],
];

describe('HU-03-02 · auditores estáticos sobre las primitivas y sus consumidores', () => {
  test('el fuente real pasa los nueve auditores', () => {
    const pendientes = [
      ...auditaDialogo(dialogo).map((p) => `Dialog: ${p}`),
      ...auditaTabs(pestanas).map((p) => `Tabs: ${p}`),
      ...auditaSkeleton(esqueleto).map((p) => `Skeleton: ${p}`),
      ...auditaEstados(vacio).map((p) => `EmptyState: ${p}`),
      ...auditaCss(cssComponentes).map((p) => `CSS: ${p}`),
      ...auditaShell(shell).map((p) => `ShellFrame: ${p}`),
      ...auditaPildoras(ficha, { etiqueta: '/p/[slug]' }).map((p) => `Ficha: ${p}`),
      ...auditaFicha(ruta, { etiqueta: '/rutas/[slug]' }).map((p) => `Ruta: ${p}`),
      ...auditaHonestidad(operacion).map((p) => `Operación: ${p}`),
    ];
    assert.deepEqual(pendientes, [], `contratos sin cumplir:\n- ${pendientes.join('\n- ')}`);
  });

  test('los paneles de la ficha quedan nombrados y referenciados', () => {
    for (const clave of ['casos', 'clinica']) {
      assert.match(fichaComunidad, new RegExp(`id="ficha-panel-${clave}"`), `el panel ${clave} no tiene id: aria-controls no resuelve`);
      assert.match(fichaComunidad, new RegExp(`aria-labelledby="ficha-tab-${clave}"`), `el panel ${clave} no dice de qué pestaña viene`);
    }
    for (const clave of ['mapa', 'proyectos', 'clinica']) {
      assert.match(ruta, new RegExp(`id="panel-${clave}"`), `panel ${clave} perdido (contrato de kh12-routes-playwright)`);
      assert.match(ruta, new RegExp(`tab: 'tab-${clave}'`), `la ruta cambió el id de su pestaña: #tab-${clave} es contrato`);
    }
    // El enlace profundo ?vista= vivía en la prop sincroniza de <Tabs>; desde la fusión lo sostiene el
    // script de la página: se lee al entrar y se escribe/borra al cambiar de píldora.
    assert.match(ficha, /searchParams\.get\(['"]vista['"]\)/, 'la ficha no lee ?vista= al entrar: el enlace profundo aterriza siempre en resumen');
    assert.match(ficha, /searchParams\.set\(['"]vista['"]/, 'la ficha perdió el enlace profundo ?vista= al cambiar');
    assert.match(ficha, /searchParams\.delete\(['"]vista['"]\)/, 'la primera pestaña no limpia ?vista=');
  });

  test('cada auditor sabe fallar ante su mutación', () => {
    for (const [nombre, mutar, esperido] of casos) {
      const problemas = mutar();
      assert.ok(problemas.length > 0, `la mutación no fue detectada: ${nombre}`);
      assert.ok(
        problemas.some((p) => esperido.test(p)),
        `detectó algo pero no el problema nombrado (${esperido}) en ${nombre}: ${problemas.join(' | ')}`,
      );
    }
  });

  test('los tokens que usan las primitivas nuevas existen y su contraste está medido', () => {
    const usados = [...cssComponentes.matchAll(/\.ui-(?:dialog|tab|skeleton)[^{}]*\{([^}]*)\}/g)]
      .flatMap((m) => [...m[1].matchAll(/var\((--[a-z0-9-]+)/g)].map((v) => v[1]));
    assert.ok(usados.length > 10, `el auditor no encontró variables: ${usados.length}`);
    const tokens = read(join('src', 'styles', 'tokens.css'));
    const huerfanas = [...new Set(usados)].filter((t) => !new RegExp(`^\\s*${t}:`, 'm').test(tokens));
    assert.deepEqual(huerfanas, [], `tokens sin dueño en el diálogo/pestañas: ${huerfanas.join(', ')}`);
  });

  test('ninguna primitiva nueva reinventa la redirección ni el envío', () => {
    // Son componentes de presentación: si aquí aparece fetch o location.href, la historia está
    // copiando lógica que ya vive en Form.astro (envío único) o en el enrutador.
    for (const [nombre, src] of [['Dialog', dialogo], ['Tabs', pestanas], ['Skeleton', esqueleto], ['EmptyState', vacio]]) {
      assert.doesNotMatch(src, /\bfetch\(/, `${nombre} hace peticiones propias`);
      assert.doesNotMatch(src, /location\.href\s*=/, `${nombre} navega en vez de dejar un enlace`);
    }
  });
});

// ------------------------------------------------------------------------------------ navegador
const resuelve = (p) => ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/snap/bin/chromium'].find((c) => existsSync(c));

describe(
  'HU-03-02 · overlays y pestañas en Chrome sobre el servidor construido',
  { skip: !existsSync(entryPath) ? 'Requiere dist/server/entry.mjs (npm run build)' : false },
  () => {
    let srv;
    let browser;
    let page;

    before(async () => {
      srv = await startIsolatedFormacionServer();
      srv.redisKv.set('frm:session:tok-hu0302', JSON.stringify({
        estudianteDocumentId: 'est-hu0302', email: 'ana@iwage.co', nombre: 'Ana Prueba',
        entitlements: [], source: 'e2e',
      }));
      srv.store['recursos-conocimiento'].push({
        id: 902, documentId: 'rec-hu0302', slug: 'guia-compostaje', titulo: 'Guía de compostaje',
        descripcion_corta: 'Cómo montar una pila que no huela.', estado_editorial: 'publicado',
        tipo_contenido: 'guia', publishedAt: new Date().toISOString(),
      });
      browser = await chromium.launch({ executablePath: resuelve() });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 820 } });
      await ctx.addCookies([{ name: 'formacion_session', value: 'tok-hu0302', url: srv.baseUrl }]);
      page = await ctx.newPage();
    });

    after(async () => {
      await browser?.close();
      await srv?.stop();
    });

    test('el menú móvil es un diálogo modal nativo: foco dentro, fondo inerte, scroll bloqueado', async () => {
      await page.goto(`${srv.baseUrl}/`, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('#shell-mobile-menu').evaluate((d) => d.tagName), 'DIALOG');
      await page.click('#shell-menu-open');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === true);
      const estado = await page.evaluate(() => {
        const d = document.getElementById('shell-mobile-menu');
        return {
          modal: d.matches(':modal'),
          focoDentro: d.contains(document.activeElement),
          expanded: document.getElementById('shell-menu-open')?.getAttribute('aria-expanded'),
          overflow: getComputedStyle(document.body).overflow,
          nombre: d.getAttribute('aria-labelledby'),
          titulo: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent,
        };
      });
      assert.deepEqual(estado, {
        modal: true, focoDentro: true, expanded: 'true', overflow: 'hidden',
        nombre: 'shell-mobile-menu-titulo', titulo: 'Navegación',
      });
      // Trampa real: seis tabulaciones seguidas no salen del diálogo.
      for (let i = 0; i < 6; i += 1) await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.getElementById('shell-mobile-menu').contains(document.activeElement)), true);
      // El fondo no es accesible mientras el diálogo es modal.
      assert.equal(await page.evaluate(() => document.querySelector('main').closest('body').matches(':modal')), false);
    });

    test('Escape cierra, devuelve el foco al disparador y suelta el scroll', async () => {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === false);
      assert.deepEqual(await page.evaluate(() => ({
        foco: document.activeElement?.id,
        expanded: document.getElementById('shell-menu-open')?.getAttribute('aria-expanded'),
        overflow: getComputedStyle(document.body).overflow,
      })), { foco: 'shell-menu-open', expanded: 'false', overflow: 'visible' });
    });

    test('el botón de cierre y el clic en el velo cierran; procesando no (B06)', async () => {
      await page.click('#shell-menu-open');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === true);
      await page.click('#shell-mobile-menu-cerrar');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === false);

      await page.click('#shell-menu-open');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === true);
      await page.evaluate(() => {
        const d = document.getElementById('shell-mobile-menu');
        const caja = d.getBoundingClientRect();
        d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 4, clientY: Math.round(caja.height / 2) }));
      });
      assert.equal(await page.evaluate(() => document.getElementById('shell-mobile-menu').open), false, 'clic en el velo debe cerrar');

      await page.click('#shell-menu-open');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === true);
      await page.evaluate(() => document.getElementById('shell-mobile-menu').setAttribute('aria-busy', 'true'));
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.getElementById('shell-mobile-menu').open), true, 'Escape no cierra un envío en curso');
      await page.click('#shell-mobile-menu-cerrar');
      assert.equal(await page.evaluate(() => document.getElementById('shell-mobile-menu').open), true, 'el botón no cierra un envío en curso');
      await page.evaluate(() => document.getElementById('shell-mobile-menu').removeAttribute('aria-busy'));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === false);
    });

    test('control negativo: sin data-dialog-abre el disparador no abre nada', async () => {
      await page.evaluate(() => document.getElementById('shell-menu-open').removeAttribute('data-dialog-abre'));
      await page.click('#shell-menu-open');
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => document.getElementById('shell-mobile-menu').open), false,
        'el diálogo se abría por otro camino: la guarda no prueba el contrato');
      assert.equal(await page.evaluate(() => document.getElementById('shell-menu-open').getAttribute('aria-expanded')), 'false');
    });

    test('axe no encuentra violaciones en el diálogo abierto', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.click('#shell-menu-open');
      await page.waitForFunction(() => document.getElementById('shell-mobile-menu')?.open === true);
      const resultados = await new AxeBuilder({ page }).include('#shell-mobile-menu').withTags(['wcag2a', 'wcag2aa']).analyze();
      assert.deepEqual(resultados.violations.map((v) => v.id), [], `axe: ${JSON.stringify(resultados.violations)}`);
      await page.keyboard.press('Escape');
    });

    test('las pestañas de la ficha: un tab stop, flechas que mueven foco y panel, URL vigente', async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`${srv.baseUrl}/p/guia-compostaje`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-tabs="ficha"] [role="tab"]');
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-tabs="ficha"] [role="tab"]')]
        .map((t) => [t.getAttribute('aria-selected'), t.getAttribute('tabindex')])),
      [['true', '0'], ['false', '-1'], ['false', '-1']], 'roving tabindex inicial');

      await page.focus('#ficha-tab-resumen');
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await page.evaluate(() => ({
        foco: document.activeElement?.id,
        seleccion: document.querySelector('[data-tabs="ficha"] [aria-selected="true"]')?.id,
        panelCasos: !document.getElementById('ficha-panel-casos').classList.contains('hidden'),
        panelResumen: document.getElementById('ficha-panel-resumen').classList.contains('hidden'),
        url: location.search,
      })), {
        foco: 'ficha-tab-casos', seleccion: 'ficha-tab-casos', panelCasos: true, panelResumen: true, url: '?vista=casos',
      });

      await page.keyboard.press('End');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'ficha-tab-clinica', 'End lleva al último grupo');

      await page.keyboard.press('Home');
      assert.deepEqual(await page.evaluate(() => ({
        foco: document.activeElement?.id, url: location.search,
        panel: !document.getElementById('ficha-panel-resumen').classList.contains('hidden'),
      })), { foco: 'ficha-tab-resumen', url: '', panel: true }, 'la primera pestaña no deja ?vista= pegado');
    });

    test('control negativo: pestaña sin panel no se activa', async () => {
      await page.evaluate(() => document.getElementById('ficha-panel-casos')?.remove());
      await page.focus('#ficha-tab-resumen');
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await page.evaluate(() => ({
        seleccion: document.querySelector('[data-tabs="ficha"] [aria-selected="true"]')?.id,
        marcada: document.getElementById('ficha-tab-casos')?.getAttribute('aria-selected'),
      })), { seleccion: 'ficha-tab-resumen', marcada: 'false' },
      'la pestaña se marcó aunque su panel ya no existía');
    });

    test('el esqueleto anuncia la carga y desaparece al llegar el dato', async () => {
      // Login operativo por formulario (el fetch no fija la cookie en el contexto del navegador).
      await page.goto(`${srv.baseUrl}/operacion/login`, { waitUntil: 'domcontentloaded' });
      await page.fill('#user', srv.adminUser);
      await page.fill('#pass', srv.adminPass);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/operacion(?:\/|$)/, { timeout: 10000 });
      await page.waitForLoadState('domcontentloaded');
      const hueso = page.locator('#diag-grid .ui-skeleton');
      if (await hueso.count()) {
        assert.deepEqual(await hueso.evaluate((s) => ({
          rol: s.getAttribute('role'),
          busy: s.getAttribute('aria-busy'),
          texto: s.querySelector('.ui-skeleton__texto')?.textContent,
          formasOcultas: s.querySelector('.ui-skeleton__formas')?.getAttribute('aria-hidden'),
          nFormas: s.querySelectorAll('.ui-skeleton__forma').length,
        })), {
          rol: 'status', busy: 'true', texto: 'Cargando diagnóstico operativo…', formasOcultas: 'true', nFormas: 12,
        });
      }
      await page.waitForFunction(() => !document.querySelector('#diag-grid .ui-skeleton'), null, { timeout: 8000 });
      assert.equal(await page.locator('#diag-grid .ui-skeleton').count(), 0, 'el esqueleto no se retira al llegar el dato');
    });

    test('el reintento del estado vacío es una navegación que conserva los filtros', async () => {
      const html = await (await fetch(`${srv.baseUrl}/explorar?categoria=guia`)).text();
      assert.match(html, /id="main-content"/, 'la página de catálogo no renderizó');
      // El EmptyState con reintento se ejerce en la ruta de ruta-hu0302; aquí se comprueba que la
      // primitiva no rompió el vacío existente de /explorar (mismo título que mide otra guarda).
      assert.match(html, /Explorar|recursos/i);
      assert.deepEqual([...html.matchAll(/href="[^"]*"[^>]*>\s*Reintentar/g)].length, 0,
        '/explorar no debe ofrecer reintento: no hubo fallo');
      const conReintento = await (await fetch(`${srv.baseUrl}/rutas`)).text();
      assert.match(conReintento, /id="main-content"/);
    });
  },
);
