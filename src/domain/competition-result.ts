import type { Community, CompetitiveLocal, CourseEffect, Player } from './competitive';

export function pendingCompetitionResult(local: CompetitiveLocal | undefined): string | null {
  const snapshot = local?.snapshot;
  const community = snapshot?.community ?? snapshot?.latestResult;
  return community?.status === 'finished' && !local?.dismissedResults?.includes(community.id) ? community.id : null;
}

export function liveCompetitionResult(local: CompetitiveLocal | undefined, viewedRound: string | null, visible: boolean): string | null {
  const result = visible ? pendingCompetitionResult(local) : null;
  return result !== null && result === viewedRound ? result : null;
}

// Presentation only. Opening or replaying results never applies a stock effect.
export function competitionImpact(community: Community, userId: string, effects: CourseEffect[]) {
  const player = community.players.find(player => player.id === userId);
  const reason = player?.left ? 'leave' : player?.rank === 1 ? 'win' : null;
  const effect = reason && effects.find(effect => effect.id === `${community.id}:${userId}:${reason}`);
  if (community.testing) return {
    title: reason === 'win' ? '+30% test bonus' : reason === 'leave' ? '−10% test penalty' : 'No stock change',
    detail: 'Simulated round. Your saved stock is unchanged.', before: null, after: null, amount: 0,
  };
  if (effect && effect.amount !== 0) {
    const before = effect.amount / (effect.factor - 1);
    return {
      title: reason === 'win' ? '+30% stock bonus' : '−10% leave penalty',
      detail: reason === 'win' ? 'Applied to your stock when this round ended.' : 'Applied when you left this round.',
      before, after: before + effect.amount, amount: effect.amount,
    };
  }
  return {
    title: 'No stock change',
    detail: reason === 'win' ? 'Your run ended before the bonus could be applied.'
      : reason === 'leave' ? 'No active stock was available for a leave penalty.'
        : player?.rank == null ? 'At least two remaining players are needed to award a winner.'
          : 'Only first place earns the 30% bonus. Your stock is unchanged.',
    before: null, after: null, amount: 0,
  };
}

export function competitionOutcome(community: Community, userId: string): string {
  const player = community.players.find(player => player.id === userId);
  if (!player) return 'Final standings';
  if (player.left) return 'You left this round.';
  if (player.rank === null) return 'No winner this round. Fewer than two players remained.';
  if (player.rank === 1) return community.players.some(other => other.id !== userId && !other.left && other.rank === 1)
    ? 'You tied for first place.' : 'You finished first.';
  return `You finished in place ${player.rank}.`;
}

// A round can have a placing without awarding a winner (fewer than two remain).
export function competitionPlacement(community: Community, player: Player): number | null {
  if (player.rank !== null) return player.rank;
  if (community.status !== 'finished' || community.startsAt === null) return null;
  return community.players.filter(other => !other.left && (player.left || other.progress > player.progress)).length + 1;
}
