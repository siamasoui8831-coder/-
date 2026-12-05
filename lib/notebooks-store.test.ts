import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSourceToNotebook,
  createNewNotebook,
  createSourceItem,
  filterAndSortNotebooks,
  removeSourceFromNotebook,
  SEED_NOTEBOOKS,
  toggleAllNotebookSources,
  toggleNotebookSource,
} from './notebooks-store';

test('createNewNotebook initializes valid empty notebook', () => {
  const nb = createNewNotebook('تحقیق جدید', '📚');
  assert.equal(nb.title, 'تحقیق جدید');
  assert.equal(nb.emoji, '📚');
  assert.equal(nb.sources.length, 0);
  assert.equal(nb.messages.length, 0);
  assert.ok(nb.id.startsWith('nb-'));
});

test('source CRUD and selection toggles update state immutably', () => {
  const nb = createNewNotebook('تست منابع');
  const src1 = createSourceItem({
    title: 'مقاله اول',
    content: 'محتوای اول',
    type: 'text',
  });
  const src2 = createSourceItem({
    title: 'یادداشت دوم',
    content: 'محتوای دوم',
    type: 'note',
  });

  let updated = addSourceToNotebook(nb, src1);
  updated = addSourceToNotebook(updated, src2);
  assert.equal(updated.sources.length, 2);
  assert.equal(updated.sources[0].title, 'یادداشت دوم');

  updated = toggleNotebookSource(updated, src1.id);
  assert.equal(
    updated.sources.find((s) => s.id === src1.id)?.selected,
    false
  );

  updated = toggleAllNotebookSources(updated, false);
  assert.equal(
    updated.sources.every((s) => !s.selected),
    true
  );

  updated = removeSourceFromNotebook(updated, src2.id);
  assert.equal(updated.sources.length, 1);
});

test('filterAndSortNotebooks filters by title or source title and sorts cleanly', () => {
  const filtered = filterAndSortNotebooks(SEED_NOTEBOOKS, 'تمرکز', 'recent');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'nb-deep-work');

  const bySources = filterAndSortNotebooks(SEED_NOTEBOOKS, '', 'sources');
  assert.equal(bySources[0].id, 'nb-ai-future');
});
