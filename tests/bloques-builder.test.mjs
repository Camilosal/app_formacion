import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractVideoId, validateAndNormalizeBloques } from '../src/lib/bloques-builder-core.mjs';

test('extractVideoId extrae IDs limpios de YouTube, Vimeo, Bunny y Cloudflare Stream', () => {
  assert.deepEqual(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=15s'), {
    proveedor: 'youtube',
    video_id: 'dQw4w9WgXcQ',
  });
  assert.deepEqual(extractVideoId('https://youtu.be/abcDEF12345'), {
    proveedor: 'youtube',
    video_id: 'abcDEF12345',
  });
  assert.deepEqual(extractVideoId('https://youtube.com/shorts/short998877'), {
    proveedor: 'youtube',
    video_id: 'short998877',
  });
  assert.deepEqual(extractVideoId('https://vimeo.com/987654321'), {
    proveedor: 'vimeo',
    video_id: '987654321',
  });
  assert.deepEqual(extractVideoId('https://iframe.mediadelivery.net/embed/12345/abcd-efgh'), {
    proveedor: 'bunny',
    video_id: '12345/abcd-efgh',
  });
  assert.deepEqual(extractVideoId('https://iframe.videodelivery.net/0123456789abcdef0123456789abcdef'), {
    proveedor: 'cloudflare_stream',
    video_id: '0123456789abcdef0123456789abcdef',
  });
});

test('validateAndNormalizeBloques normaliza los 7 tipos de bloques y elimina id interno de Strapi', () => {
  const res = validateAndNormalizeBloques([
    {
      id: 99,
      __component: 'leccion.texto-enriquecido',
      titulo: 'Introducción',
      contenido: 'Contenido técnico de ejemplo.',
    },
    {
      id: 100,
      __component: 'leccion.video-externo',
      titulo: 'Video campo',
      proveedor: 'youtube',
      video_id: 'https://youtu.be/abc123XYZ99',
      duracion_seg: '185',
    },
    {
      id: 101,
      __component: 'leccion.recurso-descargable',
      titulo: 'Guía técnica PDF',
      tipo_archivo: 'pdf',
      requiere_matricula: true,
      archivo: { id: 42, name: 'guia.pdf' },
    },
    {
      id: 102,
      __component: 'leccion.checklist',
      titulo: 'Lista de inspección',
      items_json: [' Revisar altura ', '', 'Revisar presión'],
    },
    {
      id: 103,
      __component: 'leccion.quiz',
      titulo: 'Evaluación',
      puntaje_minimo: 80,
      preguntas_json: [
        {
          pregunta: '¿Qué parámetro medir primero?',
          opciones: ['Humedad', 'Color'],
          correcta: 0,
          explicacion: 'La humedad define el secado.',
        },
      ],
    },
    {
      id: 104,
      __component: 'leccion.campo-10-pasos',
      lesson_key: 'campo-demo',
      purposes_json: ['egg'],
      species_json: ['gallinas'],
      block1_field_question: '¿Cómo medir?',
      block2_learning_benefit: 'Ahorra insumo.',
      block3_plain_explanation: 'Explicación directa.',
      block4_species_stage_example: 'Ejemplo etapa postura.',
      block5_checklist_json: ['Paso 1', 'Paso 2'],
      block6_practice_task: 'Registrar 3 días.',
      block7_practice_module_href: '/registros',
      block8_follow_up_insight_family: 'huevos',
      block9_network_category: 'formacion',
      block10_editorial_meta_json: { version: '1.0.0', sources: ['Manual campo'] },
    },
    {
      id: 105,
      __component: 'leccion.referencia-externa',
      titulo: 'Nota técnica Jardín Digital',
      fuente: 'jardin_digital',
      url: 'https://camilosaldarriaga.com/jardin/riego',
      resumen: 'Lectura complementaria.',
    },
  ]);

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.bloques.length, 7);
    assert.equal('id' in res.bloques[0], false);
    assert.equal(res.bloques[1].video_id, 'abc123XYZ99');
    assert.equal(res.bloques[1].duracion_seg, 185);
    assert.equal(res.bloques[2].archivo, 42);
    assert.deepEqual(res.bloques[3].items_json, ['Revisar altura', 'Revisar presión']);
    assert.equal(res.bloques[4].puntaje_minimo, 80);
    assert.equal(res.bloques[5].block8_follow_up_insight_family, 'huevos');
    assert.equal(res.bloques[6].fuente, 'jardin_digital');
  }
});

test('validateAndNormalizeBloques rechaza entradas inválidas con mensajes claros', () => {
  assert.equal(
    validateAndNormalizeBloques([{ __component: 'leccion.checklist', titulo: 'Vacío', items_json: ['   '] }]).ok,
    false,
  );
  assert.equal(
    validateAndNormalizeBloques([
      {
        __component: 'leccion.quiz',
        titulo: 'Quiz roto',
        preguntas_json: [{ pregunta: '¿?', opciones: ['A', 'B'], correcta: 5 }],
      },
    ]).ok,
    false,
  );
  assert.equal(
    validateAndNormalizeBloques([
      { __component: 'leccion.referencia-externa', titulo: 'Ref', fuente: 'otro', url: 'javascript:alert(1)' },
    ]).ok,
    false,
  );
  assert.equal(
    validateAndNormalizeBloques([
      { __component: 'leccion.recurso-descargable', titulo: 'Traversal', ruta_privada: '../../etc/passwd' },
    ]).ok,
    false,
  );
  assert.equal(
    validateAndNormalizeBloques([
      { __component: 'leccion.recurso-descargable', titulo: 'Privado ok', ruta_privada: 'recursos/guia/1.0.0/archivo.pdf' },
    ]).ok,
    true,
  );
});
