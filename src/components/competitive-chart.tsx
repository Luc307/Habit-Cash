import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { Community } from '../domain/competitive';
import { colors, Copy } from './ui';

export const playerColors = ['#80FFE8', '#FFCD80', '#AFBFFF', '#FFA4C4', '#FFFFFF'];
export function CompetitiveChart({ community, absolute, selected }: { community: Community; absolute: boolean; selected: string | null }) {
  const [width, setWidth] = useState(280), [scrub, setScrub] = useState<number | null>(null);
  const series = community.players.filter(p => p.points.length);
  if (!series.length) return <Copy>No confirmed chart history yet.</Copy>;
  const values = series.flatMap(p => p.points.map(point => absolute ? point.value : point.index));
  const min = Math.max(0, Math.min(...values) - 5), max = Math.max(...values) + 5;
  const start = community.startsAt!, end = Math.max(start + 1, ...series.map(p => p.points.at(-1)!.at));
  const x = (at: number) => 48 + (at - start) / (end - start) * (width - 64), y = (value: number) => 210 - (value - min) / (max - min) * 186;
  const player = series.find(p => p.id === selected) ?? series[0];
  const at = scrub === null ? end : start + Math.max(0, Math.min(1, (scrub - 48) / (width - 64))) * (end - start);
  const point = player.points.reduce((best, p) => Math.abs(p.at - at) < Math.abs(best.at - at) ? p : best, player.points[0]);
  return <View onLayout={e => setWidth(Math.max(240, e.nativeEvent.layout.width))} style={{ gap: 10 }}>
    <Copy small>{absolute ? 'Personal stock ($)' : 'Community index · 100 = start'}</Copy>
    <View accessibilityLabel="Comparison chart. Select a player below for their values." onStartShouldSetResponder={() => true} onResponderGrant={e => setScrub(e.nativeEvent.locationX)} onResponderMove={e => setScrub(e.nativeEvent.locationX)} onResponderRelease={() => setScrub(null)} onResponderTerminate={() => setScrub(null)}>
      <Svg width="100%" height={250} viewBox={`0 0 ${width} 250`}>
        {[min, (min + max) / 2, max].map(value => <Line key={`line${value}`} x1={48} x2={width - 16} y1={y(value)} y2={y(value)} stroke={colors.divider} />)}
        {[min, (min + max) / 2, max].map(value => <SvgText key={value} x={40} y={y(value) + 4} textAnchor="end" fill={colors.text} fontSize={11}>{value.toFixed(0)}</SvgText>)}
        {series.map((p) => {
          const color = playerColors[p.styleIndex % playerColors.length];
          const path = p.points.map((v, index) => `${index ? 'L' : 'M'}${x(v.at)},${y(absolute ? v.value : v.index)}`).join(' ');
          return p.points.length === 1 ? <Circle key={p.id} cx={x(p.points[0].at)} cy={y(absolute ? p.points[0].value : p.points[0].index)} r={4} fill={color} /> : <Path key={p.id} d={path} stroke={color} strokeWidth={p.id === selected ? 3 : 1.8} strokeDasharray={[undefined, '7 3', '2 3', '9 3 2 3'][Math.floor(p.styleIndex / playerColors.length)]} opacity={!selected || p.id === selected ? 1 : .4} fill="none" />;
        })}
        <Circle cx={x(point.at)} cy={y(absolute ? point.value : point.index)} r={4} fill={colors.text} />
        <SvgText x={48} y={238} fill={colors.text} fontSize={11}>{new Date(start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</SvgText>
        <SvgText x={width - 16} y={238} textAnchor="end" fill={colors.text} fontSize={11}>{new Date(end).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</SvgText>
      </Svg>
    </View>
    {(scrub !== null || selected !== null) && <Copy small>{player.name} · {new Date(point.at).toLocaleString('en-US')} · {absolute ? `$${point.value.toFixed(2)}` : point.index.toFixed(2)} · {(point.index - 100).toFixed(2)}%</Copy>}
  </View>;
}
