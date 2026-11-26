import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { normalizeUsername, validUsername } from '../src/domain/username';
import { validProfilePicture } from '../src/domain/profile-picture';
import { boundaryFor, activeRun, dateAt, emptyState, replay, RULES, startRun, touch, validDate, validPercent, type State } from '../src/domain/model';
import { communityPlacementPercent, rawCompetitiveState, sampleCoursePoints } from '../src/domain/competitive';
import { parseBackup } from '../src/data/validate';
import type { Community, CompetitiveSnapshot, CourseEffect, CourseEvent, Player } from '../src/domain/competitive';
import { RankedService } from './ranked';
import { SafetyService, blocked } from './safety';
import { CONTENT_POLICY } from '../src/domain/content-rules';
import { simulatedName, simulatedPlayer, simulationValue } from './playtest-opponents';

type Account = { id: string; name: string; username: string; salt: string; password: string; course: string };
type Personal = { state: State; linkedRun: string | null; initialized: boolean; blocked: string[]; effects: CourseEffect[] };
type Member = { user: string; joined: number; left: number | null; course: State | null; run: string | null; rank: number | null; placementPercent?: number; baseline?: number; testName?: string; deletedResult?: Pick<Player, 'value' | 'points'> };
type Round = Omit<Community, 'players'> & { members: Member[] };
export class ApiError extends Error { constructor(message: string, public status = 400) { super(message); } }
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const passwordHash = promisify(scrypt);
const text = (value: unknown, max = 100): string => { if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ApiError('Check the entered values.'); return value.trim(); };
function newCourse(run: string, at: number, value: number, zone: string): State {
  const state = emptyState(); state.zone = zone; state.lastSeen = at;
  state.runs.push({ id: run, start: at, zone, ended: null, rules: { ...RULES, initial: value } });
  return state;
}
function courseValue(state: State, at: number) { const run = state.runs.at(-1); return run ? replay(rawCompetitiveState(state), at)[run.id].value : 0; }
function points(state: State, at: number) { const run = state.runs.at(-1)!; return replay(rawCompetitiveState(state), at)[run.id].points; }

export class CompetitiveService {
  readonly db: DatabaseSync;
  readonly ranked: RankedService;
  readonly safety: SafetyService;
  constructor(path = ':memory:', readonly clock = Date.now, readonly playtest = false) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL, course TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS account_data(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, revision INTEGER NOT NULL, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS communities(id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS memberships(user TEXT NOT NULL, community TEXT NOT NULL, open INTEGER NOT NULL, PRIMARY KEY(user,community));
      CREATE UNIQUE INDEX IF NOT EXISTS one_open_membership ON memberships(user) WHERE open=1;
      CREATE TABLE IF NOT EXISTS events(user TEXT NOT NULL, id TEXT NOT NULL, receipt TEXT NOT NULL, PRIMARY KEY(user,id));
      CREATE TABLE IF NOT EXISTS commands(user TEXT NOT NULL, id TEXT NOT NULL, path TEXT NOT NULL, PRIMARY KEY(user,id));`);
    this.ranked = new RankedService(this.db, this.clock, this.playtest);
    this.safety = new SafetyService(this.db, this.clock);
    this.transaction(() => {
      const columns = this.db.prepare('PRAGMA table_info(accounts)').all() as { name: string }[];
      if (!columns.some(c => c.name === 'username')) this.db.exec('ALTER TABLE accounts ADD COLUMN username TEXT');
      this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS unique_username ON accounts(username COLLATE NOCASE)');
      // Additive migration: preserve account IDs, hashes, sessions and progress.
      const legacy = this.db.prepare('SELECT id,name FROM accounts WHERE username IS NULL ORDER BY rowid').all() as { id: string; name: string }[];
      for (const account of legacy) {
        let base = normalizeUsername(account.name).replace(/[^a-z0-9_]/g, '_').slice(0, 24);
        if (base.length < 3) base = `player_${base}`;
        let username = base, suffix = 1;
        while (this.db.prepare('SELECT id FROM accounts WHERE username=? COLLATE NOCASE').get(username)) {
          const ending = `_${suffix++}`; username = base.slice(0, 24 - ending.length) + ending;
        }
        this.db.prepare('UPDATE accounts SET username=? WHERE id=?').run(username, account.id);
      }
      const deleted = this.db.prepare('SELECT DISTINCT m.user FROM memberships m LEFT JOIN accounts a ON a.id=m.user WHERE a.id IS NULL').all() as { user: string }[];
      for (const { user } of deleted) this.eraseCommunityPlans(user);
    });
  }
  transaction<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = work(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  account(user: string) { const account = this.db.prepare('SELECT * FROM accounts WHERE id=?').get(user) as Account | undefined; if (!account) throw new ApiError('Please sign in again.', 401); return account; }
  personal(user: string): Personal { return JSON.parse(this.account(user).course); }
  savePersonal(user: string, personal: Personal) { this.db.prepare('UPDATE accounts SET course=? WHERE id=?').run(JSON.stringify(personal), user); }
  round(id: string): Round { const row = this.db.prepare('SELECT json FROM communities WHERE id=?').get(id) as { json: string } | undefined; if (!row) throw new ApiError('Community not found.', 404); return JSON.parse(row.json); }
  saveRound(round: Round) { this.db.prepare('INSERT INTO communities VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json').run(round.id, round.code, JSON.stringify(round)); }
  current(user: string): Round | null { const row = this.db.prepare('SELECT community FROM memberships WHERE user=? AND open=1').get(user) as { community: string } | undefined; return row ? this.round(row.community) : null; }
  async authenticate(input: Record<string, unknown>, register: boolean | 'auto'): Promise<ReturnType<CompetitiveService['session']>> {
    const username = typeof input.username === 'string' ? normalizeUsername(input.username) : '', password = typeof input.password === 'string' ? input.password : '';
    if (!validUsername(username)) throw new ApiError('Use 3–24 letters, numbers or underscores for your account name.');
    if (password.length < 5 || password.length > 50) throw new ApiError('Use a password with 5–50 characters.');
    let account = this.db.prepare('SELECT * FROM accounts WHERE username=? COLLATE NOCASE').get(username) as Account | undefined;
    const automatic = register === 'auto';
    register = automatic ? !account : register;
    if (register && password.length < 12) throw new ApiError('New accounts need a password with 12–50 characters.');
    const salt = register ? randomBytes(16).toString('hex') : account?.salt ?? 'missing-account-salt';
    const digest = (await passwordHash(password, salt, 64)) as Buffer;
    if (register) {
      const id = randomUUID();
      const personal: Personal = { state: emptyState(), linkedRun: null, initialized: false, blocked: [], effects: [] };
      try { this.db.prepare('INSERT INTO accounts(id,email,name,salt,password,course,username) VALUES(?,?,?,?,?,?,?)').run(id, `${id}@username.invalid`, username, salt, digest.toString('hex'), JSON.stringify(personal), username); }
      catch (error) {
        if (this.db.prepare('SELECT id FROM accounts WHERE username=? COLLATE NOCASE').get(username)) {
          // Another request may create the name while scrypt is running. Verify its password before issuing a session.
          if (automatic) return this.authenticate(input, false);
          throw new ApiError('This account name is already taken. Choose another one.', 409);
        }
        throw error;
      }
      account = this.account(id);
    } else if (!account || !timingSafeEqual(digest, Buffer.from(account.password, 'hex'))) throw new ApiError(account ? 'Name already taken. Password incorrect.' : 'Account name or password is incorrect.', 401);
    if (this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(account!.id)) throw new ApiError('This account is restricted. Contact support.', 403);
    return this.session(account!.id);
  }
  session(user: string) {
    const account = this.account(user), token = randomBytes(32).toString('hex');
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), user, this.clock() + 30 * 86400000);
    return { token, user: { id: user, name: account.name, username: account.username } };
  }
  user(token: string) { const row = this.db.prepare('SELECT user FROM sessions WHERE token=? AND expires>?').get(hash(token), this.clock()) as { user: string } | undefined; if (!row) throw new ApiError('Your session expired. Please sign in again.', 401); return row.user; }
  logout(token: string) { this.db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token)); }
  link(user: string, input: Record<string, unknown>) {
    const personal = this.personal(user);
    if (personal.initialized) throw new ApiError('This account already has a connected run. Existing server progress is preserved.', 409);
    const run = text(input.run), zone = text(input.zone);
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { throw new ApiError('Invalid planning time zone.'); }
    const value = input.value;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < .005 || value > 1e12) throw new ApiError('An active positive run is required.');
    if (!Array.isArray(input.completed) || input.completed.length > 100000) throw new ApiError('Invalid completion history.');
    let planning: State | undefined;
    if (input.planning !== undefined) {
      try { planning = parseBackup(JSON.stringify(input.planning)); }
      catch { throw new ApiError('Invalid daily plan.'); }
      if (planning.zone !== zone || !planning.runs.some(r => r.id === run)) throw new ApiError('Daily plan does not match the connected run.');
    }
    const blocked = input.completed.flatMap(c => { if (!c || typeof c !== 'object') throw new ApiError('Invalid completion history.'); const entry = c as Record<string, unknown>; return [text(entry.id), `${text(entry.item)}/${entry.kind === 'task' ? 'task' : text(entry.date)}${entry.quitOutcome ? '/' + text(entry.quitOutcome) : ''}`]; });
    personal.initialized = true; personal.linkedRun = run; personal.blocked = blocked;
    personal.state = newCourse(run, this.clock(), planning ? replay(rawCompetitiveState(planning), this.clock())[run].value : value, zone); this.savePersonal(user, personal);
    const saved = this.db.prepare('SELECT json FROM account_data WHERE user=?').get(user) as { json: string } | undefined;
    if (planning) this.syncDailyPlanning(user, planning);
    else if (saved) this.syncDailyPlanning(user, JSON.parse(saved.json));
  }
  // Private account sync supplies the daily plan; completion receipts and effects
  // remain server-owned. Community responses never expose these item details.
  syncDailyPlanning(user: string, source: State) {
    const personal = this.personal(user);
    const origin = source.runs.find(r => r.id === personal.linkedRun);
    if (!origin?.daily || origin.rules.version < 4 || source.zone !== personal.state.zone) return;
    const apply = (state: State) => {
      const run = state.runs.find(r => r.id === origin.id);
      if (!run || run.ended !== null) return;
      const curveFrom = run.daily?.curveFrom ?? origin.daily!.curveFrom;
      state.dayBoundaryFrom = source.dayBoundaryFrom;
      state.midnightFrom = source.midnightFrom;
      delete state.milestoneRewards;
      state.items = structuredClone(source.items); state.categories = structuredClone(source.categories); state.plans = [];
      run.rules.version = 4; run.daily = structuredClone(origin.daily!);
      // Remove milestone gains from the capital used for future daily budgets too.
      if (source.milestoneRewards?.length) {
        const rawRun = rawCompetitiveState(source).runs.find(candidate => candidate.id === origin.id)!;
        run.daily = structuredClone(rawRun.daily!);
      }
      if (curveFrom !== undefined) run.daily.curveFrom = Math.min(curveFrom, source.midnightFrom || Infinity);
      // Already completed tasks must not become fresh opportunities after linking.
      for (const c of source.completions) if (c.at < run.start && !state.completions.some(existing => existing.id === c.id)) state.completions.push({ ...c, run: c.run === origin.id ? run.id : null });
      state.lastSeen = Math.max(state.lastSeen, this.clock());
    };
    apply(personal.state); this.savePersonal(user, personal);
    const round = this.current(user), member = round?.members.find(m => m.user === user);
    if (round?.status === 'active' && member?.left === null && member.course && member.run === origin.id) { apply(member.course); this.saveRound(round); }
  }
  effect(user: string, round: Round, reason: 'placement' | 'leave', at: number, factor: number) {
    if (round.members.some(member => simulatedPlayer(member.user))) return;
    if (round.testing) return;
    const personal = this.personal(user); touch(personal.state, at, false);
    const run = activeRun(personal.state);
    const id = `${round.id}:${user}:${reason}`;
    if (personal.effects.some(e => e.id === id)) return;
    const effect: CourseEffect = { id, run: run?.id ?? personal.linkedRun ?? '', at, factor, reason, amount: run ? courseValue(personal.state, at) * (factor - 1) : 0 };
    personal.effects.push(effect);
    if (run) { (run.effects ??= []).push(effect); touch(personal.state, at, false); }
    this.savePersonal(user, personal);
  }
  finalize() {
    this.safety.finalize();
    this.db.prepare('DELETE FROM sessions WHERE expires<=?').run(this.clock());
    this.ranked.finalize();
    const now = this.clock();
    for (const row of this.db.prepare('SELECT json FROM communities').all() as { json: string }[]) {
      const round: Round = JSON.parse(row.json);
      if (this.playtest && !round.testing) this.fillPlaytestCommunity(round, now);
      if (round.status !== 'active') continue;
      if (round.members.filter(m => m.left === null).length < 2) round.endsAt = Math.min(round.endsAt!, now);
      if (round.endsAt! > now) continue;
      const ranked = round.members.filter(m => m.left === null).map(m => ({ member: m, ratio: courseValue(m.course!, round.endsAt!) / m.baseline! })).sort((a, b) => b.ratio - a.ratio);
      if (ranked.length >= 2) ranked.forEach((entry) => { entry.member.rank = ranked.findIndex(p => p.ratio === entry.ratio) + 1; });
      for (const { member } of ranked) {
        if (member.rank === null) continue;
        const tied = ranked.filter(entry => entry.member.rank === member.rank).length;
        const percent = communityPlacementPercent(member.rank, tied, ranked.length);
        member.placementPercent = percent;
        if (percent) this.effect(member.user, round, 'placement', round.endsAt!, (100 + percent) / 100);
      }
      round.status = 'finished'; this.saveRound(round);
      this.db.prepare('UPDATE memberships SET open=0 WHERE community=?').run(round.id);
    }
  }

  private fillPlaytestCommunity(round: Round, now: number) {
    if (round.status === 'lobby' && round.members.length === 1 &&
        now - round.members[0].joined >= simulationValue(round.id, 22, 27) * 60_000) {
      const user = `simulation:${round.id}:0`;
      round.members.push({ user, joined: now, left: null, course: null, run: null, rank: null, testName: simulatedName(user) });
      this.saveRound(round);
    }
    if (round.status !== 'active') return;
    for (const member of round.members) {
      if (!simulatedPlayer(member.user) || !member.course || !member.run) continue;
      const days = Math.min(round.duration, Math.floor((Math.min(now, round.endsAt!) - round.startsAt!) / 86_400_000) + 1);
      let updated = false;
      for (let day = 0; day < days; day++) {
        const id = `${member.user}:${day}`;
        const hours = simulationValue(id, 5, 20);
        const at = round.startsAt! + day * 86_400_000 + hours * 3600_000;
        if (at > now || at >= round.endsAt! || simulationValue(id + 'skip', 0, 4) === 0 ||
            member.course.completions.some(completion => completion.id === id)) continue;
        member.course.completions.push({ id, item: id, kind: 'task', reward: simulationValue(id + 'reward', 4, 12),
          rewardUnit: 'percent', run: member.run, at, date: dateAt(at, member.course.zone, boundaryFor(member.course)), undone: null });
        updated = true;
      }
      if (updated) this.saveRound(round);
    }
  }
  view(round: Round, now: number, viewer?: string): Community {
    const players: Player[] = round.members.map((member, styleIndex) => {
      const hidden = (viewer && blocked(this.db, viewer, member.user)) || this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(member.user);
      const profile = hidden ? { name: 'Blocked player' } : this.db.prepare("SELECT a.name,json_extract(d.json,'$.profilePicture') AS profilePicture,json_extract(d.json,'$.title') AS title FROM accounts a LEFT JOIN account_data d ON d.user=a.id WHERE a.id=?").get(member.user) as { name: string; title?: string; profilePicture?: string } | undefined;
      const until = Math.min(now, member.left ?? Infinity, round.endsAt ?? Infinity);
      const baseline = member.baseline ?? 100;
      // Old test rounds may contain a leave effect. Results exclude this round's placement effects.
      const course = member.course && { ...member.course, runs: member.course.runs.map(run => ({ ...run, effects: run.effects?.filter(effect => !effect.id.startsWith(`${round.id}:`)) })) };
      const value = course ? courseValue(course, until) : member.deletedResult?.value ?? 0;
      const raw = course && round.startsAt !== null ? [{ at: round.startsAt, value: baseline }, ...points(course, until).filter(p => p.at >= round.startsAt!)] : [];
      const sampled = course ? sampleCoursePoints(raw) : member.deletedResult?.points ?? [];
      return { id: member.user, rating: this.ranked.rating(member.user), styleIndex, name: profile?.name ?? (round.testing || simulatedPlayer(member.user) ? member.testName : undefined) ?? 'Deleted account', ...(profile?.title ? { title: profile.title } : {}), ...(validProfilePicture(profile?.profilePicture) ? { profilePicture: profile.profilePicture } : {}), left: member.left !== null, placementPercent: member.placementPercent, value, index: value / baseline * 100, progress: (value / baseline - 1) * 100, rank: member.left !== null && round.startsAt !== null ? member.rank ?? round.members.filter(other => other.left === null || other.left > member.left!).length + 1 : member.rank, points: sampled.map(p => ({ ...p, index: p.value / baseline * 100 })) };
    }).sort((a, b) => Number(a.left) - Number(b.left) || b.progress - a.progress);
    if (round.status === 'active') players.forEach(p => { if (!p.left) p.rank = players.filter(v => !v.left && v.progress > p.progress).length + 1; });
    const { members: _, ...details } = round;
    if ((viewer && blocked(this.db, viewer, round.creator)) || this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(round.creator)) details.name = 'Hidden community';
    return { ...details, players };
  }
  snapshot(user: string): CompetitiveSnapshot {
    const now = this.clock(), account = this.account(user), personal = this.personal(user), current = this.current(user);
    const history = (this.db.prepare('SELECT community FROM memberships WHERE user=? AND open=0 ORDER BY rowid DESC LIMIT 20').all(user) as { community: string }[]).map(row => { const { members: _, ...round } = this.round(row.community); if (blocked(this.db, user, round.creator) || this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(round.creator)) round.name = 'Hidden community'; return { ...round, players: [] }; });
    const profile = this.db.prepare("SELECT json_extract(json,'$.title') AS title FROM account_data WHERE user=?").get(user) as { title?: string } | undefined;
    return { user: { id: user, name: account.name, username: account.username, rating: this.ranked.rating(user), ...(profile?.title ? { title: profile.title } : {}) }, serverTime: now, contentRules: { policy: CONTENT_POLICY, accepted: this.safety.accepted(user) }, community: current ? this.view(current, now, user) : null, history, latestResult: !current && history[0]?.status === 'finished' ? this.result(user, history[0].id) : null, effects: personal.effects, linkedRun: personal.linkedRun, personalValue: personal.initialized ? courseValue(personal.state, now) : null };
  }
  result(user: string, community: unknown): Community {
    const round = this.round(text(community));
    if (!round.members.some(m => m.user === user)) throw new ApiError('You are not a member.', 403);
    return this.view(round, this.clock(), user);
  }
  command(user: string, path: string, input: Record<string, unknown>) {
    const id = text(input.requestId);
    const prior = this.db.prepare('SELECT path FROM commands WHERE user=? AND id=?').get(user, id) as { path: string } | undefined;
    if (prior) { if (prior.path !== path) throw new ApiError('Request identity was already used.', 409); return; }
    const now = this.clock();
    if ((path === '/create' || path === '/join') && !this.personal(user).initialized && input.runOffer) {
      if (typeof input.runOffer !== 'object' || Array.isArray(input.runOffer)) throw new ApiError('Invalid account run.');
      this.link(user, input.runOffer as Record<string, unknown>);
    }
    if (path === '/link') this.link(user, input);
    else if (path === '/create') {
      if (this.current(user)) throw new ApiError('Leave your current community first.', 409);
      const name = text(input.name, 40), duration = Number(input.duration);
      if (!Number.isInteger(duration) || duration < 1 || duration > 30) throw new ApiError('Choose a duration from 1 to 30 days.');
      const newCode = () => randomInt(36 ** 6).toString(36).padStart(6, '0').toUpperCase();
      const round: Round = { id: randomUUID(), name, duration, code: newCode(), creator: user, status: 'lobby', startsAt: null, endsAt: null, members: [{ user, joined: now, left: null, course: null, run: null, rank: null }] };
      while (this.db.prepare('SELECT id FROM communities WHERE code=?').get(round.code)) round.code = newCode();
      this.saveRound(round); this.db.prepare('INSERT INTO memberships VALUES(?,?,1)').run(user, round.id);
    } else if (path === '/join') {
      if (this.current(user)) throw new ApiError('You already belong to a community.', 409);
      const round = this.byCode(input.code);
      if (round.testing) throw new ApiError('Test communities are private. Create your own from Developer tools.', 403);
      if (round.status !== 'lobby') throw new ApiError('This round has already started or closed.', 409);
      if (this.playtest) round.members = round.members.filter(member => !simulatedPlayer(member.user));
      if (round.members.some(m => m.user === user)) throw new ApiError('You cannot rejoin this round.', 409);
      if (round.members.length >= 20) throw new ApiError('This community is full (20 players).', 409);
      if (round.members.some(member => blocked(this.db, user, member.user))) throw new ApiError('This community is unavailable because of a player block.', 403);
      round.members.push({ user, joined: now, left: null, course: null, run: null, rank: null });
      this.saveRound(round); this.db.prepare('INSERT INTO memberships VALUES(?,?,1)').run(user, round.id);
    } else if (path === '/start' || path === '/leave') {
      const round = this.round(text(input.community));
      const member = round.members.find(m => m.user === user);
      if (!member) throw new ApiError('You are not a member.', 403);
      if (path === '/start') {
        if (round.creator !== user) throw new ApiError('Only the creator can start this round.', 403);
        if (round.status !== 'lobby') throw new ApiError('This lobby is no longer open.', 409);
        const members = round.members.filter(m => m.left === null);
        if (members.length < 2) throw new ApiError('At least two players are required.');
        for (const m of members) {
          if (round.testing || simulatedPlayer(m.user)) {
            const course = emptyState(); course.zone = 'UTC'; startRun(course, now);
            m.course = course; m.run = activeRun(course)!.id; m.baseline = 100;
            continue;
          }
          const personal = this.personal(m.user); touch(personal.state, now, false); this.savePersonal(m.user, personal);
          const value = courseValue(personal.state, now);
          if (!activeRun(personal.state) || value <= 0) throw new ApiError('Every player needs a connected active run.');
          m.course = JSON.parse(JSON.stringify(personal.state)); m.baseline = value; m.run = personal.linkedRun;
        }
        round.startsAt = now; round.endsAt = now + round.duration * 86400000; round.status = 'active';
      } else {
        if (member.left !== null || round.status === 'finished' || round.status === 'cancelled') return;
        if (round.status === 'active') member.rank = round.members.filter(other => other.left === null).length;
        member.left = now;
        if (round.status === 'lobby' && round.creator === user) { round.status = 'cancelled'; this.db.prepare('UPDATE memberships SET open=0 WHERE community=?').run(round.id); }
        else { this.db.prepare('UPDATE memberships SET open=0 WHERE user=? AND community=?').run(user, round.id); if (round.status === 'active') this.effect(user, round, 'leave', now, .9); }
      }
      this.saveRound(round);
      if (round.status === 'active' && round.members.filter(m => m.left === null).length < 2) this.finalize();
    } else throw new ApiError('Unknown action.', 404);
    this.db.prepare('INSERT INTO commands VALUES(?,?,?)').run(user, id, path);
  }
  byCode(code: unknown): Round {
    const normalized = text(code).replace(/\s/g, '').toUpperCase();
    const row = this.db.prepare('SELECT id FROM communities WHERE code=?').get(normalized) as { id: string } | undefined;
    if (!row) throw new ApiError('No community matches this code.', 404); return this.round(row.id);
  }
  preview(code: unknown, viewer?: string) { const round = this.byCode(code); if (this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(round.creator) || (viewer && round.members.some(member => blocked(this.db, viewer, member.user)))) throw new ApiError('This community is unavailable.', 403); if (round.status !== 'lobby') throw new ApiError('This round has already started or closed.', 409); return { name: round.name, duration: round.duration, count: round.members.filter(m => m.left === null).length, code: round.code }; }
  event(user: string, event: CourseEvent): string | null {
    const personal = this.personal(user), now = this.clock();
    if (!personal.initialized) return 'Connect a run before syncing progress.';
    if (!event || !['run', 'complete', 'undo'].includes(event.type) || typeof event.run !== 'string' || event.run.length > 100 || !Number.isFinite(event.at) || !Number.isFinite(event.recordedAt) || event.at > now + 300000 || event.recordedAt > now + 300000 || event.at > event.recordedAt) return 'Invalid event timestamp or identity.';
    if (event.community !== null && (typeof event.community !== 'string' || event.community.length > 100)) return 'Invalid community identity.';
    const round = event.community ? this.round(event.community) : this.current(user);
    const member = round?.members.find(m => m.user === user);
    if (event.community && (!member || member.left !== null || round!.status !== 'active' || now >= round!.endsAt!)) return 'This round is closed. Your local completion is preserved.';
    const state = personal.state;
    if (event.type === 'run') {
      touch(state, now, false);
      if (activeRun(state) || event.at < (state.runs.at(-1)?.ended ?? Infinity)) return 'The server run is still active. Existing server progress is preserved.';
      if (state.runs.some(r => r.id === event.run)) return 'Run identity was already used.';
      state.runs.push({ id: event.run, start: Math.min(now, event.at), zone: state.zone, ended: null, rules: { ...RULES } }); personal.linkedRun = event.run;
    } else {
      if (typeof event.completion !== 'string' || event.completion.length > 100 || typeof event.item !== 'string' || event.item.length > 100 || !['habit', 'task', 'quit'].includes(event.kind) || !validDate(event.date) || !(event.kind === 'quit' ? typeof event.reward === 'number' && validPercent(Math.abs(event.reward)) && (event.quitOutcome === undefined || ['relapse', 'milestone'].includes(event.quitOutcome)) && (event.quitOutcome !== 'relapse' || event.reward <= 0) && (event.quitOutcome !== 'milestone' || event.reward >= 0) : event.quitOutcome === undefined && [5, 12, 20].includes(event.reward))) return 'Invalid action details.';
      const run = state.runs.find(r => r.id === event.run);
      if (!run || event.at < run.start || event.run !== personal.linkedRun) return 'This event predates the connected run.';
      if (event.type === 'complete' && dateAt(event.at, state.zone, boundaryFor(state)) !== event.date) return 'Completion date does not match its timestamp.';
      const existing = state.completions.find(c => c.id === event.completion);
      const key = `${event.item}/${event.kind === 'task' ? 'task' : event.date}${event.quitOutcome ? '/' + event.quitOutcome : ''}`;
      if (event.type === 'complete') {
        if (existing || personal.blocked.includes(event.completion) || personal.blocked.includes(key) || state.completions.some(c => !c.undone && c.item === event.item && (event.kind === 'task' ? c.kind === 'task' : c.date === event.date && c.quitOutcome === event.quitOutcome))) return 'This action was already counted.';
        state.completions.push({ id: event.completion, item: event.item, kind: event.kind, date: event.date, at: Math.min(now, event.at), run: event.run, undone: null, reward: event.reward, rewardUnit: 'percent', ...(event.quitOutcome ? { quitOutcome: event.quitOutcome } : {}) });
      } else {
        if (!existing || existing.item !== event.item || existing.run !== event.run || event.at < existing.at) return 'The original completion could not be found.';
        existing.undone ??= Math.min(now, event.at);
      }
      if (round?.status === 'active' && member && member.left === null && member.course && member.run === event.run && event.at >= round.startsAt! && event.at < round.endsAt!) {
        if (event.type === 'complete') member.course.completions.push({ ...state.completions.at(-1)! });
        else { const c = member.course.completions.find(c => c.id === event.completion); if (c && c.at >= round.startsAt!) c.undone = Math.min(now, event.at); }
        touch(member.course, now, false); this.saveRound(round);
      }
    }
    touch(state, now, false); this.savePersonal(user, personal); return null;
  }
  sync(user: string, input: unknown, planning?: unknown) {
    if (!Array.isArray(input) || input.length > 100) throw new ApiError('Sync up to 100 events at a time.');
    let source: State | undefined;
    if (planning !== undefined) {
      try { source = parseBackup(JSON.stringify(planning)); }
      catch { throw new ApiError('Invalid daily plan.'); }
      const canonical = this.personal(user).state.dayBoundaryFrom;
      if (canonical !== undefined && canonical !== source.dayBoundaryFrom && canonical !== 0) throw new ApiError('Refresh account data before syncing daily plans.', 409);
      const midnight = this.personal(user).state.midnightFrom;
      if (midnight !== undefined && midnight !== source.midnightFrom && midnight !== 0) throw new ApiError('Refresh account data before syncing daily plans.', 409);
      this.syncDailyPlanning(user, source);
    }
    const receipts: { id: string; error: string | null }[] = [];
    for (const event of input) {
      const id = text(event?.id, 120);
      const prior = this.db.prepare('SELECT receipt FROM events WHERE user=? AND id=?').get(user, id) as { receipt: string } | undefined;
      if (prior) { receipts.push(JSON.parse(prior.receipt)); continue; }
      let error: string | null;
      try { error = this.event(user, event); } catch (e) { if (!(e instanceof ApiError)) throw e; error = e.message; }
      if (source && error === null && event.type === 'run') this.syncDailyPlanning(user, source);
      const receipt = { id, error }; receipts.push(receipt);
      this.db.prepare('INSERT INTO events VALUES(?,?,?)').run(user, id, JSON.stringify(receipt));
    }
    return receipts;
  }
  private eraseCommunityPlans(user: string) {
    // Community snapshots also contain private plans. Retain only the public
    // numerical result when deleting an account, including in finished rounds.
    const communities = this.db.prepare('SELECT c.json FROM communities c JOIN memberships m ON m.community=c.id WHERE m.user=?').all(user) as { json: string }[];
    for (const row of communities) {
      const archived: Round = JSON.parse(row.json);
      const member = archived.members.find(member => member.user === user);
      if (!member?.course || member.testName) continue;
      const player = this.view(archived, this.clock()).players.find(player => player.id === user)!;
      member.deletedResult = { value: player.value, points: player.points };
      member.course = null; member.run = null;
      this.saveRound(archived);
    }
  }
  deleteAccount(user: string) {
    this.ranked.deleteAccount(user);
    const round = this.current(user);
    if (round) this.command(user, '/leave', { requestId: randomUUID(), community: round.id });
    const effects = this.personal(user).effects;
    this.eraseCommunityPlans(user);
    this.db.prepare('DELETE FROM accounts WHERE id=?').run(user);
    this.db.prepare('DELETE FROM events WHERE user=?').run(user);
    this.db.prepare('DELETE FROM commands WHERE user=?').run(user);
    return { effects };
  }
}
