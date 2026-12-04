import { sha256Hex } from './hmac.mjs';
import { evaluateVersionAccess } from './kh-domain-core.mjs';

export const ECOSISTEMA_PRACTICE_ORIGINS = ['iwagranja_app', 'espacios_plus'];

export const BRAND_APP_BASE_URLS = {
  biocorral: 'https://biocorral.iwage.co',
  iwagranja: 'https://biocorral.iwage.co',
  iwage_granja: 'https://biocorral.iwage.co',
  iwage_meliponas: 'https://iwage.co',
  iwage_cafe: 'https://iwage.co',
  iwage_tierras: 'https://iwage.co',
  espacios_plus: 'https://espaciosplus.com',
  reservas: 'https://reservas.iwage.co',
};

/**
 * Resuelve la URL segura de destino para enlaces profundos en `campo-10-pasos`,
 * evitando fijar siempre `https://biocorral.iwage.co` cuando la lección pertenece a otra marca.
 */
export function resolveExternalPracticeAppUrl({
  href,
  marcaContexto = '',
  brandBaseUrls = {},
} = {}) {
  const cleanHref = String(href || '').trim();
  if (/^https?:\/\//i.test(cleanHref)) {
    return cleanHref;
  }
  const safePath = !cleanHref || cleanHref.startsWith('/') ? cleanHref || '/' : `/${cleanHref}`;
  if (/^(javascript|data|vbscript):/i.test(cleanHref)) {
    return '#';
  }

  const normalizedBrand = String(marcaContexto || '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_');

  let base = 'https://biocorral.iwage.co';
  if (normalizedBrand && brandBaseUrls[normalizedBrand]) {
    base = brandBaseUrls[normalizedBrand];
  } else if (normalizedBrand && BRAND_APP_BASE_URLS[normalizedBrand]) {
    base = BRAND_APP_BASE_URLS[normalizedBrand];
  } else if (safePath.startsWith('/mobiliario') || safePath.startsWith('/viviendas') || safePath.startsWith('/agendar-visita')) {
    base = brandBaseUrls.espacios_plus || BRAND_APP_BASE_URLS.espacios_plus;
  }

  return `${String(base).replace(/\/+$/, '')}${safePath}`;
}

export function normalizeExternalPracticeEvent(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const eventId = String(src.eventId || '').trim();
  const source = String(src.origen || src.source || '').trim();
  const origen = source === 'biocorral' ? 'iwagranja_app' : source;
  const externalPracticeRef = String(src.externalPracticeRef || src.external_practice_ref || '').trim();
  const evidenciaTexto = String(src.evidenciaTexto || src.evidencia_texto || '').trim();

  if (!eventId || eventId.length < 6) {
    return { ok: false, error: 'eventId válido es obligatorio.' };
  }
  if (!ECOSISTEMA_PRACTICE_ORIGINS.includes(origen)) {
    return { ok: false, error: `origen no soportado: ${origen}` };
  }
  if (!externalPracticeRef || externalPracticeRef.length < 3) {
    return { ok: false, error: 'externalPracticeRef es obligatorio.' };
  }
  if (!evidenciaTexto || evidenciaTexto.length < 5) {
    return { ok: false, error: 'evidenciaTexto es obligatorio (mínimo 5 caracteres).' };
  }

  const cliente = src.cliente && typeof src.cliente === 'object' ? src.cliente : {};
  const email = typeof cliente.email === 'string' && cliente.email.includes('@') ? cliente.email.trim().toLowerCase() : '';
  const subjectKey = typeof cliente.subjectKey === 'string' ? cliente.subjectKey.trim() : '';
  const bioCorralUserId = typeof cliente.biocorralUserId === 'string' ? cliente.biocorralUserId.trim() : '';
  const iwagranjaUserId = bioCorralUserId || (typeof cliente.iwagranjaUserId === 'string' ? cliente.iwagranjaUserId.trim() : '');
  const reservasClienteId = typeof cliente.reservasClienteId === 'string' ? cliente.reservasClienteId.trim() : '';

  if (!email && !subjectKey && !iwagranjaUserId && !reservasClienteId) {
    return { ok: false, error: 'cliente debe incluir email, subjectKey, biocorralUserId o reservasClienteId.' };
  }

  const proyectoCodigo = typeof src.proyectoCodigo === 'string' ? src.proyectoCodigo.trim() : '';
  const hitoCodigo = typeof src.hitoCodigo === 'string' ? src.hitoCodigo.trim() : '';
  const programaSlug = typeof src.programaSlug === 'string' ? src.programaSlug.trim() : '';
  const leccionSlug = typeof src.leccionSlug === 'string' ? src.leccionSlug.trim() : '';
  const recursoSlug = typeof src.recursoSlug === 'string' ? src.recursoSlug.trim() : '';

  if (!proyectoCodigo && !hitoCodigo && !(programaSlug && leccionSlug) && !recursoSlug) {
    return {
      ok: false,
      error: 'Debes indicar destino: proyectoCodigo/hitoCodigo, (programaSlug + leccionSlug) o recursoSlug.',
    };
  }

  const dedupInput = [
    origen,
    externalPracticeRef,
    proyectoCodigo || hitoCodigo || `${programaSlug}:${leccionSlug}` || recursoSlug,
    subjectKey || iwagranjaUserId || reservasClienteId || email,
  ].join('|');

  return {
    ok: true,
    value: {
      eventId,
      origen,
      externalPracticeRef: externalPracticeRef.slice(0, 180),
      originPracticeDedup: sha256Hex(dedupInput),
      evidenciaTexto: evidenciaTexto.slice(0, 2000),
      errorObservadoEmt:
        typeof src.errorObservadoEmt === 'string' && src.errorObservadoEmt.trim()
          ? src.errorObservadoEmt.trim().slice(0, 1000)
          : null,
      reflexionMetacognitiva:
        typeof src.reflexionMetacognitiva === 'string' && src.reflexionMetacognitiva.trim()
          ? src.reflexionMetacognitiva.trim().slice(0, 1000)
          : null,
      occurredAt: src.occurredAt ? String(src.occurredAt) : new Date().toISOString(),
      proyectoCodigo: proyectoCodigo || null,
      hitoCodigo: hitoCodigo || null,
      programaSlug: programaSlug || null,
      leccionSlug: leccionSlug || null,
      recursoSlug: recursoSlug || null,
      cliente: {
        email: email || null,
        nombre: typeof cliente.nombre === 'string' && cliente.nombre.trim() ? cliente.nombre.trim() : 'Usuario Hub',
        subjectKey: subjectKey || null,
        iwagranjaUserId: iwagranjaUserId || null,
        reservasClienteId: reservasClienteId || null,
      },
      metadata: src.metadata && typeof src.metadata === 'object' ? src.metadata : null,
    },
  };
}

function extractStepTextList(raw, limit = 7) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    let text = '';
    if (typeof item === 'string') {
      text = item.trim();
    } else if (item && typeof item === 'object') {
      text = String(
        item.accionObservable || item.objetivo || item.titulo || item.texto || item.label || '',
      ).trim();
    }
    if (text) out.push(text);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Proyecta ayudas y guías contextuales reales para embeber en apps hermanas
 * (`app_gallinero`, `app_espacios_plus`) sin inventar recursos.
 */
export function buildContextualGuidesResponse(resources = [], query = {}) {
  const marcaFilter = String(query.marca || '').trim().toLowerCase();
  const contextoFilter = String(query.contexto || '').trim().toLowerCase();
  const slugSet = query.slugs
    ? new Set(
        String(query.slugs)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      )
    : null;
  const limit = Math.max(1, Math.min(20, Number(query.limit) || 6));

  const publicUrl = String(query.publicUrl || 'https://formacion.iwage.co').replace(/\/+$/, '');

  return (resources || [])
    .filter((rec) => {
      if (!rec?.slug) return false;
      const editorial = String(rec.estado_editorial || 'publicado').trim();
      if (!['publicado', 'en_actualizacion'].includes(editorial)) return false;
      if (slugSet && slugSet.size > 0 && !slugSet.has(String(rec.slug).toLowerCase())) {
        return false;
      }
      if (marcaFilter) {
        const mSlug = String(rec.marca?.slug || '').toLowerCase();
        if (mSlug !== marcaFilter && !mSlug.includes(marcaFilter)) return false;
      }
      if (contextoFilter) {
        const contextos = Array.isArray(rec.contextos_uso) ? rec.contextos_uso.map((c) => String(c).toLowerCase()) : [];
        const text = `${rec.titulo || ''} ${rec.resumen || ''} ${rec.categoria_slug || ''}`.toLowerCase();
        if (!contextos.some((c) => c.includes(contextoFilter)) && !text.includes(contextoFilter)) {
          return false;
        }
      }
      return true;
    })
    .slice(0, limit)
    .map((rec) => ({
      slug: rec.slug,
      titulo: rec.titulo,
      resumen: rec.resumen || null,
      tipoRecurso: rec.tipo_recurso,
      modalidadEntrega: rec.modalidad_entrega,
      madurezTecnica: rec.madurez_tecnica || 'preliminar',
      marcaSlug: rec.marca?.slug || null,
      marcaNombre: rec.marca?.nombre || 'Iwagé Conocimiento',
      momentosNecesidad: Array.isArray(rec.momentos_necesidad) ? rec.momentos_necesidad : [],
      contextosUso: Array.isArray(rec.contextos_uso) ? rec.contextos_uso : [],
      objetivosAplicacion: extractStepTextList(rec.objetivos_aplicacion_json, 4),
      urlFicha: `${publicUrl}/p/${encodeURIComponent(rec.slug)}`,
      urlEstacionQr: `${publicUrl}/r/${encodeURIComponent(rec.slug)}?ctx=qr`,
    }));
}

/**
 * Evalúa qué contenido puede mostrar la ruta QR de estación física `/r/[slug]?ctx=qr&estacion=...`
 * garantizando no filtrar archivos `solo_grant` a visitantes anónimos o sin AccessGrant vigente.
 */
export function evaluateStationQrAccess({
  recurso,
  estacion = null,
  versiones = [],
  activos = [],
  portalSession = null,
  grants = [],
  now = new Date(),
} = {}) {
  if (!recurso || typeof recurso !== 'object') {
    return { ok: false, status: 404, mode: 'not_found', authorized: false, assets: [] };
  }

  const editorial = String(recurso.estado_editorial || 'borrador').trim();
  if (!['publicado', 'en_actualizacion'].includes(editorial)) {
    return {
      ok: false,
      status: 404,
      mode: 'unavailable',
      editorial,
      authorized: false,
      assets: [],
    };
  }

  const publicAssets = [];
  const grantAuthorizedAssets = [];
  let hasProtectedOnlyAssets = false;

  for (const act of activos || []) {
    if (!act || act.activo === false) continue;
    const vis = String(act.visibilidad || 'solo_grant').trim();
    if (vis === 'publico' || vis === 'preview') {
      publicAssets.push({
        assetKey: act.asset_key,
        titulo: act.titulo,
        formato: act.formato,
        visibilidad: vis,
        downloadUrl: act.storage_driver === 'private_fs' ? `/api/assets/${encodeURIComponent(act.asset_key)}/download` : null,
        urlExterna: act.storage_driver === 'external_url' ? act.url_externa || null : null,
      });
      continue;
    }

    hasProtectedOnlyAssets = true;
    if (portalSession && Array.isArray(grants) && grants.length > 0) {
      const ver = versiones.find((v) => v?.documentId === act.version?.documentId || v?.semver === act.versionSemver) ||
        versiones.find((v) => v?.es_vigente) || { semver: '1.0.0', estado: 'publicada' };
      const allowed = grants.some(
        (g) =>
          evaluateVersionAccess({
            targetSemver: ver.semver || '1.0.0',
            versionEstado: ver.estado || 'publicada',
            grant: g,
            now,
          }).allowed,
      );
      if (allowed) {
        grantAuthorizedAssets.push({
          assetKey: act.asset_key,
          titulo: act.titulo,
          formato: act.formato,
          visibilidad: vis,
          downloadUrl: act.storage_driver === 'private_fs' ? `/api/assets/${encodeURIComponent(act.asset_key)}/download` : null,
        });
      }
    }
  }

  const exposedAssets = [...publicAssets, ...grantAuthorizedAssets];
  const requiresAuthForProtected = hasProtectedOnlyAssets && grantAuthorizedAssets.length === 0;

  return {
    ok: true,
    status: 200,
    mode: requiresAuthForProtected && exposedAssets.length === 0 ? 'grant_required' : 'station_ready',
    authorized: exposedAssets.length > 0 || !hasProtectedOnlyAssets,
    requiresAuthForProtected,
    estacion: estacion ? String(estacion).trim().slice(0, 80) : null,
    assets: exposedAssets,
    quickSteps: extractStepTextList(recurso.objetivos_aplicacion_json, 7),
  };
}
