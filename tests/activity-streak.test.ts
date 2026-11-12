import test from 'node:test';
import assert from 'node:assert/strict';
import { activityStreak, complete, emptyState, saveItem, touch, undo, startRun, replay } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
const START = Date.parse('2026-10-19T12:00:00Z'), DAY = 86400000;
test('activity streak counts each day once and stays alive until a whole day is missed', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Habit', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, START);
  assert.equal(activityStreak(state, '2026-10-19'), 0);
  complete(state, state.items[0].id, START);
  saveItem(state, { title: 'Task', kind: 'task', category: 'mind', days: [], due: null }, START);
  complete(state, state.items[1].id, START);
  assert.equal(activityStreak(state, '2026-10-19'), 1);
  assert.equal(activityStreak(state, '2026-10-20'), 1, 'No progress today yet');
  saveItem(state, { title: 'Other task', kind: 'task', category: 'body', days: [], due: null }, START + DAY);
  const completion = complete(state, state.items[2].id, START + DAY)!;
  assert.equal(activityStreak(state, '2026-10-20'), 2, 'Task counts even when another habit is missed');
  assert.equal(activityStreak(state, '2026-10-21'), 2);
  assert.equal(activityStreak(state, '2026-10-22'), 0, 'A full day without any progress resets');
  undo(state, completion.id, START + DAY);
  assert.equal(activityStreak(state, '2026-10-20'), 1);
});
test('automatic clean-day rewards and relapse logs do not inflate activity streak', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'body', days: [0,1,2,3,4,5,6], due: null, quitDays: 2 }, START);
  complete(state, state.items[0].id, START);
  assert.equal(activityStreak(state, '2026-10-19'), 0);
  undo(state, state.completions[0].id, START);
  touch(state, START + 2 * DAY);
  assert.ok(state.completions.some(c => c.quitOutcome === 'milestone'));
  assert.equal(activityStreak(state, '2026-10-21'), 0);
});


test('checking off a task yesterday repairs a missed streak day, including after backup restore', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, START);
  const item = state.items[0]; complete(state, item.id, START);
  saveItem(state, { title: 'Call', kind: 'task', category: 'mind', days: [], due: null }, START + DAY);
  complete(state, item.id, START + 2 * DAY);
  assert.equal(activityStreak(state, '2026-10-21'), 1);
  const backfill = complete(state, state.items[1].id, START + 2 * DAY, '2026-10-20')!;
  assert.equal(backfill.recordedAt, START + 2 * DAY);
  assert.equal(activityStreak(state, '2026-10-21'), 3);
  assert.equal(activityStreak(parseBackup(JSON.stringify(state)), '2026-10-21'), 3);
  undo(state, backfill.id, state.lastSeen);
  assert.equal(activityStreak(state, '2026-10-21'), 1);
});

test('undo yesterday breaks the streak and undo today removes the remaining credit', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, START);
  const item = state.items[0], yesterday = complete(state, item.id, START)!;
  const today = complete(state, item.id, START + DAY)!;
  assert.equal(activityStreak(state, '2026-10-20'), 2);
  undo(state, yesterday.id, state.lastSeen);
  assert.equal(activityStreak(state, '2026-10-20'), 1);
  undo(state, today.id, state.lastSeen);
  assert.equal(activityStreak(state, '2026-10-20'), 0);
});

test('positive progress counts even when decay exceeds the reward or a Quit relapse also occurs', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, START);
  startRun(state, START);
  state.runs[0].rules.version = 3;
  complete(state, state.items[0].id, START);
  complete(state, state.items[0].id, START + DAY);
  assert.ok(replay(state, state.lastSeen)[state.runs[0].id].value < 100);
  assert.equal(activityStreak(state, '2026-10-20'), 2);
  saveItem(state, { title: 'Smoking', kind: 'quit', category: 'body', days: [0,1,2,3,4,5,6], due: null }, state.lastSeen);
  complete(state, state.items[1].id, state.lastSeen);
  assert.equal(activityStreak(state, '2026-10-20'), 2);
});

test('restored yesterday completions count even without a recorded timestamp', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Read', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null }, START);
  const c = complete(state, state.items[0].id, START + DAY, '2026-10-19')!;
  delete c.recordedAt;
  const restored = parseBackup(JSON.stringify(state));
  assert.equal(activityStreak(restored, '2026-10-20'), 1);
  undo(restored, c.id, START + DAY);
  assert.equal(activityStreak(restored, '2026-10-20'), 0);
});
