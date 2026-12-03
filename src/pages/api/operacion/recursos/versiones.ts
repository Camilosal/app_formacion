import type { APIRoute } from 'astro';
import { parseSemver } from '../../../../lib/kh-domain-core.mjs';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiUpdate } from '../../../../lib/strapi';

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

    // Al marcar nueva versión como vigente, archivar/desmarcar la versión vigente anterior sin sobrescribirla
    if (esVigente) {
      for (const existing of bundle.versiones) {
        if (existing.es_vigente && existing.documentId !== versionDocumentId) {
          await strapiUpdate('versiones-recurso', existing.documentId, {
            es_vigente: false,
            ...(existing.estado === 'publicada' ? { estado: 'archivada', archivada_at: new Date().toISOString() } : {}),
          });
        }
      }
    }

    const nowIso = new Date().toISOString();
    let savedVersion: Record<string, any>;
    if (versionDocumentId) {
      savedVersion = (
        await strapiUpdate<Record<string, any>>('versiones-recurso', versionDocumentId, {
          titulo_version: body.titulo_version !== undefined ? String(body.titulo_version || '').trim() || null : undefined,
          changelog: body.changelog !== undefined ? String(body.changelog || '') : undefined,
          estado,
          es_vigente: esVigente,
          ...(estado === 'publicada' ? { publicada_at: nowIso } : {}),
          ...(estado === 'archivada' ? { archivada_at: nowIso } : {}),
          ...(body.motivo_retiro_seguridad ? { motivo_retiro_seguridad: String(body.motivo_retiro_seguridad) } : {}),
        })
      ).data;
    } else {
      savedVersion = (
        await strapiCreate<Record<string, any>>('versiones-recurso', {
          recurso: bundle.recurso.documentId,
          recurso_document_id: bundle.recurso.documentId,
          semver: parseSemver(semver)!.raw,
          titulo_version: String(body.titulo_version || `Versión ${semver}`).trim(),
          changelog: body.changelog ? String(body.changelog) : null,
          estado,
          es_vigente: esVigente,
          ...(estado === 'publicada' ? { publicada_at: nowIso } : {}),
        })
      ).data;
    }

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
