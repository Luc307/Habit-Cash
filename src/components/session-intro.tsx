import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { openingHandoffMs, PageEntranceEnabled, PreparingEntranceWithoutIntro } from './motion';
import { useFeedback } from './feedback';
import { useTheme } from './theme';
import { useStore } from '../data/store';
import { claimDailyIntro, introPreviewForKey, needsDailyIntro } from '../domain/daily-intro';
import { returningAfterMissedHabitDay } from '../domain/home-items';
import { ENTRY, IMPACT } from '../domain/intro-flight';

import { OpeningVisible } from './opening-context';
import { bubbleSeam, coolBlue, nightInk, Tick } from './tick';
import { decorativeSvgProps } from './decorative-svg-props';
export { OpeningVisible } from './opening-context';
export const MissedHabitReturnDay = createContext<string | null>(null);
const INTRO_TITLE = 'Safe yourself.';
const SCENE_CUT = IMPACT + 260;
const TITLE = SCENE_CUT;
const DURATION = TITLE + 1900;
const QUICK_DURATION = 1450;
const NO_INTRO_HANDOFF_MS = 200;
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
    const animation = Animated.timing(progress, { toValue: DURATION, duration: reduced ? 1100 : DURATION, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    const hit = reduced ? undefined : setTimeout(() => cue.current('impact'), IMPACT);
    const fallback = setTimeout(finish, DURATION + 600);
    animation.start(({ finished }) => { if (finished) finish(); });

    return () => { animation.stop(); clearTimeout(hit); clearTimeout(fallback); };
  }, [ready, reduced, visible, opening, progress, finish]);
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
    {visible && opening === 'quick-preview' && <OpeningScene quick progress={progress} reduced={reduced} registerInput={registerInput} />}
    {visible && (opening === 'daily' || opening === 'daily-preview') && <OpeningScene progress={progress} reduced={reduced} registerInput={registerInput} />}
  </View>;
}

function OpeningScene({ progress, reduced, quick = false, registerInput }: {
  progress: Animated.Value; reduced: boolean | null; quick?: boolean; registerInput: () => void;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const duration = quick ? QUICK_DURATION : DURATION;
  const openAt = quick ? 980 : TITLE + 1090;
  const start = quick ? 110 : ENTRY;
  const land = quick ? 620 : IMPACT;
  const span = land - start;
  const chartWidth = Math.min(520, width - 52);
  const chartHeight = Math.min(126, height * .19);
  const points = [[.05, .82], [.22, .68], [.41, .7], [.61, .46], [.75, .49], [.93, .19]];
  const times = points.map((_, i) => start + span * i / (points.length - 1));
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x * chartWidth} ${y * chartHeight}`).join('');
  const interpolate = (inputRange: number[], outputRange: number[]) => progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const opacity = reduced ? interpolate([duration - 300, duration], [1, 0]) : interpolate([openAt, duration], [1, 0]);
  return <Animated.View testID={quick ? 'quick-opening' : 'full-opening'}
    onPointerDown={Platform.OS === 'web' ? registerInput : undefined} onTouchStart={Platform.OS !== 'web' ? registerInput : undefined}
    accessibilityViewIsModal style={[styles.overlay, { backgroundColor: colors.background, opacity }]}>
    <StatusBar hidden />
    <Animated.View style={{ flex: 1, transform: [{ translateY: reduced ? 0 : interpolate([openAt, duration], [0, -height * .22]) }] }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 24, backgroundColor: nightInk }}>
        <Text accessibilityRole="header" style={[styles.title, { color: '#FFF9F1', fontSize: Math.min(68, width * .12) }]}>{INTRO_TITLE}</Text>
        <View pointerEvents="none" aria-hidden style={{ width: chartWidth, height: chartHeight }}>
          <Svg width={chartWidth} height={chartHeight} {...decorativeSvgProps}>
            <Path d={`M0 ${chartHeight * .83}H${chartWidth}M0 ${chartHeight * .5}H${chartWidth}`} fill="none" stroke="#657694" strokeDasharray="3 6" />
            <Path d={path} fill="none" stroke={coolBlue} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={chartWidth * .93} cy={chartHeight * .19} r={4} fill={coolBlue} />
          </Svg>
          <Animated.View style={{
            position: 'absolute', left: -19, top: -35,
            transform: [
              { translateX: reduced ? chartWidth * .93 : interpolate(times, points.map(([x]) => x * chartWidth)) },
              { translateY: reduced ? chartHeight * .19 : interpolate(times, points.map(([, y]) => y * chartHeight)) },
              { rotate: reduced ? '0deg' : progress.interpolate({ inputRange: [start, start + span * .34, land, land + 90], outputRange: ['0deg', '-11deg', '6deg', '0deg'], extrapolate: 'clamp' }) },
              { scaleY: reduced ? 1 : interpolate([land - 80, land, land + 120], [1.05, .88, 1]) },
            ],
          }}><Tick size={38} pose="plant" /></Animated.View>
        </View>
      </View>
      <Svg width="100%" height={54} viewBox="0 0 390 44" preserveAspectRatio="none" {...decorativeSvgProps}>
        <Path d={bubbleSeam} fill={nightInk} />
      </Svg>
    </Animated.View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, overflow: 'hidden' },
  title: { fontWeight: '900', letterSpacing: -1.5, textAlign: 'center', paddingHorizontal: 20 },
});
