import { notificarInvalidacionCache } from '../../../../utils/cache-invalidate';

export default {
  async afterCreate() { await notificarInvalidacionCache('marca-origen'); },
  async afterUpdate() { await notificarInvalidacionCache('marca-origen'); },
  async afterDelete() { await notificarInvalidacionCache('marca-origen'); },
};
