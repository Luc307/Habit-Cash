import type { Community } from './competitive';
import type { State, Item, Completion } from './model';
import type { RankedMatch } from './ranked';

export function rankedObjectives(state: State, match: RankedMatch, now: number) {
  return state.items.flatMap<{ item: Item; completion: Completion }>(item => {
    const completions = state.completions.filter(c => c.item === item.id && !c.undone && c.quitOutcome !== 'relapse' && (c.recordedAt ?? c.at) >= match.startsAt && (c.recordedAt ?? c.at) <= now && c.at >= match.startsAt && c.at <= now && c.at < match.endsAt && (c.reward ?? 5) > 0);
    return completions.map(completion => ({ item, completion }));
  });
}

// Reuse Community's chart with competition-only credit. Personal stock never changes here.
export function rankedCommunity(match: RankedMatch, now: number): Community {
  return { id: match.id, name: 'Competitive', code: '', creator: '', duration: 1, status: match.status === 'review' ? 'active' : match.status,
    startsAt: match.startsAt, endsAt: match.endsAt,
    players: match.players.map((player, styleIndex) => {
      let value = 100;
      const points = [{ at: match.startsAt, value, index: value }];
      for (const movement of (match.movements ?? []).filter(movement => movement.user === player.id)) {
        value += movement.amount;
        points.push({ at: movement.at, value, index: value });
      }
      if (!match.movements?.length) value = 100 + player.score;
      points.push({ at: Math.max(points.at(-1)!.at, Math.min(now, match.reviewEndsAt)), value, index: value });
      return { ...player, styleIndex, value, index: value, progress: player.score, points };
    }) };
}
