import { throwValidation } from '../../../../utils/kh-lifecycles';

const OFERTA_UID = 'api::oferta-comercial.oferta-comercial';

async function validateOferta(event: any, isUpdate: boolean) {
  const data = event.params?.data || {};
  let current: any = null;
  if (isUpdate && event.params?.where) {
    current = await strapi.db.query(OFERTA_UID).findOne({ where: event.params.where });
  }

  const disponibilidad = data.disponibilidad_comercial ?? current?.disponibilidad_comercial;
  if (disponibilidad === 'preventa') {
    throwValidation('La modalidad "preventa" está deshabilitada en V1 (AJ-06).');
  }

  const versionScope = data.version_scope ?? current?.version_scope;
  const scopeBase = data.version_scope_base ?? current?.version_scope_base;
  const vigenciaDias = data.vigencia_dias ?? current?.vigencia_dias;

  if (versionScope === 'time_boxed') {
    if (!vigenciaDias || Number(vigenciaDias) < 1) {
      throwValidation('Una oferta time_boxed exige vigencia_dias >= 1.');
    }
    if (!scopeBase) {
      data.version_scope_base = 'minor_updates';
    }
  }
}

export default {
  async beforeCreate(event: any) {
    await validateOferta(event, false);
  },
  async beforeUpdate(event: any) {
    await validateOferta(event, true);
  },
};
