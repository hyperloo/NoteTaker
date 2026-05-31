/**
 * background.js — Service worker for the Noter extension.
 *
 * Handles lifecycle events and cross-tab messaging. Kept minimal since
 * all heavy logic runs in content scripts via chrome.storage.local.
 */

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Noter] Extension installed / updated.');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ type: 'PONG' });
  }
  return false;
});
