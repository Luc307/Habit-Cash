import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, planFor } from '../src/domain/model';
import { tickWeeklyProgress } from '../src/domain/tick-progress';

test('Tick counts only elapsed, recorded plan days and honors undone check-ins', () => {
  const state = emptyState();
  state.zone = 'Europe/Berlin';
  state.items.push({
    id: 'walk', title: 'Walk', kind: 'habit', created: Date.parse('2026-11-16T12:00Z'), due: null,
    versions: [{ from: '2026-11-16', days: [1, 2, 3], category: 'body', archived: false }],
  });
  for (const date of ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-22', '2026-11-23']) {
    state.plans.push(planFor(state, date));
  }
  for (const [date, undone] of [['2026-11-16', null], ['2026-11-17', 1], ['2026-11-23', null]] as const) {
    state.completions.push({ id: date, at: 0, item: 'walk', date, run: null, undone });
  }
  const result = tickWeeklyProgress(state, '2026-11-23');
  assert.equal(result?.item.title, 'Walk');
  assert.deepEqual(result?.dates, ['2026-11-16', '2026-11-17', '2026-11-18']);
  assert.equal(result?.completed, 1);
});

test('Tick waits for more than one planned day before reflecting on a habit', () => {
  const state = emptyState();
  state.zone = 'UTC';
  state.items.push({
    id: 'walk', title: 'Walk', kind: 'habit', created: Date.parse('2026-11-23T12:00Z'), due: null,
    versions: [{ from: '2026-11-23', days: [1, 2, 3], category: 'body', archived: false }],
  });
  state.plans.push(planFor(state, '2026-11-23'));
  assert.equal(tickWeeklyProgress(state, '2026-11-24'), undefined);
});

test('Tick excludes former task completions and waits for missing scheduled plans', () => {
  const state = emptyState();
  state.zone = 'UTC';
  state.items.push({
    id: 'walk', title: 'Walk', kind: 'habit', created: Date.parse('2026-11-16T12:00Z'), due: null,
    versions: [{ from: '2026-11-16', days: [1, 2, 3], category: 'body', archived: false }],
  });
  for (const date of ['2026-11-16', '2026-11-17']) state.plans.push(planFor(state, date));
  const date = '2026-11-16';
  state.completions.push({ id: 'task-check', at: 0, item: 'walk', date, run: null, undone: null, kind: 'task' });
  assert.equal(tickWeeklyProgress(state, '2026-11-23'), undefined);
  state.plans.push(planFor(state, '2026-11-18'));
  assert.equal(tickWeeklyProgress(state, '2026-11-23')?.completed, 0);
});
