import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartPoints, emptyState, initializeTracking, replay } from '../src/domain/model';
import { restoreState, storedState } from '../src/data/persistence';

test('first launch starts at 100 with real chart data and preserves the run on reopening', () => {
  const at = Date.parse('2026-10-17T12:00:00Z');
  const state = emptyState(); state.zone = 'UTC';
  initializeTracking(state, at);
  assert.equal(state.runs.length, 1);
  assert.equal(state.runs[0].start, at);
  assert.equal(replay(state, at)[state.runs[0].id].value, 100);
  assert.ok(chartPoints(state, state.runs[0], at, 7).every(p => p.at === at && p.value === 100));
  const reopened = restoreState(JSON.parse(JSON.stringify(storedState(state))));
  initializeTracking(reopened, at + 3600000);
  assert.deepEqual(reopened.runs, state.runs);
  assert.ok(Math.abs(replay(reopened, Date.parse('2026-10-18T04:00:00Z'))[state.runs[0].id].value - 95) < 1e-8);
});
