import test from 'node:test';
import assert from 'node:assert/strict';
import { CompetitiveService } from '../server/service';
import { createApi } from '../server/index';
import { applyCourseEffects, captureCourseEvents, sampleCoursePoints, type CourseEvent } from '../src/domain/competitive';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { complete, dateAt, emptyState, replay, saveItem, startRun, undo } from '../src/domain/model';

const initial = Date.UTC(2026, 9, 18, 12);
test('community actions initialize account progress automatically and preserve it on retries', async () => {
  const service = new CompetitiveService(':memory:', () => initial);
  try {
    const a = await service.authenticate({ username: 'auto_creator', password: 'secure-password-a' }, true);
    const b = await service.authenticate({ username: 'auto_joiner', password: 'secure-password-b' }, true);
    const offer = { run: 'account-run', zone: 'UTC', value: 100, completed: [] };
    const create = { requestId: 'create-auto', name: 'Automatic', duration: 7, runOffer: offer };
    const command = (user: string, path: string, body: Record<string, unknown>) => service.transaction(() => service.command(user, path, body));
    assert.throws(() => command(a.user.id, '/create', { ...create, duration: 31 }), /1 to 30/);
    assert.equal(service.snapshot(a.user.id).linkedRun, null);
    command(a.user.id, '/create', create);
    const created = service.snapshot(a.user.id);
    assert.match(created.community!.code, /^[A-Z0-9]{6}$/);
    assert.equal(created.linkedRun, offer.run);
    assert.equal(created.personalValue, 100);
    command(a.user.id, '/create', create);
    assert.equal(service.snapshot(a.user.id).community!.id, created.community!.id);
    command(b.user.id, '/join', { requestId: 'join-auto', code: created.community!.code, runOffer: { ...offer, run: 'joiner-run', value: 200 } });
    assert.equal(service.snapshot(b.user.id).linkedRun, 'joiner-run');
    assert.equal(service.snapshot(b.user.id).personalValue, 200);
    command(a.user.id, '/start', { requestId: 'start-auto', community: created.community!.id });
    assert.equal(service.snapshot(a.user.id).community!.status, 'active');
    assert.equal(service.snapshot(a.user.id).personalValue, 100);
  } finally { service.db.close(); }
});

async function fixture() {
  let now = initial;
  const service = new CompetitiveService(':memory:', () => now);
  const a = await service.authenticate({ username: 'mira', password: 'secure-password-a' }, true);
  const b = await service.authenticate({ username: 'jonas', password: 'secure-password-b' }, true);
  const command = (user: string, path: string, body: Record<string, unknown> = {}) => service.transaction(() => { service.finalize(); service.command(user, path, { requestId: `${path}:${now}:${user}`, ...body }); });
  command(a.user.id, '/link', { run: 'mira-run', zone: 'UTC', value: 200, completed: [{ id: 'old', item: 'old-task', kind: 'task', date: '2026-10-17' }] });
  command(b.user.id, '/link', { run: 'jonas-run', zone: 'UTC', value: 800, completed: [] });
  command(a.user.id, '/create', { name: 'October', duration: 1 });
  const lobby = service.snapshot(a.user.id).community!;
  command(b.user.id, '/join', { code: ` ${lobby.code.toLowerCase()} ` });
  command(a.user.id, '/start', { community: lobby.id });
  const event = (completion: string, user = a.user.id, reward = 20): CourseEvent => ({ id: `${completion}:complete`, completion, type: 'complete', run: user === a.user.id ? 'mira-run' : 'jonas-run', item: completion, kind: 'task', reward, date: dateAt(now, 'UTC'), at: now, recordedAt: now, community: lobby.id });
  const sync = (user: string, events: CourseEvent[]) => service.transaction(() => { service.finalize(); return service.sync(user, events); });
  return { service, a, b, lobby, command, event, sync, advance: (ms: number) => { now += ms; }, now: () => now };
}

test('relative ranking, durable receipts, undo replay, privacy and immutable baseline', async () => {
  const f = await fixture();
  try {
    f.advance(3600000);
    const first = f.event('first');
    f.advance(3600000); // Offline event keeps its original occurrence time.
    assert.equal(f.sync(f.a.user.id, [first])[0].error, null);
    const snapshot = f.service.snapshot(f.a.user.id), round = snapshot.community!;
    assert.equal(round.players[0].id, f.a.user.id);
    assert.ok(round.players[0].value < round.players[1].value);
    assert.equal(round.players[0].points[0].index, 100);
    assert.equal(round.players[1].points[0].index, 100);
    assert.ok(round.players[0].points.some(p => p.at === first.at));
    assert.equal(JSON.stringify(round).includes('@example.com'), false);
    f.sync(f.a.user.id, [first]);
    assert.equal(f.service.snapshot(f.a.user.id).personalValue, snapshot.personalValue);
    const second = f.event('second', f.a.user.id, 5);
    f.sync(f.a.user.id, [second]);
    f.sync(f.a.user.id, [{ ...first, id: 'first:undo', type: 'undo', at: f.now(), recordedAt: f.now() }]);
    const afterUndo = f.service.snapshot(f.a.user.id);
    const personal = f.service.personal(f.a.user.id).state;
    assert.equal(personal.completions.find(c => c.id === 'first')!.undone, f.now());
    assert.equal(afterUndo.community!.players.find(p => p.id === f.a.user.id)!.points[0].index, 100);
    assert.ok(afterUndo.personalValue! < snapshot.personalValue!);
    assert.throws(() => f.command(f.a.user.id, '/link', { requestId: 'replace', run: 'imported', zone: 'UTC', value: 99999, completed: [] }), /already has a connected run/);
    assert.match(f.sync(f.a.user.id, [{ ...f.event('old-new'), item: 'old-task' }])[0].error!, /already counted/);
    assert.match(f.sync(f.a.user.id, [{ ...f.event('future'), at: f.now() + 86400000 }])[0].error!, /timestamp/);
  } finally { f.service.db.close(); }
});

test('one membership, creator-only start, idempotent leaving and closed-round rejection', async () => {
  const f = await fixture();
  try {
    assert.throws(() => f.command(f.b.user.id, '/create', { name: 'Duplicate', duration: 1 }), /current community/);
    assert.throws(() => f.command(f.b.user.id, '/start', { community: f.lobby.id }), /Only the creator/);
    f.advance(1000);
    const before = f.service.snapshot(f.a.user.id).personalValue!;
    f.command(f.a.user.id, '/leave', { community: f.lobby.id, requestId: 'leave-once' });
    const after = f.service.snapshot(f.a.user.id).personalValue!;
    assert.ok(Math.abs(after - before * .9) < 1e-9);
    f.command(f.a.user.id, '/leave', { community: f.lobby.id, requestId: 'leave-again' });
    assert.equal(f.service.snapshot(f.a.user.id).personalValue, after);
    assert.equal(f.service.snapshot(f.a.user.id).effects.length, 1);
    assert.match(f.sync(f.a.user.id, [f.event('after-leave')])[0].error!, /closed/);
    assert.equal(f.service.snapshot(f.b.user.id).community, null);
    assert.equal(f.service.snapshot(f.b.user.id).effects.length, 0);
    const result = f.service.result(f.b.user.id, f.lobby.id);
    assert.equal(result.endsAt, f.now());
    assert.equal(result.status, 'finished');
    assert.equal(result.players.some(p => p.rank === 1), false);
    const departed = result.players.find(p => p.id === f.a.user.id)!;
    assert.equal(departed.rank, 2);
    assert.ok(Math.abs(departed.value - before) < 1e-9);
    assert.equal(departed.points.at(-1)!.value, departed.value);
  } finally { f.service.db.close(); }
});

test('deadline freezes rank; winner bonus applies once; late offline upload cannot rewrite results', async () => {
  const f = await fixture();
  try {
    f.advance(3600000); f.sync(f.a.user.id, [f.event('win')]);
    const late = f.event('late', f.b.user.id);
    f.advance(23 * 3600000);
    f.service.transaction(() => f.service.finalize());
    const result = f.service.snapshot(f.a.user.id), final = result.latestResult!;
    assert.equal(final.players[0].id, f.a.user.id);
    assert.equal(final.players[0].rank, 1);
    assert.equal(result.effects.length, 1);
    assert.equal(result.effects[0].factor, 1.3);
    const loser = f.service.snapshot(f.b.user.id);
    assert.equal(loser.effects.length, 1);
    assert.equal(loser.effects[0].factor, .9);
    assert.equal(final.players.find(player => player.id === f.b.user.id)?.placementPercent, -10);
    assert.ok(loser.effects[0].amount < 0);
    const winner = final.players.find(player => player.id === f.a.user.id)!;
    assert.equal(winner.points.at(-1)!.value, winner.value);
    assert.ok(Math.abs(result.personalValue! - winner.value * 1.3) < 1e-9);
    const value = result.personalValue;
    f.service.transaction(() => f.service.finalize());
    assert.equal(f.service.snapshot(f.a.user.id).personalValue, value);
    assert.match(f.sync(f.b.user.id, [late])[0].error!, /closed/);
    assert.deepEqual(f.service.result(f.a.user.id, f.lobby.id), final);
    f.command(f.a.user.id, '/leave', { community: final.id, requestId: 'leave-after-end' });
    assert.equal(f.service.snapshot(f.a.user.id).effects.length, 1);
  } finally { f.service.db.close(); }
});

test('full ties leave both stocks unchanged, creator leaving cancels lobby, deleted names are anonymized', async () => {
  const f = await fixture();
  try {
    f.advance(86400000); f.service.transaction(() => f.service.finalize());
    assert.equal(f.service.snapshot(f.a.user.id).effects.length, 0);
    assert.equal(f.service.snapshot(f.b.user.id).effects.length, 0);
    f.command(f.a.user.id, '/create', { name: 'Cancelled', duration: 7, requestId: 'new-lobby' });
    const round = f.service.snapshot(f.a.user.id).community!;
    f.command(f.b.user.id, '/join', { code: round.code, requestId: 'new-join' });
    f.command(f.a.user.id, '/leave', { community: round.id, requestId: 'cancel-lobby' });
    assert.equal(f.service.snapshot(f.b.user.id).community, null);
    f.service.transaction(() => f.service.deleteAccount(f.a.user.id));
    assert.equal(f.service.result(f.b.user.id, round.id).players.find(p => p.id === f.a.user.id)!.name, 'Deleted account');
    assert.throws(() => f.service.user(f.a.token), /expired/);
  } finally { f.service.db.close(); }
});

test('account deletion erases private community snapshots while preserving public historical results', async () => {
  const f = await fixture();
  try {
    const archived = f.service.round(f.lobby.id);
    const course = archived.members.find(member => member.user === f.a.user.id)!.course!;
    saveItem(course, { title: 'Sensitive private objective', kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, f.now());
    course.profilePicture = 'private-photo-marker';
    f.service.saveRound(archived);
    f.advance(86400000); f.service.transaction(() => f.service.finalize());
    const before = f.service.result(f.b.user.id, archived.id).players.find(player => player.id === f.a.user.id)!;
    assert.match((f.service.db.prepare('SELECT json FROM communities WHERE id=?').get(archived.id) as { json: string }).json, /Sensitive private objective/);
    f.service.transaction(() => f.service.deleteAccount(f.a.user.id));
    const stored = (f.service.db.prepare('SELECT json FROM communities WHERE id=?').get(archived.id) as { json: string }).json;
    assert.doesNotMatch(stored, /Sensitive private objective|private-photo-marker/);
    const after = f.service.result(f.b.user.id, archived.id).players.find(player => player.id === f.a.user.id)!;
    assert.equal(after.name, 'Deleted account');
    assert.equal(after.value, before.value);
    assert.deepEqual(after.points, before.points);
    assert.equal(after.rank, before.rank);
    for (const table of ['accounts', 'account_data', 'sessions', 'events', 'commands', 'ranked_profiles', 'ranked_queue', 'ranked_push_tokens']) {
      const column = table === 'accounts' ? 'id' : 'user';
      assert.equal(f.service.db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${column}=?`).get(f.a.user.id)!.count, 0, table);
    }
  } finally { f.service.db.close(); }
});

test('local completion and undo enqueue atomically, survive JSON restart and deduplicate', () => {
  const state = emptyState(); startRun(state, initial);
  saveItem(state, { title: 'Private task', kind: 'task', category: 'mind', days: [], due: null }, initial);
  state.competitive = { account: 'account-a', linkedRun: state.runs[0].id, outbox: [], seen: [], rejected: [] };
  const before = structuredClone(state);
  const c = complete(state, state.items[0].id, initial + 1000)!;
  captureCourseEvents(before, state, initial + 1000);
  assert.equal(state.competitive.outbox.length, 1);
  assert.equal(JSON.stringify(state.competitive.outbox).includes('Private task'), false);
  const restarted = JSON.parse(JSON.stringify(state));
  captureCourseEvents(before, restarted, initial + 2000);
  assert.equal(restarted.competitive.outbox.length, 1);
  const prior = structuredClone(restarted);
  undo(restarted, c.id, initial + 3000);
  captureCourseEvents(prior, restarted, initial + 3000);
  assert.equal(restarted.competitive.outbox.length, 2);
  assert.equal(restarted.competitive.outbox[1].type, 'undo');
  const run = restarted.runs[0]; run.effects = [{ id: 'bonus', at: initial + 4000, factor: 1.3 }];
  const baseline = structuredClone(restarted); baseline.runs[0].effects = [];
  const after = replay(restarted, initial + 4000)[run.id].value;
  assert.ok(Math.abs(after - replay(baseline, initial + 4000)[run.id].value * 1.3) < 1e-9);
});

test('HTTP sessions, cookie security, wrong credentials, CORS and authorization', async () => {
  const service = new CompetitiveService();
  const server = createApi(service, ['https://app.example.com'], true);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number }, base = `http://127.0.0.1:${address.port}`;
  const post = (path: string, body: object, token?: string) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  try {
    assert.equal((await fetch(base + '/me')).status, 401);
    const response = await post('/register', { username: 'test_user', password: 'long-enough-password' });
    assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict/); assert.match(response.headers.get('set-cookie')!, /Secure/);
    const session = await response.json() as { token: string };
    assert.equal((await fetch(base + '/me', { headers: { Authorization: `Bearer ${session.token}` } })).status, 200);
    assert.equal((await post('/login', { username: 'test_user', password: 'wrong-password-long' })).status, 401);
    assert.equal((await fetch(base + '/me', { headers: { Origin: 'https://attacker.example.com' } })).status, 403);
    await post('/logout', {}, session.token);
    assert.equal((await fetch(base + '/me', { headers: { Authorization: `Bearer ${session.token}` } })).status, 401);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); service.db.close(); }
});

test('database restart preserves session and exact event receipts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'competitive-test-')), path = join(directory, 'test.sqlite');
  let service = new CompetitiveService(path, () => initial);
  try {
    const session = await service.authenticate({ username: 'persistent', password: 'restart-test-password' }, true);
    service.transaction(() => service.command(session.user.id, '/link', { requestId: 'link', run: 'run', zone: 'UTC', value: 100, completed: [] }));
    const event: CourseEvent = { id: 'one:complete', completion: 'one', run: 'run', item: 'one', kind: 'task', date: '2026-10-18', at: initial, recordedAt: initial, reward: 12, type: 'complete', community: null };
    service.transaction(() => service.sync(session.user.id, [event]));
    const before = service.snapshot(session.user.id).personalValue;
    service.db.close(); service = new CompetitiveService(path, () => initial);
    assert.equal(service.user(session.token), session.user.id);
    assert.equal(service.transaction(() => service.sync(session.user.id, [event]))[0].error, null);
    assert.equal(service.snapshot(session.user.id).personalValue, before);
    assert.equal(service.personal(session.user.id).state.completions.length, 1);
  } finally { service.db.close(); unlinkSync(path); rmdirSync(directory); }
});

test('chart sample budget preserves endpoints and extrema in time order', () => {
  const points = Array.from({ length: 10000 }, (_, i) => ({ at: i, value: i === 2000 ? 10000 : i === 8000 ? -10000 : Math.sin(i) }));
  const sampled = sampleCoursePoints(points);
  assert.ok(sampled.length <= 258);
  assert.deepEqual(sampled[0], points[0]); assert.deepEqual(sampled.at(-1), points.at(-1));
  assert.ok(sampled.some(p => p.value === 10000)); assert.ok(sampled.some(p => p.value === -10000));
  assert.ok(sampled.every((p, i) => !i || p.at >= sampled[i - 1].at));
});

test('a later personal run cannot revive round progress and receives its own leave penalty', async () => {
  const f = await fixture();
  try {
    const personal = f.service.personal(f.a.user.id), round = f.service.round(f.lobby.id);
    personal.state.runs[0].rules.initial = .00501;
    round.members[0].course!.runs[0].rules.initial = .00501;
    round.members[0].baseline = .00501;
    f.service.savePersonal(f.a.user.id, personal); f.service.saveRound(round);
    f.advance(3600000);
    const runEvent: CourseEvent = { ...f.event('new-run'), id: 'new-run:run', type: 'run', run: 'new-run', at: f.now() };
    f.advance(3600000);
    assert.equal(f.sync(f.a.user.id, [runEvent])[0].error, null);
    assert.equal(f.sync(f.a.user.id, [{ ...f.event('new-completion'), run: 'new-run' }])[0].error, null);
    assert.equal(f.service.snapshot(f.a.user.id).community!.players.find(p => p.id === f.a.user.id)!.value, 0);
    f.command(f.a.user.id, '/leave', { community: f.lobby.id });
    assert.equal(f.service.snapshot(f.a.user.id).effects[0].run, 'new-run');
    assert.ok(f.service.snapshot(f.a.user.id).effects[0].amount < 0);
  } finally { f.service.db.close(); }
});

test('ended personal runs record zero stock changes without revival', async () => {
  const f = await fixture();
  try {
    const round = f.service.round(f.lobby.id);
    for (const member of round.members) {
      const personal = f.service.personal(member.user);
      personal.state.runs[0].rules.initial = .00501;
      member.baseline = member.user === f.a.user.id ? 99 : 100;
      f.service.savePersonal(member.user, personal);
    }
    f.service.saveRound(round); f.advance(86400000);
    f.service.transaction(() => f.service.finalize());
    for (const user of [f.a.user.id, f.b.user.id]) {
      const snapshot = f.service.snapshot(user);
      assert.equal(snapshot.effects.length, 1);
      assert.equal(snapshot.effects[0].amount, 0);
      assert.equal(snapshot.personalValue, 0);
      f.service.transaction(() => f.service.finalize());
      assert.equal(f.service.snapshot(user).effects.length, 1);
    }
  } finally { f.service.db.close(); }
});

test('a second device explicitly maps only new actions onto the existing account run', () => {
  const state = emptyState(); startRun(state, initial);
  saveItem(state, { title: 'Existing local task', kind: 'task', category: 'mind', days: [], due: null }, initial);
  state.competitive = { account: 'account-a', linkedRun: 'server-run', outbox: [], seen: [], rejected: [] };
  const unbound = structuredClone(state);
  complete(state, state.items[0].id, initial + 1000);
  captureCourseEvents(unbound, state, initial + 1000);
  assert.equal(state.competitive.outbox.length, 0);
  state.competitive.binding = { localRun: state.runs[0].id, serverRun: 'server-run', from: initial + 2000 };
  saveItem(state, { title: 'New task', kind: 'task', category: 'mind', days: [], due: null }, initial + 2000);
  const before = structuredClone(state);
  complete(state, state.items[1].id, initial + 3000);
  captureCourseEvents(before, state, initial + 3000);
  assert.equal(state.competitive.outbox.length, 1);
  assert.equal(state.competitive.outbox[0].run, 'server-run');
  assert.equal(state.competitive.outbox[0].at, initial + 3000);
  assert.notEqual(state.runs[0].id, 'server-run');
});


test('three players continue after one departure, then finish without a winner below two', async () => {
  const f = await fixture();
  try {
    // Extend the active fixture with a third connected player.
    const c = await f.service.authenticate({ username: 'third_player', password: 'test-password' }, true);
    f.command(c.user.id, '/link', { run: 'third-run', zone: 'UTC', value: 100, completed: [] });
    const round = f.service.round(f.lobby.id);
    round.members.push({ user: c.user.id, joined: f.now(), left: null, course: structuredClone(f.service.personal(c.user.id).state), run: 'third-run', rank: null, baseline: 100 });
    f.service.saveRound(round);
    f.service.db.prepare('INSERT INTO memberships VALUES(?,?,1)').run(c.user.id, round.id);
    f.advance(1000);
    f.command(f.a.user.id, '/leave', { community: round.id });
    assert.equal(f.service.snapshot(f.b.user.id).community!.status, 'active');
    f.command(f.b.user.id, '/leave', { community: round.id });
    const result = f.service.snapshot(c.user.id);
    assert.equal(result.community, null);
    assert.equal(result.latestResult!.endsAt, f.now());
    assert.equal(result.latestResult!.players.find(player => player.id === f.a.user.id)!.rank, 3);
    assert.equal(result.latestResult!.players.find(player => player.id === f.b.user.id)!.rank, 2);
    assert.equal(result.latestResult!.players.find(player => player.id === c.user.id)!.rank, null);
    assert.equal(result.effects.length, 0);
    f.command(c.user.id, '/create', { name: 'Available again', duration: 1 });
    assert.equal(f.service.snapshot(c.user.id).community!.status, 'lobby');
  } finally { f.service.db.close(); }
});

test('finalization closes legacy empty active rounds immediately', async () => {
  const f = await fixture();
  try {
    f.advance(1000);
    const round = f.service.round(f.lobby.id);
    round.members.forEach(member => { member.left = f.now(); });
    f.service.saveRound(round);
    f.service.transaction(() => f.service.finalize());
    assert.equal(f.service.current(f.a.user.id), null);
    const result = f.service.result(f.a.user.id, round.id);
    assert.equal(result.status, 'finished');
    assert.equal(result.endsAt, f.now());
    assert.equal(f.service.snapshot(f.a.user.id).effects.length, 0);
  } finally { f.service.db.close(); }
});


test('server effects apply once and zero-amount effects never change local stock', () => {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, initial);
  const run = state.runs[0];
  const effects = [
    { id: 'no-bonus', run: run.id, at: initial, factor: 1.3, reason: 'win' as const, amount: 0 },
    { id: 'penalty', run: run.id, at: initial, factor: .9, reason: 'leave' as const, amount: -10 },
  ];
  applyCourseEffects(state, effects); applyCourseEffects(state, effects);
  assert.equal(run.effects!.length, 1);
  assert.equal(replay(state, initial)[run.id].value, 90);
  state.competitive = { account: 'you', linkedRun: 'server', outbox: [], rejected: [], seen: [], binding: { localRun: run.id, serverRun: 'server', from: initial + 1000 } };
  applyCourseEffects(state, [{ ...effects[1], id: 'too-old', run: 'server' }, { ...effects[1], id: 'bound', run: 'server', at: initial + 1000 }]);
  assert.deepEqual(run.effects!.map(effect => effect.id), ['penalty', 'bound']);
});
