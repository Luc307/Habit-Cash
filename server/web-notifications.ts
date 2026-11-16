import { createHash } from 'node:crypto';
import { generateVAPIDKeys, sendNotification, type PushSubscription, type RequestOptions } from 'web-push';
import { boundaryFor, dateAt, done, planFor, versionAt, type State } from '../src/domain/model';
import { ApiError, type CompetitiveService } from './service';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const formatters = new Map<string, Intl.DateTimeFormat>();

function parseEndpoint(value: unknown) {
  if (typeof value !== 'string' || value.length > 2048) throw new ApiError('Invalid browser subscription.');
  try {
    const url = new URL(value);
    const host = url.hostname;
    const trusted = host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com'
      || host === 'web.push.apple.com' || host.endsWith('.push.apple.com')
      || host.endsWith('.notify.windows.com');
    if (trusted && url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash && url.pathname !== '/') return url.href;
  } catch { /* Reject malformed endpoints. */ }
  throw new ApiError('This browser push provider is unsupported.');
}

export function dueReminder(state: State, now: number, time: string): string | null {
  if (!state.zone) return null;
  let formatter = formatters.get(state.zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', { timeZone: state.zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formatters.set(state.zone, formatter);
  }
  const localTime = formatter.format(now);
  const previousTime = formatter.format(now - 30 * MINUTE);
  const day = dateAt(now, state.zone);
  const previousDay = dateAt(now - 30 * MINUTE, state.zone);
  if (localTime < time || (previousDay === day && previousTime >= time)) return null;
  const planningDay = dateAt(now, state.zone, boundaryFor(state));
  const planned = new Set(planFor(state, planningDay).entries.map(entry => entry.item));
  return state.items.some(item => {
    if (item.deleted || !planned.has(item.id)) return false;
    const version = versionAt(item.versions, planningDay);
    return !!version && !version.archived && (version.kind ?? item.kind) === 'habit' && !done(state, item, planningDay);
  }) ? day : null;
}

type Preference = {
  endpoint: string;
  session: string;
  user: string;
  p256dh: string;
  auth: string;
  ranked: number;
  reminder: number;
  time: string;
  ranked_since: number;
};
type Delivery = { key: string; title: string; body: string; url: string; ttl: number };
type Notice = { match: string; kind: 'match' | 'result' };

export class WebNotifications {
  private sending = false;

  constructor(
    private readonly service: CompetitiveService,
    private readonly push: (subscription: PushSubscription, payload: string, options: RequestOptions) => Promise<unknown> = sendNotification,
  ) {
    service.db.exec(`
      CREATE TABLE IF NOT EXISTS web_push_key(id INTEGER PRIMARY KEY CHECK(id=1), public_key TEXT NOT NULL, private_key TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS web_push_preferences(
        endpoint TEXT PRIMARY KEY, session TEXT NOT NULL REFERENCES sessions(token) ON DELETE CASCADE,
        user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
        ranked INTEGER NOT NULL, reminder INTEGER NOT NULL, time TEXT NOT NULL, ranked_since INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS web_push_session ON web_push_preferences(session);
      CREATE TABLE IF NOT EXISTS web_push_deliveries(
        endpoint TEXT NOT NULL REFERENCES web_push_preferences(endpoint) ON DELETE CASCADE,
        key TEXT NOT NULL, created INTEGER NOT NULL, attempts INTEGER NOT NULL, next_attempt INTEGER,
        PRIMARY KEY(endpoint,key)
      );
    `);
    if (!service.db.prepare('SELECT 1 FROM web_push_key WHERE id=1').get()) {
      const keys = generateVAPIDKeys();
      service.db.prepare('INSERT OR IGNORE INTO web_push_key VALUES(1,?,?)').run(keys.publicKey, keys.privateKey);
    }
  }

  private get db() { return this.service.db; }
  private keys() {
    return this.db.prepare('SELECT public_key AS publicKey, private_key AS privateKey FROM web_push_key WHERE id=1').get() as { publicKey: string; privateKey: string };
  }

  publicKey() { return { publicKey: this.keys().publicKey }; }

  preferences(user: string, token: string, input: Record<string, unknown>) {
    const endpoint = parseEndpoint(input.endpoint);
    const session = createHash('sha256').update(token).digest('hex');
    const previous = this.db.prepare('SELECT * FROM web_push_preferences WHERE endpoint=? AND session=?').get(endpoint, session) as Preference | undefined;
    if (input.ranked === undefined && input.reminder === undefined) {
      return previous ? { ranked: !!previous.ranked, reminder: !!previous.reminder, time: previous.time } : { ranked: false, reminder: false, time: '19:00' };
    }
    const { ranked, reminder, time, p256dh, auth } = input;
    if (typeof ranked !== 'boolean' || typeof reminder !== 'boolean' || typeof time !== 'string' || !timePattern.test(time)) throw new ApiError('Choose a valid reminder time.');
    if (ranked || reminder) {
      if (typeof p256dh !== 'string' || typeof auth !== 'string' || !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(auth) || Buffer.from(p256dh, 'base64url')[0] !== 4) throw new ApiError('Invalid browser subscription.');
      if (!previous) {
        if (this.db.prepare('SELECT 1 FROM web_push_preferences WHERE endpoint=? AND (auth<>? OR p256dh<>?)').get(endpoint, auth, p256dh)) throw new ApiError('Create a new browser subscription.');
        const count = this.db.prepare('SELECT count(*) AS count FROM web_push_preferences WHERE session=?').get(session) as { count: number };
        if (count.count >= 5) throw new ApiError('Too many browser subscriptions. Sign in again to reset this browser.');
        this.db.prepare('DELETE FROM web_push_preferences WHERE endpoint=?').run(endpoint);
      }
      this.db.prepare(`INSERT INTO web_push_preferences VALUES(?,?,?,?,?,?,?,?,?)
        ON CONFLICT(endpoint) DO UPDATE SET ranked=excluded.ranked, reminder=excluded.reminder, time=excluded.time, ranked_since=excluded.ranked_since`)
        .run(endpoint, session, user, p256dh, auth, Number(ranked), Number(reminder), time, previous?.ranked ? previous.ranked_since : this.service.clock());
    } else {
      this.db.prepare('UPDATE web_push_preferences SET ranked=0, reminder=0, time=? WHERE endpoint=? AND session=?').run(time, endpoint, session);
    }
    return { ranked, reminder, time };
  }

  private rankedDeliveries(preference: Preference, now: number): Delivery[] {
    const notices = this.db.prepare(`
      SELECT n.match, 'match' AS kind FROM ranked_notices n JOIN ranked_matches m ON m.id=n.match
      WHERE n.user=? AND n.seen=0 AND n.created_at>=? AND m.status='active'
      UNION ALL
      SELECT match, 'result' AS kind FROM ranked_result_notices WHERE user=? AND seen=0 AND created_at>=?
    `).all(preference.user, Math.max(now - DAY, preference.ranked_since), preference.user, Math.max(now - DAY, preference.ranked_since)) as Notice[];
    return notices.map(({ match, kind }) => ({
      key: `${kind}:${match}`,
      title: kind === 'match' ? 'Ranked match ready' : 'Ranked results ready',
      body: kind === 'match' ? 'Your opponents are ready. Open Competitive to start.' : 'Open Competitive to see how you finished.',
      url: `/competitive?${kind}=${encodeURIComponent(match)}`,
      ttl: 3600,
    }));
  }

  async send() {
    if (this.sending) return;
    this.sending = true;
    try {
      const now = this.service.clock();
      this.db.prepare('DELETE FROM web_push_deliveries WHERE created<?').run(now - 7 * DAY);
      const rows = this.db.prepare(`SELECT p.* FROM web_push_preferences p JOIN sessions s ON s.token=p.session
        WHERE s.expires>? AND (p.ranked=1 OR p.reminder=1)`).all(now) as Preference[];
      const pending: { preference: Preference; delivery: Delivery; attempts: number }[] = [];
      const accountData = this.db.prepare('SELECT json FROM account_data WHERE user=?');
      const status = this.db.prepare('SELECT attempts,next_attempt FROM web_push_deliveries WHERE endpoint=? AND key=?');
      for (const preference of rows) {
        const deliveries = preference.ranked ? this.rankedDeliveries(preference, now) : [];
        if (preference.reminder) {
          const data = accountData.get(preference.user) as { json: string } | undefined;
          const day = data && dueReminder(JSON.parse(data.json) as State, now, preference.time);
          if (day) deliveries.push({ key: `reminder:${day}`, title: 'Habit Cash reminder', body: 'One habit. Start now.', url: '/', ttl: 900 });
        }
        for (const delivery of deliveries) {
          const prior = status.get(preference.endpoint, delivery.key) as { attempts: number; next_attempt: number | null } | undefined;
          if (!prior || (prior.next_attempt !== null && prior.next_attempt <= now)) pending.push({ preference, delivery, attempts: prior?.attempts ?? 0 });
        }
      }
      for (let offset = 0; offset < pending.length; offset += 10) {
        await Promise.all(pending.slice(offset, offset + 10).map(job => this.deliver(job.preference, job.delivery, job.attempts)));
      }
    } catch { console.error('Browser notification delivery failed'); }
    finally { this.sending = false; }
  }

  private async deliver(preference: Preference, delivery: Delivery, attempts: number) {
    const topic = createHash('sha256').update(delivery.key).digest('base64url').slice(0, 32);
    const current = this.db.prepare('SELECT 1 FROM web_push_preferences WHERE endpoint=? AND session=? AND ranked=? AND reminder=? AND time=?').get(preference.endpoint, preference.session, preference.ranked, preference.reminder, preference.time);
    if (!current) return;
    let nextAttempt: number | null = null;
    try {
      await this.push({ endpoint: preference.endpoint, keys: { p256dh: preference.p256dh, auth: preference.auth } },
        JSON.stringify(delivery), { vapidDetails: { subject: 'mailto:kleinluc09@gmail.com', ...this.keys() }, TTL: delivery.ttl, timeout: 8000, topic });
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        this.db.prepare('DELETE FROM web_push_preferences WHERE endpoint=? AND session=?').run(preference.endpoint, preference.session);
        return;
      }
      if (attempts < 4) nextAttempt = this.service.clock() + MINUTE * 2 ** attempts;
    }
    this.db.prepare(`INSERT INTO web_push_deliveries
      SELECT endpoint,?,?,?,? FROM web_push_preferences WHERE endpoint=? AND session=?
      ON CONFLICT(endpoint,key) DO UPDATE SET attempts=excluded.attempts,next_attempt=excluded.next_attempt`)
      .run(delivery.key, this.service.clock(), attempts + 1, nextAttempt, preference.endpoint, preference.session);
  }
}
