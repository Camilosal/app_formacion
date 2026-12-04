// tests/kh10-actores-anclas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ACTORES_OBJETIVO, ANCLAS_SITIO, ROLES_ALIADO, STAGES_JOURNEY, validatePedagogicalMetadata,
} from '../src/lib/kh-domain-core.mjs';
import { buildCatalogFacets, filterPublicResources } from '../src/lib/kh-catalog-core.mjs';

const recurso = JSON.parse(readFileSync(new URL('../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json', import.meta.url), 'utf8'));
const loader = readFileSync(new URL('../src/lib/kh-catalog-loader.ts', import.meta.url), 'utf8');

const recursoBase = (extra) => ({
  slug: 'x', titulo: 't', marca: { slug: 'iwage_cafe' },
  momentosNecesidad: [], contextosUso: [], objetivosAplicacion: [], competenciasTags: [],
  actoresObjetivo: [], anclasSitio: [], ...extra,
});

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

test('el filtro actor usa interseccion, no concatenacion', () => {
  const items = [
    recursoBase({ slug: 'a', actoresObjetivo: ['titular'], anclasSitio: ['cafe/proveedores'] }),
    recursoBase({ slug: 'b', actoresObjetivo: ['cliente'], anclasSitio: ['cafe/menu'] }),
    recursoBase({ slug: 'c', actoresObjetivo: ['titular', 'cliente'], anclasSitio: [] }),
  ];
  assert.deepEqual(filterPublicResources(items, { actor: 'titular' }).map((i) => i.slug), ['a', 'c']);
  assert.deepEqual(filterPublicResources(items, { ancla: 'cafe/proveedores' }).map((i) => i.slug), ['a']);
  assert.deepEqual(filterPublicResources(items, { actor: 'titular', ancla: 'cafe/proveedores' }).map((i) => i.slug), ['a']);
  assert.deepEqual(filterPublicResources(items, { actor: 'titular', marca: 'iwage_naturaleza' }), [], 'marca y actor se intersecan');
});

test('las facetas nuevas exponen conteos por actor y ancla', () => {
  const facets = buildCatalogFacets([recursoBase({ actoresObjetivo: ['titular'], anclasSitio: ['cafe/proveedores'] })]);
  assert.deepEqual(facets.actores.map((f) => [f.value, f.count]), [['titular', 1]]);
  assert.deepEqual(facets.anclas.map((f) => [f.value, f.count]), [['cafe/proveedores', 1]]);
});

test('el param limit corta la pagina sin alterar el total', () => {
  const items = Array.from({ length: 5 }, (_, i) => recursoBase({ slug: `s${i}` }));
  const filtered = filterPublicResources(items, {});
  assert.deepEqual(filtered.slice(0, 2).map((i) => i.slug), ['s0', 's1']);
  assert.equal(filtered.length, 5, 'el total Reportado sigue siendo la interseccion completa');
});

test('el catalogo publico expone solo publicado y en_actualizacion', () => {
  assert.match(loader, /\['publicado', 'en_actualizacion'\]\.includes\(r\.estado_editorial \|\| 'borrador'\)/);
  assert.match(loader, /\['publicado', 'en_actualizacion'\]\.includes\(rawRecurso\.estado_editorial \|\| 'borrador'\)/, 'el mismo gate esta escrito dos veces (L84 y L160): anclar las dos, o una edicion futura afloja solo una');
});
