/**
 * constants.js — Single source of truth for all magic strings, class names,
 * colors, storage keys, and configuration used across the extension.
 */

const NOTER_CONSTANTS = {

  CLASSES: {
    // Highlight marks injected into page DOM
    HIGHLIGHT:        'noter-hl',
    HIGHLIGHT_NOTE:   'noter-hl--note',
    HIGHLIGHT_TEMP:   'noter-hl--temp',

    // Floating button palette (toggle + listing)
    PALETTE:          'noter-palette',
    PALETTE_ACTIVE:   'noter-palette--active',
    TOGGLE_BTN:       'noter-palette__toggle',
    LISTING_BTN:      'noter-palette__listing',

    // Highlighter palette (appears on text selection)
    HL_PALETTE:       'noter-hl-palette',

    // Note input box
    NOTE_INPUT:       'noter-note-input',

    // Hover popup shown over existing highlights
    HOVER_POPUP:      'noter-hover-popup',

    // Sidebar
    SIDEBAR:          'noter-sidebar',
    SIDEBAR_OPEN:     'noter-sidebar--open',

    // Confirmation modal
    MODAL_OVERLAY:    'noter-modal-overlay',

    // Marker class added to every extension-owned element so event handlers
    // can distinguish extension DOM from page DOM
    NOTER_ELEMENT:    'noter-element',
  },

  TYPES: {
    HIGHLIGHT: 'highlight',
    NOTE:      'note',
  },

  STORAGE: {
    ALL_DATA:     'noter_all_data',     // legacy — kept for one-time migration
    PAGES_INDEX:  'noter_pages_index',  // { [pageId]: PageMetadata }
    HIGHLIGHTS:   'noter_highlights',   // { [highlightId]: HighlightData }
    PALETTE_POS:  'noter_palette_pos',
    USER_ID:      'noter_user_id',
  },

  EVENTS: {
    HIGHLIGHT_ADDED:   'HIGHLIGHT_ADDED',
    HIGHLIGHT_UPDATED: 'HIGHLIGHT_UPDATED',
    HIGHLIGHT_REMOVED: 'HIGHLIGHT_REMOVED',
    PAGE_REMOVED:      'PAGE_REMOVED',
  },

  // Stacking order — all values intentionally above any realistic page z-index
  Z: {
    HIGHLIGHT:   100,
    HOVER_POPUP: 10000,
    SIDEBAR:     99997,
    PALETTE:     99998,
    HL_PALETTE:  99999,
    MODAL:       100000,
  },

  // Character limits used in sidebar list items
  LIMITS: {
    TEXT: 100,
    NOTE: 180,
  },

  // Highlight color palette — first two are the type defaults (yellow / blue)
  COLORS: [
    { id: 'yellow', label: 'Yellow', dot: '#f5c400', bg: 'rgba(255,235,59,0.52)',  border: '#e6b800', bgHover: 'rgba(255,235,59,0.75)'  },
    { id: 'blue',   label: 'Blue',   dot: '#1976d2', bg: 'rgba(33,150,243,0.28)',  border: '#1976d2', bgHover: 'rgba(33,150,243,0.45)'  },
    { id: 'green',  label: 'Green',  dot: '#388e3c', bg: 'rgba(76,175,80,0.30)',   border: '#388e3c', bgHover: 'rgba(76,175,80,0.50)'   },
    { id: 'pink',   label: 'Pink',   dot: '#e91e63', bg: 'rgba(233,30,99,0.20)',   border: '#c2185b', bgHover: 'rgba(233,30,99,0.36)'   },
    { id: 'orange', label: 'Orange', dot: '#e65100', bg: 'rgba(255,152,0,0.35)',   border: '#e65100', bgHover: 'rgba(255,152,0,0.55)'   },
    { id: 'purple', label: 'Purple', dot: '#7b1fa2', bg: 'rgba(156,39,176,0.22)',  border: '#7b1fa2', bgHover: 'rgba(156,39,176,0.38)'  },
  ],

  TABS: {
    CURRENT: 'current',
    ALL:     'all',
  },

  // Fallback position for the button palette (right-aligned, near top)
  DEFAULT_PALETTE: {
    right: 24,
    top:   80,
  },
};
