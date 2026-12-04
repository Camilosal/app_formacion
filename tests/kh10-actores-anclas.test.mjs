// tests/kh10-actores-anclas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTORES_OBJETIVO, ANCLAS_SITIO, ROLES_ALIADO, STAGES_JOURNEY, validatePedagogicalMetadata,
} from '../src/lib/kh-domain-core.mjs';

test('los catalogos KH-10 tienen la forma y las relaciones del vocabulario', () => {
  assert.equal(ROLES_ALIADO.includes('cliente'), false, 'cliente no es rol de aliado: es usuario del portal');
  assert.equal(ACTORES_OBJETIVO[0], 'cliente', 'ACTORES_OBJETIVO = cliente + los cuatro roles');
  assert.equal(ACTORES_OBJETIVO.length, 5);
  for (const r of ROLES_ALIADO) assert.ok(ACTORES_OBJETIVO.includes(r), 'ACTORES_OBJETIVO contiene a ROLES_ALIADO');
  assert.equal(ROLES_ALIADO.length, 4);
  assert.equal(STAGES_JOURNEY.length, 5);
  assert.equal(ANCLAS_SITIO.length, 28);
  assert.equal(ANCLAS_SITIO.includes('meliponas/trazabilidad'), false);
  for (const a of ANCLAS_SITIO) assert.equal(a.includes('['), false, 'ningun ancla puede ser dinamica');
});

test('validatePedagogicalMetadata acepta listas validas y vacias', () => {
  assert.deepEqual(validatePedagogicalMetadata({}), { ok: true });
  assert.equal(validatePedagogicalMetadata({ actores_objetivo: ['titular', 'cliente'] }).ok, true);
  assert.equal(validatePedagogicalMetadata({ anclas_sitio: ['cafe/proveedores'] }).ok, true);
  assert.equal(validatePedagogicalMetadata({ actores_objetivo: [], anclas_sitio: null }).ok, true, 'vacio = recurso sin audiencia declarada');
});

test('rechaza valores fuera de catalogo con diagnostico, sin lanzar', () => {
  assert.match(validatePedagogicalMetadata({ actores_objetivo: ['inversor'] }).error, /actores_objetivo/);
  assert.match(validatePedagogicalMetadata({ anclas_sitio: ['hospeda/alojamientos/sin-arco'] }).error, /anclas_sitio/);
  assert.match(validatePedagogicalMetadata({ anclas_sitio: ['hospeda/alojamientos/[slug]'] }).error, /anclas_sitio/);
  assert.equal(validatePedagogicalMetadata({ actores_objetivo: 'titular' }).ok, false, 'un scalar no es lista');
});
