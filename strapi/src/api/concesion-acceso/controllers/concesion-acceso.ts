import { createHash, randomBytes } from 'node:crypto';
import { factories } from '@strapi/strapi';

const INBOX_UID: any = 'api::evento-inbox.evento-inbox';
const ESTUDIANTE_UID: any = 'api::estudiante.estudiante';
const RECURSO_UID: any = 'api::recurso-conocimiento.recurso-conocimiento';
const VERSION_UID: any = 'api::version-recurso.version-recurso';
const OFERTA_UID: any = 'api::oferta-comercial.oferta-comercial';
const CONCESION_UID: any = 'api::concesion-acceso.concesion-acceso';
const PROGRAMA_UID: any = 'api::programa.programa';
const EDICION_UID: any = 'api::edicion-cohorte.edicion-cohorte';
const MATRICULA_UID: any = 'api::matricula.matricula';

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function generarCodigoConcesion(): string {
  const year = new Date().getUTCFullYear();
  return `CON-${year}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function generarCodigoMatricula(): string {
  const year = new Date().getUTCFullYear();
  return `MAT-${year}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function generarQrToken(): string {
  return `QR-${randomBytes(12).toString('hex')}`;
}

function computeOriginDedupKey(input: {
  origenActivacion: string;
  referenciaExterna: string;
  ofertaCodigo: string;
  subjectKey: string;
  recursoId: string;
  lineaId?: string;
  componenteId?: string;
}): string {
  const baseSegments = [
    input.origenActivacion.trim(),
    input.referenciaExterna.trim(),
    input.ofertaCodigo.trim(),
    input.subjectKey.trim(),
    input.recursoId.trim(),
  ];
  const cleanLine = String(input.lineaId || '').trim();
  const cleanComp = String(input.componenteId || '').trim();
  if (cleanLine || cleanComp) {
    baseSegments.push(cleanLine, cleanComp);
  }
  const canonical = baseSegments.join('|');
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function defaultVersionScope(tipoRecurso: string): 'fixed_version' | 'minor_updates' {
  if (tipoRecurso === 'plano' || tipoRecurso === 'kit_tecnico') return 'fixed_version';
  return 'minor_updates';
}

function isUniqueViolation(err: unknown): boolean {
  const seen = new Set<object>();
  let cur: unknown = err;
  while (cur && typeof cur === 'object' && !seen.has(cur)) {
    seen.add(cur);
    const c = cur as { code?: unknown; cause?: unknown; original?: unknown; parent?: unknown };
    if (c.code === '23505') return true;
    cur = c.cause ?? c.original ?? c.parent;
  }
  return false;
}

function getIwaGranjaIncludedSlugs(): Set<string> {
  const raw = cleanStr(process.env.IWAGRANJA_INCLUDED_SLUGS);
  const items = raw
    ? raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    : ['escuela-operacion-iwagranja'];
  return new Set(items);
}

function isGrantActive(grant: any, nowMs: number): boolean {
  if (!grant || grant.estado !== 'activo') return false;
  if (!grant.expira_at) return true;
  const expMs = new Date(grant.expira_at).getTime();
  return Number.isFinite(expMs) && expMs > nowMs;
}

export default factories.createCoreController(CONCESION_UID, ({ strapi }) => ({
  async procesarEvento(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const eventId = cleanStr(body.eventId);
    const rawEventType = cleanStr(body.eventType);
    const origen = body.origen === 'iwagranja' || body.origen === 'admin' ? body.origen : 'reservas';
    const reference = cleanStr(body.reference);
    const occurredAt = cleanStr(body.occurredAt) || new Date().toISOString();
    const globalOfferCode = cleanStr(body.offerCode);

    const isActivation = rawEventType === 'grant.activated' || rawEventType === 'enrollment.paid';
    const isRevocation =
      rawEventType === 'grant.revoked' ||
      rawEventType === 'enrollment.refunded' ||
      rawEventType === 'enrollment.cancelled';
    const isExpiration = rawEventType === 'grant.expired';

    const cliente = body.cliente && typeof body.cliente === 'object' ? body.cliente : {};
    const email = cleanStr(cliente.email).toLowerCase();
    const nombre = cleanStr(cliente.nombre) || (email ? email.split('@')[0] : 'Estudiante Hub');
    const telefono = cleanStr(cliente.telefono) || null;
    const reservasUserId = cliente.reservasUserId !== undefined && cliente.reservasUserId !== null
      ? String(cliente.reservasUserId).trim() || null
      : null;
    const reservasClienteId = cleanStr(cliente.reservasClienteId) || null;
    const iwagranjaUserId = cliente.iwagranjaUserId !== undefined && cliente.iwagranjaUserId !== null
      ? String(cliente.iwagranjaUserId).trim() || null
      : null;

    if (!eventId || !rawEventType || !email) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'eventId, eventType y cliente.email son obligatorios' };
      return;
    }

    const allowedOrigins = new Set([
      'abierto_publico',
      'gratis',
      'pago_reservas',
      'suscripcion_iwagranja',
      'codigo_bono',
      'beca_admin',
      'paquete',
    ]);
    const origenActivacion = allowedOrigins.has(body.origenActivacion)
      ? String(body.origenActivacion)
      : 'pago_reservas';

    try {
      const outcome = await strapi.db.transaction(async () => {
        const existingEvents = await strapi.documents(INBOX_UID).findMany({
          filters: { event_id: { $eq: eventId } },
          limit: 1,
        });
        if (existingEvents.length > 0) {
          const prev = existingEvents[0] as any;
          const summary = prev.payload_resumen_json || {};
          return {
            ok: true,
            duplicate: true,
            ignoredOutOfOrder: prev.estado === 'ignorado_fuera_de_orden',
            reviewRequired: prev.estado === 'revision',
            enrollmentStatus:
              prev.estado === 'revision'
                ? 'review'
                : prev.estado === 'ignorado_fuera_de_orden'
                  ? 'revoked'
                  : summary.enrollmentStatus || 'active',
            grantCodigo: summary.grantCodigo || null,
            grants: Array.isArray(summary.grants) ? summary.grants : [],
            matriculaCodigo: summary.matriculaCodigo || null,
            subjectKey: summary.subjectKey || null,
          };
        }

        const nowIso = new Date().toISOString();
        const nowMs = Date.now();

        if (!isActivation && !isRevocation && !isExpiration) {
          await strapi.documents(INBOX_UID).create({
            data: {
              event_id: eventId,
              origen,
              tipo_evento: rawEventType,
              referencia: reference || null,
              estado: 'revision',
              payload_resumen_json: { email, motivo: 'evento_desconocido' },
              procesado_at: nowIso,
              error: `Tipo de evento no soportado: ${rawEventType}`,
            },
          });
          return {
            ok: true,
            duplicate: false,
            reviewRequired: true,
            enrollmentStatus: 'review',
            grants: [],
            matriculaCodigo: null,
          };
        }

        // 1. Resolución estricta de identidad (sin fusión silenciosa en conflicto)
        const [byResUser, byResCli, byIwgUser, byEmail] = await Promise.all([
          reservasUserId
            ? strapi.documents(ESTUDIANTE_UID).findMany({ filters: { reservas_user_id: { $eq: reservasUserId } }, limit: 1 })
            : Promise.resolve([]),
          reservasClienteId
            ? strapi.documents(ESTUDIANTE_UID).findMany({ filters: { reservas_cliente_id: { $eq: reservasClienteId } }, limit: 1 })
            : Promise.resolve([]),
          iwagranjaUserId
            ? strapi.documents(ESTUDIANTE_UID).findMany({ filters: { iwagranja_user_id: { $eq: iwagranjaUserId } }, limit: 1 })
            : Promise.resolve([]),
          strapi.documents(ESTUDIANTE_UID).findMany({ filters: { email: { $eqi: email } }, limit: 1 }),
        ]);

        const matchedDocs = [
          byResUser[0],
          byResCli[0],
          byIwgUser[0],
          byEmail[0],
        ].filter(Boolean);

        const distinctIds = new Set(matchedDocs.map((d: any) => d.documentId));
        let identityConflict: string | null = null;
        if (distinctIds.size > 1) {
          identityConflict = 'multiple_students_match_identifiers';
        } else if (matchedDocs.length > 0) {
          const cand: any = matchedDocs[0];
          if (reservasUserId && cand.reservas_user_id && cand.reservas_user_id !== reservasUserId) {
            identityConflict = 'reservas_user_id_mismatch';
          } else if (reservasClienteId && cand.reservas_cliente_id && cand.reservas_cliente_id !== reservasClienteId) {
            identityConflict = 'reservas_cliente_id_mismatch';
          } else if (iwagranjaUserId && cand.iwagranja_user_id && cand.iwagranja_user_id !== iwagranjaUserId) {
            identityConflict = 'iwagranja_user_id_mismatch';
          } else if (email && cand.email && String(cand.email).toLowerCase() !== email) {
            identityConflict = 'email_mismatch_for_external_id';
          }
        }

        if (identityConflict) {
          await strapi.documents(INBOX_UID).create({
            data: {
              event_id: eventId,
              origen,
              tipo_evento: rawEventType,
              referencia: reference || null,
              estado: 'revision',
              payload_resumen_json: { email, reason: identityConflict },
              procesado_at: nowIso,
              error: `Conflicto de identidad (${identityConflict}): no se fusionan cuentas automáticamente.`,
            },
          });
          return {
            ok: true,
            duplicate: false,
            reviewRequired: true,
            reason: identityConflict,
            enrollmentStatus: 'review',
            grants: [],
            matriculaCodigo: null,
          };
        }

        let estudiante: any = matchedDocs[0] || null;
        if (!estudiante) {
          estudiante = await strapi.documents(ESTUDIANTE_UID).create({
            data: {
              nombre,
              email,
              telefono,
              reservas_user_id: reservasUserId,
              reservas_cliente_id: reservasClienteId,
              iwagranja_user_id: iwagranjaUserId,
            } as any,
          });
        } else {
          const linkPatch: Record<string, any> = {};
          if (reservasUserId && !estudiante.reservas_user_id) linkPatch.reservas_user_id = reservasUserId;
          if (reservasClienteId && !estudiante.reservas_cliente_id) linkPatch.reservas_cliente_id = reservasClienteId;
          if (iwagranjaUserId && !estudiante.iwagranja_user_id) linkPatch.iwagranja_user_id = iwagranjaUserId;
          if (telefono && !estudiante.telefono) linkPatch.telefono = telefono;
          if (Object.keys(linkPatch).length > 0) {
            estudiante = await strapi.documents(ESTUDIANTE_UID).update({
              documentId: estudiante.documentId,
              data: linkPatch as any,
            });
          }
        }

        const subjectKey = cleanStr(estudiante.subject_key);
        if (!subjectKey) {
          throw new Error('Estudiante sin subject_key asignado');
        }

        // 2. Normalizar lista de recursos objetivo
        const rawItems: Array<Record<string, any>> = Array.isArray(body.recursos) && body.recursos.length > 0
          ? body.recursos
          : [
              {
                recursoSlug: cleanStr(body.recursoSlug),
                recursoDocumentId: cleanStr(body.recursoDocumentId),
                programaSlug: cleanStr(body.programaSlug),
                programaDocumentId: cleanStr(body.programaDocumentId),
                edicionCodigo: cleanStr(body.edicionCodigo),
                edicionDocumentId: cleanStr(body.edicionDocumentId),
                offerCode: globalOfferCode,
              },
            ];

        const grantsResult: Array<Record<string, any>> = [];
        let firstMatriculaCodigo: string | null = null;
        let firstProgramaTitulo: string | null = null;
        let firstProgramaSlug: string | null = null;
        let firstQrToken: string | null = null;
        let anyReview = false;
        let anyOutOfOrder = false;
        let lastReviewReason: string | null = null;

        const isPerComponentV2 =
          cleanStr(body.identityVersion) === 'v2' ||
          cleanStr(body.schemaVersion) === 'kh11.event.v2' ||
          body.isRoutePackage === true ||
          origenActivacion === 'paquete';

        if (
          isActivation &&
          body.snapshotTotalMinor !== undefined &&
          body.snapshotTotalMinor !== null &&
          rawItems.every((it) => it.amountInCents !== undefined && it.amountInCents !== null)
        ) {
          const itemsSum = rawItems.reduce((acc, it) => acc + Number(it.amountInCents || 0), 0);
          const expectedSnapshotTotal = Number(body.snapshotTotalMinor);
          const snapCurrency = cleanStr(body.currency || 'COP').toUpperCase();
          const invalidTotal = isPerComponentV2
            ? !Number.isFinite(itemsSum) ||
              !Number.isFinite(expectedSnapshotTotal) ||
              itemsSum < 0 ||
              itemsSum > expectedSnapshotTotal
            : !Number.isFinite(itemsSum) ||
              !Number.isFinite(expectedSnapshotTotal) ||
              itemsSum !== expectedSnapshotTotal;
          if (snapCurrency !== 'COP' || invalidTotal) {
            anyReview = true;
            lastReviewReason = 'snapshot_amount_mismatch';
          }
        }

        for (const item of rawItems) {
          if (lastReviewReason === 'snapshot_amount_mismatch') break;
          const itemRecursoDocId = cleanStr(item.recursoDocumentId);
          const itemRecursoSlug = cleanStr(item.recursoSlug);
          const itemProgDocId = cleanStr(item.programaDocumentId);
          const itemProgSlug = cleanStr(item.programaSlug);
          const itemEdicionDocId = cleanStr(item.edicionDocumentId);
          const itemEdicionCodigo = cleanStr(item.edicionCodigo);
          const itemOfferCode = cleanStr(item.offerCode) || globalOfferCode;
          const itemLineaId = cleanStr(item.lineaId || body.lineaId);
          const itemComponenteId = cleanStr(item.componenteId || body.componenteId);

          // Resolver recurso_conocimiento (y programa si corresponde)
          let recurso: any = null;
          let programa: any = null;

          const lookupStatuses: Array<'published' | 'draft'> =
            isRevocation || isExpiration ? ['published', 'draft'] : ['published'];

          for (const st of lookupStatuses) {
            if (recurso) break;
            if (itemRecursoDocId) {
              recurso = await strapi.documents(RECURSO_UID).findOne({
                documentId: itemRecursoDocId,
                status: st,
                populate: ['programa_aprendizaje', 'marca'],
              });
            }
            if (!recurso && itemRecursoSlug) {
              const recs = await strapi.documents(RECURSO_UID).findMany({
                filters: { slug: { $eq: itemRecursoSlug } },
                status: st,
                populate: ['programa_aprendizaje', 'marca'],
                limit: 1,
              });
              recurso = recs[0] || null;
            }
            if (!recurso && (itemProgDocId || itemProgSlug)) {
              if (itemProgDocId) {
                programa = await strapi.documents(PROGRAMA_UID).findOne({
                  documentId: itemProgDocId,
                  status: st,
                  populate: ['recurso_conocimiento'],
                });
              } else if (itemProgSlug) {
                const progs = await strapi.documents(PROGRAMA_UID).findMany({
                  filters: { slug: { $eq: itemProgSlug } },
                  status: st,
                  populate: ['recurso_conocimiento'],
                  limit: 1,
                });
                programa = progs[0] || null;
              }
              if (programa?.recurso_conocimiento?.documentId) {
                recurso = await strapi.documents(RECURSO_UID).findOne({
                  documentId: programa.recurso_conocimiento.documentId,
                  status: st,
                  populate: ['programa_aprendizaje', 'marca'],
                });
              } else if (programa?.slug) {
                const bySlug = await strapi.documents(RECURSO_UID).findMany({
                  filters: { slug: { $eq: programa.slug } },
                  status: st,
                  populate: ['programa_aprendizaje', 'marca'],
                  limit: 1,
                });
                recurso = bySlug[0] || null;
              }
            }
          }

          if (!recurso) {
            anyReview = true;
            lastReviewReason = 'recurso_no_encontrado';
            continue;
          }

          if (!programa && recurso.programa_aprendizaje?.documentId) {
            programa = await strapi.documents(PROGRAMA_UID).findOne({
              documentId: recurso.programa_aprendizaje.documentId,
              status: 'published',
            });
          }

          let edicion: any = null;
          if (itemEdicionDocId) {
            for (const st of lookupStatuses) {
              if (edicion) break;
              edicion = await strapi.documents(EDICION_UID).findOne({
                documentId: itemEdicionDocId,
                status: st,
              }).catch(() => null);
            }
          } else if (itemEdicionCodigo) {
            for (const st of lookupStatuses) {
              if (edicion) break;
              const eds = await strapi.documents(EDICION_UID).findMany({
                filters: { codigo: { $eq: itemEdicionCodigo } },
                status: st,
                limit: 1,
              });
              edicion = eds[0] || null;
            }
          }

          // Resolver oferta en backend
          let oferta: any = null;
          if (itemOfferCode) {
            const ofs = await strapi.documents(OFERTA_UID).findMany({
              filters: { codigo: { $eq: itemOfferCode } },
              populate: ['recurso', 'edicion'],
              limit: 1,
            });
            oferta = ofs[0] || null;
            if (oferta && oferta.recurso?.documentId && oferta.recurso.documentId !== recurso.documentId) {
              anyReview = true;
              lastReviewReason = 'offer_resource_mismatch';
              continue;
            }
            if (!edicion && oferta?.edicion?.documentId) {
              edicion = oferta.edicion;
            }
          }
          if (!oferta) {
            const ofs = await strapi.documents(OFERTA_UID).findMany({
              filters: { recurso: { documentId: { $eq: recurso.documentId } } },
              populate: ['edicion'],
              limit: 20,
            });
            if (edicion) {
              oferta = ofs.find((o: any) => o.edicion?.documentId === edicion.documentId) || null;
            }
            if (!oferta && origenActivacion === 'gratis') {
              oferta = ofs.find((o: any) => o.es_gratuita === true && o.disponibilidad_comercial === 'disponible') || ofs[0] || null;
            }
            if (!oferta && origenActivacion === 'suscripcion_iwagranja') {
              oferta = ofs.find((o: any) => o.entitlement_requerido === 'iwagranja:paid') || ofs[0] || null;
            }
            if (!oferta) {
              oferta = ofs.find((o: any) => o.disponibilidad_comercial === 'disponible') || ofs[0] || null;
            }
          }

          // D-03: validar elegibilidad explícita de suscripción BioCorral
          if (isActivation && origenActivacion === 'suscripcion_iwagranja') {
            const included = getIwaGranjaIncludedSlugs();
            const cleanRecSlug = cleanStr(recurso.slug).toLowerCase();
            const isRouteWithEntitlement =
              cleanRecSlug.startsWith('iwg-ruta-') && cleanStr(oferta?.entitlement_requerido) === 'iwagranja:paid';
            if (!included.has(cleanRecSlug) && !isRouteWithEntitlement) {
              anyReview = true;
              lastReviewReason = 'iwagranja_subscription_not_included';
              continue;
            }
          }

          // 5.2: Validar consistencia de monto/moneda para pagos entrantes de Reservas (eventos individuales y paquetes KH-12)
          if (isActivation && ['pago_reservas', 'paquete'].includes(origenActivacion) && rawItems.length === 1) {
            if (oferta?.disponibilidad_comercial === 'preventa') {
              anyReview = true;
              lastReviewReason = 'presale_disabled_v1';
              continue;
            }
            const itemAmountRaw = item.amountInCents !== undefined && item.amountInCents !== null ? item.amountInCents : body.amountInCents;
            const hasAmount = itemAmountRaw !== undefined && itemAmountRaw !== null && itemAmountRaw !== '';
            const hasMontoCop = body.montoCop !== undefined && body.montoCop !== null && body.montoCop !== '';
            const hasCurrency = cleanStr(body.currency) !== '';
            const autorizadoMontoCero = item.autorizadoMontoCero === true || body.autorizadoMontoCero === true;
            if (oferta && (hasAmount || hasMontoCop || hasCurrency)) {
              const expectedCurrency = cleanStr(oferta.moneda || 'COP').toUpperCase() || 'COP';
              const actualCurrency = cleanStr(body.currency || expectedCurrency).toUpperCase();
              const expectedCents = Math.round(Number(oferta.precio_cop || 0) * 100);
              const isRoutePackage = origenActivacion === 'paquete' || body.isRoutePackage === true;
              const rawDiscount =
                item.descuentoMinor !== undefined && item.descuentoMinor !== null
                  ? item.descuentoMinor
                  : body.descuentoMinor;
              const hasDiscountMeta =
                isRoutePackage &&
                Boolean(cleanStr(body.snapshotId)) &&
                rawDiscount !== undefined &&
                rawDiscount !== null &&
                rawDiscount !== '';
              const descuentoMinor = hasDiscountMeta ? Number(rawDiscount) : 0;
              const validDiscount =
                Number.isInteger(descuentoMinor) &&
                descuentoMinor >= 0 &&
                descuentoMinor <= expectedCents;
              const expectedNetCents = hasDiscountMeta && validDiscount ? expectedCents - descuentoMinor : expectedCents;
              const providedCents = hasAmount
                ? Number(itemAmountRaw)
                : hasMontoCop
                  ? Math.round(Number(body.montoCop) * 100)
                  : expectedNetCents;
              const zeroAuthorizedOk =
                providedCents === 0 &&
                (autorizadoMontoCero || (hasDiscountMeta && validDiscount && expectedNetCents === 0));
              if (
                actualCurrency !== expectedCurrency ||
                !Number.isFinite(providedCents) ||
                (hasDiscountMeta && !validDiscount) ||
                (!zeroAuthorizedOk && providedCents !== expectedNetCents)
              ) {
                anyReview = true;
                lastReviewReason = 'payment_amount_or_currency_mismatch';
                continue;
              }
            }
          }

          // Versión vigente publicada
          const versions = await strapi.documents(VERSION_UID).findMany({
            filters: { recurso: { documentId: { $eq: recurso.documentId } } },
            sort: ['createdAt:desc'],
            limit: 10,
          });
          const versionVigente =
            versions.find((v: any) => v.es_vigente === true && v.estado === 'publicada') ||
            versions.find((v: any) => v.estado === 'publicada') ||
            versions[0] ||
            null;

          const effectiveOfferCode = cleanStr(oferta?.codigo) || itemOfferCode || '';
          const dedupKey = computeOriginDedupKey({
            origenActivacion,
            referenciaExterna: reference,
            ofertaCodigo: effectiveOfferCode,
            subjectKey,
            recursoId: recurso.documentId,
            lineaId: itemLineaId,
            componenteId: itemComponenteId,
          });

          const existingByDedup = await strapi.documents(CONCESION_UID).findMany({
            filters: { origin_dedup_key: { $eq: dedupKey } },
            populate: ['matricula'],
            limit: 1,
          });
          let targetGrant: any = existingByDedup[0] || null;

          if (isActivation) {
            if (targetGrant?.estado === 'revocado') {
              anyOutOfOrder = true;
              grantsResult.push({
                recursoSlug: recurso.slug,
                grantCodigo: targetGrant.codigo,
                estado: 'revocado',
                outOfOrderIgnored: true,
              });
              continue;
            }

            let matricula: any = targetGrant?.matricula || null;
            if (programa?.documentId) {
              const matFilters: Record<string, any> = {
                estudiante: { documentId: { $eq: estudiante.documentId } },
                programa: { documentId: { $eq: programa.documentId } },
              };
              if (edicion?.documentId) {
                matFilters.edicion = { documentId: { $eq: edicion.documentId } };
              }
              const existingMats = await strapi.documents(MATRICULA_UID).findMany({
                filters: matFilters,
                populate: ['certificado'],
                limit: 1,
              });
              matricula = existingMats[0] || null;
              if (!matricula) {
                matricula = await strapi.documents(MATRICULA_UID).create({
                  data: {
                    codigo: generarCodigoMatricula(),
                    estudiante: estudiante.documentId,
                    programa: programa.documentId,
                    ...(edicion?.documentId ? { edicion: edicion.documentId } : {}),
                    estado: 'activa',
                    origen_activacion: origenActivacion === 'paquete' ? 'pago_reservas' : origenActivacion === 'abierto_publico' ? 'gratis' : origenActivacion,
                    referencia_externa: reference || null,
                    progreso_pct: 0,
                    qr_token: generarQrToken(),
                  } as any,
                });
              } else if (matricula.estado !== 'completada' && matricula.estado !== 'activa') {
                matricula = await strapi.documents(MATRICULA_UID).update({
                  documentId: matricula.documentId,
                  data: {
                    estado: 'activa',
                    referencia_externa: reference || matricula.referencia_externa,
                  } as any,
                });
              }
              if (!firstMatriculaCodigo) firstMatriculaCodigo = matricula.codigo;
              if (!firstProgramaTitulo) firstProgramaTitulo = programa.titulo;
              if (!firstProgramaSlug) firstProgramaSlug = programa.slug;
              if (!firstQrToken) firstQrToken = matricula.qr_token || null;
            }

            const tipoRecurso = cleanStr(recurso.tipo_recurso);
            const needsQrForGrant = Boolean(
              (edicion && edicion.requiere_qr !== false) ||
                ['taller', 'evento', 'actividad'].includes(tipoRecurso) ||
                (tipoRecurso !== 'acompanamiento' && ['presencial', 'hibrido'].includes(cleanStr(recurso.modalidad_entrega))),
            );
            const grantQrToken = targetGrant?.qr_token || matricula?.qr_token || (needsQrForGrant ? generarQrToken() : null);
            const itemSlot =
              (item.slot && typeof item.slot === 'object' ? item.slot : null) ||
              (item.reservaSlot && typeof item.reservaSlot === 'object' ? item.reservaSlot : null) ||
              (body.slot && typeof body.slot === 'object' ? body.slot : null) ||
              (body.reservaSlot && typeof body.reservaSlot === 'object' ? body.reservaSlot : null);

            if (!targetGrant) {
              const resolvedScope = cleanStr(oferta?.version_scope) || defaultVersionScope(cleanStr(recurso.tipo_recurso));
              const resolvedScopeBase = resolvedScope === 'time_boxed'
                ? cleanStr(oferta?.version_scope_base) || 'minor_updates'
                : resolvedScope;
              let expiraAt: string | null = cleanStr(body.expiraAt) || null;
              if (!expiraAt && resolvedScope === 'time_boxed') {
                const days = Number(oferta?.vigencia_dias || 365);
                expiraAt = new Date(nowMs + Math.max(1, days) * 86_400_000).toISOString();
              }
              targetGrant = await strapi.documents(CONCESION_UID).create({
                data: {
                  codigo: generarCodigoConcesion(),
                  subject_key: subjectKey,
                  estudiante: estudiante.documentId,
                  recurso: recurso.documentId,
                  ...(oferta?.documentId ? { oferta: oferta.documentId } : {}),
                  ...(versionVigente?.documentId ? { version_inicial_ref: versionVigente.documentId } : {}),
                  ...(matricula?.documentId ? { matricula: matricula.documentId } : {}),
                  ...(edicion?.documentId ? { edicion: edicion.documentId } : {}),
                  ...(grantQrToken ? { qr_token: grantQrToken } : {}),
                  estado: 'activo',
                  origen_activacion: origenActivacion,
                  referencia_externa: reference || null,
                  origin_dedup_key: dedupKey,
                  oferta_codigo: effectiveOfferCode || null,
                  version_inicial: versionVigente?.semver || '1.0.0',
                  version_scope: resolvedScope,
                  version_scope_base: resolvedScopeBase,
                  licencia_snapshot: recurso.licencia_tipo || null,
                  otorgado_at: nowIso,
                  expira_at: expiraAt,
                  condiciones_comerciales_json: {
                    precioCop: oferta ? Number(oferta.precio_cop || 0) : 0,
                    moneda: oferta?.moneda || 'COP',
                    esGratuita: Boolean(oferta?.es_gratuita),
                    occurredAt,
                    recursoSlug: recurso.slug,
                    licenciaTipo: recurso.licencia_tipo || null,
                    ...(edicion?.codigo
                      ? {
                          edicionCodigo: edicion.codigo,
                          edicionTitulo: edicion.titulo || edicion.codigo,
                          edicionFechaInicio: edicion.fecha_inicio || null,
                          edicionFechaFin: edicion.fecha_fin || null,
                          edicionUbicacion: edicion.ubicacion_o_url || null,
                        }
                      : {}),
                    ...(itemSlot ? { reservaSlot: itemSlot, slot: itemSlot } : {}),
                  },
                } as any,
              });
            } else if (targetGrant.estado === 'pendiente' || (edicion?.documentId && !targetGrant.edicion) || (grantQrToken && !targetGrant.qr_token)) {
              targetGrant = await strapi.documents(CONCESION_UID).update({
                documentId: targetGrant.documentId,
                data: {
                  estado: targetGrant.estado === 'pendiente' ? 'activo' : targetGrant.estado,
                  ...(matricula?.documentId && !targetGrant.matricula ? { matricula: matricula.documentId } : {}),
                  ...(edicion?.documentId && !targetGrant.edicion ? { edicion: edicion.documentId } : {}),
                  ...(grantQrToken && !targetGrant.qr_token ? { qr_token: grantQrToken } : {}),
                } as any,
              });
            }

            if (!firstProgramaTitulo) firstProgramaTitulo = recurso.titulo;
            if (!firstProgramaSlug) firstProgramaSlug = recurso.slug;
            if (!firstQrToken) firstQrToken = targetGrant.qr_token || grantQrToken || null;

            if (edicion?.documentId && edicion.cupo_maximo && edicion.estado === 'abierta') {
              const activeForEd = await strapi.documents(CONCESION_UID).findMany({
                filters: {
                  edicion: { documentId: { $eq: edicion.documentId } },
                  estado: { $eq: 'activo' },
                },
                fields: ['subject_key'],
                limit: 500,
              });
              const distinctAttendees = new Set((activeForEd || []).map((x: any) => x.subject_key).filter(Boolean));
              if (distinctAttendees.size >= Number(edicion.cupo_maximo)) {
                await strapi.documents(EDICION_UID).update({
                  documentId: edicion.documentId,
                  data: { estado: 'llena' } as any,
                  status: 'published',
                }).catch(() => {});
              }
            }

            grantsResult.push({
              recursoSlug: recurso.slug,
              grantCodigo: targetGrant.codigo,
              estado: targetGrant.estado,
              matriculaCodigo: matricula?.codigo || null,
              edicionCodigo: edicion?.codigo || null,
              qrToken: targetGrant.qr_token || null,
            });
          } else if (isRevocation || isExpiration) {
            const targetState = isRevocation ? 'revocado' : 'expirado';
            const grantsToUpdate: any[] = [];

            if (targetGrant) {
              grantsToUpdate.push(targetGrant);
            } else if (reference) {
              const byRef = await strapi.documents(CONCESION_UID).findMany({
                filters: {
                  subject_key: { $eq: subjectKey },
                  recurso: { documentId: { $eq: recurso.documentId } },
                  referencia_externa: { $eq: reference },
                },
                populate: ['matricula'],
                limit: 10,
              });
              grantsToUpdate.push(...byRef);
            } else if (isExpiration && origenActivacion === 'suscripcion_iwagranja') {
              const byOrigin = await strapi.documents(CONCESION_UID).findMany({
                filters: {
                  subject_key: { $eq: subjectKey },
                  recurso: { documentId: { $eq: recurso.documentId } },
                  origen_activacion: { $eq: 'suscripcion_iwagranja' },
                  estado: { $eq: 'activo' },
                },
                populate: ['matricula'],
                limit: 10,
              });
              grantsToUpdate.push(...byOrigin);
            }

            if (grantsToUpdate.length === 0 && isRevocation) {
              // Tombstone preventivo contra evento tardío fuera de orden (AJ-13)
              const resolvedScope = cleanStr(oferta?.version_scope) || defaultVersionScope(cleanStr(recurso.tipo_recurso));
              const tombstone = await strapi.documents(CONCESION_UID).create({
                data: {
                  codigo: generarCodigoConcesion(),
                  subject_key: subjectKey,
                  estudiante: estudiante.documentId,
                  recurso: recurso.documentId,
                  ...(oferta?.documentId ? { oferta: oferta.documentId } : {}),
                  ...(versionVigente?.documentId ? { version_inicial_ref: versionVigente.documentId } : {}),
                  estado: 'revocado',
                  origen_activacion: origenActivacion,
                  referencia_externa: reference || null,
                  origin_dedup_key: dedupKey,
                  oferta_codigo: effectiveOfferCode || null,
                  version_inicial: versionVigente?.semver || '1.0.0',
                  version_scope: resolvedScope,
                  version_scope_base: resolvedScope === 'time_boxed' ? 'minor_updates' : resolvedScope,
                  licencia_snapshot: recurso.licencia_tipo || null,
                  otorgado_at: nowIso,
                  ...(resolvedScope === 'time_boxed' ? { expira_at: nowIso } : {}),
                  revocado_at: nowIso,
                  motivo_revocacion: cleanStr(body.motivo) || `${rawEventType}:${reference || 'tombstone'}`,
                } as any,
              });
              grantsResult.push({
                recursoSlug: recurso.slug,
                grantCodigo: tombstone.codigo,
                estado: 'revocado',
                tombstone: true,
              });
            } else {
              for (const g of grantsToUpdate) {
                if (g.estado !== targetState && !(g.estado === 'revocado' && targetState === 'expirado')) {
                  const updated = await strapi.documents(CONCESION_UID).update({
                    documentId: g.documentId,
                    data: {
                      estado: targetState,
                      ...(isRevocation
                        ? {
                            revocado_at: nowIso,
                            motivo_revocacion: cleanStr(body.motivo) || `${rawEventType}:${reference || 'manual'}`,
                          }
                        : { expira_at: nowIso }),
                    } as any,
                  });
                  if (!updated) throw new Error('No se pudo actualizar la concesión de acceso');
                  grantsResult.push({
                    recursoSlug: recurso.slug,
                    grantCodigo: updated.codigo,
                    estado: updated.estado,
                  });
                } else {
                  grantsResult.push({
                    recursoSlug: recurso.slug,
                    grantCodigo: g.codigo,
                    estado: g.estado,
                  });
                }
              }
            }

            // Recalcular estado de matrícula si el recurso tiene programa asociado
            if (programa?.documentId) {
              const allMats = await strapi.documents(MATRICULA_UID).findMany({
                filters: {
                  estudiante: { documentId: { $eq: estudiante.documentId } },
                  programa: { documentId: { $eq: programa.documentId } },
                },
                populate: ['certificado'],
                limit: 5,
              });
              if (allMats.length > 0) {
                const siblingGrants = await strapi.documents(CONCESION_UID).findMany({
                  filters: {
                    subject_key: { $eq: subjectKey },
                    recurso: { documentId: { $eq: recurso.documentId } },
                  },
                  limit: 25,
                });
                const hasOtherActive = siblingGrants.some((sg: any) => isGrantActive(sg, nowMs));
                for (const m of allMats as any[]) {
                  let nextMatState: string;
                  if (hasOtherActive) {
                    nextMatState = m.estado === 'completada' ? 'completada' : 'activa';
                  } else {
                    nextMatState = m.certificado ? 'en_revision' : 'revocada';
                  }
                  if (m.estado !== nextMatState && !(hasOtherActive && m.estado === 'completada')) {
                    await strapi.documents(MATRICULA_UID).update({
                      documentId: m.documentId,
                      data: { estado: nextMatState } as any,
                    });
                  }
                  if (!firstMatriculaCodigo) firstMatriculaCodigo = m.codigo;
                }
              }
            }
          }
        }

        const inboxStatus = anyReview
          ? 'revision'
          : anyOutOfOrder && grantsResult.every((g) => g.outOfOrderIgnored)
            ? 'ignorado_fuera_de_orden'
            : 'procesado';

        const enrollmentStatus = anyReview
          ? 'review'
          : isRevocation || isExpiration || inboxStatus === 'ignorado_fuera_de_orden'
            ? 'revoked'
            : 'active';

        const inboxDoc = await strapi.documents(INBOX_UID).create({
          data: {
            event_id: eventId,
            origen,
            tipo_evento: rawEventType,
            referencia: reference || null,
            estado: inboxStatus,
            payload_resumen_json: {
              email,
              subjectKey,
              enrollmentStatus,
              grantCodigo: grantsResult[0]?.grantCodigo || null,
              grants: grantsResult,
              matriculaCodigo: firstMatriculaCodigo,
              reason: lastReviewReason,
            },
            procesado_at: nowIso,
            ...(anyReview && lastReviewReason ? { error: lastReviewReason } : {}),
          } as any,
        });

        // Enlazar evento_inbox a los grants creados cuando aplique
        for (const g of grantsResult) {
          if (g.grantCodigo && !g.outOfOrderIgnored) {
            const foundGrant = await strapi.documents(CONCESION_UID).findMany({
              filters: { codigo: { $eq: g.grantCodigo } },
              limit: 1,
            });
            if (foundGrant[0]?.documentId && !foundGrant[0]?.evento_inbox) {
              await strapi.documents(CONCESION_UID).update({
                documentId: foundGrant[0].documentId,
                data: { evento_inbox: inboxDoc.documentId } as any,
              });
            }
          }
        }

        return {
          ok: true,
          duplicate: false,
          ignoredOutOfOrder: inboxStatus === 'ignorado_fuera_de_orden',
          reviewRequired: anyReview,
          reason: lastReviewReason,
          enrollmentStatus,
          subjectKey,
          grantCodigo: grantsResult[0]?.grantCodigo || null,
          grants: grantsResult,
          matriculaCodigo: firstMatriculaCodigo,
          programaTitulo: firstProgramaTitulo,
          programaSlug: firstProgramaSlug,
          qrToken: firstQrToken,
        };
      });

      ctx.status = 200;
      ctx.body = outcome;
    } catch (err: any) {
      if (isUniqueViolation(err)) {
        ctx.status = 200;
        ctx.body = { ok: true, duplicate: true, reviewRequired: false, enrollmentStatus: 'active' };
        return;
      }
      strapi.log.error('[concesion-acceso.procesarEvento] Error:', err);
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error interno procesando concesión de acceso' };
    }
  },
}));
