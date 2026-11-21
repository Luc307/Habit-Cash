import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { CompetitiveService } from '../server/service';
import { RankedService } from '../server/ranked';
import { createApi } from '../server/index';
import { LEAGUES, PHOTO_RETENTION, RANKED_DAY, REVIEW_WINDOW, leagueFor, ratingChange, rankFor, leagueDivisions } from '../src/domain/ranked';
import { emptyState } from '../src/domain/model';
import { rankedCommunity, rankedObjectives } from '../src/domain/ranked-progress';

import { jpegFixture as photo } from './jpeg-fixture';

test('habit evidence credits immediately, both flags remove credit, either removal restores it; timestamps stay separate', async () => {
  const f = await fixture();
  try {
    const [a, b, c, stranger] = f.users, match = f.start(f.users.slice(0, 3), 'habits');
    const state = emptyState(); state.zone = 'UTC';
    state.items.push({ id: 'habit', kind: 'habit', title: 'Read a chapter', created: f.now(), due: null, versions: [{ from: '2020-01-01', days: [0,1,2,3,4,5,6], category: 'mind', archived: false, reward: 12 }] });
    f.advance(1000);
    const completedAt = f.now();
    state.completions.push({ id: 'done', item: 'habit', date: '2026-10-30', at: completedAt, recordedAt: completedAt, run: null, undone: null, reward: 12 });
    f.service.db.prepare('INSERT INTO account_data VALUES(?,1,?)').run(a, JSON.stringify(state));
    f.advance(2000);
    const submit = { match: match.id, slot: 1, completion: 'done', caption: 'Untrusted caption', photo: photo(77) };
    assert.equal(f.service.ranked.snapshot(a).match!.players.find(p => p.id === a)!.score, 0);
    f.command(a, '/ranked/submit', submit);
    let view = f.service.ranked.snapshot(a).match!, evidence = view.evidence[0];
    assert.equal(evidence.completedAt, completedAt);
    assert.equal(evidence.at, f.now());
    assert.equal(evidence.caption, 'Read a chapter');
    assert.equal(view.players.find(p => p.id === a)!.score, 12);
    assert.throws(() => f.command(a, '/ranked/submit', { ...submit, slot: 2, photo: photo(78) }), /already been submitted/);
    assert.throws(() => f.command(a, '/ranked/submit', { ...submit, slot: 2, completion: 'missing', photo: photo(78) }), /Complete this objective/);
    assert.throws(() => f.command(a, '/ranked/vote', { evidence: evidence.id, valid: false }), /another player/);
    assert.throws(() => f.command(stranger, '/ranked/vote', { evidence: evidence.id, valid: false }), /private/);
    f.command(b, '/ranked/vote', { evidence: evidence.id, valid: false });
    f.command(b, '/ranked/vote', { evidence: evidence.id, valid: false });
    assert.equal(f.service.ranked.snapshot(a).match!.players.find(p => p.id === a)!.score, 12);
    f.advance(1000);
    f.command(c, '/ranked/vote', { evidence: evidence.id, valid: false });
    view = f.service.ranked.snapshot(a).match!;
    assert.equal(view.evidence[0].flags, 2);
    assert.equal(view.evidence[0].status, 'rejected');
    assert.equal(view.players.find(p => p.id === a)!.score, 0);
    f.command(b, '/ranked/vote', { evidence: evidence.id, valid: true });
    view = f.service.ranked.snapshot(b).match!;
    assert.equal(view.evidence[0].flags, 1);
    assert.equal(view.evidence[0].flagged, false);
    assert.equal(view.evidence[0].status, 'accepted');
    assert.equal(view.players.find(p => p.id === a)!.score, 12);
    assert.equal(rankedCommunity(view, f.now()).players.find(p => p.id === a)!.points.at(-1)!.value, 112);
    assert.equal(rankedObjectives(state, view, f.now())[0].completion!.id, 'done');
    assert.equal(f.service.ranked.rating(a), 0);
    assert.equal(f.service.snapshot(a).personalValue, null);
    f.advance(RANKED_DAY + REVIEW_WINDOW);
    assert.equal(f.service.ranked.snapshot(a).history[0].status, 'finished');
    assert.equal(f.service.ranked.rating(a), 30);
    assert.throws(() => f.command(c, '/ranked/vote', { evidence: evidence.id, valid: true }), /closed/);
  } finally { f.service.db.close(); }
});

test('match notices persist until acknowledged; push jobs retry and exclude acknowledged rounds', async () => {
  const f = await fixture();
  try {
    const [a, b] = f.users;
    const token = 'ExpoPushToken[test-device]';
    f.command(a, '/ranked/push-token', { token });
    const match = f.start(f.users.slice(0, 3), 'habits');
    assert.equal(f.service.ranked.snapshot(a).unread, true);
    let sends = 0;
    await f.service.ranked.sendNotifications((async (_url, options) => { sends++; const body = JSON.parse(String(options?.body)); assert.equal(body[0].to, token); return new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket' }] })); }) as typeof fetch);
    assert.equal(sends, 1);
    await f.service.ranked.sendNotifications((async () => { throw Error('Duplicate delivery'); }) as typeof fetch);
    f.command(a, '/ranked/seen', { match: 'wrong-match' });
    assert.equal(f.service.ranked.snapshot(a).unread, true);
    f.command(a, '/ranked/seen', { match: match.id });
    assert.equal(f.service.ranked.snapshot(a).unread, false);
    assert.equal(f.service.ranked.snapshot(b).unread, true);
  } finally { f.service.db.close(); }
});
async function fixture(count = 4, at = Date.UTC(2026, 9, 30, 12)) {
  let now = at;
  const service = new CompetitiveService(':memory:', () => now);
  const sessions = await Promise.all(Array.from({ length: count }, (_, index) => service.authenticate({ username: `ranked_${index}`, password: 'testing-password' }, true)));
  const users = sessions.map(session => session.user.id);
  const command = (user: string, path: string, body: Record<string, unknown> = {}) => service.transaction(() => { service.finalize(); service.ranked.command(user, path, { requestId: randomUUID(), ...body }); });
  const start = (players = users.slice(0, 3), challenge = 'daily') => { for (const user of players) command(user, '/ranked/queue', { challenge }); const match = service.ranked.snapshot(players[0]).match!; if (challenge !== 'habits') service.db.prepare('UPDATE ranked_matches SET challenge=? WHERE id=?').run(challenge, match.id); now = match.startsAt; service.transaction(() => service.finalize()); return service.ranked.snapshot(players[0]).match!; };
  const submit = (user: string, match: string, slot = 1, seed = 1) => { command(user, '/ranked/submit', { match, slot, photo: photo(seed), caption: 'Completed my daily habit' }); return service.ranked.snapshot(user).match!.evidence.find(item => item.user === user && item.slot === slot)!; };
  const advance = (ms: number) => { now += ms; service.transaction(() => service.finalize()); };
  return { service, users, sessions, command, start, submit, advance, now: () => now };
}

test('three-player matchmaking is idempotent, separate from Community and expires abandoned searches', async () => {
  const f = await fixture();
  try {
    const [a, b, c, d] = f.users;
    f.service.transaction(() => f.service.command(a, '/create', { name: 'Friends', duration: 7, requestId: 'community' }));
    const community = f.service.snapshot(a).community!.id;
    f.command(a, '/ranked/queue', { requestId: 'search-a' });
    f.command(a, '/ranked/queue', { requestId: 'search-a' });
    f.command(b, '/ranked/queue', { challenge: 'reading' });
    assert.equal(f.service.ranked.snapshot(a).match, null);
    f.command(c, '/ranked/queue', { challenge: 'practice' });
    f.command(d, '/ranked/queue');
    const match = f.service.ranked.snapshot(a).match!;
    assert.equal(match.players.length, 3);
    assert.equal(match.challenge, 'habits');
    assert.equal(new Date(match.startsAt).toISOString(), '2026-10-30T23:00:00.000Z');
    assert.throws(() => f.submit(a, match.id), /not started/);
    assert.equal(match.endsAt - match.startsAt, RANKED_DAY);
    assert.equal(match.reviewEndsAt - match.endsAt, REVIEW_WINDOW);
    assert.equal(f.service.ranked.snapshot(c).match!.id, match.id);
    assert.equal(f.service.snapshot(a).community!.id, community);
    assert.throws(() => f.command(a, '/ranked/queue', { challenge: 'reading' }), /current match/);
    f.advance(30 * 60 * 1000);
    assert.equal(f.service.ranked.snapshot(d).queue, null);
    f.command(d, '/ranked/queue', { challenge: 'practice' });
    f.command(d, '/ranked/cancel');
    assert.equal(f.service.ranked.snapshot(d).queue, null);
  } finally { f.service.db.close(); }
});

test('ranked result notices are independent of match notices and scoped to each result and player', async () => {
  const f = await fixture();
  try {
    const [a, b, , stranger] = f.users;
    const first = f.start();
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, []);
    f.advance(first.reviewEndsAt - f.now());
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, [first.id]);
    assert.deepEqual(f.service.ranked.snapshot(stranger).unreadResultIds, []);
    const notice = f.service.db.prepare('SELECT created_at FROM ranked_result_notices WHERE user=? AND match=?').get(a, first.id);
    assert.equal(notice?.created_at, first.reviewEndsAt);

    const second = f.start();
    f.command(a, '/ranked/seen', { match: second.id });
    assert.equal(f.service.ranked.snapshot(a).unread, false);
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, [first.id]);

    f.advance(second.reviewEndsAt - f.now());
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, [second.id, first.id]);
    f.command(a, '/ranked/seen', { kind: 'result', match: first.id });
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, [second.id]);
    assert.deepEqual(f.service.ranked.snapshot(b).unreadResultIds, [second.id, first.id]);

    const third = f.start();
    f.command(a, '/ranked/seen', { kind: 'result', match: third.id });
    assert.equal(f.service.ranked.snapshot(a).unread, true);
    assert.deepEqual(f.service.ranked.snapshot(a).unreadResultIds, [second.id]);
  } finally { f.service.db.close(); }
});

test('ranked rounds end at the following Berlin midnight across 23-hour and 25-hour days', async () => {
  for (const [now, start, end, hours] of [
    ['2026-03-28T12:00:00Z', '2026-03-28T23:00:00.000Z', '2026-03-29T22:00:00.000Z', 23],
    ['2026-10-24T12:00:00Z', '2026-10-24T22:00:00.000Z', '2026-10-25T23:00:00.000Z', 25],
  ] as const) {
    const f = await fixture(3, Date.parse(now));
    try {
      const match = f.start();
      assert.equal(new Date(match.startsAt).toISOString(), start);
      assert.equal(new Date(match.endsAt).toISOString(), end);
      assert.equal((match.endsAt - match.startsAt) / 3600000, hours);
      assert.equal(match.reviewEndsAt - match.endsAt, REVIEW_WINDOW);
      f.advance(match.endsAt - f.now() - 1);
      assert.equal(f.service.ranked.snapshot(f.users[0]).match!.status, 'active');
      f.advance(1);
      assert.notEqual(f.service.ranked.snapshot(f.users[0]).match!.status, 'active');
    } finally { f.service.db.close(); }
  }
});

test('photos require membership, valid slots, fresh bytes and server deadlines; private views omit image data', async () => {
  const f = await fixture();
  try {
    const [a, b, , stranger] = f.users, match = f.start();
    const evidence = f.submit(a, match.id);
    assert.throws(() => f.submit(stranger, match.id, 1, 2), /private/);
    assert.throws(() => f.service.ranked.photo(stranger, evidence.id), /private/);
    assert.equal(f.service.ranked.photo(b, evidence.id).photo, photo(1));
    assert.equal(JSON.stringify(f.service.ranked.snapshot(a)).includes('base64'), false);
    assert.throws(() => f.submit(b, match.id), /already been used/);
    assert.throws(() => f.submit(a, match.id, 1, 2), /already been submitted/);
    assert.throws(() => f.submit(a, match.id, 4, 3), /slot/);
    assert.throws(() => f.command(a, '/ranked/submit', { match: match.id, slot: 2, caption: 'Daily practice', photo: 'data:image/jpeg;base64,AAAA' }), /valid JPEG/);
    f.advance(RANKED_DAY);
    assert.equal(f.service.ranked.snapshot(a).match!.status, 'review');
    assert.throws(() => f.submit(b, match.id, 1, 4), /no longer accepts/);
    f.advance(REVIEW_WINDOW);
    assert.equal(f.service.ranked.snapshot(a).history[0].status, 'finished');
    f.advance(PHOTO_RETENTION);
    assert.throws(() => f.service.ranked.photo(a, evidence.id), /expired/);
  } finally { f.service.db.close(); }
});

test('both opponent approvals accept a photo; self-votes and repeated votes fail', async () => {
  const f = await fixture();
  try {
    const [a, b, c] = f.users, match = f.start(), evidence = f.submit(a, match.id);
    assert.throws(() => f.command(a, '/ranked/vote', { evidence: evidence.id, valid: true }), /another player/);
    f.command(b, '/ranked/vote', { evidence: evidence.id, valid: true });
    assert.throws(() => f.command(b, '/ranked/vote', { evidence: evidence.id, valid: true }), /already reviewed/);
    f.command(c, '/ranked/vote', { evidence: evidence.id, valid: true });
    assert.equal(f.service.ranked.snapshot(a).match!.players.find(player => player.id === a)!.score, 1);
  } finally { f.service.db.close(); }
});

test('opponent flags cannot reject evidence; unresolved disputes void the match without rating changes', async () => {
  const f = await fixture();
  try {
    const [a, b, c] = f.users, match = f.start(), evidence = f.submit(a, match.id);
    for (const user of [b, c]) f.command(user, '/ranked/vote', { evidence: evidence.id, valid: false, reason: 'Code missing' });
    assert.equal(f.service.ranked.snapshot(a).match!.evidence[0].status, 'disputed');
    assert.throws(() => f.command(b, '/ranked/review', { evidence: evidence.id, valid: false, reason: 'Code missing' }), /expired/);
    f.advance(RANKED_DAY + REVIEW_WINDOW);
    assert.equal(f.service.ranked.snapshot(a).history[0].status, 'cancelled');
    for (const user of f.users) assert.equal(f.service.ranked.rating(user), 0);
  } finally { f.service.db.close(); }
});

test('independent reviews require a completed match, exclude participants and enforce claim expiry', async () => {
  const f = await fixture(6);
  try {
    const [a, b, c, reviewer, x, y] = f.users;
    assert.throws(() => f.service.ranked.claim(reviewer), /first completed match/);
    f.start([reviewer, x, y]); f.advance(RANKED_DAY + REVIEW_WINDOW);
    const match = f.start([a, b, c]), first = f.submit(a, match.id);
    f.command(b, '/ranked/vote', { evidence: first.id, valid: false, reason: 'Code unclear' });
    const claim = f.service.transaction(() => f.service.ranked.claim(reviewer));
    assert.equal(claim!.id, first.id);
    assert.equal(f.service.ranked.photo(reviewer, first.id).id, first.id);
    f.advance(10 * 60 * 1000);
    assert.throws(() => f.command(reviewer, '/ranked/review', { evidence: first.id, valid: true }), /expired/);
    f.service.transaction(() => f.service.ranked.claim(reviewer));
    f.command(reviewer, '/ranked/review', { evidence: first.id, valid: true });
    assert.equal(f.service.ranked.snapshot(a).match!.evidence[0].status, 'accepted');
    const second = f.submit(b, match.id, 1, 2);
    f.command(a, '/ranked/vote', { evidence: second.id, valid: false, reason: 'Wrong challenge' });
    f.service.transaction(() => f.service.ranked.claim(reviewer));
    f.command(reviewer, '/ranked/review', { evidence: second.id, valid: false, reason: 'Wrong challenge' });
    assert.equal(f.service.ranked.snapshot(b).match!.evidence.find(item => item.id === second.id)!.status, 'rejected');
    assert.throws(() => f.service.ranked.photo(reviewer, second.id), /private/);
    f.advance(RANKED_DAY + REVIEW_WINDOW);
    assert.equal(f.service.ranked.snapshot(a).history[0].status, 'finished');
    assert.equal(f.service.ranked.rating(a), 30);
  } finally { f.service.db.close(); }
});

test('ties, no submissions, leaving, demotion and finalization retries use confirmed rating only', async () => {
  const f = await fixture();
  try {
    const [a, b, c] = f.users;
    for (const user of [a, b, c]) f.service.db.prepare('INSERT INTO ranked_profiles VALUES(?,?)').run(user, 100);
    const match = f.start(); f.submit(a, match.id, 1, 1); f.submit(b, match.id, 1, 2);
    f.advance(RANKED_DAY + REVIEW_WINDOW);
    const result = f.service.ranked.snapshot(a).history[0];
    assert.equal(result.players.find(player => player.id === a)!.rank, 1);
    assert.equal(result.players.find(player => player.id === b)!.rank, 1);
    assert.equal(f.service.ranked.rating(a), 115);
    assert.equal(f.service.ranked.rating(c), 70);
    assert.equal(leagueFor(f.service.ranked.rating(c)).name, 'Bronze');
    f.advance(1); assert.equal(f.service.ranked.rating(a), 115);
    f.start(); f.advance(RANKED_DAY + REVIEW_WINDOW);
    assert.equal(f.service.ranked.rating(a), 115);
    const left = f.start(); f.command(a, '/ranked/leave', { match: left.id });
    assert.throws(() => f.submit(a, left.id), /no longer accepts/);
    assert.throws(() => f.command(a, '/ranked/queue', { challenge: 'reading' }), /current match/);
    f.advance(RANKED_DAY + REVIEW_WINDOW);
    assert.equal(f.service.ranked.rating(a), 85);
    assert.equal(f.service.snapshot(a).personalValue, null);
    assert.equal(ratingChange(0, [0, 0]), 0);
    assert.deepEqual([2, 1, 0].map(score => ratingChange(score, [0, 1, 2].filter(other => other !== score))), [30, 0, -30]);
    for (const league of LEAGUES) assert.equal(leagueFor(league.minimum).name, league.name);
  } finally { f.service.db.close(); }
});

test('account deletion removes photos and cancels active matches without penalising opponents', async () => {
  const f = await fixture();
  try {
    const [a, b] = f.users, match = f.start(), evidence = f.submit(a, match.id);
    f.service.transaction(() => f.service.deleteAccount(a));
    assert.throws(() => f.service.ranked.evidence(evidence.id), /not found/);
    assert.equal(f.service.ranked.snapshot(b).history[0].status, 'cancelled');
    assert.equal(f.service.ranked.rating(b), 0);
  } finally { f.service.db.close(); }
});

test('ranked API authenticates requests and never exposes photos to unrelated accounts', async () => {
  const f = await fixture(), api = createApi(f.service);
  await new Promise<void>(resolve => api.listen(0, '127.0.0.1', resolve));
  const address = api.address(); assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    assert.equal((await fetch(`${base}/ranked/me`)).status, 401);
    const match = f.start(), evidence = f.submit(f.users[0], match.id);
    const headers = { Authorization: `Bearer ${f.sessions[3].token}` };
    assert.equal((await fetch(`${base}/ranked/photo/${evidence.id}`, { headers })).status, 403);
    const result = await fetch(`${base}/ranked/me`, { headers: { Authorization: `Bearer ${f.sessions[0].token}` } });
    assert.equal(result.status, 200);
    assert.equal((await result.json()).match.id, match.id);
  } finally { await new Promise<void>((resolve, reject) => api.close(error => error ? reject(error) : resolve())); f.service.db.close(); }
});


test('league divisions preserve league thresholds and progress is bounded at every boundary', () => {
  const ranks = LEAGUES.flatMap((_, index) => leagueDivisions(index));
  assert.equal(rankFor(0).name, 'Bronze III');
  assert.equal(rankFor(34).name, 'Bronze II');
  assert.equal(rankFor(67).name, 'Bronze I');
  for (const [index, rank] of ranks.entries()) {
    const current = rankFor(rank.minimum);
    assert.equal(current.name, rank.name);
    assert.equal(current.progress, index === ranks.length - 1 ? 1 : 0);
    if (index) assert.equal(rankFor(rank.minimum - 1).next!.name, rank.name);
  }
  for (let rating = 0; rating <= 900; rating++) {
    const current = rankFor(rating);
    assert.ok(current.progress >= 0 && current.progress <= 1);
    assert.ok(current.name.startsWith(leagueFor(rating).name));
  }
  assert.equal(rankFor(700).name, 'Diamond');
  assert.equal(rankFor(10000).next, undefined);
});

test('single-queue migration preserves queued players, active legacy matches and existing photos', async () => {
  const f = await fixture();
  try {
    const match = f.start(), evidence = f.submit(f.users[0], match.id);
    f.service.db.prepare("UPDATE ranked_matches SET challenge='reading' WHERE id=?").run(match.id);
    f.service.db.prepare('INSERT INTO ranked_queue VALUES(?,?,?)').run(f.users[3], 'practice', f.now());
    // Recreate the prior schema on this disposable in-memory database.
    f.service.db.exec('ALTER TABLE ranked_evidence DROP COLUMN caption');
    const migrated = new RankedService(f.service.db, f.now);
    const snapshot = migrated.snapshot(f.users[3]);
    assert.equal(snapshot.queue!.challenge, 'habits');
    assert.equal(snapshot.queue!.joinedAt, f.now());
    assert.equal(migrated.snapshot(f.users[0]).match!.challenge, 'reading');
    assert.equal(migrated.photo(f.users[0], evidence.id).photo, photo(1));
    assert.equal(migrated.photo(f.users[0], evidence.id).caption, '');
  } finally { f.service.db.close(); }
});

test('daily evidence requires a short caption and shares it only with authorised viewers', async () => {
  const f = await fixture();
  try {
    const [a, b, , stranger] = f.users, match = f.start();
    assert.throws(() => f.command(a, '/ranked/submit', { match: match.id, slot: 1, photo: photo(1) }), /Describe your completed habit/);
    assert.throws(() => f.command(a, '/ranked/submit', { match: match.id, slot: 1, photo: photo(1), caption: 'x'.repeat(81) }), /3–80/);
    const evidence = f.submit(a, match.id);
    assert.equal(f.service.ranked.photo(b, evidence.id).caption, 'Completed my daily habit');
    assert.equal(f.service.ranked.snapshot(b).match!.evidence[0].caption, 'Completed my daily habit');
    assert.equal(f.service.ranked.snapshot(stranger).match, null);
    assert.throws(() => f.service.ranked.photo(stranger, evidence.id), /private/);
  } finally { f.service.db.close(); }
});
