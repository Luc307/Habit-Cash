import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Modal, Platform, ScrollView, StatusBar, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../data/store';
import { shouldReplayIntroduction } from '../domain/first-use-intro';
import { Button, Icon, useTheme } from './ui';
import { useReducedMotion } from './motion';
import { OpeningVisible } from './session-intro';
import { TourContext } from './tour-context';

const scenes = [
  { icon: 'Habits', title: 'Plan your\nday.', copy: 'Build recurring habits, finish tasks, or quit old habits.', duration: 5500 },
  { icon: 'Check', title: 'Check it\noff.', copy: 'Completions grow your stock. Unfinished plans can lower it.', duration: 6500 },
  { icon: 'Tracking', title: 'Track your\nprogress.', copy: 'Follow your streaks, attributes and daily progress.', duration: 6500 },
  { icon: 'Community', title: 'Funding\nthe app.', copy: 'Two possible ways to fund Tracker. Still undecided.', duration: 7500 },
] as const;

export const useFirstUseTour = () => useContext(TourContext);

export function FirstUseTourProvider({ children }: { children: ReactNode }) {
  const { state, update, clearError } = useStore();
  const opening = useContext(OpeningVisible);
  const { colors, styles, isDark } = useTheme();
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const [scene, setScene] = useState(0);
  const [playback, setPlayback] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [screenReader, setScreenReader] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [entrance] = useState(() => new Animated.Value(1));
  const [elapsed] = useState(() => new Animated.Value(0));
  const clearErrorRef = useRef(clearError);
  useEffect(() => { clearErrorRef.current = clearError; }, [clearError]);
  const generation = useRef(0);
  const savingGeneration = useRef<number | null>(null);
  const heading = useRef<Text>(null);
  const active = !!state && (state.tourCompleted !== true || replaying);
  const visible = active && !opening && foreground;
  const current = scenes[scene];
  const titleSize = Math.min(78, Math.max(42, width * .14));
  const compact = height < 700;

  const replay = useCallback(() => {
    generation.current += 1;
    setScene(0); setPlayback(value => value + 1); setReplaying(true); setSaving(false); setError('');
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => setForeground(value === 'active'));
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then(value => { if (mounted) setScreenReader(value); });
    const reader = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => { mounted = false; subscription.remove(); reader.remove(); };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"], [role="combobox"]'));
      if (!shouldReplayIntroduction(event, editing)) return;
      event.preventDefault();
      replay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [replay]);

  const finish = useCallback(async () => {
    const attempt = generation.current;
    if (savingGeneration.current === attempt) return;
    savingGeneration.current = attempt;
    setSaving(true); setError('');
    const saved = await update(s => { s.tourCompleted = true; });
    if (attempt !== generation.current) return;
    if (saved) { clearErrorRef.current(); setReplaying(false); }
    else { entrance.setValue(1); setError('Could not save the introduction. Try again.'); }
    savingGeneration.current = null;
    setSaving(false);
  }, [update, entrance]);

  useEffect(() => {
    if (!visible || saving || error) return;
    const duration = current.duration * (screenReader ? 2 : Math.max(1, Math.min(fontScale, 2)));
    const enter = reduced ? 0 : 480, exit = reduced ? 0 : 240;
    entrance.setValue(reduced ? 1 : 0);
    elapsed.setValue(0);
    const animation = Animated.parallel([
      Animated.sequence([
        Animated.timing(entrance, { toValue: 1, duration: enter, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
        Animated.delay(duration - enter - exit),
        Animated.timing(entrance, { toValue: 0, duration: exit, easing: Easing.in(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
      ]),
      Animated.timing(elapsed, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
    ]);
    let cancelled = false;
    animation.start(({ finished }) => {
      if (!finished || cancelled) return;
      if (scene < scenes.length - 1) setScene(value => value + 1);
      else void finish();
    });
    const focusTimer = setTimeout(() => {
      if (Platform.OS === 'web') (heading.current as unknown as { focus?: () => void })?.focus?.();
      else AccessibilityInfo.announceForAccessibility(`${current.title.replace('\n', ' ')} ${current.copy}`);
    }, enter);
    return () => { cancelled = true; clearTimeout(focusTimer); animation.stop(); };
  }, [visible, scene, playback, saving, error, current, screenReader, fontScale, reduced, entrance, elapsed, finish]);

  return <TourContext.Provider value={{ replay }}>
    <View style={{ flex: 1 }} pointerEvents={active ? 'none' : 'auto'} aria-hidden={active} accessibilityElementsHidden={active} importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}>{children}</View>
    <Modal visible={visible} animationType="none" presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} accessibilityViewIsModal>
        <ScrollView key={`${playback}-${scene}`} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: Math.max(28, (width - 600) / 2), paddingTop: compact ? 24 : 48, paddingBottom: 32 }}>
          <Animated.View style={{ gap: compact ? 20 : 28, opacity: entrance, transform: [{ translateY: reduced ? 0 : entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Icon name={current.icon} color={colors.accent} size={36} /></View>
            <Text ref={heading} accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined} style={{ color: colors.text, fontSize: titleSize, lineHeight: titleSize * 1.02, fontWeight: '900', letterSpacing: -titleSize * .035, ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'solid' as const } : {}) }}>{current.title}</Text>
            <Text style={[styles.text, { fontSize: 18, lineHeight: 28, maxWidth: 460 }]}>{current.copy}</Text>
            {scene === 1 && <Text style={styles.small}>Fictional stock. No real money.</Text>}
            {scene === 2 && <View style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name="Community" color={colors.accent} size={22} /><Text style={[styles.text, { flex: 1 }]}>Community · progress with friends.</Text></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name="Competitive" color={colors.accent} size={22} /><Text style={[styles.text, { flex: 1 }]}>Competitive · photo-backed rounds.</Text></View>
            </View>}
            {scene === 3 && <View style={{ gap: 18 }}>
              <View style={{ gap: 3 }}><Text style={[styles.subheading, { color: colors.accent }]}>Ads</Text><Text style={styles.small}>Use Tracker with ads.</Text></View>
              <View style={{ gap: 3 }}><Text style={[styles.subheading, { color: colors.accent }]}>One-time payment</Text><Text style={styles.small}>Pay once instead of seeing ads.</Text></View>
              <Text style={styles.small}>Not available yet. Details and pricing undecided.</Text>
            </View>}
            {!!error && <View style={{ gap: 12 }}><Text accessibilityRole="alert" style={styles.text}>{error}</Text><Button onPress={() => { void finish(); }}>Try again</Button></View>}
          </Animated.View>
        </ScrollView>
        <View accessible accessibilityLabel={`Introduction, part ${scene + 1} of 4${saving ? '. Opening Tracker.' : ''}`} style={{ paddingHorizontal: Math.max(28, (width - 600) / 2), paddingBottom: 24, gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>{scenes.map((_, index) => <View key={index} style={{ height: 3, flex: 1, backgroundColor: colors.divider, overflow: 'hidden', borderRadius: 2 }}>
            {index <= scene && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.accent, opacity: index < scene || reduced ? 1 : elapsed }} />}
          </View>)}</View>
        </View>
      </SafeAreaView>
    </Modal>
  </TourContext.Provider>;
}
