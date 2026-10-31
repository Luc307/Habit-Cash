import type { RankedSnapshot } from './ranked';

export function pendingRankedResult(snapshot: RankedSnapshot | null, dismissed: string[] = []) {
  const result = snapshot?.history[0];
  return !snapshot?.match && result?.status === 'finished' && !dismissed.includes(`ranked:${result.id}`) ? result : null;
}

export function rankedResultRating(snapshot: RankedSnapshot, userId: string, testing = false) {
  const player = snapshot.history[0]?.players.find(player => player.id === userId);
  const change = player?.change ?? 0;
  // API ratings already include the settled change; simulations retain starting ratings.
  const after = testing ? (player?.rating ?? snapshot.rating) + change : snapshot.rating;
  return { before: after - change, after, change, testing };
}
