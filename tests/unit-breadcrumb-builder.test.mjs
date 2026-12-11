import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Unit tests for breadcrumb-builder.mjs
 * 
 * Fase 5: Breadcrumb y Estado - Navegación de 3 capas
 * 
 * Construye la ruta jerárquica de navegación:
 * - buildBreadcrumb(currentPath, courseTree): retorna array de { label, href }
 * - Cada nivel es clickeable
 * - Usa courseTree para obtener títulos de módulos/lecciones
 */

const { buildBreadcrumb, BREADCRUMB_LABELS } = await import('../src/lib/breadcrumb-builder.mjs');

describe('breadcrumb-builder.mjs', () => {
  describe('buildBreadcrumb()', () => {
    describe('rutas estáticas', () => {
      it('debe construir breadcrumb para /operacion', () => {
        const crumbs = buildBreadcrumb('/operacion');
        assert.ok(Array.isArray(crumbs));
        assert.ok(crumbs.length >= 1);
        assert.equal(crumbs[crumbs.length - 1].label, 'Mi trabajo');
      });

      it('debe construir breadcrumb para /operacion/cursos', () => {
        const crumbs = buildBreadcrumb('/operacion/cursos');
        assert.ok(crumbs.length >= 2);
        // Primer nivel: Panel Operativo o Mi trabajo
        assert.equal(crumbs[0].href, '/operacion');
        // Último nivel: Cursos (no clickeable, es la página actual)
        const last = crumbs[crumbs.length - 1];
        assert.ok(last.label === 'Catálogo' || last.label.toLowerCase().includes('curso') || last.label === 'Catálogo de Cursos');
      });

      it('debe construir breadcrumb para /operacion/recursos', () => {
        const crumbs = buildBreadcrumb('/operacion/recursos');
        assert.ok(crumbs.length >= 2);
        assert.equal(crumbs[0].href, '/operacion');
      });

      it('debe construir breadcrumb para /operacion/acompanamientos', () => {
        const crumbs = buildBreadcrumb('/operacion/acompanamientos');
        assert.ok(crumbs.length >= 2);
      });

      it('debe construir breadcrumb para /operacion/entregas', () => {
        const crumbs = buildBreadcrumb('/operacion/entregas');
        assert.ok(crumbs.length >= 2);
      });

      it('debe construir breadcrumb para /operacion/gobernanza', () => {
        const crumbs = buildBreadcrumb('/operacion/gobernanza');
        assert.ok(crumbs.length >= 2);
      });
    });

    describe('rutas de curso con courseTree', () => {
      const mockCourseTree = [
        {
          documentId: 'mod-1',
          titulo: 'Módulo 1: Fundamentos',
          orden: 1,
          lecciones: [
            {
              documentId: 'lec-1',
              titulo: 'Introducción',
              slug: 'introduccion',
              orden: 1,
            },
            {
              documentId: 'lec-2',
              titulo: 'Conceptos clave',
              slug: 'conceptos-clave',
              orden: 2,
            },
          ],
        },
        {
          documentId: 'mod-2',
          titulo: 'Módulo 2: Práctica',
          orden: 2,
          lecciones: [
            {
              documentId: 'lec-3',
              titulo: 'Ejercicio guiado',
              slug: 'ejercicio-guiado',
              orden: 1,
            },
          ],
        },
      ];

      it('debe incluir el título del curso si está en courseTree', () => {
        // courseTree tiene info de módulos/lecciones, pero necesitamos el título del curso
        const crumbs = buildBreadcrumb('/operacion/cursos/fotografia', null, {
          courseTitle: 'Fotografía Básica',
        });
        const cursoCrumb = crumbs.find((c) => c.href === '/operacion/cursos/fotografia');
        assert.ok(cursoCrumb, 'Debe haber un nivel para el curso');
        assert.equal(cursoCrumb.label, 'Fotografía Básica');
      });

      it('debe construir breadcrumb para página de curso específico', () => {
        const crumbs = buildBreadcrumb('/operacion/cursos/fotografia', null, {
          courseTitle: 'Fotografía Básica',
        });
        assert.ok(crumbs.length >= 3);
        // Estructura: Panel > Cursos > Fotografía Básica
        assert.equal(crumbs[0].href, '/operacion');
      });
    });

    describe('estructura de cada nivel', () => {
      it('cada nivel debe tener label y href', () => {
        const crumbs = buildBreadcrumb('/operacion/cursos');
        for (const crumb of crumbs) {
          assert.ok(typeof crumb.label === 'string', 'label debe ser string');
          assert.ok(crumb.label.length > 0, 'label no debe estar vacío');
          assert.ok(typeof crumb.href === 'string', 'href debe ser string');
        }
      });

      it('el último nivel debe ser la página actual (no clickeable)', () => {
        const crumbs = buildBreadcrumb('/operacion/recursos');
        const last = crumbs[crumbs.length - 1];
        assert.equal(last.current, true);
      });

      it('los niveles intermedios deben ser clickeables', () => {
        const crumbs = buildBreadcrumb('/operacion/cursos');
        // Todos excepto el último deben tener current !== true
        for (let i = 0; i < crumbs.length - 1; i++) {
          assert.notEqual(crumbs[i].current, true);
        }
      });
    });

    describe('rutas desconocidas', () => {
      it('debe manejar rutas fuera de /operacion gracefully', () => {
        const crumbs = buildBreadcrumb('/explorar');
        assert.ok(Array.isArray(crumbs));
        // Puede retornar array vacío o breadcrumb mínimo
      });

      it('debe manejar rutas malformadas', () => {
        const crumbs = buildBreadcrumb('/operacion///');
        assert.ok(Array.isArray(crumbs));
      });

      it('debe manejar ruta raíz', () => {
        const crumbs = buildBreadcrumb('/');
        assert.ok(Array.isArray(crumbs));
      });
    });

    describe('rutas de lecciones', () => {
      it('debe construir breadcrumb para lección dentro de curso', () => {
        const crumbs = buildBreadcrumb(
          '/operacion/cursos/fotografia/lecciones/introduccion',
          null,
          { courseTitle: 'Fotografía Básica', lessonTitle: 'Introducción' }
        );
        assert.ok(crumbs.length >= 4);
        // Estructura: Panel > Cursos > Curso > Lección
      });
    });

    describe('rutas de nuevo contenido', () => {
      it('debe construir breadcrumb para /operacion/nuevo', () => {
        const crumbs = buildBreadcrumb('/operacion/nuevo');
        assert.ok(crumbs.length >= 2);
      });
    });
  });

  describe('BREADCRUMB_LABELS', () => {
    it('debe tener etiquetas para las secciones principales', () => {
      assert.ok(BREADCRUMB_LABELS['/operacion']);
      assert.ok(BREADCRUMB_LABELS['cursos']);
      assert.ok(BREADCRUMB_LABELS['recursos']);
      assert.ok(BREADCRUMB_LABELS['acompanamientos']);
      assert.ok(BREADCRUMB_LABELS['entregas']);
    });
  });
});
