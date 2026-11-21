import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, attributes, complete, dateAt, dayStart, deleteItem, done, emptyState, planFor, replay, saveItem, startRun, streak, toggleCompletion, touch, undo } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const START = Date.parse('2026-10-24T08:00:00Z'), HOUR = 3600000;
function setup(zone = 'UTC') {
  const state = emptyState(); state.zone = zone;
  startRun(state, START);
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, reward: 12 }, START);
  return state;
}

test('yesterday toggles independently and recalculates stock, attributes, streaks and backups', () => {
  const state = setup(), item = state.items[0], date = dateAt(START, state.zone), now = START + 24 * HOUR;
  complete(state, item.id, START + 24 * HOUR);
  touch(state, now);
  const before = replay(state, now)[state.runs[0].id].value;
  const completion = toggleCompletion(state, item.id, now, date)!;
  assert.equal(completion.at, dayStart(addDays(date, 1), state.zone) - 1);
  assert.equal(completion.reward, 12);
  assert.equal(completion.run, state.runs[0].id);
  assert.ok(replay(state, now)[state.runs[0].id].value > before);
  assert.equal(attributes(state, date).Mind.completed, 1);
  assert.equal(streak(state, item.id, addDays(date, 1)), 2);
  toggleCompletion(state, item.id, now, date);
  assert.equal(done(state, item, date), undefined);
  assert.ok(done(state, item, addDays(date, 1)));
  assert.equal(replay(state, now)[state.runs[0].id].value, before);
  toggleCompletion(state, item.id, now, date);
  assert.equal(parseBackup(JSON.stringify(state)).completions.filter(c => c.date === date && !c.undone).length, 1);
});

test('days before yesterday are read-only for every completion action', () => {
  const state = setup('Europe/Berlin'), item = state.items[0];
  const completion = complete(state, item.id, START)!;
  const now = dayStart('2026-10-26', state.zone);
  const before = JSON.stringify(state.completions);
  assert.throws(() => complete(state, item.id, now, '2026-10-24'), /read-only/);
  assert.throws(() => toggleCompletion(state, item.id, now, '2026-10-24'), /read-only/);
  assert.throws(() => undo(state, completion.id, now), /read-only/);
  assert.equal(JSON.stringify(state.completions), before);
});

test('future days can be previewed but cannot be completed or toggled', () => {
  const state = setup(), item = state.items[0], future = addDays(dateAt(START, state.zone), 1);
  assert.ok(planFor(state, future).entries.some(e => e.item === item.id));
  assert.throws(() => complete(state, item.id, START, future), /Future/);
  const before = JSON.stringify(state);
  assert.throws(() => toggleCompletion(state, item.id, START, future), /Future/);
  assert.equal(JSON.stringify(state), before);
  assert.throws(() => complete(state, item.id, START, '2026-02-30'), /read-only/);
});

test('historical schedules and prices survive edits, archives, deletion and DST', () => {
  const state = setup('Europe/Berlin'), item = state.items[0], date = '2026-10-25', now = START + 48 * HOUR;
  touch(state, now);
  saveItem(state, { id: item.id, title: 'Read', kind: 'habit', category: 'body', days: [2], due: null, reward: 5 }, now);
  item.versions.push({ ...item.versions.at(-1)!, from: '2026-10-27', archived: true });
  deleteItem(state, item.id, now);
  const completion = toggleCompletion(state, item.id, now, date)!;
  assert.equal(completion.reward, 12);
  assert.equal(completion.at, Date.parse('2026-10-25T22:59:59.999Z'));
  assert.equal(attributes(state, date).Mind.completed, 1);
  assert.equal(parseBackup(JSON.stringify(state)).completions.length, 1);
  assert.throws(() => complete(state, item.id, now, '2026-10-23'), /read-only/);
});

test('today can be unchecked without a run; tasks can be checked again after undo', () => {
  const state = setup(), item = state.items[0], date = dateAt(START, state.zone);
  state.runs = [];
  assert.equal(toggleCompletion(state, item.id, START)!.run, null);
  toggleCompletion(state, item.id, START);
  assert.equal(done(state, item, date), undefined);
  saveItem(state, { title: 'Task', kind: 'task', category: 'life', days: [], due: null }, START);
  const task = state.items[1];
  toggleCompletion(state, task.id, START);
  toggleCompletion(state, task.id, START);
  toggleCompletion(state, task.id, START);
  assert.equal(state.completions.filter(c => c.item === task.id && !c.undone).length, 1);
  assert.equal(done(state, task, addDays(date, -1)), undefined);
  assert.equal(parseBackup(JSON.stringify(state)).completions.length, 3);
});

test('ended runs accept yesterday’s undo without reviving or changing a later run', () => {
  const state = setup(), item = state.items[0], run = state.runs[0];
  run.rules = { version: 1, initial: 100, hourly: .5, gain: 6, cap: 24 };
  const completion = complete(state, item.id, START + 196 * HOUR)!;
  touch(state, START + 213 * HOUR);
  startRun(state, START + 213 * HOUR);
  const later = replay(state, state.lastSeen)[state.runs[1].id].value;
  toggleCompletion(state, item.id, state.lastSeen, completion.date);
  assert.equal(run.ended, START + 200 * HOUR);
  assert.equal(replay(state, state.lastSeen)[state.runs[1].id].value, later);
  toggleCompletion(state, item.id, state.lastSeen, completion.date);
  assert.ok(run.ended !== null);
  assert.ok(replay(state, state.lastSeen)[run.id].ended !== null);
  assert.equal(parseBackup(JSON.stringify(state)).runs.length, 2);
});
