import {
  SEMVER_REGEX,
  extractRelationDocumentId,
  throwValidation,
} from '../../../../utils/kh-lifecycles';

const RECURSO_UID = 'api::recurso-conocimiento.recurso-conocimiento';
const VERSION_UID = 'api::version-recurso.version-recurso';

async function enforceVersionInvariants(event: any, isUpdate: boolean) {
  const data = event.params?.data || {};
  let current: any = null;

  if (isUpdate && event.params?.where) {
    current = await strapi.db.query(VERSION_UID).findOne({
      where: event.params.where,
      populate: ['recurso'],
    });
  }

  const semver = data.semver !== undefined ? String(data.semver || '').trim() : current?.semver;
  if (!semver || !SEMVER_REGEX.test(semver)) {
    throwValidation(`semver inválido ("${semver || ''}"). Debe cumplir formato MAJOR.MINOR.PATCH (ej. 1.0.0).`);
  }
  if (data.semver !== undefined) {
    data.semver = semver;
  }

  let recursoDocId: string | null = null;
  if ('recurso' in data) {
    recursoDocId = await extractRelationDocumentId(strapi, RECURSO_UID, data.recurso);
  } else if (typeof data.recurso_document_id === 'string' && data.recurso_document_id.trim()) {
    recursoDocId = data.recurso_document_id.trim();
  } else {
    recursoDocId = current?.recurso_document_id || current?.recurso?.documentId || null;
  }

  if (!recursoDocId) {
    throwValidation('version-recurso debe estar asociada a un recurso-conocimiento.');
  }
  data.recurso_document_id = recursoDocId;

  const currentDocId = current?.documentId || null;

  const sameSemver = await strapi.db.query(VERSION_UID).findMany({
    where: {
      recurso_document_id: recursoDocId,
      semver,
    },
    select: ['id', 'documentId'],
    limit: 2,
  });
  if (sameSemver.some((row: any) => !currentDocId || row.documentId !== currentDocId)) {
    throwValidation(`Ya existe la versión ${semver} para el recurso ${recursoDocId}.`);
  }

  const esVigente = data.es_vigente !== undefined ? Boolean(data.es_vigente) : Boolean(current?.es_vigente);
  if (esVigente) {
    const otherVigente = await strapi.db.query(VERSION_UID).findMany({
      where: {
        recurso_document_id: recursoDocId,
        es_vigente: true,
      },
      select: ['id', 'documentId', 'semver'],
      limit: 2,
    });
    const conflict = otherVigente.find((row: any) => !currentDocId || row.documentId !== currentDocId);
    if (conflict) {
      throwValidation(
        `Invariante violada: el recurso ya tiene una versión vigente (${conflict.semver}). Desmarca la anterior antes de activar otra.`,
      );
    }
  }
}

export default {
  async beforeCreate(event: any) {
    await enforceVersionInvariants(event, false);
  },
  async beforeUpdate(event: any) {
    await enforceVersionInvariants(event, true);
  },
};
