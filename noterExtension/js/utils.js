/**
 * utils.js — Shared utility functions used across all modules.
 */

const NoterUtils = (() => {

  /** Generate a random unique ID for highlight records */
  function generateId() {
    return 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  /** Trim text and append ellipsis when over the limit */
  function trimText(text, limit) {
    if (!text) return '';
    text = text.trim();
    return text.length > limit ? text.slice(0, limit) + '…' : text;
  }

  /** Escape HTML special characters to prevent XSS when setting innerHTML */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Format a timestamp to a human-readable relative string */
  function formatDate(ts) {
    const diff = Date.now() - ts;
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins < 1)    return 'just now';
    if (mins < 60)   return `${mins}m ago`;
    if (hours < 24)  return `${hours}h ago`;
    if (days < 30)   return `${days}d ago`;
    return new Date(ts).toLocaleDateString();
  }

  /**
   * Walk up the DOM from `el` and return the first non-transparent background
   * color found, or white as fallback.
   */
  function getEffectiveBgColor(el) {
    while (el && el !== document.body.parentElement) {
      const bg = window.getComputedStyle(el).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
      el = el.parentElement;
    }
    return 'rgb(255, 255, 255)';
  }

  /**
   * Compute relative luminance (0 = black, 1 = white) from an rgb/rgba string.
   * Uses the W3C formula for perceived brightness.
   */
  function getLuminance(rgbStr) {
    const m = rgbStr.match(/\d+/g);
    if (!m || m.length < 3) return 1;
    const [r, g, b] = m.slice(0, 3).map(v => {
      const c = parseInt(v) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /** Return true if the element (or any ancestor) belongs to the extension */
  function isNoterElement(el) {
    return !!(el && el.closest && el.closest('.' + NOTER_CONSTANTS.CLASSES.NOTER_ELEMENT));
  }

  /** Copy text to clipboard, returning a Promise */
  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    // Fallback for older browsers
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return Promise.resolve();
  }

  /** Build the clipboard export string for the current page */
  function buildExportText(pageTitle, pageUrl, highlights) {
    const lines = [
      `# ${pageTitle}`,
      `URL: ${pageUrl}`,
      `Exported: ${new Date().toLocaleString()}`,
      '',
      '---',
      '',
    ];
    highlights.forEach((h, i) => {
      lines.push(`${i + 1}. "${h.text}"`);
      if (h.note) lines.push(`   Note: ${h.note}`);
      lines.push('');
    });
    return lines.join('\n');
  }

  return { generateId, trimText, escapeHtml, formatDate, getEffectiveBgColor, getLuminance, isNoterElement, copyToClipboard, buildExportText };
})();
