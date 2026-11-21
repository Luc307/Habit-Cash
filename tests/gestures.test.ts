import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldDismissSheet } from '../src/domain/gestures';

test('sheet dismissal distinguishes deliberate pulls and flicks from taps, upward swipes and short drags', () => {
  assert.equal(shouldDismissSheet(130, 0, 700), true);
  assert.equal(shouldDismissSheet(75, 0, 400), true);
  assert.equal(shouldDismissSheet(24, .8, 700), true);
  for (const [distance, velocity] of [[0, 0], [10, 2], [60, .1], [-50, -1], [40, -.8]]) {
    assert.equal(shouldDismissSheet(distance, velocity, 700), false);
  }
});
