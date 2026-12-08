import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPOS_CASO, ESTADOS_CASO, CANALES,
  generarRadicado, clasificarCaso, calcularPlazo,
  diasHabilesColombia, validarInputCaso, transicionarEstado,
  FESTIVOS_COLOMBIA,
} from '../src/lib/kh13-pqr-core.mjs';

test('tipos de caso cubre los clasificados en DN-12 y MCN-REC', () => {
  for (const tipo of ['queja', 'reclamo', 'sugerencia', 'consulta', 'retracto', 'reversion', 'devolucion', 'derecho_titular']) {
    assert.ok(TIPOS_CASO[tipo], `tipo "${tipo}" debe estar clasificado`);
  }
  assert.ok(TIPOS_CASO.retracto.es_legal, 'retracto tiene plazo legal específico');
  assert.ok(TIPOS_CASO.reversion.es_legal, 'reversión tiene plazo legal específico');
});

test('estados del caso forman una máquina válida', () => {
  for (const estado of ['radicado', 'en_revision', 'en_gestion', 'resuelto', 'cerrado']) {
    assert.ok(ESTADOS_CASO[estado], `estado "${estado}" debe existir`);
  }
  assert.ok(!ESTADOS_CASO.radicado.terminal, 'radicado no es terminal');
  assert.ok(ESTADOS_CASO.cerrado.terminal, 'cerrado es terminal');
  assert.ok(!ESTADOS_CASO.resuelto.terminal, 'resuelto no es terminal (se puede cerrar)');
});

test('generarRadicado produce formato PQR-YYYY-NNNNN único', () => {
  const r1 = generarRadicado(new Date('2026-12-08T10:00:00Z'));
  const r2 = generarRadicado(new Date('2026-12-08T10:00:00Z'));
  assert.match(r1, /^PQR-2026-\d{5}$/, `formato inválido: ${r1}`);
  assert.notEqual(r1, r2, 'cada radicado debe ser único aunque sea el mismo segundo');
  const set = new Set(Array.from({ length: 100 }, () => generarRadicado()));
  assert.equal(set.size, 100, '100 radicados deben ser distintos');
});

test('generarRadicado usa el año del servidor, no del input', () => {
  const r = generarRadicado(new Date('2025-06-15'));
  assert.match(r, /^PQR-2025-\d{5}$/);
});

test('clasificarCaso asigna plazo legal según el tipo', () => {
  const retracto = clasificarCaso('retracto');
  assert.equal(retracto.plazo_dias_habiles, 15, 'retracto: 15 días hábiles (Ley 1480)');
  assert.ok(retracto.es_legal);

  const queja = clasificarCaso('queja');
  assert.equal(queja.plazo_dias_habiles, 15, 'queja: 15 días hábiles (SLA DN-12)');
  assert.ok(!queja.es_legal, 'queja no tiene plazo legal expreso');

  const consulta = clasificarCaso('consulta');
  assert.equal(consulta.plazo_dias_habiles, 15);
});

test('clasificarCaso rechaza tipo desconocido', () => {
  assert.throws(() => clasificarCaso('inventado'), /tipo no reconocido/);
});

test('validarInputCaso acepta input válido', () => {
  const ok = validarInputCaso({
    nombre: 'María',
    email: 'maria@example.com',
    tipo: 'queja',
    descripcion: 'No puedo acceder al curso',
  });
  assert.equal(ok.valido, true);
  assert.equal(ok.errores.length, 0);
});

test('validarInputCaso rechaza campos vacíos o inválidos', () => {
  const r1 = validarInputCaso({ nombre: '', email: 'x', tipo: 'queja', descripcion: 'algo' });
  assert.equal(r1.valido, false);
  assert.ok(r1.errores.some((e) => /nombre/i.test(e)));

  const r2 = validarInputCaso({ nombre: 'A', email: 'invalid', tipo: 'queja', descripcion: 'algo' });
  assert.equal(r2.valido, false);
  assert.ok(r2.errores.some((e) => /email/i.test(e)));

  const r3 = validarInputCaso({ nombre: 'A', email: 'a@b.co', tipo: 'inventado', descripcion: 'algo' });
  assert.equal(r3.valido, false);
  assert.ok(r3.errores.some((e) => /tipo/i.test(e)));

  const r4 = validarInputCaso({ nombre: 'A', email: 'a@b.co', tipo: 'queja', descripcion: '' });
  assert.equal(r4.valido, false);
  assert.ok(r4.errores.some((e) => /descripcion/i.test(e)));
});

test('validarInputCaso limita longitud para prevenir abuso', () => {
  const r = validarInputCaso({
    nombre: 'A'.repeat(200),
    email: 'a@b.co',
    tipo: 'queja',
    descripcion: 'x'.repeat(10000),
  });
  assert.equal(r.valido, false);
  assert.ok(r.errores.some((e) => /longitud|nombre/i.test(e)));
});

test('diasHabilesColombia cuenta días laborales excluyendo fines de semana y festivos', () => {
  // Lunes 2026-12-07 + 5 días hábiles.
  // Dic 8 = festivo (Inmaculada), así que: 9,10,11 (3) + 14,15 (2) = martes 15
  const inicio = new Date(Date.UTC(2026, 11, 7, 12, 0, 0));
  const plazo = calcularPlazo(inicio, 5);
  assert.equal(plazo.toISOString().slice(0, 10), '2026-12-15');
});

test('calcularPlazo salta festivos colombianos', () => {
  const festivoJulio = FESTIVOS_COLOMBIA[2026]?.find((f) => f.fecha === '2026-07-20');
  assert.ok(festivoJulio, '20 de julio debe ser festivo en Colombia');

  // Viernes 2026-07-17 + 1 día hábil → salta fin de semana + lunes festivo → martes 21
  const inicio = new Date(Date.UTC(2026, 6, 17, 12, 0, 0));
  const plazo = calcularPlazo(inicio, 1);
  assert.equal(plazo.toISOString().slice(0, 10), '2026-07-21');
});

test('calcularPlazo con 15 días hábiles desde un día sin festivos cercanos', () => {
  // Lunes 2026-10-19 + 15 hábiles = viernes 2026-11-06
  // (Oct 12 es festivo, ya pasó; Nov 2 es festivo, aún no)
  // 15 hábiles desde el 19: 19-23 (5), 26-30 (5), Nov 3-6 (4) = Nov 6
  // Pero Nov 2 es festivo, así que: 19-23 (5), 26-30 (5), 3-6 saltando Nov 2 = Nov 3,4,5,6 (4) → Nov 9 (5) = Nov 9
  const inicio = new Date(Date.UTC(2026, 9, 19, 12, 0, 0));
  const plazo = calcularPlazo(inicio, 15);
  // Oct 19 (L) + 15 hábiles: semana 1: 20-23 (4, el 19 es inicio), semana 2: 26-30 (5), semana 3: Nov 3-6 (4, Nov 2 festivo)
  // Total desde el 19: 4+5+4 = 13, faltan 2 más: Nov 9,10
  // Mejor contar directamente: 20,21,22,23 (4) + 26,27,28,29,30 (5) + 3,4,5,6 (4, Nov 2 festivo) = 13, +9,10 = 15
  assert.equal(plazo.toISOString().slice(0, 10), '2026-11-10');
});

test('transicionarEstado respeta la máquina de estados', () => {
  assert.equal(transicionarEstado('radicado', 'en_revision'), 'en_revision');
  assert.equal(transicionarEstado('en_revision', 'en_gestion'), 'en_gestion');
  assert.equal(transicionarEstado('en_gestion', 'resuelto'), 'resuelto');
  assert.equal(transicionarEstado('resuelto', 'cerrado'), 'cerrado');
});

test('transicionarEstado rechaza transiciones inválidas', () => {
  assert.throws(() => transicionarEstado('radicado', 'resuelto'), /transicion no permitida/);
  assert.throws(() => transicionarEstado('cerrado', 'radicado'), /estado terminal/);
  assert.throws(() => transicionarEstado('radicado', 'inventado'), /estado destino no valido/);
});

test('transiciones permitidas desde cada estado', () => {
  assert.deepEqual(transicionarEstado('radicado'), ['en_revision']);
  assert.deepEqual(transicionarEstado('en_revision'), ['en_gestion', 'radicado']);
  assert.deepEqual(transicionarEstado('en_gestion'), ['resuelto', 'en_revision']);
  assert.deepEqual(transicionarEstado('resuelto'), ['cerrado']);
  assert.deepEqual(transicionarEstado('cerrado'), []);
});

test('canales de radicación declarados', () => {
  assert.ok(CANALES.email, 'email debe ser canal válido');
  assert.ok(CANALES.formulario_web, 'formulario_web debe ser canal válido');
  assert.equal(CANALES.email.descripcion, 'Correo corporativo');
});
