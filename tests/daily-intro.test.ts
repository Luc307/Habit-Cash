import assert from 'node:assert/strict';
import test from 'node:test';
import { claimDailyIntro, introPreviewForKey, needsDailyIntro } from '../src/domain/daily-intro';
import { emptyState } from '../src/domain/model';

test('only the first opening of the planning day plays before four hours away', () => {
  const state = emptyState(); state.zone = 'Europe/Berlin';
  assert.equal(claimDailyIntro(state, Date.parse('2026-11-01T20:00:00Z')), true);
  delete state.introPending;
  state.introClosedAt = Date.parse('2026-11-01T22:59:58Z');
  const saved = structuredClone(state);
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-01T22:59:59Z')), false);
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-01T23:00:00Z')), true);
  delete saved.introPending;
  assert.equal(claimDailyIntro(saved, Date.parse('2026-11-01T23:00:01Z')), false);
});

test('four hours away plays the full intro again on the same planning day', () => {
  const state = emptyState(); state.zone = 'UTC';
  const closed = Date.parse('2026-11-03T12:00:00Z');
  assert.equal(claimDailyIntro(state, closed - 1000), true);
  delete state.introPending;
  state.introClosedAt = closed;
  assert.equal(claimDailyIntro(structuredClone(state), closed + 4 * 3600000 - 1), false);
  assert.equal(claimDailyIntro(state, closed + 4 * 3600000), true);
  delete state.introPending;
  assert.equal(claimDailyIntro(state, closed + 4 * 3600000 + 1), false);
});

test('interrupted full playback survives restart and stays full until completed', () => {
  const state = emptyState(); state.zone = 'UTC';
  const at = Date.parse('2026-11-03T12:00:00Z');
  assert.equal(claimDailyIntro(state, at), true);
  state.introClosedAt = at + 500;
  const restarted = JSON.parse(JSON.stringify(state));
  assert.equal(claimDailyIntro(restarted, at + 1000), true);
  delete restarted.introPending;
  assert.equal(claimDailyIntro(restarted, at + 2000), false);
});

test('brief returns stay short and a later four-hour absence plays the full intro', () => {
  const state = emptyState(); state.zone = 'UTC';
  const at = Date.parse('2026-11-03T05:00:00Z');
  claimDailyIntro(state, at);
  delete state.introPending;
  state.introClosedAt = at + 1000;
  assert.equal(claimDailyIntro(state, at + 2000), false);
  state.introClosedAt = at + 3000;
  assert.equal(claimDailyIntro(state, at + 3000 + 4 * 3600000), true);
});

test('opening checks skip short absences without mutating saved state', () => {
  const state = emptyState();
  state.zone = 'UTC';
  const at = Date.parse('2026-11-03T12:00:00Z');
  claimDailyIntro(state, at);
  delete state.introPending;
  state.introClosedAt = at;
  const saved = structuredClone(state);

  assert.equal(needsDailyIntro(state, at + 6 * 60_000), false);
  assert.equal(needsDailyIntro(state, at + 4 * 3600_000 - 1), false);
  assert.equal(needsDailyIntro(state, at + 4 * 3600_000), true);
  assert.equal(needsDailyIntro(state, at + 4 * 3600_000, at + 3 * 3600_000), false);
  assert.deepEqual(state, saved);
});

test('5 previews the full session intro and 6 previews the short intro', () => {
  assert.equal(introPreviewForKey({ key: '5' }, false), 'daily-preview');
  assert.equal(introPreviewForKey({ key: '6' }, false), 'quick-preview');
  for (const key of ['7', 'Escape', 'Enter', 'F6']) {
    assert.equal(introPreviewForKey({ key }, false), null);
  }
});

test('typing, modifier keys, and held keys do not trigger either intro preview', () => {
  for (const key of ['5', '6']) {
    assert.equal(introPreviewForKey({ key }, true), null);
    for (const modifier of ['repeat', 'altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      assert.equal(introPreviewForKey({ key, [modifier]: true }, false), null);
    }
  }
});
