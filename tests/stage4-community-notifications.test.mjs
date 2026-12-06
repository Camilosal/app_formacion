import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  COMUNIDAD_TABS,
  normalizeDirectoryOptInInput,
  projectDirectoryCard,
  projectEncuentroCard,
  resolveActiveComunidadTab,
} from '../src/lib/comunidad-tabs-core.mjs';
import { buildFormacionNotificationTemplate } from '../src/lib/correo-templates-core.mjs';
import {
  findPendingFollowupReminders,
  findUpcomingEditionReminders,
} from '../src/lib/recordatorios-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');

test('Etapa 4: correo-templates-core construye correos nativos sin n8n para entregas, insignias y recordatorios', () => {
  const skipped = buildFormacionNotificationTemplate({
    eventType: 'entrega.revisada',
    data: { nombre: 'Ana' },
  });
  assert.equal(skipped.skip, true);

  const aprobada = buildFormacionNotificationTemplate({
    eventType: 'entrega.revisada',
    data: {
      email: 'ana@example.com',
      nombre: 'Ana',
      estadoRevision: 'aprobada',
      leccionTitulo: 'Ración inicial',
      feedbackInstructor: 'Excelente medición en galpón.',
      programaSlug: 'curso-biocorral',
    },
  });
  assert.equal(aprobada.skip, false);
  if (!aprobada.skip) {
    assert.match(aprobada.subject, /Entrega práctica aprobada/);
    assert.match(aprobada.paragraphs[1], /Excelente medición/);
    assert.equal(aprobada.ctaUrl, 'https://formacion.iwage.co/mi-aprendizaje/proyectos');
  }

  const insignia = buildFormacionNotificationTemplate({
    eventType: 'insignia.emitida',
    data: {
      email: 'ana@example.com',
      nombre: 'Ana',
      nombreInsignia: 'Formulador BioCorral',
      codigoVerificacion: 'IWAGE-VER-ABC123',
    },
  });
  assert.equal(insignia.skip, false);
  if (!insignia.skip) {
    assert.match(insignia.subject, /Formulador BioCorral/);
    assert.match(insignia.ctaUrl, /\/mi-aprendizaje\/proyectos#insignias$/);
  }

  const rem24 = buildFormacionNotificationTemplate({
    eventType: 'encuentro.recordatorio_24h',
    data: {
      email: 'ana@example.com',
      nombre: 'Ana',
      edicionTitulo: 'Día de Campo BioCorral',
      ubicacion: 'Ibagué - Granja Iwagé',
    },
  });
  assert.equal(rem24.skip, false);
  if (!rem24.skip) {
    assert.match(rem24.subject, /Recordatorio \(24 h\)/);
    assert.equal(rem24.ctaUrl, 'https://formacion.iwage.co/mi-aprendizaje/agenda');
  }

  const follow = buildFormacionNotificationTemplate({
    eventType: 'seguimiento.recordatorio',
    data: {
      email: 'ana@example.com',
      nombre: 'Ana',
      proyectoTitulo: 'Galpón piloto',
      dia: 30,
    },
  });
  assert.equal(follow.skip, false);
  if (!follow.skip) {
    assert.match(follow.subject, /30 días/);
    assert.equal(follow.ctaUrl, 'https://formacion.iwage.co/mi-aprendizaje/proyectos');
  }
});

test('Etapa 4: recordatorios-core detecta encuentros en próximas 26h y seguimientos 30/60/90d pendientes', () => {
  const now = new Date('2026-12-06T12:00:00Z');

  const edReminders = findUpcomingEditionReminders({
    now,
    windowHours: 26,
    ediciones: [
      {
        documentId: 'ed-soon',
        estado: 'abierta',
        titulo: 'Taller mañana',
        fecha_inicio: '2026-12-07T09:00:00Z',
        modalidad: 'presencial',
        ubicacion_o_url: 'Sede Ibagué',
        matriculas: [
          { documentId: 'mat-1', estado: 'activa', estudiante: { email: 'carlos@example.com', nombre: 'Carlos' } },
          { documentId: 'mat-2', estado: 'cancelada', estudiante: { email: 'x@example.com', nombre: 'X' } },
        ],
      },
      {
        documentId: 'ed-far',
        estado: 'abierta',
        titulo: 'Taller próximo mes',
        fecha_inicio: '2026-12-28T09:00:00Z',
        matriculas: [{ documentId: 'mat-3', estado: 'activa', estudiante: { email: 'lu@example.com', nombre: 'Lu' } }],
      },
    ],
  });
  assert.equal(edReminders.length, 1);
  assert.equal(edReminders[0].eventId, 'rem24h_ed-soon_mat-1');

  const followReminders = findPendingFollowupReminders({
    now,
    graceDays: 10,
    proyectos: [
      {
        documentId: 'pry-30d',
        estado: 'activo',
        titulo: 'Meliponario 1',
        fecha_inicio: '2026-11-04T10:00:00Z', // ~32 días atrás
        seguimiento_dias_json: [30, 60, 90],
        seguimiento_checks_json: [],
        estudiante: { email: 'elena@example.com', nombre: 'Elena' },
      },
      {
        documentId: 'pry-done',
        estado: 'activo',
        titulo: 'Meliponario 2',
        fecha_inicio: '2026-11-04T10:00:00Z',
        seguimiento_dias_json: [30, 60, 90],
        seguimiento_checks_json: [{ dia: 30 }],
        estudiante: { email: 'pedro@example.com', nombre: 'Pedro' },
      },
    ],
  });
  assert.equal(followReminders.length, 1);
  assert.equal(followReminders[0].eventId, 'followup_pry-30d_d30');
  assert.equal(followReminders[0].data.dia, 30);
});

test('Etapa 4: comunidad-tabs-core gestiona 3 pestañas, acoplamiento Reservas y Directorio opt-in sin PII', () => {
  assert.deepEqual(COMUNIDAD_TABS, ['encuentros', 'clinica', 'directorio']);
  assert.equal(resolveActiveComunidadTab({}), 'encuentros');
  assert.equal(resolveActiveComunidadTab({ tipoParam: 'pregunta' }), 'clinica');
  assert.equal(resolveActiveComunidadTab({ tabParam: 'vitrina' }), 'encuentros');

  const encuentro = projectEncuentroCard(
    {
      documentId: 'ed-1',
      codigo: 'ED-01',
      titulo: 'Día de campo BioCorral',
      estado: 'abierta',
      modalidad: 'presencial',
      fecha_inicio: '2026-12-20T09:00:00Z',
      cupo_maximo: 15,
      reservas_recurso_slug: 'dia-campo-biocorral',
      recurso: { slug: 'biocorral-campo' },
      matriculas: [{ estado: 'activa' }],
    },
    { reservasPublicUrl: 'https://reservas.iwage.co', prioritySeatUnlocked: true },
  );
  assert.equal(encuentro.externalBooking, true);
  assert.equal(encuentro.actionUrl, 'https://reservas.iwage.co/reservar/dia-campo-biocorral');
  assert.equal(encuentro.cuposDisponibles, 14);
  assert.equal(encuentro.prioritySeatUnlocked, true);

  const badDir = normalizeDirectoryOptInInput({ optIn: true, region: 'X', verticales: [] });
  assert.equal(badDir.ok, false);

  const okDir = normalizeDirectoryOptInInput(
    {
      optIn: true,
      aliasPublico: 'Laura P. laura@correo.com',
      region: 'Ibagué, Tolima',
      verticales: ['meliponas', 'invalida'],
      intereses: 'Contacto: laura@correo.com para intercambio',
    },
    'Laura',
  );
  assert.equal(okDir.ok, true);
  if (okDir.ok) {
    assert.doesNotMatch(okDir.profile.aliasPublico, /@/);
    assert.doesNotMatch(okDir.profile.intereses, /laura@correo\.com/);
    const card = projectDirectoryCard({ metadata: { directorio_territorial: okDir.profile } });
    assert.ok(card);
    assert.equal(card?.region, 'Ibagué, Tolima');
    assert.equal(card?.verticales[0].label, 'Meliponicultura');
  }

  const revokedDir = normalizeDirectoryOptInInput({ optIn: false }, 'Laura');
  assert.equal(revokedDir.ok, true);
  if (revokedDir.ok) {
    assert.equal(projectDirectoryCard({ metadata: { directorio_territorial: revokedDir.profile } }), null);
  }
});

test('Etapa 4: notificar.ts opera por SMTP nativo sin n8n y recordatorios.ts valida secreto interno', () => {
  const notificarTs = read('src/lib/notificar.ts');
  assert.doesNotMatch(notificarTs, /N8N_FORMACION_WEBHOOK_URL/);
  assert.match(notificarTs, /sendFormacionTransactionalEmail/);

  const recordatoriosApi = read('src/pages/api/internal/recordatorios.ts');
  assert.match(recordatoriosApi, /timingSafeEqual/);
  assert.match(recordatoriosApi, /FORMACION_INTERNAL_CRON_SECRET|FORMACION_CACHE_SECRET/);

  const comunidadCore = read('src/lib/comunidad-tabs-core.mjs');
  assert.match(comunidadCore, /Agenda de Encuentros/);
  assert.doesNotMatch(comunidadCore, /Vitrina de Casos Reales/);
  assert.match(comunidadCore, /Clínica de Campo SOS/);
  assert.match(comunidadCore, /Directorio Territorial/);

  const comunidadPage = read('src/pages/comunidad/index.astro');
  assert.match(comunidadPage, /COMUNIDAD_TAB_META\.map/);
  assert.match(comunidadPage, /Astro\.redirect\('\/portafolio', 302\)/);
  assert.match(comunidadPage, /Explorar Portafolio Abierto/);
  assert.match(comunidadPage, /activeTab === 'encuentros'/);
  assert.doesNotMatch(comunidadPage, /activeTab === 'vitrina'/);
  assert.match(comunidadPage, /activeTab === 'clinica'/);
  assert.match(comunidadPage, /activeTab === 'directorio'/);
  assert.match(comunidadPage, /\/api\/comunidad\/directorio/);
});
