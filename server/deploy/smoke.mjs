// Read-only deployment check. Registration and device sync are covered by automated tests.
import assert from 'node:assert/strict';
const base = process.env.TRACKER_TEST_URL ?? 'http://127.0.0.1:3001';
async function request(path, options = {}) {
  return fetch(base + path, { signal: AbortSignal.timeout(15000), ...options });
}
assert.equal((await request('/me')).status, 401);
assert.equal((await request('/account-data')).status, 401);
assert.equal((await request('/me', { headers: { Origin: 'https://untrusted.example.invalid' } })).status, 403);
assert.equal((await request('/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ab', password: 'test-password' }) })).status, 400);
console.log('Passed: unauthenticated session/data isolation, CORS and invalid registration rejection. No account created.');
console.log('Check account registration and sign-in on your deployed app. See docs/accounts.md.');
