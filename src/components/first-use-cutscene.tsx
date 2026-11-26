import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { Icon } from './ui';
import { useReducedMotion } from './motion';
import { coolBlue, nightInk } from './app-palette';
import { AnimatedSvgPath } from './decorative-svg-props';
import { Tick, type TickFace } from './tick';

const line = 'M4 151H92C147 151 161 142 195 116S247 100 283 69S326 45 355 36';
const travel = [0, .13, .24, .36, .49, .59, .72, .81, 1];

export function FirstUseCutscene({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  const [face, setFace] = useState<TickFace>('curious');

  useEffect(() => {
    if (!playing) return;
    let previousFace: TickFace | undefined;
    const listener = progress.addListener(({ value }) => {
      const next = value < .35 ? 'curious' : value < .73 ? 'focus' : 'delight';
      if (previousFace !== next) {
        previousFace = next;
        setFace(next);
      }
    });
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 2500 : 4300,
      easing: Easing.linear,
      useNativeDriver: false,
      isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished) onDone(); });
    return () => { progress.removeListener(listener); animation.stop(); };
  }, [onDone, playing, progress, reduced]);

  const phase = (inputRange: number[], outputRange: number[]) => progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const chartWidth = Math.min(width - 48, 690);
  const size = Math.min(155, chartWidth * .46, height * .26);
  const fontSize = Math.min(82, chartWidth * .16, height * .13);
  const title = { fontSize, lineHeight: fontSize * 1.01, letterSpacing: -fontSize * .035 };
  return <Animated.View testID="first-use-cutscene" accessible accessibilityLabel="Meet Tick. Check off a habit and watch your fictional stock grow." style={[styles.canvas, { opacity: phase([.92, 1], [1, 0]) }]}>
    <View style={styles.frame}>
      <Animated.Text accessibilityRole="header" style={[styles.title, title]}>Meet Tick.</Animated.Text>
      <View style={styles.chart}>
        <Svg width="100%" height="100%" viewBox="0 0 392 180" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="first-use-stock" x1="0" y1="0" x2="0" y2="100%"><Stop offset="0" stopColor={coolBlue} stopOpacity=".32" /><Stop offset="1" stopColor={coolBlue} stopOpacity="0" /></LinearGradient>
            <RadialGradient id="first-use-glow"><Stop offset="0" stopColor="#FF996A" stopOpacity=".28" /><Stop offset="1" stopColor="#FF996A" stopOpacity="0" /></RadialGradient>
          </Defs>
          <Circle cx={205} cy={89} r={102} fill="url(#first-use-glow)" />
          <Path d="M4 151H388" fill="none" stroke="#43567B" strokeWidth="2" />
          <AnimatedSvgPath d={line + 'V180H4Z'} fill="url(#first-use-stock)" opacity={reduced ? 1 : phase([.43, .76], [0, 1])} />
          <AnimatedSvgPath d={line} fill="none" stroke={coolBlue} strokeWidth="4" strokeLinecap="round" strokeDasharray={[400, 400]} strokeDashoffset={reduced ? 0 : phase([.41, .76], [400, 0])} />
        </Svg>
        {!reduced && <Animated.View pointerEvents="none" aria-hidden style={[styles.check, {
          opacity: phase([.14, .19, .36, .48], [0, 1, 1, 0]),
          transform: [
            { translateY: phase([.15, .25, .37, .48], [-85, 0, 0, -22]) },
            { translateX: phase([.15, .37, .48], [0, 0, chartWidth * .16]) },
            { scale: phase([.15, .25, .3, .45], [.65, 1.13, 1, .68]) },
          ],
        }]}><Icon name="Check" size={25} color={nightInk} /></Animated.View>}
        <Animated.View testID="tick-introduction" pointerEvents="none" aria-hidden style={{ position: 'absolute', left: -size / 2, top: -size * 18 / 44,
          transform: [
            { translateX: reduced ? chartWidth * .81 : phase(travel, [.18, .21, .28, .43, .5, .64, .84, .89, .89].map(x => x * chartWidth)) },
            { translateY: reduced ? 36 : phase(travel, [111, 119, 48, 104, 115, 67, 18, 5, 5]) },
            { rotate: reduced ? '0deg' : progress.interpolate({ inputRange: travel, outputRange: ['-8deg', '10deg', '18deg', '-16deg', '8deg', '-23deg', '-12deg', '3deg', '0deg'] }) },
            { scaleX: reduced ? .65 : phase(travel, [.78, .85, 1.07, 1.04, 1.08, .82, .52, .53, .5]) },
            { scaleY: reduced ? .65 : phase(travel, [.78, .67, 1.18, 1.03, .82, .92, .61, .48, .5]) },
          ],
        }}><Tick size={size} face={reduced ? 'delight' : face} /></Animated.View>
      </View>
      <Animated.Text style={[styles.copy, { opacity: reduced ? 1 : phase([.20, .5], [.75, 1]) }]}>Check off a habit. Watch your fictional stock rise.</Animated.Text>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  canvas: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: nightInk, padding: 24 },
  frame: { width: '100%', maxWidth: 690, gap: 18 },
  title: { fontWeight: '900', color: coolBlue },
  chart: { height: 180, justifyContent: 'flex-end' },
  check: { position: 'absolute', left: '38%', top: 115, width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: coolBlue },
  copy: { color: '#CFDDF3', fontSize: 16, lineHeight: 23 },
});
