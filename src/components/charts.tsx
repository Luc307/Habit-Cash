import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View, type ViewStyle, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G as ViewSvg, Line, Path, Polygon, Rect, LinearGradient, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { sampleCoursePoints } from '../domain/competitive';
import { nearestChartPoint, panViewport, zoomViewport } from '../domain/chart-explore';
import { chartScale, smoothChartPath, timeTicks } from '../domain/chart-scale';
import { CHART_REST_POSITION, expandChartViewport, initialChartViewport, nextChartPosition, positionChartViewport, sampleChartLine, type ChartVertex, type ChartViewport } from '../domain/chart-motion';
import { type Axis, money } from '../domain/model';
import { Button, Copy, useTheme } from './ui';

export type Point = { at: number; value: number };
export function chartGeometry(points: Point[], width: number, zero: boolean, viewport?: ChartViewport) {
  const height = Math.min(246, Math.max(196, width * .58)), right = width - 10, top = 14, bottom = height - 38;
  const { min, max } = viewport ?? chartScale(points.map(p => p.value), zero);
  const ticks = [min, (min + max) / 2, max];
  const left = Math.max(36, ...ticks.map(tick => Math.round(tick).toLocaleString('en-US').length * 7 + 10));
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

export function Chart(props: ComponentProps<typeof ChartPlot>) { return props.points.length ? <ChartPlot {...props} /> : <Copy>No run data yet.</Copy>; }
function ChartPlot({ points, zero = false, zone = 'UTC', accessible = false, live = false, nowLabel = false, selectable = false, zoomable = false, goals = [], accent: suppliedAccent }: { points: Point[]; zero?: boolean; zone?: string; accessible?: boolean; live?: boolean; nowLabel?: boolean; selectable?: boolean; zoomable?: boolean; goals?: { value: number; title: string }[]; accent?: string }) {
  const { colors, styles } = useTheme();
  const accent = suppliedAccent ?? colors.accent;
  const [width, setWidth] = useState(320), [selection, setSelection] = useState<Point | null>(null);
  const [camera, setCamera] = useState<ChartViewport | null>(null);
  const surface = useRef<View>(null), origin = useRef({ x: 0, y: 0 });
  const gesture = useRef<{ x: number; y: number; distance: number; count: number; viewport: ChartViewport } | null>(null);
  const plotId = `plot-${useId().replace(/:/g, '')}`;
  const frame = useChartMotion(live ? points : [], width, zero, live);
  const base = chartGeometry(zoomable ? sampleCoursePoints(points, 1000) : points, width, zero);
  const high = points.reduce((max, point) => Math.max(max, point.value), 0);
  const nextGoal = goals.find(goal => goal.value > high);
  const overview = { start: base.start, end: Math.max(base.end, base.start + 60000), min: base.min, max: Math.max(base.max, (nextGoal?.value ?? 0) * 1.08) };
  const bounds = { ...overview, minValueSpan: Math.max(2, (overview.max - overview.min) / 20), min: 0, max: Math.max(overview.max, ...goals.map(goal => goal.value * 1.1)) };
  const view = camera ?? overview;
  const visiblePoints = zoomable ? points.filter((point, i) => (point.at >= view.start && point.at <= view.end) || (point.at < view.start && (points[i + 1]?.at ?? Infinity) >= view.start) || (point.at > view.end && (points[i - 1]?.at ?? -Infinity) <= view.end)) : points;
  const g = chartGeometry(zoomable ? sampleCoursePoints(visiblePoints, 1000) : points, width, zero, live ? frame.viewport : zoomable ? view : undefined);
  useEffect(() => {
    if (!zoomable || Platform.OS !== 'web' || !points.length) return;
    const node = surface.current as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = node.getBoundingClientRect();
      const at = view.start + (event.clientX - box.left - g.left) / (g.right - g.left) * (view.end - view.start);
      const value = view.max - (event.clientY - box.top - g.top) / (g.bottom - g.top) * (view.max - view.min);
      setCamera(zoomViewport(view, Math.exp(Math.max(-.3, Math.min(.3, -event.deltaY * .002))), bounds, { at, value }));
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  });
  const vertices = live ? frame.vertices : g.mapped;
  // Smooth bounded curves; readouts still use the recorded samples.
  const path = smoothChartPath(vertices);
  const point = selection && g.mapped.find(p => p.at === selection.at && p.value === selection.value);
  const tip = point || vertices.at(-1)!;
  const selectAt = (x: number, y: number) => {
    const nearest = nearestChartPoint(g.mapped, x, y);
    setSelection({ at: nearest.at, value: nearest.value });
  };
  const pinch = (event: GestureResponderEvent) => {
    const touches = event.nativeEvent.touches;
    if (!touches.length) return;
    const x = touches.reduce((sum, touch) => sum + touch.pageX, 0) / touches.length;
    const y = touches.reduce((sum, touch) => sum + touch.pageY, 0) / touches.length;
    const distance = touches.length > 1 ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY) : 0;
    const count = Math.min(touches.length, 2);
    if (!gesture.current || gesture.current.count !== count) { gesture.current = { x, y, distance, count, viewport: view }; return; }
    const start = gesture.current;
    const shifted = panViewport(start.viewport, x - start.x, y - start.y, g.right - g.left, g.bottom - g.top, bounds);
    setCamera(distance && start.distance ? zoomViewport(shifted, distance / start.distance, bounds, { at: shifted.start + (x - origin.current.x - g.left) / (g.right - g.left) * (shifted.end - shifted.start), value: shifted.max - (y - origin.current.y - g.top) / (g.bottom - g.top) * (shifted.max - shifted.min) }) : shifted);
  };
  const ticks = timeTicks(g.start, g.end, zone, g.right - g.left).filter(tick => tick.at <= points.at(-1)!.at);
  const nowX = g.left + (points.at(-1)!.at - g.start) / (g.end - g.start || 1) * (g.right - g.left);
  return <View style={{ backgroundColor: 'transparent', paddingVertical: 6 }}><View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ gap: 8 }}>
    <View ref={surface} accessible accessibilityLabel={`Stock chart. Latest ${money(points.at(-1)!.value)}.${selectable ? ' Touch and drag to inspect recorded values.' : ''}`}
      onStartShouldSetResponder={() => selectable || zoomable} onMoveShouldSetResponder={() => selectable || zoomable}
      style={Platform.OS === 'web' && zoomable ? { touchAction: 'none' } as ViewStyle : undefined} onResponderTerminationRequest={() => !zoomable}
      onResponderGrant={e => {
        const { pageX, pageY } = e.nativeEvent;
        surface.current?.measureInWindow((x, y) => { origin.current = { x, y }; if (selectable) selectAt(pageX - x, pageY - y); });
        if (zoomable) pinch(e);
      }}
      onResponderMove={e => { if (zoomable) pinch(e); else if (selectable) selectAt(e.nativeEvent.pageX - origin.current.x, e.nativeEvent.pageY - origin.current.y); }}
      onResponderRelease={() => { gesture.current = null; }} onResponderTerminate={() => { gesture.current = null; setSelection(null); }}>
      <Svg width="100%" height={g.height} viewBox={`0 0 ${width} ${g.height}`} fontFamily="Arial">
        <Defs><LinearGradient id={`${plotId}area`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={accent} stopOpacity=".25" /><Stop offset="1" stopColor={accent} stopOpacity=".01" /></LinearGradient><RadialGradient id={`${plotId}glow`}><Stop offset="0" stopColor="#1685FF" stopOpacity=".7" /><Stop offset="1" stopColor="#1685FF" stopOpacity="0" /></RadialGradient><ClipPath id={plotId}><Rect x={g.left} y={g.top} width={g.right - g.left} height={g.bottom - g.top} /></ClipPath></Defs>
        {g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return <ViewSvg key={i}><Line x1={g.left} x2={g.right} y1={y} y2={y} stroke={colors.grid} strokeDasharray="3 4" /><SvgText x={g.left - 8} y={y + 4} fill={colors.secondary} fontSize={12} textAnchor="end">{Math.round(tick).toLocaleString('en-US')}</SvgText></ViewSvg>; })}
        {[0, 1, 2, 3, 4].map(i => <Line key={`grid-${i}`} x1={g.left + (g.right - g.left) * i / 4} x2={g.left + (g.right - g.left) * i / 4} y1={g.top} y2={g.bottom} stroke={colors.grid} strokeDasharray="3 4" />)}
        <Line x1={g.left} x2={g.left} y1={g.top} y2={g.bottom} stroke={colors.divider} /><Line x1={g.left} x2={g.right} y1={g.bottom} y2={g.bottom} stroke={colors.divider} />
        <ViewSvg clipPath={`url(#${plotId})`}>
          {goals.filter(goal => goal.value >= g.min && goal.value <= g.max).map(goal => { const y = g.bottom - (goal.value - g.min) / (g.max - g.min) * (g.bottom - g.top); return <ViewSvg key={goal.value}><Line x1={g.left} x2={g.right} y1={y} y2={y} stroke={colors.accent} strokeDasharray="5 5" /><SvgText x={g.right - 4} y={y - 6} textAnchor="end" fill={colors.accent} fontSize={12}>${goal.value.toLocaleString()} · {goal.title}</SvgText></ViewSvg>; })}
          <Path d={`${path} L${vertices.at(-1)!.x} ${g.bottom} L${vertices[0].x} ${g.bottom} Z`} fill={`url(#${plotId}area)`} />
          <Circle cx={tip.x} cy={tip.y} r={30} fill={`url(#${plotId}glow)`} />
          <Path d={path} fill="none" stroke={accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          {point && <Line x1={point.x} x2={point.x} y1={g.top} y2={g.bottom} stroke={accent} strokeDasharray="3 4" />}
          <Circle cx={tip.x} cy={tip.y} r={12} fill={accent} fillOpacity={.12} /><Circle cx={tip.x} cy={tip.y} r={5} fill={accent} stroke="#D6EDFF" strokeWidth={2} />
        </ViewSvg>
        {ticks.map(tick => { const x = g.start === g.end ? (g.left + g.right) / 2 : g.left + (tick.at - g.start) / (g.end - g.start) * (g.right - g.left); if ((live || nowLabel) && Math.abs(x - nowX) < 64) return null; return <SvgText key={tick.at} x={x} y={g.height - 12} textAnchor={x < g.left + 20 ? 'start' : x > g.right - 20 ? 'end' : 'middle'} fill={colors.secondary} fontSize={12}>{tick.label}</SvgText>; })}
        {(live || nowLabel) && nowX >= g.left && nowX <= g.right && <SvgText x={Math.min(g.right, nowX)} y={g.height - 12} fill={accent} fontSize={12} fontWeight="500" letterSpacing={0} textAnchor="end">N:OW</SvgText>}
      </Svg>
    </View>
    {selectable && <View style={{ minHeight: 40 }}><Text accessibilityLiveRegion="polite" style={styles.small}>{point ? `${money(point.value)} · ${new Date(point.at).toLocaleString('en', { timeZone: zone })}` : 'Touch and drag to inspect a recorded value.'}</Text></View>}
    {zoomable && <View style={styles.row}><Button label="Zoom in" onPress={() => setCamera(zoomViewport(view, 1.6, bounds, points.at(-1)))}>+</Button><Button label="Zoom out" onPress={() => setCamera(zoomViewport(view, 1 / 1.6, bounds, points.at(-1)))}>−</Button><Button onPress={() => setCamera(null)}>Reset</Button><Button onPress={() => setCamera(bounds)}>All goals</Button></View>}
    {accessible && <View accessible accessibilityLabel={points.map(p => `${new Date(p.at).toLocaleString('en', { timeZone: zone })}: ${money(p.value)}`).join('. ')} />}
  </View></View>;
}
export function Radar({ counts }: { counts: Record<Axis, { completed: number; planned: number }> }) {
  const { colors } = useTheme();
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
        <SvgText x={number.x} y={numberCenterY} alignmentBaseline="central" fill={colors.secondary} textAnchor={i === 1 ? 'start' : i === 3 ? 'end' : 'middle'} fontWeight="bold" fontSize={16}>{percentage}</SvgText>
        <SvgText x={label.x} y={label.y} alignmentBaseline="central" fill={colors.secondary} textAnchor={i === 1 ? 'start' : i === 3 ? 'end' : 'middle'} fontSize={13}>{axis.name}</SvgText>
      </ViewSvg>;
    })}
  </Svg></View>;
}
