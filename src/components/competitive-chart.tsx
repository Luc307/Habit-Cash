import { readableColor } from './color';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { Community } from '../domain/competitive';
import { communityChart, communityPercent, communityPrice, playerColors, playerLineStyle } from '../domain/community-chart';
import { timeTicks } from '../domain/chart-scale';
import { money } from '../domain/model';
import { nearestChartPoint } from '../domain/chart-explore';
import { Button, Copy, useTheme } from './ui';

export { playerColors } from '../domain/community-chart';

export function CompetitiveChart({ community, zone }: { community: Community; zone: string }) {
  const { colors, styles } = useTheme();
  const lineColors = playerColors.map(color => readableColor(color, colors.surface));
  const surface = useRef<View>(null), origin = useRef({ x: 0, y: 0 });
  const [selection, setSelection] = useState<{ at: number; community: string; player: string; value: number } | null>(null);
  const [width, setWidth] = useState(280);
  const [absolute, setAbsolute] = useState(false);
  const chart = communityChart(community, width, absolute);
  const selectAt = (x: number, y: number) => {
    if (!chart || x < chart.left || x > chart.right || y < chart.top || y > chart.bottom) { setSelection(null); return; }
    const records = chart.series.flatMap(player => player.mapped.map((point, index) => ({ ...point, at: player.points[index].at, player: player.id, value: player.points[index].value })));
    const nearest = nearestChartPoint(records, x, y);
    setSelection({ at: nearest.at, community: community.id, player: nearest.player, value: nearest.value });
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
  const xTicks = timeTicks(start, end, zone, right - left);
  const at = selection?.community === community.id ? selection.at : null;
  const inspected = at === null ? [] : series.map(player => {
    const point = player.points.reduce((best, point) => {
      const distance = Math.abs(point.at - at), previous = Math.abs(best.at - at);
      if (distance !== previous) return distance < previous ? point : best;
      if (selection?.player === player.id) return point.value === selection.value ? point : best;
      return point;
    });
    const index = player.points.indexOf(point);
    return { ...player, point, position: player.mapped[index] };
  });
  const cursorX = at === null ? left : left + (at - start) / (end - start) * (right - left);
  const tooltipWidth = Math.min(220, width - 16);
  const tooltipLeft = Math.max(4, Math.min(width - tooltipWidth - 4, cursorX + 12 + tooltipWidth <= width ? cursorX + 12 : cursorX - tooltipWidth - 12));
  const label = absolute ? communityPrice : communityPercent;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button selected={!absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(false)}>Growth (%)</Button>
      <Button selected={absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(true)}>Prices ($)</Button>
    </View>
    {absolute && <Copy small>For curiosity only. Starting prices differ; rankings use percentage growth.</Copy>}
    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, borderRadius: 12, padding: 10 }}>
    <View ref={surface} onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => true}
      onResponderGrant={event => { const { pageX, pageY } = event.nativeEvent; surface.current?.measureInWindow((x, y) => { origin.current = { x, y }; selectAt(pageX - x, pageY - y); }); }}
      onResponderMove={event => selectAt(event.nativeEvent.pageX - origin.current.x, event.nativeEvent.pageY - origin.current.y)}
      onResponderTerminate={() => setSelection(null)} accessible accessibilityLabel={`Community stock chart. All ${series.length} players. ${absolute ? 'Absolute prices in dollars. For curiosity only; rankings use percentage growth.' : 'Percentage growth.'} Automatic scale.`}>
      <Svg width="100%" height={246} viewBox={`0 0 ${width} 246`} fontFamily="Arial">
        {ticks.map((tick, index) => {
          const y = bottom - index / 2 * (bottom - top);
          return <G key={tick}><Line x1={left} x2={right} y1={y} y2={y} stroke={colors.grid} /><SvgText x={left - 8} y={y + 4} textAnchor="end" fill={colors.secondary} fontSize={11}>{label(tick)}</SvgText></G>;
        })}
        <Line x1={left} x2={left} y1={top} y2={bottom} stroke={colors.divider} />
        {series.map(player => {
          const color = lineColors[player.styleIndex], dash = playerLineStyle(player.styleIndex), tip = player.mapped.at(-1)!;
          return <G key={player.id} accessibilityLabel={`${player.name}: ${absolute ? money(player.value) : communityPercent(player.index - 100)}`}>
            <G fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
              <Path d={player.path} stroke={color} strokeWidth={8} strokeOpacity={.12} />
              <Path d={player.path} stroke={color} strokeWidth={3} />
            </G>
            <Circle cx={tip.x} cy={tip.y} r={8} fill={color} fillOpacity={.18} />
            <Circle cx={tip.x} cy={tip.y} r={4} fill={colors.background} stroke={color} strokeWidth={2} />
            <SvgText x={tip.x + 14} y={tip.y + 3} fill={color} fontSize={11.25} fontWeight="700">{absolute ? communityPrice(player.value) : communityPercent(player.index - 100)}</SvgText>
          </G>;
        })}
        {at !== null && <Line x1={left + (at - start) / (end - start) * (right - left)} x2={left + (at - start) / (end - start) * (right - left)} y1={top} y2={bottom} stroke={colors.text} strokeDasharray="3 4" />}
        {inspected.map(player => <Circle key={player.id} cx={player.position.x} cy={player.position.y} r={5} stroke={lineColors[player.styleIndex]} strokeWidth={2} fill={colors.background} />)}
        {xTicks.map(tick => {
          const x = left + (tick.at - start) / (end - start) * (right - left);
          if (x > right - 64) return null;
          return <SvgText key={tick.at} x={x} y={234} textAnchor={x < left + 20 ? 'start' : 'middle'} fill={colors.secondary} fontSize={11}>{tick.label}</SvgText>;
        })}
        <G accessibilityLabel="Now"><Line x1={right} x2={right} y1={bottom + 4} y2={bottom + 9} stroke={colors.mint} /><SvgText x={right} y={234} textAnchor="end" fill={colors.mint} fontSize={11} fontWeight="800" letterSpacing={1.8}>N:OW</SvgText></G>
      </Svg>
      {inspected.length > 0 && <ScrollView nativeID="competitive-inspection" style={{ position: 'absolute', left: tooltipLeft, top: top + 6, width: tooltipWidth, maxHeight: bottom - top - 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.divider, borderRadius: 10, zIndex: 2 }} contentContainerStyle={{ padding: 10, gap: 8 }} accessibilityLiveRegion="polite">
        {inspected.map(player => <View key={player.id}><Text numberOfLines={1} style={[styles.small, { color: lineColors[player.styleIndex], fontWeight: '700' }]}>{player.name}</Text><Text style={styles.small}>{money(player.point.value)} · {communityPercent(player.point.index - 100)}</Text><Text style={[styles.small, { fontSize: 10 }]}>{new Date(player.point.at).toLocaleString('en', { timeZone: zone })}</Text></View>)}
      </ScrollView>}
    </View>
    </View>
  </View>;
}
