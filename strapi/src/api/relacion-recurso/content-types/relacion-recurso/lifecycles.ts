import {
  DAG_RELATION_TYPES,
  extractRelationDocumentId,
  throwValidation,
} from '../../../../utils/kh-lifecycles';

const RECURSO_UID = 'api::recurso-conocimiento.recurso-conocimiento';
const RELACION_UID = 'api::relacion-recurso.relacion-recurso';

async function enforceRelationInvariants(event: any, isUpdate: boolean) {
  const data = event.params?.data || {};
  let current: any = null;
  if (isUpdate && event.params?.where) {
    current = await strapi.db.query(RELACION_UID).findOne({
      where: event.params.where,
      populate: ['origen', 'destino'],
    });
  }

  let origenDocId: string | null = null;
  if ('origen' in data) {
    origenDocId = await extractRelationDocumentId(strapi, RECURSO_UID, data.origen);
  } else if (typeof data.origen_document_id === 'string' && data.origen_document_id.trim()) {
    origenDocId = data.origen_document_id.trim();
  } else {
    origenDocId = current?.origen_document_id || current?.origen?.documentId || null;
  }

  let destinoDocId: string | null = null;
  if ('destino' in data) {
    destinoDocId = await extractRelationDocumentId(strapi, RECURSO_UID, data.destino);
  } else if (typeof data.destino_document_id === 'string' && data.destino_document_id.trim()) {
    destinoDocId = data.destino_document_id.trim();
  } else {
    destinoDocId = current?.destino_document_id || current?.destino?.documentId || null;
  }

  const tipoRelacion = String(data.tipo_relacion ?? current?.tipo_relacion ?? '').trim();

  if (!origenDocId || !destinoDocId || !tipoRelacion) {
    throwValidation('relacion-recurso requiere origen, destino y tipo_relacion.');
  }
  if (origenDocId === destinoDocId) {
    throwValidation('Invariante violada: no se permite autorreferencia (origen === destino).');
  }

  data.origen_document_id = origenDocId;
  data.destino_document_id = destinoDocId;

  const currentDocId = current?.documentId || null;

  const duplicates = await strapi.db.query(RELACION_UID).findMany({
    where: {
      origen_document_id: origenDocId,
      destino_document_id: destinoDocId,
      tipo_relacion: tipoRelacion,
    },
    select: ['id', 'documentId'],
    limit: 2,
  });
  if (duplicates.some((row: any) => !currentDocId || row.documentId !== currentDocId)) {
    throwValidation(`Relación duplicada (${origenDocId} -[${tipoRelacion}]-> ${destinoDocId}).`);
  }

  if (DAG_RELATION_TYPES.has(tipoRelacion)) {
    const edges = await strapi.db.query(RELACION_UID).findMany({
      where: { tipo_relacion: tipoRelacion },
      select: ['documentId', 'origen_document_id', 'destino_document_id'],
    });

    const adj = new Map<string, string[]>();
    for (const edge of edges) {
      if (currentDocId && edge.documentId === currentDocId) continue;
      if (!edge.origen_document_id || !edge.destino_document_id) continue;
      if (!adj.has(edge.origen_document_id)) adj.set(edge.origen_document_id, []);
      adj.get(edge.origen_document_id)!.push(edge.destino_document_id);
    }

    // Hay ciclo si desde destinoDocId se puede alcanzar origenDocId
    const queue: string[] = [destinoDocId];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const node = queue.shift()!;
      if (node === origenDocId) {
        throwValidation(`Invariante violada: ciclo DAG detectado en relación "${tipoRelacion}".`);
      }
      if (visited.has(node)) continue;
      visited.add(node);
      for (const nxt of adj.get(node) || []) {
        if (!visited.has(nxt)) queue.push(nxt);
      }
    }
  }
}

export default {
  async beforeCreate(event: any) {
    await enforceRelationInvariants(event, false);
  },
  async beforeUpdate(event: any) {
    await enforceRelationInvariants(event, true);
  },
};
