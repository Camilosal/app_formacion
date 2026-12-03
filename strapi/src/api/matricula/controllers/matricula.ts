import { randomBytes } from 'node:crypto';
import { factories } from '@strapi/strapi';

const INBOX_UID: any = 'api::evento-inbox.evento-inbox';
const ESTUDIANTE_UID: any = 'api::estudiante.estudiante';
const PROGRAMA_UID: any = 'api::programa.programa';
const EDICION_UID: any = 'api::edicion-cohorte.edicion-cohorte';
const MATRICULA_UID: any = 'api::matricula.matricula';

function generarCodigoMatricula(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `MAT-${year}-${suffix}`;
}

function generarQrToken(): string {
  return `QR-${randomBytes(12).toString('hex')}`;
}

function isUniqueViolation(err: unknown): boolean {
  const seen = new Set<object>();
  let cur: unknown = err;
  while (cur && typeof cur === 'object' && !seen.has(cur)) {
    seen.add(cur);
    const candidate = cur as { code?: unknown; cause?: unknown; original?: unknown; parent?: unknown };
    if (candidate.code === '23505') return true;
    cur = candidate.cause ?? candidate.original ?? candidate.parent;
  }
  return false;
}

export default factories.createCoreController('api::matricula.matricula', ({ strapi }) => ({
  async activarDesdeEvento(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
    const eventType = typeof body.eventType === 'string' ? body.eventType.trim() : '';
    const origen = body.origen === 'iwagranja' || body.origen === 'admin' ? body.origen : 'reservas';
    const reference = typeof body.reference === 'string' ? body.reference.trim() : '';
    const programaSlug = typeof body.programaSlug === 'string' ? body.programaSlug.trim() : '';
    const programaDocumentId = typeof body.programaDocumentId === 'string' ? body.programaDocumentId.trim() : '';
    const edicionCodigo = typeof body.edicionCodigo === 'string' ? body.edicionCodigo.trim() : '';
    const edicionDocumentId = typeof body.edicionDocumentId === 'string' ? body.edicionDocumentId.trim() : '';
    const cliente = (body.cliente && typeof body.cliente === 'object') ? body.cliente : {};
    const email = typeof cliente.email === 'string' ? cliente.email.trim().toLowerCase() : '';
    const nombre = typeof cliente.nombre === 'string' && cliente.nombre.trim() ? cliente.nombre.trim() : 'Estudiante Hub';
    const telefono = typeof cliente.telefono === 'string' ? cliente.telefono.trim() : null;
    const reservasClienteId = typeof cliente.reservasClienteId === 'string' ? cliente.reservasClienteId.trim() : null;

    if (!eventId || !eventType || !email) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'eventId, eventType y cliente.email son obligatorios' };
      return;
    }

    const origenActivacion =
      body.origenActivacion === 'gratis' ||
      body.origenActivacion === 'suscripcion_iwagranja' ||
      body.origenActivacion === 'codigo_bono' ||
      body.origenActivacion === 'beca_admin'
        ? body.origenActivacion
        : 'pago_reservas';

    try {
      const outcome = await strapi.db.transaction(async () => {
        const existingEvents = await strapi.documents(INBOX_UID).findMany({
          filters: { event_id: { $eq: eventId } },
          limit: 1,
        });
        if (existingEvents.length > 0) {
          const prev = existingEvents[0] as any;
          return {
            ok: true,
            duplicate: true,
            reviewRequired: prev.estado === 'revision',
            enrollmentStatus: prev.estado === 'revision' ? 'review' : 'active',
            matriculaCodigo: prev.payload_resumen_json?.matriculaCodigo || null,
            qrToken: null,
          };
        }

        const nowIso = new Date().toISOString();

        // Buscar programa publicado o en borrador por documentId o slug
        let programa: any = null;
        if (programaDocumentId) {
          programa = await strapi.documents(PROGRAMA_UID).findOne({
            documentId: programaDocumentId,
            status: 'published',
          });
        }
        if (!programa && programaSlug) {
          const progs = await strapi.documents(PROGRAMA_UID).findMany({
            filters: { slug: { $eq: programaSlug } },
            status: 'published',
            limit: 1,
          });
          programa = progs[0] || null;
        }

        if (!programa) {
          await strapi.documents(INBOX_UID).create({
            data: {
              event_id: eventId,
              origen,
              tipo_evento: eventType,
              referencia: reference || null,
              estado: 'revision',
              payload_resumen_json: {
                email,
                programaSlug: programaSlug || null,
                programaDocumentId: programaDocumentId || null,
                motivo: 'programa_no_encontrado',
              },
              procesado_at: nowIso,
              error: 'Programa no encontrado en Formacion para activar matricula',
            },
          });
          return {
            ok: true,
            duplicate: false,
            reviewRequired: true,
            enrollmentStatus: 'review',
            matriculaCodigo: null,
            qrToken: null,
          };
        }

        let edicion: any = null;
        if (edicionDocumentId) {
          edicion = await strapi.documents(EDICION_UID).findOne({
            documentId: edicionDocumentId,
            status: 'published',
          });
        } else if (edicionCodigo) {
          const eds = await strapi.documents(EDICION_UID).findMany({
            filters: { codigo: { $eq: edicionCodigo } },
            status: 'published',
            limit: 1,
          });
          edicion = eds[0] || null;
        }

        // Upsert estudiante por email normalizado
        const foundStudents = await strapi.documents(ESTUDIANTE_UID).findMany({
          filters: { email: { $eqi: email } },
          limit: 1,
        });
        let estudiante: any = foundStudents[0] || null;
        if (!estudiante) {
          estudiante = await strapi.documents(ESTUDIANTE_UID).create({
            data: {
              nombre,
              email,
              telefono,
              reservas_cliente_id: reservasClienteId,
            },
          });
        } else if (reservasClienteId && !estudiante.reservas_cliente_id) {
          estudiante = await strapi.documents(ESTUDIANTE_UID).update({
            documentId: estudiante.documentId,
            data: { reservas_cliente_id: reservasClienteId } as any,
          });
        }

        // Buscar matrícula existente para estudiante + programa (+ edicion si aplica)
        const matFilters: Record<string, any> = {
          estudiante: { documentId: { $eq: estudiante.documentId } },
          programa: { documentId: { $eq: programa.documentId } },
        };
        if (edicion) {
          matFilters.edicion = { documentId: { $eq: edicion.documentId } };
        }
        const existingMats = await strapi.documents(MATRICULA_UID).findMany({
          filters: matFilters,
          populate: ['certificado'],
          limit: 1,
        });
        let matricula: any = existingMats[0] || null;

        let enrollmentStatus = 'active';

        if (eventType === 'enrollment.refunded' || eventType === 'enrollment.cancelled') {
          if (matricula) {
            const hasCert = Boolean(matricula.certificado);
            const nextState = hasCert ? 'en_revision' : 'revocada';
            enrollmentStatus = hasCert ? 'review' : 'revoked';
            matricula = await strapi.documents(MATRICULA_UID).update({
              documentId: matricula.documentId,
              data: { estado: nextState } as any,
            });
          } else {
            enrollmentStatus = 'revoked';
          }
        } else if (eventType === 'enrollment.paid') {
          if (!matricula) {
            matricula = await strapi.documents(MATRICULA_UID).create({
              data: {
                codigo: generarCodigoMatricula(),
                estudiante: estudiante.documentId,
                programa: programa.documentId,
                ...(edicion ? { edicion: edicion.documentId } : {}),
                estado: 'activa',
                origen_activacion: origenActivacion,
                referencia_externa: reference || null,
                progreso_pct: 0,
                qr_token: generarQrToken(),
              } as any,
            });
          } else if (matricula.estado !== 'completada') {
            matricula = await strapi.documents(MATRICULA_UID).update({
              documentId: matricula.documentId,
              data: {
                estado: 'activa',
                referencia_externa: reference || matricula.referencia_externa,
              } as any,
            });
          }
          enrollmentStatus = 'active';
        } else {
          await strapi.documents(INBOX_UID).create({
            data: {
              event_id: eventId,
              origen,
              tipo_evento: eventType,
              referencia: reference || null,
              estado: 'revision',
              payload_resumen_json: { email, programaSlug: programa.slug, motivo: 'evento_desconocido' },
              procesado_at: nowIso,
              error: `Tipo de evento no soportado: ${eventType}`,
            },
          });
          return {
            ok: true,
            duplicate: false,
            reviewRequired: true,
            enrollmentStatus: 'review',
            matriculaCodigo: null,
            qrToken: null,
          };
        }

        await strapi.documents(INBOX_UID).create({
          data: {
            event_id: eventId,
            origen,
            tipo_evento: eventType,
            referencia: reference || null,
            estado: enrollmentStatus === 'review' ? 'revision' : 'procesado',
            payload_resumen_json: {
              email,
              programaSlug: programa.slug,
              matriculaCodigo: matricula?.codigo || null,
              enrollmentStatus,
            },
            procesado_at: nowIso,
          },
        });

        return {
          ok: true,
          duplicate: false,
          reviewRequired: enrollmentStatus === 'review',
          enrollmentStatus,
          matriculaCodigo: matricula?.codigo || null,
          programaTitulo: programa.titulo,
          programaSlug: programa.slug,
          qrToken: matricula?.qr_token || null,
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
      strapi.log.error('[matricula.activarDesdeEvento] Error:', err);
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error interno activando matricula' };
    }
  },
}));
