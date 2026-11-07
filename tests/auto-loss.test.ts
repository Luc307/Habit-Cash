import test from 'node:test';
import assert from 'node:assert/strict';
import { automaticLossPercent } from '../src/domain/auto-loss';
import { complete, dayStart, emptyState, replay, saveItem, startRun, touch, undo, upgradeRules } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { CompetitiveService } from '../server/service';
import { AccountService } from '../server/accounts';

const START = Date.parse('2026-10-21T00:00:00Z'), DAY = 86400000;
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
function setup(start = START, zone = 'UTC') {
  const state = emptyState(); state.zone = zone;
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Habit ${i}`, kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null, reward: 20 }, start);
  startRun(state, start); return state;
}
const result = (state: ReturnType<typeof setup>, at: number) => replay(state, at)[state.runs[0].id];

test('balanced square-root loss matches approved rates and rewards larger plans with diminishing increases', () => {
  for (const [rewards, loss, net] of [[0, '5.00', '-5.00'], [10, '5.00', '5.00'], [20, '5.00', '15.00'], [30, '9.97', '20.03'], [40, '15.34', '24.66'], [60, '26.76', '33.24']] as const) {
    assert.equal(automaticLossPercent(rewards).toFixed(2), loss);
    assert.equal((rewards - automaticLossPercent(rewards)).toFixed(2), net);
  }
  let previousNet = -5, previousIncrement = Infinity;
  for (let rewards = 1; rewards <= 1000; rewards++) {
    const loss = automaticLossPercent(rewards), net = rewards - loss;
    assert.ok(loss >= 5 && Number.isFinite(loss));
    assert.ok(net > previousNet);
    assert.ok(net - previousNet <= previousIncrement + 1e-9);
    previousIncrement = net - previousNet; previousNet = net;
  }
});

test('new runs apply the curve immediately with full, half and no completions', () => {
  for (const offset of [0, DAY / 2, DAY - 1]) {
    for (const completed of [0, 1, 3]) {
      const state = setup();
      for (const item of state.items.slice(0, completed)) complete(state, item.id, START + offset);
      close(result(state, START + DAY).value, 100 + completed * 20 - automaticLossPercent(60));
      assert.equal(state.runs[0].daily!.curveFrom, START);
    }
  }
  const half = emptyState(); half.zone = 'UTC';
  for (let i = 0; i < 12; i++) saveItem(half, { title: `Task ${i}`, kind: 'task', category: 'mind', days: [], due: null, reward: 5 }, START);
  startRun(half, START);
  for (const item of half.items.slice(0, 6)) complete(half, item.id, START);
  assert.equal(result(half, START + DAY).value.toFixed(2), '103.24');
});

test('edits preserve earlier movements, undo removes gains, and offline daily capital compounds correctly', () => {
  const state = setup(), noon = START + DAY / 2;
  const before = result(state, noon);
  saveItem(state, { title: 'Extra', kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, noon);
  assert.deepEqual(result(state, noon), before);
  close(result(state, START + DAY).value, 100 - automaticLossPercent(80));
  const completion = complete(state, state.items[0].id, noon)!;
  close(result(state, START + DAY).value, 120 - automaticLossPercent(80));
  undo(state, completion.id, noon);
  close(result(state, START + DAY).value, 100 - automaticLossPercent(80));
  const online = setup(), offline = structuredClone(online);
  for (let day = 1; day <= 3; day++) touch(online, START + DAY * day);
  touch(offline, START + DAY * 3);
  close(result(offline, offline.lastSeen).value, 100 * (1 - automaticLossPercent(60) / 100) ** 3);
  assert.deepEqual(result(offline, offline.lastSeen), result(online, online.lastSeen));
});

test('existing runs keep offline history and today unchanged, then activate once at the next local midnight', () => {
  for (const zone of ['UTC', 'Europe/Berlin']) {
    const state = setup(START, zone), run = state.runs[0]; delete run.daily!.curveFrom;
    const now = START + DAY * 2 + DAY / 2;
    const before = result(state, now), old = structuredClone(state);
    upgradeRules(state, now);
    const activation = dayStart('2026-10-24', zone);
    assert.equal(run.daily!.curveFrom, activation);
    assert.deepEqual(result(state, now), before);
    assert.deepEqual(result(state, activation), result(old, activation));
    const base = result(state, activation).value;
    const end = dayStart('2026-10-25', zone);
    close(result(state, end).value, base * (1 - automaticLossPercent(60) / 100));
    upgradeRules(state, end);
    assert.equal(run.daily!.curveFrom, activation);
    assert.deepEqual(replay(parseBackup(JSON.stringify(state)), end), replay(state, end));
  }
});

test('activation and daily settlement follow 23-hour and 25-hour local days', () => {
  for (const [prior, activationDate, following] of [['2026-03-28', '2026-03-29', '2026-03-30'], ['2026-10-24', '2026-10-25', '2026-10-26']]) {
    const start = dayStart(prior, 'Europe/Berlin'), state = setup(start, 'Europe/Berlin');
    delete state.runs[0].daily!.curveFrom;
    upgradeRules(state, start + 3600000);
    const activation = dayStart(activationDate, state.zone), end = dayStart(following, state.zone);
    assert.equal(state.runs[0].daily!.curveFrom, activation);
    close(result(state, end).value, 55 * (1 - automaticLossPercent(60) / 100));
  }
});

test('ended runs stay unchanged and backups reject invalid activation dates', () => {
  const state = setup(), run = state.runs[0]; delete run.daily!.curveFrom;
  touch(state, START + DAY * 20);
  assert.notEqual(run.ended, null);
  const before = JSON.stringify(state);
  upgradeRules(state, state.lastSeen);
  assert.equal(JSON.stringify(state), before);
  for (const curveFrom of [NaN, START - 1, START + 3600000]) {
    const invalid = setup(); invalid.runs[0].daily!.curveFrom = curveFrom;
    assert.throws(() => parseBackup(JSON.stringify(invalid)), /Invalid backup/);
  }
});

test('server plans and account uploads preserve the curve, including milestone-free competition replay', async () => {
  let now = START;
  const service = new CompetitiveService(':memory:', () => now), accounts = new AccountService(service);
  try {
    const account = await accounts.register({ username: 'curve_account', password: 'test-password' });
    const state = setup(), run = state.runs[0];
    accounts.save(account.user.id, { revision: 0, state });
    service.link(account.user.id, { run: run.id, zone: 'UTC', value: 100, completed: [] });
    now = START + DAY;
    close(service.snapshot(account.user.id).personalValue!, result(state, now).value);
    const oldClient = structuredClone(state); delete oldClient.runs[0].daily!.curveFrom;
    const saved = accounts.save(account.user.id, { revision: 1, state: oldClient });
    assert.equal(saved.state!.runs[0].daily!.curveFrom, START);
    assert.equal(service.personal(account.user.id).state.runs[0].daily!.curveFrom, START);
    // Exercise syncDailyPlanning's milestone-free clone without paying boosts.
    state.milestoneRewards = [{ goal: 200, run: run.id, at: START }];
    service.syncDailyPlanning(account.user.id, state);
    assert.equal(service.personal(account.user.id).state.runs[0].daily!.curveFrom, START);
    close(service.snapshot(account.user.id).personalValue!, result(state, now).value);
  } finally { service.db.close(); }
});
