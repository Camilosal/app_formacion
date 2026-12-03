import type { APIRoute } from 'astro';
import { randomUUID } from 'node:crypto';
import { parseSemver } from '../../../../lib/kh-domain-core.mjs';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';
import { getRedis } from '../../../../lib/redis';
import { strapiAction, strapiCreate, strapiUpdate } from '../../../../lib/strapi';

const RELEASE_LOCK_SCRIPT = `
  if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
  end
  return 0
`;

async function withVersionLock<T>(recursoDocumentId: string, fn: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  if (!redis) return fn();
  const key = `frm:lock:version:${recursoDocumentId}`;
  const token = randomUUID();
  const acquired = await redis.set(key, token, 'EX', 30, 'NX').catch(() => null);
  if (!acquired) {
    throw new Error('Otro cambio de versión está en curso para este recurso. Reintenta en unos segundos.');
  }
  try {
    return await fn();
  } finally {
    await redis.eval(RELEASE_LOCK_SCRIPT, 1, key, token).catch(() => {});
  }
}

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const recursoSlug = String(body.recursoSlug || '').trim();
  const recursoDocumentId = String(body.recursoDocumentId || '').trim();
  const semver = String(body.semver || '').trim();
  const estado = String(body.estado || 'borrador').trim();
  const esVigente = Boolean(body.es_vigente ?? body.esVigente);
  const versionDocumentId = String(body.versionDocumentId || '').trim();

  if (!recursoSlug && !recursoDocumentId) {
    return opJson({ ok: false, error: 'recursoSlug o recursoDocumentId requerido' }, 400);
  }
  if (!versionDocumentId && !parseSemver(semver)) {
    return opJson({ ok: false, error: 'semver inválido; usa formato MAJOR.MINOR.PATCH (ej. 1.0.0)' }, 400);
  }
  if (!['borrador', 'publicada', 'archivada'].includes(estado)) {
    return opJson({ ok: false, error: 'estado debe ser borrador, publicada o archivada' }, 400);
  }

  try {
    const bundle =
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'published',
      })) ||
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'draft',
      }));

    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
    }

    const scopeErr = assertOperatorCapability(
      auth.session,
      bundle.recurso,
      GOVERNANCE_CAPABILITIES.MANAGE_VERSIONS_ASSETS,
    );
    if (scopeErr) return scopeErr;

    const savedVersion = await withVersionLock(bundle.recurso.documentId, async () => {
      if (esVigente) {
        const res = await strapiAction<{ ok: boolean; data: Record<string, any> }>(
          'versiones-recurso/promover-vigente',
          'POST',
          {
            recursoDocumentId: bundle.recurso.documentId,
            versionDocumentId: versionDocumentId || undefined,
            semver: versionDocumentId ? undefined : parseSemver(semver)!.raw,
            titulo_version: body.titulo_version !== undefined ? body.titulo_version : undefined,
            changelog: body.changelog !== undefined ? body.changelog : undefined,
            estado,
            es_vigente: true,
            motivo_retiro_seguridad: body.motivo_retiro_seguridad || undefined,
          },
        );
        return res.data;
      }

      const nowIso = new Date().toISOString();
      if (versionDocumentId) {
        return (
          await strapiUpdate<Record<string, any>>('versiones-recurso', versionDocumentId, {
            titulo_version: body.titulo_version !== undefined ? String(body.titulo_version || '').trim() || null : undefined,
            changelog: body.changelog !== undefined ? String(body.changelog || '') : undefined,
            estado,
            es_vigente: false,
            ...(estado === 'publicada' ? { publicada_at: nowIso } : {}),
            ...(estado === 'archivada' ? { archivada_at: nowIso } : {}),
            ...(body.motivo_retiro_seguridad ? { motivo_retiro_seguridad: String(body.motivo_retiro_seguridad) } : {}),
          })
        ).data;
      }
      return (
        await strapiCreate<Record<string, any>>('versiones-recurso', {
          recurso: bundle.recurso.documentId,
          recurso_document_id: bundle.recurso.documentId,
          semver: parseSemver(semver)!.raw,
          titulo_version: String(body.titulo_version || `Versión ${semver}`).trim(),
          changelog: body.changelog ? String(body.changelog) : null,
          estado,
          es_vigente: false,
          ...(estado === 'publicada' ? { publicada_at: nowIso } : {}),
        })
      ).data;
    });

    const updatedBundle =
      (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'draft' }));
    const oferta = updatedBundle ? selectOfferForRequest(updatedBundle) : null;
    const readiness = updatedBundle ? evaluateBundleReadiness(updatedBundle, oferta) : null;

    await recordGovernanceAudit({
      recurso: bundle.recurso,
      operatorSession: auth.session,
      accion: 'cambio_version',
      estadoEditorialAnterior: bundle.recurso.estado_editorial || null,
      estadoEditorialNuevo: bundle.recurso.estado_editorial || null,
      observaciones: `${versionDocumentId ? 'Actualización' : 'Creación'} versión v${savedVersion.semver} (${savedVersion.estado}, vigente=${Boolean(savedVersion.es_vigente)})`,
      metadata: { semver: savedVersion.semver, estadoVersion: savedVersion.estado, esVigente: Boolean(savedVersion.es_vigente) },
    });

    return opJson({
      ok: true,
      version: savedVersion,
      readiness,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error gestionando versión del recurso' }, 500);
  }
};
