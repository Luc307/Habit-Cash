import { forwardRef, useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useFeedback } from './feedback';

// Memory only: navigation and foregrounding never replay the opening.
let shownThisSession = false;
const IMPACT = 2080;
const ENTRY = 560;
const SCENE_CUT = IMPACT + 350;
const TITLE = IMPACT + 420;
const DURATION = TITLE + 1900;
const AnimatedPath = Animated.createAnimatedComponent(forwardRef<Path, ComponentProps<typeof Path> & { collapsable?: boolean }>(function IntroPath(props, ref) {
  // Animated adds this native View prop; SVG elements on web must not receive it.
  const pathProps = { ...props };
  delete pathProps.collapsable;
  return <Path ref={ref} {...pathProps} />;
}));
const start = { x: 20, y: 100 };
const landingSlope = Math.tan(65 * Math.PI / 180);
const groundY = 902 + 70 * landingSlope;
// Session variations bend the path gently; its shared tangents remove sharp joins.
// The lead-in covers twice the horizontal distance in the same 800 ms.
const knots = [start, ...[[640, 135], [1240, 151], [1820, 213]].map(([x, y]) => ({
  x: x + (Math.random() - .5) * 28,
  y: y + (Math.random() - .5) * 12,
})), { x: 2420, y: 242 }, ...[[330, 118], [560, 150], [830, 169], [1010, 228], [1260, 252], [1410, 350], [1530, 430], [1640, 570], [1730, 760]].map(([x, y], i) => ({
  x: 2400 + x + (Math.random() - .5) * 30,
  y: 142 + y + (Math.random() - .5) * (i < 5 ? 10 : 28),
})), { x: 4200, y: groundY }];
const secants = knots.slice(1).map((end, i) => (end.y - knots[i].y) / (end.x - knots[i].x));
const slopes = knots.map((_, i) => {
  if (i === 0) return secants[0];
  if (i === knots.length - 1) return landingSlope;
  const before = secants[i - 1], after = secants[i];
  return 2 * before * after / (before + after);
});
const curves = knots.slice(1).map((end, i) => {
  const from = knots[i], handle = (end.x - from.x) / 3;
  return [
    from.x + handle, from.y + handle * slopes[i],
    end.x - handle, end.y - handle * slopes[i + 1],
    end.x, end.y,
  ];
});
const flightPath = `M${start.x} ${start.y} ${curves.map(curve => `C${curve.join(' ')}`).join(' ')}`;
// Sample the same Bezier path for length and camera tracking. The origin never moves
// within the scene; only the revealed tip advances and the camera follows it.
const flight = [{ ...start, length: 0 }];
let origin = start;
for (const [cx1, cy1, cx2, cy2, x, y] of curves) {
  for (let step = 1; step <= 24; step++) {
    const t = step / 24, u = 1 - t;
    const point = {
      x: u ** 3 * origin.x + 3 * u ** 2 * t * cx1 + 3 * u * t ** 2 * cx2 + t ** 3 * x,
      y: u ** 3 * origin.y + 3 * u ** 2 * t * cy1 + 3 * u * t ** 2 * cy2 + t ** 3 * y,
    };
    const previous = flight[flight.length - 1];
    flight.push({ ...point, length: previous.length + Math.hypot(point.x - previous.x, point.y - previous.y) });
  }
  origin = { x, y };
}
const pathLength = flight[flight.length - 1].length;
const leadFraction = flight[4 * 24].length / pathLength;
const particles = Array.from({ length: 26 }, (_, i) => {
  const angle = Math.PI + ((i + Math.random() * .65) / 26) * Math.PI;
  const distance = 90 + Math.random() * 190;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rotation: `${Math.random() * 180}deg`, length: 6 + Math.random() * 26 };
});
// Uneven bursts, shared by the line reveal and camera to keep the tip attached.
const flightFractions = [0, leadFraction, ...[.18, .36, .48, .7, 1].map(fraction => leadFraction + (1 - leadFraction) * fraction)];
const flightTimes = [ENTRY, ENTRY + 800, ENTRY + 880, ENTRY + 1000, ENTRY + 1070, ENTRY + 1240, IMPACT];
function timeAtDistance(fraction: number) {
  const i = Math.min(flightFractions.length - 2, flightFractions.findIndex((_, index) => fraction <= flightFractions[index + 1]));
  return flightTimes[i] + (flightTimes[i + 1] - flightTimes[i]) * (fraction - flightFractions[i]) / (flightFractions[i + 1] - flightFractions[i]);
}

export function SessionIntro({ children, ready }: { children: ReactNode; ready: boolean }) {
  const [visible, setVisible] = useState(!shownThisSession);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [untraced] = useState(() => new Animated.Value(pathLength));
  const feedback = useFeedback();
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
    const trace = Animated.sequence(flightFractions.slice(1).map((fraction, i) => Animated.timing(untraced, {
      toValue: pathLength * (1 - fraction), delay: i === 0 ? ENTRY : 0,
      duration: flightTimes[i + 1] - flightTimes[i], easing: Easing.linear, useNativeDriver: false,
    })));
    const sound = reduced ? undefined : setTimeout(() => cue.current('fall'), IMPACT - 1120);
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
  const unit = width / 390;
  const cameraTimes = flight.map(point => timeAtDistance(point.length / pathLength));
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
    {visible && <Animated.View accessibilityViewIsModal style={[styles.overlay, { opacity: interpolate([DURATION - 300, DURATION], [1, 0]) }]}>
      <StatusBar hidden />
      {!reduced && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: interpolate([0, ENTRY - 1, ENTRY, SCENE_CUT - 1, SCENE_CUT], [0, 0, 1, 1, 0]), transform: [{ translateX: interpolate([0, IMPACT, IMPACT + 24, IMPACT + 55, IMPACT + 90, IMPACT + 130, IMPACT + 180], [0, 0, -14, 9, -6, 3, 0]) }, { translateY: interpolate([0, IMPACT, IMPACT + 28, IMPACT + 65, IMPACT + 110, IMPACT + 180], [0, 0, 8, -5, 2, 0]) }, { scale: interpolate([0, ENTRY, IMPACT - 90, IMPACT, IMPACT + 180], [1.22, 1.22, 1.08, 1, 1]) }] }]}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, width: 4500 * unit, height: 1400 * unit, transform: [{ translateX: interpolate(cameraTimes, cameraX) }, { translateY: interpolate(cameraTimes, cameraY) }] }}>
          <Svg width={4500 * unit} height={1400 * unit} viewBox="0 0 4500 1400">
            <AnimatedPath d={flightPath} fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[pathLength, pathLength]} strokeDashoffset={untraced} />
            <Path d={`M0 ${groundY}H4500`} fill="none" stroke="#fff" strokeWidth={1} />
          </Svg>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: impactX - 40, top: ground - 20, width: 80, height: 22, backgroundColor: '#fff', opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 45, IMPACT + 46], [0, 1, 1, 0]), transform: [{ scaleX: interpolate([IMPACT, IMPACT + 45], [.2, 2.8]) }] }} />
        {particles.map((particle, i) => <Animated.View key={i} style={{ position: 'absolute', left: impactX, top: ground - 4, height: i % 4 === 0 ? 5 : 2, width: particle.length, backgroundColor: '#fff', opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 330 + i * 8, IMPACT + 331 + i * 8], [0, 1, 1, 0]), transform: [{ translateX: interpolate([IMPACT, IMPACT + 500], [0, particle.x]) }, { translateY: interpolate([IMPACT, IMPACT + 240, IMPACT + 500], [0, particle.y, particle.y + 55]) }, { rotate: particle.rotation }] }} />)}
      </Animated.View>}
      <Animated.View pointerEvents="none" style={[styles.titleFrame, { opacity: interpolate([0, TITLE - 1, TITLE, TITLE + 1120, TITLE + 1530], [0, 0, 1, 1, 0]) }]}>
        <Text accessibilityRole="header" style={[styles.title, { fontSize: Math.min(72, width * .105) }]} maxFontSizeMultiplier={1.3} adjustsFontSizeToFit numberOfLines={1}>Save Yourself.</Text>
      </Animated.View>
    </Animated.View>}
  </View>;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: '#000', overflow: 'hidden' },
  titleFrame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  title: { color: '#fff', fontWeight: '900', letterSpacing: -1.5, textAlign: 'center' },
});
