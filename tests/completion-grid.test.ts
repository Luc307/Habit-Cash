import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, complete, completionRows, emptyState, quitFinishDate, saveItem, undo } from '../src/domain/model';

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
  assert.equal(mature[0].date, '2026-11-07');
  assert.equal(mature[27].date, '2026-12-04');
  assert.ok(mature.every((row, index) => !index || mature[index - 1].date < row.date));
});

test('grids advance after day 28, retaining the last week and revealing three new weeks', () => {
  for (const kind of ['habit', 'quit'] as const) {
    const state = emptyState(); state.zone = 'UTC';
    const created = Date.parse('2026-10-17T12:00:00Z');
    saveItem(state, { title: 'Daily', kind, category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, quitDays: 365 }, created);
    const item = state.items[0];
    for (const offset of [0, 21, 42, 210]) {
      // Habit schedules need not color every box for the calendar to advance.
      const first = addDays('2026-10-17', offset);
      const full = completionRows(state, item.id, addDays(first, 27));
      const next = completionRows(state, item.id, addDays(first, 28));
      assert.equal(next.length, 28);
      assert.deepEqual(next.slice(0, 7).map(row => row.date), full.slice(21).map(row => row.date));
      assert.equal(next[7].date, addDays(first, 28));
      assert.equal(next[27].date, addDays(first, 48));
    }
  }
});

test('short quit goals move after each relapse, including beyond the grid, and undo restores them', () => {
  const state = emptyState(); state.zone = 'UTC';
  const created = Date.parse('2026-10-17T12:00:00Z');
  saveItem(state, { title: 'Quit', kind: 'quit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, quitDays: 7 }, created);
  const item = state.items[0];
  const original = quitFinishDate(item, state);
  const relapse = complete(state, item.id, created)!;
  assert.equal(quitFinishDate(item, state), '2026-10-24');
  undo(state, relapse.id, created);
  assert.equal(quitFinishDate(item, state), original);
  for (let day = 0; day < 28; day++) complete(state, item.id, created + day * 86400000);
  assert.equal(quitFinishDate(item, state), '2026-11-20');
  const full = completionRows(state, item.id, '2026-11-13');
  assert.equal(full.length, 28);
  assert.ok(quitFinishDate(item, state)! > full.at(-1)!.date);
  const next = completionRows(state, item.id, '2026-11-14');
  assert.equal(next[0].date, '2026-11-07');
  assert.equal(next.at(-1)!.date, quitFinishDate(item, state));
  const lastRelapse = state.completions.filter(record => record.quitOutcome === 'relapse' && !record.undone).at(-1)!;
  undo(state, lastRelapse.id, created + 28 * 86400000);
  assert.equal(quitFinishDate(item, state), '2026-11-19');
});
