import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeOriginDedupKey,
  defaultVersionScopeForResourceType,
  evaluateReleaseReadiness,
  evaluateVersionAccess,
  validatePedagogicalMetadata,
  validateRelationGraph,
} from '../src/lib/kh-domain-core.mjs';

test('defaultVersionScopeForResourceType cumple D-05', () => {
  assert.equal(defaultVersionScopeForResourceType('guia'), 'minor_updates');
  assert.equal(defaultVersionScopeForResourceType('protocolo'), 'minor_updates');
  assert.equal(defaultVersionScopeForResourceType('formato'), 'minor_updates');
  assert.equal(defaultVersionScopeForResourceType('plano'), 'fixed_version');
  assert.equal(defaultVersionScopeForResourceType('kit_tecnico'), 'fixed_version');
});

test('evaluateVersionAccess cumple AJ-07 en semver, archivada, expirada y time_boxed', () => {
  const grantMinor = {
    estado: 'activo',
    version_inicial: '1.2.0',
    version_scope: 'minor_updates',
  };
  assert.equal(evaluateVersionAccess({ targetSemver: '1.0.0', versionEstado: 'publicada', grant: grantMinor }).allowed, false);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.1.0', versionEstado: 'publicada', grant: grantMinor }).allowed, false);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.2.0', versionEstado: 'publicada', grant: grantMinor }).allowed, true);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.2.1', versionEstado: 'publicada', grant: grantMinor }).allowed, true);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.3.0', versionEstado: 'publicada', grant: grantMinor }).allowed, true);
  assert.equal(evaluateVersionAccess({ targetSemver: '2.0.0', versionEstado: 'publicada', grant: grantMinor }).allowed, false);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.2.0', versionEstado: 'archivada', grant: grantMinor }).allowed, true);

  const grantFixed = { estado: 'activo', version_inicial: '1.2.0', version_scope: 'fixed_version' };
  assert.equal(evaluateVersionAccess({ targetSemver: '1.2.0', versionEstado: 'publicada', grant: grantFixed }).allowed, true);
  assert.equal(evaluateVersionAccess({ targetSemver: '1.2.1', versionEstado: 'publicada', grant: grantFixed }).allowed, false);

  const grantTimeBoxed = {
    estado: 'activo',
    version_inicial: '1.2.0',
    version_scope: 'time_boxed',
    version_scope_base: 'minor_updates',
    expira_at: '2026-12-31T23:59:59Z',
  };
  assert.equal(
    evaluateVersionAccess({
      targetSemver: '1.3.0',
      versionEstado: 'publicada',
      grant: grantTimeBoxed,
      now: '2026-11-28T12:00:00Z',
    }).allowed,
    true,
  );
  assert.equal(
    evaluateVersionAccess({
      targetSemver: '1.3.0',
      versionEstado: 'publicada',
      grant: grantTimeBoxed,
      now: '2027-01-01T00:00:01Z',
    }).allowed,
    false,
  );
});

test('computeOriginDedupKey diferencia por recursoId y validateRelationGraph previene ciclos y autorreferencias', () => {
  const k1 = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-1',
    ofertaCodigo: 'OF-PACK',
    subjectKey: 'SUB-1',
    recursoId: 'rec_a',
  });
  const k2 = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-1',
    ofertaCodigo: 'OF-PACK',
    subjectKey: 'SUB-1',
    recursoId: 'rec_b',
  });
  assert.notEqual(k1, k2);

  assert.equal(
    validateRelationGraph({ existingEdges: [], newEdge: { origen: 'A', destino: 'A', tipo_relacion: 'requires' } }).reason,
    'self_reference',
  );
  assert.equal(
    validateRelationGraph({
      existingEdges: [
        { origen: 'A', destino: 'B', tipo_relacion: 'requires' },
        { origen: 'B', destino: 'C', tipo_relacion: 'requires' },
      ],
      newEdge: { origen: 'C', destino: 'A', tipo_relacion: 'requires' },
    }).reason,
    'cycle_detected',
  );
  assert.equal(
    validateRelationGraph({
      existingEdges: [{ origen: 'A', destino: 'B', tipo_relacion: 'complements' }],
      newEdge: { origen: 'B', destino: 'A', tipo_relacion: 'complements' },
    }).ok,
    true,
  );
});

test('evaluateReleaseReadiness bloquea preventa y descargables sin activo real y validatePedagogicalMetadata rechaza VAK', () => {
  const notReady = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado', licencia_tipo: 'uso_personal_no_redistribuible', estado_produccion: 'identificado' },
    versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
    activos: [],
    oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
  });
  assert.equal(notReady.eligible, false);
  assert.ok(notReady.blockers.includes('sin_activos_privados_reales'));
  assert.equal(notReady.estadoDisponibilidadVisible, 'proximamente');

  const presaleBlocked = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'curso', modalidad_entrega: 'asincrono', estado_editorial: 'publicado', licencia_tipo: 'institucional' },
    versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
    oferta: { disponibilidad_comercial: 'preventa', version_scope: 'minor_updates' },
  });
  assert.equal(presaleBlocked.eligible, false);
  assert.ok(presaleBlocked.blockers.includes('preventa_deshabilitada_v1'));

  const ready = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado', licencia_tipo: 'uso_personal_no_redistribuible' },
    versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
    activos: [{ activo: true, rol_entregable: 'obligatorio', storage_driver: 'private_fs', ruta_privada: 'recursos/ep/1.0.0/g.pdf' }],
    oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
  });
  assert.equal(ready.eligible, true);
  assert.equal(ready.estadoDisponibilidadVisible, 'disponible');

  // Studio único (Fase 1): un descargable cuya entrega es un enlace externo publicado
  // también es entregable; no puede seguir bloqueándose por no tener archivo propio.
  const readyByLink = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado', licencia_tipo: 'abierta_cc_by' },
    versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
    activos: [
      {
        activo: true,
        rol_entregable: 'obligatorio',
        storage_driver: 'external_url',
        visibilidad: 'publico',
        url_externa: 'https://jardin-digital.example.co/checklist-entrada',
      },
    ],
    oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
  });
  assert.equal(
    readyByLink.eligible,
    true,
    `un enlace externo publicado sí entrega: ${JSON.stringify(readyByLink.blockers)}`,
  );

  const enlacesInservibles = [
    ['sin URL', { storage_driver: 'external_url', visibilidad: 'publico', url_externa: '' }],
    ['esquema no web', { storage_driver: 'external_url', visibilidad: 'publico', url_externa: 'ftp://no-http.example.co/x' }],
    ['enlace privado', { storage_driver: 'external_url', visibilidad: 'solo_grant', url_externa: 'https://privado.example.co/x' }],
    ['activo retirado', { activo: false, storage_driver: 'external_url', visibilidad: 'publico', url_externa: 'https://ok.example.co/x' }],
  ].map(([etiqueta, extra]) => [
    etiqueta,
    {
      activo: true,
      rol_entregable: 'obligatorio',
      ...extra,
    },
  ]);
  for (const [etiqueta, activo] of enlacesInservibles) {
    const bloqueado = evaluateReleaseReadiness({
      recurso: { tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado', licencia_tipo: 'abierta_cc_by' },
      versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
      activos: [activo],
      oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
    });
    assert.equal(bloqueado.eligible, false, `${etiqueta} no puede habilitar la entrega`);
    assert.ok(
      bloqueado.blockers.includes('sin_activos_privados_reales'),
      `${etiqueta} debe conservar el bloqueador de entrega: ${JSON.stringify(bloqueado.blockers)}`,
    );
  }

  // La entrega opcional no salva la compuerta: hace falta un entregable obligatorio.
  const soloOpcional = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'guia', modalidad_entrega: 'descargable', estado_editorial: 'publicado', licencia_tipo: 'abierta_cc_by' },
    versionVigente: { semver: '1.0.0', estado: 'publicada', es_vigente: true },
    activos: [
      { activo: true, rol_entregable: 'opcional', storage_driver: 'external_url', visibilidad: 'publico', url_externa: 'https://ok.example.co/x' },
    ],
    oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
  });
  assert.ok(soloOpcional.blockers.includes('sin_activos_privados_reales'));

  assert.equal(validatePedagogicalMetadata({ estilo_vak: 'visual' }).ok, false);
  assert.equal(validatePedagogicalMetadata({ momentos_necesidad: ['aplicar'], contextos_uso: ['taller'] }).ok, true);
});
