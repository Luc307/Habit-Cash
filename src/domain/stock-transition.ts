import { chartScale } from './chart-scale';

type Point = { at: number; value: number };
export type StockFrame = { points: Point[]; min: number; max: number; value: number };
export function stockFrame(points: Point[], value: number): StockFrame {
  return { points, ...chartScale(points.map(point => point.value), false), value };
}

// Match timestamps, not array positions, so completion and undo can change the sample count.
export function stockTransition(from: StockFrame, to: StockFrame, progress: number): StockFrame {
  if (progress >= 1) return to;
  const mix = (a: number, b: number) => a + (b - a) * progress;
  let index = 0;
  const points = to.points.map((point, pointIndex) => {
    const beforeJump = to.points[pointIndex + 1]?.at === point.at;
    while (index + 1 < from.points.length && (from.points[index + 1].at < point.at || !beforeJump && from.points[index + 1].at === point.at)) index++;
    const a = from.points[index], b = from.points[index + 1] ?? a;
    const t = b.at === a.at ? 0 : Math.max(0, Math.min(1, (point.at - a.at) / (b.at - a.at)));
    return { at: point.at, value: mix(a.value + (b.value - a.value) * t, point.value) };
  });
  return { points, min: mix(from.min, to.min), max: mix(from.max, to.max), value: mix(from.value, to.value) };
}
