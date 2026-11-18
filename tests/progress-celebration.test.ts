import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimProgressCelebration } from '../src/domain/progress-celebration';
import { complete, emptyState, initializeTracking, replay, saveItem, startRun, toggleCompletion } from '../src/domain/model';
import { accountData, accountFingerprint, preserveDeviceState } from '../src/domain/account';
import { restoreState, storedState } from '../src/data/persistence';

const NOW = Date.parse('2026-11-18T12:00:00Z');
function setup() {
  const state = emptyState(); state.zone = 'UTC'; state.tourCompleted = true; startRun(state, NOW);
  for (const title of ['Read', 'Walk']) saveItem(state, { title, kind: 'habit', category: 'mind', days: [3], due: null }, NOW);
  return state;
}
test('perfect day requires a fresh check-in, all planned habits, and only celebrates once', () => {
  const state = setup();
  let before = structuredClone(state);
  complete(state, state.items[0].id, NOW);
  assert.equal(claimProgressCelebration(before, state, NOW), null);
  before = structuredClone(state);
  complete(state, state.items[1].id, NOW);
  assert.equal(claimProgressCelebration(before, state, NOW)?.kind, 'perfect');
  toggleCompletion(state, state.items[1].id, NOW);
  before = structuredClone(state); complete(state, state.items[1].id, NOW);
  assert.equal(claimProgressCelebration(before, state, NOW), null);
});
test('loading existing progress, backfills, empty days and the tutorial never celebrate', () => {
  const state = setup();
  complete(state, state.items[0].id, NOW); complete(state, state.items[1].id, NOW);
  assert.equal(claimProgressCelebration(structuredClone(state), state, NOW), null);
  assert.equal(claimProgressCelebration(emptyState(), state, NOW + 86400000), null);
  state.tourCompleted = false;
  assert.equal(claimProgressCelebration(emptyState(), state, NOW), null);
});
test('a newly earned Quit milestone takes priority; old milestones stay quiet', () => {
  const state = setup();
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, quitDays: 1 }, NOW);
  const before = structuredClone(state);
  initializeTracking(state, NOW + 86400000);
  const milestone = state.completions.find(c => c.quitOutcome === 'milestone')!;
  const stockGain = replay(state, NOW + 86400000)[milestone.run!].gains[milestone.id];
  assert.ok(stockGain > 0);
  assert.deepEqual(claimProgressCelebration(before, state, NOW + 86400000), {
    kind: 'quit', title: 'Quit complete.', detail: 'Smoking', stockGain,
  });
  delete state.celebrationDay;
  assert.equal(claimProgressCelebration(before, state, NOW + 4 * 86400000), null);
});

test('celebration claim survives restart and stays on this device during account sync', () => {
  const state = setup(), fingerprint = accountFingerprint(state);
  state.celebrationDay = '2026-11-18';
  assert.equal(restoreState(JSON.parse(JSON.stringify(storedState(state)))).celebrationDay, state.celebrationDay);
  assert.equal(accountFingerprint(state), fingerprint);
  assert.equal(accountData(state).celebrationDay, undefined);
  assert.equal(preserveDeviceState(emptyState(), state).celebrationDay, state.celebrationDay);
});

test('a relapse prevents a perfect day and a new task keeps it unfinished', () => {
  const state = setup();
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: null }, NOW);
  let before = structuredClone(state);
  complete(state, state.items[0].id, NOW); complete(state, state.items[1].id, NOW);
  assert.equal(claimProgressCelebration(before, state, NOW), null);
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, NOW);
  complete(state, state.items[3].id, NOW);
  before = structuredClone(state); complete(state, state.items[2].id, NOW);
  assert.equal(claimProgressCelebration(before, state, NOW), null);
});
