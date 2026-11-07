import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { CompetitiveService } from '../server/service';
import { createApi } from '../server/index';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('safety reports are private, idempotent, rate limited and separate from scoring', async () => {
  const s = new CompetitiveService();
  try {
    const [a, b, c] = await Promise.all(['alpha', 'bravo', 'charlie'].map(username => s.authenticate({ username, password: 'security-test-password' }, true)));
    const api = createApi(s); api.listen(0, '127.0.0.1'); await once(api, 'listening');
    const address = api.address() as { port: number };
    const call = (token: string, path: string, body?: unknown) => fetch(`http://127.0.0.1:${address.port}${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    try {
      assert.equal((await call(a.token, '/safety/report', { user: b.user.id, reason: 'harassment', requestId: 'one' })).status, 403);
      s.db.prepare("INSERT INTO ranked_matches VALUES('test','daily','active',0,9999999999999,9999999999999)").run();
      for (const user of [a, b]) s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('test',?,0,'TEST')").run(user.user.id);
      const report = { user: b.user.id, reason: 'harassment', requestId: 'one' };
      assert.equal((await call(a.token, '/safety/report', report)).status, 200);
      assert.equal((await call(a.token, '/safety/report', report)).status, 200);
      assert.equal((s.db.prepare('SELECT count(*) AS n FROM safety_reports').get() as { n: number }).n, 1);
      assert.equal((s.db.prepare('SELECT count(*) AS n FROM ranked_votes').get() as { n: number }).n, 0);
      assert.equal((await call(c.token, '/safety/me')).status, 200);
      const hub = await call(a.token, '/safety/me').then(r => r.json());
      assert.equal(hub.players.some((player: { id: string }) => player.id === b.user.id), true);
      assert.equal(hub.players.some((player: { id: string }) => player.id === c.user.id), false);
      assert.equal(JSON.stringify(hub).includes('base64'), false);
      assert.equal((await call(c.token, '/safety/reports')).status, 404);
      assert.equal((await call(a.token, '/safety/block', { user: b.user.id, blocked: true, requestId: 'block' })).status, 200);
      assert.equal(s.ranked.current(a.user.id), undefined);
      assert.equal((await call(a.token, '/safety/me').then(r => r.json())).blocks[0].id, b.user.id);
      s.deleteAccount(a.user.id);
      assert.equal((s.db.prepare('SELECT count(*) AS n FROM safety_reports').get() as { n: number }).n, 0);
    } finally { api.closeAllConnections(); await new Promise<void>(resolve => api.close(() => resolve())); }
  } finally { s.db.close(); }
});

test('malformed requests fail safely; account snapshots and sessions stay isolated', async () => {
  let now = Date.now(); const s = new CompetitiveService(':memory:', () => now);
  const api = createApi(s); api.listen(0, '127.0.0.1'); await once(api, 'listening');
  const address = api.address() as { port: number };
  const call = (path: string, token = '', body?: string, contentType = 'application/json') => fetch(`http://127.0.0.1:${address.port}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': contentType }, body });
  try {
    const a = await s.authenticate({ username: 'alpha', password: 'security-test-password' }, true);
    const b = await s.authenticate({ username: 'bravo', password: 'security-test-password' }, true);
    for (const path of ['/me', '/account-data', '/ranked/me', '/ranked/photo/unknown', '/safety/me']) assert.equal((await call(path)).status, 401);
    for (const body of ['null', '[]', '{', '"string"']) assert.equal((await call('/account-data', a.token, body)).status, 400);
    assert.equal((await call('/account-data', a.token, '{}', 'text/plain')).status, 415);
    assert.equal((await call('/account-data', a.token, JSON.stringify({ text: 'a'.repeat(2_000_001) }))).status, 413);
    assert.equal((await call('/account-data?user=' + a.user.id, b.token).then(r => r.json())).state, null);
    s.logout(a.token); assert.equal((await call('/me', a.token)).status, 401);
    now += 31 * 86400000; assert.equal((await call('/me', b.token)).status, 401);
  } finally { api.closeAllConnections(); await new Promise<void>(resolve => api.close(() => resolve())); s.db.close(); }
});

test('router query decoder completes hostile percent runs without blocking', () => {
  const result = spawnSync(process.execPath, ['-e', "const assert=require('node:assert/strict'); const q=require('query-string'); assert.equal(q.parse('a=%C3%A5').a,'å'); assert.equal(q.parse('a=%C0'.repeat(12000)).a.startsWith('%C0'),true); q.parse('a='+('%41%C0'.repeat(12000)));"], { timeout: 2000, encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
});

test('moderation removal cannot be reversed; blocked players cannot rematch or fetch photos', async () => {
  let now = Date.now(); const s = new CompetitiveService(':memory:', () => now);
  try {
    const users = await Promise.all(['alpha', 'bravo', 'charlie', 'delta'].map(username => s.authenticate({ username, password: 'security-test-password' }, true)));
    const [a, b, c, outsider] = users.map(session => session.user.id);
    const match = randomUUID();
    s.db.prepare("INSERT INTO ranked_matches VALUES(?,'daily','active',?,?,?)").run(match, now - 1000, now + 3600_000, now + 7200_000);
    for (const user of [a,b,c]) s.db.prepare('INSERT INTO ranked_members(match,user,rating,code) VALUES(?,?,0,?)').run(match, user, user);
    s.db.prepare("INSERT INTO ranked_evidence(id,match,user,slot,at,photo,hash,status,caption) VALUES('photo',?,?,1,?,'private-photo','hash','accepted','private objective')").run(match, b, now);
    assert.throws(() => s.ranked.photo(outsider, 'photo'), /private/);
    const command = (user: string, path: string, body: Record<string, unknown>) => s.transaction(() => s.safety.command(user, path, { ...body, requestId: randomUUID() }));
    command(a, '/safety/report', { user: b, evidence: 'photo', reason: 'child-safety' });
    const report = s.db.prepare('SELECT id FROM safety_reports').get() as { id: string };
    s.transaction(() => s.safety.moderate(report.id, 'remove'));
    assert.throws(() => s.ranked.photo(a, 'photo'), /unavailable/);
    assert.equal(s.ranked.snapshot(a).history[0].evidence.length, 0);
    assert.throws(() => s.transaction(() => s.ranked.command(c, '/ranked/vote', { requestId: randomUUID(), evidence: 'photo', valid: true })), /unavailable/);
    assert.equal((s.db.prepare("SELECT photo,caption FROM ranked_evidence WHERE id='photo'").get() as { photo: null; caption: string }).photo, null);
    command(a, '/safety/block', { user: b, blocked: true });
    for (const user of [a,b,c,outsider]) s.transaction(() => s.ranked.command(user, '/ranked/queue', { requestId: randomUUID() }));
    const paired = s.db.prepare('SELECT match FROM ranked_members WHERE match<>? GROUP BY match').all(match) as { match: string }[];
    for (const item of paired) assert.equal(s.ranked.members(item.match).some(member => member.user === a) && s.ranked.members(item.match).some(member => member.user === b), false);
    command(a, '/safety/report', { user: b, reason: 'harassment' });
    const next = s.db.prepare('SELECT id FROM safety_reports WHERE resolved IS NULL').get() as { id: string };
    s.transaction(() => s.safety.moderate(next.id, 'suspend'));
    assert.throws(() => s.user(users[1].token), /expired/);
    await assert.rejects(s.authenticate({ username: 'bravo', password: 'security-test-password' }, false), /restricted/);
    now += 31 * 86400000; s.safety.finalize();
    assert.equal((s.db.prepare('SELECT count(*) AS n FROM safety_reports').get() as { n: number }).n, 0);
  } finally { s.db.close(); }
});

test('policy acceptance is versioned; report floods are bounded; operator status contains no identities', async () => {
  const s = new CompetitiveService(); const api = createApi(s, [], true); api.listen(0, '127.0.0.1'); await once(api, 'listening');
  const address = api.address() as { port: number };
  try {
    const [a,b] = await Promise.all(['alpha','bravo'].map(username => s.authenticate({ username, password: 'security-test-password' }, true)));
    const call = (path: string, body: unknown) => fetch(`http://127.0.0.1:${address.port}${path}`, { method: 'POST', headers: { 'Content-Type':'application/json', Authorization: `Bearer ${a.token}` }, body: JSON.stringify(body) });
    assert.equal((await call('/ranked/queue', { requestId: 'queue' })).status, 403);
    assert.equal((await call('/safety/accept', { requestId: 'accept', policy: s.safety.snapshot(a.user.id).policy })).status, 200);
    assert.equal((await call('/ranked/queue', { requestId: 'queue' })).status, 200);
    assert.equal((await call('/dev-tools', { action: 'create' })).status, 403);
    s.db.prepare("INSERT INTO ranked_matches VALUES('test','daily','active',0,9999999999999,9999999999999)").run();
    for (const session of [a,b]) s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('test',?,0,'TEST')").run(session.user.id);
    for (let i = 0; i < 20; i++) assert.equal((await call('/safety/report', { user: b.user.id, reason: 'spam', requestId: `report-${i}` })).status, 200);
    assert.equal((await call('/safety/report', { user: b.user.id, reason: 'spam', requestId: 'overflow' })).status, 429);
    s.db.prepare('UPDATE safety_reports SET at=?').run(Date.now() - 25 * 3600_000);
    const status = await fetch(`http://127.0.0.1:${address.port}/operations-healthz`);
    assert.equal(status.status, 503); assert.deepEqual(await status.json(), { status: 'degraded' });
  } finally { api.closeAllConnections(); await new Promise<void>(resolve => api.close(() => resolve())); s.db.close(); }
});

test('new accounts require long passwords; existing short passwords retain sign-in access', async () => {
  const s = new CompetitiveService();
  try {
    await assert.rejects(s.authenticate({ username: 'short_new', password: 'a'.repeat(11) }, true), /12–50/);
    const existing = await s.authenticate({ username: 'legacy_user', password: 'a'.repeat(12) }, true);
    const row = s.account(existing.user.id);
    s.db.prepare('UPDATE accounts SET password=? WHERE id=?').run(scryptSync('abcde', row.salt, 64).toString('hex'), existing.user.id);
    assert.equal((await s.authenticate({ username: 'legacy_user', password: 'abcde' }, false)).user.id, existing.user.id);
  } finally { s.db.close(); }
});

test('uploads reject decompression-sized JPEG dimensions and strip metadata before storage', async () => {
  const s = new CompetitiveService();
  try {
    const session = await s.authenticate({ username: 'upload_user', password: 'security-test-password' }, true);
    const user = session.user.id, now = Date.now();
    s.db.prepare("INSERT INTO ranked_matches VALUES('jpeg-test','daily','active',?,?,?)").run(now-1000,now+3600_000,now+7200_000);
    s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('jpeg-test',?,0,'TEST')").run(user);
    const jpeg = readFileSync('tests/fixtures/evidence.jpg');
    const large = Buffer.from(jpeg); const frame = large.indexOf(Buffer.from([255,192])); assert.ok(frame>0);
    large.writeUInt16BE(65535,frame+5); large.writeUInt16BE(65535,frame+7);
    const submit = (bytes: Buffer) => s.transaction(() => s.ranked.command(user, '/ranked/submit', { requestId: randomUUID(), match: 'jpeg-test', slot: 1, caption: 'Safe test object', photo: 'data:image/jpeg;base64,' + bytes.toString('base64') }));
    assert.throws(() => submit(large), /JPEG|dimensions/);
    const metadata = Buffer.from('Exif\0\0private-location-test');
    const marker = Buffer.alloc(4);marker[0]=255;marker[1]=225;marker.writeUInt16BE(metadata.length+2,2);
    submit(Buffer.concat([jpeg.subarray(0,2),marker,metadata,jpeg.subarray(2)]));
    const photo = s.ranked.snapshot(user).match!.evidence[0];
    assert.equal(Buffer.from(s.ranked.photo(user,photo.id).photo.split(',')[1],'base64').includes(metadata),false);
  } finally { s.db.close(); }
});

test('photo uploads have a per-account daily abuse limit', async () => {
  const s = new CompetitiveService();
  try {
    const { user } = await s.authenticate({ username: 'limited_user', password: 'security-test-password' }, true), now = Date.now();
    s.db.prepare("INSERT INTO ranked_matches VALUES('limited','daily','active',?,?,?)").run(now-1000,now+3600_000,now+7200_000);
    s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('limited',?,0,'TEST')").run(user.id);
    for(let i=0;i<200;i++) s.db.prepare("INSERT INTO ranked_evidence(id,match,user,slot,at,photo,hash,status) VALUES(?,'limited',?,?,?,'photo',?,'accepted')").run('old-'+i,user.id,i+2,now,'hash-'+i);
    assert.throws(() => s.transaction(() => s.ranked.command(user.id,'/ranked/submit',{requestId:randomUUID(),match:'limited',slot:1,caption:'Safe object',photo:'data:image/jpeg;base64,'+readFileSync('tests/fixtures/evidence.jpg').toString('base64')})), /limit/);
  } finally { s.db.close(); }
});

test('the safety hub can find a player beyond its first hundred encounters', async () => {
  const s = new CompetitiveService();
  try {
    const {user} = await s.authenticate({username:'reporter',password:'security-test-password'},true);
    s.db.prepare("INSERT INTO ranked_matches VALUES('encounters','habits','finished',0,1,2)").run();
    s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('encounters',?,0,'TEST')").run(user.id);
    for(let i=0;i<101;i++) {
      const id='other'+String(i).padStart(3,'0');
      s.db.prepare('INSERT INTO accounts(id,email,name,salt,password,course,username) VALUES(?,?,?,?,?,?,?)').run(id,id+'@example.invalid',id,'salt','hash',s.account(user.id).course,id);
      s.db.prepare("INSERT INTO ranked_members(match,user,rating,code) VALUES('encounters',?,0,'TEST')").run(id);
    }
    assert.equal(s.safety.snapshot(user.id).playersLimited,true);
    assert.equal(s.safety.snapshot(user.id,'other100').players[0].id,'other100');
  } finally {s.db.close();}
});
