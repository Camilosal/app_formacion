import { throwValidation, validatePrivateAssetRoute } from '../../../../utils/kh-lifecycles';

function validateActivo(data: Record<string, unknown>) {
  validatePrivateAssetRoute(data.ruta_privada);
  if (data.visibilidad === 'solo_grant' && data.storage_driver === 'external_url') {
    throwValidation('Un activo solo_grant no puede usar storage_driver=external_url sin control privado.');
  }
  if (data.url_externa !== undefined && data.url_externa !== null && data.url_externa !== '') {
    const url = String(data.url_externa).trim();
    if (!url.startsWith('https://') && !url.startsWith('http://')) {
      throwValidation('url_externa debe comenzar por https:// o http://.');
    }
  }
}

export default {
  beforeCreate(event: any) {
    validateActivo(event.params?.data || {});
  },
  beforeUpdate(event: any) {
    validateActivo(event.params?.data || {});
  },
};
