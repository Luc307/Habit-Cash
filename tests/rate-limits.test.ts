import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApi } from '../server/index';
import { ApiError, CompetitiveService } from '../server/service';

test('rate limits health, preflight, authentication and dynamic routes independently', async () => {
  let now = 100_000;
  const service = new CompetitiveService(':memory:', () => now);
  const api = createApi(service);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const { port } = api.address() as { port: number };
  const call = async (path: string, init?: RequestInit) => {
    const result = await fetch(`http://127.0.0.1:${port}${path}`, init);
    await result.text();
    return result;
  };
  try {
    for (let i = 0; i < 60; i++) assert.equal((await call('/healthz')).status, 200);
    const limited = await call('/healthz?probe=new', { headers: { 'X-Forwarded-For': '192.0.2.1' } });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('Retry-After'), '60');
    assert.equal(limited.headers.get('Cache-Control'), 'no-store');
    assert.equal((await call('/operations-healthz')).status, 200);
    for (let i = 0; i < 120; i++) assert.equal((await call('/me', { method: 'OPTIONS' })).status, 204);
    assert.equal((await call('/me', { method: 'OPTIONS' })).status, 429);

    const post = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' };
    for (let i = 0; i < 15; i++) assert.equal((await call('/login', post)).status, 400);
    for (const path of ['/login', '/register', '/authenticate']) assert.equal((await call(path, post)).status, 429);
    for (let i = 0; i < 60; i++) assert.equal((await call(`/ranked/photo/${i}`)).status, 401);
    assert.equal((await call('/ranked/photo/another')).status, 429);

    now += 60_000;
    assert.equal((await call('/healthz')).status, 200);
    assert.equal((await call('/me', { method: 'OPTIONS' })).status, 204);
  } finally {
    api.closeAllConnections();
    await new Promise<void>(resolve => api.close(() => resolve()));
    service.db.close();
  }
});

test('account limits follow the account across networks and sessions', async () => {
  const service = new CompetitiveService();
  const session = await service.authenticate({ username: 'rate_limit_user', password: 'rate-test-password' }, true);
  const otherSession = service.session(session.user.id);
  const api = createApi(service, [], false, true);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const { port } = api.address() as { port: number };
  const call = async (path: string, ip: string, token: string) => {
    const result = await fetch(`http://127.0.0.1:${port}${path}`, {
      headers: { Authorization: `Bearer ${token}`, 'X-Forwarded-For': ip },
    });
    await result.text();
    return result.status;
  };

  try {
    for (let i = 0; i < 60; i++) assert.equal(await call('/me', '192.0.2.1', session.token), 200);
    assert.equal(await call('/me', '192.0.2.2', otherSession.token), 429);
    assert.equal(await call('/account-data', '192.0.2.2', otherSession.token), 200);
    for (let i = 0; i < 30; i++) assert.equal(await call(`/unknown-${i}`, '2001::1:0:0:0:1', session.token), 404);
    assert.equal(await call('/another-unknown', '2001:0:0:1::2', ''), 429);
    assert.equal(await call('/another-unknown', '2001:0:0:2::2', ''), 401);
  } finally {
    api.closeAllConnections();
    await new Promise<void>(resolve => api.close(() => resolve()));
    service.db.close();
  }
});

test('authentication rejects excess concurrent work and makes slots available after failure', async t => {
  const service = new CompetitiveService();
  const api = createApi(service);
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const { port } = api.address() as { port: number };
  const call = () => fetch(`http://127.0.0.1:${port}/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    signal: AbortSignal.timeout(5000),
  });
  let release!: () => void;
  let full!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const started = new Promise<void>(resolve => { full = resolve; });
  let entered = 0;
  t.mock.method(service, 'authenticate', async () => {
    if (++entered === 4) full();
    await held;
    throw new ApiError('Test authentication failure', 401);
  });
  const requests = Array.from({ length: 4 }, call);

  try {
    await Promise.race([started, Promise.race(requests).then(() => assert.fail('Authentication returned before all slots filled'))]);
    const limited = await call();
    assert.equal(limited.status, 503);
    assert.equal(limited.headers.get('Retry-After'), '1');
    release();
    for (const result of await Promise.all(requests)) assert.equal(result.status, 401);
    assert.equal((await call()).status, 401);
  } finally {
    release();
    await Promise.allSettled(requests);
    api.closeAllConnections();
    await new Promise<void>(resolve => api.close(() => resolve()));
    service.db.close();
  }
});
