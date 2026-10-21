import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { Community } from '../domain/competitive';
import { communityChart, communityPercent, communityPrice, playerColors, playerLineStyle } from '../domain/community-chart';
import { timeTicks } from '../domain/chart-scale';
import { money } from '../domain/model';
import { Button, colors, Copy } from './ui';

export { playerColors } from '../domain/community-chart';

export function CompetitiveChart({ community, zone }: { community: Community; zone: string }) {
  const [width, setWidth] = useState(280);
  const [absolute, setAbsolute] = useState(false);
  const chart = communityChart(community, width, absolute);
  if (!chart) return <Copy>No confirmed chart history yet.</Copy>;
  const { left, right, top, bottom, ticks, start, end, series } = chart;
  const xTicks = timeTicks(start, end, zone, right - left);
  const label = absolute ? communityPrice : communityPercent;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button selected={!absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(false)}>Growth (%)</Button>
      <Button selected={absolute} style={{ flex: 1, alignItems: 'center' }} onPress={() => setAbsolute(true)}>Prices ($)</Button>
    </View>
    {absolute && <Copy small>For curiosity only. Starting prices differ; rankings use percentage growth.</Copy>}
    <View style={{ backgroundColor: '#19385E', borderWidth: 1, borderColor: '#355476', borderRadius: 12, padding: 10 }}>
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Community stock chart. All ${series.length} players. ${absolute ? 'Absolute prices in dollars. For curiosity only; rankings use percentage growth.' : 'Percentage growth.'} Automatic scale.`}>
      <Svg width="100%" height={246} viewBox={`0 0 ${width} 246`} fontFamily="Arial">
        {ticks.map((tick, index) => {
          const y = bottom - index / 2 * (bottom - top);
          return <G key={tick}><Line x1={left} x2={right} y1={y} y2={y} stroke={colors.grid} /><SvgText x={left - 8} y={y + 4} textAnchor="end" fill="white" fontSize={11}>{label(tick)}</SvgText></G>;
        })}
        <Line x1={left} x2={left} y1={top} y2={bottom} stroke={colors.divider} />
        {series.map(player => {
          const color = playerColors[player.styleIndex], dash = playerLineStyle(player.styleIndex), tip = player.mapped.at(-1)!;
          return <G key={player.id} accessibilityLabel={`${player.name}: ${absolute ? money(player.value) : communityPercent(player.index - 100)}`}>
            <G fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
              <Path d={player.path} stroke={color} strokeWidth={8} strokeOpacity={.12} />
              <Path d={player.path} stroke={color} strokeWidth={3} />
            </G>
            <Circle cx={tip.x} cy={tip.y} r={8} fill={color} fillOpacity={.18} />
            <Circle cx={tip.x} cy={tip.y} r={4} fill={colors.background} stroke={color} strokeWidth={2} />
          </G>;
        })}
        {xTicks.map(tick => {
          const x = left + (tick.at - start) / (end - start) * (right - left);
          if (x > right - 64) return null;
          return <SvgText key={tick.at} x={x} y={234} textAnchor={x < left + 20 ? 'start' : 'middle'} fill="white" fontSize={11}>{tick.label}</SvgText>;
        })}
        <G accessibilityLabel="Now"><Line x1={right} x2={right} y1={bottom + 4} y2={bottom + 9} stroke={colors.mint} /><SvgText x={right} y={234} textAnchor="end" fill={colors.mint} fontSize={11} fontWeight="800" letterSpacing={1.8}>N:OW</SvgText></G>
      </Svg>
    </View>
    </View>
  </View>;
}
