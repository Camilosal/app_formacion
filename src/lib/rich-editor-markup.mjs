/**
 * Rich text editor markup and mounting logic.
 * Extracted from the lesson editor inline script.
 *
 * The editor provides: block formatting, bold/italic/underline, lists, math (KaTeX),
 * symbols, links, image upload, tables, callouts, fullscreen, and HTML source toggle.
 */

/**
 * Escape HTML attribute characters.
 * @param {string} str
 * @returns {string}
 */
export function escAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Convert raw text (possibly with markdown-like headings and math) to editor HTML.
 * @param {string} raw
 * @returns {string}
 */
export function toEditorHtml(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '<p><br></p>';
  if (/<\s*(?:p|h[1-6]|div|ul|ol|blockquote|pre|table|figure|img|strong|b|em|i|u|s|mark|details|summary|span|a)\b/i.test(s)) {
    return s;
  }
  return s
    .split(/\n{2,}/)
    .map((para) => {
      const p = para.trim();
      if (p.startsWith('$$') && p.endsWith('$$') && p.length > 4) {
        const expr = p.slice(2, -2).trim();
        return `<div class="rt-math-block" data-latex="${escAttr(expr)}">${escAttr(expr)}</div>`;
      }
      if (p.startsWith('#### ')) return `<h4>${escAttr(p.slice(5))}</h4>`;
      if (p.startsWith('### ')) return `<h3>${escAttr(p.slice(4))}</h3>`;
      if (p.startsWith('## ')) return `<h2>${escAttr(p.slice(3))}</h2>`;
      if (p.startsWith('# ')) return `<h1>${escAttr(p.slice(2))}</h1>`;
      const withInlineMath = escAttr(p).replace(/(^|[\s(])\$([^\s$](?:[^$]*?[^\s$])?)\$(?=$|[\s.,;:!?)])/g, (_m, pre, expr) => {
        return `${pre}<span class="rt-math-inline" data-latex="${expr}">${expr}</span>`;
      });
      return `<p>${withInlineMath.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');
}

/**
 * Generate the HTML markup for a rich editor shell.
 * @param {string} editorId - Unique identifier for this editor instance
 * @param {string} rawContent - Initial content (HTML or plain text)
 * @param {string} [placeholder] - Placeholder text for the contenteditable surface
 * @returns {string} HTML string
 */
export function renderRichEditorMarkup(editorId, rawContent, placeholder) {
  const initialHtml = toEditorHtml(rawContent || '');
  const quickSymbols = ['±', '°C', '°', 'µ', '≥', '≤', '≠', '≈', '×', '÷', '→', '✓', 'm²', 'm³', 'CO₂', 'H₂O', 'π', 'Δ', '%'];
  const mathTemplates = [
    { label: 'Fracción', tex: '\\frac{a}{b}' },
    { label: 'Raíz', tex: '\\sqrt{x}' },
    { label: 'Potencia', tex: 'x^{2}' },
    { label: 'Sumatoria', tex: '\\sum_{i=1}^{n} x_i' },
    { label: 'Regla %', tex: '\\Delta\\% = \\frac{V_f - V_i}{V_i} \\times 100' },
  ];
  return `
    <div class="rt-editor-shell ui-card overflow-hidden" data-rich-id="${escAttr(editorId)}">
      <div class="rt-toolbar">
        <div class="rt-toolbar-row">
          <div class="rt-group">
            <select class="rt-select rt-block-select" title="Estilo de bloque">
              <option value="P">Párrafo</option>
              <option value="H2">Encabezado H2</option>
              <option value="H3">Subtítulo H3</option>
              <option value="H4">Apartado H4</option>
              <option value="BLOCKQUOTE">Cita textual</option>
              <option value="PRE">Código</option>
            </select>
            <button type="button" data-rt-cmd="bold" class="rt-btn font-bold" title="Negrita">B</button>
            <button type="button" data-rt-cmd="italic" class="rt-btn italic" title="Cursiva">I</button>
            <button type="button" data-rt-cmd="underline" class="rt-btn underline" title="Subrayado">U</button>
            <button type="button" data-rt-cmd="insertUnorderedList" class="rt-btn" title="Lista">• Lista</button>
            <button type="button" data-rt-cmd="insertOrderedList" class="rt-btn" title="Lista numerada">1. Lista</button>
          </div>
          <div class="rt-group">
            <button type="button" data-rt-toggle-math="1" class="rt-btn rt-btn-accent">∑ Fórmula</button>
            <button type="button" data-rt-toggle-symbols="1" class="rt-btn">Ω Símbolos</button>
            <button type="button" data-rt-toggle-link="1" class="rt-btn rt-btn-media">🔗 Enlace</button>
            <label class="rt-btn rt-btn-media">
              <span>🖼 Subir img</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" class="rt-img-file hidden" />
            </label>
            <select class="rt-select rt-callout-select rt-btn-block">
              <option value="">+ Destacado</option>
              <option value="info">Nota informativa</option>
              <option value="tip">Consejo práctico</option>
              <option value="warning">Advertencia</option>
            </select>
            <button type="button" data-rt-toggle-table="1" class="rt-btn">▦ Tabla</button>
            <button type="button" data-rt-fullscreen="1" class="rt-btn">⛶ Expandir</button>
            <button type="button" data-rt-toggle-html="1" class="rt-btn font-mono">HTML</button>
          </div>
        </div>
      </div>

      <div class="rt-math-panel hidden p-3 bg-[var(--color-brand-soft)]/70 border-b border-[var(--color-border)] space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-[var(--color-brand)]">Editor visual de fórmula</span>
          <select class="rt-math-mode rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 text-xs">
            <option value="block">Bloque centrado</option>
            <option value="inline">En línea</option>
          </select>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${mathTemplates.map((t) => `<button type="button" data-math-tpl="${escAttr(t.tex)}" class="rt-math-tpl ui-button-secondary px-2 py-1 text-xs min-h-0 cursor-pointer">${escAttr(t.label)}</button>`).join('')}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          <textarea rows="2" placeholder="Ej. Q = A \\cdot v" class="rt-math-input w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-2 font-mono text-xs"></textarea>
          <div class="rt-math-preview min-h-[54px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-2 flex items-center justify-center overflow-x-auto"></div>
        </div>
        <div class="flex gap-2">
          <button type="button" class="rt-math-apply ui-button text-xs min-h-0 cursor-pointer">Insertar fórmula</button>
          <button type="button" class="rt-math-cancel ui-button-secondary text-xs min-h-0 cursor-pointer">Cerrar</button>
        </div>
      </div>

      <div class="rt-symbols-panel hidden p-3 bg-[var(--color-surface-muted)] border-b border-[var(--color-border)] space-y-2 text-xs">
        <div class="flex flex-wrap gap-1.5">
          ${quickSymbols.map((sym) => `<button type="button" data-rt-sym="${escAttr(sym)}" class="rt-sym-btn ui-button-secondary min-w-[2rem] text-xs min-h-0 cursor-pointer">${escAttr(sym)}</button>`).join('')}
          <button type="button" class="rt-symbols-cancel ml-auto px-2 py-0.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] cursor-pointer">Cerrar</button>
        </div>
      </div>

      <div class="rt-table-panel hidden p-3 bg-[var(--color-warning-soft)]/50 border-b border-[var(--color-border)] flex flex-wrap items-end gap-2 text-xs">
        <label>Filas <input type="number" min="2" max="10" value="3" class="rt-tbl-rows w-14 ui-control text-xs min-h-0" /></label>
        <label>Cols <input type="number" min="2" max="6" value="3" class="rt-tbl-cols w-14 ui-control text-xs min-h-0" /></label>
        <button type="button" class="rt-tbl-insert ui-button text-xs min-h-0 cursor-pointer">Insertar tabla</button>
        <button type="button" class="rt-tbl-cancel ui-button-secondary text-xs min-h-0 cursor-pointer">Cerrar</button>
      </div>

      <div class="rt-link-panel hidden p-3 bg-[var(--color-success-soft)]/50 border-b border-[var(--color-border)] flex flex-wrap items-end gap-2 text-xs">
        <input type="text" placeholder="https://... o /ruta" class="rt-link-url flex-1 ui-control text-xs font-mono" />
        <input type="text" placeholder="Texto visible" class="rt-link-text flex-1 ui-control text-xs" />
        <button type="button" class="rt-link-apply ui-button text-xs min-h-0 cursor-pointer">Insertar</button>
        <button type="button" class="rt-link-cancel ui-button-secondary text-xs min-h-0 cursor-pointer">Cancelar</button>
      </div>

      <div
        contenteditable="true"
        data-placeholder="${escAttr(placeholder || 'Escribe aquí el contenido...')}"
        class="rich-editor-surface min-h-[190px] max-h-[460px] overflow-y-auto p-4 text-sm focus:outline-none"
      >${initialHtml}</div>

      <textarea
        rows="8"
        class="rt-html-source hidden w-full p-4 text-xs font-mono bg-[var(--color-text)] text-[var(--color-surface-raised)] focus:outline-none"
      >${escAttr(rawContent || '')}</textarea>
    </div>
  `;
}

/**
 * Mount the rich editor behaviour on a previously rendered editor shell.
 * @param {HTMLElement} rtRoot - The .rt-editor-shell element
 * @param {function} onUpdate - Called with the serialized HTML on every change
 * @param {object} [ctx] - Context callbacks: { markDirty, showFeedback, programaSlug }
 */
export function mountRichEditor(rtRoot, onUpdate, ctx = {}) {
  if (!rtRoot) return;
  const markDirty = ctx.markDirty || (() => {});
  const showFeedback = ctx.showFeedback || (() => {});
  const programaSlug = ctx.programaSlug || '';

  const surface = rtRoot.querySelector('.rich-editor-surface');
  const htmlArea = rtRoot.querySelector('.rt-html-source');
  const mathPanel = rtRoot.querySelector('.rt-math-panel');
  const symbolsPanel = rtRoot.querySelector('.rt-symbols-panel');
  const tablePanel = rtRoot.querySelector('.rt-table-panel');
  const linkPanel = rtRoot.querySelector('.rt-link-panel');
  const allPanels = [mathPanel, symbolsPanel, tablePanel, linkPanel].filter(Boolean);
  let savedRange = null;

  const closeAllPanels = () => allPanels.forEach((p) => p.classList.add('hidden'));
  const openExclusive = (target) => {
    const wasHidden = target?.classList.contains('hidden');
    closeAllPanels();
    if (target && wasHidden) target.classList.remove('hidden');
  };

  const serialize = () => {
    if (!surface) return '';
    const clone = surface.cloneNode(true);
    clone.querySelectorAll('[data-latex]').forEach((el) => {
      el.removeAttribute('contenteditable');
      el.textContent = el.getAttribute('data-latex') || '';
    });
    clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    return clone.innerHTML;
  };

  const hydrateMath = () => {
    if (!surface) return;
    surface.querySelectorAll('.rt-math-block[data-latex], .rt-math-inline[data-latex]').forEach((el) => {
      const tex = el.getAttribute('data-latex') || '';
      const displayMode = el.classList.contains('rt-math-block');
      el.setAttribute('contenteditable', 'false');
      if (window.katex?.render) {
        try {
          window.katex.render(tex, el, { displayMode, throwOnError: false, strict: false, trust: false });
        } catch {
          el.textContent = tex;
        }
      }
    });
  };

  const sync = () => {
    const val = serialize();
    if (htmlArea && htmlArea.classList.contains('hidden')) htmlArea.value = val;
    onUpdate(val);
    markDirty();
  };

  const saveSel = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && surface && surface.contains(sel.anchorNode)) {
      savedRange = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSel = () => {
    surface?.focus();
    if (savedRange) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRange);
    }
  };

  const insertHtml = (snippet) => {
    restoreSel();
    if (document.queryCommandSupported?.('insertHTML')) document.execCommand('insertHTML', false, snippet);
    else surface?.insertAdjacentHTML('beforeend', snippet);
    hydrateMath();
    saveSel();
    sync();
  };

  const uploadImg = async (file) => {
    showFeedback(`Subiendo imagen "${file.name}"...`, false);
    const fd = new FormData();
    fd.append('imagen', file);
    try {
      const res = await fetch('/api/operacion/cursos/lecciones/subir-imagen', { method: 'POST', body: fd });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok && j.imagen?.url) {
        insertHtml(`<figure><img src="${escAttr(j.imagen.url)}" alt="${escAttr(file.name)}" loading="lazy" /></figure><p><br></p>`);
        showFeedback(`Imagen insertada correctamente.`, false);
      } else {
        showFeedback(j.error || 'No se pudo subir la imagen.', true);
      }
    } catch {
      showFeedback('Error de conexión subiendo imagen.', true);
    }
  };

  hydrateMath();
  surface?.addEventListener('mouseup', saveSel);
  surface?.addEventListener('keyup', saveSel);
  surface?.addEventListener('blur', saveSel);
  surface?.addEventListener('input', sync);
  surface?.addEventListener('paste', (ev) => {
    const items = ev.clipboardData?.items ? Array.from(ev.clipboardData.items) : [];
    const imgItem = items.find((it) => it.type?.startsWith('image/'));
    if (imgItem) {
      ev.preventDefault();
      const f = imgItem.getAsFile();
      if (f) uploadImg(f);
    }
  });

  htmlArea?.addEventListener('input', () => {
    if (surface) {
      surface.innerHTML = htmlArea.value;
      hydrateMath();
    }
    onUpdate(htmlArea.value);
    markDirty();
  });

  rtRoot.querySelector('.rt-block-select')?.addEventListener('change', (ev) => {
    const tag = ev.target.value;
    if (!tag) return;
    restoreSel();
    if (tag === 'PRE') insertHtml(`<pre><code>${escAttr(window.getSelection()?.toString()?.trim() || 'código')}</code></pre><p><br></p>`);
    else {
      document.execCommand('formatBlock', false, tag);
      sync();
    }
  });

  rtRoot.querySelectorAll('[data-rt-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      restoreSel();
      document.execCommand(btn.getAttribute('data-rt-cmd') || '', false, null);
      saveSel();
      sync();
    });
  });

  rtRoot.querySelector('.rt-callout-select')?.addEventListener('change', (ev) => {
    const kind = ev.target.value;
    if (!kind) return;
    const labels = { info: 'Nota:', tip: 'Consejo práctico:', warning: 'Atención:' };
    insertHtml(`<div class="rt-callout rt-callout-${kind}"><p><strong>${labels[kind] || 'Nota:'}</strong> escribe aquí el texto destacado.</p></div><p><br></p>`);
    ev.target.value = '';
  });

  rtRoot.querySelector('.rt-img-file')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0];
    if (f) uploadImg(f);
    ev.target.value = '';
  });

  // Math
  const mathInput = mathPanel?.querySelector('.rt-math-input');
  const mathMode = mathPanel?.querySelector('.rt-math-mode');
  const mathPreview = mathPanel?.querySelector('.rt-math-preview');
  const renderMathPrev = () => {
    if (!mathPreview || !mathInput) return;
    const tex = mathInput.value.trim();
    if (!tex) {
      mathPreview.textContent = '';
      return;
    }
    if (window.katex?.render) {
      window.katex.render(tex, mathPreview, { displayMode: mathMode?.value === 'block', throwOnError: false });
    } else {
      mathPreview.textContent = tex;
    }
  };
  rtRoot.querySelector('[data-rt-toggle-math]')?.addEventListener('click', () => {
    saveSel();
    openExclusive(mathPanel);
  });
  mathInput?.addEventListener('input', renderMathPrev);
  mathMode?.addEventListener('change', renderMathPrev);
  mathPanel?.querySelectorAll('.rt-math-tpl').forEach((b) => {
    b.addEventListener('click', () => {
      if (mathInput) {
        mathInput.value = b.getAttribute('data-math-tpl') || '';
        renderMathPrev();
      }
    });
  });
  mathPanel?.querySelector('.rt-math-apply')?.addEventListener('click', () => {
    const tex = mathInput?.value?.trim() || '';
    if (!tex) return;
    const mode = mathMode?.value || 'block';
    insertHtml(
      mode === 'block'
        ? `<div class="rt-math-block" data-latex="${escAttr(tex)}">${escAttr(tex)}</div><p><br></p>`
        : `<span class="rt-math-inline" data-latex="${escAttr(tex)}">${escAttr(tex)}</span>&nbsp;`,
    );
    if (mathInput) mathInput.value = '';
    mathPanel.classList.add('hidden');
  });
  mathPanel?.querySelector('.rt-math-cancel')?.addEventListener('click', () => mathPanel.classList.add('hidden'));

  // Symbols, tables, links, html, fullscreen
  rtRoot.querySelector('[data-rt-toggle-symbols]')?.addEventListener('click', () => {
    saveSel();
    openExclusive(symbolsPanel);
  });
  symbolsPanel?.querySelector('.rt-symbols-cancel')?.addEventListener('click', () => symbolsPanel.classList.add('hidden'));
  symbolsPanel?.querySelectorAll('.rt-sym-btn').forEach((b) => {
    b.addEventListener('click', () => insertHtml(escAttr(b.getAttribute('data-rt-sym') || '')));
  });

  rtRoot.querySelector('[data-rt-toggle-table]')?.addEventListener('click', () => {
    saveSel();
    openExclusive(tablePanel);
  });
  tablePanel?.querySelector('.rt-tbl-cancel')?.addEventListener('click', () => tablePanel.classList.add('hidden'));
  tablePanel?.querySelector('.rt-tbl-insert')?.addEventListener('click', () => {
    const r = Math.max(2, Math.min(8, Number(tablePanel.querySelector('.rt-tbl-rows')?.value || 3)));
    const c = Math.max(2, Math.min(5, Number(tablePanel.querySelector('.rt-tbl-cols')?.value || 3)));
    const ths = Array.from({ length: c }, (_v, i) => `<th>Col ${i + 1}</th>`).join('');
    const trs = Array.from({ length: r - 1 }, () => `<tr>${Array.from({ length: c }, () => '<td>Dato</td>').join('')}</tr>`).join('');
    insertHtml(`<table class="rt-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table><p><br></p>`);
    tablePanel.classList.add('hidden');
  });

  rtRoot.querySelector('[data-rt-toggle-link]')?.addEventListener('click', () => {
    saveSel();
    openExclusive(linkPanel);
  });
  linkPanel?.querySelector('.rt-link-cancel')?.addEventListener('click', () => linkPanel.classList.add('hidden'));
  linkPanel?.querySelector('.rt-link-apply')?.addEventListener('click', () => {
    const urlVal = linkPanel.querySelector('.rt-link-url')?.value?.trim() || '';
    const txtVal = linkPanel.querySelector('.rt-link-text')?.value?.trim() || '';
    if (!urlVal) return;
    insertHtml(`<a href="${escAttr(urlVal)}" target="_blank" rel="noopener noreferrer">${escAttr(txtVal || urlVal)}</a>&nbsp;`);
    linkPanel.classList.add('hidden');
  });

  const fsBtn = rtRoot.querySelector('[data-rt-fullscreen]');
  fsBtn?.addEventListener('click', () => {
    const isFs = rtRoot.classList.toggle('rt-fullscreen');
    fsBtn.textContent = isFs ? '✕ Salir' : '⛶ Expandir';
  });

  rtRoot.querySelector('[data-rt-toggle-html]')?.addEventListener('click', (ev) => {
    const showingHtml = !htmlArea?.classList.contains('hidden');
    if (showingHtml) {
      if (surface && htmlArea) {
        surface.innerHTML = toEditorHtml(htmlArea.value);
        hydrateMath();
      }
      htmlArea?.classList.add('hidden');
      surface?.classList.remove('hidden');
      ev.currentTarget.textContent = 'HTML';
    } else {
      closeAllPanels();
      if (htmlArea) htmlArea.value = serialize();
      surface?.classList.add('hidden');
      htmlArea?.classList.remove('hidden');
      ev.currentTarget.textContent = 'Visual';
    }
  });
}

/**
 * Upload a private asset (file) for a lesson.
 * @param {File} file
 * @param {string} [programaSlug]
 * @returns {Promise<{ ruta_privada: string, archivo?: { name: string } }>}
 */
export async function uploadPrivateAsset(file, programaSlug) {
  const fd = new FormData();
  fd.append('archivo', file);
  fd.append('recursoSlug', programaSlug || 'lecciones');
  fd.append('semver', '1.0.0');
  const res = await fetch('/api/operacion/cursos/lecciones/subir-recurso', { method: 'POST', body: fd });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok || !j.ruta_privada) {
    throw new Error(j.error || 'No se pudo subir el archivo privado.');
  }
  return j;
}
