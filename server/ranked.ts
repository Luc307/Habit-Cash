import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { ApiError } from './service';
import { blocked } from './safety';
import { prepareJpeg } from './jpeg';
import { simulatedName, simulatedPlayer, simulationValue } from './playtest-opponents';
import type { State } from '../src/domain/model';
import { DAILY_CHALLENGE, PHOTO_RETENTION, RANKED_TARGET, REVIEW_WINDOW, rankedStart, ratingChange, type EvidencePhoto, type EvidenceStatus, type RankedMatch, type RankedSnapshot } from '../src/domain/ranked';

type MatchRow = { id: string; challenge: string; status: RankedMatch['status']; starts: number; ends: number; review_ends: number };
type MemberRow = { user: string; rating: number; code: string; left: number; rank: number | null; change: number | null };
type EvidenceRow = { id: string; match: string; user: string; slot: number; at: number; caption: string; photo: string | null; status: EvidenceStatus; reason: string | null; reviewer: string | null; claimed_until: number | null; completion: string | null; completed_at: number | null; reward: number };
type QueuedPlayer = { user: string; joined: number; rating: number };

export class RankedService {
  private sending = false;
  constructor(readonly db: DatabaseSync, readonly clock: () => number, readonly playtest = false) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ranked_profiles(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, rating INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS ranked_queue(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, challenge TEXT NOT NULL, joined INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ranked_matches(id TEXT PRIMARY KEY, challenge TEXT NOT NULL, status TEXT NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL, review_ends INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ranked_members(match TEXT NOT NULL REFERENCES ranked_matches(id), user TEXT NOT NULL, rating INTEGER NOT NULL, code TEXT NOT NULL, left INTEGER NOT NULL DEFAULT 0, rank INTEGER, change INTEGER, PRIMARY KEY(match,user));
      CREATE TABLE IF NOT EXISTS ranked_evidence(id TEXT PRIMARY KEY, match TEXT NOT NULL REFERENCES ranked_matches(id), user TEXT NOT NULL, slot INTEGER NOT NULL, at INTEGER NOT NULL, photo TEXT, hash TEXT NOT NULL UNIQUE, status TEXT NOT NULL, reason TEXT, reviewer TEXT, claimed_until INTEGER, UNIQUE(match,user,slot));
      CREATE TABLE IF NOT EXISTS ranked_votes(evidence TEXT NOT NULL REFERENCES ranked_evidence(id) ON DELETE CASCADE, user TEXT NOT NULL, valid INTEGER NOT NULL, reason TEXT NOT NULL, PRIMARY KEY(evidence,user));
      CREATE INDEX IF NOT EXISTS ranked_member_user ON ranked_members(user);
      CREATE INDEX IF NOT EXISTS ranked_evidence_match ON ranked_evidence(match);
      CREATE INDEX IF NOT EXISTS ranked_evidence_user ON ranked_evidence(user,at);
      CREATE TABLE IF NOT EXISTS ranked_movements(match TEXT NOT NULL REFERENCES ranked_matches(id), user TEXT NOT NULL, at INTEGER NOT NULL, amount REAL NOT NULL);
      CREATE TABLE IF NOT EXISTS ranked_notices(user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, match TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user,match));
      CREATE TABLE IF NOT EXISTS ranked_result_notices(user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, match TEXT NOT NULL REFERENCES ranked_matches(id), created_at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user,match));
      CREATE TABLE IF NOT EXISTS ranked_push_tokens(token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE);
      CREATE TABLE IF NOT EXISTS ranked_push_jobs(token TEXT NOT NULL REFERENCES ranked_push_tokens(token) ON DELETE CASCADE, match TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(token,match));
    `);
    const noticeColumns = db.prepare('PRAGMA table_info(ranked_notices)').all() as { name: string }[];
    if (!noticeColumns.some(column => column.name === 'created_at')) db.exec('ALTER TABLE ranked_notices ADD COLUMN created_at INTEGER');
    const columns = db.prepare('PRAGMA table_info(ranked_evidence)').all() as { name: string }[];
    if (!columns.some(column => column.name === 'caption')) db.exec("ALTER TABLE ranked_evidence ADD COLUMN caption TEXT NOT NULL DEFAULT ''");
    if (!columns.some(column => column.name === 'completion')) db.exec('ALTER TABLE ranked_evidence ADD COLUMN completion TEXT');
    if (!columns.some(column => column.name === 'completed_at')) db.exec('ALTER TABLE ranked_evidence ADD COLUMN completed_at INTEGER');
    if (!columns.some(column => column.name === 'reward')) db.exec('ALTER TABLE ranked_evidence ADD COLUMN reward REAL NOT NULL DEFAULT 1');
    if (!columns.some(column => column.name === 'objective_key')) db.exec('ALTER TABLE ranked_evidence ADD COLUMN objective_key TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ranked_completion ON ranked_evidence(match,user,completion) WHERE completion IS NOT NULL');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ranked_objective ON ranked_evidence(match,user,objective_key) WHERE objective_key IS NOT NULL');
    // Preserve queued accounts and timestamps while merging legacy challenge queues.
    db.prepare('UPDATE ranked_queue SET challenge=? WHERE challenge<>?').run(DAILY_CHALLENGE.id, DAILY_CHALLENGE.id);
  }
  rating(user: string) { return (this.db.prepare('SELECT rating FROM ranked_profiles WHERE user=?').get(user) as { rating: number } | undefined)?.rating ?? 0; }
  match(id: unknown) {
    const row = typeof id === 'string' ? this.db.prepare('SELECT * FROM ranked_matches WHERE id=?').get(id) as MatchRow | undefined : undefined;
    if (!row) throw new ApiError('Match not found.', 404);
    return row;
  }
  members(match: string) { return this.db.prepare('SELECT * FROM ranked_members WHERE match=? ORDER BY rowid').all(match) as MemberRow[]; }
  member(user: string, match: string) {
    const member = this.members(match).find(member => member.user === user);
    if (!member) throw new ApiError('This match is private.', 403);
    return member;
  }
  current(user: string) {
    return this.db.prepare("SELECT r.* FROM ranked_matches r JOIN ranked_members m ON m.match=r.id WHERE m.user=? AND r.status IN ('active','review') LIMIT 1").get(user) as MatchRow | undefined;
  }
  evidence(id: unknown) {
    const row = typeof id === 'string' ? this.db.prepare('SELECT * FROM ranked_evidence WHERE id=?').get(id) as EvidenceRow | undefined : undefined;
    if (!row) throw new ApiError('Photo not found.', 404);
    return row;
  }
  view(user: string, match: MatchRow): RankedMatch {
    const evidence = this.db.prepare('SELECT * FROM ranked_evidence WHERE match=? ORDER BY at,slot').all(match.id) as EvidenceRow[];
    const members = this.members(match.id);
    const simulated = members.flatMap(member => this.simulatedMovements(match, member.user, this.clock()));
    return {
      id: match.id, challenge: match.challenge, status: match.status, startsAt: match.starts, endsAt: match.ends, reviewEndsAt: match.review_ends,
      players: members.map(member => ({
        id: member.user, name: simulatedPlayer(member.user) ? simulatedName(member.user) : blocked(this.db, user, member.user) || this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(member.user) ? 'Blocked player' : (this.db.prepare('SELECT name FROM accounts WHERE id=?').get(member.user) as { name: string } | undefined)?.name ?? 'Deleted account',
        rating: this.rating(member.user), code: member.code, left: !!member.left,
        score: member.left ? 0 : evidence.filter(item => item.user === member.user && item.status === 'accepted').reduce((sum, item) => sum + item.reward, 0)
          + simulated.filter(item => item.user === member.user).reduce((sum, item) => sum + item.amount, 0),
        rank: member.rank, change: member.change,
      })).sort((a, b) => (a.rank ?? 4) - (b.rank ?? 4) || b.score - a.score),
      movements: [...this.db.prepare('SELECT user,at,amount FROM ranked_movements WHERE match=? ORDER BY rowid').all(match.id) as { user: string; at: number; amount: number }[], ...simulated].sort((a, b) => a.at - b.at),
      evidence: evidence.filter(item => !blocked(this.db, user, item.user) && !this.db.prepare('SELECT 1 FROM safety_removed WHERE evidence=?').get(item.id)).map(item => ({ id: item.id, user: item.user, slot: item.slot, at: item.at, completedAt: item.completed_at ?? item.at, completion: item.completion ?? undefined, reward: item.reward, caption: item.caption, status: item.status,
        flagged: !!this.db.prepare('SELECT 1 FROM ranked_votes WHERE evidence=? AND user=? AND valid=0').get(item.id, user),
        voted: !!this.db.prepare('SELECT 1 FROM ranked_votes WHERE evidence=? AND user=?').get(item.id, user),
        flags: (this.db.prepare('SELECT count(*) AS n FROM ranked_votes WHERE evidence=? AND valid=0').get(item.id) as { n: number }).n,
        ...(item.user === user && item.reason ? { reason: item.reason } : {}),
      })),
    };
  }
  snapshot(user: string): RankedSnapshot {
    const queue = this.db.prepare('SELECT challenge,joined FROM ranked_queue WHERE user=?').get(user) as { challenge: string; joined: number } | undefined;
    const current = this.current(user);
    const history = this.db.prepare("SELECT r.* FROM ranked_matches r JOIN ranked_members m ON m.match=r.id WHERE m.user=? AND r.status IN ('finished','cancelled') ORDER BY r.starts DESC LIMIT 10").all(user) as MatchRow[];
    const unreadResultIds = (this.db.prepare('SELECT match FROM ranked_result_notices WHERE user=? AND seen=0 ORDER BY created_at DESC').all(user) as { match: string }[]).map(notice => notice.match);
    const recent = new Set(history.map(match => match.id));
    for (const match of unreadResultIds) if (!recent.has(match)) history.push(this.match(match));
    history.sort((a, b) => b.starts - a.starts);
    return { rating: this.rating(user), unread: !!current && !!this.db.prepare('SELECT 1 FROM ranked_notices WHERE user=? AND match=? AND seen=0').get(user, current.id), unreadResultIds, queue: queue ? { challenge: queue.challenge, joinedAt: queue.joined } : null,
      match: current ? this.view(user, current) : null, history: history.map(match => this.view(user, match)) };
  }
  command(user: string, path: string, input: Record<string, unknown>) {
    if (typeof input.requestId !== 'string' || !input.requestId || input.requestId.length > 100) throw new ApiError('Invalid request.');
    const prior = this.db.prepare('SELECT path FROM commands WHERE user=? AND id=?').get(user, input.requestId) as { path: string } | undefined;
    if (prior) { if (prior.path !== path) throw new ApiError('Request identity was already used.', 409); return; }
    const now = this.clock();
    if (path === '/ranked/seen') {
      const seen = input.kind === 'result'
        ? 'UPDATE ranked_result_notices SET seen=1 WHERE user=? AND match=?'
        : 'UPDATE ranked_notices SET seen=1 WHERE user=? AND match=?';
      this.db.prepare(seen).run(user, String(input.match));
    } else if (path === '/ranked/push-token') {
      if (typeof input.token !== 'string' || !/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{1,200}\]$/.test(input.token)) throw new ApiError('Invalid notification token.');
      const existing = this.db.prepare('SELECT user FROM ranked_push_tokens WHERE token=?').get(input.token) as { user: string } | undefined;
      if (existing && existing.user !== user) this.db.prepare('DELETE FROM ranked_push_jobs WHERE token=?').run(input.token);
      this.db.prepare('INSERT INTO ranked_push_tokens VALUES(?,?) ON CONFLICT(token) DO UPDATE SET user=excluded.user').run(input.token, user);
      this.db.prepare("INSERT OR IGNORE INTO ranked_push_jobs(token,match) SELECT ?,n.match FROM ranked_notices n JOIN ranked_matches m ON m.id=n.match WHERE n.user=? AND n.seen=0 AND m.status='active'").run(input.token, user);
    } else if (path === '/ranked/queue') {
      if (this.current(user)) throw new ApiError('Finish your current match first.', 409);
      this.db.prepare('INSERT OR IGNORE INTO ranked_queue VALUES(?,?,?)').run(user, DAILY_CHALLENGE.id, now);
      this.pair();
    } else if (path === '/ranked/cancel') {
      this.db.prepare('DELETE FROM ranked_queue WHERE user=?').run(user);
    } else if (path === '/ranked/submit') {
      const match = this.match(input.match), member = this.member(user, match.id);
      if (now < match.starts) throw new ApiError('This round has not started yet.', 409);
      if (match.status !== 'active' || now >= match.ends || member.left) throw new ApiError('This match no longer accepts photos.', 409);
      const usage = this.db.prepare('SELECT count(CASE WHEN at>? THEN 1 END) AS recent,coalesce(sum(length(photo)),0) AS bytes FROM ranked_evidence WHERE user=?').get(now - 86400000, user) as { recent: number; bytes: number };
      if (usage.recent >= 200 || usage.bytes + (typeof input.photo === 'string' ? input.photo.length : 0) > 100_000_000) throw new ApiError('Photo safety limit reached. Wait for older photos to expire or contact support.', 429);
      const caption = typeof input.caption === 'string' ? input.caption.trim() : '';
      if ((match.challenge !== 'habits' && match.challenge === 'daily' && caption.length < 3) || caption.length > 80) throw new ApiError('Describe your completed habit in 3–80 characters.');
      if (!Number.isInteger(input.slot) || Number(input.slot) < 1 || Number(input.slot) > (match.challenge === 'habits' ? 100000 : RANKED_TARGET)) throw new ApiError('Invalid photo slot.');
      let completion: string | null = null, objectiveKey: string | null = null, completedAt = now, reward = 1, title = caption;
      if (match.challenge === 'habits') {
        const saved = this.db.prepare('SELECT json FROM account_data WHERE user=?').get(user) as { json: string } | undefined;
        const state: State | undefined = saved && JSON.parse(saved.json);
        const record = state?.completions.find(record => record.id === input.completion);
        if (!record || record.undone !== null || record.quitOutcome === 'relapse' || (record.recordedAt ?? record.at) < match.starts || (record.recordedAt ?? record.at) > now || record.at < match.starts || record.at >= match.ends || (record.reward ?? 5) <= 0) throw new ApiError('Complete this objective during the round and sync it before uploading evidence.', 409);
        const item = state!.items.find(item => item.id === record.item);
        if (!item) throw new ApiError('Objective not found.', 409);
        objectiveKey = `${record.item}:${record.date}:${record.kind ?? item.kind}:${record.quitOutcome ?? ''}`;
        if (this.db.prepare('SELECT 1 FROM ranked_evidence WHERE match=? AND user=? AND objective_key=?').get(match.id, user, objectiveKey)) throw new ApiError('Evidence for this objective has already been submitted.', 409);
        if (this.db.prepare('SELECT 1 FROM ranked_evidence WHERE match=? AND user=? AND completion=?').get(match.id, user, record.id)) throw new ApiError('Evidence for this completion has already been submitted.', 409);
        completion = record.id; completedAt = record.recordedAt ?? record.at; reward = record.reward ?? 5; title = item.title.slice(0, 200);
      }
      const photo = prepareJpeg(input.photo);
      const bytes = Buffer.from(photo.split(',')[1], 'base64');
      const hash = createHash('sha256').update(bytes).digest('hex');
      if (this.db.prepare('SELECT 1 FROM ranked_evidence WHERE hash=?').get(hash)) throw new ApiError('This photo has already been used. Take a new photo.', 409);
      if (this.db.prepare('SELECT 1 FROM ranked_evidence WHERE match=? AND user=? AND slot=?').get(match.id, user, Number(input.slot))) throw new ApiError('This photo slot has already been submitted.', 409);
      this.db.prepare('INSERT INTO ranked_evidence(id,match,user,slot,at,photo,hash,caption,status,completion,completed_at,reward,objective_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(), match.id, user, Number(input.slot), now, photo, hash, title, match.challenge === 'habits' ? 'accepted' : 'pending', completion, completedAt, reward, objectiveKey);
      if (match.challenge === 'habits') this.db.prepare('INSERT INTO ranked_movements VALUES(?,?,?,?)').run(match.id, user, now, reward);
    } else if (path === '/ranked/vote') {
      const evidence = this.evidence(input.evidence), match = this.match(evidence.match), member = this.member(user, match.id);
      if (this.db.prepare('SELECT 1 FROM safety_removed WHERE evidence=?').get(evidence.id) || blocked(this.db, user, evidence.user)) throw new ApiError('This content is unavailable.', 410);
      if (member.left || evidence.user === user) throw new ApiError('Review another player’s photo.', 403);
      if (!['active', 'review'].includes(match.status) || now >= match.review_ends || (match.challenge !== 'habits' && !['pending', 'disputed'].includes(evidence.status))) throw new ApiError('Review is closed.', 409);
      if (typeof input.valid !== 'boolean') throw new ApiError('Choose valid or flag.');
      if (match.challenge === 'habits') {
        if (input.valid) this.db.prepare('DELETE FROM ranked_votes WHERE evidence=? AND user=?').run(evidence.id, user);
        else this.db.prepare("INSERT INTO ranked_votes VALUES(?,?,0,'') ON CONFLICT(evidence,user) DO UPDATE SET valid=0,reason=''").run(evidence.id, user);
        const flags = (this.db.prepare('SELECT count(*) AS n FROM ranked_votes WHERE evidence=? AND valid=0').get(evidence.id) as { n: number }).n;
        const status = flags >= 2 ? 'rejected' : 'accepted';
        if (evidence.status !== status) this.db.prepare('INSERT INTO ranked_movements VALUES(?,?,?,?)').run(match.id, evidence.user, now, status === 'accepted' ? evidence.reward : -evidence.reward);
        this.db.prepare('UPDATE ranked_evidence SET status=? WHERE id=?').run(status, evidence.id);
        this.db.prepare('INSERT INTO commands VALUES(?,?,?)').run(user, input.requestId, path);
        return;
      }
      const reason = input.valid ? '' : this.reason(input.reason);
      if (this.db.prepare('SELECT 1 FROM ranked_votes WHERE evidence=? AND user=?').get(evidence.id, user)) throw new ApiError('You already reviewed this photo.', 409);
      this.db.prepare('INSERT INTO ranked_votes VALUES(?,?,?,?)').run(evidence.id, user, Number(input.valid), reason);
      if (!input.valid) this.db.prepare("UPDATE ranked_evidence SET status='disputed',reason=? WHERE id=?").run(reason, evidence.id);
      else if (evidence.status === 'pending' && (this.db.prepare('SELECT count(*) AS n FROM ranked_votes WHERE evidence=? AND valid=1').get(evidence.id) as { n: number }).n === 2) this.db.prepare("UPDATE ranked_evidence SET status='accepted' WHERE id=?").run(evidence.id);
    } else if (path === '/ranked/review') {
      const evidence = this.evidence(input.evidence), match = this.match(evidence.match);
      if (evidence.reviewer !== user || evidence.claimed_until! <= now || this.members(match.id).some(member => member.user === user)) throw new ApiError('This review has expired. Request another photo.', 403);
      if (!['active', 'review'].includes(match.status) || now >= match.review_ends || evidence.status !== 'disputed') throw new ApiError('Review is closed.', 409);
      if (typeof input.valid !== 'boolean') throw new ApiError('Choose accept or reject.');
      this.db.prepare('UPDATE ranked_evidence SET status=?,reason=?,claimed_until=NULL WHERE id=?').run(input.valid ? 'accepted' : 'rejected', input.valid ? null : this.reason(input.reason), evidence.id);
    } else if (path === '/ranked/leave') {
      const match = this.match(input.match); this.member(user, match.id);
      if (!['active', 'review'].includes(match.status)) throw new ApiError('This match has ended.', 409);
      this.db.prepare('UPDATE ranked_members SET left=1 WHERE match=? AND user=?').run(match.id, user);
    } else throw new ApiError('Endpoint not found.', 404);
    this.db.prepare('INSERT INTO commands VALUES(?,?,?)').run(user, input.requestId, path);
    this.finalize();
  }
  reason(value: unknown) {
    if (typeof value !== 'string' || value.trim().length < 3 || value.length > 240) throw new ApiError('Give a short reason (3–240 characters).');
    return value.trim();
  }
  async sendNotifications(send = fetch) {
    if (this.sending) return;
    this.sending = true;
    try {
      const jobs = this.db.prepare('SELECT j.* FROM ranked_push_jobs j JOIN ranked_push_tokens t ON t.token=j.token JOIN ranked_notices n ON n.user=t.user AND n.match=j.match JOIN ranked_matches m ON m.id=j.match WHERE j.retry_at<=? AND j.attempts<5 AND m.status=\'active\' LIMIT 50').all(this.clock()) as { token: string; match: string; attempts: number }[];
      if (!jobs.length) return;
      const response = await send('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) }, body: JSON.stringify(jobs.map(job => ({ to: job.token, title: 'Opponents found', body: 'Your competitive round is ready. Open Competitive to get started.', sound: 'default', channelId: 'competitive', data: { url: '/competitive', match: job.match } }))), signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw Error('Push service unavailable');
      const result = await response.json() as { data?: { status: string; details?: { error?: string } }[] };
      for (const [index, job] of jobs.entries()) {
        const ticket = result.data?.[index];
        if (ticket?.status === 'ok') this.db.prepare('DELETE FROM ranked_push_jobs WHERE token=? AND match=?').run(job.token, job.match);
        else if (ticket?.details?.error === 'DeviceNotRegistered') this.db.prepare('DELETE FROM ranked_push_tokens WHERE token=?').run(job.token);
        else this.db.prepare('UPDATE ranked_push_jobs SET attempts=attempts+1,retry_at=? WHERE token=? AND match=?').run(this.clock() + 60000 * 2 ** job.attempts, job.token, job.match);
      }
    } catch {
      this.db.prepare('UPDATE ranked_push_jobs SET attempts=attempts+1,retry_at=? WHERE retry_at<=? AND attempts<5').run(this.clock() + 60000, this.clock());
    } finally { this.sending = false; }
  }
  pair() {
    const now = this.clock();
    // ponytail: one SQLite transaction serializes matchmaking; split queues only if traffic demands it.
    const challenge = DAILY_CHALLENGE;
    const queue = this.db.prepare('SELECT q.user,q.joined,coalesce(p.rating,0) AS rating FROM ranked_queue q LEFT JOIN ranked_profiles p ON p.user=q.user WHERE q.challenge=? ORDER BY q.joined,random()').all(challenge.id) as QueuedPlayer[];
    while (queue.length >= 3) {
      const first = queue.shift()!;
      queue.sort((a, b) => Math.abs(a.rating - first.rating) - Math.abs(b.rating - first.rating) || a.joined - b.joined);
      const secondIndex = queue.findIndex(candidate => !blocked(this.db, first.user, candidate.user));
      if (secondIndex < 0) continue;
      const second = queue.splice(secondIndex, 1)[0];
      const thirdIndex = queue.findIndex(candidate => !blocked(this.db, first.user, candidate.user) && !blocked(this.db, second.user, candidate.user));
      if (thirdIndex < 0) { queue.push(second); continue; }
      this.startMatch([first, second, ...queue.splice(thirdIndex, 1)], now);
      queue.sort((a, b) => a.joined - b.joined);
    }
  }

  private startMatch(members: QueuedPlayer[], now: number) {
    const id = randomUUID(), starts = rankedStart(now), ends = rankedStart(starts);
    this.db.prepare("INSERT INTO ranked_matches VALUES(?,?,'active',?,?,?)").run(id, DAILY_CHALLENGE.id, starts, ends, ends + REVIEW_WINDOW);
    for (const member of members) {
      this.db.prepare('INSERT INTO ranked_members(match,user,rating,code) VALUES(?,?,?,?)').run(id, member.user, member.rating, randomBytes(3).toString('hex').toUpperCase());
      if (simulatedPlayer(member.user)) continue;
      this.db.prepare('DELETE FROM ranked_queue WHERE user=?').run(member.user);
      this.db.prepare('INSERT INTO ranked_notices(user,match,created_at) VALUES(?,?,?)').run(member.user, id, now);
      this.db.prepare('INSERT INTO ranked_push_jobs(token,match) SELECT token,? FROM ranked_push_tokens WHERE user=?').run(id, member.user);
    }
  }

  private fillPlaytestMatches(now: number) {
    const queue = this.db.prepare('SELECT q.user,q.joined,coalesce(p.rating,0) AS rating FROM ranked_queue q LEFT JOIN ranked_profiles p ON p.user=q.user ORDER BY q.joined').all() as QueuedPlayer[];
    while (queue.length) {
      const first = queue.shift()!;
      if (now - first.joined < simulationValue(first.user, 23, 27) * 60_000) continue;
      const members = [first];
      for (let index = 0; index < queue.length && members.length < 3; index++) {
        if (members.every(member => !blocked(this.db, member.user, queue[index].user))) members.push(...queue.splice(index--, 1));
      }
      const seed = randomUUID();
      while (members.length < 3) members.push({ user: `simulation:${seed}:${members.length}`, joined: now, rating: 0 });
      this.startMatch(members, now);
    }
  }

  private simulatedMovements(match: MatchRow, user: string, now: number) {
    if (!simulatedPlayer(user)) return [];
    return Array.from({ length: simulationValue(user, 1, 4) }, (_, index) => {
      const seed = `${user}:${index}`;
      const at = match.starts + Math.floor((match.ends - match.starts) * simulationValue(seed, 18, 91) / 100);
      return { user, at, amount: simulationValue(seed + 'score', 2, 8) };
    }).filter(event => event.at <= now);
  }

  finalize() {
    const now = this.clock();
    // A search expires after 30 minutes so absent players cannot start a match days later.
    this.db.prepare('DELETE FROM ranked_queue WHERE joined<=?').run(now - 30 * 60 * 1000);
    if (this.playtest) { this.pair(); this.fillPlaytestMatches(now); }
    this.db.prepare("UPDATE ranked_matches SET status='review' WHERE status='active' AND ends<=?").run(now);
    const due = this.db.prepare("SELECT * FROM ranked_matches WHERE status='review' AND review_ends<=?").all(now) as MatchRow[];
    for (const match of due) {
      const disputed = !!this.db.prepare("SELECT 1 FROM ranked_evidence WHERE match=? AND status='disputed'").get(match.id);
      if (disputed) {
        this.db.prepare("UPDATE ranked_matches SET status='cancelled' WHERE id=?").run(match.id);
        continue;
      }
      this.db.prepare("UPDATE ranked_evidence SET status='accepted' WHERE match=? AND status='pending'").run(match.id);
      const members = this.members(match.id);
      const practice = members.some(member => simulatedPlayer(member.user));
      const scores = members.map(member => member.left ? -1 :
        simulatedPlayer(member.user) ? this.simulatedMovements(match, member.user, match.ends).reduce((sum, event) => sum + event.amount, 0) :
        (this.db.prepare("SELECT coalesce(sum(reward),0) AS n FROM ranked_evidence WHERE match=? AND user=? AND status='accepted'").get(match.id, member.user) as { n: number }).n);
      members.forEach((member, index) => {
        const delta = practice ? 0 : ratingChange(scores[index], scores.filter((_, other) => other !== index));
        const previous = this.rating(member.user), next = Math.max(0, previous + delta);
        if (this.db.prepare('SELECT 1 FROM accounts WHERE id=?').get(member.user)) this.db.prepare('INSERT INTO ranked_profiles VALUES(?,?) ON CONFLICT(user) DO UPDATE SET rating=excluded.rating').run(member.user, next);
        this.db.prepare('UPDATE ranked_members SET rank=?,change=? WHERE match=? AND user=?').run(scores.filter(score => score > scores[index]).length + 1, next - previous, match.id, member.user);
      });
      this.db.prepare("UPDATE ranked_matches SET status='finished' WHERE id=?").run(match.id);
      this.db.prepare('INSERT INTO ranked_result_notices(user,match,created_at) SELECT m.user,m.match,? FROM ranked_members m JOIN accounts a ON a.id=m.user WHERE m.match=?').run(now, match.id);
    }
    this.db.prepare('UPDATE ranked_evidence SET photo=NULL WHERE photo IS NOT NULL AND match IN (SELECT id FROM ranked_matches WHERE review_ends<=?)').run(now - PHOTO_RETENTION);
  }
  photo(user: string, id: unknown): EvidencePhoto {
    const evidence = this.evidence(id), match = this.match(evidence.match);
    const member = this.members(match.id).find(member => member.user === user);
    if (!member && !(evidence.status === 'disputed' && evidence.reviewer === user && evidence.claimed_until! > this.clock())) throw new ApiError('This photo is private.', 403);
    if (blocked(this.db, user, evidence.user) || this.db.prepare('SELECT 1 FROM safety_removed WHERE evidence=?').get(evidence.id)) throw new ApiError('This content is unavailable.', 410);
    if (!evidence.photo) throw new ApiError('This photo has expired.', 410);
    return { id: evidence.id, photo: evidence.photo, challenge: match.challenge, code: this.members(match.id).find(member => member.user === evidence.user)!.code, slot: evidence.slot, caption: evidence.caption, ...(evidence.reason ? { reason: evidence.reason } : {}) };
  }
  claim(user: string): EvidencePhoto | null {
    const now = this.clock();
    // A completed match adds friction to disposable reviewer accounts. Participants never review their own match.
    if (!this.db.prepare("SELECT 1 FROM ranked_members m JOIN ranked_matches r ON r.id=m.match WHERE m.user=? AND r.status='finished' AND m.left=0 LIMIT 1").get(user)) throw new ApiError('Independent reviews unlock after your first completed match.', 403);
    const evidence = this.db.prepare("SELECT e.* FROM ranked_evidence e JOIN ranked_matches r ON r.id=e.match WHERE e.photo IS NOT NULL AND NOT EXISTS(SELECT 1 FROM safety_removed x WHERE x.evidence=e.id) AND NOT EXISTS(SELECT 1 FROM safety_blocks b WHERE (b.user=? AND b.target=e.user) OR (b.target=? AND b.user=e.user)) AND e.status='disputed' AND r.status IN ('active','review') AND r.review_ends>? AND (e.reviewer=? OR e.claimed_until IS NULL OR e.claimed_until<=?) AND NOT EXISTS(SELECT 1 FROM ranked_members m WHERE m.match=e.match AND m.user=?) ORDER BY e.at LIMIT 1").get(user, user, now, user, now, user) as EvidenceRow | undefined;
    if (!evidence) return null;
    this.db.prepare('UPDATE ranked_evidence SET reviewer=?,claimed_until=? WHERE id=?').run(user, now + 10 * 60 * 1000, evidence.id);
    return this.photo(user, evidence.id);
  }
  deleteAccount(user: string) {
    this.db.prepare('DELETE FROM ranked_queue WHERE user=?').run(user);
    const matches = this.db.prepare("SELECT r.id FROM ranked_matches r JOIN ranked_members m ON m.match=r.id WHERE m.user=? AND r.status IN ('active','review')").all(user) as { id: string }[];
    for (const match of matches) this.db.prepare("UPDATE ranked_matches SET status='cancelled' WHERE id=?").run(match.id);
    this.db.prepare('DELETE FROM ranked_votes WHERE user=?').run(user);
    this.db.prepare('DELETE FROM ranked_evidence WHERE user=?').run(user);
    this.db.prepare('UPDATE ranked_evidence SET reviewer=NULL,claimed_until=NULL WHERE reviewer=?').run(user);
  }
}
