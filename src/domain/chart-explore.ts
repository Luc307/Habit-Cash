import type { ChartViewport } from './chart-motion';
type ExploreBounds = ChartViewport & { minValueSpan?: number };

/** Scroll mode owns chart drags in both directions and two-finger pinches. */
export function shouldPanChart(dx: number, dy: number, touches: number) {
  return touches > 1 || Math.hypot(dx, dy) > 8;
}

export function chartViewportMatches(view: ChartViewport, preset: ChartViewport) {
  const timeTolerance = Math.max(1, (preset.end - preset.start) * 1e-6);
  const valueTolerance = Math.max(1e-8, (preset.max - preset.min) * 1e-6);
  return {
    time: Math.abs(view.start - preset.start) <= timeTolerance && Math.abs(view.end - preset.end) <= timeTolerance,
    scale: Math.abs(view.min - preset.min) <= valueTolerance && Math.abs(view.max - preset.max) <= valueTolerance,
  };
}

export function restoreChartAxes(view: ChartViewport, preset: ChartViewport, time: boolean, scale: boolean): ChartViewport {
  return { start: time ? preset.start : view.start, end: time ? preset.end : view.end, min: scale ? preset.min : view.min, max: scale ? preset.max : view.max };
}

export function nearestChartPoint<T extends { x: number; y: number }>(points: T[], x: number, y: number): T {
  return points.reduce((best, point) => {
    const distance = Math.abs(point.x - x), previous = Math.abs(best.x - x);
    return distance < previous || distance === previous && Math.abs(point.y - y) < Math.abs(best.y - y) ? point : best;
  });
}

export function constrainViewport(view: ChartViewport, bounds: ExploreBounds): ChartViewport {
  const time = Math.min(bounds.end - bounds.start, Math.max(Math.min(bounds.end - bounds.start, Math.max(1000, (bounds.end - bounds.start) / 20)), view.end - view.start));
  const value = Math.min(bounds.max - bounds.min, Math.max(Math.min(bounds.max - bounds.min, bounds.minValueSpan ?? Math.max(2, (bounds.max - bounds.min) / 20)), view.max - view.min));
  const start = Math.max(bounds.start, Math.min(bounds.end - time, view.start));
  const min = Math.max(bounds.min, Math.min(bounds.max - value, view.min));
  return { start, end: start + time, min, max: min + value };
}

export function zoomViewport(view: ChartViewport, factor: number, bounds: ExploreBounds, focus?: { at: number; value: number }) {
  const center = Math.max(view.start, Math.min(view.end, focus?.at ?? (view.start + view.end) / 2));
  const middle = Math.max(view.min, Math.min(view.max, focus?.value ?? (view.min + view.max) / 2));
  return constrainViewport({ start: center - (center - view.start) / factor, end: center + (view.end - center) / factor, min: middle - (middle - view.min) / factor, max: middle + (view.max - middle) / factor }, bounds);
}

export function panViewport(view: ChartViewport, dx: number, dy: number, width: number, height: number, bounds: ExploreBounds) {
  const time = dx / width * (view.end - view.start), value = dy / height * (view.max - view.min);
  return constrainViewport({ start: view.start - time, end: view.end - time, min: view.min + value, max: view.max + value }, bounds);
}
