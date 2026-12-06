import { sendEnrollmentWelcomeEmail } from './correo';
import { isKh11FlagEnabled } from './kh-domain-core.mjs';
import { classifyEventBookingMode } from './kh-events-core.mjs';
import {
  evaluateBundleReadiness,
  loadKnowledgeResourceBundle,
  selectOfferForRequest,
} from './kh-resource-loader';
import { notificarEventoFormacion } from './notificar';
import { createMagicLinkToken, getPortalSession, getPortalSessionToken } from './portal-auth';
import {
  buildReservasPortalUrls,
  ensureClienteEnReservas,
  mapMarcaToClienteOrigen,
  resolveReservasRecursoSlug,
} from './reservas-sync';
import { strapiAction, strapiFetch } from './strapi';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const PUBLIC_URL = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleFreeAcquisition(request: Request): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const recursoSlug = typeof body?.recursoSlug === 'string' ? body.recursoSlug.trim() : '';
  const programaSlug = typeof body?.programaSlug === 'string' ? body.programaSlug.trim() : '';
  const offerCode = typeof body?.offerCode === 'string' ? body.offerCode.trim() : '';
  const edicionCodigo = typeof body?.edicionCodigo === 'string' ? body.edicionCodigo.trim().toUpperCase() : '';
  const disponibilidadId = typeof body?.disponibilidadId === 'string' ? body.disponibilidadId.trim() : '';

  if (!recursoSlug && !programaSlug) {
    return json({ ok: false, error: 'recursoSlug o programaSlug requerido' }, 400);
  }

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  const nombreInput = session?.nombre || (typeof body?.nombre === 'string' ? body.nombre.trim() : '');
  const emailInput = session?.email || (typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '');
  const telefonoInput = typeof body?.telefono === 'string' ? body.telefono.trim() : '';

  if (nombreInput.length < 2) {
    return json({ ok: false, error: 'Ingresa tu nombre completo.' }, 400);
  }
  if (!EMAIL_RE.test(emailInput)) {
    return json({ ok: false, error: 'Ingresa un correo electrónico válido.' }, 400);
  }

  try {
    const bundle = await loadKnowledgeResourceBundle({
      recursoSlug: recursoSlug || undefined,
      programaSlug: programaSlug || undefined,
    });

    if (!bundle) {
      return json({ ok: false, error: 'Recurso no encontrado' }, 404);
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

    const oferta = selectOfferForRequest(bundle, {
      offerCode: offerCode || undefined,
      edicionCodigo: edicionCodigo || undefined,
      preferFree: !offerCode,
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
          error: 'Este recurso aún no cumple las condiciones de publicación y disponibilidad.',
          blockers: readiness.blockers,
          estadoDisponibilidadVisible: readiness.estadoDisponibilidadVisible,
        },
        409,
      );
    }

    if (!oferta || !oferta.es_gratuita || Number(oferta.precio_cop || 0) > 0) {
      return json(
        {
          ok: false,
          code: 'offer_requires_payment',
          error: 'Esta oferta requiere pago previo; inicia el checkout.',
        },
        409,
      );
    }

    const edicionesAbiertas = (bundle.ediciones || []).filter(
      (e: any) => e && (e.estado === 'abierta' || e.estado === 'en_curso'),
    );
    const edicion = edicionCodigo
      ? edicionesAbiertas.find((e: any) => String(e.codigo || '').toUpperCase() === edicionCodigo) || null
      : oferta.edicion || edicionesAbiertas[0] || null;

    if (edicionCodigo && !edicion) {
      return json(
        {
          ok: false,
          code: 'edition_not_open',
          error: 'La edición seleccionada no está abierta para inscripción.',
        },
        409,
      );
    }

    const bookingMode = classifyEventBookingMode(bundle.recurso, edicion);
    if (bookingMode.isEvent && !edicion) {
      return json(
        {
          ok: false,
          code: 'edition_not_open',
          error: 'No hay una edición abierta para inscribirse en este evento.',
        },
        409,
      );
    }

    if (edicion?.documentId && edicion.cupo_maximo) {
      const activeGrants = await strapiFetch<Record<string, any>>('concesiones-acceso', {
        filters: {
          edicion: { documentId: { $eq: edicion.documentId } },
          estado: { $eq: 'activo' },
        },
        populate: ['estudiante'],
        pagination: { pageSize: 500 },
      });
      const distinctSubjects = new Set(
        (activeGrants.data || []).map((g: any) => g.subject_key).filter(Boolean),
      );
      const alreadyEnrolled = (activeGrants.data || []).some(
        (g: any) => String(g.estudiante?.email || '').toLowerCase() === emailInput,
      );
      if (!alreadyEnrolled && distinctSubjects.size >= Number(edicion.cupo_maximo)) {
        return json(
          {
            ok: false,
            code: 'edition_full',
            error: 'Los cupos de esta edición ya están completos.',
          },
          409,
        );
      }
    }

    const clienteCheck = await ensureClienteEnReservas({
      email: emailInput,
      nombre: nombreInput,
      telefono: telefonoInput || undefined,
      origen: mapMarcaToClienteOrigen(bundle.recurso.marca?.slug),
    });

    const reservasSlug = resolveReservasRecursoSlug(bundle.recurso, edicion, oferta);
    let reservaCodigo: string | null = null;
    let slotInfo: Record<string, any> | null = null;

    if (disponibilidadId && reservasSlug) {
      const rsvRes = await fetch(`${RESERVAS_API}/api/reservas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recurso_slug: reservasSlug,
          disponibilidad_id: disponibilidadId,
          cantidad_personas: 1,
          cliente: {
            nombre: nombreInput,
            email: emailInput,
            telefono: telefonoInput || undefined,
            origen: mapMarcaToClienteOrigen(bundle.recurso.marca?.slug),
          },
          metodo_pago: 'en_sitio',
          origen_url: `${PUBLIC_URL}/p/${bundle.recurso.slug}`,
        }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);

      if (rsvRes) {
        const rsvJson = await rsvRes.json().catch(() => ({}));
        if (rsvRes.status === 409) {
          return json(
            {
              ok: false,
              code: rsvJson?.code || 'slot_unavailable',
              error: rsvJson?.error || 'No hay cupo disponible en la franja seleccionada.',
            },
            409,
          );
        }
        if (rsvRes.ok && rsvJson?.data) {
          reservaCodigo = rsvJson.data.codigo || null;
          slotInfo = rsvJson.data.slot || { disponibilidadId };
        }
      }
    }

    const referenceCode = reservaCodigo || (edicion ? `FREE-${bundle.recurso.slug}-${edicion.codigo}` : `FREE-${bundle.recurso.slug}`);
    const eventId = `free_${emailInput}_${bundle.recurso.documentId}_${oferta.codigo || 'free'}_${edicion?.codigo || 'base'}`;
    const result = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
      eventId,
      eventType: 'grant.activated',
      origen: 'admin',
      origenActivacion: 'gratis',
      reference: referenceCode,
      offerCode: oferta.codigo,
      edicionCodigo: edicion?.codigo || undefined,
      edicionDocumentId: edicion?.documentId || undefined,
      ...(slotInfo ? { slot: slotInfo } : {}),
      recursos: [
        {
          recursoDocumentId: bundle.recurso.documentId,
          offerCode: oferta.codigo,
          ...(edicion?.codigo ? { edicionCodigo: edicion.codigo } : {}),
          ...(edicion?.documentId ? { edicionDocumentId: edicion.documentId } : {}),
          ...(slotInfo ? { slot: slotInfo } : {}),
        },
      ],
      cliente: {
        email: emailInput,
        nombre: nombreInput,
        telefono: telefonoInput || null,
        reservasUserId: session?.reservasUserId || null,
        reservasClienteId: session?.reservasClienteId || clienteCheck.clienteId || null,
      },
    });

    if (result.reviewRequired) {
      return json(
        {
          ok: false,
          code: result.reason || 'review_required',
          error: 'Tu solicitud requiere verificación de identidad o revisión manual.',
        },
        409,
      );
    }

    if (result.ok && !result.duplicate && result.enrollmentStatus === 'active') {
      notificarEventoFormacion({
        eventType: 'matricula.activada',
        eventId: `frm_free_${result.grantCodigo || result.matriculaCodigo || eventId}`,
        data: {
          grantCodigo: result.grantCodigo || null,
          matriculaCodigo: result.matriculaCodigo || null,
          recursoSlug: bundle.recurso.slug,
          programaSlug: bundle.programa?.slug || null,
          programaTitulo: bundle.recurso.titulo,
          origenActivacion: 'gratis',
          email: emailInput,
          nombre: session ? nombreInput : undefined,
        },
      }).catch(() => {});
    }

    const urls = buildReservasPortalUrls({
      email: emailInput,
      volver: '/mi-aprendizaje',
    });

    if (session) {
      return json({
        ok: true,
        hasActiveSession: true,
        grantCodigo: result.grantCodigo || null,
        matriculaCodigo: result.matriculaCodigo || null,
        qrToken: result.qrToken || null,
        edicionCodigo: edicion?.codigo || null,
        reservaCodigo,
        recursoSlug: bundle.recurso.slug,
        programaSlug: bundle.programa?.slug || bundle.recurso.slug,
        portalAprendizajeUrl: urls.aprendizajeUrl,
      });
    }

    // Usuario no autenticado: generar enlace mágico de verificación SIN crear sesión autenticada ni filtrar PII existente
    try {
      const { magicUrl } = await createMagicLinkToken({
        email: emailInput,
        nombre: nombreInput,
        redirectTo: '/mi-aprendizaje',
      });
      await sendEnrollmentWelcomeEmail({
        to: emailInput,
        nombre: nombreInput,
        programaTitulo: bundle.recurso.titulo,
        matriculaCodigo: result.matriculaCodigo || result.grantCodigo || bundle.recurso.slug,
        magicUrl,
        qrToken: result.qrToken || null,
      });
    } catch (mailErr: any) {
      console.warn('[adquirir-gratis] Concesión registrada pero falló correo de verificación:', mailErr?.message || mailErr);
    }

    return json({
      ok: true,
      hasActiveSession: false,
      verificationRequired: true,
      recursoSlug: bundle.recurso.slug,
      programaSlug: bundle.programa?.slug || bundle.recurso.slug,
      message: 'Solicitud procesada. Revisa tu correo para verificar tu identidad y acceder a tu biblioteca.',
      loginUrl: urls.loginUrl,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'No se pudo completar la adquisición gratuita' }, 500);
  }
}
