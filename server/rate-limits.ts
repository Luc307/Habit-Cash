import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { ApiError } from './service';

const minute = 60_000;
const maxBuckets = 50_000;
export const authPaths = new Set(['/login', '/register', '/authenticate']);

const routes = new Map<string, number>([
  ...['/healthz', '/operations-healthz', '/me', '/account-data', '/web-push/key',
    '/safety/me', '/ranked/me', '/ranked/photo/:id'].map(path => [`GET ${path}`, 60] as const),
  ...['/account-data', '/web-push/preferences', '/safety/accept', '/safety/report',
    '/safety/block', '/ranked/queue', '/ranked/cancel', '/ranked/claim', '/ranked/vote',
    '/ranked/review', '/ranked/leave', '/ranked/seen', '/ranked/push-token', '/dev-tools',
    '/logout', '/account-name', '/result', '/preview', '/link', '/create', '/join',
    '/start', '/leave', '/analytics/events', '/analytics/consent', '/analytics/withdraw']
    .map(path => [`POST ${path}`, 30] as const),
  ['POST /sync', 60],
  ['POST /ranked/submit', 12],
  ['POST /delete-account', 5],
  ['POST /register', 5],
  ['POST /login', 15],
  ['POST /authenticate', 15],
]);

export function routePolicy(method: string | undefined, path: string) {
  if (method === 'OPTIONS') return { route: 'preflight', max: 120 };
  const route = `${method} ${method === 'GET' && path.startsWith('/ranked/photo/') ? '/ranked/photo/:id' : path}`;
  const max = routes.get(route);
  return max === undefined ? { route: 'unknown', max: 30 } : { route, max };
}

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function clientNetwork(request: IncomingMessage, trustLocalProxy: boolean) {
  const remote = request.socket.remoteAddress ?? 'unknown';
  const forwarded = request.headers['x-forwarded-for'];
  // Caddy replaces this header with the peer address. Trust only the loopback hop.
  const address = trustLocalProxy && loopback.has(remote) &&
    typeof forwarded === 'string' && isIP(forwarded) ? forwarded : remote;
  if (isIP(address) !== 6) return address;

  const canonical = new URL(`http://[${address.split('%')[0]}]`).hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical);
  if (mapped) {
    const [high, low] = mapped.slice(1).map(part => parseInt(part, 16));
    return [high >> 8, high & 255, low >> 8, low & 255].join('.');
  }
  // Group IPv6 addresses by /64 so rotating interface addresses shares one quota.
  const [left, right] = canonical.split('::');
  const leading = left ? left.split(':') : [];
  const trailing = right ? right.split(':') : [];
  const groups = [...leading, ...Array<string>(8 - leading.length - trailing.length).fill('0'), ...trailing];
  return groups.slice(0, 4).join(':') + '::/64';
}

export function rejectRateLimit(response: ServerResponse, waitMs: number, status = 429): never {
  response.setHeader('Retry-After', Math.max(1, Math.ceil(waitMs / 1000)));
  throw new ApiError(status === 503 ? 'Server is busy. Try again shortly.' : 'Too many requests. Try again shortly.', status);
}

export function createRateLimiter(clock: () => number) {
  const buckets = new Map<string, { count: number; until: number }>();
  let nextCleanup = 0;
  return (response: ServerResponse, key: string, max: number) => {
    const now = clock();
    if (now >= nextCleanup) {
      for (const [id, bucket] of buckets) if (bucket.until <= now) buckets.delete(id);
      nextCleanup = now + 10_000;
    }
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      if (!bucket && buckets.size >= maxBuckets) rejectRateLimit(response, nextCleanup - now, 503);
      bucket = { count: 0, until: now + minute };
      buckets.set(key, bucket);
    }
    if (bucket.count >= max) rejectRateLimit(response, bucket.until - now);
    bucket.count++;
  };
}
