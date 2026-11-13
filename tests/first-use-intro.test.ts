import test from 'node:test';
import assert from 'node:assert/strict';
import { createIntroDemo, completeIntroduction, shouldReplayIntroduction, shouldShowIntroOnRoute } from '../src/domain/first-use-intro';
import { emptyState } from '../src/domain/model';

test('web privacy and account controls remain accessible before onboarding', () => {
  for (const route of ['/delete-account', '/account', '/privacy', '/safety-privacy', '/terms', '/support', '/content-rules']) {
    assert.equal(shouldShowIntroOnRoute('web', route), false, route);
    assert.equal(shouldShowIntroOnRoute('ios', route), true, route);
    assert.equal(shouldShowIntroOnRoute('android', route), true, route);
  }
  assert.equal(shouldShowIntroOnRoute('web', '/'), true);
});

const clock = Date.parse('2026-11-14T12:00:00Z');
const habit = { title: 'Read 5 pages', days: [1, 3, 5], reward: 12 };

test('the intro demonstrates the selected reward even on an unscheduled day', () => {
  assert.deepEqual(createIntroDemo(habit, clock), { before: 100, after: 112 });
});

test('finishing onboarding saves only the objective and leaves the trial check-in behind', () => {
  const state = emptyState();
  state.zone = 'UTC';
  state.introFunding = 'ads';
  completeIntroduction(state, habit, clock);
  completeIntroduction(state, habit, clock);
  assert.equal(state.tourCompleted, true);
  assert.equal(state.introFunding, 'ads');
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].title, habit.title);
  assert.deepEqual(state.items[0].versions.at(-1)?.days, habit.days);
  assert.equal(state.items[0].versions.at(-1)?.reward, habit.reward);
  assert.deepEqual(state.completions, []);
});

test('finishing onboarding preserves an existing objective', () => {
  const state = emptyState();
  state.zone = 'UTC';
  completeIntroduction(state, habit, clock);
  state.tourCompleted = false;
  completeIntroduction(state, { ...habit, title: 'Another habit' }, clock);
  assert.equal(state.tourCompleted, true);
  assert.deepEqual(state.items.map(item => item.title), [habit.title]);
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
