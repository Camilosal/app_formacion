import { randomUUID } from 'node:crypto';

function generateSubjectKey(): string {
  return `SUB-${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export default {
  beforeCreate(event: any) {
    const data = event.params?.data || {};
    if (typeof data.subject_key !== 'string' || !data.subject_key.trim()) {
      data.subject_key = generateSubjectKey();
    } else {
      data.subject_key = data.subject_key.trim();
    }
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    if (data.subject_key === null || data.subject_key === '') {
      delete data.subject_key;
    }
  },
};
