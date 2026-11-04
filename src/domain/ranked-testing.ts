import { DAILY_CHALLENGE, RANKED_DAY, REVIEW_WINDOW, ratingChange, type RankedSnapshot } from './ranked';
import { dateAt, type Completion, type State } from './model';

// Replay today's objectives locally, preserving older history and future real actions.
export function rankedTestState(state: State, match: NonNullable<RankedSnapshot['match']>, completions: Completion[]): State {
  const date = dateAt(match.startsAt, state.zone || 'UTC', state.dayBoundaryFrom ?? Infinity);
  return { ...state, completions: [...state.completions.filter(c => c.date !== date || (c.recordedAt ?? c.at) >= match.startsAt || c.quitOutcome !== undefined), ...completions] };
}

export function rankedTestStart(snapshot: RankedSnapshot, now: number): RankedSnapshot {
  const next = structuredClone(snapshot), match = next.match;
  if (match?.id === 'private-test' && match.status === 'active' && now < match.startsAt) {
    match.startsAt = now; match.endsAt = now + RANKED_DAY; match.reviewEndsAt = match.endsAt + REVIEW_WINDOW;
  }
  return next;
}

export function rankedTestMatch(owner: string, rating: number, now: number): RankedSnapshot {
  return { rating, queue: null, history: [], match: { id: 'private-test', challenge: DAILY_CHALLENGE.id, status: 'active', startsAt: now, endsAt: now + RANKED_DAY, reviewEndsAt: now + RANKED_DAY + REVIEW_WINDOW, evidence: [], movements: [], players: [owner, 'test-alex', 'test-sam'].map((id, index) => ({ id, name: ['You', 'Test Alex', 'Test Sam'][index], rating, code: 'TEST', left: false, score: 0, rank: null, change: null })) } };
}
export function rankedTestProgress(snapshot: RankedSnapshot, user: string, at = Date.now()): RankedSnapshot {
  const next = structuredClone(snapshot), player = next.match?.players.find(player => player.id === user);
  if (next.match?.status === 'active' && at >= next.match.startsAt && player) {
    player.score += 5;
    (next.match.movements ??= []).push({ user, at: Math.min(next.match.endsAt, Math.max(next.match.startsAt, at)), amount: 5 });
  }
  return next;
}
export function rankedTestUpload(snapshot: RankedSnapshot, user: string, completion: Completion, caption: string, at: number): RankedSnapshot {
  const next = structuredClone(snapshot), match = next.match, player = match?.players.find(player => player.id === user);
  if (!match || match.id !== 'private-test' || match.status !== 'active' || !player || player.left || at < match.startsAt || at >= match.endsAt) throw Error('This test round no longer accepts photos.');
  if (completion.undone !== null || completion.quitOutcome === 'relapse' || (completion.reward ?? 5) <= 0 || completion.at < match.startsAt || (completion.recordedAt ?? completion.at) < match.startsAt || (completion.recordedAt ?? completion.at) > at) throw Error('Complete this objective during the test round first.');
  if (match.evidence.some(e => e.user === user && e.completion === completion.id)) return next;
  const reward = completion.reward ?? 5;
  match.evidence.push({ id: `test:${user}:${completion.id}`, user, completion: completion.id, caption, reward, slot: 1 + Math.max(0, ...match.evidence.filter(e => e.user === user).map(e => e.slot)), at, completedAt: completion.recordedAt ?? completion.at, status: 'accepted', voted: false, flags: 0 });
  player.score += reward;
  (match.movements ??= []).push({ user, at, amount: reward });
  return next;
}
export function rankedTestFinish(snapshot: RankedSnapshot): RankedSnapshot {
  const next = structuredClone(snapshot), match = next.match;
  if (!match || match.status !== 'active') return next;
  match.status = 'finished';
  for (const player of match.players) {
    player.rank = 1 + match.players.filter(other => other.score > player.score).length;
    player.change = Math.max(-player.rating, ratingChange(player.score, match.players.filter(other => other.id !== player.id).map(other => other.score)));
  }
  next.history = [match]; next.match = null;
  return next;
}
