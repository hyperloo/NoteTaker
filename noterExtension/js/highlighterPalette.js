/**
 * highlighterPalette.js — The floating action palette that appears when the
 * user selects text (shows "Highlight" and "Make Note" buttons) and the
 * note-input box that unfolds from it.
 *
 * Placement follows the spec: above when selection is in the bottom half of
 * the screen, below when in the top half.
 */

const NoterHighlighterPalette = (() => {

  const C  = NOTER_CONSTANTS.CLASSES;
  const T  = NOTER_CONSTANTS.TYPES;

  let paletteEl   = null;
  let noteInputEl = null;
  let currentPlacement = 'below';
  let currentColor = 'yellow'; // resets on each new selection

  // ── Highlighter palette ──────────────────────────────────────────────────

  function show(selectionRect) {
    hide();

    currentColor     = 'yellow';
    currentPlacement = NoterPosition.getPlacement(selectionRect);

    paletteEl = document.createElement('div');
    paletteEl.className = `${C.HL_PALETTE} ${C.NOTER_ELEMENT} ${C.HL_PALETTE}__${currentPlacement}`;

    const label = document.createElement('div');
    label.className = `${C.HL_PALETTE}__label`;

    const labelText = document.createElement('span');
    labelText.textContent = 'You highlighted';
    label.appendChild(labelText);

    label.appendChild(NoterUI.colorDots(currentColor, id => { currentColor = id; }));

    const actions = document.createElement('div');
    actions.className = `${C.HL_PALETTE}__actions`;

    const hlBtn = document.createElement('button');
    hlBtn.className = `${C.HL_PALETTE}__action-btn`;
    hlBtn.textContent = 'Highlight';
    hlBtn.addEventListener('click', applyHighlight);

    const sep = document.createElement('span');
    sep.className = `${C.HL_PALETTE}__sep`;
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '|';

    const noteBtn = document.createElement('button');
    noteBtn.className = `${C.HL_PALETTE}__action-btn`;
    noteBtn.textContent = 'Make Note';
    noteBtn.addEventListener('click', () => openNoteInput(selectionRect));

    actions.appendChild(hlBtn);
    actions.appendChild(sep);
    actions.appendChild(noteBtn);

    paletteEl.appendChild(label);
    paletteEl.appendChild(actions);
    document.body.appendChild(paletteEl);

    NoterPosition.apply(paletteEl, selectionRect, currentPlacement);
  }

  function hide() {
    paletteEl?.remove();
    paletteEl = null;
    currentColor = 'yellow';
    hideNoteInput();
  }

  // ── Note input ───────────────────────────────────────────────────────────

  /**
   * Open the note-input box anchored to the selection rect.
   * Also called from highlight.js when editing an existing note.
   */
  function showNoteInput(anchorRect, existingNote = '') {
    hideNoteInput();

    // Hide the palette itself — replaced by the note input
    paletteEl?.remove();
    paletteEl = null;

    currentPlacement = NoterPosition.getPlacement(anchorRect);

    noteInputEl = buildNoteInput(existingNote, currentPlacement);
    document.body.appendChild(noteInputEl);

    NoterPosition.apply(noteInputEl, anchorRect, currentPlacement);

    // Order children per spec:
    //   above → [buttons] [textarea] [mark]  →  textarea BELOW buttons
    //   below → [mark] [textarea] [buttons]  →  buttons BELOW textarea
    arrangeNoteInputChildren(noteInputEl, currentPlacement);

    noteInputEl.querySelector(`.${C.NOTE_INPUT}__area`).focus();
  }

  function hideNoteInput() {
    noteInputEl?.remove();
    noteInputEl = null;
  }

  function buildNoteInput(existingNote, placement) {
    const isEdit = !!(NoterState.editingId);

    // Resolve color: editing → use the saved highlight's color; new → currentColor
    const editingHighlight = isEdit
      ? NoterState.highlights.find(h => h.id === NoterState.editingId)
      : null;
    const resolvedColor = editingHighlight?.color || currentColor;

    const wrap = document.createElement('div');
    wrap.className = `${C.NOTE_INPUT} ${C.NOTER_ELEMENT} ${C.NOTE_INPUT}__${placement}`;

    // Label row with color dots
    const label = document.createElement('div');
    label.className = `${C.HL_PALETTE}__label`;

    const labelText = document.createElement('span');
    labelText.textContent = isEdit ? 'Edit note' : 'Add a note';
    label.appendChild(labelText);

    const dotHandler = isEdit
      ? colorId => {
          NoterHighlight.updateMarkColor(NoterState.editingId, colorId);
          NoterBFF.updateHighlight(NoterState.editingId, { color: colorId });
        }
      : colorId => { currentColor = colorId; };
    label.appendChild(NoterUI.colorDots(resolvedColor, dotHandler));

    const textarea = document.createElement('textarea');
    textarea.className = `${C.NOTE_INPUT}__area`;
    textarea.placeholder = 'Write your note…';
    textarea.value = existingNote;
    textarea.rows  = 4;

    // Action row — reuses palette action layout; save gets a golden accent
    const btnRow = document.createElement('div');
    btnRow.className = `${C.NOTE_INPUT}__btns ${C.HL_PALETTE}__actions`;

    const saveBtn = document.createElement('button');
    saveBtn.className = `${C.HL_PALETTE}__action-btn ${C.NOTE_INPUT}__save`;
    saveBtn.textContent = isEdit ? 'Update' : 'Save';
    saveBtn.addEventListener('click', () => handleSave(textarea.value.trim()));

    const sep = document.createElement('span');
    sep.className = `${C.HL_PALETTE}__sep`;
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '|';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = `${C.HL_PALETTE}__action-btn ${C.NOTE_INPUT}__cancel`;
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', handleCancel);

    btnRow.appendChild(saveBtn);
    btnRow.appendChild(sep);
    btnRow.appendChild(cancelBtn);

    wrap.appendChild(label);
    wrap.appendChild(textarea);
    wrap.appendChild(btnRow);

    return wrap;
  }

  function arrangeNoteInputChildren(wrap, placement) {
    const textarea = wrap.querySelector(`.${C.NOTE_INPUT}__area`);
    const btnRow   = wrap.querySelector(`.${C.NOTE_INPUT}__btns`);
    if (!textarea || !btnRow) return;
    // Buttons always stay at the bottom regardless of placement
    wrap.appendChild(btnRow);
  }

  // ── Action handlers ──────────────────────────────────────────────────────

  async function applyHighlight() {
    if (!NoterState.pendingText) return;
    const color = currentColor;
    hide();

    const h = NoterHighlight.applyFromSelection(T.HIGHLIGHT, '', color);
    if (!h) return;

    NoterBFF.addHighlight(window.location.href, h);
    NoterSidebar.refreshCurrentPage();
  }

  function openNoteInput(anchorRect) {
    if (!NoterState.pendingText) return;
    NoterHighlight.applyTempHighlight();
    showNoteInput(anchorRect, '');
  }

  async function handleSave(note) {
    const editingId = NoterState.editingId;

    if (editingId) {
      NoterBFF.updateHighlight(editingId, { note });
      NoterHighlight.updateMarkNote(editingId, note);
      NoterState.editingId = null;
      hideNoteInput();
    } else {
      hideNoteInput();

      const h = NoterHighlight.confirmTempHighlight(T.NOTE, note, currentColor);
      if (!h) return;

      NoterBFF.addHighlight(window.location.href, h);
    }

    NoterSidebar.refreshCurrentPage();
  }

  function handleCancel() {
    NoterHighlight.removeTempHighlight();
    NoterState.editingId    = null;
    NoterState.pendingText  = null;
    NoterState.pendingRange = null;
    hideNoteInput();
    window.getSelection()?.removeAllRanges();
  }

  return { show, hide, hideNoteInput, showNoteInput };
})();
