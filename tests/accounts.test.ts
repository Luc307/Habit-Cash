import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { scryptSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AccountService } from '../server/accounts';
import { CompetitiveService } from '../server/service';
import { createApi } from '../server/index';
import { accountData, accountFingerprint, syncDecision } from '../src/domain/account';
import { complete, emptyState, initializeTracking, saveItem } from '../src/domain/model';

const input = { username: 'luc', password: 'a-strong-test-password' };
function fixture() {
  const service = new CompetitiveService(':memory:', () => Date.UTC(2026, 9, 20, 12));
  return { service, accounts: new AccountService(service) };
}
test('milestone titles and chart rewards sync privately while public snapshots expose only the title', async () => {
  const { service, accounts } = fixture();
  try {
    const session = await accounts.register(input);
    const state = emptyState(); initializeTracking(state, service.clock());
    state.title = 'Rising Star'; state.chartTheme = 200;
    accounts.save(session.user.id, { revision: 0, state });
    assert.equal(accounts.data(session.user.id).state?.chartTheme, 200);
    assert.equal(accounts.data(session.user.id).state?.title, 'Rising Star');
    const snapshot = service.snapshot(session.user.id);
    assert.equal(snapshot.user.title, 'Rising Star');
    assert.equal('chartTheme' in snapshot.user, false);
  } finally { service.db.close(); }
});
test('registration signs in immediately with a normalized unique account name and hashed password', async () => {
  const f = fixture();
  try {
    const first = await f.accounts.register({ ...input, username: ' Luc ' });
    assert.equal(first.user.username, 'luc');
    assert.equal(f.service.user(first.token), first.user.id);
    const login = await f.accounts.login({ ...input, username: 'LUC' });
    assert.equal(login.user.id, first.user.id);
    assert.equal('email' in login.user, false);
    assert.equal('email' in f.service.snapshot(first.user.id).user, false);
    const stored = f.service.account(first.user.id);
    assert.notEqual(stored.password, input.password);
    await assert.rejects(f.accounts.register({ ...input, username: 'LUC' }), /already taken/);
    await assert.rejects(f.accounts.login({ ...input, password: 'incorrect-password' }), /incorrect/);
    await assert.rejects(f.accounts.login({ ...input, username: 'missing_user' }), /incorrect/);
  } finally { f.service.db.close(); }
});
test('automatic access creates once, checks existing passwords and handles concurrent requests', async () => {
  const { service } = fixture();
  try {
    const sessions = await Promise.all([
      service.authenticate(input, 'auto'),
      service.authenticate({ ...input, username: ' LUC ' }, 'auto'),
    ]);
    assert.equal(sessions[0].user.id, sessions[1].user.id);
    assert.equal(service.user(sessions[1].token), sessions[0].user.id);
    await assert.rejects(service.authenticate({ ...input, password: 'incorrect-password' }, 'auto'), /incorrect/);
    assert.equal((service.db.prepare('SELECT COUNT(*) AS count FROM accounts').get() as { count: number }).count, 1);
    const raced = await Promise.allSettled([
      service.authenticate({ ...input, username: 'racing_user' }, 'auto'),
      service.authenticate({ username: 'RACING_USER', password: 'different-password' }, 'auto'),
    ]);
    assert.equal(raced.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(raced.filter(result => result.status === 'rejected').length, 1);
  } finally { service.db.close(); }
});

test('account names and password lengths are validated on the server', async () => {
  const f = fixture();
  try {
    for (const username of ['', 'ab', 'contains space', 'has-hyphen', 'luc@example.com', 'üser', 'a'.repeat(25)]) {
      await assert.rejects(f.accounts.register({ ...input, username }), /3–24/);
    }
    for (const password of ['', 'a'.repeat(4), 'a'.repeat(51)]) await assert.rejects(f.accounts.register({ ...input, password }), /5–50/);
    for (const length of [12, 50]) {
      const credentials = { username: `length_${length}`, password: 'a'.repeat(length) };
      const registered = await f.accounts.register(credentials);
      assert.equal((await f.service.authenticate(credentials, 'auto')).user.id, registered.user.id);
      await assert.rejects(f.service.authenticate({ ...credentials, password: 'wrong' }, 'auto'), { message: 'Name already taken. Password incorrect.' });
    }
    await assert.rejects(f.accounts.register({ email: 'luc@example.com', password: input.password }), /account name/);
    assert.ok((await f.accounts.register({ ...input, username: 'luc_2027' })).token);
  } finally { f.service.db.close(); }
});
test('renaming enforces uniqueness, changes sign-in and preserves sessions and account data', async () => {
  const f = fixture();
  try {
    const first = await f.accounts.register(input);
    await f.accounts.register({ ...input, username: 'taken_name' });
    const state = emptyState(); initializeTracking(state, Date.now());
    f.service.transaction(() => f.accounts.save(first.user.id, { revision: 0, state }));
    assert.throws(() => f.service.transaction(() => f.accounts.rename(first.user.id, 'TAKEN_NAME')), /already taken/);
    assert.throws(() => f.service.transaction(() => f.accounts.rename(first.user.id, 'a!')), /3–24/);
    assert.equal(f.service.account(first.user.id).username, 'luc');
    f.service.transaction(() => f.accounts.rename(first.user.id, '  New_Luc  '));
    assert.equal(f.service.account(first.user.id).username, 'new_luc');
    assert.equal(f.service.snapshot(first.user.id).user.name, 'new_luc');
    assert.equal(f.service.user(first.token), first.user.id);
    assert.equal(f.accounts.data(first.user.id).revision, 1);
    await assert.rejects(f.accounts.login(input), /incorrect/);
    assert.equal((await f.accounts.login({ ...input, username: 'NEW_LUC' })).user.id, first.user.id);
    f.service.transaction(() => f.accounts.rename(first.user.id, 'new_luc'));
  } finally { f.service.db.close(); }
});
test('simultaneous registrations cannot claim the same account name', async () => {
  const f = fixture();
  try {
    const results = await Promise.allSettled([f.accounts.register(input), f.accounts.register({ ...input, username: 'LUC' })]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.filter(r => r.status === 'rejected').length, 1);
    assert.equal(f.service.db.prepare('SELECT id FROM accounts').all().length, 1);
  } finally { f.service.db.close(); }
});
test('legacy accounts gain distinct stable names without losing passwords, sessions or progress', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'username-migration-')), path = join(directory, 'data.sqlite');
  const db = new DatabaseSync(path), salt = 'test-migration-salt';
  const password = scryptSync(input.password, salt, 64).toString('hex');
  const personal = JSON.stringify({ state: emptyState(), linkedRun: null, initialized: false, blocked: [], effects: [] });
  db.exec('CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,salt TEXT NOT NULL,password TEXT NOT NULL,course TEXT NOT NULL)');
  db.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?)').run('first', 'first@example.com', 'Luc', salt, password, personal);
  db.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?)').run('second', 'second@example.com', 'Luc', salt, password, personal);
  db.close();
  let service = new CompetitiveService(path);
  try {
    const accounts = new AccountService(service), state = emptyState(); initializeTracking(state, Date.now());
    service.transaction(() => accounts.save('first', { revision: 0, state }));
    const first = await accounts.login(input), second = await accounts.login({ ...input, username: 'luc_1' });
    assert.equal(first.user.id, 'first'); assert.equal(second.user.id, 'second');
    service.db.close(); service = new CompetitiveService(path);
    assert.equal(service.account('first').username, 'luc');
    assert.equal(service.account('second').username, 'luc_1');
    assert.equal(service.user(first.token), 'first');
    assert.equal(new AccountService(service).data('first').revision, 1);
    assert.equal(service.account('first').password, password);
  } finally { service.db.close(); rmSync(directory, { recursive: true, force: true }); }
});
test('two devices share habits and completions; stale writes and malformed data leave cloud copy intact', async () => {
  const f = fixture();
  try {
    const { user } = await f.accounts.register(input);
    const state = emptyState(); initializeTracking(state, Date.UTC(2026, 9, 20, 12));
    saveItem(state, { title: 'Read a book', kind: 'task', category: 'mind', days: [], due: null }, state.lastSeen);
    complete(state, state.items[0].id, state.lastSeen + 1000);
    const first = f.service.transaction(() => f.accounts.save(user.id, { revision: 0, state }));
    assert.equal(first.revision, 1);
    const otherDevice = f.accounts.data(user.id);
    assert.equal(otherDevice.state!.items[0].title, 'Read a book');
    assert.equal(otherDevice.state!.completions.length, 1);
    assert.throws(() => f.service.transaction(() => f.accounts.save(user.id, { revision: 0, state })), /Another device/);
    assert.throws(() => f.service.transaction(() => f.accounts.save(user.id, { revision: 1, state: { schema: 1 } })), /invalid/);
    assert.deepEqual(f.accounts.data(user.id), first);
    state.cloud = { account: user.id, revision: 1, dirty: false, syncedAt: 1 };
    const before = accountFingerprint(state); state.lastSeen++; state.preferences.days = 30;
    assert.equal(accountFingerprint(state), before);
    state.items[0].title = 'New title'; assert.notEqual(accountFingerprint(state), before);
    assert.equal(accountData(state).cloud, undefined);
    assert.equal(syncDecision(state, first), 'download');
    state.cloud.dirty = true;
    assert.equal(syncDecision(state, first), 'upload');
    assert.equal(syncDecision(state, { ...first, revision: 2 }), 'download');

    f.service.transaction(() => f.accounts.delete(user.id));
    assert.equal(f.accounts.data(user.id).state, null);

  } finally { f.service.db.close(); }
});
test('HTTP automatic access creates or signs in and preserves account data', async () => {
  const service = new CompetitiveService();
  const server = createApi(service, ['https://app.example.com'], true);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address === 'object');
  const request = (body: object) => fetch(`http://127.0.0.1:${address.port}/authenticate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await request({ ...input, username: 'ab' })).status, 400);
    assert.equal((await request({ ...input, password: 'four' })).status, 400);
    const created = await request(input);
    assert.equal(created.status, 200);
    assert.match(created.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict.*Secure/);
    const first = await created.json();
    const state = emptyState(); initializeTracking(state, Date.now());
    new AccountService(service).save(first.user.id, { revision: 0, state });
    const signedIn = await request({ ...input, username: 'LUC' });
    assert.equal(signedIn.status, 200);
    const second = await signedIn.json();
    assert.equal(second.user.id, first.user.id);
    assert.equal(second.snapshot.user.id, first.user.id);
    assert.equal(service.user(second.token), first.user.id);
    assert.equal(new AccountService(service).data(second.user.id).revision, 1);
    const rejected = await request({ ...input, password: 'incorrect-password' });
    assert.equal(rejected.status, 401);
    assert.equal(rejected.headers.get('set-cookie'), null);
    assert.equal((await rejected.json()).error, 'Name already taken. Password incorrect.');
    for (let attempt = 5; attempt < 15; attempt++) assert.equal((await request(input)).status, 200);
    assert.equal((await request(input)).status, 429);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); service.db.close(); }
});

test('health endpoint is public and proxy rate limits separate real client addresses', async () => {
  const service = new CompetitiveService();
  const directory = mkdtempSync(join(tmpdir(), 'tracker-health-'));
  const statusFile = join(directory, 'last-success');
  const oldStatusFile = process.env.COMPETITIVE_BACKUP_STATUS;
  process.env.COMPETITIVE_BACKUP_STATUS = statusFile;
  writeFileSync(statusFile, new Date(Date.now() - 27 * 60 * 60 * 1000).toISOString());
  const server = createApi(service, [], false, true);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const invalidAccount = (ip: string) => fetch(`${base}/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ username: 'ab', password: 'test-password' }),
  });
  try {
    const health = await fetch(`${base}/healthz`);
    assert.equal(health.status, 503);
    writeFileSync(statusFile, new Date().toISOString());
    const healthy = await fetch(`${base}/healthz`);
    assert.equal(healthy.status, 200);
    assert.deepEqual(await healthy.json(), { status: 'ok' });
    for (let attempt = 0; attempt < 15; attempt++) assert.equal((await invalidAccount('203.0.113.10')).status, 400);
    assert.equal((await invalidAccount('203.0.113.10')).status, 429);
    assert.equal((await invalidAccount('203.0.113.11')).status, 400);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    service.db.close();
    if (oldStatusFile === undefined) delete process.env.COMPETITIVE_BACKUP_STATUS;
    else process.env.COMPETITIVE_BACKUP_STATUS = oldStatusFile;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('HTTP registration immediately authenticates; sessions and cloud data stay account-scoped', async () => {
  const service = new CompetitiveService();
  const server = createApi(service, ['https://app.example.com'], true);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address === 'object');
  const request = (path: string, body?: object, token?: string) => fetch(`http://127.0.0.1:${address.port}${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  try {
    const registered = await request('/register', input);
    assert.equal(registered.status, 200);
    assert.match(registered.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict.*Secure/);
    const session = await registered.json();
    assert.equal(session.user.username, 'luc');
    assert.equal(session.verificationRequired, undefined);
    assert.equal((await request('/account-data')).status, 401);
    assert.equal((await request('/account-name', { username: 'no_session' })).status, 401);
    assert.equal((await request('/register', { ...input, username: 'LUC' })).status, 409);
    const state = emptyState(); initializeTracking(state, Date.now());
    assert.equal((await request('/account-data', { revision: 0, state }, session.token)).status, 200);
    const login = await (await request('/login', { ...input, username: 'LUC' })).json();
    assert.equal((await (await request('/account-data', undefined, login.token)).json()).revision, 1);
    const second = await (await request('/register', { ...input, username: 'other_user' })).json();
    assert.equal((await request('/account-name', { username: 'OTHER_USER' }, session.token)).status, 409);
    const renamed = await request('/account-name', { username: 'renamed_luc', user: second.user.id }, session.token);
    assert.equal(renamed.status, 200);
    assert.equal((await renamed.json()).user.username, 'renamed_luc');
    assert.equal(service.account(second.user.id).username, 'other_user');
    assert.deepEqual(await (await request('/account-data', undefined, second.token)).json(), { revision: 0, state: null });
    assert.equal((await request('/account-data', { revision: 0, state }, session.token)).status, 409);
    for (const path of ['/verify-email', '/resend-code', '/forgot-password', '/reset-password']) assert.equal((await request(path, {}, session.token)).status, 404);
    await request('/logout', {}, session.token);
    assert.equal((await request('/me', undefined, session.token)).status, 401);
    assert.equal((await request('/delete-account', {}, login.token)).status, 200);
    assert.equal((await request('/me', undefined, login.token)).status, 401);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); service.db.close(); }
});

test('older account uploads preserve multiple goals and explicit deletion syncs', async () => {
  const { service, accounts } = fixture();
  try {
    const session = await accounts.register(input);
    const user = session.user.id;
    const device = emptyState(); initializeTracking(device, service.clock());
    const goals = [
      { id: 'running', title: 'Run 50 km', habits: [], notes: 'Start easy.\nBuild up each week.', progress: { target: 5000, current: 725, unit: 'km' } },
      { id: 'reading', title: 'Read 20 books', habits: [], progress: { target: 2000, current: 100, unit: 'books' } },
    ];
    accounts.save(user, { revision: 0, state: { ...device, personalGoals: goals, primaryPersonalGoalId: 'reading' } });
    const fromOldDevice = accounts.save(user, { revision: 1, state: { ...device, personalGoal: { title: 'Older draft', habits: [] } } });
    assert.deepEqual(fromOldDevice.state?.personalGoals, goals);
    assert.equal(fromOldDevice.state?.personalGoal, undefined);
    assert.equal(fromOldDevice.state?.primaryPersonalGoalId, 'reading');
    const [{ notes: savedNotes, ...running }, reading] = goals;
    const fromDeviceWithGoalList = accounts.save(user, { revision: 2, state: { ...device, personalGoals: [running, reading] } });
    assert.equal(fromDeviceWithGoalList.state?.primaryPersonalGoalId, 'reading');
    assert.equal(fromDeviceWithGoalList.state?.personalGoals?.[0].notes, savedNotes);
    const restoreAutomatic = accounts.save(user, { revision: 3, state: { ...device, personalGoals: [{ ...running, notes: null }, reading], primaryPersonalGoalId: null } });
    assert.equal(restoreAutomatic.state?.primaryPersonalGoalId, undefined);
    assert.equal(restoreAutomatic.state?.personalGoals?.[0].notes, null);
    accounts.save(user, { revision: 4, state: { ...device, personalGoals: goals, primaryPersonalGoalId: 'reading' } });
    const afterDeletion = accounts.save(user, { revision: 5, state: { ...device, personalGoals: [] } });
    assert.deepEqual(afterDeletion.state?.personalGoals, []);
    assert.equal(afterDeletion.state?.primaryPersonalGoalId, undefined);
    assert.deepEqual(accounts.save(user, { revision: 6, state: device }).state?.personalGoals, []);
  } finally { service.db.close(); }
});
