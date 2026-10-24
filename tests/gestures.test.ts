import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boundedPageIndex, boundedPageOffset, shouldDismissSheet } from '../src/domain/gestures';

test('sheet dismissal distinguishes deliberate pulls and flicks from taps, upward swipes and short drags', () => {
  assert.equal(shouldDismissSheet(130, 0, 700), true);
  assert.equal(shouldDismissSheet(75, 0, 400), true);
  assert.equal(shouldDismissSheet(24, .8, 700), true);
  for (const [distance, velocity] of [[0, 0], [10, 2], [60, .1], [-50, -1], [40, -.8]]) {
    assert.equal(shouldDismissSheet(distance, velocity, 700), false);
  }
});

test('page swipes stop at Home and Competitive without wrapping or exposing extra space', () => {
  for (const width of [320, 390, 1067]) {
    assert.equal(boundedPageOffset(-width * 3, width, 4), 0);
    assert.equal(boundedPageIndex(-width * 3, width, 4), 0);
    assert.equal(boundedPageOffset(width * 8, width, 4), width * 3);
    assert.equal(boundedPageIndex(width * 8, width, 4), 3);
    assert.equal(boundedPageIndex(width * 1.8, width, 4), 2);
    assert.equal(boundedPageOffset(width * 1.5, width, 4), width * 1.5);
  }
});
