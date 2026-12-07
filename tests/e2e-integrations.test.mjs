import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, describe, test } from 'node:test';

import { signCanonicalRequest } from '../src/lib/hmac.mjs';
import { PEDAGOGICAL_GATE_CRITERIA } from '../src/lib/kh-governance-core.mjs';
import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

describe(
  'E2E integraciones externas (GAP 4): Reservas HMAC, SMTP real, cron recordatorios + Redis y Qdrant',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    let baseUrl;
    let store;
    let reservasRequests;
    let smtpMessages;
    let serverLogs;
    let qdrant;
    let stopServer;
    let cookieHeader;
    let authHeaders;

    // Sondeo a condición con fecha límite: evita carreras de tiempo bajo carga concurrente.
    async function waitFor(cond, ms, step = 50) {
      const deadline = Date.now() + ms;
      while (Date.now() + step <= deadline) {
        if (cond()) return;
        await new Promise((r) => setTimeout(r, step));
      }
    }

    const allGateCriteria = Object.fromEntries(PEDAGOGICAL_GATE_CRITERIA.map((c) => [c.key, true]));

    before(async () => {
      const started = await startIsolatedFormacionServer({ enableSmtp: true });
      baseUrl = started.baseUrl;
      store = started.store;
      reservasRequests = started.reservasRequests;
      smtpMessages = started.smtpMessages;
      serverLogs = started.serverLogs;
      qdrant = started.qdrant;
      stopServer = started.stop;

      const loginRes = await fetch(`${baseUrl}/api/operacion/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: started.adminUser, pass: started.adminPass }),
      });
      assert.equal(loginRes.status, 200);
      cookieHeader = (loginRes.headers.get('set-cookie') || '').split(';')[0];
      authHeaders = { 'Content-Type': 'application/json', Cookie: cookieHeader };
    });

    after(async () => {
      if (stopServer) await stopServer();
    });

    test('E2E Reservas + SMTP: sincronización saliente, rechazo HMAC inválido, webhook access-grant idempotente y correo real', async () => {
      const slug = 'micro-gap4-reservas-smtp';

      const createRes = await fetch(`${baseUrl}/api/operacion/recursos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          slug,
          titulo: 'Protocolo pagado de bioseguridad en granja',
          resumen: 'Recurso pagado para validar sincronización con Reservas y entrega de acceso.',
          tipo_recurso: 'microleccion',
          modalidad_entrega: 'asincrono',
          marcaSlug: 'iwage_granja',
          estado_editorial: 'borrador',
          madurez_tecnica: 'validado',
          licencia_tipo: 'uso_personal_no_redistribuible',
          momento_necesidad: 'aplicar',
          objetivo_aprendizaje: 'Implementar protocolo básico de bioseguridad.',
          resultado_observable: 'Lista verificada en ingreso de granja.',
        }),
      });
      assert.equal(createRes.status, 200);
      const recursoDocId = (await createRes.json()).recurso.documentId;

      const verRes = await fetch(`${baseUrl}/api/operacion/recursos/versiones`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          semver: '1.0.0',
          estado: 'publicada',
          es_vigente: true,
        }),
      });
      assert.equal(verRes.status, 200);

      const structRes = await fetch(`${baseUrl}/api/operacion/recursos/estructura`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoDocumentId: recursoDocId,
          estructura: {
            version: 1,
            secciones: {
              introduccion: {
                titulo: 'Introducción',
                contenido: '<p>Control sanitario básico en granja.</p>',
                objetivos: ['Identificar zonas limpias y sucias'],
              },
              capsula: {
                items: [{ tipo: 'texto', titulo: 'Pasos clave', contenido: '<p>Desinfectar calzado al ingreso.</p>' }],
              },
              verificacion: {
                pregunta_activa: true,
                pregunta: '¿Qué va primero en el filtro sanitario?',
                opciones: ['Limpieza de materia orgánica', 'Aplicación directa sobre barro'],
                correcta: 0,
              },
            },
          },
        }),
      });
      assert.equal(structRes.status, 200);

      const offerRes = await fetch(`${baseUrl}/api/operacion/recursos/ofertas`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          codigo: 'OF-GAP4-PAGO-01',
          titulo: 'Acceso completo protocolo pago',
          es_gratuita: false,
          precio_cop: 120000,
          disponibilidad_comercial: 'pausada',
          version_scope: 'minor_updates',
          reservas_recurso_slug: slug,
        }),
      });
      assert.equal(offerRes.status, 200);

      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_tecnica',
          observaciones: 'Envío técnica GAP4',
        }),
      });
      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_editorial',
          criteriosTecnicos: 'Validado.',
          observaciones: 'Pasa a editorial GAP4',
        }),
      });

      const reservasBefore = reservasRequests.length;
      const pubRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Publicación con sync a Reservas',
          activarOfertaAlPublicar: true,
        }),
      });
      const pubJson = await pubRes.json();
      assert.equal(pubRes.status, 200);
      assert.equal(pubJson.ofertaActivada, true);
      assert.ok(reservasRequests.length > reservasBefore, 'debe invocar sincronización saliente hacia Reservas');
      const syncReq = reservasRequests[reservasRequests.length - 1];
      assert.equal(syncReq.path, '/mock-reservas/api/admin/recursos/sync');
      assert.equal(syncReq.headers['x-sync-token'], 'e2e-reservas-sync-token');
      assert.equal(syncReq.body?.slug, slug);
      assert.equal(syncReq.body?.precio_base, 120000);
      assert.equal(syncReq.body?.requiere_pago, true);
      assert.equal(syncReq.body?.activo, true);

      // Rechazo de webhook con firma HMAC inválida
      const badGrantRes = await fetch(`${baseUrl}/api/integrations/reservas/access-grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-formacion-timestamp': String(Math.floor(Date.now() / 1000)),
          'x-formacion-signature': '0'.repeat(64),
        },
        body: JSON.stringify({ eventId: 'evt-bad-1', recursoSlug: slug }),
      });
      assert.equal(badGrantRes.status, 401, 'debe rechazar firma HMAC inválida con 401');

      // Envío firmado con HMAC válido + correo SMTP real de bienvenida
      const buyerEmail = 'comprador.real@example.com';
      const webhookPath = '/api/integrations/reservas/access-grant';
      const rawGrantBody = JSON.stringify({
        eventId: 'evt-gap4-grant-001',
        eventType: 'order.paid',
        recursoSlug: slug,
        programaTitulo: 'Protocolo pagado de bioseguridad en granja',
        reference: 'ORD-GAP4-100',
        cliente: {
          email: buyerEmail,
          nombre: 'Lucía Ramírez',
          reservasUserId: 'res-usr-44',
        },
        recursos: [{ recursoSlug: slug }],
      });

      const signed = signCanonicalRequest({
        secret: 'e2e-hmac-secret',
        method: 'POST',
        pathAndQuery: webhookPath,
        rawBody: rawGrantBody,
      });

      const smtpBeforeGrant = smtpMessages.length;
      const goodGrantRes = await fetch(`${baseUrl}${webhookPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-formacion-timestamp': signed.timestamp,
          'x-formacion-signature': signed.signature,
        },
        body: rawGrantBody,
      });
      const goodGrantJson = await goodGrantRes.json();
      assert.equal(goodGrantRes.status, 200, `webhook firmado falló: ${JSON.stringify(goodGrantJson)}`);
      assert.equal(goodGrantJson.ok, true);
      assert.equal(goodGrantJson.duplicate, false);
      assert.equal(goodGrantJson.enrollmentStatus, 'active');
      assert.ok(goodGrantJson.grantCodigo, 'debe retornar grantCodigo');
      assert.equal(store['concesiones-acceso'].length, 1, 'debe persistir concesión de acceso');

      // El despacho del correo es asíncrono: se sondea hasta 5 s en vez de un timeout fijo.
      const buscarBienvenida = () =>
        smtpMessages.slice(smtpBeforeGrant).find(
          (m) => m.to.some((addr) => addr.includes(buyerEmail)) && m.raw.includes('Tu acceso'),
        );
      await waitFor(buscarBienvenida, 5000);
      // El handler degrada en silencio (console.warn y devuelve 200): si ocurrió, fallar con la causa real.
      const logTexto = serverLogs.join('');
      assert.ok(
        !logTexto.includes('falló correo de bienvenida'),
        `el servidor registró fallo de correo: ${logTexto.split('\n').filter((l) => l.includes('[access-grant]')).slice(-3).join(' | ') || logTexto.slice(-400)}`,
      );
      const welcomeMail = buscarBienvenida();
      assert.ok(welcomeMail, 'debe entregar el correo real de bienvenida al comprador (hasta 5 s de sondeo)');
      assert.doesNotMatch(welcomeMail.raw, /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant)\b/);

      // Reenvío idempotente del mismo eventId -> duplicate: true y cero correos nuevos
      const countBeforeReplay = smtpMessages.length;
      const signedReplay = signCanonicalRequest({
        secret: 'e2e-hmac-secret',
        method: 'POST',
        pathAndQuery: webhookPath,
        rawBody: rawGrantBody,
      });
      const replayRes = await fetch(`${baseUrl}${webhookPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-formacion-timestamp': signedReplay.timestamp,
          'x-formacion-signature': signedReplay.signature,
        },
        body: rawGrantBody,
      });
      const replayJson = await replayRes.json();
      assert.equal(replayRes.status, 200);
      assert.equal(replayJson.duplicate, true, 'reenvío del mismo eventId debe marcarse duplicate');
      await new Promise((r) => setTimeout(r, 500));
      assert.equal(smtpMessages.length, countBeforeReplay, 'no debe reenviar correo cuando es duplicado');
    });

    test('E2E SMTP + Redis: POST /api/internal/recordatorios entrega recordatorio 24h y seguimiento, y deduplica en Redis', async () => {
      const unauth = await fetch(`${baseUrl}/api/internal/recordatorios`, { method: 'POST' });
      assert.equal(unauth.status, 401, 'debe exigir Bearer secret');

      const estDocId = 'est-gap4-1';
      store.estudiantes.push({
        id: 501,
        documentId: estDocId,
        email: 'camila.productora@example.com',
        nombre: 'Camila Mendoza',
        publishedAt: new Date().toISOString(),
      });

      const progDocId = 'prog-gap4-1';
      store.programas.push({
        id: 502,
        documentId: progDocId,
        slug: 'taller-gap4-compostaje',
        titulo: 'Taller de compostaje rápido',
        publishedAt: new Date().toISOString(),
      });

      const edDocId = 'ed-gap4-1';
      store['ediciones-cohortes'].push({
        id: 503,
        documentId: edDocId,
        codigo: 'ED-COMP-01',
        titulo: 'Jornada de campo compostaje',
        estado: 'abierta',
        modalidad: 'presencial',
        fecha_inicio: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
        horario_texto: 'Mañana 08:30 AM',
        ubicacion_o_url: 'Granja Piloto Ibagué',
        _programaDocId: progDocId,
        _draftOnly: false,
        publishedAt: new Date().toISOString(),
      });

      store.matriculas.push({
        id: 504,
        documentId: 'mat-gap4-1',
        codigo: 'MAT-COMP-01',
        estado: 'activa',
        _edicionDocId: edDocId,
        _estudianteDocId: estDocId,
        _programaDocId: progDocId,
        publishedAt: new Date().toISOString(),
      });

      store['proyectos-usuario'].push({
        id: 505,
        documentId: 'pry-gap4-1',
        codigo: 'PRY-COMP-01',
        titulo: 'Pila de compostaje módulo norte',
        estado: 'activo',
        fecha_inicio: new Date(Date.now() - 8 * 86400 * 1000).toISOString(),
        seguimiento_dias_json: [7, 14, 30],
        seguimiento_checks_json: [],
        _estudianteDocId: estDocId,
        publishedAt: new Date().toISOString(),
      });

      const smtpBefore = smtpMessages.length;
      const run1 = await fetch(`${baseUrl}/api/internal/recordatorios`, {
        method: 'POST',
        headers: { Authorization: 'Bearer e2e-cache-secret' },
      });
      const json1 = await run1.json();
      assert.equal(run1.status, 200, `recordatorios falló: ${JSON.stringify(json1)}`);
      assert.equal(json1.ok, true);
      assert.equal(json1.candidates24h, 1);
      assert.equal(json1.candidatesFollowup, 1);
      assert.equal(json1.reminders24hSent, 1);
      assert.equal(json1.followupsSent, 1);
      assert.equal(json1.skipped, 0);

      const sentNow = smtpMessages.slice(smtpBefore);
      assert.equal(sentNow.length, 2, 'el servidor SMTP local debe recibir los 2 recordatorios reales');
      assert.ok(
        sentNow.some((m) => m.to.some((a) => a.includes('camila.productora@example.com')) && m.raw.includes('24 h')),
        'debe incluir correo de recordatorio 24h',
      );
      assert.ok(
        sentNow.some((m) => m.raw.includes('7')),
        'debe incluir correo de seguimiento a 7 días',
      );

      // Segunda corrida inmediata -> Redis deduplica los eventId
      const run2 = await fetch(`${baseUrl}/api/internal/recordatorios`, {
        method: 'POST',
        headers: { Authorization: 'Bearer e2e-cache-secret' },
      });
      const json2 = await run2.json();
      assert.equal(run2.status, 200);
      assert.equal(json2.reminders24hSent, 0);
      assert.equal(json2.followupsSent, 0);
      assert.equal(json2.skipped, 2, 'Redis debe deduplicar ambos recordatorios en la segunda ejecución');
      assert.equal(smtpMessages.length, smtpBefore + 2, 'no debe duplicar correos en SMTP');
    });

    test('E2E Qdrant: indexación de chunks en /api/operacion/qdrant/indexar y limpieza automática al archivar', async () => {
      const slug = 'guia-gap4-qdrant-compostaje';

      const createRes = await fetch(`${baseUrl}/api/operacion/recursos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          slug,
          titulo: 'Guía práctica de compostaje aeróbico para Qdrant',
          resumen: 'Relación carbono nitrógeno, aireación semanal y control térmico de pilas.',
          descripcion: '<p>Explica cómo equilibrar material seco y material fresco en campo.</p>',
          tipo_recurso: 'guia',
          modalidad_entrega: 'descargable',
          marcaSlug: 'iwage_granja',
          estado_editorial: 'borrador',
          madurez_tecnica: 'validado',
          licencia_tipo: 'abierta_cc_by',
          momento_necesidad: 'aplicar',
          objetivo_aprendizaje: 'Balancear mezcla C:N 30:1 en compostaje rural.',
          resultado_observable: 'Registro de temperatura en centro de pila sobre 55 °C.',
        }),
      });
      assert.equal(createRes.status, 200);
      const recursoDocId = (await createRes.json()).recurso.documentId;

      await fetch(`${baseUrl}/api/operacion/recursos/estructura`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoDocumentId: recursoDocId,
          estructura: {
            version: 1,
            secciones: {
              introduccion: {
                titulo: 'Introducción',
                contenido: '<p>El compostaje aeróbico transforma residuos de granja en abono estable.</p>',
              },
              guia_uso: {
                titulo: 'Guía de volteo',
                contenido: '<p>Mide temperatura con termómetro de vástago y voltea cada 5 días.</p>',
              },
            },
          },
        }),
      });

      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_tecnica',
          observaciones: 'Envío Qdrant E2E',
        }),
      });
      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_editorial',
          criteriosTecnicos: 'Validado.',
          observaciones: 'Aprobación técnica',
        }),
      });
      const pubRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Publicación para indexar en Qdrant',
        }),
      });
      assert.equal(pubRes.status, 200);

      // Indexar chunks hacia Qdrant mock
      const idxRes = await fetch(`${baseUrl}/api/operacion/qdrant/indexar`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'upsert', recursoSlug: slug }),
      });
      const idxJson = await idxRes.json();
      assert.equal(idxRes.status, 200, `indexar Qdrant falló: ${JSON.stringify(idxJson)}`);
      assert.equal(idxJson.ok, true);
      assert.ok(idxJson.totalUpserted > 0, 'debe indexar al menos 1 chunk en Qdrant');

      const colPoints = qdrant.points.get('e2e_conocimiento');
      assert.ok(colPoints, 'debe crear la colección e2e_conocimiento en Qdrant');
      const indexedForSlug = Array.from(colPoints.values()).filter((p) => p?.payload?.recurso_slug === slug);
      assert.ok(indexedForSlug.length > 0, 'los chunks deben persistir con payload.recurso_slug');

      // Archivar el recurso -> gobernanza.ts debe disparar deleteResourceChunksFromQdrant automáticamente
      const archRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'archivado',
          observaciones: 'Archivado para validar limpieza automática en Qdrant',
        }),
      });
      assert.equal(archRes.status, 200, `archivado falló: ${await archRes.clone().text()}`);

      const deleteCalled = qdrant.requests.some(
        (r) => r.method === 'POST' && r.path === '/collections/e2e_conocimiento/points/delete',
      );
      assert.equal(deleteCalled, true, 'archivar debe disparar points/delete en Qdrant');

      const remainingForSlug = Array.from(colPoints.values()).filter((p) => p?.payload?.recurso_slug === slug);
      assert.equal(remainingForSlug.length, 0, 'no deben quedar chunks del recurso archivado en Qdrant');
    });
  },
);
