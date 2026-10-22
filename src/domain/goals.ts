import { replay, type State } from './model';

import { MILESTONES } from './milestone-rewards';
export const GOALS = MILESTONES.map(goal => ({ ...goal, reward: `+${goal.bonus} percentage ${goal.bonus === 1 ? 'point' : 'points'} per habit, permanently` }));

export function earnedGoals(state: State, now: number) {
  const results = replay(state, now);
  let high = 0;
  for (const result of Object.values(results)) for (const point of result.points) high = Math.max(high, point.value);
  return GOALS.filter(goal => high >= goal.value);
}

export function chartColor(_state: State) { return '#69A5FF'; }
