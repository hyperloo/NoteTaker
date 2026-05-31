/**
 * highlight.js — Core highlighting engine.
 *
 * Responsibilities:
 *  1. Wrapping a live selection range with <mark> elements.
 *  2. Re-finding saved highlight text in the page on load and wrapping it.
 *  3. Removing highlight marks from the DOM.
 *  4. Attaching hover interactions to marks.
 */

const NoterHighlight = (() => {

  const C = NOTER_CONSTANTS.CLASSES;

  // ── Text-node traversal helpers ──────────────────────────────────────────

  /**
   * Collect all visible text nodes from `root`, skipping script/style tags
   * and any element that is already part of the extension.
   * Returns { nodes, fullText, offsets } where offsets[i].start is the
   * character index in fullText where nodes[i] begins.
   */
  function collectTextNodes(root) {
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          const p = node.parentElement;
          if (!p) return NodeFilter.FILTER_REJECT;
          const tag = p.tagName.toLowerCase();
          if (['script', 'style', 'noscript', 'textarea', 'input'].includes(tag))
            return NodeFilter.FILTER_REJECT;
          if (p.closest('.' + C.NOTER_ELEMENT))
            return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    const nodes   = [];
    const offsets = [];
    let fullText  = '';

    let node;
    while ((node = walker.nextNode())) {
      offsets.push(fullText.length);
      nodes.push(node);
      fullText += node.textContent;
    }

    return { nodes, offsets, fullText };
  }

  /**
   * Find the first occurrence of `searchText` in the page and return the
   * list of { node, start, end } segments that overlap with the match.
   * Returns null when not found.
   */
  function findText(searchText) {
    const { nodes, offsets, fullText } = collectTextNodes(document.body);
    const idx = fullText.indexOf(searchText);
    if (idx === -1) return null;

    const end     = idx + searchText.length;
    const segments = [];

    for (let i = 0; i < nodes.length; i++) {
      const nodeStart = offsets[i];
      const nodeEnd   = nodeStart + nodes[i].textContent.length;
      if (nodeEnd <= idx || nodeStart >= end) continue;

      segments.push({
        node:  nodes[i],
        start: Math.max(0, idx - nodeStart),
        end:   Math.min(nodes[i].textContent.length, end - nodeStart),
      });
    }

    return segments.length ? segments : null;
  }

  // ── DOM wrapping ─────────────────────────────────────────────────────────

  /**
   * Wrap the given text-node segments with <mark> elements.
   * Returns the array of created mark elements.
   */
  function wrapSegments(segments, highlightId, type, colorId) {
    const marks = [];

    // Process in reverse DOM order so index offsets stay valid after splits
    for (let i = segments.length - 1; i >= 0; i--) {
      const { node, start, end } = segments[i];
      const text   = node.textContent;
      const parent = node.parentNode;
      const frag   = document.createDocumentFragment();

      if (start > 0) {
        frag.appendChild(document.createTextNode(text.slice(0, start)));
      }

      const mark = createMark(highlightId, type, text.slice(start, end), colorId);
      frag.appendChild(mark);
      marks.unshift(mark);

      if (end < text.length) {
        frag.appendChild(document.createTextNode(text.slice(end)));
      }

      parent.replaceChild(frag, node);
    }

    return marks;
  }

  function createMark(highlightId, type, text, colorId) {
    const mark = document.createElement('mark');
    mark.className = [
      C.HIGHLIGHT,
      type === NOTER_CONSTANTS.TYPES.NOTE ? C.HIGHLIGHT_NOTE : '',
      C.NOTER_ELEMENT,
    ].filter(Boolean).join(' ');
    mark.dataset.noterId   = highlightId;
    mark.dataset.noterType = type;
    if (colorId) mark.dataset.noterColor = colorId;
    mark.textContent       = text;
    attachHoverListeners(mark);
    return mark;
  }

  // ── Range-based highlighting (live selection) ────────────────────────────

  /**
   * Collect text-node segments that fall within a DOM Range.
   */
  function segmentsFromRange(range) {
    const ancestor = range.commonAncestorContainer;
    const root     = ancestor.nodeType === Node.TEXT_NODE
      ? ancestor.parentElement
      : ancestor;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const segments = [];

    let node;
    while ((node = walker.nextNode())) {
      if (!range.intersectsNode(node)) continue;
      const s = node === range.startContainer ? range.startOffset : 0;
      const e = node === range.endContainer   ? range.endOffset   : node.textContent.length;
      if (s < e) segments.push({ node, start: s, end: e });
    }

    return segments;
  }

  /**
   * Apply a highlight to the current pending selection.
   * Returns the new highlight data object, or null on failure.
   */
  function applyFromSelection(type, note, colorId) {
    if (!NoterState.pendingRange || !NoterState.pendingText) return null;

    const id       = NoterUtils.generateId();
    const segments = segmentsFromRange(NoterState.pendingRange);
    if (!segments.length) return null;

    wrapSegments(segments, id, type, colorId);

    const highlight = {
      id,
      text:      NoterState.pendingText,
      note:      note || '',
      type,
      color:     colorId || null,
      createdAt: Date.now(),
      updatedAt: null,
    };

    // Clear pending state
    NoterState.pendingText  = null;
    NoterState.pendingRange = null;
    window.getSelection()?.removeAllRanges();

    return highlight;
  }

  // ── Re-highlighting saved data on page load ──────────────────────────────

  /**
   * Walk the saved highlights array and re-apply marks in the page DOM.
   * Highlights that cannot be found are flagged as notFound on the object.
   */
  async function restoreHighlights(highlights) {
    for (const h of highlights) {
      const segments = findText(h.text);
      if (!segments) {
        h.notFound = true;
        continue;
      }
      h.notFound = false;
      wrapSegments(segments, h.id, h.type, h.color);
      updateMarkNote(h.id, h.note);
    }
  }

  // ── Removing highlights ──────────────────────────────────────────────────

  /** Remove all <mark> elements for a given highlight ID, unwrapping their text. */
  function removeFromDOM(highlightId) {
    const marks = document.querySelectorAll(`[data-noter-id="${highlightId}"]`);
    marks.forEach(mark => {
      const parent = mark.parentNode;
      while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
      mark.remove();
      parent.normalize();
    });
  }

  // ── Note display on marks ────────────────────────────────────────────────

  function updateMarkNote(highlightId, note) {
    const marks = document.querySelectorAll(`[data-noter-id="${highlightId}"]`);
    marks.forEach(mark => { mark.dataset.noterNote = note || ''; });
  }

  /** Update the color of all DOM marks for a highlight and keep in-memory state in sync. */
  function updateMarkColor(highlightId, colorId) {
    const marks = document.querySelectorAll(`[data-noter-id="${highlightId}"]`);
    marks.forEach(mark => {
      if (colorId) mark.dataset.noterColor = colorId;
      else delete mark.dataset.noterColor;
    });
    const h = NoterState.highlights.find(h => h.id === highlightId);
    if (h) h.color = colorId || null;
  }

  function updateMarkType(highlightId, type) {
    const marks = document.querySelectorAll(`[data-noter-id="${highlightId}"]`);
    marks.forEach(mark => {
      mark.dataset.noterType = type;
      mark.classList.toggle(C.HIGHLIGHT_NOTE, type === NOTER_CONSTANTS.TYPES.NOTE);
    });
  }

  // ── Hover interactions ───────────────────────────────────────────────────

  let activePopup = null;

  // ── Temporary highlight (while the note input is open) ───────────────────

  let tempHighlightId   = null;
  let tempHighlightText = null;

  function applyTempHighlight() {
    if (!NoterState.pendingRange || !NoterState.pendingText) return;
    removeTempHighlight();

    tempHighlightId   = 'tmp-' + NoterUtils.generateId();
    tempHighlightText = NoterState.pendingText;

    const segments = segmentsFromRange(NoterState.pendingRange);
    if (segments.length) wrapSegmentsTemp(segments, tempHighlightId);
  }

  function wrapSegmentsTemp(segments, id) {
    for (let i = segments.length - 1; i >= 0; i--) {
      const { node, start, end } = segments[i];
      const text   = node.textContent;
      const parent = node.parentNode;
      const frag   = document.createDocumentFragment();

      if (start > 0) frag.appendChild(document.createTextNode(text.slice(0, start)));

      const mark = document.createElement('mark');
      mark.className = `${C.HIGHLIGHT_TEMP} ${C.NOTER_ELEMENT}`;
      mark.dataset.noterId = id;
      mark.textContent = text.slice(start, end);
      frag.appendChild(mark);

      if (end < text.length) frag.appendChild(document.createTextNode(text.slice(end)));

      parent.replaceChild(frag, node);
    }
  }

  /**
   * Upgrade temp marks to permanent marks of the given type.
   * Returns the new highlight data object, or null if no temp highlight exists.
   */
  function confirmTempHighlight(type, note, colorId) {
    if (!tempHighlightId || !tempHighlightText) return null;

    const id    = NoterUtils.generateId();
    const marks = document.querySelectorAll(`[data-noter-id="${tempHighlightId}"]`);

    marks.forEach(mark => {
      mark.className = [
        C.HIGHLIGHT,
        type === NOTER_CONSTANTS.TYPES.NOTE ? C.HIGHLIGHT_NOTE : '',
        C.NOTER_ELEMENT,
      ].filter(Boolean).join(' ');
      mark.dataset.noterId   = id;
      mark.dataset.noterType = type;
      mark.dataset.noterNote = note || '';
      if (colorId) mark.dataset.noterColor = colorId;
      else delete mark.dataset.noterColor;
      attachHoverListeners(mark);
    });

    const highlight = {
      id,
      text:      tempHighlightText,
      note:      note || '',
      type,
      color:     colorId || null,
      createdAt: Date.now(),
      updatedAt: null,
    };

    tempHighlightId   = null;
    tempHighlightText = null;

    NoterState.pendingText  = null;
    NoterState.pendingRange = null;
    window.getSelection()?.removeAllRanges();

    return highlight;
  }

  function removeTempHighlight() {
    if (!tempHighlightId) return;
    removeFromDOM(tempHighlightId);
    tempHighlightId   = null;
    tempHighlightText = null;
  }

  function attachHoverListeners(mark) {
    mark.addEventListener('mouseenter', () => {
      clearTimeout(NoterState.hoverTimer);
      NoterState.hoverTimer = setTimeout(() => showHoverPopup(mark), 200);
    });

    mark.addEventListener('mouseleave', () => {
      clearTimeout(NoterState.hoverTimer);
      // Longer delay + :hover check so the user can move the cursor into the popup
      NoterState.hoverTimer = setTimeout(() => {
        if (!activePopup?.matches(':hover')) hideHoverPopup();
      }, 300);
    });
  }

  function showHoverPopup(mark) {
    hideHoverPopup();

    const id   = mark.dataset.noterId;
    const type = mark.dataset.noterType;
    const note = mark.dataset.noterNote || '';
    const h    = NoterState.highlights.find(h => h.id === id);
    if (!h) return;

    const popup  = buildHoverPopup(id, type, note, h.color);
    document.body.appendChild(popup);
    activePopup = popup;

    const anchor    = mark.getBoundingClientRect();
    const placement = NoterPosition.getPlacement(anchor);
    popup.classList.add(`${C.HOVER_POPUP}__${placement}`);
    NoterPosition.apply(popup, anchor, placement);

    arrangePopupChildren(popup, placement);

    // Keep popup alive while cursor is inside it
    popup.addEventListener('mouseenter', () => {
      clearTimeout(NoterState.hoverTimer);
    });

    // Hide when cursor leaves popup — delay allows moving back to the mark
    popup.addEventListener('mouseleave', e => {
      clearTimeout(NoterState.hoverTimer);
      NoterState.hoverTimer = setTimeout(() => {
        if (!e.relatedTarget?.closest('.' + C.HIGHLIGHT)) hideHoverPopup();
      }, 200);
    });
  }

  function hideHoverPopup() {
    if (activePopup) {
      activePopup.remove();
      activePopup = null;
    }
  }

  function buildHoverPopup(id, type, note, color) {
    const popup = document.createElement('div');
    popup.className = `${C.HOVER_POPUP} ${C.NOTER_ELEMENT}`;
    popup.dataset.noterId = id;

    // Top row: [icon actions] .......... [color dots]
    const label = document.createElement('div');
    label.className = `${C.HL_PALETTE}__label`;

    const iconActions = document.createElement('div');
    iconActions.className = `${C.HOVER_POPUP}__icon-actions`;

    const unhighlightBtn = document.createElement('button');
    unhighlightBtn.className = `${C.HOVER_POPUP}__icon-btn ${C.HOVER_POPUP}__icon-btn--danger`;
    unhighlightBtn.setAttribute('aria-label', 'Unhighlight');
    unhighlightBtn.setAttribute('title', 'Unhighlight');
    unhighlightBtn.innerHTML = NoterUI.icon('trash');
    unhighlightBtn.addEventListener('click', () => handleUnhighlight(id));
    iconActions.appendChild(unhighlightBtn);

    if (type === NOTER_CONSTANTS.TYPES.NOTE) {
      const editBtn = document.createElement('button');
      editBtn.className = `${C.HOVER_POPUP}__icon-btn`;
      editBtn.setAttribute('aria-label', 'Edit note');
      editBtn.setAttribute('title', 'Edit note');
      editBtn.innerHTML = NoterUI.icon('edit');
      editBtn.addEventListener('click', () => handleEditNote(id));
      iconActions.appendChild(editBtn);
    }

    label.appendChild(iconActions);
    label.appendChild(NoterUI.colorDots(color, newColorId => {
      updateMarkColor(id, newColorId);
      NoterBFF.updateHighlight(id, { color: newColorId });
    }));

    popup.appendChild(label);

    if (note && type === NOTER_CONSTANTS.TYPES.NOTE) {
      const noteEl = document.createElement('div');
      noteEl.className = `${C.HOVER_POPUP}__note`;
      noteEl.textContent = note;
      popup.appendChild(noteEl);
    }

    return popup;
  }

  function arrangePopupChildren(popup, placement) {
    const noteEl = popup.querySelector(`.${C.HOVER_POPUP}__note`);
    if (!noteEl) return;
    // Always keep label (icons + color dots) at top, note below
    popup.appendChild(noteEl);
  }

  // ── Action handlers ──────────────────────────────────────────────────────

  async function handleUnhighlight(id) {
    hideHoverPopup();
    removeFromDOM(id);
    NoterBFF.removeHighlight(id);
    NoterSidebar.refreshCurrentPage();
  }

  function handleEditNote(id) {
    hideHoverPopup();
    const h = NoterState.highlights.find(h => h.id === id);
    if (!h) return;

    const marks = document.querySelectorAll(`[data-noter-id="${id}"]`);
    if (!marks.length) return;

    NoterState.editingId = id;
    const anchor = marks[0].getBoundingClientRect();
    NoterHighlighterPalette.showNoteInput(anchor, h.note || '');
  }

  return {
    applyFromSelection,
    restoreHighlights,
    removeFromDOM,
    updateMarkNote,
    updateMarkColor,
    updateMarkType,
    hideHoverPopup,
    attachHoverListeners,
    applyTempHighlight,
    confirmTempHighlight,
    removeTempHighlight,
  };
})();
