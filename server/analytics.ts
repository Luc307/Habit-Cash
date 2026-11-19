import { createHash, randomBytes } from 'node:crypto';
import { analyticsConsentVersion, analyticsNames, type AnalyticsEvent } from '../src/domain/analytics';
import { ApiError, type CompetitiveService } from './service';
import { playtestDay, playtestDuration, playtestQuestionKeys, playtestQuestions, playtestThoughtsLimit, validPlaytestSource, validPlaytestFeedback } from '../src/domain/playtest';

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

export function createAnalytics(service: CompetitiveService, playtest = false) {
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
  if (playtest) db.exec(`
    CREATE TABLE IF NOT EXISTS playtest_cohorts (
      installation TEXT PRIMARY KEY REFERENCES analytics_installations(id) ON DELETE CASCADE,
      source TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS playtest_surveys (
      installation TEXT PRIMARY KEY REFERENCES playtest_cohorts(installation) ON DELETE CASCADE,
      reason TEXT NOT NULL, favorite TEXT NOT NULL, likelihood TEXT NOT NULL, submitted_at INTEGER NOT NULL, thoughts TEXT
    );
    CREATE TABLE IF NOT EXISTS playtest_feedback (
      installation TEXT NOT NULL REFERENCES playtest_cohorts(installation) ON DELETE CASCADE,
      id TEXT NOT NULL, area TEXT NOT NULL, mood TEXT NOT NULL, message TEXT NOT NULL,
      version TEXT NOT NULL, submitted_at INTEGER NOT NULL, PRIMARY KEY(installation, id)
    );
    CREATE INDEX IF NOT EXISTS playtest_feedback_at ON playtest_feedback(submitted_at);
  `);
  if (playtest && !db.prepare("SELECT 1 FROM pragma_table_info('playtest_surveys') WHERE name='thoughts'").get()) {
    db.exec('ALTER TABLE playtest_surveys ADD COLUMN thoughts TEXT');
  }
  const expire = () => service.transaction(() => {
    const cutoff = Date.now() - 90 * day;
    db.prepare('DELETE FROM analytics_events WHERE at < ?').run(cutoff);
    db.prepare('DELETE FROM analytics_installations WHERE last_seen < ?').run(cutoff);
  });
  expire();

  return {
    expire,
    playtestReport(matureOnly = false) {
      const cutoff = Date.now() - playtestDuration;
      const eligibleThrough = matureOnly ? cutoff : Date.now();
      const cohorts = db.prepare(`
        WITH activity AS (
          SELECT a.id, p.source, a.consent_at, s.installation AS answered,
            max(CASE WHEN e.name='intro_complete' THEN 1 ELSE 0 END) AS intro,
            max(CASE WHEN e.name='objective_created' THEN 1 ELSE 0 END) AS objectives,
            max(CASE WHEN e.name='check_in_saved' THEN 1 ELSE 0 END) AS check_ins,
            max(CASE WHEN e.at >= a.consent_at + ${playtestDay} THEN 1 ELSE 0 END) AS returned,
            max(CASE WHEN e.at >= a.consent_at + ${7 * playtestDay} THEN 1 ELSE 0 END) AS week_two
          FROM playtest_cohorts p JOIN analytics_installations a ON a.id=p.installation
          LEFT JOIN analytics_events e ON e.installation=a.id AND e.at >= a.consent_at AND e.at < a.consent_at + ${playtestDuration}
          LEFT JOIN playtest_surveys s ON s.installation=a.id WHERE a.consent_at <= ? GROUP BY a.id
        ) SELECT source, count(*) AS enrolled, sum(consent_at <= ?) AS matured, sum(intro) AS intro,
          sum(objectives) AS objectives, sum(check_ins) AS check_ins,
          sum(returned) AS returned, sum(week_two) AS week_two, count(answered) AS surveys
          FROM activity GROUP BY source ORDER BY enrolled DESC, source
      `).all(eligibleThrough, cutoff);
      const steps = db.prepare(`
        SELECT p.source, e.name, count(DISTINCT p.installation) AS people
        FROM playtest_cohorts p JOIN analytics_installations a ON a.id=p.installation
        JOIN analytics_events e ON e.installation=a.id AND e.at >= a.consent_at AND e.at < a.consent_at + ${playtestDuration}
        WHERE a.consent_at <= ? GROUP BY p.source, e.name ORDER BY p.source, people DESC, e.name
      `).all(eligibleThrough);
      const lastSteps = db.prepare(`
        WITH journey AS (
          SELECT p.source, e.name, row_number() OVER (PARTITION BY p.installation ORDER BY e.at DESC, e.id DESC) AS position
          FROM playtest_cohorts p JOIN analytics_installations a ON a.id=p.installation
          LEFT JOIN analytics_events e ON e.installation=a.id AND e.at >= a.consent_at AND e.at < a.consent_at + ${playtestDuration}
            AND e.name <> 'app_open'
          WHERE a.consent_at <= ?
        ) SELECT source, coalesce(name, 'no_activity_step') AS step, count(*) AS people
          FROM journey WHERE position=1 GROUP BY source, step ORDER BY source, people DESC, step
      `).all(eligibleThrough);
      const survey = playtestQuestionKeys.flatMap(question => {
        const column = question === 'return' ? 'likelihood' : question;
        return db.prepare(`
          SELECT p.source, s.${column} AS answer, count(*) AS people
          FROM playtest_surveys s JOIN playtest_cohorts p ON p.installation=s.installation
          GROUP BY p.source, s.${column} ORDER BY p.source, people DESC, answer
        `).all().map(row => ({ source: row.source, people: row.people, question, answer: row.answer }));
      });
      const feedback = db.prepare(`
        SELECT p.source, f.area, f.mood, f.message, f.version, f.submitted_at FROM playtest_feedback f
        JOIN playtest_cohorts p ON p.installation=f.installation
        JOIN analytics_installations a ON a.id=p.installation WHERE a.consent_at <= ?
        ORDER BY f.submitted_at DESC LIMIT 100
      `).all(eligibleThrough);
      const releases = db.prepare(`
        SELECT e.version, count(DISTINCT e.installation) AS people, count(*) AS events,
          sum(e.name IN ('action_rejected','local_save_failed','local_load_failed','multiplayer_action_failed')) AS errors,
          min(e.at) AS first_seen, max(e.at) AS last_seen
        FROM analytics_events e JOIN playtest_cohorts p ON p.installation=e.installation
        JOIN analytics_installations a ON a.id=p.installation WHERE a.consent_at <= ?
        GROUP BY e.version ORDER BY last_seen DESC
      `).all(eligibleThrough);
      const surveyThoughts = db.prepare(`
        SELECT p.source, s.thoughts, s.submitted_at FROM playtest_surveys s
        JOIN playtest_cohorts p ON p.installation=s.installation
        JOIN analytics_installations a ON a.id=p.installation
        WHERE a.consent_at <= ? AND s.thoughts IS NOT NULL
        ORDER BY s.submitted_at DESC LIMIT 100
      `).all(eligibleThrough);
      return { cohorts, steps, lastSteps, survey, surveyThoughts, feedback, releases };
    },
    post(path: string, body: Record<string, unknown>, authorization: string | undefined) {
      const now = Date.now();
      if (path === '/analytics/consent') {
        const source = body.source;
        if (Object.keys(body).length !== (playtest ? 2 : 1) || body.version !== analyticsConsentVersion ||
            (playtest && !validPlaytestSource(source))) throw new ApiError('Invalid analytics consent.');
        const token = randomBytes(32).toString('hex');
        service.transaction(() => {
          db.prepare('INSERT INTO analytics_installations VALUES (?, ?, ?, ?)').run(digest(token), analyticsConsentVersion, now, now);
          if (playtest && validPlaytestSource(source)) db.prepare('INSERT INTO playtest_cohorts VALUES (?, ?)').run(digest(token), source);
        });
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
      if (!db.prepare('SELECT 1 FROM analytics_installations WHERE id=? AND consent_version=? AND last_seen >= ?').get(id, analyticsConsentVersion, now - 90 * day)) {
        throw new ApiError('Analytics consent is required.', 401);
      }
      if (playtest && path === '/analytics/playtest-feedback') {
        if (!validPlaytestFeedback(body)) throw new ApiError('Choose an area and an experience, then write 10–2000 characters.');
        service.transaction(() => {
          if (!db.prepare('SELECT 1 FROM playtest_cohorts WHERE installation=?').get(id)) throw new ApiError('Playtest enrollment is required.', 404);
          if (db.prepare('SELECT 1 FROM playtest_feedback WHERE installation=? AND id=?').get(id, body.id)) return;
          const recent = db.prepare('SELECT count(*) AS n FROM playtest_feedback WHERE installation=? AND submitted_at>?')
            .get(id, now - 3600_000) as { n: number };
          if (recent.n >= 5) throw new ApiError('Thanks for your feedback. You can send more in an hour.', 429);
          db.prepare('INSERT INTO playtest_feedback VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(id, body.id, body.area, body.mood, body.message.trim(), body.version, now);
          db.prepare('UPDATE analytics_installations SET last_seen=? WHERE id=?').run(now, id);
        });
        return {};
      }
      if (playtest && (path === '/analytics/playtest-status' || path === '/analytics/playtest-survey')) {
        const cohort = db.prepare(`
          SELECT a.consent_at, s.installation AS answered FROM playtest_cohorts p
          JOIN analytics_installations a ON a.id=p.installation
          LEFT JOIN playtest_surveys s ON s.installation=p.installation WHERE p.installation=?
        `).get(id) as { consent_at: number; answered: string | null } | undefined;
        if (!cohort) throw new ApiError('Playtest enrollment is required.', 404);
        const dueAt = cohort.consent_at + playtestDuration;
        if (path === '/analytics/playtest-status') return { dueAt, answered: !!cohort.answered };
        if (now < dueAt) throw new ApiError('The survey opens after 14 days.', 409);
        const hasThoughts = Object.hasOwn(body, 'thoughts');
        const thoughts = body.thoughts;
        if (hasThoughts && (typeof thoughts !== 'string' || thoughts.length > playtestThoughtsLimit)) {
          throw new ApiError(`Use at most ${playtestThoughtsLimit} characters for your thoughts.`);
        }
        if (Object.keys(body).length !== playtestQuestionKeys.length + Number(hasThoughts) || !playtestQuestionKeys.every(question => {
          const answer = body[question];
          return typeof answer === 'string' && Object.hasOwn(playtestQuestions[question].answers, answer);
        })) throw new ApiError('Choose an answer for each question.');
        db.prepare(`
          INSERT INTO playtest_surveys (installation, reason, favorite, likelihood, submitted_at, thoughts)
          VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(installation) DO NOTHING
        `).run(id, String(body.reason), String(body.favorite), String(body.return), now, typeof thoughts === 'string' ? thoughts.trim() || null : null);
        return {};
      }
      if (path !== '/analytics/events') throw new ApiError('Endpoint not found.', 404);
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
