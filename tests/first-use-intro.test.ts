import test from 'node:test';
import assert from 'node:assert/strict';
import { canAdvanceIntroduction, completeIntroduction, INTRO_PHASES, shouldReplayIntroduction } from '../src/domain/first-use-intro';
import { emptyState } from '../src/domain/model';

test('only middle scenes can advance, beginning exactly one second after entry', () => {
  for (const phase of [1, 2, 3]) {
    assert.equal(canAdvanceIntroduction(phase, 999), false);
    assert.equal(canAdvanceIntroduction(phase, 1000), true);
    assert.equal(canAdvanceIntroduction(phase, 8000), true);
  }
  for (const phase of [-1, 0, 4, 5]) assert.equal(canAdvanceIntroduction(phase, 8000), false);
  assert.equal(canAdvanceIntroduction(1, NaN), false);
});

test('introduction completes only on a valid final preference, without changing tracking data', () => {
  const state = emptyState(), before = structuredClone(state);
  for (const phase of [0, 1, 2, 3]) assert.equal(completeIntroduction(state, phase, 'ads'), false);
  assert.equal(completeIntroduction(state, 4, 'unknown'), false);
  assert.deepEqual(state, before);
  assert.equal(INTRO_PHASES.at(-1)?.duration, null);
  for (const option of ['ads', 'one-time']) {
    const chosen = structuredClone(before);
    assert.equal(completeIntroduction(chosen, 4, option), true);
    assert.equal(chosen.tourCompleted, true);
    assert.equal(chosen.introFunding, option);
    assert.deepEqual({ ...chosen, tourCompleted: undefined, introFunding: undefined }, { ...before, tourCompleted: undefined, introFunding: undefined });
  }
});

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
