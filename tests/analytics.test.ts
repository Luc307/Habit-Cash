import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApi } from '../server/index';
import { CompetitiveService } from '../server/service';

test('analytics validates consent, retries and withdrawal without an app account', async () => {
  const service = new CompetitiveService(':memory:');
  const server = createApi(service).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as { port: number };
  const post = (path: string, body: unknown, token?: string) => fetch(`http://127.0.0.1:${port}/analytics/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  try {
    const event = { id: 'event00000001', name: 'app_open', at: Date.now(), platform: 'web', version: '1.0.0' };
    assert.equal((await post('events', { events: [event] })).status, 401);
    assert.equal((await post('consent', { version: 0 })).status, 400);
    const enrollment = await post('consent', { version: 1 });
    assert.equal(enrollment.status, 200);
    const { token } = await enrollment.json() as { token: string };
    assert.equal((await post('events', { events: [event, { ...event, id: 'event00000002', email: 'private@example.invalid' }] }, token)).status, 400);
    for (let i = 0; i < 2; i++) assert.equal((await post('events', { events: [event] }, token)).status, 200);
    assert.equal(service.db.prepare('SELECT count(*) AS n FROM analytics_events').get()?.n, 1);
    assert.equal((await post('withdraw', {}, token)).status, 200);
    assert.equal((await post('withdraw', {}, token)).status, 200);
    assert.equal((await post('events', { events: [event] }, token)).status, 401);
    assert.equal(service.db.prepare('SELECT count(*) AS n FROM analytics_events').get()?.n, 0);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    service.db.close();
  }
});
