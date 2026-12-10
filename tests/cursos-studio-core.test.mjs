import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CATEGORIAS_MARKETPLACE,
  computeReorderSwap,
  normalizeCodigoEdicion,
  normalizeReglasCertificado,
  resolverCodigoOfertaExpediente,
  resolveProgramaCategoria,
  resolveProgramaCover,
  slugifyCurso,
  validateAndBuildEdicionPayload,
  validateAndBuildLeccionPayload,
  validateAndBuildModuloPayload,
  validateAndBuildProgramaPayload,
} from '../src/lib/cursos-studio-core.mjs';

test('slugifyCurso normaliza tildes, eñes y caracteres especiales', () => {
  assert.equal(slugifyCurso('Técnicas de Riego en Ladera & Suelo!'), 'tecnicas-de-riego-en-ladera-suelo');
  assert.equal(slugifyCurso('Año 2026: Caña y Diseño Ñandú'), 'ano-2026-cana-y-diseno-nandu');
  assert.equal(slugifyCurso('   ---Hola Mundo---   '), 'hola-mundo');
});

test('normalizeReglasCertificado limita rango 0-100 y normaliza booleanos', () => {
  assert.deepEqual(normalizeReglasCertificado(), {
    minProgresoPct: 100,
    requiereAsistencia: false,
    requierePracticaAprobada: false,
  });

  assert.deepEqual(
    normalizeReglasCertificado({
      minProgresoPct: 145,
      requiereAsistencia: 1,
      requierePracticaAprobada: true,
    }),
    {
      minProgresoPct: 100,
      requiereAsistencia: true,
      requierePracticaAprobada: true,
    },
  );

  assert.deepEqual(
    normalizeReglasCertificado({
      minProgresoPct: -20,
      requiereAsistencia: false,
      requierePracticaAprobada: '',
    }),
    {
      minProgresoPct: 0,
      requiereAsistencia: false,
      requierePracticaAprobada: false,
    },
  );
});

test('validateAndBuildProgramaPayload valida campos requeridos, pago y reglas de certificado', () => {
  assert.equal(validateAndBuildProgramaPayload({ titulo: 'ab', modalidad: 'curso_asincrono' }).ok, false);
  assert.equal(validateAndBuildProgramaPayload({ titulo: 'Curso Prueba', modalidad: 'invalida' }).ok, false);
  assert.equal(
    validateAndBuildProgramaPayload({
      titulo: 'Taller Pago Sin Precio',
      modalidad: 'taller_presencial',
      requiere_pago: true,
      precio_cop: 0,
    }).ok,
    false,
  );

  const valid = validateAndBuildProgramaPayload({
    titulo: 'Cosecha Sostenible de Miel',
    modalidad: 'taller_presencial',
    nivel: 'intermedio',
    nivel_acceso: 'L5_cohorte',
    requiere_pago: true,
    precio_cop: '185000',
    marcaDocumentId: 'marca_doc_1',
    certificable: true,
    horas_certificadas: '8',
    minProgresoPct: '80',
    requiereAsistencia: true,
    requierePracticaAprobada: false,
    estadoPublicacion: 'draft',
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.publishStatus, 'draft');
    assert.equal(valid.data.slug, 'cosecha-sostenible-de-miel');
    assert.equal(valid.data.precio_cop, 185000);
    assert.equal(valid.data.horas_certificadas, 8);
    assert.equal(valid.data.marca, 'marca_doc_1');
    assert.deepEqual(valid.data.reglas_certificado_json, {
      minProgresoPct: 80,
      requiereAsistencia: true,
      requierePracticaAprobada: false,
    });
  }
});

test('validateAndBuildModuloPayload y validateAndBuildLeccionPayload validan relaciones y duración', () => {
  assert.equal(validateAndBuildModuloPayload({ titulo: 'Mod 1' }, false).ok, false);
  const modOk = validateAndBuildModuloPayload({
    programaDocumentId: 'prog_1',
    titulo: 'Fundamentos del Territorio',
    orden: 2,
  });
  assert.equal(modOk.ok, true);

  assert.equal(validateAndBuildLeccionPayload({ titulo: 'Intro' }, false).ok, false);
  assert.equal(
    validateAndBuildLeccionPayload({ moduloDocumentId: 'mod_1', titulo: 'Clase 1', duracion_minutos: 0 }, false).ok,
    false,
  );
  const lecOk = validateAndBuildLeccionPayload({
    moduloDocumentId: 'mod_1',
    titulo: 'Clase 1: Diagnóstico Inicial',
    duracion_minutos: '15',
    es_preview_gratis: true,
  });
  assert.equal(lecOk.ok, true);
  if (lecOk.ok) {
    assert.equal(lecOk.data.slug, 'clase-1-diagnostico-inicial');
    assert.equal(lecOk.data.duracion_minutos, 15);
    assert.equal(lecOk.data.es_preview_gratis, true);
  }
});

test('computeReorderSwap recalcula orden consecutiva arriba y abajo', () => {
  const items = [
    { documentId: 'a', orden: 1 },
    { documentId: 'b', orden: 2 },
    { documentId: 'c', orden: 3 },
  ];

  assert.deepEqual(computeReorderSwap(items, 'a', 'up'), []);
  assert.deepEqual(computeReorderSwap(items, 'c', 'down'), []);

  assert.deepEqual(computeReorderSwap(items, 'b', 'up'), [
    { documentId: 'b', orden: 1 },
    { documentId: 'a', orden: 2 },
  ]);

  assert.deepEqual(computeReorderSwap(items, 'a', 'down'), [
    { documentId: 'b', orden: 1 },
    { documentId: 'a', orden: 2 },
  ]);
});

test('normalizeCodigoEdicion y validateAndBuildEdicionPayload validan ediciones y fechas', () => {
  assert.equal(normalizeCodigoEdicion(' meli 2026 ñ1 '), 'MELI-2026-N1');

  assert.equal(validateAndBuildEdicionPayload({ codigo: 'AB', programaDocumentId: 'p1' }, false).ok, false);
  assert.equal(validateAndBuildEdicionPayload({ codigo: 'MELI-2026', programaDocumentId: '' }, false).ok, false);
  assert.equal(
    validateAndBuildEdicionPayload({ codigo: 'MELI-2026', programaDocumentId: 'p1', cupo_maximo: 0 }, false).ok,
    false,
  );
  assert.equal(
    validateAndBuildEdicionPayload({
      codigo: 'MELI-2026',
      programaDocumentId: 'p1',
      fecha_inicio: '2026-12-10T09:00',
      fecha_fin: '2026-12-09T09:00',
    }).ok,
    false,
  );

  const valid = validateAndBuildEdicionPayload({
    codigo: 'meli-2026-12',
    titulo: 'Cohorte Diciembre',
    programaDocumentId: 'prog_1',
    fecha_inicio: '2026-12-10T08:00',
    fecha_fin: '2026-12-10T16:00',
    horario_texto: '8:00 a.m. - 4:00 p.m.',
    ubicacion_o_url: 'Finca Iwagé',
    cupo_maximo: '15',
    instructor_nombre: 'Camilo Saldarriaga',
    reservas_recurso_slug: 'Taller Meliponas Diciembre',
    estado: 'abierta',
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.codigo, 'MELI-2026-12');
    assert.equal(valid.data.cupo_maximo, 15);
    assert.equal(valid.data.reservas_recurso_slug, 'taller-meliponas-diciembre');
    assert.equal(valid.data.programa, 'prog_1');
  }
});

test('resolveProgramaCategoria clasifica programas en las 6 categorías del Marketplace y respeta override explícito', () => {
  assert.equal(CATEGORIAS_MARKETPLACE.length, 6);

  assert.equal(
    resolveProgramaCategoria({
      slug: 'mp-kit-edge-computing-rural-esp32',
      titulo: 'Kit Edge Computing Rural (ESP32)',
      marca: { slug: 'marca_personal' },
    }).slug,
    'tecnologia-ia-sistemas',
  );

  assert.equal(
    resolveProgramaCategoria({
      slug: 'mp-pack-planos-mobiliario-airbnb',
      titulo: 'Pack de Planos & Despiece de Mobiliario Multifuncional',
      marca: { slug: 'marca_personal' },
    }).slug,
    'arquitectura-mobiliario-espacios',
  );

  assert.equal(
    resolveProgramaCategoria({
      slug: 'mp-modelo-financiero-granja-rural',
      titulo: 'Modelo Financiero Biológicamente Honesto para Granjas Rurales',
      marca: { slug: 'marca_personal' },
    }).slug,
    'tierras-finanzas-gestion-rural',
  );

  assert.equal(
    resolveProgramaCategoria({
      slug: 'cafe-cata-calibracion-taza',
      titulo: 'Taller de Catación Sensorial',
      marca: { slug: 'iwage_cafe' },
    }).slug,
    'cafe-gastronomia-origen',
  );

  assert.equal(
    resolveProgramaCategoria({
      slug: 'taller-meliponicultura-basica',
      titulo: 'Meliponicultura básica',
      marca: { slug: 'iwage_granja' },
    }).slug,
    'agroecologia-meliponicultura',
  );

  // Override manual guardado en reglas_certificado_json.categoriaSlug
  assert.equal(
    resolveProgramaCategoria({
      slug: 'taller-meliponicultura-basica',
      titulo: 'Meliponicultura básica',
      marca: { slug: 'iwage_granja' },
      reglas_certificado_json: { minProgresoPct: 100, categoriaSlug: 'turismo-hospitalidad-naturaleza' },
    }).slug,
    'turismo-hospitalidad-naturaleza',
  );

  const built = validateAndBuildProgramaPayload({
    titulo: 'Taller con categoría manual',
    modalidad: 'curso_asincrono',
    categoriaSlug: 'tecnologia-ia-sistemas',
  });
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.equal(built.data.reglas_certificado_json.categoriaSlug, 'tecnologia-ia-sistemas');
  }
});

test('resolveProgramaCover prioriza portada subida y resuelve fallback por tema/marca', () => {
  assert.equal(
    resolveProgramaCover({
      slug: 'nat-bosque',
      portada: { url: '/uploads/bosque_custom.webp' },
    }),
    '/uploads/bosque_custom.webp',
  );

  assert.equal(
    resolveProgramaCover({
      slug: 'nat-diseno-experiencias-bosque-niebla',
      titulo: 'Taller de Diseño de Experiencias Sensoriales en Bosque de Niebla',
      marca: { slug: 'iwage_naturaleza' },
    }),
    '/images/cursos/hero-naturaleza.webp',
  );

  assert.equal(
    resolveProgramaCover({
      slug: 'mp-pack-planos-mobiliario-airbnb',
      titulo: 'Pack de Planos & Despiece de Mobiliario Multifuncional',
      marca: { slug: 'marca_personal' },
    }),
    '/images/cursos/card-mobiliario.webp',
  );

  assert.equal(
    resolveProgramaCover({
      slug: 'cafe-cata-calibracion-taza',
      titulo: 'Taller de Catación Sensorial',
      marca: { slug: 'iwage_cafe' },
    }),
    '/images/cursos/hero-cafe.webp',
  );

  assert.equal(
    resolveProgramaCover({
      slug: 'edge-computing-granja',
      titulo: 'Sensores ESP32 para granjas rurales',
      marca: { slug: 'iwage_granja' },
    }),
    '/images/cursos/frente-investigacion.webp',
  );
});

test('resolverCodigoOfertaExpediente reconecta la oferta huérfana y no rompe unicidad', () => {
  // Sin ofertas previas, el codigo canonico es el sufijo 1 y hay que crearlo.
  assert.deepEqual(resolverCodigoOfertaExpediente('guia-fuente', []), {
    codigo: 'OF-guia-fuente-1',
    reusarDocumentId: null,
  });

  // El expediente se borro fuera de la app y su oferta sigue ocupando el codigo:
  // se reconecta esa fila en vez de lanzar el 400 de unicidad de Strapi.
  assert.deepEqual(
    resolverCodigoOfertaExpediente('guia-fuente', [
      { documentId: 'of-hurfana', codigo: 'OF-guia-fuente-1', recurso: null },
    ]),
    { codigo: 'OF-guia-fuente-1', reusarDocumentId: 'of-hurfana' },
  );

  // La -1 esta viva en otro recurso: se busca el siguiente sufijo libre.
  assert.deepEqual(
    resolverCodigoOfertaExpediente('guia-fuente', [
      { documentId: 'of-viva', codigo: 'OF-guia-fuente-1', recurso: { documentId: 'rec-otro' } },
    ]),
    { codigo: 'OF-guia-fuente-2', reusarDocumentId: null },
  );

  // Entre una viva y una hurfana, gana la hurfana de menor sufijo.
  assert.deepEqual(
    resolverCodigoOfertaExpediente('guia-fuente', [
      { documentId: 'of-viva', codigo: 'OF-guia-fuente-1', recurso: { documentId: 'rec-otro' } },
      { documentId: 'of-hurfana', codigo: 'OF-guia-fuente-2', recurso: {} },
    ]),
    { codigo: 'OF-guia-fuente-2', reusarDocumentId: 'of-hurfana' },
  );

  // El codigo nunca supera los 60 caracteres que admite el campo.
  const largo = resolverCodigoOfertaExpediente('x'.repeat(80), []);
  assert.ok(largo.codigo.length <= 60, `codigo demasiado largo: ${largo.codigo.length}`);
});
