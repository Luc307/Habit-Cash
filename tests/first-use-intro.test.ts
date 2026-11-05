import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldReplayIntroduction } from '../src/domain/first-use-intro';

test('plain 6 replays the introduction, unrelated keys do not', () => {
  assert.equal(shouldReplayIntroduction({ key: '6' }, false), true);
  for (const key of ['7', 'Escape', 'Enter', '^', 'F6']) {
    assert.equal(shouldReplayIntroduction({ key }, false), false);
  }
});

test('typing and keyboard shortcuts never trigger introduction replay', () => {
  assert.equal(shouldReplayIntroduction({ key: '6' }, true), false);
  for (const modifier of ['repeat', 'altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    assert.equal(shouldReplayIntroduction({ key: '6', [modifier]: true }, false), false);
  }
});
