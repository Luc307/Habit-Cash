import { forwardRef, useCallback, useContext, useEffect, useState, type ComponentProps } from 'react';
import { Animated, AppState, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useStore } from '../data/store';
import { useTheme } from './theme';
import { useReducedMotion } from './motion';
import { OpeningVisible } from './session-intro';
import type { ProgressCelebration as Celebration } from '../domain/progress-celebration';

const AnimatedPath = Animated.createAnimatedComponent(forwardRef<Path, ComponentProps<typeof Path> & { collapsable?: boolean }>(function ScenePath(props, ref) {
  const clean = { ...props }; delete clean.collapsable;
  return <Path ref={ref} {...clean} />;
}));
const rise = 'M22 150L67 137L96 145L135 103L163 114L202 65L228 76L278 28';

export function ProgressCelebration() {
  const { state, celebration: earned, dismissCelebration: dismissEarned } = useStore();
  const [preview, setPreview] = useState<Celebration | null>(null);
  const celebration = preview ?? earned;
  const dismissCelebration = useCallback(() => {
    if (preview) setPreview(null);
    else dismissEarned();
  }, [preview, dismissEarned]);
  const opening = useContext(OpeningVisible);
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const [time] = useState(() => new Animated.Value(0));
  const visible = !!celebration && !opening && state?.tourCompleted === true;
  useEffect(() => {
    if (Platform.OS !== 'web' || opening || !state?.tourCompleted || celebration) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'c' && key !== 'q') return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"]'))) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      // Preview stays in component memory: no check-ins or daily claim are saved.
      setPreview(key === 'c'
        ? { kind: 'perfect', title: 'Perfect day.', detail: 'Everything planned, checked off. Nicely done.' }
        : { kind: 'quit', title: 'You kept going.', detail: 'Quit objective · clean-day goal reached.' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opening, state?.tourCompleted, celebration]);
  useEffect(() => {
    if (!visible) return;
    time.setValue(0);
    const animation = Animated.timing(time, { toValue: 1, duration: reduced ? 1800 : 2600, easing: Easing.linear, useNativeDriver: false, isInteraction: false });
    animation.start(({ finished }) => { if (finished) dismissCelebration(); });
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') dismissCelebration(); });
    return () => { animation.stop(); subscription.remove(); };
  }, [visible, time, reduced, dismissCelebration]);
  const interpolate = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return <Modal transparent visible={visible} animationType="none" statusBarTranslucent onRequestClose={dismissCelebration}>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: interpolate([0, .08, .85, 1], [0, .98, .98, 0]) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${celebration?.title} ${celebration?.detail} Dismiss celebration`} onPress={dismissCelebration} style={styles.stage}>
        <View style={styles.composition}>
          <Animated.View pointerEvents="none" style={{ opacity: reduced ? 1 : interpolate([0, .08, .25, .48], [0, 1, 1, .2]), transform: [{ translateY: reduced ? 0 : interpolate([0, .35], [16, 0]) }] }}>
            <Svg width="100%" height={190} viewBox="0 0 300 180" accessible={false}>
              <Path d={rise} stroke={colors.accent} strokeWidth={18} opacity={.07} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <AnimatedPath d={rise} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="370 370" strokeDashoffset={reduced ? 0 : interpolate([.06, .38], [370, 0])} />
              <Circle cx={278} cy={28} r={5} fill={colors.goal} />
            </Svg>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.seal, { opacity: reduced ? 1 : interpolate([.26, .42], [0, 1]), transform: [{ scale: reduced ? 1 : interpolate([.26, .45, .56], [.8, 1.04, 1]) }] }]}>
            <Svg width={112} height={112} viewBox="0 0 112 112" accessible={false}>
              <Circle cx={56} cy={56} r={49} fill={colors.surface} stroke={colors.divider} strokeWidth={1} />
              <AnimatedPath d="M34 57L49 72L79 40" fill="none" stroke={colors.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="68 68" strokeDashoffset={reduced ? 0 : interpolate([.36, .55], [68, 0])} />
            </Svg>
          </Animated.View>
          <Animated.View style={{ gap: 12, opacity: reduced ? 1 : interpolate([.33, .48], [0, 1]), transform: [{ translateY: reduced ? 0 : interpolate([.33, .52], [12, 0]) }] }}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{celebration?.title}</Text>
            <Text style={[styles.detail, { color: colors.secondary }]}>{celebration?.detail}</Text>
          </Animated.View>
        </View>
        <Text style={[styles.dismiss, { color: colors.secondary }]}>Tap anywhere to continue</Text>
      </Pressable>
    </Animated.View>
  </Modal>;
}

const styles = StyleSheet.create({
  stage: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  composition: { width: '100%', maxWidth: 360, paddingBottom: 24 },
  seal: { position: 'absolute', top: 34, alignSelf: 'center', boxShadow: '0 12px 26px #00000014', borderRadius: 56 },
  title: { fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -1.2, textAlign: 'center' },
  detail: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  dismiss: { position: 'absolute', bottom: 56, fontSize: 13, lineHeight: 20 },
});
