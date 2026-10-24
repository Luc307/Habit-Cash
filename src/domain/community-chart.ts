import { chartCurvePoint, chartScale, smoothChartPath, smoothChartPoints } from './chart-scale';
import type { Community } from './competitive';

// Membership order is stable; communities support at most 20 players.
export const playerColors = [
  '#80FFE8', '#FFCD80', '#AFBFFF', '#FFA4C4', '#FFFFFF',
  '#93E572', '#75CFFF', '#FF9470', '#DD9DFF', '#F5EA68',
  '#48DAB5', '#E9B5F5', '#B8D58C', '#FF748E', '#AACFE0',
  '#D9BE91', '#91A8FF', '#FFC5A8', '#C3F5C9', '#E5DCFF',
];
export const playerLineStyle = (index: number) => [undefined, '1 6', '8 5'][index % 3];
export function communityPercent(value: number) {
  const rounded = Number(value.toFixed(1));
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}
export const communityPrice = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value);

export function communityChart(community: Community, width: number, absolute = false) {
  const players = community.players.filter(player => player.points.length);
  if (!players.length) return null;
  const points = players.flatMap(player => player.points);
  const changes = points.map(point => point.index - 100);
  const low = Math.min(0, ...changes), high = Math.max(0, ...changes);
  const padding = Math.max(2, (high - low) * .18);
  const target = (high - low + padding * 2) / 2;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 5, 10].find(value => value * magnitude >= target)! * magnitude;
  const signedMin = Math.floor((low - padding) / step) * step;
  const signedMax = Math.ceil((high + padding) / step) * step;
  const { min, max, ticks } = absolute ? chartScale(points.map(point => point.value), false) : { min: signedMin, max: signedMax, ticks: [signedMin, (signedMin + signedMax) / 2, signedMax] };
  const label = absolute ? communityPrice : communityPercent;
  const left = Math.max(...ticks.map(tick => label(tick).length)) * 7 + 10;
  // Reserve room for each player's value at the line endpoint.
  const right = width - left / 9, top = 14, bottom = 208;
  const latestAt = Math.max(...points.map(point => point.at));
  const start = Math.min(community.startsAt ?? Infinity, ...points.map(point => point.at), latestAt - 60000);
  const latest = latestAt;
  const end = start + (latest - start) / .9;
  const series = players.map(player => {
    const mapped = smoothChartPoints(player.points.map(point => ({
      ...point,
      x: left + (point.at - start) / (end - start) * (right - left),
      y: bottom - ((absolute ? point.value : point.index - 100) - min) / (max - min) * (bottom - top),
    })));
    return { ...player, mapped, path: smoothChartPath(mapped) };
  });
  return { left, right, top, bottom, min, max, ticks, start, end, series };
}

export function inspectCommunityChart(chart: NonNullable<ReturnType<typeof communityChart>>, x: number, y: number) {
  return chart.series.map(player => {
    const point = chartCurvePoint(player.mapped, x);
    return { ...player, point, position: point };
  }).sort((a, b) => Math.hypot(a.point.x - x, a.point.y - y) - Math.hypot(b.point.x - x, b.point.y - y)).slice(0, 5).sort((a, b) => a.point.y - b.point.y);
}
