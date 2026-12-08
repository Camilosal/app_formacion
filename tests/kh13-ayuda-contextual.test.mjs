import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverAyuda, inventarioContextos, coberturaInventario } from '../src/lib/kh13-ayuda-resolver.mjs';
import {
  CONTEXTO_AYUDA,
  CAMPO_A_AY,
  CONTEXTOS_RESERVAS,
  RUTA_A_CONTEXTO,
} from '../src/lib/kh13-ayuda-contextos.mjs';
import { SECTION_HELP, FIELD_HELP } from '../src/lib/operacion-help.mjs';
import { findPolitica } from '../src/lib/kh13-politicas-framework.ts';

/**
 * KH-13.3 — Ayuda contextual y reconciliación de procedimientos.
 */

// KH-13.3.01 — Inventario de claves: toda SECTION_HELP tiene un AY mapeado.
test('KH-13.3.01: toda SECTION_HELP tiene contexto de ayuda mapeado', () => {
  for (const key of Object.keys(SECTION_HELP)) {
    assert.ok(CONTEXTO_AYUDA[key], `la sección "${key}" debe tener un contexto de ayuda mapeado`);
    assert.match(CONTEXTO_AYUDA[key].ayudaId, /^AY-\d+$/, `el ayudaId de "${key}" debe ser un identificador AY válido`);
  }
});

// KH-13.3.01 — Inventario de claves: todo FIELD_HELP tiene un AY mapeado.
test('KH-13.3.01: todo FIELD_HELP tiene artículo AY mapeado', () => {
  for (const key of Object.keys(FIELD_HELP)) {
    assert.ok(CAMPO_A_AY[key], `el campo "${key}" debe tener un artículo AY mapeado`);
    assert.match(CAMPO_A_AY[key], /^AY-\d+$/, `el AY de "${key}" debe ser un identificador válido`);
  }
});

// KH-13.3.01 — Inventario: los AY referenciados existen en la MMC.
test('KH-13.3.01: los AY mapeados son identificadores AMC válidos', () => {
  const cobertura = coberturaInventario();
  assert.ok(cobertura.totalMapeados >= 10, `se esperan al menos 10 AY mapeados; se encontraron ${cobertura.totalMapeados}`);
  for (const ay of cobertura.articulos) {
    assert.match(ay, /^AY-\d+$/);
  }
});

// KH-13.3.03 — Resolver por sectionKey devuelve artículo con URL canónica.
test('KH-13.3.03: resolver por sectionKey devuelve artículo completo', () => {
  const res = resolverAyuda({ sectionKey: 'panel_operativo' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-30');
  assert.equal(res.data.slug, 'crear-recurso-studio');
  assert.equal(res.data.canonical, '/ayuda/crear-recurso-studio');
  assert.ok(res.data.extracto, 'el fallback local debe proveer un extracto');
  assert.ok(res.data.sectionHelp, 'debe incluir el SECTION_HELP original');
});

// KH-13.3.03 — Resolver por fieldKey.
test('KH-13.3.03: resolver por fieldKey resuelve el AY del campo', () => {
  const res = resolverAyuda({ fieldKey: 'prog_precio' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-07');
  assert.ok(res.data.fieldHelp, 'debe incluir el FIELD_HELP original');
});

// KH-13.3.03 — Resolver por ruta de la aplicación.
test('KH-13.3.03: resolver por ruta devuelve el contexto de la pantalla', () => {
  const res = resolverAyuda({ ruta: '/operacion/cursos' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-30');

  const res2 = resolverAyuda({ ruta: '/operacion/entregas' });
  assert.equal(res2.ok, true);
  assert.equal(res2.data.ayudaId, 'AY-17');
});

// KH-13.3.03 — Ruta no mapeada cae en fallo identificable.
test('KH-13.3.03: ruta no mapeada devuelve contexto_no_mapeado', () => {
  const res = resolverAyuda({ ruta: '/operacion/inexistente' });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'contexto_no_mapeado');
});

// KH-13.3.03 — Sin parámetros no inventa ayuda.
test('KH-13.3.03: sin parámetros devuelve contexto_no_mapeado', () => {
  const res = resolverAyuda({});
  assert.equal(res.ok, false);
});

// KH-13.3.03 — Fallback local: extracto nunca es inventado.
test('KH-13.3.03: extracto del fallback local es coherente con el AY', () => {
  const res = resolverAyuda({ sectionKey: 'asistencia_qr' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-16');
  assert.ok(res.data.extracto.includes('aula'), 'el extracto de AY-16 debe referirse al aula');
});

// KH-13.3.04 — Resolver contexto de Reservas con política asociada.
test('KH-13.3.04: contexto de Reservas resuelve AY y política', () => {
  const res = resolverAyuda({ reservasKey: 'checkout' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-08');
  assert.ok(res.data.politica, 'checkout debe tener política asociada');
  assert.equal(res.data.politica.id, 'CF-04');
  assert.equal(res.data.politica.canonical, '/confianza/condiciones-de-compra');
});

// KH-13.3.04 — Reservas sin política: solo AY.
test('KH-13.3.04: contexto de Reservas sin política no inventa vínculo', () => {
  const res = resolverAyuda({ reservasKey: 'agendar' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-21');
  assert.equal(res.data.politica, undefined);
});

// KH-13.3.04 — Reservas no mapeado.
test('KH-13.3.04: reservasKey no mapeado devuelve reservas_no_mapeado', () => {
  const res = resolverAyuda({ reservasKey: 'inexistente' });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'reservas_no_mapeado');
});

// KH-13.3.04 — Todos los contextos de Reservas tienen AY válido.
test('KH-13.3.04: todo contexto de Reservas tiene AY y slug', () => {
  for (const [key, ctx] of Object.entries(CONTEXTOS_RESERVAS)) {
    assert.match(ctx.ayudaId, /^AY-\d+$/, `el contexto "${key}" debe tener AY válido`);
    assert.ok(ctx.slug, `el contexto "${key}" debe tener slug`);
    if (ctx.politicaId) {
      assert.match(ctx.politicaId, /^CF-\d+$/, `la política de "${key}" debe ser CF válido`);
      // El slug ya no vive en este mapa: se deriva del catálogo, así que la prueba verifica que la
      // clave exista allí y no que alguien haya copiado un slug a mano.
      const pol = findPolitica(ctx.politicaId);
      assert.ok(pol?.slugPropuesto, `la política ${ctx.politicaId} de "${key}" no está en el catálogo`);
    }
  }
});

// KH-13.3.01 — Inventario completo reporta cobertura.
test('KH-13.3.01: inventarioContextos reporta secciones, campos y reservas', () => {
  const inv = inventarioContextos();
  assert.ok(inv.secciones.length >= 10, `se esperan ≥10 secciones; hay ${inv.secciones.length}`);
  assert.ok(inv.campos.length >= 50, `se esperan ≥50 campos; hay ${inv.campos.length}`);
  assert.ok(inv.reservas.length >= 5, `se esperan ≥5 contextos de Reservas; hay ${inv.reservas.length}`);
  for (const s of inv.secciones) {
    assert.equal(s.tipo, 'seccion');
    assert.ok(s.pantalla, `la sección "${s.clave}" debe tener pantalla`);
    assert.ok(Array.isArray(s.rol), `la sección "${s.clave}" debe tener roles`);
  }
});

// KH-13.3.03 — Prioridad: sectionKey > ruta > fieldKey.
test('KH-13.3.03: sectionKey tiene prioridad sobre ruta', () => {
  const res = resolverAyuda({ sectionKey: 'entregas_global', ruta: '/operacion/cursos' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-17', 'sectionKey debe ganar sobre la ruta');
});

// KH-13.3.03 — Prioridad: reservasKey gana sobre todo.
test('KH-13.3.03: reservasKey tiene máxima prioridad', () => {
  const res = resolverAyuda({ reservasKey: 'checkout', sectionKey: 'panel_operativo', ruta: '/operacion' });
  assert.equal(res.ok, true);
  assert.equal(res.data.ayudaId, 'AY-08', 'reservasKey debe ganar sobre sectionKey y ruta');
});

// KH-13.3.02 — Las rutas del mapa cubren las pantallas operativas reales.
test('KH-13.3.02: RUTA_A_CONTEXTO cubre las pantallas operativas', () => {
  const rutasEsperadas = ['/operacion', '/operacion/cursos', '/operacion/asistencia', '/operacion/matriculas', '/operacion/entregas'];
  for (const ruta of rutasEsperadas) {
    assert.ok(RUTA_A_CONTEXTO[ruta], `la ruta "${ruta}" debe estar mapeada`);
  }
});
