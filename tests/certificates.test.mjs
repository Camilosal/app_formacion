import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCertificatePdfBytes,
  computeIntegrityHash,
  evaluateCertificateEligibility,
  generateCertificateCode,
  toWinAnsiSafe,
} from '../src/lib/certificados-core.mjs';

test('evaluateCertificateEligibility valida progreso, asistencia y práctica', () => {
  const onlyAttendance = evaluateCertificateEligibility({
    reglas: { minProgresoPct: 0, requiereAsistencia: true, requierePracticaAprobada: false },
    progresoPct: 0,
    asistenciaConfirmada: false,
  });
  assert.equal(onlyAttendance.eligible, false);
  assert.equal(onlyAttendance.missingReasons.length, 1);

  const passedAttendance = evaluateCertificateEligibility({
    reglas: { minProgresoPct: 0, requiereAsistencia: true, requierePracticaAprobada: false },
    progresoPct: 0,
    asistenciaConfirmada: true,
  });
  assert.equal(passedAttendance.eligible, true);

  const defaultRules = evaluateCertificateEligibility({
    reglas: null,
    progresoPct: 80,
  });
  assert.equal(defaultRules.eligible, false);
});

test('genera código único, hash SHA-256 determinístico y PDF con firma %PDF-', async () => {
  const code = generateCertificateCode();
  assert.match(code, /^HUB-CERT-[A-Z0-9]{6}$/);

  const h1 = computeIntegrityHash({
    codigo: code,
    email: 'Student@Iwage.CO',
    programaTitulo: 'Meliponicultura básica',
    emitidoAt: '2026-11-25T12:00:00.000Z',
    secret: 'test-secret',
  });
  const h2 = computeIntegrityHash({
    codigo: code,
    email: 'student@iwage.co ',
    programaTitulo: 'Meliponicultura básica',
    emitidoAt: '2026-11-25T12:00:00.000Z',
    secret: 'test-secret',
  });
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);

  const pdfBytes = await buildCertificatePdfBytes({
    codigo: code,
    nombreTitular: 'Ana María Productora',
    tituloPrograma: 'Meliponicultura básica: tu primera colmena sin aguijón',
    marcaNombre: 'Iwagé Granja',
    horasCertificadas: 14,
    emitidoAt: '2026-11-25T12:00:00.000Z',
    verifyUrl: `https://formacion.iwage.co/verificar/${code}`,
  });
  assert.ok(pdfBytes.byteLength > 1000);
  const header = Buffer.from(pdfBytes.slice(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');
});

test('toWinAnsiSafe y buildCertificatePdfBytes toleran tildes, ñ, comillas tipográficas y emojis', async () => {
  assert.equal(toWinAnsiSafe('José Peña — “Taller” 🐝\nLínea 2'), 'José Peña - "Taller" Línea 2');

  const pdfBytes = await buildCertificatePdfBytes({
    codigo: 'HUB-CERT-EMOJI1',
    nombreTitular: 'José Peña 🐝',
    tituloPrograma: 'Meliponicultura — Abejas sin aguijón 🌿',
    marcaNombre: 'Iwagé Granja ✨',
    horasCertificadas: 10,
    emitidoAt: '2026-11-25T12:00:00.000Z',
    verifyUrl: 'https://formacion.iwage.co/verificar/HUB-CERT-EMOJI1',
  });
  assert.ok(pdfBytes.byteLength > 1000);
  assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString('ascii'), '%PDF-');
});
