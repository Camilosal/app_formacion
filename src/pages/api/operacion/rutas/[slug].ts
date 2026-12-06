import type { APIRoute } from 'astro';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { normalizeRoutePackageOffer } from '../../../../lib/kh12-commerce-core.mjs';
import {
  normalizeEtapas,
  validateRouteStructureAndReadiness,
} from '../../../../lib/kh12-routes-core.mjs';
import {
  buildReservasSlugMap,
  fetchReservasEcosystemCatalog,
  loadRouteDetailBySlug,
} from '../../../../lib/kh12-routes-loader';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiDelete, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

async function syncAuxiliaryRelations(auxRelations: Array<Record<string, any>>) {
  if (!Array.isArray(auxRelations) || auxRelations.length === 0) return 0;
  let created = 0;
  const existingRes = await strapiFetch<Record<string, any>>('relaciones-recurso', {
    pagination: { pageSize: 200 },
  }).catch(() => ({ data: [] }));
  const existingKeys = new Set(
    (existingRes.data || []).map(
      (r) => `${r.origen_document_id || ''}|${r.destino_document_id || ''}|${r.tipo_relacion || ''}`,
    ),
  );

  for (const rel of auxRelations) {
    const key = `${rel.origen_document_id}|${rel.destino_document_id}|${rel.tipo_relacion}`;
    if (existingKeys.has(key)) continue;
    await strapiCreate('relaciones-recurso', {
      origen: rel.origen_document_id,
      destino: rel.destino_document_id,
      origen_document_id: rel.origen_document_id,
      destino_document_id: rel.destino_document_id,
      tipo_relacion: rel.tipo_relacion,
      orden: rel.orden,
      notas: rel.notas,
    }).catch(() => {});
    existingKeys.add(key);
    created += 1;
  }
  return created;
}

export const GET: APIRoute = async ({ params, request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const slug = String(params.slug || '').trim();
  if (!slug) return opJson({ ok: false, error: 'slug requerido' }, 400);

  try {
    const detail = await loadRouteDetailBySlug(slug, { includeDraft: true });
    if (!detail.ruta) return opJson({ ok: false, error: 'Ruta no encontrada' }, 404);

    const scopeErr = assertOperatorBrandScope(auth.session, detail.ruta);
    if (scopeErr) return scopeErr;

    const readiness = validateRouteStructureAndReadiness({
      ruta: detail.ruta,
      etapas: detail.etapas,
      reservasCatalogBySlug: detail.reservasMap,
    });

    return opJson({
      ok: true,
      ruta: detail.ruta,
      etapas: detail.etapas,
      readiness,
      reservasDegraded: detail.reservasDegraded,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando ruta' }, 500);
  }
};

export const PATCH: APIRoute = async ({ params, request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const slug = String(params.slug || '').trim();
  if (!slug) return opJson({ ok: false, error: 'slug requerido' }, 400);

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  try {
    const detail = await loadRouteDetailBySlug(slug, { includeDraft: true });
    if (!detail.ruta) return opJson({ ok: false, error: 'Ruta no encontrada' }, 404);

    const action = String(body.action || 'save_structure').trim();
    const requiredCap =
      action === 'publish'
        ? GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH
        : GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT;

    const capErr = assertOperatorCapability(auth.session, detail.ruta, requiredCap);
    if (capErr) return capErr;

    const reservasRes = await fetchReservasEcosystemCatalog({ bypassCache: true });
    const reservasMap = buildReservasSlugMap(reservasRes.items);

    // 1. Actualizar campos básicos si vienen
    const patchFields: Record<string, unknown> = {};
    for (const k of ['titulo', 'subtitulo', 'objetivo_central', 'resultado_esperado', 'resumen', 'categoria_slug', 'nivel', 'duracion_estimada_texto', 'madurez_tecnica']) {
      if (body[k] !== undefined) patchFields[k] = body[k];
    }
    if (body.oferta_paquete_json !== undefined) {
      patchFields.oferta_paquete_json = normalizeRoutePackageOffer(body.oferta_paquete_json, detail.ruta);
    }

    if (Object.keys(patchFields).length > 0) {
      await strapiUpdate('rutas-conocimiento', detail.ruta.documentId, patchFields, { status: 'draft' });
    }

    // 2. Si vienen etapas nuevas en el payload, validarlas antes de persistir
    let etapasAValidar = detail.etapas;
    if (Array.isArray(body.etapas)) {
      const resourceSlugs = new Set<string>();
      for (const et of body.etapas) {
        for (const n of et?.nodos || []) {
          if (n?.recursoSlug) resourceSlugs.add(String(n.recursoSlug).trim());
        }
      }

      const recursoBySlug = new Map<string, Record<string, any>>();
      if (resourceSlugs.size > 0) {
        const [pubRecs, draftRecs] = await Promise.all([
          strapiFetch<Record<string, any>>('recursos-conocimiento', {
            status: 'published',
            filters: { slug: { $in: Array.from(resourceSlugs) } },
            pagination: { pageSize: 100 },
          }),
          strapiFetch<Record<string, any>>('recursos-conocimiento', {
            status: 'draft',
            filters: { slug: { $in: Array.from(resourceSlugs) } },
            pagination: { pageSize: 100 },
          }),
        ]);
        for (const r of draftRecs.data || []) recursoBySlug.set(r.slug, r);
        for (const r of pubRecs.data || []) recursoBySlug.set(r.slug, r);
      }

      const candidateEtapas = body.etapas.map((et: any, eIdx: number) => ({
        codigo: String(et?.codigo || `${slug}-etapa-${eIdx + 1}`).trim(),
        titulo: String(et?.titulo || '').trim(),
        orden: Number(et?.orden ?? eIdx + 1) || eIdx + 1,
        objetivo_etapa: String(et?.objetivo_etapa || '').trim() || null,
        criterio_cierre: String(et?.criterio_cierre || '').trim() || null,
        requiere_etapa_previa: Boolean(et?.requiere_etapa_previa),
        duracion_estimada_texto: String(et?.duracion_estimada_texto || '').trim() || null,
        nodos: (Array.isArray(et?.nodos) ? et.nodos : []).map((n: any, nIdx: number) => {
          const recSlug = String(n?.recursoSlug || n?.recurso?.slug || '').trim();
          const extSlug = String(n?.reserva_recurso_slug || '').trim();
          const extItem = extSlug ? reservasMap.get(extSlug) : null;
          return {
            codigo: String(n?.codigo || `${slug}-e${eIdx + 1}-n${nIdx + 1}`).trim(),
            orden: Number(n?.orden ?? nIdx + 1) || nIdx + 1,
            tipo_nodo: String(n?.tipo_nodo || '').trim(),
            criticidad: String(n?.criticidad || 'obligatorio').trim(),
            titulo_override: String(n?.titulo_override || '').trim() || null,
            rol_en_ruta: String(n?.rol_en_ruta || '').trim(),
            recurso: recSlug ? recursoBySlug.get(recSlug) || { slug: recSlug } : null,
            reserva_recurso_slug: extSlug || null,
            reserva_recurso_id: String(n?.reserva_recurso_id || extItem?.documentId || '').trim() || null,
            reserva_origen: String(n?.reserva_origen || extItem?.origen || '').trim() || null,
            reserva_subgrupo:
              n?.tipo_nodo === 'bien_fisico_tienda'
                ? 'bien_fisico_2a'
                : n?.tipo_nodo === 'servicio_fisico_tienda'
                  ? 'servicio_fisico_2b'
                  : null,
            config_json: n?.config_json && typeof n.config_json === 'object' ? n.config_json : null,
          };
        }),
      }));

      const structCheck = validateRouteStructureAndReadiness({
        ruta: { ...detail.ruta, ...patchFields },
        etapas: candidateEtapas,
        reservasCatalogBySlug: reservasMap,
      });

      // Bloquear siempre invariantes duros (anidamiento o Grupo 2c), incluso en borrador
      const hardBlockers = structCheck.blockers.filter(
        (b) => b.includes('programa_ruta') || b.includes('Grupo 2c') || b.includes('incompatible con') || b.includes('no referencia un recurso'),
      );
      if (hardBlockers.length > 0) {
        return opJson({ ok: false, code: 'route_invariant_violation', errors: hardBlockers }, 422);
      }

      // Reemplazar etapas/nodos existentes por la versión validada
      for (const oldEt of detail.etapas) {
        for (const oldNodo of oldEt.nodos || []) {
          if (oldNodo?.documentId) await strapiDelete('nodos-ruta', oldNodo.documentId).catch(() => {});
        }
        if (oldEt?.documentId) await strapiDelete('etapas-ruta', oldEt.documentId).catch(() => {});
      }

      for (const et of candidateEtapas) {
        const createdEt = await strapiCreate<Record<string, any>>('etapas-ruta', {
          codigo: et.codigo,
          titulo: et.titulo,
          orden: et.orden,
          objetivo_etapa: et.objetivo_etapa,
          criterio_cierre: et.criterio_cierre,
          requiere_etapa_previa: et.requiere_etapa_previa,
          duracion_estimada_texto: et.duracion_estimada_texto,
          ruta: detail.ruta.documentId,
        });
        const etDocId = createdEt.data?.documentId;
        for (const n of et.nodos) {
          await strapiCreate('nodos-ruta', {
            codigo: n.codigo,
            orden: n.orden,
            tipo_nodo: n.tipo_nodo,
            criticidad: n.criticidad,
            titulo_override: n.titulo_override,
            rol_en_ruta: n.rol_en_ruta,
            etapa: etDocId,
            ...(n.recurso?.documentId ? { recurso: n.recurso.documentId } : {}),
            ...(n.reserva_recurso_slug ? { reserva_recurso_slug: n.reserva_recurso_slug } : {}),
            ...(n.reserva_recurso_id ? { reserva_recurso_id: n.reserva_recurso_id } : {}),
            ...(n.reserva_origen ? { reserva_origen: n.reserva_origen } : {}),
            ...(n.reserva_subgrupo ? { reserva_subgrupo: n.reserva_subgrupo } : {}),
            ...(n.config_json ? { config_json: n.config_json } : {}),
          });
        }
      }

      etapasAValidar = normalizeEtapas(candidateEtapas);
    }

    const refreshed = await loadRouteDetailBySlug(slug, { includeDraft: true });
    const finalReadiness = validateRouteStructureAndReadiness({
      ruta: refreshed.ruta || detail.ruta,
      etapas: refreshed.etapas || etapasAValidar,
      reservasCatalogBySlug: reservasMap,
    });

    let syncedRelations = 0;
    if (finalReadiness.auxRelations.length > 0) {
      syncedRelations = await syncAuxiliaryRelations(finalReadiness.auxRelations);
    }

    if (action === 'publish') {
      if (!finalReadiness.eligible) {
        return opJson(
          {
            ok: false,
            code: 'route_readiness_failed',
            error: 'La ruta no cumple los requisitos mínimos para publicarse.',
            blockers: finalReadiness.blockers,
          },
          422,
        );
      }
      await strapiUpdate(
        'rutas-conocimiento',
        detail.ruta.documentId,
        { estado_editorial: 'publicado' },
        { status: 'published' },
      );
    }

    const latest = await loadRouteDetailBySlug(slug, { includeDraft: true });
    return opJson({
      ok: true,
      ruta: latest.ruta,
      etapas: latest.etapas,
      readiness: finalReadiness,
      syncedRelations,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error actualizando ruta' }, 500);
  }
};

export const DELETE: APIRoute = async ({ params, request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const slug = String(params.slug || '').trim();
  if (!slug) return opJson({ ok: false, error: 'slug requerido' }, 400);

  try {
    const detail = await loadRouteDetailBySlug(slug, { includeDraft: true });
    if (!detail.ruta) return opJson({ ok: false, error: 'Ruta no encontrada' }, 404);

    const capErr = assertOperatorCapability(auth.session, detail.ruta, GOVERNANCE_CAPABILITIES.ARCHIVE_RESOURCE);
    if (capErr) return capErr;

    await strapiUpdate(
      'rutas-conocimiento',
      detail.ruta.documentId,
      { estado_editorial: 'archivado' },
      { status: detail.ruta.estado_editorial === 'publicado' ? 'published' : 'draft' },
    );

    return opJson({ ok: true, archived: true });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error archivando ruta' }, 500);
  }
};
