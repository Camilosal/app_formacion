import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGradebookRows, parseCourseMarkdown } from '../src/lib/curso-markdown-importer.mjs';

test('parseCourseMarkdown parsea módulos, lecciones, videos, checklists, quizzes y referencias', () => {
  const md = `
## Módulo 1: Preparación del Terreno
Fundamentos iniciales del sistema.

### Lección 1: Diagnóstico en campo (15 min) [preview]
Observa el drenaje y la pendiente antes de instalar líneas.

Video (Recorrido inicial): https://www.youtube.com/watch?v=dQw4w9WgXcQ

- [ ] Medir pendiente promedio
- [ ] Identificar punto de toma de agua

:::quiz Verificación rápida
Minimo: 80
P: ¿Qué variable define la presión estática?
- ( ) Color de manguera
- (*) Diferencia de altura
Explicación: Cada 10 metros verticales equivalen aproximadamente a 1 bar.
:::

Referencia: Nota técnica de suelos | https://camilosaldarriaga.com/suelos | jardin_digital | Guía complementaria
`;

  const res = parseCourseMarkdown(md, 'riego-ladera');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.stats.modulosCount, 1);
    assert.equal(res.stats.leccionesCount, 1);
    assert.equal(res.stats.bloquesCount, 5);
    assert.equal(res.modulos[0].titulo, 'Preparación del Terreno');
    assert.equal(res.modulos[0].descripcion, 'Fundamentos iniciales del sistema.');

    const lec = res.modulos[0].lecciones[0];
    assert.equal(lec.titulo, 'Diagnóstico en campo');
    assert.equal(lec.duracion_minutos, 15);
    assert.equal(lec.es_preview_gratis, true);
    assert.equal(lec.slug, 'riego-ladera-diagnostico-en-campo');
    assert.equal(lec.bloques[0].__component, 'leccion.texto-enriquecido');
    assert.equal(lec.bloques[1].__component, 'leccion.video-externo');
    assert.equal(lec.bloques[1].video_id, 'dQw4w9WgXcQ');
    assert.equal(lec.bloques[2].__component, 'leccion.checklist');
    assert.deepEqual(lec.bloques[2].items_json, [
      'Medir pendiente promedio',
      'Identificar punto de toma de agua',
    ]);
    assert.equal(lec.bloques[3].__component, 'leccion.quiz');
    assert.equal(lec.bloques[3].puntaje_minimo, 80);
    assert.equal(lec.bloques[3].preguntas_json[0].correcta, 1);
    assert.equal(lec.bloques[4].__component, 'leccion.referencia-externa');
    assert.equal(lec.bloques[4].fuente, 'jardin_digital');
  }
});

test('parseCourseMarkdown rechaza markdown vacío o sin estructura de módulos/lecciones', () => {
  assert.equal(parseCourseMarkdown('').ok, false);
  assert.equal(parseCourseMarkdown('Solo texto plano sin encabezados').ok, false);
  assert.equal(parseCourseMarkdown('## Módulo sin lecciones').ok, false);
});

test('buildGradebookRows agrega progreso, quiz, entregas y elegibilidad de certificado', () => {
  const out = buildGradebookRows({
    totalLecciones: 4,
    reglasCertificado: {
      minProgresoPct: 80,
      requiereAsistencia: true,
      requierePracticaAprobada: true,
    },
    matriculas: [
      {
        documentId: 'mat_1',
        codigo: 'MAT-001',
        estado: 'activa',
        progreso_pct: 100,
        asistencia_confirmada_at: '2026-11-20T10:00:00Z',
        estudiante: { nombre: 'Ana Rojas', email: 'ana@example.com' },
        edicion: { documentId: 'ed_1', codigo: 'MELI-2026-11' },
        entregas: [{ documentId: 'e_1', estado_revision: 'aprobada' }],
        certificado: null,
      },
      {
        documentId: 'mat_2',
        codigo: 'MAT-002',
        estado: 'activa',
        progreso_pct: 50,
        asistencia_confirmada_at: null,
        estudiante: { nombre: 'Luis Mora', email: 'luis@example.com' },
        edicion: { documentId: 'ed_1', codigo: 'MELI-2026-11' },
        entregas: [{ documentId: 'e_2', estado_revision: 'pendiente' }],
        certificado: null,
      },
    ],
    progresos: [
      { matricula: { documentId: 'mat_1' }, estado: 'completada', leccion: { documentId: 'l1' }, puntaje_quiz: 90 },
      { matricula: { documentId: 'mat_1' }, estado: 'completada', leccion: { documentId: 'l2' }, puntaje_quiz: 100 },
      { matricula: { documentId: 'mat_2' }, estado: 'completada', leccion: { documentId: 'l1' }, puntaje_quiz: 65 },
    ],
  });

  assert.equal(out.stats.totalMatriculas, 2);
  assert.equal(out.stats.progresoPromedio, 75);
  assert.equal(out.stats.entregasPendientesCount, 1);
  assert.equal(out.stats.elegiblesSinCertificado, 1);
  assert.equal(out.stats.certificadosEmitidos, 0);

  assert.equal(out.rows[0].eligible, true);
  assert.equal(out.rows[0].mejorQuizScore, 100);
  assert.equal(out.rows[0].completadasCount, 2);

  assert.equal(out.rows[1].eligible, false);
  assert.equal(out.rows[1].missingReasons.length, 3);
});
