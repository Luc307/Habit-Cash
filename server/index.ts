import { createServer, type IncomingMessage } from 'node:http';
import { CompetitiveService, ApiError } from './service';
import { AccountService } from './accounts';


export function createApi(service: CompetitiveService, origins = ['http://localhost:8081'], secureCookies = false) {
  const accounts = new AccountService(service);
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
      const path = new URL(request.url!, 'http://localhost').pathname;
      // Do not trust forwarded IPs supplied by clients. Configure the reverse proxy
      // to preserve a per-client connection source or add its own perimeter limit.
      const publicPaths = ['/login', '/register', '/authenticate'];
      const key = `${request.socket.remoteAddress}:${publicPaths.includes(path) ? 'account' : 'api'}`;
      const now = Date.now();
      for (const [key, value] of limits) if (value.until <= now) limits.delete(key);
      const limit = limits.get(key) ?? { count: 0, until: now + 60000 };
      limit.count++; limits.set(key, limit);
      if (limit.count > (key.endsWith('account') ? 15 : 180)) throw new ApiError('Too many requests. Try again in a minute.', 429);
      let body: Record<string, unknown> = {};
      if (request.method === 'POST') body = await readBody(request);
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
          if (request.method !== 'POST') throw new ApiError('Endpoint not found.', 404);
          if (path === '/logout') { service.logout(token); response.setHeader('Set-Cookie', 'competitive=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return {}; }
          if (path === '/account-data') return accounts.save(user, body);
          if (path === '/account-name') { accounts.rename(user, body.username); return service.snapshot(user); }
          if (path === '/delete-account') { const deleted = accounts.delete(user); response.setHeader('Set-Cookie', 'competitive=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return deleted; }
          if (path === '/result') return service.result(user, body.community);
          if (path === '/preview') return service.preview(body.code);
          if (path === '/sync') return { receipts: service.sync(user, body.events), snapshot: service.snapshot(user) };
          if (!['/link', '/create', '/join', '/start', '/leave'].includes(path)) throw new ApiError('Endpoint not found.', 404);
          service.command(user, path, body); return service.snapshot(user);
        });
      }
      response.end(JSON.stringify(result));
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      if (status === 500) console.error(error);
      response.writeHead(status).end(JSON.stringify({ error: error instanceof ApiError ? error.message : 'Server could not complete this action. Please retry.' }));
    }
  });
  const timer = setInterval(() => { try { service.transaction(() => service.finalize()); } catch (error) { console.error('Round finalization failed', error); } }, 15000);
  timer.unref(); server.on('close', () => clearInterval(timer));
  return server;
}
async function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  let bytes = 0; const chunks: Buffer[] = [];
  for await (const chunk of request) { bytes += chunk.length; if (bytes > 2_000_000) throw new ApiError('Request is too large.', 413); chunks.push(Buffer.from(chunk)); }
  try { const body = JSON.parse(Buffer.concat(chunks).toString()); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; }
  catch { throw new ApiError('Invalid JSON request.'); }
}
if (require.main === module) {
  const service = new CompetitiveService(process.env.COMPETITIVE_DB ?? 'competitive.sqlite');
  const server = createApi(service, (process.env.COMPETITIVE_ORIGINS ?? 'http://localhost:8081').split(','), process.env.NODE_ENV === 'production');
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1', () => console.log('Competitive API listening'));
}
