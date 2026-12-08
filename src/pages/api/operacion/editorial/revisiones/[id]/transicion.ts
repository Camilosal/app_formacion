import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import {
  ARTICLE_CAPABILITIES, validateTransition, sellarRevision, verificarSelloRevision,
  revisionAfirmaSellada, esquemaDigest, buildAuditEntry,
} from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetchOne, strapiUpdate, strapiCreate, strapiAction } from '../../../../../../lib/strapi';

const AUDIT_POR_ACCION: Record<string, string> = {
  APPROVE: 'aprobacion_articulo',
  PUBLISH: 'publicacion_articulo',
  ARCHIVE: 'archivo_articulo',
};

/** Strapi señaliza el documento ausente con 404 en el error del helper REST (src/lib/strapi.ts). */
function esNotFound(err: any): boolean {
  return /HTTP 404/.test(String(err?.message || ''));
}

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
  let rev: any;
  try {
    // Strapi 404 = revisión inexistente: se traduce a 404 propio del envelope, no a 500.
    rev = (await strapiFetchOne('revisiones-articulo', id)).data;
  } catch (err: any) {
    if (esNotFound(err)) return opJson({ ok: false, error: 'Revisión no encontrada' }, 404);
    return opJson({ ok: false, error: err?.message || 'Error cargando la revisión' }, 500);
  }
  try {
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

    // VE-03 · verificación en lectura, camino operativo (Studio). Una fila que afirma estar
    // sellada (trae digest de cualquier esquema, o está publicada) debe VERIFICAR contra el
    // contenido actual antes de cualquier mutación. `APPROVE` es la única acción que re-sella,
    // así que es también la vía de reparación de una fila heredada: verificarla antes sería
    // impedir que se ponga al día. Un fallo aquí NO se revierte: no se mutó nada.
    if (accion !== 'APPROVE' && revisionAfirmaSellada(rev)) {
      const sello = verificarSelloRevision(rev, clave);
      if (!sello.ok) {
        console.error('[kh13][transicion] sello no verificado: se rechaza la transición', {
          revision: id, accion, code: sello.code, digest_esquema: sello.esquema,
        });
        return opJson({
          ok: false,
          code: 'sello_no_verificable',
          error: `El digest almacenado no verifica el contenido íntegro de la revisión (${sello.code}). `
            + 'Nada fue modificado; revise la fila antes de reintentar.',
        }, 409);
      }
    }

    const patch: Record<string, any> = {
      estado: v.nextEstado,
      motivo,
      lock_version: Number(rev.lock_version) + 1,
    };
    // Al aprobar se fija el digest; al publicar se marca aprobador/fecha.
    // VE-03: el sello `kh13.digest.v1` cubre la revisión ENTERA (identidad canónica, numero,
    // titulo, resumen, cuerpo, fuentes), no solo el cuerpo. Si la canonicalización falla,
    // la aprobación FALLA CERRADO: un sello parcial sería peor que ninguno.
    if (accion === 'APPROVE') {
      // VE-03 (Task 3 §3): si la fila ya tiene un sello v1, verificar antes de re-sellar.
      // APPROVE sigue siendo la vía de reparación (re-sella encima), pero ahora el aviso
      // distingue «reparación de fila legada» de «el sello estaba roto».
      if (esquemaDigest(rev.digest) === 'v1') {
        const selloPrevio = verificarSelloRevision(rev, clave);
        if (!selloPrevio.ok) {
          console.warn('[kh13][transicion] APPROVE re-sella una fila con sello v1 que no verifica', {
            revision: id, code: selloPrevio.code, esquema_previo: 'v1',
          });
        }
      } else if (String(rev.digest || '').trim()) {
        console.warn('[kh13][transicion] se re-sella una revisión que ya traía digest', {
          revision: id, esquema_previo: esquemaDigest(rev.digest),
        });
      }
      try {
        patch.digest = sellarRevision(rev, clave);
      } catch (err: any) {
        console.error('[kh13][transicion] no se pudo calcular el sello de la revisión', {
          revision: id, error: err?.message || 'error', code: err?.code || 'sello_no_calculable',
        });
        return opJson({
          ok: false,
          code: err?.code === 'identidad_no_canonica' ? 'identidad_no_canonica' : 'sello_no_calculable',
          error: `No se puede aprobar sin sello íntegro: ${err?.message || 'canonicalización rechazada'}`,
        }, 409);
      }
    }
    if (accion === 'PUBLISH') {
      patch.aprobador = auth.session.username;
      patch.publicada_at = new Date().toISOString();
      // VE-03 (Task 3 §4): una fila publicada nunca puede quedar sin sello verificable.
      // Si el sello no es v1 y es calculable, calcularlo en el mismo patch. Si no es
      // calculable, la transición falla cerrada con 409.
      const esquemaActual = esquemaDigest(rev.digest);
      if (esquemaActual !== 'v1') {
        try {
          patch.digest = sellarRevision(rev, clave);
        } catch (err: any) {
          console.error('[kh13][transicion] PUBLISH: sello no calculable, falla cerrada', {
            revision: id, error: err?.message || 'error', code: err?.code || 'sello_no_calculable',
          });
          return opJson({
            ok: false,
            code: err?.code === 'identidad_no_canonica' ? 'identidad_no_canonica' : 'sello_no_calculable',
            error: `No se puede publicar sin sello íntegro: ${err?.message || 'canonicalización rechazada'}`,
          }, 409);
        }
      }
    }
    // Archivar la vigente la retira en el mismo paso (spec §4 paso 7); es_vigente es mutable.
    if (accion === 'ARCHIVE') patch.es_vigente = false;
    const updated = await strapiUpdate('revisiones-articulo', id, patch);

    // Reversión en DOS escrituras. La fila ya transicionada puede estar inmutable
    // (aprobada con digest) y su lifecycle solo admite claves de workflow, así que mezclar
    // `digest` en el mismo patch provocaba un 400 que anulaba la reversión (R15):
    // (a) workflow/estado al valor previo, (b) `digest` al valor previo solo si esta
    // transición lo escribió, ya con la fila mutable. Nunca `digest` en (a).
    const revertir = async (): Promise<{ ok: boolean; error?: string }> => {
      try {
        await strapiUpdate('revisiones-articulo', id, {
          estado: rev.estado,
          lock_version: Number(rev.lock_version),
          motivo: rev.motivo ?? null,
          aprobador: rev.aprobador ?? null,
          publicada_at: rev.publicada_at ?? null,
          ...(accion === 'ARCHIVE' ? { es_vigente: rev.es_vigente ?? false } : {}),
        });
        if (patch.digest) await strapiUpdate('revisiones-articulo', id, { digest: rev.digest ?? null });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'la reversión fue rechazada' };
      }
    };

    // La bitácora es append-only: se registra el retiro en vez de borrar la entrada previa.
    const registrarRetiro = async (motivoRetiro: string) => {
      await strapiCreate('registros-editoriales', buildAuditEntry({
        accion: 'retiro_articulo',
        actorUsername: auth.session.username, actorRole: auth.session.role,
        clave,
        estadoAnterior: v.nextEstado, estadoNuevo: rev.estado,
        motivo: motivoRetiro,
        metadata: { numero: rev.numero, lock_version: Number(rev.lock_version), revertida: true },
      })).catch(() => {});
    };

    // Si la reversión misma falla, NO se afirma que la transición fue revertida.
    const falloReversion = (error: string) => opJson({
      ok: false,
      code: 'reversion_fallida',
      error: `Fallo la transición y no se pudo revertir (${error}); revise el estado de la revisión antes de reintentar`,
    }, 500);

    // Auditoría estricta: si falla, se revierte la transición.
    try {
      // T10 (KH-13.1-R1): attest estructurado en APPROVE. Metadata que documenta el tipo
      // de revisión, fuentes consultadas, limitaciones y quién aprueba. Ligado al digest
      // para que el attest no pueda separarse de la revisión que aprueba.
      // NOTA: No sustituye un dictamen profesional (jurídico, pedagógico, técnico).
      const metadata: Record<string, any> = {
        numero: rev.numero,
        lock_version: patch.lock_version,
        digest: patch.digest || rev.digest || null,
      };
      if (accion === 'APPROVE' && body.attest) {
        const attest = body.attest;
        metadata.attest = {
          tipo_revision: String(attest.tipo_revision || '').trim() || null,
          fuentes_consultadas: Array.isArray(attest.fuentes_consultadas)
            ? attest.fuentes_consultadas.map((f: any) => String(f || '').trim()).filter(Boolean)
            : [],
          limitaciones: String(attest.limitaciones || '').trim() || null,
          quien_aprueba: String(attest.quien_aprueba || auth.session.username).trim(),
          nota: 'Este attest no sustituye un dictamen profesional.',
        };
      }
      await strapiCreate('registros-editoriales', buildAuditEntry({
        accion: AUDIT_POR_ACCION[accion] || 'transicion_articulo',
        actorUsername: auth.session.username, actorRole: auth.session.role,
        clave,
        estadoAnterior: rev.estado, estadoNuevo: v.nextEstado, motivo,
        metadata,
      }));
    } catch (auditErr: any) {
      const r = await revertir();
      if (!r.ok) {
        console.error('[kh13][transicion] reversión fallida tras fallo de auditoría', {
          revision: id, accion, error: r.error, auditoria: auditErr?.message || 'error',
        });
        await registrarRetiro(`Auditoría fallida y reversión incompleta: ${r.error}`);
        return falloReversion(r.error || 'error');
      }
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
        const r = await revertir();
        await registrarRetiro(
          `Promoción de vigente fallida: ${promoErr?.message || 'error'}`
          + (r.ok ? '' : ` (reversión incompleta: ${r.error})`),
        );
        if (!r.ok) {
          console.error('[kh13][transicion] reversión fallida tras fallo de promoción', {
            revision: id, accion, error: r.error, promocion: promoErr?.message || 'error',
          });
          return falloReversion(r.error || 'error');
        }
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
