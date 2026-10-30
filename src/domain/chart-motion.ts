import { chartScale } from './chart-scale';

type Point = { at: number; value: number };
export type ChartViewport = { start: number; end: number; min: number; max: number };
export type ChartVertex = { x: number; y: number };
export const CHART_REST_POSITION = .85;

export function nextChartPosition(current: number, change: number) {
  if (change <= 0) return current;
  return current <= CHART_REST_POSITION + 1e-6 ? .95 : Math.min(.985, current + (.985 - current) * .55);
}

export function positionChartViewport(viewport: ChartViewport, latest: number, position: number): ChartViewport {
  const start = Math.min(viewport.start, latest - 60000);
  return { ...viewport, start, end: start + (latest - start) / position };
}

export function initialChartViewport(points: Point[], zero: boolean): ChartViewport {
  const latest = points.at(-1)?.at ?? 0, start = Math.min(points[0]?.at ?? 0, latest - 60000);
  const scale = chartScale(points.length ? points.map(p => p.value) : [0], zero);
  return { start, end: start + (latest - start) / CHART_REST_POSITION, min: scale.min, max: scale.max };
}

export function expandChartViewport(current: ChartViewport, points: Point[], zero: boolean): ChartViewport {
  if (!points.length) return current;
  const lo = Math.min(...points.map(p => p.value)), hi = Math.max(...points.map(p => p.value));
  const range = current.max - current.min, latest = points.at(-1)!.at;
  const nearBottom = current.min > 0 && lo < current.min + range * .06;
  const nearTop = hi > current.max - range * .06;
  const scale = nearBottom || nearTop ? chartScale([lo, hi], zero) : current;
  return {
    start: Math.min(current.start, points[0].at),
    end: latest > current.start + (current.end - current.start) * .88 ? current.start + (latest - current.start) / .7 : current.end,
    min: nearBottom ? Math.max(0, Math.min(current.min - range * .5, scale.min)) : current.min,
    max: nearTop ? Math.max(current.max + range * .5, scale.max) : current.max,
  };
}

// Equal distances along each line keep the morph continuous when undo changes its vertex count.
export function sampleChartLine(points: ChartVertex[], count = 128): ChartVertex[] {
  if (!points.length) return [];
  const distances = [0];
  for (let i = 1; i < points.length; i++) distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = distances.at(-1)!;
  let segment = 1;
  return Array.from({ length: count }, (_, i) => {
    const distance = total * i / (count - 1);
    while (segment < points.length - 1 && distances[segment] < distance) segment++;
    const a = points[segment - 1], b = points[segment] ?? a;
    const length = (distances[segment] ?? 0) - distances[segment - 1];
    const t = length ? (distance - distances[segment - 1]) / length : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}
