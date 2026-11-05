import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeItems } from '../src/domain/home-items';
import { addDays, complete, dateAt, deleteItem, emptyState, saveItem, startRun } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const START = Date.parse('2023-10-24T08:00:00Z'), DAY = 86400000;

test('deleted tasks, habits and quits stay absent on every day after backup or account restore', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  for (const kind of ['task', 'habit', 'quit'] as const) {
    for (const completed of [false, true]) {
      saveItem(state, { title: `${kind} ${completed}`, kind, category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, START);
      const item = state.items.at(-1)!;
      if (completed) complete(state, item.id, START);
    }
  }
  const date = dateAt(START, state.zone), now = START + 2 * DAY;
  assert.equal(homeItems(state, now, date).length, 6);
  for (const item of state.items) deleteItem(state, item.id, now);
  for (const restored of [state, parseBackup(JSON.stringify(state))]) {
    for (const selected of [addDays(date, -1), date, addDays(date, 1), dateAt(now, state.zone), addDays(dateAt(now, state.zone), 1)]) {
      assert.deepEqual(homeItems(restored, now, selected), [], selected);
    }
    assert.deepEqual(homeItems(restored, START + 3 * 365 * DAY, date), []);
  }
});

test('active tasks follow due dates and show completed tasks only on their completion day', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  const date = dateAt(START, state.zone), next = addDays(date, 1);
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: next }, START);
  const item = state.items[0];
  assert.deepEqual(homeItems(state, START, date), []);
  assert.deepEqual(homeItems(state, START + DAY, next).map(i => i.id), [item.id]);
  complete(state, item.id, START + DAY);
  assert.deepEqual(homeItems(state, START + 2 * DAY, next).map(i => i.id), [item.id]);
  assert.deepEqual(homeItems(state, START + 2 * DAY), []);
});
