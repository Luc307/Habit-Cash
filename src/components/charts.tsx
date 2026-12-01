import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { Platform, Text, View, type ViewStyle, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G as ViewSvg, Line, Path, Polygon, Rect, LinearGradient, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { chartViewportMatches, panViewport, restoreChartAxes, shouldPanChart, zoomValueViewport, zoomViewport, type ChartViewport } from '../domain/chart-explore';
import { chartCurvePoint, chartScale, chartTickLabel, flatStockPlotValue, includeChartGoal, smoothChartPath, smoothChartPoints, stockChartPoints, timeTicks } from '../domain/chart-scale';
import { type Axis, money } from '../domain/model';
import { Button, Copy, useTheme } from './ui';
import { goalDash, goalStrokeLayers } from './theme';
import { coolBlue, persimmon } from './app-palette';
import { TickShape } from './tick';
import { excludeTabSwipe } from './swipe-pager';

export type Point = { at: number; value: number };
function chartGeometry(points: Point[], width: number, zero: boolean, viewport?: ChartViewport, scale?: { min: number; max: number }, compact = false, boundsOnly = false) {
  const height = compact ? 141 : Math.min(246, Math.max(196, width * .58)), right = width - 10, top = compact ? 34 : 14, bottom = height - (compact ? 30 : 38);
  const values = points.map(p => p.value);
  const { min, max } = scale ?? viewport ?? chartScale(values, zero);
  const ticks = [min, (min + max) / 2, max];
  const left = Math.min(width * .48, Math.max(36, ...ticks.map(tick => chartTickLabel(tick).length * 7 + 10)));
  const latest = points.at(-1)?.at ?? 0;
  const start = viewport?.start ?? Math.min(points[0]?.at ?? 0, latest - 60000);
  const end = viewport?.end ?? start + (latest - start) * (right - left) / (width * .9 - left);
  const flat = boundsOnly ? null : flatStockPlotValue(values);
  const mapped = boundsOnly ? [] : stockChartPoints(points).map(p => ({ ...p, x: start === end ? (left + right) / 2 : left + (p.at - start) / (end - start) * (right - left), y: bottom - ((flat ?? p.value) - min) / (max - min) * (bottom - top) }));
  if (mapped.length === 1 && mapped[0].x > left) mapped.unshift({ ...mapped[0], x: left, at: start });
  return { height, left, right, top, bottom, min, max, start, end, mapped, ticks };
}

export function Chart(props: ComponentProps<typeof ChartPlot>) { return props.points.length ? <ChartPlot {...props} /> : <Copy>No run data yet.</Copy>; }
function ChartPlot({ points, history = points, explorable = false, resetTime = 0, resetScale = 0, onViewportMatchChange, zero = false, zone = 'UTC', nowLabel = false, selectable = false, zoomable = false, goals = [], goalLabels = true, accent: suppliedAccent, scale, compact = false, hero = false, gainStart, tickInspect }: { points: Point[]; history?: Point[]; explorable?: boolean; resetTime?: number; resetScale?: number; onViewportMatchChange?: (matches: { time: boolean; scale: boolean }) => void; zero?: boolean; zone?: string; nowLabel?: boolean; selectable?: boolean; zoomable?: boolean; goals?: { value: number; title: string }[]; goalLabels?: boolean; accent?: string; scale?: { min: number; max: number }; compact?: boolean; hero?: boolean; gainStart?: number; tickInspect?: boolean }) {
  const { colors, styles } = useTheme();
  const accent = suppliedAccent ?? colors.accent;
  const grid = hero ? '#435474' : colors.grid, axis = hero ? '#435474' : colors.divider;
  const caption = hero ? '#A9BDD9' : colors.secondary;
  const [width, setWidth] = useState(320), [selection, setSelection] = useState<Point | null>(null);
  const [resets, setResets] = useState({ time: resetTime, scale: resetScale });
  const [camera, setCamera] = useState<ChartViewport | null>(null);
  const [cameraPreset, setCameraPreset] = useState<ChartViewport | null>(null);
  const [wasSelectable, setWasSelectable] = useState(selectable);
  if (wasSelectable !== selectable) { setWasSelectable(selectable); setSelection(null); }
  const exploring = zoomable || explorable;
  const navigating = explorable && !selectable;
  const touchStart = useRef({ x: 0, y: 0 });
  const surface = useRef<View>(null), origin = useRef({ x: 0, y: 0 });
  const gesture = useRef<{ x: number; y: number; distance: number; count: number; viewport: ChartViewport } | null>(null);
  const plotId = `plot-${useId().replace(/:/g, '')}`;
  const base = chartGeometry(points, width, zero, undefined, compact ? scale : undefined, compact, true);
  const high = goals.length ? points.reduce((max, point) => Math.max(max, point.value), 0) : 0;
  const nextGoal = goals.find(goal => goal.value > high);
  const goal = goals[0]?.value;
  const baseScale = zoomable
    ? { min: base.min, max: Math.max(base.max, (nextGoal?.value ?? 0) * 1.08) }
    : includeChartGoal(base, goal);
  const overview = { start: base.start, end: Math.max(base.end, base.start + 60000), min: baseScale.min, max: baseScale.max };
  const historyScale = exploring ? chartScale(history.map(point => point.value), zero) : baseScale;
  const bounds = { ...overview, start: Math.min(overview.start, history[0]?.at ?? overview.start), minValueSpan: Math.max(explorable ? .000001 : 2, (overview.max - overview.min) / 20), min: 0, max: Math.max(overview.max, historyScale.max, ...(zoomable ? goals.map(goal => goal.value * 1.1) : [])) + (explorable ? (overview.max - overview.min) * 2 : 0) };
  if (resets.time !== resetTime || resets.scale !== resetScale) {
    setResets({ time: resetTime, scale: resetScale });
    if (camera) {
      const time = resets.time !== resetTime;
      const scale = resets.scale !== resetScale || time && chartViewportMatches(camera, cameraPreset ?? overview).scale;
      const next = restoreChartAxes(camera, overview, time, scale);
      const baseline = restoreChartAxes(cameraPreset ?? overview, overview, time, scale);
      const matches = chartViewportMatches(next, baseline);
      setCamera(matches.time && matches.scale ? null : next);
      setCameraPreset(matches.time && matches.scale ? null : baseline);
    }
    setSelection(null);
  }
  const view = zoomable && camera ? restoreChartAxes(camera, overview, true, false) : camera ?? overview;
  const { time: timeMatches, scale: scaleMatches } = chartViewportMatches(view, cameraPreset ?? overview);
  useEffect(() => { onViewportMatchChange?.({ time: timeMatches, scale: scaleMatches }); }, [onViewportMatchChange, timeMatches, scaleMatches]);
  const moveCamera = (next: ChartViewport) => { if (!cameraPreset) setCameraPreset(overview); setCamera(next); };
  const course = exploring ? stockChartPoints(history) : points;
  const visiblePoints = exploring ? course.filter((point, i) => (point.at >= view.start && point.at <= view.end) || (point.at < view.start && (course[i + 2]?.at ?? Infinity) >= view.start) || (point.at > view.end && (course[i - 2]?.at ?? -Infinity) <= view.end)) : points;
  const plotScale = scale ? includeChartGoal(scale, goal) : exploring ? undefined : overview;
  const g = chartGeometry(exploring ? visiblePoints : points, width, zero, exploring ? view : undefined, plotScale, compact);
  useEffect(() => {
    if ((!navigating && !zoomable) || Platform.OS !== 'web' || !points.length) return;
    const node = surface.current as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    const wheel = (event: WheelEvent) => {
      if (zoomable && !event.ctrlKey) return;
      event.preventDefault();
      if (explorable && !event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        moveCamera(panViewport(view, -event.deltaX, 0, g.right - g.left, g.bottom - g.top, bounds));
        return;
      }
      const box = node.getBoundingClientRect();
      const at = view.start + (event.clientX - box.left - g.left) / (g.right - g.left) * (view.end - view.start);
      const value = view.max - (event.clientY - box.top - g.top) / (g.bottom - g.top) * (view.max - view.min);
      const factor = Math.exp(Math.max(-.3, Math.min(.3, -event.deltaY * .002)));
      moveCamera(zoomable ? zoomValueViewport(view, factor, bounds, value) : zoomViewport(view, factor, bounds, { at, value }));
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  });
  const vertices = smoothChartPoints(g.mapped);
  const path = smoothChartPath(vertices);
  const point = selectable && selection && chartCurvePoint(vertices, g.left + (selection.at - g.start) / (g.end - g.start) * (g.right - g.left));
  const tip = point || vertices.at(-1)!;
  const companion = tickInspect && point;
  const gainY = gainStart === undefined ? undefined
    : Math.max(g.top, Math.min(g.bottom, g.bottom - (gainStart - g.min) / (g.max - g.min) * (g.bottom - g.top)));
  const selectAt = (x: number, _y: number) => {
    const nearest = chartCurvePoint(vertices, x);
    setSelection({ at: nearest.at, value: nearest.value });
  };
  useEffect(() => {
    if (!selectable || zoomable || Platform.OS !== 'web') return;
    const node = surface.current as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    const hover = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = node.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
      if (x < g.left || x > g.right || y < g.top || y > g.bottom) { setSelection(null); return; }
      selectAt(x, y);
    };
    const leave = () => setSelection(null);
    node.addEventListener('pointermove', hover); node.addEventListener('pointerleave', leave);
    return () => { node.removeEventListener('pointermove', hover); node.removeEventListener('pointerleave', leave); };
  });
  const pinch = (event: GestureResponderEvent) => {
    const touches = event.nativeEvent.touches;
    if (!touches.length) return;
    const x = touches.reduce((sum, touch) => sum + touch.pageX, 0) / touches.length;
    const y = touches.reduce((sum, touch) => sum + touch.pageY, 0) / touches.length;
    const distance = touches.length > 1 ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY) : 0;
    const count = Math.min(touches.length, 2);
    if (zoomable && count < 2) { gesture.current = null; return; }
    if (!gesture.current || gesture.current.count !== count) { gesture.current = { x, y, distance, count, viewport: view }; return; }
    const start = gesture.current;
    if (zoomable) {
      const value = start.viewport.max - (start.y - origin.current.y - g.top) / (g.bottom - g.top) * (start.viewport.max - start.viewport.min);
      if (distance && start.distance) moveCamera(zoomValueViewport(start.viewport, distance / start.distance, bounds, value));
      return;
    }
    const shifted = panViewport(start.viewport, x - start.x, y - start.y, g.right - g.left, g.bottom - g.top, bounds);
    moveCamera(distance && start.distance ? zoomViewport(shifted, distance / start.distance, bounds, { at: shifted.start + (x - origin.current.x - g.left) / (g.right - g.left) * (shifted.end - shifted.start), value: shifted.max - (y - origin.current.y - g.top) / (g.bottom - g.top) * (shifted.max - shifted.min) }) : shifted);
  };
  const ticks = timeTicks(g.start, g.end, zone, g.right - g.left).filter(tick => tick.at <= points.at(-1)!.at);
  const nowX = g.left + (points.at(-1)!.at - g.start) / (g.end - g.start || 1) * (g.right - g.left);
  return <View style={{ backgroundColor: 'transparent', paddingVertical: 6 }}><View onLayout={e => {
    const measured = e.nativeEvent.layout.width;
    // Hidden tabs can briefly report zero width. Keep their last usable plot.
    if (measured >= 84) setWidth(measured);
  }} style={{ gap: 8 }}>
    <View ref={surface} accessible accessibilityLabel={`Stock chart. Latest ${money(points.at(-1)!.value)}.${zoomable ? ' Pinch to zoom the milestone lines.' : selectable ? ' Touch and drag to inspect chart values.' : explorable ? ' Drag horizontally or vertically to move the chart. Pinch or use the mouse wheel to zoom.' : ''}`}
      onTouchStart={e => {
        if (selectable || navigating) excludeTabSwipe(e);
        const touch = e.nativeEvent.touches[0];
        if (touch) touchStart.current = { x: touch.pageX, y: touch.pageY };
      }}
      onStartShouldSetResponder={e => selectable || navigating || zoomable && e.nativeEvent.touches.length > 1}
      onMoveShouldSetResponder={e => selectable || zoomable && e.nativeEvent.touches.length > 1 || navigating && shouldPanChart(e.nativeEvent.pageX - touchStart.current.x, e.nativeEvent.pageY - touchStart.current.y, e.nativeEvent.touches.length)}
      style={Platform.OS === 'web' ? { touchAction: selectable || navigating ? 'none' : 'pan-y' } as ViewStyle : undefined} onResponderTerminationRequest={() => !selectable && !navigating}
      onResponderGrant={e => {
        const { pageX, pageY } = e.nativeEvent;
        surface.current?.measureInWindow((x, y) => { origin.current = { x, y }; if (selectable) selectAt(pageX - x, pageY - y); });
        if (navigating || zoomable) pinch(e);
      }}
      onResponderStart={e => { if (navigating || zoomable) pinch(e); }}
      onResponderMove={e => { if (navigating || zoomable) pinch(e); else if (selectable) selectAt(e.nativeEvent.pageX - origin.current.x, e.nativeEvent.pageY - origin.current.y); }}
      onResponderRelease={() => { gesture.current = null; }} onResponderTerminate={() => { gesture.current = null; setSelection(null); }}>
      <Svg width="100%" height={g.height} viewBox={`0 0 ${width} ${g.height}`} fontFamily="Arial">
        <Defs><LinearGradient id={`${plotId}area`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={accent} stopOpacity={hero ? .11 : .25} /><Stop offset="1" stopColor={accent} stopOpacity=".01" /></LinearGradient><RadialGradient id={`${plotId}glow`}><Stop offset="0" stopColor={accent} stopOpacity=".7" /><Stop offset="1" stopColor={accent} stopOpacity="0" /></RadialGradient><ClipPath id={plotId}><Rect x={g.left} y={g.top} width={g.right - g.left} height={g.bottom - g.top} /></ClipPath></Defs>
        {g.ticks.map((tick, i) => { const y = g.bottom - i / 2 * (g.bottom - g.top); return <ViewSvg key={i}><Line x1={g.left} x2={g.right} y1={y} y2={y} stroke={grid} strokeDasharray={hero ? undefined : '3 4'} /><SvgText x={g.left - 8} y={y + 4} fill={caption} fontSize={hero ? 11 : 12} textAnchor="end">{chartTickLabel(tick)}</SvgText></ViewSvg>; })}
        {!hero && [0, 1, 2, 3, 4].map(i => <Line key={`grid-${i}`} x1={g.left + (g.right - g.left) * i / 4} x2={g.left + (g.right - g.left) * i / 4} y1={g.top} y2={g.bottom} stroke={grid} strokeDasharray="3 4" />)}
        {!hero && <Line x1={g.left} x2={g.left} y1={g.top} y2={g.bottom} stroke={axis} />}<Line x1={g.left} x2={g.right} y1={g.bottom} y2={g.bottom} stroke={axis} />
        <ViewSvg clipPath={`url(#${plotId})`}>
          {goals.filter(goal => goal.value >= g.min && goal.value <= g.max).map(goal => {
            const y = g.bottom - (goal.value - g.min) / (g.max - g.min) * (g.bottom - g.top);
            return <ViewSvg key={goal.value}>
              {goalStrokeLayers.map(({ color, width, opacity }) => <Line key={width} x1={g.left} x2={g.right} y1={y} y2={y}
                stroke={colors[color]} strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" strokeDasharray={goalDash} />)}
              {goalLabels && <SvgText x={g.right - 4} y={y - 6} textAnchor="end" fill={colors.goal} fontSize={12} fontWeight="600">${goal.value.toLocaleString()} · {goal.title}</SvgText>}
            </ViewSvg>;
          })}
          <Path d={`${path} L${vertices.at(-1)!.x} ${g.bottom} L${vertices[0].x} ${g.bottom} Z`} fill={`url(#${plotId}area)`} />
          {!hero && <Circle cx={tip.x} cy={tip.y} r={30} fill={`url(#${plotId}glow)`} />}
          <Path d={path} fill="none" stroke={accent} strokeWidth={hero ? 2 : 3} strokeLinecap="round" strokeLinejoin="round" />
          {gainY !== undefined && <ViewSvg>
            <Line x1={tip.x - 25} y1={gainY} x2={tip.x} y2={gainY} stroke={persimmon} strokeOpacity={.65} strokeDasharray="3 4" />
            <Line x1={tip.x} y1={gainY} x2={tip.x} y2={tip.y} stroke={persimmon} strokeWidth={4} strokeLinecap="round" />
          </ViewSvg>}
          {point && <Line x1={point.x} x2={point.x} y1={g.top} y2={g.bottom} stroke={accent} strokeDasharray="3 4" />}
          {!hero && <Circle cx={tip.x} cy={tip.y} r={12} fill={accent} fillOpacity={.12} />}
          <Circle cx={tip.x} cy={tip.y} r={gainY !== undefined ? 5 : hero ? 3 : 5} fill={gainY !== undefined ? persimmon : accent} stroke={coolBlue} strokeWidth={hero ? 0 : 2} />
        </ViewSvg>
        {ticks.map(tick => { const x = g.start === g.end ? (g.left + g.right) / 2 : g.left + (tick.at - g.start) / (g.end - g.start) * (g.right - g.left); if (nowLabel && Math.abs(x - nowX) < 64) return null; return <SvgText key={tick.at} x={x} y={g.height - 12} textAnchor={x < g.left + 20 ? 'start' : x > g.right - 20 ? 'end' : 'middle'} fill={caption} fontSize={12}>{tick.label}</SvgText>; })}
        {nowLabel && nowX >= g.left && nowX <= g.right && <SvgText x={Math.min(g.right, nowX)} y={g.height - 12} fill={accent} fontSize={12} fontWeight="500" letterSpacing={0} textAnchor="end">N:OW</SvgText>}
        {companion && tip.x >= g.left && tip.x <= g.right && tip.y >= g.top && tip.y <= g.bottom
          && <ViewSvg transform={`translate(${tip.x - 16},${Math.max(0, tip.y - 26)}) scale(.73)`}><TickShape face="focus" /></ViewSvg>}
      </Svg>
      {selectable && point && <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: g.top + 6, left: Math.max(4, Math.min(width - Math.min(205, width - 16) - 4, point.x + 12 + 205 <= width ? point.x + 12 : point.x - Math.min(205, width - 16) - 12)), width: Math.min(205, width - 16), padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.background }}><Text style={[styles.buttonText, { fontSize: 15 }]}>{money(point.value)}</Text><Text style={styles.small}>{new Date(point.at).toLocaleString(undefined, { timeZone: zone })}</Text></View>}
    </View>
    {zoomable && <View style={styles.row}>
      <Button label="Zoom in" onPress={() => setCamera(zoomValueViewport(view, 1.6, bounds, points.at(-1)!.value))}>+</Button>
      <Button label="Zoom out" onPress={() => setCamera(zoomValueViewport(view, 1 / 1.6, bounds, points.at(-1)!.value))}>−</Button>
      <Button onPress={() => setCamera(null)}>Reset</Button>
      <Button onPress={() => setCamera(restoreChartAxes(bounds, overview, true, false))}>All milestones</Button>
    </View>}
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
