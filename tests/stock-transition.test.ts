import test from 'node:test';
import assert from 'node:assert/strict';
import { compactStockHistory, stockFrame, stockTransition } from '../src/domain/stock-transition';

test('bonus, penalty, and interrupted transitions blend values and scale without overshooting', () => {
  const initial = stockFrame([{ at: 0, value: 100 }, { at: 1000, value: 100 }], 100);
  for (const value of [120, 80]) {
    const target = stockFrame([...initial.points, { at: 1000, value }], value);
    const halfway = stockTransition(initial, target, .5);
    assert.equal(halfway.value, (100 + value) / 2);
    assert.equal(halfway.points.at(-1)!.value, halfway.value);
    assert.equal(halfway.min, (initial.min + target.min) / 2);
    assert.equal(halfway.max, (initial.max + target.max) / 2);
    assert.equal(stockTransition(initial, target, 1), target);
    const undo = stockTransition(halfway, initial, .5);
    assert.equal(undo.value, (halfway.value + 100) / 2);
    assert.equal(undo.points.at(-1)!.value, undo.value);
    assert.equal(initial.points.at(-1)!.value, 100);
  }
});

test('existing completion jumps retain both values while a later reward animates', () => {
  const initial = stockFrame([{ at: 0, value: 100 }, { at: 500, value: 100 }, { at: 500, value: 120 }, { at: 1000, value: 119 }], 119);
  const target = stockFrame([...initial.points, { at: 1000, value: 130 }], 130);
  const frame = stockTransition(initial, target, .5);
  assert.equal(frame.points[1].value, 100);
  assert.equal(frame.points[2].value, 120);
  assert.equal(frame.points.at(-1)!.value, 124.5);
});

test('missing samples snap safely until there is a real series to interpolate', () => {
  const empty = stockFrame([], 100);
  const series = stockFrame([{ at: 10, value: 105 }], 105);
  assert.equal(stockTransition(empty, series, .3), series);
  assert.equal(stockTransition(series, empty, .3), empty);
});

test('the compact All chart retains endpoints and old extremes while bounding draw cost', () => {
  const history = Array.from({ length: 100000 }, (_, at) => ({ at, value: 100 + at % 3 }));
  history[5].value = 40;
  history[8].value = 300;
  const beforeReward = { at: 100000, value: 99 };
  const afterReward = { at: 100000, value: 120 };
  history.push(beforeReward, afterReward);
  const compact = compactStockHistory(history);
  assert.ok(compact.length <= 4 * 192);
  assert.equal(compact[0], history[0]);
  assert.ok(compact.includes(history[5]));
  assert.ok(compact.includes(history[8]));
  assert.deepEqual(compact.slice(-2), [beforeReward, afterReward]);
  assert.ok(compact.every((point, index) => !index || point.at >= compact[index - 1].at));
});
