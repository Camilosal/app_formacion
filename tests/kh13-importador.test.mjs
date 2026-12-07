import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planImport } from '../src/lib/kh13-importar-core.mjs';

test('planImport: idempotente por clave, nada se publica', () => {
  const existentes = [{ clave: 'AY-001', estado: 'publicada' }];
  const items = [
    { clave: 'AY-001', familia: 'ayuda', titulo: 'cambia' }, // ya existe → omitir
    { clave: 'AY-002', familia: 'ayuda', titulo: 'nuevo' },  // se crea: solo identidad, nada se publica
  ];
  const plan = planImport({ items, existentes });
  assert.equal(plan.omitir.length, 1);
  assert.equal(plan.omitir[0].clave, 'AY-001');
  assert.equal(plan.crear.length, 1);
  assert.equal(plan.crear[0].clave, 'AY-002');
  assert.equal(plan.crear[0].estado_documento, 'activo');
  assert.ok(plan.crear.every((x) => x.estado_documento !== 'publicada'));
});

test('planImport: reporta conflicto de clave malformada', () => {
  const plan = planImport({ items: [{ clave: 'zz-9', familia: 'ayuda', titulo: 'x' }], existentes: [] });
  assert.equal(plan.crear.length, 0);
  assert.ok(plan.conflictos.some((c) => c.motivo.includes('clave')));
});

test('planImport: duplicados dentro del mismo lote no se crean dos veces', () => {
  const plan = planImport({
    items: [
      { clave: 'glo-001', familia: 'glosario', titulo: 'a' },
      { clave: 'GLO-001', familia: 'glosario', titulo: 'b' },
    ],
    existentes: [],
  });
  assert.equal(plan.crear.length, 1);
  assert.equal(plan.crear[0].clave, 'GLO-001');
  assert.equal(plan.omitir.length, 1);
});

test('fixtures sintéticos: planImport no reporta conflictos y nada se publica', () => {
  const file = new URL('./fixtures/kh13-articulos.json', import.meta.url);
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(Array.isArray(items) && items.length >= 2, 'fixtures: se esperan 2-3 entradas sintéticas');
  const plan = planImport({ items, existentes: [] });
  assert.deepEqual(plan.conflictos, []);
  assert.equal(plan.crear.length, items.length);
  assert.ok(plan.crear.every((x) => x.estado_documento === 'activo'));
});
