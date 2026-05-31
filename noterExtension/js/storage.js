/**
 * storage.js — Low-level browser storage I/O for the Noter extension.
 *
 * Responsibilities:
 *  • Load the two normalized stores (pagesIndex + highlightStore) from
 *    chrome.storage.local into NoterState on page init.
 *  • One-time migration from the legacy noter_all_data flat format.
 *  • Periodic dirty-flag sync: flush both stores to storage every 30 s,
 *    on tab hide, and on beforeunload.
 *  • Palette position and user-ID helpers (their own storage keys).
 *
 * Everything above the storage layer (mutations, event processing) lives in
 * NoterBFF — NoterStorage is intentionally a pure I/O module.
 *
 * Storage keys:
 *   noter_pages_index  → { [pageId]: { id, url, title, lastAccessed, createdAt } }
 *   noter_highlights   → { [highlightId]: { id, pageId, ...rest } }
 *   noter_all_data     → legacy flat format (read once for migration, then ignored)
 *   noter_palette_pos  → { [url]: { x, y } }
 *   noter_user_id      → string
 */

const NoterStorage = (() => {

  const { ALL_DATA, PAGES_INDEX, HIGHLIGHTS, PALETTE_POS, USER_ID } = NOTER_CONSTANTS.STORAGE;

  // ── Cross-browser storage shim ───────────────────────────────────────────
  const _store = (() => {
    if (typeof browser !== 'undefined' && browser?.storage?.local) {
      return {
        get: (keys) => browser.storage.local.get(keys),
        set: (obj)  => browser.storage.local.set(obj),
      };
    }
    return {
      get: (keys) => new Promise(resolve => chrome.storage.local.get(keys, resolve)),
      set: (obj)  => new Promise((resolve, reject) => {
        chrome.storage.local.set(obj, () => {
          if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
          else resolve();
        });
      }),
    };
  })();

  function _get(keys) { return _store.get(keys); }
  function _set(obj)  { return _store.set(obj);  }

  // ── One-time migration from legacy noter_all_data ─────────────────────────

  /**
   * Convert the old { [url]: { title, lastAccessed, highlights[] } } format
   * into the two normalized stores and write them to storage.
   */
  async function _migrate(allData) {
    const pagesIndex    = {};
    const highlightStore = {};

    for (const [url, page] of Object.entries(allData)) {
      const pageId = 'p-' + NoterUtils.generateId();
      pagesIndex[pageId] = {
        id:           pageId,
        url,
        title:        page.title || url,
        lastAccessed: page.lastAccessed || Date.now(),
        createdAt:    page.lastAccessed || Date.now(),
      };

      for (const h of (page.highlights || [])) {
        highlightStore[h.id] = { ...h, pageId };
      }
    }

    await _set({ [PAGES_INDEX]: pagesIndex, [HIGHLIGHTS]: highlightStore });
    return { pagesIndex, highlightStore };
  }

  // ── Initial full load (called once on page init) ─────────────────────────

  /**
   * Load both normalized stores into NoterState.
   * Runs migration automatically if only legacy data is present.
   * Builds the urlToPageId reverse-lookup index after loading.
   */
  async function load() {
    const result = await _get([PAGES_INDEX, HIGHLIGHTS, ALL_DATA]);

    let pagesIndex    = result[PAGES_INDEX] || null;
    let highlightStore = result[HIGHLIGHTS]  || null;

    // One-time migration: legacy data exists but new format does not yet
    if (!pagesIndex && result[ALL_DATA] && Object.keys(result[ALL_DATA]).length > 0) {
      ({ pagesIndex, highlightStore } = await _migrate(result[ALL_DATA]));
    }

    NoterState.pagesIndex    = pagesIndex    || {};
    NoterState.highlightStore = highlightStore || {};

    // Rebuild derived reverse-lookup
    NoterState.urlToPageId = {};
    for (const [pageId, page] of Object.entries(NoterState.pagesIndex)) {
      NoterState.urlToPageId[page.url] = pageId;
    }
  }

  // ── Dirty flag (public so BFF can set it) ─────────────────────────────────

  function markDirty() {
    NoterState.isDirty = true;
  }

  // ── Sync engine ──────────────────────────────────────────────────────────

  /**
   * Flush both normalized stores to chrome.storage.local if state is dirty.
   * Skips silently if a sync is already in progress.
   */
  async function syncNow() {
    if (!NoterState.isDirty || NoterState.syncInProgress) return;

    NoterState.syncInProgress = true;
    NoterState.isDirty = false;

    try {
      await _set({
        [PAGES_INDEX]: NoterState.pagesIndex,
        [HIGHLIGHTS]:  NoterState.highlightStore,
      });
      NoterState.lastSynced = Date.now();
    } catch (err) {
      NoterState.isDirty = true;
      console.error('[Noter] Sync failed:', err);
    } finally {
      NoterState.syncInProgress = false;
    }
  }

  /**
   * Start the background sync loop.
   *  • Runs syncNow every 30 seconds.
   *  • Flushes on tab hide (covers most close/switch scenarios).
   *  • Best-effort fire-and-forget on beforeunload.
   */
  function startSyncLoop() {
    setInterval(syncNow, 30_000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') syncNow();
    });

    window.addEventListener('beforeunload', () => {
      if (NoterState.isDirty) {
        _store.set({
          [PAGES_INDEX]: NoterState.pagesIndex,
          [HIGHLIGHTS]:  NoterState.highlightStore,
        });
      }
    });
  }

  // ── Palette position (own storage key — always written immediately) ───────

  async function getPalettePos(url) {
    const result    = await _get([PALETTE_POS]);
    const positions = result[PALETTE_POS] || {};
    return positions[url] || null;
  }

  async function savePalettePos(url, pos) {
    const result    = await _get([PALETTE_POS]);
    const positions = result[PALETTE_POS] || {};
    positions[url]  = pos;
    await _set({ [PALETTE_POS]: positions });
  }

  // ── User identity ────────────────────────────────────────────────────────

  async function getOrCreateUserId() {
    const result = await _get([USER_ID]);
    if (result[USER_ID]) return result[USER_ID];
    const id = 'u-' + Date.now().toString(36) + '-'
             + Math.random().toString(36).slice(2, 9) + '-'
             + Math.random().toString(36).slice(2, 9);
    await _set({ [USER_ID]: id });
    return id;
  }

  return {
    load,
    markDirty,
    syncNow,
    startSyncLoop,
    getPalettePos,
    savePalettePos,
    getOrCreateUserId,
  };
})();
