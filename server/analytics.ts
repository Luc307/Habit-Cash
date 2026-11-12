import { createHash, randomBytes } from 'node:crypto';
import { analyticsConsentVersion, analyticsNames, type AnalyticsEvent } from '../src/domain/analytics';
import { ApiError, type CompetitiveService } from './service';

const day = 86_400_000;
const names = new Set<string>(analyticsNames);
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

function validEvent(input: unknown, now: number): input is AnalyticsEvent {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const event = input as Record<string, unknown>;
  return Object.keys(event).length === 5 &&
    typeof event.id === 'string' && /^[a-z0-9]{12,40}$/.test(event.id) &&
    typeof event.name === 'string' && names.has(event.name) &&
    typeof event.at === 'number' && Number.isSafeInteger(event.at) && event.at >= now - day && event.at <= now + 300_000 &&
    (event.platform === 'ios' || event.platform === 'android' || event.platform === 'web') &&
    typeof event.version === 'string' && /^[a-z0-9][a-z0-9.+-]{0,63}$/i.test(event.version);
}

export function createAnalytics(service: CompetitiveService) {
  const { db } = service;
  db.exec(`
    CREATE TABLE IF NOT EXISTS analytics_installations (
      id TEXT PRIMARY KEY, consent_version INTEGER NOT NULL, consent_at INTEGER NOT NULL, last_seen INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS analytics_events (
      installation TEXT NOT NULL REFERENCES analytics_installations(id) ON DELETE CASCADE,
      id TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, platform TEXT NOT NULL, version TEXT NOT NULL,
      PRIMARY KEY (installation, id)
    );
    CREATE INDEX IF NOT EXISTS analytics_events_at ON analytics_events(at);
    CREATE INDEX IF NOT EXISTS analytics_installations_seen ON analytics_installations(last_seen);
  `);
  const expire = () => service.transaction(() => {
    const cutoff = Date.now() - 90 * day;
    db.prepare('DELETE FROM analytics_events WHERE at < ?').run(cutoff);
    db.prepare('DELETE FROM analytics_installations WHERE last_seen < ?').run(cutoff);
  });
  expire();

  return {
    expire,
    post(path: string, body: Record<string, unknown>, authorization: string | undefined) {
      const now = Date.now();
      if (path === '/analytics/consent') {
        if (Object.keys(body).length !== 1 || body.version !== analyticsConsentVersion) throw new ApiError('Invalid analytics consent.');
        const token = randomBytes(32).toString('hex');
        db.prepare('INSERT INTO analytics_installations VALUES (?, ?, ?, ?)').run(digest(token), analyticsConsentVersion, now, now);
        return { token };
      }
      const token = /^Bearer ([a-f0-9]{64})$/.exec(authorization ?? '')?.[1];
      if (!token) throw new ApiError('Analytics consent is required.', 401);
      const id = digest(token);
      if (path === '/analytics/withdraw') {
        if (Object.keys(body).length) throw new ApiError('Invalid analytics request.');
        db.prepare('DELETE FROM analytics_installations WHERE id=?').run(id);
        return {};
      }
      if (path !== '/analytics/events') throw new ApiError('Endpoint not found.', 404);
      if (!db.prepare('SELECT 1 FROM analytics_installations WHERE id=? AND consent_version=? AND last_seen >= ?').get(id, analyticsConsentVersion, now - 90 * day)) {
        throw new ApiError('Analytics consent is required.', 401);
      }
      const events: unknown[] | null = Array.isArray(body.events) ? body.events : null;
      if (Object.keys(body).length !== 1 || !events?.length || events.length > 25 || !events.every(event => validEvent(event, now))) {
        throw new ApiError('Invalid analytics events.');
      }
      service.transaction(() => {
        const insert = db.prepare('INSERT INTO analytics_events VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(installation, id) DO NOTHING');
        for (const event of events) insert.run(id, event.id, event.name, event.at, event.platform, event.version);
        db.prepare('UPDATE analytics_installations SET last_seen=? WHERE id=?').run(now, id);
      });
      return {};
    },
  };
}
