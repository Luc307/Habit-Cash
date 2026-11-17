import { addDays, dateAt, dayStart } from './model';

type CurvePoint = { x: number; y: number; rewardRamp?: boolean };

export function stockChartPoints<T extends { at: number; value: number }>(points: T[]): T[] {
  const anchors = points.filter((p, i) => !i || p.at !== points[i - 1].at || p.value !== points[i - 1].value).map(p => ({ ...p }));
  let fixedAt = anchors[0]?.at ?? 0;
  for (let i = 0; i < anchors.length; i++) {
    let end = i;
    while (end + 1 < anchors.length && anchors[end + 1].at === anchors[i].at) end++;
    if (end === i) continue;
    const at = anchors[i].at, start = Math.max(fixedAt, at - 90 * 60000), span = at - start;
    if (span > 0) {
      // Make room in time, never in pixels. Retain every price, including local lows.
      // Only presentation timestamps move; account history and reward amounts do not.
      for (let j = i - 1; j >= 0 && anchors[j].at > start; j--) anchors[j].at = start + (anchors[j].at - start) / 2;
      for (let j = i; j <= end; j++) {
        anchors[j].at = at - span / 2 + span / 2 * (j - i) / (end - i);
        if (j > i) Object.assign(anchors[j], { rewardRamp: true });
      }
    }
    fixedAt = at;
    i = end;
  }
  return anchors;
}

function mixChartPoint<T extends CurvePoint>(a: T, b: T, t: number): T {
  const point = { ...b };
  for (const key of Object.keys(a) as (keyof T)[]) {
    const from = a[key], to = b[key];
    if (typeof from === 'number' && typeof to === 'number') point[key] = (from + (to - from) * t) as T[keyof T];
  }
  return point;
}

// Keep recorded timestamps and extrema. Pixel-sized ramps rewrite history when zoom changes.
export function smoothChartPoints<T extends CurvePoint>(points: T[]): T[] {
  const anchors: T[] = [];
  for (const point of points) {
    const previous = anchors.at(-1);
    if (previous && point.x < previous.x) continue;
    if (previous?.x === point.x && previous.y === point.y) continue;
    anchors.push({ ...point });
  }
  return anchors;
}

// Monotone tangents round turns without inventing peaks or crossing reward jumps.
function chartTangent(points: CurvePoint[], index: number) {
  const point = points[index], before = points[index - 1], after = points[index + 1];
  if (point.rewardRamp) return 0;
  if (!before) return after && after.x > point.x ? (after.y - point.y) / (after.x - point.x) : 0;
  if (!after) return point.x > before.x ? (point.y - before.y) / (point.x - before.x) : 0;
  const left = point.x - before.x, right = after.x - point.x;
  if (left <= 0 || right <= 0) return 0;
  const a = (point.y - before.y) / left, b = (after.y - point.y) / right;
  if (a * b <= 0) return 0;
  // Depend on slopes rather than the live endpoint's changing distance.
  return 2 * a * b / (a + b);
}

// Inspection evaluates the same cubic as the visible line, at the requested time.
export function chartCurvePoint<T extends CurvePoint>(anchors: T[], x: number): T {
  if (x <= anchors[0].x) return anchors[0];
  const rightIndex = anchors.findIndex(point => point.x >= x);
  if (rightIndex < 0) return anchors.at(-1)!;
  const a = anchors[rightIndex - 1], b = anchors[rightIndex];
  const t = (x - a.x) / (b.x - a.x);
  const dy = b.y - a.y, dx = b.x - a.x;
  const m1 = dy ? chartTangent(anchors, rightIndex - 1) * dx / dy : 1;
  const m2 = dy ? chartTangent(anchors, rightIndex) * dx / dy : 1;
  const blend = Math.max(0, Math.min(1, t + (t ** 3 - 2 * t * t + t) * (m1 - 1) + (t ** 3 - t * t) * (m2 - 1)));
  const point = { ...mixChartPoint(a, b, blend), x };
  if ('at' in a && 'at' in b) Object.assign(point, { at: Number(a.at) + (Number(b.at) - Number(a.at)) * t });
  return point;
}

export function smoothChartPath(points: CurvePoint[]) {
  return smoothChartPoints(points).map((point, index, anchors) => {
    if (!index) return `M${point.x},${point.y}`;
    const previous = anchors[index - 1], dx = (point.x - previous.x) / 3;
    const dy1 = dx ? chartTangent(anchors, index - 1) * dx : (point.y - previous.y) / 3;
    const dy2 = dx ? chartTangent(anchors, index) * dx : (point.y - previous.y) / 3;
    return `C${previous.x + dx},${previous.y + dy1} ${point.x - dx},${point.y - dy2} ${point.x},${point.y}`;
  }).join(' ');
}

export function includeChartGoal(scale: { min: number; max: number }, goal?: number) {
  if (goal === undefined || goal <= scale.max) return scale;
  const span = scale.max - scale.min;
  const max = goal + span * .03;
  if (max > scale.max + span * .12) return scale;
  return { min: scale.min, max };
}

export function chartScale(values: number[], zero: boolean) {
  const lo = Math.min(...values), hi = Math.max(...values);
  if (!zero) {
    const span = Math.max(4, hi * .04, (hi - lo) * 1.16);
    const min = Math.max(0, lo + (hi - lo - span) / 2), max = min + span;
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

/** Flatten sub-cent movement in the line while preserving precise inspected prices. */
export function flatStockPlotValue(values: number[]) {
  const latest = values.at(-1);
  if (latest !== undefined && Math.max(...values) - Math.min(...values) < .01) return latest;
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
