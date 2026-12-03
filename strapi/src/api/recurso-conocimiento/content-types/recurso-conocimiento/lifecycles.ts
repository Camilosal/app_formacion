import { validatePedagogicalPayload } from '../../../../utils/kh-lifecycles';

export default {
  beforeCreate(event: any) {
    validatePedagogicalPayload(event.params?.data || {});
  },
  beforeUpdate(event: any) {
    validatePedagogicalPayload(event.params?.data || {});
  },
};
