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

test('planning date, schedule and completions change at midnight, including DST and half-hour zones', () => {
  for (const zone of ['UTC', 'Europe/Berlin', 'Asia/Kolkata', 'America/New_York']) {
    for (const date of ['2026-03-29', '2026-10-25', '2026-11-02']) {
      const boundary = dayStart(date, zone);
      assert.equal(dateAt(boundary - 1, zone), addDays(date, -1));
      assert.equal(dateAt(boundary, zone), date);
      const localHour = new Intl.DateTimeFormat('en', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(boundary);
      assert.equal(Number(localHour), 0);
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

test('automatic movement has gentle coherent swings and settles exactly', () => {
  const duration = 24 * hour;
  for (const seed of ['run-a/day-one', 'run-a/day-two', 'run-b/day-one']) {
    const samples = Array.from({ length: 145 }, (_, i) => dailyMovement(seed, i / 144, duration));
    assert.equal(samples[0], 0); assert.equal(samples.at(-1), 1);
    assert.deepEqual(samples, Array.from({ length: 145 }, (_, i) => dailyMovement(seed, i / 144, duration)));
    const changes = samples.slice(1).map((p, i) => p - samples[i]);
    assert.ok(changes.some(v => v < 0));
    const turns = changes.slice(1).filter((v, i) => v * changes[i] < 0).length;
    assert.ok(turns <= 24, `${turns} direction changes create excessive jitter`);
    assert.ok(Math.max(...changes.slice(1).map((v, i) => Math.abs(v - changes[i]))) < .006);
    assert.ok(samples.every(Number.isFinite));
  }
  assert.notEqual(dailyMovement('run-a/day-one', .5, duration), dailyMovement('run-a/day-two', .5, duration));
});

test('existing history uses smoother movement regardless of old activation markers', () => {
  const start = Date.parse('2026-11-06T00:00:00Z'), now = start + 12 * hour;
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Daily', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 20 }, start);
  startRun(state, start);
  delete (state.runs[0].daily as { smoothFrom?: number }).smoothFrom;
  touch(state, now);
  const run = state.runs[0];
  const expected = 100 - 5 * dailyMovement(`${run.id}/2026-11-06/${start}`, .5, 24 * hour);
  for (const marker of [undefined, start, now]) {
    run.daily!.smoothFrom = marker;
    close(replay(state, now)[run.id].value, expected);
    delete run.daily!.movementFrom;
    close(replay(state, now)[run.id].value, expected);
  }
  const before = replay(state, now)[state.runs[0].id];
  initializeTracking(state, now);
  assert.deepEqual(replay(state, now)[state.runs[0].id], before);
  const saved = JSON.stringify(state); initializeTracking(state, now); assert.equal(JSON.stringify(state), saved);
  complete(state, state.items[0].id, now + hour);
  const after = replay(state, now + 2 * hour)[state.runs[0].id];
  assert.deepEqual(after.points.filter(p => p.at < now), before.points.filter(p => p.at < now));
  close(replay(state, start + 24 * hour)[state.runs[0].id].value, 115);
  assert.deepEqual(replay(parseBackup(JSON.stringify(state)), now + 2 * hour), replay(state, now + 2 * hour));
});

test('checking off a habit preserves every earlier point in the smoother course', () => {
  const start = Date.parse('2026-11-06T00:00:00Z'), state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Daily', kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 20 }, start);
  startRun(state, start); state.runs[0].id = 'gentle-market';
  const run = state.runs[0], full = replay(state, start + 24 * hour)[run.id].points;
  const dip = full.find((p, i) => i > 0 && i < full.length - 1 && p.value < full[i - 1].value && p.value < full[i + 1].value)!;
  assert.ok(dip, 'the course must have a natural local dip');
  const at = dip.at + 5 * 60000, before = replay(state, at)[run.id];
  complete(state, state.items[0].id, at);
  const after = replay(state, at + hour)[run.id];
  assert.deepEqual(after.points.filter(p => p.at < at), before.points.filter(p => p.at < at));
  assert.ok(after.points.some(p => p.at === dip.at && p.value === dip.value));
  close(replay(state, start + 24 * hour)[run.id].value, 115);
});

test('intro marker stays device-local and does not trigger account uploads', () => {
  const state = emptyState(), before = accountFingerprint(state);
  state.introDay = '2026-11-01'; state.introClosedAt = 2; state.introPending = true;
  assert.equal(accountFingerprint(state), before);
  assert.equal(accountData(state).introDay, undefined);
  assert.equal(accountData(state).introClosedAt, undefined);
  assert.equal(accountData(state).introPending, undefined);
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
    assert.equal(personal.completions.at(-1)!.date, '2026-11-02');
    close(replay(personal, now)[run.id].value, replay(state, now)[run.id].value);
  } finally { service.db.close(); }
});
