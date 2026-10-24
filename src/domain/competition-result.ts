import type { Community } from './competitive';

export function competitionOutcome(community: Community, userId: string): string {
  const player = community.players.find(player => player.id === userId);
  if (!player) return 'Final standings';
  if (player.left) return 'You left this round.';
  if (player.rank === null) return 'No winner this round. Fewer than two players remained.';
  if (player.rank === 1) return community.players.some(other => other.id !== userId && !other.left && other.rank === 1)
    ? 'You tied for first place.' : 'You finished first.';
  return `You finished in place ${player.rank}.`;
}
