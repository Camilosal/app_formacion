import { notificarInvalidacionCache } from '../../../../utils/cache-invalidate';

export default {
  async afterCreate() { await notificarInvalidacionCache('modulo'); },
  async afterUpdate() { await notificarInvalidacionCache('modulo'); },
  async afterDelete() { await notificarInvalidacionCache('modulo'); },
};
