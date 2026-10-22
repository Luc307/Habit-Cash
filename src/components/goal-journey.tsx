import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../data/store';
import { Chart, type Point } from './charts';
import { Button, Copy, Heading, useTheme } from './ui';
import { earnedGoals, GOALS } from '../domain/goals';
import type { State } from '../domain/model';

export function GoalHint({ state, now, value }: { state: State; now: number; value: number }) {
  const { styles } = useTheme();
  const earned = earnedGoals(state, now), next = GOALS[earned.length];
  return <View accessibilityLabel={next ? `Next goal: ${next.title} at ${next.value} dollars` : 'All stock goals complete'} style={{ paddingTop: 10, gap: 3 }}>
    <Text style={[styles.buttonText, { fontSize: 20, fontWeight: '700' }]}>{next ? `Next goal · $${next.value.toLocaleString()}` : 'All goals complete'}</Text>
    <Text style={[styles.small, { fontSize: 14, lineHeight: 22 }]}>{next ? `${next.title} · ${next.reward} · $${Math.max(0, next.value - value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} to go` : 'You reached every stock milestone.'}</Text>
  </View>;
}

export function GoalJourney({ visible, state, now, value, points, zero, zone, onClose }: { visible: boolean; state: State; now: number; value: number; points: Point[]; zero: boolean; zone: string; onClose: () => void }) {
  const { colors, styles } = useTheme();
  const { act, busy } = useStore();
  const { height } = useWindowDimensions();
  const [drag] = useState(() => new Animated.Value(height));
  const headerSurface = useRef<View>(null);
  const scrollY = useRef(0), chartActive = useRef(false), closing = useRef(false), reduced = useRef(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(value => { reduced.current = value; }); }, []);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(drag, { toValue: height, duration: reduced.current ? 0 : 280, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished) onClose(); closing.current = false; });
  };
  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const node = headerSurface.current as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    let start: { y: number; at: number } | null = null;
    const down = (event: PointerEvent) => {
      if ((event.target as HTMLElement).closest('[role="button"]')) return;
      event.preventDefault(); start = { y: event.clientY, at: event.timeStamp }; node.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => { if (start) drag.setValue(Math.max(0, event.clientY - start.y)); };
    const up = (event: PointerEvent) => {
      if (!start) return;
      const distance = event.clientY - start.y, speed = distance / Math.max(1, event.timeStamp - start.at); start = null;
      if (distance > 65 || distance > 15 && speed > .5) close(); else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
    };
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); };
  });
  // PanResponder stores these callbacks; refs are read only when a gesture fires.
  // eslint-disable-next-line react-hooks/refs
  const pan = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => !chartActive.current && (scrollY.current <= 0 || gesture.y0 < height * .12 + 90) && gesture.dy > 8 && gesture.dy > Math.abs(gesture.dx) * 1.2,
    onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, gesture.dy)),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy > 65 || gesture.dy > 15 && gesture.vy > .5) close(); else Animated.spring(drag, { toValue: 0, damping: 24, stiffness: 220, mass: 1, useNativeDriver: true }).start(); },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  });
  // Header gestures do not depend on the scroll position or chart interaction.
  // eslint-disable-next-line react-hooks/refs
  const headerPan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dy > 4,
    onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, gesture.dy)),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy > 65 || gesture.dy > 15 && gesture.vy > .5) close(); else Animated.spring(drag, { toValue: 0, damping: 24, stiffness: 220, useNativeDriver: true }).start(); },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  });
  if (!visible) return null;
  const earned = earnedGoals(state, now), earnedTitles = earned.map(goal => goal.title);
  return <Modal visible transparent animationType="none" onShow={() => { closing.current = false; scrollY.current = 0; chartActive.current = false; drag.setValue(height); Animated.timing(drag, { toValue: 0, duration: reduced.current ? 0 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }} onRequestClose={close}>
    <View style={{ flex: 1 }}>
      <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#000', opacity: drag.interpolate({ inputRange: [0, height], outputRange: [.55, 0], extrapolate: 'clamp' }) }}><Pressable accessibilityRole="button" accessibilityLabel="Close stock journey" onPress={close} style={{ flex: 1 }} /></Animated.View>
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal style={{ position: 'absolute', bottom: 0, width: '100%', height: '88%', maxWidth: 960, alignSelf: 'center', backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', transform: [{ translateY: drag }] }}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1 }}>
          <View ref={headerSurface} {...(Platform.OS === 'web' ? {} : headerPan.panHandlers)}><View style={{ height: 28, justifyContent: 'center', alignItems: 'center' }}><View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: '#8293AA' }} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingBottom: 10 }}><Text accessibilityRole="header" style={[styles.subheading, { flex: 1 }]}>Your stock journey</Text><Button quiet onPress={close}>Back</Button></View></View>
          <ScrollView bounces={false} scrollEventThrottle={16} onScroll={event => { scrollY.current = event.nativeEvent.contentOffset.y; }} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 30, gap: 18 }}>
            <Copy small>Pinch or scroll over the chart to zoom. Drag to explore.</Copy>
            <View onTouchStart={() => { chartActive.current = true; }} onTouchEnd={() => { chartActive.current = false; }} onTouchCancel={() => { chartActive.current = false; }}><Chart points={points} zero={zero} zone={zone} selectable={false} zoomable goals={[...GOALS]} /></View>
            <Text style={styles.buttonText}>Current stock · ${value.toFixed(2)}</Text>
            <Heading>Goals and titles</Heading>
            <Copy small>Permanent progress rewards carry into future runs. Only your strongest boost applies: up to +1.5 percentage points per habit. A 5% habit becomes 6.5% at the highest tier. Tasks and daily loss budgets stay unchanged.</Copy>
            {notice ? <Text accessibilityLiveRegion="polite" style={styles.small}>{notice}</Text> : null}
            {GOALS.map(goal => {
              const complete = earnedTitles.includes(goal.title), claim = state.milestoneRewards?.find(claim => claim.goal === goal.value);
              const strongest = Math.max(0, ...(state.milestoneRewards ?? []).map(claim => GOALS.find(goal => goal.value === claim.goal)?.bonus ?? 0));
              return <View key={goal.value} style={[styles.tile, complete && { borderColor: colors.mint }, goal.value === 10000 && { borderColor: colors.accent, backgroundColor: colors.selected }]}><Text style={styles.buttonText}>${goal.value.toLocaleString()} · {goal.title}</Text>{goal.value === 10000 && <Copy small>Legendary milestone · exclusive account title. The highest reward: a permanent +1.5-point habit boost.</Copy>}<Copy small>{goal.reward}</Copy><Copy small>{claim ? goal.bonus === strongest ? 'Permanent boost unlocked' : 'Upgraded by a stronger boost' : complete ? 'Reward ready · title unlocked' : `$${Math.max(0, goal.value - value).toFixed(2)} to go`}</Copy>{complete && !claim && <Button disabled={busy} onPress={() => { void act((s, at) => {
                const run = s.runs.find(run => run.ended === null);
                if (!run || !earnedGoals(s, at).some(earned => earned.value === goal.value) || s.milestoneRewards?.some(claim => claim.goal === goal.value)) throw Error('This reward is unavailable. An active run is required.');
                (s.milestoneRewards ??= []).push({ goal: goal.value, run: run.id, at });
              }).then(saved => { if (saved) setNotice(`${goal.title}: permanent boost unlocked.`); }); }}>Unlock permanent boost</Button>}</View>;
            })}
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  </Modal>;
}
