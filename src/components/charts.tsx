import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G as ViewSvg, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { AXES, type Axis, money } from '../domain/model';
import { Button, colors, Copy, styles } from './ui';

export type Point = { at: number; value: number };
export function chartGeometry(points: Point[], width: number, zero: boolean) {
  const height = 260, left = 46, right = width - 12, top = 20, bottom = 222;
  const values = points.map(p => p.value), lo = Math.min(...values), hi = Math.max(...values);
  const pad = Math.max(2, (hi - lo) * .18), step = Math.max(.5, 10 ** Math.floor(Math.log10(Math.max(1, hi - lo))) / 2);
  const min = zero ? 0 : Math.max(0, Math.floor((lo - pad) / step) * step), max = Math.ceil((hi + pad) / step) * step;
  const start = points[0]?.at ?? 0, end = points.at(-1)?.at ?? start;
  const mapped = points.map(p => ({ ...p, x: start === end ? (left + right) / 2 : left + (p.at - start) / (end - start) * (right - left), y: bottom - (p.value - min) / (max - min) * (bottom - top) }));
  // Zero endpoint tangents give a monotone cubic segment without new extrema.
  const path = mapped.map((p, i) => { if (!i) return `M${p.x},${p.y}`; const previous = mapped[i - 1], dx = (p.x - previous.x) / 3; return `C${previous.x + dx},${previous.y} ${p.x - dx},${p.y} ${p.x},${p.y}`; }).join(' ');
  const ticks = [min, (min + max) / 2, max];
  return { height, left, right, top, bottom, min, max, start, end, mapped, path, ticks };
}
export function Chart({ points, zero = false, zone = 'UTC', accessible = true }: { points: Point[]; zero?: boolean; zone?: string; accessible?: boolean }) {
  const [width, setWidth] = useState(320), [selected, setSelected] = useState<number | null>(null);
  if (!points.length) return <Copy>No run data yet.</Copy>;
  const g = chartGeometry(points, width, zero), point = selected === null ? null : g.mapped[selected];
  const label = (at: number) => new Intl.DateTimeFormat('en', { timeZone: zone, month: 'short', day: 'numeric' }).format(at);
  return <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ gap: 8 }}>
    <View accessible accessibilityLabel={`Stock chart. ${label(g.start)} to ${label(g.end)}. ${zero ? 'From zero' : 'Automatic'} scale. Latest ${money(points.at(-1)!.value)}.`} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={e => { const x = e.nativeEvent.locationX; setSelected(g.mapped.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(g.mapped[best].x - x) ? i : best, 0)); }} onResponderMove={e => { const x = e.nativeEvent.locationX; setSelected(g.mapped.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(g.mapped[best].x - x) ? i : best, 0)); }} onResponderRelease={() => setSelected(null)} onResponderTerminate={() => setSelected(null)}>
      <Svg width="100%" height={g.height} viewBox={`0 0 ${width} ${g.height}`} fontFamily="Arial">
        {g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return <ViewSvg key={i}><Line x1={g.left} x2={g.right} y1={y} y2={y} stroke={colors.grid} /><SvgText x={g.left - 8} y={y + 4} fill="white" fontSize={11} textAnchor="end">${Number(tick.toFixed(2))}</SvgText></ViewSvg>; })}
        <Line x1={g.left} x2={g.left} y1={g.top} y2={g.bottom} stroke={colors.divider} />
        {g.mapped.length > 1 && <Path d={g.path} stroke={colors.mint} strokeWidth={3.5} fill="none" />}
        {g.mapped.length === 1 && <Circle cx={g.mapped[0].x} cy={g.mapped[0].y} r={4} fill={colors.mint} />}
        <Circle cx={(point ?? g.mapped.at(-1)!).x} cy={(point ?? g.mapped.at(-1)!).y} r={5} fill={colors.background} stroke={colors.mint} strokeWidth={2} />
        <SvgText x={g.left} y={248} fill="white" fontSize={11}>{label(g.start)}</SvgText><SvgText x={g.right} y={248} textAnchor="end" fill="white" fontSize={11}>{label(g.end)}</SvgText>
      </Svg>
    </View>
    {point && <Text accessibilityLiveRegion="polite" style={styles.small}>{money(point.value)} · {new Date(point.at).toLocaleString('en', { timeZone: zone })}</Text>}
    {accessible && <ChartList points={points} zone={zone} />}
  </View>;
}
function ChartList({ points, zone }: { points: Point[]; zone: string }) {
  const [open, setOpen] = useState(false);
  return <View><Button quiet onPress={() => setOpen(!open)}>{open ? 'Hide' : 'View'} chart values</Button>{open && points.map((p, i) => <Copy small key={i}>{new Date(p.at).toLocaleString('en', { timeZone: zone })} · {money(p.value)}</Copy>)}</View>;
}
export function Radar({ counts }: { counts: Record<Axis, { completed: number; planned: number }> }) {
  const order: Axis[] = ['Mind', 'Body', 'Life', 'Craft', 'Focus'];
  const vertex = (i: number, r: number) => ({ x: 170 + Math.sin(i * Math.PI * 2 / 5) * r, y: 160 - Math.cos(i * Math.PI * 2 / 5) * r });
  const polygon = (r: number) => order.map((_, i) => { const p = vertex(i, r); return `${p.x},${p.y}`; }).join(' ');
  const complete = AXES.every(a => counts[a].planned);
  const data = order.map((a, i) => { const c = counts[a]; return c.planned ? vertex(i, c.completed / c.planned * 100) : null; });
  return <View><Svg width="100%" height={330} viewBox="0 0 340 330" fontFamily="Arial">
    {[25, 50, 75, 100].map(r => <Polygon key={r} points={polygon(r)} fill="none" stroke={colors.divider} />)}
    {order.map((a, i) => { const p = vertex(i, 100), label = vertex(i, 143), count = counts[a]; return <ViewSvg key={a}><Line x1={170} y1={160} x2={p.x} y2={p.y} stroke={colors.divider} /><SvgText x={label.x} y={label.y} fill="white" textAnchor="middle" fontSize={12}>{a}</SvgText><SvgText x={label.x} y={label.y + 19} fill="white" fontWeight="bold" textAnchor="middle" fontSize={15}>{count.planned ? `${Math.round(count.completed / count.planned * 100)}%` : 'No data'}</SvgText></ViewSvg>; })}
    {complete && <Polygon points={data.map(p => `${p!.x},${p!.y}`).join(' ')} fill={colors.mint} fillOpacity={.12} stroke={colors.mint} strokeWidth={2} />}
    {data.map((p, i) => { const next = data[(i + 1) % 5]; return p && <ViewSvg key={i}><Circle cx={p.x} cy={p.y} r={3} fill={colors.mint} />{!complete && next && <Line x1={p.x} y1={p.y} x2={next.x} y2={next.y} stroke={colors.mint} strokeWidth={2} />}</ViewSvg>; })}
  </Svg></View>;
}
