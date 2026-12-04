import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyCanonicalRequest } from '../src/lib/hmac.mjs';
import {
  buildContextualGuidesResponse,
  evaluateStationQrAccess,
  normalizeExternalPracticeEvent,
  resolveExternalPracticeAppUrl,
} from '../src/lib/kh-ecosistema-core.mjs';
import {
  isEntregaFilePubliclyAuthorized,
  isEntregaPublicPortfolioEligible,
  projectPublicPortfolioCard,
  validatePeerReviewSubmission,
  validatePortfolioConsentUpdate,
} from '../src/lib/kh-portfolio-core.mjs';
import {
  buildLtemDashboardSummary,
  buildNextStepRecommendations,
  evaluateFollowupWindows,
  normalizeFollowupSchedule,
  validateFollowupCheckInput,
  validateMilestoneInput,
  validateProjectInput,
  validateProjectOwnership,
} from '../src/lib/kh-projects-core.mjs';
import { buildLearningEventRecord, toXapiStatementPreview } from '../src/lib/kh-xapi-core.mjs';

test('KH-08.1 proyectos personales, ventanas 30/60/90d, LTEM anti-vanidad y recomendador École 42 (máx 3)', () => {
  const schedule = normalizeFollowupSchedule('ciclo_biologico_15_45_90');
  assert.deepEqual(schedule, [15, 45, 90]);

  const invalidPrj = validateProjectInput({ titulo: 'ab' });
  assert.equal(invalidPrj.ok, false);

  const validPrj = validateProjectInput({
    titulo: 'Manejo bioseguro en meliponario piloto',
    dominio: 'meliponas',
    seguimientoPreset: 'estandar_30_60_90',
    fechaInicio: '2026-10-01T10:00:00Z',
    impacto: { categoria: 'colonias', unidad: 'colmenas', valorReportado: 4, nota: 'Estabilidad sin enjambrazón.' },
  });
  assert.equal(validPrj.ok, true);
  assert.deepEqual(validPrj.value.seguimiento_dias_json, [30, 60, 90]);

  assert.equal(validateProjectOwnership({ subject_key: 'subj_a' }, 'subj_a'), true);
  assert.equal(validateProjectOwnership({ subject_key: 'subj_a' }, 'subj_b'), false);

  const milestone = validateMilestoneInput({
    titulo: 'Instalar placa QR en colmena 1',
    estado: 'completado',
    appOrigen: 'iwagranja_app',
    externalRef: 'apiario:01',
  });
  assert.equal(milestone.ok, true);
  assert.ok(milestone.value.completado_at);

  const badCheck = validateFollowupCheckInput({ dia: 45, clasificacionTransferencia: 'autonoma', evidenciaTexto: 'Ajusté todo en campo.' }, [30, 60, 90]);
  assert.equal(badCheck.ok, false);

  const goodCheck = validateFollowupCheckInput(
    {
      dia: 30,
      clasificacionTransferencia: 'autonoma',
      evidenciaTexto: 'Apliqué protocolo completo de revisión y sellado en 4 colmenas.',
      usoAyudasQr: true,
    },
    [30, 60, 90],
  );
  assert.equal(goodCheck.ok, true);

  const windows = evaluateFollowupWindows({
    fechaInicio: '2026-10-01T10:00:00Z',
    seguimientoDias: [30, 60, 90],
    checks: [goodCheck.value],
    now: new Date('2026-12-01T10:00:00Z'),
  });
  assert.equal(windows[0].status, 'completado');
  assert.equal(windows[1].status, 'pendiente_vencido');
  assert.equal(windows[2].status, 'futuro');

  const ltem = buildLtemDashboardSummary({
    matriculas: [{ estado: 'activa', asistencia_confirmada_at: '2026-11-01T10:00:00Z' }],
    progresos: [{ puntaje_quiz: 80 }, { puntaje_quiz: 90 }],
    entregas: [{ estado_revision: 'aprobada', rubrica_evaluacion_json: { scores: { B_ejecucion: 4 } } }],
    proyectos: [{ estado: 'activo', seguimiento_checks_json: [goodCheck.value], impacto_json: { nota: 'ok' }, hitos: [{ estado: 'completado' }] }],
    xapiEvents: [{ verb: 'accessed' }, { verb: 'diagnosed' }],
  });
  assert.equal(ltem.participacion.noValidaCompetencia, true);
  assert.equal(ltem.comprension.promedioQuizPct, 85);
  assert.equal(ltem.desempenoObservable.mejorNivelEjecucion, 4);
  assert.equal(ltem.transferencia306090.clasificacion.autonoma, 1);
  assert.equal(ltem.impacto.proyectosConImpactoDocumentado, 1);

  const recs = buildNextStepRecommendations({
    resources: [
      { slug: 'rec-base', titulo: 'Base', estado_editorial: 'publicado' },
      { slug: 'rec-req', titulo: 'Prerequisito', estado_editorial: 'publicado' },
      { slug: 'rec-comp1', titulo: 'Comp 1', estado_editorial: 'publicado' },
      { slug: 'rec-comp2', titulo: 'Comp 2', estado_editorial: 'publicado' },
      { slug: 'rec-comp3', titulo: 'Comp 3', estado_editorial: 'publicado' },
      { slug: 'rec-draft', titulo: 'Draft oculto', estado_editorial: 'borrador' },
    ],
    relations: [
      { origen: { slug: 'rec-base' }, destino: { slug: 'rec-req' }, tipo_relacion: 'requires' },
      { origen: { slug: 'rec-base' }, destino: { slug: 'rec-comp1' }, tipo_relacion: 'implements' },
      { origen: { slug: 'rec-base' }, destino: { slug: 'rec-comp2' }, tipo_relacion: 'complements' },
      { origen: { slug: 'rec-base' }, destino: { slug: 'rec-comp3' }, tipo_relacion: 'related_to' },
      { origen: { slug: 'rec-base' }, destino: { slug: 'rec-draft' }, tipo_relacion: 'complements' },
    ],
    ownedResourceSlugs: ['rec-base'],
    maxItems: 5, // debe forzar máximo 3 (regla École 42)
  });
  assert.equal(recs.length, 3);
  assert.equal(recs[0].slug, 'rec-req');
  assert.ok(!recs.some((r) => r.slug === 'rec-draft'));
});

test('KH-08.2 portafolio revocable por consentimiento, peer review 4N y eventos xAPI sin PII', () => {
  const entregaBase = {
    documentId: 'ent_1',
    estado_revision: 'aprobada',
    privacidad: 'privada_titular',
    evidencia_texto: 'Armario armado según tolerancias.',
    error_observado_emt: 'Holgura en bisagra corregida con galga.',
    reflexion_metacognitiva: 'Verificar escuadra antes de prensar.',
    rubrica_evaluacion_json: { promedio: 3.5, scores: { B_ejecucion: 4 } },
    archivo_privado_ruta: 'evidencias/subj_owner/ent_1/foto.webp',
    matricula: {
      estudiante: { subject_key: 'subj_owner', nombre: 'María López', email: 'maria@ejemplo.com' },
      programa: { documentId: 'prog_1', slug: 'carpinteria-basica', titulo: 'Carpintería', marca: { nombre: 'Espacios Plus' } },
    },
  };

  // Privada por defecto -> NO aparece en portafolio público
  assert.equal(isEntregaPublicPortfolioEligible(entregaBase), false);
  assert.equal(isEntregaFilePubliclyAuthorized(entregaBase), false);

  // Otro usuario no puede cambiar privacidad
  const wrongUser = validatePortfolioConsentUpdate({
    entrega: entregaBase,
    subjectKey: 'subj_intruder',
    privacidad: 'publicable_autorizada',
  });
  assert.equal(wrongUser.ok, false);
  assert.equal(wrongUser.status, 403);

  // Titular autoriza anónimo
  const anonGrant = validatePortfolioConsentUpdate({
    entrega: entregaBase,
    subjectKey: 'subj_owner',
    privacidad: 'compartible_anonimizada',
    autorAliasPublico: 'No Debe Verse',
  });
  assert.equal(anonGrant.ok, true);
  const entAnon = { ...entregaBase, ...anonGrant.patch };
  assert.equal(isEntregaPublicPortfolioEligible(entAnon), true);
  assert.equal(isEntregaFilePubliclyAuthorized(entAnon), false);
  const cardAnon = projectPublicPortfolioCard(entAnon);
  assert.equal(cardAnon.autorVisible, 'Aprendiz del Hub (anónimo)');
  assert.equal(cardAnon.archivoPublicoUrl, null);
  assert.equal(JSON.stringify(cardAnon).includes('maria@ejemplo.com'), false);

  // Titular autoriza atribuido + archivo
  const pubGrant = validatePortfolioConsentUpdate({
    entrega: entAnon,
    subjectKey: 'subj_owner',
    privacidad: 'publicable_autorizada',
    autorAliasPublico: 'María L. (Ibagué)',
  });
  const entPub = { ...entAnon, ...pubGrant.patch };
  assert.equal(isEntregaFilePubliclyAuthorized(entPub), true);
  const cardPub = projectPublicPortfolioCard(entPub);
  assert.equal(cardPub.autorVisible, 'María L. (Ibagué)');
  assert.equal(cardPub.archivoPublicoUrl, '/api/portafolio/evidencias/ent_1/archivo');

  // Revocación inmediata
  const revoked = validatePortfolioConsentUpdate({
    entrega: entPub,
    subjectKey: 'subj_owner',
    privacidad: 'privada_titular',
  });
  const entRevoked = { ...entPub, ...revoked.patch };
  assert.equal(isEntregaPublicPortfolioEligible(entRevoked), false);
  assert.equal(isEntregaFilePubliclyAuthorized(entRevoked), false);

  // Peer review: prohíbe auto-evaluación y exige matrícula del programa
  const selfReview = validatePeerReviewSubmission({
    entrega: entregaBase,
    reviewerSubjectKey: 'subj_owner',
    reviewerMatriculas: [{ estado: 'activa', programa: { documentId: 'prog_1' } }],
    rubricScores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 3 },
    comentario: 'Excelente ejecución propia.',
  });
  assert.equal(selfReview.ok, false);
  assert.equal(selfReview.code, 'self_review_forbidden');

  const outsiderReview = validatePeerReviewSubmission({
    entrega: entregaBase,
    reviewerSubjectKey: 'subj_other',
    reviewerMatriculas: [{ estado: 'activa', programa: { documentId: 'prog_distinto' } }],
    rubricScores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 3 },
    comentario: 'Muy bien documentado el ajuste EMT.',
  });
  assert.equal(outsiderReview.ok, false);
  assert.equal(outsiderReview.code, 'peer_not_enrolled');

  const validPeer = validatePeerReviewSubmission({
    entrega: entregaBase,
    reviewerSubjectKey: 'subj_peer',
    reviewerNombre: 'Jorge Pardo',
    reviewerMatriculas: [{ estado: 'activa', programa: { documentId: 'prog_1' } }],
    rubricScores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 4, D_documentacion: 3 },
    comentario: 'Buen diagnóstico de holgura; recomendaría medir humedad de madera.',
  });
  assert.equal(validPeer.ok, true);
  assert.equal(validPeer.totalPeerReviews ?? validPeer.revisionesPares.length, 1);

  // Evento xAPI-ready limpia llaves PII antes de persistir
  const xapi = buildLearningEventRecord({
    actorSubjectKey: 'subj_owner',
    verb: 'logged_error',
    objectType: 'entrega-practica',
    objectId: 'ent_1',
    objectSlug: 'carpinteria-basica',
    channel: 'aula_web',
    result: { hasEmt: true, email: 'secreto@correo.com', password: '123' },
    context: { telefono: '3001112233', estacion: 'banco-2' },
  });
  assert.equal(xapi.ok, true);
  assert.equal(xapi.value.result_json.email, undefined);
  assert.equal(xapi.value.context_json.telefono, undefined);
  assert.equal(xapi.value.context_json.estacion, 'banco-2');
  const stmt = toXapiStatementPreview(xapi.value);
  assert.equal(stmt.actor.account.name, 'subj_owner');
  assert.match(stmt.verb.id, /\/xapi\/verbs\/logged_error$/);
});

test('KH-08.3 campo-10-pasos multi-marca, QR estación física ACL y normalización webhooks ecosistema', () => {
  assert.equal(
    resolveExternalPracticeAppUrl({ href: '/registros', marcaContexto: 'iwagranja' }),
    'https://biocorral.iwage.co/registros',
  );
  assert.equal(
    resolveExternalPracticeAppUrl({ href: '/mobiliario/catalogo/cama-abatible', marcaContexto: 'espacios_plus' }),
    'https://espaciosplus.com/mobiliario/catalogo/cama-abatible',
  );
  assert.equal(
    resolveExternalPracticeAppUrl({ href: 'javascript:alert(1)' }),
    '#',
  );

  const normalized = normalizeExternalPracticeEvent({
    eventId: 'evt_ep_001',
    origen: 'espacios_plus',
    externalPracticeRef: 'visita:VIS-99',
    proyectoCodigo: 'PRY-2026-1234',
    evidenciaTexto: 'Acabado barniz mate comprobado en sitio.',
    cliente: { email: 'ana@ejemplo.com', nombre: 'Ana' },
  });
  assert.equal(normalized.ok, true);
  assert.equal(normalized.value.origen, 'espacios_plus');

  const practice = {
    eventId: 'evt_biocorral_001',
    occurredAt: '2026-12-04T12:00:00.000Z',
    externalPracticeRef: 'practica:1',
    proyectoCodigo: 'PRY-2026-1234',
    evidenciaTexto: 'Práctica revisada en campo.',
  };
  const bioCorral = normalizeExternalPracticeEvent({
    ...practice, origen: 'biocorral', cliente: { biocorralUserId: 'field-user' },
  });
  const legacy = normalizeExternalPracticeEvent({
    ...practice, origen: 'iwagranja_app', cliente: { iwagranjaUserId: 'field-user' },
  });
  assert.equal(bioCorral.ok, true);
  assert.deepEqual(bioCorral, legacy);

  const qrPublic = evaluateStationQrAccess({
    recurso: { estado_editorial: 'publicado', objetivos_aplicacion_json: ['Paso 1', 'Paso 2'] },
    estacion: 'est-1',
    activos: [{ asset_key: 'k_pub', titulo: 'Hoja rápida', formato: 'pdf', visibilidad: 'publico', activo: true, storage_driver: 'private_fs' }],
  });
  assert.equal(qrPublic.authorized, true);
  assert.equal(qrPublic.assets.length, 1);

  const qrStrapiObjects = evaluateStationQrAccess({
    recurso: {
      estado_editorial: 'publicado',
      objetivos_aplicacion_json: [
        { accionObservable: 'Estandarizar rutinas diarias de campo' },
        { objetivo: 'Aplicar checklists operativos' },
      ],
    },
    estacion: 'est-strapi',
    activos: [],
  });
  assert.deepEqual(qrStrapiObjects.quickSteps, [
    'Estandarizar rutinas diarias de campo',
    'Aplicar checklists operativos',
  ]);

  const qrProtectedAnon = evaluateStationQrAccess({
    recurso: { estado_editorial: 'publicado' },
    estacion: 'est-2',
    activos: [{ asset_key: 'k_priv', titulo: 'Plano pago', formato: 'pdf', visibilidad: 'solo_grant', activo: true, storage_driver: 'private_fs' }],
  });
  assert.equal(qrProtectedAnon.authorized, false);
  assert.equal(qrProtectedAnon.requiresAuthForProtected, true);
  assert.equal(qrProtectedAnon.assets.length, 0);

  const guides = buildContextualGuidesResponse(
    [
      {
        slug: 'ep-barniz',
        titulo: 'Acabados',
        estado_editorial: 'publicado',
        marca: { slug: 'espacios_plus', nombre: 'Espacios Plus' },
        tipo_recurso: 'guia',
        modalidad_entrega: 'descargable',
        objetivos_aplicacion_json: [{ accionObservable: 'Verificar curado del barniz' }],
      },
      { slug: 'ep-borrador', titulo: 'Privado', estado_editorial: 'borrador', marca: { slug: 'espacios_plus' }, tipo_recurso: 'guia', modalidad_entrega: 'descargable' },
    ],
    { marca: 'espacios_plus' },
  );
  assert.equal(guides.length, 1);
  assert.equal(guides[0].urlEstacionQr, 'https://formacion.iwage.co/r/ep-barniz?ctx=qr');
  assert.deepEqual(guides[0].objetivosAplicacion, ['Verificar curado del barniz']);

  assert.equal(typeof verifyCanonicalRequest, 'function');
});
