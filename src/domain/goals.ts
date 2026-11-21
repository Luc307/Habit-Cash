import { replay, type State } from './model';

import { MILESTONES } from './milestone-rewards';
export const GOALS = MILESTONES.map(goal => ({ ...goal, reward: `+${goal.bonus} percentage ${goal.bonus === 1 ? 'point' : 'points'} per habit, permanently` }));

export function stockGoalRuns(state: State, now: number) {
  const reached = new Map<number, string>();
  for (const [run, result] of Object.entries(replay(state, now))) {
    const high = result.points.reduce((best, point) => Math.max(best, point.value), 0);
    for (const goal of GOALS) {
      if (high >= goal.value && !reached.has(goal.value)) reached.set(goal.value, run);
    }
  }
  return reached;
}

export function earnedGoals(state: State, now: number) {
  const reached = stockGoalRuns(state, now);
  return GOALS.filter(goal => reached.has(goal.value) || state.milestoneRewards?.some(claim => claim.goal === goal.value));
}

export function equipStockGoals(state: State, now: number) {
  const claimed = new Set(state.milestoneRewards?.map(claim => claim.goal));
  const reached = claimed.size < GOALS.length ? stockGoalRuns(state, now) : new Map<number, string>();
  const fresh = GOALS.filter(goal => reached.has(goal.value) && !claimed.has(goal.value));
  if (fresh.length) {
    state.milestoneRewards = [
      ...(state.milestoneRewards ?? []),
      ...fresh.map(goal => ({ goal: goal.value, run: reached.get(goal.value)!, at: now })),
    ];
  }
  const highest = GOALS.filter(goal => claimed.has(goal.value) || reached.has(goal.value)).at(-1);
  if (highest && (fresh.length || !state.title)) state.title = highest.title;
  return fresh.at(-1);
}

export function chartColor(_state: State) { return '#69A5FF'; }
