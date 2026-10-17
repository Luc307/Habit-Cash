import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartScale, smoothChartPath, timeTicks } from '../src/domain/chart-scale';
import { categoryChoices, categoryStyle } from '../src/domain/categories';
import { emptyState, money, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

test('completion jumps draw smooth ramps without changing recorded points', () => {
  const points = [{ x: 0, y: 100 }, { x: 80, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 40 }, { x: 200, y: 42 }];
  const original = structuredClone(points), path = smoothChartPath(points);
  assert.deepEqual(points, original);
  assert.ok(path.includes('56,100'));
  assert.ok(path.includes('100,40'));
  assert.ok(path.endsWith('200,42'));
  assert.equal(smoothChartPath([{ x: 0, y: 100 }, { x: 0, y: 40 }]), 'M0,40');
  assert.equal(smoothChartPath([]), '');
  const early = smoothChartPath([{ x: 0, y: 100 }, { x: 1, y: 100 }, { x: 1, y: 40 }, { x: 100, y: 40 }]);
  assert.ok(early.includes('44,40'));
  assert.ok(early.startsWith('M0,100'));
  assert.ok(early.endsWith('100,40'));
  assert.ok(!/NaN|Infinity/.test(path));
});

test('chart scale uses whole ticks, covers data and keeps zero mode', () => {
  for (const values of [[0], [.001], [99.52, 100.03], [1, 105], [1000, 1151]]) {
    for (const zero of [false, true]) {
      const scale = chartScale(values, zero);
      assert.ok(scale.ticks.every(Number.isInteger));
      assert.ok(scale.min <= Math.min(...values));
      assert.ok(scale.max >= Math.max(...values));
      assert.ok(scale.max > scale.min);
      if (zero) assert.equal(scale.min, 0);
    }
  }
});

test('time labels use clean times and dates at local midnight, including DST', () => {
  const start = Date.parse('2026-10-24T21:00:00Z'), end = Date.parse('2026-10-25T07:00:00Z');
  const ticks = timeTicks(start, end, 'Europe/Berlin', 600);
  assert.ok(ticks.some(t => t.at === Date.parse('2026-10-24T22:00:00Z') && t.label === '25/10'));
  assert.ok(ticks.every(t => t.at >= start && t.at <= end && /^(\d{2}:\d{2}|\d{2}\/\d{2})$/.test(t.label)));
  assert.ok(ticks.every(t => t.label !== '00:00'));
});

test('four category choices preserve legacy IDs and colors survive backup', () => {
  const state = emptyState(); touch(state, Date.now());
  assert.deepEqual(categoryChoices(state.categories).map(c => c.name), ['Strength', 'Intelligence', 'Focus', 'Discipline']);
  assert.equal(categoryStyle(state.categories[2]).id, 'focus');
  state.preferences.categoryColors = { focus: '#80FFE8' };
  assert.deepEqual(parseBackup(JSON.stringify(state)).preferences.categoryColors, state.preferences.categoryColors);
  state.preferences.categoryColors.focus = 'invalid';
  assert.throws(() => parseBackup(JSON.stringify(state)), /Invalid backup/);
  assert.equal(money(100.25), '$ 100.25');
});
