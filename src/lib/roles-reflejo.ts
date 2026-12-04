// src/lib/roles-reflejo.ts
import { ROLES_ALIADO } from './kh-domain-core.mjs';
import { strapiFetch, strapiUpdate } from './strapi.ts';

function normalizarRoles(entrada: unknown): string[] {
  if (!Array.isArray(entrada)) return [];
  return [...new Set(entrada.map((r) => String(r || '').trim()).filter((r) => ROLES_ALIADO.includes(r)))];
}

async function reflejarRolesEnMarca(documentId: string, roles: string[]): Promise<void> {
  await strapiUpdate('marcas-origen', documentId, {
    aliado_roles: roles,
    sincronizado_reservas_roles_at: new Date().toISOString(),
  });
}

export async function sincronizarRolesAliado(): Promise<{ actualizados: number; omitidos: number; sinConfig: boolean; error: string | null }> {
  const base = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
  const token = (process.env.RESERVAS_SYNC_TOKEN || '').trim();
  if (!token) return { actualizados: 0, omitidos: 0, sinConfig: true, error: null };

  let marcas: { data?: Array<{ documentId: string; reservas_aliado_id?: string | null; aliado_roles?: unknown }> };
  try {
    marcas = await strapiFetch<{ documentId: string; reservas_aliado_id?: string | null; aliado_roles?: unknown }>('marcas-origen', {
      filters: { reservas_aliado_id: { $notNull: true } },
      pagination: { pageSize: 200 },
    });
  } catch (err: any) {
    return { actualizados: 0, omitidos: 0, sinConfig: false, error: err?.message || 'No se pudieron leer las marcas.' };
  }

  let actualizados = 0;
  let omitidos = 0;
  let primerFallo: string | null = null;

  for (const marca of marcas.data || []) {
    const aliadoId = marca?.reservas_aliado_id;
    if (!aliadoId) { omitidos += 1; continue; }
    try {
      const res = await fetch(`${base}/api/admin/aliados/roles?aliado=${encodeURIComponent(aliadoId)}`, {
        headers: { 'X-Sync-Token': token },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) { omitidos += 1; primerFallo ||= `HTTP ${res.status}`; continue; }
      const json: any = await res.json();
      const roles = normalizarRoles(json?.roles);
      if (normalizarRoles(marca.aliado_roles).join('|') === roles.join('|')) { omitidos += 1; continue; }
      await reflejarRolesEnMarca(marca.documentId, roles);
      actualizados += 1;
    } catch (err: any) {
      omitidos += 1;
      primerFallo ||= err?.message || 'fallo de red';
    }
  }

  return { actualizados, omitidos, sinConfig: false, error: primerFallo ?? null };
}
