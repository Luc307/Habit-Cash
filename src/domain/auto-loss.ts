/** Percentages use percentage points: a 60% reward plan is passed as 60. */
export function automaticLossPercent(rewards: number): number {
  const growthTarget = 15 * Math.sqrt(rewards / 20);
  return 5 + .75 * Math.max(0, rewards - growthTarget - 5);
}
