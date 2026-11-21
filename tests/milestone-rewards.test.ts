import test from 'node:test';
import assert from 'node:assert/strict';
import { earnedGoals, equipStockGoals } from '../src/domain/goals';
import { habitBoost } from '../src/domain/milestone-rewards';
import { complete, emptyState, replay, saveItem, startRun, undo, initializeTracking, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { rawCompetitiveState } from '../src/domain/competitive';

test('boosts are permanent across runs, apply only after claiming, and never stack', () => {
  const claims = [{ goal: 200, run: 'run', at: 1000 }, { goal: 2500, run: 'run', at: 1000 }, { goal: 5000, run: 'run', at: 1000 }];
  assert.equal(habitBoost(claims, 'run', 1000), 0);
  assert.equal(habitBoost(claims, 'run', 1001), 1);
  assert.equal(habitBoost(claims, 'other', 1001), 1);
  assert.equal(habitBoost(claims, 'run', 1000 + 365 * 86400000), 1);
  claims.push({ goal: 10000, run: 'run', at: 1000 });
  assert.equal(habitBoost(claims, 'other', 1001), 1.5);
});

test('habit boost adds to daily-base gains, leaves tasks unchanged, and undo removes the entire gain', () => {
  const at = Date.UTC(2026, 9, 22), state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Habit', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 5 }, at);
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: null, reward: 5 }, at);
  startRun(state, at); const run = state.runs[0];
  state.milestoneRewards = [{ goal: 200, run: run.id, at }];
  complete(state, state.items[0].id, at + 1000); complete(state, state.items[1].id, at + 1000);
  const result = replay(state, at + 1000)[run.id];
  assert.equal(result.gains[state.completions[0].id], 5.25);
  assert.equal(result.gains[state.completions[1].id], 5);
  const raw = replay(rawCompetitiveState(state), at + 1000)[run.id];
  assert.equal(raw.gains[state.completions[0].id], 5);
  assert.equal(state.milestoneRewards.length, 1);
  undo(state, state.completions[0].id, at + 2000);
  assert.equal(replay(state, at + 2000)[run.id].gains[state.completions[0].id] ?? 0, 0);
});

test('reward claims survive backups, reject unearned goals and cannot be claimed twice', () => {
  const at = Date.UTC(2026, 9, 22), state = emptyState(); initializeTracking(state, at);
  const run = state.runs[0]; touch(state, at + 1000);
  state.milestoneRewards = [{ goal: 200, run: run.id, at: at + 1000 }];
  assert.throws(() => parseBackup(JSON.stringify(state)), /Invalid backup/);
  run.effects = [0,1,2].map(i => ({ id: `effect${i}`, at, factor: 1.3 }));
  assert.equal(parseBackup(JSON.stringify(state)).milestoneRewards?.length, 1);
  state.milestoneRewards.push({ ...state.milestoneRewards[0] });
  assert.throws(() => parseBackup(JSON.stringify(state)), /Invalid backup/);
});

test('competition removes boost gains from subsequent daily capital without changing personal stock', () => {
  const at = Date.UTC(2026, 9, 22), state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Habit', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 5 }, at);
  startRun(state, at); const run = state.runs[0];
  state.milestoneRewards = [{ goal: 200, run: run.id, at }];
  complete(state, state.items[0].id, at + 1000);
  touch(state, at + 86400000);
  const personalBase = run.daily!.days.at(-1)!.base;
  const raw = rawCompetitiveState(state);
  const rawBase = raw.runs[0].daily!.days.at(-1)!.base;
  assert.ok(Math.abs(personalBase - rawBase - .25) < 1e-8);
  assert.equal(run.daily!.days.at(-1)!.base, personalBase);
  assert.equal(raw.milestoneRewards, undefined);
});

test('crossing multiple stock goals equips the highest title and boost once', () => {
  const at = Date.UTC(2026, 9, 22), state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Habit', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 5 }, at);
  startRun(state, at);
  const run = state.runs[0];
  run.effects = Array.from({ length: 7 }, (_, i) => ({ id: `effect${i}`, at, factor: 1.3 }));
  touch(state, at);

  assert.equal(equipStockGoals(state, at)?.title, 'On the Rise');
  assert.equal(state.title, 'On the Rise');
  assert.deepEqual(state.milestoneRewards?.map(claim => claim.goal), [200, 500]);
  assert.equal(habitBoost(state.milestoneRewards, run.id, at + 1), .5);
  assert.equal(equipStockGoals(state, at + 1), undefined);
});

test('a stock goal reward survives undo and backup validation without changing the earning check-in', () => {
  const at = Date.UTC(2026, 9, 22), state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Habit', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 5 }, at);
  startRun(state, at);
  const run = state.runs[0];
  run.effects = Array.from({ length: 3 }, (_, i) => ({ id: `effect${i}`, at: at + i, factor: 1.25 }));
  const checkIn = complete(state, state.items[0].id, at + 1000)!;
  const gain = replay(state, at + 1000)[run.id].gains[checkIn.id];

  assert.equal(equipStockGoals(state, at + 1000)?.title, 'Rising Star');
  assert.equal(replay(state, at + 1000)[run.id].gains[checkIn.id], gain);
  undo(state, checkIn.id, at + 2000);

  const restored = parseBackup(JSON.stringify(state));
  assert.equal(restored.title, 'Rising Star');
  assert.equal(habitBoost(restored.milestoneRewards, run.id, at + 2000), .25);
  assert.deepEqual(earnedGoals(restored, at + 2000).map(goal => goal.title), ['Rising Star']);
});
