import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { CompetitiveService, ApiError } from './service';
import { AccountService } from './accounts';
import { createAnalytics } from './analytics';
import { competitiveTestAction } from './competitive-tools';
import { statfs } from 'node:fs/promises';
import { WebNotifications } from './web-notifications';
import { showPlaytestDashboard } from './playtest-dashboard';


export function createApi(service: CompetitiveService, origins = ['http://localhost:8081'], secureCookies = false, playtestPassword = '') {
  const accounts = new AccountService(service);
  const webNotifications = new WebNotifications(service);
  const analytics = createAnalytics(service, !!playtestPassword);
  const limits = new Map<string, { count: number; until: number }>();
  const server = createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = request.headers.origin;
    if (origin && !origins.includes(origin)) { response.writeHead(403).end(JSON.stringify({ error: 'Origin is not allowed.' })); return; }
    if (origin) { response.setHeader('Access-Control-Allow-Origin', origin); response.setHeader('Access-Control-Allow-Credentials', 'true'); response.setHeader('Vary', 'Origin'); }
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
    try {
      const requestUrl = new URL(request.url!, 'http://localhost');
      const path = requestUrl.pathname;
      if (request.method === 'GET' && path === '/operations-healthz') {
        // Public status only, never report identities, content or counts.
        const overdue = service.db.prepare("SELECT 1 FROM safety_reports WHERE resolved IS NULL AND (at<? OR (reason='child-safety' AND at<?)) LIMIT 1").get(Date.now() - 24 * 3600_000, Date.now() - 3600_000);
        response.writeHead(overdue ? 503 : 200).end(JSON.stringify({ status: overdue ? 'degraded' : 'ok' })); return;
      }
      if (request.method === 'GET' && path === '/healthz') {
        service.db.prepare('SELECT 1').get();
        if (process.env.COMPETITIVE_DB) {
          const disk = await statfs(process.env.COMPETITIVE_DB);
          if (disk.bavail * disk.bsize < 512 * 1024 * 1024 || disk.bavail / disk.blocks < .1) {
            response.writeHead(503).end(JSON.stringify({ status: 'degraded', reason: 'disk_low' })); return;
          }
        }
        const backupStatus = process.env.COMPETITIVE_BACKUP_STATUS;
        if (backupStatus) {
          const lastSuccess = Date.parse(await readFile(backupStatus, 'utf8'));
          if (!Number.isFinite(lastSuccess) || Date.now() - lastSuccess > 26 * 60 * 60 * 1000) {
            response.writeHead(503).end(JSON.stringify({ status: 'degraded', reason: 'backup_stale' }));
            return;
          }
        }
        response.end(JSON.stringify({ status: 'ok' }));
        return;
      }
      const publicPaths = ['/login', '/register', '/authenticate'];
      const analyticsPath = path.startsWith('/analytics/');
      const address = clientAddress(request);
      const key = `${address}:${analyticsPath ? 'analytics' : publicPaths.includes(path) ? 'account' : 'api'}`;
      const now = Date.now();
      for (const [key, value] of limits) if (value.until <= now) limits.delete(key);
      if (!limits.has(key) && limits.size >= 10000) throw new ApiError('Server is busy. Try again shortly.', 429);
      const limit = limits.get(key) ?? { count: 0, until: now + 60000 };
      limit.count++; limits.set(key, limit);
      if (limit.count > (analyticsPath ? 30 : key.endsWith('account') ? 15 : 180)) throw new ApiError('Too many requests. Try again in a minute.', 429);
      if (request.method === 'POST' && !/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) throw new ApiError('Use application/json.', 415);
      let body: Record<string, unknown> = {};
      if (request.method === 'POST') body = await readBody(request, analyticsPath ? 8192 : undefined);
      if (request.method === 'GET' && path === '/analytics/playtest-dashboard' && playtestPassword) {
        showPlaytestDashboard(request, response, analytics, playtestPassword);
        return;
      }
      if (analyticsPath) {
        if (request.method !== 'POST') throw new ApiError('Endpoint not found.', 404);
        response.end(JSON.stringify(analytics.post(path, body, request.headers.authorization)));
        return;
      }
      let result: unknown;
      if (request.method === 'POST' && publicPaths.includes(path)) {
        const session = path === '/authenticate' ? await service.authenticate(body, 'auto') : path === '/register' ? await accounts.register(body) : await accounts.login(body);
        response.setHeader('Set-Cookie', `competitive=${session.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secureCookies ? '; Secure' : ''}`);
        result = { ...session, snapshot: service.transaction(() => { service.finalize(); return service.snapshot(session.user.id); }) };
      } else {
        const cookie = /(?:^|;\s*)competitive=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie ?? '')?.[1];
        const token = request.headers.authorization?.replace(/^Bearer /, '') ?? cookie ?? '';
        const user = service.user(token);

        result = service.transaction(() => {
          service.finalize();
          if (request.method === 'GET' && path === '/me') return service.snapshot(user);
          if (request.method === 'GET' && path === '/account-data') return accounts.data(user);
          if (request.method === 'GET' && path === '/web-push/key') return webNotifications.publicKey();
          if (request.method === 'GET' && path === '/safety/me') return service.safety.snapshot(user, requestUrl.searchParams.get('search') ?? '');
          if (request.method === 'GET' && path === '/ranked/me') return service.ranked.snapshot(user);
          if (request.method === 'GET' && path.startsWith('/ranked/photo/')) return service.ranked.photo(user, path.slice('/ranked/photo/'.length));
          if (request.method !== 'POST') throw new ApiError('Endpoint not found.', 404);
          if (path === '/web-push/preferences') return webNotifications.preferences(user, token, body);
          if (['/safety/accept', '/safety/report', '/safety/block'].includes(path)) return service.safety.command(user, path, body);
          if (['/ranked/queue', '/ranked/submit', '/create', '/join'].includes(path)) service.safety.requireAcceptance(user);
          if (path === '/ranked/claim') return service.ranked.claim(user);
          if (['/ranked/queue', '/ranked/cancel', '/ranked/submit', '/ranked/vote', '/ranked/review', '/ranked/leave', '/ranked/seen', '/ranked/push-token'].includes(path)) {
            service.ranked.command(user, path, body); return service.ranked.snapshot(user);
          }
          if (path === '/dev-tools') {
            if (secureCookies) throw new ApiError('Developer tools are unavailable on this server.', 403);
            return competitiveTestAction(service, user, body);
          }
          if (path === '/logout') { service.db.prepare('DELETE FROM ranked_push_tokens WHERE user=?').run(user); service.logout(token); response.setHeader('Set-Cookie', 'competitive=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return {}; }
          if (path === '/account-data') return accounts.save(user, body);
          if (path === '/account-name') { accounts.rename(user, body.username); return service.snapshot(user); }
          if (path === '/delete-account') { const deleted = accounts.delete(user); response.setHeader('Set-Cookie', 'competitive=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return deleted; }
          if (path === '/result') return service.result(user, body.community);
          if (path === '/preview') return service.preview(body.code, user);
          if (path === '/sync') return { receipts: service.sync(user, body.events, body.planning), snapshot: service.snapshot(user) };
          if (!['/link', '/create', '/join', '/start', '/leave'].includes(path)) throw new ApiError('Endpoint not found.', 404);
          service.command(user, path, body); return service.snapshot(user);
        });
      }
      response.end(JSON.stringify(result));
      void service.ranked.sendNotifications();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      // Never log exception messages/objects: they may include submitted data.
      if (status === 500) console.error('API request failed');
      response.writeHead(status).end(JSON.stringify({ error: error instanceof ApiError ? error.message : 'Server could not complete this action. Please retry.' }));
    }
  });
  const timer = setInterval(() => {
    try {
      service.transaction(() => service.finalize());
      void service.ranked.sendNotifications();
      void webNotifications.send();
    } catch { console.error('Round finalization failed'); }
  }, 15000);
  const retention = setInterval(() => { try { analytics.expire(); } catch { console.error('Analytics expiry failed'); } }, 3600_000);
  timer.unref(); retention.unref();
  server.on('close', () => { clearInterval(timer); clearInterval(retention); });
  return server;
}
function clientAddress(request: IncomingMessage): string {
  const remote = request.socket.remoteAddress ?? 'unknown';
  // Caddy is the only trusted proxy and listens on loopback. It overwrites this
  // header with the actual client address before forwarding to the API.
  if (remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1') {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.trim().split(',').at(-1)!.trim();
  }
  return remote;
}
async function readBody(request: IncomingMessage, maxBytes = 2_000_000): Promise<Record<string, unknown>> {
  let bytes = 0; const chunks: Buffer[] = [];
  for await (const chunk of request) { bytes += chunk.length; if (bytes > maxBytes) throw new ApiError('Request is too large.', 413); chunks.push(Buffer.from(chunk)); }
  try { const body = JSON.parse(Buffer.concat(chunks).toString()); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; }
  catch { throw new ApiError('Invalid JSON request.'); }
}
if (require.main === module) {
  const playtestPassword = process.env.PLAYTEST_DASHBOARD_PASSWORD ?? '';
  if (playtestPassword && (playtestPassword.length < 32 || !process.env.COMPETITIVE_DB || Number(process.env.PORT ?? 3001) === 3001 ||
      !process.env.COMPETITIVE_ORIGINS?.trim())) {
    throw new Error('Playtest requires a strong dashboard password, dedicated database, port and origin.');
  }
  const service = new CompetitiveService(process.env.COMPETITIVE_DB ?? 'competitive.sqlite', Date.now, !!playtestPassword);
  const server = createApi(service, (process.env.COMPETITIVE_ORIGINS ?? 'http://localhost:8081').split(','), process.env.NODE_ENV === 'production', playtestPassword);
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1', () => console.log('Habit Cash API listening'));
}
