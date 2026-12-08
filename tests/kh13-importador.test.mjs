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

// VE-01 (KH-13.1-R1): `AY-01` y `AY-001` son la misma identidad canónica. La
// comparación con lo existente y entre el propio lote se hace en forma canónica,
// de modo que las variantes COLISIONAN en vez de coexistir como dos documentos.
// R1/Minor-4: la variante contra una fila existente ya no se omite en silencio —
// sale al cubo `variantes`. La decisión (no crear) es la misma; lo que cambia es
// que la desviación de la Matriz es visible.
test('VE-01: variante externa de una identidad existente no se duplica y se reporta como variante', () => {
  const existentes = [{ clave: 'AY-001', estado_documento: 'activo' }];
  const plan = planImport({ items: [{ clave: 'AY-01', familia: 'ayuda', titulo: 'misma identidad' }], existentes });
  assert.equal(plan.crear.length, 0, 'AY-01 no puede crear un segundo documento junto a AY-001');
  assert.equal(plan.variantes.length, 1, 'la desviación de grafía queda en su propio cubo');
  assert.equal(plan.variantes[0].clave, 'AY-01', 'se reporta la grafía del lote');
  assert.equal(plan.variantes[0].almacenada, 'AY-001', 'y la forma externa almacenada, que no se renumera');
  assert.equal(plan.variantes[0].clave_canonica, 'AY-001', 'con la identidad canónica compartida a la vista');
  assert.equal(plan.omitir.length, 0, 'ya no se confunde con un omitido ordinario');
  assert.equal(plan.conflictos.length, 0, 'no es un conflicto de inventario: la fila existente manda');
});

test('VE-01: R1/Minor-4 todo ítem del lote cae en exactamente un cubo', () => {
  const plan = planImport({
    items: [
      { clave: 'AY-01', familia: 'ayuda', titulo: 'existente con otra grafía' },
      { clave: 'AY-02', familia: 'ayuda', titulo: 'nuevo' },
      { clave: 'GLO-05', familia: 'glosario', titulo: 'idéntico al existente' },
      { clave: 'AY-002', familia: 'ayuda', titulo: 'variante dentro del lote' },
      { clave: 'AY-1', familia: 'ayuda', titulo: 'malformado' },
    ],
    existentes: [{ clave: 'AY-001' }, { clave: 'GLO-05' }],
  });
  assert.deepEqual(
    [plan.crear.length, plan.omitir.length, plan.variantes.length, plan.conflictos.length],
    [1, 1, 1, 2],
    'los cinco ítems se reparten sin que ninguno se pierda ni se cuente dos veces',
  );
  assert.equal(plan.crear[0].clave, 'AY-02');
  assert.equal(plan.crear[0].clave_canonica, 'AY-002');
  assert.equal(plan.omitir[0].clave, 'GLO-05');
  assert.equal(plan.variantes[0].clave, 'AY-01', 'variante contra fila existente → variantes');
  assert.equal(plan.variantes[0].almacenada, 'AY-001');
  assert.ok(plan.conflictos.some((c) => c.clave === 'AY-002' && /can[oó]nica/.test(c.motivo)), 'variante dentro del lote → conflicto');
  assert.ok(plan.conflictos.some((c) => c.clave === 'AY-1' && /PREFIJO/.test(c.motivo)), 'la malformada se nombra con su motivo');
});

test('VE-01: dos variantes en el mismo lote es conflicto de inventario', () => {
  const plan = planImport({
    items: [
      { clave: 'AY-01', familia: 'ayuda', titulo: 'a' },
      { clave: 'AY-001', familia: 'ayuda', titulo: 'b' },
    ],
    existentes: [],
  });
  assert.equal(plan.crear.length, 1);
  assert.equal(plan.omitir.length, 0);
  assert.equal(plan.conflictos.length, 1);
  assert.match(plan.conflictos[0].motivo, /can[oó]nica/);
});

test('VE-01: el plan siembra la forma externa y la identidad canónica', () => {
  const plan = planImport({ items: [{ clave: 'ay-01', familia: 'ayuda', titulo: 'a' }], existentes: [] });
  assert.equal(plan.crear.length, 1);
  assert.equal(plan.crear[0].clave, 'AY-01', 'forma externa conservada');
  assert.equal(plan.crear[0].clave_canonica, 'AY-001', 'columna canónica mantenida');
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
