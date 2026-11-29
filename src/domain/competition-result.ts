import { communityPlacementPercent, isSimulatedOpponent, type Community, type CompetitiveLocal, type CourseEffect, type Player } from './competitive';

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
  const effect = effects.find(effect => effect.id === `${community.id}:${userId}:${effect.reason}`);
  if (community.testing) {
    const finishers = community.players.filter(other => !other.left);
    const percent = player?.left ? -10 : player?.rank == null ? 0
      : communityPlacementPercent(player.rank, finishers.filter(other => other.rank === player.rank).length, finishers.length);
    return {
      title: percent ? `${signedPercent(percent)} test ${percent > 0 ? 'bonus' : 'penalty'}` : 'No stock change',
      detail: 'Simulated round. Your saved stock is unchanged.', before: null, after: null, amount: 0,
    };
  }
  if (effect && effect.amount !== 0) {
    const before = effect.amount / (effect.factor - 1);
    const percent = Math.round((effect.factor - 1) * 100);
    const label = effect.reason === 'leave' ? 'leave penalty' : percent > 0 ? 'stock bonus' : 'stock penalty';
    return {
      title: `${signedPercent(percent)} ${label}`,
      detail: effect.reason === 'leave' ? 'Applied when you left this round.' : 'Applied to your stock when this round ended.',
      before, after: before + effect.amount, amount: effect.amount,
    };
  }
  if (community.players.some(player => isSimulatedOpponent(player.id))) return {
    title: 'No stock change', detail: 'Practice results carry no stock rewards or penalties.', before: null, after: null, amount: 0,
  };
  return {
    title: 'No stock change',
    detail: effect ? 'Your run ended before the stock change could be applied.'
      : player?.left ? 'No active stock was available for a leave penalty.'
        : player?.rank == null ? 'At least two remaining players are needed to award a winner.'
          : 'No placement change was applied to your stock.',
    before: null, after: null, amount: 0,
  };
}

function signedPercent(percent: number) {
  return `${percent > 0 ? '+' : '−'}${Math.abs(percent)}%`;
}

export function communityStandingPercent(player: Player) {
  if (player.left) return -10;
  return player.placementPercent ?? (player.rank === 1 ? 30 : 0);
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
