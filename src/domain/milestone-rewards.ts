export const MILESTONES = [
  { value: 200, bonus: .25, title: 'Rising Star' },
  { value: 500, bonus: .5, title: 'On the Rise' },
  { value: 1000, bonus: .75, title: 'Market Maker' },
  { value: 2500, bonus: 1, title: 'High Roller' },
  { value: 5000, bonus: 1, title: 'Legacy Builder' },
  { value: 10000, bonus: 1.5, title: 'Ten Thousand Legend' },
] as const;
export type MilestoneClaim = { goal: number; run: string; at: number };
export function habitBoost(claims: MilestoneClaim[] | undefined, _run: string, at: number) {
  return (claims ?? []).reduce((best, claim) => at > claim.at ? Math.max(best, MILESTONES.find(goal => goal.value === claim.goal)?.bonus ?? 0) : best, 0);
}
