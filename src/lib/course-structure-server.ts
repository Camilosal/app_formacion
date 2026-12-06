import { evaluateCourseLessonsMinimums } from './lesson-structure-core.mjs';
import { strapiFetch } from './strapi';

/**
 * Carga módulos y lecciones de un programa y evalúa si cumplen los 4 mínimos por lección.
 */
export async function loadProgramCourseStructureCheck(programaDocumentId: string) {
  const docId = String(programaDocumentId || '').trim();
  if (!docId) {
    return evaluateCourseLessonsMinimums([]);
  }

  const [draftMods, pubMods] = await Promise.all([
    strapiFetch<Record<string, any>>('modulos', {
      status: 'draft',
      filters: { programa: { documentId: { $eq: docId } } },
      sort: ['orden:asc'],
      populate: { lecciones: { sort: ['orden:asc'], populate: { bloques: { populate: '*' } } } },
      pagination: { pageSize: 100 },
    }),
    strapiFetch<Record<string, any>>('modulos', {
      status: 'published',
      filters: { programa: { documentId: { $eq: docId } } },
      sort: ['orden:asc'],
      populate: { lecciones: { sort: ['orden:asc'], populate: { bloques: { populate: '*' } } } },
      pagination: { pageSize: 100 },
    }),
  ]);

  const modulos = (draftMods.data && draftMods.data.length > 0 ? draftMods.data : pubMods.data) || [];
  return evaluateCourseLessonsMinimums(modulos);
}
