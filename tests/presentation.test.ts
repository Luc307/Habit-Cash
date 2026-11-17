import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartCurvePoint, chartScale, chartTickLabel, flatStockPlotValue, includeChartGoal, smoothChartPath, smoothChartPoints, stockChartPoints, timeTicks } from '../src/domain/chart-scale';
import { communityAxisLabel } from '../src/domain/community-chart';
import { categoryChoices, categoryStyle } from '../src/domain/categories';
import { emptyState, money, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

test('chart scale fits nearby goals without flattening the stock history', () => {
  for (const zero of [false, true]) {
    const base = chartScale([100, 105], zero);
    const nearbyGoal = base.max + (base.max - base.min) * .05;
    const scale = includeChartGoal(base, nearbyGoal);
    assert.equal(scale.min, base.min);
    assert.ok(scale.max > nearbyGoal);
    assert.ok(scale.max - base.max <= (base.max - base.min) * .12);
    assert.equal(includeChartGoal(base, 500), base);
    assert.equal(includeChartGoal(base, base.max - 1), base);
    assert.equal(includeChartGoal(base), base);
  }
});

test('Y-axis labels round to whole numbers without changing precise chart values', () => {
  assert.equal(chartTickLabel(100.75), '101');
  assert.equal(chartTickLabel(1000.25), '1,000');
  assert.equal(chartTickLabel(-.01), '0');
  assert.equal(communityAxisLabel(12.6, false), '+13%');
  assert.equal(communityAxisLabel(-12.6, false), '-13%');
  assert.equal(communityAxisLabel(-.01, false), '0%');
  assert.equal(communityAxisLabel(1234.56, true), '$1,235');
});

test('completion jumps preserve nearby history and their recorded timestamps', () => {
  const points = [{ x: 0, y: 100 }, { x: 80, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 40 }, { x: 200, y: 42 }];
  const original = structuredClone(points), path = smoothChartPath(points);
  assert.deepEqual(points, original);
  assert.ok(path.includes('80,100'));
  assert.ok(path.includes('100,100'));
  assert.ok(path.includes('100,40'));
  assert.ok(path.endsWith('200,42'));
  assert.equal(smoothChartPath([{ x: 0, y: 100 }, { x: 0, y: 40 }]), 'M0,100 C0,80 0,60 0,40');
  assert.equal(smoothChartPath([]), '');
  const early = smoothChartPath([{ x: 0, y: 100 }, { x: 1, y: 100 }, { x: 1, y: 40 }, { x: 100, y: 40 }]);
  assert.ok(early.includes('1,40'));
  assert.ok(early.startsWith('M0,100'));
  assert.ok(early.endsWith('100,40'));
  assert.ok(!/NaN|Infinity/.test(path));
});

test('zoom and width changes keep inspection values and consecutive rewards preserve dips', () => {
  const history = [{ at: 0, value: 100 }, { at: 60, value: 98 }, { at: 70, value: 99 }, { at: 70, value: 120 }, { at: 75, value: 119 }, { at: 80, value: 118 }, { at: 80, value: 130 }];
  for (const scale of [.1, 1, 10]) {
    const mapped = history.map(p => ({ ...p, x: 30 + p.at * scale, y: 500 - p.value * scale }));
    const anchors = smoothChartPoints(mapped);
    assert.deepEqual(anchors, mapped);
    const point = chartCurvePoint(anchors, 30 + 65 * scale);
    assert.equal(point.at, 65);
    assert.equal(point.value, 98.5);
    assert.deepEqual(smoothChartPoints(mapped.slice(0, 5)), anchors.slice(0, 5));
  }
});

test('advancing the live endpoint does not redraw earlier values on the same movement', () => {
  const point = (at: number, value: number) => ({ at, value, x: at, y: 200 - value });
  const before = [point(0, 100), point(40, 96)];
  const after = [point(0, 100), point(100, 90)];
  assert.equal(chartCurvePoint(before, 20).value, 98);
  assert.equal(chartCurvePoint(after, 20).value, 98);
  assert.equal(chartCurvePoint(after, 25).value, 97.5);
});

test('curves round turning points without overshooting and inspection matches across zoom levels', () => {
  for (const scale of [.1, 1, 10]) {
    const points = [{ x: 0, y: 100, at: 0, value: 100 }, { x: 10, y: 90, at: 10, value: 90 }, { x: 20, y: 90, at: 20, value: 90 }].map(p => ({ ...p, x: p.x * scale, y: p.y * scale }));
    assert.equal(chartCurvePoint(points, 5 * scale).value, 93.75);
    assert.equal(chartCurvePoint(points, 5 * scale).at, 5);
    const controls = smoothChartPath(points).split(' C')[1].split(/[ ,]/).map(Number);
    const t = .25, u = 1 - t;
    const drawnY = u ** 3 * points[0].y + 3 * u * u * t * controls[1] + 3 * u * t * t * controls[3] + t ** 3 * controls[5];
    assert.ok(Math.abs(chartCurvePoint(points, 2.5 * scale).y - drawnY) < 1e-10);
    for (let x = 0; x <= 20; x += .1) {
      const point = chartCurvePoint(points, x * scale);
      assert.ok(point.value >= 90 && point.value <= 100);
    }
  }
});

test('reward ramps use fixed time, retain every dip and peak, and do not alter recorded prices', () => {
  const minute = 60000;
  const points = [{ at: 0, value: 100 }, { at: 10 * minute, value: 98 }, { at: 20 * minute, value: 99 }, { at: 30 * minute, value: 97 }, { at: 30 * minute, value: 120 }, { at: 40 * minute, value: 119 }, { at: 40 * minute, value: 130 }];
  const original = structuredClone(points), curve = stockChartPoints(points);
  assert.deepEqual(points, original);
  assert.deepEqual(curve.map(p => p.value), points.map(p => p.value));
  assert.equal(curve.at(-1)!.at, points.at(-1)!.at);
  assert.ok(curve.every((p, i) => !i || p.at > curve[i - 1].at));
  assert.deepEqual(stockChartPoints(curve), curve);
  const previous = stockChartPoints(points.slice(0, 5));
  assert.deepEqual(curve.slice(0, previous.length), previous, 'later rewards must not move an existing reward ramp');
  const mapped = (rows: typeof curve) => rows.map(p => ({ ...p, x: p.at / minute, y: p.value }));
  for (let x = 0; x < 30; x += .5) assert.equal(chartCurvePoint(mapped(curve), x).value, chartCurvePoint(mapped(previous), x).value);
});

test('extending a live tail leaves completed cubic values unchanged', () => {
  const point = (at: number, value: number) => ({ at, value, x: at, y: value });
  const before = [point(0, 110), point(10, 100), point(20, 95)];
  const after = [point(0, 110), point(10, 100), point(30, 90)];
  assert.equal(chartCurvePoint(before, 5).value, chartCurvePoint(after, 5).value);
  assert.equal(chartCurvePoint(before, 10).value, 100);
  assert.equal(chartCurvePoint(after, 10).value, 100);
});

test('the live tail joins the previous curve without a sharp corner', () => {
  const points = [{ x: 0, y: 100 }, { x: 10, y: 99 }, { x: 20, y: 50 }];
  const step = .0001;
  const left = (99 - chartCurvePoint(points, 10 - step).y) / step;
  const right = (chartCurvePoint(points, 10 + step).y - 99) / step;
  assert.ok(Math.abs(left - right) < .001);
});

test('chart scale covers data, expands small movements and keeps zero mode', () => {
  for (const values of [[0], [.001], [99.52, 100.03], [1, 105], [1000, 1151]]) {
    for (const zero of [false, true]) {
      const scale = chartScale(values, zero);
      if (zero) assert.ok(scale.ticks.every(Number.isInteger));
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
  assert.ok(ticks.some(t => t.at === Date.parse('2026-10-24T22:00:00Z') && t.label === new Intl.DateTimeFormat(undefined, { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit' }).format(t.at)));
  assert.ok(ticks.every(t => t.at >= start && t.at <= end && t.label.length > 0));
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


test('automatic charts cap magnification and keep whole-dollar labels distinct', () => {
  for (const values of [[99.98, 100.02], [1000, 1001], [0, .001]]) {
    const scale = chartScale(values, false);
    const coverage = (Math.max(...values) - Math.min(...values)) / (scale.max - scale.min);
    assert.ok(coverage < .05, `Tiny movement fills ${coverage} of plot`);
    assert.equal(new Set(scale.ticks.map(chartTickLabel)).size, 3);
  }
  const scale = chartScale([100, 120], false);
  assert.ok(20 / (scale.max - scale.min) > .8, 'Meaningful moves still use most of the plot');
});

test('sub-cent stock movement draws flat without losing exact prices', () => {
  const prices = [100, 99.999, 99.997];
  assert.equal(flatStockPlotValue(prices), 99.997);
  assert.deepEqual(prices, [100, 99.999, 99.997]);
  assert.equal(flatStockPlotValue([100, 99.98, 100]), undefined);
});
