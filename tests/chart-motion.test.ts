import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHART_REST_POSITION, expandChartViewport, initialChartViewport, nextChartPosition, positionChartViewport, sampleChartLine } from '../src/domain/chart-motion';

test('session scale leaves forward space and stays fixed for changes inside the bounds', () => {
  const points = [{ at: 1000, value: 100 }, { at: 61000, value: 101 }];
  const initial = initialChartViewport(points, false);
  assert.ok(initial.end > points[1].at);
  assert.ok(Math.abs((points[1].at - initial.start) / (initial.end - initial.start) - .85) < 1e-9);
  const changed = [...points, { at: 62000, value: 100.5 }];
  assert.deepEqual(expandChartViewport(initial, changed, false), initial);
  assert.deepEqual(expandChartViewport(initial, [...points, { at: 63000, value: 100 }], false), initial);
});

test('approaching an edge expands only the needed axes and never zooms back in on undo', () => {
  const initial = { start: 0, end: 100000, min: 90, max: 110 };
  const up = expandChartViewport(initial, [{ at: 0, value: 100 }, { at: 70000, value: 109 }], false);
  assert.ok(up.max > initial.max); assert.equal(up.min, initial.min);
  assert.equal(up.start, initial.start); assert.equal(up.end, initial.end);
  assert.deepEqual(expandChartViewport(up, [{ at: 0, value: 100 }, { at: 70000, value: 100 }], false), up);
  const down = expandChartViewport(initial, [{ at: 0, value: 100 }, { at: 70000, value: 91 }], false);
  assert.ok(down.min < initial.min); assert.equal(down.max, initial.max);
  const forward = expandChartViewport(initial, [{ at: 0, value: 100 }, { at: 89000, value: 100 }], false);
  assert.ok(forward.end > initial.end); assert.equal(forward.min, initial.min); assert.equal(forward.max, initial.max);
});

test('large rewards fit expanded bounds and zero scales keep their baseline', () => {
  const initial = initialChartViewport([{ at: 0, value: 100 }], false);
  const expanded = expandChartViewport(initial, [{ at: 0, value: 100 }, { at: 2000, value: 120 }], false);
  assert.ok(expanded.max > 120); assert.ok(expanded.min <= 100);
  const zero = initialChartViewport([{ at: 0, value: 100 }], true);
  assert.equal(expandChartViewport(zero, [{ at: 0, value: 0 }], true).min, 0);
  assert.ok(Number.isFinite(initialChartViewport([], false).start));
});

test('positive changes push forward with diminishing room and return to the reusable 85 percent anchor', () => {
  assert.equal(nextChartPosition(CHART_REST_POSITION, 5), .95);
  assert.equal(nextChartPosition(.8500000000000001, 5), .95);
  const repeated = nextChartPosition(.95, 5);
  assert.ok(repeated > .95 && repeated < .985);
  assert.ok(repeated - .95 < .1);
  const duringReturn = nextChartPosition(.9, 5);
  assert.ok(duringReturn > .9 && duringReturn - .9 < .1);
  let position = .95;
  for (let i = 0; i < 12; i++) {
    const next = nextChartPosition(position, 5);
    assert.ok(next > position && next <= .985);
    position = next;
  }
  const initial = initialChartViewport([{ at: 1000, value: 100 }], false);
  assert.equal((1000 - initial.start) / (initial.end - initial.start), CHART_REST_POSITION);
  const pushed = positionChartViewport(initial, 2000, .95);
  const settled = positionChartViewport(pushed, 2000, CHART_REST_POSITION);
  assert.ok(Math.abs((2000 - pushed.start) / (pushed.end - pushed.start) - .95) < 1e-9);
  assert.ok(Math.abs((2000 - settled.start) / (settled.end - settled.start) - .85) < 1e-9);
  assert.equal(settled.min, initial.min); assert.equal(settled.max, initial.max);
});

test('undo, time loss and unchanged values keep the horizontal position even during a positive animation', () => {
  for (const position of [.85, .9, .95, .98]) {
    for (const change of [-20, -5, -.001, 0]) assert.equal(nextChartPosition(position, change), position);
    assert.ok(nextChartPosition(position, .001) > position);
  }
});

test('line morph preserves endpoints through additions, removals and a single point', () => {
  const line = [{ x: 0, y: 100 }, { x: 10, y: 100 }, { x: 10, y: 20 }, { x: 20, y: 20 }];
  const sampled = sampleChartLine(line);
  assert.equal(sampled.length, 128);
  assert.deepEqual(sampled[0], line[0]); assert.deepEqual(sampled.at(-1), line.at(-1));
  assert.ok(sampled.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const single = sampleChartLine([{ x: 5, y: 8 }]);
  assert.ok(single.every(p => p.x === 5 && p.y === 8));
  assert.deepEqual(sampleChartLine([]), []);
});
