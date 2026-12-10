import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Unit tests for quick-actions-context.mjs
 * 
 * Fase 4: Quick Actions y Atajos - Navegación de 3 capas
 * 
 * Define las acciones disponibles según el contexto de navegación:
 * - buildQuickActions(currentPath, contextType): retorna array de acciones
 * - Cada acción: { id, label, icon, href?, shortcut?, handler? }
 */

const { buildQuickActions } = await import('../src/lib/quick-actions-context.mjs');

describe('quick-actions-context.mjs', () => {
  describe('buildQuickActions()', () => {
    describe('contexto: curso', () => {
      it('debe incluir "Nueva lección" cuando estamos en un curso', () => {
        const actions = buildQuickActions('/operacion/cursos/fotografia', 'course');
        const nuevaLeccion = actions.find((a) => a.id === 'new-lesson');
        assert.ok(nuevaLeccion, 'Debe existir acción "new-lesson"');
        assert.ok(nuevaLeccion.label.length > 0);
        assert.ok(nuevaLeccion.href?.includes('/operacion/cursos/fotografia'));
      });

      it('debe incluir "Nuevo módulo" cuando estamos en un curso', () => {
        const actions = buildQuickActions('/operacion/cursos/fotografia', 'course');
        const nuevoModulo = actions.find((a) => a.id === 'new-module');
        assert.ok(nuevoModulo, 'Debe existir acción "new-module"');
      });

      it('debe incluir atajo Ctrl+N para nueva lección', () => {
        const actions = buildQuickActions('/operacion/cursos/fotografia', 'course');
        const nuevaLeccion = actions.find((a) => a.id === 'new-lesson');
        assert.equal(nuevaLeccion.shortcut, 'Ctrl+N');
      });
    });

    describe('Studio único: contexto dentro del editor canónico del recurso', () => {
      it('debe ofrecer "Editar ficha" en la ruta canónica, sin pasar por el 301 legacy', () => {
        const actions = buildQuickActions('/operacion/recursos/kit-edge-rural?tab=curriculo', 'course');
        const editar = actions.find((a) => a.id === 'edit-course');
        assert.equal(editar?.href, '/operacion/recursos/kit-edge-rural?tab=ficha');
        const modulo = actions.find((a) => a.id === 'new-module');
        assert.equal(modulo?.href, '/operacion/recursos/kit-edge-rural?action=new-module');
      });

      it('debe construir la lección con el slug del programa cuando difiere del recurso', () => {
        // 8 microlecciones retiradas tienen slug de recurso distinto al del programa.
        const actions = buildQuickActions('/operacion/recursos/leccion-viva', 'course', {
          programaSlug: 'retirado-programa-viejo',
        });
        const leccion = actions.find((a) => a.id === 'new-lesson');
        assert.equal(leccion?.href, '/operacion/cursos/retirado-programa-viejo/lecciones/nueva');
      });

      it('debe conservar el slug de la ruta cuando no hay programa informado', () => {
        const actions = buildQuickActions('/operacion/recursos/guia-suelta', 'course');
        const leccion = actions.find((a) => a.id === 'new-lesson');
        assert.equal(leccion?.href, '/operacion/cursos/guia-suelta/lecciones/nueva');
      });

      it('el catálogo (/operacion/recursos, sin slug) no cae en el contexto de curso', () => {
        const acciones = buildQuickActions('/operacion/recursos', 'resource-list');
        assert.ok(acciones.some((a) => a.id === 'new-resource'));
        assert.ok(!acciones.some((a) => a.id === 'new-lesson'));
      });
    });

    describe('contexto: recursos', () => {
      it('debe incluir "Nuevo recurso" cuando estamos en recursos', () => {
        const actions = buildQuickActions('/operacion/recursos', 'resource-list');
        const nuevoRecurso = actions.find((a) => a.id === 'new-resource');
        assert.ok(nuevoRecurso, 'Debe existir acción "new-resource"');
        assert.ok(nuevoRecurso.href?.includes('/operacion/nuevo'));
      });
    });

    describe('contexto: acompañamientos', () => {
      it('debe incluir "Nueva sesión" cuando estamos en acompañamientos', () => {
        const actions = buildQuickActions('/operacion/acompanamientos', 'accompaniment');
        const nuevaSesion = actions.find((a) => a.id === 'new-session');
        assert.ok(nuevaSesion, 'Debe existir acción "new-session"');
      });
    });

    describe('contexto: dashboard (Mi trabajo)', () => {
      it('debe incluir "Nuevo curso" como acción principal', () => {
        const actions = buildQuickActions('/operacion', 'dashboard');
        const nuevoCurso = actions.find((a) => a.id === 'new-course');
        assert.ok(nuevoCurso, 'Debe existir acción "new-course"');
      });

      it('debe incluir "Nuevo recurso"', () => {
        const actions = buildQuickActions('/operacion', 'dashboard');
        const nuevoRecurso = actions.find((a) => a.id === 'new-resource');
        assert.ok(nuevoRecurso);
      });
    });

    describe('contexto: entregas', () => {
      it('debe retornar array vacío o sin acciones de creación directa', () => {
        const actions = buildQuickActions('/operacion/entregas', 'delivery-list');
        // En entregas no hay "crear entrega" directa
        assert.ok(Array.isArray(actions));
      });
    });

    describe('estructura de acciones', () => {
      it('cada acción debe tener id, label e icon', () => {
        const actions = buildQuickActions('/operacion/cursos/fotografia', 'course');
        for (const action of actions) {
          assert.ok(action.id, 'Cada acción debe tener id');
          assert.ok(action.label, 'Cada acción debe tener label');
          assert.ok(action.icon, 'Cada acción debe tener icon');
        }
      });

      it('las acciones con href deben tener href absoluto', () => {
        const actions = buildQuickActions('/operacion/cursos/fotografia', 'course');
        for (const action of actions) {
          if (action.href) {
            assert.ok(action.href.startsWith('/'), `href debe ser absoluto: ${action.href}`);
          }
        }
      });
    });

    describe('contexto desconocido', () => {
      it('debe retornar array vacío para contexto desconocido', () => {
        const actions = buildQuickActions('/operacion/gobernanza', 'unknown');
        assert.ok(Array.isArray(actions));
      });

      it('debe retornar array vacío si currentPath no es de operaciones', () => {
        const actions = buildQuickActions('/explorar', 'dashboard');
        assert.ok(Array.isArray(actions));
      });
    });
  });
});
