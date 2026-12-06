import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  ACOMPANAMIENTO_BOOKING_MOMENTS,
  ACOMPANAMIENTO_COMMERCIAL_MODES,
  ACOMPANAMIENTO_DELIVERY_PATTERNS,
  ACOMPANAMIENTO_PARTICIPATION_FORMATS,
  ACOMPANAMIENTO_SCHEDULING_MODES,
  ACOMPANAMIENTO_SUBTYPES,
  RESOURCE_TYPES,
  evaluateAcompanamientoGovernance,
  evaluateReleaseReadiness,
  isKh11FlagEnabled,
  validateAcompanamientoDefinition,
  validateRelationGraph,
} from '../src/lib/kh-domain-core.mjs';
import {
  buildReservasAvailabilityConfigFromEdition,
  classifyEventBookingMode,
} from '../src/lib/kh-events-core.mjs';
import {
  PEDAGOGICAL_GATE_CRITERIA,
  evaluateEditorialTransition,
} from '../src/lib/kh-governance-core.mjs';
import {
  ACOMPANAMIENTO_SUBTYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  buildCatalogFacets,
  classifyResourcePresentation,
  filterPublicResources,
  projectPublicResource,
} from '../src/lib/kh-catalog-core.mjs';
import { derivarFicha } from '../src/lib/ficha-derivaciones.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const readText = (rel) => readFileSync(join(appRoot, rel), 'utf8');

function allPedCriteria() {
  const out = {};
  for (const c of PEDAGOGICAL_GATE_CRITERIA) out[c.key] = true;
  return out;
}

function makeCompleteAcompanamientoJson(overrides = {}) {
  return {
    subtipo: 'asesoria_tecnica',
    objetivos: ['Diagnosticar cuello de botella operativo', 'Definir plan de acción en 30 días'],
    alcance: 'Revisión técnica aplicada de 1 sesión sin entrega de diseño constructivo.',
    metodologia: 'Diagnóstico previo con lista de chequeo y sesión estructurada de decisiones.',
    limites: ['No reemplaza licencia de obra ni firma estructural', 'No incluye ejecución en campo'],
    duracion_minutos: 60,
    formato_participacion: 'individual',
    modo_agendamiento: 'disponibilidad',
    momento_reserva: 'despues_compra',
    patron_prestacion: 'encuentro_unico',
    modo_comercial: 'autonomo',
    capacidad_simultanea: 1,
    responsable_curaduria: 'curador-sintetico',
    politica_servicio: 'Reprogramación hasta 24h antes; sin devolución tras prestación realizada.',
    especialista_habilitado: {
      habilitado: true,
      especialista_id: 'esp_sintetico_01',
      prestador_id: 'prest_sintetico_01',
      nombre: 'Especialista Sintético',
      vigencia_hasta: '2030-12-31T23:59:59Z',
    },
    capacidad_operativa: {
      verificada: true,
      zona_horaria: 'America/Bogota',
      prestador_id: 'prest_sintetico_01',
      mecanismo_coordinacion: 'Agenda en Reservas',
    },
    ...overrides,
  };
}

function makeCompleteAcompanamientoResource(overrides = {}, jsonOverrides = {}) {
  return {
    documentId: 'rec_acomp_sint_01',
    slug: 'acompanamiento-sintetico-diagnostico',
    titulo: 'Asesoría técnica sintética de diagnóstico',
    resumen: 'Sesión sintética para validar taxonomía y gobernanza KH-11.1.',
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'sincronico',
    estado_editorial: 'publicado',
    estado_produccion: 'publicado',
    licencia_tipo: 'institucional',
    marca: { slug: 'iwage_granja', nombre: 'Granja Iwagé', tipo_marca: 'hub' },
    procedencia_json: {
      autor: 'Equipo Técnico Sintético',
      propuesta_valor: 'Decisión técnica guiada',
      publico_objetivo: 'Productores y responsables técnicos',
    },
    acompanamiento_json: makeCompleteAcompanamientoJson(jsonOverrides),
    ...overrides,
  };
}

test('KH-11.1 esquema Strapi y núcleo de dominio incorporan acompanamiento de forma aditiva y sin VAK', () => {
  const schema = JSON.parse(
    readText('strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json'),
  );
  const enumList = schema.attributes.tipo_recurso.enum;
  assert.ok(enumList.includes('acompanamiento'));
  for (const legacy of ['curso', 'programa_ruta', 'microleccion', 'guia', 'protocolo', 'formato', 'plano', 'kit_tecnico', 'taller', 'evento', 'actividad']) {
    assert.ok(enumList.includes(legacy), `Falta tipo legacy en schema: ${legacy}`);
    assert.ok(RESOURCE_TYPES.includes(legacy), `Falta tipo legacy en RESOURCE_TYPES: ${legacy}`);
  }
  assert.equal(schema.attributes.acompanamiento_json?.type, 'json');
  assert.equal(schema.attributes.estilo_vak, undefined);
  assert.ok(RESOURCE_TYPES.includes('acompanamiento'));

  assert.equal(ACOMPANAMIENTO_SUBTYPES.length, 8);
  assert.equal(ACOMPANAMIENTO_PARTICIPATION_FORMATS.length, 6);
  assert.deepEqual(ACOMPANAMIENTO_SCHEDULING_MODES, ['no_requerido', 'fecha_fija', 'disponibilidad', 'coordinacion_previa']);
  assert.deepEqual(ACOMPANAMIENTO_BOOKING_MOMENTS, ['antes_compra', 'despues_compra']);
  assert.deepEqual(ACOMPANAMIENTO_DELIVERY_PATTERNS, ['encuentro_unico', 'paquete', 'periodico', 'condicionado_hitos']);
  assert.deepEqual(ACOMPANAMIENTO_COMMERCIAL_MODES, ['autonomo', 'incluido', 'adicional']);

  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', {}), false);
  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', { KH11_CHECKOUT_ENABLED: 'false' }), false);
  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', { KH11_CHECKOUT_ENABLED: 'true' }), true);
});

test('KH-11.1 validateAcompanamientoDefinition valida subtipos y rechaza valores inválidos', () => {
  for (const subtipo of ACOMPANAMIENTO_SUBTYPES) {
    const ok = validateAcompanamientoDefinition(makeCompleteAcompanamientoJson({ subtipo }));
    assert.equal(ok.ok, true, `Subtipo válido rechazado: ${subtipo}`);
    assert.equal(ok.normalized.subtipo, subtipo);
  }

  const invalid = validateAcompanamientoDefinition({
    subtipo: 'subtipo_inexistente',
    modo_agendamiento: 'magico',
    duracion_minutos: -10,
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.length >= 3);

  const nonObject = validateAcompanamientoDefinition('texto');
  assert.equal(nonObject.ok, false);
});

test('KH-11.1 desacopla modalidad de agenda sin alterar los 11 tipos legacy', () => {
  const virtualConAgenda = classifyEventBookingMode({
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'sincronico',
    acompanamiento_json: { modo_agendamiento: 'disponibilidad' },
  });
  assert.deepEqual(virtualConAgenda, { isEvent: false, isVirtualOnly: true, requiresReservasSlot: true });

  const prepagoPostCompra = classifyEventBookingMode({
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'sincronico',
    acompanamiento_json: { modo_agendamiento: 'disponibilidad', momento_reserva: 'despues_compra' },
  });
  assert.deepEqual(prepagoPostCompra, { isEvent: false, isVirtualOnly: true, requiresReservasSlot: false });
  assert.deepEqual(
    buildReservasAvailabilityConfigFromEdition({
      tipo_recurso: 'acompanamiento',
      modalidad_entrega: 'sincronico',
      acompanamiento_json: { modo_agendamiento: 'disponibilidad', momento_reserva: 'despues_compra' },
    }),
    { tipo_disponibilidad: 'inmediato', config_disponibilidad: null },
  );

  const prepagoAntesCompra = classifyEventBookingMode({
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'sincronico',
    acompanamiento_json: { modo_agendamiento: 'disponibilidad', momento_reserva: 'antes_compra' },
  });
  assert.deepEqual(prepagoAntesCompra, { isEvent: false, isVirtualOnly: true, requiresReservasSlot: true });

  const revisionAsincrona = classifyEventBookingMode({
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'asincrono',
    acompanamiento_json: { modo_agendamiento: 'no_requerido' },
  });
  assert.deepEqual(revisionAsincrona, { isEvent: false, isVirtualOnly: true, requiresReservasSlot: false });

  const presencialCoordinado = classifyEventBookingMode({
    tipo_recurso: 'acompanamiento',
    modalidad_entrega: 'presencial',
    acompanamiento_json: { modo_agendamiento: 'coordinacion_previa' },
  });
  assert.deepEqual(presencialCoordinado, { isEvent: false, isVirtualOnly: false, requiresReservasSlot: false });

  // Preservación de tipos legacy
  assert.deepEqual(classifyEventBookingMode({ tipo_recurso: 'evento', modalidad_entrega: 'presencial' }), {
    isEvent: true,
    isVirtualOnly: false,
    requiresReservasSlot: true,
  });
  assert.deepEqual(classifyEventBookingMode({ tipo_recurso: 'evento', modalidad_entrega: 'sincronico' }), {
    isEvent: true,
    isVirtualOnly: false,
    requiresReservasSlot: true,
  });
  assert.deepEqual(classifyEventBookingMode({ tipo_recurso: 'curso', modalidad_entrega: 'asincrono' }), {
    isEvent: false,
    isVirtualOnly: true,
    requiresReservasSlot: false,
  });
  assert.deepEqual(classifyEventBookingMode({ tipo_recurso: 'guia', modalidad_entrega: 'descargable' }), {
    isEvent: false,
    isVirtualOnly: true,
    requiresReservasSlot: false,
  });
});

test('KH-11.1 gobernanza y readiness bloquean acompañamiento incompleto, no exigen PDF/cohorte y mantienen venta apagada', () => {
  const versionVigente = { estado: 'publicada', es_vigente: true, semver: '1.0.0' };
  const oferta = { codigo: 'OF-ACOMP-01', disponibilidad_comercial: 'disponible', version_scope: 'fixed_version', es_gratuita: false, precio_cop: 150000 };

  const incomplete = makeCompleteAcompanamientoResource(
    { estado_editorial: 'revision_editorial', procedencia_json: {} },
    {
      responsable_curaduria: '',
      politica_servicio: '',
      especialista_habilitado: { habilitado: false },
      capacidad_operativa: { verificada: false },
    },
  );

  const govIncomplete = evaluateAcompanamientoGovernance(incomplete);
  assert.equal(govIncomplete.ok, false);
  assert.ok(govIncomplete.blockers.includes('acompanamiento_sin_responsable'));
  assert.ok(govIncomplete.blockers.includes('acompanamiento_sin_especialista_habilitado'));
  assert.ok(govIncomplete.blockers.includes('acompanamiento_sin_capacidad_operativa'));
  assert.ok(govIncomplete.blockers.includes('acompanamiento_sin_politica_servicio'));

  const revEd = { username: 'rev_ed', role: 'revisor', editorialRoles: ['revisor_editorial'], marcas: ['iwage_granja'] };
  const transitionBlocked = evaluateEditorialTransition({
    recurso: incomplete,
    bundle: { recurso: incomplete, versionVigente },
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: allPedCriteria(),
    observaciones: 'Intento publicar incompleto',
  });
  assert.equal(transitionBlocked.ok, false);
  assert.equal(transitionBlocked.status, 409);
  assert.equal(transitionBlocked.code, 'acompanamiento_governance_incomplete');

  const completeDraft = makeCompleteAcompanamientoResource({ estado_editorial: 'revision_editorial' });
  const transitionWithoutVersion = evaluateEditorialTransition({
    recurso: completeDraft,
    bundle: { recurso: completeDraft, versionVigente: null },
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: allPedCriteria(),
    observaciones: 'Intento sin versión',
  });
  assert.equal(transitionWithoutVersion.ok, false);
  assert.equal(transitionWithoutVersion.code, 'acompanamiento_version_required');

  const transitionAllowed = evaluateEditorialTransition({
    recurso: completeDraft,
    bundle: { recurso: completeDraft, versionVigente },
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: allPedCriteria(),
    observaciones: 'Acompañamiento completo listo para catálogo (venta apagada)',
  });
  assert.equal(transitionAllowed.ok, true);
  assert.equal(transitionAllowed.strapiStatus, 'published');

  // Con venta apagada por defecto (KH-11.1) -> no adquirible, bloqueado solo por venta_acompanamiento_deshabilitada
  const completePublished = makeCompleteAcompanamientoResource();
  const readinessDefault = evaluateReleaseReadiness({
    recurso: completePublished,
    versionVigente,
    oferta,
    activos: [],
    ediciones: [],
  });
  assert.equal(readinessDefault.eligible, false);
  assert.deepEqual(readinessDefault.blockers, ['venta_acompanamiento_deshabilitada']);
  assert.notEqual(readinessDefault.estadoDisponibilidadVisible, 'disponible');

  // Simulando flag activo en pruebas unitarias -> elegible sin exigir activos PDF ni ediciones/cohortes
  const readinessFlagOn = evaluateReleaseReadiness({
    recurso: completePublished,
    versionVigente,
    oferta,
    activos: [],
    ediciones: [],
    kh11CheckoutEnabled: true,
  });
  assert.equal(readinessFlagOn.eligible, true);
  assert.deepEqual(readinessFlagOn.blockers, []);
  assert.equal(readinessFlagOn.estadoDisponibilidadVisible, 'disponible');
});

test('KH-11.1 catálogo, facetas, ficha y fixtures sintéticos (autónomo, incluido y adicional)', () => {
  assert.equal(RESOURCE_TYPE_LABELS.acompanamiento, 'Acompañamiento especializado');
  assert.equal(ACOMPANAMIENTO_SUBTYPE_LABELS.clinica_casos, 'Clínica de casos');
  assert.equal(classifyResourcePresentation('acompanamiento'), 'acompanamiento');
  assert.equal(classifyResourcePresentation('guia'), 'descargable');
  assert.equal(classifyResourcePresentation('curso'), 'academico');
  assert.equal(classifyResourcePresentation('taller'), 'evento');

  const versionVigente = { estado: 'publicada', es_vigente: true, semver: '1.0.0' };
  const oferta = { codigo: 'OF-ACOMP-AUT', disponibilidad_comercial: 'disponible', version_scope: 'fixed_version', es_gratuita: false, precio_cop: 180000 };

  const autonomo = projectPublicResource({
    recurso: makeCompleteAcompanamientoResource(
      { documentId: 'rec_aut', slug: 'mentoria-autonoma' },
      { subtipo: 'mentoria', modo_comercial: 'autonomo', modo_agendamiento: 'disponibilidad' },
    ),
    versionVigente,
    versiones: [versionVigente],
    ofertas: [oferta],
  });

  const incluido = projectPublicResource({
    recurso: makeCompleteAcompanamientoResource(
      { documentId: 'rec_inc', slug: 'tutoria-incluida-curso' },
      { subtipo: 'tutoria', modo_comercial: 'incluido', patron_prestacion: 'paquete' },
    ),
    versionVigente,
    versiones: [versionVigente],
    ofertas: [oferta],
  });

  const adicional = projectPublicResource({
    recurso: makeCompleteAcompanamientoResource(
      { documentId: 'rec_add', slug: 'revision-experta-adicional' },
      { subtipo: 'revision_experta', modo_comercial: 'adicional', modo_agendamiento: 'no_requerido' },
    ),
    versionVigente,
    versiones: [versionVigente],
    ofertas: [oferta],
  });

  assert.equal(autonomo.presentacion, 'acompanamiento');
  assert.equal(autonomo.adquirible, false);
  assert.equal(autonomo.acompanamiento.subtipoLabel, 'Mentoría');
  assert.equal(incluido.acompanamiento.modoComercial, 'incluido');
  assert.equal(adicional.acompanamiento.modoAgendamiento, 'no_requerido');
  assert.equal(derivarFicha(autonomo).isAcompanamiento, true);
  assert.equal(derivarFicha(autonomo).isEvent, false);

  const facets = buildCatalogFacets([autonomo, incluido, adicional]);
  assert.equal(facets.tipos.find((t) => t.value === 'acompanamiento')?.count, 3);
  const filtered = filterPublicResources([autonomo, incluido, adicional], { q: 'Revisión experta' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].slug, 'revision-experta-adicional');

  // Relación semántica válida entre curso base y acompañamiento adicional/incluido sin ciclos
  const rel1 = validateRelationGraph({
    existingEdges: [],
    newEdge: { origen: 'curso_base', destino: 'rec_inc', tipo_relacion: 'complements' },
  });
  const rel2 = validateRelationGraph({
    existingEdges: [{ origen: 'curso_base', destino: 'rec_inc', tipo_relacion: 'complements' }],
    newEdge: { origen: 'rec_add', destino: 'curso_base', tipo_relacion: 'requires' },
  });
  assert.equal(rel1.ok, true);
  assert.equal(rel2.ok, true);
});

test('KH-11.1 sincronización y guardas de checkout bloquean venta nueva por defecto', () => {
  const syncSrc = readText('src/lib/reservas-sync.ts');
  const checkoutSrc = readText('src/pages/api/checkout/iniciar.ts');
  const freeSrc = readText('src/lib/free-acquisition-handler.ts');
  const concesionSrc = readText('strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts');

  assert.match(syncSrc, /tipoRecurso === 'acompanamiento'\s*\?\s*'servicio'/);
  assert.match(syncSrc, /isKh11FlagEnabled\('KH11_CHECKOUT_ENABLED'\)/);
  assert.match(checkoutSrc, /kh11_acompanamiento_sale_disabled/);
  assert.match(freeSrc, /kh11_acompanamiento_sale_disabled/);
  assert.match(concesionSrc, /tipoRecurso !== 'acompanamiento'/);
});
