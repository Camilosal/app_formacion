import {
  EXTERNAL_SERVICE_NODE_STATES,
  EXTERNAL_STORE_NODE_STATES,
  normalizeEtapas,
} from './kh12-routes-core.mjs';

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

export function validateStoreNodeSyncPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Payload inválido.' };
  }
  const schemaVersion = cleanStr(body.schemaVersion);
  if (schemaVersion !== 'kh12.store-sync.v1') {
    return { ok: false, error: `schemaVersion no soportado: ${schemaVersion || 'vacío'}` };
  }
  const eventId = cleanStr(body.eventId);
  const recursoSlug = cleanStr(body.recursoSlug);
  const clasificacion = cleanStr(body.clasificacionEcosistema);
  const estadoDestino = cleanStr(body.estadoDestino);
  const email = cleanStr(body.cliente?.email).toLowerCase();
  const reservasClienteId = cleanStr(body.cliente?.reservasClienteId);
  const reservasUserId = cleanStr(body.cliente?.reservasUserId);

  if (!eventId) return { ok: false, error: 'eventId obligatorio.' };
  if (!recursoSlug) return { ok: false, error: 'recursoSlug obligatorio.' };
  if (!['bien_fisico_tienda', 'servicio_fisico_tienda'].includes(clasificacion)) {
    return { ok: false, error: `clasificacionEcosistema inválida: ${clasificacion}` };
  }
  const allowedStates =
    clasificacion === 'bien_fisico_tienda'
      ? EXTERNAL_STORE_NODE_STATES
      : EXTERNAL_SERVICE_NODE_STATES;
  if (!allowedStates.includes(estadoDestino)) {
    return { ok: false, error: `estadoDestino inválido (${estadoDestino}) para ${clasificacion}` };
  }
  if (!email && !reservasClienteId && !reservasUserId) {
    return { ok: false, error: 'Se requiere al menos email o identificador del cliente.' };
  }

  return {
    ok: true,
    payload: {
      schemaVersion,
      eventId,
      eventType: cleanStr(body.eventType) || 'payment.approved',
      ordenCodigo: cleanStr(body.ordenCodigo) || null,
      reservaCodigo: cleanStr(body.reservaCodigo) || null,
      recursoSlug,
      clasificacionEcosistema: clasificacion,
      estadoDestino,
      rutaSlug: cleanStr(body.rutaSlug) || null,
      nodoCodigo: cleanStr(body.nodoCodigo) || null,
      cliente: {
        email,
        nombre: cleanStr(body.cliente?.nombre),
        reservasClienteId: reservasClienteId || null,
        reservasUserId: reservasUserId || null,
      },
    },
  };
}

/**
 * Correlaciona e idempotentemente actualiza `metadata_json.nodos_externos` de un `proyecto-usuario`
 * sin modificar hitos ni el cierre pedagógico (`PED-01`).
 */
export function applyStoreNodeSyncToProject({
  proyecto,
  rutaEtapas = null,
  payload,
  nowIso = new Date().toISOString(),
} = {}) {
  const etapasSource = Array.isArray(rutaEtapas)
    ? rutaEtapas
    : Array.isArray(proyecto?.ruta_conocimiento?.etapas)
      ? proyecto.ruta_conocimiento.etapas
      : [];
  const etapas = normalizeEtapas(etapasSource);

  const matchedCodes = [];
  for (const et of etapas) {
    for (const nodo of et.nodos || []) {
      if (nodo.tipo_nodo !== payload.clasificacionEcosistema) continue;
      const codeMatch = payload.nodoCodigo && cleanStr(nodo.codigo) === payload.nodoCodigo;
      const slugMatch = cleanStr(nodo.reserva_recurso_slug) === payload.recursoSlug;
      if (codeMatch || slugMatch) {
        matchedCodes.push(cleanStr(nodo.codigo));
      }
    }
  }

  if (matchedCodes.length === 0) {
    return { matched: false, updated: false, duplicate: false, matchedNodes: [], metadataJson: proyecto?.metadata_json || {} };
  }

  const prevMeta =
    proyecto?.metadata_json && typeof proyecto.metadata_json === 'object'
      ? { ...proyecto.metadata_json }
      : {};
  const nodosExternos =
    prevMeta.nodos_externos && typeof prevMeta.nodos_externos === 'object'
      ? { ...prevMeta.nodos_externos }
      : {};

  let anyUpdated = false;
  let anyDuplicate = false;

  for (const code of matchedCodes) {
    const existing = nodosExternos[code];
    if (existing?.event_id === payload.eventId) {
      anyDuplicate = true;
      continue;
    }
    nodosExternos[code] = {
      estado: payload.estadoDestino,
      actualizado_at: nowIso,
      origen: 'webhook_reservas',
      orden_codigo: payload.ordenCodigo || null,
      reserva_codigo: payload.reservaCodigo || null,
      event_id: payload.eventId,
    };
    anyUpdated = true;
  }

  const nextMeta = {
    ...prevMeta,
    nodos_externos: nodosExternos,
  };

  return {
    matched: true,
    updated: anyUpdated,
    duplicate: !anyUpdated && anyDuplicate,
    matchedNodes: matchedCodes,
    metadataJson: nextMeta,
  };
}
