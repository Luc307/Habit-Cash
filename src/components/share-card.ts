import { chartGeometry, type Point } from './charts';
import { money } from '../domain/model';
export function shareSvg(points: Point[], zero: boolean, zone: string) {
  const g = chartGeometry(points, 500, zero), end = points.at(-1)!;
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const date = (at: number) => new Date(at).toLocaleString('en', { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="450" viewBox="0 0 560 450"><rect width="560" height="450" fill="#10264B"/><g fill="white" font-family="Arial, Helvetica, sans-serif"><text x="30" y="70" font-size="54" font-weight="900">${escape(money(end.value))}</text><text x="30" y="102" font-size="14">Fictional stock · No monetary value</text><g transform="translate(30 124)">${g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return `<line x1="${g.left}" x2="${g.right}" y1="${y}" y2="${y}" stroke="#293F63"/><text x="${g.left - 8}" y="${y + 4}" text-anchor="end" font-size="11">$${Number(tick.toFixed(2))}</text>`; }).join('')}<path d="${g.path}" fill="none" stroke="#80FFE8" stroke-width="3.5"/><circle cx="${g.mapped.at(-1)!.x}" cy="${g.mapped.at(-1)!.y}" r="4" fill="#80FFE8"/></g><text x="30" y="395" font-size="12">${date(g.start)} – ${date(g.end)}</text><text x="30" y="419" font-size="12">${escape(zone)} · ${zero ? 'From zero' : 'Auto'} · You vs. you.</text></g></svg>`;
}
