import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingRankedResult, rankedResultRating } from '../src/domain/ranked-result';
import { rankedTestFinish, rankedTestMatch, rankedTestProgress } from '../src/domain/ranked-testing';
import { rankedCommunity } from '../src/domain/ranked-progress';
import { competitionOutcome } from '../src/domain/competition-result';

test('ranked finale waits for final results and persists dismissal independently of Community', () => {
  const active = rankedTestMatch('you', 100, 1000);
  assert.equal(pendingRankedResult(null), null);
  assert.equal(pendingRankedResult(active), null);
  const review = structuredClone(active);
  review.match!.status = 'review';
  assert.equal(pendingRankedResult(review), null);
  const finished = rankedTestFinish(active);
  assert.equal(pendingRankedResult(finished)?.id, 'private-test');
  assert.equal(pendingRankedResult(finished, ['private-test'])?.id, 'private-test');
  const saved = JSON.parse(JSON.stringify(['ranked:private-test']));
  assert.equal(pendingRankedResult(finished, saved), null);
  assert.equal(pendingRankedResult({ ...finished, match: active.match }), null);
  const cancelled = structuredClone(finished);
  cancelled.history[0].status = 'cancelled';
  assert.equal(pendingRankedResult(cancelled), null);
});

test('ranked finale shares standings and reports settled Elo without changing scores or stock', () => {
  const active = rankedTestMatch('you', 10, 1000);
  const won = rankedTestFinish(rankedTestProgress(active, 'you', 2000));
  const before = structuredClone(won);
  assert.deepEqual(rankedResultRating({ ...won, rating: 40 }, 'you'), { before: 10, after: 40, change: 30, testing: false });
  assert.equal(competitionOutcome(rankedCommunity(won.history[0], 3000), 'you'), 'You finished first.');
  assert.deepEqual(rankedResultRating(won, 'you', true), { before: 10, after: 40, change: 30, testing: true });
  assert.deepEqual(won, before);
  const lost = rankedTestFinish(rankedTestProgress(rankedTestProgress(active, 'test-alex'), 'test-sam'));
  assert.deepEqual(rankedResultRating({ ...lost, rating: 0 }, 'you'), { before: 10, after: 0, change: -10, testing: false });
  const tied = rankedTestFinish(active);
  assert.equal(rankedResultRating(tied, 'you').change, 0);
  assert.equal(competitionOutcome(rankedCommunity(tied.history[0], 3000), 'you'), 'You tied for first place.');
});
