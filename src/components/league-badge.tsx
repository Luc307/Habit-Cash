import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { decorativeSvgProps } from './decorative-svg-props';
import { LEAGUES, leagueFor, rankFor } from '../domain/ranked';
import { useTheme } from './theme';

const CRESTS = [
  { jewel: 'M80 65L96 75L91 96L80 106L69 96L64 75Z', metal: '#D9A27C', mid: '#A06346', deep: '#4C2A25' },
  { jewel: 'M80 60L98 69V89L80 108L62 89V69Z', metal: '#C3D1DE', mid: '#788FA9', deep: '#344660' },
  { jewel: 'M80 55L101 68L97 94L80 112L63 94L59 68Z', metal: '#E9CA88', mid: '#B18744', deep: '#5A3D23' },
  { jewel: 'M69 57H91L102 72L97 95L80 112L63 95L58 72Z', metal: '#A3C5EF', mid: '#517FB9', deep: '#23395F' },
  { jewel: 'M80 50L104 74L80 114L56 74Z', metal: '#C2E0FF', mid: '#628FF0', deep: '#233F79' },
] as const;

const WING = 'M10 22C25 41 39 45 53 57C66 68 72 83 80 105L80 127C64 115 52 106 41 94C25 76 17 51 10 22Z';

export function LeagueEmblem({ rating = 0, size = 48 }: { rating?: number; size?: number }) {
  const id = `league-${useId().replace(/[^a-z0-9-]/gi, '')}`;
  const { jewel, metal, mid, deep } = CRESTS[LEAGUES.indexOf(leagueFor(rating))];
  const face = `url(#${id}-face)`;
  return <Svg width={size} height={size} viewBox="0 0 160 150" {...decorativeSvgProps}>
    <Defs>
      <LinearGradient id={`${id}-face`} x1="0%" y1="0%" x2="90%" y2="90%">
        <Stop stopColor="#FFF8EE" />
        <Stop offset=".29" stopColor={metal} />
        <Stop offset=".63" stopColor={mid} />
        <Stop offset="1" stopColor={deep} />
      </LinearGradient>
      <LinearGradient id={`${id}-ridge`} x1="0%" y1="0%" x2="75%" y2="100%">
        <Stop stopColor="#FFF8EE" />
        <Stop offset=".62" stopColor={metal} />
        <Stop offset="1" stopColor={mid} />
      </LinearGradient>
      <RadialGradient id={`${id}-shadow`}>
        <Stop stopColor="#060D19" stopOpacity=".28" />
        <Stop offset="1" stopColor="#060D19" stopOpacity="0" />
      </RadialGradient>
      <ClipPath id={`${id}-jewel`}><Path d={jewel} /></ClipPath>
    </Defs>
    <Ellipse cx={80} cy={131} rx={48} ry={10} fill={`url(#${id}-shadow)`} />
    {[false, true].map(mirror => <G key={String(mirror)} transform={mirror ? 'translate(160 0) scale(-1 1)' : undefined}>
      <Path d={WING} transform="translate(0 5)" fill={deep} />
      <Path d={WING} fill={face} stroke={mid} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M10 22C27 45 44 50 57 63C67 74 74 92 80 105L75 112C64 91 55 79 43 71C28 59 20 43 10 22Z" fill={`url(#${id}-ridge)`} />
      <Path d="M21 53C34 72 50 75 63 90L78 115L80 127C66 116 51 104 41 94C30 81 25 67 21 53Z" fill={deep} opacity=".44" />
      <Path d="M28 70C40 85 53 88 64 101L78 122C61 112 49 103 40 93Z" fill={face} stroke={mid} strokeWidth={.8} />
      <Path d="M15 31C27 48 39 53 49 61M32 76C43 87 55 94 63 105" fill="none" stroke="#FFF8EE" strokeOpacity=".65" strokeWidth={1.3} strokeLinecap="round" />
    </G>)}
    <Path d={jewel} transform="translate(0 5)" fill={deep} />
    <Path d={jewel} fill={face} />
    <G clipPath={`url(#${id}-jewel)`}>
      <Path d="M80 47L108 74H80L57 70Z" fill="#FFF8EE" opacity=".6" />
      <Path d="M80 74H108L80 116Z" fill={deep} opacity=".52" />
      <Path d="M80 53V74L64 87L80 111" fill="none" stroke="#FFF8EE" strokeOpacity=".55" strokeWidth={1.3} />
    </G>
    <Path d={jewel} fill="none" stroke={metal} strokeWidth={1.6} strokeLinejoin="round" />
  </Svg>;
}

export function LeagueBadge({ rating = 0, large = false, label = true }: { rating?: number; large?: boolean; label?: boolean }) {
  const { styles } = useTheme(), rank = rankFor(rating);
  return <View accessible accessibilityLabel={`${rank.name} league`} style={{ flexDirection: 'row', alignItems: 'center', gap: large ? 10 : 5, flexShrink: 1 }}>
    <LeagueEmblem rating={rating} size={large ? 64 : 26} />
    {label && <Text style={large ? [styles.heading, { marginTop: 0, fontSize: 28 }] : [styles.small, { fontWeight: '600' }]}>{rank.name}</Text>}
  </View>;
}
