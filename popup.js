'use strict';

const STORAGE_KEY_SORT = 'prTableSort';

const sortSelect = document.getElementById('sort-select');

// Load saved preference
chrome.storage.local.get([STORAGE_KEY_SORT], (result) => {
  const saved = result[STORAGE_KEY_SORT];
  if (saved) {
    sortSelect.value = saved;
  }
});

// Save on change
sortSelect.addEventListener('change', () => {
  chrome.storage.local.set({ [STORAGE_KEY_SORT]: sortSelect.value });
});
