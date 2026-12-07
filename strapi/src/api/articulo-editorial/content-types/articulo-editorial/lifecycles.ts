import { throwValidation } from '../../../../utils/kh-lifecycles';

const UID = 'api::articulo-editorial.articulo-editorial';
const CLAVE_RE = /^([A-Z]{2,3})-(\d{3})$/;
const PREFIJO_POR_FAMILIA: Record<string, string> = {
  ayuda: 'AY',
  institucional: 'INS',
  glosario: 'GLO',
  politica: 'CF',
  novedad: 'NV',
};

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    const clave = String(data.clave || '').trim().toUpperCase();
    const familia = String(data.familia || '').trim().toLowerCase();
    if (!CLAVE_RE.test(clave)) throwValidation(`clave inválida ("${clave}"). Usa PREFIJO-NNN.`);
    if (PREFIJO_POR_FAMILIA[familia] && !clave.startsWith(`${PREFIJO_POR_FAMILIA[familia]}-`)) {
      throwValidation(`La clave "${clave}" no corresponde a la familia "${familia}".`);
    }
    data.clave = clave;
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    // clave es inmutable tras la creación.
    if ('clave' in data) {
      const current = await strapi.db.query(UID).findOne({ where: event.params.where, select: ['clave'] });
      if (current && String(data.clave).trim().toUpperCase() !== String(current.clave).toUpperCase()) {
        throwValidation('La clave editorial es inmutable.');
      }
    }
  },
};
