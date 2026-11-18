import { createContext, forwardRef, useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { openingHandoffMs, PageEntranceEnabled, PreparingEntranceWithoutIntro } from './motion';
import { useFeedback } from './feedback';
import { useTheme } from './theme';
import { useStore } from '../data/store';
import { claimDailyIntro, introPreviewForKey, needsDailyIntro } from '../domain/daily-intro';
import { returningAfterMissedHabitDay } from '../domain/home-items';
import { ENTRY, GROUND_REVEAL, IMPACT, TURN, fallProgress, flight, flightFractions, flightPath, flightTimes, groundY, pathLength, timeAtDistance } from '../domain/intro-flight';

export const OpeningVisible = createContext(false);
export const MissedHabitReturnDay = createContext<string | null>(null);
const INTRO_TITLE = 'Safe yourself.';
const SCENE_CUT = IMPACT + 260;
const TITLE = SCENE_CUT;
const DURATION = TITLE + 1900;
const QUICK_DURATION = 1450;
const NO_INTRO_HANDOFF_MS = 200;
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
export function SessionIntro({ children, ready: loaded, preview = false, enabled = true }: { children: ReactNode; ready: boolean; preview?: boolean; enabled?: boolean }) {
  const [opening, setOpening] = useState<'pending' | 'daily' | 'blank' | 'no-intro-blank' | ReturnType<typeof introPreviewForKey>>('pending');
  const [returnDay, setReturnDay] = useState<string | null>(null);
  const ready = loaded && enabled;
  const visible = enabled && opening !== null;
  const { state, update } = useStore();
  const pendingOpen = useRef(true);
  const foreground = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const lastBackgroundAt = useRef<number | undefined>(undefined);
  const mounted = useRef(true);
  const openingAttempt = useRef(0);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const current = useRef({ state, loaded, enabled, reduced });
  useEffect(() => { current.current = { state, loaded, enabled, reduced }; }, [state, loaded, enabled, reduced]);
  const [progress] = useState(() => new Animated.Value(0));
  const [untraced] = useState(() => new Animated.Value(pathLength));
  const feedback = useFeedback();
  const { colors, isDark } = useTheme();
  const cue = useRef(feedback);
  useEffect(() => { cue.current = feedback; }, [feedback]);
  const dismiss = useCallback(() => { cue.current('stopIntro'); setOpening(null); }, []);
  const finish = useCallback(() => {
    // Only completed playback consumes a long intro. Backgrounding keeps it pending.
    if (opening === 'daily' && !preview) void update(s => { delete s.introPending; });
    cue.current('stopIntro');
    setOpening('blank');
  }, [opening, preview, update]);
  const skipInputs = useRef(0);
  const registerInput = useCallback(() => {
    if (opening === null || opening === 'pending' || opening === 'blank' || opening === 'no-intro-blank') return;
    skipInputs.current += 1;
    if (skipInputs.current >= 2) finish();
  }, [opening, finish]);
  useEffect(() => { skipInputs.current = 0; }, [opening]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (visible) {
        registerInput();
        return;
      }
      if (preview || !ready || reduced === null || !state?.tourCompleted || !foreground.current) return;
      const target = event.target;
      const editing = target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"], [role="combobox"]'));
      const next = introPreviewForKey(event, editing);
      if (!next || event.defaultPrevented) return;
      event.preventDefault();
      progress.setValue(0);
      setOpening(next);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, preview, progress, ready, reduced, registerInput, state?.tourCompleted, visible]);
  const checkOpening = useCallback(() => {
    if (!pendingOpen.current || !foreground.current || !current.current.loaded) return;
    if (!current.current.enabled) { pendingOpen.current = false; dismiss(); return; }
    if (preview) {
      if (current.current.reduced === null) return;
      pendingOpen.current = false;
      progress.setValue(0);
      setOpening('daily');
      return;
    }
    if (!current.current.state) { pendingOpen.current = false; dismiss(); return; }
    if (!current.current.state.tourCompleted) { pendingOpen.current = false; dismiss(); return; }
    if (current.current.reduced === null) return;
    const at = Date.now();
    if (!needsDailyIntro(current.current.state, at, lastBackgroundAt.current)) {
      pendingOpen.current = false;
      setReturnDay(returningAfterMissedHabitDay(current.current.state, at));
      setOpening(current.current.reduced === true ? null : 'no-intro-blank');
      return;
    }
    setOpening('pending');
    pendingOpen.current = false;
    const attempt = openingAttempt.current;
    let play = false;
    let missedDay: string | null = null;
    // Claim in the storage transaction before playback, including interrupted intros.
    void update(s => {
      if (foreground.current && openingAttempt.current === attempt) {
        const now = Date.now();
        missedDay = returningAfterMissedHabitDay(s, now);
        play = claimDailyIntro(s, now);
      }
    }).then(saved => {
      if (!mounted.current || !foreground.current || openingAttempt.current !== attempt) return;
      if (!saved) { dismiss(); return; }
      setReturnDay(missedDay);
      progress.setValue(0);
      if (play) setOpening('daily');
      else setOpening(current.current.reduced === true ? null : 'no-intro-blank');
    });
  }, [update, progress, dismiss, preview]);
  useEffect(() => { checkOpening(); }, [loaded, enabled, state, reduced, checkOpening]);
  useEffect(() => {
    mounted.current = true;
    if (preview) return () => { mounted.current = false; };
    const subscription = AppState.addEventListener('change', value => {
      const wasForeground = foreground.current;
      foreground.current = value === 'active';
      if (foreground.current && !wasForeground) { pendingOpen.current = true; checkOpening(); }
      else if (wasForeground && !foreground.current) {
        openingAttempt.current++;
        const closedAt = Date.now();
        lastBackgroundAt.current = closedAt;
        if (current.current.state) void update(s => { s.introClosedAt = closedAt; });
        dismiss();
      }
    });
    return () => { mounted.current = false; subscription.remove(); };
  }, [checkOpening, dismiss, update, preview]);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => { if (active) setReduced(true); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { setReduced(value); });
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (opening === 'blank' || opening === 'no-intro-blank') {
      const delay = opening === 'no-intro-blank' ? NO_INTRO_HANDOFF_MS : openingHandoffMs;
      const handoff = setTimeout(() => setOpening(null), delay);
      return () => clearTimeout(handoff);
    }
    if (!visible || opening === 'pending' || !ready || reduced === null) return;
    if (opening === 'quick-preview') {
      const duration = reduced ? 800 : QUICK_DURATION;
      const animation = Animated.timing(progress, { toValue: QUICK_DURATION, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
      const fallback = setTimeout(finish, duration + 400);
      animation.start(({ finished }) => { if (finished) finish(); });
      return () => { animation.stop(); clearTimeout(fallback); };
    }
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
    return () => { animation.stop(); trace.stop(); clearTimeout(sound); clearTimeout(hit); clearTimeout(fallback); };
  }, [ready, reduced, visible, opening, progress, untraced, finish]);
  const paper = isDark ? colors.background : colors.surface;
  return <View style={{ flex: 1, backgroundColor: paper }}>
    <View testID="opening-content" style={{ flex: 1, opacity: visible ? 0 : 1 }} aria-hidden={visible} accessibilityElementsHidden={visible} importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'} pointerEvents={visible ? 'none' : 'auto'}>
      <PageEntranceEnabled.Provider value={!visible}>
        <PreparingEntranceWithoutIntro.Provider value={visible && opening === 'no-intro-blank'}>
          <OpeningVisible.Provider value={visible}><MissedHabitReturnDay.Provider value={returnDay}>{children}</MissedHabitReturnDay.Provider></OpeningVisible.Provider>
        </PreparingEntranceWithoutIntro.Provider>
      </PageEntranceEnabled.Provider>
    </View>
    {visible && opening === 'pending' && <View testID="opening-cover" style={[styles.overlay, { backgroundColor: paper }]}><StatusBar hidden /></View>}
    {visible && opening === 'quick-preview' && <QuickScene progress={progress} reduced={reduced} registerInput={registerInput} />}
    {visible && (opening === 'daily' || opening === 'daily-preview') && <DailyScene progress={progress} untraced={untraced} reduced={reduced} registerInput={registerInput} />}
  </View>;
}

function QuickScene({ progress, reduced, registerInput }: { progress: Animated.Value; reduced: boolean | null; registerInput: () => void }) {
  const { colors, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const paper = isDark ? colors.background : colors.surface;
  const interpolate = (inputRange: number[], outputRange: number[]) => progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const quickPath = `M${-width * .12} ${height * .76}L${width * .15} ${height * .66}L${width * .32} ${height * .7}L${width * .57} ${height * .48}L${width * .73} ${height * .52}L${width * 1.12} ${height * .22}`;
  return <Animated.View testID="quick-opening" onPointerDown={Platform.OS === 'web' ? registerInput : undefined} onTouchStart={Platform.OS !== 'web' ? registerInput : undefined} accessibilityViewIsModal style={[styles.overlay, {
    backgroundColor: paper, opacity: interpolate([0, 1100, QUICK_DURATION], [1, 1, 0]),
  }]}>
    <StatusBar hidden />
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, {
      transform: [{ translateX: reduced ? 0 : interpolate([0, QUICK_DURATION], [-18, 0]) }],
    }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="opening-wash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.accent} stopOpacity={isDark ? .2 : .12} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={`${quickPath}L${width * 1.12} ${height}H${-width * .12}Z`} fill="url(#opening-wash)" />
        <Path d={quickPath} fill="none" stroke={colors.accent} strokeOpacity={isDark ? .65 : .5} strokeWidth={1.5} />
        <Path d={quickPath} transform={`translate(0 ${height * .08})`} fill="none" stroke={colors.highlight} strokeOpacity={isDark ? .2 : .12} strokeWidth={1} />
        <Path d={quickPath} transform={`translate(0 ${-height * .08})`} fill="none" stroke={colors.highlight} strokeOpacity={isDark ? .2 : .12} strokeWidth={1} />
        {[{ x: .15, y: .66 }, { x: .57, y: .48 }, { x: .73, y: .52 }].map((point, i) => <Circle key={i} cx={width * point.x} cy={height * point.y} r={2.5} fill={paper} stroke={colors.highlight} strokeOpacity={.85} strokeWidth={1} />)}
      </Svg>
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.titleFrame, {
      opacity: interpolate([0, 300, 1100, QUICK_DURATION], [0, 1, 1, 0]),
      transform: [{ translateY: reduced ? 0 : interpolate([0, 400, QUICK_DURATION], [8, 0, 0]) }],
    }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text, fontSize: Math.min(96, width * .14), lineHeight: Math.min(96, width * .14) * 1.06 }]} maxFontSizeMultiplier={1.3} adjustsFontSizeToFit numberOfLines={2}>{INTRO_TITLE}</Text>
    </Animated.View>
  </Animated.View>;
}

function DailyScene({ progress, untraced, reduced, registerInput }: { progress: Animated.Value; untraced: Animated.Value; reduced: boolean | null; registerInput: () => void }) {
  const { colors, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const paper = isDark ? colors.background : colors.surface;
  const ink = colors.text;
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
  return <Animated.View testID="full-opening" onPointerDown={Platform.OS === 'web' ? registerInput : undefined} onTouchStart={Platform.OS !== 'web' ? registerInput : undefined} accessibilityViewIsModal style={[styles.overlay, { backgroundColor: paper, opacity: interpolate([DURATION - 300, DURATION], [1, 0]) }]}>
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
            <AnimatedPath d={flightPath} fill="none" stroke={colors.accent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[pathLength, pathLength]} strokeDashoffset={untraced} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: interpolate([GROUND_REVEAL, IMPACT - 25], [0, 1]) }]}>
          <Svg width={3700 * unit} height={(groundY + 100) * unit} viewBox={`0 0 3700 ${groundY + 100}`}>
            <Path d={`M0 ${groundY}H3700`} fill="none" stroke={colors.highlight} strokeWidth={1} />
          </Svg>
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: impactX - 40, top: ground - 20, width: 80, height: 22, backgroundColor: colors.highlight, opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 45, IMPACT + 46], [0, 1, 1, 0]), transform: [{ scaleX: interpolate([IMPACT, IMPACT + 45], [.2, 2.8]) }] }} />
        {particles.map((particle, i) => <Animated.View key={i} style={{ position: 'absolute', left: impactX, top: ground - 4, height: i % 4 === 0 ? 5 : 2, width: particle.length, backgroundColor: colors.highlight, opacity: interpolate([IMPACT - 1, IMPACT, IMPACT + 330 + i * 8, IMPACT + 331 + i * 8], [0, 1, 1, 0]), transform: [{ translateX: interpolate([IMPACT, IMPACT + 500], [0, particle.x]) }, { translateY: interpolate([IMPACT, IMPACT + 240, IMPACT + 500], [0, particle.y, particle.y + 55]) }, { rotate: particle.rotation }] }} />)}
      </Animated.View>}
      <Animated.View pointerEvents="none" style={[styles.titleFrame, { opacity: interpolate([0, TITLE - 1, TITLE, TITLE + 1120, TITLE + 1530], [0, 0, 1, 1, 0]) }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: ink, fontSize: Math.min(72, width * .105) }]} maxFontSizeMultiplier={1.3} adjustsFontSizeToFit numberOfLines={2}>{INTRO_TITLE}</Text>
      </Animated.View>
    </Animated.View>;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, overflow: 'hidden' },
  titleFrame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  title: { fontWeight: '900', letterSpacing: -1.5, textAlign: 'center' },
});
