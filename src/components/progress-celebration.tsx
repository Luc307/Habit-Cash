import { useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { Animated, AppState, Easing, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AnimatedSvgPath, decorativeSvgProps } from './decorative-svg-props';
import { useStore } from '../data/store';
import { useTheme } from './theme';
import { checkInSettleMs, useReducedMotion } from './motion';
import { OpeningVisible } from './session-intro';
import { CelebrationVisible } from './opening-context';
import type { ProgressCelebration as Celebration } from '../domain/progress-celebration';
import { GOALS } from '../domain/goals';
import { coolBlue, nightInk } from './app-palette';
import { Tick } from './tick';
import { TickCheckIn } from './tick-check-in';

const rise = 'M22 150L67 137L96 145L135 103L163 114L202 65L228 76L278 28';
const personalScreens = new Set(['/', '/habits', '/tracking', '/goals', '/stock', '/run', '/editor', '/personal-stock-goal']);
const sparks = Array.from({ length: 14 }, (_, i) => {
  const angle = i * Math.PI * 2 / 14;
  const distance = 75 + i % 3 * 19;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, color: i % 3 ? '#FFAC76' : coolBlue };
});

export function ProgressCelebration({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const { state, celebration: earned, dismissCelebration: dismissEarned } = useStore();
  const [preview, setPreview] = useState<Celebration | null>(null);
  const celebration = preview ?? earned;
  const checkIn = celebration?.kind === 'check-in' ? celebration : null;
  const detail = celebration && 'detail' in celebration ? celebration.detail : '';
  const quit = celebration?.kind === 'quit';
  const goal = celebration?.kind === 'goal' ? celebration : null;
  const goalValue = goal?.value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const gain = celebration?.kind === 'quit' ? `+${celebration.rewardPercent}%` : '';
  const dismissCelebration = useCallback(() => {
    if (preview) setPreview(null);
    else if (earned) dismissEarned(earned);
  }, [preview, earned, dismissEarned]);
  const opening = useContext(OpeningVisible);
  const path = usePathname();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const [vectorTime] = useState(() => new Animated.Value(0));
  const [motionTime] = useState(() => new Animated.Value(0));
  const perfect = celebration?.kind === 'perfect';
  const time = perfect ? vectorTime : motionTime;
  const [settled, setSettled] = useState<typeof earned>(null);
  const ready = enabled && !opening && personalScreens.has(path) && state?.tourCompleted === true;
  const presentCheckIn = !!checkIn && (checkIn.awards.length > 0 || (path === '/' && !reduced));
  const visible = ready && !!celebration && (!checkIn || presentCheckIn) && (!!preview || reduced || quit || settled === earned);

  useEffect(() => {
    if (!ready || !earned || earned.kind === 'quit' || reduced || settled === earned) return;
    if (earned.kind === 'check-in' && !presentCheckIn) return;
    const timer = setTimeout(() => setSettled(earned), earned.kind === 'check-in' ? 140 : checkInSettleMs);
    const subscription = AppState.addEventListener('change', value => {
      if (value !== 'active') dismissEarned(earned);
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [ready, earned, reduced, settled, dismissEarned, path, presentCheckIn]);
  useEffect(() => {
    if (enabled && earned?.kind === 'check-in' && !presentCheckIn) dismissEarned(earned);
  }, [enabled, earned, presentCheckIn, dismissEarned]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !ready || celebration) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'c' && key !== 'q' && key !== 'm') return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"]'))) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      // Preview stays in component memory: no check-ins or daily claim are saved.
      const quitItem = state.items.find(item => item.kind === 'quit' && !item.deleted);
      const sample = GOALS[0];
      setPreview(key === 'm'
        ? { kind: 'goal', title: sample.title, detail: sample.reward, value: sample.value }
        : key === 'c'
        ? { kind: 'perfect', title: 'Perfect day.', detail: 'Everything planned, checked off. Nicely done.' }
        : { kind: 'quit', title: 'Quit complete.', detail: quitItem?.title ?? 'Smoking', rewardPercent: quitItem?.versions.at(-1)?.reward ?? 5 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, state, celebration]);
  useEffect(() => {
    if (!visible || checkIn) return;
    time.setValue(0);
    const duration = reduced ? 1800 : goal ? 4150 : perfect ? 3250 : 3100;
    const config = { easing: Easing.linear, useNativeDriver: !perfect && Platform.OS !== 'web', isInteraction: false };
    const animation = Animated.sequence([
      Animated.timing(time, { ...config, toValue: .85, duration: duration * .85 }),
      Animated.delay(perfect ? 300 : 0),
      Animated.timing(time, { ...config, toValue: 1, duration: duration * .15 }),
    ]);
    animation.start(({ finished }) => { if (finished) dismissCelebration(); });
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') dismissCelebration(); });
    return () => { animation.stop(); subscription.remove(); };
  }, [visible, time, reduced, perfect, celebration, checkIn, goal, dismissCelebration]);
  const interpolate = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return <CelebrationVisible.Provider value={visible}>{children}
    {visible && checkIn && <TickCheckIn key={checkIn.id} scene={checkIn} onClose={dismissCelebration} />}
    <Modal transparent visible={visible && !checkIn} animationType="none" statusBarTranslucent onRequestClose={dismissCelebration}>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: goal ? nightInk : colors.background, opacity: interpolate([0, .08, .85, 1], [0, 1, 1, 0]) }]}>
      <Pressable accessibilityRole="button"
        accessibilityLabel={[goalValue && `Stock goal reached at ${goalValue}`, celebration?.title, detail, gain, 'Dismiss celebration'].filter(Boolean).join('. ')}
        onPress={dismissCelebration} style={styles.stage}>
        <View style={styles.composition}>
          {quit ? <View pointerEvents="none" style={{ height: 190, alignItems: 'center', justifyContent: 'center' }}>
            {[-1, 1].map(side => <Animated.View key={side} style={{ position: 'absolute', opacity: reduced ? 1 : interpolate([0, .1, .4, .65], [0, 1, 1, .3]), transform: [
              { translateX: reduced ? side * 44 : interpolate([0, .2, .43, .6], [17, 17, 43, 44].map(value => side * value)) },
              { translateY: reduced ? side * -22 : interpolate([0, .2, .43, .6], [-9, -9, -21, -22].map(value => side * value)) },
            ] }}>
              <Svg width={96} height={128} viewBox="0 0 96 128" {...decorativeSvgProps}>
                <G transform="rotate(35 48 64)"><Rect x={24} y={16} width={48} height={96} rx={24} fill="none" stroke={colors.accent} strokeWidth={7} /></G>
              </Svg>
            </Animated.View>)}
            <Animated.View style={{ opacity: reduced ? 1 : interpolate([.2, .32, .48, .65], [0, 1, 1, 0]), transform: [{ scale: reduced ? 1 : interpolate([.2, .48], [.5, 1.15]) }] }}>
              <Svg width={64} height={64} viewBox="0 0 64 64" {...decorativeSvgProps}>
                <Path d="M32 12V22M32 42V52M12 32H22M42 32H52" stroke={colors.goal} strokeWidth={3} strokeLinecap="round" />
              </Svg>
            </Animated.View>
            <Animated.View aria-hidden style={{ position: 'absolute', bottom: 5, transform: [
              { translateX: reduced ? 0 : interpolate([0, .3, .49, .63], [-18, -18, 7, 0]) },
              { rotate: reduced ? '0deg' : time.interpolate({ inputRange: [0, .36, .58, .78], outputRange: ['-13deg', '-13deg', '12deg', '0deg'], extrapolate: 'clamp' }) },
            ] }}><Tick face="steady" size={56} /></Animated.View>
          </View> : goal ? <View pointerEvents="none" aria-hidden testID="tick-milestone" style={styles.tickStage}>
            <View style={{ position: 'absolute' }}>
              <Svg width={296} height={245} viewBox="0 0 296 245" {...decorativeSvgProps}>
                <Defs><RadialGradient id="tick-milestone-glow"><Stop offset="0" stopColor="#FFAF75" stopOpacity=".56" />
                  <Stop offset=".53" stopColor="#FF7A58" stopOpacity=".16" /><Stop offset="1" stopColor="#FF7A58" stopOpacity="0" />
                </RadialGradient></Defs>
                <Circle cx={148} cy={123} r={122} fill="url(#tick-milestone-glow)" />
              </Svg>
            </View>
            {!reduced && [0, .08].map(delay => <Animated.View key={delay} style={[styles.ring, {
              opacity: interpolate([.17 + delay, .29 + delay, .56 + delay], [0, .66, 0]),
              transform: [{ scale: interpolate([.17 + delay, .56 + delay], [.18, 1.48]) }],
            }]} />)}
            {!reduced && sparks.map(({ x, y, color }, i) => <Animated.View key={i} style={{
              position: 'absolute', width: 6, height: 6, borderRadius: 2, backgroundColor: color,
              opacity: interpolate([.17, .22, .43, .57], [0, 1, .9, 0]), transform: [
                { translateX: interpolate([.17, .43, .57], [0, x * .86, x]) },
                { translateY: interpolate([.17, .43, .57], [0, y * .86, y + 21]) },
                { rotate: time.interpolate({ inputRange: [.17, .57], outputRange: ['0deg', '160deg'], extrapolate: 'clamp' }) },
              ],
            }} />)}
            <Animated.View style={{ opacity: reduced ? 1 : interpolate([0, .12], [0, 1]), transform: [
              { translateY: reduced ? 0 : interpolate([0, .12, .24, .34, .44, .53], [60, 27, -42, 14, -6, 0]) },
              { rotate: reduced ? '0deg' : time.interpolate({ inputRange: [0, .23, .34, .49], outputRange: ['-10deg', '-21deg', '9deg', '0deg'], extrapolate: 'clamp' }) },
              { scaleX: reduced ? 1 : interpolate([0, .13, .23, .34, .45, .53], [.25, .56, .98, 1.23, .97, 1]) },
              { scaleY: reduced ? 1 : interpolate([0, .13, .23, .34, .45, .53], [.25, .47, 1.17, .84, 1.04, 1]) },
            ] }}><Tick face="delight" size={Math.min(204, width * .53, height * .32)} /></Animated.View>
          </View> : <>
          <Animated.View pointerEvents="none" style={{ opacity: reduced ? 1 : interpolate([0, .08, .25, .48], [0, 1, 1, .2]), transform: [{ translateY: reduced ? 0 : interpolate([0, .35], [16, 0]) }] }}>
            <Svg width="100%" height={190} viewBox="0 0 300 180" {...decorativeSvgProps}>
              <Path d={rise} stroke={colors.accent} strokeWidth={18} opacity={.07} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <AnimatedSvgPath d={rise} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="370 370" strokeDashoffset={reduced ? 0 : interpolate([.06, .38], [370, 0])} />
              <Circle cx={278} cy={28} r={5} fill={colors.goal} />
            </Svg>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.seal, { opacity: reduced ? 1 : interpolate([.26, .42], [0, 1]), transform: [{ scale: reduced ? 1 : interpolate([.26, .45, .56], [.8, 1.04, 1]) }] }]}>
            <Tick face="delight" size={Math.min(158, width * .44, height * .27)} />
          </Animated.View>
          </>}
          <Animated.View style={{ gap: 12, opacity: reduced ? 1 : interpolate([.33, .48], [0, 1]), transform: [{ translateY: reduced ? 0 : interpolate([.33, .52], [12, 0]) }] }}>
            {goalValue && <Text style={[styles.detail, { color: '#FFB898', fontWeight: '700' }]}>Stock goal reached · {goalValue}</Text>}
            <Text accessibilityRole="header" style={[styles.title, { color: goal ? '#FFF9F1' : colors.text }]}>{celebration?.title}</Text>
            <Text style={[styles.detail, { color: goal ? coolBlue : quit ? colors.text : colors.secondary }, quit && { fontSize: 22, lineHeight: 30, fontWeight: '600' }]}>{detail}</Text>
            {quit && <Text style={[styles.detail, { color: colors.goal, fontWeight: '700' }]}>{gain}</Text>}
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  </Modal></CelebrationVisible.Provider>;
}

const styles = StyleSheet.create({
  stage: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  composition: { width: '100%', maxWidth: 360, paddingBottom: 24 },
  tickStage: { height: 205, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ring: { position: 'absolute', width: 154, height: 154, borderRadius: 77, borderWidth: 1.5, borderColor: coolBlue },
  seal: { position: 'absolute', top: 34, alignSelf: 'center' },
  title: { fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -1.2, textAlign: 'center' },
  detail: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
