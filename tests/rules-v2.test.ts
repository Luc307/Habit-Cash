import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartPoints, complete, dateAt, deleteItem, emptyState, hourProgress, opportunities, planFor, replay, saveItem, startRun, touch, undo, upgradeRules } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const START = Date.parse('2026-10-17T09:00:00Z'), HOUR = 3600000;
function setup() {
  const state = emptyState(); state.zone = 'UTC';
  startRun(state, START);
  state.runs[0].rules.version = 2;
  return state;
}
test('hourly one percent compounds correctly and intrahour loss is uneven and repeatable', () => {
  const state = setup(), run = state.runs[0];
  assert.ok(Math.abs(replay(state, START + HOUR)[run.id].value - 99) < 1e-9);
  assert.ok(Math.abs(replay(state, START + 24 * HOUR)[run.id].value - 100 * .99 ** 24) < 1e-9);
  assert.notEqual(hourProgress(START, 1 / 6), 1 / 6);
  assert.equal(hourProgress(START, 0), 0); assert.equal(hourProgress(START, 1), 1);
  const halfway = replay(state, START + HOUR / 2)[run.id].value;
  assert.ok(halfway < 100 && halfway > 99);
  const offline = structuredClone(state); touch(offline, START + 24 * HOUR);
  assert.deepEqual(replay(offline, START + 24 * HOUR), replay(state, START + 24 * HOUR));
  assert.ok(chartPoints(state, run, START + 24 * HOUR, 7).length >= 144);
});

test('each completion earns its price without a daily cap; edits do not change past gains', () => {
  const state = setup();
  for (const reward of [5, 12, 20, 20]) {
    saveItem(state, { title: `Task ${reward}`, kind: 'task', category: 'body', days: [], due: null, reward, color: '#80FFE8' }, START);
    complete(state, state.items.at(-1)!.id, START);
  }
  const run = state.runs[0];
  assert.equal(replay(state, START)[run.id].value, 157);
  const item = state.items[2];
  saveItem(state, { id: item.id, title: 'Edited', kind: 'task', category: 'mind', days: [], due: null, reward: 5 }, START + 1000);
  assert.equal(replay(state, START)[run.id].gains[state.completions[2].id], 20);
  assert.equal(parseBackup(JSON.stringify(state)).items[0].versions[0].reward, 5);
  undo(state, state.completions[2].id, START + 1000);
  assert.equal(replay(state, START)[run.id].gains[state.completions[2].id], undefined);
});

test('same-day planning, completion matrices and immediate deletion preserve earned history', () => {
  const state = setup(), today = dateAt(START, state.zone);
  saveItem(state, { title: 'Read', kind: 'habit', category: 'craft', days: [6], due: null, reward: 12 }, START);
  const item = state.items[0];
  assert.ok(planFor(state, today).entries.some(e => e.item === item.id));
  complete(state, item.id, START);
  assert.equal(opportunities(state, item.id, today, today)[0].completed, true);
  deleteItem(state, item.id, START + 1000);
  assert.equal(item.deleted, true); assert.equal(planFor(state, today).entries.length, 0);
  assert.equal(replay(state, START)[state.runs[0].id].gains[state.completions[0].id], 12);
  assert.throws(() => complete(state, item.id, START + 1000), /no longer exists/);
  assert.equal(parseBackup(JSON.stringify(state)).items[0].deleted, true);
});

test('upgrading an active legacy run preserves its value and recorded gains', () => {
  const state = setup(), run = state.runs[0];
  run.rules = { version: 1, initial: 100, hourly: .5, gain: 6, cap: 24 };
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: null }, START);
  complete(state, state.items[0].id, START);
  const before = replay(state, START + HOUR)[run.id].value;
  upgradeRules(state, START + HOUR);
  assert.equal(replay(state, START + HOUR)[run.id].value, before);
  assert.ok(Math.abs(replay(state, Date.parse('2026-10-18T00:00:00Z'))[run.id].value - before * .95) < 1e-9);
  assert.equal(replay(state, START + 2 * HOUR)[run.id].gains[state.completions[0].id], 6);
  assert.equal(parseBackup(JSON.stringify(state)).runs[0].upgradedAt, START + HOUR);
});

test('switching a habit to a task preserves earlier habit completions and plans in backups', () => {
  const state = setup();
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, START);
  complete(state, state.items[0].id, START);
  complete(state, state.items[0].id, START + 24 * HOUR);
  saveItem(state, { id: state.items[0].id, title: 'Read once', kind: 'task', category: 'mind', days: [], due: null }, START + 48 * HOUR);
  assert.equal(state.items[0].kind, 'task');
  assert.equal(planFor(state, '2026-10-19').entries.length, 0);
  assert.equal(parseBackup(JSON.stringify(state)).completions.length, 2);
});

test('hour boundaries do not cause a price jump, and DST counts real clock hours', () => {
  const state = setup(), run = state.runs[0];
  const before = replay(state, START + HOUR - 1)[run.id].value;
  const after = replay(state, START + HOUR + 1)[run.id].value;
  assert.ok(before >= 99 && after <= 99 && before - after < .00001);
  const dst = emptyState(); dst.zone = 'Europe/Berlin';
  const start = Date.parse('2026-10-24T22:00:00Z'); startRun(dst, start);
  dst.runs[0].rules.version = 2;
  assert.ok(Math.abs(replay(dst, start + 25 * HOUR)[dst.runs[0].id].value - 100 * .99 ** 25) < 1e-9);
});
