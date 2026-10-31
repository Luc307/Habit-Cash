// Read-only deployment check. Registration and device sync are covered by automated tests.
import assert from 'node:assert/strict';
const base = process.env.TRACKER_TEST_URL ?? 'http://127.0.0.1:3001';
async function request(path, options = {}) {
  return fetch(base + path, { signal: AbortSignal.timeout(15000), ...options });
}
assert.deepEqual(await (await request('/healthz')).json(), { status: 'ok' });
assert.equal((await request('/me')).status, 401);
assert.equal((await request('/account-data')).status, 401);
assert.equal((await request('/ranked/me')).status, 401);
assert.equal((await request('/ranked/photo/private-test')).status, 401);
assert.equal((await request('/me', { headers: { Origin: 'https://untrusted.example.invalid' } })).status, 403);
assert.equal((await request('/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ab', password: 'test-password' }) })).status, 400);
console.log('Passed: API health, unauthenticated session/data isolation, CORS and invalid registration rejection. No account created.');
