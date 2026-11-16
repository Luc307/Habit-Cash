import { chartGeometry, type Point } from './charts';
import { chartScale, includeChartGoal } from '../domain/chart-scale';
import { money } from '../domain/model';
import { colors, goalDash, goalStrokeLayers, type ThemeColors } from './theme';
export function shareSvg(points: Point[], zero: boolean, zone: string, palette: ThemeColors = colors, goal?: number) {
  const scale = includeChartGoal(chartScale(points.map(point => point.value), zero), goal);
  const g = chartGeometry(points, 500, zero, undefined, scale), end = points.at(-1)!;
  const goalY = goal !== undefined && goal >= g.min && goal <= g.max
    ? g.bottom - (goal - g.min) / (g.max - g.min) * (g.bottom - g.top)
    : undefined;
  const goalLine = goalY === undefined ? '' : goalStrokeLayers.map(({ color, width, opacity }) =>
    `<line x1="${g.left}" x2="${g.right}" y1="${goalY}" y2="${goalY}" stroke="${palette[color]}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-dasharray="${goalDash}"/>`
  ).join('');
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const date = (at: number) => new Date(at).toLocaleString(undefined, { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="450" viewBox="0 0 560 450"><rect width="560" height="450" fill="${palette.background}"/><g fill="${palette.text}" font-family="Arial, Helvetica, sans-serif"><text x="30" y="70" font-size="54" font-weight="700">${escape(money(end.value))}</text><text x="30" y="102" font-size="14">Fictional stock · No monetary value</text><g transform="translate(30 124)">${g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return `<line x1="${g.left}" x2="${g.right}" y1="${y}" y2="${y}" stroke="${palette.grid}"/><text x="${g.left - 8}" y="${y + 4}" text-anchor="end" font-size="11">$${Number(tick.toFixed(2))}</text>`; }).join('')}${goalLine}<g fill="none" stroke="${palette.accent}" stroke-linecap="round" stroke-linejoin="round"><path d="${g.path}" stroke-width="14" stroke-opacity=".06"/><path d="${g.path}" stroke-width="8" stroke-opacity=".18"/><path d="${g.path}" stroke-width="3"/><path d="${g.path}" stroke="${palette.text}" stroke-width="1" stroke-opacity=".8"/></g><circle cx="${g.mapped.at(-1)!.x}" cy="${g.mapped.at(-1)!.y}" r="11" fill="${palette.accent}" fill-opacity=".1"/><circle cx="${g.mapped.at(-1)!.x}" cy="${g.mapped.at(-1)!.y}" r="8" fill="${palette.accent}" fill-opacity=".18"/><circle cx="${g.mapped.at(-1)!.x}" cy="${g.mapped.at(-1)!.y}" r="4" fill="${palette.accent}"/></g><text x="30" y="395" font-size="12">${date(g.start)} – ${date(end.at)}</text><text x="30" y="419" font-size="12">${escape(zone)} · ${zero ? 'From zero' : 'Auto'} · You vs. you.</text></g></svg>`;
}
