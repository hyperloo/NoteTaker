/**
 * position.js — Calculates where floating elements (highlighter palette, hover
 * popup, note input) should appear relative to a selection or highlight mark.
 *
 * Rule: if the anchor is in the top half of the viewport, place the popup
 * BELOW it; if in the bottom half, place it ABOVE it. This matches the
 * requirements spec's proximity-based placement.
 */

const NoterPosition = (() => {

  const VIEWPORT_PADDING = 8; // px gap from viewport edges

  /**
   * Decide whether a popup should appear above or below an anchor rect.
   * @param {DOMRect} anchorRect
   * @returns {'above'|'below'}
   */
  function getPlacement(anchorRect) {
    const midY = window.innerHeight / 2;
    return anchorRect.top < midY ? 'below' : 'above';
  }

  /**
   * Position a floating element near an anchor rect.
   * The element must already be in the DOM (so its dimensions are known).
   *
   * @param {HTMLElement} el       — the floating element to position
   * @param {DOMRect}     anchor   — getBoundingClientRect() of the anchor
   * @param {'above'|'below'} placement
   */
  function apply(el, anchor, placement) {
    const elH = el.offsetHeight;
    const elW = el.offsetWidth;
    const gap = 6; // px between anchor and popup

    // Vertical
    let top;
    if (placement === 'below') {
      top = anchor.bottom + window.scrollY + gap;
    } else {
      top = anchor.top + window.scrollY - elH - gap;
    }

    // Horizontal — centre over the anchor, clamped to viewport
    let left = anchor.left + window.scrollX + anchor.width / 2 - elW / 2;
    left = Math.max(window.scrollX + VIEWPORT_PADDING, left);
    left = Math.min(window.scrollX + window.innerWidth - elW - VIEWPORT_PADDING, left);

    el.style.top  = top  + 'px';
    el.style.left = left + 'px';
  }

  /**
   * Position an element anchored to the right edge of the viewport.
   * Used for the button palette's default placement.
   */
  function applyFixed(el, right, top) {
    el.style.right = right + 'px';
    el.style.top   = top   + 'px';
    el.style.left  = '';
  }

  return { getPlacement, apply, applyFixed };
})();
