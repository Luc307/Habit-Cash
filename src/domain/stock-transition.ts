import { chartScale } from './chart-scale';

type Point = { at: number; value: number };
const compactBuckets = 192;

export function compactStockHistory(points: Point[]) {
  if (points.length <= compactBuckets * 4) return points;
  const first = points[0].at;
  const tail = points.length - 2;
  const span = Math.max(1, points.at(-1)!.at - first);
  const bucketAt = (index: number) => Math.min(compactBuckets - 2, Math.floor((points[index].at - first) / span * (compactBuckets - 1)));
  const compact: Point[] = [];
  // Keep early history and local extrema. Reserve the live samples for reward jumps.
  for (let start = 0; start < tail;) {
    const bucket = bucketAt(start);
    let end = start + 1;
    let low = start, high = start;
    while (end < tail && bucketAt(end) === bucket) {
      if (points[end].value < points[low].value) low = end;
      if (points[end].value > points[high].value) high = end;
      end++;
    }
    for (const index of [...new Set([start, low, high, end - 1])].sort((a, b) => a - b)) {
      compact.push(points[index]);
    }
    start = end;
  }
  return [...compact, ...points.slice(tail)];
}

export type StockFrame = { points: Point[]; min: number; max: number; value: number };
export function stockFrame(points: Point[], value: number): StockFrame {
  return { points, ...chartScale(points.map(point => point.value), false), value };
}

// Match timestamps, not array positions, so completion and undo can change the sample count.
export function stockTransition(from: StockFrame, to: StockFrame, progress: number): StockFrame {
  if (progress >= 1 || !from.points.length || !to.points.length) return to;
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
