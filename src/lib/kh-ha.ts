import {
  assertReadOnlyHaMethod,
  filterAndAggregateHaStates,
  parseHaAllowlist,
} from './kh-ha-core.mjs';
import { cacheGet, cacheSet } from './redis';

const HA_CACHE_KEY = 'kh09:ha:telemetry_summary:v1';
const HA_CACHE_TTL_SECONDS = 120;

export interface TelemetryResult {
  available: boolean;
  readOnly: boolean;
  reason?: string;
  cached?: boolean;
  summaries: Array<{
    entityId: string;
    label: string;
    value: number | string;
    unit: string;
    updatedAt: string;
    aggregated: boolean;
  }>;
}

export async function fetchReadOnlyHaTelemetry(): Promise<TelemetryResult> {
  const baseUrl = (process.env.HOME_ASSISTANT_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.HOME_ASSISTANT_TOKEN || '').trim();

  if (!baseUrl || !token) {
    return {
      available: false,
      readOnly: true,
      reason: 'not_configured',
      summaries: [],
    };
  }

  const cached = await cacheGet<TelemetryResult>(HA_CACHE_KEY);
  if (cached && Array.isArray(cached.summaries)) {
    return { ...cached, cached: true };
  }

  const customAllowlist = parseHaAllowlist(process.env.HOME_ASSISTANT_ENTITY_ALLOWLIST || '');
  assertReadOnlyHaMethod('GET');

  try {
    const res = await fetch(`${baseUrl}/api/states`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(3500),
    });

    if (!res.ok) {
      return {
        available: false,
        readOnly: true,
        reason: `ha_http_${res.status}`,
        summaries: [],
      };
    }

    const rawStates = (await res.json().catch(() => [])) as Array<Record<string, any>>;
    const aggregated = filterAndAggregateHaStates(rawStates, customAllowlist, 12);
    const result: TelemetryResult = {
      available: aggregated.summaries.length > 0,
      readOnly: true,
      reason: aggregated.summaries.length > 0 ? 'ok' : 'no_whitelisted_metrics',
      cached: false,
      summaries: aggregated.summaries,
    };

    await cacheSet(HA_CACHE_KEY, result, HA_CACHE_TTL_SECONDS);
    return result;
  } catch {
    return {
      available: false,
      readOnly: true,
      reason: 'ha_unreachable_fallback',
      summaries: [],
    };
  }
}
