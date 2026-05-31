# Noter Extension — File Documentation

## Overview

The extension is structured as a set of small, single-responsibility modules
loaded as content scripts. Each module exposes a single namespace object.
`content.js` is the orchestrator that initialises everything.

---

## File Reference

### `manifest.json`
Declares the extension metadata for Chrome/Edge (Manifest V3) and Firefox
(MV3 via `browser_specific_settings.gecko`).

Key fields:
- `permissions: ["storage"]` — read/write chrome.storage.local
- `host_permissions: ["<all_urls>"]` — inject into every page
- `content_scripts` — ordered list of JS/CSS files injected at `document_idle`
- `background.service_worker` — minimal background script

---

### `background.js`
Minimal MV3 service worker. Handles the `onInstalled` lifecycle event and
exposes a `PING/PONG` message channel for future cross-tab communication.

Public surface: none (internal only).

---

### `js/constants.js`

**Namespace:** `NOTER_CONSTANTS`

Single source of truth. All magic strings live here. No module should
hard-code class names, storage keys, or z-index values.

| Property group | Purpose |
|----------------|---------|
| `CLASSES`      | CSS class names for every extension element |
| `TYPES`        | Highlight type literals (`'highlight'`, `'note'`) |
| `STORAGE`      | `chrome.storage.local` key names |
| `Z`            | z-index values, layered above any realistic page |
| `LIMITS`       | Max character counts used in sidebar truncation |
| `TABS`         | Sidebar tab identifiers |
| `DEFAULT_PALETTE` | Fallback position for the button palette |

---

### `js/globals.js`

**Namespace:** `NoterState`

Mutable runtime state shared across all modules. Flat object — no nested
getters or setters — so any module can read the full app state without coupling.

| Field | Type | Description |
|-------|------|-------------|
| `isActive` | boolean | Whether highlighting mode is on |
| `isSidebarOpen` | boolean | Whether the sidebar panel is visible |
| `highlights` | array | Highlight records for the current page |
| `allData` | object | Full data store keyed by URL |
| `pendingText` | string\|null | Text of the in-progress selection |
| `pendingRange` | Range\|null | Cloned DOM Range of the in-progress selection |
| `editingId` | string\|null | ID of the highlight currently being edited |
| `activeTab` | string | Which sidebar tab is active |
| `drag` | object | Drag-tracking state for the button palette |
| `hoverTimer` | number\|null | Debounce timer ID for hover popup |

---

### `js/utils.js`

**Namespace:** `NoterUtils`

Pure utility functions. No side effects, no DOM access.

| Function | Description |
|----------|-------------|
| `generateId()` | Collision-safe ID using timestamp + random base-36 |
| `trimText(text, limit)` | Truncate with `…` suffix |
| `escapeHtml(str)` | XSS-safe HTML encoding for `innerHTML` use |
| `formatDate(ts)` | Relative date string ("2h ago", "3d ago", …) |
| `getEffectiveBgColor(el)` | Walk ancestors to find a non-transparent background |
| `getLuminance(rgbStr)` | W3C relative luminance (0–1) from an `rgb(…)` string |
| `isNoterElement(el)` | True if `el` or any ancestor carries `.noter-element` |
| `copyToClipboard(text)` | `navigator.clipboard` with `execCommand` fallback |
| `buildExportText(title, url, highlights)` | Formats all highlights as a human-readable markdown export |

---

### `js/storage.js`

**Namespace:** `NoterStorage`

Thin, Promise-based wrapper around `chrome.storage.local`. Also keeps
`NoterState.highlights` and `NoterState.allData` in sync after every write
so callers don't need to re-load.

Data model stored under `noter_all_data`:
```json
{
  "https://example.com/article": {
    "title": "Page Title",
    "lastAccessed": 1716000000000,
    "highlights": [
      {
        "id": "n-abc123",
        "text": "selected text",
        "note": "optional note",
        "type": "highlight | note",
        "createdAt": 1716000000000
      }
    ]
  }
}
```

| Method | Description |
|--------|-------------|
| `load()` | Return the full data store |
| `save(allData)` | Overwrite the full data store |
| `getPage(url)` | Return one page's data or null |
| `savePage(url, data)` | Write one page's data |
| `removePage(url)` | Delete a page and its palette position |
| `touchPage(url)` | Update `lastAccessed` without touching highlights |
| `addHighlight(url, h)` | Append a highlight, create the page record if new |
| `updateHighlight(url, id, updates)` | Patch highlight fields by ID |
| `removeHighlight(url, id)` | Delete a highlight; removes page record if empty |
| `getPalettePos(url)` | Return saved `{x, y}` for the button palette |
| `savePalettePos(url, pos)` | Persist button palette position |

---

### `js/position.js`

**Namespace:** `NoterPosition`

Calculates where floating elements should appear relative to a selection rect
or highlight mark.

Placement rule (from requirements): if the anchor is in the **top half** of
the viewport → place popup **below**; if in the **bottom half** → place **above**.

| Function | Description |
|----------|-------------|
| `getPlacement(anchorRect)` | Returns `'above'` or `'below'` |
| `apply(el, anchor, placement)` | Sets `el.style.top/left` aligned to `anchor`, clamped to viewport |
| `applyFixed(el, right, top)` | Sets right-edge–anchored fixed position for the button palette |

---

### `js/highlight.js`

**Namespace:** `NoterHighlight`

The core highlighting engine. Does not touch storage — that is the caller's
responsibility.

**Text-finding algorithm:**
1. Walk all visible text nodes with `TreeWalker`, skipping `script`/`style`/
   extension elements.
2. Concatenate them into a single string, tracking each node's start offset.
3. `String.prototype.indexOf` locates the first occurrence.
4. Map the match range back to the overlapping text-node segments.
5. `parent.replaceChild(fragment, node)` wraps each segment in a `<mark>`.

| Function | Description |
|----------|-------------|
| `applyFromSelection(type, note)` | Wrap the current pending selection; returns highlight data object |
| `restoreHighlights(highlights)` | Re-apply all saved highlights on page load; marks `notFound` on misses |
| `removeFromDOM(id)` | Unwrap all marks for a given ID and normalize text nodes |
| `updateMarkNote(id, note)` | Set `data-noter-note` on all marks for an ID |
| `updateMarkType(id, type)` | Toggle note CSS class on marks |
| `hideHoverPopup()` | Remove the current hover popup from DOM |
| `attachHoverListeners(mark)` | Wire `mouseenter`/`mouseleave` to the hover popup logic |

**Hover popup behaviour:** Shows after 200 ms of hover. Delays hide by 150 ms
so the cursor can move from the mark onto the popup without it vanishing.

---

### `js/ui.js`

**Namespace:** `NoterUI`

Shared UI primitives.

**Icons:** Inline SVG strings for `toggle`, `list`, `highlight`, `note`,
`trash`, `edit`, `close`, `copy`, `search`, `external`, `check`. Accessed via
`NoterUI.icon('name')`.

| Function | Description |
|----------|-------------|
| `icon(name)` | Returns raw SVG string for a named icon |
| `confirm(message, onConfirm)` | Renders a modal overlay with Cancel / Delete buttons |
| `toast(message, duration)` | Displays a bottom-centre toast notification |

---

### `js/highlighterPalette.js`

**Namespace:** `NoterHighlighterPalette`

The floating palette that appears when the user finishes a text selection
(while highlighting mode is active). Also manages the note-input box.

**Flow:**
1. `show(selectionRect)` — renders "Highlight" + "Make Note" buttons near the selection.
2. Clicking **Highlight** → `applyFromSelection('highlight')` → `NoterStorage.addHighlight`.
3. Clicking **Make Note** → `showNoteInput(anchor)` — replaces the palette with a textarea.
4. Clicking **Save** (new) → `applyFromSelection('note', text)` → `NoterStorage.addHighlight`.
5. Clicking **Update** (edit) → `NoterStorage.updateHighlight` + `updateMarkNote`.
6. `hide()` removes both the palette and the note input.

Positioning follows `NoterPosition.getPlacement`. Child order inside the note
input is rearranged so buttons appear on the same side as the mark, per spec.

| Function | Description |
|----------|-------------|
| `show(rect)` | Show highlight/note action buttons near a selection |
| `hide()` | Remove palette and note input |
| `showNoteInput(anchor, existingNote)` | Show the textarea box (also used by the edit flow) |
| `hideNoteInput()` | Remove only the note input |

---

### `js/buttonPalette.js`

**Namespace:** `NoterButtonPalette`

The persistent floating toolbar with Toggle and Listing buttons.

**Draggable logic:**
- `mousedown` on the palette background starts drag.
- `mousemove` updates `left/top` (clamps to viewport).
- `mouseup` persists position via `NoterStorage.savePalettePos`.

**Background adaptation:**
- Temporarily hides self, calls `document.elementFromPoint` at its centre.
- Walks ancestors for the first non-transparent background.
- Computes W3C luminance; dark backgrounds add `.noter-palette--dark-bg`.

| Function | Description |
|----------|-------------|
| `init()` | Inject DOM, wire events, apply default/saved position |
| `setPosition(x, y)` | Programmatically move the palette |
| `getPosition()` | Return current `{x, y}` in page coordinates |

---

### `js/sidebar.js`

**Namespace:** `NoterSidebar`

The full-height right-side panel.

**Current Page tab:**
- Stats bar (highlight count, note count).
- Searchable list of highlights sorted by insertion order.
- Per-item delete (removes from DOM + storage).
- Click item → `scrollIntoView` the corresponding mark.
- Copy-all button → `NoterUtils.buildExportText` → clipboard.

**All Pages tab:**
- Pages sorted by `lastAccessed` descending.
- Search across page titles.
- Click page body → `window.open` to that URL.
- Bin icon → modal confirm → `NoterStorage.removePage`.

Sidebar closes when the user clicks outside any extension element (handled in
`content.js`'s global click listener).

| Function | Description |
|----------|-------------|
| `init()` | Inject DOM, wire events |
| `open()` | Slide in and render both tabs |
| `close()` | Slide out |
| `refreshCurrentPage()` | Re-render stats + highlight list (called after any mutation) |
| `refreshAllPages()` | Re-render page list |

---

### `content.js`

Entry point. Runs inside an IIFE so it cannot pollute the page's global scope.
A `window.__noterInitialized` guard prevents double-init.

**Initialisation sequence:**
1. Load `NoterState.allData` from `chrome.storage.local`.
2. Populate `NoterState.highlights` for the current URL.
3. `NoterButtonPalette.init()` → `NoterSidebar.init()` (inject DOM).
4. Restore saved palette position.
5. `NoterHighlight.restoreHighlights()` — re-wrap saved text in DOM.
6. `NoterStorage.touchPage()` — update last-accessed timestamp.
7. Attach three global listeners: `mouseup`, `click`, `keydown`.

**Global listeners:**
- `mouseup` — captures selection, stores in `NoterState.pendingText/Range`,
  shows `NoterHighlighterPalette`.
- `click` — if target is not a noter element: dismiss palette, clear pending
  state, close sidebar.
- `keydown` (Escape) — dismiss palette, clear pending state.

---

### `css/noter.css`

Single CSS file for all extension UI. Uses `--noter-*` custom properties
defined on `:root`. Every extension element carries `.noter-element` which
applies a CSS reset (`box-sizing`, `font-family`, `line-height`).

Layer stacking (z-index, low → high):
```
Highlight marks        100
Hover popup          10 000
Sidebar              99 997
Button palette       99 998
Highlighter palette  99 999
Modal overlay       100 000
Toast               100 001
```
