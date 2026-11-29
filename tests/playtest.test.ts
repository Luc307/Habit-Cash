import test from 'node:test';
import assert from 'node:assert/strict';
import { CompetitiveService } from '../server/service';
import { createAnalytics } from '../server/analytics';
import { playtestDuration } from '../src/domain/playtest';
import { createApi } from '../server/index';
import { createHash } from 'node:crypto';
import { once } from 'node:events';

test('playtest attribution, maturity, survey and withdrawal use the same consent token', () => {
  const service = new CompetitiveService(':memory:');
  try {
    const analytics = createAnalytics(service, true);
    assert.throws(() => createAnalytics(service).post('/analytics/consent', { version: 1, source: 'reddit-sideproject' }, undefined));
    const { token } = analytics.post('/analytics/consent', { version: 1, source: 'reddit-sideproject' }, undefined) as { token: string };
    const authorization = `Bearer ${token}`;
    const answers = { reason: 'forgot', favorite: 'chart', return: 'maybe' };
    assert.throws(() => analytics.post('/analytics/playtest-survey', answers, authorization));
    service.db.prepare('UPDATE analytics_installations SET consent_at=?').run(Date.now() - playtestDuration - 1000);
    const event = { id: 'uniqueevent123', name: 'check_in_saved', at: Date.now() - playtestDuration - 500, platform: 'web', version: 'playtest' };
    service.db.prepare('INSERT INTO analytics_events SELECT id, ?, ?, ?, ?, ? FROM analytics_installations').run(event.id, event.name, event.at, event.platform, event.version);
    assert.throws(() => analytics.post('/analytics/playtest-survey', { ...answers, thoughts: 'x'.repeat(1001) }, authorization));
    analytics.post('/analytics/playtest-survey', { ...answers, thoughts: '  Make the first check-in easier to find.  ' }, authorization);
    analytics.post('/analytics/playtest-survey', { ...answers, reason: 'other' }, authorization);
    const snapshot = analytics.playtestReport();
    assert.equal(snapshot.cohorts[0].source, 'reddit-sideproject');
    assert.equal(snapshot.cohorts[0].matured, 1);
    assert.equal(snapshot.cohorts[0].check_ins, 1);
    assert.equal(snapshot.surveyThoughts[0].thoughts, 'Make the first check-in easier to find.');
    assert.deepEqual(snapshot.survey.find(row => row.question === 'reason')?.answer, 'forgot');
    analytics.post('/analytics/withdraw', {}, authorization);
    assert.deepEqual(analytics.playtestReport().cohorts, []);
    assert.deepEqual(analytics.playtestReport().survey, []);
    assert.deepEqual(analytics.playtestReport().surveyThoughts, []);
  } finally { service.db.close(); }
});

test('playtest dashboard requires its own credentials and the regular API has no report', async () => {
  const password = 'a-playtest-only-test-password-with-32-characters';
  for (const current of ['', password]) {
    const service = new CompetitiveService();
    const api = createApi(service, [], false, false, current ? createHash('sha256').update(`luc:${current}`).digest('hex') : '');
    api.listen(0, '127.0.0.1');
    try {
      await once(api, 'listening');
      const address = api.address();
      assert(address && typeof address === 'object');
      const url = `http://127.0.0.1:${address.port}/analytics/playtest-dashboard`;
      assert.equal((await fetch(url)).status, current ? 401 : 404);
      const headers = { Authorization: `Basic ${Buffer.from(`luc:${password}`).toString('base64')}` };
      const response = await fetch(url, { headers });
      assert.equal(response.status, current ? 200 : 404);
      if (current) {
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.match(await response.text(), /First 14 days by source/);
      }
    } finally { await new Promise<void>(resolve => api.close(() => resolve())); service.db.close(); }
  }
});

test('written feedback is private, retry-safe, limited and removed with consent', async () => {
  const service = new CompetitiveService();
  const api = createApi(service, [], false, false, createHash('sha256').update('luc:owner-password-for-private-feedback').digest('hex'));
  api.listen(0, '127.0.0.1');
  try {
    await once(api, 'listening');
    const address = api.address();
    assert(address && typeof address === 'object');
    const base = `http://127.0.0.1:${address.port}`;
    const analytics = createAnalytics(service, true);
    const { token } = analytics.post('/analytics/consent', { version: 1, source: 'reddit-testmyapp' }, undefined) as { token: string };
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    const body = { id: 'feedback-retry-123', area: 'chart', mood: 'mixed', message: '<script>alert("private feedback")</script>', version: 'build-2' };
    const submit = (payload = body, authorization = headers) => fetch(`${base}/analytics/playtest-feedback`, {
      method: 'POST', headers: authorization, body: JSON.stringify(payload),
    });
    assert.equal((await submit(body, { ...headers, Authorization: '' })).status, 401);
    assert.equal((await submit({ ...body, message: 'short' })).status, 400);
    assert.equal((await submit()).status, 200);
    assert.equal((await submit()).status, 200);
    assert.equal(analytics.playtestReport().feedback.length, 1);
    assert.equal(analytics.playtestReport().feedback[0].version, 'build-2');
    for (let index = 0; index < 4; index++) assert.equal((await submit({ ...body, id: `feedback-extra-${index}` })).status, 200);
    assert.equal((await submit({ ...body, id: 'feedback-limit-123' })).status, 429);
    assert.equal((await submit()).status, 200);
    const dashboard = await fetch(`${base}/analytics/playtest-dashboard?refresh=off`, {
      headers: { Authorization: `Basic ${Buffer.from('luc:owner-password-for-private-feedback').toString('base64')}` },
    });
    const html = await dashboard.text();
    assert.match(html, /Written feedback/);
    assert.match(html, /&lt;script&gt;/);
    assert(!html.includes('<script>'));
    assert(!html.includes('http-equiv="refresh"'));
    analytics.post('/analytics/withdraw', {}, headers.Authorization);
    assert.equal(analytics.playtestReport().feedback.length, 0);
  } finally { await new Promise<void>(resolve => api.close(() => resolve())); service.db.close(); }
});

test('the default service fills empty seats late and keeps practice rounds out of ratings and stock', async () => {
  let now = Date.UTC(2026, 10, 17, 12);
  const service = new CompetitiveService(':memory:', () => now);
  try {
    const a = await service.authenticate({ username: 'playtester', password: 'test-password' }, true);
    const user = a.user.id;
    const offer = { run: 'playtest-run', zone: 'UTC', value: 100, completed: [] };
    service.transaction(() => {
      service.command(user, '/create', { requestId: 'create-playtest', name: 'Playtest', duration: 1, runOffer: offer });
      service.ranked.command(user, '/ranked/queue', { requestId: 'queue-playtest' });
    });
    now += 20 * 60_000;
    service.transaction(() => service.finalize());
    assert.equal(service.snapshot(user).community?.players.length, 1);
    assert.equal(service.ranked.snapshot(user).match, null);
    now += 8 * 60_000;
    service.transaction(() => service.finalize());
    const community = service.snapshot(user).community!;
    const match = service.ranked.snapshot(user).match!;
    assert.equal(community.players.filter(player => /Simulated/.test(player.name)).length, 1);
    assert.equal(match.players.filter(player => /Simulated/.test(player.name)).length, 2);
    service.transaction(() => service.command(user, '/start', { requestId: 'start-playtest', community: community.id }));
    now = match.reviewEndsAt + 1000;
    service.transaction(() => { service.finalize(); service.finalize(); });
    const finished = service.ranked.snapshot(user).history[0];
    assert.equal(finished.status, 'finished');
    assert.equal(finished.evidence.length, 0);
    assert((finished.movements?.length ?? 0) >= 2);
    assert.equal(service.ranked.rating(user), 0);
    assert.equal(service.snapshot(user).effects.length, 0);
  } finally { service.db.close(); }
});

test('a real Community join replaces the practice seat before the round starts', async () => {
  let now = Date.UTC(2026, 10, 17, 12);
  const service = new CompetitiveService(':memory:', () => now);
  try {
    const host = (await service.authenticate({ username: 'practice_host', password: 'test-password' }, true)).user.id;
    const guest = (await service.authenticate({ username: 'practice_guest', password: 'test-password' }, true)).user.id;
    service.transaction(() => service.command(host, '/create', { requestId: 'practice-create', name: 'Practice lobby', duration: 1 }));
    now += 28 * 60_000;
    service.transaction(() => service.finalize());
    const lobby = service.snapshot(host).community!;
    assert.equal(lobby.players.length, 2);
    assert(lobby.players.some(player => /Simulated/.test(player.name)));
    service.transaction(() => service.command(guest, '/join', { requestId: 'practice-join', code: lobby.code }));
    assert.deepEqual(service.snapshot(host).community!.players.map(player => player.id), [host, guest]);
  } finally { service.db.close(); }
});
