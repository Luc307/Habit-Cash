import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dateAt, dayStart, complete, dailyMovement, emptyState, initializeTracking, planFor, replay, saveItem, startRun, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { CompetitiveService } from '../server/service';
import { AccountService } from '../server/accounts';
import { captureCourseEvents } from '../src/domain/competitive';
import { accountData, accountFingerprint } from '../src/domain/account';

const hour = 3600000;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test('planning date, schedule and completions change at 04:00, including DST and half-hour zones', () => {
  for (const zone of ['UTC', 'Europe/Berlin', 'Asia/Kolkata', 'America/New_York']) {
    for (const date of ['2026-03-29', '2026-10-25', '2026-11-02']) {
      const boundary = dayStart(date, zone);
      assert.equal(dateAt(boundary - 1, zone), addDays(date, -1));
      assert.equal(dateAt(boundary, zone), date);
      const localHour = new Intl.DateTimeFormat('en', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(boundary);
      assert.equal(Number(localHour), 4);
      const state = emptyState(); state.zone = zone;
      saveItem(state, { title: 'Daily', kind: 'habit', category: 'mind', due: null, days: [0,1,2,3,4,5,6] }, boundary - hour);
      startRun(state, boundary - hour);
      const before = complete(state, state.items[0].id, boundary - 1)!;
      const after = complete(state, state.items[0].id, boundary)!;
      assert.equal(before.date, addDays(date, -1));
      assert.equal(after.date, date);
      assert.equal(planFor(state, date).start, boundary);
      assert.equal(planFor(state, date).end, dayStart(addDays(date, 1), zone));
      assert.deepEqual(replay(parseBackup(JSON.stringify(state)), boundary), replay(state, boundary));
    }
  }
});

test('legacy upgrade preserves history and bridges midnight to 04:00 once, including new bridge work', () => {
  const start = Date.parse('2026-11-01T00:00:00Z'), now = start + 20 * hour;
  const state = emptyState(); state.zone = 'UTC'; delete state.dayBoundaryFrom;
  saveItem(state, { title: 'Daily', kind: 'habit', category: 'mind', due: null, days: [0,1,2,3,4,5,6], reward: 20 }, start);
  startRun(state, start); delete state.runs[0].daily!.movementFrom;
  const run = state.runs[0], old = structuredClone(state);
  initializeTracking(state, now);
  assert.equal(state.dayBoundaryFrom, start + 24 * hour);
  assert.equal(run.daily!.movementFrom, start + 28 * hour);
  assert.deepEqual(replay(state, now), replay(old, now));
  const marker = state.dayBoundaryFrom;
  const midnightValue = replay(state, marker)[run.id].value;
  touch(state, marker + hour);
  close(replay(state, marker + hour)[run.id].value, midnightValue);
  assert.equal(dateAt(marker + hour, state.zone, marker), '2026-11-01');
  saveItem(state, { title: 'Bridge task', kind: 'task', category: 'mind', due: null, days: [], reward: 20 }, marker + hour);
  complete(state, state.items[0].id, marker + 2 * hour);
  assert.equal(state.completions.at(-1)!.date, '2026-11-01');
  touch(state, marker + 4 * hour);
  assert.equal(state.runs[0].daily!.days.at(-1)!.date, '2026-11-02');
  assert.deepEqual(replay(parseBackup(JSON.stringify(state)), state.lastSeen), replay(state, state.lastSeen));
  initializeTracking(state, state.lastSeen);
  assert.equal(state.dayBoundaryFrom, marker);
  assert.deepEqual(replay(state, now), replay(old, now));
});

test('new movement is reproducible, more varied than the old jitter, and settles exactly', () => {
  const duration = 24 * hour;
  for (const seed of ['run-a/day-one', 'run-a/day-two', 'run-b/day-one']) {
    const samples = Array.from({ length: 145 }, (_, i) => dailyMovement(seed, i / 144, duration));
    assert.equal(samples[0], 0); assert.equal(samples.at(-1), 1);
    assert.deepEqual(samples, Array.from({ length: 145 }, (_, i) => dailyMovement(seed, i / 144, duration)));
    const changes = samples.slice(1).map((p, i) => p - samples[i]);
    assert.ok(changes.some(v => v < 0));
    assert.ok(Math.max(...changes) - Math.min(...changes) > .03);
    assert.ok(samples.every(Number.isFinite));
  }
  assert.notEqual(dailyMovement('run-a/day-one', .5, duration), dailyMovement('run-a/day-two', .5, duration));
});

test('intro marker stays device-local and does not trigger account uploads', () => {
  const state = emptyState(), before = accountFingerprint(state);
  state.introDay = '2026-11-01'; state.introClosedAt = 2;
  assert.equal(accountFingerprint(state), before);
  assert.equal(accountData(state).introDay, undefined);
  assert.equal(accountData(state).introClosedAt, undefined);
});

test('offline upgrade sends its calendar before early-morning completion receipts', async () => {
  const start = Date.parse('2026-11-01T00:00:00Z');
  let now = start;
  const service = new CompetitiveService(':memory:', () => now), accounts = new AccountService(service);
  try {
    const account = await accounts.register({ username: 'early_morning', password: 'strong-password' });
    const state = emptyState(); state.zone = 'UTC'; delete state.dayBoundaryFrom;
    saveItem(state, { title: 'Daily', kind: 'habit', category: 'mind', due: null, days: [0,1,2,3,4,5,6], reward: 20 }, start);
    startRun(state, start); delete state.runs[0].daily!.movementFrom;
    const run = state.runs[0];
    accounts.save(account.user.id, { revision: 0, state });
    service.link(account.user.id, { run: run.id, zone: 'UTC', value: 100, completed: [] });
    state.competitive = { account: account.user.id, linkedRun: run.id, outbox: [], seen: [], rejected: [] };
    now = start + 18 * hour; initializeTracking(state, now);
    const before = structuredClone(state);
    now = start + 25 * hour;
    complete(state, state.items[0].id, now);
    captureCourseEvents(before, state, now);
    const receipts = service.sync(account.user.id, state.competitive.outbox, accountData(state));
    assert.equal(receipts.length, 1); assert.equal(receipts[0].error, null);
    const personal = service.personal(account.user.id).state;
    assert.equal(personal.dayBoundaryFrom, state.dayBoundaryFrom);
    assert.equal(personal.completions.at(-1)!.date, '2026-11-01');
    close(replay(personal, now)[run.id].value, replay(state, now)[run.id].value);
  } finally { service.db.close(); }
});
