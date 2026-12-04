// tests/kh10-actores-anclas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ACTORES_OBJETIVO, ANCLAS_SITIO, ROLES_ALIADO, STAGES_JOURNEY, validatePedagogicalMetadata,
} from '../src/lib/kh-domain-core.mjs';

const recurso = JSON.parse(readFileSync(new URL('../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json', import.meta.url), 'utf8'));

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

test('recurso-conocimiento declara los dos campos aditivos con default vacio', () => {
  assert.equal(recurso.attributes.actores_objetivo.type, 'json');
  assert.deepEqual(recurso.attributes.actores_objetivo.default, []);
  assert.equal(recurso.attributes.anclas_sitio.type, 'json');
  assert.deepEqual(recurso.attributes.anclas_sitio.default, []);
  assert.equal(recurso.attributes.actores_objetivo.required, undefined, 'lista vacia es estado legal: sin ancla = visible solo en la vitrina de marca');
  assert.equal(recurso.attributes.anclas_sitio.required, undefined, 'igual: un recurso sin ancla no puede ser ineditable');
  assert.equal(recurso.options.draftAndPublish, true, 'KH-10 no cambia el ciclo de publicacion de Formacion');
});
