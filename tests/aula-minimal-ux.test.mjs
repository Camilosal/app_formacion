import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  AULA_OFFLINE_DEBOUNCE_MS,
  buildAulaDraftKey,
  hasPendingEntregaDraft,
  mergeAulaDraftWithServer,
  sanitizeAulaDraftPayload,
} from '../src/lib/aula-offline-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');

test('Etapa 1: aula-offline-core usa debounce de 400 ms, llaves estables y mezcla segura de borradores', () => {
  assert.equal(AULA_OFFLINE_DEBOUNCE_MS, 400);
  assert.equal(
    buildAulaDraftKey({ matriculaId: 'mat-123', leccionId: 'lec-9' }),
    'iwage:aula:draft:mat-123:lec-9',
  );
  assert.equal(buildAulaDraftKey({ matriculaId: 'mat-123', leccionId: '' }), '');

  const sanitized = sanitizeAulaDraftPayload({
    checklist: ['reto:0', 'reto:0', '  ', 'reto:1'],
    checklistDirty: true,
    quizScore: '85',
    entrega: {
      evidenciaTexto: 'Medición de postura realizada.',
      errorObservadoEmt: 'Faltó ventilar por 15 min',
    },
  });
  assert.deepEqual(sanitized.checklist, ['reto:0', 'reto:1']);
  assert.equal(sanitized.quizScore, 85);
  assert.equal(hasPendingEntregaDraft(sanitized.entrega), true);
  assert.equal(hasPendingEntregaDraft({ evidenciaTexto: '   ' }), false);

  const merged = mergeAulaDraftWithServer({
    serverChecklist: ['reto:0'],
    serverEntrega: { evidencia_texto: '' },
    draft: sanitized,
  });
  assert.deepEqual(merged.checklist, ['reto:0', 'reto:1']);
  assert.equal(merged.restoredChecklist, true);
  assert.equal(merged.restoredEntrega, true);
  assert.equal(merged.entrega.evidenciaTexto, 'Medición de postura realizada.');

  const serverWinsWhenClean = mergeAulaDraftWithServer({
    serverChecklist: ['reto:0'],
    serverEntrega: { evidencia_texto: 'Ya enviada al servidor' },
    draft: { checklist: [], checklistDirty: false, entrega: { evidenciaTexto: '' } },
  });
  assert.deepEqual(serverWinsWhenClean.checklist, ['reto:0']);
  assert.equal(serverWinsWhenClean.entrega.evidenciaTexto, 'Ya enviada al servidor');
  assert.equal(serverWinsWhenClean.restoredChecklist, false);
  assert.equal(serverWinsWhenClean.restoredEntrega, false);
});

test('Etapa 1: el Aula usa lienzo centrado con Temario y Copiloto retráctiles, Modo Enfoque y respaldo local', () => {
  const aula = read('src/pages/aula/[programa]/[leccion].astro');
  const css = read('src/styles/components.css');
  const lessonNav = read('src/components/aula/LessonNavigation.astro');

  assert.match(aula, /class="aula-reading-stage/);
  assert.doesNotMatch(aula, /lg:grid-cols-4/, 'se retiró el rail fijo izquierdo en favor de paneles retráctiles');
  assert.match(aula, /id="aula-toggle-syllabus"/);
  assert.match(aula, /id="aula-syllabus-drawer"/);
  assert.match(aula, /id="aula-toggle-copilot"/);
  assert.match(aula, /id="aula-copilot-drawer"/);
  assert.match(aula, /data-focus-mode-toggle/);
  assert.match(aula, /id="aula-offline-status"/);
  assert.match(aula, /AULA_OFFLINE_DEBOUNCE_MS/);
  assert.match(aula, /window\.localStorage\.(getItem|setItem)/);
  assert.match(aula, /data-copilot-prompt=/);
  assert.match(lessonNav, /inDrawer\s*=\s*false/);

  assert.match(css, /\.ui-drawer--left/);
  assert.match(css, /\.aula-reading-stage/);
  assert.match(css, /body\[data-focus-mode="1"\]/);
});

test('Etapa 1: Mi Hub usa divulgación progresiva y cero jerga técnica en páginas de estudiante y públicas', () => {
  const miHub = read('src/pages/mi-aprendizaje/index.astro');
  assert.match(miHub, /Mis accesos \(/);
  assert.match(miHub, /Mis proyectos/);
  assert.match(miHub, /<details[\s\S]*Ver archivos, vigencia y detalles/);
  assert.match(miHub, /actualizacionDisponible/);
  assert.match(miHub, /Historial \/ revocados \/ expirados/);
  assert.match(miHub, /no otorga acceso ni descarga protegida/);
  assert.match(miHub, /PORTAL_LOGOUT_LABEL/);

  const forbiddenJargon =
    /\b(KH-08|KH-09\.2|LTEM|xAPI|EMT|D-04|D-06|D-PED-04|AccessGrant|RAG|White Hat|90-9-1|Tier 6|Tier 8|Capa 1|Capa 2|Capa 4|Capa 5|Capa 6|École 42|V3)\b/;

  const studentAndPublicPages = [
    'src/pages/mi-aprendizaje/index.astro',
    'src/pages/mi-aprendizaje/proyectos.astro',
    'src/pages/comunidad/index.astro',
    'src/pages/verificar/[codigo].astro',
    'src/pages/portafolio/index.astro',
    'src/pages/portafolio/[id].astro',
    'src/pages/r/[slug].astro',
    'src/pages/aula/[programa]/[leccion].astro',
  ];

  for (const rel of studentAndPublicPages) {
    const content = read(rel);
    const match = content.match(forbiddenJargon);
    assert.equal(match, null, `${rel} aún expone jerga técnica visible/textual: ${match?.[0]}`);
  }

  const comunidadCore = read('src/lib/kh-comunidad-core.mjs');
  assert.doesNotMatch(comunidadCore, /\bEMT\b/);

  const asistenteApi = read('src/pages/api/aula/asistente.ts');
  assert.doesNotMatch(asistenteApi, /\(AccessGrant\)|fragmentos en RAG/);
});
