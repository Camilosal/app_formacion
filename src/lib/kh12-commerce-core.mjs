import { randomUUID } from 'node:crypto';
import {
  buildAcquisitionQuoteSnapshot,
  buildImmutableOfferSku,
  resolveOfferReservasSlug,
  signAcquisitionSnapshot,
} from './kh11-commerce-core.mjs';
import { evaluatePriorRightsRecognition } from './kh11-extensibility-contract.mjs';
import { evaluateReleaseReadiness } from './kh-domain-core.mjs';
import {
  buildRouteExtensionSpecForPriorRights,
  normalizeEtapas,
} from './kh12-routes-core.mjs';

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : '';
}

function selectOfferForBundle(bundle) {
  const ofertas = Array.isArray(bundle?.ofertas) ? bundle.ofertas : [];
  return (
    ofertas.find((o) => o?.disponibilidad_comercial === 'disponible') ||
    ofertas[0] ||
    null
  );
}

/**
 * Normaliza la configuración comercial de paquete de una ruta (`oferta_paquete_json`).
 */
export function normalizeRoutePackageOffer(raw, ruta = {}) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const rutaSlug = cleanStr(ruta?.slug);
  const rutaTitulo = cleanStr(ruta?.titulo);
  const rawPct = Number(obj.descuento_pct ?? 0);
  const descuentoPct = Number.isFinite(rawPct)
    ? Math.max(0, Math.min(100, Math.round(rawPct * 100) / 100))
    : 0;

  return {
    habilitado: obj.habilitado === true,
    codigo: cleanStr(obj.codigo) || (rutaSlug ? `pkg-ruta-${rutaSlug}` : 'pkg-ruta'),
    titulo:
      cleanStr(obj.titulo) ||
      (rutaTitulo ? `Paquete completo · ${rutaTitulo}` : 'Paquete de ruta'),
    descuento_pct: descuentoPct,
    incluir_opcionales: obj.incluir_opcionales === true,
    descripcion: cleanStr(obj.descripcion),
  };
}

function computeDiscountMinor(precioCatalogoMinor, descuentoPct) {
  if (!Number.isInteger(precioCatalogoMinor) || precioCatalogoMinor <= 0) return 0;
  if (!Number.isFinite(descuentoPct) || descuentoPct <= 0) return 0;
  // Mantener múltiplos exactos de 100 centavos (COP enteros) cuando el catálogo está en COP enteros
  if (precioCatalogoMinor % 100 === 0) {
    const precioCop = precioCatalogoMinor / 100;
    const discountCop = Math.min(precioCop, Math.round((precioCop * descuentoPct) / 100));
    return discountCop * 100;
  }
  return Math.min(precioCatalogoMinor, Math.round((precioCatalogoMinor * descuentoPct) / 100));
}

function computeUnidadesPrestacion(recurso, oferta) {
  const esAcompanamiento = recurso?.tipo_recurso === 'acompanamiento';
  const rawSesiones = Number(
    oferta?.condiciones_comerciales_json?.sesiones_incluidas ??
      recurso?.acompanamiento_json?.sesiones_incluidas ??
      (esAcompanamiento ? 1 : 0),
  );
  if (esAcompanamiento) {
    return Number.isInteger(rawSesiones) && rawSesiones >= 1 ? rawSesiones : 1;
  }
  return Number.isInteger(rawSesiones) && rawSesiones >= 0 ? rawSesiones : 0;
}

/**
 * Cotiza incrementalmente una Ruta de Conocimiento Aplicado:
 * - Excluye ítems de conocimiento (`recurso_interno` / `acompanamiento`) ya cubiertos por concesiones o derechos vigentes (cero doble cobro).
 * - Excluye bienes físicos (`bien_fisico_tienda`, 2a) y servicios físicos (`servicio_fisico_tienda`, 2b) conforme a D-KH12-04.
 * - Aplica descuento porcentual de paquete únicamente sobre los ítems faltantes pagados.
 * - Opcionalmente construye y firma un snapshot `kh11.quote.v1` multicomponente para Reservas.
 */
export function quoteRouteAcquisition({
  ruta,
  etapas = null,
  bundlesBySlug = {},
  concesionesPrevias = [],
  derechosPrevios = [],
  includeOptional = null,
  allowUnpackagedCheckout = false,
  beneficiarioSubjectKey = null,
  hmacSecret = null,
  snapshotId = null,
  ttlSeconds = 1800,
  now = new Date(),
} = {}) {
  if (!ruta || typeof ruta !== 'object') {
    return {
      ok: false,
      code: 'missing_route',
      errors: ['Ruta requerida para cotizar paquete comercial.'],
    };
  }

  const pkg = normalizeRoutePackageOffer(ruta.oferta_paquete_json, ruta);
  const normalizedEtapas = Array.isArray(etapas)
    ? normalizeEtapas(etapas)
    : normalizeEtapas(Array.isArray(ruta.etapas) ? ruta.etapas : []);
  const useOptional = typeof includeOptional === 'boolean' ? includeOptional : pkg.incluir_opcionales;
  const nowDate = now instanceof Date ? now : new Date(now);

  const priorSpec = buildRouteExtensionSpecForPriorRights({
    ruta,
    etapas: normalizedEtapas,
  });
  const priorRights = evaluatePriorRightsRecognition({
    routeSpec: priorSpec,
    concesionesPrevias,
    derechosPrevios,
    now: nowDate,
  });

  const excludedSlugsOrIds = new Set(
    (priorRights.itemsExcluidosDeCobro || []).map(cleanStr).filter(Boolean),
  );
  const reconocidosByKey = new Map();
  for (const rec of priorRights.reconocidos || []) {
    const rSlug = cleanStr(rec.recursoSlug);
    const rId = cleanStr(rec.recursoId);
    if (rSlug && !reconocidosByKey.has(rSlug)) reconocidosByKey.set(rSlug, rec);
    if (rId && !reconocidosByKey.has(rId)) reconocidosByKey.set(rId, rec);
  }

  const bundleLookup = (slug) => {
    if (!slug) return null;
    if (typeof bundlesBySlug?.get === 'function') return bundlesBySlug.get(slug) || null;
    return bundlesBySlug?.[slug] || null;
  };

  const seenKnowledgeSlugs = new Set();
  const includedAlreadyOwned = [];
  const missingFreeItems = [];
  const missingPaidItems = [];
  const excludedExternalItems = [];
  const skippedOptionalItems = [];
  const blockers = [];

  const canApplyPackage = pkg.habilitado === true || allowUnpackagedCheckout === true;
  const descuentoPctAplicado = pkg.habilitado === true ? pkg.descuento_pct : 0;

  if (!canApplyPackage) {
    blockers.push('El paquete comercial de esta ruta no está habilitado.');
  }

  for (const etapa of normalizedEtapas) {
    for (const nodo of etapa.nodos || []) {
      const tipoNodo = cleanStr(nodo.tipo_nodo);

      if (tipoNodo === 'bien_fisico_tienda' || tipoNodo === 'servicio_fisico_tienda') {
        const resSlug = cleanStr(nodo.reserva_recurso_slug);
        excludedExternalItems.push({
          nodeId: cleanStr(nodo.codigo || nodo.documentId) || `n-${etapa.orden}-${nodo.orden}`,
          etapaTitulo: etapa.titulo,
          titulo: cleanStr(nodo.titulo_override || resSlug || 'Recurso externo'),
          tipoNodo,
          recursoReservableSlug: resSlug || null,
          subgrupo: cleanStr(nodo.reserva_subgrupo) || (tipoNodo === 'bien_fisico_tienda' ? 'bien_fisico_2a' : 'servicio_fisico_2b'),
          reason: 'excluded_physical_store_item',
        });
        continue;
      }

      if (tipoNodo !== 'recurso_interno' && tipoNodo !== 'acompanamiento') {
        continue;
      }

      const slug = cleanStr(nodo.recurso?.slug || nodo.recursoSlug);
      if (!slug) continue;

      if (cleanStr(nodo.criticidad) === 'opcional' && !useOptional) {
        skippedOptionalItems.push({
          slug,
          titulo: cleanStr(nodo.titulo_override || nodo.recurso?.titulo || slug),
          etapaTitulo: etapa.titulo,
        });
        continue;
      }

      if (seenKnowledgeSlugs.has(slug)) {
        continue;
      }
      seenKnowledgeSlugs.add(slug);

      const bundle = bundleLookup(slug);
      const recurso = bundle?.recurso || nodo.recurso || { slug };
      const recursoDocId = cleanStr(recurso?.documentId);
      const oferta = bundle ? selectOfferForBundle(bundle) : null;
      const edicion = oferta?.edicion || null;
      const titulo = cleanStr(
        recurso?.titulo || nodo.titulo_override || nodo.recurso?.titulo || slug,
      );
      const precioCatalogoCop = oferta
        ? oferta.es_gratuita
          ? 0
          : Math.max(0, Number(oferta.precio_cop || 0))
        : 0;
      const precioCatalogoMinor = Math.round(precioCatalogoCop * 100);

      const isCovered =
        excludedSlugsOrIds.has(slug) ||
        (recursoDocId !== '' && excludedSlugsOrIds.has(recursoDocId));

      if (isCovered) {
        const recMatch = reconocidosByKey.get(slug) || (recursoDocId ? reconocidosByKey.get(recursoDocId) : null);
        includedAlreadyOwned.push({
          slug,
          recursoDocumentId: recursoDocId || null,
          titulo,
          etapaTitulo: etapa.titulo,
          tipoRecurso: cleanStr(recurso?.tipo_recurso) || (tipoNodo === 'acompanamiento' ? 'acompanamiento' : 'curso'),
          ofertaCodigo: cleanStr(oferta?.codigo) || null,
          precioCatalogoCop,
          precioCatalogoMinor,
          descuentoCop: precioCatalogoCop,
          descuentoMinor: precioCatalogoMinor,
          precioFinalCop: 0,
          totalMinor: 0,
          reason: recMatch?.motivo || 'derecho_previo_vigente',
          grantRef: recMatch?.grantRef || null,
          derechoRef: recMatch?.derechoRef || null,
        });
        continue;
      }

      if (!bundle) {
        blockers.push(`Recurso faltante sin ficha publicada en Formación: ${slug}`);
        continue;
      }
      if (!oferta) {
        blockers.push(`Recurso sin oferta comercial disponible: ${slug}`);
        continue;
      }
      if (oferta.disponibilidad_comercial === 'preventa') {
        blockers.push(`La oferta ${oferta.codigo} de ${slug} está en preventa.`);
        continue;
      }

      const readiness = evaluateReleaseReadiness({
        recurso: bundle.recurso,
        versionVigente: bundle.versionVigente,
        activos: bundle.activos,
        oferta,
        ediciones: bundle.ediciones,
      });
      if (!readiness.eligible) {
        blockers.push(
          `Recurso no listo para checkout (${slug}): ${(readiness.blockers || []).join(', ') || 'ver readiness'}`,
        );
        continue;
      }

      const reservasSlug =
        precioCatalogoMinor > 0
          ? resolveOfferReservasSlug({
              recurso: bundle.recurso,
              oferta,
              edicion,
              totalOfertasRecurso: Array.isArray(bundle.ofertas) ? bundle.ofertas.length : 1,
            })
          : null;

      if (precioCatalogoMinor > 0 && !reservasSlug) {
        blockers.push(`El recurso pago ${slug} (${oferta.codigo}) no tiene slug sincronizado en Reservas.`);
        continue;
      }

      const sku = buildImmutableOfferSku({
        recursoSlug: slug,
        ofertaCodigo: oferta.codigo,
        revision: Number(oferta.condiciones_comerciales_json?.sku_revision || 1),
      });

      if (precioCatalogoMinor === 0) {
        missingFreeItems.push({
          slug,
          recursoDocumentId: cleanStr(bundle.recurso?.documentId) || slug,
          titulo,
          etapaTitulo: etapa.titulo,
          tipoRecurso: cleanStr(bundle.recurso?.tipo_recurso) || 'curso',
          ofertaCodigo: cleanStr(oferta.codigo),
          edicionCodigo: cleanStr(edicion?.codigo) || null,
          versionId: cleanStr(bundle.versionVigente?.documentId || bundle.versionVigente?.semver) || '1.0.0',
          skuId: sku.sku_id,
          skuRevision: sku.sku_revision,
          unidadesPrestacion: computeUnidadesPrestacion(bundle.recurso, oferta),
          reservasSlug: null,
          esGratuita: true,
          precioCatalogoCop: 0,
          precioCatalogoMinor: 0,
          descuentoCop: 0,
          descuentoMinor: 0,
          precioFinalCop: 0,
          totalMinor: 0,
        });
        continue;
      }

      const descuentoMinor = computeDiscountMinor(precioCatalogoMinor, descuentoPctAplicado);
      const totalMinor = Math.max(0, precioCatalogoMinor - descuentoMinor);

      missingPaidItems.push({
        slug,
        recursoDocumentId: cleanStr(bundle.recurso?.documentId) || slug,
        titulo,
        etapaTitulo: etapa.titulo,
        tipoRecurso: cleanStr(bundle.recurso?.tipo_recurso) || 'curso',
        ofertaCodigo: cleanStr(oferta.codigo),
        edicionCodigo: cleanStr(edicion?.codigo) || null,
        versionId: cleanStr(bundle.versionVigente?.documentId || bundle.versionVigente?.semver) || '1.0.0',
        skuId: sku.sku_id,
        skuRevision: sku.sku_revision,
        unidadesPrestacion: computeUnidadesPrestacion(bundle.recurso, oferta),
        reservasSlug,
        esGratuita: false,
        precioCatalogoCop,
        precioCatalogoMinor,
        descuentoCop: descuentoMinor / 100,
        descuentoMinor,
        precioFinalCop: totalMinor / 100,
        totalMinor,
      });
    }
  }

  const totalCatalogoFullRouteMinor =
    includedAlreadyOwned.reduce((acc, it) => acc + it.precioCatalogoMinor, 0) +
    missingPaidItems.reduce((acc, it) => acc + it.precioCatalogoMinor, 0);
  const totalCatalogoMissingMinor = missingPaidItems.reduce((acc, it) => acc + it.precioCatalogoMinor, 0);
  const ahorroPreviosMinor = includedAlreadyOwned.reduce((acc, it) => acc + it.precioCatalogoMinor, 0);
  const descuentoPaqueteMinor = missingPaidItems.reduce((acc, it) => acc + it.descuentoMinor, 0);
  const totalPagarMinor = missingPaidItems.reduce((acc, it) => acc + it.totalMinor, 0);

  const nadaPorPagar = missingFreeItems.length === 0 && missingPaidItems.length === 0;
  const checkoutGratuito = !nadaPorPagar && totalPagarMinor === 0;

  let snapshot = null;
  const reservasItems = missingPaidItems.map((item) => ({
    recurso_slug: item.reservasSlug,
    cantidad_personas: 1,
  }));

  if (missingPaidItems.length > 0 && cleanStr(beneficiarioSubjectKey) && cleanStr(hmacSecret)) {
    const cleanBeneficiary = cleanStr(beneficiarioSubjectKey);
    if (cleanBeneficiary.includes('@')) {
      return {
        ok: false,
        code: 'beneficiary_email_not_allowed',
        errors: ['beneficiarioSubjectKey no puede ser un correo electrónico.'],
      };
    }

    const safeTtl = Number.isFinite(Number(ttlSeconds))
      ? Math.max(60, Math.min(3600, Math.round(Number(ttlSeconds))))
      : 1800;
    const expiresAt = new Date(nowDate.getTime() + safeTtl * 1000).toISOString();

    const lineas = missingPaidItems.map((item, idx) => ({
      linea_id: `L-${idx + 1}`,
      oferta_codigo: item.ofertaCodigo,
      ...(item.edicionCodigo ? { edicion_codigo: item.edicionCodigo } : {}),
      titulo: item.titulo,
      componentes: [
        {
          componente_id: `C-${idx + 1}-1`,
          tipo_componente: item.tipoRecurso === 'acompanamiento' ? 'acompanamiento' : 'contenido',
          recurso_id: item.recursoDocumentId,
          recurso_slug: item.slug,
          version_id: item.versionId,
          sku_id: item.skuId,
          sku_revision: item.skuRevision,
          beneficiario_subject_key: cleanBeneficiary,
          cantidad_comercial: 1,
          participantes: 1,
          unidades_prestacion: item.unidadesPrestacion,
          precio_unitario_minor: item.precioCatalogoMinor,
          descuento_minor: item.descuentoMinor,
          impuesto_minor: 0,
          autorizado_monto_cero: item.totalMinor === 0,
          condiciones_ref: `paquete_ruta:${cleanStr(ruta.slug)}:${pkg.codigo}`,
        },
      ],
    }));

    const built = buildAcquisitionQuoteSnapshot({
      snapshotId: cleanStr(snapshotId) || `snp_ruta_${randomUUID()}`,
      issuedAt: nowDate.toISOString(),
      expiresAt,
      moneda: 'COP',
      emisor: 'formacion',
      destino: 'reservas',
      lineas,
      politicasRef: {
        origen: 'paquete_ruta',
        es_paquete_ruta: true,
        paquete_ruta_slug: cleanStr(ruta.slug),
        paquete_codigo: pkg.codigo,
        descuento_pct: descuentoPctAplicado,
      },
    });

    if (!built.ok || !built.snapshot) {
      return {
        ok: false,
        code: 'snapshot_build_failed',
        errors: built.errors,
      };
    }

    snapshot = signAcquisitionSnapshot(built.snapshot, hmacSecret);
  }

  return {
    ok: blockers.length === 0,
    code: blockers.length === 0 ? null : pkg.habilitado ? 'route_package_blocked' : 'package_not_enabled',
    errors: blockers,
    ruta: {
      slug: cleanStr(ruta.slug),
      titulo: cleanStr(ruta.titulo),
      objetivoCentral: cleanStr(ruta.objetivo_central),
    },
    paquete: {
      ...pkg,
      descuento_pct_aplicado: descuentoPctAplicado,
    },
    moneda: 'COP',
    nadaPorPagar,
    checkoutGratuito,
    resumen: {
      totalItemsConocimiento:
        includedAlreadyOwned.length + missingFreeItems.length + missingPaidItems.length,
      yaAdquiridosCount: includedAlreadyOwned.length,
      faltantesGratisCount: missingFreeItems.length,
      faltantesPagosCount: missingPaidItems.length,
      excluidosTiendaCount: excludedExternalItems.length,
      opcionalesOmitidosCount: skippedOptionalItems.length,
      totalCatalogoFullRouteCop: totalCatalogoFullRouteMinor / 100,
      totalCatalogoMissingCop: totalCatalogoMissingMinor / 100,
      ahorroPreviosCop: ahorroPreviosMinor / 100,
      descuentoPaqueteCop: descuentoPaqueteMinor / 100,
      totalPagarCop: totalPagarMinor / 100,
      totalPagarMinor,
    },
    includedAlreadyOwned,
    missingFreeItems,
    missingPaidItems,
    excludedExternalItems,
    skippedOptionalItems,
    priorRights,
    snapshot,
    reservasItems,
  };
}
