import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeItems, homeDueBadge, returningAfterMissedHabitDay } from '../src/domain/home-items';
import { addDays, complete, dateAt, deleteItem, emptyState, saveItem, startRun, toggleCompletion } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const START = Date.parse('2023-10-24T08:00:00Z'), DAY = 86400000;

test('the overdue badge appears only on unfinished tasks past their due date', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  const today = dateAt(START, state.zone);
  for (const [kind, due] of [['habit', null], ['task', today], ['task', addDays(today, -1)], ['task', null], ['quit', null], ['task', addDays(today, 1)]] as const) {
    saveItem(state, { title: kind, kind, category: 'mind', days: [2], due }, START);
  }
  assert.deepEqual(state.items.map(item => homeDueBadge(state, item, today)), [null, null, 'Overdue', null, null, null]);
  assert.deepEqual(homeItems(state, START).slice(0, 2).map(item => item.id), [state.items[2].id, state.items[1].id]);
  complete(state, state.items[0].id, START);
  complete(state, state.items[2].id, START);
  assert.deepEqual(state.items.map(item => homeDueBadge(state, item, today)), [null, null, null, null, null, null]);
});

test('return prompt requires a previous visit and a fully missed scheduled habit day', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  const yesterday = dateAt(START, state.zone), today = addDays(yesterday, 1);
  saveItem(state, { title: 'Daily habit', kind: 'habit', category: 'mind', days: [2, 3], due: null }, START);
  saveItem(state, { title: 'Tuesday habit', kind: 'habit', category: 'mind', days: [2], due: null }, START);
  assert.equal(returningAfterMissedHabitDay(state, START + DAY), null);
  state.introDay = yesterday;
  assert.equal(returningAfterMissedHabitDay(state, START + DAY), today);
  assert.equal(returningAfterMissedHabitDay(state, START + 3 * DAY), null);
  state.introDay = today;
  assert.equal(returningAfterMissedHabitDay(state, START + DAY), null);
  state.introDay = yesterday;
  complete(state, state.items[0].id, START);
  assert.equal(returningAfterMissedHabitDay(state, START + DAY), null);
});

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
  assert.equal(homeItems(state, START, date).length, 6);
  for (const item of state.items) deleteItem(state, item.id, now);
  for (const restored of [state, parseBackup(JSON.stringify(state))]) {
    for (const selected of [addDays(date, -1), date, addDays(date, 1), dateAt(now, state.zone), addDays(dateAt(now, state.zone), 1)]) {
      assert.deepEqual(homeItems(restored, now, selected), [], selected);
    }
    assert.deepEqual(homeItems(restored, START + 3 * 365 * DAY, date), []);
  }
});

test('active tasks follow due dates and completed tasks disappear at the end of their planning day', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  const date = dateAt(START, state.zone), next = addDays(date, 1);
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: next }, START);
  const item = state.items[0];
  assert.deepEqual(homeItems(state, START, date), []);
  assert.deepEqual(homeItems(state, START + DAY, next).map(i => i.id), [item.id]);
  complete(state, item.id, START + DAY);
  const midnight = Date.parse('2023-10-26T00:00:00Z');
  assert.deepEqual(homeItems(state, midnight - 1).map(i => i.id), [item.id]);
  assert.deepEqual(homeItems(state, midnight, next), []);
  assert.deepEqual(homeItems(state, START + 2 * DAY), []);
});

test('a late task stays checked and can be undone for five minutes across local midnight', () => {
  const state = emptyState(); state.zone = 'Europe/Berlin'; startRun(state, START);
  saveItem(state, { title: 'Late task', kind: 'task', category: 'mind', days: [], due: null }, START);
  const item = state.items[0];
  const midnight = Date.parse('2023-10-24T22:00:00Z'), checkedAt = midnight - 20_000;
  complete(state, item.id, checkedAt);
  const restored = parseBackup(JSON.stringify(state));
  for (const date of ['2023-10-24', '2023-10-25']) {
    assert.deepEqual(homeItems(restored, checkedAt + 299_999, date).map(i => i.id), [item.id]);
    assert.deepEqual(homeItems(restored, checkedAt + 300_000, date), []);
  }
  toggleCompletion(state, item.id, midnight + 30_000, '2023-10-25');
  assert.deepEqual(homeItems(state, midnight + DAY).map(i => i.id), [item.id]);
});

test('a backdated task gets five minutes from the time it was checked', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  saveItem(state, { title: 'Backdated task', kind: 'task', category: 'mind', days: [], due: null }, START);
  const checkedAt = START + DAY;
  complete(state, state.items[0].id, checkedAt, '2023-10-24');
  assert.equal(homeItems(state, checkedAt + 299_999).length, 1);
  assert.equal(homeItems(state, checkedAt + 300_000).length, 0);
});
