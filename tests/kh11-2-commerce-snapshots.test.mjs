import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { computeOriginDedupKey } from '../src/lib/kh-domain-core.mjs';
import {
  KH11_QUOTE_SCHEMA_VERSION,
  buildAcquisitionQuoteSnapshot,
  buildImmutableOfferSku,
  detectOfferSyncCollisions,
  isKh11FlagEnabled,
  resolveOfferReservasSlug,
  signAcquisitionSnapshot,
  validateAndPriceComponents,
  verifyAcquisitionSnapshot,
} from '../src/lib/kh11-commerce-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const readText = (rel) => readFileSync(join(appRoot, rel), 'utf8');

test('KH-11.2.01 SKU inmutable por oferta y detección de colisiones preservando slugs legacy', () => {
  const rec = { slug: 'curso-meliponas' };
  const of1 = { codigo: 'OF-MEL-BASICA', precio_cop: 90000 };
  const of2 = { codigo: 'OF-MEL-MENTORIA', precio_cop: 240000 };

  // Un solo producto legacy conserva frm-<slug>
  assert.equal(resolveOfferReservasSlug({ recurso: rec, oferta: of1, totalOfertasRecurso: 1 }), 'frm-curso-meliponas');

  // Dos ofertas del mismo recurso producen slugs separados para evitar sobrescritura
  const s1 = resolveOfferReservasSlug({ recurso: rec, oferta: of1, totalOfertasRecurso: 2 });
  const s2 = resolveOfferReservasSlug({ recurso: rec, oferta: of2, totalOfertasRecurso: 2 });
  assert.equal(s1, 'frm-curso-meliponas-of-mel-basica');
  assert.equal(s2, 'frm-curso-meliponas-of-mel-mentoria');
  assert.notEqual(s1, s2);

  // Slug explícito o ya sincronizado se preserva intacto
  assert.equal(
    resolveOfferReservasSlug({
      recurso: rec,
      oferta: { ...of1, sincronizado_reservas_slug: 'frm-legacy-fijo' },
      totalOfertasRecurso: 2,
    }),
    'frm-legacy-fijo',
  );

  const sku1 = buildImmutableOfferSku({ recursoSlug: rec.slug, ofertaCodigo: of1.codigo, revision: 1 });
  const sku2 = buildImmutableOfferSku({ recursoSlug: rec.slug, ofertaCodigo: of2.codigo, revision: 2 });
  assert.deepEqual(sku1, { sku_id: 'sku_of-mel-basica', sku_revision: 1 });
  assert.deepEqual(sku2, { sku_id: 'sku_of-mel-mentoria', sku_revision: 2 });

  const collisionCheck = detectOfferSyncCollisions([
    { origen: 'iwage_meliponas', origen_slug: 'frm-curso-meliponas', oferta_codigo: 'OF-1' },
    { origen: 'iwage_meliponas', origen_slug: 'frm-curso-meliponas', oferta_codigo: 'OF-2' },
  ]);
  assert.equal(collisionCheck.hasCollisions, true);
  assert.equal(collisionCheck.collisions.length, 1);

  const cleanCheck = detectOfferSyncCollisions([
    { origen: 'iwage_meliponas', origen_slug: s1, oferta_codigo: 'OF-1' },
    { origen: 'iwage_meliponas', origen_slug: s2, oferta_codigo: 'OF-2' },
  ]);
  assert.equal(cleanCheck.hasCollisions, false);
});

test('KH-11.2.02 aritmética exacta en centavos COP y validación de componentes tipados', () => {
  const priced = validateAndPriceComponents([
    {
      componente_id: 'comp_curso',
      tipo_componente: 'contenido',
      recurso_id: 'rec_1',
      version_id: 'ver_1',
      sku_id: 'sku_curso',
      sku_revision: 1,
      beneficiario_subject_key: 'sub_abc',
      cantidad_comercial: 2,
      participantes: 2,
      unidades_prestacion: 0,
      precio_unitario_minor: 10000000, // 100.000 COP en centavos
      descuento_minor: 2000000, // 20.000 COP
      impuesto_minor: 0,
    },
    {
      componente_id: 'comp_acomp_incluido',
      tipo_componente: 'acompanamiento',
      recurso_id: 'rec_2',
      version_id: 'ver_2',
      sku_id: 'sku_acomp_inc',
      sku_revision: 1,
      beneficiario_subject_key: 'sub_abc',
      cantidad_comercial: 1,
      participantes: 1,
      unidades_prestacion: 2,
      precio_unitario_minor: 0,
      descuento_minor: 0,
      impuesto_minor: 0,
      autorizado_monto_cero: true,
    },
  ]);

  assert.equal(priced.ok, true);
  assert.equal(priced.totalMinor, 18000000);
  assert.equal(priced.components[0].subtotal_minor, 20000000);
  assert.equal(priced.components[0].total_minor, 18000000);
  assert.equal(priced.components[1].total_minor, 0);

  // Rechaza importe cero no autorizado, flotantes y descuentos mayores al subtotal
  const bad = validateAndPriceComponents([
    {
      componente_id: 'comp_bad',
      tipo_componente: 'acompanamiento',
      recurso_id: 'rec_2',
      version_id: 'ver_2',
      sku_id: 'sku_bad',
      beneficiario_subject_key: 'sub_abc',
      precio_unitario_minor: 0,
      autorizado_monto_cero: false,
    },
  ]);
  assert.equal(bad.ok, false);

  const floatBad = validateAndPriceComponents([
    {
      componente_id: 'comp_float',
      tipo_componente: 'contenido',
      recurso_id: 'rec_1',
      version_id: 'ver_1',
      sku_id: 'sku_1',
      beneficiario_subject_key: 'sub_abc',
      precio_unitario_minor: 100.5,
    },
  ]);
  assert.equal(floatBad.ok, false);
});

test('KH-11.2.03 firma y verificación de snapshot congelado rechaza manipulación y expiración', () => {
  const secret = 'secreto-bilateral-sintetico-kh11';
  const built = buildAcquisitionQuoteSnapshot({
    snapshotId: 'snp_kh11_001',
    issuedAt: '2026-12-05T10:00:00Z',
    expiresAt: '2026-12-05T10:30:00Z',
    moneda: 'COP',
    lineas: [
      {
        linea_id: 'L-1',
        oferta_codigo: 'OF-1',
        componentes: [
          {
            componente_id: 'C-1',
            tipo_componente: 'acompanamiento',
            recurso_id: 'rec_1',
            recurso_slug: 'mentoria-sintetica',
            version_id: 'ver_1',
            sku_id: 'sku_of-1',
            sku_revision: 1,
            beneficiario_subject_key: 'sub_user_1',
            cantidad_comercial: 1,
            participantes: 1,
            unidades_prestacion: 1,
            precio_unitario_minor: 15000000,
          },
        ],
      },
    ],
  });

  assert.equal(built.ok, true);
  assert.equal(built.snapshot.schema_version, KH11_QUOTE_SCHEMA_VERSION);

  const signed = signAcquisitionSnapshot(built.snapshot, secret);
  const valid = verifyAcquisitionSnapshot(signed, { secret, now: '2026-12-05T10:15:00Z' });
  assert.equal(valid.ok, true);

  // Manipulación de precio después de firmado -> signature_mismatch
  const tampered = { ...signed, total_minor: 100 };
  const tamperedRes = verifyAcquisitionSnapshot(tampered, { secret, now: '2026-12-05T10:15:00Z' });
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.code, 'signature_mismatch');

  // Expirado -> snapshot_expired
  const expiredRes = verifyAcquisitionSnapshot(signed, { secret, now: '2026-12-05T10:31:00Z' });
  assert.equal(expiredRes.ok, false);
  assert.equal(expiredRes.code, 'snapshot_expired');
});

test('KH-11.2.05 computeOriginDedupKey conserva hash legacy y separa líneas/componentes distintos', () => {
  const legacyKey = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-100',
    ofertaCodigo: 'OF-1',
    subjectKey: 'sub_1',
    recursoId: 'rec_1',
  });
  const legacyRepeat = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-100',
    ofertaCodigo: 'OF-1',
    subjectKey: 'sub_1',
    recursoId: 'rec_1',
    lineaId: '',
    componenteId: '',
  });
  assert.equal(legacyKey, legacyRepeat);

  const line1 = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-100',
    ofertaCodigo: 'OF-1',
    subjectKey: 'sub_1',
    recursoId: 'rec_1',
    lineaId: 'L-1',
    componenteId: 'C-1',
  });
  const line2 = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-100',
    ofertaCodigo: 'OF-1',
    subjectKey: 'sub_1',
    recursoId: 'rec_1',
    lineaId: 'L-2',
    componenteId: 'C-2',
  });
  assert.notEqual(line1, line2);
  assert.notEqual(line1, legacyKey);

  // Flag apagado por defecto y endpoint quote-snapshot protegido
  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', {}), false);
  const quoteEndpointSrc = readText('src/pages/api/integrations/reservas/quote-snapshot.ts');
  assert.match(quoteEndpointSrc, /kh11_checkout_disabled/);
});
