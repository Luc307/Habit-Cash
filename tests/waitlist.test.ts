import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

test('landing page is read-only, including old referral links', async () => {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as { port: number };
  await new Promise<void>(resolve => probe.close(() => resolve()));
  const server = spawn(process.execPath, ['launch/server.mjs'], {
    env: { ...process.env, PORT: String(port), WAITLIST_DB: undefined, WAITLIST_BACKUP_STATUS: undefined },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  try {
    const base = `http://127.0.0.1:${port}/launch`;
    const visit = () => fetch(`${base}/?ref=old`, { signal: AbortSignal.timeout(500) }).catch(() => undefined);
    let page = await visit();
    for (let i = 0; !page && i < 40 && server.exitCode === null; i++) {
      await delay(50);
      page = await visit();
    }
    assert.equal(page?.status, 200);
    assert.equal((await fetch(`${base}/signup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@example.invalid', consent: true }),
    })).status, 404);
    assert.doesNotMatch(await page!.text(), /<(?:form|script|button|input)\b/i);
    assert.equal((await fetch(`${base}/launch.js`)).status, 404);
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
  }
});
