import { createServer } from 'node:http';
import { readFileSync, statfsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(process.env.WAITLIST_DB ?? ':memory:');
db.exec(`CREATE TABLE IF NOT EXISTS signups (
  email TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  referred_by TEXT, source TEXT, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
if (!db.prepare('PRAGMA table_info(signups)').all().some(column => column.name === 'consent')) db.exec('ALTER TABLE signups ADD COLUMN consent TEXT');
const expire = () => db.exec(`
  BEGIN IMMEDIATE;
  DELETE FROM signups WHERE joined_at < datetime('now','-90 days');
  UPDATE signups SET referred_by = NULL
    WHERE referred_by IS NOT NULL AND referred_by NOT IN (SELECT code FROM signups);
  COMMIT;
`);
expire(); setInterval(expire, 3600_000).unref();
const files = new Map([
  ['/launch/', ['index.html', 'text/html; charset=utf-8']],
  ['/launch/privacy.html', ['privacy.html', 'text/html; charset=utf-8']],
  ['/launch/barlow-condensed.woff2', ['barlow-condensed.woff2', 'font/woff2']],
].map(([path, [name, mime]]) => [path, [readFileSync(new URL(name, import.meta.url)), mime]]));
createServer((request, response) => {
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
    return response.writeHead(200, {'Content-Type': file[1]}).end(request.method === 'HEAD' ? undefined : file[0]);
  }
  response.writeHead(404).end();
}).listen(Number(process.env.PORT ?? 3002), '127.0.0.1');


