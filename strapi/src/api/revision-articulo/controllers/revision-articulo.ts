import { factories } from '@strapi/strapi';

const UID: any = 'api::revision-articulo.revision-articulo';

export default factories.createCoreController(UID, ({ strapi }) => ({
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
