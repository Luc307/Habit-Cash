import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { LEAGUES, leagueFor, rankFor } from '../domain/ranked';
import { useTheme } from './theme';

const PALETTES = [
  ['#FFE3BA', '#FCA35D', '#A64C20', '#341A13'],
  ['#EDF9FF', '#A9DEFA', '#477DA4', '#132D47'],
  ['#FFF4CB', '#F2CC6E', '#AB7727', '#3A2B16'],
  ['#E0FFFA', '#9FE4D8', '#3C929A', '#133840'],
  ['#F4ECFF', '#C6BBFF', '#7E6CC2', '#27204C'],
];

export function LeagueEmblem({ rating = 0, size = 48 }: { rating?: number; size?: number }) {
  const id = useId().replace(/:/g, ''), { isDark } = useTheme();
  const palette = PALETTES[LEAGUES.findIndex(league => league.name === leagueFor(rating).name)];
  return <Svg width={size} height={size} viewBox="0 0 160 160" accessible={false}>
    <Defs>
      <LinearGradient id={`${id}metal`} x1="24" y1="30" x2="98" y2="135" gradientUnits="userSpaceOnUse"><Stop stopColor={palette[0]} /><Stop offset=".32" stopColor={palette[1]} /><Stop offset=".63" stopColor={palette[2]} /><Stop offset="1" stopColor={palette[3]} /></LinearGradient>
      <LinearGradient id={`${id}edge`} x1="80" y1="18" x2="80" y2="143" gradientUnits="userSpaceOnUse"><Stop stopColor={palette[0]} /><Stop offset=".5" stopColor={palette[1]} /><Stop offset="1" stopColor={palette[2]} /></LinearGradient>
      <RadialGradient id={`${id}glow`} cx=".5" cy=".56" r=".48"><Stop stopColor={palette[1]} stopOpacity={isDark ? '.16' : '.09'} /><Stop offset="1" stopColor={palette[1]} stopOpacity="0" /></RadialGradient>
    </Defs>
    <Rect width="160" height="160" fill={`url(#${id}glow)`} />
    {[false, true].map(mirror => <G key={String(mirror)} transform={mirror ? 'translate(160 0) scale(-1 1)' : undefined}>
      <Path d="M15 23C26 42 47 49 61 65L80 118V144L49 111L32 77C23 61 18 43 15 23Z" fill={`url(#${id}metal)`} stroke={`url(#${id}edge)`} strokeWidth="1.5" />
      <Path d="M15 23L37 60L59 74L80 125L56 92L32 73Z" fill={palette[3]} opacity=".76" />
      <Path d="M16 25L37 57L59 70L80 120" fill="none" stroke={palette[0]} strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M27 70L48 90L62 97L77 128L48 107L35 90Z" fill={palette[3]} stroke={palette[2]} strokeWidth="1" />
      <Path d="M38 97L55 113L76 135L56 125L45 113Z" fill={`url(#${id}metal)`} stroke={palette[2]} strokeWidth=".8" />
      <Path d="M23 48L34 63L52 77" fill="none" stroke={palette[1]} strokeWidth=".9" />
      <Path d="M49 111L80 144L80 137L60 116" fill="none" stroke={palette[1]} strokeWidth="1" />
    </G>)}
    <Path d="M80 116L86 130L80 140L74 130Z" fill={palette[1]} opacity=".85" />
  </Svg>;
}

export function LeagueBadge({ rating = 0, large = false, label = true }: { rating?: number; large?: boolean; label?: boolean }) {
  const { styles } = useTheme(), rank = rankFor(rating);
  return <View accessible accessibilityLabel={`${rank.name} league`} style={{ flexDirection: 'row', alignItems: 'center', gap: large ? 10 : 5, flexShrink: 1 }}>
    <LeagueEmblem rating={rating} size={large ? 64 : 26} />
    {label && <Text style={large ? [styles.heading, { marginTop: 0, fontSize: 28 }] : [styles.small, { fontWeight: '600' }]}>{rank.name}</Text>}
  </View>;
}
