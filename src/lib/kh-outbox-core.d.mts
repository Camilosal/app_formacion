export const OUTBOX_RETRY_DELAYS_MS: number[];
export const OUTBOX_MAX_AUTOMATIC_ATTEMPTS: number;
export const OUTBOX_LEASE_MS: number;

export function computeFormacionOutboxEventId(input: {
  reference: string;
  transactionId?: string | null;
  eventType: string;
  targetSlug?: string | null;
}): string;

export function mapFormacionEventType(rawEventType: string): string;

export function computeNextRetryIso(
  currentAttempts?: number,
  now?: Date,
  retryAfterMs?: number | null,
): string | null;

export function classifyOutboxDeliveryResponse(input: {
  ok?: boolean;
  status?: number;
  body?: Record<string, any> | null;
  networkError?: unknown;
}): {
  classification: 'accepted' | 'review_required' | 'retryable' | 'integration_error';
  status: number;
  error: string | null;
  retryAfterMs: number | null;
};

export function buildFormacionAccessGrantPayload(input: {
  eventId: string;
  eventType: string;
  occurredAt?: string;
  origenActivacion?: string;
  reference: string;
  offerCode?: string | null;
  amountInCents?: number | null;
  currency?: string | null;
  recursos: Array<Record<string, any>>;
  cliente: Record<string, any>;
}): Record<string, any>;
