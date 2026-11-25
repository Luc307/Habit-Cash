import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Icon } from './ui';
import { useReducedMotion } from './motion';
import { coolBlue, nightInk } from './app-palette';
import { AnimatedSvgPath } from './decorative-svg-props';
import { Tick } from './tick';
const line = 'M4 134H92C147 134 161 125 195 99S247 83 283 52S326 28 388 10';
const blue = coolBlue, mint = coolBlue;

export function FirstUseCutscene({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!playing) return;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 2500 : 4300,
      easing: Easing.linear,
      useNativeDriver: false,
      isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished) onDone(); });
    return () => animation.stop();
  }, [onDone, playing, progress, reduced]);

  const phase = (inputRange: number[], outputRange: number[]) => progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const rise = phase([.37, .75], [420, 0]);
  const chartWidth = Math.min(width - 48, 690);
  const fontSize = Math.min(92, (width - 48) * .145, height * .14);
  const title = { fontSize, lineHeight: fontSize * 1.01, letterSpacing: -fontSize * .035 };
  return <Animated.View testID="first-use-cutscene" accessible accessibilityLabel="Do one thing. Check it off. Watch your fictional stock grow." style={[styles.canvas, { opacity: phase([.90, 1], [1, 0]) }]}>
    <View style={styles.frame}>
      <View style={styles.headlines}>
        <Animated.Text style={[styles.title, title, { color: blue, opacity: reduced ? 1 : phase([0, .14, .34, .49], [.65, 1, 1, 0]), transform: [{ translateY: reduced ? 0 : phase([0, .17, .34, .52], [16, 0, 0, -20]) }] }]}>Do one thing.</Animated.Text>
        {!reduced && <Animated.Text style={[styles.title, styles.second, title, { opacity: phase([.38, .56], [0, 1]), transform: [{ translateY: phase([.38, .56], [24, 0]) }] }]}>Watch it grow.</Animated.Text>}
      </View>
      <View style={styles.chart}>
        <Svg width="100%" height="100%" viewBox="0 0 392 150" preserveAspectRatio="none">
          <Defs><LinearGradient id="first-use-stock" x1="0" y1="0" x2="0" y2="100%"><Stop offset="0" stopColor={mint} stopOpacity=".30" /><Stop offset="1" stopColor={mint} stopOpacity="0" /></LinearGradient></Defs>
          <Path d="M4 134H388" fill="none" stroke="#354967" strokeWidth="2" />
          <AnimatedSvgPath d={line + 'V150H4Z'} fill="url(#first-use-stock)" opacity={reduced ? 1 : phase([.50, .78], [0, 1])} />
          <AnimatedSvgPath d={line} fill="none" stroke={mint} strokeWidth="5" strokeLinecap="round" strokeDasharray={[420, 420]} strokeDashoffset={reduced ? 0 : rise} />
        </Svg>
        {!reduced && <Animated.View style={[styles.check, { opacity: phase([.16, .29, .39, .47], [0, 1, 1, 0]), transform: [{ scale: phase([.19, .34, .42], [.72, 1.08, 1]) }] }]}><Icon name="Check" size={23} color={nightInk} /></Animated.View>}
        <Animated.View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: -19, top: -37,
          opacity: reduced ? 1 : phase([.34, .44], [0, 1]),
          transform: [
            { translateX: reduced ? chartWidth * .96 : phase([.34, .46, .54, .63, .7, .78], [.09, .23, .48, .72, .86, .96].map(x => x * chartWidth)) },
            { translateY: reduced ? 16 : phase([.34, .46, .54, .63, .7, .78], [134, 134, 99, 52, 28, 16]) },
            { rotate: reduced ? '0deg' : progress.interpolate({ inputRange: [.39, .52, .72, .82], outputRange: ['0deg', '-13deg', '-18deg', '0deg'], extrapolate: 'clamp' }) },
          ],
        }}><Tick size={48} face="delight" /></Animated.View>
      </View>
      <Animated.Text style={[styles.copy, { opacity: reduced ? 1 : phase([.48, .65], [0, 1]) }]}>Check it off. Your fictional stock rises.</Animated.Text>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  canvas: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: nightInk, padding: 24 },
  frame: { width: '100%', maxWidth: 690, gap: 18 },
  headlines: { position: 'relative' },
  title: { fontWeight: '900' },
  second: { position: 'absolute', left: 0, right: 0, color: mint },
  chart: { height: 150, justifyContent: 'flex-end' },
  check: { position: 'absolute', left: '20%', bottom: 0, width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: mint },
  copy: { color: '#CFDDF3', fontSize: 16, lineHeight: 23 },
});
