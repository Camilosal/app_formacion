/**
 * recent-courses.mjs
 * 
 * Fase 3: Course Switcher - Navegación de 3 capas
 * 
 * Gestiona la lista de cursos recientes visitados en localStorage.
 * Client-side only: safe to import in Astro <script is:inline> blocks.
 */

export const RECENT_COURSES_KEY = 'op_recent_courses';
const MAX_RECENT = 5;

/**
 * Returns the last 5 recently visited courses, most recent first.
 * @returns {Array<{slug: string, title: string, visitedAt: number}>}
 */
export function getRecentCourses() {
  try {
    const raw = localStorage.getItem(RECENT_COURSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && typeof c.slug === 'string' && typeof c.title === 'string')
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

/**
 * Adds or updates a course in the recent list.
 * - If the slug already exists, moves it to the front and updates title/timestamp.
 * - If the list exceeds MAX_RECENT, trims the oldest entries.
 * - Ignores empty slugs or titles.
 * @param {string} slug
 * @param {string} title
 */
export function addRecentCourse(slug, title) {
  if (!slug || !title) return;
  
  const courses = getRecentCourses();
  const existingIndex = courses.findIndex((c) => c.slug === slug);
  
  if (existingIndex >= 0) {
    // Move to front and update
    const [existing] = courses.splice(existingIndex, 1);
    existing.title = title;
    existing.visitedAt = Date.now();
    courses.unshift(existing);
  } else {
    courses.unshift({ slug, title, visitedAt: Date.now() });
  }
  
  // Trim to max
  const trimmed = courses.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_COURSES_KEY, JSON.stringify(trimmed));
}

/**
 * Clears all recent courses from localStorage.
 */
export function clearRecentCourses() {
  localStorage.removeItem(RECENT_COURSES_KEY);
}
