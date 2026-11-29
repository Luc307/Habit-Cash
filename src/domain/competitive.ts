import { competitionPlanning } from './account';
import { activeRun, replay, type State } from './model';

export type CourseEffect = { id: string; run: string; at: number; factor: number; reason: 'win' | 'placement' | 'leave'; amount: number };
export type CourseEvent = { id: string; type: 'complete' | 'undo' | 'run'; completion: string; item: string; kind: 'habit' | 'task' | 'quit'; date: string; at: number; recordedAt: number; run: string; reward: number; quitOutcome?: 'relapse' | 'milestone'; community: string | null };
export type Player = { id: string; name: string; rating?: number; title?: string; profilePicture?: string; left: boolean; value: number; index: number; progress: number; rank: number | null; placementPercent?: number; styleIndex: number; points: { at: number; value: number; index: number }[] };
export type Community = { testing?: boolean; id: string; name: string; code: string; creator: string; duration: number; status: 'lobby' | 'active' | 'finished' | 'cancelled'; startsAt: number | null; endsAt: number | null; players: Player[] };
export type CompetitiveSnapshot = { user: { id: string; name: string; rating?: number; username?: string; title?: string }; serverTime: number; contentRules?: { policy: string; accepted: boolean }; community: Community | null; history: Community[]; latestResult: Community | null; effects: CourseEffect[]; linkedRun: string | null; personalValue: number | null };
export type CompetitiveLocal = { account: string; linkedRun: string | null; snapshot?: CompetitiveSnapshot; dismissedResults?: string[]; outbox: CourseEvent[]; rejected: { id: string; message: string }[]; seen: string[]; mutation?: { path: string; body: Record<string, unknown> }; binding?: { localRun: string; serverRun: string; from: number } };

export function isSimulatedOpponent(id: string) {
  return id.startsWith('simulation:');
}

export function communityPlacementPercent(rank: number, tied: number, players: number) {
  if (players < 2) return 0;
  const beaten = players - rank - tied + 1;
  const balance = (beaten - (rank - 1)) / (players - 1);
  return Math.sign(balance) * Math.round(Math.abs(balance) * (balance > 0 ? 30 : 10));
}

export function applyCourseEffects(state: State, effects: CourseEffect[]) {
  for (const effect of effects) {
    if (effect.amount === 0) continue;
    const binding = state.competitive?.binding;
    const run = state.runs.find(run => run.id === effect.run) ?? (binding?.serverRun === effect.run && effect.at >= binding.from ? state.runs.find(run => run.id === binding.localRun) : undefined);
    if (run && !(run.effects ?? []).some(existing => existing.id === effect.id)) (run.effects ??= []).push({ id: effect.id, at: effect.at, factor: effect.factor });
  }
}

// Capture only new local mutations, in the tracking transaction. Backup imports
// never generate uploads. Account identity and the outbox survive imports.
export function captureCourseEvents(before: State, after: State, now: number) {
  const local = before.competitive;
  if (!local?.linkedRun) return;
  after.competitive = { ...local, outbox: [...local.outbox], seen: [...local.seen], rejected: [...local.rejected] };
  const next = after.competitive;
  const community = local.snapshot?.community;
  const communityId = community?.status === 'active' ? community.id : null;
  const enqueue = (event: CourseEvent) => { if (!next.seen.includes(event.id)) { next.outbox.push(event); next.seen.push(event.id); } };
  const run = activeRun(after);
  if (run && !before.runs.some(r => r.id === run.id)) enqueue({ id: `${run.id}:run`, type: 'run', completion: '', item: '', kind: 'habit', date: '', at: now, recordedAt: now, run: run.id, reward: 0, community: communityId });
  const old = new Map(before.completions.map(c => [c.id, c]));
  for (const c of after.completions) {
    if (!c.run) continue;
    const binding = local.binding?.localRun === c.run && local.binding.serverRun === local.linkedRun ? local.binding : null;
    if (c.run !== local.linkedRun && !binding && !next.outbox.some(e => e.type === 'run' && e.run === c.run)) continue;
    const previous = old.get(c.id);
    const base = { completion: c.id, item: c.item, kind: c.kind ?? after.items.find(i => i.id === c.item)?.kind ?? 'habit', date: c.date, run: binding?.serverRun ?? c.run, reward: c.reward ?? 5, ...(c.quitOutcome ? { quitOutcome: c.quitOutcome } : {}), community: communityId };
    if (!previous) enqueue({ ...base, id: `${c.id}:complete`, type: 'complete', at: c.at, recordedAt: now });
    if (c.undone !== null && previous?.undone == null) enqueue({ ...base, id: `${c.id}:undo`, type: 'undo', at: c.undone, recordedAt: now });
  }
}

// Competition replays the same actions without milestone gains or their carried daily capital.
export function rawCompetitiveState(state: State): State {
  if (!state.milestoneRewards?.length) return state;
  const raw = { ...state, milestoneRewards: undefined, runs: structuredClone(state.runs) };
  for (const run of raw.runs) for (const day of run.daily?.days ?? []) {
    day.base = day.start <= run.start ? run.rules.initial : replay(raw, day.start)[run.id].value;
  }
  return raw;
}

export function localRunOffer(state: State, now: number) {
  const run = activeRun(state);
  return run ? { run: run.id, zone: state.zone, value: replay(rawCompetitiveState(state), now)[run.id].value, ...(run.daily ? { planning: { ...competitionPlanning(state), profilePicture: undefined } } : {}), completed: state.completions.filter(c => !c.undone).map(c => ({ id: c.id, item: c.item, kind: c.kind ?? state.items.find(i => i.id === c.item)?.kind ?? 'habit', date: c.date, ...(c.quitOutcome ? { quitOutcome: c.quitOutcome } : {}) })) } : null;
}

export function sampleCoursePoints<T extends { at: number; value: number }>(points: T[], budget = 258): T[] {
  if (points.length <= budget) return points;
  const result = [points[0]], buckets = Math.floor((budget - 2) / 2);
  for (let bucket = 0; bucket < buckets; bucket++) {
    const from = 1 + Math.floor(bucket * (points.length - 2) / buckets);
    const to = 1 + Math.floor((bucket + 1) * (points.length - 2) / buckets);
    let low = from, high = from;
    for (let i = from + 1; i < to; i++) { if (points[i].value < points[low].value) low = i; if (points[i].value > points[high].value) high = i; }
    for (const index of [...new Set([low, high])].sort((a, b) => a - b)) result.push(points[index]);
  }
  result.push(points.at(-1)!); return result;
}
