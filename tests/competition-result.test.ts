import { test } from 'node:test';
import assert from 'node:assert/strict';
import { competitionImpact, competitionOutcome, competitionPlacement, liveCompetitionResult, pendingCompetitionResult } from '../src/domain/competition-result';
import { communityPlacementPercent } from '../src/domain/competitive';
import { preferredCompetitionMode } from '../src/domain/competition-mode';
import type { RankedSnapshot } from '../src/domain/ranked';
import type { Community, CompetitiveLocal, Player } from '../src/domain/competitive';

const player = (id: string, rank: number | null, left = false): Player => ({
  id, rank, left, name: id, value: 100, index: 100, progress: 0, styleIndex: 0, points: [],
});

test('cutscene shows the recorded effect for this round, without changing it', () => {
  const effects = [{ id: 'round:you:win', run: 'run', at: 86400000, factor: 1.3, reason: 'win' as const, amount: 30 }];
  const before = structuredClone(effects);
  const impact = competitionImpact(round(player('you', 1), player('other', 2)), 'you', effects);
  assert.equal(impact.title, '+30% stock bonus');
  assert.ok(Math.abs(impact.before! - 100) < 0.00001);
  assert.ok(Math.abs(impact.after! - 130) < 0.00001);
  assert.equal(impact.amount, 30);
  assert.deepEqual(effects, before);
  assert.deepEqual(competitionImpact(round(player('you', 1)), 'you', effects), impact);
});

test('cutscene distinguishes simulations, ended runs, departures and no reward', () => {
  const penaltyEffect = { id: 'round:you:placement', run: 'run', at: 1, factor: .9, reason: 'placement' as const, amount: -10 };
  const won = round(player('you', 1), player('other', 2));
  assert.equal(competitionImpact({ ...won, testing: true }, 'you', []).title, '+30% test bonus');
  assert.equal(competitionImpact({ ...won, testing: true }, 'you', []).before, null);
  assert.equal(competitionImpact(won, 'you', []).title, 'No stock change');
  assert.match(competitionImpact(won, 'you', [{ ...penaltyEffect, id: 'round:you:placement', reason: 'placement', amount: 0 }]).detail, /run ended/);
  const departure = round(player('you', null, true), player('other', null));
  const penalty = competitionImpact(departure, 'you', [{ id: 'round:you:leave', run: 'run', at: 1, factor: .9, reason: 'leave', amount: -10 }]);
  assert.equal(penalty.title, '−10% leave penalty');
  assert.ok(Math.abs(penalty.after! - 90) < .00001);
  assert.equal(competitionImpact({ ...departure, testing: true }, 'you', []).title, '−10% test penalty');
  assert.equal(competitionImpact(round(player('you', 2), player('other', 1)), 'you', [penaltyEffect]).title, '−10% stock penalty');
  assert.match(competitionImpact(round(player('you', null)), 'you', []).detail, /At least two/);
  assert.equal(competitionImpact(won, 'you', [{ id: 'older:you:win', run: 'run', at: 0, factor: 1.3, reason: 'win', amount: 300 }]).amount, 0);
});
test('results explain that a Community round with a simulated opponent has no stock stakes', () => {
  const practice = round(player('you', 1), player('simulation:round:0', 2));
  assert.deepEqual(competitionImpact(practice, 'you', []), {
    title: 'No stock change', detail: 'Practice results carry no stock rewards or penalties.', before: null, after: null, amount: 0,
  });
});

test('community placement scales across the field and shares tied outcomes', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(rank => communityPlacementPercent(rank, 1, 5)), [30, 15, 0, -5, -10]);
  assert.equal(communityPlacementPercent(1, 2, 4), 20);
  assert.equal(communityPlacementPercent(1, 4, 4), 0);
  assert.equal(communityPlacementPercent(1, 1, 1), 0);
});
const round = (...players: Player[]): Community => ({
  id: 'round', name: 'Round', code: 'CODE', creator: 'you', duration: 1,
  status: 'finished', startsAt: 0, endsAt: 86400000, players,
});

test('only undismissed results are eligible when Competitive is tapped', () => {
  const finished = round(player('you', 1), player('other', 2));
  const local: CompetitiveLocal = { account: 'you', linkedRun: null, outbox: [], rejected: [], seen: [], snapshot: {
    user: { id: 'you', name: 'You' }, serverTime: 86400000, community: null, latestResult: finished,
    history: [finished], effects: [], linkedRun: null, personalValue: null,
  } };
  assert.equal(pendingCompetitionResult(undefined), null);
  assert.equal(pendingCompetitionResult(local), 'round');
  assert.equal(liveCompetitionResult(local, 'round', true), 'round', 'a viewed round finishing opens its finale');
  assert.equal(liveCompetitionResult(local, 'round', false), null, 'background tabs never open a finale');
  assert.equal(liveCompetitionResult(local, null, true), null, 'startup never replays an old result');
  assert.equal(liveCompetitionResult(local, 'another-round', true), null);
  local.dismissedResults = ['round'];
  assert.equal(liveCompetitionResult(local, 'round', true), null, 'Exit never reopens the finale');
  assert.equal(pendingCompetitionResult(JSON.parse(JSON.stringify(local))), null, 'dismissal survives reload');
  assert.equal(local.snapshot!.history.length, 1, 'dismissal preserves round history');
  local.snapshot!.latestResult = { ...finished, id: 'next-round' };
  assert.equal(pendingCompetitionResult(local), 'next-round');
  local.snapshot!.community = { ...finished, id: 'active-round', status: 'active' };
  assert.equal(pendingCompetitionResult(local), null, 'old results never interrupt an active community');
  local.snapshot!.community.status = 'finished';
  assert.equal(pendingCompetitionResult(local), 'active-round');
});

test('finished results distinguish wins, ties, placements, departures and unranked rounds', () => {
  assert.equal(competitionOutcome(round(player('you', 1), player('other', 2)), 'you'), 'You finished first.');
  assert.equal(competitionOutcome(round(player('you', 1), player('other', 1)), 'you'), 'You tied for first place.');
  assert.equal(competitionOutcome(round(player('you', 2), player('other', 1)), 'you'), 'You finished in place 2.');
  assert.equal(competitionOutcome(round(player('you', null, true)), 'you'), 'You left this round.');
  assert.equal(competitionOutcome(round(player('you', null)), 'you'), 'No winner this round. Fewer than two players remained.');
  assert.equal(competitionOutcome(round(player('other', 1)), 'you'), 'Final standings');
});


test('no-winner rounds still display placements without granting a winner', () => {
  const remaining = player('you', null), departed = player('other', 2, true);
  const community = round(remaining, departed);
  assert.equal(competitionPlacement(community, remaining), 1);
  assert.equal(competitionPlacement(community, departed), 2);
  assert.match(competitionOutcome(community, 'you'), /No winner/);
  assert.equal(competitionImpact(community, 'you', []).amount, 0);
  assert.equal(competitionPlacement({ ...community, status: 'lobby', startsAt: null }, remaining), null);
});
test('Compete opens the live round, ahead of a queue or an upcoming ranked lobby', () => {
  const now = 1000;
  const activeRound = { status: 'active' } as Community;
  const communityLobby = { status: 'lobby' } as Community;
  const ranked = { match: { status: 'active', startsAt: 2000 } } as RankedSnapshot;
  assert.equal(preferredCompetitionMode(undefined, null, now), 'community');
  assert.equal(preferredCompetitionMode(activeRound, { queue: { challenge: 'habits', joinedAt: 0 } } as RankedSnapshot, now), 'community');
  assert.equal(preferredCompetitionMode(communityLobby, ranked, now), 'ranked');
  assert.equal(preferredCompetitionMode(activeRound, ranked, now), 'community');
  assert.equal(preferredCompetitionMode(activeRound, ranked, 3000), 'ranked');
});
