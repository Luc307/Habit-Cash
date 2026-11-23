import { addDays, dateAt, dayStart } from './model';

type CurvePoint = { x: number; y: number };

function mixChartPoint<T extends CurvePoint>(a: T, b: T, t: number): T {
  const point = { ...b };
  for (const key of Object.keys(a) as (keyof T)[]) {
    const from = a[key], to = b[key];
    if (typeof from === 'number' && typeof to === 'number') point[key] = (from + (to - from) * t) as T[keyof T];
  }
  return point;
}

// Share the same ramp anchors between rendering and inspection.
export function smoothChartPoints<T extends CurvePoint>(points: T[]): T[] {
  const anchors: T[] = [];
  for (let pointIndex = 0; pointIndex < points.length; pointIndex++) {
    const point = points[pointIndex];
    let next = { ...point };
    const previous = anchors.at(-1);
    if (previous && point.x < previous.x) continue;
    if (previous?.x === point.x) {
      if (previous.y === point.y) continue;
      // Spread a completion jump over a short visual ramp before its timestamp.
      const start = Math.max(anchors[0].x, point.x - 44);
      let index = anchors.length - 1;
      while (index > 0 && anchors[index].x > start) index--;
      const left = anchors[index], right = anchors[index + 1] ?? left;
      const rampStart = mixChartPoint(left, right, left.x === right.x ? 0 : (start - left.x) / (right.x - left.x));
      while (anchors.length && anchors.at(-1)!.x >= start) anchors.pop();
      // Near the beginning, use the following space rather than a near-vertical rise.
      const end = Math.max(point.x, Math.min(points.at(-1)!.x, start + 44));
      let sample = pointIndex;
      while (sample + 1 < points.length && points[sample + 1].x <= end) sample++;
      const before = points[sample], after = points[sample + 1] ?? before;
      next = { ...mixChartPoint(before, after, before.x === after.x ? 0 : (end - before.x) / (after.x - before.x)), x: end };
      if (start < end) anchors.push({ ...rampStart, x: start });
    }
    anchors.push(next);
  }
  return anchors;
}

// Cubic handles sit at one-third and two-thirds of each time segment.
export function chartCurvePoint<T extends CurvePoint>(anchors: T[], x: number): T {
  if (x <= anchors[0].x) return anchors[0];
  const rightIndex = anchors.findIndex(point => point.x >= x);
  if (rightIndex < 0) return anchors.at(-1)!;
  const a = anchors[rightIndex - 1], b = anchors[rightIndex];
  const t = (x - a.x) / (b.x - a.x), eased = t * t * (3 - 2 * t);
  const point = { ...mixChartPoint(a, b, eased), x };
  if ('at' in a && 'at' in b) Object.assign(point, { at: Number(a.at) + (Number(b.at) - Number(a.at)) * t });
  return point;
}

export function smoothChartPath(points: CurvePoint[]) {
  return smoothChartPoints(points).map((point, index, anchors) => {
    if (!index) return `M${point.x},${point.y}`;
    const previous = anchors[index - 1], dx = (point.x - previous.x) / 3;
    return `C${previous.x + dx},${previous.y} ${point.x - dx},${point.y} ${point.x},${point.y}`;
  }).join(' ');
}

export function chartScale(values: number[], zero: boolean) {
  const lo = Math.min(...values), hi = Math.max(...values);
  if (!zero) {
    const pad = hi > lo ? (hi - lo) * .08 : Math.max(.01, Math.abs(hi) * .005);
    const min = Math.max(0, lo - pad), max = hi + pad;
    return { min, max, ticks: [min, (min + max) / 2, max] };
  }
  const pad = Math.max(2, (hi - lo) * .18);
  const target = Math.max(1, (hi + pad - (zero ? 0 : Math.max(0, lo - pad))) / 2);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 5, 10].find(n => n * magnitude >= target)! * magnitude;
  const min = zero ? 0 : Math.max(0, Math.floor((lo - pad) / step) * step);
  const max = min + Math.ceil((hi + pad - min) / (step * 2)) * step * 2;
  return { min, max, ticks: [min, (min + max) / 2, max] };
}

export const chartTickLabel = (value: number) => (Math.round(value) || 0).toLocaleString('en-US');

export function timeTicks(start: number, end: number, zone: string, width: number) {
  const slots = Math.max(1, Math.floor(width / 64));
  const minutes = (end - start) / 60000 / slots;
  const interval = [1, 5, 15, 30, 60, 120, 180, 360, 720, 1440].find(n => n >= minutes) ?? 1440;
  const days = Math.max(1, Math.ceil(minutes / 1440));
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const displayTime = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  const dateFormat = new Intl.DateTimeFormat(undefined, { timeZone: zone, day: '2-digit', month: '2-digit' });
  const ticks: { at: number; label: string }[] = [];
  for (let date = dateAt(start, zone, Infinity), index = 0; date <= dateAt(end, zone, Infinity); date = addDays(date, 1), index++) {
    const midnight = dayStart(date, zone, Infinity), next = dayStart(addDays(date, 1), zone, Infinity);
    if (interval === 1440) {
      if (index % days === 0 && midnight >= start && midnight <= end) ticks.push({ at: midnight, label: dateFormat.format(midnight) });
      continue;
    }
    for (let at = midnight; at < next && at <= end; at += Math.min(interval, 60) * 60000) {
      if (at < start) continue;
      const time = format.format(at), [hour, minute] = time.split(':').map(Number);
      if ((hour * 60 + minute) % interval === 0) ticks.push({ at, label: time === '00:00' ? dateFormat.format(at) : displayTime.format(at) });
    }
  }
  if (!ticks.length) { const time = format.format(start); ticks.push({ at: start, label: time === '00:00' ? dateFormat.format(start) : displayTime.format(start) }); }
  const span = Math.max(1, end - start);
  return ticks.filter((tick, i) => !i || (tick.at - ticks[i - 1].at) / span * width >= 58); 
}
