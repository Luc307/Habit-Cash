import { addDays, boundaryFor, dateAt, done, dueAt, planFor, replay, versionAt, type State } from './model';

export type ProgressCelebration = { title: string; detail: string } & ({ kind: 'perfect' } | { kind: 'quit'; stockGain: number });

/** Claim alongside the saved progress, so retries and undo cannot replay the scene. */
export function claimProgressCelebration(before: State, state: State, now: number): ProgressCelebration | null {
  if (!state.tourCompleted || !state.zone) return null;
  const today = dateAt(now, state.zone, boundaryFor(state));
  if (state.celebrationDay && state.celebrationDay >= today) return null;
  const previous = new Set(before.completions.map(c => c.id));
  const fresh = state.completions.filter(c => !c.undone && !previous.has(c.id));
  const milestone = fresh.find(c => c.quitOutcome === 'milestone' && c.date === addDays(today, -1));
  let result: ProgressCelebration | null = null;
  if (milestone) {
    const item = state.items.find(i => i.id === milestone.item);
    const stockGain = milestone.run ? replay(state, now)[milestone.run]?.gains[milestone.id] ?? 0 : 0;
    result = { kind: 'quit', title: 'Quit complete.', detail: item?.title ?? 'Quit objective', stockGain };
  } else if (fresh.some(c => c.date === today && !c.quitOutcome && (c.recordedAt ?? c.at) >= planFor(state, today).start)) {
    const plan = planFor(state, today);
    const objectives = state.items.filter(item => {
      const v = versionAt(item.versions, today), kind = v?.kind ?? item.kind;
      if (!v || item.deleted || v.archived || kind === 'quit') return false;
      if (kind === 'habit') return plan.entries.some(e => e.item === item.id);
      const due = dueAt(item, today);
      return (!due || due <= today) && (!done(state, item, today) || done(state, item, today)?.date === today);
    });
    const relapse = state.completions.some(c => !c.undone && c.date === today && c.quitOutcome === 'relapse');
    if (!relapse && objectives.length > 0 && objectives.every(i => done(state, i, today))) {
      result = { kind: 'perfect', title: 'Perfect day.', detail: 'Everything planned, checked off. Nicely done.' };
    }
  }
  if (result) state.celebrationDay = today;
  return result;
}
