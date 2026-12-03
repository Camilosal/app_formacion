import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isPartnerBrandPublic,
  normalizePartnerBrand,
  resolveAllyGovernanceAccess,
  validatePartnerBrandInput,
  validateProducerProfileInput,
} from '../src/lib/kh-aliados-core.mjs';
import {
  applyWhiteHatAppreciation,
  isContributionPublic,
  projectPublicContribution,
  summarizeParticipationLadder,
  validateContributionInput,
} from '../src/lib/kh-comunidad-core.mjs';
import {
  evaluateEditorialTransition,
  PEDAGOGICAL_GATE_CRITERIA,
} from '../src/lib/kh-governance-core.mjs';
import { signSsoPayload, verifySsoPayload } from '../src/lib/hmac.mjs';
import {
  buildInstitutionalGrantPayload,
  evaluateInstitutionalSeatAvailability,
  generateInstitutionalRedemptionCode,
  hashRedemptionCode,
  isInstitutionalCoordinator,
  summarizeInstitutionalProgress,
} from '../src/lib/kh-licencias-core.mjs';

const ALL_GATE_CRITERIA = Object.fromEntries(
  PEDAGOGICAL_GATE_CRITERIA.map((c) => [c.key, true]),
);

test('KH-09.1: marca de aliado requiere curaduría activa para visibilidad pública y valida productores', () => {
  const brandRes = validatePartnerBrandInput({
    nombre: 'Red Semillas del Norte',
    tipo_marca: 'aliado',
    reservas_aliado_id: 'al-norte-01',
    estado_curaduria: 'pendiente',
    nivel_confianza: 'curado',
  });
  assert.equal(brandRes.ok, true);
  assert.equal(isPartnerBrandPublic(brandRes.data), false);

  const activeBrand = normalizePartnerBrand({ ...brandRes.data, estado_curaduria: 'activo', activa: true });
  assert.equal(isPartnerBrandPublic(activeBrand), true);

  const suspendedBrand = normalizePartnerBrand({ ...activeBrand, estado_curaduria: 'suspendido' });
  assert.equal(isPartnerBrandPublic(suspendedBrand), false);

  const prodRes = validateProducerProfileInput({
    nombre_publico: 'Colectivo Semillas Vivas',
    tipo_productor: 'colectivo',
    territorio: 'Boyacá',
    sitio_url: 'https://semillas.example.org',
  });
  assert.equal(prodRes.ok, true);
  assert.equal(prodRes.data.slug, 'colectivo-semillas-vivas');
});

test('KH-09.1: confianza progresiva de aliado (curado vs verificado_autonomo) y SSO HMAC', () => {
  const secret = 'test-sso-secret-kh09-32bytes-minimum';
  const curadoBrand = {
    documentId: 'm1',
    slug: 'aliado-curado',
    nombre: 'Aliado Curado',
    tipo_marca: 'aliado',
    reservas_aliado_id: 'al-01',
    estado_curaduria: 'activo',
    nivel_confianza: 'curado',
    activa: true,
  };
  const accessCurado = resolveAllyGovernanceAccess({ marcas: [curadoBrand], aliadoId: 'al-01' });
  assert.equal(accessCurado.allowed, true);
  assert.equal(accessCurado.role, 'operador');
  assert.deepEqual(accessCurado.editorialRoles, ['autor_productor']);
  assert.equal(accessCurado.trustLevel, 'curado');

  // Curado NO puede publicar directo de borrador -> publicado
  const directPubBlocked = evaluateEditorialTransition({
    recurso: { estado_editorial: 'borrador', marca: curadoBrand, titulo: 'Taller Suelo Vivo' },
    toState: 'publicado',
    operatorSession: accessCurado,
    criteriosPedagogicos: ALL_GATE_CRITERIA,
  });
  assert.equal(directPubBlocked.ok, false);

  // Verificado autónomo SÍ recibe director_marca y puede publicar directo pasando Compuerta 8/8 y anti-VAK
  const autoBrand = { ...curadoBrand, slug: 'aliado-auto', nivel_confianza: 'verificado_autonomo' };
  const accessAuto = resolveAllyGovernanceAccess({ marcas: [autoBrand], aliadoId: 'al-01' });
  assert.equal(accessAuto.allowed, true);
  assert.equal(accessAuto.role, 'revisor');
  assert.deepEqual(accessAuto.editorialRoles, ['director_marca']);

  const directPubOk = evaluateEditorialTransition({
    recurso: {
      documentId: 'rec-1',
      slug: 'taller-suelo',
      estado_editorial: 'borrador',
      marca: autoBrand,
      titulo: 'Taller Suelo Vivo',
      resumen: 'Práctica de campo en agroecología',
      procedencia_json: { autor: 'Colectivo', proposito: 'Suelo', publico_objetivo: 'Productores', fuente_original: 'Bitácora' },
    },
    bundle: { versionVigente: { semver: '1.0.0' }, ofertas: [{ codigo: 'OF-1', version_scope: 'all_versions' }], activos: [{ checksum_sha256: 'abc' }] },
    toState: 'publicado',
    operatorSession: accessAuto,
    criteriosPedagogicos: ALL_GATE_CRITERIA,
    observaciones: 'Cumple los 8 criterios verificados.',
  });
  assert.equal(directPubOk.ok, true);

  // Aliado suspendido queda bloqueado al intentar SSO
  const suspendedAccess = resolveAllyGovernanceAccess({
    marcas: [{ ...autoBrand, estado_curaduria: 'suspendido' }],
    aliadoId: 'al-01',
  });
  assert.equal(suspendedAccess.allowed, false);
  assert.equal(suspendedAccess.code, 'ally_brand_suspended');

  // Roundtrip SSO payload con aliadoId y rol
  const signed = signSsoPayload({
    secret,
    payload: {
      email: 'aliado@example.org',
      nombre: 'Aliado Prueba',
      nonce: 'nonce-kh09-12345',
      source: 'reservas',
      rol: 'aliado',
      aliadoId: 'al-01',
      redirectTo: '/operacion/recursos',
      exp: Math.floor(Date.now() / 1000) + 60,
    },
  });
  const verified = verifySsoPayload({ secret, encodedPayload: signed.payload, signature: signed.sig });
  assert.equal(verified.ok, true);
  assert.equal(verified.claims?.aliadoId, 'al-01');
  assert.equal(verified.claims?.rol, 'aliado');
  assert.equal(verified.claims?.redirectTo, '/operacion/recursos');
});

test('KH-09.1: licencias institucionales híbridas (código + cupo N compartido + coordinador sin PII privada)', () => {
  const code = generateInstitutionalRedemptionCode('SENA');
  assert.match(code, /^SENA-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const hash1 = hashRedemptionCode(code.toLowerCase());
  const hash2 = hashRedemptionCode(` ${code} `);
  assert.equal(hash1, hash2);

  const lic = {
    codigo: 'INST-UNAL-01',
    organizacion_nombre: 'Grupo Investigación Agro',
    estado: 'activa',
    cupo_maximo: 2,
    coordinadores_subject_keys_json: ['sub_coord_1', 'coord@unal.edu.co'],
    asientos_json: [
      { email: 'a@x.com', subjectKey: 'sub_a', estado: 'activo', via: 'directo', grantCodigo: 'G-1' },
      { email: 'b@x.com', subjectKey: 'sub_b', estado: 'activo', via: 'codigo', grantCodigo: 'G-2' },
    ],
  };

  // Idempotente para usuario que ya tiene silla
  const existingEval = evaluateInstitutionalSeatAvailability({
    licencia: lic,
    targetEmail: 'b@x.com',
    targetSubjectKey: 'sub_b',
  });
  assert.equal(existingEval.ok, true);
  assert.equal(existingEval.idempotent, true);

  // Tercer usuario excede cupo_maximo=2 -> 409
  const overflowEval = evaluateInstitutionalSeatAvailability({
    licencia: lic,
    targetEmail: 'c@x.com',
    targetSubjectKey: 'sub_c',
  });
  assert.equal(overflowEval.ok, false);
  assert.equal(overflowEval.status, 409);
  assert.equal(overflowEval.code, 'institutional_quota_exceeded');

  // Coordinador sin acceso a evidencia privada
  assert.equal(isInstitutionalCoordinator({ licencia: lic, subjectKey: 'sub_coord_1' }), true);
  assert.equal(isInstitutionalCoordinator({ licencia: lic, subjectKey: 'sub_other', email: 'nobody@x.com' }), false);

  const summary = summarizeInstitutionalProgress({
    licencia: lic,
    matriculas: [
      { documentId: 'mat-a', estudiante: { subject_key: 'sub_a' }, progreso_pct: 80, estado: 'activa' },
      { documentId: 'mat-b', estudiante: { subject_key: 'sub_b' }, progreso_pct: 100, estado: 'completada' },
    ],
    certificados: [{ matricula: { documentId: 'mat-b', estudiante: { subject_key: 'sub_b' } } }],
  });
  assert.equal(summary.cuposUsados, 2);
  assert.equal(summary.cupoMaximo, 2);
  assert.equal(summary.progresoPromedioPct, 90);
  assert.equal(summary.certificadosEmitidos, 1);

  const grantPayload = buildInstitutionalGrantPayload({
    licencia: lic,
    recurso: { documentId: 'rec-doc', slug: 'meliponicultura-base' },
    beneficiary: { email: 'nuevo@gmail.com', nombre: 'Nuevo Aprendiz', subjectKey: 'sub_nuevo' },
    via: 'codigo',
  });
  assert.equal(grantPayload.licenciaSnapshot, 'institucional');
  assert.equal(grantPayload.metadata.via_asignacion, 'codigo');
});

test('KH-09.2: comunidad curada (consentimiento revocable, White Hat anti-autovoto y resumen 90-9-1 sin PII)', () => {
  const missingConsent = validateContributionInput({
    recursoSlug: 'compostaje-vivo',
    tipo: 'aporte',
    contenido_md: 'Medimos pH inicial en 5.2 y tras 14 días subió a 6.4 en sustrato de prueba.',
    consentimiento_publico: false,
  });
  assert.equal(missingConsent.ok, false);
  assert.equal(missingConsent.code, 'consent_required');

  const validInput = validateContributionInput({
    recursoSlug: 'compostaje-vivo',
    tipo: 'pregunta',
    contenido_md: '¿Conviene ventilación superior pasiva en temporadas de alta humedad nocturna?',
    consentimiento_publico: true,
    autor_alias_publico: 'Elena R.',
  });
  assert.equal(validInput.ok, true);

  const rawPub = {
    documentId: 'cont-1',
    codigo: 'COP-1',
    tipo: 'respuesta',
    contenido_md: 'Usamos malla acero inoxidable arriba.',
    actor_subject_key: 'sub_elena',
    autor_email_privado: 'elena@privado.com',
    autor_alias_publico: 'Elena R.',
    rol_participante: 'peer_mentor',
    estado_moderacion: 'publicada',
    consentimiento_publicacion_at: '2026-12-01T10:00:00Z',
    consentimiento_revocado_at: null,
    reconocimientos_white_hat: 0,
    reconocedores_subject_keys_json: [],
  };

  assert.equal(isContributionPublic(rawPub), true);
  const projected = projectPublicContribution(rawPub);
  assert.equal('actor_subject_key' in projected, false);
  assert.equal('autor_email_privado' in projected, false);
  assert.equal(projected.autor_alias_publico, 'Elena R.');

  // Revocación la oculta inmediatamente
  assert.equal(isContributionPublic({ ...rawPub, consentimiento_revocado_at: '2026-12-02T01:00:00Z' }), false);

  // Auto-voto White Hat bloqueado (409 self_recognition_forbidden)
  const selfVote = applyWhiteHatAppreciation({ contribucion: rawPub, actorSubjectKey: 'sub_elena' });
  assert.equal(selfVote.ok, false);
  assert.equal(selfVote.status, 409);

  // Voto de otro par válido e idempotente
  const firstVote = applyWhiteHatAppreciation({ contribucion: rawPub, actorSubjectKey: 'sub_carlos' });
  assert.equal(firstVote.ok, true);
  assert.equal(firstVote.reconocimientos_white_hat, 1);
  assert.equal(firstVote.idempotent, false);

  const dupVote = applyWhiteHatAppreciation({
    contribucion: { ...rawPub, ...firstVote },
    actorSubjectKey: 'sub_carlos',
  });
  assert.equal(dupVote.ok, true);
  assert.equal(dupVote.idempotent, true);
  assert.equal(dupVote.reconocimientos_white_hat, 1);

  const ladder = summarizeParticipationLadder([
    rawPub,
    { ...rawPub, documentId: 'c2', actor_subject_key: 'sub_2', rol_participante: 'aprendiz', estado_moderacion: 'resuelta' },
  ]);
  assert.equal(ladder.totalPublicadas, 2);
  assert.equal(ladder.mentoresOMediadores, 1);
});
