/**
 * PR Table View - Content Script
 * Injects a toggle button on GitHub pull request list pages that switches
 * between the default GitHub view and an enhanced sortable table view.
 */

(function () {
  'use strict';

  // ── Constants ──────────────────────────────────────────────────────────────

  const STORAGE_KEY_SORT = 'prTableSort';
  const STORAGE_KEY_VIEW = 'prTableView';

  const SORT_OPTIONS = {
    REVIEWER_UNAPPROVED_FIRST: 'reviewer_unapproved_first',
    UNAPPROVED_FIRST: 'unapproved_first',
    NEWEST: 'newest',
    OLDEST: 'oldest',
    UPDATED: 'updated',
    TITLE: 'title',
  };

  const SORT_LABELS = {
    [SORT_OPTIONS.REVIEWER_UNAPPROVED_FIRST]: 'Needs your review first',
    [SORT_OPTIONS.UNAPPROVED_FIRST]: 'Unapproved first',
    [SORT_OPTIONS.NEWEST]: 'Newest first',
    [SORT_OPTIONS.OLDEST]: 'Oldest first',
    [SORT_OPTIONS.UPDATED]: 'Recently updated',
    [SORT_OPTIONS.TITLE]: 'Title A–Z',
  };

  let currentView = 'default'; // 'default' | 'table'
  let currentSort = SORT_OPTIONS.REVIEWER_UNAPPROVED_FIRST;
  let tableContainer = null;
  let toggleBtn = null;
  let initialized = false;

  // ── Initialisation ─────────────────────────────────────────────────────────

  function init() {
    if (initialized) return;
    initialized = true;

    // Restore saved preferences
    try {
      const savedSort = localStorage.getItem(STORAGE_KEY_SORT);
      if (savedSort && SORT_OPTIONS[savedSort.toUpperCase()] !== undefined) {
        currentSort = savedSort;
      } else if (savedSort && Object.values(SORT_OPTIONS).includes(savedSort)) {
        currentSort = savedSort;
      }
      const savedView = localStorage.getItem(STORAGE_KEY_VIEW);
      if (savedView === 'table') currentView = 'table';
    } catch (_) {}

    injectToggleButton();

    if (currentView === 'table') {
      showTableView();
    }
  }

  // ── Toggle button injection ────────────────────────────────────────────────

  function injectToggleButton() {
    if (document.getElementById('pr-table-toggle-btn')) return;

    // Find the best place to put the toggle: inside the toolbar, after the
    // existing filter controls, so it sits on the same line / row.
    const toolbar =
      document.querySelector('[data-testid="pulls-list-toolbar"]') ||
      document.querySelector('.subnav-search-context + .subnav-search') ||
      document.querySelector('.subnav .float-right') ||
      document.querySelector('.subnav-spacer-right') ||
      document.querySelector('.subnav');

    // Also try the issues-list header area used by modern GitHub
    const issueListHeader =
      document.querySelector('.js-issues-list-topbar') ||
      document.querySelector('[data-testid="issue-list-header"]');

    const insertTarget = issueListHeader || toolbar;

    if (!insertTarget) {
      // If no toolbar found, wait and retry (up to a reasonable limit)
      setTimeout(injectToggleButton, 500);
      return;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'pr-table-toggle-wrapper';

    toggleBtn = document.createElement('button');
    toggleBtn.id = 'pr-table-toggle-btn';
    toggleBtn.className = 'pr-table-toggle-btn btn btn-sm';
    toggleBtn.setAttribute('aria-pressed', currentView === 'table' ? 'true' : 'false');
    updateToggleButtonLabel();
    toggleBtn.addEventListener('click', onToggleClick);

    wrapper.appendChild(toggleBtn);

    // Sort selector (visible in table mode)
    const sortWrapper = document.createElement('div');
    sortWrapper.id = 'pr-table-sort-wrapper';
    sortWrapper.className = 'pr-table-sort-wrapper';
    sortWrapper.style.display = currentView === 'table' ? 'inline-flex' : 'none';

    const sortLabel = document.createElement('label');
    sortLabel.htmlFor = 'pr-table-sort-select';
    sortLabel.textContent = 'Sort: ';
    sortLabel.className = 'pr-table-sort-label';

    const sortSelect = document.createElement('select');
    sortSelect.id = 'pr-table-sort-select';
    sortSelect.className = 'pr-table-sort-select form-select select-sm';

    Object.entries(SORT_LABELS).forEach(([value, label]) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      if (value === currentSort) opt.selected = true;
      sortSelect.appendChild(opt);
    });

    sortSelect.addEventListener('change', () => {
      currentSort = sortSelect.value;
      try { localStorage.setItem(STORAGE_KEY_SORT, currentSort); } catch (_) {}
      if (currentView === 'table') renderTable();
    });

    sortWrapper.appendChild(sortLabel);
    sortWrapper.appendChild(sortSelect);
    wrapper.appendChild(sortWrapper);

    // Place the wrapper inside the toolbar (appended at the end) rather than
    // after it, so it stays on the same visual row as other controls.
    insertTarget.appendChild(wrapper);
  }

  function updateToggleButtonLabel() {
    if (!toggleBtn) return;
    if (currentView === 'table') {
      toggleBtn.textContent = '⊞ Default View';
      toggleBtn.setAttribute('aria-pressed', 'true');
      toggleBtn.title = 'Switch back to the default GitHub PR list view';
    } else {
      toggleBtn.textContent = '⊞ Table View';
      toggleBtn.setAttribute('aria-pressed', 'false');
      toggleBtn.title = 'Switch to enhanced table view with approval & reviewer info';
    }
  }

  function onToggleClick() {
    if (currentView === 'default') {
      currentView = 'table';
      showTableView();
    } else {
      currentView = 'default';
      hideTableView();
    }
    try { localStorage.setItem(STORAGE_KEY_VIEW, currentView); } catch (_) {}
    updateToggleButtonLabel();
    const sortWrapper = document.getElementById('pr-table-sort-wrapper');
    if (sortWrapper) sortWrapper.style.display = currentView === 'table' ? 'inline-flex' : 'none';
  }

  // ── Show / hide views ──────────────────────────────────────────────────────

  function getDefaultListContainer() {
    return (
      document.querySelector('#js-issues-toolbar + div') ||
      document.querySelector('.js-navigation-container') ||
      document.querySelector('[data-testid="issue-list-container"]') ||
      document.querySelector('.js-issue-list') ||
      // Modern GitHub uses a div wrapping the list
      document.querySelector('[aria-label="Pull requests"]') ||
      document.querySelector('.Box') ||
      document.querySelector('[data-hpc]')
    );
  }

  function showTableView() {
    currentView = 'table';

    const list = getDefaultListContainer();
    if (list) list.style.display = 'none';

    if (!tableContainer) {
      tableContainer = document.createElement('div');
      tableContainer.id = 'pr-table-container';
      tableContainer.className = 'pr-table-container';

      const referenceNode = list || document.querySelector('.repository-content') || document.body;
      referenceNode.insertAdjacentElement('afterend', tableContainer);
    }

    tableContainer.style.display = '';
    renderTable();
  }

  function hideTableView() {
    currentView = 'default';

    const list = getDefaultListContainer();
    if (list) list.style.display = '';

    if (tableContainer) tableContainer.style.display = 'none';
  }

  // ── Data extraction ────────────────────────────────────────────────────────

  /**
   * Returns the username of the currently logged-in GitHub user, or null.
   */
  function getCurrentUser() {
    const meta = document.querySelector('meta[name="user-login"]');
    if (meta) return meta.getAttribute('content');
    const userLink = document.querySelector('a[data-ga-click*="Header, go to dashboard"]');
    if (userLink) return userLink.textContent.trim();
    const navLink = document.querySelector('[aria-label="View profile and more"] img');
    if (navLink) return navLink.getAttribute('alt') || null;
    return null;
  }

  /**
   * Extract all PR rows from the default GitHub list and return structured data.
   */
  function extractPRData() {
    const currentUser = getCurrentUser();
    const prs = [];

    // GitHub uses multiple possible selectors for PR items across versions
    const rowSelectors = [
      '[data-testid="list-view-item"]',
      '.js-issue-row',
      '[id^="issue_"]',
      'li[data-hovercard-type="pull_request"]',
      'li[data-hovercard-url*="/pull/"]',
      '.Box-row',
    ];

    let rows = [];
    for (const sel of rowSelectors) {
      rows = Array.from(document.querySelectorAll(sel));
      if (rows.length > 0) break;
    }

    // Fallback: find all <li> elements that contain a PR link
    if (rows.length === 0) {
      rows = Array.from(document.querySelectorAll('li')).filter(li =>
        li.querySelector('a[href*="/pull/"]')
      );
    }

    rows.forEach((row, index) => {
      const pr = parsePRRow(row, index, currentUser);
      if (pr) prs.push(pr);
    });

    return { prs, currentUser };
  }

  function parsePRRow(row, index, currentUser) {
    // ── Title & URL ──────────────────────────────────────────────────────────
    const titleLink =
      row.querySelector('[data-testid="issue-title-link"]') ||
      row.querySelector('.js-issue-title') ||
      row.querySelector('a[href*="/pull/"]');

    if (!titleLink) return null;

    const title = titleLink.textContent.trim();
    const url = titleLink.href;
    const prNumberMatch = url.match(/\/pull\/(\d+)/);
    const prNumber = prNumberMatch ? parseInt(prNumberMatch[1], 10) : index;

    // ── Draft status ─────────────────────────────────────────────────────────
    const isDraft =
      !!row.querySelector('[data-testid="draft-label"]') ||
      !!row.querySelector('.draft-label') ||
      !!row.querySelector('[class*="draft"]') ||
      row.textContent.includes('Draft');

    // ── Author ───────────────────────────────────────────────────────────────
    const authorEl =
      row.querySelector('[data-testid="issue-opened-by-login"]') ||
      row.querySelector('.opened-by a') ||
      row.querySelector('a[data-hovercard-type="user"]');
    const author = authorEl ? authorEl.textContent.trim() : '';

    // ── Date ─────────────────────────────────────────────────────────────────
    const dateEl =
      row.querySelector('relative-time') ||
      row.querySelector('time');
    const updatedAt = dateEl ? dateEl.getAttribute('datetime') || dateEl.getAttribute('title') || dateEl.textContent.trim() : '';
    const updatedAtMs = updatedAt ? new Date(updatedAt).getTime() : 0;

    // ── Labels ───────────────────────────────────────────────────────────────
    const labelEls = row.querySelectorAll('.IssueLabel, [data-testid="label"], a[id^="label-"]');
    const labels = Array.from(labelEls).map(el => ({
      name: el.textContent.trim(),
      color: el.style.backgroundColor || el.getAttribute('style') || '',
    }));

    // ── Comments count ────────────────────────────────────────────────────────
    const commentEl =
      row.querySelector('[data-testid="comment-count"]') ||
      row.querySelector('a[aria-label*="comment"]') ||
      row.querySelector('.timeline-comment-icon + .text-sm') ||
      row.querySelector('[aria-label*="comment"]');
    const commentCount = commentEl ? parseInt(commentEl.textContent.trim(), 10) || 0 : 0;

    // ── Review status & reviewers ─────────────────────────────────────────────
    // GitHub renders review request / approval info in several ways:
    // 1. `.review-status` elements with text like "Approved", "Changes requested"
    // 2. Avatar images with title/aria-label describing reviewer and review state
    // 3. In the new GitHub UI: `[data-testid="review-assignees"]` etc.
    const reviewData = extractReviewData(row, currentUser);

    return {
      prNumber,
      title,
      url,
      isDraft,
      author,
      updatedAt,
      updatedAtMs,
      labels,
      commentCount,
      reviewers: reviewData.reviewers,
      approvals: reviewData.approvals,
      changesRequested: reviewData.changesRequested,
      isApproved: reviewData.isApproved,
      isAssignedToCurrentUser: reviewData.isAssignedToCurrentUser,
    };
  }

  function extractReviewData(row, currentUser) {
    const reviewers = [];
    const approvals = [];
    const changesRequested = [];
    let isApproved = false;
    let isAssignedToCurrentUser = false;

    // Helper: add a reviewer name (dedup, check current user)
    function addReviewer(rawName, state) {
      const clean = rawName.replace(/^@/, '').trim();
      // Ignore empty, very short, or clearly non-username strings
      if (!clean || clean.length < 2 || /\s{2,}/.test(clean)) return;
      // Ignore strings that look like UI labels rather than usernames
      if (/^(issues|pull requests|actions|projects|security|insights|code|settings|discussions|wiki)$/i.test(clean)) return;

      if (!reviewers.includes(clean)) reviewers.push(clean);

      if (state === 'approved') {
        if (!approvals.includes(clean)) approvals.push(clean);
        isApproved = true;
      } else if (state === 'changes_requested') {
        if (!changesRequested.includes(clean)) changesRequested.push(clean);
      }

      if (currentUser && clean.toLowerCase() === currentUser.toLowerCase()) {
        isAssignedToCurrentUser = true;
      }
    }

    // ── Strategy 1: explicit review-status text ───────────────────────────────
    const reviewStatusEls = row.querySelectorAll(
      '.review-status, [class*="review-status"], [data-testid*="review"]'
    );
    reviewStatusEls.forEach(el => {
      const text = el.textContent.trim().toLowerCase();
      if (text.includes('approved')) isApproved = true;
      if (text.includes('changes requested')) changesRequested.push('unknown');
    });

    // ── Strategy 2: reviewer avatar images inside reviewer-specific containers ─
    // Only look for images that are inside elements explicitly tied to reviewers,
    // NOT all user hovercards in the row (which would catch author, assignee, etc.)
    const reviewerImgSelectors = [
      '.review-status img',
      '[data-testid="reviewer"] img',
      '[aria-label*="reviewer"] img',
      '[aria-label*="Reviewer"] img',
      '[class*="reviewer"] img',
    ];
    const reviewerImgs = row.querySelectorAll(reviewerImgSelectors.join(', '));

    reviewerImgs.forEach(img => {
      const name = img.getAttribute('alt') || img.getAttribute('title') || '';
      if (!name) return;

      // Determine review state from the closest titled/labelled container
      const container = img.closest('[title]') || img.closest('[aria-label]');
      const stateText = (
        (container?.getAttribute('title') || '') + ' ' +
        (container?.getAttribute('aria-label') || '')
      ).toLowerCase();

      let state = 'pending';
      if (stateText.includes('approved') || stateText.includes('approve')) {
        state = 'approved';
      } else if (stateText.includes('changes requested')) {
        state = 'changes_requested';
      }

      addReviewer(name, state);
    });

    // ── Strategy 3: aria-label on the whole reviewer section ─────────────────
    // e.g. <span aria-label="Reviewers: alice, bob">
    const reviewerSections = row.querySelectorAll(
      '[aria-label*="reviewer" i]'
    );
    reviewerSections.forEach(section => {
      const label = section.getAttribute('aria-label') || '';
      const match = label.match(/reviewer[s]?:\s*(.+)/i);
      if (match) {
        match[1].split(',').forEach(name => {
          addReviewer(name, 'pending');
        });
      }
      if (label.toLowerCase().includes('approved')) isApproved = true;
    });

    // ── Strategy 4: tooltipped spans with review/approval text ────────────────
    const tooltippedEls = row.querySelectorAll('[title*="review"], [title*="approved"], [title*="Approved"]');
    tooltippedEls.forEach(el => {
      const title = el.getAttribute('title') || '';
      if (title.toLowerCase().includes('approved')) isApproved = true;
      // "alice approved these changes"
      const approvedByMatch = title.match(/^(\S+)\s+approved/i);
      if (approvedByMatch) {
        addReviewer(approvedByMatch[1], 'approved');
      }
      // "alice requested changes"
      const changesMatch = title.match(/^(\S+)\s+requested changes/i);
      if (changesMatch) {
        addReviewer(changesMatch[1], 'changes_requested');
      }
      // "Awaiting requested review from alice"
      const awaitingMatch = title.match(/awaiting.*review.*from\s+(\S+)/i);
      if (awaitingMatch) {
        addReviewer(awaitingMatch[1], 'pending');
      }
    });

    // ── Strategy 5: explicit review-requested elements ────────────────────────
    const requestedReviewers = row.querySelectorAll(
      '[data-testid="requested-reviewer"], .review-requested'
    );
    requestedReviewers.forEach(el => {
      const name =
        el.querySelector('img')?.getAttribute('alt') ||
        el.getAttribute('aria-label') ||
        el.textContent.trim();
      addReviewer(name, 'pending');
    });

    return {
      reviewers,
      approvals,
      changesRequested,
      isApproved,
      isAssignedToCurrentUser,
    };
  }

  // ── Sorting ────────────────────────────────────────────────────────────────

  function sortPRs(prs, sortKey, currentUser) {
    const sorted = [...prs];

    const boolScore = (b) => (b ? 0 : 1);

    switch (sortKey) {
      case SORT_OPTIONS.REVIEWER_UNAPPROVED_FIRST:
        sorted.sort((a, b) => {
          // 1st: assigned to current user AND unapproved
          const aKey = boolScore(a.isAssignedToCurrentUser && !a.isApproved);
          const bKey = boolScore(b.isAssignedToCurrentUser && !b.isApproved);
          if (aKey !== bKey) return aKey - bKey;
          // 2nd: unapproved
          const aUn = boolScore(!a.isApproved);
          const bUn = boolScore(!b.isApproved);
          if (aUn !== bUn) return aUn - bUn;
          // 3rd: newest
          return b.updatedAtMs - a.updatedAtMs;
        });
        break;

      case SORT_OPTIONS.UNAPPROVED_FIRST:
        sorted.sort((a, b) => {
          const aUn = boolScore(!a.isApproved);
          const bUn = boolScore(!b.isApproved);
          if (aUn !== bUn) return aUn - bUn;
          return b.updatedAtMs - a.updatedAtMs;
        });
        break;

      case SORT_OPTIONS.NEWEST:
        sorted.sort((a, b) => b.prNumber - a.prNumber);
        break;

      case SORT_OPTIONS.OLDEST:
        sorted.sort((a, b) => a.prNumber - b.prNumber);
        break;

      case SORT_OPTIONS.UPDATED:
        sorted.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        break;

      case SORT_OPTIONS.TITLE:
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;

      default:
        break;
    }

    return sorted;
  }

  // ── Table rendering ────────────────────────────────────────────────────────

  function renderTable() {
    if (!tableContainer) return;

    const { prs, currentUser } = extractPRData();
    const sorted = sortPRs(prs, currentSort, currentUser);

    tableContainer.innerHTML = '';

    if (sorted.length === 0) {
      tableContainer.innerHTML = '<p class="pr-table-empty">No pull requests found.</p>';
      return;
    }

    const table = document.createElement('table');
    table.className = 'pr-table';
    table.setAttribute('role', 'grid');

    // Header
    const thead = document.createElement('thead');
    thead.innerHTML = `
      <tr>
        <th scope="col" class="col-number">#</th>
        <th scope="col" class="col-title">Title</th>
        <th scope="col" class="col-status">Status</th>
        <th scope="col" class="col-approved">Approved</th>
        <th scope="col" class="col-reviewers">Reviewers</th>
        <th scope="col" class="col-author">Author</th>
        <th scope="col" class="col-labels">Labels</th>
        <th scope="col" class="col-comments">💬</th>
        <th scope="col" class="col-updated">Updated</th>
      </tr>
    `;
    table.appendChild(thead);

    // Body
    const tbody = document.createElement('tbody');
    sorted.forEach(pr => {
      const tr = document.createElement('tr');
      tr.className = 'pr-row';
      if (pr.isDraft) tr.classList.add('pr-row--draft');
      if (pr.isApproved) tr.classList.add('pr-row--approved');
      if (pr.isAssignedToCurrentUser && !pr.isApproved) tr.classList.add('pr-row--needs-your-review');

      // # number
      const tdNum = document.createElement('td');
      tdNum.className = 'col-number';
      tdNum.innerHTML = `<a href="${pr.url}" class="pr-link pr-number">#${pr.prNumber}</a>`;

      // Title
      const tdTitle = document.createElement('td');
      tdTitle.className = 'col-title';
      tdTitle.innerHTML = `<a href="${pr.url}" class="pr-link pr-title">${escapeHtml(pr.title)}</a>`;

      // Status (draft / open)
      const tdStatus = document.createElement('td');
      tdStatus.className = 'col-status';
      if (pr.isDraft) {
        tdStatus.innerHTML = '<span class="pr-badge pr-badge--draft">Draft</span>';
      } else {
        tdStatus.innerHTML = '<span class="pr-badge pr-badge--open">Open</span>';
      }

      // Approved
      const tdApproved = document.createElement('td');
      tdApproved.className = 'col-approved';
      if (pr.isApproved) {
        tdApproved.innerHTML = `<span class="pr-badge pr-badge--approved" title="Approved by: ${escapeHtml(pr.approvals.join(', '))}">✅ Approved</span>`;
      } else if (pr.changesRequested.length > 0) {
        tdApproved.innerHTML = '<span class="pr-badge pr-badge--changes">🔄 Changes</span>';
      } else {
        tdApproved.innerHTML = '<span class="pr-badge pr-badge--pending">⏳ Pending</span>';
      }

      // Reviewers
      const tdReviewers = document.createElement('td');
      tdReviewers.className = 'col-reviewers';
      if (pr.reviewers.length > 0) {
        tdReviewers.innerHTML = pr.reviewers.map(r => {
          const isYou = currentUser && r.toLowerCase() === currentUser.toLowerCase();
          const hasApproved = pr.approvals.includes(r);
          const badgeClass = hasApproved ? 'reviewer-badge reviewer-badge--approved' :
            (pr.changesRequested.includes(r) ? 'reviewer-badge reviewer-badge--changes' : 'reviewer-badge');
          const youTag = isYou ? ' <em class="you-tag">(you)</em>' : '';
          return `<span class="${badgeClass}" title="${escapeHtml(r)}">@${escapeHtml(r)}${youTag}</span>`;
        }).join(' ');
      } else {
        tdReviewers.innerHTML = '<span class="pr-no-reviewers">—</span>';
      }

      // Author
      const tdAuthor = document.createElement('td');
      tdAuthor.className = 'col-author';
      const isOwnPR = currentUser && pr.author.toLowerCase() === currentUser.toLowerCase();
      tdAuthor.innerHTML = `<span class="pr-author${isOwnPR ? ' pr-author--you' : ''}" title="${escapeHtml(pr.author)}">@${escapeHtml(pr.author)}</span>`;

      // Labels
      const tdLabels = document.createElement('td');
      tdLabels.className = 'col-labels';
      if (pr.labels.length > 0) {
        tdLabels.innerHTML = pr.labels.map(l =>
          `<span class="pr-label" style="${escapeHtml(l.color)}" title="${escapeHtml(l.name)}">${escapeHtml(l.name)}</span>`
        ).join(' ');
      } else {
        tdLabels.textContent = '';
      }

      // Comments
      const tdComments = document.createElement('td');
      tdComments.className = 'col-comments';
      tdComments.textContent = pr.commentCount > 0 ? pr.commentCount : '';

      // Updated
      const tdUpdated = document.createElement('td');
      tdUpdated.className = 'col-updated';
      tdUpdated.textContent = pr.updatedAt ? formatRelativeTime(pr.updatedAt) : '';

      tr.appendChild(tdNum);
      tr.appendChild(tdTitle);
      tr.appendChild(tdStatus);
      tr.appendChild(tdApproved);
      tr.appendChild(tdReviewers);
      tr.appendChild(tdAuthor);
      tr.appendChild(tdLabels);
      tr.appendChild(tdComments);
      tr.appendChild(tdUpdated);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    tableContainer.appendChild(table);

    // Info bar
    const info = document.createElement('p');
    info.className = 'pr-table-info';
    info.textContent = `Showing ${sorted.length} pull request${sorted.length !== 1 ? 's' : ''}${currentUser ? ` · Logged in as @${currentUser}` : ''}`;
    tableContainer.insertBefore(info, table);
  }

  // ── Utilities ──────────────────────────────────────────────────────────────

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatRelativeTime(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const now = Date.now();
    const diff = now - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo ago`;
    return `${Math.floor(months / 12)}y ago`;
  }

  // ── SPA navigation support ─────────────────────────────────────────────────
  // GitHub is a single-page app; we need to re-init when the URL changes.

  let lastUrl = location.href;

  function onUrlChange() {
    const url = location.href;
    if (url === lastUrl) return;
    lastUrl = url;

    // Only act on PR list pages
    if (!url.match(/github\.com\/[^/]+\/[^/]+\/pulls/)) return;

    initialized = false;
    tableContainer = null;
    toggleBtn = null;
    currentView = 'default';

    // Re-load preferences
    try {
      const savedView = localStorage.getItem(STORAGE_KEY_VIEW);
      if (savedView === 'table') currentView = 'table';
      const savedSort = localStorage.getItem(STORAGE_KEY_SORT);
      if (savedSort && Object.values(SORT_OPTIONS).includes(savedSort)) currentSort = savedSort;
    } catch (_) {}

    setTimeout(init, 300);
  }

  // Observe DOM changes for SPA navigation
  const navObserver = new MutationObserver(onUrlChange);
  navObserver.observe(document.body, { childList: true, subtree: true });

  // Also intercept history pushState/replaceState
  const _pushState = history.pushState;
  history.pushState = function (...args) {
    _pushState.apply(this, args);
    onUrlChange();
  };
  const _replaceState = history.replaceState;
  history.replaceState = function (...args) {
    _replaceState.apply(this, args);
    onUrlChange();
  };
  window.addEventListener('popstate', onUrlChange);

  // ── Start ──────────────────────────────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
