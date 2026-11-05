import test from 'node:test';
import assert from 'node:assert/strict';
import type {} from 'react-native';
import { syncAccount } from '../src/data/account-sync';
import { NetworkError } from '../src/data/competitive-api';
import { accountData, type AccountData } from '../src/domain/account';
import { emptyState, initializeTracking, saveItem, type State } from '../src/domain/model';

function device(title = '') {
  const s = emptyState(); initializeTracking(s, Date.UTC(2026, 9, 20, 12));
  if (title) saveItem(s, { title, kind: 'task', category: 'mind', days: [], due: null }, s.lastSeen);
  return s;
}
function fixture(initial = device(), cloud: AccountData = { revision: 0, state: null }) {
  let local = structuredClone(initial), remote = structuredClone(cloud), duringRequest: (() => void) | undefined;
  const request = async <T>(_path: string, _token: string | null, body?: unknown): Promise<T> => {
    if (!body) return structuredClone(remote) as T;
    const input = body as { revision: number; state: State };
    assert.equal(input.revision, remote.revision);
    remote = { revision: remote.revision + 1, state: structuredClone(input.state) };
    duringRequest?.(); duringRequest = undefined;
    return structuredClone(remote) as T;
  };
  const commit = async (change: (s: State) => void | State) => { const draft = structuredClone(local); local = change(draft) ?? draft; return true; };
  return { local: () => local, remote: () => remote, mutate: (change: (s: State) => void) => change(local), during: (change: () => void) => { duringRequest = change; }, sync: (choice?: 'device' | 'account') => syncAccount('user-a', null, () => local, commit, choice, request) };
}

test('account replacement preserves local tour completion and cannot import another device completion', async () => {
  const local = Object.assign(device(), { tourCompleted: true });
  const completed = fixture(local, { revision: 2, state: device('Cloud habit') });
  await completed.sync();
  assert.equal(completed.local().tourCompleted, true);
  const remote = Object.assign(device('Other device'), { tourCompleted: true });
  const fresh = fixture(device(), { revision: 2, state: remote });
  await fresh.sync();
  assert.notEqual((fresh.local() as unknown as Record<string, unknown>).tourCompleted, true);
});
test('new account adopts device data; clean second device restores account data and ownership', async () => {
  const first = fixture(device('Read'));
  assert.equal(await first.sync(), true);
  assert.equal(first.local().cloud!.dirty, false);
  assert.equal(first.remote().state!.cloud, undefined);
  const second = fixture(device(), first.remote());
  assert.equal(await second.sync(), true);
  assert.equal(second.local().items[0].title, 'Read');
  assert.equal(second.local().cloud!.account, 'user-a');
});
test('account data wins conflicting offline edits without a version prompt', async () => {
  const local = device('Offline change'); local.cloud = { account: 'user-a', revision: 1, dirty: true, syncedAt: 1 };
  const f = fixture(local, { revision: 2, state: accountData(device('Other device')) });
  assert.equal(await f.sync(), true);
  assert.equal(f.local().items[0].title, 'Other device');
  assert.equal(f.remote().state!.items[0].title, 'Other device');
  assert.equal(f.remote().revision, 2);
  assert.equal(f.local().cloud!.dirty, false);
  await f.sync();
  assert.equal(f.remote().revision, 2);
  const second = fixture(local, { revision: 4, state: accountData(device('Chosen account')) });
  assert.equal(await second.sync('account'), true);
  assert.equal(second.local().items[0].title, 'Chosen account');
  assert.equal(second.local().cloud!.dirty, false);
});
test('first login prioritizes an existing account over guest habits and categories', async () => {
  const remote = { revision: 5, state: device('Cloud habit') };
  const f = fixture(device('Guest habit'), remote);
  assert.equal(await f.sync(), true);
  assert.equal(f.local().items[0].title, 'Cloud habit');
  const guest = device(); guest.categories[0].name = 'My category';
  const categories = fixture(guest, remote);
  assert.equal(await categories.sync(), true);
  assert.equal(categories.local().categories[0].name, remote.state.categories[0].name);
});

test('a save from another device during upload restores the latest account copy', async () => {
  let local = device('Local edit');
  local.cloud = { account: 'user-a', revision: 1, dirty: true, syncedAt: 1 };
  let reads = 0, writes = 0;
  const remote = { revision: 2, state: device('Latest account') };
  const request = async <T>(_path: string, _token: string | null, body?: unknown): Promise<T> => {
    if (body) { writes++; throw new NetworkError('Revision changed', 409); }
    return structuredClone(++reads === 1 ? { revision: 1, state: device('Earlier account') } : remote) as T;
  };
  const commit = async (change: (s: State) => void | State) => { const draft = structuredClone(local); local = change(draft) ?? draft; return true; };
  assert.equal(await syncAccount('user-a', null, () => local, commit, undefined, request), true);
  assert.equal(reads, 2);
  assert.equal(writes, 1);
  assert.equal(local.items[0].title, 'Latest account');
  assert.equal(local.cloud!.revision, 2);
  assert.equal(local.cloud!.dirty, false);
});
test('an edit saved during upload stays dirty and uploads on the next pass', async () => {
  const f = fixture(device('Before request'));
  f.during(() => f.mutate(s => { s.items[0].title = 'During request'; }));
  await f.sync();
  assert.equal(f.local().items[0].title, 'During request');
  assert.equal(f.local().cloud!.dirty, true);
  assert.equal(f.local().cloud!.revision, 1);
  assert.equal(f.remote().state!.items[0].title, 'Before request');
  await f.sync();
  assert.equal(f.remote().state!.items[0].title, 'During request');
  assert.equal(f.local().cloud!.dirty, false);
});
test('account switching cannot upload another account’s data', async () => {
  const local = device('Private'); local.cloud = { account: 'user-b', revision: 0, dirty: true, syncedAt: 0 };
  const f = fixture(local);
  await assert.rejects(f.sync(), /previous account/);
  assert.equal(f.remote().state, null);
});
test('unchanged background polls keep current plans, lastSeen and local screen selections', async () => {
  const first = fixture(device('Read')); await first.sync();
  first.mutate(s => {
    s.lastSeen += 60000;
    s.preferences.days = 90;
    s.preferences.habit = s.items[0].id;
    s.plans = [];
  });
  const before = structuredClone(first.local());
  await first.sync();
  assert.equal(first.local().lastSeen, before.lastSeen);
  assert.equal(first.local().preferences.days, 90);
  assert.equal(first.local().preferences.habit, before.preferences.habit);
  assert.deepEqual(first.local().plans, before.plans);
  assert.equal(first.remote().revision, 1);
  assert.equal(first.local().cloud!.dirty, false);
});
