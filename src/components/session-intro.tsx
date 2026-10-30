import { forwardRef, useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useFeedback } from './feedback';
import { useTheme } from './theme';
import { ENTRY, GROUND_REVEAL, IMPACT, TURN, fallProgress, flight, flightFractions, flightPath, flightTimes, groundY, pathLength, timeAtDistance } from '../domain/intro-flight';

// Memory only: navigation and foregrounding never replay the opening.
let shownThisSession = false;
const SCENE_CUT = IMPACT + 260;
const TITLE = SCENE_CUT;
const DURATION = TITLE + 1900;
const AnimatedPath = Animated.createAnimatedComponent(forwardRef<Path, ComponentProps<typeof Path> & { collapsable?: boolean }>(function IntroPath(props, ref) {
  // Animated adds this native View prop; SVG elements on web must not receive it.
  const pathProps = { ...props };
  delete pathProps.collapsable;
  return <Path ref={ref} {...pathProps} />;
}));
const particles = Array.from({ length: 14 }, (_, i) => {
  const angle = Math.PI + ((i + Math.random() * .65) / 14) * Math.PI;
  const distance = 90 + Math.random() * 190;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rotation: `${Math.random() * 180}deg`, length: 6 + Math.random() * 26 };
});
export function SessionIntro({ children, ready }: { children: ReactNode; ready: boolean }) {
  const [visible, setVisible] = useState(!shownThisSession);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [untraced] = useState(() => new Animated.Value(pathLength));
  const feedback = useFeedback();
  const { colors } = useTheme();
  const cue = useRef(feedback);
  useEffect(() => { cue.current = feedback; }, [feedback]);
  const { width, height } = useWindowDimensions();
  const finish = useCallback(() => { cue.current('stopIntro'); shownThisSession = true; setVisible(false); }, []);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => { if (active) setReduced(true); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { setReduced(value); });
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (!visible || !ready || reduced === null) return;
    progress.setValue(reduced ? TITLE : 0);
    untraced.setValue(pathLength);
    const animation = Animated.timing(progress, { toValue: DURATION, duration: reduced ? 1100 : DURATION, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    // SVG dash offsets use the JS driver; camera, particles and fades stay native.
    const trace = Animated.sequence([...flightFractions.slice(1, 6).map((fraction, i) => Animated.timing(untraced, {
      toValue: pathLength * (1 - fraction), delay: i === 0 ? ENTRY : 0,
      duration: flightTimes[i + 1] - flightTimes[i], easing: Easing.linear, useNativeDriver: false,
    })), Animated.timing(untraced, { toValue: 0, duration: IMPACT - TURN, easing: fallProgress, useNativeDriver: false })]);
    const sound = reduced ? undefined : setTimeout(() => cue.current('fall'), TURN - 80);
    const hit = reduced ? undefined : setTimeout(() => cue.current('impact'), IMPACT);
    const fallback = setTimeout(finish, DURATION + 600);
    animation.start(({ finished }) => { if (finished) finish(); });
    if (!reduced) trace.start();
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') finish(); });
    return () => { animation.stop(); trace.stop(); clearTimeout(sound); clearTimeout(hit); clearTimeout(fallback); subscription.remove(); };
  }, [ready, reduced, visible, progress, untraced, finish]);
  const interpolate = (inputRange: number[], outputRange: number[]) => progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const ground = height * .72;
  const impactX = width * .68;
  const unit = Math.min(width, 600) / 390;
  const gridSize = 36;
  const gridPath = [
    ...Array.from({ length: Math.ceil(width / gridSize) }, (_, i) => `M${i * gridSize} 0V${height}`),
    ...Array.from({ length: Math.ceil(height / gridSize) }, (_, i) => `M0 ${i * gridSize}H${width}`),
  ].join(' ');
  const streakDistance = interpolate([0, TURN, IMPACT], [0, TURN * 1.8, TURN * 1.8 + (IMPACT - TURN) * 2.7]);
  const cameraTimes = flight.map(point => timeAtDistance(point.length / pathLength));
  const flightAngles = flight.map((point, i) => {
    const before = flight[Math.max(0, i - 1)];
    const after = flight[Math.min(flight.length - 1, i + 1)];
    return `${Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI}deg`;
  });
  const cameraX = flight.map(point => {
    const fraction = point.length / pathLength;
    const lead = fraction < .36 ? fraction / .36 * .86 : .86 + (fraction - .36) / .64 * .14;
    return -60 + (impactX + 60) * lead - point.x * unit;
  });
  const cameraY = flight.map(point => {
    const arrival = Math.max(0, (point.length / pathLength - .72) / .28);
    return height * .28 + (ground - height * .28) * arrival ** 2 - point.y * unit;
  });
  return <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }} aria-hidden={visible} accessibilityElementsHidden={visible} importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'} pointerEvents={visible ? 'none' : 'auto'}>{children}</View>
    {visible && <Animated.View accessibilityViewIsModal style={[styles.overlay, { backgroundColor: colors.background, opacity: interpolate([DURATION - 300, DURATION], [1, 0]) }]}>
      <StatusBar hidden />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: interpolate([SCENE_CUT - 1, SCENE_CUT], [.45, 0]) }]}>
        <Svg width={width} height={height}><Path d={gridPath} stroke={colors.grid} strokeWidth={1} fill="none" /></Svg>
      </Animated.View>
      {!reduced && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: interpolate([0, ENTRY - 1, ENTRY, SCENE_CUT - 1, SCENE_CUT], [0, 0, 1, 1, 0]), transform: [{ translateX: interpolate([0, IMPACT, IMPACT + 24, IMPACT + 55, IMPACT + 90, IMPACT + 130, IMPACT + 180], [0, 0, -14, 9, -6, 3, 0]) }, { translateY: interpolate([0, IMPACT, IMPACT + 28, IMPACT + 65, IMPACT + 110, IMPACT + 180], [0, 0, 8, -5, 2, 0]) }, { scale: interpolate([0, ENTRY, IMPACT - 90, IMPACT, IMPACT + 180], [1.22, 1.22, 1.08, 1, 1]) }] }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: progress.interpolate({ inputRange: cameraTimes, outputRange: flightAngles, extrapolate: 'clamp' }) }] }]}>
        {Array.from({ length: 10 }, (_, i) => <Animated.View key={`speed-${i}`} style={{
          position: 'absolute', left: 0, top: height * (.12 + i * .065), width: 32 + i % 3 * 28, height: 1,
          backgroundColor: colors.secondary,
          opacity: interpolate([ENTRY + 650, ENTRY + 1050, IMPACT - 40, IMPACT], [0, .28, .28, 0]),
          transform: [
            { translateX: Animated.subtract(Animated.modulo(Animated.add(Animated.multiply(streakDistance, -1), i * 127), width + 200), 100) },
          ],
        }} />)}
        </Animated.View>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, width: 3700 * unit, height: (groundY + 100) * unit, transform: [{ translateX: interpolate(cameraTimes, cameraX) }, { translateY: interpolate(cameraTimes, cameraY) }] }}>
          <Svg width={3700 * unit} height={(groundY + 100) * unit} viewBox={`0 0 3700 ${groundY + 100}`}>
            <AnimatedPath d={flightPath} fill="none" stroke={colors.text} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[pathLength, pathLength]} strokeDashoffset={untraced} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: interpolate([GROUND_REVEAL, IMPACT - 25], [0, 1]) }]}>
          <Svg width={3700 * unit} height={(groundY + 100) * unit} viewBox={`0 0 3700 ${groundY + 100}`}>
            <Path d={`M0 ${groundY}H3700`} fill="none" stroke={colors.text} strokeWidth={1} />
          </Svg>
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: impactX - 40, top: ground - 20, width: 80, height: 22, backgroundColor: colors.text, opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 45, IMPACT + 46], [0, 1, 1, 0]), transform: [{ scaleX: interpolate([IMPACT, IMPACT + 45], [.2, 2.8]) }] }} />
        {particles.map((particle, i) => <Animated.View key={i} style={{ position: 'absolute', left: impactX, top: ground - 4, height: i % 4 === 0 ? 5 : 2, width: particle.length, backgroundColor: colors.text, opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 330 + i * 8, IMPACT + 331 + i * 8], [0, 1, 1, 0]), transform: [{ translateX: interpolate([IMPACT, IMPACT + 500], [0, particle.x]) }, { translateY: interpolate([IMPACT, IMPACT + 240, IMPACT + 500], [0, particle.y, particle.y + 55]) }, { rotate: particle.rotation }] }} />)}
      </Animated.View>}
      <Animated.View pointerEvents="none" style={[styles.titleFrame, { opacity: interpolate([0, TITLE - 1, TITLE, TITLE + 1120, TITLE + 1530], [0, 0, 1, 1, 0]) }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text, fontSize: Math.min(72, width * .105) }]} maxFontSizeMultiplier={1.3} adjustsFontSizeToFit numberOfLines={1}>Safe yourself!</Text>
      </Animated.View>
    </Animated.View>}
  </View>;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, overflow: 'hidden' },
  titleFrame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  title: { fontWeight: '900', letterSpacing: -1.5, textAlign: 'center' },
});
