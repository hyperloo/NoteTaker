/**
 * buttonPalette.js — The persistent floating palette that holds the Toggle
 * and Listing buttons.
 *
 * Features:
 *  • Draggable — position is persisted per URL in chrome.storage.
 *  • Toggle button activates/deactivates highlight mode.
 *  • Listing button opens the sidebar.
 *  • Icon color adapts based on the effective page background luminance.
 */

const NoterButtonPalette = (() => {

  const C = NOTER_CONSTANTS.CLASSES;
  let el      = null;
  let toggleBtn  = null;
  let isDark  = false;

  // ── Init ─────────────────────────────────────────────────────────────────

  function init() {
    el = document.createElement('div');
    el.className = `${C.PALETTE} ${C.NOTER_ELEMENT}`;
    el.setAttribute('role', 'toolbar');
    el.setAttribute('aria-label', 'Noter toolbar');

    toggleBtn = buildBtn(C.TOGGLE_BTN, 'toggle', 'Enable highlighting (click to toggle)', handleToggle);
    const listBtn = buildBtn(C.LISTING_BTN, 'list', 'Open notes sidebar', handleListing);

    el.appendChild(toggleBtn);
    el.appendChild(listBtn);
    document.body.appendChild(el);

    // Default position
    const dp = NOTER_CONSTANTS.DEFAULT_PALETTE;
    el.style.right = dp.right + 'px';
    el.style.top   = dp.top   + 'px';

    makeDraggable();
    adaptToBackground();

    // Re-adapt whenever user drags to new location
    el.addEventListener('dragend', adaptToBackground);
  }

  function buildBtn(cls, iconName, tooltip, handler) {
    const btn = document.createElement('button');
    btn.className = `noter-palette__btn ${cls} ${C.NOTER_ELEMENT}`;
    btn.setAttribute('aria-label', tooltip);
    btn.setAttribute('title', tooltip);
    btn.innerHTML = NoterUI.icon(iconName);
    btn.addEventListener('click', handler);
    return btn;
  }

  // ── Public API ───────────────────────────────────────────────────────────

  function setPosition(x, y) {
    el.style.left   = x + 'px';
    el.style.top    = y + 'px';
    el.style.right  = 'auto';
  }

  function getPosition() {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + window.scrollX, y: rect.top + window.scrollY };
  }

  // ── Toggle ───────────────────────────────────────────────────────────────

  function handleToggle() {
    NoterState.isActive = !NoterState.isActive;
    el.classList.toggle(C.PALETTE_ACTIVE, NoterState.isActive);
    toggleBtn.setAttribute('title',
      NoterState.isActive ? 'Highlighting ON — click to disable' : 'Enable highlighting (click to toggle)'
    );
    toggleBtn.setAttribute('aria-label', toggleBtn.getAttribute('title'));
    toggleBtn.setAttribute('aria-pressed', String(NoterState.isActive));
  }

  function handleListing() {
    if (NoterState.isSidebarOpen) {
      NoterSidebar.close();
    } else {
      NoterSidebar.open();
    }
  }

  // ── Draggable ────────────────────────────────────────────────────────────

  function makeDraggable() {
    el.addEventListener('mousedown', onMouseDown);
  }

  function onMouseDown(e) {
    // Only drag when clicking the palette background, not a child button
    if (e.target !== el) return;
    e.preventDefault();

    const rect = el.getBoundingClientRect();
    NoterState.drag = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      elemX:  rect.left,
      elemY:  rect.top,
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    el.style.cursor = 'grabbing';
  }

  function onMouseMove(e) {
    if (!NoterState.drag.active) return;
    const dx = e.clientX - NoterState.drag.startX;
    const dy = e.clientY - NoterState.drag.startY;

    let newX = NoterState.drag.elemX + dx;
    let newY = NoterState.drag.elemY + dy;

    // Clamp to viewport
    newX = Math.max(0, Math.min(window.innerWidth  - el.offsetWidth,  newX));
    newY = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, newY));

    el.style.left  = newX + 'px';
    el.style.top   = newY + 'px';
    el.style.right = 'auto';
  }

  async function onMouseUp() {
    if (!NoterState.drag.active) return;
    NoterState.drag.active = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup',  onMouseUp);
    el.style.cursor = '';

    // Persist position for this URL
    const pos = getPosition();
    await NoterStorage.savePalettePos(window.location.href, pos);

    adaptToBackground();
  }

  // ── Background colour adaptation ─────────────────────────────────────────

  function adaptToBackground() {
    const rect   = el.getBoundingClientRect();
    const midX   = rect.left + rect.width  / 2;
    const midY   = rect.top  + rect.height / 2;

    // Temporarily hide palette so elementFromPoint sees what's behind it
    el.style.visibility = 'hidden';
    const behind = document.elementFromPoint(midX, midY);
    el.style.visibility = '';

    const bg        = NoterUtils.getEffectiveBgColor(behind || document.body);
    const luminance = NoterUtils.getLuminance(bg);

    // Dark background → use light icon colours; light → dark icon colours
    isDark = luminance < 0.4;
    el.classList.toggle('noter-palette--dark-bg', isDark);
  }

  return { init, setPosition, getPosition };
})();
