import { randomBytes } from 'node:crypto';
import { factories } from '@strapi/strapi';

const VERSION_UID: any = 'api::version-recurso.version-recurso';

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export default factories.createCoreController(VERSION_UID, ({ strapi }) => ({
  /**
   * Promueve o crea atómicamente una versión vigente dentro de una transacción PostgreSQL
   * con bloqueo de filas (FOR UPDATE), garantizando que nunca queden 0 ni 2 vigentes.
   * Preserva activos_conocimiento de versiones archivadas para derechos históricos.
   */
  async promoverVigente(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const recursoDocumentId = cleanStr(body.recursoDocumentId);
    const versionDocumentId = cleanStr(body.versionDocumentId);
    const semver = cleanStr(body.semver);
    const estado = cleanStr(body.estado || 'borrador');
    const esVigente = Boolean(body.es_vigente ?? body.esVigente ?? true);

    if (!recursoDocumentId) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'recursoDocumentId es obligatorio' };
      return;
    }
    if (!['borrador', 'publicada', 'archivada'].includes(estado)) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'estado inválido' };
      return;
    }
    if (!versionDocumentId && !/^\d+\.\d+\.\d+$/.test(semver)) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'semver inválido; usa formato MAJOR.MINOR.PATCH' };
      return;
    }

    const knex = strapi?.db?.connection;
    if (!knex) {
      ctx.status = 500;
      ctx.body = { ok: false, error: 'Conexión de base de datos no disponible' };
      return;
    }

    const now = new Date();

    try {
      const result = await knex.transaction(async (trx: any) => {
        const recRows = await trx('recursos_conocimiento')
          .select('id', 'document_id')
          .where({ document_id: recursoDocumentId });

        if (!recRows.length) {
          return { status: 404, body: { ok: false, error: 'Recurso no encontrado' } };
        }

        const existingRows = await trx('versiones_recurso')
          .select('id', 'document_id', 'semver', 'estado', 'es_vigente', 'publicada_at', 'archivada_at')
          .where({ recurso_document_id: recursoDocumentId })
          .forUpdate();

        if (!versionDocumentId && existingRows.some((r: any) => r.semver === semver)) {
          return { status: 409, body: { ok: false, error: `Ya existe la versión ${semver} para este recurso` } };
        }

        const targetExisting = versionDocumentId
          ? existingRows.find((r: any) => r.document_id === versionDocumentId) || null
          : null;

        if (versionDocumentId && !targetExisting) {
          return { status: 404, body: { ok: false, error: 'Versión destino no encontrada para este recurso' } };
        }

        if (esVigente) {
          for (const row of existingRows) {
            if (!row.es_vigente) continue;
            if (versionDocumentId && row.document_id === versionDocumentId) continue;
            await trx('versiones_recurso')
              .where({ id: row.id })
              .update({
                es_vigente: false,
                ...(row.estado === 'publicada' ? { estado: 'archivada', archivada_at: now } : {}),
                updated_at: now,
              });
          }
        }

        let savedRow: any;
        if (targetExisting) {
          const patch: Record<string, any> = {
            estado,
            es_vigente: esVigente,
            updated_at: now,
          };
          if (body.titulo_version !== undefined) {
            patch.titulo_version = cleanStr(body.titulo_version) || null;
          }
          if (body.changelog !== undefined) {
            patch.changelog = body.changelog === null ? null : String(body.changelog);
          }
          if (estado === 'publicada' && !targetExisting.publicada_at) {
            patch.publicada_at = now;
          }
          if (estado === 'archivada' && !targetExisting.archivada_at) {
            patch.archivada_at = now;
          }
          if (body.motivo_retiro_seguridad) {
            patch.motivo_retiro_seguridad = String(body.motivo_retiro_seguridad);
          }

          const updatedRows = await trx('versiones_recurso')
            .where({ id: targetExisting.id })
            .update(patch)
            .returning('*');
          savedRow = updatedRows[0];
        } else {
          const newDocId = randomBytes(12).toString('hex');
          const inserted = await trx('versiones_recurso')
            .insert({
              document_id: newDocId,
              recurso_document_id: recursoDocumentId,
              semver,
              titulo_version: cleanStr(body.titulo_version) || `Versión ${semver}`,
              changelog: body.changelog ? String(body.changelog) : null,
              estado,
              es_vigente: esVigente,
              publicada_at: estado === 'publicada' ? now : null,
              archivada_at: estado === 'archivada' ? now : null,
              created_at: now,
              updated_at: now,
              published_at: now,
            })
            .returning('*');
          savedRow = inserted[0];

          for (const rc of recRows) {
            await trx('versiones_recurso_recurso_lnk').insert({
              version_recurso_id: savedRow.id,
              recurso_conocimiento_id: rc.id,
              version_recurso_ord: 1,
            });
          }
        }

        return {
          status: 200,
          body: {
            ok: true,
            data: {
              ...savedRow,
              documentId: savedRow.document_id,
            },
          },
        };
      });

      ctx.status = result.status;
      ctx.body = result.body;
    } catch (err: any) {
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error transaccional promoviendo versión vigente' };
    }
  },
}));
