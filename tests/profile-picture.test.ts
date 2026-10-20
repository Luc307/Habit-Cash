import test from 'node:test';
import assert from 'node:assert/strict';
import { validProfilePicture } from '../src/domain/profile-picture';
import { accountFingerprint } from '../src/domain/account';
import { parseBackup } from '../src/data/validate';
import { emptyState, initializeTracking, saveItem } from '../src/domain/model';
import { CompetitiveService } from '../server/service';
import { AccountService } from '../server/accounts';

// JPEG signature fixture; these checks validate storage, not image decoding.
const picture = 'data:image/jpeg;base64,/9j/2Q==';
test('profile pictures survive backup validation; remote URLs, SVGs, malformed and oversized data are rejected', () => {
  const state = emptyState(); initializeTracking(state, Date.now());
  const original = accountFingerprint(state);
  state.profilePicture = picture;
  assert.equal(validProfilePicture(picture), true);
  assert.notEqual(accountFingerprint(state), original);
  assert.equal(parseBackup(JSON.stringify(state)).profilePicture, picture);
  for (const value of ['https://example.com/photo.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,AAAA', picture + '!', 'data:image/jpeg;base64,/9j/' + 'A'.repeat(200000)]) {
    assert.equal(validProfilePicture(value), false);
    assert.throws(() => parseBackup(JSON.stringify({ ...state, profilePicture: value })), /Invalid backup/);
  }
  delete state.profilePicture;
  assert.equal(accountFingerprint(state), original);
  assert.equal(parseBackup(JSON.stringify(state)).profilePicture, undefined);
});
test('upload, change and removal persist across sessions without changing habits or other accounts', async () => {
  const service = new CompetitiveService(), accounts = new AccountService(service);
  try {
    const credentials = { username: 'photo_user', password: 'test-photo-password' };
    const first = await accounts.register(credentials), second = await accounts.login(credentials);
    const other = await accounts.register({ ...credentials, username: 'other_user' });
    const state = emptyState(); initializeTracking(state, Date.now()); state.profilePicture = picture;
    service.transaction(() => accounts.save(first.user.id, { revision: 0, state }));
    assert.equal(accounts.data(service.user(second.token)).state!.profilePicture, picture);
    state.profilePicture = 'data:image/jpeg;base64,/9j/AAAA2Q==';
    service.transaction(() => accounts.save(first.user.id, { revision: 1, state }));
    assert.equal(accounts.data(second.user.id).state!.profilePicture, state.profilePicture);
    assert.equal(accounts.data(other.user.id).state, null);
    delete state.profilePicture;
    service.transaction(() => accounts.save(first.user.id, { revision: 2, state }));
    const restored = accounts.data(second.user.id).state!;
    assert.equal(restored.profilePicture, undefined);
    assert.deepEqual(restored.items, state.items);
    assert.deepEqual(restored.runs, state.runs);
  } finally { service.db.close(); }
});

test('community members receive profile pictures without private account data', async () => {
  const service = new CompetitiveService(), accounts = new AccountService(service);
  try {
    const owner = await accounts.register({ username: 'photo_owner', password: 'test-photo-password' });
    const member = await accounts.register({ username: 'photo_member', password: 'test-photo-password' });
    const outsider = await accounts.register({ username: 'photo_outsider', password: 'test-photo-password' });
    const state = emptyState(); initializeTracking(state, Date.now()); state.profilePicture = picture;
    saveItem(state, { title: 'Private habit title', kind: 'task', category: 'mind', days: [], due: null }, state.lastSeen);
    service.transaction(() => accounts.save(owner.user.id, { revision: 0, state }));
    const command = (user: string, path: string, body: Record<string, unknown>) => service.transaction(() => service.command(user, path, body));
    const runOffer = { run: 'photo-run', zone: 'UTC', value: 100, completed: [] };
    command(owner.user.id, '/create', { requestId: 'photo-create', name: 'Photos', duration: 7, runOffer });
    const round = service.snapshot(owner.user.id).community!;
    command(member.user.id, '/join', { requestId: 'photo-join', code: round.code, runOffer: { ...runOffer, run: 'member-run' } });
    const view = service.snapshot(member.user.id).community!;
    assert.equal(view.players.find(player => player.id === owner.user.id)!.profilePicture, picture);
    assert.equal(accounts.data(owner.user.id).state!.items[0].title, 'Private habit title');
    assert.equal(JSON.stringify(view).includes('Private habit title'), false);
    assert.equal(service.snapshot(outsider.user.id).community, null);
    assert.throws(() => service.result(outsider.user.id, round.id), /not a member/);
    assert.equal(JSON.stringify(service.preview(round.code)).includes(picture), false);
    delete state.profilePicture;
    service.transaction(() => accounts.save(owner.user.id, { revision: 1, state }));
    assert.equal(service.snapshot(member.user.id).community!.players.find(player => player.id === owner.user.id)!.profilePicture, undefined);
  } finally { service.db.close(); }
});
