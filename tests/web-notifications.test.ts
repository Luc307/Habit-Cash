import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import test from 'node:test';
import webPush from 'web-push';
import { AccountService } from '../server/accounts';
import { CompetitiveService } from '../server/service';
import { dueReminder, WebNotifications } from '../server/web-notifications';
import { emptyState } from '../src/domain/model';

const at = Date.parse('2026-11-16T18:00:00Z');
function plan() {
  const state = emptyState();
  state.zone = 'Europe/Berlin';
  state.items.push({ id: 'read', kind: 'habit', title: 'Read', created: at - 86_400_000, due: null, versions: [
    { from: '2026-11-15', days: [1], category: 'mind', archived: false },
  ] });
  return state;
}

test('daily reminders use the planning zone and require a scheduled unfinished habit', () => {
  const state = plan();
  assert.equal(dueReminder(state, at - 1, '19:00'), null);
  assert.equal(dueReminder(state, at, '19:00'), '2026-11-16');
  assert.equal(dueReminder(state, at + 30 * 60_000, '19:00'), null);
  assert.equal(dueReminder(state, at + 86_400_000, '19:00'), null);
  state.completions.push({ id: 'check-in', item: 'read', date: '2026-11-16', at, run: null, undone: null });
  assert.equal(dueReminder(state, at, '19:00'), null);
  state.completions[0].undone = at;
  assert.equal(dueReminder(state, at, '19:00'), '2026-11-16');
});

test('browser pushes require opt-in, deliver once, and unsubscribe when that session signs out', async t => {
  let now = at - 1000;
  const service = new CompetitiveService(':memory:', () => now);
  t.after(() => service.db.close());
  const accounts = new AccountService(service);
  const { user, token } = await accounts.register({ username: 'browser_test', password: 'habit-cash-test' });
  service.db.prepare('INSERT INTO account_data VALUES(?,1,?)').run(user.id, JSON.stringify(plan()));
  const endpoint = 'https://fcm.googleapis.com/fcm/send/test-browser';
  const deliveries: { key: string; url: string }[] = [];
  const notifications = new WebNotifications(service, async (subscription, payload, options) => {
    assert.equal(subscription.endpoint, endpoint);
    const encrypted = webPush.generateRequestDetails(subscription, payload, options);
    assert.equal(encrypted.headers['Content-Encoding'], 'aes128gcm');
    assert.ok(encrypted.body instanceof Buffer);
    deliveries.push(JSON.parse(String(payload)));
    return { statusCode: 201, body: '', headers: {} };
  });
  const publicKey = notifications.publicKey().publicKey;
  assert.equal(new WebNotifications(service).publicKey().publicKey, publicKey);
  const p256dh = createECDH('prime256v1').generateKeys().toString('base64url');
  const auth = randomBytes(16).toString('base64url');
  const preferences = { endpoint, p256dh, auth, ranked: true, reminder: true, time: '19:00' };
  assert.throws(() => notifications.preferences(user.id, token, { ...preferences, endpoint: 'https://127.0.0.1/secret' }), /unsupported/);
  assert.throws(() => notifications.preferences(user.id, token, { ...preferences, endpoint: 'https://fcm.googleapis.com@127.0.0.1/secret' }), /unsupported/);
  assert.deepEqual(notifications.preferences(user.id, token, { endpoint }), { ranked: false, reminder: false, time: '19:00' });
  await notifications.send();
  assert.equal(deliveries.length, 0);
  notifications.preferences(user.id, token, preferences);
  now = at;
  service.db.prepare("INSERT INTO ranked_matches VALUES('test-match','habits','active',?,?,?)").run(now, now + 1000, now + 2000);
  service.db.prepare("INSERT INTO ranked_notices(user,match,created_at) VALUES(?,'test-match',?)").run(user.id, now);
  await notifications.send();
  now += 2500;
  service.db.prepare("INSERT INTO ranked_result_notices(user,match,created_at) VALUES(?,'test-match',?)").run(user.id, now);
  await notifications.send();
  await notifications.send();
  assert.deepEqual(deliveries.map(({ key, url }) => [key, url]), [
    ['match:test-match', '/competitive?match=test-match'],
    ['reminder:2026-11-16', '/'],
    ['result:test-match', '/competitive?result=test-match'],
  ]);
  const separate = service.session(user.id);
  service.logout(separate.token);
  assert.equal(notifications.preferences(user.id, token, { endpoint }).ranked, true);
  service.logout(token);
  assert.equal(service.db.prepare('SELECT * FROM web_push_preferences').all().length, 0);
  assert.equal(service.db.prepare('SELECT * FROM web_push_deliveries').all().length, 0);
});
