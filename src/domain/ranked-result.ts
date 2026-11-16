import type { RankedSnapshot } from './ranked';

export function pendingRankedResult(snapshot: RankedSnapshot | null, dismissed: string[] = []) {
  const result = snapshot?.history[0];
  return !snapshot?.match && result?.status === 'finished' && !dismissed.includes(`ranked:${result.id}`) ? result : null;
}

export function rankedResultRating(snapshot: RankedSnapshot, userId: string, testing = false, matchId = snapshot.history[0]?.id) {
  const index = snapshot.history.findIndex(match => match.id === matchId);
  const player = snapshot.history[index]?.players.find(player => player.id === userId);
  const change = player?.change ?? 0;
  // API ratings already include the settled change; simulations retain starting ratings.
  const laterChange = snapshot.history.slice(0, Math.max(0, index)).reduce((sum, match) => sum + (match.players.find(player => player.id === userId)?.change ?? 0), 0);
  const after = testing ? (player?.rating ?? snapshot.rating) + change : snapshot.rating - laterChange;
  return { before: after - change, after, change, testing };
}
