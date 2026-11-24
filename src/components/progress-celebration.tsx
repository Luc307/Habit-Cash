import { useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { Animated, AppState, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { AnimatedSvgPath, decorativeSvgProps } from './decorative-svg-props';
import { useStore } from '../data/store';
import { useTheme } from './theme';
import { checkInSettleMs, useReducedMotion } from './motion';
import { OpeningVisible } from './session-intro';
import { CelebrationVisible } from './opening-context';
import { Tick, TickShapes } from './tick';
import type { ProgressCelebration as Celebration } from '../domain/progress-celebration';

const rise = 'M22 150L67 137L96 145L135 103L163 114L202 65L228 76L278 28';
const personalScreens = new Set(['/', '/habits', '/tracking', '/goals', '/stock', '/run', '/editor', '/personal-stock-goal']);

export function ProgressCelebration({ children }: { children: ReactNode }) {
  const { state, celebration: earned, dismissCelebration: dismissEarned } = useStore();
  const [preview, setPreview] = useState<Celebration | null>(null);
  const celebration = preview ?? earned;
  const quit = celebration?.kind === 'quit';
  const goal = celebration?.kind === 'goal' ? celebration : null;
  const gain = celebration?.kind === 'quit' ? `+${celebration.rewardPercent}%` : '';
  const dismissCelebration = useCallback(() => {
    if (preview) setPreview(null);
    else dismissEarned();
  }, [preview, dismissEarned]);
  const opening = useContext(OpeningVisible);
  const path = usePathname();
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const [time] = useState(() => new Animated.Value(0));
  const [settled, setSettled] = useState<Celebration | null>(null);
  const ready = !opening && personalScreens.has(path) && state?.tourCompleted === true;
  const visible = ready && !!celebration && (!!preview || reduced || quit || settled === earned);

  useEffect(() => {
    if (!ready || !earned || earned.kind === 'quit' || reduced || settled === earned) return;
    const timer = setTimeout(() => setSettled(earned), path === '/' ? 2110 : checkInSettleMs);
    const subscription = AppState.addEventListener('change', value => {
      if (value !== 'active') dismissEarned();
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [ready, earned, reduced, settled, dismissEarned, path]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !ready || celebration) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'c' && key !== 'q') return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"]'))) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      // Preview stays in component memory: no check-ins or daily claim are saved.
      const quitItem = state.items.find(item => item.kind === 'quit' && !item.deleted);
      setPreview(key === 'c'
        ? { kind: 'perfect', title: 'Perfect day.', detail: 'Everything planned, checked off. Nicely done.' }
        : { kind: 'quit', title: 'Quit complete.', detail: quitItem?.title ?? 'Smoking', rewardPercent: quitItem?.versions.at(-1)?.reward ?? 5 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, state, celebration]);
  useEffect(() => {
    if (!visible) return;
    time.setValue(0);
    // Keep the existing entrance pace; Perfect day gets 300 ms more to settle.
    const duration = goal ? 3600 : reduced ? 1800 : 2600;
    const animation = Animated.sequence([
      Animated.timing(time, { toValue: .85, duration: duration * .85, easing: Easing.linear, useNativeDriver: false, isInteraction: false }),
      Animated.delay(celebration?.kind === 'perfect' ? 300 : 0),
      Animated.timing(time, { toValue: 1, duration: duration * .15, easing: Easing.linear, useNativeDriver: false, isInteraction: false }),
    ]);
    animation.start(({ finished }) => { if (finished) dismissCelebration(); });
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') dismissCelebration(); });
    return () => { animation.stop(); subscription.remove(); };
  }, [visible, time, reduced, celebration, goal, dismissCelebration]);
  const interpolate = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return <CelebrationVisible.Provider value={visible}>{children}<Modal transparent visible={visible} animationType="none" statusBarTranslucent onRequestClose={dismissCelebration}>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: interpolate([0, .08, .85, 1], [0, 1, 1, 0]) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${celebration?.title} ${celebration?.detail} ${gain} Dismiss celebration`} onPress={dismissCelebration} style={styles.stage}>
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
            <Animated.View style={{ position: 'absolute', alignSelf: 'center', marginLeft: -108, top: 93, transform: [
              { rotate: reduced ? '0deg' : time.interpolate({ inputRange: [0, .19, .37, .53], outputRange: ['-13deg', '-13deg', '9deg', '0deg'], extrapolate: 'clamp' }) },
              { translateX: reduced ? 0 : interpolate([0, .18, .39, .54], [0, 7, -12, -12]) },
            ] }}><Tick size={65} pose="steady" /></Animated.View>
            <Animated.View style={{ opacity: reduced ? 1 : interpolate([.2, .32, .48, .65], [0, 1, 1, 0]), transform: [{ scale: reduced ? 1 : interpolate([.2, .48], [.5, 1.15]) }] }}>
              <Svg width={64} height={64} viewBox="0 0 64 64" {...decorativeSvgProps}>
                <Path d="M32 12V22M32 42V52M12 32H22M42 32H52" stroke={colors.goal} strokeWidth={3} strokeLinecap="round" />
              </Svg>
            </Animated.View>
          </View> : goal ? <Animated.View pointerEvents="none" style={[styles.goalMark, { opacity: reduced ? 1 : interpolate([.05, .28], [0, 1]), transform: [{ scale: reduced ? 1 : interpolate([.05, .29, .42], [.82, 1.05, 1]) }] }]}>
            <Svg width={116} height={116} viewBox="0 0 116 116" {...decorativeSvgProps}>
              <Circle cx={58} cy={58} r={55} fill={colors.goal} opacity={.09} />
              <Circle cx={58} cy={58} r={44} fill={colors.surface} stroke={colors.goal} strokeWidth={1} />
              <Path d="M25 80L51 72L68 75L90 57" fill="none" stroke={colors.goal} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Animated.View style={{ position: 'absolute', left: 26, top: 18,
              transform: [{ translateY: reduced ? 0 : interpolate([.05, .17, .28, .36], [0, -12, 2, 0]) }],
            }}><Tick size={62} pose="climb" /></Animated.View>
          </Animated.View> : <>
          <Animated.View pointerEvents="none" style={{ opacity: reduced ? 1 : interpolate([0, .08, .25, .48], [0, 1, 1, .2]), transform: [{ translateY: reduced ? 0 : interpolate([0, .35], [16, 0]) }] }}>
            <Svg width="100%" height={190} viewBox="0 0 300 180" {...decorativeSvgProps}>
              <Path d={rise} stroke={colors.accent} strokeWidth={18} opacity={.07} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <AnimatedSvgPath d={rise} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="370 370" strokeDashoffset={reduced ? 0 : interpolate([.06, .38], [370, 0])} />
              <Circle cx={278} cy={28} r={5} fill={colors.goal} />
            </Svg>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.seal, { opacity: reduced ? 1 : interpolate([.26, .42], [0, 1]), transform: [{ scale: reduced ? 1 : interpolate([.26, .45, .56], [.8, 1.04, 1]) }] }]}>
            <Svg width={112} height={112} viewBox="0 0 112 112" {...decorativeSvgProps}>
              <Circle cx={56} cy={56} r={49} fill={colors.surface} stroke={colors.divider} strokeWidth={1} />
              <G transform="translate(21 27) scale(1.58)"><TickShapes pose="plant" /></G>
            </Svg>
          </Animated.View>
          </>}
          <Animated.View style={{ gap: 12, opacity: reduced ? 1 : interpolate([.33, .48], [0, 1]), transform: [{ translateY: reduced ? 0 : interpolate([.33, .52], [12, 0]) }] }}>
            {goal && <Text style={[styles.detail, { color: colors.goal, fontWeight: '700' }]}>Stock goal reached · {goal.value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}</Text>}
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{celebration?.title}</Text>
            <Text style={[styles.detail, { color: quit ? colors.text : colors.secondary }, quit && { fontSize: 22, lineHeight: 30, fontWeight: '600' }]}>{celebration?.detail}</Text>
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
  goalMark: { alignSelf: 'center', marginBottom: 24 },
  seal: { position: 'absolute', top: 34, alignSelf: 'center', boxShadow: '0 12px 26px #00000014', borderRadius: 56 },
  title: { fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -1.2, textAlign: 'center' },
  detail: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
