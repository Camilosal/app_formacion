import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';

const SMTP_PORT = Number(process.env.SINK_SMTP_PORT || '1025');
const HTTP_PORT = Number(process.env.SINK_HTTP_PORT || '8025');
const STATE_FILE = process.env.SINK_STATE_FILE || '/tmp/staging-sink-state.json';
const MAX_ITEMS = 200;

const smtpMessages = [];
const n8nEvents = [];
const syncedResources = new Map();
const resourceSlots = new Map();
const orders = new Map();
const outboxEvents = new Map();

function loadState() {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    for (const [k, v] of raw.syncedResources || []) syncedResources.set(k, v);
    for (const [k, v] of raw.resourceSlots || []) resourceSlots.set(k, v);
    for (const [k, v] of raw.orders || []) orders.set(k, v);
    for (const [k, v] of raw.outboxEvents || []) outboxEvents.set(k, v);
  } catch {
    // ignore corrupt temp state
  }
}

function saveState() {
  try {
    fs.writeFileSync(
      STATE_FILE,
      JSON.stringify({
        syncedResources: Array.from(syncedResources.entries()),
        resourceSlots: Array.from(resourceSlots.entries()),
        orders: Array.from(orders.entries()),
        outboxEvents: Array.from(outboxEvents.entries()),
      }),
      'utf8',
    );
  } catch {
    // ignore
  }
}

loadState();

function pushBounded(list, item) {
  list.unshift(item);
  if (list.length > MAX_ITEMS) list.length = MAX_ITEMS;
}

function extractHeader(raw, name) {
  const regex = new RegExp(`^${name}:\\s*(.+)$`, 'im');
  const m = raw.match(regex);
  return m ? m[1].trim() : '';
}

const smtpServer = net.createServer((socket) => {
  let buffer = '';
  let readingData = false;
  let authStep = null;
  let mailFrom = '';
  let rcptTo = [];
  let dataLines = [];

  socket.write('220 formacion-staging-sink ESMTP ready\r\n');

  const processLine = (line) => {
    if (readingData) {
      if (line === '.') {
        readingData = false;
        const rawBody = dataLines.join('\n');
        pushBounded(smtpMessages, {
          from: mailFrom,
          to: rcptTo,
          subject: extractHeader(rawBody, 'Subject'),
          bodyPreview: rawBody.slice(0, 1200),
          sizeBytes: Buffer.byteLength(rawBody, 'utf8'),
          receivedAt: new Date().toISOString(),
        });
        dataLines = [];
        socket.write('250 2.0.0 OK queued in staging sink\r\n');
        return;
      }
      dataLines.push(line.startsWith('..') ? line.slice(1) : line);
      return;
    }

    if (authStep === 'user') {
      authStep = 'pass';
      socket.write('334 UGFzc3dvcmQ6\r\n');
      return;
    }
    if (authStep === 'pass') {
      authStep = null;
      socket.write('235 2.7.0 Authentication successful\r\n');
      return;
    }

    const upper = line.toUpperCase();
    if (upper.startsWith('EHLO')) {
      socket.write('250-formacion-staging-sink\r\n250-SIZE 26214400\r\n250 AUTH PLAIN LOGIN\r\n');
    } else if (upper.startsWith('HELO')) {
      socket.write('250 formacion-staging-sink\r\n');
    } else if (upper.startsWith('AUTH PLAIN')) {
      socket.write('235 2.7.0 Authentication successful\r\n');
    } else if (upper.startsWith('AUTH LOGIN')) {
      authStep = 'user';
      socket.write('334 VXNlcm5hbWU6\r\n');
    } else if (upper.startsWith('MAIL FROM:')) {
      mailFrom = line.slice(10).trim();
      rcptTo = [];
      socket.write('250 2.1.0 Ok\r\n');
    } else if (upper.startsWith('RCPT TO:')) {
      rcptTo.push(line.slice(8).trim());
      socket.write('250 2.1.5 Ok\r\n');
    } else if (upper === 'DATA') {
      readingData = true;
      dataLines = [];
      socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
    } else if (upper === 'RSET') {
      mailFrom = '';
      rcptTo = [];
      dataLines = [];
      socket.write('250 2.0.0 Ok\r\n');
    } else if (upper === 'NOOP') {
      socket.write('250 2.0.0 Ok\r\n');
    } else if (upper === 'QUIT') {
      socket.write('221 2.0.0 Bye\r\n');
      socket.end();
    } else {
      socket.write('250 Ok\r\n');
    }
  };

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      processLine(line);
    }
  });
});

function readRequestBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

const httpServer = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${HTTP_PORT}`);
  const sendJson = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(200, { ok: true, service: 'formacion_staging_sink' });
  }
  if (req.method === 'GET' && url.pathname === '/smtp/messages') {
    return sendJson(200, { ok: true, count: smtpMessages.length, messages: smtpMessages });
  }
  if (req.method === 'DELETE' && url.pathname === '/smtp/messages') {
    smtpMessages.length = 0;
    return sendJson(200, { ok: true });
  }
  if (req.method === 'POST' && url.pathname === '/n8n/webhook') {
    const raw = await readRequestBody(req);
    let parsed = {};
    try {
      parsed = raw ? JSON.parse(raw) : {};
    } catch {
      parsed = { raw };
    }
    pushBounded(n8nEvents, {
      eventType: parsed?.eventType || 'unknown',
      eventId: parsed?.eventId || null,
      receivedAt: new Date().toISOString(),
      hasSignature: Boolean(req.headers['x-formacion-signature'] || req.headers['x-hub-signature-256']),
    });
    return sendJson(200, { ok: true, captured: true });
  }
  if (req.method === 'GET' && url.pathname === '/n8n/events') {
    return sendJson(200, { ok: true, count: n8nEvents.length, events: n8nEvents });
  }
  if (req.method === 'DELETE' && url.pathname === '/n8n/events') {
    n8nEvents.length = 0;
    return sendJson(200, { ok: true });
  }

  // Simulador determinista de app_reservas sandbox dentro de formacion_staging
  const buildSlotsForResource = (slug, cfg, capFallback) => {
    const cap = Number(cfg?.capacidad_por_slot || capFallback || 15);
    const fechaBase =
      cfg?.fecha_desde && /^\d{4}-\d{2}-\d{2}$/.test(cfg.fecha_desde)
        ? cfg.fecha_desde
        : new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const horaInicio = cfg?.hora_apertura || '09:00';
    const horaFin = cfg?.hora_cierre || '12:00';
    return [
      {
        documentId: `slot_stg_${slug.replace(/[^a-z0-9]/gi, '_')}_1`,
        fecha: fechaBase,
        hora_inicio: `${horaInicio}:00`,
        hora_fin: `${horaFin}:00`,
        capacidad_total: cap,
        capacidad_ocupada: 0,
        capacidad_disponible: cap,
        precio_override: null,
      },
    ];
  };

  if (req.method === 'POST' && url.pathname === '/reservas/api/admin/recursos/sync') {
    const body = JSON.parse((await readRequestBody(req)) || '{}');
    let slotsGenerados = 0;
    if (body.slug) {
      syncedResources.set(body.slug, body);
      if (body.tipo_disponibilidad === 'slot_horario') {
        const existingSlots = resourceSlots.get(body.slug);
        if (!Array.isArray(existingSlots) || existingSlots.length === 0) {
          const generated = buildSlotsForResource(body.slug, body.config_disponibilidad, body.capacidad_maxima);
          resourceSlots.set(body.slug, generated);
          slotsGenerados = generated.length;
        }
      }
      saveState();
    }
    return sendJson(200, { ok: true, sandbox: true, action: 'synced', slug: body.slug || null, slots_generados: slotsGenerados });
  }
  if (req.method === 'GET' && url.pathname === '/reservas/api/disponibilidad') {
    const slug = (url.searchParams.get('recurso') || '').trim();
    const synced = syncedResources.get(slug);
    let slots = resourceSlots.get(slug) || [];
    if (slots.length === 0 && synced && synced.tipo_disponibilidad === 'slot_horario') {
      slots = buildSlotsForResource(slug, synced.config_disponibilidad, synced.capacidad_maxima);
      resourceSlots.set(slug, slots);
      saveState();
    }
    return sendJson(200, { data: slots, total: slots.length, sandbox: true });
  }
  if (req.method === 'GET' && url.pathname === '/reservas/api/admin/recursos/synced') {
    return sendJson(200, { ok: true, recursos: Array.from(syncedResources.values()) });
  }
  if (req.method === 'POST' && url.pathname === '/reservas/api/clientes/asegurar-formacion') {
    const body = JSON.parse((await readRequestBody(req)) || '{}');
    const email = String(body.email || '').trim().toLowerCase();
    return sendJson(200, {
      ok: true,
      sandbox: true,
      clienteId: `cli_stg_${crypto.createHash('sha256').update(email || 'anon', 'utf8').digest('hex').slice(0, 16)}`,
      createdCliente: false,
      hasPortalAccount: false,
    });
  }
  if (req.method === 'POST' && (url.pathname === '/reservas/api/ordenes' || url.pathname === '/reservas/api/reservas')) {
    const body = JSON.parse((await readRequestBody(req)) || '{}');
    const slug = body.recurso_slug || body.items?.[0]?.recurso_slug || '';
    const synced = syncedResources.get(slug);
    if (synced && (synced.metadata?.formacion_release_ready === false || synced.activo === false)) {
      return sendJson(409, {
        ok: false,
        code: 'resource_not_ready',
        error: 'Este recurso de Iwagé Conocimiento no está habilitado en staging sandbox.',
      });
    }
    const cant = Math.max(1, Number(body.cantidad_personas || 1));
    let slotMatched = null;
    if (url.pathname.endsWith('/reservas') && body.disponibilidad_id) {
      const slots = resourceSlots.get(slug) || [];
      slotMatched = slots.find((s) => s.documentId === body.disponibilidad_id) || null;
      if (slotMatched) {
        if (Number(slotMatched.capacidad_disponible || 0) < cant) {
          return sendJson(409, { ok: false, error: 'No hay cupo disponible para este slot' });
        }
        slotMatched.capacidad_ocupada = Number(slotMatched.capacidad_ocupada || 0) + cant;
        slotMatched.capacidad_disponible = Math.max(0, Number(slotMatched.capacidad_total) - slotMatched.capacidad_ocupada);
      }
    }
    const snap = body.formacion_snapshot || {};
    const precio = synced?.requiere_pago === false ? 0 : Number(synced?.precio_base ?? snap.precioCop ?? 25000);
    const code = `${url.pathname.endsWith('/reservas') ? 'RSV' : 'ORD'}-STG-${Date.now().toString(36).toUpperCase()}`;
    const order = {
      codigo: code,
      estado: precio === 0 ? 'confirmada' : 'pendiente_pago',
      precio_total: precio,
      moneda: snap.moneda || synced?.moneda || 'COP',
      recurso_slug: slug,
      snapshot: snap,
      slot: slotMatched ? { fecha: slotMatched.fecha, hora_inicio: slotMatched.hora_inicio, hora_fin: slotMatched.hora_fin } : null,
      checkout_url: precio === 0 ? null : `https://checkout.wompi.co/p/?reference=${encodeURIComponent(code)}&sandbox=true`,
    };
    orders.set(code, order);
    saveState();
    return sendJson(200, { ok: true, sandbox: true, data: order });
  }
  if (url.pathname.startsWith('/reservas/')) {
    return sendJson(200, { ok: true, sandbox: true, path: url.pathname, cursos: [], reservas: [] });
  }

  return sendJson(404, { ok: false, error: 'Not found in staging sink' });
});

smtpServer.listen(SMTP_PORT, '0.0.0.0', () => {
  console.log(`[staging-sink] SMTP listening on ${SMTP_PORT}`);
});
httpServer.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`[staging-sink] HTTP listening on ${HTTP_PORT}`);
});
