import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBackup } from '../src/data/validate';
import { accountData, accountFingerprint, competitionPlanning } from '../src/domain/account';
import { localRunOffer } from '../src/domain/competitive';
import { complete, emptyState, replay, saveItem, startRun, undo } from '../src/domain/model';
import { latestStockGain, personalGoalWeek, parseEuroAmount, savePersonalGoal, updatePersonalGoalAmount } from '../src/domain/personal-stock-goal';

const MONDAY = Date.parse('2026-11-16T12:00:00Z');
const DAY = 86_400_000;

function setup() {
  const state = emptyState();
  state.zone = 'Europe/Berlin';
  startRun(state, MONDAY - DAY);
  for (const title of ['Run', 'Stretch']) {
    saveItem(state, { title, kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, reward: 12 }, MONDAY - DAY);
  }
  return state;
}

test('latest gain uses the displayed run and actual replay amount, and falls back on undo', () => {
  const state = setup();
  const [run] = state.runs;
  const [running, stretching] = state.items;
  complete(state, running.id, MONDAY + DAY);
  complete(state, stretching.id, MONDAY + DAY + 1, '2026-11-16');
  const replayAt = (now: number) => replay(state, now)[run.id];
  const now = MONDAY + DAY + 1;
  const gain = replayAt(now).gains[state.completions[1].id];
  assert.ok(gain > 0);
  assert.deepEqual(latestStockGain(state, run.id, replayAt(now).gains), { title: 'Stretch', gain });
  assert.deepEqual(latestStockGain(state, run.id, replayAt(now).gains, [running.id]), { title: 'Run', gain: replayAt(now).gains[state.completions[0].id] });
  undo(state, state.completions[1].id, now + 1);
  const gains = replayAt(now + 1).gains;
  assert.deepEqual(latestStockGain(state, run.id, gains), { title: 'Run', gain: gains[state.completions[0].id] });
  assert.equal(latestStockGain(state, 'new-run', gains), undefined);
  assert.equal(latestStockGain(state, run.id, { [state.completions[0].id]: -5 }), undefined);
});

test('weekly goal progress counts linked habit check-ins by planning date', () => {
  const state = setup();
  const [running, stretching] = state.items;
  savePersonalGoal(state, 'My first 5K', [running.id]);
  complete(state, running.id, MONDAY - DAY);
  complete(state, running.id, MONDAY);
  complete(state, stretching.id, MONDAY);
  complete(state, running.id, MONDAY + DAY);
  assert.equal(personalGoalWeek(state, '2026-11-17').checkIns, 2);
  undo(state, state.completions[3].id, MONDAY + DAY + 1);
  assert.equal(personalGoalWeek(state, '2026-11-17').checkIns, 1);
  assert.equal(personalGoalWeek(state, '2026-11-23').checkIns, 0);
});

test('personal goals round-trip in account backups and stay out of competition planning', () => {
  const state = setup();
  const [running] = state.items;
  const before = accountFingerprint(state);
  assert.equal(parseBackup(JSON.stringify(accountData(state))).personalGoal, undefined);
  savePersonalGoal(state, '  Ein Lauf für mich  ', [running.id, running.id, 'missing']);
  const expected = { title: 'Ein Lauf für mich', habits: [running.id] };
  assert.deepEqual(parseBackup(JSON.stringify(accountData(state))).personalGoal, expected);
  assert.notEqual(accountFingerprint(state), before);
  assert.equal(competitionPlanning(state).personalGoal, undefined);
  assert.equal(localRunOffer(state, MONDAY)?.planning?.personalGoal, undefined);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, personalGoal: { ...expected, habits: ['missing'] } })), /Invalid backup/);
  savePersonalGoal(state, '', []);
  assert.equal(accountFingerprint(state), before);
});

test('real euro progress is stored in cents and stays separate from habit and stock gains', () => {
  const state = setup(), habit = state.items[0];
  assert.equal(parseEuroAmount('12,50'), 1250);
  assert.equal(parseEuroAmount('0.01'), 1);
  assert.equal(parseEuroAmount('1e3'), null);
  savePersonalGoal(state, 'Earn €1,000', [habit.id], { target: 100_000, current: 12_550 });
  const checkIn = complete(state, habit.id, MONDAY)!;
  assert.ok(replay(state, MONDAY)[state.runs[0].id].gains[checkIn.id] > 0);
  assert.equal(personalGoalWeek(state, '2026-11-16').checkIns, 1);
  assert.deepEqual(parseBackup(JSON.stringify(accountData(state))).personalGoal?.euro, { target: 100_000, current: 12_550 });
  const beforeAmountUpdate = replay(state, MONDAY)[state.runs[0].id].value;
  updatePersonalGoalAmount(state, 25_075);
  assert.deepEqual(state.personalGoal, { title: 'Earn €1,000', habits: [habit.id], euro: { target: 100_000, current: 25_075 } });
  assert.equal(replay(state, MONDAY)[state.runs[0].id].value, beforeAmountUpdate);
  assert.throws(() => savePersonalGoal(state, 'Earn €1,000', [habit.id], { target: 0, current: 10 }), /valid euro/);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, personalGoal: { ...state.personalGoal, euro: { target: 100_000, current: -1 } } })), /Invalid backup/);
});

test('goal week attributes only linked habits and only gains from the displayed stock run', () => {
  const state = setup();
  const [running, stretching] = state.items;
  savePersonalGoal(state, 'My first 5K', [running.id]);
  const [run] = state.runs;
  const monday = complete(state, running.id, MONDAY)!;
  const unrelated = complete(state, stretching.id, MONDAY)!;
  const tuesday = complete(state, running.id, MONDAY + DAY)!;
  complete(state, running.id, MONDAY + DAY * 2);
  const gains = { [monday.id]: 12, [tuesday.id]: 15, [unrelated.id]: 100 };
  assert.deepEqual(personalGoalWeek(state, '2026-11-17', run.id, gains), {
    days: [1, 1, 0, 0, 0, 0, 0],
    checkIns: 2,
    byHabit: new Map([[running.id, { checkIns: 2, stockGain: 27 }]]),
    stockGain: 27,
  });
  assert.equal(personalGoalWeek(state, '2026-11-17', 'another-run', gains).stockGain, 0);
  undo(state, tuesday.id, MONDAY + DAY + 1);
  assert.equal(personalGoalWeek(state, '2026-11-17', run.id, gains).stockGain, 12);
});
