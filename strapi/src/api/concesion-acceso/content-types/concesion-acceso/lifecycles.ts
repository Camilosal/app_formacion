import { SEMVER_REGEX, throwValidation } from '../../../../utils/kh-lifecycles';

const CONCESION_UID = 'api::concesion-acceso.concesion-acceso';

async function validateGrant(event: any, isUpdate: boolean) {
  const data = event.params?.data || {};
  let current: any = null;
  if (isUpdate && event.params?.where) {
    current = await strapi.db.query(CONCESION_UID).findOne({ where: event.params.where });
  }

  const dedupKey = data.origin_dedup_key !== undefined ? String(data.origin_dedup_key || '').trim() : current?.origin_dedup_key;
  if (!dedupKey) {
    throwValidation('origin_dedup_key es obligatorio para garantizar idempotencia dual.');
  }
  if (data.origin_dedup_key !== undefined) {
    data.origin_dedup_key = dedupKey;
  }

  const subjectKey = data.subject_key !== undefined ? String(data.subject_key || '').trim() : current?.subject_key;
  if (!subjectKey) {
    throwValidation('subject_key es obligatorio en concesion-acceso.');
  }
  if (data.subject_key !== undefined) {
    data.subject_key = subjectKey;
  }

  const versionInicial = data.version_inicial !== undefined ? data.version_inicial : current?.version_inicial;
  if (versionInicial !== undefined && versionInicial !== null && versionInicial !== '') {
    if (!SEMVER_REGEX.test(String(versionInicial).trim())) {
      throwValidation(`version_inicial inválida ("${versionInicial}"). Debe usar formato MAJOR.MINOR.PATCH.`);
    }
  }

  const versionScope = data.version_scope ?? current?.version_scope;
  const scopeBase = data.version_scope_base ?? current?.version_scope_base;
  const expiraAt = data.expira_at ?? current?.expira_at;

  if (versionScope === 'time_boxed') {
    if (!expiraAt) {
      throwValidation('Una concesión time_boxed exige expira_at.');
    }
    if (!scopeBase) {
      data.version_scope_base = 'minor_updates';
    }
  }

  if (current?.estado === 'revocado' && data.estado === 'activo') {
    throwValidation('No se permite reactivar directamente una concesión ya revocada (AJ-13).');
  }
}

export default {
  async beforeCreate(event: any) {
    await validateGrant(event, false);
  },
  async beforeUpdate(event: any) {
    await validateGrant(event, true);
  },
};
