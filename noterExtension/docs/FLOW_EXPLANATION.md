# Noter Extension — Developer Flow Explanation

This document explains exactly how browser extension events wire together and
how data flows through the system from a user action to a persisted highlight.

---

## 1. How Web Extensions Work (Primer)

A Chrome/Firefox extension has three execution environments:

| Environment | Runs in | Access to |
|-------------|---------|-----------|
| **Service Worker** (`background.js`) | Dedicated worker | `chrome.*` APIs, no DOM |
| **Content Script** (our JS files) | Page's renderer, isolated JS scope | Page DOM + limited `chrome.*` APIs |
| **Extension Page** (popup, options) | Separate renderer | `chrome.*` APIs, no page DOM |

Content scripts share the page's DOM but have their own JavaScript scope —
they cannot access `window.myGlobalVar` set by the page and vice versa.
They communicate with the service worker via `chrome.runtime.sendMessage`.

In Noter, all logic runs in content scripts. The service worker is minimal
because we don't need cross-tab coordination or background timers (yet).

---

## 2. Extension Load Flow

```
Browser navigates to a page
        │
        ▼
document_idle fires  ──────────────────────────────────┐
        │                                               │
        ▼                                               │
Content scripts injected in order:                     │
  js/constants.js   → NOTER_CONSTANTS                  │
  js/globals.js     → NoterState                       │
  js/utils.js       → NoterUtils                       │
  js/storage.js     → NoterStorage                     │
  js/position.js    → NoterPosition                    │
  js/highlight.js   → NoterHighlight                   │
  js/ui.js          → NoterUI                          │
  js/highlighterPalette.js → NoterHighlighterPalette   │
  js/buttonPalette.js  → NoterButtonPalette            │
  js/sidebar.js     → NoterSidebar                     │
  content.js        → init()   ◄─────────────────────┘
        │
        ▼
  chrome.storage.local.get('noter_all_data')
        │  response (async)
        ▼
  NoterState.allData   ← all saved pages
  NoterState.highlights ← current URL's highlights
        │
        ├── NoterButtonPalette.init()  → inject palette DOM
        ├── NoterSidebar.init()        → inject sidebar DOM
        ├── restore saved palette position from storage
        ├── NoterHighlight.restoreHighlights() → re-wrap text nodes
        └── attachListeners()          → mouseup, click, keydown
```

`document_idle` means the HTML is parsed and the initial DOM is ready —
equivalent to `DOMContentLoaded` plus deferred scripts.

---

## 3. User Highlights Text (Happy Path)

```
User selects text on page
        │
        ▼
mouseup event fires on document
        │
        ├─ NoterState.isActive === false? → STOP (mode is off)
        │
        ├─ e.target is a noter element?  → STOP (clicked own UI)
        │
        ▼  (setTimeout 10ms — let browser finalise selection)
window.getSelection()
        │
        ├─ empty or whitespace?          → STOP
        │
        ▼
NoterState.pendingText  = selection.toString()
NoterState.pendingRange = range.cloneRange()   ← snapshot before deselect
        │
        ▼
NoterHighlighterPalette.show(selectionRect)
  └─ NoterPosition.getPlacement(rect)  → 'above' | 'below'
  └─ Injects <div class="noter-hl-palette"> with Highlight + Make Note btns
  └─ NoterPosition.apply(el, rect, placement)
```

### 3a. User clicks "Highlight"

```
NoterHighlighterPalette.applyHighlight()
        │
        ▼
NoterHighlight.applyFromSelection('highlight', '')
  ├─ segmentsFromRange(pendingRange)
  │    └─ TreeWalker over commonAncestorContainer
  │    └─ returns [{node, start, end}, ...]
  ├─ wrapSegments(segments, id, 'highlight')
  │    └─ for each segment: split text node, insert <mark>
  ├─ clears pendingText + pendingRange
  └─ returns highlight object { id, text, note, type, createdAt }
        │
        ▼
NoterStorage.addHighlight(url, highlightObj)
  ├─ load() → current allData
  ├─ push to allData[url].highlights
  ├─ chrome.storage.local.set(...)
  └─ sync NoterState.highlights + allData
        │
        ▼
NoterSidebar.refreshCurrentPage()  → re-render list
```

### 3b. User clicks "Make Note"

```
openNoteInput(selectionRect)
  └─ NoterHighlighterPalette.showNoteInput(rect, '')
       ├─ Build <div class="noter-note-input"> with textarea + Save + Cancel
       ├─ NoterPosition.getPlacement + apply
       └─ arrangeNoteInputChildren → reorder per spec placement rule
              │
              ▼
        User types note → clicks Save
              │
              ▼
        handleSave(note)
          ├─ NoterHighlight.applyFromSelection('note', note)
          ├─ NoterStorage.addHighlight(url, h)
          └─ NoterSidebar.refreshCurrentPage()
```

---

## 4. Page Reload — Restoring Saved Highlights

```
init() calls NoterHighlight.restoreHighlights(highlights)
        │
        for each highlight h:
        │
        ▼
  collectTextNodes(document.body)
    └─ TreeWalker → all visible text nodes, concatenated into fullText
        │
        ▼
  fullText.indexOf(h.text)   → matchIndex
        │
        ├─ === -1 ?  → h.notFound = true  (shown as ⚠ in sidebar)
        │
        ▼
  Map match range [matchIndex, matchIndex+len] back to node segments
        │
        ▼
  wrapSegments(segments, h.id, h.type)
    └─ replaceChild(fragment, textNode) for each segment
        │
        ▼
  Multiple occurrences: indexOf finds the FIRST one (per spec)
```

---

## 5. Hover Popup on Existing Highlight

```
User moves mouse over <mark class="noter-hl">
        │
        ▼
mouseenter → clearTimeout, setTimeout(showHoverPopup, 200ms)
        │      (debounce prevents flicker on quick passes)
        ▼
showHoverPopup(mark)
  ├─ build popup: Unhighlight btn [+ Edit btn if type='note'] [+ note text]
  ├─ NoterPosition.getPlacement(mark.getBoundingClientRect())
  ├─ arrangePopupChildren(popup, placement)  → order per spec
  └─ append to document.body
        │
User moves mouse off mark
        │
        ▼
mouseleave → setTimeout(hide, 150ms)
  check: e.relatedTarget?.closest('.noter-hover-popup')
  └─ if moved to popup → cancel hide (user is reading/clicking popup)
  └─ otherwise → remove popup from DOM
```

### Unhighlight action

```
User clicks Unhighlight in popup
        │
        ▼
NoterHighlight.removeFromDOM(id)
  └─ querySelectorAll('[data-noter-id="id"]')
  └─ unwrap each mark → insertBefore children, remove mark
  └─ parentNode.normalize()  → merge adjacent text nodes
        │
        ▼
NoterStorage.removeHighlight(url, id)
  └─ if highlight array becomes empty → delete page record entirely
        │
        ▼
NoterSidebar.refreshCurrentPage()
```

---

## 6. Sidebar — Open / Data Flow

```
User clicks Listing button (noter-palette__listing)
        │
        ▼
NoterSidebar.open()
  ├─ el.classList.add('noter-sidebar--open')  → CSS slide-in
  ├─ renderStats()     → count highlights vs notes
  ├─ renderHighlightList('')  → map NoterState.highlights to list items
  └─ renderAllPagesList('')   → map NoterState.allData to page items
```

Click outside closes via the global `click` handler in `content.js`:
```
onClick(e)
  ├─ isNoterElement(e.target)?  → STOP
  └─ NoterSidebar.close()       → removes CSS class
```

---

## 7. All Pages — Delete Page

```
User clicks bin on a page item
        │
        ▼
NoterUI.confirm('Delete X highlights from "Title"?', callback)
  └─ Injects modal overlay → user clicks Delete
        │
        ▼
handleDeletePage(url)
  ├─ if url === current URL:
  │    NoterState.highlights.forEach → NoterHighlight.removeFromDOM(id)
  │    NoterState.highlights = []
  ├─ NoterStorage.removePage(url)
  │    └─ delete allData[url]
  │    └─ delete palette position for url
  ├─ reload NoterState.allData from storage
  └─ refreshAllPages() + refreshCurrentPage() if needed
```

---

## 8. Button Palette — Drag & Position Persistence

```
User mousedown on palette background (not a button)
        │
        ▼
NoterState.drag = { active: true, startX, startY, elemX, elemY }
document.addEventListener('mousemove', onMouseMove)
document.addEventListener('mouseup', onMouseUp)
        │
        ▼  (on each mousemove)
dx = e.clientX - drag.startX
dy = e.clientY - drag.startY
newX = clamp(drag.elemX + dx, 0, viewportW - paletteW)
newY = clamp(drag.elemY + dy, 0, viewportH - paletteH)
el.style.left = newX + 'px'
el.style.top  = newY + 'px'
        │
        ▼  (on mouseup)
NoterStorage.savePalettePos(url, { x, y })
  └─ chrome.storage.local.set({ noter_palette_pos: { [url]: {x,y} } })
adaptToBackground()
  └─ measure luminance behind palette → toggle .noter-palette--dark-bg
```

On next page visit, `init()` calls `getPalettePos(url)` and
`NoterButtonPalette.setPosition(x, y)` to restore the position.

---

## 9. Storage Layer — chrome.storage.local

```
NoterStorage wraps two keys:

noter_all_data:
{
  "https://example.com/page": {
    title: "Page Title",
    lastAccessed: 1716000000000,
    highlights: [
      { id, text, note, type, createdAt }
    ]
  }
}

noter_palette_pos:
{
  "https://example.com/page": { x: 120, y: 80 }
}
```

All reads go through `chrome.storage.local.get` (async); all writes through
`chrome.storage.local.set` (async). NoterStorage keeps `NoterState.highlights`
and `NoterState.allData` in sync after every write so other modules don't need
to re-fetch.

---

## 10. Cross-Browser Compatibility Notes

| Feature | Chrome/Edge | Firefox |
|---------|-------------|---------|
| Manifest V3 | Native | Since Firefox 109 |
| `chrome.*` namespace | Native | `chrome.*` aliased to `browser.*` in FF |
| `chrome.storage.local` | Quota: 5 MB | Same API, same quota |
| `TreeWalker` | Supported | Supported |
| `Range.cloneRange()` | Supported | Supported |
| `element.closest()` | Supported | Supported |
| `navigator.clipboard` | Requires HTTPS or localhost | Same |
| CSS `backdrop-filter` | Supported | Supported since FF 103 |
| CSS `animation` | Supported | Supported |

Firefox polyfills `chrome.*` automatically for MV3 extensions, so no adapter
is needed.

---

## 11. Security Considerations

- All user-provided text (highlight text, notes, page titles) is sanitised
  through `NoterUtils.escapeHtml` before being set as `innerHTML`.
- `textContent` is used whenever possible (immune to injection by design).
- The content script scope is isolated from the page's JS — the page cannot
  read or tamper with `NoterState` or `chrome.storage`.
- No external network requests are made. All data stays local unless the user
  explicitly uses a future cloud-sync feature.
