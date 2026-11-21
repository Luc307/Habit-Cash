import { habitBoost, type MilestoneClaim } from './milestone-rewards';
import { automaticLossPercent } from './auto-loss';
import type { CompetitiveLocal } from './competitive';
import type { PersonalGoal } from './personal-stock-goal';
export const AXES = ['Mind', 'Body', 'Focus', 'Craft', 'Life'] as const;
export type Axis = typeof AXES[number];
export type Category = { id: string; name: string; versions: { from: string; axis: Axis }[] };
export type Item = { id: string; kind: 'habit' | 'task' | 'quit'; title: string; created: number; deleted?: boolean; due: string | null; versions: { from: string; days: number[]; category: string; archived: boolean; kind?: 'habit' | 'task' | 'quit'; reward?: number; penalty?: number; quitDays?: number; quitFrom?: string; color?: string; due?: string | null }[] };
export type Plan = { date: string; zone: string; start: number; end: number; entries: { item: string; category: string; axis: Axis }[] };
export type RunRules = { version: number; initial: number; hourly: number; gain: number; cap: number };
export const RULES: RunRules = { version: 4, initial: 100, hourly: .01, gain: 5, cap: 0 };
export type DailyRevision = { at: number; until?: number; taskDatesApplied?: true; rewards: { item: string; percent: number }[] };
export type DailyBudget = { date: string; start: number; end: number; settledAt?: number; base: number; revisions: DailyRevision[] };
export type Run = { id: string; start: number; zone: string; rules: RunRules; upgradedAt?: number; daily?: { from: number; curveFrom?: number; movementFrom?: number; smoothFrom?: number; days: DailyBudget[]; excluded?: string[] }; ended: number | null; effects?: { id: string; at: number; factor: number }[] };
export type Completion = { id: string; item: string; date: string; at: number; run: string | null; undone: number | null; kind?: 'habit' | 'task' | 'quit'; reward?: number; rewardUnit?: 'percent'; quitOutcome?: 'relapse' | 'milestone'; recordedAt?: number };
export type State = { personalGoal?: PersonalGoal; celebrationDay?: string; introFunding?: 'ads' | 'one-time'; tourCompleted?: boolean; dayBoundaryFrom?: number; midnightFrom?: number; introDay?: string; introClosedAt?: number; introPending?: boolean; profilePicture?: string; title?: string; chartTheme?: number; milestoneRewards?: MilestoneClaim[]; cloud?: import('./account').AccountSync; competitive?: CompetitiveLocal; schema: 1; lastSeen: number; zone: string; onboarded: boolean; categories: Category[]; items: Item[]; plans: Plan[]; runs: Run[]; completions: Completion[]; preferences: { appearance?: 'light' | 'dark'; habit: string | null; run: string | null; days: 1 | 7 | 30 | 90; zero: boolean; habits: boolean; tasks: boolean; quits?: boolean; category: string; categoryColors?: Record<string, string>; sounds?: boolean; haptics?: boolean } };
export const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
export function emptyState(): State {
  return { dayBoundaryFrom: 0, midnightFrom: 0, schema: 1, lastSeen: 0, zone: '', onboarded: false, categories: ['Mind', 'Body', 'Craft', 'Life'].map((axis, i) => ({ id: axis.toLowerCase(), name: ['Intelligence', 'Strength', 'Focus', 'Discipline'][i], versions: [{ from: '0001-01-01', axis: axis as Axis }] })), items: [], plans: [], runs: [], completions: [], preferences: { habit: null, run: null, days: 7, zero: false, habits: true, tasks: true, category: 'all' } };
}
const formatters = new Map<string, Intl.DateTimeFormat>();
export type DayBoundary = number | { fourFrom: number; midnightFrom: number };
export function boundaryFor(state: State): DayBoundary { return state.midnightFrom === undefined ? state.dayBoundaryFrom ?? Infinity : { fourFrom: state.dayBoundaryFrom ?? Infinity, midnightFrom: state.midnightFrom }; }
export function dateAt(at: number, zone: string, boundaryFrom: DayBoundary = Infinity): string {
  let f = formatters.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }); formatters.set(zone, f); }
  const parts = f.formatToParts(at);
  const date = ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)!.value).join('-');
  const fourFrom = typeof boundaryFrom === 'number' ? boundaryFrom : boundaryFrom.fourFrom;
  const midnightFrom = typeof boundaryFrom === 'number' ? Infinity : boundaryFrom.midnightFrom;
  return at >= fourFrom && at < midnightFrom && Number(parts.find(p => p.type === 'hour')!.value) < 4 ? addDays(date, -1) : date;
}
export const addDays = (date: string, count: number) => new Date(Date.parse(`${date}T12:00:00Z`) + count * 86400000).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(`${date}T12:00:00Z`)) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date;
const boundaries = new Map<string, number>();
export function dayStart(date: string, zone: string, boundaryFrom: DayBoundary = Infinity): number {
  const key = `${zone}/${date}/${JSON.stringify(boundaryFrom)}`, cached = boundaries.get(key);
  if (cached !== undefined) return cached;
  let low = Date.parse(`${date}T00:00:00Z`) - 36 * 3600000;
  let high = low + 72 * 3600000;
  while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (dateAt(mid, zone, boundaryFrom) < date) low = mid; else high = mid; }
  if (boundaries.size > 10000) boundaries.clear();
  boundaries.set(key, high); return high;
}
export function versionAt<T extends { from: string }>(versions: T[], date: string): T | undefined { return versions.filter(v => v.from <= date).at(-1); }
export function dueAt(item: Item, date: string) { const v = versionAt(item.versions, date); return v?.due !== undefined ? v.due : item.due; }
export function taskExpired(state: State, item: Item, now: number) {
  if (item.kind !== 'task') return false;
  const completion = state.completions.find(c => c.item === item.id && !c.undone && (c.kind ?? item.kind) === 'task');
  return !!completion && now >= (completion.recordedAt ?? completion.at) + 5 * 60_000
    && dateAt(now, state.zone, boundaryFor(state)) > completion.date;
}
export function planFor(state: State, date: string): Plan {
  const stored = state.plans.find(p => p.date === date);
  if (stored) return stored;
  const zone = state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  return { date, zone, start: dayStart(date, zone, boundaryFor(state)), end: dayStart(addDays(date, 1), zone, boundaryFor(state)), entries: state.items.flatMap(item => {
    const v = versionAt(item.versions, date);
    if ((item.deleted && date >= dateAt(state.lastSeen, zone, boundaryFor(state))) || !v || (v.kind ?? item.kind) === 'task' || v.archived || ((v.kind ?? item.kind) === 'habit' && !v.days.includes(weekday(date)))) return [];
    const category = state.categories.find(c => c.id === v.category)!;
    return [{ item: item.id, category: category.id, axis: versionAt(category.versions, date)!.axis }];
  }) };
}
export const validPercent = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;

// Quit records from the first release remain historical successes. Only explicit
// relapse records reset clean days; enabling the new rules never backdates rewards.
function quitMilestones(state: State, item: Item, today: string) {
  const milestones: { date: string; reward: number }[] = [];
  const start = item.versions.find(v => v.quitFrom)?.quitFrom;
  let clean = 0;
  if (!start) return { clean, milestones };
  const relapses = new Set(state.completions.filter(c => c.item === item.id && !c.undone && c.quitOutcome === 'relapse').map(c => c.date));
  for (let date = start; date < today; date = addDays(date, 1)) {
    const v = versionAt(item.versions, date);
    if (!v || (v.kind ?? item.kind) !== 'quit' || !v.quitFrom || date < v.quitFrom || v.archived) { clean = 0; continue; }
    if (relapses.has(date)) { clean = 0; continue; }
    clean++;
    if (clean % (v.quitDays ?? 7) === 0) milestones.push({ date, reward: v.reward ?? 5 });
  }
  if (relapses.has(today)) clean = 0;
  return { clean, milestones };
}
export function quitFinishDate(item: Item, state: State): string | null {
  const version = item.versions.at(-1);
  if (item.kind !== 'quit' || item.deleted || version?.archived || !version?.quitFrom) return null;
  const lastRelapse = state.completions.filter(c => c.item === item.id && !c.undone && c.quitOutcome === 'relapse' && c.date >= version.quitFrom!).reduce<string | null>((last, c) => !last || c.date > last ? c.date : last, null);
  const start = lastRelapse ? addDays(lastRelapse, 1) : version.quitFrom;
  return addDays(start, (version.quitDays ?? 7) - 1);
}
export function quitCleanDays(state: State, item: Item, today: string) { return quitMilestones(state, item, today).clean; }
function reconcileQuitMilestones(state: State, now: number) {
  const today = dateAt(now, state.zone, boundaryFor(state));
  for (const item of state.items) {
    if (!item.versions.some(v => v.quitFrom)) continue;
    const expected = quitMilestones(state, item, today).milestones;
    const active = state.completions.filter(c => c.item === item.id && c.quitOutcome === 'milestone' && !c.undone);
    for (const c of active) if (!expected.some(m => m.date === c.date && m.reward === c.reward)) c.undone = now;
    for (const m of expected) {
      if (active.some(c => !c.undone && c.date === m.date && c.reward === m.reward)) continue;
      const at = dayStart(addDays(m.date, 1), state.zone, boundaryFor(state)) - 1;
      const run = state.runs.find(r => r.start <= at && (r.ended === null || at < r.ended));
      state.completions.push({ id: id(), item: item.id, kind: 'quit', quitOutcome: 'milestone', date: m.date, at, run: run?.id ?? null, undone: null, reward: m.reward, rewardUnit: 'percent' });
    }
  }
}
export type RunResult = { value: number; ended: number | null; loss: number; gains: Record<string, number>; points: { at: number; value: number }[] };
function taskCountsForLoss(item: Item, date: string) {
  const due = dueAt(item, date);
  return due === null || due <= date;
}
function correctTaskDates(state: State, date: string, revision: DailyRevision): DailyRevision {
  if (revision.taskDatesApplied) return revision;
  return { ...revision, taskDatesApplied: true, rewards: revision.rewards.filter(reward => {
    const item = state.items.find(item => item.id === reward.item);
    return !item || (versionAt(item.versions, date)?.kind ?? item.kind) !== 'task' || taskCountsForLoss(item, date);
  }) };
}
function dailyRewards(state: State, run: Run, date: string, at: number): DailyRevision['rewards'] {
  return state.items.flatMap(item => {
    const completed = state.completions.find(c => c.item === item.id && c.date === date && !c.undone && !c.quitOutcome && (c.kind ?? item.kind) !== 'quit');
    if (completed) return completed.run === run.id && completed.at >= run.daily!.from && !run.daily!.excluded?.includes(completed.id) && ((completed.kind ?? item.kind) !== 'task' || taskCountsForLoss(item, date)) ? [{ item: item.id, percent: completed.reward ?? 5 }] : [];
    const v = versionAt(item.versions, date), kind = v?.kind ?? item.kind;
    if (!v || item.created > at || item.deleted || v.archived || kind === 'quit') return [];
    if (kind === 'habit' && !v.days.includes(weekday(date))) return [];
    if (kind === 'task' && (!taskCountsForLoss(item, date) || state.completions.some(c => c.item === item.id && !c.undone && (c.kind ?? item.kind) === 'task' && c.date < date))) return [];
    return [{ item: item.id, percent: v.reward ?? 5 }];
  });
}
function budgetFor(state: State, run: Run, date: string, base: number): DailyBudget {
  const start = Math.max(dayStart(date, run.zone, boundaryFor(state)), run.daily!.from), end = dayStart(addDays(date, 1), run.zone, boundaryFor(state));
  const stored = run.daily!.days.find(d => d.date === date);
  const tasks = state.completions.filter(c => c.date < date && (c.kind ?? state.items.find(item => item.id === c.item)?.kind) === 'task');
  const completedEarlier = new Set(tasks.filter(c => {
    const item = state.items.find(item => item.id === c.item);
    return !c.undone && item && (versionAt(item.versions, date)?.kind ?? item.kind) === 'task';
  }).map(c => c.item));
  const rewardsFor = (revision: DailyRevision) => {
    const rewards = revision.rewards.filter(reward => !completedEarlier.has(reward.item));
    for (const completion of tasks) {
      if (completion.undone === null || completion.undone <= revision.at || completedEarlier.has(completion.item) || rewards.some(reward => reward.item === completion.item)) continue;
      const item = state.items.find(item => item.id === completion.item), version = item && versionAt(item.versions, date);
      if (!item || item.deleted || item.created > revision.at || !version || version.archived || (version.kind ?? item.kind) !== 'task' || (completion.kind ?? item.kind) !== 'task' || !taskCountsForLoss(item, date)) continue;
      rewards.push({ item: item.id, percent: version.reward ?? completion.reward ?? 5 });
    }
    return rewards;
  };
  // The first budget may start at an upgrade/link boundary. Later capital must
  // follow replay, including corrections to earlier completions and effects.
  return stored ? { ...stored, base: start === run.daily!.from || stored.start <= run.start && run.start < stored.end ? stored.base : base, revisions: stored.revisions.map(revision => {
    const corrected = correctTaskDates(state, date, revision);
    return { ...corrected, rewards: rewardsFor(corrected) };
  }) } : { date, start, end, base, revisions: [{ at: start, taskDatesApplied: true, rewards: dailyRewards(state, run, date, start) }] };
}
// Correlated hour-scale swings replace independent ten-minute shocks.
// The envelope vanishes at both ends, keeping the exact daily budget.
export function dailyMovement(seed: string, fraction: number, duration: number) {
  const f = Math.max(0, Math.min(1, fraction));
  if (f === 0 || f === 1) return f;
  const wave = (interval: number, layer: string) => {
    const position = f * Math.max(2, duration / interval), index = Math.floor(position), t = position - index;
    const random = (node: number) => {
      let hash = 2166136261;
      for (const char of `${seed}/${layer}/${node}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
      hash = Math.imul(hash ^ hash >>> 16, 0x85ebca6b);
      hash = Math.imul(hash ^ hash >>> 13, 0xc2b2ae35);
      return ((hash ^ hash >>> 16) >>> 0) / 4294967295 - .5;
    };
    const eased = t * t * t * (t * (t * 6 - 15) + 10);
    return random(index) * (1 - eased) + random(index + 1) * eased;
  };
  const phase = wave(12 * 3600000, 'phase') * Math.PI * 2;
  const cycles = Math.max(.5, duration / (5 * 3600000));
  const swing = Math.sin(f * Math.PI * 2 * cycles + phase) * .04;
  return f + Math.sin(Math.PI * f) * (wave(4 * 3600000, 'drift') * .09 + wave(2 * 3600000, 'swing') * .015 + swing);
}
function dailyLoss(day: DailyBudget, run: Run, to: number) {
  let applied = 0;
  for (let i = 0; i < day.revisions.length; i++) {
    const revision = day.revisions[i];
    if (to <= revision.at) break;
    const horizon = revision.until ?? (day.settledAt !== undefined && revision.at < day.settledAt ? day.settledAt : day.end);
    const end = Math.min(day.revisions[i + 1]?.at ?? horizon, horizon);
    const rewards = revision.rewards.reduce((sum, reward) => sum + reward.percent, 0);
    const percent = day.start >= (run.daily?.curveFrom ?? Infinity) ? automaticLossPercent(rewards) : Math.max(5, rewards - 15);
    const target = day.base * percent / 100;
    // Each edit reschedules only what remains. Earlier points stay unchanged.
    if (target !== applied) applied += (target - applied) * dailyMovement(`${run.id}/${day.date}/${revision.at}`, (Math.min(to, end) - revision.at) / (horizon - revision.at), horizon - revision.at);
    if (to <= end) break;
  }
  return applied;
}
function syncDailyBudgets(state: State, now: number) {
  for (const run of state.runs) {
    if (!run.daily || run.rules.version < 4 || run.ended !== null) continue;
    const today = dateAt(now, run.zone, boundaryFor(state));
    const first = run.daily.days.at(-1)?.date ?? dateAt(run.daily.from, run.zone, boundaryFor(state));
    // One replay supplies all missed day boundaries, avoiding quadratic offline catch-up.
    let values: Map<number, number> | undefined;
    for (let date = first; date <= today; date = addDays(date, 1)) {
      if (run.daily.days.some(d => d.date === date)) continue;
      const start = Math.max(dayStart(date, run.zone, boundaryFor(state)), run.daily.from);
      if (!values) {
        values = new Map();
        for (const point of replay(state, now)[run.id].points) if (!values.has(point.at)) values.set(point.at, point.value);
      }
      const base = start === run.daily.from ? replay(state, start)[run.id].value : values.get(start) ?? 0;
      run.daily.days.push(budgetFor(state, run, date, base));
    }
    const day = run.daily.days.at(-1)!;
    // Save today's correction before an edit can replace its task dates.
    if (day.revisions.some(revision => !revision.taskDatesApplied)) day.revisions = day.revisions.map(revision => correctTaskDates(state, today, revision));
    const rewards = dailyRewards(state, run, today, now);
    if (JSON.stringify(rewards) !== JSON.stringify(day.revisions.at(-1)!.rewards)) day.revisions.push({ at: now, taskDatesApplied: true, rewards });
  }
}
export function replay(state: State, now: number): Record<string, RunResult> {
  const budgets = new Map<string, number>();
  const result: Record<string, RunResult> = {};
  for (const run of state.runs) {
    let value = run.rules.initial, at = run.start;
    let effectGains = 0;
    let ended: number | null = null;
    const gains: Record<string, number> = Object.fromEntries(state.completions.filter(c => c.run === run.id && c.at >= run.start && !c.undone && c.at <= now).map(c => [c.id, 0]));
    const points = [{ at, value }];
    const until = Math.min(Math.max(now, run.start), run.ended ?? Infinity);
    let hour = hourStart(at, run.zone), hourValue = value;
    let daily: DailyBudget | undefined;
    const decay = (to: number) => {
      if (run.rules.version === 1) {
        const zero = at + value / run.rules.hourly * 3600000;
        if (to >= zero) { value = 0; ended = zero; at = zero; }
        else { value -= (to - at) / 3600000 * run.rules.hourly; at = to; }
        return;
      }
      if (run.upgradedAt !== undefined && at < run.upgradedAt) {
        const boundary = Math.min(to, run.upgradedAt), zero = at + value / .5 * 3600000;
        if (boundary >= zero) { value = 0; ended = zero; at = zero; return; }
        value -= (boundary - at) / 3600000 * .5; at = boundary;
        points.push({ at, value });
        hour = hourStart(at, run.zone); hourValue = value;
      }
      while (at < to && ended === null) {
        if (run.rules.version >= 4 && run.daily && at >= run.daily.from) {
          const date = dateAt(at, run.zone, boundaryFor(state));
          if (daily?.date !== date) daily = budgetFor(state, run, date, value);
          const next = Math.min(to, dayStart(addDays(date, 1), run.zone, boundaryFor(state)), (Math.floor(at / 600000) + 1) * 600000);
          value = Math.max(0, value - (dailyLoss(daily, run, Math.min(next, daily.end)) - dailyLoss(daily, run, Math.min(at, daily.end))));
          at = next;
          if (value < .005) { value = 0; ended = at; }
          points.push({ at, value });
          continue;
        }
        const next = Math.min(to, run.rules.version >= 4 ? run.daily?.from ?? Infinity : Infinity, hour + 3600000, (Math.floor(at / 600000) + 1) * 600000);
        value = Math.max(0, value - hourValue * run.rules.hourly * (hourProgress(hour, (next - hour) / 3600000) - hourProgress(hour, (at - hour) / 3600000)));
        at = next;
        if (value < .005) { value = 0; ended = at; }
        points.push({ at, value });
        if (at >= hour + 3600000) { hour = at; hourValue = value; }
      }
    };
    const events = [...state.completions.filter(c => c.run === run.id && c.at >= run.start && !c.undone && c.at <= until), ...(run.effects ?? []).filter(e => e.at <= until).map(e => ({ ...e, effect: true as const }))].sort((a, b) => a.at - b.at);
    for (const c of events) {
      if (ended !== null) { if (!('effect' in c)) gains[c.id] = 0; continue; }
      decay(c.at);
      if (ended !== null) { if (!('effect' in c)) gains[c.id] = 0; continue; }
      points.push({ at, value });
      if ('effect' in c) { const before = value; value *= c.factor; effectGains += value - before; if (value < .005) { value = 0; ended = at; } if (at === hour) hourValue = value; points.push({ at, value }); continue; }
      const used = budgets.get(c.date) ?? 0;
      const legacy = run.rules.version === 1 || (run.upgradedAt !== undefined && (c.at < run.upgradedAt || (c.at === run.upgradedAt && c.rewardUnit !== 'percent')));
      const reward = c.quitOutcome ? c.reward ?? 0 : legacy ? 6 : c.reward ?? run.rules.gain;
      // Missing unit preserves fixed rewards from existing completions and backups.
      const cap = c.quitOutcome ? 0 : legacy ? 24 : run.rules.cap;
      const dailyReward = !legacy && c.rewardUnit === 'percent' && run.rules.version >= 4 && run.daily && c.at >= run.daily.from && !run.daily.excluded?.includes(c.id) && !c.quitOutcome && (c.kind ?? state.items.find(i => i.id === c.item)?.kind) !== 'quit';
      if (dailyReward && daily?.date !== c.date) daily = budgetFor(state, run, c.date, value);
      const boost = !legacy && c.rewardUnit === 'percent' && (c.kind ?? state.items.find(item => item.id === c.item)?.kind) === 'habit' ? habitBoost(state.milestoneRewards, run.id, c.at) : 0;
      const gain = Math.min(dailyReward ? daily!.base * (reward + boost) / 100 : (!!c.quitOutcome || !legacy) && c.rewardUnit === 'percent' ? value * (reward + boost) / 100 : reward, cap === 0 ? Infinity : Math.max(0, cap - used));
      budgets.set(c.date, used + gain); gains[c.id] = gain; value = Math.max(0, value + gain);
      if (value < .005) { value = 0; ended = at; }
      if (run.rules.version !== 1 && at === hour) hourValue = value;
      points.push({ at, value });
    }
    if (ended === null) decay(until);
    ended ??= run.ended;
    points.push({ at, value });
    result[run.id] = { value, ended, loss: run.rules.initial + Object.values(gains).reduce((sum, gain) => sum + gain, 0) + effectGains - value, gains, points };
  }
  return result;
}
export function touch(state: State, clock: number, advanceQuit = true): number {
  const now = Math.max(clock, state.lastSeen); state.lastSeen = now;
  if (!state.zone) state.zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = dateAt(now, state.zone, boundaryFor(state));
  let migratedQuit = false;
  if (advanceQuit) for (const item of state.items) {
    const last = item.versions.at(-1)!;
    if (item.kind !== 'quit' || item.deleted || last.quitFrom) continue;
    migratedQuit = true;
    const v = { ...last, from: today, quitFrom: today, quitDays: 7, penalty: 5, days: [0, 1, 2, 3, 4, 5, 6] };
    item.versions = item.versions.filter(v => v.from < today); item.versions.push(v);
  }
  for (const item of state.items) {
    const finish = quitFinishDate(item, state);
    if (!finish || today <= finish) continue;
    const last = item.versions.at(-1)!, expiry = addDays(finish, 1);
    const from = expiry > last.from ? expiry : last.from;
    item.deleted = true;
    item.versions = item.versions.filter(v => v.from < from);
    item.versions.push({ ...last, from, archived: true });
    for (const plan of state.plans) if (plan.date >= from) plan.entries = plan.entries.filter(e => e.item !== item.id);
  }
  if (migratedQuit) state.plans = state.plans.filter(p => p.date !== today);
  const first = state.plans.at(-1)?.date ?? (state.items.length ? dateAt(Math.min(...state.items.map(i => i.created)), state.zone, boundaryFor(state)) : today);
  for (let date = first; date <= today; date = addDays(date, 1)) if (!state.plans.some(p => p.date === date)) state.plans.push(planFor(state, date));
  if (advanceQuit) reconcileQuitMilestones(state, now);
  syncDailyBudgets(state, now);
  const results = replay(state, now);
  for (const run of state.runs) if (results[run.id].ended !== null) run.ended = results[run.id].ended;
  return now;
}
export function activeRun(state: State) { return state.runs.find(r => r.ended === null); }
export function startRun(state: State, clock: number) {
  const now = touch(state, clock);
  if (activeRun(state)) throw Error('A run is already active.');
  // Keep the original planning zone: travel never creates overlapping daily budgets.
  state.runs.push({ id: id(), start: now, zone: state.zone, rules: { ...RULES }, daily: { from: now, curveFrom: now, movementFrom: now, smoothFrom: now, days: [] }, ended: null });
  syncDailyBudgets(state, now);
  state.onboarded = true;
}
export function done(state: State, item: Item, date: string) { return state.completions.find(c => c.item === item.id && !c.undone && c.quitOutcome !== 'milestone' && ((versionAt(item.versions, date)?.kind ?? item.kind) !== 'quit' || c.quitOutcome === 'relapse') && ((versionAt(item.versions, date)?.kind ?? item.kind) === 'task' ? (c.kind ?? item.kind) === 'task' && c.date <= date : c.date === date)); }
export function canEditCompletionDate(date: string, today: string) {
  return validDate(date) && date <= today && date >= addDays(today, -1);
}
function checkCompletionDate(date: string, today: string) {
  if (!canEditCompletionDate(date, today)) throw Error(date > today ? 'Future completions are read-only.' : 'Only today and yesterday can be edited. Older completions are read-only.');
}
export function complete(state: State, itemId: string, clock: number, selectedDate?: string) {
  const today = dateAt(Math.max(clock, state.lastSeen), state.zone, boundaryFor(state)), date = selectedDate ?? today;
  checkCompletionDate(date, today);
  const now = touch(state, clock);
  const item = state.items.find(i => i.id === itemId);
  if (!item || (item.deleted && date === today)) throw Error('Action no longer exists.');
  const version = versionAt(item.versions, date), kind = version?.kind ?? item.kind;
  if (!version || date < dateAt(item.created, state.zone, boundaryFor(state))) throw Error('Action did not exist on this date.');
  if (done(state, item, date)) return;
  if (kind === 'habit' && !planFor(state, date).entries.some(e => e.item === item.id)) throw Error('This action is not planned on this date.');
  if (kind === 'task' && version.archived) throw Error('Restore this task before completing it.');
  if (kind === 'task' && state.completions.some(c => c.item === item.id && !c.undone && (c.kind ?? item.kind) === 'task')) return;
  const at = date === today ? now : dayStart(addDays(date, 1), state.zone, boundaryFor(state)) - 1;
  const run = state.runs.find(r => r.start <= at && (r.ended === null || at < r.ended));
  const completion: Completion = { id: id(), item: item.id, at, recordedAt: now, date, run: run?.id ?? null, undone: null, kind, reward: kind === 'quit' ? -(version.penalty ?? 5) : version.reward ?? 5, ...(kind === 'quit' ? { quitOutcome: 'relapse' as const } : {}), ...(kind !== 'quit' && run && (run.rules.version < 3 || (run.upgradedAt !== undefined && at < run.upgradedAt)) ? {} : { rewardUnit: 'percent' as const }) };
  state.completions.push(completion); touch(state, now); return completion;
}
export function undo(state: State, completionId: string, clock: number) {
  const c = state.completions.find(c => c.id === completionId);
  if (c?.quitOutcome === 'milestone') throw Error('Clean-day rewards update automatically. Edit the relapse record instead.');
  if (!c || c.undone) throw Error('This completion is already gone.');
  checkCompletionDate(c.date, dateAt(Math.max(clock, state.lastSeen), state.zone, boundaryFor(state)));
  const now = touch(state, clock);
  c.undone = now; touch(state, now);
}
export function toggleCompletion(state: State, itemId: string, clock: number, selectedDate?: string) {
  const today = dateAt(Math.max(clock, state.lastSeen), state.zone, boundaryFor(state)), date = selectedDate ?? today;
  checkCompletionDate(date, today);
  const item = state.items.find(i => i.id === itemId);
  const completion = item && done(state, item, date);
  if (completion) { undo(state, completion.id, clock); return; }
  return complete(state, itemId, clock, date);
}
export type ItemInput = { id?: string; title: string; kind: Item['kind']; category: string; days: number[]; due: string | null; reward?: number; penalty?: number; quitDays?: number; color?: string };
export function saveItem(state: State, input: ItemInput, clock: number) {
  const now = touch(state, clock), today = dateAt(now, state.zone, boundaryFor(state));
  const title = input.title.trim();
  if (!title || title.length > 80) throw Error('Use a title with 1–80 characters.');
  if (!state.categories.some(c => c.id === input.category)) throw Error('Choose a category.');
  if (input.kind !== 'task' && (!input.days.length || input.days.some(d => !Number.isInteger(d) || d < 0 || d > 6))) throw Error('Choose at least one day.');
  if (input.due && !validDate(input.due)) throw Error('Use a real date: YYYY-MM-DD.');
  if (input.reward !== undefined && !(input.kind === 'quit' ? validPercent(input.reward) : [5, 12, 20].includes(input.reward))) throw Error('Choose a reward between 0 and 100%.');
  if (input.penalty !== undefined && !validPercent(input.penalty)) throw Error('Choose a penalty between 0 and 100%.');
  if (input.quitDays !== undefined && (!Number.isInteger(input.quitDays) || input.quitDays < 1 || input.quitDays > 365)) throw Error('Choose 1–365 clean days.');
  if (input.color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(input.color)) throw Error('Choose a valid color.');
  const existing = state.items.find(i => i.id === input.id);
  if (!existing && input.kind === 'habit' && state.items.filter(i => i.kind === 'habit' && !i.deleted && !i.versions.at(-1)!.archived).length >= 10) throw Error('Keep up to 10 active habits. Archive one first.');
  const from = today;
  const v = { from, kind: input.kind, days: [...new Set(input.days)].sort(), category: input.category, due: input.due, ...(input.kind === 'quit' ? { penalty: input.penalty ?? existing?.versions.at(-1)?.penalty ?? 5, quitDays: input.quitDays ?? existing?.versions.at(-1)?.quitDays ?? 7, quitFrom: existing?.kind === 'quit' ? existing.versions.at(-1)?.quitFrom ?? today : today } : {}), reward: input.reward ?? existing?.versions.at(-1)?.reward ?? 5, color: input.color ?? existing?.versions.at(-1)?.color, archived: false };
  if (existing) {
    if (existing.kind !== input.kind) {
      for (const version of existing.versions) version.kind ??= existing.kind;
      for (const completion of state.completions.filter(c => c.item === existing.id)) completion.kind ??= existing.kind;
    }
    existing.title = title; existing.kind = input.kind; existing.due = input.due; existing.versions = existing.versions.filter(v => v.from < from); existing.versions.push(v); }
  else state.items.push({ id: id(), kind: input.kind, title, due: input.due, created: now, versions: [{ ...v, from: input.kind === 'task' ? today : from }] });
  state.plans = state.plans.filter(p => p.date !== today);
  touch(state, now);
}
export function archiveItem(state: State, itemId: string, clock: number) {
  const now = touch(state, clock), item = state.items.find(i => i.id === itemId)!;
  const last = item.versions.at(-1)!;
  if (last.archived && item.kind === 'habit' && state.items.filter(i => i.kind === 'habit' && !i.deleted && !i.versions.at(-1)!.archived).length >= 10) throw Error('Keep up to 10 active habits.');
  const from = addDays(dateAt(now, state.zone, boundaryFor(state)), 1);
  item.versions = item.versions.filter(v => v.from !== from); item.versions.push({ ...last, from, archived: !last.archived });
}
export function saveCategory(state: State, name: string, axis: Axis, clock: number, categoryId?: string) {
  const now = touch(state, clock), title = name.trim();
  if (!title || title.length > 80 || !AXES.includes(axis)) throw Error('Choose a name (1–80 characters) and an axis.');
  if (state.categories.some(c => c.id !== categoryId && c.name.toLowerCase() === title.toLowerCase())) throw Error('That category already exists.');
  const from = state.runs.length ? addDays(dateAt(now, state.zone, boundaryFor(state)), 1) : dateAt(now, state.zone, boundaryFor(state));
  const category = state.categories.find(c => c.id === categoryId);
  if (category) { category.name = title; category.versions = category.versions.filter(v => v.from !== from); category.versions.push({ from, axis }); }
  else state.categories.push({ id: id(), name: title, versions: [{ from: '0001-01-01', axis }] });
  if (!state.runs.length) state.plans = [];
}
export function opportunities(state: State, itemId: string, from: string, to: string) {
  const rows: { date: string; planned: boolean; completed: boolean; relapsed: boolean; exists: boolean }[] = [];
  const item = state.items.find(i => i.id === itemId)!;
  const today = dateAt(state.lastSeen, state.zone, boundaryFor(state));
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const version = versionAt(item.versions, date), quit = (version?.kind ?? item.kind) === 'quit';
    const exists = date >= dateAt(item.created, state.zone, boundaryFor(state));
    const planned = exists && planFor(state, date).entries.some(e => e.item === itemId);
    const records = state.completions.filter(c => c.item === itemId && c.date === date && !c.undone);
    const relapsed = quit && records.some(c => c.quitOutcome === 'relapse');
    const clean = !!version?.quitFrom && date >= version.quitFrom;
    const completed = quit ? planned && (clean ? date < today && !relapsed : records.some(c => c.kind === 'quit' && !c.quitOutcome)) : !!done(state, item, date);
    rows.push({ date, planned, completed, relapsed, exists });
  }
  return rows;
}
export function completionRows(state: State, itemId: string, today: string) {
  const item = state.items.find(i => i.id === itemId)!;
  const created = dateAt(item.created, state.zone, boundaryFor(state));
  const elapsed = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${created}T12:00:00Z`)) / 86400000);
  // Keep the final week when advancing to the next three weeks.
  const first = addDays(created, Math.max(0, Math.ceil((elapsed - 27) / 21)) * 21);
  const finish = quitFinishDate(item, state), windowEnd = addDays(first, 27), last = finish && finish < windowEnd ? finish : windowEnd;
  return opportunities(state, itemId, first, last).map(row => {
    const version = versionAt(item.versions, row.date);
    const cleanToday = row.date === today && (version?.kind ?? item.kind) === 'quit' && !!version?.quitFrom && row.planned && !row.relapsed;
    return { ...row, completed: row.completed || cleanToday };
  });
}
export function activityStreak(state: State, today: string): number {
  const items = new Map(state.items.map(item => [item.id, item]));
  const dates = new Set(state.completions.filter(c => {
    if (c.undone !== null || c.quitOutcome || c.date > today) return false;
    const item = items.get(c.item);
    const kind = c.kind ?? (item && (versionAt(item.versions, c.date)?.kind ?? item.kind));
    return kind === 'habit' || kind === 'task';
  }).map(c => c.date));
  let date = dates.has(today) ? today : addDays(today, -1), count = 0;
  while (dates.has(date)) { count++; date = addDays(date, -1); }
  return count;
}
export function streak(state: State, itemId: string, today: string) {
  const item = state.items.find(i => i.id === itemId); if (!item) return 0;
  if (item.kind === 'quit') return quitCleanDays(state, item, today);
  const first = dateAt(item.created, state.zone, boundaryFor(state)); let count = 0;
  for (let date = today; date >= first; date = addDays(date, -1)) {
    if (!planFor(state, date).entries.some(e => e.item === itemId)) continue;
    if (done(state, item, date)) count++; else if (date !== today) break;
  }
  return count;
}
export function attributes(state: State, today: string) {
  const counts = Object.fromEntries(AXES.map(axis => [axis, { completed: 0, planned: 0 }])) as Record<Axis, { completed: number; planned: number }>;
  for (let date = addDays(today, -27); date <= today; date = addDays(date, 1)) for (const entry of planFor(state, date).entries) {
    const item = state.items.find(i => i.id === entry.item)!;
    const quit = (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
    if (quit && date === today) continue;
    counts[entry.axis].planned++;
    if (opportunities(state, item.id, date, date)[0].completed) counts[entry.axis].completed++;
  }
  return counts;
}
export const money = (value: number) => value > 0 && value < 0.01 ? '< $ 0.01' : `$ ${value.toFixed(2)}`;
export function chartPoints(state: State, run: Run, now: number, days: number) {
  const result = replay(state, now)[run.id];
  const end = result.ended ?? Math.max(now, run.start), start = Math.max(run.start, end - days * 86400000);
  if (run.rules.version === 1) {
    const times = new Set([start, end]);
    for (let date = addDays(dateAt(start, run.zone, boundaryFor(state)), 1); date <= dateAt(end, run.zone, boundaryFor(state)); date = addDays(date, 1)) { const boundary = dayStart(date, run.zone, boundaryFor(state)); if (boundary > start && boundary < end) times.add(boundary); }
    return [...times].sort((a, b) => a - b).map(at => ({ at, value: replay(state, at)[run.id].value }));
  }
  // Keep real completion jumps and the deterministic intrahour loss samples.
  const visible = result.points.filter(p => p.at >= start && p.at <= end);
  return visible[0]?.at === start ? visible : [{ at: start, value: replay(state, start)[run.id].value }, ...visible];
}

export function deleteItem(state: State, itemId: string, clock: number) {
  const now = touch(state, clock), item = state.items.find(i => i.id === itemId);
  if (!item) return;
  if (item.kind === 'quit') { const today = dateAt(now, state.zone, boundaryFor(state)); const v = item.versions.at(-1)!; item.versions = item.versions.filter(v => v.from < today); item.versions.push({ ...v, from: today, archived: true }); }
  item.deleted = true;
  const today = dateAt(now, state.zone, boundaryFor(state));
  state.plans = state.plans.filter(p => p.date !== today);
  touch(state, now);
}

function hourStart(at: number, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, minute: '2-digit', second: '2-digit' }).formatToParts(at);
  return at - Number(parts.find(p => p.type === 'minute')!.value) * 60000 - Number(parts.find(p => p.type === 'second')!.value) * 1000 - at % 1000;
}
export function hourProgress(hour: number, fraction: number) {
  const seed = Math.floor(hour / 3600000);
  const weights = Array.from({ length: 6 }, (_, i) => 1 + ((Math.imul(seed + i * 31, 2654435761) >>> 0) % 9));
  const position = Math.max(0, Math.min(1, fraction)) * 6, index = Math.min(5, Math.floor(position));
  return (weights.slice(0, index).reduce((sum, v) => sum + v, 0) + weights[index] * (position - index)) / weights.reduce((sum, v) => sum + v, 0);
}

export function upgradeRules(state: State, clock: number) {
  const now = touch(state, clock), run = activeRun(state);
  if (run && run.rules.version < RULES.version) {
    if (run.rules.version === 1) run.upgradedAt = now;
    run.rules = { ...RULES };
    run.daily = { from: now, days: [], excluded: state.completions.filter(c => c.run === run.id && c.at >= now).map(c => c.id) };
    syncDailyBudgets(state, now);
  }
  // Schedule once, after settling any offline history with its original rules.
  // New runs opt in immediately; existing runs keep today's recorded calculation.
  if (run?.daily && run.daily.curveFrom === undefined) run.daily.curveFrom = dayStart(addDays(dateAt(now, run.zone, boundaryFor(state)), 1), run.zone, boundaryFor(state));
}

export function initializeTracking(state: State, clock: number) {
  upgradeRules(state, clock);
  if (state.midnightFrom === undefined) {
    const date = dateAt(state.lastSeen, state.zone, Infinity);
    const cutoff = dayStart(addDays(date, 1), state.zone, Infinity);
    state.midnightFrom = state.dayBoundaryFrom === undefined ? 0 : cutoff;
    for (const run of state.runs) if (run.daily) {
      if (run.daily.curveFrom !== undefined && run.daily.curveFrom >= cutoff) run.daily.curveFrom = cutoff;
      if (run.daily.movementFrom !== undefined && run.daily.movementFrom >= cutoff) run.daily.movementFrom = cutoff;
    }
    for (const run of state.runs) for (const day of run.daily?.days ?? []) {
      if (day.date === date && day.end > cutoff) {
        for (const revision of day.revisions) {
          const horizon = day.settledAt !== undefined && revision.at < day.settledAt ? day.settledAt : day.end;
          if (horizon > cutoff) revision.until ??= horizon;
        }
        day.revisions.push({ at: Math.max(clock, state.lastSeen), rewards: structuredClone(day.revisions.at(-1)!.rewards) });
        day.end = cutoff;
        if (day.settledAt !== undefined && day.settledAt >= cutoff) delete day.settledAt;
      }
    }
    for (const plan of state.plans) if (plan.date === date && plan.end > cutoff) plan.end = cutoff;
    state.plans = state.plans.filter(plan => plan.date <= date);
    for (const run of state.runs) if (run.daily) run.daily.days = run.daily.days.filter(day => day.date <= date);
  }
  const run = activeRun(state);
  if (run?.daily && run.daily.movementFrom === undefined) {
    const next = dayStart(addDays(dateAt(state.lastSeen, state.zone, boundaryFor(state)), 1), state.zone, boundaryFor(state));
    run.daily.movementFrom ??= next;
  }
  if (!state.runs.length) startRun(state, state.lastSeen);
}
