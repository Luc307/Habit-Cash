import { addDays, dateAt, dayStart } from './model';

export const RANKED_DAY = 24 * 60 * 60 * 1000;
export const RANKED_ZONE = 'Europe/Berlin';

// All opponents share one instant, including across daylight-saving changes.
export function rankedStart(now: number) {
  return dayStart(addDays(dateAt(now, RANKED_ZONE), 1), RANKED_ZONE);
}
export const REVIEW_WINDOW = 12 * 60 * 60 * 1000;
export const PHOTO_RETENTION = 7 * RANKED_DAY;
export const RANKED_TARGET = 3;

export const DAILY_CHALLENGE = { id: 'habits', name: 'Competitive', evidence: 'Upload a photo of your completed objective. Both opponents can flag invalid evidence.' } as const;
// Keep descriptions for matches started before the single queue was introduced.
export const CHALLENGES = [
  DAILY_CHALLENGE,
  { id: 'daily', name: 'Daily match', evidence: 'Show your completed habit and include your photo code in the photo.' },
  { id: 'reading', name: 'Read & reflect', icon: 'Book', description: 'Read, then write one short reflection. Up to three reflections today.', evidence: 'Photograph the book and a different handwritten reflection for each point. Include your photo code on the paper.' },
  { id: 'practice', name: 'Make something', icon: 'Edit', description: 'Practice drawing or handwriting. Up to three original pieces today.', evidence: 'Photograph a different drawing or handwriting practice for each point. Include your photo code on the paper.' },
] as const;

export const LEAGUES = [
  { name: 'Bronze', minimum: 0 }, { name: 'Silver', minimum: 100 },
  { name: 'Gold', minimum: 250 }, { name: 'Platinum', minimum: 450 },
  { name: 'Diamond', minimum: 700 },
] as const;
export function leagueFor(rating = 0) { return [...LEAGUES].reverse().find(league => rating >= league.minimum) ?? LEAGUES[0]; }
export function leagueDivisions(index: number) {
  const league = LEAGUES[index], next = LEAGUES[index + 1];
  return next ? ['III', 'II', 'I'].map((division, step) => ({ name: `${league.name} ${division}`, minimum: league.minimum + Math.ceil((next.minimum - league.minimum) * step / 3) })) : [{ name: league.name, minimum: league.minimum }];
}
export function rankFor(rating = 0) {
  const ranks = LEAGUES.flatMap((_, index) => leagueDivisions(index));
  const current = [...ranks].reverse().find(rank => rating >= rank.minimum) ?? ranks[0];
  const next = ranks[ranks.indexOf(current) + 1];
  return { ...current, next, progress: next ? Math.max(0, Math.min(1, (rating - current.minimum) / (next.minimum - current.minimum))) : 1 };
}
// Pairwise points preserve ties and do not reward a match where everyone does nothing.
export function ratingChange(score: number, opponents: number[]) {
  return opponents.reduce((change, other) => change + (score === other ? 0 : score > other ? 15 : -15), 0);
}
export type EvidenceStatus = 'pending' | 'accepted' | 'disputed' | 'rejected';
export type RankedEvidence = { id: string; user: string; slot: number; at: number; completedAt?: number; completion?: string; reward?: number; status: EvidenceStatus; voted: boolean; flagged?: boolean; flags: number; caption?: string; reason?: string };
export type RankedPlayer = { id: string; name: string; rating: number; code: string; left: boolean; score: number; rank: number | null; change: number | null };
export type RankedMatch = { id: string; challenge: string; status: 'active' | 'review' | 'finished' | 'cancelled'; startsAt: number; endsAt: number; reviewEndsAt: number; players: RankedPlayer[]; evidence: RankedEvidence[]; movements?: { user: string; at: number; amount: number }[] };
export type RankedSnapshot = { rating: number; unread?: boolean; unreadResultIds?: string[]; queue: { challenge: string; joinedAt: number } | null; match: RankedMatch | null; history: RankedMatch[] };
export type EvidencePhoto = { id: string; photo: string; challenge: string; code: string; slot: number; caption?: string; reason?: string };
