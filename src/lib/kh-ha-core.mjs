export const DEFAULT_HA_ENTITY_PREFIXES = [
  'sensor.iwage_',
  'sensor.granja_',
  'sensor.meliponario_',
  'sensor.compost_',
  'sensor.vivero_',
];

const SENSITIVE_ENTITY_PATTERNS = [
  /^person\./i,
  /^device_tracker\./i,
  /token|secret|password|ip_address|mac|ssid|latitude|longitude|location/i,
];

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function assertReadOnlyHaMethod(method = 'GET') {
  const m = cleanStr(method).toUpperCase();
  if (m !== 'GET') {
    throw new Error(`Operación Home Assistant bloqueada (${m}): solo se permite lectura GET.`);
  }
  return true;
}

export function parseHaAllowlist(rawAllowlist = '') {
  return cleanStr(rawAllowlist)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isHaEntityAllowed(entityId, customAllowlist = []) {
  const id = cleanStr(entityId);
  if (!id || !id.includes('.')) return false;
  if (SENSITIVE_ENTITY_PATTERNS.some((rx) => rx.test(id))) return false;

  if (Array.isArray(customAllowlist) && customAllowlist.length > 0) {
    return customAllowlist.includes(id);
  }
  return DEFAULT_HA_ENTITY_PREFIXES.some((prefix) => id.toLowerCase().startsWith(prefix));
}

export function sanitizeHaStateRecord(raw, customAllowlist = []) {
  if (!raw || typeof raw !== 'object') return null;
  const entityId = cleanStr(raw.entity_id);
  if (!isHaEntityAllowed(entityId, customAllowlist)) return null;

  const rawState = cleanStr(raw.state);
  if (!rawState || rawState === 'unavailable' || rawState === 'unknown') return null;

  const num = Number(rawState);
  const value = Number.isFinite(num) ? Number(num.toFixed(2)) : rawState.slice(0, 48);
  const attrs = raw.attributes && typeof raw.attributes === 'object' ? raw.attributes : {};
  const label = cleanStr(attrs.friendly_name) || entityId.replace(/^sensor\./, '').replace(/_/g, ' ');
  const unit = cleanStr(attrs.unit_of_measurement).slice(0, 16);

  return {
    entityId,
    label: label.slice(0, 80),
    value,
    unit,
    updatedAt: cleanStr(raw.last_updated || raw.last_changed || new Date().toISOString()),
    aggregated: true,
  };
}

export function filterAndAggregateHaStates(states = [], customAllowlist = [], limit = 12) {
  const items = [];
  for (const row of Array.isArray(states) ? states : []) {
    const clean = sanitizeHaStateRecord(row, customAllowlist);
    if (clean) items.push(clean);
    if (items.length >= limit) break;
  }
  return {
    available: true,
    readOnly: true,
    summaries: items,
    count: items.length,
  };
}
