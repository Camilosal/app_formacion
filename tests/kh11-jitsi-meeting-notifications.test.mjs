import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOpaqueJitsiMeetingUrl,
  buildSafeSessionNotificationPayload,
  evaluateMeetingLinkAccess,
} from '../src/lib/kh11-mi-acompanamiento-core.mjs';

test('KH-11 Jitsi: buildOpaqueJitsiMeetingUrl genera sala HTTPS opaca sin PII ni grabación y compatible con evaluateMeetingLinkAccess', () => {
  const res = buildOpaqueJitsiMeetingUrl({ modalidad: 'virtual' });
  assert.equal(res.provider, 'jitsi');
  assert.ok(res.url);
  assert.match(res.url, /^https:\/\/meet\.jit\.si\/iwage-acomp-[a-f0-9]{32}#/);
  assert.match(res.url, /config\.startWithAudioMuted=true/);
  assert.match(res.url, /config\.startWithVideoMuted=true/);
  assert.match(res.url, /config\.disableDeepLinking=true/);
  assert.match(res.url, /config\.fileRecordingsEnabled=false/);
  assert.match(res.url, /config\.liveStreamingEnabled=false/);

  // Dos invocaciones generan tokens distintos (entropía alta, sin PII)
  const res2 = buildOpaqueJitsiMeetingUrl({ modalidad: 'virtual' });
  assert.notEqual(res.url, res2.url);

  // Modalidad presencial o asíncrona no genera sala Jitsi
  assert.equal(buildOpaqueJitsiMeetingUrl({ modalidad: 'presencial' }).url, null);
  assert.equal(buildOpaqueJitsiMeetingUrl({ modalidad: 'asincrono' }).url, null);

  // Rechaza bases inseguras http:// o tokens de baja entropía
  assert.equal(
    buildOpaqueJitsiMeetingUrl({ modalidad: 'virtual', baseUrl: 'http://meet.jit.si' }).reason,
    'insecure_meeting_base_url',
  );
  assert.equal(
    buildOpaqueJitsiMeetingUrl({ modalidad: 'virtual', roomToken: 'corta' }).reason,
    'low_entropy_room_token',
  );

  // Compatible directamente con evaluateMeetingLinkAccess en ventana horaria
  const gate = evaluateMeetingLinkAccess({
    actorSubjectKey: 'user:ana',
    session: {
      beneficiarioSubjectKey: 'user:ana',
      estado: 'confirmada',
      inicioIso: '2026-12-10T15:00:00.000Z',
      finIso: '2026-12-10T16:00:00.000Z',
      meetingUrl: res.url,
    },
    now: new Date('2026-12-10T14:55:00.000Z'),
  });
  assert.equal(gate.allowed, true);
  assert.equal(gate.url, res.url);
});

test('KH-11 Jitsi: notificación nunca expone URL directa de Jitsi ni notas privadas', () => {
  const notif = buildSafeSessionNotificationPayload({
    portalBaseUrl: 'https://formacion.iwage.co',
    recursoTitulo: 'Mentoría Técnica',
    inicioIso: '2026-12-10T15:00:00.000Z',
    finIso: '2026-12-10T16:00:00.000Z',
    estado: 'confirmada',
  });

  assert.equal(notif.containsDirectMeetingUrl, false);
  assert.equal(notif.actionUrl, 'https://formacion.iwage.co/mi-aprendizaje/acompanamiento');
  assert.doesNotMatch(notif.bodyText, /jit\.si/);
  assert.doesNotMatch(notif.subject, /jit\.si/);
});
