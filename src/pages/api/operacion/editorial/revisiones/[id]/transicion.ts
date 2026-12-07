import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import {
  ARTICLE_CAPABILITIES, validateTransition, computeDigest, buildAuditEntry,
} from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetchOne, strapiUpdate, strapiCreate, strapiAction } from '../../../../../../lib/strapi';

const AUDIT_POR_ACCION: Record<string, string> = {
  APPROVE: 'aprobacion_articulo',
  PUBLISH: 'publicacion_articulo',
  ARCHIVE: 'archivo_articulo',
};

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  const id = String(params.id || '').trim();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  const accion = String(body.accion || '').trim().toUpperCase();
  const motivo = body.motivo ? String(body.motivo) : '';
  const publicEnabled = process.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';
  try {
    const rev: any = (await strapiFetchOne('revisiones-articulo', id)).data;
    const v = validateTransition({
      estado: rev.estado, accion,
      actorRoles: auth.session.editorialRoles || [], actorUsername: auth.session.username,
      autorUsername: rev.autor, motivo,
      lockVersion: Number(body.lock_version), persistedLockVersion: Number(rev.lock_version),
      publicEnabled,
    });
    if (!v.ok) return opJson({ ok: false, error: v.error, ...(v.code ? { code: v.code } : {}) }, v.status);

    // La auditoría exige recurso_slug = clave editorial del artículo (spec §7), no su documentId.
    // Se resuelve antes de mutar para no dejar transiciones a medias.
    let clave = '';
    if (rev.articulo_document_id) {
      const art: any = (await strapiFetchOne('articulos-editoriales', rev.articulo_document_id)).data;
      clave = String(art?.clave || '').trim();
    }
    if (!clave) {
      return opJson({ ok: false, error: 'No se pudo resolver la clave editorial del artículo de la revisión' }, 409);
    }

    const patch: Record<string, any> = {
      estado: v.nextEstado,
      motivo,
      lock_version: Number(rev.lock_version) + 1,
    };
    // Al aprobar se fija el digest; al publicar se marca aprobador/fecha.
    if (accion === 'APPROVE') patch.digest = computeDigest(rev.cuerpo);
    if (accion === 'PUBLISH') {
      patch.aprobador = auth.session.username;
      patch.publicada_at = new Date().toISOString();
    }
    const updated = await strapiUpdate('revisiones-articulo', id, patch);

    // Reversión completa del patch (estado, lock y metadatos de transición).
    const revertir = async () => {
      await strapiUpdate('revisiones-articulo', id, {
        estado: rev.estado,
        lock_version: Number(rev.lock_version),
        motivo: rev.motivo ?? null,
        aprobador: rev.aprobador ?? null,
        publicada_at: rev.publicada_at ?? null,
        ...(accion === 'APPROVE' ? { digest: rev.digest ?? null } : {}),
      }).catch(() => {});
    };

    // Auditoría estricta: si falla, se revierte la transición.
    try {
      await strapiCreate('registros-editoriales', buildAuditEntry({
        accion: AUDIT_POR_ACCION[accion] || 'transicion_articulo',
        actorUsername: auth.session.username, actorRole: auth.session.role,
        clave,
        estadoAnterior: rev.estado, estadoNuevo: v.nextEstado, motivo,
        metadata: { numero: rev.numero, lock_version: patch.lock_version, digest: patch.digest || rev.digest || null },
      }));
    } catch (auditErr) {
      await revertir();
      return opJson({ ok: false, error: 'Fallo la auditoría; transición revertida' }, 500);
    }

    // Al publicar, promover como única vigente. La promoción es parte de la transición
    // (spec §4 paso 7): si falla, la publicación se revierte en lugar de quedar a medias.
    if (accion === 'PUBLISH') {
      try {
        const promo: any = await strapiAction('revisiones-articulo/promover-vigente', 'POST', {
          articuloDocumentId: rev.articulo_document_id, revisionDocumentId: (updated.data as any).documentId,
        });
        if (!promo?.ok) throw new Error(promo?.error || 'promoción rechazada');
      } catch (promoErr: any) {
        await revertir();
        // La bitácora es append-only: se registra el retiro en vez de borrar la entrada de publicación.
        await strapiCreate('registros-editoriales', buildAuditEntry({
          accion: 'retiro_articulo',
          actorUsername: auth.session.username, actorRole: auth.session.role,
          clave,
          estadoAnterior: v.nextEstado, estadoNuevo: rev.estado,
          motivo: `Promoción de vigente fallida: ${promoErr?.message || 'error'}`,
          metadata: { numero: rev.numero, lock_version: Number(rev.lock_version), revertida: true },
        })).catch(() => {});
        return opJson(
          { ok: false, error: `Fallo la promoción de vigente; publicación revertida (${promoErr?.message || 'error'})` },
          409,
        );
      }
    }
    return opJson({ ok: true, data: updated.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error en la transición' }, 500);
  }
};
