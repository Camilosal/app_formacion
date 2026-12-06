import type { APIRoute } from 'astro';
import { isKh11FlagEnabled } from '../../../lib/kh-domain-core.mjs';
import { buildSignedOfferSnapshotForCheckout } from '../../../lib/kh11-commerce-core.mjs';
import {
  classifyEventBookingMode,
  resolveEditionAvailabilityRange,
} from '../../../lib/kh-events-core.mjs';
import {
  evaluateBundleReadiness,
  loadKnowledgeResourceBundle,
  selectOfferForRequest,
} from '../../../lib/kh-resource-loader';
import { IdentityConflictError, getPortalSession, getPortalSessionToken, upsertEstudiante } from '../../../lib/portal-auth';
import {
  buildReservasPortalUrls,
  ensureClienteEnReservas,
  mapMarcaToClienteOrigen,
  resolveReservasRecursoSlug,
} from '../../../lib/reservas-sync';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const PUBLIC_URL = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));

  const recursoSlug = typeof body?.recursoSlug === 'string' ? body.recursoSlug.trim() : '';
  const programaSlug = typeof body?.programaSlug === 'string' ? body.programaSlug.trim() : '';
  const offerCode = typeof body?.offerCode === 'string' ? body.offerCode.trim() : '';
  const edicionCodigo = typeof body?.edicionCodigo === 'string' ? body.edicionCodigo.trim() : '';
  const disponibilidadId = typeof body?.disponibilidadId === 'string' ? body.disponibilidadId.trim() : '';
  const nombre = session?.nombre || (typeof body?.nombre === 'string' ? body.nombre.trim() : '');
  const email = session?.email || (typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '');
  const telefono = typeof body?.telefono === 'string' ? body.telefono.trim() : '';
  const rawCantidad = Number(body?.cantidadPersonas ?? 1);
  const cantidadParsed = Number.isFinite(rawCantidad) ? Math.max(1, Math.min(10, Math.round(rawCantidad))) : 1;

  if (!recursoSlug && !programaSlug) {
    return json({ ok: false, error: 'recursoSlug o programaSlug es requerido.' }, 400);
  }
  if (nombre.length < 2) {
    return json({ ok: false, error: 'Ingresa tu nombre completo.' }, 400);
  }
  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, error: 'Ingresa un correo electrónico válido.' }, 400);
  }
  if (telefono.replace(/\D/g, '').length < 7) {
    return json({ ok: false, error: 'Ingresa un teléfono o WhatsApp válido (mínimo 7 dígitos).' }, 400);
  }

  let bundle;
  try {
    bundle = await loadKnowledgeResourceBundle({
      recursoSlug: recursoSlug || undefined,
      programaSlug: programaSlug || undefined,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando el recurso.' }, 502);
  }

  if (!bundle) {
    return json({ ok: false, error: 'Recurso no encontrado.' }, 404);
  }

  if (bundle.recurso?.tipo_recurso === 'acompanamiento' && !isKh11FlagEnabled('KH11_CHECKOUT_ENABLED')) {
    return json(
      {
        ok: false,
        code: 'kh11_acompanamiento_sale_disabled',
        error: 'La adquisición de acompañamientos especializados está deshabilitada en esta fase.',
      },
      409,
    );
  }

  // Oferta, precio, moneda, licencia y versión se resuelven EXCLUSIVAMENTE en backend
  const oferta = selectOfferForRequest(bundle, {
    offerCode: offerCode || undefined,
    edicionCodigo: edicionCodigo || undefined,
  });

  if (oferta?.disponibilidad_comercial === 'preventa') {
    return json(
      {
        ok: false,
        code: 'presale_disabled_v1',
        error: 'La preventa no está habilitada en esta versión.',
      },
      409,
    );
  }

  const readiness = evaluateBundleReadiness(bundle, oferta);
  if (!readiness.eligible) {
    return json(
      {
        ok: false,
        code: 'resource_not_ready',
        error: 'Este recurso no está disponible para adquisición en este momento.',
        blockers: readiness.blockers,
        estadoDisponibilidadVisible: readiness.estadoDisponibilidadVisible,
      },
      409,
    );
  }

  if (!oferta || oferta.es_gratuita || Number(oferta.precio_cop || 0) <= 0) {
    return json(
      {
        ok: false,
        code: 'free_offer_use_direct_endpoint',
        error: 'Este recurso es gratuito; usa /api/recursos/adquirir-gratis.',
      },
      400,
    );
  }

  const edicionesAbiertas = bundle.ediciones.filter((e: any) => e.estado === 'abierta' || e.estado === 'en_curso');
  const edicion = edicionCodigo
    ? edicionesAbiertas.find((e: any) => String(e.codigo).toLowerCase() === edicionCodigo.toLowerCase()) || null
    : oferta.edicion || edicionesAbiertas[0] || null;

  if (edicionCodigo && !edicion) {
    return json({ ok: false, error: 'La edición seleccionada no está disponible.' }, 400);
  }

  const bookingMode = classifyEventBookingMode(bundle.recurso, edicion);
  const isAcompanamientoPostPurchase =
    bundle.recurso?.tipo_recurso === 'acompanamiento' &&
    String(bundle.recurso?.acompanamiento_json?.momento_reserva || 'despues_compra').trim() !== 'antes_compra';
  const isPresencial = bookingMode.requiresReservasSlot && !isAcompanamientoPostPurchase;

  if (isPresencial && !disponibilidadId) {
    return json(
      { ok: false, error: 'Selecciona una fecha y horario disponible antes de continuar al pago.' },
      400,
    );
  }

  const reservasSlug = resolveReservasRecursoSlug(bundle.recurso, edicion, oferta);
  if (!reservasSlug) {
    return json(
      {
        ok: false,
        code: 'reservas_mapping_missing',
        error: 'Este recurso aún no tiene recurso comercial asociado en Reservas.',
      },
      409,
    );
  }

  if (isPresencial) {
    const edRange = resolveEditionAvailabilityRange(edicion, 60);
    try {
      const slotRes = await fetch(
        `${RESERVAS_API}/api/disponibilidad?recurso=${encodeURIComponent(reservasSlug)}&desde=${edRange.desde}&hasta=${edRange.hasta}`,
        { signal: AbortSignal.timeout(6000) },
      );
      const slotPayload = await slotRes.json().catch(() => ({}));
      const validSlots = Array.isArray(slotPayload?.data) ? slotPayload.data : [];
      const selectedSlot = validSlots.find((s: any) => s?.documentId === disponibilidadId);
      const inWindow =
        selectedSlot &&
        (!edRange.fromEdition ||
          (String(selectedSlot.fecha || '') >= edRange.desde && String(selectedSlot.fecha || '') <= edRange.hasta));
      if (!slotRes.ok || !selectedSlot || !inWindow || Number(selectedSlot.capacidad_disponible || 0) < cantidadParsed) {
        return json(
          {
            ok: false,
            code: 'slot_out_of_edition_window',
            error: 'La franja seleccionada no corresponde a la cohorte activa o no tiene cupo suficiente.',
          },
          409,
        );
      }
    } catch {
      return json(
        {
          ok: false,
          code: 'reservas_availability_unreachable',
          error: 'No se pudo validar la disponibilidad de la cohorte en Reservas.',
        },
        502,
      );
    }
  }

  const origenCliente = mapMarcaToClienteOrigen(bundle.recurso.marca?.slug);
  const clienteCheck = await ensureClienteEnReservas({
    email,
    nombre,
    telefono,
    origen: origenCliente,
  });

  let estudianteDoc: Record<string, any> | null = null;
  try {
    estudianteDoc = await upsertEstudiante({
      email,
      nombre,
      reservasUserId: session?.reservasUserId || null,
      reservasClienteId: session?.reservasClienteId || clienteCheck.clienteId,
    });
  } catch (err: any) {
    if (err instanceof IdentityConflictError) {
      return json({ ok: false, code: 'identity_conflict', error: err.message }, 409);
    }
  }

  const portalUrls = buildReservasPortalUrls({
    email,
    nombre,
    volver: '/mi-cuenta/aprendizaje',
  });
  const origenUrl = `${PUBLIC_URL}/p/${bundle.recurso.slug}`;
  const clientePayload = {
    nombre,
    email,
    telefono,
    origen: origenCliente,
  };

  const resolvedSnapshot = {
    recursoDocumentId: bundle.recurso.documentId,
    recursoSlug: bundle.recurso.slug,
    offerCode: oferta.codigo,
    edicionCodigo: edicion?.codigo || null,
    edicionDocumentId: edicion?.documentId || null,
    precioCop: Number(oferta.precio_cop),
    moneda: oferta.moneda || 'COP',
    versionInicial: bundle.versionVigente?.semver || '1.0.0',
    versionScope: oferta.version_scope,
    licenciaTipo: bundle.recurso.licencia_tipo,
  };

  let signedKh11Snapshot: Record<string, any> | null = null;
  if (bundle.recurso?.tipo_recurso === 'acompanamiento' && isKh11FlagEnabled('KH11_CHECKOUT_ENABLED')) {
    const beneficiarioSubjectKey = String(
      session?.subjectKey ||
        estudianteDoc?.subject_key ||
        (estudianteDoc?.documentId ? `est:${estudianteDoc.documentId}` : ''),
    ).trim();
    const snapRes = buildSignedOfferSnapshotForCheckout({
      bundle,
      oferta,
      edicion,
      beneficiarioSubjectKey,
      hmacSecret: process.env.FORMACION_RESERVAS_HMAC_SECRET || '',
    });
    if (!snapRes.ok || !snapRes.snapshot) {
      return json(
        {
          ok: false,
          code: snapRes.code || 'snapshot_error',
          error: snapRes.errors.join('; ') || 'No se pudo generar el snapshot comercial KH-11.',
        },
        snapRes.code === 'missing_hmac_secret' ? 503 : 409,
      );
    }
    signedKh11Snapshot = snapRes.snapshot;
  }

  const targetPath = isPresencial ? '/api/reservas' : '/api/ordenes';
  const upstreamBody = isPresencial
    ? {
        recurso_slug: reservasSlug,
        disponibilidad_id: disponibilidadId,
        cantidad_personas: cantidadParsed,
        cliente: clientePayload,
        metodo_pago: 'online',
        origen_url: origenUrl,
        formacion_snapshot: resolvedSnapshot,
        ...(signedKh11Snapshot ? { kh11_snapshot: signedKh11Snapshot } : {}),
      }
    : {
        items: [{ recurso_slug: reservasSlug, cantidad_personas: 1 }],
        cliente: clientePayload,
        metodo_pago: 'online',
        origen_url: origenUrl,
        formacion_snapshot: resolvedSnapshot,
        ...(signedKh11Snapshot ? { kh11_snapshot: signedKh11Snapshot } : {}),
      };

  try {
    const res = await fetch(`${RESERVAS_API}${targetPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(upstreamBody),
      signal: AbortSignal.timeout(15_000),
    });
    const upstream = await res.json().catch(() => ({}));
    if (!res.ok) {
      return json(
        {
          ok: false,
          error: upstream?.error || 'No se pudo iniciar la reserva/pago.',
          codigoExistente: upstream?.codigo_existente || null,
          hasPortalAccount: session ? clienteCheck.hasPortalAccount : undefined,
          portalUrls,
        },
        res.status,
      );
    }

    const data = upstream?.data || {};
    return json({
      ok: true,
      codigo: data.codigo || null,
      estado: data.estado || null,
      precioTotal: data.precio_total ?? resolvedSnapshot.precioCop,
      moneda: resolvedSnapshot.moneda,
      offerCode: resolvedSnapshot.offerCode,
      versionInicial: resolvedSnapshot.versionInicial,
      licenciaTipo: resolvedSnapshot.licenciaTipo,
      checkoutUrl: data.checkout_url || null,
      pagoError: data.pago_error || null,
      hasPortalAccount: session ? clienteCheck.hasPortalAccount : undefined,
      clienteCreated: clienteCheck.createdCliente,
      portalUrls,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error conectando con Reservas Hub.' }, 502);
  }
};
