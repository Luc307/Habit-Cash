import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complete, done, emptyState, attributes, opportunities, saveItem, startRun, streak, undo, touch, replay, dayStart, completionRows, quitFinishDate, deleteItem, type State } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { captureCourseEvents, localRunOffer } from '../src/domain/competitive';
import { CompetitiveService } from '../server/service';
const START = Date.parse('2026-10-19T00:00:00Z'), DAY = 86400000;
function setup(quitDays = 2, reward = 10, penalty = 15) {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Stop smoking', kind: 'quit', category: 'body', days: [0, 1, 2, 3, 4, 5, 6], due: null, quitDays, reward, penalty }, START);
  startRun(state, START);
  return state;
}
const milestones = (s: State) => s.completions.filter(c => c.quitOutcome === 'milestone' && !c.undone);

test('Quit checkbox records one daily relapse penalty; undo restores stock', () => {
  const state = setup(), item = state.items[0];
  const c = complete(state, item.id, START)!;
  assert.equal(c.quitOutcome, 'relapse'); assert.equal(c.reward, -15);
  assert.equal(replay(state, START)[state.runs[0].id].value, 85);
  complete(state, item.id, START);
  assert.equal(state.completions.length, 1);
  undo(state, c.id, START);
  assert.equal(done(state, item, '2026-10-19'), undefined);
  assert.equal(replay(state, START)[state.runs[0].id].value, 100);
});

test('clean-day reward waits for midnight, expires the objective, and stays idempotent offline and after reload', () => {
  const state = setup(), item = state.items[0];
  touch(state, START + 2 * DAY - 1); assert.equal(milestones(state).length, 0);
  touch(state, START + 2 * DAY); assert.equal(milestones(state).length, 1);
  assert.equal(milestones(state)[0].reward, 10);
  assert.equal(done(state, item, '2026-10-20'), undefined, 'Milestone must not check relapse box');
  touch(state, START + 6 * DAY); assert.equal(milestones(state).length, 1);
  assert.equal(item.deleted, true);
  assert.equal(quitFinishDate(item, state), null);
  assert.equal(streak(state, item.id, '2026-10-25'), 0);
  const restored = parseBackup(JSON.stringify(state)); touch(restored, START + 6 * DAY);
  assert.equal(milestones(restored).length, 1);
  assert.deepEqual(replay(restored, restored.lastSeen), replay(state, state.lastSeen));
  assert.throws(() => undo(state, milestones(state)[0].id, state.lastSeen), /automatically/);
});

test('backdated relapse cancels incorrect milestones, resets clean days, and undo restores them', () => {
  const state = setup(), item = state.items[0]; touch(state, START + 2 * DAY);
  assert.deepEqual(milestones(state).map(c => c.date), ['2026-10-20']);
  const c = complete(state, item.id, state.lastSeen, '2026-10-20')!;
  assert.deepEqual(milestones(state).map(c => c.date), []);
  assert.equal(streak(state, item.id, '2026-10-21'), 0);
  assert.equal(completionRows(state, item.id, '2026-10-21').find(r => r.date === '2026-10-20')!.relapsed, true);
  undo(state, c.id, state.lastSeen);
  assert.deepEqual(milestones(state).map(c => c.date).sort(), ['2026-10-20']);
  assert.equal(streak(state, item.id, '2026-10-21'), 2);
  assert.doesNotThrow(() => parseBackup(JSON.stringify(state)));
});

test('custom settings validate, preserve past percentages, and cannot make stock negative', () => {
  const state = setup(1, 12.5, 100), item = state.items[0];
  touch(state, START + DAY);
  assert.equal(milestones(state)[0].reward, 12.5);
  for (const patch of [{ quitDays: 0 }, { quitDays: 1.5 }, { quitDays: 366 }, { penalty: -1 }, { penalty: Infinity }, { reward: 101 }]) {
    assert.throws(() => saveItem(structuredClone(state), { id: item.id, title: item.title, kind: 'quit', category: 'body', days: [1], due: null, ...patch }, state.lastSeen));
  }
  const lossState = setup(7, 12.5, 100);
  complete(lossState, lossState.items[0].id, START);
  assert.equal(replay(lossState, START)[lossState.runs[0].id].value, 0);
  assert.notEqual(lossState.runs[0].ended, null);
  assert.doesNotThrow(() => parseBackup(JSON.stringify(state)));
  const invalid = structuredClone(lossState); invalid.completions.at(-1)!.reward = 10;
  assert.throws(() => parseBackup(JSON.stringify(invalid)), /Invalid backup/);
});

test('legacy Quit gains remain intact; new clean rewards start at migration, without inferred relapses', () => {
  const state = setup(), item = state.items[0];
  delete item.versions[0].quitFrom; delete item.versions[0].quitDays; delete item.versions[0].penalty;
  state.completions.push({ id: 'legacy', item: item.id, kind: 'quit', date: '2026-10-19', at: START, run: state.runs[0].id, undone: null, reward: 5, rewardUnit: 'percent' });
  touch(state, START + DAY);
  assert.equal(milestones(state).length, 0);
  assert.equal(state.completions[0].reward, 5);
  assert.equal(done(state, item, '2026-10-19'), undefined);
  assert.equal(item.versions.at(-1)!.quitFrom, '2026-10-20');
  assert.doesNotThrow(() => parseBackup(JSON.stringify(state)));
});

test('clean days use local calendar boundaries across daylight saving time', () => {
  const state = emptyState(); state.zone = 'Europe/Berlin';
  const at = dayStart('2026-10-24', state.zone);
  saveItem(state, { title: 'Quit', kind: 'quit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, quitDays: 2 }, at);
  startRun(state, at);
  touch(state, at + 48 * 3600000); assert.equal(milestones(state).length, 0);
  touch(state, dayStart('2026-10-26', state.zone)); assert.equal(milestones(state).length, 1);
  assert.doesNotThrow(() => parseBackup(JSON.stringify(state)));
});

test('competitive sync accepts signed Quit rewards and handles retrospective milestone corrections', async () => {
  let now = START;
  const service = new CompetitiveService(':memory:', () => now);
  try {
    const account = await service.authenticate({ username: 'quit_sync', password: 'secure-password-a' }, true);
    const state = setup(2, 17.5, 8.5), item = state.items[0];
    service.transaction(() => service.command(account.user.id, '/link', { requestId: 'link', ...localRunOffer(state, now)! }));
    state.competitive = { account: account.user.id, linkedRun: state.runs[0].id, outbox: [], rejected: [], seen: [] };
    const sync = (before: State) => {
      captureCourseEvents(before, state, now);
      const receipts = service.transaction(() => service.sync(account.user.id, state.competitive!.outbox));
      assert.ok(receipts.every(r => !r.error), JSON.stringify(receipts));
      service.syncDailyPlanning(account.user.id, state);
      state.competitive!.outbox = [];
      const personal = service.personal(account.user.id).state;
      assert.ok(Math.abs(replay(personal, now)[personal.runs[0].id].value - replay(state, now)[state.runs[0].id].value) < .00001);
    };
    let before = structuredClone(state); now += 2 * DAY; touch(state, now); sync(before);
    before = structuredClone(state); const relapse = complete(state, item.id, now, '2026-10-20')!; sync(before);
    before = structuredClone(state); undo(state, relapse.id, now); sync(before);
  } finally { service.db.close(); }
});


test('Quit tracking shows completed clean days, relapses and neutral open/future/archived days', () => {
  const state = setup(7), item = state.items[0];
  touch(state, START + 2 * DAY);
  let rows = opportunities(state, item.id, '2026-10-18', '2026-10-22');
  assert.equal(rows[0].completed, false, 'Dates before creation stay neutral');
  assert.equal(rows[1].completed, true, 'Finished unchecked day is clean');
  assert.equal(rows[3].completed, false, 'Today stays open');
  assert.equal(rows[4].completed, false, 'Future stays neutral');
  assert.deepEqual(attributes(state, '2026-10-21').Body, { planned: 2, completed: 2 });
  complete(state, item.id, state.lastSeen, '2026-10-20');
  rows = opportunities(state, item.id, '2026-10-20', '2026-10-21');
  assert.equal(rows[0].completed, false); assert.equal(rows[0].relapsed, true);
  assert.deepEqual(attributes(state, '2026-10-21').Body, { planned: 2, completed: 1 });
  item.versions.push({ ...item.versions.at(-1)!, from: '2026-10-22', archived: true });
  touch(state, START + 5 * DAY);
  assert.equal(opportunities(state, item.id, '2026-10-23', '2026-10-23')[0].completed, false, 'Archived days are not clean successes');
});

test('legacy Quit tracking counts recorded successes, not untracked days before migration', () => {
  const state = setup(), item = state.items[0];
  delete item.versions[0].quitFrom; delete item.versions[0].quitDays;
  state.completions.push({ id: 'old-success', item: item.id, kind: 'quit', date: '2026-10-19', at: START, run: state.runs[0].id, undone: null, reward: 5, rewardUnit: 'percent' });
  touch(state, START + 2 * DAY);
  assert.equal(opportunities(state, item.id, '2026-10-19', '2026-10-19')[0].completed, true);
  assert.equal(opportunities(state, item.id, '2026-10-20', '2026-10-20')[0].completed, false);
});


test('Tracking shows today green for Quit, red on relapse, and green again after undo without awarding early', () => {
  const state = setup(2), item = state.items[0];
  let today = completionRows(state, item.id, '2026-10-19')[0];
  assert.equal(today.completed, true);
  assert.equal(milestones(state).length, 0);
  const relapse = complete(state, item.id, START)!;
  today = completionRows(state, item.id, '2026-10-19')[0];
  assert.equal(today.completed, false); assert.equal(today.relapsed, true);
  undo(state, relapse.id, START);
  assert.equal(completionRows(state, item.id, '2026-10-19')[0].completed, true);
  touch(state, START + DAY);
  const rows = completionRows(state, item.id, '2026-10-20');
  assert.equal(rows.find(r => r.date === '2026-10-19')!.completed, true);
  assert.equal(rows.find(r => r.date === '2026-10-20')!.completed, true);
  assert.equal(rows.find(r => r.date === '2026-10-21'), undefined, 'No boxes beyond the finish date');
  assert.equal(milestones(state).length, 0);
  touch(state, START + 2 * DAY);
  assert.equal(milestones(state).length, 1);
  assert.equal(item.deleted, true);
});


test('finish date moves after relapse, expires after the full clean interval, and disappears on manual deletion', () => {
  const state = setup(7), item = state.items[0];
  assert.equal(quitFinishDate(item, state), '2026-10-25');
  complete(state, item.id, START);
  assert.equal(quitFinishDate(item, state), '2026-10-26', 'Relapse restarts the full clean-day interval');
  touch(state, START + 7 * DAY - 1); assert.equal(item.deleted, undefined);
  touch(state, START + 7 * DAY); assert.equal(item.deleted, undefined);
  touch(state, START + 8 * DAY); assert.equal(item.deleted, true);
  assert.equal(quitFinishDate(item, state), null);
  assert.equal(milestones(state).length, 1, 'A full clean interval after the relapse earns the reward');
  assert.doesNotThrow(() => parseBackup(JSON.stringify(state)));
  const other = setup(365), goal = other.items[0];
  assert.equal(quitFinishDate(goal, other), '2027-10-18');
  deleteItem(other, goal.id, START); assert.equal(quitFinishDate(goal, other), null);
});


test('Quit calendar has only the required dates through its finish, including a partial last week', () => {
  for (const duration of [1, 7, 10, 29, 365]) {
    const state = setup(duration), item = state.items[0];
    const rows = completionRows(state, item.id, '2026-10-19');
    assert.equal(rows.length, Math.min(28, duration));
    if (duration <= 28) assert.equal(rows.at(-1)!.date, quitFinishDate(item, state));
    else assert.ok(rows.at(-1)!.date < quitFinishDate(item, state)!);
    assert.equal(Math.ceil(rows.length / 7), Math.min(4, Math.ceil(duration / 7)));
  }
});


test('relapse resets clean progress and shifts the target without expanding the calendar beyond 28 boxes', () => {
  const state = setup(30), item = state.items[0];
  const original = quitFinishDate(item, state);
  touch(state, START + 10 * DAY);
  assert.equal(streak(state, item.id, '2026-10-29'), 10);
  const relapse = complete(state, item.id, state.lastSeen)!;
  assert.equal(streak(state, item.id, '2026-10-29'), 0);
  assert.equal(quitFinishDate(item, state), '2026-11-28');
  const rows = completionRows(state, item.id, '2026-10-29');
  assert.equal(rows.length, 28);
  assert.ok(rows.at(-1)!.date < quitFinishDate(item, state)!);
  assert.equal(rows.find(r => r.date === '2026-10-29')!.relapsed, true);
  undo(state, relapse.id, state.lastSeen);
  assert.equal(quitFinishDate(item, state), original);
});
