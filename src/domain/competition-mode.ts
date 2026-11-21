import type { Community } from './competitive';
import type { RankedSnapshot } from './ranked';

export type CompetitionMode = 'community' | 'ranked';

export function preferredCompetitionMode(community: Community | null | undefined, ranked: RankedSnapshot | null, now: number): CompetitionMode {
  const match = ranked?.match;
  const inMatch = match?.status === 'active' || match?.status === 'review';
  if (inMatch && (community?.status !== 'active' || match.startsAt <= now)) return 'ranked';
  if (community?.status === 'active' || community?.status === 'lobby') return 'community';
  return ranked?.queue ? 'ranked' : 'community';
}
