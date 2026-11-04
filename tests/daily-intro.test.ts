import assert from 'node:assert/strict';
import test from 'node:test';
import { claimDailyIntro } from '../src/domain/daily-intro';
import { emptyState } from '../src/domain/model';

test('only the first opening of the planning day plays before four hours away', () => {
  const state = emptyState(); state.zone = 'Europe/Berlin';
  assert.equal(claimDailyIntro(state, Date.parse('2026-11-01T23:00:00Z')), true);
  state.introClosedAt = Date.parse('2026-11-02T02:59:58Z');
  const saved = structuredClone(state);
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-02T02:59:59Z')), false);
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-02T03:00:00Z')), true);
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-02T03:00:01Z')), false);
});

test('four hours away plays the full intro again on the same planning day', () => {
  const state = emptyState(); state.zone = 'UTC';
  const closed = Date.parse('2026-11-03T12:00:00Z');
  assert.equal(claimDailyIntro(state, closed - 1000), true);
  state.introClosedAt = closed;
  assert.equal(claimDailyIntro(structuredClone(state), closed + 4 * 3600000 - 1), false);
  assert.equal(claimDailyIntro(state, closed + 4 * 3600000), true);
  assert.equal(claimDailyIntro(state, closed + 4 * 3600000 + 1), false);
});
