import test from 'node:test';
import assert from 'node:assert/strict';
import { stockFrame, stockTransition } from '../src/domain/stock-transition';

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
