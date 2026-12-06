import { evaluateReleaseReadiness, isKh11FlagEnabled } from './kh-domain-core.mjs';
import { buildImmutableOfferSku, resolveOfferReservasSlug } from './kh11-commerce-core.mjs';
import {
  buildReservasAvailabilityConfigFromEdition,
  classifyEventBookingMode,
} from './kh-events-core.mjs';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from './kh-resource-loader';
import { strapiFetch, strapiUpdate } from './strapi';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const RESERVAS_PUBLIC_URL = (process.env.RESERVAS_PUBLIC_URL || 'https://reservas.iwage.co').replace(/\/+$/, '');
const SYNC_TOKEN = (process.env.RESERVAS_SYNC_TOKEN || '').trim();
const PUBLIC_URL = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');

export function buildReservasPortalUrls(input: {
  email?: string | null;
  nombre?: string | null;
  volver?: string;
}): { aprendizajeUrl: string; loginUrl: string; registroUrl: string } {
  const volver = input.volver || '/mi-cuenta/aprendizaje';
  const email = (input.email || '').trim().toLowerCase();
  const nombre = (input.nombre || '').trim();

  const loginParams = new URLSearchParams({ volver });
  if (email) loginParams.set('email', email);

  const registroParams = new URLSearchParams({ volver });
  if (email) registroParams.set('email', email);
  if (nombre) registroParams.set('nombre', nombre);

  return {
    aprendizajeUrl: `${RESERVAS_PUBLIC_URL}/mi-cuenta/aprendizaje`,
    loginUrl: `${RESERVAS_PUBLIC_URL}/mi-cuenta/login?${loginParams.toString()}`,
    registroUrl: `${RESERVAS_PUBLIC_URL}/mi-cuenta/registro?${registroParams.toString()}`,
  };
}

export async function ensureClienteEnReservas(input: {
  email: string;
  nombre?: string | null;
  telefono?: string | null;
  origen?: string | null;
}): Promise<{
  ok: boolean;
  clienteId: string | null;
  createdCliente: boolean;
  hasPortalAccount: boolean;
}> {
  if (!SYNC_TOKEN) {
    return { ok: false, clienteId: null, createdCliente: false, hasPortalAccount: false };
  }
  try {
    const res = await fetch(`${RESERVAS_API}/api/clientes/asegurar-formacion`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sync-Token': SYNC_TOKEN,
      },
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        nombre: input.nombre || undefined,
        telefono: input.telefono || undefined,
        origen: input.origen || 'directo',
      }),
      signal: AbortSignal.timeout(8000),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      return { ok: false, clienteId: null, createdCliente: false, hasPortalAccount: false };
    }
    return {
      ok: true,
      clienteId: json.clienteId || null,
      createdCliente: Boolean(json.createdCliente),
      hasPortalAccount: Boolean(json.hasPortalAccount),
    };
  } catch {
    return { ok: false, clienteId: null, createdCliente: false, hasPortalAccount: false };
  }
}

const ORIGEN_MAP: Record<string, string> = {
  iwage_granja: 'iwage_granja',
  iwage_meliponas: 'iwage_meliponas',
  iwage_naturaleza: 'iwage_naturaleza',
  iwage_cafe: 'iwage_cafe',
  iwage_hospeda: 'iwage_gestion',
  iwage_tierras: 'iwage_tierras',
  app_iwagranja: 'iwage_granja',
  espacios_plus: 'espacios_plus',
  marca_personal: 'marca_personal',
};

export function resolveReservasRecursoSlug(
  programaOrRecurso: Record<string, any>,
  edicion?: Record<string, any> | null,
  oferta?: Record<string, any> | null,
  options?: { totalOfertasRecurso?: number },
): string | null {
  if (oferta) {
    return resolveOfferReservasSlug({
      recurso: programaOrRecurso,
      oferta,
      edicion,
      totalOfertasRecurso: options?.totalOfertasRecurso ?? 1,
    });
  }
  return (
    edicion?.reservas_recurso_slug ||
    programaOrRecurso?.reservas_recurso_slug ||
    (programaOrRecurso?.slug && !edicion ? `frm-${programaOrRecurso.slug}` : null)
  );
}

export function mapMarcaToClienteOrigen(marcaSlug?: string | null): 'iwage' | 'marca_personal' | 'espacios_plus' {
  if (marcaSlug === 'marca_personal') return 'marca_personal';
  if (marcaSlug === 'espacios_plus') return 'espacios_plus';
  return 'iwage';
}

export function mapFormacionOrigenToReservas(marcaSlug?: string | null, marcaObj?: Record<string, any> | null): string {
  if (marcaSlug && ORIGEN_MAP[marcaSlug]) return ORIGEN_MAP[marcaSlug];
  if (marcaObj?.tipo_marca === 'aliado') return 'formacion_aliado';
  return 'iwage_granja';
}

export function mapModalidadToReservasTipo(modalidadOrTipo: string): 'taller' | 'producto' | 'servicio' {
  if (modalidadOrTipo === 'acompanamiento' || modalidadOrTipo === 'servicio') {
    return 'servicio';
  }
  if (
    modalidadOrTipo === 'taller_presencial' ||
    modalidadOrTipo === 'cohorte_hibrida' ||
    modalidadOrTipo === 'taller' ||
    modalidadOrTipo === 'evento' ||
    modalidadOrTipo === 'actividad' ||
    modalidadOrTipo === 'jornada' ||
    modalidadOrTipo === 'presencial' ||
    modalidadOrTipo === 'hibrido'
  ) {
    return 'taller';
  }
  return 'producto';
}

export async function persistSyncOutcome(input: {
  ofertaDocumentId?: string | null;
  edicionDocumentId?: string | null;
  estado: 'ok' | 'error' | 'omitida';
  slug?: string | null;
  error?: string | null;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const cleanErr = input.error ? String(input.error).slice(0, 500) : null;
  const jobs: Promise<any>[] = [];

  if (input.ofertaDocumentId) {
    jobs.push(
      strapiUpdate('ofertas-comerciales', input.ofertaDocumentId, {
        sincronizado_reservas_at: nowIso,
        sincronizado_reservas_estado: input.estado,
        sincronizado_reservas_error: cleanErr,
        ...(input.slug ? { sincronizado_reservas_slug: input.slug } : {}),
      }).catch(() => {}),
    );
  }
  if (input.edicionDocumentId) {
    jobs.push(
      strapiUpdate(
        'ediciones-cohortes',
        input.edicionDocumentId,
        {
          sincronizado_reservas_at: nowIso,
          sincronizado_reservas_estado: input.estado,
          sincronizado_reservas_error: cleanErr,
        },
        { status: 'published' },
      ).catch(() => {}),
    );
  }
  await Promise.all(jobs);
}

export async function syncRecursoToReservas(
  recurso: Record<string, any>,
  oferta: Record<string, any> | null,
  readinessInput?: { eligible: boolean; blockers: string[]; estadoDisponibilidadVisible: string },
  edicion?: Record<string, any> | null,
) {
  if (!SYNC_TOKEN) {
    await persistSyncOutcome({
      ofertaDocumentId: oferta?.documentId,
      edicionDocumentId: edicion?.documentId,
      estado: 'omitida',
      error: 'missing_reservas_sync_token',
    });
    return { ok: false, skipped: true, reason: 'missing_reservas_sync_token' };
  }

  const readiness =
    readinessInput ||
    evaluateReleaseReadiness({
      recurso,
      versionVigente: null,
      activos: [],
      oferta,
      ediciones: edicion ? [edicion] : [],
    });

  const marcaSlug = recurso?.marca?.slug || 'iwage_granja';
  const tipoRecurso = String(recurso?.tipo_recurso || 'producto');
  const bookingMode = classifyEventBookingMode(recurso, edicion);
  const recursoSlug = resolveReservasRecursoSlug(recurso, edicion, oferta);
  if (!recursoSlug) {
    await persistSyncOutcome({
      ofertaDocumentId: oferta?.documentId,
      edicionDocumentId: edicion?.documentId,
      estado: 'omitida',
      error: 'missing_reservas_recurso_slug',
    });
    return { ok: false, skipped: true, reason: 'missing_reservas_recurso_slug' };
  }

  const availCfg = buildReservasAvailabilityConfigFromEdition(recurso, edicion);
  const tipoDisponibilidad = availCfg.tipo_disponibilidad;
  const configDisponibilidad = availCfg.config_disponibilidad;

  const resolvedAliadoId =
    edicion?.reservas_aliado_id ||
    oferta?.reservas_aliado_id ||
    recurso?.marca?.reservas_aliado_id ||
    null;
  const resolvedComisionOverride =
    oferta?.comision_override_pct !== undefined &&
    oferta?.comision_override_pct !== null &&
    String(oferta.comision_override_pct).trim() !== ''
      ? Number(oferta.comision_override_pct)
      : null;

  const tipoReservas =
    tipoRecurso === 'acompanamiento'
      ? 'servicio'
      : mapModalidadToReservasTipo(bookingMode.requiresReservasSlot || bookingMode.isEvent ? 'taller' : 'producto');
  const canBeActive =
    tipoRecurso === 'acompanamiento'
      ? readiness.eligible && isKh11FlagEnabled('KH11_CHECKOUT_ENABLED')
      : readiness.eligible;
  const acompMeta =
    tipoRecurso === 'acompanamiento' && recurso?.acompanamiento_json && typeof recurso.acompanamiento_json === 'object'
      ? {
          acompanamiento_subtipo: recurso.acompanamiento_json.subtipo || null,
          acompanamiento_modo_agendamiento: recurso.acompanamiento_json.modo_agendamiento || null,
          acompanamiento_formato_participacion: recurso.acompanamiento_json.formato_participacion || null,
          acompanamiento_duracion_minutos: recurso.acompanamiento_json.duracion_minutos ?? null,
        }
      : {};

  const skuInfo = oferta
    ? buildImmutableOfferSku({
        recursoSlug: recurso?.slug,
        ofertaCodigo: oferta?.codigo,
        revision: Number(oferta?.condiciones_comerciales_json?.sku_revision || 1),
      })
    : null;

  const payload: Record<string, unknown> = {
    nombre: edicion?.titulo ? `${recurso.titulo} (${edicion.titulo})` : recurso.titulo,
    slug: recursoSlug,
    tipo: tipoReservas,
    origen: mapFormacionOrigenToReservas(marcaSlug, recurso?.marca),
    origen_id: edicion?.documentId || recurso.documentId,
    origen_slug: recursoSlug,
    clasificacion_ecosistema: 'asociado_formacion',
    requiere_pago: oferta ? !oferta.es_gratuita && Number(oferta.precio_cop || 0) > 0 : false,
    precio_base: oferta?.precio_cop !== undefined ? Number(oferta.precio_cop) : null,
    moneda: oferta?.moneda || 'COP',
    ...(resolvedComisionOverride !== null && Number.isFinite(resolvedComisionOverride)
      ? { comision_override_pct: resolvedComisionOverride }
      : {}),
    activo: canBeActive,
    estado_publicacion: canBeActive ? 'publicado' : 'borrador',
    capacidad_maxima: edicion?.cupo_maximo || (bookingMode.requiresReservasSlot ? 15 : 100),
    tipo_disponibilidad: tipoDisponibilidad,
    config_disponibilidad: configDisponibilidad,
    url_publica: `${PUBLIC_URL}/p/${recurso.slug}`,
    metadata: {
      formacion_recurso_id: recurso.documentId,
      formacion_recurso_slug: recurso.slug,
      formacion_slug: recurso.programa_aprendizaje?.slug || recurso.slug,
      formacion_programa_id: recurso.programa_aprendizaje?.documentId || null,
      formacion_offer_code: oferta?.codigo || null,
      ...(skuInfo ? { formacion_sku_id: skuInfo.sku_id, formacion_sku_revision: skuInfo.sku_revision } : {}),
      formacion_disponibilidad_comercial: oferta?.disponibilidad_comercial || 'pausada',
      formacion_release_ready: readiness.eligible,
      formacion_release_blockers: readiness.blockers,
      formacion_edicion_id: edicion?.documentId || null,
      formacion_edicion_codigo: edicion?.codigo || null,
      formacion_tipo_evento: edicion?.tipo_evento || tipoRecurso,
      formacion_modalidad_evento: edicion?.modalidad || recurso?.modalidad_entrega || null,
      formacion_ubicacion: edicion?.ubicacion_o_url || null,
      formacion_fecha_inicio: edicion?.fecha_inicio || null,
      formacion_fecha_fin: edicion?.fecha_fin || null,
      marca_origen: marcaSlug,
      tipo_marca: recurso?.marca?.tipo_marca || 'hub',
      tipo_recurso: tipoRecurso,
      ...acompMeta,
    },
    ...(resolvedAliadoId ? { aliado_reservas_document_id: resolvedAliadoId } : {}),
  };

  try {
    const res = await fetch(`${RESERVAS_API}/api/admin/recursos/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sync-Token': SYNC_TOKEN,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = `Reservas sync HTTP ${res.status} (${recursoSlug}): ${json?.error || 'unknown'}`;
      await persistSyncOutcome({
        ofertaDocumentId: oferta?.documentId,
        edicionDocumentId: edicion?.documentId,
        estado: 'error',
        slug: recursoSlug,
        error: msg,
      });
      throw new Error(msg);
    }

    await persistSyncOutcome({
      ofertaDocumentId: oferta?.documentId,
      edicionDocumentId: edicion?.documentId,
      estado: 'ok',
      slug: recursoSlug,
      error: null,
    });

    return {
      ok: true,
      slug: recursoSlug,
      eligible: readiness.eligible,
      action: json?.action || 'synced',
      slotsGenerados: json?.slots_generados ?? 0,
      slotsCerrados: json?.slots_cerrados ?? 0,
    };
  } catch (err: any) {
    const msg = err?.message || `Error conectando con Reservas (${recursoSlug})`;
    await persistSyncOutcome({
      ofertaDocumentId: oferta?.documentId,
      edicionDocumentId: edicion?.documentId,
      estado: 'error',
      slug: recursoSlug,
      error: msg,
    });
    throw err;
  }
}

export async function syncSingleRecursoToReservas(recursoSlug: string) {
  const bundle = await loadKnowledgeResourceBundle({ recursoSlug });
  if (!bundle) {
    return { ok: false, error: 'Recurso no encontrado o no publicado.', synced: [], skipped: [], errors: [{ slug: recursoSlug, error: 'not_found' }] };
  }

  const synced: Array<{ slug: string; action: string; eligible: boolean }> = [];
  const skipped: string[] = [];
  const errors: Array<{ slug: string; error: string }> = [];
  const ofertaPrincipal = selectOfferForRequest(bundle);

  try {
    if (bundle.ediciones.length > 0) {
      for (const ed of bundle.ediciones) {
        const edOferta = selectOfferForRequest(bundle, { edicionCodigo: ed.codigo }) || ofertaPrincipal;
        const readiness = evaluateBundleReadiness(bundle, edOferta);
        const out = await syncRecursoToReservas(bundle.recurso, edOferta, readiness, ed);
        if ('slug' in out && out.slug) {
          synced.push({ slug: String(out.slug), action: String(out.action), eligible: Boolean(out.eligible) });
        } else {
          skipped.push(`${bundle.recurso.slug}:${ed.codigo}`);
        }
      }
    } else {
      const readiness = evaluateBundleReadiness(bundle, ofertaPrincipal);
      const out = await syncRecursoToReservas(bundle.recurso, ofertaPrincipal, readiness, null);
      if ('slug' in out && out.slug) {
        synced.push({ slug: String(out.slug), action: String(out.action), eligible: Boolean(out.eligible) });
      } else {
        skipped.push(bundle.recurso.slug);
      }
    }
  } catch (err: any) {
    errors.push({ slug: bundle.recurso.slug, error: err?.message || String(err) });
  }

  return { ok: errors.length === 0, synced, skipped, errors };
}

export async function syncProgramaToReservas(programa: Record<string, any>, edicion?: Record<string, any> | null) {
  const bundle = await loadKnowledgeResourceBundle({
    programaSlug: programa.slug,
    recursoSlug: programa.slug,
  }).catch(() => null);

  if (bundle) {
    const oferta = selectOfferForRequest(bundle, { edicionCodigo: edicion?.codigo || null });
    const readiness = evaluateBundleReadiness(bundle, oferta);
    return syncRecursoToReservas(bundle.recurso, oferta, readiness, edicion);
  }

  // Fallback controlado para recursos heredados aún no migrados: nunca activar si no cumple readiness explícito
  return syncRecursoToReservas(
    {
      documentId: programa.documentId,
      slug: programa.slug,
      titulo: programa.titulo,
      tipo_recurso: programa.modalidad === 'taller_presencial' ? 'taller' : 'curso',
      modalidad_entrega: programa.modalidad === 'taller_presencial' ? 'presencial' : 'asincrono',
      estado_editorial: 'borrador',
      marca: programa.marca,
      programa_aprendizaje: programa,
      reservas_recurso_slug: programa.reservas_recurso_slug,
    },
    null,
    { eligible: false, blockers: ['recurso_no_migrado'], estadoDisponibilidadVisible: 'temporalmente_no_disponible' },
    edicion,
  );
}

export async function syncAllFormacionToReservas() {
  const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
    status: 'published',
    populate: ['marca', 'programa_aprendizaje'],
    pagination: { pageSize: 200 },
  });

  const synced: Array<{ slug: string; action: string; eligible: boolean }> = [];
  const skipped: string[] = [];
  const errors: Array<{ slug: string; error: string }> = [];

  for (const rec of res.data || []) {
    try {
      const bundle = await loadKnowledgeResourceBundle({ recursoDocumentId: rec.documentId });
      if (!bundle) {
        skipped.push(rec.slug);
        continue;
      }

      const ofertaPrincipal = selectOfferForRequest(bundle);
      if (bundle.ediciones.length > 0) {
        for (const ed of bundle.ediciones) {
          const edOferta = selectOfferForRequest(bundle, { edicionCodigo: ed.codigo }) || ofertaPrincipal;
          const readiness = evaluateBundleReadiness(bundle, edOferta);
          const out = await syncRecursoToReservas(bundle.recurso, edOferta, readiness, ed);
          if ('slug' in out && out.slug) {
            synced.push({ slug: String(out.slug), action: String(out.action), eligible: Boolean(out.eligible) });
          } else {
            skipped.push(`${rec.slug}:${ed.codigo}`);
          }
        }
      } else {
        const readiness = evaluateBundleReadiness(bundle, ofertaPrincipal);
        if (!ofertaPrincipal || (ofertaPrincipal.es_gratuita && !readiness.eligible)) {
          skipped.push(rec.slug);
          continue;
        }
        const out = await syncRecursoToReservas(bundle.recurso, ofertaPrincipal, readiness, null);
        if ('slug' in out && out.slug) {
          synced.push({ slug: String(out.slug), action: String(out.action), eligible: Boolean(out.eligible) });
        } else {
          skipped.push(rec.slug);
        }
      }
    } catch (err: any) {
      errors.push({ slug: rec.slug, error: err?.message || String(err) });
    }
  }

  return { ok: errors.length === 0, synced, skipped, errors };
}
