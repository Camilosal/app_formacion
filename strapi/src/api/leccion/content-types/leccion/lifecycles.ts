import { notificarInvalidacionCache } from '../../../../utils/cache-invalidate';

export default {
  async afterCreate() { await notificarInvalidacionCache('leccion'); },
  async afterUpdate() { await notificarInvalidacionCache('leccion'); },
  async afterDelete() { await notificarInvalidacionCache('leccion'); },
};
