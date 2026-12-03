import { notificarInvalidacionCache } from '../../../../utils/cache-invalidate';

export default {
  async afterCreate() { await notificarInvalidacionCache('programa'); },
  async afterUpdate() { await notificarInvalidacionCache('programa'); },
  async afterDelete() { await notificarInvalidacionCache('programa'); },
};
