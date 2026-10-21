import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complete, emptyState, initializeTracking, replay, saveItem, startRun, undo, upgradeRules } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const START = Date.parse('2026-10-18T09:00:00Z'), HOUR = 3600000;
function setup() {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, START);
  state.runs[0].rules.version = 3;
  for (const [kind, reward] of [['habit', 5], ['task', 12], ['task', 20]] as const) {
    saveItem(state, { title: `${kind} ${reward}`, kind, reward, category: 'mind', days: [0], due: null }, START);
  }
  return state;
}

test('habit and task rewards compound from current stock; undo replays subsequent percentages', () => {
  const state = setup(), run = state.runs[0];
  for (const item of state.items) complete(state, item.id, START);
  let result = replay(state, START)[run.id];
  assert.ok(Math.abs(result.value - 100 * 1.05 * 1.12 * 1.20) < 1e-9);
  assert.ok(Math.abs(result.gains[state.completions[1].id] - 12.6) < 1e-9);
  assert.equal(state.completions[0].rewardUnit, 'percent');
  saveItem(state, { id: state.items[1].id, title: 'Edited', kind: 'task', reward: 5, category: 'mind', days: [], due: null }, START);
  assert.equal(state.completions[1].reward, 12);
  undo(state, state.completions[0].id, START);
  result = replay(state, START)[run.id];
  assert.ok(Math.abs(result.value - 100 * 1.12 * 1.20) < 1e-9);
  assert.equal(result.gains[state.completions[1].id], 12);
  assert.deepEqual(replay(parseBackup(JSON.stringify(state)), START), replay(state, START));
});

test('reward uses decayed value at completion, including low stock, without intermediate rounding', () => {
  const state = setup(), run = state.runs[0], at = START + 24 * HOUR;
  const before = replay(state, at)[run.id].value;
  complete(state, state.items[2].id, at);
  assert.ok(Math.abs(replay(state, at)[run.id].value - before * 1.20) < 1e-9);
  const low = setup(), later = START + 500 * HOUR;
  const lowValue = replay(low, later)[low.runs[0].id].value;
  assert.ok(lowValue < 1);
  complete(low, low.items[2].id, later);
  assert.ok(Math.abs(replay(low, later)[low.runs[0].id].value - lowValue * 1.20) < 1e-9);
});

test('v2 upgrade preserves old fixed rewards, uses percent for new completions, and stays idempotent', () => {
  const state = setup(), run = state.runs[0]; run.rules.version = 2;
  complete(state, state.items[1].id, START);
  const before = replay(state, START + HOUR)[run.id].value;
  initializeTracking(state, START + HOUR);
  assert.equal(run.rules.version, 4);
  assert.equal(replay(state, START + HOUR)[run.id].value, before);
  assert.equal(replay(state, START)[run.id].gains[state.completions[0].id], 12);
  complete(state, state.items[2].id, START + HOUR);
  assert.ok(Math.abs(replay(state, START + HOUR)[run.id].value - before * 1.20) < 1e-9);
  const snapshot = JSON.stringify(state);
  upgradeRules(state, START + HOUR);
  assert.equal(JSON.stringify(state), snapshot);
  assert.deepEqual(replay(parseBackup(snapshot), state.lastSeen), replay(state, state.lastSeen));
  const invalid = JSON.parse(snapshot); invalid.completions[1].rewardUnit = 'dollars';
  assert.throws(() => parseBackup(JSON.stringify(invalid)), /Invalid backup/);
});

test('ended runs keep original rules; rewards cannot revive a zero stock', () => {
  const state = setup(), run = state.runs[0]; run.rules.version = 2;
  initializeTracking(state, START + 2000 * HOUR);
  assert.ok(run.ended !== null);
  assert.equal(run.rules.version, 2);
  complete(state, state.items[2].id, state.lastSeen);
  assert.equal(state.completions[0].run, null);
  assert.equal(replay(state, state.lastSeen)[run.id].value, 0);
});

test('v1 upgrade preserves capped gains at the exact upgrade timestamp', () => {
  const state = setup(), run = state.runs[0];
  run.rules = { version: 1, initial: 100, hourly: .5, gain: 6, cap: 24 };
  for (let i = 0; i < 5; i++) {
    saveItem(state, { title: `Legacy ${i}`, kind: 'task', reward: 20, category: 'mind', days: [], due: null }, START);
    complete(state, state.items.at(-1)!.id, START);
  }
  const before = replay(state, START)[run.id];
  assert.equal(before.value, 124);
  upgradeRules(state, START);
  assert.equal(replay(state, START)[run.id].value, before.value);
  assert.deepEqual(replay(state, START)[run.id].gains, before.gains);
  complete(state, state.items[2].id, START);
  assert.ok(Math.abs(replay(state, START)[run.id].value - 124 * 1.20) < 1e-9);
});
