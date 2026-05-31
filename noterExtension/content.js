/**
 * content.js — Extension entry point injected into every page.
 *
 * Orchestrates module initialization, loads persisted data via NoterStorage,
 * sets up the current-page context via NoterBFF, restores highlights, and
 * wires up global DOM event listeners.
 */

(function () {
  'use strict';

  if (window.__noterInitialized) return;
  window.__noterInitialized = true;

  // ── Bootstrap ─────────────────────────────────────────────────────────────

  async function init() {
    const url = window.location.href;

    // Load both normalized stores into NoterState (runs migration if needed)
    await NoterStorage.load();

    // Resolve current-page context and populate NoterState.highlights
    NoterBFF.init(url, document.title || url);

    // Resolve (or create) the per-installation user ID
    NoterState.userId = await NoterStorage.getOrCreateUserId();

    // Initialise UI shells (inject DOM elements)
    NoterButtonPalette.init();
    NoterSidebar.init();

    // Restore saved palette position for this URL
    const savedPos = await NoterStorage.getPalettePos(url);
    if (savedPos) NoterButtonPalette.setPosition(savedPos.x, savedPos.y);

    // Re-apply saved highlights in the page DOM
    await NoterHighlight.restoreHighlights(NoterState.highlights);

    // Adapt highlight colours to the page's background theme
    adaptToPageTheme();
    window.matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', adaptToPageTheme);

    // Wire global listeners after everything is mounted
    attachListeners();

    // Start periodic sync (30 s interval + tab-hide + beforeunload)
    NoterStorage.startSyncLoop();
  }

  /**
   * Reads the effective background luminance of the page and updates the
   * CSS custom properties that control highlight colours so they remain
   * visible on both light and dark-themed pages.
   */
  function adaptToPageTheme() {
    const bg  = NoterUtils.getEffectiveBgColor(document.body);
    const lum = NoterUtils.getLuminance(bg);
    const root = document.documentElement;

    if (lum < 0.25) {
      root.style.setProperty('--noter-hl-bg',            'rgba(255, 214, 0, 0.45)');
      root.style.setProperty('--noter-hl-border',         '#ffd600');
      root.style.setProperty('--noter-hl-bg-hover',       'rgba(255, 214, 0, 0.65)');
      root.style.setProperty('--noter-hl-note-bg',        'rgba(100, 181, 246, 0.42)');
      root.style.setProperty('--noter-hl-note-border',    '#64b5f6');
      root.style.setProperty('--noter-hl-note-bg-hover',  'rgba(100, 181, 246, 0.62)');
    } else {
      root.style.setProperty('--noter-hl-bg',            'rgba(255, 235, 59, 0.52)');
      root.style.setProperty('--noter-hl-border',         '#e6b800');
      root.style.setProperty('--noter-hl-bg-hover',       'rgba(255, 235, 59, 0.75)');
      root.style.setProperty('--noter-hl-note-bg',        'rgba(33, 150, 243, 0.28)');
      root.style.setProperty('--noter-hl-note-border',    '#1976d2');
      root.style.setProperty('--noter-hl-note-bg-hover',  'rgba(33, 150, 243, 0.45)');
    }
  }

  // ── Global event listeners ────────────────────────────────────────────────

  function attachListeners() {
    document.addEventListener('mouseup',  onMouseUp,  { passive: true });
    document.addEventListener('click',    onClick);
    document.addEventListener('keydown',  onKeyDown);
  }

  function onMouseUp(e) {
    if (!NoterState.isActive) return;
    if (NoterUtils.isNoterElement(e.target)) return;

    setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const text = selection.toString().trim();
      if (!text) return;

      const range = selection.getRangeAt(0);
      const rect  = range.getBoundingClientRect();
      if (!rect.width && !rect.height) return;

      NoterState.pendingText  = text;
      NoterState.pendingRange = range.cloneRange();

      NoterHighlighterPalette.show(rect);
    }, 10);
  }

  function onClick(e) {
    if (NoterUtils.isNoterElement(e.target)) return;

    NoterHighlighterPalette.hide();
    NoterState.pendingText  = null;
    NoterState.pendingRange = null;
    NoterState.editingId    = null;

    if (NoterState.isSidebarOpen) NoterSidebar.close();
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    NoterHighlighterPalette.hide();
    NoterState.pendingText  = null;
    NoterState.pendingRange = null;
    NoterState.editingId    = null;
    window.getSelection()?.removeAllRanges();
  }

  // ── Run ───────────────────────────────────────────────────────────────────

  init().catch(err => console.error('[Noter] Initialisation failed:', err));
})();
