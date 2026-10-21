import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complete, completionRows, emptyState, saveItem } from '../src/domain/model';

test('new habits start at the top left; mature grids keep 28 dates in reading order', () => {
  const state = emptyState(); state.zone = 'UTC';
  const created = Date.parse('2026-10-17T12:00:00Z');
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, created);
  const item = state.items[0]; complete(state, item.id, created);
  const fresh = completionRows(state, item.id, '2026-10-18');
  assert.equal(fresh.length, 28);
  assert.equal(fresh[0].date, '2026-10-17');
  assert.equal(fresh[0].completed, true);
  assert.equal(fresh[1].date, '2026-10-18');
  assert.equal(fresh.at(-1)!.date, '2026-11-13');
  assert.ok(fresh.slice(2).every(row => !row.completed && !row.relapsed));
  const mature = completionRows(state, item.id, '2026-11-20');
  assert.equal(mature.length, 28);
  assert.equal(mature[0].date, '2026-10-24');
  assert.equal(mature[27].date, '2026-11-20');
  assert.ok(mature.every((row, index) => !index || mature[index - 1].date < row.date));
});
