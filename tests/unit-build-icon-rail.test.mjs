import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildIconRailItems } from '../src/lib/ui-navigation.mjs';

/**
 * Unit tests for buildIconRailItems()
 * 
 * Fase 1: Icon Rail - Navegación de 3 capas
 * 
 * El icon rail es la capa más externa (60px) con las 7 secciones principales.
 * Cada item debe tener: id, label, href, icon, active (según currentPath)
 */

describe('buildIconRailItems()', () => {
  const mockOperatorSession = {
    username: 'admin',
    role: 'superadmin',
    editorialRoles: ['superadmin'],
    marcas: [],
    programas: [],
    canReviewEvidencias: true,
    source: 'operator_login',
  };

  describe('Estructura base', () => {
    it('debe retornar un array de items', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      assert.ok(Array.isArray(items));
    });

    it('cada item debe tener id, label, href, icon', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      for (const item of items) {
        assert.ok(typeof item.id === 'string', `item.id debe ser string`);
        assert.ok(typeof item.label === 'string', `item.label debe ser string`);
        assert.ok(typeof item.href === 'string', `item.href debe ser string`);
        assert.ok(typeof item.icon === 'string', `item.icon debe ser string`);
      }
    });

    it('debe retornar exactamente 7 items para superadmin', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      assert.equal(items.length, 7);
    });
  });

  describe('IDs de secciones', () => {
    it('debe incluir las 7 secciones principales', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      const ids = items.map(i => i.id);
      assert.ok(ids.includes('inicio'), 'debe incluir inicio');
      assert.ok(ids.includes('cursos'), 'debe incluir cursos');
      assert.ok(ids.includes('recursos'), 'debe incluir recursos');
      assert.ok(ids.includes('acompanamientos'), 'debe incluir acompanamientos');
      assert.ok(ids.includes('entregas'), 'debe incluir entregas');
      assert.ok(ids.includes('gobernanza'), 'debe incluir gobernanza');
      assert.ok(ids.includes('mas'), 'debe incluir mas');
    });
  });

  describe('Estado activo según currentPath', () => {
    it('debe marcar "inicio" como activo cuando currentPath es /operacion', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      const inicio = items.find(i => i.id === 'inicio');
      assert.equal(inicio.active, true);
    });

    it('debe marcar "cursos" como activo cuando currentPath es /operacion/cursos', () => {
      const items = buildIconRailItems({ currentPath: '/operacion/cursos', operatorSession: mockOperatorSession });
      const cursos = items.find(i => i.id === 'cursos');
      assert.equal(cursos.active, true);
    });

    it('debe marcar "cursos" como activo cuando currentPath es /operacion/cursos/[slug]', () => {
      const items = buildIconRailItems({ currentPath: '/operacion/cursos/fotografia', operatorSession: mockOperatorSession });
      const cursos = items.find(i => i.id === 'cursos');
      assert.equal(cursos.active, true);
    });

    it('debe marcar "entregas" como activo cuando currentPath es /operacion/entregas', () => {
      const items = buildIconRailItems({ currentPath: '/operacion/entregas', operatorSession: mockOperatorSession });
      const entregas = items.find(i => i.id === 'entregas');
      assert.equal(entregas.active, true);
    });
  });

  describe('Permisos y visibilidad', () => {
    it('debe ocultar "gobernanza" para operadores sin permiso VIEW_GOVERNANCE', () => {
      const limitedSession = { ...mockOperatorSession, editorialRoles: ['facilitador_mediador'] };
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: limitedSession });
      const gobernanza = items.find(i => i.id === 'gobernanza');
      assert.equal(gobernanza, undefined, 'gobernanza no debe estar visible para facilitador_mediador puro');
    });

    it('debe mostrar "entregas" solo si canReviewEvidencias es true', () => {
      const noReviewSession = { ...mockOperatorSession, canReviewEvidencias: false };
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: noReviewSession });
      const entregas = items.find(i => i.id === 'entregas');
      assert.equal(entregas, undefined, 'entregas no debe estar visible si no puede revisar');
    });

    it('debe incluir badge de pendientes en "entregas" si hay entregas pendientes', () => {
      const items = buildIconRailItems({ 
        currentPath: '/operacion', 
        operatorSession: mockOperatorSession,
        pendingDeliveriesCount: 5 
      });
      const entregas = items.find(i => i.id === 'entregas');
      assert.equal(entregas.badge, 5);
    });
  });

  describe('Especialistas (solo acompañamientos)', () => {
    it('debe retornar solo 1 item para especialista puro', () => {
      const specialistSession = {
        ...mockOperatorSession,
        editorialRoles: ['especialista_acompanamiento'],
      };
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: specialistSession });
      assert.equal(items.length, 1);
      assert.equal(items[0].id, 'acompanamientos');
    });
  });

  describe('Iconos', () => {
    it('cada item debe tener un icono definido', () => {
      const items = buildIconRailItems({ currentPath: '/operacion', operatorSession: mockOperatorSession });
      const expectedIcons = {
        inicio: '🏠',
        cursos: '📚',
        recursos: '📦',
        acompanamientos: '🎓',
        entregas: '✅',
        gobernanza: '📊',
        mas: '⚙️',
      };
      for (const item of items) {
        assert.equal(item.icon, expectedIcons[item.id], `icono de ${item.id} debe ser ${expectedIcons[item.id]}`);
      }
    });
  });
});
