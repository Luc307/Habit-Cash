import { readableColor } from './color';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { Community } from '../domain/competitive';
import { communityAxisLabel, communityChart, inspectCommunityChart, communityPercent, communityPrice, communityPlayerColor, playerLineStyle } from '../domain/community-chart';
import { chartCurvePoint, timeTicks } from '../domain/chart-scale';
import { money } from '../domain/model';
import { Button, Copy, useTheme } from './ui';
import { PagerGestureBoundary } from './pager-gestures';

export { playerColors } from '../domain/community-chart';

type CompetitiveChartProps = { community: Community; zone: string; localUserId?: string; growthOnly?: boolean };
export function CompetitiveChart(props: CompetitiveChartProps) {
  return <PagerGestureBoundary><CompetitiveChartPlot {...props} /></PagerGestureBoundary>;
}
function CompetitiveChartPlot({ community, zone, localUserId, growthOnly = false }: CompetitiveChartProps) {
  const { colors, styles, isDark } = useTheme();
  const playerColor = (player: Community['players'][number]) => readableColor(communityPlayerColor(community, player, localUserId, colors.accent, isDark), colors.background);
  const surface = useRef<View>(null), origin = useRef({ x: 0, y: 0 });
  const [selection, setSelection] = useState<{ x: number; y: number; community: string } | null>(null);
  const [width, setWidth] = useState(280);
  const [absolute, setAbsolute] = useState(false);
  const chart = communityChart(community, width, growthOnly ? false : absolute);
  const selectAt = (x: number, y: number) => {
    if (!chart || x < chart.left || x > chart.right || y < chart.top || y > chart.bottom) { setSelection(null); return; }
    setSelection({ x, y, community: community.id });
  };
  useEffect(() => {
    if (Platform.OS !== 'web' || !chart) return;
    const node = surface.current as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    const hover = (event: PointerEvent) => { if (event.pointerType === 'touch' || (event.target as Element).closest('#competitive-inspection')) return; const box = node.getBoundingClientRect(); selectAt(event.clientX - box.left, event.clientY - box.top); };
    const leave = () => setSelection(null);
    node.addEventListener('pointermove', hover); node.addEventListener('pointerleave', leave);
    return () => { node.removeEventListener('pointermove', hover); node.removeEventListener('pointerleave', leave); };
  });
  if (!chart) return <Copy>No confirmed chart history yet.</Copy>;
  const { left, right, top, bottom, ticks, start, end, series } = chart;
  if (community.status === 'active' && series.every(player => player.points.every(point => point.at - (community.startsAt ?? point.at) < 60000 && Math.abs(point.index - 100) < .01))) return <Copy>Round started. Progress will appear here as players make progress.</Copy>;
  const nowX = Math.max(...series.map(player => player.mapped.at(-1)!.x));
  const xTicks = timeTicks(start, end, zone, right - left);
  const activeSelection = selection?.community === community.id ? selection : null;
  const cursorX = activeSelection ? Math.min(nowX, Math.max(left, activeSelection.x)) : left;
  const at = activeSelection ? start + (cursorX - left) / (right - left) * (end - start) : null;
  const inspected = activeSelection ? inspectCommunityChart(chart, cursorX, activeSelection.y) : [];
  const tooltipWidth = Math.min(220, width - 16);
  const tooltipLeft = Math.max(4, Math.min(width - tooltipWidth - 4, cursorX + 12 + tooltipWidth <= width ? cursorX + 12 : cursorX - tooltipWidth - 12));
  return <View style={{ gap: 10 }}>
    {!growthOnly && <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button selected={!absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(false)}>Growth (%)</Button>
      <Button selected={absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(true)}>Prices ($)</Button>
    </View>}
    {absolute && !growthOnly && <Copy small>For curiosity only. Starting prices differ; rankings use percentage growth.</Copy>}
    <View style={{ backgroundColor: 'transparent' }}>
    <View ref={surface} onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => true}
      onResponderGrant={event => { const { pageX, pageY } = event.nativeEvent; surface.current?.measureInWindow((x, y) => { origin.current = { x, y }; selectAt(pageX - x, pageY - y); }); }}
      onResponderMove={event => selectAt(event.nativeEvent.pageX - origin.current.x, event.nativeEvent.pageY - origin.current.y)}
      onResponderRelease={() => setSelection(null)} onResponderTerminate={() => setSelection(null)} accessible accessibilityLabel={`Community stock chart. All ${series.length} players. ${absolute ? 'Absolute prices in dollars. For curiosity only; rankings use percentage growth.' : 'Percentage growth.'} Automatic scale.`}>
      <Svg width="100%" height={246} viewBox={`0 0 ${width} 246`} fontFamily="Arial">
        {ticks.map((tick, index) => {
          const y = bottom - index / 2 * (bottom - top);
          return <G key={tick}><Line x1={left} x2={right} y1={y} y2={y} stroke={colors.grid} /><SvgText x={left - 8} y={y + 4} textAnchor="end" fill={colors.secondary} fontSize={11}>{communityAxisLabel(tick, absolute)}</SvgText></G>;
        })}
        <Line x1={left} x2={left} y1={top} y2={bottom} stroke={colors.divider} />
        {series.map(player => {
          const color = playerColor(player), dash = player.id === localUserId ? undefined : playerLineStyle(player.styleIndex);
          const tip = activeSelection ? chartCurvePoint(player.mapped, cursorX) : player.mapped.at(-1)!;
          return <G key={player.id} accessibilityLabel={`${player.name}: ${absolute ? money(player.value) : communityPercent(player.index - 100)}`}>
            <G fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
              <Path d={player.path} stroke={color} strokeWidth={8} strokeOpacity={.12} />
              <Path d={player.path} stroke={color} strokeWidth={3} />
            </G>
            <Circle cx={tip.x} cy={tip.y} r={8} fill={color} fillOpacity={.18} />
            <Circle cx={tip.x} cy={tip.y} r={4} fill={colors.background} stroke={color} strokeWidth={2} />
            {!activeSelection && <SvgText x={tip.x - 10} y={tip.y - 10} textAnchor="end" fill={color} fontSize={11.25} fontWeight="700">{absolute ? communityPrice(tip.value) : communityPercent(tip.index - 100)}</SvgText>}
          </G>;
        })}
        {at !== null && <Line x1={left + (at - start) / (end - start) * (right - left)} x2={left + (at - start) / (end - start) * (right - left)} y1={top} y2={bottom} stroke={colors.text} strokeDasharray="3 4" />}
        {xTicks.map(tick => {
          const x = left + (tick.at - start) / (end - start) * (right - left);
          if (x > nowX - 64) return null;
          return <SvgText key={tick.at} x={x} y={234} textAnchor={x < left + 20 ? 'start' : 'middle'} fill={colors.secondary} fontSize={11}>{tick.label}</SvgText>;
        })}
        <G accessibilityLabel={community.status === 'finished' ? 'Finish' : 'Now'}><Line x1={nowX} x2={nowX} y1={bottom + 4} y2={bottom + 9} stroke={colors.mint} /><SvgText x={nowX} y={234} textAnchor="end" fill={colors.mint} fontSize={11} fontWeight="800" letterSpacing={1.8}>{community.status === 'finished' ? 'END' : 'N:OW'}</SvgText></G>
      </Svg>
      {inspected.length > 0 && <View pointerEvents="none" nativeID="competitive-inspection" style={{ position: 'absolute', left: tooltipLeft, top: top + 6, width: tooltipWidth, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.divider, borderRadius: 10, zIndex: 2, padding: 10, gap: 8 }} accessibilityLiveRegion="polite">
        <Text style={[styles.small, { fontSize: 11 }]}>{new Date(at!).toLocaleString(undefined, { timeZone: zone })}</Text>
        {inspected.map(player => <View key={player.id} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text numberOfLines={1} style={[styles.small, { flex: 1, color: playerColor(player), fontWeight: '700' }]}>{player.name}</Text>
          <Text style={[styles.small, { color: playerColor(player), fontVariant: ['tabular-nums'] }]}>{absolute ? money(player.point.value) : communityPercent(player.point.index - 100)}</Text>
        </View>)}
      </View>}
    </View>
    </View>
  </View>;
}
