import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeLeft } from '../src/domain/time-left';

test('time left uses nonempty units, singular labels and rounded-up hours', () => {
  const hour = 3600000;
  assert.equal(timeLeft((8760 + 2 * 720 + 3 * 168 + 4 * 24 + 5) * hour), '1 year, 2 months, 3 weeks, 4 days, 5 hours left');
  assert.equal(timeLeft((720 + 168 + 24 + 1) * hour), '1 month, 1 week, 1 day, 1 hour left');
  assert.equal(timeLeft(48 * hour), '2 days left');
  assert.equal(timeLeft(1), '1 hour left');
  assert.equal(timeLeft(0), '0 hours left');
  assert.equal(timeLeft(-hour), '0 hours left');
});
