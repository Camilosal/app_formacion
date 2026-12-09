import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Unit tests for recent-courses.mjs
 * 
 * Fase 3: Course Switcher - Navegación de 3 capas
 * 
 * Gestiona la lista de cursos recientes visitados en localStorage.
 * - getRecentCourses(): retorna últimos 5 cursos
 * - addRecentCourse(slug, title): añade/actualiza curso
 * - clearRecentCourses(): limpia la lista
 */

// Mock localStorage para testing
const createMockStorage = () => {
  let store = {};
  return {
    getItem: (key) => store[key] || null,
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { store = {}; },
  };
};

// Mock global localStorage
globalThis.localStorage = createMockStorage();

// Importar después de mockear localStorage
const { getRecentCourses, addRecentCourse, clearRecentCourses, RECENT_COURSES_KEY } = await import('../src/lib/recent-courses.mjs');

describe('recent-courses.mjs', () => {
  beforeEach(() => {
    // Limpiar localStorage antes de cada test
    globalThis.localStorage.clear();
  });

  describe('getRecentCourses()', () => {
    it('debe retornar array vacío si no hay cursos recientes', () => {
      const courses = getRecentCourses();
      assert.ok(Array.isArray(courses));
      assert.equal(courses.length, 0);
    });

    it('debe retornar array de cursos si existen', () => {
      // Añadir algunos cursos
      addRecentCourse('fotografia', 'Fotografía Básica');
      addRecentCourse('cafe', 'Café de Especialidad');
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 2);
      assert.equal(courses[0].slug, 'cafe'); // Más reciente primero
      assert.equal(courses[0].title, 'Café de Especialidad');
      assert.equal(courses[1].slug, 'fotografia');
      assert.equal(courses[1].title, 'Fotografía Básica');
    });

    it('debe limitar a 5 cursos recientes', () => {
      // Añadir 7 cursos
      for (let i = 1; i <= 7; i++) {
        addRecentCourse(`curso-${i}`, `Curso ${i}`);
      }
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 5);
      assert.equal(courses[0].slug, 'curso-7'); // Más reciente
      assert.equal(courses[4].slug, 'curso-3'); // Quinto más reciente
    });

    it('debe manejar datos corruptos gracefully', () => {
      // Guardar JSON inválido
      globalThis.localStorage.setItem(RECENT_COURSES_KEY, 'invalid json');
      
      const courses = getRecentCourses();
      assert.ok(Array.isArray(courses));
      assert.equal(courses.length, 0);
    });
  });

  describe('addRecentCourse()', () => {
    it('debe añadir un curso nuevo', () => {
      addRecentCourse('fotografia', 'Fotografía Básica');
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 1);
      assert.equal(courses[0].slug, 'fotografia');
      assert.equal(courses[0].title, 'Fotografía Básica');
      assert.ok(courses[0].visitedAt);
    });

    it('debe mover curso existente al inicio si ya existe', () => {
      addRecentCourse('fotografia', 'Fotografía Básica');
      addRecentCourse('cafe', 'Café de Especialidad');
      addRecentCourse('fotografia', 'Fotografía Básica'); // Re-visitar
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 2);
      assert.equal(courses[0].slug, 'fotografia'); // Más reciente
      assert.equal(courses[1].slug, 'cafe');
    });

    it('debe actualizar título si cambia', () => {
      addRecentCourse('fotografia', 'Fotografía Básica');
      addRecentCourse('fotografia', 'Fotografía Avanzada'); // Título actualizado
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 1);
      assert.equal(courses[0].title, 'Fotografía Avanzada');
    });

    it('debe manejar slugs vacíos', () => {
      addRecentCourse('', 'Curso Sin Slug');
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 0); // No debe guardar
    });

    it('debe manejar títulos vacíos', () => {
      addRecentCourse('fotografia', '');
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 0); // No debe guardar
    });

    it('debe guardar timestamp de visita', () => {
      const before = Date.now();
      addRecentCourse('fotografia', 'Fotografía Básica');
      const after = Date.now();
      
      const courses = getRecentCourses();
      assert.ok(courses[0].visitedAt >= before);
      assert.ok(courses[0].visitedAt <= after);
    });
  });

  describe('clearRecentCourses()', () => {
    it('debe limpiar todos los cursos recientes', () => {
      addRecentCourse('fotografia', 'Fotografía Básica');
      addRecentCourse('cafe', 'Café de Especialidad');
      
      clearRecentCourses();
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 0);
    });

    it('debe funcionar si no hay cursos', () => {
      clearRecentCourses(); // No debe lanzar error
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 0);
    });
  });

  describe('Persistencia', () => {
    it('debe persistir en localStorage', () => {
      addRecentCourse('fotografia', 'Fotografía Básica');
      
      // Verificar que está en localStorage
      const stored = globalThis.localStorage.getItem(RECENT_COURSES_KEY);
      assert.ok(stored);
      
      const parsed = JSON.parse(stored);
      assert.equal(parsed.length, 1);
      assert.equal(parsed[0].slug, 'fotografia');
    });

    it('debe leer de localStorage', () => {
      // Guardar directamente en localStorage
      const data = [
        { slug: 'fotografia', title: 'Fotografía Básica', visitedAt: Date.now() }
      ];
      globalThis.localStorage.setItem(RECENT_COURSES_KEY, JSON.stringify(data));
      
      const courses = getRecentCourses();
      assert.equal(courses.length, 1);
      assert.equal(courses[0].slug, 'fotografia');
    });
  });
});
