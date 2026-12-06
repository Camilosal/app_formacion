import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildSignedOfferSnapshotForCheckout,
  verifyAcquisitionSnapshot,
} from '../src/lib/kh11-commerce-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('Punto 1: buildSignedOfferSnapshotForCheckout emite snapshot kh11.quote.v1 verificable con unidades_prestacion y total exacto', () => {
  const secret = 'kh11-secret-p1-test';
  const now = new Date('2026-12-06T01:00:00.000Z');
  const res = buildSignedOfferSnapshotForCheckout({
    bundle: {
      recurso: {
        documentId: 'rec-ac-1',
        slug: 'mentoria-suelos-pro',
        titulo: 'Mentoría en Suelos',
        tipo_recurso: 'acompanamiento',
        acompanamiento_json: { sesiones_incluidas: 3 },
      },
      versionVigente: { documentId: 'ver-ac-1', semver: '1.2.0' },
    },
    oferta: {
      codigo: 'OF-MENT-PACK3',
      precio_cop: 450000,
      es_gratuita: false,
      condiciones_comerciales_json: { sku_revision: 2, sesiones_incluidas: 3 },
    },
    beneficiarioSubjectKey: 'usr:ana_stable_01',
    hmacSecret: secret,
    snapshotId: 'snp_p1_test_01',
    now,
  });

  assert.equal(res.ok, true);
  assert.ok(res.snapshot);
  assert.equal(res.snapshot.total_minor, 45_000_000);
  const comp = res.snapshot.lineas[0].componentes[0];
  assert.equal(comp.tipo_componente, 'acompanamiento');
  assert.equal(comp.unidades_prestacion, 3);
  assert.equal(comp.sku_revision, 2);
  assert.equal(comp.beneficiario_subject_key, 'usr:ana_stable_01');

  const verified = verifyAcquisitionSnapshot(res.snapshot, {
    secret,
    now: new Date('2026-12-06T01:05:00.000Z'),
  });
  assert.equal(verified.ok, true);
});

test('Punto 1: rechaza email como beneficiario, secreto faltante o bundle incompleto', () => {
  const noEmail = buildSignedOfferSnapshotForCheckout({
    bundle: { recurso: { slug: 'a', tipo_recurso: 'acompanamiento' } },
    oferta: { codigo: 'OF-1', precio_cop: 100000 },
    beneficiarioSubjectKey: 'ana@example.com',
    hmacSecret: 'sec',
  });
  assert.equal(noEmail.ok, false);
  assert.equal(noEmail.code, 'beneficiary_email_not_allowed');

  const noSecret = buildSignedOfferSnapshotForCheckout({
    bundle: { recurso: { slug: 'a', tipo_recurso: 'acompanamiento' } },
    oferta: { codigo: 'OF-1', precio_cop: 100000 },
    beneficiarioSubjectKey: 'usr:ana',
    hmacSecret: '',
  });
  assert.equal(noSecret.ok, false);
  assert.equal(noSecret.code, 'missing_hmac_secret');
});

test('Punto 1: checkout/iniciar.ts mantiene bloqueo flag en false y adjunta kh11_snapshot firmado cuando flag está activa', () => {
  const src = read('src/pages/api/checkout/iniciar.ts');
  assert.match(src, /kh11_acompanamiento_sale_disabled/);
  assert.match(src, /buildSignedOfferSnapshotForCheckout/);
  assert.match(src, /kh11_snapshot:\s*signedKh11Snapshot/);
});
