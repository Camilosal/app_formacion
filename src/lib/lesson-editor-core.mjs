/**
 * Lesson station editor — core module.
 * Manages state, navigation, minimums, save, and delegates panel rendering.
 *
 * Replaces the ~1500-line inline <script> that lived in [leccionId].astro.
 * Import from a <script type="module"> in the Astro page.
 */
import { escAttr, renderRichEditorMarkup, mountRichEditor, uploadPrivateAsset, toEditorHtml } from './rich-editor-markup.mjs';
import { extractVideoLocal, previewEmbedUrl } from './video-url-utils.mjs';
import { mountCampo10Wizard, renderQuickStartPrompt } from './campo-10-wizard.mjs';

/* ── Tiny helpers ───────────────────────────────────────────── */

function hAttr(helpMap, key) {
  const entry = helpMap[key];
  if (!entry) return '';
  const ex = entry.example ? ` data-help-example="${escAttr(entry.example)}"` : '';
  return ` data-help-title="${escAttr(entry.title)}" data-help-text="${escAttr(entry.text)}"${ex}`;
}

function lbl(helpMap, text, key, cls = 'block text-xs font-medium text-[var(--color-text)] mb-1') {
  const badge = helpMap[key] ? `<span class="help-badge" tabindex="0"${hAttr(helpMap, key)}>?</span>` : '';
  return `<label class="${cls}"><span>${text}</span>${badge}</label>`;
}

function makeOptions(list, selected) {
  return (list || [])
    .map((item) => `<option value="${escAttr(item)}" ${item === selected ? 'selected' : ''}>${escAttr(item)}</option>`)
    .join('');
}

function hasText(val) {
  const clean = String(val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();
  return clean.length > 0 || /<\s*img\b|data-latex=/i.test(String(val || ''));
}

function isSafeUrl(val) {
  const s = String(val || '').trim();
  return /^https:\/\//i.test(s) || /^\/(?!\/)/.test(s);
}

/* ── Main initialiser ──────────────────────────────────────── */

/**
 * Boot the lesson station editor.
 * @param {object} cfg
 * @param {HTMLElement} cfg.navEl
 * @param {HTMLElement} cfg.panelEl
 * @param {HTMLElement} cfg.minBadgeEl
 * @param {HTMLElement} cfg.sidebarCounterEl
 * @param {HTMLElement} cfg.missingBannerEl
 * @param {HTMLElement} cfg.missingTextEl
 * @param {HTMLElement} cfg.unsavedBadge
 * @param {HTMLElement} cfg.saveBtn
 * @param {HTMLElement} cfg.fbEl
 * @param {HTMLElement} cfg.prevBtn
 * @param {HTMLElement} cfg.nextBtn
 * @param {HTMLElement} cfg.wizardMountEl
 * @param {object} cfg.brandDefaults
 * @param {object} cfg.initial  Parsed JSON payload
 */
export function initLessonEditor(cfg) {
  const {
    navEl, panelEl, minBadgeEl, sidebarCounterEl,
    missingBannerEl, missingTextEl, unsavedBadge,
    saveBtn, fbEl, prevBtn, nextBtn, wizardMountEl, brandDefaults, initial,
  } = cfg;

  const leccionDocumentId = initial.leccionDocumentId || '';
  const programaSlug = initial.programaSlug || '';
  const stations = Array.isArray(initial.stations) ? initial.stations : [];
  const stationIcons = initial.stationIcons || {};
  const enums = initial.enums || {};
  const helpMap = initial.help || {};

  let estructura = initial.estructura || { version: 1, estaciones: {} };
  let activeStationKey = stations[0]?.key || 'introduccion';

  /* ── Feedback / dirty ─────────────────────────────────── */

  function markDirty() {
    unsavedBadge?.classList.remove('hidden');
    updateMinimumsUI();
  }

  function showFeedback(msg, isError) {
    if (!fbEl) return;
    fbEl.textContent = msg;
    fbEl.className = 'ui-alert text-xs';
    fbEl.setAttribute('data-tone', isError ? 'danger' : 'success');
    fbEl.classList.remove('hidden');
  }

  /* ── Client minimums ──────────────────────────────────── */

  function computeClientMinimums() {
    const est = estructura.estaciones || {};
    const intro = est.introduccion || {};
    const cap = est.capsula || {};
    const desc = est.descargables || {};
    const her = est.herramienta || {};
    const ev = est.evaluacion || {};
    const ent = est.entregable || {};
    const reto = est.reto || {};

    const introOk = hasText(intro.contenido) || (Array.isArray(intro.objetivos) && intro.objetivos.length > 0) || Boolean(intro.video?.video_id);
    const capItems = Array.isArray(cap.items) ? cap.items : [];
    const capOk = capItems.some((it) => {
      if (!it) return false;
      if (it.tipo === 'texto') return hasText(it.contenido);
      if (it.tipo === 'video') return Boolean(it.video_id);
      if (it.tipo === 'audio') return Boolean(it.ruta_privada || it.url);
      if (it.tipo === 'animacion') return isSafeUrl(it.url);
      return false;
    });
    const descCount = (Array.isArray(desc.items) ? desc.items.length : 0) + (Array.isArray(desc.enlaces) ? desc.enlaces.length : 0);
    const nativeIds = (enums.nativeTools || []).map((t) => t.id);
    const herOk = Boolean(
      her.activo &&
        (her.modo === 'nativa' ? nativeIds.includes(her.herramienta_nativa) : isSafeUrl(her.url)),
    );
    const evOk = Boolean(ev.activo && Array.isArray(ev.preguntas) && ev.preguntas.length > 0);
    const entOk = Boolean(ent.activo && hasText(ent.consigna));
    const verifOk = evOk || entOk;
    const retoOk = hasText(reto.desafio) || (Array.isArray(reto.pasos) && reto.pasos.length > 0);

    const missing = [];
    if (!introOk) missing.push('Introducción y propósito');
    if (!capOk) missing.push('Cápsula de conocimiento');
    if (!verifOk) missing.push('Evaluación o Tarea entregable');
    if (!retoOk) missing.push('Reto de aplicación');

    return {
      ok: missing.length === 0,
      completedRequired: 4 - missing.length,
      missing,
      verifOk,
      status: {
        introduccion: { complete: introOk, count: introOk ? 1 : 0 },
        capsula: { complete: capOk, count: capItems.length },
        descargables: { complete: descCount > 0, count: descCount },
        herramienta: { complete: herOk, count: herOk ? 1 : 0 },
        evaluacion: { complete: evOk, count: Array.isArray(ev.preguntas) ? ev.preguntas.length : 0 },
        entregable: { complete: entOk, count: entOk ? 1 : 0 },
        reto: { complete: retoOk, count: (reto.pasos || []).length || (retoOk ? 1 : 0) },
      },
    };
  }

  function updateMinimumsUI() {
    const res = computeClientMinimums();
    if (minBadgeEl) {
      minBadgeEl.textContent = res.ok ? '4/4 mínimos listos ✓' : `${res.completedRequired}/4 mínimos`;
      minBadgeEl.className = `px-2.5 py-1 rounded-full text-xs font-semibold ${
        res.ok ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]' : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
      }`;
    }
    if (sidebarCounterEl) sidebarCounterEl.textContent = `${res.completedRequired}/4 mínimos`;
    if (missingBannerEl && missingTextEl) {
      if (res.ok) {
        missingBannerEl.classList.add('hidden');
      } else {
        missingBannerEl.classList.remove('hidden');
        missingTextEl.textContent = res.missing.join(' · ');
      }
    }
    renderSidebar(res);
  }

  /* ── Sidebar (tab bar) ────────────────────────────────── */

  function renderSidebar(minRes) {
    if (!navEl) return;
    const mins = minRes || computeClientMinimums();
    navEl.innerHTML = stations
      .map((st, idx) => {
        const stInfo = mins.status[st.key] || { complete: false, count: 0 };
        const isActive = st.key === activeStationKey;
        const statusClass = stInfo.complete ? 'station-tab-status--complete' : (stInfo.count > 0 ? 'station-tab-status--pending' : 'station-tab-status--empty');
        const statusTitle = stInfo.complete ? 'Completa' : (stInfo.count > 0 ? 'En progreso' : 'Vacía');

        return `
          <button
            type="button"
            data-station-select="${escAttr(st.key)}"
            aria-current="${isActive ? 'step' : 'false'}"
            class="station-tab"
            title="${escAttr(st.title)} — ${statusTitle}"
          >
            <span class="station-tab-emoji" aria-hidden="true">${stationIcons[st.key] || '📄'}</span>
            <span class="station-tab-label">${idx + 1}. ${escAttr(st.shortLabel)}</span>
            <span class="station-tab-status ${statusClass}" aria-label="${statusTitle}"></span>
          </button>
        `;
      })
      .join('');

    navEl.querySelectorAll('[data-station-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStationKey = btn.getAttribute('data-station-select') || 'introduccion';
        renderAll();
        const activeTab = navEl.querySelector('[aria-current="step"]');
        if (activeTab) activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      });
    });

    const curIdx = stations.findIndex((s) => s.key === activeStationKey);
    if (prevBtn) {
      prevBtn.disabled = curIdx <= 0;
      const prevTitle = stations[curIdx - 1]?.shortLabel;
      prevBtn.textContent = prevTitle ? `← ${prevTitle}` : '← Estación anterior';
    }
    if (nextBtn) {
      nextBtn.disabled = curIdx >= stations.length - 1;
      const nextTitle = stations[curIdx + 1]?.shortLabel;
      nextBtn.textContent = nextTitle ? `${nextTitle} →` : 'Última estación →';
    }
  }

  /* ── Rich editor context ──────────────────────────────── */

  const richCtx = {
    markDirty,
    showFeedback,
    programaSlug,
  };

  /* ── Quick start / wizard ─────────────────────────────── */

  let wizardDismissed = false;

  function isStructureEmpty() {
    const e = estructura.estaciones || {};
    const intro = e.introduccion || {};
    const cap = e.capsula || {};
    const reto = e.reto || {};
    const hasIntro = hasText(intro.contenido) || (Array.isArray(intro.objetivos) && intro.objetivos.length > 0) || Boolean(intro.video?.video_id);
    const hasCap = Array.isArray(cap.items) && cap.items.length > 0;
    const hasReto = hasText(reto.desafio) || (Array.isArray(reto.pasos) && reto.pasos.length > 0);
    return !hasIntro && !hasCap && !hasReto;
  }

  function openWizard() {
    if (!wizardMountEl) return;
    wizardMountEl.classList.remove('hidden');
    mountCampo10Wizard(wizardMountEl, {
      brandDefaults: brandDefaults || {},
      onApply(result) {
        wizardMountEl.classList.add('hidden');
        wizardMountEl.innerHTML = '';
        if (result.ok) {
          estructura = result.estructura;
          markDirty();
          renderAll();
          showFeedback('Plantilla 10 pasos aplicada. Revisa cada estación y ajusta el contenido.', false);
        }
      },
      onCancel() {
        wizardMountEl.classList.add('hidden');
        wizardMountEl.innerHTML = '';
      },
    });
  }

  /* ── Station panel rendering ──────────────────────────── */

  function renderStationPanel() {
    if (!panelEl) return;

    // Delegated click handler for wizard button (works across all station branches)
    panelEl.onclick = (ev) => {
      const wizardBtn = ev.target.closest?.('.open-wizard-btn');
      if (wizardBtn) { ev.preventDefault(); openWizard(); }
    };

    // Show quick-start prompt when structure is empty and wizard mount exists
    if (!wizardDismissed && isStructureEmpty() && wizardMountEl && activeStationKey === 'introduccion') {
      panelEl.innerHTML = renderQuickStartPrompt();
      panelEl.querySelector('#quick-start-wizard')?.addEventListener('click', openWizard);
      panelEl.querySelector('#quick-start-blank')?.addEventListener('click', () => {
        wizardDismissed = true;
        renderStationPanel();
      });
      return;
    }

    const est = estructura.estaciones || {};
    const stMeta = stations.find((s) => s.key === activeStationKey) || stations[0];

    const hasBrandDefaults = brandDefaults && (brandDefaults.default_insight_family || brandDefaults.default_network_category);
    const brandHintHtml = hasBrandDefaults ? `<span class="text-[10px] text-[var(--color-text-muted)]" title="Valores heredados de la marca">🌱 Marca: ${brandDefaults.default_insight_family || '—'} / ${brandDefaults.default_network_category || '—'}</span>` : '';

    const headerHtml = `
      <div class="border-b border-[var(--color-border)] pb-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="station-icon-emoji station-icon-emoji--lg" aria-hidden="true">${stationIcons[activeStationKey] || '📄'}</span>
          <h2 class="text-lg font-bold text-[var(--color-text)]">${escAttr(stMeta.title)}</h2>
          <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]">
            ${stMeta.required ? 'Estación obligatoria' : stMeta.requiredGroup === 'verificacion' ? 'Mínimo: Evaluación o Entregable' : 'Estación opcional'}
          </span>
          ${wizardMountEl ? `<button type="button" class="open-wizard-btn ml-auto px-2.5 py-1 rounded-lg text-[11px] font-medium text-[var(--color-brand)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] cursor-pointer hover:bg-[var(--color-surface-muted)]" title="Usar plantilla 10 pasos de campo">🌱 Plantilla 10 pasos</button>` : ''}
        </div>
        <div class="flex items-center gap-2 mt-1">
          <p class="text-xs text-[var(--color-text-muted)]">${escAttr(stMeta.description)}</p>
          ${brandHintHtml}
        </div>
      </div>
    `;

    /* --- Introducción --- */
    if (activeStationKey === 'introduccion') {
      const intro = est.introduccion || { titulo: 'Introducción y propósito', contenido: '', objetivos: [], video: null };
      est.introduccion = intro;
      const v = intro.video || { proveedor: 'youtube', video_id: '' };
      const embed = intro.video?.video_id ? previewEmbedUrl(v.proveedor, v.video_id) : null;
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-4">
          <div>
            ${lbl(helpMap, 'Título visible de la estación', 'bloque_texto_titulo')}
            <input id="intro-titulo" type="text" value="${escAttr(intro.titulo || 'Introducción y propósito')}" class="w-full ui-control text-sm" />
          </div>
          <div>
            ${lbl(helpMap, 'Presentación y contexto de la lección *', 'bloque_texto_contenido')}
            <div id="intro-rich-wrap">${renderRichEditorMarkup('intro', intro.contenido, 'Explica qué aprenderá el estudiante hoy y por qué es importante...')}</div>
          </div>
          <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-[var(--color-text)]">Objetivos de aprendizaje (lista breve)</span>
              <button id="add-intro-obj" type="button" class="ui-button-secondary text-xs cursor-pointer">+ Agregar objetivo</button>
            </div>
            <div class="space-y-2">
              ${(intro.objetivos || []).length === 0 ? '<p class="text-xs text-[var(--color-text-muted)]">Opcional: agrega 2 o 3 resultados concretos que logrará el participante.</p>' : ''}
              ${(intro.objetivos || []).map((obj, idx) => `
                <div class="flex items-center gap-2">
                  <input type="text" data-intro-obj="${idx}" value="${escAttr(obj)}" placeholder="Ej. Diagnosticar signos tempranos de estrés térmico" class="flex-1 ui-control text-xs" />
                  <button type="button" data-del-intro-obj="${idx}" class="px-2.5 py-1.5 rounded-lg text-xs text-[var(--color-danger)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] cursor-pointer">Quitar</button>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="rounded-xl border border-[var(--color-border)] p-4 space-y-3">
            <p class="text-xs font-bold text-[var(--color-text)]">Video corto de bienvenida (opcional)</p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select id="intro-vid-prov" class="ui-control text-xs">${makeOptions(enums.videoProviders, v.proveedor || 'youtube')}</select>
              <input id="intro-vid-url" type="text" value="${escAttr(intro.video?.video_id || '')}" placeholder="URL de YouTube, Vimeo, Bunny o ID" class="sm:col-span-2 ui-control text-xs font-mono" />
            </div>
            ${embed ? `<div class="aspect-video max-w-md rounded-xl overflow-hidden border border-[var(--color-border)]"><iframe src="${escAttr(embed)}" class="w-full h-full" loading="lazy" allowfullscreen></iframe></div>` : ''}
          </div>
        </div>
      `;
      panelEl.querySelector('#intro-titulo')?.addEventListener('input', (ev) => { intro.titulo = ev.target.value; markDirty(); });
      mountRichEditor(panelEl.querySelector('#intro-rich-wrap .rt-editor-shell'), (val) => { intro.contenido = val; }, richCtx);
      panelEl.querySelector('#add-intro-obj')?.addEventListener('click', () => {
        intro.objetivos = Array.isArray(intro.objetivos) ? intro.objetivos : [];
        intro.objetivos.push('');
        markDirty();
        renderStationPanel();
      });
      panelEl.querySelectorAll('[data-intro-obj]').forEach((el) => {
        const idx = Number(el.getAttribute('data-intro-obj'));
        el.addEventListener('input', () => { intro.objetivos[idx] = el.value; markDirty(); });
      });
      panelEl.querySelectorAll('[data-del-intro-obj]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-del-intro-obj'));
        btn.addEventListener('click', () => { intro.objetivos.splice(idx, 1); markDirty(); renderStationPanel(); });
      });
      const syncIntroVid = () => {
        const prov = panelEl.querySelector('#intro-vid-prov')?.value || 'youtube';
        const rawVal = panelEl.querySelector('#intro-vid-url')?.value?.trim() || '';
        if (!rawVal) { intro.video = null; } else {
          const ex = extractVideoLocal(rawVal, prov);
          intro.video = { proveedor: ex.proveedor, video_id: ex.video_id };
        }
        markDirty();
      };
      panelEl.querySelector('#intro-vid-prov')?.addEventListener('change', () => { syncIntroVid(); renderStationPanel(); });
      panelEl.querySelector('#intro-vid-url')?.addEventListener('change', () => { syncIntroVid(); renderStationPanel(); });
      return;
    }

    /* --- Cápsula --- */
    if (activeStationKey === 'capsula') {
      const cap = est.capsula || { items: [] };
      est.capsula = cap;
      const items = Array.isArray(cap.items) ? cap.items : [];
      const TYPE_BADGES = { texto: 'Lectura', video: 'Video', audio: 'Audio', animacion: 'Animación / Presentación' };
      const TYPE_ICONS = { texto: '📄', video: '🎬', audio: '🎧', animacion: '🎞️' };
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-4">
          <div class="flex flex-wrap gap-2">
            <button type="button" data-add-cap="texto" class="ui-button-secondary text-xs cursor-pointer">📄 Lectura conceptual</button>
            <button type="button" data-add-cap="video" class="ui-button-secondary text-xs cursor-pointer">🎬 Video</button>
            <button type="button" data-add-cap="audio" class="ui-button-secondary text-xs cursor-pointer">🎧 Audio / Podcast</button>
            <button type="button" data-add-cap="animacion" class="ui-button-secondary text-xs cursor-pointer">🎞️ Animación o presentación</button>
          </div>
          ${items.length === 0 ? '<div class="rounded-xl border border-dashed border-[var(--color-border)] p-8 text-center text-xs text-[var(--color-text-muted)]">Aún no hay piezas en la cápsula. Usa los botones de arriba para agregar lectura, video, audio o animación.</div>' : ''}
          <div class="space-y-4">
            ${items.map((it, idx) => {
              let body = '';
              if (it.tipo === 'texto') {
                body = `<div>
                  <label class="block text-xs font-medium text-[var(--color-text)] mb-1">Título del apartado</label>
                  <input type="text" data-cap-field="${idx}:titulo" value="${escAttr(it.titulo || '')}" class="w-full ui-control text-sm mb-2" />
                  <div data-cap-rich="${idx}">${renderRichEditorMarkup(`cap-${idx}`, it.contenido, 'Desarrolla el concepto o procedimiento con texto, tablas, imágenes o fórmulas...')}</div>
                </div>`;
              } else if (it.tipo === 'video') {
                const embed = previewEmbedUrl(it.proveedor, it.video_id);
                body = `<div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div class="md:col-span-3"><label class="block text-xs font-medium mb-1">Título del video</label><input type="text" data-cap-field="${idx}:titulo" value="${escAttr(it.titulo || '')}" class="w-full ui-control text-sm" /></div>
                  <div><label class="block text-xs font-medium mb-1">Proveedor</label><select data-cap-field="${idx}:proveedor" class="w-full ui-control text-xs">${makeOptions(enums.videoProviders, it.proveedor || 'youtube')}</select></div>
                  <div><label class="block text-xs font-medium mb-1">URL o ID del video *</label><input type="text" data-cap-video="${idx}" value="${escAttr(it.video_id || '')}" placeholder="https://youtu.be/..." class="w-full ui-control text-xs font-mono" /></div>
                  <div><label class="block text-xs font-medium mb-1">Duración (seg)</label><input type="number" min="0" data-cap-field="${idx}:duracion_seg" value="${escAttr(it.duracion_seg ?? '')}" class="w-full ui-control text-xs" /></div>
                  <div class="md:col-span-3"><label class="block text-xs font-medium mb-1">Transcripción / notas (opcional)</label><textarea rows="2" data-cap-field="${idx}:transcripcion" class="w-full ui-control text-xs">${escAttr(it.transcripcion || '')}</textarea></div>
                  ${embed ? `<div class="md:col-span-3 aspect-video max-w-md rounded-xl overflow-hidden border border-[var(--color-border)]"><iframe src="${escAttr(embed)}" class="w-full h-full" loading="lazy" allowfullscreen></iframe></div>` : ''}
                </div>`;
              } else if (it.tipo === 'audio') {
                body = `<div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div class="md:col-span-2"><label class="block font-medium mb-1">Título del audio *</label><input type="text" data-cap-field="${idx}:titulo" value="${escAttr(it.titulo || '')}" class="w-full ui-control text-sm" /></div>
                  <div><label class="block font-medium mb-1">Origen</label><select data-cap-field="${idx}:origen" class="w-full ui-control text-xs"><option value="privado" ${it.origen !== 'url' ? 'selected' : ''}>Archivo privado (MP3 / M4A)</option><option value="url" ${it.origen === 'url' ? 'selected' : ''}>URL externa segura (https://)</option></select></div>
                  ${it.origen === 'url'
                    ? `<div class="md:col-span-3"><label class="block font-medium mb-1">URL del audio *</label><input type="url" data-cap-field="${idx}:url" value="${escAttr(it.url || '')}" placeholder="https://..." class="w-full ui-control font-mono" /></div>`
                    : `<div class="md:col-span-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3 space-y-2"><p>${it.ruta_privada ? `Archivo cargado: <strong class="font-mono">${escAttr(it.nombre_archivo || it.ruta_privada)}</strong>` : 'Sube un audio MP3 o M4A (máx. 15 MB).'}</p><div class="flex flex-wrap gap-2 items-center"><input type="file" accept=".mp3,.m4a,audio/*" data-audio-file="${idx}" class="text-xs flex-1" /><button type="button" data-audio-upload="${idx}" class="ui-button text-xs min-h-0 cursor-pointer">Subir audio privado</button></div></div>`}
                  <div class="md:col-span-3"><label class="block font-medium mb-1">Transcripción o resumen (opcional)</label><textarea rows="2" data-cap-field="${idx}:transcripcion" class="w-full ui-control text-xs">${escAttr(it.transcripcion || '')}</textarea></div>
                </div>`;
              } else if (it.tipo === 'animacion') {
                const okAnim = isSafeUrl(it.url);
                body = `<div class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <div class="md:col-span-3"><label class="block font-medium mb-1">Título de la animación o presentación *</label><input type="text" data-cap-field="${idx}:titulo" value="${escAttr(it.titulo || '')}" class="w-full ui-control text-sm" /></div>
                  <div><label class="block font-medium mb-1">Alto (px)</label><input type="number" min="280" max="900" data-cap-field="${idx}:alto_px" value="${escAttr(it.alto_px || 460)}" class="w-full ui-control text-xs" /></div>
                  <div class="md:col-span-4"><label class="block font-medium mb-1">URL embebible segura (https:// o /...) *</label><input type="text" data-cap-field="${idx}:url" value="${escAttr(it.url || '')}" placeholder="https://view.genially.com/... o /animaciones/ciclo" class="w-full ui-control font-mono" /></div>
                  <div class="md:col-span-4"><label class="block font-medium mb-1">Descripción corta</label><input type="text" data-cap-field="${idx}:descripcion" value="${escAttr(it.descripcion || '')}" class="w-full ui-control" /></div>
                  ${okAnim ? `<div class="md:col-span-4 rounded-xl overflow-hidden border border-[var(--color-border)]"><iframe src="${escAttr(it.url)}" style="width:100%;height:${Math.min(360, Number(it.alto_px || 320))}px;" sandbox="allow-scripts allow-same-origin allow-presentation" loading="lazy"></iframe></div>` : ''}
                </div>`;
              }
              return `
                <article class="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] overflow-hidden">
                  <div class="px-4 py-2.5 bg-[var(--color-surface-muted)] border-b border-[var(--color-border)] flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5"><span aria-hidden="true">${TYPE_ICONS[it.tipo] || '📄'}</span>${idx + 1}. ${escAttr(TYPE_BADGES[it.tipo] || it.tipo)}</span>
                    <div class="flex items-center gap-1">
                      <button type="button" data-cap-move="${idx}:-1" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-xs disabled:opacity-40 cursor-pointer">↑</button>
                      <button type="button" data-cap-move="${idx}:1" ${idx === items.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-xs disabled:opacity-40 cursor-pointer">↓</button>
                      <button type="button" data-cap-del="${idx}" class="px-2 py-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-xs text-[var(--color-danger)] cursor-pointer">Quitar</button>
                    </div>
                  </div>
                  <div class="p-4">${body}</div>
                </article>`;
            }).join('')}
          </div>
        </div>
      `;
      panelEl.querySelectorAll('[data-add-cap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = btn.getAttribute('data-add-cap');
          if (t === 'texto') items.push({ tipo: 'texto', titulo: 'Lectura conceptual', contenido: '' });
          if (t === 'video') items.push({ tipo: 'video', titulo: 'Video explicativo', proveedor: 'youtube', video_id: '', duracion_seg: null, transcripcion: '' });
          if (t === 'audio') items.push({ tipo: 'audio', titulo: 'Audio explicativo', origen: 'privado', ruta_privada: '', nombre_archivo: '', url: '', duracion_seg: null, transcripcion: '' });
          if (t === 'animacion') items.push({ tipo: 'animacion', titulo: 'Animación interactiva', url: '', descripcion: '', alto_px: 460 });
          markDirty();
          renderStationPanel();
        });
      });
      panelEl.querySelectorAll('[data-cap-move]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [iStr, dStr] = String(btn.getAttribute('data-cap-move')).split(':');
          const i = Number(iStr); const t = i + Number(dStr);
          if (t < 0 || t >= items.length) return;
          [items[i], items[t]] = [items[t], items[i]];
          markDirty(); renderStationPanel();
        });
      });
      panelEl.querySelectorAll('[data-cap-del]').forEach((btn) => {
        btn.addEventListener('click', () => { items.splice(Number(btn.getAttribute('data-cap-del')), 1); markDirty(); renderStationPanel(); });
      });
      panelEl.querySelectorAll('[data-cap-rich]').forEach((wrap) => {
        const idx = Number(wrap.getAttribute('data-cap-rich'));
        mountRichEditor(wrap.querySelector('.rt-editor-shell'), (val) => { items[idx].contenido = val; }, richCtx);
      });
      panelEl.querySelectorAll('[data-cap-field]').forEach((el) => {
        const [iStr, field] = String(el.getAttribute('data-cap-field')).split(':');
        const idx = Number(iStr);
        el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
          items[idx][field] = el.value; markDirty();
          if (el.tagName === 'SELECT') renderStationPanel();
        });
      });
      panelEl.querySelectorAll('[data-cap-video]').forEach((el) => {
        const idx = Number(el.getAttribute('data-cap-video'));
        el.addEventListener('change', () => {
          const ex = extractVideoLocal(el.value, items[idx].proveedor);
          items[idx].proveedor = ex.proveedor; items[idx].video_id = ex.video_id;
          markDirty(); renderStationPanel();
        });
      });
      panelEl.querySelectorAll('[data-audio-upload]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-audio-upload'));
        btn.addEventListener('click', async () => {
          const fi = panelEl.querySelector(`[data-audio-file="${idx}"]`);
          const f = fi?.files?.[0];
          if (!f) return showFeedback('Selecciona primero un archivo de audio.', true);
          btn.setAttribute('disabled', 'true');
          try {
            const up = await uploadPrivateAsset(f, programaSlug);
            items[idx].ruta_privada = up.ruta_privada;
            items[idx].nombre_archivo = up.archivo?.name || f.name;
            markDirty(); showFeedback(`Audio "${items[idx].nombre_archivo}" subido. Recuerda pulsar Guardar lección.`, false);
            renderStationPanel();
          } catch (err) { showFeedback(err.message || 'Error subiendo audio.', true); }
          finally { btn.removeAttribute('disabled'); }
        });
      });
      return;
    }

    /* --- Descargables --- */
    if (activeStationKey === 'descargables') {
      const desc = est.descargables || { items: [], enlaces: [] };
      est.descargables = desc;
      desc.items = Array.isArray(desc.items) ? desc.items : [];
      desc.enlaces = Array.isArray(desc.enlaces) ? desc.enlaces : [];
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-5 text-xs">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-[var(--color-text)]">Archivos descargables protegidos</h3>
              <button id="add-desc-item" type="button" class="ui-button-secondary text-xs cursor-pointer">+ Agregar archivo</button>
            </div>
            ${desc.items.length === 0 ? '<p class="text-[var(--color-text-muted)]">Sin archivos descargables adjuntos.</p>' : ''}
            ${desc.items.map((d, idx) => `
              <div class="rounded-xl border border-[var(--color-border)] p-4 space-y-3 bg-[var(--color-surface-raised)]">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div class="md:col-span-2"><label class="block font-medium mb-1">Título del archivo *</label><input type="text" data-desc-item="${idx}:titulo" value="${escAttr(d.titulo || '')}" class="w-full ui-control text-sm" /></div>
                  <div><label class="block font-medium mb-1">Formato</label><select data-desc-item="${idx}:tipo_archivo" class="w-full ui-control text-xs">${makeOptions(enums.recursoTipos, d.tipo_archivo || 'pdf')}</select></div>
                  <div class="md:col-span-3"><label class="block font-medium mb-1">Descripción breve</label><input type="text" data-desc-item="${idx}:descripcion" value="${escAttr(d.descripcion || '')}" class="w-full ui-control" /></div>
                </div>
                <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-success-soft)]/40 p-3 space-y-2">
                  <p>${d.ruta_privada ? `Archivo listo: <strong class="font-mono">${escAttr(d.nombre_archivo || d.ruta_privada)}</strong>` : d.activo_key ? `Vinculado a activo: <strong>${escAttr(d.activo_key)}</strong>` : 'Sube un PDF, plantilla, DXF o ZIP (máx. 15 MB).'}</p>
                  <div class="flex flex-wrap gap-2 items-center">
                    <input type="file" data-desc-file="${idx}" class="text-xs flex-1" />
                    <button type="button" data-desc-upload="${idx}" class="ui-button text-xs min-h-0 cursor-pointer">Subir archivo</button>
                  </div>
                </div>
                <div class="flex items-center justify-between">
                  <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-desc-bool="${idx}:requiere_matricula" ${d.requiere_matricula !== false ? 'checked' : ''} class="h-4 w-4 rounded border-[var(--color-border)]" /><span>Solo participantes inscritos</span></label>
                  <button type="button" data-del-desc="${idx}" class="text-[var(--color-danger)] font-semibold cursor-pointer">Quitar archivo</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="space-y-3 pt-4 border-t border-[var(--color-border)]">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-[var(--color-text)]">Enlaces de lectura complementaria</h3>
              <button id="add-desc-link" type="button" class="ui-button-secondary text-xs cursor-pointer">+ Agregar enlace</button>
            </div>
            ${desc.enlaces.map((e, idx) => `
              <div class="rounded-xl border border-[var(--color-border)] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <input type="text" data-desc-link="${idx}:titulo" value="${escAttr(e.titulo || '')}" placeholder="Título de la lectura" class="ui-control" />
                <select data-desc-link="${idx}:fuente" class="ui-control">${makeOptions(enums.referenciaFuentes, e.fuente || 'otro')}</select>
                <input type="url" data-desc-link="${idx}:url" value="${escAttr(e.url || '')}" placeholder="https://..." class="ui-control font-mono" />
                <input type="text" data-desc-link="${idx}:resumen" value="${escAttr(e.resumen || '')}" placeholder="Resumen opcional..." class="md:col-span-2 ui-control" />
                <button type="button" data-del-link="${idx}" class="text-[var(--color-danger)] font-semibold text-right cursor-pointer">Quitar enlace</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      panelEl.querySelector('#add-desc-item')?.addEventListener('click', () => {
        desc.items.push({ titulo: 'Guía práctica', descripcion: '', tipo_archivo: 'pdf', ruta_privada: '', nombre_archivo: '', requiere_matricula: true });
        markDirty(); renderStationPanel();
      });
      panelEl.querySelector('#add-desc-link')?.addEventListener('click', () => {
        desc.enlaces.push({ titulo: '', fuente: 'otro', url: 'https://', resumen: '' });
        markDirty(); renderStationPanel();
      });
      panelEl.querySelectorAll('[data-desc-item]').forEach((el) => {
        const [iStr, field] = String(el.getAttribute('data-desc-item')).split(':');
        el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { desc.items[Number(iStr)][field] = el.value; markDirty(); });
      });
      panelEl.querySelectorAll('[data-desc-bool]').forEach((el) => {
        const [iStr, field] = String(el.getAttribute('data-desc-bool')).split(':');
        el.addEventListener('change', () => { desc.items[Number(iStr)][field] = Boolean(el.checked); markDirty(); });
      });
      panelEl.querySelectorAll('[data-del-desc]').forEach((btn) => {
        btn.addEventListener('click', () => { desc.items.splice(Number(btn.getAttribute('data-del-desc')), 1); markDirty(); renderStationPanel(); });
      });
      panelEl.querySelectorAll('[data-desc-upload]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-desc-upload'));
        btn.addEventListener('click', async () => {
          const fi = panelEl.querySelector(`[data-desc-file="${idx}"]`);
          const f = fi?.files?.[0];
          if (!f) return showFeedback('Selecciona un archivo primero.', true);
          btn.setAttribute('disabled', 'true');
          try {
            const up = await uploadPrivateAsset(f, programaSlug);
            desc.items[idx].ruta_privada = up.ruta_privada;
            desc.items[idx].nombre_archivo = up.archivo?.name || f.name;
            markDirty(); showFeedback(`Archivo "${desc.items[idx].nombre_archivo}" subido. Pulsa Guardar lección.`, false);
            renderStationPanel();
          } catch (err) { showFeedback(err.message || 'Error subiendo archivo.', true); }
          finally { btn.removeAttribute('disabled'); }
        });
      });
      panelEl.querySelectorAll('[data-desc-link]').forEach((el) => {
        const [iStr, field] = String(el.getAttribute('data-desc-link')).split(':');
        el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { desc.enlaces[Number(iStr)][field] = el.value; markDirty(); });
      });
      panelEl.querySelectorAll('[data-del-link]').forEach((btn) => {
        btn.addEventListener('click', () => { desc.enlaces.splice(Number(btn.getAttribute('data-del-link')), 1); markDirty(); renderStationPanel(); });
      });
      return;
    }

    /* --- Herramienta --- */
    if (activeStationKey === 'herramienta') {
      const nativeTools = Array.isArray(enums.nativeTools) ? enums.nativeTools : [];
      const her = est.herramienta || { activo: false, titulo: '', descripcion: '', modo: 'enlace_app', herramienta_nativa: '', url: '', alto_px: 520, instrucciones: '' };
      est.herramienta = her;
      const isNativeMode = her.modo === 'nativa';
      const selectedNativeTool = nativeTools.find((t) => t.id === her.herramienta_nativa) || null;
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-4 text-xs">
          <label class="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] cursor-pointer font-semibold text-sm">
            <input id="her-activo" type="checkbox" ${her.activo ? 'checked' : ''} class="h-4 w-4 rounded border-[var(--color-border)]" />
            <span>Incluir una herramienta o simulador interactivo en esta lección</span>
          </label>
          <div class="${her.activo ? 'space-y-3' : 'opacity-60 pointer-events-none space-y-3'}">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><label class="block font-medium mb-1">Tipo de integración</label>
                <select id="her-modo" class="w-full ui-control">
                  <option value="nativa" ${isNativeMode ? 'selected' : ''}>Calculadora nativa integrada</option>
                  <option value="enlace_app" ${her.modo === 'enlace_app' ? 'selected' : ''}>Botón a herramienta externa</option>
                  <option value="iframe" ${her.modo === 'iframe' ? 'selected' : ''}>Marco web embebido</option>
                </select>
              </div>
              <div class="md:col-span-2"><label class="block font-medium mb-1">Nombre de la herramienta o simulador *</label><input id="her-titulo" type="text" value="${escAttr(her.titulo || '')}" placeholder="Ej. Calculadora de ración diaria" class="w-full ui-control text-sm" /></div>
            </div>
            ${isNativeMode
              ? `<div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-brand-soft)]/30 p-3.5 space-y-2">
                  <label for="her-nativa" class="block font-semibold text-[var(--color-text)]">Calculadora compilada en el portal *</label>
                  <select id="her-nativa" class="w-full ui-control text-xs">
                    <option value="">Selecciona una calculadora...</option>
                    ${nativeTools.map((tool) => `<option value="${escAttr(tool.id)}" ${her.herramienta_nativa === tool.id ? 'selected' : ''}>${escAttr(tool.label)}</option>`).join('')}
                  </select>
                  ${selectedNativeTool ? `<p class="text-[11px] text-[var(--color-text-muted)]">${escAttr(selectedNativeTool.description)}</p>` : ''}
                </div>`
              : `<div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div class="md:col-span-2"><label class="block font-medium mb-1">URL segura (https://... o /...) *</label><input id="her-url" type="text" value="${escAttr(her.url || '')}" placeholder="https://... o /herramienta" class="w-full ui-control font-mono" /></div>
                  <div><label class="block font-medium mb-1">Alto integrado (px)</label><input id="her-alto" type="number" min="280" max="900" value="${escAttr(her.alto_px || 520)}" class="w-full ui-control" /></div>
                </div>`}
            <div><label class="block font-medium mb-1">Instrucciones de uso para el estudiante</label><textarea id="her-inst" rows="3" placeholder="Explica qué datos ingresar y qué interpretar..." class="w-full ui-control">${escAttr(her.instrucciones || '')}</textarea></div>
          </div>
        </div>
      `;
      panelEl.querySelector('#her-activo')?.addEventListener('change', (ev) => { her.activo = Boolean(ev.target.checked); markDirty(); renderStationPanel(); });
      panelEl.querySelector('#her-titulo')?.addEventListener('input', (ev) => { her.titulo = ev.target.value; markDirty(); });
      panelEl.querySelector('#her-modo')?.addEventListener('change', (ev) => {
        her.modo = ev.target.value;
        if (her.modo === 'nativa' && !her.herramienta_nativa && nativeTools[0]) { her.herramienta_nativa = nativeTools[0].id; if (!her.titulo) her.titulo = nativeTools[0].label; }
        markDirty(); renderStationPanel();
      });
      panelEl.querySelector('#her-nativa')?.addEventListener('change', (ev) => {
        her.herramienta_nativa = ev.target.value;
        const matched = nativeTools.find((t) => t.id === her.herramienta_nativa);
        if (matched && (!her.titulo || nativeTools.some((t) => t.label === her.titulo))) her.titulo = matched.label;
        markDirty(); renderStationPanel();
      });
      panelEl.querySelector('#her-url')?.addEventListener('input', (ev) => { her.url = ev.target.value; markDirty(); });
      panelEl.querySelector('#her-alto')?.addEventListener('input', (ev) => { her.alto_px = Number(ev.target.value || 520); markDirty(); });
      panelEl.querySelector('#her-inst')?.addEventListener('input', (ev) => { her.instrucciones = ev.target.value; markDirty(); });
      return;
    }

    /* --- Evaluación --- */
    if (activeStationKey === 'evaluacion') {
      const evObj = est.evaluacion || { activo: false, titulo: 'Evaluación de comprensión', modalidad: 'conceptos', caso_contexto: '', puntaje_minimo: 70, preguntas: [] };
      est.evaluacion = evObj;
      evObj.preguntas = Array.isArray(evObj.preguntas) ? evObj.preguntas : [];
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-4 text-xs">
          <label class="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] cursor-pointer font-semibold text-sm">
            <input id="ev-activo" type="checkbox" ${evObj.activo ? 'checked' : ''} class="h-4 w-4 rounded border-[var(--color-border)]" />
            <span>Activar evaluación en esta lección</span>
          </label>
          <div class="${evObj.activo ? 'space-y-4' : 'opacity-60 pointer-events-none space-y-4'}">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><label class="block font-medium mb-1">Título</label><input id="ev-titulo" type="text" value="${escAttr(evObj.titulo || 'Evaluación de comprensión')}" class="w-full ui-control text-sm" /></div>
              <div><label class="block font-medium mb-1">Enfoque</label>
                <select id="ev-mod" class="w-full ui-control">
                  <option value="conceptos" ${evObj.modalidad === 'conceptos' ? 'selected' : ''}>Conceptos y criterio</option>
                  <option value="casos" ${evObj.modalidad === 'casos' ? 'selected' : ''}>Análisis de caso práctico</option>
                  <option value="mixta" ${evObj.modalidad === 'mixta' ? 'selected' : ''}>Mixta (conceptos + caso)</option>
                </select>
              </div>
              <div><label class="block font-medium mb-1">Puntaje mínimo (%)</label><input id="ev-min" type="number" min="0" max="100" value="${escAttr(evObj.puntaje_minimo ?? 70)}" class="w-full ui-control" /></div>
            </div>
            ${evObj.modalidad !== 'conceptos' ? `<div><label class="block font-medium mb-1">Planteamiento del caso práctico</label><textarea id="ev-caso" rows="3" placeholder="Describe la situación problema..." class="w-full ui-control text-sm">${escAttr(evObj.caso_contexto || '')}</textarea></div>` : ''}
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-sm text-[var(--color-text)]">Preguntas (${evObj.preguntas.length})</span>
                <button id="add-q-btn" type="button" class="ui-button-secondary text-xs cursor-pointer">+ Agregar pregunta</button>
              </div>
              ${evObj.preguntas.map((q, qIdx) => `
                <div class="rounded-xl border border-[var(--color-border)] p-4 space-y-2.5 bg-[var(--color-surface-raised)]">
                  <div class="flex items-center justify-between gap-2"><span class="font-bold">Pregunta #${qIdx + 1}</span><button type="button" data-del-q="${qIdx}" class="text-[var(--color-danger)] font-semibold cursor-pointer">Quitar</button></div>
                  <input type="text" data-q-text="${qIdx}" value="${escAttr(q.pregunta || '')}" placeholder="Escribe la pregunta..." class="w-full ui-control text-sm" />
                  <div class="space-y-1.5">
                    ${(q.opciones || []).map((op, oIdx) => `
                      <div class="flex items-center gap-2">
                        <input type="radio" name="q-correct-${qIdx}" data-q-correct="${qIdx}:${oIdx}" ${Number(q.correcta) === oIdx ? 'checked' : ''} title="Respuesta correcta" />
                        <input type="text" data-q-opt="${qIdx}:${oIdx}" value="${escAttr(op)}" class="flex-1 ui-control text-xs" />
                        ${(q.opciones || []).length > 2 ? `<button type="button" data-del-opt="${qIdx}:${oIdx}" class="px-2 py-1 text-[var(--color-danger)] cursor-pointer">✕</button>` : ''}
                      </div>
                    `).join('')}
                    <button type="button" data-add-opt="${qIdx}" class="text-[var(--color-brand)] font-semibold cursor-pointer">+ Agregar opción</button>
                  </div>
                  <input type="text" data-q-exp="${qIdx}" value="${escAttr(q.explicacion || '')}" placeholder="Retroalimentación (opcional)" class="w-full ui-control text-xs" />
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
      panelEl.querySelector('#ev-activo')?.addEventListener('change', (ev) => {
        evObj.activo = Boolean(ev.target.checked);
        if (evObj.activo && evObj.preguntas.length === 0) evObj.preguntas.push({ pregunta: '', opciones: ['Opción A', 'Opción B'], correcta: 0, explicacion: '' });
        markDirty(); renderStationPanel();
      });
      panelEl.querySelector('#ev-titulo')?.addEventListener('input', (ev) => { evObj.titulo = ev.target.value; markDirty(); });
      panelEl.querySelector('#ev-mod')?.addEventListener('change', (ev) => { evObj.modalidad = ev.target.value; markDirty(); renderStationPanel(); });
      panelEl.querySelector('#ev-min')?.addEventListener('input', (ev) => { evObj.puntaje_minimo = Number(ev.target.value || 70); markDirty(); });
      panelEl.querySelector('#ev-caso')?.addEventListener('input', (ev) => { evObj.caso_contexto = ev.target.value; markDirty(); });
      panelEl.querySelector('#add-q-btn')?.addEventListener('click', () => { evObj.preguntas.push({ pregunta: '', opciones: ['Opción A', 'Opción B'], correcta: 0, explicacion: '' }); markDirty(); renderStationPanel(); });
      panelEl.querySelectorAll('[data-del-q]').forEach((b) => b.addEventListener('click', () => { evObj.preguntas.splice(Number(b.getAttribute('data-del-q')), 1); markDirty(); renderStationPanel(); }));
      panelEl.querySelectorAll('[data-q-text]').forEach((el) => el.addEventListener('input', () => { evObj.preguntas[Number(el.getAttribute('data-q-text'))].pregunta = el.value; markDirty(); }));
      panelEl.querySelectorAll('[data-q-exp]').forEach((el) => el.addEventListener('input', () => { evObj.preguntas[Number(el.getAttribute('data-q-exp'))].explicacion = el.value; markDirty(); }));
      panelEl.querySelectorAll('[data-q-opt]').forEach((el) => {
        const [qStr, oStr] = String(el.getAttribute('data-q-opt')).split(':');
        el.addEventListener('input', () => { evObj.preguntas[Number(qStr)].opciones[Number(oStr)] = el.value; markDirty(); });
      });
      panelEl.querySelectorAll('[data-q-correct]').forEach((el) => {
        const [qStr, oStr] = String(el.getAttribute('data-q-correct')).split(':');
        el.addEventListener('change', () => { evObj.preguntas[Number(qStr)].correcta = Number(oStr); markDirty(); });
      });
      panelEl.querySelectorAll('[data-add-opt]').forEach((b) => b.addEventListener('click', () => { evObj.preguntas[Number(b.getAttribute('data-add-opt'))].opciones.push('Nueva opción'); markDirty(); renderStationPanel(); }));
      panelEl.querySelectorAll('[data-del-opt]').forEach((b) => b.addEventListener('click', () => {
        const [qStr, oStr] = String(b.getAttribute('data-del-opt')).split(':');
        const q = evObj.preguntas[Number(qStr)];
        q.opciones.splice(Number(oStr), 1);
        if (q.correcta >= q.opciones.length) q.correcta = 0;
        markDirty(); renderStationPanel();
      }));
      return;
    }

    /* --- Entregable --- */
    if (activeStationKey === 'entregable') {
      const ent = est.entregable || { activo: false, titulo: 'Entrega práctica de la lección', consigna: '', formatos_esperados: ['texto', 'archivo'], criterios: '', requiere_revision_docente: true };
      est.entregable = ent;
      const fmts = new Set(Array.isArray(ent.formatos_esperados) ? ent.formatos_esperados : ['texto', 'archivo']);
      panelEl.innerHTML = `
        ${headerHtml}
        <div class="space-y-4 text-xs">
          <label class="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] cursor-pointer font-semibold text-sm">
            <input id="ent-activo" type="checkbox" ${ent.activo ? 'checked' : ''} class="h-4 w-4 rounded border-[var(--color-border)]" />
            <span>Solicitar tarea o entregable en esta lección</span>
          </label>
          <div class="${ent.activo ? 'space-y-4' : 'opacity-60 pointer-events-none space-y-4'}">
            <div><label class="block font-medium mb-1">Título del entregable *</label><input id="ent-titulo" type="text" value="${escAttr(ent.titulo || 'Entrega práctica de la lección')}" class="w-full ui-control text-sm" /></div>
            <div><label class="block font-medium mb-1">Consigna clara *</label><textarea id="ent-consigna" rows="4" placeholder="Ej. Sube una fotografía de la medición tomada en terreno..." class="w-full ui-control text-sm">${escAttr(ent.consigna || '')}</textarea></div>
            <div class="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
              <p class="font-semibold">Formatos que acepta esta tarea:</p>
              <div class="flex flex-wrap gap-4">
                <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" data-ent-fmt="texto" ${fmts.has('texto') ? 'checked' : ''} /> Respuesta escrita</label>
                <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" data-ent-fmt="archivo" ${fmts.has('archivo') ? 'checked' : ''} /> Archivo adjunto</label>
                <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" data-ent-fmt="enlace" ${fmts.has('enlace') ? 'checked' : ''} /> Enlace externo</label>
              </div>
            </div>
            <div><label class="block font-medium mb-1">Criterios de evaluación (opcional)</label><textarea id="ent-criterios" rows="2" placeholder="Ej. Precisión del dato medido..." class="w-full ui-control">${escAttr(ent.criterios || '')}</textarea></div>
            <label class="flex items-center gap-2 cursor-pointer font-medium"><input id="ent-rev" type="checkbox" ${ent.requiere_revision_docente !== false ? 'checked' : ''} /><span>Requiere aprobación manual de un tutor</span></label>
          </div>
        </div>
      `;
      panelEl.querySelector('#ent-activo')?.addEventListener('change', (ev) => { ent.activo = Boolean(ev.target.checked); markDirty(); renderStationPanel(); });
      panelEl.querySelector('#ent-titulo')?.addEventListener('input', (ev) => { ent.titulo = ev.target.value; markDirty(); });
      panelEl.querySelector('#ent-consigna')?.addEventListener('input', (ev) => { ent.consigna = ev.target.value; markDirty(); });
      panelEl.querySelector('#ent-criterios')?.addEventListener('input', (ev) => { ent.criterios = ev.target.value; markDirty(); });
      panelEl.querySelector('#ent-rev')?.addEventListener('change', (ev) => { ent.requiere_revision_docente = Boolean(ev.target.checked); markDirty(); });
      panelEl.querySelectorAll('[data-ent-fmt]').forEach((el) => {
        el.addEventListener('change', () => {
          const checked = Array.from(panelEl.querySelectorAll('[data-ent-fmt]')).filter((c) => c.checked).map((c) => c.getAttribute('data-ent-fmt'));
          ent.formatos_esperados = checked.length > 0 ? checked : ['texto'];
          markDirty();
        });
      });
      return;
    }

    /* --- Reto de aplicación (fallback) --- */
    const reto = est.reto || { titulo: 'Reto de aplicación', desafio: '', pasos: [], enlace_practica: '', advertencia_seguridad: '' };
    est.reto = reto;
    reto.pasos = Array.isArray(reto.pasos) ? reto.pasos : [];
    panelEl.innerHTML = `
      ${headerHtml}
      <div class="space-y-4 text-xs">
        <div><label class="block font-medium mb-1">Título del reto</label><input id="reto-titulo" type="text" value="${escAttr(reto.titulo || 'Reto de aplicación')}" class="w-full ui-control text-sm" /></div>
        <div><label class="block font-medium mb-1">Desafío práctico concreto *</label><textarea id="reto-desafio" rows="3" placeholder="Describe qué acción concreta realizará el estudiante..." class="w-full ui-control text-sm">${escAttr(reto.desafio || '')}</textarea></div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 space-y-2">
          <div class="flex items-center justify-between"><span class="font-bold text-[var(--color-text)]">Lista de pasos verificables</span><button id="add-reto-paso" type="button" class="ui-button-secondary text-xs cursor-pointer">+ Agregar paso</button></div>
          ${reto.pasos.map((p, idx) => `
            <div class="flex items-center gap-2">
              <input type="text" data-reto-paso="${idx}" value="${escAttr(p)}" placeholder="Ej. Verificar temperatura antes de registrar" class="flex-1 ui-control text-xs" />
              <button type="button" data-del-reto-paso="${idx}" class="px-2.5 py-1.5 rounded-lg text-xs text-[var(--color-danger)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] cursor-pointer">Quitar</button>
            </div>
          `).join('')}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div><label class="block font-medium mb-1">Enlace a módulo de práctica (opcional)</label><input id="reto-enlace" type="text" value="${escAttr(reto.enlace_practica || '')}" placeholder="https://... o /registros" class="w-full ui-control font-mono" /></div>
          <div><label class="block font-medium mb-1">Advertencia de seguridad (opcional)</label><input id="reto-seguridad" type="text" value="${escAttr(reto.advertencia_seguridad || '')}" placeholder="Ej. Usar protección ocular" class="w-full ui-control" /></div>
        </div>
      </div>
    `;
    panelEl.querySelector('#reto-titulo')?.addEventListener('input', (ev) => { reto.titulo = ev.target.value; markDirty(); });
    panelEl.querySelector('#reto-desafio')?.addEventListener('input', (ev) => { reto.desafio = ev.target.value; markDirty(); });
    panelEl.querySelector('#reto-enlace')?.addEventListener('input', (ev) => { reto.enlace_practica = ev.target.value; markDirty(); });
    panelEl.querySelector('#reto-seguridad')?.addEventListener('input', (ev) => { reto.advertencia_seguridad = ev.target.value; markDirty(); });
    panelEl.querySelector('#add-reto-paso')?.addEventListener('click', () => { reto.pasos.push(''); markDirty(); renderStationPanel(); });
    panelEl.querySelectorAll('[data-reto-paso]').forEach((el) => {
      el.addEventListener('input', () => { reto.pasos[Number(el.getAttribute('data-reto-paso'))] = el.value; markDirty(); });
    });
    panelEl.querySelectorAll('[data-del-reto-paso]').forEach((b) => {
      b.addEventListener('click', () => { reto.pasos.splice(Number(b.getAttribute('data-del-reto-paso')), 1); markDirty(); renderStationPanel(); });
    });
  }

  /* ── renderAll + navigation + save ────────────────────── */

  function renderAll() {
    updateMinimumsUI();
    renderStationPanel();
  }

  prevBtn?.addEventListener('click', () => {
    const idx = stations.findIndex((s) => s.key === activeStationKey);
    if (idx > 0) { activeStationKey = stations[idx - 1].key; renderAll(); }
  });

  nextBtn?.addEventListener('click', () => {
    const idx = stations.findIndex((s) => s.key === activeStationKey);
    if (idx >= 0 && idx < stations.length - 1) { activeStationKey = stations[idx + 1].key; renderAll(); }
  });

  saveBtn?.addEventListener('click', async () => {
    saveBtn.setAttribute('disabled', 'true');
    const prevText = saveBtn.textContent;
    saveBtn.textContent = 'Guardando...';
    fbEl?.classList.add('hidden');
    try {
      const res = await fetch('/api/operacion/cursos/lecciones/bloques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leccionDocumentId, estructura }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        if (j.estructura) estructura = j.estructura;
        unsavedBadge?.classList.add('hidden');
        const minSummary = j.minimums?.ok ? '4/4 mínimos completos ✓' : `${j.minimums?.completedRequired ?? 0}/4 mínimos listos (guardado como avance)`;
        showFeedback(`Lección guardada en Strapi (${minSummary}).`, false);
        renderAll();
      } else {
        showFeedback(j.error || 'No se pudo guardar la estructura de la lección.', true);
      }
    } catch {
      showFeedback('Error de conexión guardando la lección.', true);
    }
    saveBtn.removeAttribute('disabled');
    saveBtn.textContent = prevText || 'Guardar lección';
  });

  /* ── Boot ─────────────────────────────────────────────── */
  renderAll();

  // Expose wizard opener for external triggers (e.g. toolbar buttons)
  return { openWizard };
}
