import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ENTREGA_BYTES, validateEntregaPayload } from '../src/lib/entregas-core.mjs';

test('validateEntregaPayload valida texto, referencia, tamaño y MIME permitidos', () => {
  assert.equal(validateEntregaPayload({}).ok, false);
  assert.equal(validateEntregaPayload({ evidenciaTexto: 'corto' }).ok, false);
  assert.equal(validateEntregaPayload({ externalPracticeRef: 'javascript:alert(1)' }).ok, false);

  assert.equal(
    validateEntregaPayload({
      evidenciaTexto: 'Se revisó altura de bebederos y ventilación en galpón 1.',
    }).ok,
    true,
  );

  assert.equal(
    validateEntregaPayload({
      externalPracticeRef: '/ubicaciones',
    }).ok,
    true,
  );

  assert.equal(
    validateEntregaPayload({
      file: { size: MAX_ENTREGA_BYTES + 1, type: 'application/pdf', name: 'grande.pdf' },
    }).ok,
    false,
  );

  assert.equal(
    validateEntregaPayload({
      file: { size: 1024, type: 'application/x-msdownload', name: 'malware.exe' },
    }).ok,
    false,
  );

  assert.equal(
    validateEntregaPayload({
      file: { size: 4096, type: 'application/pdf', name: 'evidencia.pdf' },
    }).ok,
    true,
  );

  assert.equal(
    validateEntregaPayload({
      file: { size: 2048, type: 'application/octet-stream', name: 'foto.jpg' },
    }).ok,
    true,
  );
});
