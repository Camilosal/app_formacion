const STRAPI_URL = (process.env.STRAPI_URL || 'http://formacion_strapi:1337').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || '').trim();

export interface StrapiListResponse<T> {
  data: T[];
  meta?: {
    pagination?: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

export interface StrapiSingleResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (STRAPI_TOKEN) {
    headers['Authorization'] = `Bearer ${STRAPI_TOKEN}`;
  }
  return headers;
}

function appendQueryParams(params: URLSearchParams, prefix: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendQueryParams(params, `${prefix}[${index}]`, item));
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      appendQueryParams(params, `${prefix}[${k}]`, v);
    }
    return;
  }
  params.append(prefix, String(value));
}

export function buildStrapiQuery(query?: Record<string, unknown>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    appendQueryParams(params, key, value);
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

export async function strapiHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${STRAPI_URL}/_health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function strapiFetch<T = Record<string, any>>(
  endpoint: string,
  query?: Record<string, unknown>,
): Promise<StrapiListResponse<T>> {
  const qs = buildStrapiQuery(query);
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}${qs}`, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Strapi GET /${endpoint} HTTP ${res.status}: ${body.slice(0, 250)}`);
  }
  return (await res.json()) as StrapiListResponse<T>;
}

export async function strapiFetchOne<T = Record<string, any>>(
  endpoint: string,
  documentId: string,
  query?: Record<string, unknown>,
): Promise<StrapiSingleResponse<T>> {
  const qs = buildStrapiQuery(query);
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}/${encodeURIComponent(documentId)}${qs}`, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Strapi GET /${endpoint}/${documentId} HTTP ${res.status}: ${body.slice(0, 250)}`);
  }
  return (await res.json()) as StrapiSingleResponse<T>;
}

export async function strapiCreate<T = Record<string, any>>(
  endpoint: string,
  data: Record<string, unknown>,
  query?: Record<string, unknown>,
): Promise<StrapiSingleResponse<T>> {
  const qs = buildStrapiQuery(query);
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}${qs}`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ data }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Strapi POST /${endpoint} HTTP ${res.status}: ${body.slice(0, 250)}`);
  }
  return (await res.json()) as StrapiSingleResponse<T>;
}

export async function strapiUpdate<T = Record<string, any>>(
  endpoint: string,
  documentId: string,
  data: Record<string, unknown>,
  query?: Record<string, unknown>,
): Promise<StrapiSingleResponse<T>> {
  const qs = buildStrapiQuery(query);
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}/${encodeURIComponent(documentId)}${qs}`, {
    method: 'PUT',
    headers: buildHeaders(),
    body: JSON.stringify({ data }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Strapi PUT /${endpoint}/${documentId} HTTP ${res.status}: ${body.slice(0, 250)}`);
  }
  return (await res.json()) as StrapiSingleResponse<T>;
}

export async function strapiDelete(
  endpoint: string,
  documentId: string,
  query?: Record<string, unknown>,
): Promise<void> {
  const qs = buildStrapiQuery(query);
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}/${encodeURIComponent(documentId)}${qs}`, {
    method: 'DELETE',
    headers: buildHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Strapi DELETE /${endpoint}/${documentId} HTTP ${res.status}: ${body.slice(0, 250)}`);
  }
}

export async function strapiAction<T = Record<string, any>>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' = 'POST',
  body?: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${STRAPI_URL}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: buildHeaders(),
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text().catch(() => '');
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }
  if (!res.ok) {
    throw new Error(`Strapi ${method} /${path} HTTP ${res.status}: ${text.slice(0, 250)}`);
  }
  return parsed as T;
}

export async function strapiUploadFile(
  file: File,
): Promise<{ id: number; documentId?: string; url: string; name: string }> {
  const safeName = (file.name || 'evidencia').replace(/[^a-zA-Z0-9._-]/g, '_');
  const form = new FormData();
  form.append('files', file, safeName);

  const headers: Record<string, string> = {};
  if (STRAPI_TOKEN) {
    headers['Authorization'] = `Bearer ${STRAPI_TOKEN}`;
  }

  const res = await fetch(`${STRAPI_URL}/api/upload`, {
    method: 'POST',
    headers,
    body: form,
    signal: AbortSignal.timeout(25_000),
  });
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`Strapi POST /upload HTTP ${res.status}: ${text.slice(0, 250)}`);
  }
  const uploaded = JSON.parse(text);
  const first = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  if (!first?.id) {
    throw new Error('Strapi /upload no devolvió el ID del archivo');
  }
  return {
    id: Number(first.id),
    documentId: first.documentId,
    url: String(first.url || ''),
    name: String(first.name || safeName),
  };
}
