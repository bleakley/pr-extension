# PR Table View – Chrome Extension

A Chrome extension that enhances the GitHub pull requests list page with a
sortable **table view** showing approval status and reviewer assignments at a
glance — information that is otherwise only visible on mouseover.

## Features

- **Toggle button** on every GitHub pull requests page (`/pulls`) to switch
  between the default GitHub view and the enhanced table view.
- **Table columns**: PR #, title, draft/open status, approval status, assigned
  reviewers (with per-reviewer approval state), author, labels, comment count,
  and last-updated time.
- **Approval status** extracted from the DOM — shows ✅ Approved, 🔄 Changes
  Requested, or ⏳ Pending.
- **Reviewer names** surfaced directly (no more hovering over tiny avatars).
- **Rows that need your review** (assigned to you and not yet approved) are
  highlighted in yellow.
- **Configurable sort order** via a dropdown next to the toggle button:
  - *Needs your review first* (default) — unapproved PRs assigned to you
    appear at the top
  - *Unapproved first*
  - *Newest / Oldest first*
  - *Recently updated*
  - *Title A–Z*
- Sort preference and last-used view are persisted across page loads.
- **Dark mode** support.
- SPA-navigation aware — works when GitHub navigates between pages without a
  full reload.

## Installation (developer mode)

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the repository folder.
5. Navigate to any GitHub repository's pull requests page, e.g.
   `https://github.com/owner/repo/pulls`.
6. Click the **⊞ Table View** button that appears above the PR list.

## Files

| File | Description |
|------|-------------|
| `manifest.json` | Chrome Extension Manifest v3 configuration |
| `content.js` | Content script injected into GitHub PR list pages |
| `styles.css` | Stylesheet for the table view and toggle button |
| `popup.html` | Extension popup UI for configuring sort order |
| `popup.js` | Popup script that reads/writes sort preference |
| `icons/` | Extension icons (16 × 16, 48 × 48, 128 × 128 px) |