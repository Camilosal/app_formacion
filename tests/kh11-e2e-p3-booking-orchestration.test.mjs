import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { extractEligibleSpecialistsForEntitlement } from '../src/lib/kh11-mi-acompanamiento-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('Punto 3: extractEligibleSpecialistsForEntitlement filtra solo habilitaciones activas vigentes y deduplica por prestador', () => {
  const now = new Date('2026-12-06T00:00:00.000Z');
  const habilitaciones = [
    {
      documentId: 'hab-1',
      codigo: 'HAB-1',
      estado: 'activa',
      especialista_subject_key: 'esp:camila',
      prestador_operativo_id: 'prov-camila',
      zona_horaria: 'America/Bogota',
      recurso: { documentId: 'rec-1' },
      perfil_productor: { nombre_publico: 'Camila Gómez' },
      subtipos_habilitados_json: ['mentoria'],
    },
    {
      documentId: 'hab-dup',
      codigo: 'HAB-1B',
      estado: 'activa',
      especialista_subject_key: 'esp:camila',
      prestador_operativo_id: 'prov-camila',
      recurso: { documentId: 'rec-1' },
      subtipos_habilitados_json: ['mentoria'],
    },
    {
      documentId: 'hab-susp',
      codigo: 'HAB-2',
      estado: 'suspendida',
      especialista_subject_key: 'esp:carlos',
      prestador_operativo_id: 'prov-carlos',
      recurso: { documentId: 'rec-1' },
    },
    {
      documentId: 'hab-other-rec',
      codigo: 'HAB-3',
      estado: 'activa',
      especialista_subject_key: 'esp:diana',
      prestador_operativo_id: 'prov-diana',
      recurso: { documentId: 'rec-otro' },
    },
  ];

  const eligible = extractEligibleSpecialistsForEntitlement(habilitaciones, {
    recursoId: 'rec-1',
    subtipo: 'mentoria',
    now,
  });

  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].prestadorOperativoId, 'prov-camila');
  assert.equal(eligible[0].nombre, 'Camila Gómez');
});

test('Punto 3: POST /api/mi-aprendizaje/acompanamiento cablea Saga, reconciliación, reprogramación y cancelación tras flag', () => {
  const apiSrc = read('src/pages/api/mi-aprendizaje/acompanamiento.ts');
  const reservasClientSrc = read('src/lib/kh11-reservas-client.ts');
  assert.match(apiSrc, /executePrepaidBookingSaga/);
  assert.match(apiSrc, /reconcileUncertainBooking/);
  assert.match(apiSrc, /evaluateCancellationPolicy/);
  assert.match(apiSrc, /callReservasPrepaidBooking/);
  assert.match(reservasClientSrc, /signCanonicalRequest/);
  assert.match(reservasClientSrc, /\/api\/integrations\/formacion\/reservas-prepagadas/);
  assert.match(apiSrc, /derechos-acompanamiento\/operar/);
  assert.match(apiSrc, /kh11_booking_disabled/);
  assert.match(apiSrc, /pending_reconciliation/);
  assert.match(apiSrc, /especialistasPorRecurso/);
});

test('Punto 3: acompanamiento.astro expone controles accesibles de agenda, reprogramación, cancelación y reconciliación', () => {
  const pageSrc = read('src/pages/mi-aprendizaje/acompanamiento.astro');
  assert.match(pageSrc, /extractEligibleSpecialistsForEntitlement/);
  assert.match(pageSrc, /class="acomp-book-form/);
  assert.match(pageSrc, /class="acomp-reschedule-form/);
  assert.match(pageSrc, /acomp-cancel-btn/);
  assert.match(pageSrc, /acomp-reconcile-btn/);
  assert.match(pageSrc, /id="booking-feedback"[^>]*role="status"[^>]*aria-live="polite"/);
});
