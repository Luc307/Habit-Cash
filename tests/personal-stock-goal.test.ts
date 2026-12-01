import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBackup } from '../src/data/validate';
import { accountData, accountFingerprint, competitionPlanning } from '../src/domain/account';
import { localRunOffer } from '../src/domain/competitive';
import { complete, emptyState, replay, saveItem, startRun, undo } from '../src/domain/model';
import { deletePersonalGoal, GOAL_NOTES_MAX_LENGTH, latestStockGain, personalGoalHabits, personalGoals, personalGoalWeek, parseGoalAmount, primaryPersonalGoal, savePersonalGoal, setPrimaryPersonalGoal, updatePersonalGoalAmount, updatePersonalGoalNotes } from '../src/domain/personal-stock-goal';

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
  const goal = savePersonalGoal(state, 'My first 5K', [running.id]);
  complete(state, running.id, MONDAY - DAY);
  complete(state, running.id, MONDAY);
  complete(state, stretching.id, MONDAY);
  complete(state, running.id, MONDAY + DAY);
  assert.equal(personalGoalWeek(state, goal.habits, '2026-11-17').checkIns, 2);
  undo(state, state.completions[3].id, MONDAY + DAY + 1);
  assert.equal(personalGoalWeek(state, goal.habits, '2026-11-17').checkIns, 1);
  assert.equal(personalGoalWeek(state, goal.habits, '2026-11-23').checkIns, 0);
});

test('goals can link older archived habits and Quit objectives, but only credit Quit milestones', () => {
  const state = setup();
  const [running, stretching] = state.items;
  const run = state.runs[0];
  const checkIn = complete(state, running.id, MONDAY)!;
  running.versions.push({ ...running.versions[0], from: '2026-11-17', archived: true });
  stretching.deleted = true;
  saveItem(state, { title: 'Quit smoking', kind: 'quit', category: 'mind', days: [1], due: null }, MONDAY);
  saveItem(state, { title: 'Buy shoes', kind: 'task', category: 'mind', days: [], due: null }, MONDAY);
  const [, , quit, task] = state.items;
  assert.deepEqual(personalGoalHabits(state.items).map(item => item.id), [running.id, quit.id]);
  const goal = savePersonalGoal(state, 'Get fit', [running.id, stretching.id, quit.id, task.id]);
  assert.deepEqual(goal.habits, [running.id, quit.id]);
  state.completions.push(
    { ...checkIn, id: 'relapse', item: quit.id, kind: 'quit', quitOutcome: 'relapse' },
    { ...checkIn, id: 'milestone', item: quit.id, kind: 'quit', quitOutcome: 'milestone' },
  );
  const week = personalGoalWeek(state, goal.habits, '2026-11-16', run.id, { [checkIn.id]: 10, relapse: 100, milestone: 20 });
  assert.equal(week.checkIns, 2);
  assert.deepEqual(week.byHabit.get(quit.id), { checkIns: 1, stockGain: 20 });
  assert.equal(week.stockGain, 30);
});

test('independent goals round-trip, update and delete by ID, and stay out of competition planning', () => {
  const state = setup();
  const [running, stretching] = state.items;
  const first = savePersonalGoal(state, '  Run 100 km  ', [running.id, running.id, 'missing'], { target: 10_000, current: 1_255, unit: 'km' });
  const second = savePersonalGoal(state, first.title, [stretching.id], { target: 2_000, current: 100, unit: 'books' });
  assert.notEqual(first.id, second.id);
  assert.equal(parseGoalAmount('12,55'), 1255);
  assert.equal(parseGoalAmount('1e3'), null);
  assert.deepEqual(first.habits, [running.id]);
  assert.deepEqual(personalGoals(parseBackup(JSON.stringify(accountData(state)))), [second, first]);
  assert.equal(competitionPlanning(state).personalGoals, undefined);
  assert.equal(localRunOffer(state, MONDAY)?.planning?.personalGoals, undefined);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, personalGoals: [first, first] })), /Invalid backup/);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, personalGoals: [{ ...first, habits: ['missing'] }] })), /Invalid backup/);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, personalGoals: [{ ...first, progress: { target: 0, current: 0, unit: '' } }] })), /Invalid backup/);

  complete(state, running.id, MONDAY);
  const value = replay(state, MONDAY)[state.runs[0].id].value;
  updatePersonalGoalAmount(state, first.id, 2_575);
  assert.equal(personalGoals(state).find(goal => goal.id === first.id)?.progress?.current, 2_575);
  assert.equal(personalGoalWeek(state, first.habits, '2026-11-16').checkIns, 1);
  assert.equal(personalGoalWeek(state, second.habits, '2026-11-16').checkIns, 0);
  assert.equal(replay(state, MONDAY)[state.runs[0].id].value, value);
  assert.throws(() => updatePersonalGoalAmount(state, first.id, 4_000, first.progress), /target changed/);
  assert.throws(() => savePersonalGoal(state, 'Longer run', first.habits, first.progress, { id: first.id, expected: first }), /goal changed/);
  const edited = savePersonalGoal(state, 'Read 20 books', second.habits, second.progress, { id: second.id });
  assert.equal(edited.id, second.id);
  deletePersonalGoal(state, first.id);
  assert.deepEqual(personalGoals(state), [edited]);
  const draft = { id: 'one-create-attempt', create: true };
  const created = savePersonalGoal(state, 'Draft', [], undefined, draft);
  assert.equal(savePersonalGoal(state, 'Draft', [], undefined, draft), created);
  assert.deepEqual(personalGoals(state), [created, edited]);
  assert.throws(() => updatePersonalGoalAmount(state, first.id, 0), /no longer/);
});

test('legacy euro goal keeps its ID and exact amount until first goal edit', () => {
  const state = setup();
  state.personalGoal = { title: 'Save', habits: [], euro: { target: 100_000, current: 12_550 } };
  const before = accountFingerprint(state);
  const [legacy] = personalGoals(parseBackup(JSON.stringify(accountData(state))));
  assert.deepEqual(legacy.progress, { target: 100_000, current: 12_550, unit: '€' });
  assert.deepEqual(personalGoals(state), [legacy]);
  assert.equal(accountFingerprint(state), before);
  assert.equal(competitionPlanning(state).personalGoal, undefined);
  updatePersonalGoalAmount(state, legacy.id, 25_075);
  assert.equal(state.personalGoal, undefined);
  assert.deepEqual(personalGoals(state), [{ ...legacy, progress: { target: 100_000, current: 25_075, unit: '€' } }]);
});

test('goal notes survive ordinary edits and backups, and stay private', () => {
  const state = setup();
  state.personalGoal = { title: 'Save', habits: [], euro: { target: 100_000, current: 12_550 } };
  const id = 'legacy-goal';
  const notes = 'Set aside a little each week.\n\nReview on Sunday.\nCheck the budget and adjust next month’s target if needed.';
  updatePersonalGoalNotes(state, id, ` ${notes}\n`, '');
  const goal = personalGoals(state)[0];
  assert.equal(savePersonalGoal(state, 'Save each week', [], goal.progress, { id }).notes, notes);
  assert.equal(personalGoals(parseBackup(JSON.stringify(accountData(state))))[0].notes, notes);
  assert.equal(competitionPlanning(state).personalGoals, undefined);
  assert.throws(() => updatePersonalGoalNotes(state, id, 'Old draft', ''), /notes changed/);
  assert.throws(() => updatePersonalGoalNotes(state, id, 'x'.repeat(GOAL_NOTES_MAX_LENGTH + 1), notes), /characters/);
  updatePersonalGoalNotes(state, id, '  ', notes);
  assert.equal(personalGoals(parseBackup(JSON.stringify(state)))[0].notes, null);
});

test('goal week attributes only linked habits and only gains from the displayed stock run', () => {
  const state = setup();
  const [running, stretching] = state.items;
  const goal = savePersonalGoal(state, 'My first 5K', [running.id]);
  const [run] = state.runs;
  const monday = complete(state, running.id, MONDAY)!;
  const unrelated = complete(state, stretching.id, MONDAY)!;
  const tuesday = complete(state, running.id, MONDAY + DAY)!;
  complete(state, running.id, MONDAY + DAY * 2);
  const gains = { [monday.id]: 12, [tuesday.id]: 15, [unrelated.id]: 100 };
  assert.deepEqual(personalGoalWeek(state, goal.habits, '2026-11-17', run.id, gains), {
    days: [1, 1, 0, 0, 0, 0, 0],
    checkIns: 2,
    byHabit: new Map([[running.id, { checkIns: 2, stockGain: 27 }]]),
    stockGain: 27,
  });
  assert.equal(personalGoalWeek(state, goal.habits, '2026-11-17', 'another-run', gains).stockGain, 0);
  undo(state, tuesday.id, MONDAY + DAY + 1);
  assert.equal(personalGoalWeek(state, goal.habits, '2026-11-17', run.id, gains).stockGain, 12);
});

test('a chosen primary goal survives new goals, backups and sync, then falls back when deleted', () => {
  const state = setup();
  const first = savePersonalGoal(state, 'First goal', []);
  const second = savePersonalGoal(state, 'Second goal', []);
  assert.equal(primaryPersonalGoal(state)?.id, second.id);
  const before = accountFingerprint(state);
  setPrimaryPersonalGoal(state, first.id);
  const third = savePersonalGoal(state, 'Third goal', []);
  assert.notEqual(accountFingerprint(state), before);
  const restored = parseBackup(JSON.stringify(accountData(state)));
  assert.equal(primaryPersonalGoal(restored)?.id, first.id);
  assert.deepEqual(personalGoals(restored).map(goal => goal.id), [third.id, second.id, first.id]);
  assert.equal(competitionPlanning(restored).primaryPersonalGoalId, undefined);
  assert.throws(() => setPrimaryPersonalGoal(restored, 'missing'), /no longer exists/);
  deletePersonalGoal(restored, first.id);
  assert.equal(restored.primaryPersonalGoalId, undefined);
  assert.equal(primaryPersonalGoal(restored)?.id, third.id);
});
