import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildCatalogFacets,
  classifyResourcePresentation,
  filterPublicResources,
  projectPublicResource,
} from '../src/lib/kh-catalog-core.mjs';
import {
  FAVORITES_COLLECTION_SLUG,
  serializeUserCollection,
  slugifyCollectionName,
  validateCollectionName,
  validateCollectionOwnership,
} from '../src/lib/kh-collections-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function archivosDe(dir, acumulado = []) {
  for (const entrada of fs.readdirSync(join(appRoot, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entrada.name}`;
    if (entrada.isDirectory()) archivosDe(rel, acumulado);
    else if (/\.(astro|ts|mjs)$/.test(entrada.name)) acumulado.push(rel);
  }
  return acumulado;
}

test('KH-04.1: projectPublicResource proyecta descargables, filtra preventa, oculta rutas privadas y respeta release_readiness', () => {
  const readyGuide = projectPublicResource({
    recurso: {
      documentId: 'rec_1',
      slug: 'protocolo-vap-test',
      titulo: 'Protocolo VAP Propietarios',
      resumen: 'Pasos de preparación legal y técnica.',
      tipo_recurso: 'protocolo',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'uso_personal_no_redistribuible',
      estado_editorial: 'publicado',
      estado_produccion: 'publicado',
      categoria_slug: 'tierras-finanzas-gestion-rural',
      momentos_necesidad: ['aplicar'],
      contextos_uso: ['campo'],
      objetivos_aplicacion_json: [{ accionObservable: 'Preparar expediente predial' }],
      modalidad_ayuda_inmediata: 'qr_estacion',
      marca: { slug: 'iwage_tierras', nombre: 'Iwagé Tierras' },
    },
    versionVigente: {
      semver: '1.0.0',
      estado: 'publicada',
      es_vigente: true,
      notas_cambio: 'Edición inicial validada.',
    },
    activos: [
      {
        asset_key: 'vap-pdf-100',
        titulo: 'Protocolo PDF',
        rol_entregable: 'obligatorio',
        formato: 'pdf',
        tamano_bytes: 204800,
        storage_driver: 'private_fs',
        ruta_privada: 'recursos/protocolo-vap-test/1.0.0/secreto.pdf',
      },
    ],
    ofertas: [
      {
        codigo: 'OF-PREV',
        disponibilidad_comercial: 'preventa',
        es_gratuita: false,
        precio_cop: 45000,
        version_scope: 'minor_updates',
      },
      {
        codigo: 'OF-MAIN',
        disponibilidad_comercial: 'disponible',
        es_gratuita: false,
        precio_cop: 55000,
        moneda: 'COP',
        version_scope: 'minor_updates',
      },
    ],
  });

  assert.equal(readyGuide.presentacion, 'descargable');
  assert.equal(readyGuide.adquirible, true);
  assert.equal(readyGuide.estadoDisponibilidadVisible, 'disponible');
  assert.equal(readyGuide.condicionAcceso, 'pago');
  assert.equal(readyGuide.precioCop, 55000);
  assert.equal(readyGuide.ofertas.length, 1, 'La oferta preventa no debe exponerse al catálogo público V1');
  assert.equal(JSON.stringify(readyGuide).includes('recursos/protocolo-vap-test'), false, 'Nunca exponer ruta_privada');
  assert.equal(readyGuide.activosResumen[0].assetKey, 'vap-pdf-100');

  const unreadyGuide = projectPublicResource({
    recurso: {
      documentId: 'rec_2',
      slug: 'ep-guia-sin-binario',
      titulo: 'Guía sin PDF aún',
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      estado_editorial: 'publicado',
      estado_produccion: 'en_revision_tecnica',
      momentos_necesidad: null,
      contextos_uso: [],
      objetivos_aplicacion_json: null,
      marca: { slug: 'espacios_plus', nombre: 'Espacios Plus' },
    },
    versionVigente: null,
    activos: [],
    ofertas: [
      {
        codigo: 'OF-PAUSED',
        disponibilidad_comercial: 'pausada',
        es_gratuita: true,
        version_scope: 'minor_updates',
      },
    ],
  });

  assert.equal(unreadyGuide.adquirible, false);
  assert.equal(unreadyGuide.estadoDisponibilidadVisible, 'en_preparacion');
  assert.equal(unreadyGuide.condicionAcceso, 'en_preparacion');
  assert.deepEqual(unreadyGuide.momentosNecesidad, []);
  assert.deepEqual(unreadyGuide.contextosUso, []);
  assert.deepEqual(unreadyGuide.objetivosAplicacion, []);

  const facets = buildCatalogFacets([readyGuide, unreadyGuide]);
  assert.equal(facets.momentos.length, 1, 'No debe inventar momentos para registros vacíos');
  assert.equal(facets.contextos.length, 1);
  assert.equal(facets.objetivos.length, 1);

  const byMomento = filterPublicResources([readyGuide, unreadyGuide], { momento: 'aplicar' });
  assert.deepEqual(byMomento.map((x) => x.slug), ['protocolo-vap-test']);

  const byDisponible = filterPublicResources([readyGuide, unreadyGuide], { disponibilidad: 'disponible' });
  assert.deepEqual(byDisponible.map((x) => x.slug), ['protocolo-vap-test']);

  assert.equal(classifyResourcePresentation('curso'), 'academico');
  assert.equal(classifyResourcePresentation('taller'), 'evento');
  assert.equal(classifyResourcePresentation('plano'), 'descargable');
});

test('KH-04.5: kh-collections-core valida nombres, propiedad por subject_key y no concede derechos', () => {
  assert.equal(slugifyCollectionName('Protocolos Finca 2026!'), 'protocolos-finca-2026');
  assert.equal(validateCollectionName('a').ok, false);
  assert.equal(validateCollectionName('Favoritos').ok, false, 'Slug reservados deben protegerse');
  assert.equal(validateCollectionName('Carpintería taller').ok, true);
  assert.equal(FAVORITES_COLLECTION_SLUG, 'favoritos');

  assert.equal(validateCollectionOwnership({ subject_key: 'subj_1' }, 'subj_1'), true);
  assert.equal(validateCollectionOwnership({ subject_key: 'subj_1' }, 'subj_2'), false);
  assert.equal(validateCollectionOwnership(null, 'subj_1'), false);

  const serialized = serializeUserCollection({
    documentId: 'col_1',
    nombre: 'Mis guías',
    slug: 'mis-guias',
    es_favoritos: false,
    recursos: [{ documentId: 'r1', slug: 'g1', titulo: 'Guía 1', tipo_recurso: 'guia', modalidad_entrega: 'descargable' }],
  });
  assert.equal(serialized.recursos.length, 1);
  assert.equal(serialized.recursos[0].slug, 'g1');

  const coleccionesApiSource = fs.readFileSync(join(appRoot, 'src/pages/api/mi-biblioteca/colecciones.ts'), 'utf8');
  assert.equal(coleccionesApiSource.includes('concesiones-acceso'), false, 'Colecciones no puede tocar AccessGrant');
  assert.equal(coleccionesApiSource.includes("'matriculas'"), false, 'Colecciones no puede crear matrículas');
});

test('KH-04.2/04.3: los guardrails de la ficha viven en los paneles que se renderizan, y /mis-cursos y QR ADR-004 cumplen', () => {
  // Un guardrail solo protege si está en el código que llega al navegador. La ficha se compone de los
  // paneles de /p/[slug], así que aquí se auditan ellos: antes las aserciones apuntaban a un
  // componente que ninguna página importa y que por tanto no defendía nada.
  const contents = fs.readFileSync(join(appRoot, 'src/components/recurso/ResourceContents.astro'), 'utf8');
  assert.ok(contents.includes('!isDownloadable'), 'Descargables no deben mostrar temario ficticio');

  const acceso = fs.readFileSync(join(appRoot, 'src/components/recurso/ResourceAccessPanel.astro'), 'utf8');
  assert.ok(acceso.includes('recurso.adquirible ?'), 'Botón adquirir debe estar condicionado a release_readiness');

  const colecciones = fs.readFileSync(join(appRoot, 'src/components/recurso/ResourceCollectionsPanel.astro'), 'utf8');
  assert.ok(colecciones.includes('toggle-favorite-btn'));
  assert.ok(colecciones.includes('/mi-aprendizaje?vista=colecciones'));

  const importadores = archivosDe('src').filter((rel) => /AdaptiveResourceDetail/.test(fs.readFileSync(join(appRoot, rel), 'utf8')));
  assert.deepEqual(importadores, [], 'la ficha no puede volver a apoyarse en un componente muerto');

  const librarySource = fs.readFileSync(join(appRoot, 'src/pages/mi-aprendizaje/index.astro'), 'utf8');
  assert.ok(librarySource.includes('actualizacionDisponible'));
  assert.ok(librarySource.includes('Historial / revocados / expirados'));
  assert.ok(librarySource.includes('no otorga acceso ni descarga protegida'));

  const misCursosSource = fs.readFileSync(join(appRoot, 'src/pages/mis-cursos.astro'), 'utf8');
  assert.ok(misCursosSource.includes('/mi-aprendizaje'));

  const qrGoSource = fs.readFileSync(join(appRoot, 'src/pages/go/[slug].astro'), 'utf8');
  assert.ok(qrGoSource.includes('origen=qr'));
});
