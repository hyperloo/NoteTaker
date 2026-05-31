/**
 * ui.js — Shared UI primitives: SVG icon library and reusable DOM helpers.
 */

const NoterUI = (() => {

  // ── SVG icon library ─────────────────────────────────────────────────────

  const ICONS = {
    toggle: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,

    list: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,

    highlight: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M15.232 5.232l3.536 3.536-9.192 9.192-3.768 1.768 1.768-3.768z"/><path d="M20 2l2 2-1.5 1.5-2-2z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,

    note: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,

    trash: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,

    edit: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,

    close: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,

    copy: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,

    search: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,

    external: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,

    check: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  };

  /** Return the raw SVG string for an icon name */
  function icon(name) {
    return ICONS[name] || '';
  }

  // ── Confirmation modal ───────────────────────────────────────────────────

  /**
   * Show a lightweight confirmation modal.
   * @param {string}   message     — question to display
   * @param {Function} onConfirm   — called when user confirms
   */
  function confirm(message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = `${NOTER_CONSTANTS.CLASSES.MODAL_OVERLAY} ${NOTER_CONSTANTS.CLASSES.NOTER_ELEMENT}`;

    overlay.innerHTML = `
      <div class="noter-modal">
        <p class="noter-modal__msg">${NoterUtils.escapeHtml(message)}</p>
        <div class="noter-modal__actions">
          <button class="noter-btn noter-btn--ghost noter-modal__cancel">Cancel</button>
          <button class="noter-btn noter-btn--danger noter-modal__confirm">Delete</button>
        </div>
      </div>
    `;

    overlay.querySelector('.noter-modal__cancel').addEventListener('click', () => overlay.remove());
    overlay.querySelector('.noter-modal__confirm').addEventListener('click', () => {
      overlay.remove();
      onConfirm();
    });
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    document.body.appendChild(overlay);
  }

  // ── Toast notification ───────────────────────────────────────────────────

  let toastTimer = null;

  function toast(message, duration = 2000) {
    let el = document.querySelector('.noter-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = `noter-toast ${NOTER_CONSTANTS.CLASSES.NOTER_ELEMENT}`;
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('noter-toast--visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('noter-toast--visible'), duration);
  }

  // ── Color palette dots ───────────────────────────────────────────────────

  /**
   * Build a row of 6 color-dot buttons.
   * @param {string|null} selectedId  — color id to pre-select, or null for none
   * @param {Function}    onSelect    — called with the chosen color id on click
   * @returns {HTMLElement}
   */
  function colorDots(selectedId, onSelect) {
    const wrap = document.createElement('div');
    wrap.className = `noter-color-dots ${NOTER_CONSTANTS.CLASSES.NOTER_ELEMENT}`;

    NOTER_CONSTANTS.COLORS.forEach(c => {
      const dot = document.createElement('button');
      dot.className = 'noter-color-dot' + (c.id === selectedId ? ' noter-color-dot--selected' : '');
      dot.style.background = c.dot;
      dot.setAttribute('aria-label', c.label);
      dot.setAttribute('title', c.label);
      dot.addEventListener('click', e => {
        e.stopPropagation();
        wrap.querySelectorAll('.noter-color-dot').forEach(d => d.classList.remove('noter-color-dot--selected'));
        dot.classList.add('noter-color-dot--selected');
        onSelect(c.id);
      });
      wrap.appendChild(dot);
    });

    return wrap;
  }

  return { icon, colorDots, confirm, toast };
})();
