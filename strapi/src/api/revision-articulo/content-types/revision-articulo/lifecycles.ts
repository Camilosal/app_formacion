import { throwValidation } from '../../../../utils/kh-lifecycles';

const UID = 'api::revision-articulo.revision-articulo';

async function loadCurrent(event: any) {
  if (!event.params?.where) return null;
  return strapi.db.query(UID).findOne({ where: event.params.where });
}

function isInmutable(row: any) {
  if (!row) return false;
  const estado = String(row.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(row.digest || '').trim()) return true;
  return false;
}

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    if (!String(data.autor || '').trim()) throwValidation('revision-articulo requiere autor.');
    // única vigente por artículo
    if (Boolean(data.es_vigente) && data.articulo_document_id) {
      const otras = await strapi.db.query(UID).findMany({
        where: { articulo_document_id: data.articulo_document_id, es_vigente: true },
        select: ['id'],
        limit: 1,
      });
      if (otras.length) throwValidation('Ya existe una revisión vigente para este artículo.');
    }
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    const current = await loadCurrent(event);
    // Inmutabilidad estricta: no se editan publicadas ni aprobadas con digest.
    if (isInmutable(current)) {
      const mut = Object.keys(data).some((k) => !['es_vigente', 'estado', 'lock_version'].includes(k));
      if (mut) throwValidation('Las revisiones publicadas/aprobadas con digest son inmutables.');
    }
    // única vigente por artículo
    if (data.es_vigente === true && data.articulo_document_id) {
      const otras = await strapi.db.query(UID).findMany({
        where: { articulo_document_id: data.articulo_document_id, es_vigente: true },
        select: ['id', 'documentId'],
        limit: 2,
      });
      const conflicto = otras.find((r: any) => !current || r.documentId !== current.documentId);
      if (conflicto) throwValidation('Ya existe una revisión vigente para este artículo.');
    }
  },
};
