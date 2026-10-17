import { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G as ViewSvg, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { chartScale, smoothChartPath, timeTicks } from '../domain/chart-scale';
import { CHART_REST_POSITION, expandChartViewport, initialChartViewport, nextChartPosition, positionChartViewport, sampleChartLine, type ChartVertex, type ChartViewport } from '../domain/chart-motion';
import { type Axis, money } from '../domain/model';
import { colors, Copy, styles } from './ui';

export type Point = { at: number; value: number };
export function chartGeometry(points: Point[], width: number, zero: boolean, viewport?: ChartViewport) {
  const height = 246, right = width - 6, top = 14, bottom = 208;
  const { min, max } = viewport ?? chartScale(points.map(p => p.value), zero);
  const ticks = [min, (min + max) / 2, max];
  const left = viewport ? 48 : Math.max(...ticks.map(tick => String(tick).length)) * 7 + 10;
  const start = viewport?.start ?? points[0]?.at ?? 0, end = viewport?.end ?? points.at(-1)?.at ?? start;
  const mapped = points.map(p => ({ ...p, x: start === end ? (left + right) / 2 : left + (p.at - start) / (end - start) * (right - left), y: bottom - (p.value - min) / (max - min) * (bottom - top) }));
  const path = smoothChartPath(mapped);
  return { height, left, right, top, bottom, min, max, start, end, mapped, path, ticks };
}

type ChartFrame = { viewport: ChartViewport; vertices: ChartVertex[] };
function useChartMotion(points: Point[], width: number, zero: boolean, live: boolean) {
  const [frame, setFrame] = useState<ChartFrame>(() => {
    const viewport = initialChartViewport(points, zero);
    return { viewport, vertices: chartGeometry(points, width, zero, viewport).mapped };
  });
  const current = useRef(frame), previous = useRef({ points, width, zero }), reduced = useRef(false);
  const stopAnimation = useRef<(() => void) | null>(null);
  useEffect(() => () => { stopAnimation.current?.(); }, []);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) reduced.current = value; }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduced.current = value; });
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (!live || !points.length) return;
    const before = previous.current;
    previous.current = { points, width, zero };
    if (width === before.width && zero === before.zero && points.length === before.points.length && points.every((p, i) => p.at === before.points[i].at && p.value === before.points[i].value)) return;
    stopAnimation.current?.();
    const publish = (next: ChartFrame) => { current.current = next; setFrame(next); };
    if (before.width !== width || before.zero !== zero || !before.points.length || points[0].at < before.points[0].at) {
      const viewport = before.zero !== zero || !before.points.length ? initialChartViewport(points, zero) : current.current.viewport;
      publish({ viewport, vertices: chartGeometry(points, width, zero, viewport).mapped });
      return;
    }
    const from = current.current;
    const currentPosition = (from.vertices.at(-1)!.x - 48) / (width - 6 - 48);
    const change = points.at(-1)!.value - before.points.at(-1)!.value;
    const peak = nextChartPosition(currentPosition, change);
    const viewport = positionChartViewport(expandChartViewport(from.viewport, points, zero), points.at(-1)!.at, peak);
    const target = chartGeometry(points, width, zero, from.viewport);
    const a = sampleChartLine(from.vertices), b = sampleChartLine(target.mapped);
    const first = a.at(-1)!, last = b.at(-1)!;
    const margin = 10;
    const boundary = Math.min(1,
      last.y < first.y ? Math.max(0, (first.y - target.top - margin) / (first.y - last.y)) : 1,
      last.y > first.y ? Math.max(0, (target.bottom - margin - first.y) / (last.y - first.y)) : 1,
      last.x > first.x ? Math.max(0, (target.right - margin - first.x) / (last.x - first.x)) : 1);
    const zoomStart = .55 * (1 - Math.cbrt(1 - boundary * .7));
    const progress = new Animated.Value(0);
    const listener = progress.addListener(({ value }) => {
      // Show the action first. Start the camera only as the point approaches the boundary.
      const forward = Easing.out(Easing.cubic)(Math.min(1, value / .55));
      let move = forward;
      const zoom = Easing.inOut(Easing.cubic)(Math.max(0, (value - zoomStart) / (1 - zoomStart)));
      const mix = (start: number, end: number, t: number) => start + (end - start) * t;
      const view = { start: mix(from.viewport.start, viewport.start, forward), end: mix(from.viewport.end, viewport.end, forward), min: mix(from.viewport.min, viewport.min, zoom), max: mix(from.viewport.max, viewport.max, zoom) };
      // Large rewards follow the camera instead of disappearing beyond the plot during zoom.
      const lowY = target.bottom - (view.min - from.viewport.min) / (from.viewport.max - from.viewport.min) * (target.bottom - target.top);
      const highY = target.bottom - (view.max - from.viewport.min) / (from.viewport.max - from.viewport.min) * (target.bottom - target.top);
      if (last.y < first.y) move = Math.min(move, Math.max(0, (first.y - highY) / (first.y - last.y)));
      if (last.y > first.y) move = Math.min(move, Math.max(0, (lowY - first.y) / (last.y - first.y)));
      const vertices = b.map((point, i) => {
        const y = mix(a[i].y, point.y, move);
        const at = from.viewport.start + (point.x - target.left) / (target.right - target.left) * (from.viewport.end - from.viewport.start);
        const targetX = target.left + (at - viewport.start) / (viewport.end - viewport.start) * (target.right - target.left);
        const amount = from.viewport.min + (target.bottom - y) / (target.bottom - target.top) * (from.viewport.max - from.viewport.min);
        return { x: mix(a[i].x, targetX, forward), y: target.bottom - (amount - view.min) / (view.max - view.min) * (target.bottom - target.top) };
      });
      publish({ viewport: view, vertices });
    });
    const animation = Animated.timing(progress, { toValue: 1, duration: reduced.current ? 0 : 680, easing: Easing.linear, useNativeDriver: false, isInteraction: false });
    stopAnimation.current = () => { progress.removeListener(listener); animation.stop(); };
    animation.start(({ finished }) => {
      if (!finished) return;
      if (peak <= CHART_REST_POSITION + 1e-6) {
        publish({ viewport, vertices: chartGeometry(points, width, zero, viewport).mapped });
        return;
      }
      const rest = positionChartViewport(viewport, points.at(-1)!.at, CHART_REST_POSITION);
      const vertices = chartGeometry(points, width, zero, viewport).mapped;
      const settle = new Animated.Value(0);
      const settleListener = settle.addListener(({ value }) => {
        const view = { ...viewport, start: viewport.start + (rest.start - viewport.start) * value, end: viewport.end + (rest.end - viewport.end) * value };
        publish({ viewport: view, vertices: vertices.map(point => ({ ...point, x: target.left + (point.at - view.start) / (view.end - view.start) * (target.right - target.left) })) });
      });
      const returnAnimation = Animated.timing(settle, { toValue: 1, duration: reduced.current ? 0 : 6500, easing: Easing.inOut(Easing.cubic), useNativeDriver: false, isInteraction: false });
      stopAnimation.current = () => { settle.removeListener(settleListener); returnAnimation.stop(); };
      returnAnimation.start(({ finished: returned }) => {
        if (returned) publish({ viewport: rest, vertices: chartGeometry(points, width, zero, rest).mapped });
      });
    });
  }, [points, width, zero, live]);
  return frame;
}

export function Chart({ points, zero = false, zone = 'UTC', accessible = false, live = false }: { points: Point[]; zero?: boolean; zone?: string; accessible?: boolean; live?: boolean }) {
  const [width, setWidth] = useState(320), [selected, setSelected] = useState<number | null>(null);
  const plotId = `plot-${useId().replace(/:/g, '')}`;
  const frame = useChartMotion(points, width, zero, live);
  if (!points.length) return <Copy>No run data yet.</Copy>;
  const g = chartGeometry(points, width, zero, live ? frame.viewport : undefined), point = selected === null ? null : g.mapped[selected];
  const vertices = live ? frame.vertices : g.mapped, path = live ? smoothChartPath(vertices) : g.path;
  const tip = point ?? vertices.at(-1) ?? g.mapped.at(-1)!;
  const xTicks = timeTicks(g.start, Math.min(g.end, points.at(-1)!.at), zone, g.right - g.left);
  const label = (at: number) => new Intl.DateTimeFormat('en', { timeZone: zone, month: 'short', day: 'numeric' }).format(at);
  return <View style={{ backgroundColor: '#19385E', borderWidth: 1, borderColor: '#355476', borderRadius: 12, padding: 10 }}><View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ gap: 8 }}>
    <View accessible accessibilityLabel={`Stock chart. ${label(g.start)} to ${label(g.end)}. ${zero ? 'From zero' : 'Automatic'} scale. Latest ${money(points.at(-1)!.value)}.`} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={e => { const x = e.nativeEvent.locationX; setSelected(g.mapped.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(g.mapped[best].x - x) ? i : best, 0)); }} onResponderMove={e => { const x = e.nativeEvent.locationX; setSelected(g.mapped.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(g.mapped[best].x - x) ? i : best, 0)); }} onResponderRelease={() => setSelected(null)} onResponderTerminate={() => setSelected(null)}>
      <Svg width="100%" height={g.height} viewBox={`0 0 ${width} ${g.height}`} fontFamily="Arial">
        <Defs><ClipPath id={plotId}><Rect x={g.left - 12} y={g.top - 12} width={g.right - g.left + 24} height={g.bottom - g.top + 24} /></ClipPath></Defs>
        {g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return <ViewSvg key={i}><Line x1={g.left} x2={g.right} y1={y} y2={y} stroke={colors.grid} /><SvgText x={g.left - 8} y={y + 4} fill="white" fontSize={11} textAnchor="end">{Number(tick.toFixed(1))}</SvgText></ViewSvg>; })}
        <Line x1={g.left} x2={g.left} y1={g.top} y2={g.bottom} stroke={colors.divider} />
        <ViewSvg clipPath={`url(#${plotId})`}>
        {vertices.length > 1 && <ViewSvg fill="none" strokeLinecap="round" strokeLinejoin="round">
          <Path d={path} stroke={colors.mint} strokeWidth={14} strokeOpacity={.06} />
          <Path d={path} stroke={colors.mint} strokeWidth={8} strokeOpacity={.18} />
          <Path d={path} stroke={colors.mint} strokeWidth={3} />
          <Path d={path} stroke="#E8FFFA" strokeWidth={1} strokeOpacity={.8} />
        </ViewSvg>}
        <Circle cx={tip.x} cy={tip.y} r={11} fill={colors.mint} fillOpacity={.1} />
        <Circle cx={tip.x} cy={tip.y} r={8} fill={colors.mint} fillOpacity={.18} />
        <Circle cx={tip.x} cy={tip.y} r={5} fill={colors.background} stroke={colors.mint} strokeWidth={2} />
        </ViewSvg>
        {xTicks.map(tick => { const x = g.start === g.end ? (g.left + g.right) / 2 : g.left + (tick.at - g.start) / (g.end - g.start) * (g.right - g.left); if (live && x > g.right - 64) return null; return <SvgText key={tick.at} x={x} y={234} textAnchor={x < g.left + 20 ? 'start' : x > g.right - 20 ? 'end' : 'middle'} fill="white" fontSize={11}>{tick.label}</SvgText>; })}
        {live && <ViewSvg accessibilityLabel="Now"><Line x1={g.right} x2={g.right} y1={g.bottom + 4} y2={g.bottom + 9} stroke={colors.mint} /><SvgText x={g.right} y={234} fill={colors.mint} fontSize={11} fontWeight="800" letterSpacing={1.8} textAnchor="end">N:OW</SvgText></ViewSvg>}
      </Svg>
    </View>
    {point && <Text accessibilityLiveRegion="polite" style={styles.small}>{money(point.value)} · {new Date(point.at).toLocaleString('en', { timeZone: zone })}</Text>}
    {accessible && <View accessible accessibilityLabel={points.map(p => `${new Date(p.at).toLocaleString('en', { timeZone: zone })}: ${money(p.value)}`).join('. ')} />}
  </View></View>;
}
export function Radar({ counts }: { counts: Record<Axis, { completed: number; planned: number }> }) {
  const axes = [
    { name: 'Strength', completed: counts.Body.completed, planned: counts.Body.planned },
    { name: 'Intelligence', completed: counts.Mind.completed, planned: counts.Mind.planned },
    { name: 'Focus', completed: counts.Focus.completed + counts.Craft.completed, planned: counts.Focus.planned + counts.Craft.planned },
    { name: 'Discipline', completed: counts.Life.completed, planned: counts.Life.planned },
  ];
  const vertex = (i: number, radius: number) => ({ x: 170 + Math.sin(i * Math.PI / 2) * radius, y: 147 - Math.cos(i * Math.PI / 2) * radius });
  const polygon = (radius: number) => axes.map((_, i) => { const p = vertex(i, radius); return `${p.x},${p.y}`; }).join(' ');
  const data = axes.map((axis, i) => vertex(i, axis.planned ? axis.completed / axis.planned * 86 : 0));
  return <View accessible accessibilityLabel={axes.map(axis => `${axis.name}: ${axis.planned ? Math.round(axis.completed / axis.planned * 100) : 0} %`).join('. ')}><Svg width="100%" height={300} viewBox="0 0 340 300" fontFamily="Arial">
    {[.25, .5, .75, 1].map(r => <Polygon key={r} points={polygon(86 * r)} fill="none" stroke={colors.divider} />)}
    {axes.map((axis, i) => { const p = vertex(i, 86); return <Line key={axis.name} x1={170} y1={147} x2={p.x} y2={p.y} stroke={colors.divider} />; })}
    <Polygon points={data.map(p => `${p.x},${p.y}`).join(' ')} fill={colors.mint} fillOpacity={.18} stroke={colors.mint} strokeWidth={2} />
    {data.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={3} fill={colors.mint} />)}
    {axes.map((axis, i) => {
      const p = vertex(i, 86), number = vertex(i, 100);
      const percentage = `${axis.planned ? Math.round(axis.completed / axis.planned * 100) : 0} %`;
      const numberCenterY = number.y + (i === 0 ? -5.8 : i === 2 ? 11.8 : 0);
      const label = { x: i % 2 === 0 ? number.x : p.x + (i === 1 ? 4 : -4), y: numberCenterY + (i === 0 ? -24 : 24) };
      return <ViewSvg key={axis.name}>
        <SvgText x={number.x} y={numberCenterY} alignmentBaseline="central" fill="white" textAnchor={i === 1 ? 'start' : i === 3 ? 'end' : 'middle'} fontWeight="bold" fontSize={16}>{percentage}</SvgText>
        <SvgText x={label.x} y={label.y} alignmentBaseline="central" fill="white" textAnchor={i === 1 ? 'start' : i === 3 ? 'end' : 'middle'} fontSize={13}>{axis.name}</SvgText>
      </ViewSvg>;
    })}
  </Svg></View>;
}
