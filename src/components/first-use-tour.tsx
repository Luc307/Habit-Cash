import { useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Animated, AppState, Easing, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AnimatedSvgPath, decorativeSvgProps } from './decorative-svg-props';
import { analyticsAvailable, isPlaytest, recordAnalytics, setAnalyticsConsent, useAnalyticsPreference } from '../data/analytics';
import { useStore } from '../data/store';
import { RULES } from '../domain/model';
import { completeIntroduction, createIntroDemo, type IntroHabit } from '../domain/first-use-intro';
import { Icon } from './ui';
import { openingHandoffMs, PageEntranceEnabled, useReducedMotion } from './motion';
import { useFeedback } from './feedback';
import { OpeningVisible } from './session-intro';
import { TourContext } from './tour-context';
import { FirstUseCutscene } from './first-use-cutscene';
import { coolBlue, nightInk } from './app-palette';
import { Tick } from './tick';

const navy = nightInk, ink = '#F8F0E1', muted = '#B5C5E3', blue = coolBlue, mint = '#8EF5C2', coral = '#FF9A92';
const days = [{ id: 1, label: 'Monday' }, { id: 2, label: 'Tuesday' }, { id: 3, label: 'Wednesday' }, { id: 4, label: 'Thursday' }, { id: 5, label: 'Friday' }, { id: 6, label: 'Saturday' }, { id: 0, label: 'Sunday' }];
const rewards = [{ value: 5, label: 'Easy' }, { value: 12, label: 'Medium' }, { value: 20, label: 'Hard' }];
const titles = ['Make it yours.', 'Find your rhythm.', 'Pick your reward.', 'Try a check-in.'];
const accents = [blue, coral, mint, mint];
const practicePoints = [[0, 112], [87, 112], [181, 84], [251, 55], [345, 32]];
const rise = practicePoints.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');

function ColorWash({ id, color, strength = .22 }: { id: string; color: string; strength?: number }) {
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="90%">
        <Stop offset="0" stopColor={color} stopOpacity={strength} />
        <Stop offset="1" stopColor={color} stopOpacity={0} />
      </LinearGradient></Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  </View>;
}

const rhythmColors = ['#ADC4FF', '#C1AFFF', '#F1ADEC', '#FF9A92', '#FFC18F', '#F7DA9E', '#8EF5C2'];
const rhythmHeights = [36, 62, 49, 88, 68, 46, 73];

function RhythmBeat({ index, selected, reduced }: { index: number; selected: boolean; reduced: boolean }) {
  const [level] = useState(() => new Animated.Value(reduced && selected ? 1 : 0));
  const color = rhythmColors[index];

  useEffect(() => {
    const animation = Animated.timing(level, {
      toValue: selected ? 1 : 0,
      duration: reduced ? 0 : 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [level, reduced, selected]);

  return <View pointerEvents="none" aria-hidden style={styles.beatLane}>
    <Animated.View style={[styles.beat, {
      height: rhythmHeights[index],
      backgroundColor: color,
      opacity: level.interpolate({ inputRange: [0, 1], outputRange: [.27, 1] }),
      transform: [{ scaleY: level.interpolate({ inputRange: [0, 1], outputRange: [10 / rhythmHeights[index], 1] }) }],
    }]}>
      <ColorWash id={`rhythm-beat-${index}`} color="#FFFFFF" strength={.38} />
    </Animated.View>
  </View>;
}

export const useFirstUseTour = () => useContext(TourContext);

export function FirstUseTourProvider({ children, preview = false, enabled = true }: { children: ReactNode; preview?: boolean; enabled?: boolean }) {
  const { state, act, error } = useStore();
  const opening = useContext(OpeningVisible);
  const entranceEnabled = useContext(PageEntranceEnabled);
  const reduced = useReducedMotion();
  const [replaying, setReplaying] = useState(preview);
  const [cutsceneDone, setCutsceneDone] = useState(false);
  const [exit, setExit] = useState<{ practice: boolean } | null>(null);
  const [cover] = useState(() => new Animated.Value(1));
  const [generation, setGeneration] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const active = enabled && !!state && (!!exit || replaying || (!preview && !state.tourCompleted));
  const practice = exit?.practice ?? (preview || !!state?.tourCompleted);
  const visible = active && !opening;
  const finishCutscene = useCallback(() => setCutsceneDone(true), []);
  const replay = useCallback(() => {
    if (!enabled || exit) return;
    cover.setValue(1);
    setCutsceneDone(false);
    setGeneration(value => value + 1);
    setReplaying(true);
  }, [cover, enabled, exit]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => setForeground(value === 'active'));
    return () => subscription.remove();
  }, []);

  return <TourContext.Provider value={{ replay }}>
    <View style={{ flex: 1, opacity: active ? 0 : 1 }} pointerEvents={active ? 'none' : 'auto'} aria-hidden={active} accessibilityElementsHidden={active} importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}><PageEntranceEnabled.Provider value={entranceEnabled && !active}>{children}</PageEntranceEnabled.Provider></View>
    {active && <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      <Animated.View style={{ flex: 1, backgroundColor: navy, opacity: cover }} pointerEvents={exit ? 'none' : 'auto'}>
      {!cutsceneDone ? <FirstUseCutscene key={generation} playing={visible && foreground} onDone={finishCutscene} /> : <Tour key={generation} practice={practice} foreground={visible && foreground} error={practice ? '' : error} onFinish={async habit => {
        setExit({ practice });
        if (!practice && !await act((draft, at) => { completeIntroduction(draft, habit, at); })) {
          setExit(null);
          return false;
        }
        const fade = Animated.timing(cover, { toValue: 0, duration: reduced ? 0 : 440, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
        await new Promise<void>(resolve => Animated.sequence([fade, Animated.delay(openingHandoffMs)]).start(() => resolve()));
        setReplaying(false);
        setExit(null);
        return true;
      }} />}
      </Animated.View>
    </Modal>}
  </TourContext.Provider>;
}

function Tour({ practice, foreground, error, onFinish }: { practice: boolean; foreground: boolean; error: string; onFinish: (habit: IntroHabit) => Promise<boolean> }) {
  const reduced = useReducedMotion();
  const feedback = useFeedback();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('Read 5 pages');
  const [schedule, setSchedule] = useState(days.map(day => day.id));
  const [reward, setReward] = useState(5);
  const [demo, setDemo] = useState<ReturnType<typeof createIntroDemo> | null>(null);
  const [price, setPrice] = useState(RULES.initial);
  const [checked, setChecked] = useState(false);
  const [practiceWidth, setPracticeWidth] = useState(0);
  const [saving, setSaving] = useState(false);
  const analytics = useAnalyticsPreference();
  const [sharing, setSharing] = useState<boolean | null>(null);
  const [shareError, setShareError] = useState(false);
  const savingRef = useRef(false);
  const heading = useRef<Text>(null);
  const reported = useRef(new Set<number>());
  const [entrance] = useState(() => new Animated.Value(0));
  const [growth] = useState(() => new Animated.Value(0));
  const accent = accents[step];
  const last = step === titles.length - 1;
  const sharingPage = step === titles.length;
  const offerSharing = !practice && analyticsAvailable && analytics.status === 'ask';
  const loadingPreference = !practice && analyticsAvailable && analytics.status === 'loading';
  const habit = { title: title.trim(), days: schedule, reward };

  useEffect(() => {
    if (!foreground) return;
    if (Platform.OS === 'web') (heading.current as unknown as HTMLElement | null)?.focus();
    if (sharingPage) return;
    entrance.setValue(reduced ? 1 : 0);
    const animation = Animated.timing(entrance, { toValue: 1, duration: reduced ? 0 : step === 0 ? 940 : 390, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [entrance, foreground, reduced, sharingPage, step]);

  useEffect(() => {
    if (!foreground || practice || sharingPage || reported.current.has(step)) return;
    if (!reported.current.size) recordAnalytics('intro_open');
    reported.current.add(step);
    recordAnalytics((['intro_step_1', 'intro_step_2', 'intro_step_3', 'intro_step_4'] as const)[step]);
  }, [foreground, practice, sharingPage, step]);

  useEffect(() => {
    if (!checked || !demo || !foreground || sharingPage) return;
    const listener = growth.addListener(({ value }) => setPrice(demo.before + (demo.after - demo.before) * value));
    const animation = Animated.timing(growth, { toValue: 1, duration: reduced ? 0 : 850, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => { animation.stop(); growth.removeListener(listener); };
  }, [checked, demo, foreground, growth, reduced, sharingPage]);

  const finish = async (consent?: boolean) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setShareError(false);
    const consentSaved = consent === undefined || await setAnalyticsConsent(consent);
    if (!consentSaved) setShareError(true);
    if (!consentSaved || !await onFinish(habit)) {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const advance = () => {
    if (savingRef.current) return;
    Keyboard.dismiss();
    feedback('tap');
    if (!last) {
      if (step === 2) {
        const trial = createIntroDemo(habit, Date.now());
        setDemo(trial);
        setPrice(trial.before);
      }
      setStep(step + 1);
      return;
    }
    if (offerSharing) setStep(titles.length);
    else void finish();
  };

  const back = () => {
    Keyboard.dismiss();
    setChecked(false);
    growth.setValue(0);
    setStep(step - 1);
  };
  if (sharingPage) {
    const blocked = sharing === null || saving;
    return <SafeAreaView style={styles.sharingCanvas} accessibilityViewIsModal>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <ScrollView style={styles.frame} contentContainerStyle={styles.sharingContent}>
        <View style={styles.sharingIntro}>
          <Text ref={heading} accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined} style={styles.sharingHeading}>Data sharing</Text>
          <Text style={styles.sharingText}>Optionally share app activity and errors. Habit names, account details and photos stay private.</Text>
          {isPlaytest && <Text style={styles.sharingText}>Playtest sharing also includes your invite source and any feedback or survey answers you send.</Text>}
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Optional data sharing">
          {[false, true].map(option => {
            const selected = sharing === option;
            const choose = (value: boolean) => {
              setSharing(value);
              setShareError(false);
            };
            const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
              if (saving) return;
              if (event.key === ' ') {
                event.preventDefault();
                choose(option);
              } else if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
                event.preventDefault();
                choose(!option);
                (event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[option ? 0 : 1])?.focus();
              }
            };
            return <Pressable key={String(option)} accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected, disabled: saving }} disabled={saving} onPress={() => choose(option)} {...(Platform.OS === 'web' ? { onKeyDown, tabIndex: !saving && (selected || (sharing === null && !option)) ? 0 : -1 } : {})} style={({ pressed }) => [styles.radioRow, pressed && { opacity: .75 }]}>
              <View aria-hidden style={styles.radio}>{selected && <View style={styles.radioDot} />}</View>
              <Text style={styles.radioLabel}>{option ? 'Share usage data (I’m 18+)' : 'Keep sharing off'}</Text>
            </Pressable>;
          })}
        </View>
        {(shareError || !!error) && <Text accessibilityRole="alert" style={styles.sharingText}>{shareError ? 'Could not save your choice. Try again.' : error}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy: saving }} disabled={blocked} onPress={() => { if (sharing !== null) void finish(sharing); }} style={({ pressed }) => [styles.sharingAction, { opacity: blocked ? .65 : pressed ? .8 : 1 }]}>
          <Text style={styles.sharingActionText}>{saving ? 'Saving…' : 'Start tracking'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>;
  }

  const blocked = saving || (step === 0 && !habit.title) || (step === 1 && !schedule.length) || (last && (!checked || loadingPreference));
  const label = last && practice ? 'Finish preview' : last && !offerSharing ? 'Start tracking' : step === 2 ? 'See your objective' : 'Continue';
  return <SafeAreaView style={styles.canvas} accessibilityViewIsModal>
    <StatusBar barStyle="light-content" backgroundColor={navy} />
    <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        {step > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={saving} onPress={back} style={styles.back}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" color={ink} /></View></Pressable>}
        <View accessibilityLabel={`Step ${step + 1} of ${titles.length}`} accessible style={styles.progress}>
          {titles.map((name, index) => <View key={name} style={[styles.segment, { backgroundColor: index <= step ? accents[index] : '#31425D' }]} />)}
        </View>
      </View>
      <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <Animated.View style={{ gap: 26, opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [.45, 1] }), transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] }}>
          {step === 0 && <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
            <Svg width="100%" height="100%" viewBox="0 0 360 148" preserveAspectRatio="xMidYMid slice">
              <Defs><LinearGradient id="ribbon" x1="0%" y1="90%" x2="100%" y2="0%"><Stop offset="0" stopColor="#647DFF" /><Stop offset=".57" stopColor="#A3BDFF" /><Stop offset="1" stopColor={coral} /></LinearGradient></Defs>
              <Path d="M-18 140C60 140 47 104 113 106S168 126 220 69S302 86 378 8" fill="none" stroke="#202F58" strokeWidth="44" />
              <AnimatedSvgPath d="M-18 140C60 140 47 104 113 106S168 126 220 69S302 86 378 8" fill="none" stroke="url(#ribbon)" strokeWidth="12" strokeLinecap="round" strokeDasharray={[480, 480]} strokeDashoffset={entrance.interpolate({ inputRange: [0, 1], outputRange: [480, 0] })} />
              <Circle cx="113" cy="106" r="11" fill={blue} />
              <Circle cx="220" cy="69" r="11" fill={mint} />
            </Svg>
            <Animated.View pointerEvents="none" aria-hidden style={{ position: 'absolute', top: 29, right: '13%', transform: [
              { translateY: reduced ? 0 : entrance.interpolate({ inputRange: [0, .35, .69, 1], outputRange: [40, -15, 5, 0] }) },
              { rotate: reduced ? '0deg' : entrance.interpolate({ inputRange: [0, .35, .72, 1], outputRange: ['-22deg', '15deg', '-8deg', '0deg'] }) },
            ] }}><Tick face="curious" size={65} /></Animated.View>
          </View>}
          <View style={{ gap: 9 }}>
            <Text ref={heading} accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined} style={[styles.title, { color: accent, fontSize: Math.min(76, Math.max(43, (width - 48) * .145)), ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'solid' as const } : {}) }]}>{titles[step]}</Text>
            <Text style={styles.copy}>{['Name one small thing you want to do.', 'Choose the days you’ll do it.', 'Checking it off raises your fictional stock.', 'Tap the checkbox to see your fictional stock rise.'][step]}</Text>
          </View>
          {step === 0 && <TextInput accessibilityLabel="Objective name" placeholder="Read 5 pages" placeholderTextColor={muted} value={title} onChangeText={setTitle} maxLength={80} autoCapitalize="sentences" selectionColor={blue} style={styles.input} />}
          {step === 1 && <View style={styles.rhythm}>
            <ColorWash id="rhythm-wash" color="#8F78FF" strength={.28} />
            <View style={styles.beatRow}>{days.map((day, index) =>
              <RhythmBeat key={day.id} index={index} selected={schedule.includes(day.id)} reduced={reduced} />
            )}</View>
            <View style={styles.choices}>{days.map((day, index) => {
              const selected = schedule.includes(day.id);
              return <Pressable key={day.id} accessibilityRole="checkbox" accessibilityLabel={day.label} aria-checked={selected} accessibilityState={{ checked: selected }} onPress={() => { feedback('tap'); setSchedule(value => value.includes(day.id) ? value.filter(id => id !== day.id) : [...value, day.id]); }} style={({ pressed }) => [styles.choice, styles.day, selected && { backgroundColor: rhythmColors[index], borderColor: rhythmColors[index] }, { transform: [{ scale: pressed && !reduced ? .94 : 1 }] }]}>
                <View style={styles.dayMark}>{selected && <Icon name="Check" size={13} color={navy} />}</View>
                <Text style={[styles.option, { color: selected ? navy : ink }]}>{day.label.slice(0, 2)}</Text>
              </Pressable>;
            })}</View>
          </View>}
          {step === 2 && <View style={styles.choices}>{rewards.map((option, index) => {
            const selected = reward === option.value;
            const peak = 28 - index * 9;
            return <Pressable key={option.value} accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected }} accessibilityLabel={`${option.label}, plus ${option.value} percent`} onPress={() => { feedback('tap'); setReward(option.value); }} style={({ pressed }) => [styles.choice, styles.reward, { borderColor: selected ? mint : '#354867', opacity: pressed ? .8 : 1 }]}>
              <ColorWash id={`reward-wash-${option.value}`} color={selected ? mint : blue} strength={selected ? .28 : .12} />
              <Text style={[styles.rewardValue, { color: selected ? mint : ink }]}>+{option.value}%</Text>
              <Text style={[styles.option, { color: selected ? ink : muted }]}>{option.label}</Text>
              <Svg aria-hidden width="100%" height={36} viewBox="0 0 84 42">
                <Path d={`M5 36H20C35 36 47 ${peak + 5} 77 ${peak}`} fill="none" stroke={selected ? mint : blue} strokeOpacity={selected ? 1 : .55} strokeWidth={selected ? 3 : 2} strokeLinecap="round" />
                {selected && <Path d={`M5 36H20C35 36 47 ${peak + 5} 77 ${peak}V42H5Z`} fill={mint} opacity=".16" />}
                <Circle cx="77" cy={peak} r="3" fill={selected ? mint : blue} opacity={selected ? 1 : .55} />
              </Svg>
            </Pressable>;
          })}</View>}
          {last && demo && <>
            <View style={styles.stock}>
              <ColorWash id="stock-wash" color={blue} strength={.13} />
              {checked && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: growth }]}>
                <ColorWash id="stock-growth-wash" color={mint} strength={.24} />
              </Animated.View>}
              <View style={styles.stockHeader}>
                <Text style={styles.price} aria-hidden>{`$${price.toFixed(2)}`}</Text>
                <Text accessibilityLiveRegion="polite" accessibilityLabel={checked ? `Fictional stock: $${demo.after.toFixed(2)}, up ${reward} percent` : `Fictional stock: $${demo.before.toFixed(2)}`} style={styles.change}>{checked ? `+${reward}% fictional stock` : 'Fictional stock'}</Text>
              </View>
              <View onLayout={event => setPracticeWidth(event.nativeEvent.layout.width)}>
                <Svg width="100%" height={118} viewBox="0 0 360 124" preserveAspectRatio="none" {...decorativeSvgProps}>
                <Defs><LinearGradient id="area" x1="0%" x2="0%" y1="0%" y2="100%"><Stop offset="0" stopColor={mint} stopOpacity=".32" /><Stop offset="1" stopColor={mint} stopOpacity="0" /></LinearGradient></Defs>
                <Path d="M0 112H360" stroke="#3B506C" strokeWidth="2" strokeDasharray="4 6" />
                <Path d="M0 112H87" stroke={mint} strokeWidth="3" />
                {checked && <>
                  <AnimatedSvgPath d={rise + 'V124H0Z'} fill="url(#area)" opacity={growth} />
                  <AnimatedSvgPath d="M345 32m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0" fill={coolBlue} opacity={growth.interpolate({ inputRange: [0, .8, 1], outputRange: [0, 0, 1] })} />
                  <AnimatedSvgPath d={rise} fill="none" stroke={coolBlue} strokeWidth="3" strokeLinecap="round" strokeDasharray={[361, 361]} strokeDashoffset={growth.interpolate({ inputRange: [0, 1], outputRange: [361, 0] })} />
                </>}
                </Svg>
                {practiceWidth > 0 && <Animated.View testID="tick-practice" pointerEvents="none" aria-hidden
                  style={{ position: 'absolute', top: -22, left: -24, transform: [
                    { translateX: checked && reduced ? practiceWidth * 345 / 360 : growth.interpolate({
                      inputRange: [0, .2, .53, .78, 1], outputRange: [87, 114, 181, 251, 345].map(x => x / 360 * practiceWidth),
                    }) },
                    { translateY: checked && reduced ? 29 : growth.interpolate({ inputRange: [0, .2, .53, .78, 1], outputRange: [107, 66, 77, 49, 29] }) },
                    { rotate: reduced ? '0deg' : growth.interpolate({ inputRange: [0, .2, .78, 1], outputRange: ['0deg', '15deg', '-16deg', '0deg'] }) },
                    { scale: reduced ? .77 : growth.interpolate({ inputRange: [0, .24, .74, 1], outputRange: [.77, 1.23, .94, .77] }) },
                  ] }}>
                  <Tick face={checked ? 'delight' : 'curious'} size={48} />
                </Animated.View>}
              </View>
            </View>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={`Test check-in for ${habit.title}`} accessibilityHint={`Stock rises from ${demo.before} to ${demo.after} fictional dollars`} aria-checked={checked} accessibilityState={{ checked }} onPress={() => { if (!checked) { feedback('success'); setChecked(true); } }} style={({ pressed }) => [styles.objective, { opacity: pressed ? .8 : 1 }]}>
              <View style={styles.objectiveIcon}><Icon name="Habits" color={blue} /></View>
              <View style={{ flex: 1 }}><Text style={styles.objectiveTitle}>{habit.title}</Text><Text style={styles.copy}>Habit · +{reward}%</Text></View>
              <Animated.View style={[styles.checkbox, checked && { backgroundColor: mint, transform: [{ scale: reduced ? 1 : growth.interpolate({ inputRange: [0, .55, 1], outputRange: [.88, 1.13, 1] }) }] }]}>{checked && <Icon name="Check" color={navy} />}</Animated.View>
            </Pressable>
          </>}
        </Animated.View>
      </ScrollView>
      <View style={styles.bottom}>
        {last && <Text style={styles.footnote}>{practice ? 'Practice only. Nothing is saved.' : 'This test won’t count toward your real progress.'}</Text>}
        {!!error && last && <Text accessibilityRole="alert" style={[styles.copy, { color: coral }]}>{error}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy: saving }} disabled={blocked} onPress={advance} style={({ pressed }) => [styles.action, { backgroundColor: accent, opacity: blocked ? .45 : pressed ? .8 : 1 }]}>
          <Text style={styles.actionText}>{saving ? 'Saving…' : label}</Text><Icon name="Chevron" color={navy} size={20} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: navy },
  frame: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 24 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#233650' },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 },
  art: { height: 132, overflow: 'hidden', borderRadius: 18, backgroundColor: '#182747' },
  title: { fontWeight: '900', letterSpacing: -1.7 },
  copy: { color: muted, fontSize: 16, lineHeight: 23 },
  input: { color: ink, backgroundColor: '#233650', paddingHorizontal: 18, paddingVertical: 16, borderRadius: 16, fontWeight: '700', fontSize: 24 },
  choices: { flexDirection: 'row', gap: 5 },
  choice: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  option: { fontSize: 14, fontWeight: '700' },
  rhythm: { overflow: 'hidden', borderRadius: 16, backgroundColor: '#192640', paddingHorizontal: 8, paddingBottom: 8, gap: 7 },
  beatRow: { height: 112, flexDirection: 'row', gap: 5 },
  beatLane: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  beat: { width: '47%', maxWidth: 26, borderRadius: 13, overflow: 'hidden' },
  day: { minWidth: 0, gap: 4, paddingVertical: 8, borderWidth: 1, borderColor: '#6D637D', backgroundColor: '#292B46' },
  dayMark: { height: 14, alignItems: 'center', justifyContent: 'center' },
  reward: { overflow: 'hidden', borderWidth: 1, backgroundColor: '#192640', paddingHorizontal: 4, paddingTop: 16, paddingBottom: 5, gap: 5 },
  rewardValue: { fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] },
  stock: { gap: 2, overflow: 'hidden', backgroundColor: '#182742', borderRadius: 16, paddingTop: 10 },
  stockHeader: { gap: 2, paddingHorizontal: 16 },
  price: { color: ink, fontSize: 57, lineHeight: 66, letterSpacing: -2, fontWeight: '900', fontVariant: ['tabular-nums'] },
  change: { color: mint, fontSize: 15, fontWeight: '700' },
  objective: { minHeight: 76, padding: 12, gap: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 16, backgroundColor: '#233650' },
  objectiveIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#304773' },
  objectiveTitle: { color: ink, fontSize: 18, fontWeight: '800' },
  checkbox: { width: 30, height: 30, borderWidth: 1.5, borderColor: mint, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  bottom: { paddingHorizontal: 24, paddingBottom: 18, gap: 8 },
  sharingCanvas: { flex: 1, backgroundColor: '#FFFFFF' },
  sharingContent: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24, width: '100%', maxWidth: 460, alignSelf: 'center' },
  sharingIntro: { gap: 8 },
  sharingHeading: { color: '#000000', fontSize: 36, fontWeight: '800' },
  sharingText: { color: '#000000', fontSize: 16, lineHeight: 23 },
  radioRow: { minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#000000', alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#000000' },
  radioLabel: { flex: 1, color: '#000000', fontSize: 16, fontWeight: '600' },
  sharingAction: { minHeight: 52, borderRadius: 12, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', padding: 12 },
  sharingActionText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  footnote: { color: muted, fontSize: 13, lineHeight: 19 },
  action: { minHeight: 58, borderRadius: 18, paddingHorizontal: 19, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  actionText: { color: navy, fontSize: 17, fontWeight: '800' },
});
