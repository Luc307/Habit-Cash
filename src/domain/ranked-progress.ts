import type { Community } from './competitive';
import { dateAt, done, planFor, versionAt, type State, type Item, type Completion } from './model';
import type { RankedMatch } from './ranked';

export function rankedObjectives(state: State, match: RankedMatch, now: number) {
  const date = dateAt(Math.min(now, match.endsAt - 1), state.zone || 'UTC', state.dayBoundaryFrom ?? Infinity);
  const planned = new Set(planFor(state, date).entries.map(entry => entry.item));
  return state.items.flatMap<{ key: string; date: string; item: Item; completion?: Completion; blocked?: string }>(item => {
    const completions = state.completions.filter(c => c.item === item.id && !c.undone && c.quitOutcome !== 'relapse' && (c.recordedAt ?? c.at) >= match.startsAt && (c.recordedAt ?? c.at) <= now && c.at >= match.startsAt && c.at <= now && c.at < match.endsAt && (c.reward ?? 5) > 0);
    const rows = completions.map(completion => ({ key: `${item.id}:${completion.date}`, date: completion.date, item, completion }));
    const version = versionAt(item.versions, date), kind = version?.kind ?? item.kind;
    if (version && !item.deleted && !version.archived && kind !== 'quit' && (version.reward ?? 5) > 0 && !rows.some(row => row.date === date)) {
      const completion = done(state, item, date);
      if (kind === 'task' && completion && completion.date < date) return rows;
      const blocked = completion ? 'Completed outside this round' : kind === 'habit' && !planned.has(item.id) ? 'Not scheduled today' : undefined;
      return [...rows, { key: `${item.id}:${date}`, date, item, completion, blocked }];
    }
    return rows;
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
