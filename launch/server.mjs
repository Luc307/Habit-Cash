import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(process.env.WAITLIST_DB ?? ':memory:');
db.exec(`CREATE TABLE IF NOT EXISTS signups (
  email TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  referred_by TEXT, source TEXT, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
const insert = db.prepare('INSERT INTO signups(email, code, referred_by, source) VALUES (?, ?, (SELECT code FROM signups WHERE code = ?), ?) ON CONFLICT(email) DO NOTHING');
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
    const {email, ref, source} = JSON.parse(body);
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


