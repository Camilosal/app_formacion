import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeCuerpo,
  canonicalBody,
  computeDigestV0,
  esDigestLegacyV0,
  esquemaDigest,
  sellarRevision,
  ESTADOS_REVISION,
  esRevisionInmutable,
  buildNuevaRevision,
  buildEdicionBorrador,
  buildAuditEntry,
  ACCIONES_AUDIT_ARTICULO,
} from '../src/lib/kh13-editorial-core.mjs';

test('sanitize: elimina script, handlers y URLs peligrosas', () => {
  const dirty = '<p onclick="alert(1)">Hola</p><script>alert(2)</script><a href="javascript:x">x</a>';
  const clean = sanitizeCuerpo(dirty);
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/onclick=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(/Hola/.test(clean));
});

test('sanitize: elimina handlers escritos con barra (<svg/onload=…>)', () => {
  const clean = sanitizeCuerpo('<svg/onload=alert(1)>ok');
  assert.ok(!/onload\s*=/i.test(clean));
  assert.ok(!/onload/i.test(clean));
  assert.ok(/ok/.test(clean));
});

// VE-03 (KH-13.1-R1) — la prueba antigua (`computeDigest('Sembrar   café\n\ncon sombra.')`
// igual a `computeDigest('Sembrar café con sombra.')`) codificaba el DEFECTO: colapsaba el
// flujo completo, así que un `<pre>`, una cerca de código o una tabla sellaban igual que su
// versión mutilada. El contrato `kh13.digest.v1` solo borra diferencias sin significado.
const REV_BASE = {
  clave: 'AY-042', numero: 1, titulo: 'Sembrar café', resumen: 'guía',
  cuerpo: 'Sembrar café\ncon sombra.', fuentes: null,
};

test('digest v1: normaliza líneas sin tocar el flujo (VE-03)', () => {
  const conCrlfYColas = 'Sembrar café\r\ncon sombra.   \r\n\r\n\r\n\r\nfin';
  const minimo = 'Sembrar café\ncon sombra.\n\n\nfin';
  assert.equal(sellarRevision({ ...REV_BASE, cuerpo: conCrlfYColas }), sellarRevision({ ...REV_BASE, cuerpo: minimo }));
  // El espacio interior SÍ es significado: antes se colapsaba y dos cuerpos distintos
  // (p. ej. una tabla alineada frente a otra comprimida) firmaban igual.
  assert.notEqual(
    sellarRevision({ ...REV_BASE, cuerpo: 'Sembrar   café' }),
    sellarRevision({ ...REV_BASE, cuerpo: 'Sembrar café' }),
  );
});

test('canonicalBody: normaliza saltos y colas, conserva el resto verbatim', () => {
  assert.equal(canonicalBody('  a   b \n\n c '), 'a   b\n\n c');
  assert.equal(canonicalBody('a  \r\nb'), 'a\nb');
  assert.equal(canonicalBody('a\n\n\n\n\nb'), 'a\n\n\nb');
});

test('digest v0: la regla antigua queda trazable y nunca se equipara a v1', () => {
  const v0 = computeDigestV0('Sembrar   café\n\ncon sombra.');
  assert.equal(v0.length, 64, 'v0 es hex puro de 64, sin etiqueta de esquema');
  assert.equal(esquemaDigest(v0), 'v0');
  assert.equal(esDigestLegacyV0(v0), true);
  assert.equal(esDigestLegacyV0(sellarRevision(REV_BASE)), false);
  assert.equal(esquemaDigest(sellarRevision(REV_BASE)), 'v1');
  assert.ok(sellarRevision(REV_BASE).startsWith('kh13.digest.v1:'), 'el valor es autodescriptivo');
});

test('inmutabilidad: publicada y aprobada+digest no se editan', () => {
  assert.equal(esRevisionInmutable({ estado: 'publicada' }), true);
  assert.equal(esRevisionInmutable({ estado: 'aprobada', digest: 'abc' }), true);
  assert.equal(esRevisionInmutable({ estado: 'aprobada' }), false);
  assert.equal(esRevisionInmutable({ estado: 'borrador' }), false);
  assert.ok(ESTADOS_REVISION.includes('en_revision'));
});

test('buildNuevaRevision: sanea cuerpo, estado borrador, lock 0', () => {
  const r = buildNuevaRevision({
    articuloClave: 'AY-042', numero: 1, titulo: 'Sembrar café',
    resumen: 'guía', cuerpo: '<p onclick="x()">ok</p><script>bad()</script>',
    autorUsername: 'autor_productor',
  });
  assert.equal(r.ok, true);
  assert.equal(r.data.estado, 'borrador');
  assert.equal(r.data.lock_version, 0);
  assert.equal(r.data.autor, 'autor_productor');
  assert.ok(!/<script/i.test(r.data.cuerpo));
  assert.ok(!/onclick=/i.test(r.data.cuerpo));
});

test('buildEdicionBorrador: rechaza inmutables y conflicto de lock', () => {
  const inm = buildEdicionBorrador({
    actual: { estado: 'publicada', lock_version: 5 },
    campos: { titulo: 'x' }, lockVersion: 5,
  });
  assert.equal(inm.ok, false);
  assert.equal(inm.code, 'revision_inmutable');

  const conflicto = buildEdicionBorrador({
    actual: { estado: 'borrador', lock_version: 5, cuerpo: 'a' },
    campos: { titulo: 'x' }, lockVersion: 4,
  });
  assert.equal(conflicto.ok, false);
  assert.equal(conflicto.code, 'conflicto_concurrencia');

  const okEdit = buildEdicionBorrador({
    actual: { estado: 'borrador', lock_version: 5, cuerpo: 'a' },
    campos: { titulo: 'Nuevo', cuerpo: '<b>b</b>' }, lockVersion: 5,
  });
  assert.equal(okEdit.ok, true);
  assert.equal(okEdit.nextLockVersion, 6);
  assert.equal(okEdit.data.titulo, 'Nuevo');
});

test('buildAuditEntry: append-only con clave como recurso_slug y metadata', () => {
  const e = buildAuditEntry({
    accion: 'aprobacion_articulo', actorUsername: 'revisor',
    actorRole: 'revisor', clave: 'AY-042',
    estadoAnterior: 'en_revision', estadoNuevo: 'aprobada',
    motivo: 'aprobado', metadata: { digest: 'x', numero: 1, lock_version: 2 },
  });
  assert.equal(e.recurso_slug, 'AY-042');
  assert.equal(e.actor_username, 'revisor');
  assert.equal(e.estado_editorial_nuevo, 'aprobada');
  assert.equal(typeof e.event_key, 'string');
  assert.ok(e.event_key.length > 0);
  assert.equal(e.metadata_json.numero, 1);
  assert.ok(ACCIONES_AUDIT_ARTICULO.includes('aprobacion_articulo'));
});
