import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAppearance } from '../src/domain/appearance';

const local = (hour: number, minute = 0) => new Date(2026, 9, 27, hour, minute);

test('manual overrides device; device overrides the local clock', () => {
  assert.equal(resolveAppearance('light', 'dark', local(23)), 'light');
  assert.equal(resolveAppearance('dark', 'light', local(12)), 'dark');
  assert.equal(resolveAppearance(undefined, 'dark', local(12)), 'dark');
  assert.equal(resolveAppearance(undefined, 'light', local(23)), 'light');
  // Clearing the override resumes device preference immediately.
  assert.equal(resolveAppearance(undefined, 'light', local(23)), 'light');
});

test('unavailable appearance follows 07:00 through 18:59 in device local time', () => {
  for (const device of [null, undefined, 'unspecified']) {
    for (const [hour, minute, expected] of [[0, 0, 'dark'], [6, 59, 'dark'], [7, 0, 'light'], [18, 59, 'light'], [19, 0, 'dark'], [23, 59, 'dark']] as const) {
      assert.equal(resolveAppearance(undefined, device, local(hour, minute)), expected);
    }
  }
});
