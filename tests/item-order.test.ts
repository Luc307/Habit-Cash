import assert from 'node:assert/strict';
import test from 'node:test';
import { sortActionItems } from '../src/domain/item-order';
import { emptyState, type Item } from '../src/domain/model';

test('action lists group tasks, habits, quits, then sort by descending percentage and creation time', () => {
  const state = emptyState();
  state.zone = 'UTC';
  const item = (id: string, kind: Item['kind'], percent: number, created = 0): Item => ({
    id, title: id, kind, created, due: null,
    versions: [{ from: '2026-01-01', days: [], category: 'mind', archived: false, reward: percent, penalty: kind === 'quit' ? percent : 100 }],
  });
  const items = [item('quit-low', 'quit', 2), item('habit-low', 'habit', 1), item('task-new', 'task', 3, 2), item('quit-high', 'quit', 9), item('task-high', 'task', 8), item('habit-high', 'habit', 6), item('task-old', 'task', 3, 1)];
  const original = [...items];
  assert.deepEqual(sortActionItems(items, state, Date.parse('2026-10-31T12:00:00Z')).map(item => item.id), ['task-high', 'task-old', 'task-new', 'habit-high', 'habit-low', 'quit-high', 'quit-low']);
  assert.deepEqual(items, original);
});
