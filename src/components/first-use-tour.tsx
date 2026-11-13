import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Modal, Platform, Pressable, ScrollView, StatusBar, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnalyticsChoice } from './analytics-choice';
import { analyticsAvailable, recordAnalytics, useAnalyticsPreference } from '../data/analytics';
import { usePathname } from 'expo-router';
import { useStore } from '../data/store';
import { canAdvanceIntroduction, completeIntroduction, INTRO_PHASES as scenes, shouldReplayIntroduction, type FundingPreference } from '../domain/first-use-intro';
import { Icon, useTheme } from './ui';
import { useReducedMotion } from './motion';
import { OpeningVisible } from './session-intro';
import { TourContext } from './tour-context';
import { IntroCutscene } from './intro-cutscene';
import { ObjectiveEditor } from './objective-editor';
import { useFeedback } from './feedback';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function IntroAdvanceButton({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const feedback = useFeedback();
  const [pressure] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!ready || reduced) pressure.setValue(0);
    return () => pressure.stopAnimation();
  }, [ready, reduced, pressure]);
  const press = (down: boolean) => {
    pressure.stopAnimation();
    Animated.timing(pressure, { toValue: down ? 1 : 0, duration: reduced ? 0 : down ? 120 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  };
  return <AnimatedPressable accessibilityRole="button" accessibilityLabel="LETS GO" disabled={!ready} accessibilityState={{ disabled: !ready }} onPressIn={() => press(true)} onPressOut={() => press(false)} onPress={() => { feedback('tap'); onPress(); }} style={{ minHeight: 56, paddingVertical: 16, paddingHorizontal: 24, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: pressure.interpolate({ inputRange: [0, 1], outputRange: [1, .88] }), transform: [{ scale: pressure.interpolate({ inputRange: [0, 1], outputRange: [1, .985] }) }] }}>
    <Text style={{ color: colors.background, fontSize: 16, fontWeight: '700', letterSpacing: .3 }}>LETS GO</Text>
  </AnimatedPressable>;
}

export const useFirstUseTour = () => useContext(TourContext);

export function FirstUseTourProvider({ children, preview = false, enabled = true }: { children: ReactNode; preview?: boolean; enabled?: boolean }) {
  const { state, update, clearError } = useStore();
  const opening = useContext(OpeningVisible);
  const { colors, styles, isDark } = useTheme();
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const [scene, setScene] = useState(0);
  const [playback, setPlayback] = useState(0);
  const [replaying, setReplaying] = useState(preview);
  const [guide, setGuide] = useState<FundingPreference | null>(null);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [screenReader, setScreenReader] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [readyToken, setReadyToken] = useState<string | null>(null);
  const [entrance] = useState(() => new Animated.Value(1));
  const [elapsed] = useState(() => new Animated.Value(0));
  const [buttonEntrance] = useState(() => new Animated.Value(0));
  const clearErrorRef = useRef(clearError);
  useEffect(() => { clearErrorRef.current = clearError; }, [clearError]);
  const generation = useRef(0);
  const savingGeneration = useRef<number | null>(null);
  const advancing = useRef<string | null>(null);
  const heading = useRef<Text>(null);
  const active = enabled && !!state && (replaying || (!preview && state.tourCompleted !== true));
  const needsFirstObjective = state?.tourCompleted !== true && state?.items.length === 0;
  const tourVisible = active && (!!guide || (!opening && foreground));
  const current = scenes[scene];
  const analytics = useAnalyticsPreference();
  const path = usePathname();
  const analyticsFlow = !preview && !replaying && !['/account', '/delete-account', '/privacy', '/safety-privacy', '/terms', '/support', '/content-rules'].includes(path);
  const askForAnalytics = tourVisible && analyticsFlow && analyticsAvailable && analytics.status === 'ask';
  const visible = tourVisible && !(analyticsFlow && analyticsAvailable && (analytics.status === 'ask' || analytics.status === 'loading'));
  const reportedScenes = useRef(new Set<number>());
  useEffect(() => {
    if (!visible || preview || replaying || analytics.status !== 'on' || reportedScenes.current.has(scene)) return;
    if (!reportedScenes.current.size) recordAnalytics('intro_open');
    reportedScenes.current.add(scene);
    const steps = ['intro_step_1', 'intro_step_2', 'intro_step_3', 'intro_step_4', 'intro_step_5'] as const;
    if (steps[scene]) recordAnalytics(steps[scene]);
  }, [analytics.status, visible, preview, replaying, scene]);
  const titleSize = Math.min(78, Math.max(42, width * .14));
  const compact = height < 700;
  const token = `${playback}-${scene}`;
  const canAdvance = canAdvanceIntroduction(scene, readyToken === token ? 1000 : 0);
  const readingScale = screenReader ? 2 : Math.max(1, Math.min(fontScale, 2));
  const canvas = scene === 0 ? '#101A2D' : colors.background;

  const replay = useCallback(() => {
    if (guide) return;
    generation.current += 1;
    setScene(0); setPlayback(value => value + 1); setReplaying(true); setSaving(false); setError(''); setReadyToken(null);
  }, [guide]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => setForeground(value === 'active'));
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then(value => { if (mounted) setScreenReader(value); });
    const reader = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => { mounted = false; subscription.remove(); reader.remove(); };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"], [role="combobox"]'));
      if (!shouldReplayIntroduction(event, editing)) return;
      event.preventDefault();
      replay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, replay]);

  const finish = useCallback(async (preference: FundingPreference) => {
    if (scene !== scenes.length - 1) return;
    if (preview || replaying || needsFirstObjective) { setGuide(preference); return; }
    const attempt = generation.current;
    if (savingGeneration.current === attempt) return;
    savingGeneration.current = attempt;
    setSaving(true); setError('');
    const saved = await update(s => { completeIntroduction(s, scene, preference); });
    if (attempt !== generation.current) return;
    if (saved) { clearErrorRef.current(); setReplaying(false); }
    else { entrance.setValue(1); setError('Could not save your choice. Tap an option to try again.'); }
    savingGeneration.current = null;
    setSaving(false);
  }, [update, entrance, scene, preview, replaying, needsFirstObjective]);

  const advance = () => {
    if (!canAdvance || advancing.current === token) return;
    advancing.current = token;
    const attempt = generation.current;
    Animated.parallel([
      Animated.timing(entrance, { toValue: 0, duration: reduced ? 0 : 220, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(buttonEntrance, { toValue: 0, duration: reduced ? 0 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
    ]).start(({ finished }) => {
      if (finished && generation.current === attempt) setScene(value => value === scene ? value + 1 : value);
    });
  };

  useEffect(() => {
    if (!visible || saving || error || guide) return;
    const duration = (current.duration ?? 0) * readingScale;
    const enter = reduced ? 0 : 480, exit = reduced ? 0 : 240;
    entrance.setValue(reduced ? 1 : 0);
    elapsed.setValue(0);
    buttonEntrance.setValue(0);
    advancing.current = null;
    const animation = current.duration === null
      ? Animated.timing(entrance, { toValue: 1, duration: enter, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' })
      : Animated.parallel([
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
      if (current.duration !== null) setScene(value => value === scene ? value + 1 : value);
    });
    const focusTimer = setTimeout(() => {
      if (Platform.OS === 'web') (heading.current as unknown as { focus?: () => void })?.focus?.();
      else AccessibilityInfo.announceForAccessibility(`${current.title.replace('\n', ' ')} ${current.copy}`);
    }, enter);
    const readyTimer = canAdvanceIntroduction(scene, 1000) ? setTimeout(() => {
      setReadyToken(token);
      Animated.timing(buttonEntrance, { toValue: 1, duration: reduced ? 0 : 360, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
    }, 1000) : undefined;
    return () => { cancelled = true; clearTimeout(focusTimer); clearTimeout(readyTimer); animation.stop(); entrance.stopAnimation(); buttonEntrance.stopAnimation(); };
  }, [visible, scene, playback, saving, error, current, readingScale, reduced, entrance, elapsed, buttonEntrance, token, guide]);

  return <TourContext.Provider value={{ replay }}>
    <View style={{ flex: 1 }} pointerEvents={active ? 'none' : 'auto'} aria-hidden={active} accessibilityElementsHidden={active} importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}>{children}</View>
    <Modal visible={visible || askForAnalytics} animationType="none" presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      {askForAnalytics ? <AnalyticsChoice firstUse /> : <>
      <StatusBar barStyle={scene === 0 || isDark ? 'light-content' : 'dark-content'} backgroundColor={canvas} />
      <SafeAreaView style={{ flex: 1, backgroundColor: canvas }} accessibilityViewIsModal>
        {guide ? <ObjectiveEditor
          practice={preview || (replaying && !needsFirstObjective)}
          onFirstSave={draft => { completeIntroduction(draft, scene, guide); }}
          onSaved={() => { setGuide(null); setReplaying(false); }}
        /> : <>
        <ScrollView key={`${playback}-${scene}`} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: Math.max(28, (width - 600) / 2), paddingTop: compact ? 24 : 48, paddingBottom: 32 }}>
          <Animated.View style={{ gap: compact ? 20 : 28, opacity: entrance, transform: [{ translateY: reduced ? 0 : entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
            {scene === 0 ? <IntroCutscene playing={visible} reduced={reduced} duration={(current.duration ?? 6000) * readingScale} /> : <>
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Icon name={current.icon} color={colors.accent} size={36} /></View>
            <Text ref={heading} accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined} style={{ color: colors.text, fontSize: titleSize, lineHeight: titleSize * 1.02, fontWeight: '900', letterSpacing: -titleSize * .035, ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'solid' as const } : {}) }}>{current.title}</Text>
            <Text style={[styles.text, { fontSize: 18, lineHeight: 28, maxWidth: 460 }]}>{current.copy}</Text>
            {scene === scenes.length - 1 && <View style={{ gap: 12 }}>
              {([{ value: 'ads', title: 'Ads', copy: 'Use Habit Cash with ads.' }, { value: 'one-time', title: 'One-time payment', copy: 'Pay once instead of seeing ads.' }] as const).map(option => <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={`Choose ${option.title} and continue`} disabled={saving} accessibilityState={{ disabled: saving }} onPress={() => { void finish(option.value); }} style={({ pressed }) => ({ minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 16, borderWidth: 1, borderColor: colors.accent, borderRadius: 16, backgroundColor: pressed ? colors.selected : colors.surface, opacity: saving ? .5 : 1 })}>
                <View style={{ flex: 1, gap: 4 }}><Text style={[styles.subheading, { color: colors.accent }]}>{option.title}</Text><Text style={styles.small}>{option.copy}</Text></View><Icon name="Chevron" color={colors.accent} />
              </Pressable>)}
              <Text style={styles.small}>Future options. Pricing undecided. Your choice is a preference, not a purchase.</Text>
            </View>}
            {!!error && <Text accessibilityRole="alert" style={styles.text}>{error}</Text>}
            </>}
          </Animated.View>
        </ScrollView>
        <View style={{ paddingHorizontal: Math.max(28, (width - 600) / 2), paddingBottom: 24, gap: 18 }}>
          {canAdvanceIntroduction(scene, 1000) && <View style={{ minHeight: 56 }}><Animated.View pointerEvents={canAdvance ? 'auto' : 'none'} aria-hidden={!canAdvance} accessibilityElementsHidden={!canAdvance} importantForAccessibility={canAdvance ? 'auto' : 'no-hide-descendants'} style={{ opacity: Animated.multiply(buttonEntrance, entrance), transform: [{ translateY: reduced ? 0 : buttonEntrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}><IntroAdvanceButton ready={canAdvance} onPress={advance} /></Animated.View></View>}
          <View accessible accessibilityLabel={`Introduction, part ${scene + 1} of ${scenes.length}${saving ? '. Saving your choice.' : ''}`}>
          <View style={{ flexDirection: 'row', gap: 8 }}>{scenes.map((_, index) => <View key={index} style={{ height: 3, flex: 1, backgroundColor: colors.divider, overflow: 'hidden', borderRadius: 2 }}>
            {index <= scene && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: scene === 0 ? '#88ACFF' : colors.accent, opacity: index < scene || reduced || current.duration === null ? 1 : elapsed }} />}
          </View>)}</View>
          </View>
        </View>
        </>}
      </SafeAreaView>
      </>}
    </Modal>
  </TourContext.Provider>;
}
