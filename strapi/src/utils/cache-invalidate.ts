export async function notificarInvalidacionCache(origen: string): Promise<void> {
  const url = (process.env.FORMACION_CACHE_URL || '').trim();
  const secret = (process.env.FORMACION_CACHE_SECRET || '').trim();
  if (!url) return;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (secret) {
    headers['Authorization'] = `Bearer ${secret}`;
  }

  try {
    await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ origen, timestamp: new Date().toISOString() }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Best-effort: no bloquear operaciones editoriales si formacion_app está reiniciando
  }
}
