import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Unit tests for keyboard-shortcuts.mjs
 * 
 * Fase 4: Quick Actions y Atajos - Navegación de 3 capas
 * 
 * Gestor de atajos de teclado globales:
 * - registerShortcut(keys, callback, options): registra un atajo
 * - unregisterShortcut(id): elimina un atajo
 * - isInputFocused(): retorna true si un input/textarea/contenteditable tiene foco
 * - getRegisteredShortcuts(): retorna lista de atajos registrados
 */

// Mock DOM environment para testing
const createMockElement = (tagName) => ({
  tagName: tagName.toUpperCase(),
  isContentEditable: false,
  closest: (selector) => {
    if (selector === 'input, textarea, [contenteditable="true"], select') {
      return ['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName.toUpperCase()) ? { tagName } : null;
    }
    return null;
  },
});

// Mock document.activeElement
let mockActiveElement = createMockElement('body');
globalThis.document = {
  activeElement: mockActiveElement,
};

// Importar después de mockear
const { 
  registerShortcut, 
  unregisterShortcut, 
  isInputFocused,
  getRegisteredShortcuts,
  clearAllShortcuts,
  parseKeyCombo,
} = await import('../src/lib/keyboard-shortcuts.mjs');

describe('keyboard-shortcuts.mjs', () => {
  beforeEach(() => {
    clearAllShortcuts();
    mockActiveElement = createMockElement('body');
    globalThis.document.activeElement = mockActiveElement;
  });

  describe('parseKeyCombo()', () => {
    it('debe parsear "Ctrl+N" correctamente', () => {
      const combo = parseKeyCombo('Ctrl+N');
      assert.equal(combo.ctrl, true);
      assert.equal(combo.key, 'n');
      assert.equal(combo.shift, false);
      assert.equal(combo.alt, false);
      assert.equal(combo.meta, false);
    });

    it('debe parsear "Ctrl+Shift+S" correctamente', () => {
      const combo = parseKeyCombo('Ctrl+Shift+S');
      assert.equal(combo.ctrl, true);
      assert.equal(combo.shift, true);
      assert.equal(combo.key, 's');
    });

    it('debe parsear "Meta+K" correctamente', () => {
      const combo = parseKeyCombo('Meta+K');
      assert.equal(combo.meta, true);
      assert.equal(combo.key, 'k');
    });

    it('debe parsear "Alt+N" correctamente', () => {
      const combo = parseKeyCombo('Alt+N');
      assert.equal(combo.alt, true);
      assert.equal(combo.key, 'n');
    });

    it('debe normalizar a minúsculas la tecla', () => {
      const combo = parseKeyCombo('Ctrl+ENTER');
      assert.equal(combo.key, 'enter');
    });
  });

  describe('isInputFocused()', () => {
    it('debe retornar false cuando el foco está en body', () => {
      globalThis.document.activeElement = createMockElement('body');
      assert.equal(isInputFocused(), false);
    });

    it('debe retornar true cuando el foco está en input', () => {
      globalThis.document.activeElement = createMockElement('input');
      assert.equal(isInputFocused(), true);
    });

    it('debe retornar true cuando el foco está en textarea', () => {
      globalThis.document.activeElement = createMockElement('textarea');
      assert.equal(isInputFocused(), true);
    });

    it('debe retornar true cuando el foco está en select', () => {
      globalThis.document.activeElement = createMockElement('select');
      assert.equal(isInputFocused(), true);
    });
  });

  describe('registerShortcut()', () => {
    it('debe registrar un atajo y retornar un id', () => {
      const id = registerShortcut('Ctrl+N', () => {});
      assert.ok(typeof id === 'string');
      assert.ok(id.length > 0);
    });

    it('debe aparecer en getRegisteredShortcuts()', () => {
      const id = registerShortcut('Ctrl+N', () => {}, { id: 'new-item' });
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts.length, 1);
      assert.equal(shortcuts[0].id, 'new-item');
      assert.equal(shortcuts[0].keys, 'Ctrl+N');
    });

    it('debe permitir registrar múltiples atajos', () => {
      registerShortcut('Ctrl+N', () => {}, { id: 'new' });
      registerShortcut('Ctrl+S', () => {}, { id: 'save' });
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts.length, 2);
    });

    it('debe generar id automático si no se provee', () => {
      const id = registerShortcut('Ctrl+N', () => {});
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts[0].id, id);
    });
  });

  describe('unregisterShortcut()', () => {
    it('debe eliminar un atajo por id', () => {
      const id = registerShortcut('Ctrl+N', () => {}, { id: 'new-item' });
      unregisterShortcut('new-item');
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts.length, 0);
    });

    it('debe ser no-op si el id no existe', () => {
      registerShortcut('Ctrl+N', () => {}, { id: 'new-item' });
      unregisterShortcut('nonexistent');
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts.length, 1);
    });
  });

  describe('clearAllShortcuts()', () => {
    it('debe eliminar todos los atajos registrados', () => {
      registerShortcut('Ctrl+N', () => {}, { id: 'new' });
      registerShortcut('Ctrl+S', () => {}, { id: 'save' });
      clearAllShortcuts();
      const shortcuts = getRegisteredShortcuts();
      assert.equal(shortcuts.length, 0);
    });
  });

  describe('matchEvent()', () => {
    it('debe hacer match con Ctrl+N', () => {
      registerShortcut('Ctrl+N', () => {}, { id: 'new' });
      const shortcuts = getRegisteredShortcuts();
      const event = { ctrlKey: true, key: 'N', shiftKey: false, altKey: false, metaKey: false };
      const match = shortcuts[0].matches(event);
      assert.equal(match, true);
    });

    it('no debe hacer match sin Ctrl', () => {
      registerShortcut('Ctrl+N', () => {}, { id: 'new' });
      const shortcuts = getRegisteredShortcuts();
      const event = { ctrlKey: false, key: 'N', shiftKey: false, altKey: false, metaKey: false };
      const match = shortcuts[0].matches(event);
      assert.equal(match, false);
    });

    it('debe requerir todos los modificadores', () => {
      registerShortcut('Ctrl+Shift+S', () => {}, { id: 'save' });
      const shortcuts = getRegisteredShortcuts();
      // Solo Ctrl+S sin Shift no debe matchear
      const eventNoShift = { ctrlKey: true, key: 'S', shiftKey: false, altKey: false, metaKey: false };
      assert.equal(shortcuts[0].matches(eventNoShift), false);
      // Ctrl+Shift+S debe matchear
      const eventWithShift = { ctrlKey: true, key: 'S', shiftKey: true, altKey: false, metaKey: false };
      assert.equal(shortcuts[0].matches(eventWithShift), true);
    });
  });
});
