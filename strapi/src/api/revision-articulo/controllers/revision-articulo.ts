import { factories } from '@strapi/strapi';

const UID: any = 'api::revision-articulo.revision-articulo';

export default factories.createCoreController(UID, ({ strapi }) => ({
  /**
   * T04 (VE-04) + T05 (VE-06): Transición atómica con auditoría en la misma transacción.
   * UPDATE con verificación de lock_version (concurrencia optimista) + registro de auditoría
   * en la misma transacción PostgreSQL. Si falla la auditoría, la mutación se revierte.
   */
  async aplicarTransicion(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const documentId = String(body.documentId || '').trim();
    const lockVersion = Number(body.lockVersion);
    const patch = body.patch || {};
    const auditEntry = body.auditEntry || null;

    if (!documentId || !Number.isSafeInteger(lockVersion)) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'documentId y lockVersion son obligatorios' };
      return;
    }

    const knex = strapi?.db?.connection;
    if (!knex) {
      ctx.status = 500;
      ctx.body = { ok: false, error: 'Conexión de base de datos no disponible' };
      return;
    }

    try {
      const result = await knex.transaction(async (trx: any) => {
        // T04: UPDATE atómico con verificación de lock_version
        const [affected] = await trx('revisiones_articulo')
          .update({
            ...patch,
            lock_version: lockVersion + 1,
            updated_at: new Date(),
          })
          .where({ document_id: documentId, lock_version: lockVersion });

        if (!affected) {
          return {
            status: 409,
            body: { ok: false, code: 'conflicto_concurrencia', error: 'La revisión fue modificada por otro proceso' },
          };
        }

        // T05: Auditoría en la misma transacción
        if (auditEntry) {
          const auditId = `audit-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
          await trx('registros_editoriales').insert({
            document_id: auditId,
            accion: auditEntry.accion,
            actor_username: auditEntry.actorUsername,
            actor_role: auditEntry.actorRole,
            recurso_slug: auditEntry.clave,
            event_key: auditEntry.accion,
            estado_anterior: auditEntry.estadoAnterior,
            estado_nuevo: auditEntry.estadoNuevo,
            motivo: auditEntry.motivo || null,
            metadata_json: auditEntry.metadata ? JSON.stringify(auditEntry.metadata) : null,
            created_at: new Date(),
            updated_at: new Date(),
          });
        }

        return { status: 200, body: { ok: true, documentId } };
      });

      ctx.status = result.status;
      ctx.body = result.body;
    } catch (err: any) {
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error en transición atómica' };
    }
  },

  /**
   * Promueve atómicamente la revisión publicada como única vigente y archiva la
   * vigente anterior. Transacción PostgreSQL con FOR UPDATE (nunca 0 ni 2 vigentes).
   */
  async promoverVigenteArticulo(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const articuloDocumentId = String(body.articuloDocumentId || '').trim();
    const revisionDocumentId = String(body.revisionDocumentId || '').trim();
    if (!articuloDocumentId || !revisionDocumentId) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'articuloDocumentId y revisionDocumentId son obligatorios' };
      return;
    }
    const knex = strapi?.db?.connection;
    if (!knex) {
      ctx.status = 500;
      ctx.body = { ok: false, error: 'Conexión de base de datos no disponible' };
      return;
    }
    try {
      const result = await knex.transaction(async (trx: any) => {
        const rows = await trx('revisiones_articulo')
          .select('id', 'document_id', 'estado', 'es_vigente')
          .where({ articulo_document_id: articuloDocumentId })
          .forUpdate();
        const target = rows.find((r: any) => r.document_id === revisionDocumentId);
        if (!target) return { status: 404, body: { ok: false, error: 'Revisión no encontrada' } };
        if (String(target.estado) !== 'publicada') {
          return { status: 409, body: { ok: false, error: 'Solo una revisión publicada puede ser vigente' } };
        }
        await trx('revisiones_articulo')
          .update({ es_vigente: false, estado: 'archivada' })
          .where({ articulo_document_id: articuloDocumentId, es_vigente: true })
          .whereNot({ document_id: revisionDocumentId });
        await trx('revisiones_articulo')
          .update({ es_vigente: true })
          .where({ document_id: revisionDocumentId });
        return { status: 200, body: { ok: true, documentId: revisionDocumentId } };
      });
      ctx.status = result.status;
      ctx.body = result.body;
    } catch (err: any) {
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error promoviendo revisión vigente' };
    }
  },
}));
