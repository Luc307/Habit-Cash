import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, boundaryFor, dateAt, dayStart, emptyState, initializeTracking, planFor, replay, startRun, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { AccountService } from '../server/accounts';
import { CompetitiveService } from '../server/service';

test('new accounts start each day at local midnight across time zones and DST', () => {
  for (const zone of ['UTC', 'Europe/Berlin', 'Asia/Kolkata', 'America/New_York']) {
    for (const date of ['2026-03-29', '2026-10-25', '2026-11-02']) {
      const state = emptyState(); state.zone = zone;
      const start = dayStart(date, zone, boundaryFor(state));
      assert.equal(dateAt(start - 1, zone, boundaryFor(state)), addDays(date, -1));
      assert.equal(dateAt(start, zone, boundaryFor(state)), date);
      assert.equal(Number(new Intl.DateTimeFormat('en', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(start)), 0);
      startRun(state, start);
      assert.equal(planFor(state, date).start, start);
      assert.equal(planFor(state, date).end, dayStart(addDays(date, 1), zone, boundaryFor(state)));
      assert.deepEqual(parseBackup(JSON.stringify(state)).midnightFrom, 0);
    }
  }
});

test('existing account switches at next local midnight and keeps past dates', () => {
  const state = emptyState(); state.zone = 'UTC'; delete state.midnightFrom;
  const now = Date.parse('2026-11-05T12:00:00Z');
  startRun(state, now - 2 * 86400000);
  touch(state, now);
  delete state.runs[0].daily!.curveFrom;
  state.runs[0].daily!.movementFrom = Date.parse('2026-11-06T04:00:00Z');
  const before = replay(state, now);
  const oldDay = planFor(state, '2026-11-05');
  assert.equal(oldDay.end, Date.parse('2026-11-06T04:00:00Z'));
  initializeTracking(state, now);
  assert.deepEqual(replay(state, now), before);
  assert.equal(state.midnightFrom, Date.parse('2026-11-06T00:00:00Z'));
  assert.equal(state.runs[0].daily!.curveFrom, state.midnightFrom);
  assert.equal(state.runs[0].daily!.movementFrom, state.midnightFrom);
  assert.equal(planFor(state, '2026-11-05').end, state.midnightFrom);
  touch(state, state.midnightFrom!);
  assert.equal(dateAt(state.midnightFrom!, state.zone, boundaryFor(state)), '2026-11-06');
  assert.equal(planFor(state, '2026-11-06').start, state.midnightFrom);
  parseBackup(JSON.stringify(state));
});

test('account and competitive sync retain normalized pending midnight activations', async () => {
  const now = Date.parse('2026-11-05T12:00:00Z');
  const service = new CompetitiveService(':memory:', () => now);
  try {
    const accounts = new AccountService(service);
    const account = await accounts.register({ username: 'midnight_upgrade', password: 'strong-password' });
    const state = emptyState(); state.zone = 'UTC'; delete state.midnightFrom;
    startRun(state, now);
    const run = state.runs[0];
    run.daily!.curveFrom = run.daily!.movementFrom = Date.parse('2026-11-06T04:00:00Z');
    accounts.save(account.user.id, { revision: 0, state });
    service.link(account.user.id, { run: run.id, zone: state.zone, value: 100, completed: [] });
    initializeTracking(state, now);
    const saved = accounts.save(account.user.id, { revision: 1, state }).state!;
    assert.equal(saved.runs[0].daily!.curveFrom, state.midnightFrom);
    assert.equal(saved.runs[0].daily!.movementFrom, state.midnightFrom);
    parseBackup(JSON.stringify(saved));
    const personal = service.personal(account.user.id).state;
    assert.equal(personal.runs[0].daily!.curveFrom, state.midnightFrom);
    parseBackup(JSON.stringify(personal));
  } finally { service.db.close(); }
});
