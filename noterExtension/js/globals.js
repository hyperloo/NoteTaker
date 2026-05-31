/**
 * globals.js — Mutable runtime state for the current page session.
 *
 * Two normalized in-memory stores mirror browser storage:
 *   pagesIndex     — metadata for every saved page, keyed by pageId
 *   highlightStore — every highlight/note record, keyed by highlightId, with a pageId FK
 *
 * urlToPageId is a derived reverse-lookup built on load (not persisted).
 * highlights is kept as a flat array of the current page's records so that
 * modules that render per-page lists (sidebar, highlight restore) need no changes
 * to their iteration logic.
 *
 * eventQueue holds UI-side events that NoterBFF drains on each operation.
 */

const NoterState = {
  // ── UI toggles ─────────────────────────────────────────────────────────────
  isActive:      false,
  isSidebarOpen: false,
  activeTab:     'current',

  // ── Pending selection (while highlighter palette is open) ──────────────────
  pendingText:  null,
  pendingRange: null,
  editingId:    null,

  // ── Current page context ───────────────────────────────────────────────────
  currentUrl:    null,
  currentPageId: null,

  // ── Normalized in-memory stores (mirrors of browser storage) ──────────────
  /** { [pageId]: { id, url, title, lastAccessed, createdAt } } */
  pagesIndex: {},

  /** { [highlightId]: { id, pageId, text, note, type, color, createdAt, updatedAt, notFound } } */
  highlightStore: {},

  /** { [url]: pageId } — derived reverse lookup, rebuilt on load */
  urlToPageId: {},

  // ── Current page highlights array (kept in sync by NoterBFF) ──────────────
  /** Flat array of HighlightData records for the active URL — used by sidebar & highlight restore */
  highlights: [],

  // ── Event queue (in-memory only, never persisted) ─────────────────────────
  /**
   * Array of queued events:
   *   { id, type, noteId, pageId, payload, timestamp }
   * NoterBFF drains this on every mutation and on each sync tick.
   */
  eventQueue: [],

  // ── Per-session ────────────────────────────────────────────────────────────
  userId: null,

  drag: {
    active: false,
    startX: 0,
    startY: 0,
    elemX:  0,
    elemY:  0,
  },

  hoverTimer: null,

  // ── Sync state ─────────────────────────────────────────────────────────────
  lastSynced:     null,
  syncInProgress: false,
  isDirty:        false,
};
