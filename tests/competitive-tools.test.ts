import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { CompetitiveService } from '../server/service';
import { createApi } from '../server/index';
import { competitiveTestAction } from '../server/competitive-tools';
import type { CompetitiveSnapshot } from '../src/domain/competitive';

const initial = Date.UTC(2026, 9, 27, 12);

test('in-app test controls use the normal API without changing real progress or other communities', async () => {
  let now = initial;
  const service = new CompetitiveService(':memory:', () => now);
  const api = createApi(service, []);
  await new Promise<void>(resolve => api.listen(0, '127.0.0.1', resolve));
  const address = api.address(); assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const owner = await service.authenticate({ username: 'test_owner', password: 'test-password' }, true);
  const other = await service.authenticate({ username: 'other_player', password: 'test-password' }, true);
  service.transaction(() => {
    service.link(owner.user.id, { run: 'real-run', zone: 'UTC', value: 250, completed: [] });
    service.command(other.user.id, '/create', { requestId: randomUUID(), name: 'Real round', duration: 7 });
  });
  const savedProgress = JSON.stringify(service.personal(owner.user.id));
  const realRound = JSON.stringify(service.current(other.user.id));
  const call = async (path: string, body: unknown, token = owner.token) => {
    const response = await fetch(base + path, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  try {
    assert.equal((await call('/dev-tools', { action: 'create' }, '')).status, 401);
    assert.equal((await call('/dev-tools', { action: 'create' }, other.token)).status, 409);
    assert.equal((await call('/dev-tools', { action: 'finish', community: service.current(other.user.id)!.id }, other.token)).status, 403);
    const created = await call('/dev-tools', { action: 'create' });
    assert.equal(created.status, 200);
    const community = created.body.community.id;
    assert.equal(created.body.community.testing, true);
    assert.equal((await call('/dev-tools', { action: 'create' })).body.community.id, community);
    const action = (action: string, target?: string) => call('/dev-tools', { action, target, community });
    assert.equal((await action('finish')).status, 400);
    assert.equal((await action('reward', owner.user.id)).status, 400);
    assert.equal((await call('/dev-tools', { action: 'add-player', community: 'stale-round' })).status, 409);
    for (let i = 0; i < 3; i++) assert.equal((await action('add-player')).status, 200);
    assert.equal((await action('add-player')).status, 400);
    const bot = service.snapshot(owner.user.id).community!.players.find(player => player.id !== owner.user.id)!;
    assert.equal(bot.name, 'Test Alex');
    const accountCount = service.db.prepare('SELECT COUNT(*) AS count FROM accounts').get()!.count;
    assert.equal(accountCount, 2); // Opponents never become real accounts.
    now += 10 * 60_000;
    assert.equal((await call('/start', { requestId: randomUUID(), community })).status, 200);
    now += 1000;
    assert.equal((await action('add-player')).status, 400);
    assert.equal((await action('reward', other.user.id)).status, 400);
    const rewarded = await action('reward', owner.user.id);
    assert.equal(rewarded.status, 200);
    assert.ok(rewarded.body.community.players.find((player: { id: string }) => player.id === owner.user.id).progress > 19);
    assert.equal((await action('reward', owner.user.id)).status, 200);
    assert.equal((await action('reward', bot.id)).status, 200);
    const finished = await action('finish');
    assert.equal(finished.status, 200);
    const snapshot = finished.body as CompetitiveSnapshot;
    assert.equal(snapshot.community, null);
    assert.equal(snapshot.latestResult!.testing, true);
    assert.equal(snapshot.latestResult!.status, 'finished');
    assert.equal(snapshot.latestResult!.players.find(player => player.id === owner.user.id)!.rank, 1);
    assert.equal(snapshot.latestResult!.endsAt, now);
    assert.equal(snapshot.serverTime, now); // Never advances the server clock.
    assert.deepEqual(snapshot.effects, []);
    assert.equal(JSON.stringify(service.personal(owner.user.id)), savedProgress);
    assert.equal(JSON.stringify(service.current(other.user.id)), realRound);
    assert.equal((await action('finish')).status, 403);
  } finally { await new Promise<void>(resolve => api.close(() => resolve())); service.db.close(); }
});

test('test winners, ties and leaving never award or penalize the real account', async () => {
  const service = new CompetitiveService(':memory:', () => initial);
  try {
    const account = await service.authenticate({ username: 'no_real_run', password: 'test-password' }, true);
    const user = account.user.id;
    const before = JSON.stringify(service.personal(user));
    const action = (action: string, target?: string) => service.transaction(() => competitiveTestAction(service, user, { action, target, community: service.current(user)?.id }));
    const command = (path: string) => service.transaction(() => service.command(user, path, { requestId: randomUUID(), community: service.current(user)?.id }));
    action('create'); action('add-player'); command('/start');
    const tied = action('finish');
    assert.equal(tied.latestResult!.players.filter(player => player.rank === 1).length, 2);
    assert.equal(JSON.stringify(service.personal(user)), before);
    action('create'); action('add-player'); command('/start');
    const bot = service.current(user)!.members.find(member => member.user !== user)!.user;
    action('reward', bot);
    const lost = action('finish');
    assert.equal(lost.latestResult!.players.find(player => player.id === bot)!.rank, 1);
    assert.equal(JSON.stringify(service.personal(user)), before);
    action('create'); action('add-player'); command('/start');
    const round = service.current(user)!.id;
    command('/leave');
    const departed = service.result(user, round).players.find(player => player.id === user)!;
    assert.equal(departed.left, true);
    assert.equal(departed.value, 100);
    assert.equal(departed.progress, 0);
    assert.equal(departed.rank, 2);
    assert.ok(departed.points.every(point => point.value === 100));
    assert.equal(JSON.stringify(service.personal(user)), before);
    assert.equal(service.snapshot(user).linkedRun, null);
  } finally { service.db.close(); }
});

test('test communities reject real joins and cannot be enabled through ordinary creation', async () => {
  const service = new CompetitiveService(':memory:', () => initial);
  try {
    const owner = await service.authenticate({ username: 'private_owner', password: 'test-password' }, true);
    const stranger = await service.authenticate({ username: 'private_other', password: 'test-password' }, true);
    const snapshot = service.transaction(() => competitiveTestAction(service, owner.user.id, { action: 'create' }));
    assert.throws(() => service.transaction(() => service.command(stranger.user.id, '/join', { requestId: randomUUID(), code: snapshot.community!.code })), /private/);
    service.transaction(() => service.command(stranger.user.id, '/create', { requestId: randomUUID(), name: 'Real community', duration: 1, testing: true }));
    assert.equal(service.current(stranger.user.id)!.testing, undefined);
    assert.throws(() => service.transaction(() => competitiveTestAction(service, stranger.user.id, { action: 'reward', community: snapshot.community!.id, target: owner.user.id })), /only work in a test community/);
    assert.equal(service.snapshot(owner.user.id).community!.players.length, 1);
  } finally { service.db.close(); }
});
