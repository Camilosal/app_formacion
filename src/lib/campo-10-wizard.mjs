/**
 * Campo-10-pasos wizard — interactive 3-screen form that fills lesson stations.
 *
 * Renders as a modal overlay inside the lesson editor. On completion, calls
 * `applyCampo10Template()` and hands the resulting estructura back to the
 * editor via a callback so it can call `renderAll()`.
 *
 * Screens:
 *   1. Contexto y propósito  (lesson_key, purposes, species, block1, block2)
 *   2. Contenido conceptual  (block3, block4)
 *   3. Práctica y red        (block5, block6, block7, block8, block9, extras)
 */
import { escAttr } from './rich-editor-markup.mjs';
import { CAMPO_10_FIELDS, INSIGHT_FAMILY_LABELS, NETWORK_CATEGORY_LABELS, validateCampo10Inputs, applyCampo10Template } from './campo-10-pasos-template.mjs';

const SCREENS = [
  { key: 'contexto', title: 'Contexto y propósito', emoji: '🎯' },
  { key: 'contenido', title: 'Contenido conceptual', emoji: '💊' },
  { key: 'practica', title: 'Práctica y red', emoji: '🏆' },
];

const FIELDS_BY_SCREEN = {
  contexto: CAMPO_10_FIELDS.filter((f) => f.group === 'contexto'),
  contenido: CAMPO_10_FIELDS.filter((f) => f.group === 'contenido'),
  practica: CAMPO_10_FIELDS.filter((f) => f.group === 'practica' || f.group === 'red' || f.group === 'editorial'),
};

/**
 * Mount the wizard UI into a container element.
 *
 * @param {HTMLElement} container  The DOM element to render into
 * @param {object} opts
 * @param {object} [opts.brandDefaults]  Brand-level defaults for block8/block9
 * @param {function} opts.onApply  Called with `{ estructura, campo10Block }` on success
 * @param {function} opts.onCancel  Called when user dismisses the wizard
 */
export function mountCampo10Wizard(container, opts) {
  if (!container) return;
  const { brandDefaults = {}, onApply, onCancel } = opts || {};

  let currentScreen = 0;
  const formData = {};

  // Pre-fill brand defaults for enum fields
  if (brandDefaults.default_insight_family) {
    formData.block8_follow_up_insight_family = brandDefaults.default_insight_family;
  }
  if (brandDefaults.default_network_category) {
    formData.block9_network_category = brandDefaults.default_network_category;
  }

  function render() {
    const screen = SCREENS[currentScreen];
    const fields = FIELDS_BY_SCREEN[screen.key];

    container.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-8 pb-8" id="wizard-overlay">
        <div class="w-full max-w-2xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
            <div class="flex items-center gap-3">
              <span class="text-2xl" aria-hidden="true">🌱</span>
              <div>
                <h2 class="text-base font-bold text-[var(--color-text)]">Plantilla 10 pasos de campo</h2>
                <p class="text-xs text-[var(--color-text-muted)]">Pantalla ${currentScreen + 1} de 3: ${screen.title}</p>
              </div>
            </div>
            <button type="button" id="wizard-close" class="px-3 py-1.5 rounded-lg text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] cursor-pointer">✕ Cerrar</button>
          </div>

          <!-- Step indicators -->
          <div class="flex items-center gap-1 px-6 pt-4">
            ${SCREENS.map((s, idx) => `
              <div class="flex-1 h-1.5 rounded-full ${idx <= currentScreen ? 'bg-[var(--color-brand)]' : 'bg-[var(--color-surface-muted)]'}" title="${s.title}"></div>
            `).join('')}
          </div>

          <!-- Form fields -->
          <div class="px-6 py-5 space-y-4" id="wizard-fields">
            ${fields.map((field) => renderField(field)).join('')}
          </div>

          <!-- Footer navigation -->
          <div class="flex items-center justify-between border-t border-[var(--color-border)] px-6 py-4">
            <button type="button" id="wizard-prev" class="ui-button-secondary text-xs cursor-pointer ${currentScreen === 0 ? 'invisible' : ''}">
              ← ${SCREENS[currentScreen - 1]?.title || 'Anterior'}
            </button>
            <div id="wizard-errors" class="text-xs text-[var(--color-danger)] font-medium max-w-xs truncate"></div>
            ${currentScreen < SCREENS.length - 1
              ? `<button type="button" id="wizard-next" class="ui-button text-xs cursor-pointer text-white font-semibold px-4 py-2 rounded-xl" style="background-color: var(--color-brand);">
                  Siguiente: ${SCREENS[currentScreen + 1].title} →
                </button>`
              : `<button type="button" id="wizard-apply" class="ui-button text-xs cursor-pointer text-white font-semibold px-4 py-2 rounded-xl" style="background-color: var(--color-brand);">
                  Aplicar plantilla ✓
                </button>`
            }
          </div>
        </div>
      </div>
    `;

    // Bind events
    container.querySelector('#wizard-close')?.addEventListener('click', () => onCancel?.());
    container.querySelector('#wizard-overlay')?.addEventListener('click', (ev) => {
      if (ev.target.id === 'wizard-overlay') onCancel?.();
    });
    container.querySelector('#wizard-prev')?.addEventListener('click', () => {
      collectCurrentFields();
      if (currentScreen > 0) { currentScreen--; render(); }
    });
    container.querySelector('#wizard-next')?.addEventListener('click', () => {
      collectCurrentFields();
      if (currentScreen < SCREENS.length - 1) { currentScreen++; render(); }
    });
    container.querySelector('#wizard-apply')?.addEventListener('click', () => {
      collectCurrentFields();
      applyWizard();
    });
  }

  function renderField(field) {
    const val = formData[field.key];
    const req = field.required ? ' *' : '';
    const helpHtml = field.help ? `<p class="text-[11px] text-[var(--color-text-muted)] mt-0.5">${field.help}</p>` : '';

    if (field.type === 'text') {
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <input type="text" data-wiz-field="${field.key}" value="${escAttr(String(val || ''))}" placeholder="${escAttr(field.placeholder || '')}" class="w-full ui-control text-sm" />
        ${helpHtml}
      </div>`;
    }

    if (field.type === 'tags') {
      const tagStr = Array.isArray(val) ? val.join('\n') : String(val || '');
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <textarea data-wiz-field="${field.key}" rows="3" placeholder="${escAttr(field.placeholder || '')}" class="w-full ui-control text-sm font-mono">${escAttr(tagStr)}</textarea>
        <p class="text-[11px] text-[var(--color-text-muted)]">Un valor por línea.</p>
        ${helpHtml}
      </div>`;
    }

    if (field.type === 'richtext') {
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <textarea data-wiz-field="${field.key}" rows="4" placeholder="${escAttr(field.placeholder || '')}" class="w-full ui-control text-sm">${escAttr(String(val || ''))}</textarea>
        ${helpHtml}
      </div>`;
    }

    if (field.type === 'url') {
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <input type="text" data-wiz-field="${field.key}" value="${escAttr(String(val || ''))}" placeholder="${escAttr(field.placeholder || '')}" class="w-full ui-control text-sm font-mono" />
        ${helpHtml}
      </div>`;
    }

    if (field.type === 'enum') {
      const labels = field.key === 'block8_follow_up_insight_family' ? INSIGHT_FAMILY_LABELS : NETWORK_CATEGORY_LABELS;
      const options = (field.options || []).map((opt) =>
        `<option value="${escAttr(opt)}" ${val === opt ? 'selected' : ''}>${escAttr(labels[opt] || opt)}</option>`
      ).join('');
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <select data-wiz-field="${field.key}" class="w-full ui-control text-sm">
          <option value="">Selecciona...</option>
          ${options}
        </select>
        ${helpHtml}
      </div>`;
    }

    if (field.type === 'json') {
      const jsonStr = typeof val === 'object' && val !== null ? JSON.stringify(val, null, 2) : String(val || '');
      return `<div>
        <label class="block text-xs font-medium text-[var(--color-text)] mb-1">${field.label}${req}</label>
        <textarea data-wiz-field="${field.key}" rows="3" placeholder="${escAttr(field.placeholder || '')}" class="w-full ui-control text-xs font-mono">${escAttr(jsonStr)}</textarea>
        ${helpHtml}
      </div>`;
    }

    return '';
  }

  function collectCurrentFields() {
    const fieldsEl = container.querySelector('#wizard-fields');
    if (!fieldsEl) return;
    fieldsEl.querySelectorAll('[data-wiz-field]').forEach((el) => {
      const key = el.getAttribute('data-wiz-field');
      const field = CAMPO_10_FIELDS.find((f) => f.key === key);
      if (!field) return;

      if (field.type === 'tags') {
        formData[key] = el.value.split('\n').map((v) => v.trim()).filter(Boolean);
      } else if (field.type === 'json') {
        try { formData[key] = JSON.parse(el.value); } catch { formData[key] = el.value; }
      } else if (field.type === 'enum') {
        formData[key] = el.value || '';
      } else {
        formData[key] = el.value;
      }
    });
  }

  function applyWizard() {
    const result = validateCampo10Inputs(formData);
    if (!result.ok) {
      const errEl = container.querySelector('#wizard-errors');
      if (errEl) errEl.textContent = result.errors[0];
      return;
    }

    const applied = applyCampo10Template(result.inputs, brandDefaults);
    if (applied.ok) {
      onApply?.(applied);
    }
  }

  render();
}

/**
 * Renders the "Quick start" prompt panel for when stations are empty.
 * Returns an HTML string that the editor can inject.
 */
export function renderQuickStartPrompt() {
  return `
    <div class="rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-8 text-center space-y-4" id="quick-start-prompt">
      <span class="text-4xl" aria-hidden="true">🌱</span>
      <div class="space-y-1">
        <h3 class="text-base font-bold text-[var(--color-text)]">¿Cómo quieres empezar esta lección?</h3>
        <p class="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
          Usa la plantilla de 10 pasos de campo para rellenar automáticamente las estaciones,
          o construye cada estación desde cero.
        </p>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <button type="button" id="quick-start-wizard" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer shadow-sm hover:opacity-95" style="background-color: var(--color-brand);">
          🌱 Plantilla 10 pasos de campo
        </button>
        <button type="button" id="quick-start-blank" class="ui-button-secondary text-sm cursor-pointer">
          Empezar desde cero
        </button>
      </div>
    </div>
  `;
}
