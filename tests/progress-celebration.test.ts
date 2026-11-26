import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimProgressCelebration, savedCheckInScene } from '../src/domain/progress-celebration';
import { complete, emptyState, initializeTracking, replay, saveItem, startRun, toggleCompletion } from '../src/domain/model';
import { accountData, accountFingerprint, preserveDeviceState } from '../src/domain/account';
import { restoreState, storedState } from '../src/data/persistence';

const NOW = Date.parse('2026-11-18T12:00:00Z');
function setup() {
  const state = emptyState(); state.zone = 'UTC'; state.tourCompleted = true; startRun(state, NOW);
  for (const title of ['Read', 'Walk']) saveItem(state, { title, kind: 'habit', category: 'mind', days: [3], due: null }, NOW);
  return state;
}

test('a fresh Home check-in uses the committed stock change and combines earned milestones', () => {
  const state = setup();
  let before = structuredClone(state);
  const first = complete(state, state.items[0].id, NOW)!;
  const request = { item: first.item, date: first.date };
  const scene = savedCheckInScene(before, state, NOW, request, []);
  assert.equal(scene?.kind, 'check-in');
  assert.equal(scene?.firstToday, true);
  assert.equal(scene?.title, 'Read');
  assert.equal(scene?.before, replay(before, NOW)[first.run!].value);
  assert.equal(scene?.after, replay(state, NOW)[first.run!].value);
  assert.ok((scene?.after ?? 0) > (scene?.before ?? 0));
  before = structuredClone(state);
  const second = complete(state, state.items[1].id, NOW)!;
  const perfect = claimProgressCelebration(before, state, NOW)!;
  const goal = { kind: 'goal', title: 'Rising Star', detail: 'Permanent bonus.', value: 200 } as const;
  const next = savedCheckInScene(before, state, NOW, { item: second.item, date: second.date }, [goal, perfect]);
  assert.equal(next?.firstToday, false);
  assert.deepEqual(next?.awards, [goal, perfect]);
});

test('check-in scenes exclude retries without changes, undo, backfills, relapse and syncing', () => {
  const state = setup();
  const before = structuredClone(state);
  const first = complete(state, state.items[0].id, NOW)!;
  const request = { item: first.item, date: first.date };
  assert.equal(savedCheckInScene(state, state, NOW, request, []), null);
  assert.equal(savedCheckInScene(before, state, NOW, { ...request, date: '2026-11-17' }, []), null);
  assert.equal(savedCheckInScene(before, state, NOW, undefined, []), null);
  const checked = structuredClone(state);
  toggleCompletion(state, first.item, NOW);
  assert.equal(savedCheckInScene(checked, state, NOW, request, []), null);
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'mind', days: [3], due: null }, NOW);
  const quit = state.items.at(-1)!;
  const prior = structuredClone(state);
  const relapse = complete(state, quit.id, NOW)!;
  assert.equal(savedCheckInScene(prior, state, NOW, { item: relapse.item, date: relapse.date }, []), null);
});

test('a habit scene credits only its check-in when the same save settles a Quit reward', () => {
  const state = setup();
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, quitDays: 1, reward: 20 }, NOW);
  saveItem(state, { title: 'Thursday walk', kind: 'habit', category: 'mind', days: [4], due: null, reward: 5 }, NOW);
  const before = structuredClone(state);
  const nextDay = NOW + 86400000;
  initializeTracking(state, nextDay);
  const completion = complete(state, state.items.at(-1)!.id, nextDay)!;
  const award = claimProgressCelebration(before, state, nextDay)!;
  assert.equal(award.kind, 'quit');
  const scene = savedCheckInScene(before, state, nextDay, { item: completion.item, date: completion.date }, [award])!;
  const result = replay(state, nextDay)[completion.run!];
  assert.deepEqual(scene.awards, []);
  assert.ok(Math.abs(scene.after - scene.before - result.gains[completion.id]) < 1e-9);
});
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
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, quitDays: 1, reward: 12 }, NOW);
  const before = structuredClone(state);
  initializeTracking(state, NOW + 86400000);
  assert.deepEqual(claimProgressCelebration(before, state, NOW + 86400000), {
    kind: 'quit', title: 'Quit complete.', detail: 'Smoking', rewardPercent: 12,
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
