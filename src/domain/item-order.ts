import { activeRun, dateAt, done, versionAt, type Item, type State } from './model';
import { habitBoost } from './milestone-rewards';

export function sortActionItems(items: Item[], state: State, now: number, date = dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity)) {
  const run = activeRun(state) ?? state.runs.at(-1);
  const priority = { task: 0, habit: 1, quit: 2 };
  const percent = (item: Item, version: Item['versions'][number], kind: Item['kind']) => {
    if (kind === 'quit') return version.penalty ?? 5;
    const completion = done(state, item, date);
    return (version.reward ?? 5) + (kind === 'habit' && run ? habitBoost(state.milestoneRewards, run.id, completion?.at ?? now) : 0);
  };
  return [...items].sort((a, b) => {
    const av = versionAt(a.versions, date) ?? a.versions.at(-1)!;
    const bv = versionAt(b.versions, date) ?? b.versions.at(-1)!;
    const ak = av.kind ?? a.kind, bk = bv.kind ?? b.kind;
    return priority[ak] - priority[bk] || percent(b, bv, bk) - percent(a, av, ak) || a.created - b.created;
  });
}
