export const AXES = ['Mind', 'Body', 'Focus', 'Craft', 'Life'] as const;
export type Axis = typeof AXES[number];
export type Category = { id: string; name: string; versions: { from: string; axis: Axis }[] };
export type Item = { id: string; kind: 'habit' | 'task'; title: string; created: number; deleted?: boolean; due: string | null; versions: { from: string; days: number[]; category: string; archived: boolean; kind?: 'habit' | 'task'; reward?: number; color?: string; due?: string | null }[] };
export type Plan = { date: string; zone: string; start: number; end: number; entries: { item: string; category: string; axis: Axis }[] };
export type RunRules = { version: number; initial: number; hourly: number; gain: number; cap: number };
export const RULES: RunRules = { version: 3, initial: 100, hourly: .01, gain: 5, cap: 0 };
export type Run = { id: string; start: number; zone: string; rules: RunRules; upgradedAt?: number; ended: number | null };
export type Completion = { id: string; item: string; date: string; at: number; run: string | null; undone: number | null; kind?: 'habit' | 'task'; reward?: number; rewardUnit?: 'percent' };
export type State = { schema: 1; lastSeen: number; zone: string; onboarded: boolean; categories: Category[]; items: Item[]; plans: Plan[]; runs: Run[]; completions: Completion[]; preferences: { habit: string | null; run: string | null; days: 7 | 30 | 90; zero: boolean; habits: boolean; tasks: boolean; category: string; categoryColors?: Record<string, string>; sounds?: boolean; haptics?: boolean } };
export const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
export function emptyState(): State {
  return { schema: 1, lastSeen: 0, zone: '', onboarded: false, categories: ['Mind', 'Body', 'Craft', 'Life'].map((axis, i) => ({ id: axis.toLowerCase(), name: ['Intelligence', 'Strength', 'Focus', 'Discipline'][i], versions: [{ from: '0001-01-01', axis: axis as Axis }] })), items: [], plans: [], runs: [], completions: [], preferences: { habit: null, run: null, days: 7, zero: false, habits: true, tasks: true, category: 'all' } };
}
const formatters = new Map<string, Intl.DateTimeFormat>();
export function dateAt(at: number, zone: string): string {
  let f = formatters.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }); formatters.set(zone, f); }
  const parts = f.formatToParts(at);
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)!.value).join('-');
}
export const addDays = (date: string, count: number) => new Date(Date.parse(`${date}T12:00:00Z`) + count * 86400000).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(`${date}T12:00:00Z`)) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date;
const boundaries = new Map<string, number>();
export function dayStart(date: string, zone: string): number {
  const key = `${zone}/${date}`, cached = boundaries.get(key);
  if (cached !== undefined) return cached;
  let low = Date.parse(`${date}T00:00:00Z`) - 36 * 3600000;
  let high = low + 72 * 3600000;
  while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (dateAt(mid, zone) < date) low = mid; else high = mid; }
  if (boundaries.size > 10000) boundaries.clear();
  boundaries.set(key, high); return high;
}
export function versionAt<T extends { from: string }>(versions: T[], date: string): T | undefined { return versions.filter(v => v.from <= date).at(-1); }
export function dueAt(item: Item, date: string) { const v = versionAt(item.versions, date); return v?.due !== undefined ? v.due : item.due; }
export function planFor(state: State, date: string): Plan {
  const stored = state.plans.find(p => p.date === date);
  if (stored) return stored;
  const zone = state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  return { date, zone, start: dayStart(date, zone), end: dayStart(addDays(date, 1), zone), entries: state.items.flatMap(item => {
    const v = versionAt(item.versions, date);
    if ((item.deleted && date >= dateAt(state.lastSeen, zone)) || !v || (v.kind ?? item.kind) !== 'habit' || v.archived || !v.days.includes(weekday(date))) return [];
    const category = state.categories.find(c => c.id === v.category)!;
    return [{ item: item.id, category: category.id, axis: versionAt(category.versions, date)!.axis }];
  }) };
}
export type RunResult = { value: number; ended: number | null; gains: Record<string, number>; points: { at: number; value: number }[] };
export function replay(state: State, now: number): Record<string, RunResult> {
  const budgets = new Map<string, number>();
  const result: Record<string, RunResult> = {};
  for (const run of state.runs) {
    let value = run.rules.initial, at = run.start;
    let ended: number | null = null;
    const gains: Record<string, number> = Object.fromEntries(state.completions.filter(c => c.run === run.id && !c.undone && c.at <= now).map(c => [c.id, 0]));
    const points = [{ at, value }];
    const until = Math.min(Math.max(now, run.start), run.ended ?? Infinity);
    let hour = hourStart(at, run.zone), hourValue = value;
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
        const next = Math.min(to, hour + 3600000, (Math.floor(at / 600000) + 1) * 600000);
        value = Math.max(0, value - hourValue * run.rules.hourly * (hourProgress(hour, (next - hour) / 3600000) - hourProgress(hour, (at - hour) / 3600000)));
        at = next;
        if (value < .005) { value = 0; ended = at; }
        points.push({ at, value });
        if (at >= hour + 3600000) { hour = at; hourValue = value; }
      }
    };
    for (const c of state.completions.filter(c => c.run === run.id && !c.undone && c.at <= until).sort((a, b) => a.at - b.at)) {
      if (ended !== null) { gains[c.id] = 0; continue; }
      decay(c.at);
      if (ended !== null) { gains[c.id] = 0; continue; }
      points.push({ at, value });
      const used = budgets.get(c.date) ?? 0;
      const legacy = run.rules.version === 1 || (run.upgradedAt !== undefined && (c.at < run.upgradedAt || (c.at === run.upgradedAt && c.rewardUnit !== 'percent')));
      const reward = legacy ? 6 : c.reward ?? run.rules.gain;
      // Missing unit preserves fixed rewards from existing completions and backups.
      const cap = legacy ? 24 : run.rules.cap;
      const gain = Math.min(!legacy && c.rewardUnit === 'percent' ? value * reward / 100 : reward, cap === 0 ? Infinity : Math.max(0, cap - used));
      budgets.set(c.date, used + gain); gains[c.id] = gain; value += gain;
      if (run.rules.version !== 1 && at === hour) hourValue = value;
      points.push({ at, value });
    }
    if (ended === null) decay(until);
    ended ??= run.ended;
    points.push({ at, value });
    result[run.id] = { value, ended, gains, points };
  }
  return result;
}
export function touch(state: State, clock: number): number {
  const now = Math.max(clock, state.lastSeen); state.lastSeen = now;
  if (!state.zone) state.zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = dateAt(now, state.zone);
  const first = state.plans.at(-1)?.date ?? (state.items.length ? dateAt(Math.min(...state.items.map(i => i.created)), state.zone) : today);
  for (let date = first; date <= today; date = addDays(date, 1)) if (!state.plans.some(p => p.date === date)) state.plans.push(planFor(state, date));
  const results = replay(state, now);
  for (const run of state.runs) if (results[run.id].ended !== null) run.ended = results[run.id].ended;
  return now;
}
export function activeRun(state: State) { return state.runs.find(r => r.ended === null); }
export function startRun(state: State, clock: number) {
  const now = touch(state, clock);
  if (activeRun(state)) throw Error('A run is already active.');
  // Keep the original planning zone: travel never creates overlapping daily budgets.
  state.runs.push({ id: id(), start: now, zone: state.zone, rules: { ...RULES }, ended: null });
  state.onboarded = true;
}
export function done(state: State, item: Item, date: string) { return state.completions.find(c => c.item === item.id && !c.undone && ((versionAt(item.versions, date)?.kind ?? item.kind) === 'task' ? (c.kind ?? item.kind) === 'task' && c.date <= date : c.date === date)); }
export function complete(state: State, itemId: string, clock: number, selectedDate?: string) {
  const now = touch(state, clock), today = dateAt(now, state.zone), date = selectedDate ?? today;
  if (!validDate(date) || date > today) throw Error('Future completions are read-only.');
  const item = state.items.find(i => i.id === itemId);
  if (!item || (item.deleted && date === today)) throw Error('Action no longer exists.');
  const version = versionAt(item.versions, date), kind = version?.kind ?? item.kind;
  if (!version || date < dateAt(item.created, state.zone)) throw Error('Action did not exist on this date.');
  if (done(state, item, date)) return;
  if (kind === 'habit' && !planFor(state, date).entries.some(e => e.item === item.id)) throw Error('This habit is not planned on this date.');
  if (kind === 'task' && version.archived) throw Error('Restore this task before completing it.');
  if (kind === 'task' && state.completions.some(c => c.item === item.id && !c.undone && (c.kind ?? item.kind) === 'task')) return;
  const at = date === today ? now : dayStart(addDays(date, 1), state.zone) - 1;
  const run = state.runs.find(r => r.start <= at && (r.ended === null || at < r.ended));
  const completion: Completion = { id: id(), item: item.id, at, date, run: run?.id ?? null, undone: null, kind, reward: version.reward ?? 5, ...(run && (run.rules.version < 3 || (run.upgradedAt !== undefined && at < run.upgradedAt)) ? {} : { rewardUnit: 'percent' as const }) };
  state.completions.push(completion); touch(state, now); return completion;
}
export function undo(state: State, completionId: string, clock: number) {
  const now = touch(state, clock), c = state.completions.find(c => c.id === completionId);
  if (!c || c.undone || c.date > dateAt(now, state.zone)) throw Error('Only existing completions through today can be undone.');
  c.undone = now; touch(state, now);
}
export function toggleCompletion(state: State, itemId: string, clock: number, selectedDate?: string) {
  const date = selectedDate ?? dateAt(Math.max(clock, state.lastSeen), state.zone);
  if (!validDate(date) || date > dateAt(Math.max(clock, state.lastSeen), state.zone)) throw Error('Future completions are read-only.');
  const item = state.items.find(i => i.id === itemId);
  const completion = item && done(state, item, date);
  if (completion) { undo(state, completion.id, clock); return; }
  return complete(state, itemId, clock, date);
}
export type ItemInput = { id?: string; title: string; kind: Item['kind']; category: string; days: number[]; due: string | null; reward?: number; color?: string };
export function saveItem(state: State, input: ItemInput, clock: number) {
  const now = touch(state, clock), today = dateAt(now, state.zone);
  const title = input.title.trim();
  if (!title || title.length > 80) throw Error('Use a title with 1–80 characters.');
  if (!state.categories.some(c => c.id === input.category)) throw Error('Choose a category.');
  if (input.kind === 'habit' && (!input.days.length || input.days.some(d => !Number.isInteger(d) || d < 0 || d > 6))) throw Error('Choose at least one day.');
  if (input.due && !validDate(input.due)) throw Error('Use a real date: YYYY-MM-DD.');
  if (input.reward !== undefined && ![5, 12, 20].includes(input.reward)) throw Error('Choose Easy, Medium or Hard.');
  if (input.color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(input.color)) throw Error('Choose a valid color.');
  const existing = state.items.find(i => i.id === input.id);
  if (!existing && input.kind === 'habit' && state.items.filter(i => i.kind === 'habit' && !i.deleted && !i.versions.at(-1)!.archived).length >= 10) throw Error('Keep up to 10 active habits. Archive one first.');
  const from = today;
  const v = { from, kind: input.kind, days: [...new Set(input.days)].sort(), category: input.category, due: input.due, reward: input.reward ?? existing?.versions.at(-1)?.reward ?? 5, color: input.color ?? existing?.versions.at(-1)?.color, archived: false };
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
  const from = addDays(dateAt(now, state.zone), 1);
  item.versions = item.versions.filter(v => v.from !== from); item.versions.push({ ...last, from, archived: !last.archived });
}
export function saveCategory(state: State, name: string, axis: Axis, clock: number, categoryId?: string) {
  const now = touch(state, clock), title = name.trim();
  if (!title || title.length > 80 || !AXES.includes(axis)) throw Error('Choose a name (1–80 characters) and an axis.');
  if (state.categories.some(c => c.id !== categoryId && c.name.toLowerCase() === title.toLowerCase())) throw Error('That category already exists.');
  const from = state.runs.length ? addDays(dateAt(now, state.zone), 1) : dateAt(now, state.zone);
  const category = state.categories.find(c => c.id === categoryId);
  if (category) { category.name = title; category.versions = category.versions.filter(v => v.from !== from); category.versions.push({ from, axis }); }
  else state.categories.push({ id: id(), name: title, versions: [{ from: '0001-01-01', axis }] });
  if (!state.runs.length) state.plans = [];
}
export function opportunities(state: State, itemId: string, from: string, to: string) {
  const rows: { date: string; planned: boolean; completed: boolean; exists: boolean }[] = [];
  const item = state.items.find(i => i.id === itemId)!;
  for (let date = from; date <= to; date = addDays(date, 1)) rows.push({ date, planned: planFor(state, date).entries.some(e => e.item === itemId), completed: !!done(state, item, date), exists: date >= dateAt(item.created, state.zone) });
  return rows;
}
export function completionRows(state: State, itemId: string, today: string) {
  const item = state.items.find(i => i.id === itemId)!;
  const created = dateAt(item.created, state.zone), windowStart = addDays(today, -27);
  const first = created > windowStart ? created : windowStart;
  return opportunities(state, itemId, first, addDays(first, 27));
}
export function streak(state: State, itemId: string, today: string) {
  const item = state.items.find(i => i.id === itemId); if (!item) return 0;
  const first = dateAt(item.created, state.zone); let count = 0;
  for (let date = today; date >= first; date = addDays(date, -1)) {
    if (!planFor(state, date).entries.some(e => e.item === itemId)) continue;
    if (done(state, item, date)) count++; else if (date !== today) break;
  }
  return count;
}
export function attributes(state: State, today: string) {
  const counts = Object.fromEntries(AXES.map(axis => [axis, { completed: 0, planned: 0 }])) as Record<Axis, { completed: number; planned: number }>;
  for (let date = addDays(today, -27); date <= today; date = addDays(date, 1)) for (const entry of planFor(state, date).entries) {
    counts[entry.axis].planned++;
    if (state.completions.some(c => c.item === entry.item && c.date === date && !c.undone)) counts[entry.axis].completed++;
  }
  return counts;
}
export const money = (value: number) => value > 0 && value < 0.01 ? '< $ 0.01' : `$ ${value.toFixed(2)}`;
export function chartPoints(state: State, run: Run, now: number, days: number) {
  const result = replay(state, now)[run.id];
  const end = result.ended ?? Math.max(now, run.start), start = Math.max(run.start, end - days * 86400000);
  if (run.rules.version === 1) {
    const times = new Set([start, end]);
    for (let date = addDays(dateAt(start, run.zone), 1); date <= dateAt(end, run.zone); date = addDays(date, 1)) { const boundary = dayStart(date, run.zone); if (boundary > start && boundary < end) times.add(boundary); }
    return [...times].sort((a, b) => a - b).map(at => ({ at, value: replay(state, at)[run.id].value }));
  }
  // Keep real completion jumps and the deterministic intrahour loss samples.
  const visible = result.points.filter(p => p.at >= start && p.at <= end);
  return visible[0]?.at === start ? visible : [{ at: start, value: replay(state, start)[run.id].value }, ...visible];
}

export function deleteItem(state: State, itemId: string, clock: number) {
  const now = touch(state, clock), item = state.items.find(i => i.id === itemId);
  if (!item) return;
  item.deleted = true;
  const today = dateAt(now, state.zone);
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
  }
}

export function initializeTracking(state: State, clock: number) {
  upgradeRules(state, clock);
  if (!state.runs.length) startRun(state, state.lastSeen);
}
