import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { CompetitiveService, ApiError } from './service';
import { AccountService } from './accounts';
import { createAnalytics } from './analytics';
import { competitiveTestAction } from './competitive-tools';
import { statfs } from 'node:fs/promises';
import { WebNotifications } from './web-notifications';
import { showPlaytestDashboard } from './playtest-dashboard';
import { authPaths, clientNetwork, createRateLimiter, rejectRateLimit, routePolicy } from './rate-limits';


export function createApi(service: CompetitiveService, origins = ['http://localhost:8081'], secureCookies = false, trustLocalProxy = false, playtestCredential = '') {
  const accounts = new AccountService(service);
  const webNotifications = new WebNotifications(service);
  const analytics = createAnalytics(service, !!playtestCredential);
  const limit = createRateLimiter(service.clock);
  let authInFlight = 0;
  const server = createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = request.headers.origin;
    response.setHeader('Vary', 'Origin');
    if (origin && origins.includes(origin)) { response.setHeader('Access-Control-Allow-Origin', origin); response.setHeader('Access-Control-Allow-Credentials', 'true'); response.setHeader('Access-Control-Expose-Headers', 'Retry-After'); }
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    try {
      const network = clientNetwork(request, trustLocalProxy);
      limit(response, `ip:${network}:total`, 300);
      const requestUrl = new URL(request.url!, 'http://localhost');
      const path = requestUrl.pathname;
      const { route, max } = routePolicy(request.method, path);
      limit(response, `ip:${network}:${route}`, max);
      if (origin && !origins.includes(origin)) throw new ApiError('Origin is not allowed.', 403);
      if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
      const isAuth = request.method === 'POST' && authPaths.has(path);
      const analyticsPath = path.startsWith('/analytics/');
      if (isAuth) limit(response, `ip:${network}:auth`, 15);
      if (analyticsPath) limit(response, `ip:${network}:analytics`, 30);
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
      if (request.method === 'POST' && !/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) throw new ApiError('Use application/json.', 415);
      if (request.method === 'GET' && path === '/analytics/playtest-dashboard' && playtestCredential) {
        showPlaytestDashboard(request, response, analytics, playtestCredential);
        return;
      }
      if (analyticsPath) {
        if (request.method !== 'POST') throw new ApiError('Endpoint not found.', 404);
        response.end(JSON.stringify(analytics.post(path, await readBody(request, 8192), request.headers.authorization)));
        return;
      }
      let result: unknown;
      if (isAuth) {
        const body = await readBody(request, 8192);
        if (authInFlight >= 4) rejectRateLimit(response, 1000, 503);
        authInFlight++;
        const session = await (async () => {
          try {
            if (path === '/authenticate') return await service.authenticate(body, 'auto');
            return await (path === '/register' ? accounts.register(body) : accounts.login(body));
          } finally {
            authInFlight--;
          }
        })();
        response.setHeader('Set-Cookie', `competitive=${session.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secureCookies ? '; Secure' : ''}`);
        result = { ...session, snapshot: service.transaction(() => { service.finalize(); return service.snapshot(session.user.id); }) };
      } else {
        const cookie = /(?:^|;\s*)competitive=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie ?? '')?.[1];
        const token = request.headers.authorization?.replace(/^Bearer /, '') ?? cookie ?? '';
        const body = request.method === 'POST' ? await readBody(request) : {};
        const user = service.user(token);
        limit(response, `user:${user}:${route}`, max);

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
async function readBody(request: IncomingMessage, maxBytes = 2_000_000): Promise<Record<string, unknown>> {
  if (Number(request.headers['content-length']) > maxBytes) throw new ApiError('Request is too large.', 413);
  let bytes = 0; const chunks: Buffer[] = [];
  for await (const chunk of request) { bytes += chunk.length; if (bytes > maxBytes) throw new ApiError('Request is too large.', 413); chunks.push(Buffer.from(chunk)); }
  try { const body = JSON.parse(Buffer.concat(chunks).toString()); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; }
  catch { throw new ApiError('Invalid JSON request.'); }
}
if (require.main === module) {
  const playtestCredential = process.env.PLAYTEST_DASHBOARD_DIGEST ?? '';
  if (playtestCredential && (!/^[a-f0-9]{64}$/.test(playtestCredential) || !process.env.COMPETITIVE_DB || Number(process.env.PORT ?? 3001) === 3001 ||
      !process.env.COMPETITIVE_ORIGINS?.trim())) {
    throw new Error('Playtest requires a strong dashboard password, dedicated database, port and origin.');
  }
  const service = new CompetitiveService(process.env.COMPETITIVE_DB ?? 'competitive.sqlite', Date.now, !!playtestCredential);
  const production = process.env.NODE_ENV === 'production';
  const server = createApi(service, (process.env.COMPETITIVE_ORIGINS ?? 'http://localhost:8081').split(','), production, production, playtestCredential);
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1', () => console.log('Habit Cash API listening'));
}
