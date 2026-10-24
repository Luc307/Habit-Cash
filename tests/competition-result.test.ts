import { test } from 'node:test';
import assert from 'node:assert/strict';
import { competitionOutcome } from '../src/domain/competition-result';
import type { Community, Player } from '../src/domain/competitive';

const player = (id: string, rank: number | null, left = false): Player => ({
  id, rank, left, name: id, value: 100, index: 100, progress: 0, styleIndex: 0, points: [],
});
const round = (...players: Player[]): Community => ({
  id: 'round', name: 'Round', code: 'CODE', creator: 'you', duration: 1,
  status: 'finished', startsAt: 0, endsAt: 86400000, players,
});

test('finished results distinguish wins, ties, placements, departures and unranked rounds', () => {
  assert.equal(competitionOutcome(round(player('you', 1), player('other', 2)), 'you'), 'You finished first.');
  assert.equal(competitionOutcome(round(player('you', 1), player('other', 1)), 'you'), 'You tied for first place.');
  assert.equal(competitionOutcome(round(player('you', 2), player('other', 1)), 'you'), 'You finished in place 2.');
  assert.equal(competitionOutcome(round(player('you', null, true)), 'you'), 'You left this round.');
  assert.equal(competitionOutcome(round(player('you', null)), 'you'), 'No winner this round. Fewer than two players remained.');
  assert.equal(competitionOutcome(round(player('other', 1)), 'you'), 'Final standings');
});
