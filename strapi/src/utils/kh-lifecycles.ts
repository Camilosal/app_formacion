import { errors } from '@strapi/utils';

const { ValidationError } = errors;

export const ALLOWED_MOMENTOS_NECESIDAD = new Set(['nuevo', 'mas', 'aplicar', 'cambiar', 'resolver']);
export const ALLOWED_CONTEXTOS_USO = new Set([
  'campo',
  'taller',
  'hogar_espacio',
  'oficina_gestion',
  'aula_digital',
  'visita_fisica',
]);
export const DAG_RELATION_TYPES = new Set(['part_of', 'requires', 'supersedes']);
export const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;

export function throwValidation(message: string): never {
  throw new ValidationError(message);
}

export async function extractRelationDocumentId(
  strapi: any,
  targetUid: string,
  rawValue: unknown,
): Promise<string | null> {
  if (rawValue === undefined || rawValue === null || rawValue === '') return null;

  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const row = await strapi.db.query(targetUid).findOne({
        where: { id: Number(trimmed) },
        select: ['documentId'],
      });
      return row?.documentId || null;
    }
    return trimmed;
  }

  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    const row = await strapi.db.query(targetUid).findOne({
      where: { id: rawValue },
      select: ['documentId'],
    });
    return row?.documentId || null;
  }

  if (typeof rawValue === 'object') {
    const obj = rawValue as Record<string, any>;
    if (typeof obj.documentId === 'string' && obj.documentId.trim()) {
      return obj.documentId.trim();
    }
    if (typeof obj.id === 'number') {
      return extractRelationDocumentId(strapi, targetUid, obj.id);
    }
    if (Array.isArray(obj.set) && obj.set.length > 0) {
      return extractRelationDocumentId(strapi, targetUid, obj.set[0]);
    }
    if (Array.isArray(obj.connect) && obj.connect.length > 0) {
      return extractRelationDocumentId(strapi, targetUid, obj.connect[0]);
    }
    if (Array.isArray(obj.disconnect) && obj.disconnect.length > 0 && !obj.connect?.length && !obj.set?.length) {
      return null;
    }
  }

  return null;
}

export function validatePedagogicalPayload(data: Record<string, unknown>): void {
  const blockedVakKeys = ['estilo_vak', 'vak', 'vark', 'learning_style'];
  for (const key of blockedVakKeys) {
    if (key in data && data[key] !== undefined && data[key] !== null) {
      throwValidation(`Atributo pedagógico no permitido (${key}): el modelo prohíbe clasificar por estilos VAK.`);
    }
  }

  if (data.momentos_necesidad !== undefined && data.momentos_necesidad !== null) {
    if (!Array.isArray(data.momentos_necesidad)) {
      throwValidation('momentos_necesidad debe ser un arreglo JSON.');
    }
    for (const item of data.momentos_necesidad) {
      if (typeof item !== 'string' || !ALLOWED_MOMENTOS_NECESIDAD.has(item)) {
        throwValidation(`Valor inválido en momentos_necesidad: ${String(item)}.`);
      }
    }
  }

  if (data.contextos_uso !== undefined && data.contextos_uso !== null) {
    if (!Array.isArray(data.contextos_uso)) {
      throwValidation('contextos_uso debe ser un arreglo JSON.');
    }
    for (const item of data.contextos_uso) {
      if (typeof item !== 'string' || !ALLOWED_CONTEXTOS_USO.has(item)) {
        throwValidation(`Valor inválido en contextos_uso: ${String(item)}.`);
      }
    }
  }

  if (data.objetivos_aplicacion_json !== undefined && data.objetivos_aplicacion_json !== null) {
    if (!Array.isArray(data.objetivos_aplicacion_json)) {
      throwValidation('objetivos_aplicacion_json debe ser un arreglo JSON.');
    }
    for (const item of data.objetivos_aplicacion_json) {
      if (!item || typeof item !== 'object' || typeof (item as any).accionObservable !== 'string' || !(item as any).accionObservable.trim()) {
        throwValidation('Cada entrada en objetivos_aplicacion_json requiere accionObservable no vacía.');
      }
    }
  }

  if (data.competencias_tags_json !== undefined && data.competencias_tags_json !== null) {
    if (!Array.isArray(data.competencias_tags_json)) {
      throwValidation('competencias_tags_json debe ser un arreglo JSON.');
    }
    for (const item of data.competencias_tags_json) {
      if (!item || typeof item !== 'object' || typeof (item as any).nombre !== 'string' || !(item as any).nombre.trim()) {
        throwValidation('Cada entrada en competencias_tags_json requiere nombre no vacío.');
      }
    }
  }
}

export function validatePrivateAssetRoute(rutaPrivada: unknown): void {
  if (rutaPrivada === undefined || rutaPrivada === null || rutaPrivada === '') return;
  const raw = String(rutaPrivada).trim();
  if (!raw || raw.includes('\0') || raw.includes('\\') || raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    throwValidation('ruta_privada inválida: no se permiten rutas absolutas ni caracteres de control.');
  }
  const parts = raw.split('/').filter(Boolean);
  if (parts.length === 0 || parts.some((p) => p === '.' || p === '..')) {
    throwValidation('ruta_privada inválida: no se permite path traversal (..).');
  }
  if (raw.startsWith('uploads/') || raw.startsWith('public/uploads/')) {
    throwValidation('Prohibido almacenar activos protegidos bajo /public/uploads.');
  }
}
