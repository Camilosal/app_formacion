import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  assertReadOnlyHaMethod,
  filterAndAggregateHaStates,
  sanitizeHaStateRecord,
} from '../src/lib/kh-ha-core.mjs';
import {
  buildOpenBadge3Assertion,
  isOpenBadge3Eligible,
  OPEN_BADGE_VERSION,
} from '../src/lib/kh-openbadges-core.mjs';
import {
  buildKnowledgeChunksForResource,
  buildPedagogicalAssistantResponse,
  buildQdrantAccessFilter,
  chunkUuidFromKey,
  clusterCohortEmtDiagnostics,
  embedTextDeterministic,
  RAG_EMBEDDING_DIM,
  resolveAuthorizedResourceSlugs,
  validatePedagogicalAssistantOutput,
} from '../src/lib/kh-rag-core.mjs';

test('KH-09.3 OB3: solo elegible con Nivel >= 3 en Tier 6 y respeta consentimiento en evidencia', () => {
  const belowThreshold = isOpenBadge3Eligible({
    codigo_verificacion: 'CRT-LOW',
    nivel_rubrica_alcanzado: { scores: { A_diagnostico: 3, B_ejecucion: 2, C_gestion_errores: 3, D_documentacion: 3 }, promedio: 2.75 },
  });
  assert.equal(belowThreshold.eligible, false);
  assert.equal(belowThreshold.reason, 'rubric_below_level_3');

  const revokedCert = isOpenBadge3Eligible({
    codigo_verificacion: 'CRT-REV',
    revocado_at: '2026-12-01T00:00:00Z',
    nivel_rubrica_alcanzado: { scores: { B_ejecucion: 4 }, promedio: 4 },
  });
  assert.equal(revokedCert.eligible, false);

  const validCert = {
    codigo_verificacion: 'CRT-2026-OB3',
    nombre_titular_snapshot: 'María Fernanda Gómez',
    titulo_programa_snapshot: 'Meliponicultura Avanzada',
    marca_snapshot: 'Iwagé Conocimiento',
    horas_certificadas: 16,
    emitido_at: '2026-12-02T01:00:00.000Z',
    hash_integridad: 'abcdef1234567890abcdef1234567890',
    competencias_validadas_json: [{ codigo: 'MEL-01', nombre: 'Manejo de colmena nativa', nivelAlcanzadoLabel: 'Avanzado' }],
    nivel_rubrica_alcanzado: {
      scores: { A_diagnostico: 4, B_ejecucion: 3, C_gestion_errores: 3, D_documentacion: 4 },
      promedio: 3.5,
    },
  };
  assert.equal(isOpenBadge3Eligible(validCert).eligible, true);
  assert.equal(OPEN_BADGE_VERSION, '3.0');

  const res = buildOpenBadge3Assertion({
    certificado: validCert,
    recurso: { slug: 'meliponicultura-avanzada' },
    matricula: { estudiante: { subject_key: 'sub_maria_123' } },
    entregas: [
      {
        documentId: 'ent-privada',
        estado_revision: 'aprobada',
        privacidad: 'privada_titular',
        evidencia_texto: 'NO DEBE SALIR',
      },
      {
        documentId: 'ent-revocada',
        estado_revision: 'aprobada',
        privacidad: 'publicable_autorizada',
        consentimiento_revocable: true,
        consentimiento_revocado_at: '2026-12-02T00:10:00Z',
        evidencia_texto: 'TAMPOCO DEBE SALIR',
      },
      {
        documentId: 'ent-publica',
        estado_revision: 'aprobada',
        privacidad: 'publicable_autorizada',
        consentimiento_publicacion_at: '2026-12-01T12:00:00Z',
        evidencia_texto: 'Registro limpio de colmena Ángelita.',
        leccion: { titulo: 'Inspección sin perturbar cría' },
      },
    ],
    appUrl: 'https://staging-formacion.iwage.co',
  });

  assert.equal(res.ok, true);
  assert.equal(res.evidenceCount, 1);
  assert.equal(res.badge.evidence.length, 1);
  assert.match(res.badge.evidence[0].id, /ent-publica/);
  assert.doesNotMatch(JSON.stringify(res.badge), /NO DEBE SALIR|TAMPOCO DEBE SALIR|sub_maria_123/);
  assert.deepEqual(res.badge.type, ['VerifiableCredential', 'OpenBadgeCredential']);
});

test('KH-09.3 Qdrant RAG: chunking sin PII, UUID determinístico y pre-filtrado estricto por AccessGrant', () => {
  const uuid = chunkUuidFromKey('rec-1:lec-1:1.0.0:0');
  assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);

  const vec = embedTextDeterministic('Biofertilizante de humus líquido y aireación');
  assert.equal(vec.length, RAG_EMBEDDING_DIM);
  const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0));
  assert.ok(Math.abs(norm - 1) < 0.01);

  const chunks = buildKnowledgeChunksForResource({
    documentId: 'rec-doc-1',
    slug: 'compostaje-vivo',
    titulo: 'Compostaje Vivo',
    resumen: 'Contacto editorial privado: tutor@privado.org teléfono +57 300 123 4567',
    marca: { slug: 'iwage_hub' },
    programa_aprendizaje: {
      modulos: [
        {
          titulo: 'Módulo 1',
          lecciones: [
            {
              slug: 'relacion-cn',
              titulo: 'Relación Carbono Nitrógeno',
              bloques: [{ texto: 'Mantener relación 30:1 y humedad entre 50% y 60%.' }],
            },
          ],
        },
      ],
    },
  });

  assert.ok(chunks.length >= 2);
  const serialized = JSON.stringify(chunks);
  assert.doesNotMatch(serialized, /tutor@privado\.org|300 123 4567/);
  assert.match(serialized, /\[redacted-email\]/);

  const richChunks = buildKnowledgeChunksForResource({
    documentId: 'rec-doc-2',
    slug: 'escuela-operacion-iwagranja',
    titulo: 'Escuela de Operación BioCorral',
    marca: { slug: 'app_iwagranja' },
    programa_aprendizaje: {
      modulos: [
        {
          titulo: 'Diagnóstico y plan de mejora',
          lecciones: [
            {
              slug: 'que-me-gustaria-que-funcionara-mejor',
              titulo: 'Elegir qué problema vale la pena mejorar primero',
              bloques: [
                {
                  __component: 'leccion.texto-enriquecido',
                  titulo: 'Marco técnico',
                  contenido: '<p>Priorizar un problema observable de agua o ventilación en gallinas ponedoras.</p>',
                },
                {
                  __component: 'leccion.checklist',
                  titulo: 'Criterios de logro',
                  items_json: ['Anotar episodio reciente con fecha'],
                },
                {
                  __component: 'leccion.quiz',
                  titulo: 'Comprobación',
                  preguntas_json: [
                    {
                      pregunta: '¿Por qué conviene elegir un solo problema prioritario al iniciar?',
                      opciones: ['A', 'B', 'C'],
                      correcta: 1,
                      explicacion: 'EXPLICACION_NO_EXPONER_EN_RAG',
                    },
                  ],
                },
                {
                  __component: 'leccion.campo-10-pasos',
                  block1_field_question: '¿Qué dificultad de la última semana quieres resolver primero?',
                  block2_learning_benefit: 'Evita dispersar insumos.',
                  block3_plain_explanation: 'Compara registro diario frente a la meta.',
                  block4_species_stage_example: 'Postura en corral.',
                  block5_checklist_json: ['Revisar bebederos'],
                  block6_practice_task: 'Confirma propósito en la app.',
                },
              ],
            },
          ],
        },
      ],
    },
  });
  const richSerialized = JSON.stringify(richChunks);
  assert.match(richSerialized, /ventilaci[oó]n en gallinas ponedoras/i);
  assert.match(richSerialized, /Anotar episodio reciente/i);
  assert.match(richSerialized, /Por qu[eé] conviene elegir un solo problema prioritario/i);
  assert.doesNotMatch(richSerialized, /EXPLICACION_NO_EXPONER_EN_RAG/);

  // Resolver slugs SOLO de grants vigentes
  const allowedSlugs = resolveAuthorizedResourceSlugs([
    { recursoSlug: 'compostaje-vivo', accesoVigente: true },
    { recursoSlug: 'curso-expirado', accesoVigente: false },
    { estado: 'revocado', recurso: { slug: 'curso-revocado' } },
    { estado: 'vigente', hasta_at: '2020-01-01T00:00:00Z', recurso: { slug: 'grant-vencido' } },
  ]);
  assert.deepEqual(allowedSlugs, ['compostaje-vivo']);

  // Adversario intenta consultar recurso sin grant -> BLOQUEADO antes de Qdrant
  const blocked = buildQdrantAccessFilter({
    authorizedResourceSlugs: allowedSlugs,
    requestedResourceSlug: 'curso-revocado',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, 'access_grant_required');
  assert.equal(blocked.filter, null);

  // Consulta válida genera filtro Qdrant explícito
  const okFilter = buildQdrantAccessFilter({
    authorizedResourceSlugs: allowedSlugs,
    requestedResourceSlug: 'compostaje-vivo',
    brandSlug: 'iwage_hub',
  });
  assert.equal(okFilter.allowed, true);
  assert.deepEqual(okFilter.filter.must[0], { key: 'recurso_slug', match: { any: ['compostaje-vivo'] } });
});

test('KH-09.3 Asistente no resolutivo y clustering EMT sin auto-aprobación', () => {
  const forbiddenCheck = validatePedagogicalAssistantOutput('Respuesta exacta: marca la opción B.', 'tutor_socratico');
  assert.equal(forbiddenCheck.valid, false);

  const response = buildPedagogicalAssistantResponse({
    query: '¿Qué pasa si la pila huele a amoníaco?',
    mode: 'resistencia_calibrada',
    retrievedChunks: [
      {
        score: 0.87,
        payload: {
          recurso_slug: 'compostaje-vivo',
          title: 'Compostaje Vivo',
          leccion_slug: 'relacion-cn',
          leccion_titulo: 'Relación C/N',
          text: 'El olor a amoníaco indica exceso de nitrógeno libre y baja porosidad.',
        },
      },
    ],
    telemetrySummary: {
      available: true,
      summaries: [{ label: 'Temp Pila 1', value: 54.2, unit: '°C' }],
    },
  });
  assert.equal(response.nonResolutive, true);
  assert.equal(response.autoGradingDisabled, true);
  assert.ok(response.guidingQuestions.length >= 2);
  assert.match(response.message, /54\.2°C/);

  const diag = clusterCohortEmtDiagnostics([
    { documentId: 'e1', estado_revision: 'pendiente', rubrica_json: { scores: { B_ejecucion: 2 } }, leccion: { titulo: 'Toma de muestra' } },
    { documentId: 'e2', estado_revision: 'aprobada', rubrica_json: { scores: { B_ejecucion: 4 } }, leccion: { titulo: 'Toma de muestra' } },
  ]);
  assert.equal(diag.totalEntregasAnalizadas, 2);
  assert.equal(diag.pendientesRevisionHumana, 1);
  assert.equal(diag.entregasBajoUmbralNivel3, 1);
  assert.match(diag.disclaimer, /exclusivamente humana/);
});

test('KH-09.3 Home Assistant: estricto solo-lectura GET y whitelist anónima', () => {
  assert.equal(assertReadOnlyHaMethod('GET'), true);
  assert.throws(() => assertReadOnlyHaMethod('POST'));
  assert.throws(() => assertReadOnlyHaMethod('DELETE'));

  assert.equal(sanitizeHaStateRecord({ entity_id: 'person.juan', state: 'home' }), null);
  assert.equal(sanitizeHaStateRecord({ entity_id: 'device_tracker.tel', state: 'home' }), null);
  assert.equal(sanitizeHaStateRecord({ entity_id: 'light.casa_cocina', state: 'on' }), null);

  const clean = filterAndAggregateHaStates([
    { entity_id: 'person.juan', state: 'home', attributes: { latitude: 6.1 } },
    {
      entity_id: 'sensor.meliponario_humedad',
      state: '72.456',
      last_updated: '2026-12-02T01:00:00Z',
      attributes: { friendly_name: 'Humedad Meliponario', unit_of_measurement: '%' },
    },
  ]);

  assert.equal(clean.readOnly, true);
  assert.equal(clean.count, 1);
  assert.equal(clean.summaries[0].entityId, 'sensor.meliponario_humedad');
  assert.equal(clean.summaries[0].value, 72.46);
  assert.equal(clean.summaries[0].aggregated, true);
});

test('Qdrant indexador usa estado_editorial, paginación y borrado + sync-reservas restringe global a superadmin', () => {
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  const indexarSrc = readFileSync(join(root, 'src/pages/api/operacion/qdrant/indexar.ts'), 'utf8');
  const qdrantLibSrc = readFileSync(join(root, 'src/lib/kh-rag-qdrant.ts'), 'utf8');
  const syncRouteSrc = readFileSync(join(root, 'src/pages/api/operacion/sync-reservas.ts'), 'utf8');

  assert.match(indexarSrc, /filters\.estado_editorial\s*=\s*\{\s*\$in:/);
  assert.doesNotMatch(indexarSrc, /filters\.estado\s*=/);
  assert.match(indexarSrc, /deleteResourceChunksFromQdrant/);
  assert.match(qdrantLibSrc, /export async function deleteResourceChunksFromQdrant/);
  assert.match(qdrantLibSrc, /export async function getQdrantCollectionStats/);
  assert.match(syncRouteSrc, /session\?\.role !== 'superadmin'/);
  assert.match(syncRouteSrc, /global_sync_requires_superadmin/);
});
