import { notificarInvalidacionCache } from '../../../../utils/cache-invalidate';

export default {
  async afterCreate() { await notificarInvalidacionCache('edicion-cohorte'); },
  async afterUpdate() { await notificarInvalidacionCache('edicion-cohorte'); },
  async afterDelete() { await notificarInvalidacionCache('edicion-cohorte'); },
};
