import test from 'node:test';
import assert from 'node:assert/strict';
import { chartViewportMatches, constrainViewport, nearestChartPoint, panViewport, restoreChartAxes, shouldPanChart, zoomViewport } from '../src/domain/chart-explore';
import { earnedGoals, chartColor } from '../src/domain/goals';
import { emptyState, initializeTracking, RULES } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { accountFingerprint } from '../src/domain/account';

test('chart scroll mode claims vertical and horizontal drags and pinches', () => {
  assert.equal(shouldPanChart(3, 70, 1), true);
  assert.equal(shouldPanChart(7, 2, 1), false);
  assert.equal(shouldPanChart(-70, 3, 1), true);
  assert.equal(shouldPanChart(0, 0, 2), true);
});

test('manual chart movement deselects only the changed axes; presets restore axes independently', () => {
  const preset = { start: 1000, end: 8000, min: 90, max: 110 };
  const bounds = { start: 0, end: 10000, min: 0, max: 200 };
  const vertical = panViewport(preset, 0, 25, 100, 100, bounds);
  assert.deepEqual(chartViewportMatches(vertical, preset), { time: true, scale: false });
  const horizontal = panViewport(preset, 10, 0, 100, 100, bounds);
  assert.deepEqual(chartViewportMatches(horizontal, preset), { time: false, scale: true });
  const zoomed = zoomViewport(preset, 2, bounds);
  assert.deepEqual(chartViewportMatches(zoomed, preset), { time: false, scale: false });
  const restoredTime = restoreChartAxes(zoomed, preset, true, false);
  assert.deepEqual(chartViewportMatches(restoredTime, preset), { time: true, scale: false });
  assert.equal(restoredTime.min, zoomed.min);
  assert.deepEqual(restoreChartAxes(restoredTime, preset, false, true), preset);
  const refreshed = { ...preset, end: preset.end + 15000, min: 89.9, max: 109.9 };
  const restoredScale = restoreChartAxes(vertical, refreshed, false, true);
  const baseline = restoreChartAxes(preset, refreshed, false, true);
  assert.deepEqual(chartViewportMatches(restoredScale, baseline), { time: true, scale: true });
});

test('zooming a narrow stock range reduces its span and panning can reach history before the selected days', () => {
  const initial = { start: 7000, end: 10000, min: 99.9, max: 100.1 };
  const bounds = { ...initial, start: 0, min: 0, max: 101, minValueSpan: .01 };
  const zoomed = zoomViewport(initial, 2, bounds);
  assert.ok(zoomed.max - zoomed.min < initial.max - initial.min);
  assert.ok(zoomed.end - zoomed.start < initial.end - initial.start);
  assert.ok(panViewport(initial, 100, 0, 100, 100, bounds).start < initial.start);
});

test('inspection resolves both sides of a completion jump using height without inventing a price', () => {
  const points = [{ x: 10, y: 100, value: 100 }, { x: 20, y: 100, value: 100 }, { x: 20, y: 20, value: 120 }];
  assert.equal(nearestChartPoint(points, 20, 90).value, 100);
  assert.equal(nearestChartPoint(points, 20, 25).value, 120);
  assert.equal(nearestChartPoint(points, -50, 0), points[0]);
});

test('zoom and pan update data axes and stay within history and nonnegative value bounds', () => {
  const bounds = { start: 0, end: 10000, min: 0, max: 200 };
  const zoomed = zoomViewport(bounds, 2, bounds);
  assert.deepEqual(zoomed, { start: 2500, end: 7500, min: 50, max: 150 });
  assert.deepEqual(panViewport(zoomed, 500, -500, 100, 100, bounds), { start: 0, end: 5000, min: 0, max: 100 });
  assert.deepEqual(zoomViewport(zoomed, .01, bounds), bounds);
  const focused = zoomViewport(bounds, 4, bounds, { at: 1000, value: 10 });
  assert.ok(focused.start <= 1000 && focused.end >= 1000);
  assert.ok(focused.min <= 10 && focused.max >= 10);
  assert.ok(constrainViewport({ start: 5, end: 5, min: 1, max: 1 }, bounds).end > 5);
});

test('distant future goals do not reverse zoom direction and repeated zoom stops at its cap', () => {
  const initial = { start: 0, end: 600000, min: 95, max: 216 };
  const bounds = { ...initial, min: 0, max: 5500, minValueSpan: 6.05 };
  let view = zoomViewport(initial, 1.6, bounds);
  assert.ok(view.max - view.min < initial.max - initial.min);
  for (let i = 0; i < 100; i++) view = zoomViewport(view, 2, bounds);
  assert.ok(view.max - view.min >= 6.05 - 1e-9);
  assert.ok(view.end - view.start >= 30000);
});

test('goals use historical peaks across ended runs and chart rewards resolve selected themes', () => {
  const state = emptyState(); state.zone = 'UTC'; state.lastSeen = 10000;
  state.runs = [{ id: 'old', start: 0, ended: 5000, zone: 'UTC', rules: { ...RULES, initial: 500 }, effects: [{ id: 'loss', at: 1000, factor: .9 }] }, { id: 'new', start: 6000, ended: null, zone: 'UTC', rules: RULES }];
  assert.deepEqual(earnedGoals(state, state.lastSeen).map(goal => goal.value), [200, 500]);
  state.chartTheme = 500;
  assert.equal(chartColor(state), '#69A5FF');
  delete state.chartTheme;
  assert.equal(chartColor(state), '#69A5FF');
});

test('selected chart rewards and titles survive account serialization and reject unknown rewards', () => {
  const state = emptyState(); initializeTracking(state, Date.UTC(2026, 9, 22, 12));
  const before = accountFingerprint(state);
  state.chartTheme = 200; state.title = 'Rising Star';
  const restored = parseBackup(JSON.stringify(state));
  assert.equal(restored.chartTheme, 200); assert.equal(restored.title, 'Rising Star');
  assert.notEqual(accountFingerprint(state), before);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, chartTheme: -1 })), /Invalid backup/);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, title: 'Invented title' })), /Invalid backup/);
});
