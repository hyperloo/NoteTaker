/**
 * sidebar.js — The right-side panel that shows the user's highlights.
 *
 * Tabs:
 *  • Current Page — stats, searchable list of highlights for the open URL,
 *                   delete per item, copy-all button.
 *  • All Pages    — searchable list of every saved page sorted by last access,
 *                   navigate-to-page and delete-page actions.
 */

const NoterSidebar = (() => {

  const C = NOTER_CONSTANTS.CLASSES;
  let el  = null;

  // ── Init ─────────────────────────────────────────────────────────────────

  function init() {
    el = document.createElement('div');
    el.className = `${C.SIDEBAR} ${C.NOTER_ELEMENT}`;
    el.setAttribute('role', 'complementary');
    el.setAttribute('aria-label', 'Noter sidebar');

    el.innerHTML = buildShell();
    document.body.appendChild(el);

    // Tab switching
    el.querySelectorAll('.noter-sidebar__tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Close button
    el.querySelector('.noter-sidebar__close').addEventListener('click', close);

    // Search bars
    el.querySelector('#noter-search-current').addEventListener('input', e => {
      renderHighlightList(e.target.value.trim());
    });
    el.querySelector('#noter-search-all').addEventListener('input', e => {
      renderAllPagesList(e.target.value.trim());
    });

    // Copy button
    el.querySelector('.noter-sidebar__copy-btn').addEventListener('click', handleCopyAll);
  }

  function buildShell() {
    return `
      <div class="noter-sidebar__header">
        <span class="noter-sidebar__brand">
          ${NoterUI.icon('highlight')}
          <strong>Noter</strong>
        </span>
        <button class="noter-sidebar__close noter-btn noter-btn--ghost" aria-label="Close sidebar">
          ${NoterUI.icon('close')}
        </button>
      </div>

      <div class="noter-sidebar__tabs">
        <button class="noter-sidebar__tab-btn noter-sidebar__tab-btn--active" data-tab="current">
          Current Page
        </button>
        <button class="noter-sidebar__tab-btn" data-tab="all">
          All Pages
        </button>
      </div>

      <!-- CURRENT PAGE TAB -->
      <div class="noter-sidebar__panel noter-sidebar__panel--active" id="noter-panel-current">
        <div class="noter-sidebar__stats" id="noter-stats"></div>

        <div class="noter-sidebar__search-row">
          <div class="noter-search-wrap">
            ${NoterUI.icon('search')}
            <input id="noter-search-current" class="noter-search-input" type="text"
                   placeholder="Search highlights…" autocomplete="off"/>
          </div>
          <button class="noter-btn noter-btn--ghost noter-sidebar__copy-btn" title="Copy all to clipboard">
            ${NoterUI.icon('copy')}
          </button>
        </div>

        <div class="noter-sidebar__list" id="noter-hl-list"></div>
      </div>

      <!-- ALL PAGES TAB -->
      <div class="noter-sidebar__panel" id="noter-panel-all">
        <div class="noter-sidebar__search-row">
          <div class="noter-search-wrap">
            ${NoterUI.icon('search')}
            <input id="noter-search-all" class="noter-search-input" type="text"
                   placeholder="Search pages…" autocomplete="off"/>
          </div>
        </div>
        <div class="noter-sidebar__list" id="noter-pages-list"></div>
      </div>
    `;
  }

  // ── Open / Close ─────────────────────────────────────────────────────────

  function open() {
    el.classList.add(C.SIDEBAR_OPEN);
    NoterState.isSidebarOpen = true;
    refreshCurrentPage();
    refreshAllPages();
  }

  function close() {
    el.classList.remove(C.SIDEBAR_OPEN);
    NoterState.isSidebarOpen = false;
  }

  // ── Tab switching ────────────────────────────────────────────────────────

  function switchTab(tab) {
    NoterState.activeTab = tab;

    el.querySelectorAll('.noter-sidebar__tab-btn').forEach(b => {
      b.classList.toggle('noter-sidebar__tab-btn--active', b.dataset.tab === tab);
    });
    el.querySelectorAll('.noter-sidebar__panel').forEach(p => {
      p.classList.toggle('noter-sidebar__panel--active', p.id === `noter-panel-${tab}`);
    });

    if (tab === 'all') refreshAllPages();
  }

  // ── Current page ─────────────────────────────────────────────────────────

  function refreshCurrentPage() {
    if (!NoterState.isSidebarOpen) return;
    renderStats();
    renderHighlightList('');
    // Reset search input
    const searchEl = el.querySelector('#noter-search-current');
    if (searchEl) searchEl.value = '';
  }

  function renderStats() {
    const hs     = NoterState.highlights;
    const total  = hs.length;
    const notes  = hs.filter(h => h.type === NOTER_CONSTANTS.TYPES.NOTE).length;
    const statsEl = el.querySelector('#noter-stats');
    if (!statsEl) return;
    statsEl.innerHTML = `
      <span class="noter-stat">${total} highlight${total !== 1 ? 's' : ''}</span>
      <span class="noter-stat noter-stat--note">${notes} note${notes !== 1 ? 's' : ''}</span>
    `;
  }

  function renderHighlightList(query) {
    const listEl = el.querySelector('#noter-hl-list');
    if (!listEl) return;

    const hs = query
      ? NoterState.highlights.filter(h =>
          h.text.toLowerCase().includes(query.toLowerCase()) ||
          (h.note || '').toLowerCase().includes(query.toLowerCase())
        )
      : NoterState.highlights;

    if (!hs.length) {
      listEl.innerHTML = `<p class="noter-empty">${
        query ? 'No results.' : 'No highlights on this page yet.'
      }</p>`;
      return;
    }

    listEl.innerHTML = '';
    hs.forEach(h => listEl.appendChild(buildHighlightItem(h)));
  }

  function buildHighlightItem(h) {
    const item = document.createElement('div');
    item.className = `noter-hl-item noter-hl-item--${h.type} ${C.NOTER_ELEMENT}`;

    // Reflect chosen color (fall back to type default)
    const colorId = h.color || (h.type === NOTER_CONSTANTS.TYPES.NOTE ? 'blue' : 'yellow');
    item.dataset.noterColor = colorId;

    const inner = document.createElement('div');
    inner.className = 'noter-hl-item__inner';

    const body = document.createElement('div');
    body.className = 'noter-hl-item__body';
    body.addEventListener('click', () => scrollToHighlight(h.id));

    // Quoted highlight text
    const quote = document.createElement('p');
    quote.className = 'noter-hl-item__quote';
    quote.textContent = NoterUtils.trimText(h.text, NOTER_CONSTANTS.LIMITS.TEXT);
    body.appendChild(quote);

    // Note callout (only for note-type highlights)
    if (h.note) {
      const noteWrap = document.createElement('div');
      noteWrap.className = 'noter-hl-item__note-wrap';

      const noteIcon = document.createElement('span');
      noteIcon.className = 'noter-hl-item__note-icon';
      noteIcon.innerHTML = NoterUI.icon('note');

      const noteText = document.createElement('p');
      noteText.className = 'noter-hl-item__note';
      noteText.textContent = NoterUtils.trimText(h.note, NOTER_CONSTANTS.LIMITS.NOTE);

      noteWrap.appendChild(noteIcon);
      noteWrap.appendChild(noteText);
      body.appendChild(noteWrap);
    }

    if (h.notFound) {
      const lost = document.createElement('span');
      lost.className = 'noter-hl-item__lost';
      lost.textContent = '⚠ Text not found on page';
      body.appendChild(lost);
    }

    const meta = document.createElement('span');
    meta.className = 'noter-hl-item__meta';
    meta.textContent = h.updatedAt
      ? `${NoterUtils.formatDate(h.createdAt)} · edited ${NoterUtils.formatDate(h.updatedAt)}`
      : NoterUtils.formatDate(h.createdAt);
    body.appendChild(meta);

    const delBtn = document.createElement('button');
    delBtn.className = `noter-btn noter-btn--danger-ghost noter-hl-item__del ${C.NOTER_ELEMENT}`;
    delBtn.setAttribute('aria-label', 'Delete highlight');
    delBtn.innerHTML = NoterUI.icon('trash');
    delBtn.addEventListener('click', e => {
      e.stopPropagation();
      handleDeleteHighlight(h.id);
    });

    inner.appendChild(body);
    inner.appendChild(delBtn);
    item.appendChild(inner);

    return item;
  }

  function scrollToHighlight(id) {
    const mark = document.querySelector(`[data-noter-id="${id}"]`);
    if (!mark) return;
    mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleDeleteHighlight(id) {
    NoterHighlight.removeFromDOM(id);
    NoterBFF.removeHighlight(id);
    refreshCurrentPage();
    refreshAllPages();
  }

  async function handleCopyAll() {
    const url   = window.location.href;
    const title = document.title || url;
    const text  = NoterUtils.buildExportText(title, url, NoterState.highlights);
    try {
      await NoterUtils.copyToClipboard(text);
      NoterUI.toast('Copied to clipboard!');
    } catch {
      NoterUI.toast('Copy failed — please try again.');
    }
  }

  // ── All pages ─────────────────────────────────────────────────────────────

  function refreshAllPages() {
    if (!NoterState.isSidebarOpen) return;
    renderAllPagesList('');
    const searchEl = el.querySelector('#noter-search-all');
    if (searchEl) searchEl.value = '';
  }

  function renderAllPagesList(query) {
    const listEl = el.querySelector('#noter-pages-list');
    if (!listEl) return;

    // Build page entries from the normalized stores
    const pages = Object.values(NoterState.pagesIndex)
      .map(page => {
        const highlights = Object.values(NoterState.highlightStore)
          .filter(h => h.pageId === page.id);
        return { ...page, highlights };
      })
      .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));

    const filtered = query
      ? pages.filter(p =>
          (p.title || p.url).toLowerCase().includes(query.toLowerCase())
        )
      : pages;

    if (!filtered.length) {
      listEl.innerHTML = `<p class="noter-empty">${
        query ? 'No pages match.' : 'No pages saved yet.'
      }</p>`;
      return;
    }

    listEl.innerHTML = '';
    filtered.forEach(p => listEl.appendChild(buildPageItem(p)));
  }

  function buildPageItem(page) {
    const item = document.createElement('div');
    item.className = `noter-page-item ${C.NOTER_ELEMENT}`;

    const highlights = page.highlights || [];
    const hlCount    = highlights.filter(h => h.type !== NOTER_CONSTANTS.TYPES.NOTE).length;
    const noteCount  = highlights.filter(h => h.type === NOTER_CONSTANTS.TYPES.NOTE).length;
    const title      = NoterUtils.escapeHtml(page.title || page.url);
    const url        = NoterUtils.escapeHtml(page.url);
    const date       = NoterUtils.formatDate(page.lastAccessed || Date.now());

    item.innerHTML = `
      <div class="noter-page-item__body">
        <p class="noter-page-item__title">${title}</p>
        <div class="noter-page-item__meta">
          <span class="noter-page-chip noter-page-chip--hl">${hlCount} highlight${hlCount !== 1 ? 's' : ''}</span>
          ${noteCount ? `<span class="noter-page-chip noter-page-chip--note">${noteCount} note${noteCount !== 1 ? 's' : ''}</span>` : ''}
          <span class="noter-page-chip noter-page-chip--date">${date}</span>
        </div>
        <a class="noter-page-item__url" href="${url}" target="_blank" rel="noopener noreferrer"
           title="${url}">
          ${NoterUI.icon('external')} ${shortenUrl(page.url)}
        </a>
      </div>
      <button class="noter-btn noter-btn--danger-ghost noter-page-item__del" aria-label="Delete page">
        ${NoterUI.icon('trash')}
      </button>
    `;

    // Navigate to page
    item.querySelector('.noter-page-item__body').addEventListener('click', e => {
      if (e.target.closest('a')) return; // let link handle itself
      window.open(page.url, '_blank', 'noopener,noreferrer');
    });

    // Delete page
    item.querySelector('.noter-page-item__del').addEventListener('click', e => {
      e.stopPropagation();
      NoterUI.confirm(
        `Delete all ${(page.highlights || []).length} highlight(s) from "${page.title || page.url}"?`,
        () => handleDeletePage(page.url)
      );
    });

    return item;
  }

  async function handleDeletePage(url) {
    if (url === window.location.href) {
      NoterState.highlights.forEach(h => NoterHighlight.removeFromDOM(h.id));
    }
    NoterBFF.removePage(url);
    refreshAllPages();
    if (url === window.location.href) refreshCurrentPage();
  }

  function shortenUrl(url) {
    try {
      const u = new URL(url);
      const path = u.pathname.length > 30 ? u.pathname.slice(0, 28) + '…' : u.pathname;
      return u.hostname + path;
    } catch {
      return url.slice(0, 40) + (url.length > 40 ? '…' : '');
    }
  }

  return { init, open, close, refreshCurrentPage, refreshAllPages };
})();
