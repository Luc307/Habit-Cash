import { createServer } from 'node:http';
import { readFileSync, statfsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(process.env.WAITLIST_DB ?? ':memory:');
db.exec(`CREATE TABLE IF NOT EXISTS signups (
  email TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  referred_by TEXT, source TEXT, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
if (!db.prepare('PRAGMA table_info(signups)').all().some(column => column.name === 'consent')) db.exec('ALTER TABLE signups ADD COLUMN consent TEXT');
const expire = () => db.prepare("DELETE FROM signups WHERE joined_at < datetime('now','-90 days')").run();
expire(); setInterval(expire, 3600_000).unref();
const insert = db.prepare("INSERT INTO signups(email, code, referred_by, source, consent) VALUES (?, ?, (SELECT code FROM signups WHERE code = ?), ?, '2026-11-06') ON CONFLICT(email) DO NOTHING");
const files = new Map([
  ['/launch/', ['index.html', 'text/html; charset=utf-8']],
  ['/launch/privacy.html', ['privacy.html', 'text/html; charset=utf-8']],
  ['/launch/barlow-condensed.woff2', ['barlow-condensed.woff2', 'font/woff2']],
  ['/launch/launch.js', ['launch.js', 'text/javascript; charset=utf-8']],
].map(([path, [name, mime]]) => [path, [readFileSync(new URL(name, import.meta.url)), mime]]));
const limits = new Map();
setInterval(() => limits.clear(), 600_000).unref();
createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'GET' && path === '/launch/healthz') {
    try {
      db.prepare('SELECT 1').get();
      if (process.env.WAITLIST_BACKUP_STATUS) {
        const last = Date.parse(readFileSync(process.env.WAITLIST_BACKUP_STATUS, 'utf8'));
        if (!Number.isFinite(last) || Date.now() - last > 26 * 3600_000) throw Error();
      }
      if (process.env.WAITLIST_DB) {
        const disk = statfsSync(process.env.WAITLIST_DB);
        if (disk.bavail * disk.bsize < 512 * 1024 * 1024 || disk.bavail / disk.blocks < .1) throw Error();
      }
      return response.writeHead(200, {'Content-Type':'application/json'}).end('{"status":"ok"}');
    } catch { return response.writeHead(503).end('{"status":"degraded"}'); }
  }
  if (request.method === 'GET' || request.method === 'HEAD') {
    const file = files.get(path);
    if (!file) return response.writeHead(404).end();
    return response.writeHead(200, {'Content-Type': file[1]}).end(file[0]);
  }
  if (request.method !== 'POST' || path !== '/launch/signup') return response.writeHead(404).end();
  if (request.headers['content-type'] !== 'application/json') return response.writeHead(415).end();
  const ip = request.headers['x-waitlist-ip'] ?? request.socket.remoteAddress;
  const attempts = limits.get(ip) ?? 0;
  if (attempts >= 20 || (!attempts && limits.size >= 10_000)) return response.writeHead(429).end();
  limits.set(ip, attempts + 1);
  try {
    let body = '';
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 4096) return response.writeHead(413).end();
    }
    const {email, ref, source, consent} = JSON.parse(body);
    if (consent !== true) return response.writeHead(400).end();
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (address.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) {
      return response.writeHead(400).end();
    }
    const code = randomBytes(10).toString('hex');
    const result = insert.run(address, code, typeof ref === 'string' && /^[a-f0-9]{20}$/.test(ref) ? ref : null,
      typeof source === 'string' && /^[a-z0-9_-]{1,40}$/i.test(source) ? source : null);
    const payload = result.changes ? {code} : {code: null};
    return response.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(payload));
  } catch (error) {
    return response.writeHead(error instanceof SyntaxError || error instanceof TypeError ? 400 : 500).end();
  }
}).listen(Number(process.env.PORT ?? 3002), '127.0.0.1');


