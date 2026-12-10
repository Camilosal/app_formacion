import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RESOURCE_DETAIL_TABS,
  groupResourceClinicThreads,
  projectResourceRealCases,
  resolveActiveResourceDetailTab,
} from '../src/lib/resource-community-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('resolveActiveResourceDetailTab resuelve pestañas válidas y cae en resumen', () => {
  assert.deepEqual(RESOURCE_DETAIL_TABS, ['resumen', 'casos', 'clinica']);
  assert.equal(resolveActiveResourceDetailTab('casos'), 'casos');
  assert.equal(resolveActiveResourceDetailTab('clinica'), 'clinica');
  assert.equal(resolveActiveResourceDetailTab('resumen'), 'resumen');
  assert.equal(resolveActiveResourceDetailTab('otra'), 'resumen');
  assert.equal(resolveActiveResourceDetailTab(''), 'resumen');
});

test('groupResourceClinicThreads agrupa preguntas y respuestas, excluye revocadas y marca equipo/mentores', () => {
  const summary = groupResourceClinicThreads([
    {
      codigo: 'COM-Q1',
      tipo: 'pregunta',
      rol_participante: 'aprendiz',
      autor_alias_publico: 'Carlos',
      contenido_md: '¿Qué calibre de malla funciona mejor?',
      estado_moderacion: 'resuelta',
      consentimiento_publicacion_at: '2026-12-01T10:00:00.000Z',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      codigo: 'COM-R2',
      tipo: 'aporte',
      rol_participante: 'mediador',
      autor_alias_publico: 'Equipo BioCorral',
      contenido_md: 'Recomendamos malla hexagonal calibre 19.',
      estado_moderacion: 'publicada',
      consentimiento_publicacion_at: '2026-12-01T12:00:00.000Z',
      parent_contribucion: { codigo: 'COM-Q1' },
      createdAt: '2026-12-01T12:00:00.000Z',
    },
    {
      codigo: 'COM-R1',
      tipo: 'aporte',
      rol_participante: 'aprendiz',
      autor_alias_publico: 'Lucía',
      contenido_md: 'A mí me funcionó bien la de 1 pulgada.',
      estado_moderacion: 'publicada',
      consentimiento_publicacion_at: '2026-12-01T11:00:00.000Z',
      parent_contribucion: { codigo: 'COM-Q1' },
      createdAt: '2026-12-01T11:00:00.000Z',
    },
    {
      codigo: 'COM-REV',
      tipo: 'pregunta',
      rol_participante: 'aprendiz',
      autor_alias_publico: 'Oculto',
      contenido_md: 'Aporte con consentimiento revocado',
      estado_moderacion: 'publicada',
      consentimiento_publicacion_at: '2026-12-01T08:00:00.000Z',
      consentimiento_revocado_at: '2026-12-01T09:00:00.000Z',
      createdAt: '2026-12-01T08:00:00.000Z',
    },
  ]);

  assert.equal(summary.totalContributions, 3);
  assert.equal(summary.resolvedCount, 1);
  assert.equal(summary.threads.length, 1);
  assert.equal(summary.threads[0].codigo, 'COM-Q1');
  assert.equal(summary.threads[0].respuestas.length, 2);
  // Orden cronológico en respuestas: R1 (11:00) antes que R2 (12:00)
  assert.equal(summary.threads[0].respuestas[0].codigo, 'COM-R1');
  assert.equal(summary.threads[0].respuestas[0].esRespuestaEquipo, false);
  assert.equal(summary.threads[0].respuestas[1].codigo, 'COM-R2');
  assert.equal(summary.threads[0].respuestas[1].esRespuestaEquipo, true);
});

test('projectResourceRealCases filtra por programa/recurso, protege privacidad y prioriza destacados', () => {
  const entregas = [
    {
      documentId: 'ent-normal',
      estado_revision: 'aprobada',
      privacidad: 'publicable_autorizada',
      consentimiento_publicacion_at: '2026-12-05T10:00:00.000Z',
      evidencia_texto: 'Instalación completa de comederos.',
      rubrica_evaluacion_json: { promedio: 3.4, casoDestacado: false },
      matricula: {
        estudiante: { nombre: 'Ana' },
        programa: { documentId: 'prog-1', slug: 'avicultura', titulo: 'Avicultura' },
      },
    },
    {
      documentId: 'ent-dest',
      estado_revision: 'aprobada',
      privacidad: 'compartible_anonimizada',
      consentimiento_publicacion_at: '2026-12-02T10:00:00.000Z',
      evidencia_texto: 'Reducción de desperdicio en 35%.',
      rubrica_evaluacion_json: { promedio: 3.9, casoDestacado: true },
      matricula: {
        estudiante: { nombre: 'Luis' },
        programa: { documentId: 'prog-1', slug: 'avicultura', titulo: 'Avicultura' },
      },
    },
    {
      documentId: 'ent-privada',
      estado_revision: 'aprobada',
      privacidad: 'privada_titular',
      matricula: {
        estudiante: { nombre: 'Secreto' },
        programa: { documentId: 'prog-1', slug: 'avicultura', titulo: 'Avicultura' },
      },
    },
    {
      documentId: 'ent-otro-curso',
      estado_revision: 'aprobada',
      privacidad: 'publicable_autorizada',
      matricula: {
        estudiante: { nombre: 'Otro' },
        programa: { documentId: 'prog-2', slug: 'carpinteria', titulo: 'Carpintería' },
      },
    },
  ];

  const cases = projectResourceRealCases(entregas, {
    programaDocId: 'prog-1',
    programaSlug: 'avicultura',
    recursoSlug: 'avicultura',
  });

  assert.deepEqual(
    cases.map((c) => c.documentId),
    ['ent-dest', 'ent-normal'],
  );
  assert.equal(cases[0].destacado, true);
});

test('Contratos UI de pestañas Proyectos y Clínica en ficha de recurso /p/[slug]', () => {
  const page = read('src/pages/p/[slug].astro');
  // HU-03-02 · la interfaz vigente es la píldora de main, pero la genera <Tabs variante="pildora">:
  // el gancho data-ficha-tab y el aria-controls salen de `atributo` y de los items declarados aquí, no
  // de literales de la página. El teclado lo audita ui-estados-overlays sobre la primitiva, única dueña.
  assert.match(page, /<Tabs\b[\s\S]*?grupo="ficha"/, 'la ficha declara su grupo de pestañas en la primitiva');
  assert.match(page, /variante="pildora"/, 'la ficha conserva la píldora de la hoja de componentes');
  for (const vista of ['resumen', 'casos', 'clinica']) {
    assert.match(page, new RegExp(`id: '${vista}'`), `el gancho ${vista} que usan las pruebas E2E permanece`);
    assert.match(page, new RegExp(`panel: 'ficha-panel-${vista}'`), `la pestaña ${vista} apunta a su panel: aria-controls resuelve`);
  }
  assert.match(page, /<ResourceCommunityTabs/);

  const comp = read('src/components/recurso/ResourceCommunityTabs.astro');
  assert.match(comp, /Proyectos y casos reales/);
  assert.match(comp, /Clínica de campo: dudas y respuestas/);
  assert.match(comp, /\/portafolio\/\$\{encodeURIComponent\(caso\.documentId\)\}/);
  assert.match(comp, /\/comunidad\?tab=clinica&recurso=/);
  assert.doesNotMatch(comp, /\b(KH-08|EMT|LTEM)\b/);
});
