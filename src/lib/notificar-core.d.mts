export function buildFormacionWebhookRequest(input: {
  eventType: string;
  eventId: string;
  data: Record<string, unknown>;
  secret?: string;
  timestamp?: string | number;
}): {
  rawBody: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
};

export function dispatchFormacionWebhook(input: {
  webhookUrl?: string;
  secret?: string;
  eventType: string;
  eventId: string;
  data: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}): Promise<{ dispatched: boolean; skipped?: boolean; status?: number; reason?: string }>;
