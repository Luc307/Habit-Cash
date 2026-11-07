import { chartCurvePoint, chartScale, chartTickLabel, smoothChartPath, smoothChartPoints, stockChartPoints } from './chart-scale';
import type { Community, Player } from './competitive';

// Membership order is stable; communities support at most 20 players.
export const playerColors = [
  '#A9BBD4', '#80A9DE', '#9FC7DA', '#C4CBE4', '#7692BA',
  '#8CC9E9', '#B9CEF0', '#7CA7BA', '#A8B1DA', '#D3E4F3',
  '#8DB0C4', '#9FB8E8', '#A9C8D2', '#889AC8', '#B1C1CA',
  '#6E99CE', '#C4D6E2', '#829DAD', '#A5BDE6', '#DCE7F7',
];
export const playerLineStyle = (index: number) => ['2 5', '8 5', '12 4 2 4', '5 4', '14 6'][index % 5];
export function communityPercent(value: number) {
  const rounded = Number(value.toFixed(2));
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}
export const communityPrice = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value);
export const communityAxisLabel = (value: number, absolute: boolean) => absolute
  ? `$${chartTickLabel(value)}`
  : `${Math.round(value) > 0 ? '+' : ''}${chartTickLabel(value)}%`;

// Keep the local result color; reserve the other colors for distinct opponent lines.
export function communityPlayerColor(community: Community, player: Pick<Player, 'id' | 'rank' | 'left' | 'styleIndex'>, localUserId: string | undefined, accent: string, isDark: boolean) {
  if (player.id === localUserId) {
    if (community.status === 'finished' && !player.left && player.rank === 1) return isDark ? '#C1DEFF' : '#21569C';
    return accent;
  }
  return playerColors[player.styleIndex % playerColors.length];
}

export function communityChart(community: Community, width: number, absolute = false) {
  const players = community.players.filter(player => player.points.length);
  if (!players.length) return null;
  const points = players.flatMap(player => player.points);
  const changes = points.map(point => point.index - 100);
  const low = Math.min(0, ...changes), high = Math.max(0, ...changes);
  const padding = Math.max(2, (high - low) * .08);
  const signedMin = low - padding, signedMax = high + padding;
  const prices = chartScale(points.map(point => point.value), false);
  const priceMid = (prices.min + prices.max) / 2;
  const priceHalf = Math.max(2, (prices.max - prices.min) / 2);
  const priceMin = Math.max(0, priceMid - priceHalf), priceMax = priceMid + priceHalf;
  const { min, max, ticks } = absolute ? { min: priceMin, max: priceMax, ticks: [priceMin, (priceMin + priceMax) / 2, priceMax] } : { min: signedMin, max: signedMax, ticks: [signedMin, (signedMin + signedMax) / 2, signedMax] };
  const left = Math.max(...ticks.map(tick => communityAxisLabel(tick, absolute).length)) * 7 + 10;
  // Keep endpoints inside the plot.
  const right = width - left / 9, top = 14, bottom = 208;
  const latestAt = Math.max(...points.map(point => point.at));
  const start = Math.min(community.startsAt ?? Infinity, ...points.map(point => point.at), latestAt - 60000);
  const latest = latestAt;
  const end = start + (latest - start) / .9;
  const series = players.map(player => {
    const mapped = smoothChartPoints(stockChartPoints(player.points).map(point => ({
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
