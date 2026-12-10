import type { APIRoute } from 'astro';
import {
  EDITORIAL_STATES,
  MATURITY_LEVELS,
  RESOURCE_TYPES,
  DELIVERY_MODALITIES,
  validatePedagogicalMetadata,
  validateAcompanamientoDefinition,
  evaluateAcompanamientoGovernance,
} from '../../../../lib/kh-domain-core.mjs';
import {
  GOVERNANCE_CAPABILITIES,
  hasOperatorCapability,
  operatorMatchesResourceBrand,
  scanForbiddenVakContent,
} from '../../../../lib/kh-governance-core.mjs';
import { loadEditableResourceBundle, recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { syncProgramaFichaDesdeRecurso } from '../../../../lib/ficha-programa-sync';
import { syncRecursoToReservas } from '../../../../lib/reservas-sync';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

const LICENSES = new Set([
  'abierta_cc_by',
  'abierta_cc_by_nc_sa',
  'uso_personal_no_redistribuible',
  'uso_comercial_proyecto',
  'institucional',
]);

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const slug = (url.searchParams.get('slug') || '').trim();
  try {
    if (slug) {
      const bundle =
        (await loadKnowledgeResourceBundle({ recursoSlug: slug, status: 'published' })) ||
        (await loadKnowledgeResourceBundle({ recursoSlug: slug, status: 'draft' }));
      if (!bundle) return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
      const scopeErr = assertOperatorBrandScope(auth.session, bundle.recurso);
      if (scopeErr) return scopeErr;
      const oferta = selectOfferForRequest(bundle);
      const readiness = evaluateBundleReadiness(bundle, oferta);
      return opJson({ ok: true, ...bundle, readiness });
    }

    const [pubRes, draftRes] = await Promise.all([
      strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        populate: ['marca', 'programa_aprendizaje'],
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'draft',
        populate: ['marca', 'programa_aprendizaje'],
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 100 },
      }),
    ]);

    const byDocId = new Map<string, Record<string, any>>();
    for (const r of [...(pubRes.data || []), ...(draftRes.data || [])]) {
      if (!r?.documentId) continue;
      if (!byDocId.has(r.documentId)) byDocId.set(r.documentId, r);
    }

    const recursos: Array<Record<string, any>> = [];
    for (const rec of byDocId.values()) {
      if (!operatorMatchesResourceBrand(auth.session, rec)) continue;
      const bundle =
        (await loadKnowledgeResourceBundle({ recursoDocumentId: rec.documentId, status: 'published' })) ||
        (await loadKnowledgeResourceBundle({ recursoDocumentId: rec.documentId, status: 'draft' }));
      const oferta = bundle ? selectOfferForRequest(bundle) : null;
      const readiness = bundle ? evaluateBundleReadiness(bundle, oferta) : null;
      recursos.push({
        documentId: rec.documentId,
        slug: rec.slug,
        titulo: rec.titulo,
        tipo_recurso: rec.tipo_recurso,
        acompanamiento_subtipo: rec.acompanamiento_json?.subtipo || null,
        modalidad_entrega: rec.modalidad_entrega,
        estado_editorial: rec.estado_editorial,
        madurez_tecnica: rec.madurez_tecnica,
        estado_produccion: rec.estado_produccion,
        licencia_tipo: rec.licencia_tipo,
        marcaSlug: rec.marca?.slug || null,
        marcaNombre: rec.marca?.nombre || null,
        programaSlug: rec.programa_aprendizaje?.slug || null,
        versionVigente: bundle?.versionVigente?.semver || null,
        activosCount: bundle?.activos?.length || 0,
        ofertaPrincipal: oferta
          ? {
            codigo: oferta.codigo,
            esGratuita: Boolean(oferta.es_gratuita),
            precioCop: Number(oferta.precio_cop || 0),
            disponibilidad: oferta.disponibilidad_comercial,
            versionScope: oferta.version_scope,
          }
          : null,
        readiness,
      });
    }

    return opJson({ ok: true, recursos });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando recursos' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const titulo = String(body.titulo || '').trim();
  const slug = String(body.slug || '').trim().toLowerCase();
  const documentId = String(body.documentId || '').trim();
  const tipoRecurso = String(body.tipo_recurso || '').trim();
  const modalidadEntrega = String(body.modalidad_entrega || '').trim();
  const licenciaTipo = body.licencia_tipo ? String(body.licencia_tipo).trim() : null;
  const madurezTecnica = body.madurez_tecnica ? String(body.madurez_tecnica).trim() : 'preliminar';
  const estadoEditorial = body.estado_editorial ? String(body.estado_editorial).trim() : 'borrador';
  const estadoProduccion = body.estado_produccion ? String(body.estado_produccion).trim() : 'en_produccion';

  if (!titulo || (!slug && !documentId)) {
    return opJson({ ok: false, error: 'titulo y slug (o documentId) son requeridos.' }, 400);
  }
  if (!RESOURCE_TYPES.includes(tipoRecurso)) {
    return opJson({ ok: false, error: `tipo_recurso inválido: ${tipoRecurso}` }, 400);
  }
  if (!DELIVERY_MODALITIES.includes(modalidadEntrega)) {
    return opJson({ ok: false, error: `modalidad_entrega inválida: ${modalidadEntrega}` }, 400);
  }
  if (licenciaTipo && !LICENSES.has(licenciaTipo)) {
    return opJson({ ok: false, error: `licencia_tipo inválida: ${licenciaTipo}` }, 400);
  }
  if (!MATURITY_LEVELS.includes(madurezTecnica)) {
    return opJson({ ok: false, error: `madurez_tecnica inválida: ${madurezTecnica}` }, 400);
  }
  if (!EDITORIAL_STATES.includes(estadoEditorial)) {
    return opJson({ ok: false, error: `estado_editorial inválido: ${estadoEditorial}` }, 400);
  }

  const pedCheck = validatePedagogicalMetadata(body);
  if (!pedCheck.ok) {
    return opJson({ ok: false, error: pedCheck.error }, 400);
  }
  let normalizedAcompanamiento: Record<string, any> | null | undefined = undefined;
  if (body.acompanamiento_json !== undefined) {
    const acompCheck = validateAcompanamientoDefinition(body.acompanamiento_json);
    if (!acompCheck.ok) {
      return opJson({ ok: false, error: acompCheck.errors.join('; ') }, 400);
    }
    normalizedAcompanamiento = acompCheck.normalized;
  }
  const vakHits = scanForbiddenVakContent({
    titulo,
    subtitulo: body.subtitulo,
    resumen: body.resumen,
    descripcion: body.descripcion,
    procedencia_json: body.procedencia_json,
    gobernanza_json: body.gobernanza_json,
    acompanamiento_json: normalizedAcompanamiento,
  });
  if (vakHits.length > 0) {
    return opJson(
      { ok: false, code: 'vak_forbidden', error: `Contenido VAK / neuromito prohibido: ${vakHits[0].reason}` },
      400,
    );
  }

  try {
    let marcaDocId = String(body.marcaDocumentId || '').trim() || null;
    let marcaRecord: Record<string, any> | null = null;
    if (marcaDocId) {
      const mRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { documentId: { $eq: marcaDocId } },
        pagination: { pageSize: 1 },
      }).catch(() => ({ data: [] }));
      marcaRecord = mRes.data?.[0] || null;
    } else if (body.marcaSlug) {
      const mRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { slug: { $eq: String(body.marcaSlug).trim() } },
        pagination: { pageSize: 1 },
      });
      marcaRecord = mRes.data?.[0] || null;
      marcaDocId = marcaRecord?.documentId || null;
    }

    const scopeTarget = {
      slug,
      marca: marcaRecord || (body.marcaSlug ? { slug: body.marcaSlug } : null),
    };
    const capErr = assertOperatorCapability(auth.session, scopeTarget, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT);
    if (capErr) return capErr;

    const existingEditable = await loadEditableResourceBundle({
      recursoDocumentId: documentId || undefined,
      recursoSlug: slug || undefined,
    });
    const existingRec = existingEditable?.bundle?.recurso || null;

    const isSuperadmin = auth.session.role === 'superadmin';
    if (!isSuperadmin) {
      const previousEditorial = existingRec?.estado_editorial || 'borrador';
      if (estadoEditorial !== previousEditorial) {
        return opJson(
          {
            ok: false,
            code: 'editorial_workflow_required',
            error: 'Las transiciones de estado_editorial deben realizarse mediante el flujo auditado /api/operacion/recursos/gobernanza.',
          },
          409,
        );
      }
      if (
        existingRec?.madurez_tecnica &&
        madurezTecnica !== existingRec.madurez_tecnica &&
        !hasOperatorCapability(auth.session, GOVERNANCE_CAPABILITIES.UPDATE_MATURITY, scopeTarget)
      ) {
        return opJson(
          {
            ok: false,
            code: 'maturity_role_forbidden',
            error: 'Tu rol editorial no puede modificar madurez_tecnica sin aprobación técnica.',
          },
          403,
        );
      }
    }

    let programaDocId = String(body.programaDocumentId || '').trim() || null;
    if (!programaDocId && body.programaSlug) {
      const pRes = await strapiFetch<Record<string, any>>('programas', {
        status: 'published',
        filters: { slug: { $eq: String(body.programaSlug).trim() } },
        pagination: { pageSize: 1 },
      });
      programaDocId = pRes.data?.[0]?.documentId || null;
    }

    if (
      normalizedAcompanamiento &&
      body.acompanamiento_json &&
      typeof body.acompanamiento_json === 'object' &&
      existingRec?.acompanamiento_json &&
      typeof existingRec.acompanamiento_json === 'object'
    ) {
      if (body.acompanamiento_json.especialista_habilitado === undefined) {
        normalizedAcompanamiento.especialista_habilitado = existingRec.acompanamiento_json.especialista_habilitado ?? null;
      }
      if (body.acompanamiento_json.capacidad_operativa === undefined) {
        normalizedAcompanamiento.capacidad_operativa = existingRec.acompanamiento_json.capacidad_operativa ?? null;
      }
    }

    let nextProcedencia = body.procedencia_json ?? undefined;
    const existingEstructura = existingRec?.procedencia_json?.estructura_contenido;
    if (existingEstructura) {
      const incomingObj =
        nextProcedencia && typeof nextProcedencia === 'object'
          ? nextProcedencia
          : existingRec?.procedencia_json && typeof existingRec.procedencia_json === 'object'
            ? existingRec.procedencia_json
            : {};
      if (!incomingObj.estructura_contenido) {
        nextProcedencia = {
          ...incomingObj,
          estructura_contenido: existingEstructura,
        };
      }
    }

    const payload: Record<string, any> = {
      titulo,
      ...(slug ? { slug } : {}),
      subtitulo: body.subtitulo !== undefined ? String(body.subtitulo || '').trim() || null : undefined,
      resumen: body.resumen !== undefined ? String(body.resumen || '').trim() || null : undefined,
      descripcion: body.descripcion !== undefined ? String(body.descripcion || '') : undefined,
      tipo_recurso: tipoRecurso,
      modalidad_entrega: modalidadEntrega,
      nivel: String(body.nivel || existingRec?.nivel || 'todos'),
      categoria_slug: body.categoria_slug || undefined,
      licencia_tipo: licenciaTipo || undefined,
      madurez_tecnica: madurezTecnica,
      estado_editorial: estadoEditorial,
      estado_produccion: estadoProduccion,
      procedencia_json: nextProcedencia,
      acompanamiento_json: normalizedAcompanamiento !== undefined ? normalizedAcompanamiento : undefined,
      momentos_necesidad: body.momentos_necesidad !== undefined ? body.momentos_necesidad : undefined,
      contextos_uso: body.contextos_uso !== undefined ? body.contextos_uso : undefined,
      actores_objetivo: body.actores_objetivo !== undefined ? body.actores_objetivo : undefined,
      anclas_sitio: body.anclas_sitio !== undefined ? body.anclas_sitio : undefined,
      objetivos_aplicacion_json: Array.isArray(body.objetivos_aplicacion_json) ? body.objetivos_aplicacion_json : undefined,
      competencias_tags_json: Array.isArray(body.competencias_tags_json) ? body.competencias_tags_json : undefined,
      modalidad_ayuda_inmediata: body.modalidad_ayuda_inmediata !== undefined ? body.modalidad_ayuda_inmediata : undefined,
      ...(marcaDocId ? { marca: marcaDocId } : {}),
      ...(programaDocId ? { programa_aprendizaje: programaDocId } : {}),
    };

    const targetDocId = documentId || existingRec?.documentId || '';
    const shouldPublish =
      ['publicado', 'en_actualizacion', 'archivado', 'retirado'].includes(estadoEditorial) || body.publicar === true;

    if (tipoRecurso === 'acompanamiento' && (estadoEditorial === 'publicado' || body.publicar === true)) {
      const candidate = {
        ...(existingRec || {}),
        tipo_recurso: tipoRecurso,
        modalidad_entrega: modalidadEntrega,
        licencia_tipo: licenciaTipo ?? existingRec?.licencia_tipo,
        procedencia_json: body.procedencia_json ?? existingRec?.procedencia_json,
        gobernanza_json: body.gobernanza_json ?? existingRec?.gobernanza_json,
        acompanamiento_json:
          normalizedAcompanamiento !== undefined ? normalizedAcompanamiento : existingRec?.acompanamiento_json,
      };
      const acompGov = evaluateAcompanamientoGovernance(candidate);
      if (!acompGov.ok) {
        return opJson(
          {
            ok: false,
            code: 'acompanamiento_governance_incomplete',
            error: `Un acompañamiento incompleto no puede publicarse. Bloqueadores: ${acompGov.blockers.join(', ')}.`,
            blockers: acompGov.blockers,
          },
          409,
        );
      }
      const existingVersion = existingEditable?.bundle?.versionVigente;
      if (!existingVersion || existingVersion.estado !== 'publicada' || !existingVersion.es_vigente) {
        return opJson(
          {
            ok: false,
            code: 'acompanamiento_version_required',
            error: 'Un acompañamiento requiere versión vigente publicada antes de publicarse.',
            blockers: ['sin_version_vigente_publicada'],
          },
          409,
        );
      }
    }
    const saved = targetDocId
      ? await strapiUpdate<Record<string, any>>('recursos-conocimiento', targetDocId, payload, {
        status: shouldPublish ? 'published' : 'draft',
      })
      : await strapiCreate<Record<string, any>>('recursos-conocimiento', payload, {
        status: shouldPublish ? 'published' : 'draft',
      });

    // Ficha única: el recurso manda. Se replican en el programa los 7 campos
    // duplicados para que aula y certificados no diverjan de la vitrina.
    const destinoProgramaDocId =
      programaDocId || existingRec?.programa_aprendizaje?.documentId || saved.data?.programa_aprendizaje || '';
    const fichaFuente = {
      titulo,
      slug: slug || existingRec?.slug || saved.data?.slug || '',
      subtitulo: payload.subtitulo ?? existingRec?.subtitulo ?? '',
      descripcion: payload.descripcion ?? existingRec?.descripcion ?? '',
      nivel: String(body.nivel || existingRec?.nivel || 'todos'),
      portada: existingRec?.portada || saved.data?.portada || null,
      marca: marcaRecord || existingRec?.marca || null,
    };
    const programaSync = destinoProgramaDocId
      ? await syncProgramaFichaDesdeRecurso(destinoProgramaDocId, fichaFuente)
      : { ok: true, skipped: true, synced: [] as string[] };

    await recordGovernanceAudit({
      recurso: {
        ...saved.data,
        marca: marcaRecord || existingRec?.marca || (body.marcaSlug ? { slug: body.marcaSlug } : null),
      },
      operatorSession: auth.session,
      accion: targetDocId ? 'actualizacion_ficha' : 'creacion_recurso',
      estadoEditorialAnterior: existingRec?.estado_editorial || null,
      estadoEditorialNuevo: saved.data.estado_editorial || estadoEditorial,
      madurezAnterior: existingRec?.madurez_tecnica || null,
      madurezNueva: saved.data.madurez_tecnica || madurezTecnica,
      estadoProduccionAnterior: existingRec?.estado_produccion || null,
      estadoProduccionNuevo: saved.data.estado_produccion || estadoProduccion,
      observaciones: targetDocId ? 'Actualización de metadatos de ficha' : 'Creación de recurso de conocimiento',
    });

    const bundle = await loadKnowledgeResourceBundle({
      recursoDocumentId: saved.data.documentId,
      status: shouldPublish ? 'published' : 'draft',
    });
    const oferta = bundle ? selectOfferForRequest(bundle) : null;
    const readiness = bundle ? evaluateBundleReadiness(bundle, oferta) : null;
    let reservasSync: Record<string, any> = { skipped: true, reason: 'no_paid_offer' };
    if (bundle && oferta && (!oferta.es_gratuita || oferta.reservas_recurso_slug)) {
      try {
        reservasSync = await syncRecursoToReservas(bundle.recurso, oferta, readiness || undefined);
      } catch (syncErr: any) {
        reservasSync = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
      }
    }

    return opJson({
      ok: true,
      recurso: saved.data,
      readiness,
      reservasSync,
      programaSync,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error guardando recurso' }, 500);
  }
};
