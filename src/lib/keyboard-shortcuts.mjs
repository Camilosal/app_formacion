/**
 * keyboard-shortcuts.mjs
 * 
 * Fase 4: Quick Actions y Atajos - Navegación de 3 capas
 * 
 * Gestor de atajos de teclado globales.
 * - registerShortcut(keys, callback, options): registra un atajo
 * - unregisterShortcut(id): elimina un atajo
 * - isInputFocused(): retorna true si un input/textarea/select tiene foco
 * - getRegisteredShortcuts(): retorna lista de atajos registrados
 * - clearAllShortcuts(): elimina todos los atajos
 * - parseKeyCombo(keys): parsea "Ctrl+N" en { ctrl, shift, alt, meta, key }
 * 
 * Client-side only: usar en <script is:inline> o en componentes Astro con client:*
 */

const INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
let shortcutIdCounter = 0;
const shortcuts = new Map();

/**
 * Parsea un combo de teclas como "Ctrl+Shift+S" en un objeto estructurado.
 * @param {string} keys - Combo de teclas (ej: "Ctrl+N", "Meta+K", "Ctrl+Shift+S")
 * @returns {{ ctrl: boolean, shift: boolean, alt: boolean, meta: boolean, key: string }}
 */
export function parseKeyCombo(keys) {
  const parts = keys.split('+').map((p) => p.trim());
  const combo = { ctrl: false, shift: false, alt: false, meta: false, key: '' };
  
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') combo.ctrl = true;
    else if (lower === 'shift') combo.shift = true;
    else if (lower === 'alt') combo.alt = true;
    else if (lower === 'meta' || lower === 'cmd' || lower === 'command') combo.meta = true;
    else combo.key = lower;
  }
  
  return combo;
}

/**
 * Verifica si el elemento con foco es un campo de texto editable.
 * Los atajos no deben dispararse cuando el usuario está escribiendo.
 * @returns {boolean}
 */
export function isInputFocused() {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement;
  if (!el) return false;
  if (INPUT_TAGS.has(el.tagName)) return true;
  if (el.isContentEditable) return true;
  return false;
}

/**
 * Registra un atajo de teclado global.
 * @param {string} keys - Combo de teclas (ej: "Ctrl+N")
 * @param {Function} callback - Función a ejecutar cuando se dispara el atajo
 * @param {Object} [options]
 * @param {string} [options.id] - ID único para el atajo (se genera uno si no se provee)
 * @param {boolean} [options.ignoreInputFocus=false] - Si true, se dispara incluso en inputs
 * @param {string} [options.description] - Descripción legible del atajo
 * @returns {string} ID del atajo registrado
 */
export function registerShortcut(keys, callback, options = {}) {
  const id = options.id || `shortcut-${++shortcutIdCounter}`;
  const combo = parseKeyCombo(keys);
  
  const entry = {
    id,
    keys,
    combo,
    callback,
    ignoreInputFocus: options.ignoreInputFocus || false,
    description: options.description || '',
    matches: (event) => {
      const eventKey = event.key.toLowerCase();
      return (
        eventKey === combo.key &&
        event.ctrlKey === combo.ctrl &&
        event.shiftKey === combo.shift &&
        event.altKey === combo.alt &&
        event.metaKey === combo.meta
      );
    },
  };
  
  shortcuts.set(id, entry);
  return id;
}

/**
 * Elimina un atajo registrado por su ID.
 * @param {string} id
 */
export function unregisterShortcut(id) {
  shortcuts.delete(id);
}

/**
 * Retorna todos los atajos registrados.
 * @returns {Array<{ id: string, keys: string, description: string }>}
 */
export function getRegisteredShortcuts() {
  return Array.from(shortcuts.values()).map((s) => ({
    id: s.id,
    keys: s.keys,
    description: s.description,
    matches: s.matches,
  }));
}

/**
 * Elimina todos los atajos registrados.
 */
export function clearAllShortcuts() {
  shortcuts.clear();
  shortcutIdCounter = 0;
}

/**
 * Instala el listener global de teclado. Llamar una sola vez al iniciar la app.
 * Retorna una función para desinstalar el listener.
 * @returns {Function} cleanup
 */
export function installKeyboardShortcutListener() {
  if (typeof document === 'undefined') return () => {};
  
  const handler = (event) => {
    // No disparar atajos si estamos en un input (a menos que ignoreInputFocus)
    const inputFocused = isInputFocused();
    
    for (const [, shortcut] of shortcuts) {
      if (shortcut.matches(event)) {
        if (inputFocused && !shortcut.ignoreInputFocus) continue;
        event.preventDefault();
        shortcut.callback(event);
        return;
      }
    }
  };
  
  document.addEventListener('keydown', handler);
  return () => document.removeEventListener('keydown', handler);
}
