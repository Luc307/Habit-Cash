import assert from 'node:assert/strict';
import test from 'node:test';
import { introPreviewForKey, needsDailyIntro } from '../src/domain/daily-intro';
import { emptyState } from '../src/domain/model';

test('the return opening requires more than three minutes away', () => {
  const state = emptyState();
  const closedAt = Date.parse('2026-11-03T12:00:00Z');
  state.introClosedAt = closedAt;
  assert.equal(needsDailyIntro(state, closedAt), false);
  assert.equal(needsDailyIntro(state, closedAt + 180_000), false);
  assert.equal(needsDailyIntro(state, closedAt + 180_001), true);
  assert.equal(needsDailyIntro(state, closedAt + 180_001, closedAt + 2), false);
});

test('midnight and a pending intro from an older version do not start the return opening', () => {
  const state = emptyState();
  state.zone = 'Europe/Berlin';
  state.introDay = '2026-11-01';
  state.introPending = true;
  assert.equal(needsDailyIntro(state, Date.parse('2026-11-01T23:00:00Z')), false);
});

test('only 5 previews the return intro, outside of editing and shortcuts', () => {
  assert.ok(introPreviewForKey({ key: '5' }, false));
  assert.equal(introPreviewForKey({ key: '6' }, false), null);
  assert.equal(introPreviewForKey({ key: '5' }, true), null);
  for (const modifier of ['repeat', 'altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    assert.equal(introPreviewForKey({ key: '5', [modifier]: true }, false), null);
  }
});
