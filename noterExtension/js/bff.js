/**
 * bff.js — Backend for Frontend: the single interface between the extension UI
 * and browser storage.
 *
 * All mutations to pagesIndex and highlightStore MUST go through NoterBFF so
 * that both data structures stay consistent and the event queue is properly
 * drained.
 *
 * How the event queue works:
 *   1. Every public mutation method enqueues an event:
 *        { id, type, noteId, pageId, payload, timestamp }
 *   2. processQueue() is called immediately after enqueue.
 *   3. processQueue() groups queued events by noteId (or `page:{pageId}` for
 *      page-level events), picks the LATEST event per group (highest timestamp),
 *      and applies it — consuming ALL events in the group regardless of order.
 *   4. After applying, it refreshes NoterState.highlights (current page array)
 *      and marks storage dirty so the next sync tick flushes the changes.
 *
 * Design intent:
 *   The queue makes this layer API-shape-ready: when a real backend exists,
 *   processQueue() can batch-send events to the server instead of (or in
 *   addition to) writing locally.
 */

const NoterBFF = (() => {

  const EV = NOTER_CONSTANTS.EVENTS;

  // ── Event queue ───────────────────────────────────────────────────────────

  function _enqueue(type, noteId, pageId, payload) {
    NoterState.eventQueue.push({
      id:        NoterUtils.generateId(),
      type,
      noteId,    // null for PAGE_REMOVED
      pageId,
      payload,
      timestamp: Date.now(),
    });
  }

  /**
   * Drain the event queue.
   *
   * Groups all pending events by key:
   *   • highlight events → keyed by noteId
   *   • page events      → keyed by "page:{pageId}"
   *
   * For each key, selects the event with the highest timestamp and applies
   * it; all other events in the group are silently consumed.
   */
  function processQueue() {
    if (NoterState.eventQueue.length === 0) return;

    const queue = NoterState.eventQueue.splice(0); // consume all

    // Group by key
    const groups = new Map();
    for (const event of queue) {
      const key = event.noteId != null ? event.noteId : `page:${event.pageId}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    }

    // Apply the latest event per group
    for (const events of groups.values()) {
      const latest = events.reduce((a, b) => (a.timestamp >= b.timestamp ? a : b));
      _applyEvent(latest);
    }

    _refreshCurrentHighlights();
    NoterStorage.markDirty();
  }

  // ── Event application ─────────────────────────────────────────────────────

  function _applyEvent(event) {
    switch (event.type) {

      case EV.HIGHLIGHT_ADDED: {
        const { _pageUrl, _pageTitle, ...highlightData } = event.payload;
        _ensurePage(event.pageId, _pageUrl, _pageTitle);
        NoterState.highlightStore[event.noteId] = {
          ...highlightData,
          id:     event.noteId,
          pageId: event.pageId,
        };
        _touchPage(event.pageId);
        break;
      }

      case EV.HIGHLIGHT_UPDATED: {
        const h = NoterState.highlightStore[event.noteId];
        if (h) {
          Object.assign(h, event.payload, { updatedAt: event.timestamp });
          _touchPage(event.pageId);
        }
        break;
      }

      case EV.HIGHLIGHT_REMOVED: {
        delete NoterState.highlightStore[event.noteId];
        _touchPage(event.pageId);
        _cleanupPageIfEmpty(event.pageId);
        break;
      }

      case EV.PAGE_REMOVED: {
        // Remove all highlights belonging to this page
        for (const [hId, h] of Object.entries(NoterState.highlightStore)) {
          if (h.pageId === event.pageId) delete NoterState.highlightStore[hId];
        }
        const page = NoterState.pagesIndex[event.pageId];
        if (page) delete NoterState.urlToPageId[page.url];
        delete NoterState.pagesIndex[event.pageId];
        break;
      }
    }
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  function _ensurePage(pageId, url, title) {
    if (NoterState.pagesIndex[pageId]) return;
    const now = Date.now();
    NoterState.pagesIndex[pageId] = { id: pageId, url, title: title || url, lastAccessed: now, createdAt: now };
    NoterState.urlToPageId[url]   = pageId;
  }

  function _touchPage(pageId) {
    if (NoterState.pagesIndex[pageId]) {
      NoterState.pagesIndex[pageId].lastAccessed = Date.now();
    }
  }

  function _cleanupPageIfEmpty(pageId) {
    const hasHighlights = Object.values(NoterState.highlightStore)
      .some(h => h.pageId === pageId);
    if (!hasHighlights) {
      const page = NoterState.pagesIndex[pageId];
      if (page) delete NoterState.urlToPageId[page.url];
      delete NoterState.pagesIndex[pageId];
    }
  }

  /** Rebuild NoterState.highlights for the active page (used by sidebar + highlight restore). */
  function _refreshCurrentHighlights() {
    if (!NoterState.currentPageId) {
      NoterState.highlights = [];
      return;
    }
    NoterState.highlights = Object.values(NoterState.highlightStore)
      .filter(h => h.pageId === NoterState.currentPageId);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /**
   * Initialise BFF for the current page: resolves (or creates) the pageId,
   * sets NoterState.currentPageId, and populates the current highlights array.
   * Call once from content.js after NoterStorage.load().
   */
  function init(url, title) {
    NoterState.currentUrl = url;
    NoterState.currentPageId = NoterState.urlToPageId[url] || null;
    _refreshCurrentHighlights();

    // Touch lastAccessed without adding to the queue — this is a read-side op
    if (NoterState.currentPageId) _touchPage(NoterState.currentPageId);
    if (NoterState.currentPageId) NoterStorage.markDirty();
  }

  /**
   * Resolve an existing pageId for a URL, or create a new page record.
   * Returns the pageId.
   */
  function getOrCreatePage(url, title) {
    if (NoterState.urlToPageId[url]) return NoterState.urlToPageId[url];
    const pageId = 'p-' + NoterUtils.generateId();
    _ensurePage(pageId, url, title || url);
    NoterStorage.markDirty();
    return pageId;
  }

  /**
   * Enqueue a HIGHLIGHT_ADDED event and process immediately.
   * highlight — the object returned by NoterHighlight.applyFromSelection / confirmTempHighlight
   */
  function addHighlight(url, highlight) {
    const title  = document.title || url;
    const pageId = getOrCreatePage(url, title);

    // Ensure currentPageId is set if this is the first highlight on the current URL
    if (url === NoterState.currentUrl && !NoterState.currentPageId) {
      NoterState.currentPageId = pageId;
    }

    _enqueue(EV.HIGHLIGHT_ADDED, highlight.id, pageId, {
      ...highlight,
      _pageUrl:   url,
      _pageTitle: title,
    });
    processQueue();
  }

  /**
   * Enqueue a HIGHLIGHT_UPDATED event and process immediately.
   * updates — partial object (e.g. { note }, { color }, { type })
   */
  function updateHighlight(noteId, updates) {
    const h = NoterState.highlightStore[noteId];
    if (!h) return;
    _enqueue(EV.HIGHLIGHT_UPDATED, noteId, h.pageId, updates);
    processQueue();
  }

  /**
   * Enqueue a HIGHLIGHT_REMOVED event and process immediately.
   */
  function removeHighlight(noteId) {
    const h = NoterState.highlightStore[noteId];
    if (!h) return;
    _enqueue(EV.HIGHLIGHT_REMOVED, noteId, h.pageId, {});
    processQueue();
  }

  /**
   * Enqueue a PAGE_REMOVED event and process immediately.
   * Removes all highlights for the page and the page record itself.
   */
  function removePage(url) {
    const pageId = NoterState.urlToPageId[url];
    if (!pageId) return;
    _enqueue(EV.PAGE_REMOVED, null, pageId, { url });
    processQueue();

    // If the removed page is the current one, clear local context
    if (url === NoterState.currentUrl) {
      NoterState.currentPageId = null;
    }
  }

  return {
    init,
    getOrCreatePage,
    addHighlight,
    updateHighlight,
    removeHighlight,
    removePage,
    processQueue,
  };
})();
