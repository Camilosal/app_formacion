import type { APIRoute } from 'astro';
import {
  EDITORIAL_ROLE_LABELS,
  GOVERNANCE_CAPABILITIES,
  PEDAGOGICAL_GATE_CRITERIA,
  PRODUCTION_STATES,
  evaluateEditorialTransition,
  evaluateFicha22Completeness,
  evaluateMaturityTransition,
  evaluatePedagogicalGate,
  hasOperatorCapability,
  listAllowedTransitionsForSession,
  normalizeEditorialRoles,
  normalizePedagogicalGate,
  operatorMatchesResourceBrand,
  scanForbiddenVakContent,
} from '../../../../lib/kh-governance-core.mjs';
import {
  listGovernanceAudit,
  loadEditableResourceBundle,
  recordGovernanceAudit,
} from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import { loadProgramCourseStructureCheck } from '../../../../lib/course-structure-server';
import { evaluateResourceStructureMinimums } from '../../../../lib/resource-structure-core.mjs';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { syncRecursoToReservas } from '../../../../lib/reservas-sync';
import { deleteResourceChunksFromQdrant } from '../../../../lib/kh-rag-qdrant';
import { strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function resolvePersistenceStatus(targetEditorialState: string, currentStrapiStatus: 'draft' | 'published'): 'draft' | 'published' {
  if (['publicado', 'en_actualizacion', 'archivado', 'retirado'].includes(targetEditorialState)) {
    return 'published';
  }
  // Si el recurso ya fue publicado antes, mantenemos sincronizada la fila published con estado no público
  // (ej. archivado -> borrador) para no romper populate de AccessGrant existentes; las vistas públicas filtran estado_editorial.
  return currentStrapiStatus === 'published' ? 'published' : 'draft';
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();
  const marcaSlug = (url.searchParams.get('marcaSlug') || '').trim().toLowerCase();
  const estadoEditorial = (url.searchParams.get('estadoEditorial') || '').trim();
  const editorialRoles = normalizeEditorialRoles(auth.session);

  try {
    if (recursoSlug) {
      const loaded = await loadEditableResourceBundle({ recursoSlug });
      if (!loaded) return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
      const scopeErr = assertOperatorBrandScope(auth.session, loaded.bundle.recurso);
      if (scopeErr) return scopeErr;

      const rec = loaded.bundle.recurso;
      const gob = rec.gobernanza_json && typeof rec.gobernanza_json === 'object' ? rec.gobernanza_json : {};
      const oferta = selectOfferForRequest(loaded.bundle);
      const readiness = evaluateBundleReadiness(loaded.bundle, oferta);
      const gate = evaluatePedagogicalGate({ recurso: rec, gobernanza: gob });
      const ficha22 = evaluateFicha22Completeness({ recurso: rec, bundle: loaded.bundle, gobernanza: gob });
      const allowedTransitions = listAllowedTransitionsForSession({
        estadoActual: rec.estado_editorial || 'borrador',
        operatorSession: auth.session,
        recurso: rec,
      });
      const courseStructureCheck =
        rec.programa_aprendizaje?.documentId && ['curso', 'programa_ruta'].includes(String(rec.tipo_recurso || ''))
          ? await loadProgramCourseStructureCheck(rec.programa_aprendizaje.documentId).catch(() => null)
          : null;
      const resourceStructureCheck = evaluateResourceStructureMinimums(rec, { ediciones: loaded.bundle.ediciones });
      const canUpdateMaturity = hasOperatorCapability(auth.session, GOVERNANCE_CAPABILITIES.UPDATE_MATURITY, rec);
      const historial = await listGovernanceAudit({
        operatorSession: auth.session,
        recursoSlug: rec.slug,
        pageSize: 60,
      });

      return opJson({
        ok: true,
        operator: {
          username: auth.session.username,
          role: auth.session.role,
          editorialRoles,
          roleLabels: editorialRoles.map((r) => EDITORIAL_ROLE_LABELS[r] || r),
          marcas: auth.session.marcas,
        },
        recurso: {
          documentId: rec.documentId,
          slug: rec.slug,
          titulo: rec.titulo,
          marcaSlug: rec.marca?.slug || null,
          marcaNombre: rec.marca?.nombre || null,
          estado_editorial: rec.estado_editorial || 'borrador',
          madurez_tecnica: rec.madurez_tecnica || 'preliminar',
          estado_produccion: rec.estado_produccion || 'identificado',
          licencia_tipo: rec.licencia_tipo || null,
          gobernanza_json: gob,
        },
        pedagogicalGate: gate,
        ficha22,
        readiness,
        courseStructureCheck,
        resourceStructureCheck,
        allowedTransitions,
        canUpdateMaturity,
        canEditFicha22: hasOperatorCapability(auth.session, GOVERNANCE_CAPABILITIES.EDIT_FICHA_22, rec),
        criteriaCatalog: PEDAGOGICAL_GATE_CRITERIA,
        historial,
      });
    }

    const [pubRes, draftRes, historial] = await Promise.all([
      strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        populate: ['marca', 'programa_aprendizaje'],
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 150 },
      }),
      strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'draft',
        populate: ['marca', 'programa_aprendizaje'],
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 150 },
      }),
      listGovernanceAudit({
        operatorSession: auth.session,
        marcaSlug: marcaSlug || undefined,
        pageSize: 60,
      }),
    ]);

    const byDoc = new Map<string, Record<string, any>>();
    for (const r of [...(draftRes.data || []), ...(pubRes.data || [])]) {
      if (!r?.documentId) continue;
      const prev = byDoc.get(r.documentId);
      if (!prev) {
        byDoc.set(r.documentId, r);
      } else {
        const curTs = Date.parse(String(r.updatedAt || '')) || 0;
        const prevTs = Date.parse(String(prev.updatedAt || '')) || 0;
        if (curTs > prevTs) byDoc.set(r.documentId, r);
      }
    }

    const items = [];
    for (const rec of byDoc.values()) {
      if (!operatorMatchesResourceBrand(auth.session, rec)) continue;
      if (marcaSlug && String(rec.marca?.slug || '').toLowerCase() !== marcaSlug) continue;
      if (estadoEditorial && String(rec.estado_editorial || 'borrador') !== estadoEditorial) continue;
      const gob = rec.gobernanza_json && typeof rec.gobernanza_json === 'object' ? rec.gobernanza_json : {};
      const gate = evaluatePedagogicalGate({ recurso: rec, gobernanza: gob });
      const ficha22 = evaluateFicha22Completeness({ recurso: rec, gobernanza: gob });
      items.push({
        documentId: rec.documentId,
        slug: rec.slug,
        titulo: rec.titulo,
        tipo_recurso: rec.tipo_recurso,
        marcaSlug: rec.marca?.slug || null,
        marcaNombre: rec.marca?.nombre || null,
        estado_editorial: rec.estado_editorial || 'borrador',
        madurez_tecnica: rec.madurez_tecnica || 'preliminar',
        estado_produccion: rec.estado_produccion || 'identificado',
        pedagogicalPassed: gate.passedCount,
        pedagogicalTotal: gate.totalCriteria,
        pedagogicalOk: gate.ok,
        ficha22Filled: ficha22.filled,
        ficha22Total: ficha22.total,
        allowedTransitions: listAllowedTransitionsForSession({
          estadoActual: rec.estado_editorial || 'borrador',
          operatorSession: auth.session,
          recurso: rec,
        }).map((t) => ({ to: t.to, label: t.label, requiresObservations: t.requiresObservations })),
        canUpdateMaturity: hasOperatorCapability(auth.session, GOVERNANCE_CAPABILITIES.UPDATE_MATURITY, rec),
        ultimaTransicion: gob?.ultimaTransicion || null,
      });
    }

    return opJson({
      ok: true,
      operator: {
        username: auth.session.username,
        role: auth.session.role,
        editorialRoles,
        roleLabels: editorialRoles.map((r) => EDITORIAL_ROLE_LABELS[r] || r),
        marcas: auth.session.marcas,
      },
      items,
      historial,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando tablero de gobernanza editorial' }, 500);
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

  const action = String(body.action || '').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const recursoDocumentId = String(body.recursoDocumentId || '').trim();
  const observaciones = String(body.observaciones || '').trim();

  if (!recursoSlug && !recursoDocumentId) {
    return opJson({ ok: false, error: 'recursoSlug o recursoDocumentId requerido.' }, 400);
  }

  try {
    const loaded = await loadEditableResourceBundle({ recursoSlug, recursoDocumentId });
    if (!loaded) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }

    const { bundle, strapiStatus: currentStrapiStatus } = loaded;
    const rec = bundle.recurso;
    const scopeErr = assertOperatorBrandScope(auth.session, rec);
    if (scopeErr) return scopeErr;

    const currentGob = rec.gobernanza_json && typeof rec.gobernanza_json === 'object' ? rec.gobernanza_json : {};
    const nowIso = new Date().toISOString();
    const editorialRoles = normalizeEditorialRoles(auth.session);
    const primaryEdRole = editorialRoles[0] || auth.session.role;

    if (action === 'transition_editorial') {
      const toState = String(body.toState || body.estado_editorial || '').trim();
      const criteriosPed =
        body.criteriosPedagogicos && typeof body.criteriosPedagogicos === 'object'
          ? body.criteriosPedagogicos
          : null;
      const criteriosTecnicos = String(body.criteriosTecnicos || '').trim();

      const evalRes = evaluateEditorialTransition({
        recurso: rec,
        bundle,
        toState,
        operatorSession: auth.session,
        observaciones,
        criteriosPedagogicos: criteriosPed,
        criteriosTecnicos,
        strictAuthorReviewerSeparation: Boolean(body.strictSeparation),
      });

      if (!evalRes.ok) {
        return opJson(
          {
            ok: false,
            code: evalRes.code,
            error: evalRes.error,
            ...(evalRes.gate ? { gate: evalRes.gate } : {}),
            ...(evalRes.blockers ? { blockers: evalRes.blockers } : {}),
          },
          evalRes.status || 409,
        );
      }

      if (
        toState === 'publicado' &&
        rec.programa_aprendizaje?.documentId &&
        ['curso', 'programa_ruta'].includes(String(rec.tipo_recurso || ''))
      ) {
        const courseCheck = await loadProgramCourseStructureCheck(rec.programa_aprendizaje.documentId);
        if (!courseCheck.ok) {
          return opJson(
            {
              ok: false,
              code: 'course_lessons_incomplete',
              error: courseCheck.summary,
              incompleteLessons: courseCheck.incompleteLessons,
            },
            409,
          );
        }
      }

      if (toState === 'publicado') {
        const resourceStructCheck = evaluateResourceStructureMinimums(rec, { ediciones: bundle.ediciones });
        if (resourceStructCheck.applicable && !resourceStructCheck.ok) {
          return opJson(
            {
              ok: false,
              code: 'resource_structure_incomplete',
              error: resourceStructCheck.summary,
              missing: resourceStructCheck.missing,
            },
            409,
          );
        }
      }

      const nextGob: Record<string, any> = {
        ...currentGob,
        ultimaTransicion: {
          de: evalRes.fromState,
          a: evalRes.toState,
          actor: auth.session.username,
          rol: primaryEdRole,
          motivo: observaciones || null,
          fecha: nowIso,
        },
      };

      if (toState === 'revision_tecnica') {
        nextGob.ultimaRevisionSolicitadaPor = auth.session.username;
      }

      if (evalRes.transition.action === 'aprobacion_tecnica') {
        nextGob.aprobacionTecnica = {
          aprobado: true,
          actor: auth.session.username,
          rol: primaryEdRole,
          fecha: nowIso,
          observaciones: observaciones || null,
          criteriosTecnicos: criteriosTecnicos || currentGob?.aprobacionTecnica?.criteriosTecnicos || observaciones || 'Aprobado en revisión técnica',
        };
      }

      if (criteriosPed || evalRes.gate) {
        const mergedGate = normalizePedagogicalGate({
          ...(currentGob.compuertaPedagogica || {}),
          ...(criteriosPed ? { criterios: criteriosPed } : {}),
        });
        nextGob.compuertaPedagogica = {
          ...mergedGate,
          estado: evalRes.gate?.ok ? 'aprobada' : toState === 'publicado' ? 'aprobada' : 'en_revision',
          actor: toState === 'publicado' || criteriosPed ? auth.session.username : mergedGate.actor,
          rol: toState === 'publicado' || criteriosPed ? primaryEdRole : mergedGate.rol,
          fecha: nowIso,
          observaciones: observaciones || mergedGate.observaciones,
        };
      }

      if (evalRes.transition.action === 'devolucion') {
        nextGob.ultimaDevolucion = {
          desde: evalRes.fromState,
          hacia: evalRes.toState,
          actor: auth.session.username,
          rol: primaryEdRole,
          observaciones,
          fecha: nowIso,
        };
      }

      const writeStatus = resolvePersistenceStatus(toState, currentStrapiStatus);
      const updated = await strapiUpdate<Record<string, any>>(
        'recursos-conocimiento',
        rec.documentId,
        {
          estado_editorial: toState,
          gobernanza_json: nextGob,
        },
        { status: writeStatus },
      );

      const audit = await recordGovernanceAudit(
        {
          recurso: rec,
          operatorSession: auth.session,
          accion: evalRes.transition.action,
          estadoEditorialAnterior: evalRes.fromState,
          estadoEditorialNuevo: evalRes.toState,
          madurezAnterior: rec.madurez_tecnica || null,
          madurezNueva: rec.madurez_tecnica || null,
          observaciones: observaciones || evalRes.transition.label,
          snapshotCompuerta: nextGob.compuertaPedagogica || null,
          metadata: {
            writeStatus,
            criteriosTecnicos: criteriosTecnicos || null,
          },
        },
        { strict: true },
      );

      if (['archivado', 'retirado', 'borrador'].includes(toState)) {
        await deleteResourceChunksFromQdrant(rec.slug).catch(() => {});
      }

      const refreshedLoaded = await loadEditableResourceBundle({ recursoDocumentId: rec.documentId });
      let oferta = refreshedLoaded ? selectOfferForRequest(refreshedLoaded.bundle) : null;
      let readiness = refreshedLoaded ? evaluateBundleReadiness(refreshedLoaded.bundle, oferta) : null;
      let ofertaActivada = false;
      let ofertaActivadaWarning: string | null = null;

      if (
        toState === 'publicado' &&
        Boolean(body.activarOfertaAlPublicar) &&
        refreshedLoaded &&
        oferta?.documentId &&
        oferta.disponibilidad_comercial === 'pausada'
      ) {
        const candidateReadiness = evaluateBundleReadiness(refreshedLoaded.bundle, {
          ...oferta,
          disponibilidad_comercial: 'disponible',
        });
        if (candidateReadiness.eligible) {
          const updatedOferta = await strapiUpdate<Record<string, any>>('ofertas-comerciales', oferta.documentId, {
            disponibilidad_comercial: 'disponible',
          });
          oferta = updatedOferta.data || { ...oferta, disponibilidad_comercial: 'disponible' };
          readiness = candidateReadiness;
          ofertaActivada = true;
          await recordGovernanceAudit(
            {
              recurso: refreshedLoaded.bundle.recurso,
              operatorSession: auth.session,
              accion: 'cambio_oferta',
              estadoEditorialAnterior: toState,
              estadoEditorialNuevo: toState,
              observaciones: 'Activación automática de oferta comercial (pausada → disponible) al publicar',
              metadata: {
                ofertaDocumentId: oferta.documentId,
                disponibilidadAnterior: 'pausada',
                disponibilidadNueva: 'disponible',
                automaticaAlPublicar: true,
              },
            },
            { strict: false },
          );
        } else {
          const blockerList = Array.isArray(candidateReadiness.blockers) ? candidateReadiness.blockers : [];
          ofertaActivadaWarning =
            'El recurso se publicó, pero la oferta siguió pausada porque aún faltan requisitos' +
            (blockerList.length > 0 ? `: ${blockerList.join(', ')}` : '.');
        }
      }

      let reservasSync: Record<string, any> | null = null;
      if (refreshedLoaded && oferta && (!oferta.es_gratuita || oferta.reservas_recurso_slug)) {
        try {
          reservasSync = await syncRecursoToReservas(refreshedLoaded.bundle.recurso, oferta, readiness || undefined);
        } catch (syncErr: any) {
          reservasSync = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
        }
      }

      return opJson({
        ok: true,
        action: evalRes.transition.action,
        recurso: updated.data,
        oferta,
        ofertaActivada,
        ofertaActivadaWarning,
        readiness,
        reservasSync,
        auditRecord: audit.record,
      });
    }

    if (action === 'update_maturity') {
      const toMaturity = String(body.madurez_tecnica || body.toMaturity || '').trim();
      const matRes = evaluateMaturityTransition({
        recurso: rec,
        toMaturity,
        operatorSession: auth.session,
        observaciones,
      });

      if (!matRes.ok) {
        return opJson({ ok: false, code: matRes.code, error: matRes.error }, matRes.status || 400);
      }

      const nextGob = {
        ...currentGob,
        ultimaEvaluacionMadurez: {
          de: matRes.fromMaturity,
          a: matRes.toMaturity,
          actor: auth.session.username,
          rol: primaryEdRole,
          observaciones,
          fecha: nowIso,
        },
      };

      const writeStatus = currentStrapiStatus;
      const updated = await strapiUpdate<Record<string, any>>(
        'recursos-conocimiento',
        rec.documentId,
        {
          madurez_tecnica: matRes.toMaturity,
          gobernanza_json: nextGob,
        },
        { status: writeStatus },
      );

      const audit = await recordGovernanceAudit(
        {
          recurso: rec,
          operatorSession: auth.session,
          accion: 'cambio_madurez',
          estadoEditorialAnterior: rec.estado_editorial || 'borrador',
          estadoEditorialNuevo: rec.estado_editorial || 'borrador',
          madurezAnterior: matRes.fromMaturity,
          madurezNueva: matRes.toMaturity,
          observaciones,
        },
        { strict: true },
      );

      return opJson({
        ok: true,
        action: 'cambio_madurez',
        recurso: updated.data,
        editorialStateUnchanged: rec.estado_editorial || 'borrador',
        auditRecord: audit.record,
      });
    }

    if (action === 'update_production') {
      const prodErr = assertOperatorCapability(auth.session, rec, GOVERNANCE_CAPABILITIES.UPDATE_PRODUCTION_STATE);
      if (prodErr) return prodErr;

      const toProd = String(body.estado_produccion || '').trim();
      if (!PRODUCTION_STATES.includes(toProd)) {
        return opJson({ ok: false, error: `estado_produccion inválido: ${toProd}` }, 400);
      }

      const updated = await strapiUpdate<Record<string, any>>(
        'recursos-conocimiento',
        rec.documentId,
        { estado_produccion: toProd },
        { status: currentStrapiStatus },
      );

      const audit = await recordGovernanceAudit(
        {
          recurso: rec,
          operatorSession: auth.session,
          accion: 'cambio_produccion',
          estadoEditorialAnterior: rec.estado_editorial || 'borrador',
          estadoEditorialNuevo: rec.estado_editorial || 'borrador',
          estadoProduccionAnterior: rec.estado_produccion || null,
          estadoProduccionNuevo: toProd,
          observaciones: observaciones || `Producción actualizada a ${toProd}`,
        },
        { strict: true },
      );

      return opJson({ ok: true, action: 'cambio_produccion', recurso: updated.data, auditRecord: audit.record });
    }

    if (action === 'save_checklist' || action === 'update_ficha_22') {
      const canEditFicha = hasOperatorCapability(auth.session, GOVERNANCE_CAPABILITIES.EDIT_FICHA_22, rec);
      const canApprovePed = hasOperatorCapability(
        auth.session,
        GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH,
        rec,
      );
      const canApproveTech = hasOperatorCapability(
        auth.session,
        GOVERNANCE_CAPABILITIES.APPROVE_TECHNICAL_REVIEW,
        rec,
      );

      if (!canEditFicha && !canApprovePed && !canApproveTech) {
        return opJson(
          {
            ok: false,
            code: 'editorial_role_forbidden',
            error: `Tu rol editorial (${editorialRoles.join(', ')}) es de solo lectura o sin permiso para actualizar ficha/checklist.`,
          },
          403,
        );
      }

      const vakHits = scanForbiddenVakContent({
        observaciones,
        fichaProduccion22: body.fichaProduccion22,
        criteriosPedagogicos: body.criteriosPedagogicos,
        criteriosTecnicos: body.criteriosTecnicos,
      });
      if (vakHits.length > 0) {
        return opJson(
          {
            ok: false,
            code: 'vak_forbidden',
            error: `Contenido VAK / neuromito prohibido detectado: ${vakHits[0].reason}`,
            vakHits,
          },
          400,
        );
      }

      const nextGob: Record<string, any> = { ...currentGob };

      if (body.fichaProduccion22 && typeof body.fichaProduccion22 === 'object') {
        if (!canEditFicha) {
          return opJson(
            { ok: false, code: 'editorial_role_forbidden', error: 'Tu rol no puede editar Ficha de Producción (22 campos).' },
            403,
          );
        }
        nextGob.fichaProduccion22 = {
          ...(currentGob.fichaProduccion22 || {}),
          ...body.fichaProduccion22,
        };
        if (body.fichaProduccion22.autor_responsable) {
          nextGob.autorResponsable = String(body.fichaProduccion22.autor_responsable).trim();
        }
      }

      if (body.criteriosTecnicos !== undefined) {
        if (!canEditFicha && !canApproveTech) {
          return opJson(
            { ok: false, code: 'editorial_role_forbidden', error: 'Tu rol no puede modificar criterios de revisión técnica.' },
            403,
          );
        }
        nextGob.aprobacionTecnica = {
          ...(currentGob.aprobacionTecnica || {}),
          criteriosTecnicos: String(body.criteriosTecnicos || '').trim(),
          actualizadoPor: auth.session.username,
          actualizadoAt: nowIso,
        };
      }

      let actionForAudit = 'actualizacion_ficha';
      if (body.criteriosPedagogicos && typeof body.criteriosPedagogicos === 'object') {
        if (!canApprovePed && !canEditFicha) {
          return opJson(
            { ok: false, code: 'editorial_role_forbidden', error: 'Tu rol no puede actualizar la Compuerta Pedagógica.' },
            403,
          );
        }
        const normalized = normalizePedagogicalGate({
          ...(currentGob.compuertaPedagogica || {}),
          criterios: body.criteriosPedagogicos,
        });
        const gateEval = evaluatePedagogicalGate({
          recurso: rec,
          gobernanza: { ...nextGob, compuertaPedagogica: normalized },
          observaciones,
        });
        nextGob.compuertaPedagogica = {
          ...normalized,
          estado: gateEval.ok && canApprovePed ? 'aprobada' : 'pendiente',
          actor: auth.session.username,
          rol: primaryEdRole,
          fecha: nowIso,
          observaciones: observaciones || normalized.observaciones,
        };
        if (gateEval.ok && canApprovePed) {
          actionForAudit = 'aprobacion_pedagogica';
        }
      }

      const updated = await strapiUpdate<Record<string, any>>(
        'recursos-conocimiento',
        rec.documentId,
        { gobernanza_json: nextGob },
        { status: currentStrapiStatus },
      );

      const audit = await recordGovernanceAudit(
        {
          recurso: rec,
          operatorSession: auth.session,
          accion: actionForAudit,
          estadoEditorialAnterior: rec.estado_editorial || 'borrador',
          estadoEditorialNuevo: rec.estado_editorial || 'borrador',
          observaciones: observaciones || 'Actualización de gobernanza / ficha / compuerta pedagógica',
          snapshotCompuerta: nextGob.compuertaPedagogica || null,
        },
        { strict: true },
      );

      const gate = evaluatePedagogicalGate({ recurso: updated.data, gobernanza: nextGob });
      const ficha22 = evaluateFicha22Completeness({ recurso: updated.data, bundle, gobernanza: nextGob });

      return opJson({
        ok: true,
        action: actionForAudit,
        recurso: updated.data,
        pedagogicalGate: gate,
        ficha22,
        auditRecord: audit.record,
      });
    }

    return opJson({ ok: false, error: `Acción de gobernanza no soportada: ${action}` }, 400);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error ejecutando operación de gobernanza' }, 500);
  }
};
