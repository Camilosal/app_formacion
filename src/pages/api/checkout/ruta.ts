import type { APIRoute } from 'astro';
import { isKh11FlagEnabled } from '../../../lib/kh-domain-core.mjs';
import { loadKnowledgeResourceBundle } from '../../../lib/kh-resource-loader';
import { quoteRouteAcquisition } from '../../../lib/kh12-commerce-core.mjs';
import { loadUserRouteHydrationSources } from '../../../lib/kh12-personal-routes';
import { loadRouteDetailBySlug } from '../../../lib/kh12-routes-loader';
import {
  IdentityConflictError,
  getPortalSession,
  getPortalSessionToken,
  upsertEstudiante,
} from '../../../lib/portal-auth';
import {
  buildReservasPortalUrls,
  ensureClienteEnReservas,
  mapMarcaToClienteOrigen,
} from '../../../lib/reservas-sync';
import { strapiAction } from '../../../lib/strapi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getReservasApiUrl(): string {
  return (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
}

function getPublicUrl(): string {
  return (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
}

function cleanStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function loadBundlesForRouteEtapas(etapas: any[]) {
  const slugs = new Set<string>();
  for (const et of Array.isArray(etapas) ? etapas : []) {
    for (const nodo of Array.isArray(et?.nodos) ? et.nodos : []) {
      if (nodo?.tipo_nodo !== 'recurso_interno' && nodo?.tipo_nodo !== 'acompanamiento') continue;
      const slug = cleanStr(nodo?.recurso?.slug || nodo?.recursoSlug);
      if (slug) slugs.add(slug);
    }
  }

  const bundlesBySlug = new Map<string, any>();
  await Promise.all(
    Array.from(slugs).map(async (slug) => {
      const bundle = await loadKnowledgeResourceBundle({ recursoSlug: slug }).catch(() => null);
      if (bundle) bundlesBySlug.set(slug, bundle);
    }),
  );
  return bundlesBySlug;
}

async function grantFreeRouteItems(input: {
  rutaSlug: string;
  items: Array<Record<string, any>>;
  subjectKey: string;
  email: string;
  nombre: string;
}) {
  let activatedCount = 0;
  const activatedSlugs: string[] = [];
  for (const item of input.items) {
    const slug = cleanStr(item.slug);
    if (!slug) continue;
    await strapiAction('concesiones-acceso/procesar-evento', {
      eventType: 'grant.activated',
      origenActivacion: 'gratis',
      eventId: `ruta_free_${input.rutaSlug}_${input.subjectKey}_${slug}`,
      reference: `RUTA-${input.rutaSlug}`,
      subjectKey: input.subjectKey,
      estudiante: {
        email: input.email,
        nombre: input.nombre || input.email.split('@')[0],
        subjectKey: input.subjectKey,
      },
      amountInCents: 0,
      currency: 'COP',
      autorizadoMontoCero: true,
      recursos: [
        {
          recursoSlug: slug,
          offerCode: item.ofertaCodigo,
          amountInCents: 0,
          autorizadoMontoCero: true,
        },
      ],
    });
    activatedCount += 1;
    activatedSlugs.push(slug);
  }
  return { activatedCount, activatedSlugs };
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const slug = cleanStr(url.searchParams.get('slug') || url.searchParams.get('rutaSlug'));
  if (!slug) {
    return json({ ok: false, code: 'missing_slug', error: 'slug es obligatorio.' }, 400);
  }

  const includeOptRaw = url.searchParams.get('includeOptional');
  const includeOptional =
    includeOptRaw === 'true' ? true : includeOptRaw === 'false' ? false : null;

  const detail = await loadRouteDetailBySlug(slug, { includeDraft: false });
  if (!detail.ruta) {
    return json({ ok: false, code: 'route_not_found', error: 'Ruta no encontrada.' }, 404);
  }

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  const [bundlesBySlug, personalSources] = await Promise.all([
    loadBundlesForRouteEtapas(detail.etapas),
    session
      ? loadUserRouteHydrationSources({
          subjectKey: session.subjectKey,
          estudianteDocumentId: session.estudianteDocumentId,
          email: session.email,
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const quote = quoteRouteAcquisition({
    ruta: detail.ruta,
    etapas: detail.etapas,
    bundlesBySlug,
    concesionesPrevias: personalSources?.concesiones || [],
    derechosPrevios: personalSources?.derechos || [],
    includeOptional,
    allowUnpackagedCheckout: true,
  });

  return json({
    ok: true,
    authenticated: Boolean(session),
    quote,
  });
};

export const POST: APIRoute = async ({ request }) => {
  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, code: 'invalid_json', error: 'JSON inválido.' }, 400);
  }

  const rutaSlug = cleanStr(body.rutaSlug || body.slug);
  if (!rutaSlug) {
    return json({ ok: false, code: 'missing_slug', error: 'rutaSlug es obligatorio.' }, 400);
  }

  const detail = await loadRouteDetailBySlug(rutaSlug, { includeDraft: false });
  if (!detail.ruta) {
    return json({ ok: false, code: 'route_not_found', error: 'Ruta no encontrada.' }, 404);
  }

  const includeOptional =
    typeof body.includeOptional === 'boolean' ? body.includeOptional : null;

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  const [bundlesBySlug, personalSources] = await Promise.all([
    loadBundlesForRouteEtapas(detail.etapas),
    session
      ? loadUserRouteHydrationSources({
          subjectKey: session.subjectKey,
          estudianteDocumentId: session.estudianteDocumentId,
          email: session.email,
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const previewQuote = quoteRouteAcquisition({
    ruta: detail.ruta,
    etapas: detail.etapas,
    bundlesBySlug,
    concesionesPrevias: personalSources?.concesiones || [],
    derechosPrevios: personalSources?.derechos || [],
    includeOptional,
    allowUnpackagedCheckout: false,
  });

  if (previewQuote.paquete?.habilitado !== true) {
    return json(
      {
        ok: false,
        code: 'package_not_enabled',
        error: 'Esta ruta no tiene habilitada la adquisición en paquete.',
      },
      409,
    );
  }

  if (previewQuote.nadaPorPagar) {
    return json({
      ok: true,
      nadaPorPagar: true,
      message: 'Ya tienes todos los recursos incluidos en esta ruta.',
      quote: previewQuote,
    });
  }

  if (previewQuote.checkoutGratuito) {
    if (!session?.subjectKey || !session.email) {
      return json(
        {
          ok: false,
          code: 'auth_required',
          error: 'Inicia sesión para activar los recursos gratuitos faltantes de esta ruta.',
        },
        401,
      );
    }

    const granted = await grantFreeRouteItems({
      rutaSlug,
      items: previewQuote.missingFreeItems || [],
      subjectKey: session.subjectKey,
      email: session.email,
      nombre: session.nombre || session.email.split('@')[0],
    });

    return json({
      ok: true,
      freeActivated: true,
      ...granted,
      message: 'Recursos gratuitos faltantes activados en tu cuenta.',
    });
  }

  if (!previewQuote.ok) {
    return json(
      {
        ok: false,
        code: previewQuote.code || 'route_package_blocked',
        error: previewQuote.errors?.join(' · ') || 'No se puede iniciar el checkout del paquete.',
        errors: previewQuote.errors || [],
      },
      409,
    );
  }

  if (!isKh11FlagEnabled('KH11_CHECKOUT_ENABLED')) {
    return json(
      {
        ok: false,
        code: 'kh11_checkout_disabled',
        error: 'El checkout multicomponente de paquete requiere habilitar KH11_CHECKOUT_ENABLED.',
      },
      503,
    );
  }

  const nombre = cleanStr(body.nombre || session?.nombre);
  const email = cleanStr(body.email || session?.email).toLowerCase();
  const telefono = cleanStr(body.telefono);

  if (nombre.length < 2) {
    return json({ ok: false, code: 'invalid_name', error: 'Ingresa tu nombre completo.' }, 400);
  }
  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, code: 'invalid_email', error: 'Ingresa un correo electrónico válido.' }, 400);
  }

  const origenCliente = mapMarcaToClienteOrigen(detail.ruta.marca?.slug);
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

  const beneficiarioSubjectKey = cleanStr(
    session?.subjectKey ||
      estudianteDoc?.subject_key ||
      (estudianteDoc?.documentId ? `est:${estudianteDoc.documentId}` : ''),
  );

  const signedQuote = quoteRouteAcquisition({
    ruta: detail.ruta,
    etapas: detail.etapas,
    bundlesBySlug,
    concesionesPrevias: personalSources?.concesiones || [],
    derechosPrevios: personalSources?.derechos || [],
    includeOptional,
    allowUnpackagedCheckout: false,
    beneficiarioSubjectKey,
    hmacSecret: process.env.FORMACION_RESERVAS_HMAC_SECRET || '',
  });

  if (!signedQuote.ok || !signedQuote.snapshot) {
    return json(
      {
        ok: false,
        code: signedQuote.code || 'snapshot_error',
        error:
          signedQuote.errors?.join(' · ') ||
          'No se pudo generar el snapshot firmado para el paquete.',
      },
      signedQuote.code === 'missing_hmac_secret' ? 503 : 409,
    );
  }

  let freeActivatedCount = 0;
  if (session?.subjectKey && (signedQuote.missingFreeItems || []).length > 0) {
    const granted = await grantFreeRouteItems({
      rutaSlug,
      items: signedQuote.missingFreeItems,
      subjectKey: session.subjectKey,
      email: session.email || email,
      nombre,
    }).catch(() => ({ activatedCount: 0 }));
    freeActivatedCount = granted.activatedCount || 0;
  }

  const portalUrls = buildReservasPortalUrls({
    email,
    nombre,
    volver: `/rutas/${rutaSlug}`,
  });

  const upstreamBody = {
    items: signedQuote.reservasItems,
    cliente: {
      nombre,
      email,
      telefono,
      origen: origenCliente,
    },
    metodo_pago: 'online',
    origen_url: `${getPublicUrl()}/rutas/${rutaSlug}`,
    kh11_snapshot: signedQuote.snapshot,
  };

  try {
    const res = await fetch(`${getReservasApiUrl()}/api/ordenes`, {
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
          code: upstream?.code || 'reservas_order_failed',
          error: upstream?.error || 'No se pudo iniciar la orden del paquete en Reservas.',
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
      precioTotal: data.precio_total ?? signedQuote.resumen.totalPagarCop,
      moneda: signedQuote.moneda,
      descuentoPaqueteCop: signedQuote.resumen.descuentoPaqueteCop,
      ahorroPreviosCop: signedQuote.resumen.ahorroPreviosCop,
      snapshotId: signedQuote.snapshot.snapshot_id,
      checkoutUrl: data.checkout_url || null,
      pagoError: data.pago_error || null,
      freeActivatedCount,
      hasPortalAccount: session ? clienteCheck.hasPortalAccount : undefined,
      portalUrls,
    });
  } catch (err: any) {
    return json(
      { ok: false, error: err?.message || 'Error conectando con Reservas Hub.' },
      502,
    );
  }
};
